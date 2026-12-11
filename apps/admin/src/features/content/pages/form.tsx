import { useEffect, useState } from 'react';
import { type z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from '@tanstack/react-router';
import { useLanguages } from '@/features/core/languages/hooks/use-languages'
import { ListCheckIcon, LoaderIcon, SaveIcon, ArrowLeftIcon, ImagePlusIcon, XIcon, LayoutTemplate } from 'lucide-react';
import { toast } from 'sonner';
import { useAppTranslation } from '@/hooks/useAppTranslation';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea.tsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Header } from '@/components/layout/header';
import { Main } from '@/components/layout/main';
import { Search } from '@/components/search'
import { TiptapEditor } from '@/components/tiptap/tiptap-editor'
import { SerpPreview } from '@/components/serp-preview'
import { SlugField } from '@/components/shared/slug-field'
import { MediaPickerDialog } from '@/features/media/components/media-picker-dialog';
import { type MediaItem, getMediaReference } from '@/features/media/data/schema';
import { resolveMediaUrl } from '@/shared/lib/media-url';
import { FeatureRoutes, Locales } from './data/routes';
import { fetchOnePage } from './api/pages.api.ts';
import { useSavePage } from './hooks/use-page-mutations';
import { Provider } from './components/provider.tsx';
import { formSchema, statuses, buildDefaultValues, buildEditValues, type PageForm, type Page } from './data/schema';
import { HeaderActions } from '@/components/layout/header-actions'
import { useBuilderDeepLink } from '@/shared/hooks/use-builder-deep-link';


export function PageForm() {
  const [isLoading, setIsLoading] = useState(false)
  const [id, setId] = useState<number | null>(null)
  const navigate = useNavigate()
  const [currentRow, setCurrentRow] = useState<Page | null>(null)
  const [activeTab, setActiveTab] = useState('general')
  const { tAction,tPageTitle, tPlaceHolder, tMessage } = useAppTranslation(Locales.SHARED_COMMON)
  const { tLabel, tStatus, tHelpText } = useAppTranslation(Locales.PAGE)

  const entityName = {
    singular: tLabel("page"),
    plural: tLabel("pages")
  };

  const { data: languages, isLoading: languagesIsLoading } = useLanguages();

  const languagesSafe = languages ?? []

  const { openBuilderPath, opening: openingEditor, available: builderAvailable } = useBuilderDeepLink()

  const savePage = useSavePage()

  const busy = isLoading || savePage.isPending

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: buildDefaultValues(languagesSafe),
  });

  const watchedTranslations = form.watch('translations')
  const watchedStatus = form.watch('status')

  const [mediaPickerOpen, setMediaPickerOpen] = useState(false)

  const handleSelectImage = (item: MediaItem) => {
    form.setValue('image_media_id', item.id, { shouldDirty: true })
    form.setValue('image_url', getMediaReference(item), { shouldDirty: true })
  }

  const handleRemoveImage = () => {
    form.setValue('image_media_id', null, { shouldDirty: true })
    form.setValue('image_url', null, { shouldDirty: true })
  }

  useEffect(() => {
    if (languagesSafe.length > 0) {
      form.reset(buildEditValues(languagesSafe, currentRow ?? undefined))
    }
  }, [languages, currentRow]) // eslint-disable-line react-hooks/exhaustive-deps

  async function getItem(id: number) {
    setIsLoading(true)
    const result = await fetchOnePage(id.toString());
    setCurrentRow(result)
    setIsLoading(false)
  }

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    const currentPath = window.location.pathname
    const match = currentPath.match(/^\/content\/pages\/(\d+)\/edit$/);

    if (match && match[1]) {
      const intId = Number(match[1])
      setId(intId)
      const fetchData = async () => {
        getItem(intId)
      }
      fetchData()
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [])

  const tabForField = (field: string): string => {
    if (field === 'seo' || field.startsWith('seo')) return 'seo';
    if (field.includes('.slug')) return 'seo';
    if (field.startsWith('image')) return 'image';
    if (field === 'status') return 'publish';
    return 'general';
  }

  const handleSubmit = (values: z.infer<typeof formSchema>) => {
    const postRequest: PageForm = values
    savePage.mutate(
      { id, data: postRequest },
      {
        onSuccess: (request, vars) => {
          if (vars.id) {
            getItem(vars.id)
          } else {
            const redirectUrl = FeatureRoutes.EDIT.replace('$id', request.id.toString())
            setId(request.id)
            navigate({ to: redirectUrl })
          }
        },
      }
    )
  }


  return (
    <Provider>
      <Header fixed>
        <Search />
        <HeaderActions />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <div className='flex flex-wrap items-end justify-between gap-2'>
          <div>
            <h2 className='text-2xl font-bold tracking-tight'>
              {
                id ?
                  tPageTitle("form.title_edit", {entity: entityName.singular, id: id.toString()}) :
                  tPageTitle("form.title_create", {entity: entityName.singular})
              }
            </h2>
            <p className='text-muted-foreground'>
              {tPageTitle("form.subtitle")}
            </p>
          </div>
          <div className='flex gap-2'>
            {id !== null && builderAvailable ? (
              <Button
                type='button'
                variant='outline'
                className='space-x-1'
                disabled={openingEditor}
                onClick={() =>
                  void openBuilderPath(
                    `/site?p=page&id=${id}&lang=${currentRow?.translations[0]?.language ?? languagesSafe.find((language) => language.is_default)?.code ?? languagesSafe[0]?.code ?? 'en'}`
                  )
                }
              >
                <LayoutTemplate size={16} />
                <span>{tAction('open_in_page_editor')}</span>
              </Button>
            ) : null}
            <Button
              variant='outline'
              className='space-x-1'
              onClick={() => navigate({ to: FeatureRoutes.LIST })}
            >
              <ArrowLeftIcon size={16} />
              <span>{entityName.plural}</span>
              <ListCheckIcon size={18} />
            </Button>
            <Button type="submit" form="my-form" className='btn' disabled={busy}>
              <LoaderIcon className={busy ? 'animate-spin' : 'hidden'} />
              <SaveIcon />
              {tAction('submit')}
            </Button>
          </div>
        </div>

        <Form {...form}>
          <form
            id="my-form"
            onSubmit={form.handleSubmit(handleSubmit, (errors) => {
              const firstField = Object.keys(errors)[0]
              if (firstField) setActiveTab(tabForField(firstField))
              toast.error(tMessage('error.validation'))
            })}
            className={busy ? 'hidden' : 'space-y-8'}
          >

            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList>
                <TabsTrigger value="general">{tLabel('general')}</TabsTrigger>
                <TabsTrigger value="image">{tLabel('image')}</TabsTrigger>
                <TabsTrigger value="seo">{tLabel('seo')}</TabsTrigger>
                <TabsTrigger value="publish">{tLabel('publish')}</TabsTrigger>
              </TabsList>
              <TabsContent value="general" className="pt-5 pb-5">

                {languagesIsLoading && (
                  <div className='py-8 text-center text-sm text-muted-foreground'>
                    {tMessage('info.loading')}
                  </div>
                )}

                {!languagesIsLoading && languagesSafe.length > 0 && (
                  <Tabs defaultValue={languagesSafe[0]?.code} className='w-full'>
                    <TabsList>
                      {languagesSafe.map((language) => (
                        <TabsTrigger key={language.code} value={language.code}>
                          {language.name}
                        </TabsTrigger>
                      ))}
                    </TabsList>

                    {languagesSafe.map((language, index) => (
                      <TabsContent key={language.code} value={language.code} className='space-y-4'>
                        {/* Title Name Field */}
                        <FormField
                          control={form.control}
                          name={`translations.${index}.title`}
                          render={({ field }) => (
                            <FormItem className='grid gap-2 mb-5'>
                              <FormLabel htmlFor={`title-${language.code}`}>{tLabel('title')}</FormLabel>
                              <FormControl>
                                <Input
                                  id={`title-${language.code}`}
                                  placeholder={tPlaceHolder('input')}
                                  {...field}
                                  value={field.value ?? ''}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* Description Field */}
                        <FormField
                          control={form.control}
                          name={`translations.${index}.description`}
                          render={({ field }) => (
                            <FormItem className='grid gap-2 mb-5'>
                              <FormLabel htmlFor={`description-${language.code}`}>{tLabel('description')}</FormLabel>
                              <FormControl>
                                <Textarea
                                  id={`description-${language.code}`}
                                  placeholder={tPlaceHolder('textarea')}
                                  {...field}
                                  value={field.value ?? ''}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* Content Field */}
                        <FormField
                          control={form.control}
                          name={`translations.${index}.content`}
                          render={({ field }) => (
                            <FormItem className='grid gap-2 mb-5'>
                              <FormLabel htmlFor={`content-${language.code}`}>{tLabel('content')}</FormLabel>
                              <FormControl>
                                <TiptapEditor
                                  initialContent={field.value}
                                  onUpdate={({ html }) => field.onChange(html)}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </TabsContent>
                    ))}
                  </Tabs>
                )}

              </TabsContent>
              <TabsContent value="image" className="pt-5 pb-5">
                <FormField
                  control={form.control}
                  name='image_url'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tLabel('image')}</FormLabel>
                      <div className='flex flex-wrap items-start gap-4'>
                        <button
                          type='button'
                          onClick={() => setMediaPickerOpen(true)}
                          className='flex h-32 w-32 flex-col items-center justify-center gap-2 rounded-md border border-dashed text-muted-foreground transition-colors hover:border-primary hover:bg-muted/50 hover:text-foreground'
                        >
                          <ImagePlusIcon size={24} />
                          <span className='px-2 text-center text-xs font-medium'>
                            {tLabel('add_image')}
                          </span>
                        </button>
                        {field.value && (
                          <div className='space-y-1.5'>
                            <div className='h-32 w-32 overflow-hidden rounded-md border'>
                              <img
                                src={resolveMediaUrl(field.value)}
                                alt={field.value.split('/').pop() ?? ''}
                                className='h-full w-full object-cover'
                              />
                            </div>
                            <div className='flex items-center justify-center'>
                              <Button
                                type='button'
                                variant='outline'
                                size='icon'
                                className='h-7 w-7 text-destructive hover:text-destructive'
                                onClick={handleRemoveImage}
                                title={tAction('remove')}
                                aria-label={tAction('remove')}
                              >
                                <XIcon size={14} />
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                      <FormDescription>
                        {tHelpText('image')}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </TabsContent>
              <TabsContent value="seo" className="pt-5 pb-5">
                {languagesIsLoading && (
                  <div className='py-8 text-center text-sm text-muted-foreground'>
                    {tMessage('info.loading')}
                  </div>
                )}

                {!languagesIsLoading && languagesSafe.length > 0 && (
                  <Tabs defaultValue={languagesSafe[0]?.code} className='w-full'>
                    <TabsList>
                      {languagesSafe.map((language) => (
                        <TabsTrigger key={language.code} value={language.code}>
                          {language.name}
                        </TabsTrigger>
                      ))}
                    </TabsList>

                    {languagesSafe.map((language, index) => (
                      <TabsContent key={language.code} value={language.code} className='space-y-4'>
                        <FormField
                          control={form.control}
                          name={`translations.${index}.slug`}
                          render={({ field, fieldState }) => (
                            <SlugField
                              id={`slug-${language.code}`}
                              label={tLabel('slug')}
                              value={field.value ?? ''}
                              onChange={field.onChange}
                              source={watchedTranslations?.[index]?.title ?? ''}
                              autoGenerate={
                                id === null ||
                                Boolean(form.formState.dirtyFields.translations?.[index]?.title)
                              }
                              locked={watchedStatus === 'published'}
                              previewUrl={`${import.meta.env.VITE_STORE_FRONT_URL}/${language.code}/pages/${field.value ?? ''}`}
                              placeholder={tPlaceHolder('input')}
                              error={fieldState.error?.message}
                            />
                          )}
                        />

                        <div className='space-y-2'>
                          <p className='text-sm font-medium text-muted-foreground'>
                            {tLabel('serp_preview')}
                          </p>
                          <SerpPreview
                            title={
                              form.watch(`seo.${index}.meta_title`) ||
                              form.watch(`translations.${index}.title`)
                            }
                            description={
                              form.watch(`seo.${index}.meta_description`) ||
                              form.watch(`translations.${index}.description`)
                            }
                            url={`${import.meta.env.VITE_STORE_FRONT_URL}/${language.code}/pages/${form.watch(`translations.${index}.slug`) || ''}`}
                          />
                        </div>

                        <FormField
                          control={form.control}
                          name={`seo.${index}.meta_title`}
                          render={({ field }) => (
                            <FormItem className='grid gap-2 mb-5'>
                              <FormLabel htmlFor={`meta-title-${language.code}`}>{tLabel('meta_title')}</FormLabel>
                              <FormControl>
                                <Input
                                  id={`meta-title-${language.code}`}
                                  placeholder={tPlaceHolder('input')}
                                  {...field}
                                  value={field.value ?? ''}
                                  maxLength={255}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`seo.${index}.meta_description`}
                          render={({ field }) => (
                            <FormItem className='grid gap-2 mb-5'>
                              <FormLabel htmlFor={`meta-description-${language.code}`}>{tLabel('meta_description')}</FormLabel>
                              <FormControl>
                                <Textarea
                                  id={`meta-description-${language.code}`}
                                  placeholder={tPlaceHolder('textarea')}
                                  {...field}
                                  value={field.value ?? ''}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`seo.${index}.open_graph_title`}
                          render={({ field }) => (
                            <FormItem className='grid gap-2 mb-5'>
                              <FormLabel htmlFor={`open-graph-title-${language.code}`}>{tLabel('open_graph_title')}</FormLabel>
                              <FormControl>
                                <Input
                                  id={`open-graph-title-${language.code}`}
                                  placeholder={tPlaceHolder('input')}
                                  {...field}
                                  value={field.value ?? ''}
                                  maxLength={255}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`seo.${index}.open_graph_description`}
                          render={({ field }) => (
                            <FormItem className='grid gap-2 mb-5'>
                              <FormLabel htmlFor={`open-graph-description-${language.code}`}>{tLabel('open_graph_description')}</FormLabel>
                              <FormControl>
                                <Textarea
                                  id={`open-graph-description-${language.code}`}
                                  placeholder={tPlaceHolder('textarea')}
                                  {...field}
                                  value={field.value ?? ''}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </TabsContent>
                    ))}
                  </Tabs>
                )}
              </TabsContent>
              <TabsContent value="publish" className="pt-5 pb-5">

                {/* Status Name Field */}
                <FormField
                  control={form.control}
                  name='status'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tLabel('status')}</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                        defaultValue={field.value}
                      >
                        <FormControl className='w-full'>
                          <SelectTrigger>
                            <SelectValue placeholder={tPlaceHolder('select')} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {statuses.map((item: string) => (
                            <SelectItem key={item} value={item}>
                              {tStatus(`status.${item}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </TabsContent>
            </Tabs>

          </form>
        </Form>

        <MediaPickerDialog
          open={mediaPickerOpen}
          onOpenChange={setMediaPickerOpen}
          accept='image/*'
          onSelect={handleSelectImage}
        />
      </Main>

    </Provider>
  )
}
