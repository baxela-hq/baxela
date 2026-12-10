// Shared column constants — port of Modules\Core\Schemas\Shared\*Trait.
// Spread into entity const objects (ADR-013); never hardcode column names.
export const PK = { ID: 'id' } as const;

export const PK_AND_TIMESTAMPS = {
    ID: 'id',
    CREATED_AT: 'created_at',
    UPDATED_AT: 'updated_at',
} as const;

export const PK_AND_CREATED_AT = {
    ID: 'id',
    CREATED_AT: 'created_at',
} as const;

export const SOFT_DELETE = {
    DELETED_AT: 'deleted_at',
} as const;

export const TENANT_COLUMN = {
    TENANT_ID: 'tenant_id',
} as const;
