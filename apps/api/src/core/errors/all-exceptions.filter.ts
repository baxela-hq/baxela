import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { BaseException } from './base.exception';

// Placeholder global filter: renders { code, message, meta } for every error.
// Phase E replaces the body with the byte-exact Laravel envelope
// (format_exception_response) + module lang resolution. Kept minimal now so
// the foundation boots with the pattern wired end-to-end.
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
    private readonly logger = new Logger(AllExceptionsFilter.name);

    catch(exception: unknown, host: ArgumentsHost): void {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse();
        const request = ctx.getRequest();

        const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
        const base = exception instanceof BaseException ? exception : null;
        const payload =
            exception instanceof HttpException ? exception.getResponse() : { message: 'internal server error' };

        this.logger.error(
            `${request.method} ${request.url} -> ${status} ${base?.code ?? 'unhandled'}`,
            exception instanceof Error ? exception.stack : String(exception),
        );

        response.status(status).json({
            code: base?.code ?? 'core.errors.unhandled',
            message: typeof payload === 'string' ? payload : ((payload as { message?: string }).message ?? 'error'),
            meta: base?.meta ?? {},
        });
    }
}
