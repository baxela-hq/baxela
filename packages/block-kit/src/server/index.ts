import "server-only";

// Server-only entry (`@baxela/block-kit/server`): the storefront binding
// resolution pipeline (§3.4) — collect, group, resolve with the
// per-request/document abort budget, hand results back by slot.
export { collectBindings, resolveBindings } from "./resolve";
export type { BindingFetcher, BindingSourceRef, ResolveBindingsArgs } from "./resolve";
