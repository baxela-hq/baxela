// Port of IdempotencyMiddleware (multi-tenancy §6.6). Idempotency is
// concurrency control, not just a response cache: a claim is reserved
// before the operation runs (atomic one-statement INSERT … ON CONFLICT DO
// NOTHING with claim_token + expires_at), completed with a fenced UPDATE
// here (never a terminate hook), and never deleted once its business
// transaction committed. Expired uncommitted claims are reclaimed under a
// fencing DELETE (claim_token + status + expires_at + committed_at IS
// NULL guards). Committed-but-responseless claims are 409
// core.idempotency.unresolved — NEVER re-executed.
//
// Laravel attaches this as route middleware; Nest's route-scoped response
// wrapping is the interceptor, so the port is an interceptor applied to
// participating routes (TENANCY_CONFIG.idempotency.participants —
// mandatory participation, architecture-enforced).
import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { randomUUID, createHash } from 'node:crypto';
import { defer, firstValueFrom, type Observable } from 'rxjs';
import type { Response } from 'express';
import { IdempotencyKey, IDEMPOTENCY_STATUS, IDEMPOTENCY_KEY_COLUMNS } from './idempotency-key.entity';
import {
    IdempotencyInProgressException,
    IdempotencyPrincipalMissingException,
    IdempotencyUnresolvedException,
} from './idempotency.exceptions';
import { IdempotencyUnresolvedEvent } from '../events/contracts/tenant/tenant.events';
import { tenantIdForWrite } from '../tenancy/tenant-scoped';
import { TENANCY_CONFIG } from '../tenancy/tenancy.config';
import { getRequestContext } from '../context/request-context';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Request } from 'express';

export const IDEMPOTENCY_REQUEST_HEADER = 'x-idempotency-key';
export const IDEMPOTENCY_RESPONSE_HEADER = 'x-idempotency-response';

export interface IdempotencyClaim {
    id: string;
    token: string;
    tenantId: number;
    principalKey: string;
    key: string;
    committed: boolean;
}

export interface IdempotencyCarrier extends Request {
    idempotencyClaim?: IdempotencyClaim;
    /** Set by IdempotencyCommitMarker.mark() when the business transaction committed. */
    idempotencyCommitted?: boolean;
}

class ReplayOutcome {
    constructor(public readonly response: Record<string, unknown>) {}
}

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
    constructor(
        @InjectRepository(IdempotencyKey) private readonly claims: Repository<IdempotencyKey>,
        private readonly dataSource: DataSource,
        private readonly events: EventEmitter2,
    ) {}

    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
        const req = context.switchToHttp().getRequest<IdempotencyCarrier>();
        const res = context.switchToHttp().getResponse<Response>();

        const key = headerOf(req, IDEMPOTENCY_REQUEST_HEADER);
        if (key === null) {
            return next.handle();
        }

        // defer(): reservation happens inside the observable — thrown 409s
        // reach the exception filter exactly like handler errors.
        return defer(async () => {
            const principalKey = principalOf(req);
            const reserved = await this.reserveOrConflict(key, principalKey);

            if (reserved instanceof ReplayOutcome) {
                // A completed claim replays its stored response verbatim.
                res.setHeader(IDEMPOTENCY_RESPONSE_HEADER, 'true');
                return reserved.response;
            }

            const claim = reserved;
            req.idempotencyClaim = claim;

            let body: unknown;
            try {
                body = await firstValueFrom(next.handle());
            } catch (e) {
                if (req.idempotencyCommitted === true) {
                    // Business work committed but the response failed: the
                    // claim stays exactly where it is — a retry sees
                    // committed_at and is refused, never re-executed.
                    this.unresolved(claim, 'business_response_failed');
                } else {
                    await this.cleanupAfterFailure(claim);
                }
                throw e;
            }

            const updated = await this.complete(claim, body);
            if (updated === 0) {
                // Ownership lost mid-flight; the marker helper threw inside
                // the business transaction if it hadn't committed.
                this.unresolved(claim, 'completion_lost_ownership');
                throw new IdempotencyUnresolvedException({ claim_id: claim.id });
            }
            res.setHeader(IDEMPOTENCY_RESPONSE_HEADER, 'true');
            return body;
        });
    }

    /** Failure cleanup (the Laravel terminate() path): remove only an uncommitted claim, fenced. */
    private async cleanupAfterFailure(claim: IdempotencyClaim): Promise<void> {
        await this.dataSource.query(
            `DELETE FROM ${IDEMPOTENCY_KEY_COLUMNS.TABLE}
             WHERE id = $1 AND tenant_id = $2 AND claim_token = $3
               AND status = $4 AND committed_at IS NULL`,
            [claim.id, String(claim.tenantId), claim.token, IDEMPOTENCY_STATUS.PROCESSING],
        );
    }

    /** One-statement reservation: ON CONFLICT DO NOTHING; conflict → resolution. */
    private async reserveOrConflict(key: string, principalKey: string): Promise<IdempotencyClaim | ReplayOutcome> {
        const claim = await this.reserve(key, principalKey);
        if (claim !== null) return claim;
        return this.conflict(key, principalKey);
    }

    private async reserve(key: string, principalKey: string): Promise<IdempotencyClaim | null> {
        const tenantId = tenantIdForWrite();
        const token = randomUUID();
        const now = new Date();
        const expiresAt = new Date(now.getTime() + this.ttlMinutes() * 60_000);

        // TypeORM 1.x query() returns [rows, affected] for write+RETURNING.
        const [inserted] = await this.dataSource.query(
            `INSERT INTO ${IDEMPOTENCY_KEY_COLUMNS.TABLE}
                (tenant_id, user_id, principal_key, key, status, claim_token, expires_at, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             ON CONFLICT (tenant_id, principal_key, key) DO NOTHING
             RETURNING id`,
            [
                String(tenantId),
                principalKey.startsWith('user:') ? principalKey.slice(5) : null,
                principalKey,
                key,
                IDEMPOTENCY_STATUS.PROCESSING,
                token,
                expiresAt.toISOString(),
                now.toISOString(),
            ],
        );

        if (inserted.length === 0) return null;

        return { id: String(inserted[0]!.id), token, tenantId, principalKey, key, committed: false };
    }

    /** Resolve an existing row after a conflict — replay, 409s, or a fresh claim after fenced reclamation. */
    private async conflict(key: string, principalKey: string): Promise<IdempotencyClaim | ReplayOutcome> {
        const tenantId = tenantIdForWrite();
        let row = await this.lookup(tenantId, principalKey, key);

        if (row === null) {
            // The holder finished and cleaned up between our INSERT and
            // this read — the key is free again.
            const fresh = await this.reserve(key, principalKey);
            if (fresh !== null) return fresh;
            row = await this.lookup(tenantId, principalKey, key);
            if (row === null) throw new IdempotencyInProgressException();
        }

        if (row.status === IDEMPOTENCY_STATUS.COMPLETED) {
            return new ReplayOutcome(row.response ?? {});
        }

        if (row.committedAt !== null) {
            this.unresolved({ id: String(row.id), tenantId }, 'committed_without_response');
            throw new IdempotencyUnresolvedException({ claim_id: String(row.id) });
        }

        // Laravel expired(): a NULL expires_at counts as expired (reclaimable).
        if (row.expiresAt !== null && row.expiresAt.getTime() >= Date.now()) {
            throw new IdempotencyInProgressException();
        }

        // Fenced reclamation: this DELETE serialises against both the
        // completion UPDATE and another reclaimer.
        const [, reclaimed] = await this.dataSource.query(
            `DELETE FROM ${IDEMPOTENCY_KEY_COLUMNS.TABLE}
             WHERE id = $1 AND claim_token = $2 AND status = $3
               AND expires_at < now() AND committed_at IS NULL`,
            [String(row.id), row.claimToken, IDEMPOTENCY_STATUS.PROCESSING],
        );

        if (reclaimed !== 1) {
            throw new IdempotencyInProgressException();
        }

        const fresh = await this.reserve(key, principalKey);
        if (fresh === null) throw new IdempotencyInProgressException();
        return fresh;
    }

    private async lookup(tenantId: number, principalKey: string, key: string): Promise<IdempotencyKey | null> {
        return this.claims.findOne({ where: { tenantId, principalKey, key } as never });
    }

    /** Fenced completion UPDATE — here, never a terminate hook. */
    private async complete(claim: IdempotencyClaim, body: unknown): Promise<number> {
        const [, completed] = await this.dataSource.query(
            `UPDATE ${IDEMPOTENCY_KEY_COLUMNS.TABLE}
             SET status = $1, response = $2, expires_at = now() + make_interval(mins => $3)
             WHERE id = $4 AND tenant_id = $5 AND principal_key = $6 AND key = $7
               AND claim_token = $8 AND status = $9`,
            [
                IDEMPOTENCY_STATUS.COMPLETED,
                JSON.stringify(body ?? {}),
                this.ttlMinutes(),
                claim.id,
                String(claim.tenantId),
                claim.principalKey,
                claim.key,
                claim.token,
                IDEMPOTENCY_STATUS.PROCESSING,
            ],
        );
        return completed ?? 0;
    }

    private unresolved(claim: { id: string; tenantId: number }, reason: string): void {
        this.events.emit(
            IdempotencyUnresolvedEvent.eventName(),
            new IdempotencyUnresolvedEvent(Number(claim.id), claim.tenantId, reason),
        );
    }

    private ttlMinutes(): number {
        return TENANCY_CONFIG.idempotency.ttlMinutes;
    }
}

export function principalOf(req: IdempotencyCarrier): string {
    const actorId = getRequestContext()?.actorId;
    if (actorId !== undefined && actorId !== null) {
        return `user:${actorId}`;
    }
    const token = headerOf(req, 'x-cart-token');
    if (token === null) {
        throw new IdempotencyPrincipalMissingException();
    }
    return `guest:${createHash('sha256').update(token).digest('hex')}`;
}

function headerOf(req: Request, name: string): string | null {
    const value = req.headers[name];
    const raw = Array.isArray(value) ? value[0] : value;
    return typeof raw === 'string' && raw !== '' ? raw : null;
}
