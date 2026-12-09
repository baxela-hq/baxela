import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import type { Response } from 'express';
import { mapException } from './exception-mapper';
import { resolveErrorMessage } from './i18n/messages';

// Port of ExceptionHelper::format_exception_response — byte-parity envelope:
//   { message, code, errors, meta }
//     message: resolved (unsafe → internal_server_error; missing → the code)
//     errors:  meta.errors ?? {} (always an OBJECT, never an array/null)
//     meta:    meta minus the `errors` key
// Sentry (OQ-11): failures are captured env-gated (init only when DSN set).
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
    private readonly logger = new Logger(AllExceptionsFilter.name);

    catch(exception: unknown, host: ArgumentsHost): void {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse<Response>();
        const request = ctx.getRequest<{ method?: string; url?: string }>();

        const mapped = mapException(exception);

        if (!mapped.isSafe || mapped.httpStatus >= HttpStatus.INTERNAL_SERVER_ERROR) {
            this.logger.error(
                `${request.method ?? '?'} ${request.url ?? '?'} -> ${mapped.httpStatus} ${mapped.code}`,
                exception instanceof Error ? exception.stack : String(exception),
            );
            // OQ-11: module error code + safety as tags; no-op when SENTRY_DSN is unset.
            Sentry.captureException(exception, {
                tags: { code: mapped.code, isSafe: String(mapped.isSafe) },
            });
        }

        const meta = { ...mapped.meta };
        const errors = (meta.errors as Record<string, unknown> | undefined) ?? {};
        delete meta.errors;
        // Laravel's ExceptionHelper returns a PHP array; an empty one encodes
        // as `[]`, never `{}`. The boot probe in E recorded `{}` in error;
        // the oracle emits `[]` (verified 2026-12-09). Match it exactly.
        const metaOut: Record<string, unknown> | unknown[] = Object.keys(meta).length === 0 ? [] : meta;

        response.status(mapped.httpStatus).json({
            message: resolveErrorMessage(mapped.code, mapped.isSafe, mapped.messageParams),
            code: mapped.code,
            errors,
            meta: metaOut,
        });
    }
}
