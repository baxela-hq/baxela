// @baxela/contracts — API types generated from the NestJS swagger export.
//
// CONSUMPTION RULE: import ONLY from '@baxela/contracts' (never a deep import
// into src/generated). The package tracks `main`; it carries no independent
// semver until cutover (AJ/AK rewire admin/storefront onto it).
//
// `src/generated/api-types.ts` is produced by `pnpm --filter @baxela/contracts gen`
// and guarded by the drift alarm (`check`, wired into turbo's build chain).
export type { paths, components, operations, webhooks } from './generated/api-types';
