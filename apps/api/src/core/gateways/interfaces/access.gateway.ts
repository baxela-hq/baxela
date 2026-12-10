// Port of Modules\Core\Contracts\Gateways\Auth\AccessGatewayInterface — the
// Core ⇄ Auth boundary the Tenant module consumes for identity + RBAC. Only
// the methods Tenant actually calls are declared; K/AA/L extend the file as
// other consumers land. Callers resolve it through the GatewayRegistry.
export interface AccessGateway {
    /** Whether the user holds the permission (role-inherited + wildcard). */
    userCan(userId: number, permission: string): Promise<boolean>;

    /** The platform super-admin bypass (NULL-team role, §3.2/§5). */
    isPlatformSuperAdmin(userId: number): Promise<boolean>;

    /** Ids of active staff accounts (users holding any role). */
    adminUserIds(): Promise<number[]>;

    /** Active staff of one store (team-filtered role pivot). */
    tenantAdminUserIds(tenantId: number): Promise<number[]>;

    /** Email addresses for the given user ids (unknown ids absent). */
    getUserEmailsByIds(ids: Array<number | string>): Promise<Record<string, string>>;

    /** User ids for the given emails, keyed by address (unknown absent). */
    getUserIdsByEmails(emails: string[]): Promise<Record<string, number>>;

    /** Every local user id. */
    listUserIds(): Promise<number[]>;

    /** The local user id for an email, creating an inert account if absent. */
    ensureUserByEmail(email: string): Promise<number>;

    /** Lock the user's row for the rest of the transaction (SELECT … FOR UPDATE). */
    lockUser(userId: number): Promise<boolean>;

    /** Seed one store's default roles; returns the owner role id. */
    seedTenantRoles(tenantId: number): Promise<number>;

    /** Assign one role to a user AS the given store (§6.5 Category 2). */
    assignTenantRole(userId: number, tenantId: number, roleId: number): Promise<void>;

    /** Replace a member's role set within one store (§6.5 Category 2). */
    syncTenantMemberRoles(userId: number, tenantId: number, roleIds: number[]): Promise<void>;
}