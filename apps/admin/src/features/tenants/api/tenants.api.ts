import { deleteRequest, getRequest, patchRequest, postRequest } from '@/shared/lib/api-client'
import { type AllResponse, type SingleResponse } from '@/shared/types/common.types'
import {
  type DomainChallenge,
  type DomainForm,
  type Tenant,
  type TenantDomain,
  type TenantForm,
} from '../data/schema'

const BASE_URL = 'tenant/admin/tenants'

export async function fetchTenants(): Promise<Tenant[]> {
  const { data } = await getRequest<AllResponse<Tenant>>(BASE_URL)
  return data
}

export async function fetchOneTenant(id: string): Promise<Tenant> {
  const { data } = await getRequest<SingleResponse<Tenant>>(`${BASE_URL}/${id}`)
  return data
}

export async function createTenant(form: TenantForm): Promise<Tenant> {
  const { data } = await postRequest<SingleResponse<Tenant>, TenantForm>(
    BASE_URL,
    form,
  )
  return data
}

export async function updateTenant(
  id: string,
  form: TenantForm,
): Promise<Tenant> {
  const { data } = await patchRequest<SingleResponse<Tenant>, TenantForm>(
    `${BASE_URL}/${id}`,
    form,
  )
  return data
}

export async function suspendTenant(id: string): Promise<Tenant> {
  const { data } = await postRequest<
    SingleResponse<Tenant>,
    Record<string, never>
  >(`${BASE_URL}/${id}/suspend`, {})
  return data
}

export async function activateTenant(id: string): Promise<Tenant> {
  const { data } = await postRequest<
    SingleResponse<Tenant>,
    Record<string, never>
  >(`${BASE_URL}/${id}/activate`, {})
  return data
}

export function deleteTenant(id: string) {
  return deleteRequest(`${BASE_URL}/${id}`)
}

export async function fetchTenantDomains(id: string): Promise<TenantDomain[]> {
  const { data } = await getRequest<AllResponse<TenantDomain>>(
    `${BASE_URL}/${id}/domains`,
  )
  return data
}

export async function attachTenantDomain(
  id: string,
  form: DomainForm,
): Promise<TenantDomain> {
  const { data } = await postRequest<SingleResponse<TenantDomain>, DomainForm>(
    `${BASE_URL}/${id}/domains`,
    form,
  )
  return data
}

export function releaseTenantDomain(id: string, domainId: number) {
  return deleteRequest(`${BASE_URL}/${id}/domains/${domainId}`)
}

export async function issueDomainChallenge(
  id: string,
  domainId: number,
): Promise<DomainChallenge> {
  const { data } = await postRequest<
    SingleResponse<DomainChallenge>,
    Record<string, never>
  >(`${BASE_URL}/${id}/domains/${domainId}/challenge`, {})
  return data
}

export async function verifyTenantDomain(
  id: string,
  domainId: number,
): Promise<TenantDomain> {
  const { data } = await postRequest<
    SingleResponse<TenantDomain>,
    Record<string, never>
  >(`${BASE_URL}/${id}/domains/${domainId}/verify`, {})
  return data
}