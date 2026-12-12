"use client";

// The editor shell (plan §3.2, §9.2): loads a page layout (or
// template) plus the store context, mounts Puck with manifest-built
// fields, resolves canvas binding data from the editor endpoint, and
// publishes through the adapter with client-side validation first
// (§12: invalid documents are rejected before reaching the backend).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Puck } from "@puckeditor/core";
import "@puckeditor/core/no-external.css";
import {
  breakpointForWidth,
  parseDocument,
  validateDocument,
  type BreakpointName,
  type LayoutDocumentData,
  type MediaMap,
  type SlotResult,
} from "@baxela/block-kit";
import { blockRegistry } from "@baxela/blocks";
import { ApiError } from "../api/client";
import {
  fetchContext,
  fetchPageLayout,
  fetchSiteOverview,
  fetchPageTypeLayout,
  fetchTemplate,
  fetchThemeLayout,
  savePageLayout,
  savePageTypeLayout,
  mintEditTicket,
  saveThemeLayout,
  updateTemplate,
  type BuilderContext,
} from "../api/endpoints";
import {
  CanvasDataProvider,
  NavigationGuard,
  type CanvasBlockData,
} from "./canvas-context";
import { createBuilderBlockContext } from "./block-context";
import { MediaPickerModal } from "./media-picker";
import {
  applyBreakpointView,
  BreakpointContext,
  buildPuckConfig,
  CanvasMediaProvider,
  extractBreakpointOverrides,
  CanvasRichTextProvider,
  documentToPuck,
  puckToDocument,
  PuckAdapterAbort,
  richTextHtmlByBlockPath,
  UNSUPPORTED_TYPE,
  type MediaPickResult,
  type PuckDataLike,
} from "./puck-adapter";
import { LiveOverlay } from "./live/live-overlay";
import { PuckBridge, type PuckBridgeApi } from "./live/puck-bridge";
import { resolveDocumentBindings } from "./resolve-map";
import { MediaOriginBanners, useMediaOriginBanner } from "./media-origin-banner";

export type EditorTarget =
  | { kind: "page"; pageId: string; language: string }
  | { kind: "pageType"; pageType: string; language: string }
  | { kind: "themeLayout"; theme: string; region: string; language: string }
  | { kind: "template"; templateId: string };

const EMPTY_DOCUMENT: LayoutDocumentData = { version: 1, blocks: [] };

/** Storefront origin for Live-page mode (Phase 3B). */
const STOREFRONT_ORIGIN =
  process.env.NEXT_PUBLIC_STOREFRONT_URL ?? "http://localhost:3000";

export function localeDir(locale: string): "ltr" | "rtl" {
  return locale === "fa" ? "rtl" : "ltr";
}

export default function EditorShell({
  target,
  embedded = false,
}: {
  target: EditorTarget;
  /** E2: true inside the admin panel's iframe — hides list navigation. */
  embedded?: boolean;
}) {
  const router = useRouter();
  const locale = target.kind === "template" ? "en" : target.language;
  const dir = localeDir(locale);

  const [storeContext, setStoreContext] = useState<BuilderContext | null>(null);
  const [revision, setRevision] = useState(0);
  const [puckData, setPuckData] = useState<PuckDataLike>({ content: [], root: { props: {} }, zones: {} });
  const [canvasData, setCanvasData] = useState<Record<string, CanvasBlockData>>({});
  const [mediaMap, setMediaMap] = useState<MediaMap>({});
  const [errorCodes, setErrorCodes] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { blockedOrigins, dismiss } = useMediaOriginBanner();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerPick, setPickerPick] = useState<((item: MediaPickResult) => void) | null>(null);
  const resolveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resolveSeq = useRef(0);

  // Live editing (2B): the bridge publishes Puck's dispatch/selectors
  // from inside the Puck tree; the overlay (host DOM) drives canvas
  // selection/actions through it. selectedBlockId mirrors Puck's
  // itemSelector — the single source of truth both ways.
  const bridgeRef = useRef<PuckBridgeApi | null>(null);
  const liveContainerRef = useRef<HTMLDivElement>(null);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);

  // Breakpoint bucket derived from Puck's viewport buttons (Phase 4B):
  // the stock viewport switcher constrains canvas width; the bucket
  // decides which `_breakpoints` overrides the canvas/fields resolve.
  const [breakpoint, setBreakpoint] = useState<BreakpointName | null>(null);
  const onViewportWidth = useCallback((width: number | "100%") => {
    setBreakpoint(breakpointForWidth(width));
  }, []);
  const displayData = useMemo(
    () =>
      breakpoint
        ? applyBreakpointView(puckData, blockRegistry, breakpoint)
        : puckData,
    [breakpoint, puckData],
  );

  // Puck ignores external `data` prop changes after mount, so push the
  // merged view into its store on bucket switches (fields panel then
  // shows the active breakpoint's values; onChange extracts back).
  const puckDataRef = useRef(puckData);
  puckDataRef.current = puckData;
  useEffect(() => {
    const api = bridgeRef.current;
    if (!api) return;
    const merged = breakpoint
      ? applyBreakpointView(puckDataRef.current, blockRegistry, breakpoint)
      : puckDataRef.current;
    api.dispatch({
      type: "setData",
      data: { content: merged.content },
    } as never);
    // Only on bucket change; puckData reads via ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [breakpoint]);

  // Live-page mode (Phase 3B): the canvas pane becomes an iframe of
  // the real storefront (edit cookie minted per activation). Puck
  // stays mounted but hidden so the bridge/dispatch and the save
  // pipeline keep working against the same document store.
  const liveIframeRef = useRef<HTMLIFrameElement>(null);
  const [liveSrc, setLiveSrc] = useState<string | null>(null);
  const [liveBusy, setLiveBusy] = useState(false);

  const resolveLivePath = useCallback(async (): Promise<string> => {
    const prefix = `/${locale}`;
    if (target.kind === "themeLayout" || target.kind === "template") {
      return prefix;
    }
    if (target.kind === "page") {
      try {
        const overview = await fetchSiteOverview();
        const page = overview.pages.find((entry) => String(entry.id) === String(target.pageId));
        const slug =
          page?.translations.find((entry) => entry.language === locale)?.slug ??
          page?.translations[0]?.slug;
        return slug ? `${prefix}/pages/${slug}` : prefix;
      } catch {
        return prefix;
      }
    }
    // Semi zones/labels and full-replacement page types map to their
    // storefront routes. Detail page types (product/blog post/brand
    // detail) open the list landing this phase — there is no sample
    // entity picker yet; zone/label editing targets are list pages.
    switch (target.pageType.split(":")[0]) {
      case "blog.list":
        return `${prefix}/blog`;
      case "blog.post":
        return `${prefix}/blog`;
      case "brands.list":
        return `${prefix}/brands`;
      case "brands.detail":
        return `${prefix}/brands`;
      default:
        return `${prefix}/products`;
    }
  }, [locale, target]);

  const activateLive = useCallback(async () => {
    setLiveBusy(true);
    try {
      const [minted, path] = await Promise.all([mintEditTicket(), resolveLivePath()]);
      setLiveSrc(
        `${STOREFRONT_ORIGIN}/${locale}/edit-session?ticket=${minted.ticket}&next=${encodeURIComponent(path)}`,
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not open the live page.");
    } finally {
      setLiveBusy(false);
    }
  }, [locale, resolveLivePath]);

  // Template identity fields (§8.2 template writes).
  const [templateName, setTemplateName] = useState("");
  const [templateStatus, setTemplateStatus] = useState("draft");
  const [templateThumbnailId, setTemplateThumbnailId] = useState<number | null>(null);

  // One context per editing session (§9.2): memoised on the store
  // context, locale and direction (all fixed for a mount).
  const ctx = useMemo(() => {
    if (!storeContext) return null;
    return createBuilderBlockContext(storeContext, {
      locale,
      dir,
      isEditing: true,
      storeName: storeContext.store.name,
      onMoneyEvent: (event) => {
        console.warn(`[builder money] ${event.reason}: ${event.base} -> ${event.display}`);
      },
    });
  }, [storeContext, locale, dir]);

  const openMediaPicker = useCallback((onPick: (item: MediaPickResult) => void) => {
    setPickerPick(() => (item: MediaPickResult) => {
      if (item.url) {
        setMediaMap((prev) => ({
          ...prev,
          [item.media_id]: { url: item.url as string, variants: item.variants ?? {} },
        }));
      }
      onPick(item);
    });
    setPickerOpen(true);
  }, []);

  const config = useMemo(() => {
    if (!ctx) return null;
    return buildPuckConfig(blockRegistry, { ctx, openMediaPicker });
  }, [ctx, openMediaPicker]);

  // Canonical richtext HTML for the canvas (whose richtext render
  // props are React elements, not values — see puck-adapter).
  const richTextHtml = useMemo(
    () => richTextHtmlByBlockPath(puckData.content, blockRegistry),
    [puckData],
  );

  const liveBlocks = useMemo(() => {
    // Flattened with parentage (Phase 4A): nested slot children carry
    // their section's id as parentId so overlay/drag can reason in
    // zones instead of a flat list.
    type Flat = { id: string; type: string; label: string; category: string; parentId: string | null };
    const flatten = (items: typeof puckData.content, parentId: string | null): Flat[] => {
      const out: Flat[] = [];
      for (const item of items) {
        const id = String(item.props["id"] ?? "");
        out.push({
          id,
          type: item.type,
          label: blockRegistry[item.type]?.manifest.label ?? item.type,
          category: blockRegistry[item.type]?.manifest.category ?? "",
          parentId,
        });
        const children = item.props["children"];
        if (Array.isArray(children)) {
          out.push(...flatten(children as typeof puckData.content, id));
        }
      }
      return out;
    };
    return flatten(puckData.content, null);
  }, [puckData]);

  const unsupportedTypes = useMemo(() => {
    const out: string[] = [];
    const walk = (items: typeof puckData.content): void => {
      for (const item of items) {
        if (item.type === UNSUPPORTED_TYPE) {
          out.push(String(item.props["originalType"] ?? "unknown"));
        }
        const children = item.props["children"];
        if (Array.isArray(children)) walk(children as typeof puckData.content);
      }
    };
    walk(puckData.content);
    return out;
  }, [puckData]);

  // Initial load: store context + layout/document + media (§8.2).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const context = target.kind === "page" ? await fetchContext() : await fetchContext();
        const payload =
          target.kind === "page"
            ? await fetchPageLayout(target.pageId, target.language)
            : target.kind === "pageType"
              ? await fetchPageTypeLayout(target.pageType, target.language)
              : target.kind === "themeLayout"
                ? await fetchThemeLayout(target.theme, target.region, target.language)
                : await (async () => {
                  const template = await fetchTemplate(target.templateId);
                  return {
                    revision: template.revision ?? 0,
                    layout: template.layout ?? null,
                    media: template.media ?? {},
                  };
                })();
        if (cancelled) return;
        setStoreContext(context);
        setRevision(payload.revision);
        const normalizedMedia: MediaMap = {};
        for (const [id, entry] of Object.entries(payload.media ?? {})) {
          normalizedMedia[Number(id)] = entry;
        }
        setMediaMap(normalizedMedia);
        const document = payload.layout ?? EMPTY_DOCUMENT;
        setPuckData(documentToPuck(document, blockRegistry));
        // Initial canvas data (§9.2): resolve the loaded document too.
        void resolveDocumentBindings(document, locale)
          .then((resolved) => {
            if (cancelled) return;
            const mapped: Record<string, CanvasBlockData> = {};
            for (const [blockId, slots] of Object.entries(resolved)) {
              mapped[blockId] = slots as Record<string, SlotResult>;
            }
            setCanvasData(mapped);
          })
          .catch(() => undefined);
        if (target.kind === "template") {
          void fetchTemplate(target.templateId).then((template) => {
            if (cancelled) return;
            setTemplateName(template.name);
            setTemplateStatus(template.status);
            setTemplateThumbnailId(template.thumbnail_media_id);
          });
        }
      } catch (err) {
        if (!cancelled) {
          setErrorCodes(err instanceof ApiError ? err.codes : []);
          setMessage(err instanceof Error ? err.message : "Could not load the editor.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [target, locale]);

  function scheduleResolve(data: PuckDataLike) {
    if (resolveTimer.current) clearTimeout(resolveTimer.current);
    resolveTimer.current = setTimeout(async () => {
      const seq = ++resolveSeq.current;
      let document: LayoutDocumentData;
      try {
        document = puckToDocument(data, blockRegistry);
      } catch {
        return; // Unsupported/slot content: canvas keeps last data.
      }
      try {
        const resolved = await resolveDocumentBindings(document, locale);
        if (seq !== resolveSeq.current) return;
        const mapped: Record<string, CanvasBlockData> = {};
        for (const [blockId, slots] of Object.entries(resolved)) {
          mapped[blockId] = slots as Record<string, SlotResult>;
        }
        setCanvasData(mapped);
      } catch {
        // Binding failures degrade per-slot (§3.4 failure isolation);
        // the endpoint reports them as results, so a throw here is a
        // transport failure: keep the last good data on canvas.
      }
    }, 600);
  }

  async function handlePublish(data: PuckDataLike) {
    setMessage(null);
    setErrorCodes([]);
    let document: LayoutDocumentData;
    try {
      document = puckToDocument(data, blockRegistry);
    } catch (err) {
      if (err instanceof PuckAdapterAbort) {
        setMessage(err.message);
        if (err.reason === "unsupported") {
          setErrorCodes((prev) => prev);
        }
      } else {
        setMessage(err instanceof Error ? err.message : "Save aborted.");
      }
      return;
    }

    // Client-side validation before the save reaches the backend (§12).
    const codes = validateDocument(document);
    if (codes.length > 0) {
      setErrorCodes(codes);
      setMessage("This document is invalid and was not sent.");
      return;
    }
    const parsed = parseDocument(document);
    if (!parsed.success) {
      setErrorCodes(parsed.errors);
      return;
    }

    setSaving(true);
    try {
      if (target.kind === "page") {
        const saved = await savePageLayout(target.pageId, target.language, revision, document);
        setRevision(saved.revision);
      } else if (target.kind === "pageType") {
        const saved = await savePageTypeLayout(target.pageType, target.language, revision, document);
        setRevision(saved.revision);
      } else if (target.kind === "themeLayout") {
        const saved = await saveThemeLayout(target.theme, target.region, target.language, revision, document);
        setRevision(saved.revision);
      } else {
        const saved = await updateTemplate(target.templateId, {
          name: templateName,
          status: templateStatus,
          thumbnail_media_id: templateThumbnailId,
          revision,
          layout: document,
        });
        setRevision(saved.revision ?? revision);
      }
      setMessage("Saved.");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setMessage("This layout changed elsewhere (stale revision). Reload the page before saving again.");
      } else if (err instanceof ApiError) {
        setErrorCodes(err.codes);
        setMessage(err.message);
      } else {
        setMessage(err instanceof Error ? err.message : "Save failed.");
      }
    } finally {
      setSaving(false);
    }
  }

  if (!ctx || !config) {
    return (
      <main dir={dir} lang={locale} style={{ padding: 24 }}>
        <p>{message ?? "Loading editor…"}</p>
        {errorCodes.length > 0 ? (
          <ul>{errorCodes.map((code) => <li key={code}>{code}</li>)}</ul>
        ) : null}
      </main>
    );
  }

  return (
    <div dir={dir} lang={locale} style={{ height: "100vh", display: "flex", flexDirection: "column" }}>
      <div
        style={{
          display: "flex",
          gap: 16,
          alignItems: "center",
          padding: "8px 16px",
          borderBottom: "1px solid #e5e5e5",
          flexWrap: "wrap",
        }}
      >
        <strong>Baxela Builder</strong>
        <span>
          {target.kind === "page"
            ? `Page ${target.pageId} · ${target.language} · revision ${revision}`
            : target.kind === "pageType"
              ? `${target.pageType === "product" ? "Product page" : target.pageType === "category" ? "Category page" : target.pageType} · ${target.language} · revision ${revision}`
              : target.kind === "themeLayout"
                ? `Theme ${target.theme} · ${target.region} · ${target.language} · revision ${revision}`
                : `Template ${target.templateId} · revision ${revision}`}
        </span>
        {target.kind === "page" ? (
          <button
            type="button"
            onClick={() => router.push(`/pages/${target.pageId}/preview?lang=${target.language}`)}
          >
            Preview
          </button>
        ) : null}
        {liveSrc ? (
          <>
            <button type="button" onClick={() => void activateLive()} disabled={liveBusy}>
              Reconnect live
            </button>
            <button
              type="button"
              onClick={() => {
                setLiveSrc(null);
                setSelectedBlockId(null);
              }}
            >
              Canvas
            </button>
            <button type="button" onClick={() => void handlePublish(puckData)}>
              Publish
            </button>
          </>
        ) : (
          <button type="button" onClick={() => void activateLive()} disabled={liveBusy}>
            Live page
          </button>
        )}
        {embedded ? null : (
          <>
            <button type="button" onClick={() => router.push("/pages")}>
              Pages
            </button>
            <button type="button" onClick={() => router.push("/templates")}>
              Templates
            </button>
            <button type="button" onClick={() => router.push("/themes")}>
              Themes
            </button>
            <button type="button" onClick={() => router.push("/site")}>
              Site
            </button>
          </>
        )}
        {saving ? <span>Saving…</span> : null}
        {message ? <span role="status">{message}</span> : null}
      </div>

      {target.kind === "template" ? (
        <div style={{ display: "flex", gap: 12, padding: "8px 16px", borderBottom: "1px solid #e5e5e5", flexWrap: "wrap" }}>
          <label>
            Name{" "}
            <input value={templateName} onChange={(e) => setTemplateName(e.target.value)} />
          </label>
          <label>
            Status{" "}
            <select value={templateStatus} onChange={(e) => setTemplateStatus(e.target.value)}>
              <option value="draft">draft</option>
              <option value="published">published</option>
            </select>
          </label>
          <label>
            Thumbnail media id{" "}
            <input
              type="number"
              value={templateThumbnailId ?? ""}
              placeholder="none"
              onChange={(e) => setTemplateThumbnailId(e.target.value === "" ? null : Number(e.target.value))}
            />
          </label>
        </div>
      ) : null}

      <MediaOriginBanners blockedOrigins={blockedOrigins} onDismiss={dismiss} />

      {unsupportedTypes.length > 0 ? (
        <div role="alert" style={{ padding: "8px 16px", background: "#fef2f2", color: "#b91c1c" }}>
          Unsupported blocks: {unsupportedTypes.join(", ")}. Delete them before saving.
        </div>
      ) : null}
      {errorCodes.length > 0 ? (
        <div role="alert" style={{ padding: "8px 16px", background: "#fef2f2", color: "#b91c1c" }}>
          <p>The document was rejected:</p>
          <ul>
            {errorCodes.map((code) => (
              <li key={code}>{code}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div ref={liveContainerRef} style={{ flex: 1, minHeight: 0, position: "relative" }}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            visibility: liveSrc ? "hidden" : "visible",
            pointerEvents: liveSrc ? "none" : "auto",
          }}
        >
        <CanvasDataProvider data={canvasData}>
          <CanvasMediaProvider media={mediaMap}>
            <CanvasRichTextProvider htmlByPath={richTextHtml}>
            <NavigationGuard>
              <BreakpointContext.Provider value={breakpoint}>
              <Puck
                config={config}
                data={displayData}
                permissions={{ drag: false }}
                iframe={{ enabled: true, syncHostStyles: true, waitForStyles: true }}
                overrides={{
                  // Live overlay replaces Puck's in-iframe chrome (2B).
                  componentOverlay: ({ children }) => <>{children}</>,
                  actionBar: () => <></>,
                  headerActions: ({ children }) => (
                    <PuckBridge
                      bridgeRef={bridgeRef}
                      onSelectionChange={setSelectedBlockId}
                      onViewportWidth={onViewportWidth}
                    >
                      {children}
                    </PuckBridge>
                  ),
                  // Palette drag handles for live insertion (2D): the
                  // stock palette stays, each item gains a grip the
                  // overlay's container delegation picks up.
                  drawerItem: ({ children, name }) => (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <button
                        type="button"
                        aria-label={`Drag ${name} block onto the canvas`}
                        title={`Drag ${name} block onto the canvas`}
                        data-live-drag-type={name}
                        style={{
                          border: "none",
                          background: "transparent",
                          cursor: "grab",
                          padding: "2px 4px",
                          color: "#64748b",
                          touchAction: "none",
                        }}
                      >
                        ⠿
                      </button>
                      {children}
                    </span>
                  ),
                }}
                onChange={(data) => {
                  const canonical = breakpoint
                    ? extractBreakpointOverrides(
                        data as PuckDataLike,
                        puckData,
                        blockRegistry,
                        breakpoint,
                      )
                    : (data as PuckDataLike);
                  setPuckData(canonical);
                  scheduleResolve(canonical);
                }}
                onPublish={(data) => void handlePublish(data as PuckDataLike)}
              />
              </BreakpointContext.Provider>
            </NavigationGuard>
            </CanvasRichTextProvider>
          </CanvasMediaProvider>
        </CanvasDataProvider>
        </div>
        {liveSrc ? (
          <iframe
            ref={liveIframeRef}
            key={liveSrc}
            title="Live storefront page"
            src={liveSrc}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              border: 0,
              background: "#fff",
            }}
          />
        ) : null}
        <LiveOverlay
          containerRef={liveContainerRef}
          bridgeRef={bridgeRef}
          selectedId={selectedBlockId}
          onSelect={setSelectedBlockId}
          blocks={liveBlocks}
          fieldKindFor={(type, prop) => {
            const schemas = blockRegistry[type]?.manifest.schemas;
            return schemas?.[schemas.length - 1]?.fields[prop]?.kind;
          }}
          typeInfoFor={(type) => ({
            label: blockRegistry[type]?.manifest.label ?? type,
            category: blockRegistry[type]?.manifest.category ?? "",
          })}
          rejectDrops={target.kind === "pageType" && target.pageType.endsWith(":labels")}
          onReject={(message) => setMessage(message)}
          liveMode={liveSrc !== null}
          storefrontOrigin={STOREFRONT_ORIGIN}
          liveIframeRef={liveIframeRef}
          language={locale}
          targetPageType={target.kind === "pageType" ? target.pageType : null}
        />
      </div>

      <MediaPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={(item) => pickerPick?.(item)}
      />
    </div>
  );
}
