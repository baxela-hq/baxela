import { z } from 'zod'

export type TenantStatus = 'active' | 'suspended'

export type TenantDomainStatus = 'pending' | 'verified' | 'released'

export interface TenantDomain {
  id: number
  tenant_id: number
  domain: string
  status: TenantDomainStatus
  is_primary: boolean
  verified_at: string | null
  verification_method: string | null
  verification_expires_at: string | null
  released_at: string | null
  cooling_off_until: string | null
}

export interface DomainChallenge {
  domain: string
  token: string
  method: string
  challenge_url: string
  expires_at: string
}

export interface Tenant {
  id: number
  name: string
  slug: string
  email: string
  status: TenantStatus
  created_at: string
  updated_at: string
  domains?: TenantDomain[]
}

export type MemberStatus = 'active' | 'invited' | 'suspended'

export interface TenantMember {
  id: number
  user_id: number
  email: string | null
  status: MemberStatus
  is_owner: boolean
  joined_at: string | null
}

export interface TenantForm {
  name: string
  email: string
  slug: string
}

export interface OnboardingForm {
  name: string
  slug: string
}

export interface InviteMemberForm {
  email: string
}

export interface DomainForm {
  domain: string
  is_primary: boolean
}

const slugPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])$/

export const tenantFormSchema = z.object({
  name: z.string().min(1).max(255),
  email: z.string().email().max(255),
  slug: z
    .string()
    .min(1)
    .max(63)
    .regex(slugPattern, 'form.errors.invalid-slug'),
})

export const onboardingFormSchema = z.object({
  name: z.string().min(1).max(255),
  slug: z
    .string()
    .min(1)
    .max(63)
    .regex(slugPattern, 'form.errors.invalid-slug'),
})

export const inviteMemberFormSchema = z.object({
  email: z.string().email().max(255),
})

export const domainFormSchema = z.object({
  domain: z
    .string()
    .min(1)
    .max(253)
    .regex(
      /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/,
      'form.errors.invalid-domain',
    ),
  is_primary: z.boolean(),
})

export const defaultTenantValues: TenantForm = {
  name: '',
  email: '',
  slug: '',
}

export const defaultOnboardingValues: OnboardingForm = {
  name: '',
  slug: '',
}

export const defaultInviteValues: InviteMemberForm = {
  email: '',
}

export const defaultDomainValues: DomainForm = {
  domain: '',
  is_primary: false,
}