import { useQuery } from '@tanstack/react-query'
import { FeatureRoutes } from '../data/routes'
import { fetchThemeRegistry } from '../api/settings.api'

// The storefront theme registry from the backend's projection of
// contracts/themes.json — the theme picker's single source of truth.
export function useThemeRegistry() {
  return useQuery({
    queryKey: [FeatureRoutes.CACHE_KEY, 'theme-registry'],
    queryFn: fetchThemeRegistry,
    staleTime: 5 * 60 * 1000,
  })
}
