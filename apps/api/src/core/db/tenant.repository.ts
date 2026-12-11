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
//   TenantMembership booted() hooks (§6.5 Cat 2) → confineTenantWrites() flag:
//   stamp + assertWithinContextTenant            → save()/update()/delete() guards
//   query-builder writes (skip model events)     → DB triggers + enforcement lint
import {
    Repository,
    type EntityManager,
    type EntityTarget,
    type QueryRunner,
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
    /**
     * Installation-level entity whose WRITES are still tenant-confined
     * (§6.5 Category 2 — TenantMembership): stamp null tenant_ids from the
     * context tenant and refuse writes outside MODE_TENANT or touching
     * another store's rows (Laravel's model booted() hooks).
     */
    confineTenantWrites?(): boolean;
}

export abstract class TenantRepository<Entity extends TenantScopedEntity> extends Repository<Entity> {
    /**
     * A copy of this repository bound to another manager (a transaction's).
     * The module-safe transaction seam (K leftover e): actions wrap their
     * writes in `manager.transaction(...)` and fork every repository they use
     * so tenant predicates/stamps run on the transaction's connection.
     */
    fork(manager: EntityManager): this {
        const ctor = this.constructor as new (
            target: EntityTarget<Entity>,
            manager: EntityManager,
            queryRunner?: QueryRunner,
        ) => this;
        return new ctor(this.target, manager);
    }

    /** Override to declare a platform-tier entity (NULL tenant = platform row). */
    protected get isPlatformTier(): boolean {
        const ctor = this.target as unknown as PlatformTierEntityClass;
        return typeof ctor.platformTier === 'function' ? (ctor.platformTier() ?? false) : false;
    }

    /** Platform-tier entity whose writes are tenant-confined anyway. */
    private get confinesTenantWrites(): boolean {
        const ctor = this.target as unknown as PlatformTierEntityClass;
        return typeof ctor.confineTenantWrites === 'function' ? (ctor.confineTenantWrites() ?? false) : false;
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
        // Installation-level rows carry no tenant ownership/stamp (§4.4) —
        // except entities that confine writes to the context tenant anyway.
        if (this.isPlatformTier) {
            const platformList = Array.isArray(entityOrEntities) ? entityOrEntities : [entityOrEntities];
            this.guardConfinedWrites(platformList);
            return super.save(entityOrEntities as T, options);
        }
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

    override async update(
        criteria: FindOptionsWhere<Entity> | FindOptionsWhere<Entity>[],
        partialEntity: QueryDeepPartialEntity<Entity>,
    ): Promise<UpdateResult> {
        if (this.isPlatformTier) {
            await this.assertWithinContextTenant(criteria);
            return super.update(criteria, partialEntity);
        }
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

    override async delete(
        criteria: FindOptionsWhere<Entity> | FindOptionsWhere<Entity>[],
    ): Promise<DeleteResult> {
        if (this.isPlatformTier) {
            await this.assertWithinContextTenant(criteria);
            return super.delete(criteria);
        }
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

    /**
     * confineTenantWrites entities — save() path (Laravel's creating() hook):
     * stamp a null tenant_id from the context tenant, then refuse everything
     * outside MODE_TENANT or rows belonging to another store.
     */
    private guardConfinedWrites(list: Array<DeepPartial<Entity>>): void {
        if (!this.confinesTenantWrites) return;
        const state = currentTenancyState();
        if (state.mode !== TENANT_MODE.TENANT) {
            throw new TenantContextMissingException(this.metadata.name);
        }
        const expected = state.tenantId as number;
        for (const entity of list) {
            const raw = (entity as { tenantId?: number | string | null }).tenantId;
            const given = raw === null || raw === undefined ? null : Number(raw);
            if (given === null) {
                (entity as { tenantId?: number | null }).tenantId = expected;
            } else if (given !== expected) {
                throw new TenantOwnershipException(this.metadata.name, given, expected);
            }
        }
    }

    /**
     * confineTenantWrites entities — update()/delete() path (Laravel loads the
     * model, then its updating()/deleting() hooks assert). Criteria carrying a
     * tenant_id are checked directly; criteria without one are verified per row.
     */
    private async assertWithinContextTenant(
        criteria: FindOptionsWhere<Entity> | FindOptionsWhere<Entity>[],
    ): Promise<void> {
        if (!this.confinesTenantWrites) return;
        const state = currentTenancyState();
        if (state.mode !== TENANT_MODE.TENANT) {
            throw new TenantContextMissingException(this.metadata.name);
        }
        const expected = Number(state.tenantId);
        const wheres = Array.isArray(criteria) ? criteria : [criteria];
        let needsRowCheck = false;
        for (const where of wheres) {
            const raw = (where as Record<string, unknown>)['tenantId'];
            if (raw === undefined) {
                needsRowCheck = true;
            } else if (raw !== null && Number(raw) !== expected) {
                throw new TenantOwnershipException(this.metadata.name, Number(raw), expected);
            }
        }
        if (needsRowCheck) {
            const rows = await super.find({ where: criteria });
            for (const row of rows) {
                const given = row.tenantId === null || row.tenantId === undefined ? null : Number(row.tenantId);
                if (given === null || given !== expected) {
                    throw new TenantOwnershipException(this.metadata.name, given ?? undefined, expected);
                }
            }
        }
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
