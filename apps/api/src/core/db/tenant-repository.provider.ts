// DI wiring for TenantRepository subclasses.
//
// The loop (MASTER §5 step 4) requires a TenantRepository per tenant-owned
// entity, but modules may not import Repository/EntityManager/DataSource from
// 'typeorm' (tenancy enforcement mechanism 2, eslint.config.mjs). This kernel
// helper bridges the gap: a module declares its repository class + entity and
// this binds it to the app DataSource. Phase H (Contact pilot) is the first
// consumer; the pattern is part of the calibration.
import { getDataSourceToken } from '@nestjs/typeorm';
import type { Provider } from '@nestjs/common';
import type { DataSource, EntityTarget, QueryRunner } from 'typeorm';
import type { TenantRepository, TenantScopedEntity } from './tenant.repository';

/** TypeORM's Repository constructor shape, specialised to a TenantRepository. */
export type TenantRepositoryClass<Entity extends TenantScopedEntity, Repo extends TenantRepository<Entity>> = new (
    target: EntityTarget<Entity>,
    manager: DataSource['manager'],
    queryRunner?: QueryRunner,
) => Repo;

/** Provide a TenantRepository subclass bound to the application DataSource. */
export function provideTenantRepository<Entity extends TenantScopedEntity, Repo extends TenantRepository<Entity>>(
    repository: TenantRepositoryClass<Entity, Repo>,
    entity: EntityTarget<Entity>,
): Provider {
    return {
        provide: repository,
        useFactory: (dataSource: DataSource) => new repository(entity, dataSource.manager),
        inject: [getDataSourceToken()],
    };
}
