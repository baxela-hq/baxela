import type { ValidationError } from '@nestjs/common';
import { ValidationException } from './validation.exception';

// exceptionFactory for the global ValidationPipe: converts class-validator's
// tree into Laravel's {field: [messages]} shape and throws ValidationException
// (mapped to http.422 by the filter — ExceptionMapper parity).
export function validationExceptionFactory(errors: ValidationError[]): ValidationException {
    const fieldErrors: Record<string, string[]> = {};
    const walk = (items: ValidationError[], prefix = ''): void => {
        for (const item of items) {
            const key = prefix ? `${prefix}.${item.property}` : item.property;
            const messages = Object.values(item.constraints ?? {});
            if (messages.length > 0) {
                fieldErrors[key] = [...(fieldErrors[key] ?? []), ...messages];
            }
            if (item.children?.length) walk(item.children, key);
        }
    };
    walk(errors);
    return new ValidationException(fieldErrors);
}
