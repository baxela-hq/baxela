import {
  deleteRequest,
  getRequest,
  postRequest,
  putRequest,
} from '@/shared/lib/api-client'
import { type AllResponse, type SingleResponse } from '@/shared/types/common.types'
import { type InviteMemberForm, type TenantMember } from '../data/schema'

const BASE_URL = 'tenant/admin/memberships'

export async function fetchMemberships(): Promise<TenantMember[]> {
  const { data } = await getRequest<AllResponse<TenantMember>>(BASE_URL)
  return data
}

export async function inviteMember(
  form: InviteMemberForm,
): Promise<TenantMember> {
  const { data } = await postRequest<SingleResponse<TenantMember>, InviteMemberForm>(
    BASE_URL,
    form,
  )
  return data
}

export async function activateMember(id: number): Promise<TenantMember> {
  const { data } = await postRequest<
    SingleResponse<TenantMember>,
    Record<string, never>
  >(`${BASE_URL}/${id}/activate`, {})
  return data
}

export async function suspendMember(id: number): Promise<TenantMember> {
  const { data } = await postRequest<
    SingleResponse<TenantMember>,
    Record<string, never>
  >(`${BASE_URL}/${id}/suspend`, {})
  return data
}

export async function transferOwnership(id: number): Promise<TenantMember> {
  const { data } = await postRequest<
    SingleResponse<TenantMember>,
    Record<string, never>
  >(`${BASE_URL}/${id}/transfer-ownership`, {})
  return data
}

export function syncMemberRoles(id: number, roleIds: number[]) {
  return putRequest<null, { role_ids: number[] }>(`${BASE_URL}/${id}/roles`, {
    role_ids: roleIds,
  })
}

export function removeMember(id: number) {
  return deleteRequest(`${BASE_URL}/${id}`)
}