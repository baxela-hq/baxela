import { getRequest, patchRequest } from '@/shared/lib/api-client'
import { type AllResponse } from '@/shared/types/common.types'
import type { Setting, SettingRequest, ThemeRegistryEntry } from '../data/schema'

const BASE_URL = 'setting/admin/settings'

export async function updateSettings(
  request: SettingRequest[]
): Promise<Setting[]> {
  const { data } = await patchRequest<AllResponse<Setting>, SettingRequest[]>(
    BASE_URL,
    request
  )
  return data as Setting[]
}

export async function fetchSettings(queryParams = {}): Promise<Setting[]> {
  const { data } = await getRequest<AllResponse<Setting>>(BASE_URL, queryParams)
  return data as Setting[]
}

// The storefront theme registry (contracts/themes.json's projection).
// The theme picker renders from this list — the admin keeps no
// hand-maintained copy in sync with the storefront.
export async function fetchThemeRegistry(): Promise<ThemeRegistryEntry[]> {
  const { data } = await getRequest<AllResponse<ThemeRegistryEntry>>(
    'setting/admin/theme-registry'
  )
  return data as ThemeRegistryEntry[]
}

// Grouped PHP timezone identifiers { region: identifiers[] } — the
// timezone dropdown's options (computed server-side, no storage).
export async function fetchTimezones(): Promise<Record<string, string[]>> {
  const { data } = await getRequest<{ data: Record<string, string[]> }>(
    'core/admin/timezones'
  )
  return data
}
