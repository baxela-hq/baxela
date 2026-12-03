import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Header } from '@/components/layout/header'
import { HeaderActions } from '@/components/layout/header-actions'
import { Search } from '@/components/search'
import { Main } from '@/components/layout/main'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { fetchAdminAccount } from '@/features/auth/sign-in/api/account.api'
import { useAuthStore } from '@/stores/auth-store'
import { useTenantStore } from '@/stores/tenant-store'
import { provisionTenant } from './api/onboarding.api'
import { Locales } from './data/routes'
import {
  defaultOnboardingValues,
  onboardingFormSchema,
  type OnboardingForm,
} from './data/schema'
import { toastApiError } from './lib/toast-api-error'

/**
 * Self-serve onboarding (multi-tenancy §6.5 Category 3, row 71): a signed-in
 * global user WITHOUT a store creates one through the tenant-neutral
 * onboarding audience. On success the new store becomes the active tenant and
 * the account is re-read (the creator is now an owner) before entering the
 * panel.
 */
export function Onboarding() {
  const navigate = useNavigate()
  const { tPageTitle, tLabel, tAction, tPlaceHolder, t } = useAppTranslation(
    Locales.TENANT,
  )
  const { tMessage } = useAppTranslation(Locales.SHARED_COMMON)

  const [form, setForm] = useState<OnboardingForm>(defaultOnboardingValues)
  const [invalid, setInvalid] = useState(false)
  const [pending, setPending] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const parsed = onboardingFormSchema.safeParse(form)
    if (!parsed.success) {
      setInvalid(true)
      return
    }

    setPending(true)
    try {
      const tenant = await provisionTenant(parsed.data)

      useTenantStore.getState().initialize([
        { id: tenant.id, slug: tenant.slug, name: tenant.name },
      ])

      const account = await fetchAdminAccount()
      useAuthStore.getState().setUser({
        id: account.id,
        tenant_id: account.tenant_id,
        accountNo: 'ACC001',
        email: account.email,
        role: account.roles.map((role) => role.name),
        permissions: account.permissions ?? [],
        name: ' ',
        exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
      })

      await navigate({ to: '/', replace: true })
    } catch (error) {
      toastApiError(error, tMessage('error.general'))
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <Header fixed>
        <Search />
        <HeaderActions />
      </Header>
      <Main>
        <div className='mx-auto max-w-lg'>
          <Card>
            <CardHeader>
              <CardTitle>{tPageTitle('create')}</CardTitle>
              <CardDescription>{t('subtitle')}</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={submit} className='space-y-4'>
                <div className='space-y-2'>
                  <Label htmlFor='onboarding-name'>{tLabel('name')}</Label>
                  <Input
                    id='onboarding-name'
                    value={form.name}
                    placeholder={tPlaceHolder('name')}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, name: event.target.value }))
                    }
                    required
                    maxLength={255}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='onboarding-slug'>{tLabel('slug')}</Label>
                  <Input
                    id='onboarding-slug'
                    value={form.slug}
                    placeholder={tPlaceHolder('slug')}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, slug: event.target.value }))
                    }
                    required
                    maxLength={63}
                    pattern='[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?'
                  />
                </div>
                {invalid ? (
                  <p className='text-sm text-destructive'>
                    {t('form.errors.invalid')}
                  </p>
                ) : null}
                <Button type='submit' disabled={pending} className='w-full'>
                  {tAction('create')}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </Main>
    </>
  )
}