import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { getRouteApi } from '@tanstack/react-router'
import { LoaderIcon, SaveIcon } from 'lucide-react'
import { useAppTranslation } from '@/hooks/useAppTranslation'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useQuery } from '@tanstack/react-query'
import { fetchTimezones } from './api/settings.api'
import { CurrenciesTab } from './components/currencies-tab'
import { CredentialsSection } from './components/extensions-tab'
import { LanguagesTab } from './components/languages-tab'
import { TimezoneSelect } from './components/timezone-select'
import { Textarea } from '@/components/ui/textarea.tsx'
import { SkeletonWidget } from '@/components/shared/skeleton-widget.tsx'
import { TiptapEditor } from '@/components/tiptap/tiptap-editor'
import { ContentSection } from '@/features/settings/components/content-section'
import { useCurrencies } from '@/features/core/currencies/hooks/use-currencies'
import { useLanguages } from '@/features/core/languages/hooks/use-languages'
import { Locales } from './data/routes'
import {
  formSchema,
  defaultValues,
  buildSettingsValues,
  FALLBACK_THEME_REGISTRY,
  type SettingsForm,
} from './data/schema'
import { useThemeRegionEditor, type ThemeRegion } from './hooks/use-theme-region-editor'
import { useUpdateSettings } from './hooks/use-setting-mutations'
import { useSettings } from './hooks/use-settings'
import { useThemeRegistry } from './hooks/use-theme-registry'

const route = getRouteApi('/_authenticated/settings/store')

export function SettingsStore() {
  const search = route.useSearch()
  const { tAction, tPageTitle, tPlaceHolder } = useAppTranslation(
    Locales.SHARED_COMMON
  )
  const { tLabel, tStatus, tTooltip, tHelpText, tPlaceHolder: tSettingPlaceHolder } =
    useAppTranslation(Locales.SETTING)

  const entityName = {
    singular: tLabel('setting'),
    plural: tLabel('settings'),
  }

  const { data: settings, isLoading: settingsLoading } = useSettings(search)

  const { data: timezones } = useQuery({
    queryKey: ['timezones'],
    queryFn: fetchTimezones,
    staleTime: Infinity,
  })

  const { data: languages, isLoading: languagesLoading } = useLanguages()

  const { data: currencies, isLoading: currenciesLoading } = useCurrencies()

  const { data: registry } = useThemeRegistry()

  const updateSettings = useUpdateSettings()

  const languagesSafe = languages ?? []
  const currenciesSafe = currencies ?? []
  const settingsSafe = settings ?? []
  const timezonesSafe = timezones ?? {}
  const themesSafe = registry ?? FALLBACK_THEME_REGISTRY
  const isLoading = settingsLoading || languagesLoading || currenciesLoading

  const hasAnnouncementGroup = settingsSafe.some(
    (s) => s.group === 'announcement'
  )

  const hasThemeGroup = settingsSafe.some((s) => s.group === 'theme')

  // Store legal identity — seeded into the GENERAL db group, so presence
  // is detected by name; the seller block gets its own UI section.
  const hasIdentitySection = settingsSafe.some(
    (s) => s.name === 'store_legal_name'
  )

  const form = useForm<SettingsForm>({
    resolver: zodResolver(formSchema),
    defaultValues,
  })

  useEffect(() => {
    if (!isLoading) {
      form.reset(buildSettingsValues(languagesSafe, settingsSafe, themesSafe))
    }
  }, [isLoading, themesSafe]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = (values: SettingsForm) => {
    updateSettings.mutate({
      values,
      languages: languagesSafe,
      currencies: currenciesSafe,
    })
  }

  // Theme composition: the customize entry points appear for the
  // selected block theme; each opens the builder's region editor in a
  // new tab, starting from the store's default language.
  const themeRegionEditor = useThemeRegionEditor()
  const selectedThemeValue = form.watch('storefront_theme')
  const selectedTheme = themesSafe.find(
    (theme) => theme.value === selectedThemeValue
  )
  const defaultLanguageCode =
    languagesSafe.find((language) => language.is_default)?.code ?? 'en'

  if (isLoading) return <SkeletonWidget />

  return (
    <ContentSection
      title={tPageTitle('index.title', { entity: entityName.plural })}
      desc={tPageTitle('index.subtitle', { entity: entityName.plural })}
      contentClassName='lg:max-w-4xl'
    >
      <Tabs defaultValue='general' className='w-full'>
          <TabsList className='w-full'>
            <TabsTrigger value='general'>{tLabel('general')}</TabsTrigger>
            {hasIdentitySection && (
              <TabsTrigger value='identity'>{tLabel('identity')}</TabsTrigger>
            )}
            {hasThemeGroup && (
              <TabsTrigger value='theme'>{tLabel('theme')}</TabsTrigger>
            )}
            {hasAnnouncementGroup && (
              <TabsTrigger value='announcement'>
                {tLabel('announcement')}
              </TabsTrigger>
            )}
            <TabsTrigger value='currency'>{tLabel('currency')}</TabsTrigger>
            <TabsTrigger value='languages'>{tLabel('languages')}</TabsTrigger>
            <TabsTrigger value='payments'>{tLabel('payments')}</TabsTrigger>
          </TabsList>

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className='space-y-8'
            >

              <TabsContent value='general' className='grid gap-4'>
                {languagesSafe.length > 0 && (
                  <Tabs
                    defaultValue={languagesSafe[0]?.code}
                    className='w-full'
                  >
                    <TabsList>
                      {languagesSafe.map((language) => (
                        <TabsTrigger key={language.code} value={language.code}>
                          {language.name}
                        </TabsTrigger>
                      ))}
                    </TabsList>

                    {languagesSafe.map((language, index) => (
                      <TabsContent
                        key={language.code}
                        value={language.code}
                        className='space-y-4'
                      >
                        <FormField
                          control={form.control}
                          name={`website_title.translations.${index}.value`}
                          render={({ field }) => (
                            <FormItem className='grid gap-2'>
                              <FormLabel
                                htmlFor={`website_title-${language.code}`}
                              >
                                {tStatus('name.website_title')}
                              </FormLabel>
                              <FormControl>
                                <Input
                                  id={`website_title-${language.code}`}
                                  placeholder={tPlaceHolder('input')}
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                              <FormDescription>
                                {tTooltip('name.website_title')}
                              </FormDescription>
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`website_description.translations.${index}.value`}
                          render={({ field }) => (
                            <FormItem className='grid gap-2'>
                              <FormLabel
                                htmlFor={`website_description-${language.code}`}
                              >
                                {tStatus('name.website_description')}
                              </FormLabel>
                              <FormControl>
                                <Textarea
                                  id={`website_description-${language.code}`}
                                  placeholder={tPlaceHolder('textarea')}
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                              <FormDescription>
                                {tTooltip('name.website_description')}
                              </FormDescription>
                            </FormItem>
                          )}
                        />
                      </TabsContent>
                    ))}
                  </Tabs>
                )}

                <FormField
                  control={form.control}
                  name='language_id'
                  render={({ field }) => (
                    <FormItem className='grid gap-2'>
                      <FormLabel htmlFor='language_id'>
                        {tStatus('name.language_id')}
                      </FormLabel>
                      <Select
                        onValueChange={(value) => {
                          // Radix emits an empty string from its hidden native
                          // select before the items register; ignore it so it
                          // cannot clobber the value set by form.reset().
                          if (value !== '') field.onChange(value)
                        }}
                        value={field.value || undefined}
                      >
                        <FormControl>
                          <SelectTrigger id='language_id' className='w-full'>
                            <SelectValue placeholder={tPlaceHolder('select')} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {languagesSafe.map((language) => (
                            <SelectItem
                              key={language.id}
                              value={String(language.id)}
                            >
                              {language.native_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                      <FormDescription>
                        {tTooltip('name.language_id')}
                      </FormDescription>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name='currency_id'
                  render={({ field }) => (
                    <FormItem className='grid gap-2'>
                      <FormLabel htmlFor='currency_id'>
                        {tStatus('name.currency_id')}
                      </FormLabel>
                      <Select
                        onValueChange={(value) => {
                          // Radix emits an empty string from its hidden native
                          // select before the items register; ignore it so it
                          // cannot clobber the value set by form.reset().
                          if (value !== '') field.onChange(value)
                        }}
                        value={field.value || undefined}
                      >
                        <FormControl>
                          <SelectTrigger id='currency_id' className='w-full'>
                            <SelectValue placeholder={tPlaceHolder('select')} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {currenciesSafe.map((currency) => (
                            <SelectItem
                              key={currency.id}
                              value={String(currency.id)}
                            >
                              {currency.native_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                      <FormDescription>
                        {tTooltip('name.currency_id')}
                      </FormDescription>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name='timezone'
                  render={({ field }) => (
                    <FormItem className='grid gap-2'>
                      <FormLabel htmlFor='timezone'>
                        {tStatus('name.timezone')}
                      </FormLabel>
                      <FormControl>
                        <TimezoneSelect
                          id='timezone'
                          timezones={timezonesSafe}
                          value={field.value || undefined}
                          onValueChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                      <FormDescription>
                        {tTooltip('name.timezone')}
                      </FormDescription>
                    </FormItem>
                  )}
                />
              </TabsContent>

              {hasThemeGroup && (
                <TabsContent value='theme' className='grid gap-4'>
                  <FormField
                    control={form.control}
                    name='storefront_theme'
                    render={({ field }) => (
                      <FormItem className='grid gap-2'>
                        <FormLabel htmlFor='storefront_theme'>
                          {tStatus('name.storefront-theme')}
                        </FormLabel>
                        <Select
                          onValueChange={(value) => {
                            // Radix emits an empty string from its hidden native
                            // select before the items register; ignore it so it
                            // cannot clobber the value set by form.reset().
                            if (value !== '') field.onChange(value)
                          }}
                          value={field.value || undefined}
                        >
                          <FormControl>
                            <SelectTrigger
                              id='storefront_theme'
                              className='w-full'
                            >
                              <SelectValue
                                placeholder={tPlaceHolder('select')}
                              />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {themesSafe.map((theme) => (
                              <SelectItem key={theme.value} value={theme.value}>
                                {theme.label} (
                                {tLabel(`themes.types.${theme.type}`)})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                        <FormDescription>
                          {tTooltip('name.storefront-theme')}
                        </FormDescription>
                      </FormItem>
                    )}
                  />

                  {selectedTheme?.type === 'block' && (
                    <div className='grid gap-2'>
                      <p className='text-sm font-medium'>
                        {tLabel('themes.customize.title')}
                      </p>
                      <p className='text-sm text-muted-foreground'>
                        {tLabel('themes.customize.description')}
                      </p>
                      {themeRegionEditor.available ? (
                        <>
                          <div>
                            <Button
                              type='button'
                              size='sm'
                              disabled={themeRegionEditor.opening}
                              onClick={() =>
                                void themeRegionEditor.openBuilderPath(
                                  `/site?p=home&theme=${selectedTheme.value}&lang=${defaultLanguageCode}`
                                )
                              }
                            >
                              {themeRegionEditor.opening ? (
                                <LoaderIcon className='animate-spin' />
                              ) : null}
                              {tLabel('themes.customize.edit-theme')}
                            </Button>
                          </div>
                          <div className='flex flex-wrap gap-2'>
                          {(['header', 'footer', 'home'] as ThemeRegion[]).map(
                            (region) => (
                              <Button
                                key={region}
                                type='button'
                                variant='outline'
                                size='sm'
                                disabled={themeRegionEditor.opening}
                                onClick={() =>
                                  void themeRegionEditor.open(
                                    selectedTheme.value,
                                    region,
                                    defaultLanguageCode
                                  )
                                }
                              >
                                {themeRegionEditor.opening ? (
                                  <LoaderIcon className='animate-spin' />
                                ) : null}
                                {tLabel(`themes.customize.${region}`)}
                              </Button>
                            )
                          )}
                          </div>
                        </>
                      ) : (
                        <p role='alert' className='text-sm text-red-500'>
                          VITE_BUILDER_URL is not configured — the theme
                          editors open in the builder app.
                        </p>
                      )}
                      {themeRegionEditor.error ? (
                        <p role='alert' className='text-sm text-red-500'>
                          {themeRegionEditor.error}
                        </p>
                      ) : null}
                    </div>
                  )}

                  <div className='grid gap-2'>
                    <p className='text-sm font-medium'>
                      {tLabel('design.title')}
                    </p>
                    <p className='text-sm text-muted-foreground'>
                      {tLabel('design.description')}
                    </p>
                    {(
                      [
                        'primary',
                        'accent',
                        'background',
                        'foreground',
                        'muted',
                        'border',
                      ] as const
                    ).map((token) => (
                      <FormField
                        key={token}
                        control={form.control}
                        name={`style_kit.colors.${token}`}
                        render={({ field }) => (
                          <FormItem className='grid gap-2'>
                            <FormLabel>
                              {tLabel(`design.colors.${token}`)}
                            </FormLabel>
                            <FormControl>
                              <div className='flex items-center gap-2'>
                                <Input
                                  type='color'
                                  value={field.value || '#000000'}
                                  onChange={(event) =>
                                    field.onChange(event.target.value)
                                  }
                                  className='w-14 p-1'
                                />
                                <Input
                                  {...field}
                                  placeholder='#rrggbb'
                                  className='max-w-40'
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ))}
                    <FormField
                      control={form.control}
                      name='style_kit.fontFamily'
                      render={({ field }) => (
                        <FormItem className='grid gap-2'>
                          <FormLabel>
                            {tLabel('design.fontFamily')}
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              placeholder='Georgia, serif'
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </TabsContent>
              )}

              {hasIdentitySection && (
                <TabsContent value='identity' className='grid gap-4'>
                  {/* Store legal identity — the seller block frozen onto
                      invoices at issue time (gap-B1 D4). */}
{/* Store legal identity — the seller block frozen onto
                      invoices at issue time (gap-B1 D4). */}
                  <FormField
                    control={form.control}
                    name='store_legal_name'
                    render={({ field }) => (
                      <FormItem className='grid gap-2'>
                        <FormLabel htmlFor='store_legal_name'>
                          {tStatus('name.store_legal_name')}
                        </FormLabel>
                        <FormControl>
                          <Input
                            id='store_legal_name'
                            placeholder={tSettingPlaceHolder('store_legal_name')}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='store_legal_address'
                    render={({ field }) => (
                      <FormItem className='grid gap-2'>
                        <FormLabel htmlFor='store_legal_address'>
                          {tStatus('name.store_legal_address')}
                        </FormLabel>
                        <FormControl>
                          <Input
                            id='store_legal_address'
                            placeholder={tSettingPlaceHolder('store_legal_address')}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='store_tax_id'
                    render={({ field }) => (
                      <FormItem className='grid gap-2'>
                        <FormLabel htmlFor='store_tax_id'>
                          {tStatus('name.store_tax_id')}
                        </FormLabel>
                        <FormControl>
                          <Input
                            id='store_tax_id'
                            placeholder={tSettingPlaceHolder('store_tax_id')}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='store_contact'
                    render={({ field }) => (
                      <FormItem className='grid gap-2'>
                        <FormLabel htmlFor='store_contact'>
                          {tStatus('name.store_contact')}
                        </FormLabel>
                        <FormControl>
                          <Input
                            id='store_contact'
                            placeholder={tSettingPlaceHolder('store_contact')}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </TabsContent>
              )}

              {hasAnnouncementGroup && (
                <TabsContent value='announcement' className='grid gap-4'>
                  <FormField
                    control={form.control}
                    name='announcement_bar_enabled'
                    render={({ field }) => (
                      <FormItem className='grid gap-2'>
                        <FormLabel htmlFor='announcement_bar_enabled'>
                          {tStatus('name.announcement_bar_enabled')}
                        </FormLabel>
                        <FormControl>
                          <Switch
                            id='announcement_bar_enabled'
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <FormMessage />
                        <FormDescription>
                          {tTooltip('name.announcement_bar_enabled')}
                        </FormDescription>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='prices_include_tax'
                    render={({ field }) => (
                      <FormItem className='grid gap-2'>
                        <FormLabel htmlFor='prices_include_tax'>
                          {tStatus('name.prices_include_tax')}
                        </FormLabel>
                        <FormControl>
                          <Switch
                            id='prices_include_tax'
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <FormMessage />
                        <FormDescription>
                          {tHelpText('prices_include_tax')}
                        </FormDescription>
                      </FormItem>
                    )}
                  />

                  {languagesSafe.length > 0 && (
                    <Tabs
                      defaultValue={languagesSafe[0]?.code}
                      className='w-full'
                    >
                      <TabsList>
                        {languagesSafe.map((language) => (
                          <TabsTrigger
                            key={language.code}
                            value={language.code}
                          >
                            {language.name}
                          </TabsTrigger>
                        ))}
                      </TabsList>

                      {languagesSafe.map((language, index) => (
                        <TabsContent
                          key={language.code}
                          value={language.code}
                          className='space-y-4'
                        >
                          <FormField
                            control={form.control}
                            name={`announcement_text.translations.${index}.value`}
                            render={({ field }) => (
                              <FormItem className='grid gap-2'>
                                <FormLabel
                                  htmlFor={`announcement_text-${language.code}`}
                                >
                                  {tStatus('name.announcement_text')}
                                </FormLabel>
                                <FormControl>
                                  <TiptapEditor
                                    initialContent={field.value}
                                    onUpdate={({ html }) =>
                                      field.onChange(html)
                                    }
                                  />
                                </FormControl>
                                <FormMessage />
                                <FormDescription>
                                  {tHelpText('announcement_text')}
                                </FormDescription>
                              </FormItem>
                            )}
                          />
                        </TabsContent>
                      ))}
                    </Tabs>
                  )}
                </TabsContent>
              )}
              <div className='flex-col'>
                <Button
                  type='submit'
                  className='btn'
                  disabled={updateSettings.isPending}
                >
                  <LoaderIcon
                    className={
                      updateSettings.isPending ? 'animate-spin' : 'hidden'
                    }
                  />
                  <SaveIcon />
                  {tAction('submit')}
                </Button>
              </div>
            </form>
          </Form>

          {/* management tabs render OUTSIDE the form — their buttons must
              never submit the settings form */}
          <TabsContent value='currency'>
            <CurrenciesTab />
          </TabsContent>
          <TabsContent value='languages'>
            <LanguagesTab />
          </TabsContent>
          {/* Payment gateway credentials for the ACTIVE store (P5.2): the
              request carries X-Tenant-Id, so switching stores re-reads these
              rows. Extension toggles are platform-wide and live on the
              super-admin Extensions page. */}
          <TabsContent value='payments'>
            <CredentialsSection />
          </TabsContent>
      </Tabs>
    </ContentSection>
  )
}
