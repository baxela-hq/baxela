import { useState } from 'react'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Header } from '@/components/layout/header'
import { HeaderActions } from '@/components/layout/header-actions'
import { Search } from '@/components/search'
import { Main } from '@/components/layout/main'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { useHasPermission } from '@/shared/hooks/use-permissions'
import { memberStatusClasses } from './data/data'
import { Locales } from './data/routes'
import {
  inviteMemberFormSchema,
  type TenantMember,
} from './data/schema'
import {
  useInviteMember,
  useRemoveMember,
  useSetMemberStatus,
  useTransferOwnership,
} from './hooks/use-member-mutations'
import { useMemberships } from './hooks/use-members'

export function TenantMembers() {
  const { t, tPageTitle, tLabel, tAction, tStatus, tPlaceHolder } =
    useAppTranslation(Locales.TENANT)
  const { tMessage: tCommonMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const canManage = useHasPermission('tenant.admin.memberships.list')

  const { data, isLoading } = useMemberships(canManage)
  const invite = useInviteMember()
  const setStatus = useSetMemberStatus()
  const removeMember = useRemoveMember()
  const transfer = useTransferOwnership()

  const [inviteOpen, setInviteOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [removing, setRemoving] = useState<TenantMember | null>(null)
  const [transferring, setTransferring] = useState<TenantMember | null>(null)

  const members = data ?? []

  const submitInvite = async (event: React.FormEvent) => {
    event.preventDefault()
    const parsed = inviteMemberFormSchema.safeParse({ email })
    if (!parsed.success) {
      setInvalid(true)
      return
    }

    await invite.mutateAsync(parsed.data)
    setEmail('')
    setInvalid(false)
    setInviteOpen(false)
  }

  return (
    <>
      <Header fixed>
        <Search />
        <HeaderActions />
      </Header>
      <Main>
        <div className='mb-6 flex flex-wrap items-center justify-between gap-3'>
          <div>
            <h1 className='text-2xl font-bold tracking-tight'>
              {tPageTitle('members')}
            </h1>
            <p className='text-muted-foreground'>{tPageTitle('subtitle')}</p>
          </div>
          {canManage ? (
            <Button onClick={() => setInviteOpen(true)}>
              {tAction('invite')}
            </Button>
          ) : null}
        </div>

        {!canManage ? (
          <p className='rounded-md border p-6 text-sm text-muted-foreground'>
            {tCommonMessage('error.forbidden')}
          </p>
        ) : (
          <div className='overflow-hidden rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tLabel('email')}</TableHead>
                  <TableHead>{tLabel('status')}</TableHead>
                  <TableHead>{tLabel('owner')}</TableHead>
                  <TableHead>{tLabel('joined-at')}</TableHead>
                  <TableHead className='text-end'>
                    {tLabel('actions')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5}>
                      <Skeleton className='h-8 w-full' />
                    </TableCell>
                  </TableRow>
                ) : members.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className='py-8 text-center text-muted-foreground'
                    >
                      {tLabel('no-records')}
                    </TableCell>
                  </TableRow>
                ) : (
                  members.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell className='font-medium'>
                        {member.email ?? '—'}
                      </TableCell>
                      <TableCell>
                        <Badge className={memberStatusClasses[member.status]}>
                          {tStatus(member.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {member.is_owner ? tLabel('yes') : tLabel('no')}
                      </TableCell>
                      <TableCell>{member.joined_at ?? '—'}</TableCell>
                      <TableCell>
                        <div className='flex flex-wrap items-center justify-end gap-2'>
                          <Button
                            variant='ghost'
                            size='sm'
                            onClick={() =>
                              setStatus.mutate({
                                id: member.id,
                                status:
                                  member.status === 'active'
                                    ? 'suspended'
                                    : 'active',
                              })
                            }
                          >
                            {member.status === 'active'
                              ? tAction('suspend')
                              : tAction('activate')}
                          </Button>
                          {member.is_owner ? null : (
                            <Button
                              variant='ghost'
                              size='sm'
                              onClick={() => setTransferring(member)}
                            >
                              {tAction('transfer')}
                            </Button>
                          )}
                          <Button
                            variant='ghost'
                            size='sm'
                            className='text-destructive'
                            onClick={() => setRemoving(member)}
                          >
                            {tAction('remove')}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </Main>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>{tAction('invite')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitInvite} className='space-y-4'>
            <div className='space-y-2'>
              <Label htmlFor='member-email'>{tLabel('email')}</Label>
              <Input
                id='member-email'
                type='email'
                value={email}
                placeholder={tPlaceHolder('email')}
                onChange={(event) => setEmail(event.target.value)}
                required
                maxLength={255}
              />
            </div>
            {invalid ? (
              <p className='text-sm text-destructive'>
                {t('form.errors.invalid')}
              </p>
            ) : null}
            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                onClick={() => setInviteOpen(false)}
              >
                {tAction('cancel')}
              </Button>
              <Button type='submit' disabled={invite.isPending}>
                {tAction('invite')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null)
        }}
        title={tAction('remove')}
        desc={removing?.email ?? ''}
        confirmText={tAction('remove')}
        cancelBtnText={tAction('cancel')}
        destructive
        isLoading={removeMember.isPending}
        handleConfirm={async () => {
          if (removing === null) return
          await removeMember.mutateAsync(removing.id)
          setRemoving(null)
        }}
        className='sm:max-w-sm'
      />

      <ConfirmDialog
        open={transferring !== null}
        onOpenChange={(open) => {
          if (!open) setTransferring(null)
        }}
        title={tAction('transfer')}
        desc={transferring?.email ?? ''}
        confirmText={tAction('transfer')}
        cancelBtnText={tAction('cancel')}
        isLoading={transfer.isPending}
        handleConfirm={async () => {
          if (transferring === null) return
          await transfer.mutateAsync(transferring.id)
          setTransferring(null)
        }}
        className='sm:max-w-sm'
      />
    </>
  )
}