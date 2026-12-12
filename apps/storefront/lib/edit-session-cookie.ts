// The storefront edit-session cookie name (Phase 3A). Shared by the
// proxy (no-store marking), the redeem route handler (sets it) and
// the per-request session resolver (reads it). Kept in its own tiny
// module: proxy.ts must import it without pulling server-only code
// into the middleware bundle.
export const EDIT_SESSION_COOKIE = "baxela_edit";
