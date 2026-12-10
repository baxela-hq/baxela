// Port of SetSecurityHeaders (S.3 D1–D3): the two API security headers
// nginx does not set — CSP and conditional HSTS. HSTS only when the
// request is genuinely secure per the trusted-proxy configuration
// (app.set('trust proxy') is wired in main.ts from TRUSTED_PROXIES) —
// never a raw forwarded-header read here.
import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

export const CSP_VALUE = "default-src 'none'; frame-ancestors 'none'";
export const HSTS_VALUE = 'max-age=31536000; includeSubDomains';

@Injectable()
export class SetSecurityHeadersMiddleware implements NestMiddleware {
    use(req: Request, res: Response, next: NextFunction): void {
        res.setHeader('Content-Security-Policy', CSP_VALUE);
        if (req.secure) {
            res.setHeader('Strict-Transport-Security', HSTS_VALUE);
        }
        next();
    }
}
