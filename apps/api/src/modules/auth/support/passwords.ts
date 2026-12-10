// Port of Laravel's password default used by AccessGateway::ensureUserByEmail:
// `Str::password(32)` fed through the User model's `hashed` cast (bcrypt).
// config/hashing.php is absent in the app, so the framework default applies —
// bcrypt, rounds 12. The generated plaintext is inert: the account is created
// with is_active = false and the sign-in path re-checks is_active under a row
// lock, so nobody can authenticate against it, and the random password is
// unguessable (AccessGateway.php:112-121).
import { randomInt } from 'node:crypto';
import { hashSync } from 'bcryptjs';

const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const NUMBERS = '0123456789';
const SYMBOLS = '~!#$%^&*()-_.,<>?/\\{}[]|:;';
const ALL = LETTERS + NUMBERS + SYMBOLS;

/** Same contract as Str::password($length): one char from each enabled pool, then filled and shuffled. */
export function randomPassword(length = 32): string {
    if (length <= 0) return '';
    const picks = [
        LETTERS[randomInt(0, LETTERS.length)],
        NUMBERS[randomInt(0, NUMBERS.length)],
        SYMBOLS[randomInt(0, SYMBOLS.length)],
    ];
    while (picks.length < length) picks.push(ALL[randomInt(0, ALL.length)]);
    // Fisher–Yates (Str::password shuffles before imploding).
    for (let i = picks.length - 1; i > 0; i--) {
        const j = randomInt(0, i + 1);
        [picks[i], picks[j]] = [picks[j]!, picks[i]!];
    }
    return picks.join('').slice(0, length);
}

/** The `hashed` cast: bcrypt, rounds 12 (Laravel BcryptHasher default). */
export function hashPassword(plain: string): string {
    return hashSync(plain, 12);
}
