import { HttpException, HttpStatus } from '@nestjs/common';

// Skeleton only — Phase E extracts the exact Laravel envelope and finalizes
// fields, i18n resolution, and the core.errors.500 fallback for !isSafe.
export class BaseException extends HttpException {
    constructor(
        public readonly code: string,
        public readonly httpStatus: HttpStatus,
        public readonly meta: Record<string, unknown> = {},
        public readonly isSafe: boolean = true,
    ) {
        // The Nest-internal payload is a placeholder; the global filter
        // (all-exceptions.filter.ts) renders the public envelope.
        super({ code, meta, isSafe }, httpStatus);
    }
}
