// Route identity (MASTER §4 + Laravel route-name grammar): Nest has no
// named routes, so controllers declare the Laravel route name via this
// decorator. ResolveTenantGuard derives the audience from it (third
// segment of api.{module}.{audience}.{…}); permissions derive from it (K);
// parity specs match on it.
import { SetMetadata } from '@nestjs/common';

export const ROUTE_NAME_METADATA = 'baxela:route-name';

export const RouteName = (name: string) => SetMetadata(ROUTE_NAME_METADATA, name);

export const AUDIENCES = ['admin', 'user', 'public', 'webhook', 'machine', 'onboarding'] as const;
export type Audience = (typeof AUDIENCES)[number] | 'platform';

export function audienceOf(routeName: string, platformRoutes: readonly string[]): Audience {
    const segments = routeName.split('.');
    const audience = segments[2] ?? '';

    if ((AUDIENCES as readonly string[]).includes(audience)) {
        return audience as Audience;
    }

    if (platformRoutes.includes(routeName.replace(/\.+$/, ''))) {
        return 'platform';
    }

    throw new Error(`unclassified route name: ${routeName === '' ? '(unnamed)' : routeName}`);
}
