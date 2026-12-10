import { HttpException } from '@nestjs/common';
import { BaseException } from './base.exception';
import { ValidationException } from './validation.exception';

// Port of Modules\Core\Exceptions\ExceptionMapper — maps framework errors to
// BaseException with identical codes/statuses.
export function mapException(e: unknown): BaseException {
    if (e instanceof BaseException) return e;

    if (e instanceof ValidationException) {
        return new BaseException('http.422', 422, { errors: e.fieldErrors });
    }

    if (e instanceof HttpException) {
        const status = e.getStatus();
        // Laravel maps AuthenticationException→401, AuthorizationException→403,
        // ModelNotFound→404, generic HttpException→http.{status}; Nest's
        // typed exceptions are all HttpExceptions, so status carries the info.
        return new BaseException(`http.${status}`, status);
    }

    return new BaseException('http.500', 500, {}, false);
}
