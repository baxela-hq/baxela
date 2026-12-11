// RBAC ability factory (K): builds a CASL Ability from the user's spatie
// permission rows for the active team. Exact-name grants become CASL rules;
// the super-admin bypass (Gate::before, AuthServiceProvider.php:46-52) becomes
// `can('manage', 'all')`. Spatie wildcard names (`catalog.admin.*`) cannot be
// expressed as CASL action patterns, so `can()` ALSO consults the ported
// WildcardPermission index (support/wildcard.ts) — the same index userCan
// uses. Unexpected errors propagate (500 envelope parity — no catch-all).
import { Injectable } from '@nestjs/common';
import { Ability, AbilityBuilder } from '@casl/ability';
import { TenantContextService } from '../../../core/tenancy/tenant-context.service';
import { GUARDS } from '../module';
import { ModelHasPermissionRepository } from '../repositories/model-has-permission.repository';
import { ModelHasRoleRepository } from '../repositories/model-has-role.repository';
import { USER_MORPH_TYPE } from '../support/platform-role-assignment';
import { buildWildcardIndex, impliesWildcard, type WildcardIndex } from '../support/wildcard';

/** An Ability whose `can()` also honors spatie wildcard grants. */
export class PermissionAbility extends Ability<[string, string]> {
    /** @internal set by CaslAbilityFactory after build (the wildcard index). */
    wildcardIndex: Record<string, WildcardIndex> = {};

    // The rest-tuple signature matches CASL's CanParameters (any-arity) so the
    // subclass satisfies AbilityFactory<AnyAbility>; subject defaults to 'all'.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    override can(...args: any[]): boolean {
        const [action, subject] = args as [string, string | undefined];
        return super.can(action, subject ?? 'all') || impliesWildcard(action, GUARDS.WEB, this.wildcardIndex);
    }
}

@Injectable()
export class CaslAbilityFactory {
    constructor(
        private readonly modelHasPermissions: ModelHasPermissionRepository,
        private readonly modelHasRoles: ModelHasRoleRepository,
        private readonly context: TenantContextService,
    ) {}

    /** Build the ability for `userId` under the active tenant team (§5). */
    async forUser(userId: number): Promise<PermissionAbility> {
        const builder = new AbilityBuilder(PermissionAbility);

        // Gate::before equivalent — the platform super-admin bypass is
        // team-context-immune (NULL-team role, morph-disciplined pivot).
        if (await this.modelHasRoles.holdsSuperAdmin(userId, USER_MORPH_TYPE, GUARDS.WEB)) {
            builder.can('manage', 'all');
            return builder.build();
        }

        const names = await this.modelHasPermissions.permissionNamesForUser(
            userId,
            USER_MORPH_TYPE,
            this.context.tenantId(),
            GUARDS.WEB,
        );
        for (const name of names) builder.can(name, 'all');
        const ability = builder.build() as PermissionAbility;
        ability.wildcardIndex = buildWildcardIndex(names, GUARDS.WEB);
        return ability;
    }
}
