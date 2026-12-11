// Port of Admin\Membership\* actions (7) — §6.5 Category 2, ordinary
// MODE_TENANT writes. Identity/RBAC goes through the AccessGateway; the
// membership row is the store's grant. Owner-set mutations re-check the
// last-owner invariant (row-lock deferred to K — see the J.2 note).
import { Injectable, NotFoundException } from '@nestjs/common';
import { getRequestContext } from '../../../../core/context/request-context';
import { TenantContextService } from '../../../../core/tenancy/tenant-context.service';
import { GatewayRegistry } from '../../../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../../core/gateways/tokens';
import type { AccessGateway } from '../../../../core/gateways/interfaces/access.gateway';
import type { TenantMembership } from '../../entities/tenant-membership.entity';
import { TenantMembershipRepository } from '../../repositories/tenant-membership.repository';
import type { MembershipResponse } from '../../mappers/membership.mapper';
import {
    AlreadyMemberException,
    InviteFailedException,
    LastOwnerException,
    MembershipChangeFailedException,
    OwnershipRequiredException,
    RoleSyncFailedException,
} from '../../exceptions/membership.exception';

export const MEMBERSHIP_ACTIONS_FILE = __filename;

function contextTenantId(context: TenantContextService): number {
    const id = context.tenantId();
    if (id === null) throw new Error('Membership operations require a resolved tenant context.');
    return id;
}

function row(membership: TenantMembership, email: string | null): MembershipResponse {
    return {
        id: Number(membership.id),
        user_id: Number(membership.userId),
        email,
        status: membership.status,
        is_owner: membership.isOwner,
        joined_at: membership.joinedAt ? new Date(membership.joinedAt).toISOString() : null,
    };
}

@Injectable()
export class ListMembershipsAction {
    constructor(
        private readonly memberships: TenantMembershipRepository,
        private readonly context: TenantContextService,
        private readonly registry: GatewayRegistry,
    ) {}

    async handle(): Promise<MembershipResponse[]> {
        const tenantId = contextTenantId(this.context);
        const rows = await this.memberships.find({ where: { tenantId }, order: { id: 'ASC' } });
        const access = this.registry.resolve<AccessGateway>(GATEWAY_TOKENS.AUTH_ACCESS, 'AccessGateway');
        const emails = await access.getUserEmailsByIds(rows.map((m) => Number(m.userId)));
        return rows.map((m) => row(m, emails[String(m.userId)] ?? null));
    }
}

@Injectable()
export class InviteMemberAction {
    constructor(
        private readonly memberships: TenantMembershipRepository,
        private readonly context: TenantContextService,
        private readonly registry: GatewayRegistry,
    ) {}

    async handle(email: string): Promise<MembershipResponse> {
        const tenantId = contextTenantId(this.context);
        const access = this.registry.resolve<AccessGateway>(GATEWAY_TOKENS.AUTH_ACCESS, 'AccessGateway');
        try {
            const userId = await access.ensureUserByEmail(email);
            let membership = await this.memberships.findOne({ where: { tenantId, userId } });
            const created = membership === null;
            if (membership === null) {
                membership = await this.memberships.save(
                    this.memberships.create({ tenantId, userId, status: 'invited', isOwner: false, joinedAt: null }),
                );
            } else if (membership.status !== 'suspended') {
                throw new AlreadyMemberException();
            }
            const resolvedEmail = created ? email : (await access.getUserEmailsByIds([userId]))[String(userId)] ?? null;
            return row(membership, resolvedEmail);
        } catch (error) {
            if (error instanceof AlreadyMemberException) throw error;
            throw new InviteFailedException();
        }
    }
}

@Injectable()
export class SetMemberStatusAction {
    constructor(
        private readonly memberships: TenantMembershipRepository,
        private readonly context: TenantContextService,
    ) {}

    async handle(id: string, status: string): Promise<MembershipResponse> {
        const tenantId = contextTenantId(this.context);
        try {
            // SerializesOwnerSet (K leftover d): the store row is locked
            // BEFORE the owner-set check so competing transactions block and
            // re-check instead of both passing a read-committed check.
            return await this.memberships.manager.transaction(async (m) => {
                const locked = (await m.query(`SELECT id FROM tenant_tenants WHERE id = $1 FOR UPDATE`, [
                    tenantId,
                ])) as unknown[];
                if (locked.length === 0) throw new NotFoundException();
                const repo = this.memberships.fork(m);
                const membership = await repo.findOne({ where: { tenantId, id: String(id) } });
                if (membership === null) throw new NotFoundException();
                if (status === 'suspended' && membership.isOwner && membership.status === 'active') {
                    await this.assertOtherActiveOwner(repo, tenantId, Number(id));
                }
                membership.status = status;
                return row(await repo.save(membership), null);
            });
        } catch (error) {
            if (error instanceof NotFoundException || error instanceof LastOwnerException) throw error;
            throw new MembershipChangeFailedException();
        }
    }

    private async assertOtherActiveOwner(
        repo: TenantMembershipRepository,
        tenantId: number,
        excludeId: number,
    ): Promise<void> {
        const owners = await repo.find({ where: { tenantId, isOwner: true, status: 'active' } });
        if (owners.filter((m) => Number(m.id) !== excludeId).length === 0) throw new LastOwnerException();
    }
}

@Injectable()
export class RemoveMemberAction {
    constructor(
        private readonly memberships: TenantMembershipRepository,
        private readonly context: TenantContextService,
    ) {}

    async handle(id: string): Promise<void> {
        const tenantId = contextTenantId(this.context);
        try {
            // SerializesOwnerSet lock (see SetMemberStatusAction).
            await this.memberships.manager.transaction(async (m) => {
                const locked = (await m.query(`SELECT id FROM tenant_tenants WHERE id = $1 FOR UPDATE`, [
                    tenantId,
                ])) as unknown[];
                if (locked.length === 0) throw new NotFoundException();
                const repo = this.memberships.fork(m);
                const membership = await repo.findOne({ where: { tenantId, id: String(id) } });
                if (membership === null) throw new NotFoundException();
                if (membership.isOwner && membership.status === 'active') {
                    const owners = await repo.find({ where: { tenantId, isOwner: true, status: 'active' } });
                    if (owners.filter((o) => Number(o.id) !== Number(id)).length === 0) throw new LastOwnerException();
                }
                await repo.delete({ id: String(id) });
            });
        } catch (error) {
            if (error instanceof NotFoundException || error instanceof LastOwnerException) throw error;
            throw new MembershipChangeFailedException();
        }
    }
}

@Injectable()
export class SyncMemberRolesAction {
    constructor(
        private readonly memberships: TenantMembershipRepository,
        private readonly context: TenantContextService,
        private readonly registry: GatewayRegistry,
    ) {}

    async handle(id: string, roleIds: number[]): Promise<void> {
        const tenantId = contextTenantId(this.context);
        try {
            const membership = await this.memberships.findOne({ where: { tenantId, id: String(id) } });
            if (membership === null) throw new NotFoundException();
            const access = this.registry.resolve<AccessGateway>(GATEWAY_TOKENS.AUTH_ACCESS, 'AccessGateway');
            await access.syncTenantMemberRoles(Number(membership.userId), tenantId, roleIds.map(Number));
        } catch {
            // Laravel wraps every failure here as RoleSyncFailed (including 404).
            throw new RoleSyncFailedException();
        }
    }
}

@Injectable()
export class TransferOwnershipAction {
    constructor(
        private readonly memberships: TenantMembershipRepository,
        private readonly context: TenantContextService,
        private readonly registry: GatewayRegistry,
    ) {}

    async handle(id: string): Promise<MembershipResponse> {
        const tenantId = contextTenantId(this.context);
        const actorId = getRequestContext()?.actorId ?? null;
        try {
            // SerializesOwnerSet lock + grant/revoke in ONE transaction
            // (Laravel TransferOwnershipAction): the store never has zero
            // owners at any committed instant.
            return await this.memberships.manager.transaction(async (m) => {
                const locked = (await m.query(`SELECT id FROM tenant_tenants WHERE id = $1 FOR UPDATE`, [
                    tenantId,
                ])) as unknown[];
                if (locked.length === 0) throw new NotFoundException();
                const repo = this.memberships.fork(m);

                const access = this.registry.resolve<AccessGateway>(GATEWAY_TOKENS.AUTH_ACCESS, 'AccessGateway');
                const actorIsSuperAdmin = actorId !== null ? await access.isPlatformSuperAdmin(actorId) : false;
                if (!actorIsSuperAdmin) {
                    if (actorId === null) throw new OwnershipRequiredException();
                    const actor = await repo.findOne({ where: { tenantId, userId: actorId } });
                    if (actor === null || !actor.isOwner) throw new OwnershipRequiredException();
                }

                const target = await repo.findOne({ where: { tenantId, id: String(id) } });
                if (target === null) throw new NotFoundException();
                if (target.status !== 'active') throw new OwnershipRequiredException({ reason: 'target_not_active' });

                await repo.update({ tenantId }, { isOwner: false });
                await repo.update({ id: String(target.id) }, { isOwner: true });
                target.isOwner = true;
                return row(target, null);
            });
        } catch (error) {
            if (error instanceof OwnershipRequiredException || error instanceof NotFoundException) throw error;
            throw new MembershipChangeFailedException();
        }
    }
}