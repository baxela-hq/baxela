import { postRequest } from '@/shared/lib/api-client'
import { type SingleResponse } from '@/shared/types/common.types'
import { type OnboardingForm, type Tenant } from '../data/schema'

/** `POST /api/v1/onboarding/tenants` — the tenant-neutral onboarding audience. */
export async function provisionTenant(form: OnboardingForm): Promise<Tenant> {
  const { data } = await postRequest<SingleResponse<Tenant>, OnboardingForm>(
    'onboarding/tenants',
    form,
    // Never carry X-Tenant-Id on the onboarding audience (§3.1).
    { tenantNeutral: true },
  )
  return data
}