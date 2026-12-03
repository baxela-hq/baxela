import { type MemberStatus, type TenantDomainStatus, type TenantStatus } from './schema'

/** Badge classes for tenant statuses. */
export const tenantStatusClasses: Record<TenantStatus, string> = {
  active:
    'border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  suspended:
    'border-transparent bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
}

/** Badge classes for membership statuses. */
export const memberStatusClasses: Record<MemberStatus, string> = {
  active:
    'border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  invited:
    'border-transparent bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  suspended:
    'border-transparent bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
}

/** Badge classes for domain statuses. */
export const domainStatusClasses: Record<TenantDomainStatus, string> = {
  pending:
    'border-transparent bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  verified:
    'border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  released:
    'border-transparent bg-muted text-muted-foreground',
}