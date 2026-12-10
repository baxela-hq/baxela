// Enforcement mechanism 1 (multi-tenancy §4.3): the TenantRepository base.
// Every tenant-owned entity's repository extends this; ordinary reads and
// writes automatically carry the tenant predicate and write-stamp.
//
// Coverage table — TenantScopedTrait/TenantScope behavior → mechanism:
//   TenantScope read filter (MODE_TENANT)        → predicate on every read
//   TenantScope CENTRAL passthrough              → no predicate in MODE_CENTRAL
//   TenantScope INACTIVE fail-closed             → throw (platform-tier exempt)
//   creating(): stamp tenant_id                  → save()/insert() stamp
//   creating(): explicit mismatched id → throw   → save() ownership check
//   creating(): platform-tier NULL allowed       → platformTier() entity flag
//   updating(): tenant_id immutability → throw   → update()/save() dirty check
//   query-builder writes (skip model events)     → DB triggers + enforcement lint
import {
    Repository,
    type FindManyOptions,
    type FindOneOptions,
    type SelectQueryBuilder,
    type DeepPartial,
    type SaveOptions,
    type UpdateResult,
    type DeleteResult,
    type FindOptionsWhere,
    type QueryDeepPartialEntity,
} from 'typeorm';
import { TenantContextMissingException, TenantOwnershipException } from '../tenancy/tenancy.exceptions';
import { TENANT_ID_COLUMN, tenantIdForWrite } from '../tenancy/tenant-scoped';
import { currentTenancyState, TENANT_MODE } from '../tenancy/tenant-context.service';

export interface TenantScopedEntity {
    tenantId?: number | null;
}

/** Entities whose NULL tenant_id means a platform row declare this. */
export interface PlatformTierEntityClass {
    platformTier?(): boolean;
}

export abstract class TenantRepository<Entity extends TenantScopedEntity> extends Repository<Entity> {
    /** Override to declare a platform-tier entity (NULL tenant = platform row). */
    protected get isPlatformTier(): boolean {
        const ctor = this.target as unknown as PlatformTierEntityClass;
        return typeof ctor.platformTier === 'function' ? (ctor.platformTier() ?? false) : false;
    }

    /** TenantScope::apply — predicate per mode; INACTIVE fails closed. */
    private tenantPredicate(alias: string): { clause: string; tenantId: number } | null {
        // Installation-level rows are never tenant-filtered, in any mode — the
        // tenancy metadata tables (tenants/domains/memberships) are what the
        // scope filters BY, not rows it scopes (Phase J.2).
        if (this.isPlatformTier) return null;
        const state = currentTenancyState();
        if (state.mode === TENANT_MODE.CENTRAL) return null; // explicit, authorized cross-store
        if (state.mode !== TENANT_MODE.TENANT) throw new TenantContextMissingException(this.metadata.name);
        return { clause: `${alias}.${TENANT_ID_COLUMN} = :__tenant_id`, tenantId: state.tenantId as number };
    }

    override find(options: FindManyOptions<Entity> = {}): Promise<Entity[]> {
        return this.applyScope(this.buildScopedQb(options)).getMany();
    }

    override findAndCount(options: FindManyOptions<Entity> = {}): Promise<[Entity[], number]> {
        return this.applyScope(this.buildScopedQb(options)).getManyAndCount();
    }

    override findOne(options: FindOneOptions<Entity>): Promise<Entity | null> {
        return this.applyScope(this.buildScopedQb(options)).getOne();
    }

    override findOneOrFail(options: FindOneOptions<Entity>): Promise<Entity> {
        return this.applyScope(this.buildScopedQb(options)).getOneOrFail();
    }

    override count(options: FindManyOptions<Entity> = {}): Promise<number> {
        return this.applyScope(this.buildScopedQb(options)).getCount();
    }

    /** The sanctioned scoped builder — Eloquent's global scope for custom chains. */
    scopedQb(alias?: string): SelectQueryBuilder<Entity> {
        return this.applyScope(this.createQueryBuilder(alias));
    }

    override save<T extends DeepPartial<Entity>>(entities: T[], options?: SaveOptions): Promise<T[]>;
    override save<T extends DeepPartial<Entity>>(entity: T, options?: SaveOptions): Promise<T>;
    override save<T extends DeepPartial<Entity>>(entityOrEntities: T | T[], options?: SaveOptions): Promise<T | T[]> {
        // Installation-level rows carry no tenant ownership/stamp (§4.4).
        if (this.isPlatformTier) return super.save(entityOrEntities as T, options);
        const state = currentTenancyState();
        const list = Array.isArray(entityOrEntities) ? entityOrEntities : [entityOrEntities];
        for (const entity of list) {
            // A read-back bigint tenant_id is a string via pg; the context id is
            // a number. Compare numerically (Phase H calibration) or every
            // update path throws a false ownership violation.
            const raw = (entity as { tenantId?: number | string | null }).tenantId;
            const given = raw === null || raw === undefined ? null : Number(raw);
            if (state.mode === TENANT_MODE.TENANT) {
                const expected = state.tenantId as number;
                if (given !== null && given !== expected) {
                    throw new TenantOwnershipException(this.metadata.name, given, expected);
                }
                (entity as { tenantId?: number | null }).tenantId = expected;
            } else if (given === null) {
                if (!this.isPlatformTier) throw new TenantContextMissingException(this.metadata.name);
            }
        }
        return super.save(entityOrEntities as T, options);
    }

    override update(
        criteria: FindOptionsWhere<Entity> | FindOptionsWhere<Entity>[],
        partialEntity: QueryDeepPartialEntity<Entity>,
    ): Promise<UpdateResult> {
        if (this.isPlatformTier) return super.update(criteria, partialEntity);
        if (partialEntity && typeof partialEntity === 'object' && TENANT_ID_COLUMN in (partialEntity as object)) {
            throw new TenantOwnershipException(this.metadata.name); // tenant_id is immutable (§6.8)
        }
        const state = currentTenancyState();
        if (state.mode === TENANT_MODE.CENTRAL) {
            return super.update(criteria, partialEntity);
        }
        const tenantId = tenantIdForWrite();
        const qb = this.createQueryBuilder()
            .update(this.metadata.target as never)
            .set(partialEntity as never)
            .andWhere(`${this.metadata.name}.${TENANT_ID_COLUMN} = :__tenant_id`, { __tenant_id: tenantId });
        this.applyCriteria(qb, criteria);
        return qb.execute().then((r) => ({ raw: r.raw, affected: r.affected }) as UpdateResult);
    }

    override delete(
        criteria: FindOptionsWhere<Entity> | FindOptionsWhere<Entity>[],
    ): Promise<DeleteResult> {
        if (this.isPlatformTier) return super.delete(criteria);
        const state = currentTenancyState();
        if (state.mode === TENANT_MODE.CENTRAL) {
            return super.delete(criteria);
        }
        const tenantId = tenantIdForWrite();
        const qb = this.createQueryBuilder().delete().where('1 = 1');
        this.applyCriteria(qb, criteria);
        qb.andWhere(`${this.metadata.name}.${TENANT_ID_COLUMN} = :__tenant_id`, { __tenant_id: tenantId });
        return qb.execute().then((r) => ({ raw: r.raw, affected: r.affected }) as DeleteResult);
    }

    private buildScopedQb(options: FindManyOptions<Entity> | FindOneOptions<Entity>): SelectQueryBuilder<Entity> {
        const qb = this.createQueryBuilder('__entity').setFindOptions(options as never);
        return qb;
    }

    private applyScope(qb: SelectQueryBuilder<Entity>): SelectQueryBuilder<Entity> {
        const predicate = this.tenantPredicate(qb.alias);
        if (predicate) {
            return qb.andWhere(predicate.clause, { __tenant_id: predicate.tenantId });
        }
        return qb;
    }

    private applyCriteria(
        qb: { andWhere(where: string, params?: Record<string, unknown>): unknown },
        criteria: FindOptionsWhere<Entity> | FindOptionsWhere<Entity>[],
    ): void {
        const list = Array.isArray(criteria) ? criteria : [criteria];
        let index = 0;
        for (const where of list) {
            for (const [key, value] of Object.entries(where as Record<string, unknown>)) {
                const param = `__crit_${index++}`;
                qb.andWhere(`${this.metadata.name}.${key} = :${param}`, { [param]: value });
            }
        }
    }
}
