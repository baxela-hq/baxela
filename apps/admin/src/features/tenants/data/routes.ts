export class FeatureRoutes {
  public static readonly LIST = '/tenants'
  public static readonly SHOW = '/tenants/$id'
  public static readonly MEMBERS = '/members'
  public static readonly ONBOARDING = '/onboarding'

  public static readonly CACHE_KEY = 'tenants'
  public static readonly CACHE_SINGLE_KEY = 'tenant'
  public static readonly MEMBERS_CACHE_KEY = 'tenant-members'
  public static readonly DOMAINS_CACHE_KEY = 'tenant-domains'
}

export class Locales {
  public static readonly SHARED_COMMON = 'shared/common'
  public static readonly TENANT = 'tenant/tenant'
}