// Auth module — port of Modules\Auth (K). Wires the 11 installation-level
// entities and re-registers the REAL AccessGateway under
// GATEWAY_TOKENS.AUTH_ACCESS (replacing the dev stand-in). The token/permission/
// tenant-access/machine guards, the 41 routes and the flows are the remaining
// K work (see the completion note).
import { Module, type OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { provideTenantRepository } from '../../core/db/tenant-repository.provider';
import { GatewayRegistry } from '../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../core/gateways/tokens';
import { User } from './entities/user.entity';
import { AuthPermission } from './entities/permission.entity';
import { AuthRole } from './entities/role.entity';
import { ModelHasRole } from './entities/model-has-role.entity';
import { ModelHasPermission } from './entities/model-has-permission.entity';
import { RoleHasPermission } from './entities/role-has-permission.entity';
import { OtpCode } from './entities/otp-code.entity';
import { SignInLockout } from './entities/sign-in-lockout.entity';
import { SocialAccount } from './entities/social-account.entity';
import { TwoFactorChallenge } from './entities/two-factor-challenge.entity';
import { UserDevice } from './entities/user-device.entity';
import { AuthUserRepository } from './repositories/user.repository';
import { AuthRoleRepository } from './repositories/role.repository';
import { AuthPermissionRepository } from './repositories/permission.repository';
import { ModelHasRoleRepository } from './repositories/model-has-role.repository';
import { ModelHasPermissionRepository } from './repositories/model-has-permission.repository';
import { RoleHasPermissionRepository } from './repositories/role-has-permission.repository';
import { AccessGatewayImpl } from './gateways/access.gateway.impl';

export const AUTH_ENTITIES = [
    User,
    AuthPermission,
    AuthRole,
    ModelHasRole,
    ModelHasPermission,
    RoleHasPermission,
    OtpCode,
    SignInLockout,
    SocialAccount,
    TwoFactorChallenge,
    UserDevice,
] as const;

@Module({
    imports: [TypeOrmModule.forFeature([...AUTH_ENTITIES])],
    providers: [
        provideTenantRepository(AuthUserRepository, User),
        provideTenantRepository(AuthRoleRepository, AuthRole),
        provideTenantRepository(AuthPermissionRepository, AuthPermission),
        provideTenantRepository(ModelHasRoleRepository, ModelHasRole),
        provideTenantRepository(ModelHasPermissionRepository, ModelHasPermission),
        provideTenantRepository(RoleHasPermissionRepository, RoleHasPermission),
        AccessGatewayImpl,
    ],
})
export class AuthModule implements OnModuleInit {
    constructor(
        private readonly registry: GatewayRegistry,
        private readonly access: AccessGatewayImpl,
    ) {}

    onModuleInit(): void {
        this.registry.register(GATEWAY_TOKENS.AUTH_ACCESS, 'AccessGateway', this.access);
    }
}
