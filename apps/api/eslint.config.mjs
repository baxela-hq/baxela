import base from '../../eslint.config.mjs';

export default [
    ...base,
    {
        // Tenancy enforcement mechanism 2 (multi-tenancy §4.3, layer 0):
        // port of the Laravel architecture test's fail conditions. Feature
        // modules may not touch raw query machinery for tenant-owned
        // tables — only TenantRepository, tenantScopedQb(), or a registered
        // CentralOperations handler. TS lint can't see table names, so the
        // ban is import/call-level in src/modules/** (where the store-owned
        // entities live after their phases); the kernel keeps full access.
        files: ['src/modules/**/*.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    paths: [
                        {
                            name: 'typeorm',
                            importNames: ['Repository', 'EntityManager', 'DataSource', 'createQueryBuilder'],
                            message:
                                "Raw TypeORM query machinery is banned for tenant-owned tables. Use the entity's TenantRepository, tenantScopedQb(), or a registered CentralOperations handler (core/tenancy).",
                        },
                    ],
                },
            ],
            'no-restricted-syntax': [
                'error',
                {
                    selector: "CallExpression[callee.property.name='createQueryBuilder']",
                    message:
                        'Raw query builders are banned in feature modules. Use scopedQb()/tenantScopedQb() so the tenant predicate and write-stamp always apply.',
                },
            ],
        },
    },
    {
        // Even in the kernel, forbid reaching into TenantContext's central
        // mode outside the sanctioned entry (architecture-test parity).
        files: ['src/**'],
        ignores: ['src/core/tenancy/**'],
        rules: {
            'no-restricted-syntax': [
                'error',
                {
                    selector: "MemberExpression[object.name='context'][property.name=/^(central|runCentral)$/]",
                    message: 'MODE_CENTRAL is reachable only through CentralOperations.run() (multi-tenancy §6.5).',
                },
            ],
        },
    },
    {
        // Module seeders run through the DI-free CLI DataSource (tsx), outside
        // the request/tenant-scope path — the raw-access ban targets request
        // handlers. Carve-out added by the Contact pilot (Phase H).
        files: ['src/modules/**/seeders/**/*.ts'],
        rules: {
            'no-restricted-imports': 'off',
            'no-restricted-syntax': 'off',
        },
    },
];
