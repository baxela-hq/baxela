// Port of TenantDomain actions (Admin\TenantDomain\*): list/attach/release/
// challenge/verify. The 5 mutating actions run through CentralOperations
// (§6.5 Category 1). Verification is HTTPS-first, IP-pinned (§9.7).
import { Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { CentralOperationsService } from '../../../../core/tenancy/central-operations';
import { TENANT_DOMAIN_STATUS } from '../../module';
import type { TenantDomain } from '../../entities/tenant-domain.entity';
import { TenantTenantRepository } from '../../repositories/tenant.repository';
import { TenantDomainRepository } from '../../repositories/tenant-domain.repository';
import {
    DomainAlreadyAttachedException,
    DomainAttachmentFailedException,
    DomainCoolingOffException,
    DomainInUseException,
    DomainReleaseFailedException,
    DomainVerificationExpiredException,
    DomainVerificationFailedException,
} from '../../exceptions/tenant.exception';
import {
    AttachTenantDomainOperation,
    IssueDomainChallengeOperation,
    ReleaseTenantDomainOperation,
    VerifyTenantDomainOperation,
} from '../../operations/tenant.operations';
import { CHALLENGE_PATH, DomainVerificationFetcher } from '../../support/domain-verification';

export const TENANT_DOMAIN_ACTIONS_FILE = __filename;

const COOLING_OFF_DAYS = Math.max(1, Number(process.env['TENANCY_DOMAIN_COOLING_OFF_DAYS'] ?? 7));
const VERIFICATION_TTL_HOURS = Math.max(1, Number(process.env['TENANCY_DOMAIN_VERIFICATION_TTL'] ?? 48));

function normalizeDomain(raw: string): string | null {
    const host = raw.toLowerCase().trim().replace(/\.+$/, '');
    return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host) ? host : null;
}

@Injectable()
export class ListTenantDomainsAction {
    constructor(
        private readonly tenants: TenantTenantRepository,
        private readonly domains: TenantDomainRepository,
    ) {}

    async handle(id: string): Promise<TenantDomain[]> {
        const tenant = await this.tenants.findOne({ where: { id: String(id) } });
        if (tenant === null) throw new NotFoundException();
        return this.domains.find({ where: { tenantId: Number(id) }, order: { id: 'ASC' } });
    }
}

@Injectable()
export class AttachTenantDomainAction {
    constructor(
        private readonly central: CentralOperationsService,
        private readonly tenants: TenantTenantRepository,
        private readonly domains: TenantDomainRepository,
    ) {}

    async handle(id: string, data: Record<string, unknown>): Promise<TenantDomain> {
        const op = new AttachTenantDomainOperation(Number(id), String(data['domain'] ?? ''), Boolean(data['is_primary'] ?? false));
        return (await this.central.run(op, AttachTenantDomainAction.name)) as TenantDomain;
    }

    async execute(op: AttachTenantDomainOperation): Promise<TenantDomain> {
        const domain = normalizeDomain(op.domain);
        if (domain === null) throw new DomainAttachmentFailedException();

        const tenant = await this.tenants.findOne({ where: { id: String(op.tenantId) } });
        if (tenant === null) throw new NotFoundException();

        await this.assertAttachable(op.tenantId, domain);
        const isPrimary = op.isPrimary && !(await this.domains.findOne({ where: { tenantId: op.tenantId, isPrimary: true } }));

        try {
            return await this.domains.save(
                this.domains.create({ tenantId: op.tenantId, domain, status: TENANT_DOMAIN_STATUS.PENDING, isPrimary }),
            );
        } catch {
            throw new DomainInUseException();
        }
    }

    private async assertAttachable(tenantId: number, domain: string): Promise<void> {
        const holders = await this.domains.find({ where: { domain } });
        for (const holder of holders) {
            const holderTenantId = Number(holder.tenantId);
            if (holder.status !== TENANT_DOMAIN_STATUS.RELEASED) {
                throw holderTenantId === tenantId ? new DomainAlreadyAttachedException() : new DomainInUseException();
            }
            if (holderTenantId !== tenantId && holder.coolingOffUntil && new Date(holder.coolingOffUntil).getTime() > Date.now()) {
                throw new DomainCoolingOffException({ cooling_off_until: new Date(holder.coolingOffUntil).toISOString() });
            }
        }
    }
}

@Injectable()
export class ReleaseTenantDomainAction {
    constructor(
        private readonly central: CentralOperationsService,
        private readonly domains: TenantDomainRepository,
    ) {}

    async handle(id: string, domainId: string): Promise<void> {
        await this.central.run(new ReleaseTenantDomainOperation(Number(id), Number(domainId)), ReleaseTenantDomainAction.name);
    }

    async execute(op: ReleaseTenantDomainOperation): Promise<TenantDomain> {
        const domain = await this.domains.findOne({ where: { id: String(op.domainId), tenantId: op.tenantId } });
        if (domain === null) throw new NotFoundException();
        if (domain.status === TENANT_DOMAIN_STATUS.RELEASED) return domain;
        try {
            const now = new Date();
            domain.status = TENANT_DOMAIN_STATUS.RELEASED;
            domain.releasedAt = now;
            domain.coolingOffUntil = new Date(now.getTime() + COOLING_OFF_DAYS * 86_400_000);
            domain.isPrimary = false;
            return await this.domains.save(domain);
        } catch {
            throw new DomainReleaseFailedException();
        }
    }
}

export interface DomainChallenge {
    domain: string;
    token: string;
    method: string;
    challenge_url: string;
    expires_at: string;
}

@Injectable()
export class IssueDomainChallengeAction {
    constructor(
        private readonly central: CentralOperationsService,
        private readonly domains: TenantDomainRepository,
    ) {}

    async handle(id: string, domainId: string): Promise<DomainChallenge> {
        return (await this.central.run(
            new IssueDomainChallengeOperation(Number(id), Number(domainId)),
            IssueDomainChallengeAction.name,
        )) as DomainChallenge;
    }

    async execute(op: IssueDomainChallengeOperation): Promise<DomainChallenge> {
        const domain = await this.domains.findOne({ where: { id: String(op.domainId), tenantId: op.tenantId } });
        if (domain === null) throw new NotFoundException();
        if (domain.status !== TENANT_DOMAIN_STATUS.PENDING) throw new DomainVerificationFailedException(409);

        const token = randomBytes(32).toString('hex');
        const expiresAt = new Date(Date.now() + VERIFICATION_TTL_HOURS * 3_600_000);
        domain.verificationTokenHash = createHash('sha256').update(token).digest('hex');
        domain.verificationMethod = 'https';
        domain.verificationExpiresAt = expiresAt;
        const saved = await this.domains.save(domain);

        return {
            domain: saved.domain,
            token,
            method: 'https',
            challenge_url: `https://${saved.domain}${CHALLENGE_PATH}`,
            expires_at: expiresAt.toISOString(),
        };
    }
}

@Injectable()
export class VerifyTenantDomainAction {
    constructor(
        private readonly central: CentralOperationsService,
        private readonly domains: TenantDomainRepository,
        private readonly fetcher: DomainVerificationFetcher,
    ) {}

    async handle(id: string, domainId: string): Promise<TenantDomain> {
        return (await this.central.run(
            new VerifyTenantDomainOperation(Number(id), Number(domainId)),
            VerifyTenantDomainAction.name,
        )) as TenantDomain;
    }

    async execute(op: VerifyTenantDomainOperation): Promise<TenantDomain> {
        const domain = await this.domains.findOne({ where: { id: String(op.domainId), tenantId: op.tenantId } });
        if (domain === null) throw new NotFoundException();
        if (domain.status === TENANT_DOMAIN_STATUS.VERIFIED) return domain;
        if (domain.status !== TENANT_DOMAIN_STATUS.PENDING) throw new DomainVerificationFailedException(409);

        const hash = domain.verificationTokenHash ?? '';
        const expiresAt = domain.verificationExpiresAt;
        if (hash === '' || expiresAt === null || new Date(expiresAt).getTime() < Date.now()) {
            throw new DomainVerificationExpiredException();
        }

        const token = await this.fetcher.fetchToken(domain.domain);
        const providedHash = token ? createHash('sha256').update(token).digest('hex') : '';
        const a = Buffer.from(hash, 'hex');
        const b = Buffer.from(providedHash, 'hex');
        if (a.length === 0 || a.length !== b.length || !timingSafeEqual(a, b)) {
            throw new DomainVerificationFailedException();
        }

        domain.status = TENANT_DOMAIN_STATUS.VERIFIED;
        domain.verifiedAt = new Date();
        domain.verificationTokenHash = null;
        domain.verificationExpiresAt = null;
        return this.domains.save(domain);
    }
}