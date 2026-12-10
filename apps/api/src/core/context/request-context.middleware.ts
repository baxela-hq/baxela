import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { runWithContext } from './request-context';

// Bridges the HTTP layer into the ALS store. pino's genReqId already
// normalizes x-request-id; the context mirrors it for services/logs.
@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
    use(req: Request, res: Response, next: NextFunction): void {
        const requestId =
            (req.headers['x-request-id'] as string | undefined) ?? crypto.randomUUID();
        res.setHeader('x-request-id', requestId);
        void runWithContext({ requestId, locale: req.headers['accept-language']?.split(',')[0] }, async () => {
            // next() is sync in Express; the async wrapper only establishes
            // the store for the synchronous portion of the request cycle —
            // controllers resolve the context through the exported getters,
            // which remain valid inside awaited request handling.
            next();
        });
    }
}
