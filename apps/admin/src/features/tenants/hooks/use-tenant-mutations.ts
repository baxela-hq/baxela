import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { Locales, FeatureRoutes } from '../data/routes'
import {
  type DomainChallenge,
  type DomainForm,
  type Tenant,
  type TenantDomain,
  type TenantForm,
  type TenantStatus,
} from '../data/schema'
import {
  activateTenant,
  attachTenantDomain,
  createTenant,
  deleteTenant,
  issueDomainChallenge,
  releaseTenantDomain,
  suspendTenant,
  verifyTenantDomain,
  updateTenant,
} from '../api/tenants.api'
import { toastApiError } from '../lib/toast-api-error'

export function useSaveTenant() {
  const queryClient = useQueryClient()
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.TENANT)

  return useMutation<Tenant, Error, { id?: number; form: TenantForm }>({
    mutationFn: ({ id, form }) =>
      id ? updateTenant(String(id), form) : createTenant(form),
    onSuccess: async (tenant, { id }) => {
      toast.success(
        tMessage(`success.record.${id ? 'updated' : 'created'}`, {
          name: tLabel('store'),
        }),
      )
      await queryClient.invalidateQueries({ queryKey: [FeatureRoutes.CACHE_KEY] })
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.CACHE_SINGLE_KEY, String(tenant.id)],
      })
    },
    onError: (error) => toastApiError(error, tMessage('error.general')),
  })
}

export function useSetTenantStatus() {
  const queryClient = useQueryClient()
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.TENANT)

  return useMutation<Tenant, Error, { id: number; status: TenantStatus }>({
    mutationFn: ({ id, status }) =>
      status === 'active' ? activateTenant(String(id)) : suspendTenant(String(id)),
    onSuccess: async (tenant) => {
      toast.success(
        tMessage('success.record.updated', { name: tLabel('store') }),
      )
      await queryClient.invalidateQueries({ queryKey: [FeatureRoutes.CACHE_KEY] })
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.CACHE_SINGLE_KEY, String(tenant.id)],
      })
    },
    onError: (error) => toastApiError(error, tMessage('error.general')),
  })
}

export function useDeleteTenant() {
  const queryClient = useQueryClient()
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.TENANT)

  return useMutation<void, Error, number>({
    mutationFn: async (id) => {
      await deleteTenant(String(id))
    },
    onSuccess: async () => {
      toast.success(
        tMessage('success.record.deleted', { name: tLabel('store') }),
      )
      await queryClient.invalidateQueries({ queryKey: [FeatureRoutes.CACHE_KEY] })
    },
    onError: (error) => toastApiError(error, tMessage('error.general')),
  })
}

export function useAttachDomain() {
  const queryClient = useQueryClient()
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.TENANT)

  return useMutation<TenantDomain, Error, { id: number; form: DomainForm }>({
    mutationFn: ({ id, form }) => attachTenantDomain(String(id), form),
    onSuccess: async (_domain, { id }) => {
      toast.success(
        tMessage('success.record.created', { name: tLabel('domain') }),
      )
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.DOMAINS_CACHE_KEY, String(id)],
      })
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.CACHE_SINGLE_KEY, String(id)],
      })
    },
    onError: (error) => toastApiError(error, tMessage('error.general')),
  })
}

export function useChallengeDomain() {
  const queryClient = useQueryClient()
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)

  return useMutation<
    DomainChallenge,
    Error,
    { id: number; domainId: number }
  >({
    mutationFn: ({ id, domainId }) =>
      issueDomainChallenge(String(id), domainId),
    onSuccess: async (_challenge, { id }) => {
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.DOMAINS_CACHE_KEY, String(id)],
      })
    },
    onError: (error) => toastApiError(error, tMessage('error.general')),
  })
}

export function useVerifyDomain() {
  const queryClient = useQueryClient()
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.TENANT)

  return useMutation<TenantDomain, Error, { id: number; domainId: number }>({
    mutationFn: ({ id, domainId }) => verifyTenantDomain(String(id), domainId),
    onSuccess: async (_domain, { id }) => {
      toast.success(
        tMessage('success.record.updated', { name: tLabel('domain') }),
      )
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.DOMAINS_CACHE_KEY, String(id)],
      })
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.CACHE_SINGLE_KEY, String(id)],
      })
    },
    onError: (error) => toastApiError(error, tMessage('error.general')),
  })
}

export function useReleaseDomain() {
  const queryClient = useQueryClient()
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.TENANT)

  return useMutation<void, Error, { id: number; domainId: number }>({
    mutationFn: async ({ id, domainId }) => {
      await releaseTenantDomain(String(id), domainId)
    },
    onSuccess: async (_result, { id }) => {
      toast.success(
        tMessage('success.record.deleted', { name: tLabel('domain') }),
      )
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.DOMAINS_CACHE_KEY, String(id)],
      })
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.CACHE_SINGLE_KEY, String(id)],
      })
    },
    onError: (error) => toastApiError(error, tMessage('error.general')),
  })
}