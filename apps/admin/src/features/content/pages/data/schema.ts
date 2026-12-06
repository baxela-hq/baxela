import { z } from 'zod'
import type { Language } from '@/shared/types/locale.types'

export const statuses = [
  'draft',
  'published'
];

const _pageStatusSchema = z.enum(statuses);

export type PageStatus = z.infer<typeof _pageStatusSchema>

export const translationSchema = z.object({
  language_id: z.number(),
  language: z.string(),
  title: z.string().min(1, 'required'),
  slug: z.string().min(1, 'required'),
  description: z.string().nullable(),
  content: z.string().nullable(),
});
export type TranslationForm = z.infer<typeof translationSchema>

export const pageSeoTranslationSchema = z.object({
  language_id: z.number(),
  language: z.string(),
  meta_title: z.string().max(255).nullable(),
  meta_description: z.string().max(255).nullable(),
  open_graph_title: z.string().max(255).nullable(),
  open_graph_description: z.string().max(255).nullable(),
});
export type PageSeoTranslation = z.infer<typeof pageSeoTranslationSchema>

export const pageSchema = z.object({
  id: z.number(),
  translations: z.array(translationSchema),
  status: z.string(),
  is_home: z.boolean().nullable(),
  image_media_id: z.number().nullable(),
  image_url: z.string().nullable(),
  seo: z.array(pageSeoTranslationSchema).optional(),
  created_at: z.string(),
  updated_at: z.string(),
})

export type Page = z.infer<typeof pageSchema>

export const formSchema = z.object({
  status: _pageStatusSchema,
  image_media_id: z.number().nullable(),
  image_url: z.string().nullable(),
  seo: z.array(pageSeoTranslationSchema),
  translations: z.array(translationSchema),
})
export type PageForm = z.infer<typeof formSchema>

export function buildDefaultValues(languages: Language[]): PageForm {
  return {
    status: '',
    image_media_id: null,
    image_url: null,
    seo: languages.map((language, index) => ({
      language_id: index,
      language: language.code,
      meta_title: null,
      meta_description: null,
      open_graph_title: null,
      open_graph_description: null,
    })),
    translations: languages.map((language, index) => ({
      language_id: index,
      language: language.code,
      title: '',
      slug: '',
      description: '',
      content: '',
    })),
  }
}

export function buildEditValues(
  languages: Language[],
  currentRow?: Page
): PageForm {
  const base = buildDefaultValues(languages)
  if (!currentRow) return base

  const translationsMap = new Map(
    currentRow.translations.map((t) => {
      return [t.language, t];
    })
  )

  const seoMap = new Map(
    (currentRow.seo ?? []).map((item) => {
      return [item.language, item];
    })
  )

  return {
    status: currentRow.status,
    image_media_id: currentRow.image_media_id ?? null,
    image_url: currentRow.image_url ?? null,
    seo: base.seo.map((baseSeo, index) => {
      const existing = seoMap.get(baseSeo.language)
      return existing
        ? { ...baseSeo, ...existing }
        : { ...baseSeo, language_id: index }
    }),
    translations: base.translations.map((baseTranslation, index) => {
      const existing = translationsMap.get(baseTranslation.language)
      return existing
        ? { ...baseTranslation, ...existing }
        : { ...baseTranslation, language_id: index }
    }),
  }
}
