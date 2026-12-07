import { HttpException } from '@nestjs/common';

// Port of Modules\Core\Exceptions\BaseException — fields are the parity
// contract: {code, httpStatus=400, meta={}, isSafe=true, messageParams=[]}.
// Rendering lives in all-exceptions.filter (format_exception_response parity);
// message resolution in i18n/messages (ExceptionHelper parity).
export class BaseException extends HttpException {
    constructor(
        public readonly code: string,
        public readonly httpStatus: number = 400,
        public readonly meta: Record<string, unknown> = {},
        public readonly isSafe: boolean = true,
        public readonly messageParams: Record<string, unknown> = {},
    ) {
        // Internal payload unused — the filter renders from the public fields.
        super('BaseException', httpStatus);
    }
}
