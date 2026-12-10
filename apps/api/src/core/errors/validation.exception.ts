import { BadRequestException } from '@nestjs/common';

// Nest's ValidationPipe throws BadRequestException by default; Laravel's
// ValidationException maps to http.422 with meta.errors = {field: [messages]}.
// The global ValidationPipe is configured (main.ts) with an exceptionFactory
// that throws THIS class so the filter can map it exactly like
// ExceptionMapper maps ValidationException.
export class ValidationException extends BadRequestException {
    constructor(public readonly fieldErrors: Record<string, string[]>) {
        super();
    }
}
