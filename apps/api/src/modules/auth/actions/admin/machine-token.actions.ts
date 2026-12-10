// Port of Modules\Auth\Http\Controllers\Admin\Token\{Create,List,Revoke}
// MachineTokenController. Audit rows (Modules\Audit) are NOT written — the
// Audit module ports in phase AC; the actions are the seam for the contract
// events then (documented deviation).
import { Injectable, NotFoundException } from '@nestjs/common';
import { BaseException } from '../../../../core/errors/base.exception';
import { USER_MORPH_TYPE } from '../../../../core/auth/user-morph';
import { TokenService, type IssuedToken } from '../../../../core/auth/token.service';
import type { MachineTokenRow } from '../../../../core/auth/token.service';
import { TenantContextService } from '../../../../core/tenancy/tenant-context.service';
import type { MachineTokenDto } from '../../dto/machine-token.dto';
import { AuthUserRepository } from '../../repositories/user.repository';

@Injectable()
export class CreateMachineTokenAction {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly tokens: TokenService,
        private readonly context: TenantContextService,
    ) {}

    async handle(dto: MachineTokenDto): Promise<IssuedToken> {
        // MachineTokenRequest's Rule::exists → 422 (not a 404).
        if (!(await this.users.existsById(dto.user_id))) {
            throw new BaseException('http.422', 422, { errors: { user_id: ['The selected user id is invalid.'] } });
        }

        const tenantId = this.context.tenantId();
        if (tenantId === null) throw new BaseException('core.tenant.context_missing', 500, {}, false);

        return this.tokens.issue({
            tokenableType: USER_MORPH_TYPE,
            tokenableId: dto.user_id,
            name: dto.name,
            abilities: dto.abilities,
            expiresAt: new Date(Date.now() + dto.expires_days * 86_400_000),
            tenantId,
        });
    }
}

@Injectable()
export class ListMachineTokensAction {
    constructor(private readonly tokens: TokenService) {}
    async handle(): Promise<MachineTokenRow[]> {
        return this.tokens.listMachineTokens();
    }
}

@Injectable()
export class RevokeMachineTokenAction {
    constructor(private readonly tokens: TokenService) {}
    async handle(id: string): Promise<void> {
        const row = await this.tokens.findById(id);
        if (row === null) throw new NotFoundException();
        await this.tokens.revoke(id);
    }
}
