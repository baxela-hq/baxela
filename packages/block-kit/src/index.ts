// @baxela/block-kit — public entry (plan §9.1 module map).
// Server-only resolution lives in `@baxela/block-kit/server`.

export {
  bindingDeclarations,
  blockPropsSchema,
  defaultManifests,
  mediaReferences,
  parseDocument,
  serializeDocument,
  validateDocument,
  withRegeneratedBlockIds,
  MAX_SAFE_INTEGER,
} from "./document";
export {
  BREAKPOINT_MAX_WIDTHS,
  BREAKPOINT_SPACING,
  breakpointForWidth,
  resolveBreakpointProps,
} from "./document";
export type {
  BlockManifest,
  BlockSchemaVersion,
  BreakpointName,
  FieldSpec,
  LayoutBlock,
  LayoutDocumentData,
  ManifestSet,
  ParseResult,
} from "./document";

export {
  buildBindingRequest,
  defaultBindingManifests,
  validateBindingOutput,
  validateBindingQuery,
} from "./bindings";
export type {
  BindingManifest,
  BindingManifestSet,
  BindingOutputSpec,
  BindingQuerySpec,
} from "./bindings";

export {
  isValidLink,
  RICH_TEXT_MAX_LENGTH,
  sanitizeRichText,
  validateRichText,
} from "./sanitize";

export {
  createMoney,
  MAX_MONEY_MINOR,
  resolveMoneyContext,
  toDisplayAmount,
  toDisplayMinor,
} from "./money";
export type {
  DisplayAmount,
  Money,
  MoneyContext,
  MoneyOverflowEvent,
  MoneyRateEvent,
  MoneySettings,
} from "./money";

export {
  BlockCapabilitiesContext,
  InertBlockCapabilitiesProvider,
  inertCapabilities,
  useBlockCapabilities,
} from "./capabilities";
export type {
  BlockCapabilities,
  BlockChromeCapabilities,
  ChromeNavItem,
  NewsletterResult,
} from "./capabilities";

export { BlockRenderer } from "./render";
export { parseStyleKit, styleKitCss } from "./style-kit";
export type { StyleKit } from "./style-kit";
export { InstrumentedBlock, stampLiveEditProps } from "./instrumentation";
export type {
  BlockComponent,
  BlockContext,
  BlockRegistry,
  BlockRegistryEntry,
  BlockRendererProps,
  BlockWarning,
  MediaMap,
  MediaMapEntry,
  SlotResult,
} from "./render";

export { blockManifests, bindingManifests, richTextConfig } from "./generated/manifests";
export type * from "./generated/block-types";
export type * from "./generated/binding-types";
export { DEFAULT_THEME_VALUE, themeRegistry } from "./generated/themes";
export type { ThemeDefinition, ThemeType, ThemeValue } from "./generated/themes";
export { sitePageRegistry } from "./generated/site-pages";
export type {
  SitePageCapability,
  SitePageDefinition,
  SitePageKey,
  SitePageLabelDefinition,
} from "./generated/site-pages";
