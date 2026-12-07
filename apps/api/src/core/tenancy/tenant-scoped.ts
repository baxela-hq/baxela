// Ports of TenantQueryScope + TenantWriteStamp (multi-tenancy §4.3
// layer 0): the sanctioned tenant predicate for raw query-builder chains
// and the single sanctioned source of `tenant_id` for bulk writes. Both
// fail closed outside MODE_TENANT.
import { BaseException } from '../errors/base.exception';
import type { SelectQueryBuilder } from 'typeorm';
import { currentTenancyState, TENANT_MODE } from './tenant-context.service';

export const TENANT_ID_COLUMN = 'tenant_id';

/** TenantQueryScope::apply — add the tenant predicate or throw. */
export function tenantScopedQb<T extends object>(qb: SelectQueryBuilder<T>, alias = qb.alias): SelectQueryBuilder<T> {
    const state = currentTenancyState();
    if (state.mode !== TENANT_MODE.TENANT) {
        throw new BaseException('core.tenant.context_missing', 500, {}, false);
    }
    return qb.andWhere(`${alias}.${TENANT_ID_COLUMN} = :tenantScopedQbTenantId`, {
        tenantScopedQbTenantId: state.tenantId,
    });
}

/** TenantWriteStamp::tenantIdForWrite — caller-supplied data must never carry tenant_id. */
export function tenantIdForWrite(): number {
    const state = currentTenancyState();
    if (state.mode !== TENANT_MODE.TENANT) {
        throw new BaseException('core.tenant.context_missing', 500, {}, false);
    }
    return state.tenantId as number;
}
