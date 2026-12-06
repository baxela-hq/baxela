// Builder session (plan §8.4): the Sanctum bearer token and the
// selected store live in localStorage; no cookies. Client-only —
// every accessor guards `window` so server rendering stays inert.

export interface TenantMembership {
  id?: number | string;
  tenant_id?: number | string;
  name?: string;
  [key: string]: unknown;
}

export interface BuilderSession {
  token: string;
  tenantId: string | null;
  memberships: TenantMembership[];
  locale: string;
}

const TOKEN_KEY = "builder.auth.token";
const TENANT_KEY = "builder.auth.tenant_id";
const MEMBERSHIPS_KEY = "builder.auth.memberships";
const LOCALE_KEY = "builder.locale";

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getSession(): BuilderSession | null {
  const store = storage();
  if (!store) return null;
  const token = store.getItem(TOKEN_KEY);
  if (!token) return null;
  let memberships: TenantMembership[] = [];
  try {
    memberships = JSON.parse(store.getItem(MEMBERSHIPS_KEY) ?? "[]") as TenantMembership[];
  } catch {
    memberships = [];
  }
  return {
    token,
    tenantId: store.getItem(TENANT_KEY),
    memberships,
    locale: store.getItem(LOCALE_KEY) ?? "en",
  };
}

export function membershipTenantId(membership: TenantMembership): string | null {
  const value = membership.tenant_id ?? membership.id;
  return value === undefined || value === null ? null : String(value);
}

export function saveSession(args: {
  token: string;
  memberships?: TenantMembership[];
  activeTenantId?: string | number | null;
  locale?: string;
}): void {
  const store = storage();
  if (!store) return;
  store.setItem(TOKEN_KEY, args.token);
  if (args.memberships) store.setItem(MEMBERSHIPS_KEY, JSON.stringify(args.memberships));
  const tenantId =
    args.activeTenantId !== undefined && args.activeTenantId !== null
      ? String(args.activeTenantId)
      : ((args.memberships ?? [])
          .map(membershipTenantId)
          .find((id) => id !== null) ?? null);
  if (tenantId !== null) store.setItem(TENANT_KEY, tenantId);
  if (args.locale) store.setItem(LOCALE_KEY, args.locale);
}

export function setSelectedTenant(tenantId: string): void {
  storage()?.setItem(TENANT_KEY, tenantId);
}

export function setSessionLocale(locale: string): void {
  storage()?.setItem(LOCALE_KEY, locale);
}

export function clearSession(): void {
  const store = storage();
  if (!store) return;
  store.removeItem(TOKEN_KEY);
  store.removeItem(TENANT_KEY);
  store.removeItem(MEMBERSHIPS_KEY);
  // The locale preference survives a sign-out.
}

export function hasSession(): boolean {
  return getSession() !== null;
}
