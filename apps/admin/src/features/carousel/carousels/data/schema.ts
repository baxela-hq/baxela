import { z } from 'zod'
import type { Language } from '@/shared/types/locale.types'

export const translationSchema = z.object({
  language_id: z.number(),
  language: z.string(),
  title: z.string().min(1, 'required'),
  description: z.string(),
});
export type TranslationForm = z.infer<typeof translationSchema>

export const carouselSchema = z.object({
  id: z.number(),
  slug: z.string(),
  is_active: z.boolean(),
  translations: z.array(translationSchema),
  created_at: z.string(),
  updated_at: z.string(),
})
export type Carousel = z.infer<typeof carouselSchema>

export const formSchema = z.object({
  slug: z
    .string()
    .min(1, 'required')
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug_format'),
  is_active: z.boolean(),
  translations: z.array(translationSchema),
})
export type CarouselForm = z.infer<typeof formSchema>

export function buildDefaultValues(languages: Language[]): CarouselForm {
  return {
    slug: '',
    is_active: true,
    translations: languages.map((language, index) => ({
      language_id: index,
      language: language.code,
      title: '',
      description: '',
    })),
  }
}

export function buildEditValues(
  languages: Language[],
  currentRow?: Carousel
): CarouselForm {
  const base = buildDefaultValues(languages)
  if (!currentRow) return base

  const translationsMap = new Map(
    currentRow.translations.map((t) => [t.language, t])
  )

  return {
    slug: currentRow.slug,
    is_active: currentRow.is_active,
    translations: base.translations.map((baseTranslation, index) => {
      const existing = translationsMap.get(baseTranslation.language)
      return existing
        ? { ...baseTranslation, ...existing }
        : { ...baseTranslation, language_id: index }
    }),
  }
}
