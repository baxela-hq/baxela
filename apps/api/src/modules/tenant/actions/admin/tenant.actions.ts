// Port of Tenant actions (Admin\Tenant\*): 7 actions. The 4 mutating actions
// run through CentralOperations (§6.5 Category 1) with the action as the only
// authorized caller and a mandatory reason.
import { Injectable, NotFoundException } from '@nestjs/common';
import { CentralOperationsService } from '../../../../core/tenancy/central-operations';
import { TENANT_STATUS } from '../../module';
import type { Tenant } from '../../entities/tenant.entity';
import type { TenantDomain } from '../../entities/tenant-domain.entity';
import { TenantTenantRepository } from '../../repositories/tenant.repository';
import { TenantDomainRepository } from '../../repositories/tenant-domain.repository';
import {
    TenantCreationFailedException,
    TenantDeletionFailedException,
    TenantSlugTakenException,
    TenantStatusChangeFailedException,
    TenantUpdateFailedException,
} from '../../exceptions/tenant.exception';
import {
    CreateTenantOperation,
    DeleteTenantOperation,
    SetTenantStatusOperation,
    UpdateTenantOperation,
} from '../../operations/tenant.operations';

export const TENANT_ACTIONS_FILE = __filename;

function isSlugViolation(error: unknown): boolean {
    return error instanceof Error && /_slug_unique/.test(error.message);
}

@Injectable()
export class ListTenantsAction {
    constructor(
        private readonly tenants: TenantTenantRepository,
        private readonly domains: TenantDomainRepository,
    ) {}

    async handle(): Promise<Array<{ tenant: Tenant; domains: TenantDomain[] }>> {
        const tenants = await this.tenants.find({ order: { id: 'ASC' } });
        const domains = await this.domains.find({ order: { id: 'ASC' } });
        return tenants.map((tenant) => ({
            tenant,
            domains: domains.filter((d) => String(d.tenantId) === String(tenant.id)),
        }));
    }
}

@Injectable()
export class CreateTenantAction {
    constructor(
        private readonly central: CentralOperationsService,
        private readonly tenants: TenantTenantRepository,
    ) {}

    async handle(data: Record<string, unknown>): Promise<Tenant> {
        return (await this.central.run(new CreateTenantOperation(data), CreateTenantAction.name)) as Tenant;
    }

    async execute(op: CreateTenantOperation): Promise<Tenant> {
        try {
            return await this.tenants.save(
                this.tenants.create({
                    name: op.data['name'] as string,
                    slug: op.data['slug'] as string,
                    email: op.data['email'] as string,
                    status: TENANT_STATUS.ACTIVE,
                }),
            );
        } catch (error) {
            if (isSlugViolation(error)) throw new TenantSlugTakenException();
            throw new TenantCreationFailedException();
        }
    }
}

@Injectable()
export class ShowTenantAction {
    constructor(
        private readonly tenants: TenantTenantRepository,
        private readonly domains: TenantDomainRepository,
    ) {}

    async handle(id: string): Promise<{ tenant: Tenant; domains: TenantDomain[] }> {
        const tenant = await this.tenants.findOne({ where: { id: String(id) } });
        if (tenant === null) throw new NotFoundException();
        const domains = await this.domains.find({ where: { tenantId: Number(id) }, order: { id: 'ASC' } });
        return { tenant, domains };
    }
}

@Injectable()
export class UpdateTenantAction {
    constructor(
        private readonly central: CentralOperationsService,
        private readonly tenants: TenantTenantRepository,
    ) {}

    async handle(id: string, data: Record<string, unknown>): Promise<Tenant> {
        return (await this.central.run(new UpdateTenantOperation(Number(id), data), UpdateTenantAction.name)) as Tenant;
    }

    async execute(op: UpdateTenantOperation): Promise<Tenant> {
        try {
            const tenant = await this.tenants.findOne({ where: { id: String(op.tenantId) } });
            // Laravel wraps findOrFail too (tenant.tenant.update_failed, 400).
            if (tenant === null) throw new TenantUpdateFailedException();
            tenant.name = op.data['name'] as string;
            tenant.email = op.data['email'] as string;
            return await this.tenants.save(tenant);
        } catch (error) {
            if (error instanceof TenantUpdateFailedException) throw error;
            throw new TenantUpdateFailedException();
        }
    }
}

@Injectable()
export class SetTenantStatusAction {
    constructor(
        private readonly central: CentralOperationsService,
        private readonly tenants: TenantTenantRepository,
    ) {}

    async handle(id: string, status: string): Promise<Tenant> {
        if (status !== TENANT_STATUS.ACTIVE && status !== TENANT_STATUS.SUSPENDED) {
            throw new TenantStatusChangeFailedException();
        }
        return (await this.central.run(new SetTenantStatusOperation(Number(id), status), SetTenantStatusAction.name)) as Tenant;
    }

    async execute(op: SetTenantStatusOperation): Promise<Tenant> {
        try {
            const tenant = await this.tenants.findOne({ where: { id: String(op.tenantId) } });
            // Laravel wraps findOrFail too (tenant.tenant.status_change_failed).
            if (tenant === null) throw new TenantStatusChangeFailedException();
            tenant.status = op.status;
            return await this.tenants.save(tenant);
        } catch (error) {
            if (error instanceof TenantStatusChangeFailedException) throw error;
            throw new TenantStatusChangeFailedException();
        }
    }
}

@Injectable()
export class DeleteTenantAction {
    constructor(
        private readonly central: CentralOperationsService,
        private readonly tenants: TenantTenantRepository,
    ) {}

    async handle(id: string): Promise<Tenant> {
        return (await this.central.run(new DeleteTenantOperation(Number(id)), DeleteTenantAction.name)) as Tenant;
    }

    async execute(op: DeleteTenantOperation): Promise<Tenant> {
        try {
            const tenant = await this.tenants.findOne({ where: { id: String(op.tenantId) } });
            // Laravel's execute() wraps EVERY failure (incl. findOrFail's
            // ModelNotFound) in DeletionFailedException — a missing tenant is
            // a 400 tenant.tenant.deletion_failed, NOT a 404 (golden-proven).
            if (tenant === null) throw new TenantDeletionFailedException();
            await this.tenants.softDelete(String(op.tenantId));
            tenant.deletedAt = new Date();
            return tenant;
        } catch (error) {
            if (error instanceof TenantDeletionFailedException) throw error;
            throw new TenantDeletionFailedException();
        }
    }
}