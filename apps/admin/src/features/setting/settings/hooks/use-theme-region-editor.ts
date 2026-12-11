import { useCallback } from 'react'
import { useBuilderDeepLink } from '@/shared/hooks/use-builder-deep-link'

// Theme composition entry points open the builder's region editor in a
// new browser tab via the shared SSO deep link. Editing lives where
// pages and templates are edited — this side keeps only the links.

export type ThemeRegion = 'header' | 'footer' | 'home'

export function useThemeRegionEditor() {
  const { openBuilderPath, opening, error, available } = useBuilderDeepLink()

  const open = useCallback(
    async (theme: string, region: ThemeRegion, language: string) =>
      openBuilderPath(`/themes/${theme}/${region}/edit?lang=${language}`),
    [openBuilderPath]
  )

  return { open, openBuilderPath, opening, error, available }
}
