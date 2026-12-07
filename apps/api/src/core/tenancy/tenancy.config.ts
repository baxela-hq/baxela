// Tenancy configuration — port of Modules/Core/config/config.php's
// 'tenancy' + 'trusted_proxies' + 'idempotency' blocks (env-driven).
export const TENANCY_CONFIG = {
    // An unregistered host resolves to the default tenant ONLY on this
    // list. Production ships EMPTY; dev covers loopback names.
    fallbackHosts: (process.env['TENANCY_FALLBACK_HOSTS'] ?? 'localhost,127.0.0.1')
        .split(',')
        .map((h) => h.trim())
        .filter((h) => h.length > 0),
    fallbackTenant: 'default',
    // Admin API hosts where host-based resolution is skipped; the store
    // comes from X-Tenant-Id / membership selection instead.
    centralHosts: (process.env['TENANCY_CENTRAL_HOSTS'] ?? '')
        .split(',')
        .map((h) => h.trim())
        .filter((h) => h.length > 0),
    // Routes allowed to carry the tenant-neutral `onboarding` audience.
    onboardingRoutes: ['api.tenant.onboarding.tenants.store'],
    // Platform-level routes: no audience segment, serve the installation.
    platformRoutes: [
        'api.platform.me',
        'api.notification',
        'api.notification.webpush.vapid-public-key',
        'api.notification.telegram.bot-info',
    ],
    // Admin routes reserved for the platform super-admin (§4.1) — no
    // permission row is ever created for them.
    superAdminOnlyRoutes: ['api.tenant.admin.tenants.', 'api.core.admin.extensions.'],
    domain: {
        coolingOffDays: Number(process.env['TENANCY_DOMAIN_COOLING_OFF_DAYS'] ?? 7),
        verificationTtlHours: Number(process.env['TENANCY_DOMAIN_VERIFICATION_TTL'] ?? 48),
    },
    onboarding: {
        maxTenantsPerUser: Number(process.env['TENANCY_MAX_TENANTS_PER_USER'] ?? 3),
        subdomainBase: process.env['TENANCY_SUBDOMAIN_BASE'] ?? 'localhost',
    },
    trustedProxies: process.env['TRUSTED_PROXIES'] ?? '',
    idempotency: {
        ttlMinutes: Math.max(1, Number(process.env['IDEMPOTENCY_TTL_MINUTES'] ?? 1)),
        // Route name → action whose business transaction stamps the claim
        // (architecture-enforced parity with config('core.idempotency.participants')).
        participants: {
            'api.cart.user.checkout': 'CheckoutAction',
        } as Record<string, string>,
    },
} as const;
