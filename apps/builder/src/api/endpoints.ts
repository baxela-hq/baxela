// Builder endpoint helpers (plan §8.1/§8.2/§8.4/§8.5). Paths are the
// backend's admin routes under the /api/v1 base URL; responses use
// Laravel's `{ data }` envelope (see `dataOf`).

import type { LayoutDocumentData, MediaMap } from "@baxela/block-kit";
import { BINDINGS_TIMEOUT_MS, apiClient, dataOf } from "./client";
import type { TenantMembership } from "./session";

export interface SignInResponse {
  token?: string;
  user?: { email?: string };
  memberships?: TenantMembership[];
  active_tenant?: TenantMembership | null;
  two_factor_required?: boolean;
  two_factor_enrollment_required?: boolean;
  challenge_token?: string;
  settings?: { language?: string };
}

export function signIn(email: string, password: string): Promise<SignInResponse> {
  return apiClient()
    .post<unknown>("/auth/public/auth/signin", {
      email,
      password,
      device_name: "baxela-builder",
    }, { unauthenticated: true })
    .then((body) => dataOf<SignInResponse>(body));
}

export function verifyTwoFactor(challengeToken: string, code: string): Promise<SignInResponse> {
  return apiClient()
    .post<unknown>("/auth/public/auth/2fa/verify", {
      challenge_token: challengeToken,
      code,
    }, { unauthenticated: true })
    .then((body) => dataOf<SignInResponse>(body));
}

/**
 * E2: redeems the one-time ticket the admin panel minted for this app.
 * A valid ticket yields the same SignInResponse a password sign-in
 * produces, so the session bootstrap below is a drop-in for the sign-in
 * flow (the admin already satisfied 2FA when it authenticated).
 */
export function redeemBuilderSsoTicket(ticket: string): Promise<SignInResponse> {
  return apiClient()
    .post<unknown>("/auth/public/auth/sso/builder-ticket/redeem", {
      ticket,
    }, { unauthenticated: true })
    .then((body) => dataOf<SignInResponse>(body));
}

export interface BuilderContext {
  store: {
    name: string;
    currency: {
      code: string;
      symbol: string;
      is_symbol_right: boolean;
      decimal_places: number;
    } | null;
  };
}

/** GET builder/admin/context (§8.2) — loaded once per session. */
export function fetchContext(): Promise<BuilderContext> {
  return apiClient()
    .get<unknown>("/builder/admin/context")
    .then((body) => dataOf<BuilderContext>(body));
}

export interface LayoutPayload {
  revision: number;
  layout: LayoutDocumentData | null;
  media: MediaMap;
}

export function fetchPageLayout(pageId: string | number, language: string): Promise<LayoutPayload> {
  return apiClient()
    .get<unknown>(`/content/admin/pages/${pageId}/layouts/${language}`)
    .then((body) => dataOf<LayoutPayload>(body));
}

export function savePageLayout(
  pageId: string | number,
  language: string,
  revision: number,
  layout: LayoutDocumentData,
): Promise<LayoutPayload> {
  return apiClient()
    .put<unknown>(`/content/admin/pages/${pageId}/layouts/${language}`, { revision, layout })
    .then((body) => dataOf<LayoutPayload>(body));
}

/** E3: the store's page-type layouts — same payload contract as a page's. */
export function fetchPageTypeLayout(pageType: string, language: string): Promise<LayoutPayload> {
  return apiClient()
    .get<unknown>(`/builder/admin/page-types/${pageType}/layouts/${language}`)
    .then((body) => dataOf<LayoutPayload>(body));
}

export function savePageTypeLayout(
  pageType: string,
  language: string,
  revision: number,
  layout: LayoutDocumentData,
): Promise<LayoutPayload> {
  return apiClient()
    .put<unknown>(`/builder/admin/page-types/${pageType}/layouts/${language}`, { revision, layout })
    .then((body) => dataOf<LayoutPayload>(body));
}

export interface BuilderThemeInfo {
  value: string;
  type: "coded" | "block";
  label: string;
}

export interface BuilderLanguage {
  code: string;
  name: string;
  is_default: boolean;
}

/** GET builder/admin/themes — the Themes landing payload: registry plus
 *  the store's active languages, so the page builds region links per
 *  language from one response. */
export function fetchThemesOverview(): Promise<{
  themes: BuilderThemeInfo[];
  languages: BuilderLanguage[];
}> {
  return apiClient()
    .get<unknown>("/builder/admin/themes")
    .then((body) => dataOf<{ themes: BuilderThemeInfo[]; languages: BuilderLanguage[] }>(body));
}

export interface BuilderSitePageInfo {
  key: string;
  label: string;
  group: string;
  route: string;
  capability: "editable" | "semi" | "fixed";
  zones?: string[];
  labels?: { name: string; label: string }[];
}

export interface BuilderCmsPageInfo {
  id: number;
  translations: { language_id: number; language: string | null; title: string; slug: string }[];
}

/** GET setting/public/settings — the raw `style_kit` JSON (Phase 4C),
 *  for canvas parity. Null on any failure (kit is cosmetic). */
export function fetchStyleKit(): Promise<string | null> {
  return apiClient()
    .get<unknown>("/setting/public/settings")
    .then((body) => {
      const items = dataOf<unknown>(body);
      const list = Array.isArray(items) ? items : [];
      const row = list.find(
        (item) =>
          typeof item === "object" &&
          item !== null &&
          (item as { name?: unknown }).name === "style_kit",
      ) as { value?: string | null } | undefined;
      return row?.value ?? null;
    })
    .catch(() => null);
}

export interface BuilderRevisionInfo {
  id: number;
  revision: number;
  author_id: number | null;
  author_name: string | null;
  created_at: string | null;
}

export interface BuilderRevisionSnapshot extends BuilderRevisionInfo {
  layout: LayoutDocumentData;
}

/** GET builder/admin/revisions — history for one document (Phase 4E). */
export function listRevisions(params: Record<string, string>): Promise<{
  document_id: number | null;
  revisions: BuilderRevisionInfo[];
}> {
  const qs = new URLSearchParams(params).toString();
  return apiClient()
    .get<unknown>(`/builder/admin/revisions?${qs}`)
    .then((body) =>
      dataOf<{ document_id: number | null; revisions: BuilderRevisionInfo[] }>(body),
    );
}

/** GET builder/admin/revisions/{id} — one snapshot for preview. */
export function fetchRevision(id: number): Promise<BuilderRevisionSnapshot> {
  return apiClient()
    .get<unknown>(`/builder/admin/revisions/${id}`)
    .then((body) => dataOf<BuilderRevisionSnapshot>(body));
}

/** POST builder/admin/revisions/{id}/restore — save-as-new-revision. */
export function restoreRevision(id: number): Promise<{ revision: number }> {
  return apiClient()
    .post<unknown>(`/builder/admin/revisions/${id}/restore`, {})
    .then((body) => dataOf<{ revision: number }>(body));
}

/** POST builder/admin/edit-mode/ticket — mints a single-use ticket
 *  the storefront redeem route exchanges for an edit session
 *  (Phase 3A/3B). One ticket per Live-page activation. */
export function mintEditTicket(): Promise<{ ticket: string; expires_in: number }> {
  return apiClient()
    .post<unknown>("/builder/admin/edit-mode/ticket", {})
    .then((body) => dataOf<{ ticket: string; expires_in: number }>(body));
}

/** GET builder/admin/site-pages — the Site editor payload: the
 *  site-page catalog, the store's CMS pages, active languages and the
 *  theme registry, so the /site sidebar renders from one response. */
export function fetchSiteOverview(): Promise<{
  sitePages: BuilderSitePageInfo[];
  pages: BuilderCmsPageInfo[];
  languages: BuilderLanguage[];
  themes: BuilderThemeInfo[];
}> {
  return apiClient()
    .get<unknown>("/builder/admin/site-pages")
    .then((body) =>
      dataOf<{
        sitePages: BuilderSitePageInfo[];
        pages: BuilderCmsPageInfo[];
        languages: BuilderLanguage[];
        themes: BuilderThemeInfo[];
      }>(body),
    );
}

/** Theme composition: a block theme's region layout — the page-type
 *  payload contract keyed by theme + region. */
export function fetchThemeLayout(
  theme: string,
  region: string,
  language: string,
): Promise<LayoutPayload> {
  return apiClient()
    .get<unknown>(`/builder/admin/themes/${theme}/layouts/${region}/${language}`)
    .then((body) => dataOf<LayoutPayload>(body));
}

export function saveThemeLayout(
  theme: string,
  region: string,
  language: string,
  revision: number,
  layout: LayoutDocumentData,
): Promise<LayoutPayload> {
  return apiClient()
    .put<unknown>(`/builder/admin/themes/${theme}/layouts/${region}/${language}`, { revision, layout })
    .then((body) => dataOf<LayoutPayload>(body));
}

export function applyTemplateToPage(
  pageId: string | number,
  language: string,
  templateId: number,
  revision: number,
): Promise<LayoutPayload> {
  return apiClient()
    .post<unknown>(`/content/admin/pages/${pageId}/layouts/${language}/apply-template`, {
      template_id: templateId,
      revision,
    })
    .then((body) => dataOf<LayoutPayload>(body));
}

export interface PageTranslation {
  language_id: number;
  language: string;
  title: string | null;
  slug: string | null;
}

export interface BuilderPage {
  id: number;
  status: string;
  /** E1: set when this page is the store's designated homepage. */
  is_home?: boolean | null;
  translations?: PageTranslation[];
  [key: string]: unknown;
}

export function fetchPage(pageId: string | number): Promise<BuilderPage> {
  return apiClient()
    .get<unknown>(`/content/admin/pages/${pageId}`)
    .then((body) => dataOf<BuilderPage>(body));
}

export function listPages(): Promise<BuilderPage[]> {
  return apiClient()
    .get<unknown>("/content/admin/pages")
    .then((body) => {
      const data = dataOf<unknown>(body);
      if (Array.isArray(data)) return data as BuilderPage[];
      const record = data as { data?: unknown } | null;
      return Array.isArray(record?.data) ? (record.data as BuilderPage[]) : [];
    });
}

export interface EditorBindingSource {
  provider: string;
  query: Record<string, unknown>;
}

export interface EditorBindingResult {
  source: EditorBindingSource;
  status: "ready" | "empty" | "unavailable" | "invalid";
  items: unknown[];
  reason: string | null;
}

/**
 * POST builder/admin/bindings/resolve (§8.2, §8.5) with the client's
 * 5,000 ms binding timeout. Returns results keyed by the caller via
 * the source echo (the backend de-duplicates identical sources).
 */
export function resolveEditorBindings(
  sources: EditorBindingSource[],
  locale: string,
): Promise<EditorBindingResult[]> {
  if (sources.length === 0) return Promise.resolve([]);
  return apiClient()
    .post<unknown>(
      "/builder/admin/bindings/resolve",
      { sources, locale },
      { timeoutMs: BINDINGS_TIMEOUT_MS, acceptLanguage: locale },
    )
    .then((body) => dataOf<{ results: EditorBindingResult[] }>(body).results);
}

export interface AdminMediaItem {
  id: number;
  url: string | null;
  name?: string;
  filename?: string;
  extension?: string;
  variants?: Record<string, { url: string; width: number; height: number }>;
  [key: string]: unknown;
}

/** GET media/admin/media (§3.7 media picker, existing endpoint). */
export function listMedia(folderId?: number | null): Promise<AdminMediaItem[]> {
  const query = folderId === undefined || folderId === null ? "" : `?filter[folder_id]=${folderId}`;
  return apiClient()
    .get<unknown>(`/media/admin/media${query}`)
    .then((body) => {
      const data = dataOf<unknown>(body);
      const items = Array.isArray(data) ? data : (data as { data?: unknown })?.data;
      return Array.isArray(items) ? (items as AdminMediaItem[]) : [];
    });
}

/** POST media/admin/media (multipart upload, existing endpoint). */
export function uploadMedia(file: File): Promise<AdminMediaItem> {
  const form = new FormData();
  form.append("file", file);
  return apiClient()
    .request<unknown>("/media/admin/media", { method: "POST", rawBody: form })
    .then((body) => dataOf<AdminMediaItem>(body));
}

export interface BuilderTemplate {
  id: number;
  name: string;
  status: string;
  thumbnail_media_id: number | null;
  thumbnail: { url: string; variants?: Record<string, { url: string }> } | null;
  revision?: number;
  layout?: LayoutDocumentData | null;
  media?: MediaMap;
  [key: string]: unknown;
}

export function listTemplates(): Promise<BuilderTemplate[]> {
  return apiClient()
    .get<unknown>("/builder/admin/templates")
    .then((body) => {
      const data = dataOf<unknown>(body);
      const items = Array.isArray(data) ? data : (data as { data?: unknown })?.data;
      return Array.isArray(items) ? (items as BuilderTemplate[]) : [];
    });
}

export function fetchTemplate(templateId: string | number): Promise<BuilderTemplate> {
  return apiClient()
    .get<unknown>(`/builder/admin/templates/${templateId}`)
    .then((body) => dataOf<BuilderTemplate>(body));
}

export interface TemplateWrite {
  name: string;
  status: string;
  thumbnail_media_id: number | null;
  revision: number | null;
  layout: LayoutDocumentData;
}

export function createTemplate(payload: TemplateWrite): Promise<BuilderTemplate> {
  return apiClient()
    .post<unknown>("/builder/admin/templates", payload)
    .then((body) => dataOf<BuilderTemplate>(body));
}

export function updateTemplate(
  templateId: string | number,
  payload: TemplateWrite & { revision: number },
): Promise<BuilderTemplate> {
  return apiClient()
    .patch<unknown>(`/builder/admin/templates/${templateId}`, payload)
    .then((body) => dataOf<BuilderTemplate>(body));
}

export function deleteTemplate(templateId: string | number): Promise<void> {
  return apiClient()
    .delete<unknown>(`/builder/admin/templates/${templateId}`)
    .then(() => undefined);
}

export function createTemplateFromPage(payload: {
  name: string;
  thumbnail_media_id: number | null;
  page_id: number;
  language: string;
}): Promise<BuilderTemplate> {
  return apiClient()
    .post<unknown>("/builder/admin/templates/from-page", payload)
    .then((body) => dataOf<BuilderTemplate>(body));
}
