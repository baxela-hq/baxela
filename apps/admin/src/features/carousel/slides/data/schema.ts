import { z } from 'zod'
import type { Language } from '@/shared/types/locale.types'

export const SLIDE_TARGETS = ['_self', '_blank'] as const

export const translationSchema = z.object({
  language_id: z.number(),
  language: z.string(),
  title: z.string().min(1, 'required'),
  description: z.string(),
  button_text: z.string(),
  alt_text: z.string(),
});
export type TranslationForm = z.infer<typeof translationSchema>

export const slideSchema = z.object({
  id: z.number(),
  carousel_id: z.number(),
  position: z.number().nullable(),
  is_active: z.boolean(),
  image_media_id: z.number(),
  image_url: z.string(),
  url: z.string().nullable(),
  target: z.string().nullable(),
  translations: z.array(translationSchema),
  created_at: z.string(),
  updated_at: z.string(),
})
export type CarouselSlide = z.infer<typeof slideSchema>

export const formSchema = z.object({
  position: z.string(),
  is_active: z.boolean(),
  image_media_id: z.number().nullable(),
  image_url: z.string().nullable(),
  url: z.string(),
  target: z.string(),
  translations: z.array(translationSchema),
})
export type CarouselSlideForm = z.infer<typeof formSchema>

/** API body shape: string position resolves to a number or null (append). */
export type CarouselSlidePayload = Omit<CarouselSlideForm, 'position' | 'target'> & {
  position: number | null
  target: string | null
}

export function toPayload(data: CarouselSlideForm): CarouselSlidePayload {
  const position = data.position.trim()
  const url = data.url.trim()
  const { position: _position, target, ...rest } = data
  return {
    ...rest,
    url,
    position: position === '' ? null : Number(position),
    // The backend rejects a target without a URL — drop it instead.
    target: url === '' ? null : target,
  }
}

export function buildDefaultValues(languages: Language[]): CarouselSlideForm {
  return {
    position: '',
    is_active: true,
    image_media_id: null,
    image_url: null,
    url: '',
    target: '_self',
    translations: languages.map((language, index) => ({
      language_id: index,
      language: language.code,
      title: '',
      description: '',
      button_text: '',
      alt_text: '',
    })),
  }
}

export function buildEditValues(
  languages: Language[],
  currentRow?: CarouselSlide
): CarouselSlideForm {
  const base = buildDefaultValues(languages)
  if (!currentRow) return base

  const translationsMap = new Map(
    currentRow.translations.map((t) => [t.language, t])
  )

  return {
    position:
      currentRow.position === null ? '' : currentRow.position.toString(),
    is_active: currentRow.is_active,
    image_media_id: currentRow.image_media_id,
    image_url: currentRow.image_url,
    url: currentRow.url ?? '',
    target: currentRow.target ?? '_self',
    translations: base.translations.map((baseTranslation, index) => {
      const existing = translationsMap.get(baseTranslation.language)
      return existing
        ? { ...baseTranslation, ...existing }
        : { ...baseTranslation, language_id: index }
    }),
  }
}
