// The machine-route rejection: a RAW body, NOT the error envelope.
// Port of EnsureMachineToken::reject (EnsureMachineToken.php:53-58).
export class MachineTokenRejectedException extends Error {
    constructor() {
        super('Machine routes require a scoped bearer token.');
        this.name = 'MachineTokenRejectedException';
    }
}

export const MACHINE_TOKEN_REJECTED_BODY = {
    message: 'Machine routes require a scoped bearer token.',
} as const;
