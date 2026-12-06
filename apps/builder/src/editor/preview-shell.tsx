"use client";

// Preview (plan §8.5): the same three steps as the storefront —
// parseDocument, binding resolution, BlockRenderer — inside the
// builder, against admin endpoints only. ctx.isEditing is false here
// (true only in the Puck canvas); capabilities are inert, so a
// newsletter form in the preview makes no request.

import { useEffect, useState } from "react";
import {
  BlockRenderer,
  InertBlockCapabilitiesProvider,
  parseDocument,
  type LayoutDocumentData,
  type MediaMap,
} from "@baxela/block-kit";
import { blockRegistry } from "@baxela/blocks";
import { ApiError } from "../api/client";
import { fetchContext, fetchPage, fetchPageLayout, type BuilderContext } from "../api/endpoints";
import { createBuilderBlockContext } from "./block-context";
import { resolveDocumentBindings } from "./resolve-map";
import { MediaOriginBanners, useMediaOriginBanner } from "./media-origin-banner";
import { localeDir } from "./editor-shell";

export default function PreviewShell({
  pageId,
  language,
}: {
  pageId: string;
  language: string;
}) {
  const [title, setTitle] = useState<string | null>(null);
  const [document, setDocument] = useState<LayoutDocumentData | null>(null);
  const [media, setMedia] = useState<MediaMap>({});
  const [resolved, setResolved] = useState<Record<string, Record<string, never>>>({});
  const [ctxStore, setCtxStore] = useState<BuilderContext | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const { blockedOrigins, dismiss } = useMediaOriginBanner();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [page, payload, context] = await Promise.all([
          fetchPage(pageId),
          fetchPageLayout(pageId, language),
          fetchContext(),
        ]);
        if (cancelled) return;
        const translation = page.translations?.find((t) => t.language === language);
        setTitle(translation?.title ?? null);
        setCtxStore(context);
        const normalizedMedia: MediaMap = {};
        for (const [id, entry] of Object.entries(payload.media ?? {})) {
          normalizedMedia[Number(id)] = entry;
        }
        setMedia(normalizedMedia);

        if (payload.layout === null) {
          setLoaded(true);
          return;
        }
        const parsed = parseDocument(payload.layout);
        if (!parsed.success) {
          setErrors(parsed.errors);
          setLoaded(true);
          return;
        }
        setDocument(parsed.document);
        const resolvedData = await resolveDocumentBindings(parsed.document, language);
        if (cancelled) return;
        setResolved(resolvedData as Record<string, Record<string, never>>);
        setLoaded(true);
      } catch (err) {
        if (cancelled) return;
        setErrors(err instanceof ApiError ? err.codes : []);
        setMessage(err instanceof Error ? err.message : "Could not load the preview.");
        setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pageId, language]);

  const dir = localeDir(language);

  if (!loaded) {
    return (
      <main dir={dir} lang={language} style={{ padding: 24 }}>
        <p>Loading preview…</p>
      </main>
    );
  }

  const ctx = ctxStore
    ? createBuilderBlockContext(ctxStore, {
        locale: language,
        dir,
        isEditing: false,
        storeName: ctxStore.store.name,
      })
    : null;

  return (
    <main dir={dir} lang={language} style={{ padding: 24 }}>
      <p style={{ opacity: 0.7 }}>
        Preview{title ? ` — ${title}` : ""} (saved layout, base-currency prices)
      </p>
      <MediaOriginBanners blockedOrigins={blockedOrigins} onDismiss={dismiss} />
      {message ? <p role="alert">{message}</p> : null}
      {errors.length > 0 ? (
        <ul>
          {errors.map((code) => (
            <li key={code}>{code}</li>
          ))}
        </ul>
      ) : null}
      {document === null && errors.length === 0 && !message ? (
        <p>No layout saved for this language yet.</p>
      ) : null}
      {document !== null && ctx ? (
        <InertBlockCapabilitiesProvider>
          <BlockRenderer
            document={document}
            registry={blockRegistry}
            ctx={ctx}
            resolved={resolved}
            media={media}
          />
        </InertBlockCapabilitiesProvider>
      ) : null}
    </main>
  );
}
