// Auth module — port of Modules\Auth (K). Wires the 11 installation-level
// entities, the REAL AccessGateway under GATEWAY_TOKENS.AUTH_ACCESS, the
// unified guard stack (token → permission/§3.2 → machine), and the sign-in /
// account flows. See the completion note for the deliberate partials.
import { Module, type OnModuleInit } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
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
import { SignInLockoutRepository } from './repositories/sign-in-lockout.repository';
import { UserDeviceRepository } from './repositories/user-device.repository';
import { OtpCodeRepository } from './repositories/otp-code.repository';
import { SocialAccountRepository } from './repositories/social-account.repository';
import { AccessGatewayImpl } from './gateways/access.gateway.impl';
import { AuthorizeTenantAccess } from './support/authorize-tenant-access';
import { SignInLockoutService } from './services/sign-in-lockout.service';
import { SignInAction } from './actions/public/sign-in.action';
import { CompleteAuthenticationAction } from './actions/public/complete-authentication.action';
import { VerifyTwoFactorAction } from './actions/public/verify-two-factor.action';
import { CompleteTwoFactorEnrollmentAction } from './actions/public/enrollment.action';
import { RequestAccountActivationAction, RequestPasswordResetAction, SignUpAction, VerifyAccountActivationAction, VerifyPasswordResetAction } from './actions/public/otp.actions';
import { GoogleSignInAction } from './actions/public/google.action';
import { AdminAccountActions, ListPermissionsAction } from './actions/admin/account.actions';
import { AdminRoleActions } from './actions/admin/role.actions';
import { AdminUserActions } from './actions/admin/user.actions';
import { SessionActions } from './actions/user/sessions.actions';
import { IssueBuilderTicketAction, RedeemBuilderTicketAction } from './actions/public/sso.actions';
import { BuilderTicketService } from './support/sso/builder-ticket.service';
import { CaslAbilityFactory } from './support/casl-ability.factory';
import { ManageTwoFactorAction } from './actions/user/two-factor.actions';
import { TwoFactorService } from './support/two-factor.service';
import { TwoFactorChallengeService } from './support/two-factor-challenge.service';
import { TwoFactorStateService } from './support/two-factor-state.service';
import { OtpService } from './support/otp.service';
import { SignInNonceService } from './support/google/sign-in-nonce.service';
import { GoogleIdTokenVerifier } from './support/google/google-id-token-verifier';
import { MeAction, SignOutAction } from './actions/user/account.actions';
import { CreateMachineTokenAction, ListMachineTokensAction, RevokeMachineTokenAction } from './actions/admin/machine-token.actions';
import { SignInController } from './controllers/public/sign-in.controller';
import { PublicTwoFactorController } from './controllers/public/two-factor.controller';
import { OtpController } from './controllers/public/otp.controller';
import { GoogleController } from './controllers/public/google.controller';
import { UserAccountController } from './controllers/user/account.controller';
import { UserTwoFactorController } from './controllers/user/two-factor.controller';
import { AdminMachineTokenController } from './controllers/admin/machine-token.controller';
import { UserSessionsController } from './controllers/user/sessions.controller';
import { AdminSsoController, PublicSsoController } from './controllers/user/sessions.controller';
import { AdminAccountController, AdminRoleController } from './controllers/admin/account.controller';
import { AdminUserController } from './controllers/admin/user.controller';
import { RouteNameProbeController } from './controllers/admin/route-probe.controller';
import { MachineProbeController } from './controllers/machine/machine-probe.controller';
import { AuthTokenGuard } from './guards/auth-token.guard';
import { PermissionGuard } from './guards/permission.guard';
import { MachineTokenGuard } from './guards/machine-token.guard';
// Side-effect: register the `auth` error catalog.
import './exceptions/lang/errors';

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
    controllers: [
        SignInController,
        PublicTwoFactorController,
        OtpController,
        GoogleController,
        UserAccountController,
        UserTwoFactorController,
        UserSessionsController,
        AdminMachineTokenController,
        AdminAccountController,
        AdminRoleController,
        AdminUserController,
        AdminSsoController,
        PublicSsoController,
        // Dev-only probes (never registered in production).
        ...(process.env['NODE_ENV'] === 'production' ? [] : [MachineProbeController, RouteNameProbeController]),
    ],
    providers: [
        provideTenantRepository(AuthUserRepository, User),
        provideTenantRepository(AuthRoleRepository, AuthRole),
        provideTenantRepository(AuthPermissionRepository, AuthPermission),
        provideTenantRepository(ModelHasRoleRepository, ModelHasRole),
        provideTenantRepository(ModelHasPermissionRepository, ModelHasPermission),
        provideTenantRepository(RoleHasPermissionRepository, RoleHasPermission),
        provideTenantRepository(SignInLockoutRepository, SignInLockout),
        provideTenantRepository(UserDeviceRepository, UserDevice),
        provideTenantRepository(OtpCodeRepository, OtpCode),
        provideTenantRepository(SocialAccountRepository, SocialAccount),
        AccessGatewayImpl,
        AuthorizeTenantAccess,
        SignInLockoutService,
        SignInAction,
        CompleteAuthenticationAction,
        VerifyTwoFactorAction,
        CompleteTwoFactorEnrollmentAction,
        ManageTwoFactorAction,
        TwoFactorService,
        TwoFactorChallengeService,
        TwoFactorStateService,
        OtpService,
        GoogleSignInAction,
        AdminAccountActions,
        ListPermissionsAction,
        AdminRoleActions,
        AdminUserActions,
        SessionActions,
        IssueBuilderTicketAction,
        RedeemBuilderTicketAction,
        BuilderTicketService,
        CaslAbilityFactory,
        SignInNonceService,
        GoogleIdTokenVerifier,
        SignUpAction,
        RequestAccountActivationAction,
        VerifyAccountActivationAction,
        RequestPasswordResetAction,
        VerifyPasswordResetAction,
        MeAction,
        SignOutAction,
        CreateMachineTokenAction,
        ListMachineTokensAction,
        RevokeMachineTokenAction,
        // Guard order after ResolveTenantGuard: token (401) → permission/§3.2
        // (403) → machine (raw 401). Registered in this order.
        { provide: APP_GUARD, useClass: AuthTokenGuard },
        { provide: APP_GUARD, useClass: PermissionGuard },
        { provide: APP_GUARD, useClass: MachineTokenGuard },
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
