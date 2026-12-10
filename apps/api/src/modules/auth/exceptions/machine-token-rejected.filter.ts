// Renders the RAW machine-token 401 body (EnsureMachineToken.php:53-58) —
// deliberately NOT the {message,code,errors,meta} envelope. Registered in
// main.ts AHEAD of AllExceptionsFilter so it matches MachineTokenRejected
// before the catch-all.
import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { MachineTokenRejectedException, MACHINE_TOKEN_REJECTED_BODY } from './machine-token-rejected.exception';

@Catch(MachineTokenRejectedException)
export class MachineTokenRejectedFilter implements ExceptionFilter {
    catch(_exception: MachineTokenRejectedException, host: ArgumentsHost): void {
        host.switchToHttp().getResponse<Response>().status(HttpStatus.UNAUTHORIZED).json(MACHINE_TOKEN_REJECTED_BODY);
    }
}
