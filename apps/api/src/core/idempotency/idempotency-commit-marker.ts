// Port of IdempotencyCommitMarker — called by the participating action
// INSIDE its business transaction: the fenced committed_at UPDATE joins
// the business write in one commit by force (0 rows → throw → rollback).
// IdempotencyUnresolvedException on lost ownership means the claim can
// never be reclaimed as a clean retry.
import { DataSource } from 'typeorm';
import { IdempotencyUnresolvedException } from './idempotency.exceptions';
import { IDEMPOTENCY_KEY_COLUMNS } from './idempotency-key.entity';
import type { IdempotencyCarrier } from './idempotency.interceptor';

export class IdempotencyCommitMarker {
    constructor(private readonly dataSource: DataSource) {}

    async mark(req: IdempotencyCarrier): Promise<void> {
        const claim = req.idempotencyClaim;
        if (claim === undefined) return;

        const updated = await this.markRaw(claim.id, claim.tenantId, claim.principalKey, claim.key, claim.token);

        if (updated !== 1) {
            throw new IdempotencyUnresolvedException({ claim_id: claim.id });
        }

        req.idempotencyCommitted = true;
    }

    private async markRaw(id: string, tenantId: number, principalKey: string, key: string, token: string): Promise<number> {
        const [, marked] = await this.dataSource.query(
            `UPDATE ${IDEMPOTENCY_KEY_COLUMNS.TABLE}
             SET committed_at = now()
             WHERE id = $1 AND tenant_id = $2 AND principal_key = $3 AND key = $4
               AND claim_token = $5 AND committed_at IS NULL`,
            [id, String(tenantId), principalKey, key, token],
        );
        return marked ?? 0;
    }
}
