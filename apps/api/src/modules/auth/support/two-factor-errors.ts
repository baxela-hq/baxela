// Shared 2FA error factories (S.1) — Laravel's AuthException static factories.
import { BaseException } from '../../../core/errors/base.exception';
import { AUTH_CODES } from '../exceptions/auth.exception';

export const challengeInvalid = (): BaseException => new BaseException(AUTH_CODES.TWO_FACTOR_CHALLENGE_INVALID, 400);
export const invalidCode = (): BaseException => new BaseException(AUTH_CODES.TWO_FACTOR_INVALID_CODE, 400);
export const notEnrolled = (): BaseException => new BaseException(AUTH_CODES.TWO_FACTOR_NOT_ENROLLED, 400);
export const alreadyEnrolled = (): BaseException => new BaseException(AUTH_CODES.TWO_FACTOR_ALREADY_ENROLLED, 400);
