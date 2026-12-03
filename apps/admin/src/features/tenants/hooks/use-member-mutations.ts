import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { Locales, FeatureRoutes } from '../data/routes'
import {
  type InviteMemberForm,
  type MemberStatus,
  type TenantMember,
} from '../data/schema'
import {
  activateMember,
  inviteMember,
  removeMember,
  suspendMember,
  syncMemberRoles,
  transferOwnership,
} from '../api/members.api'
import { toastApiError } from '../lib/toast-api-error'

export function useInviteMember() {
  const queryClient = useQueryClient()
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.TENANT)

  return useMutation<TenantMember, Error, InviteMemberForm>({
    mutationFn: inviteMember,
    onSuccess: async () => {
      toast.success(
        tMessage('success.record.created', { name: tLabel('member') }),
      )
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.MEMBERS_CACHE_KEY],
      })
    },
    onError: (error) => toastApiError(error, tMessage('error.general')),
  })
}

export function useSetMemberStatus() {
  const queryClient = useQueryClient()
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.TENANT)

  return useMutation<TenantMember, Error, { id: number; status: MemberStatus }>({
    mutationFn: ({ id, status }) =>
      status === 'active' ? activateMember(id) : suspendMember(id),
    onSuccess: async () => {
      toast.success(
        tMessage('success.record.updated', { name: tLabel('member') }),
      )
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.MEMBERS_CACHE_KEY],
      })
    },
    onError: (error) => toastApiError(error, tMessage('error.general')),
  })
}

export function useRemoveMember() {
  const queryClient = useQueryClient()
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.TENANT)

  return useMutation<void, Error, number>({
    mutationFn: async (id) => {
      await removeMember(id)
    },
    onSuccess: async () => {
      toast.success(
        tMessage('success.record.deleted', { name: tLabel('member') }),
      )
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.MEMBERS_CACHE_KEY],
      })
    },
    onError: (error) => toastApiError(error, tMessage('error.general')),
  })
}

export function useTransferOwnership() {
  const queryClient = useQueryClient()
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.TENANT)

  return useMutation<TenantMember, Error, number>({
    mutationFn: transferOwnership,
    onSuccess: async () => {
      toast.success(
        tMessage('success.record.updated', { name: tLabel('owner') }),
      )
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.MEMBERS_CACHE_KEY],
      })
    },
    onError: (error) => toastApiError(error, tMessage('error.general')),
  })
}

export function useSyncMemberRoles() {
  const queryClient = useQueryClient()
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel } = useAppTranslation(Locales.TENANT)

  return useMutation<void, Error, { id: number; roleIds: number[] }>({
    mutationFn: async ({ id, roleIds }) => {
      await syncMemberRoles(id, roleIds)
    },
    onSuccess: async () => {
      toast.success(
        tMessage('success.record.updated', { name: tLabel('roles') }),
      )
      await queryClient.invalidateQueries({
        queryKey: [FeatureRoutes.MEMBERS_CACHE_KEY],
      })
    },
    onError: (error) => toastApiError(error, tMessage('error.general')),
  })
}