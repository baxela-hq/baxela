"use client";

// /site: the full-site editor. One fetch (fetchSiteOverview) feeds the
// sidebar — theme chrome regions, CMS pages, the site-page catalog
// (commerce zones/labels, product/category page types) and the greyed
// system pages — and the selection swaps the embedded EditorShell.
// Selection lives in the URL (/site?p=<key>[&id=<pageId>][&theme=..]
// [&lang=..][&zone=top|bottom|labels]) so links are shareable.

import { useEffect, useMemo, useState, type ComponentType } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  fetchSiteOverview,
  type BuilderCmsPageInfo,
  type BuilderLanguage,
  type BuilderSitePageInfo,
  type BuilderThemeInfo,
} from "../../src/api/endpoints";
import type { EditorTarget } from "../../src/editor/editor-shell";

type EditorShellComponent = ComponentType<{ target: EditorTarget; embedded?: boolean }>;

const REGIONS = ["header", "footer", "home"] as const;

interface Overview {
  sitePages: BuilderSitePageInfo[];
  pages: BuilderCmsPageInfo[];
  languages: BuilderLanguage[];
  themes: BuilderThemeInfo[];
}

function cmsPageTitle(page: BuilderCmsPageInfo, language: string): string {
  const translation =
    page.translations.find((entry) => entry.language === language) ?? page.translations[0];
  return translation?.title ? translation.title : `Page ${page.id}`;
}

export function SiteShell({ EditorShell }: { EditorShell: EditorShellComponent }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchSiteOverview();
        if (!cancelled) setOverview(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load the site pages.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const blockThemes = useMemo(
    () => (overview?.themes ?? []).filter((theme) => theme.type === "block"),
    [overview],
  );

  const language = useMemo(() => {
    const requested = searchParams.get("lang");
    const languages = overview?.languages ?? [];
    if (requested && languages.some((entry) => entry.code === requested)) return requested;
    return (
      languages.find((entry) => entry.is_default)?.code ?? languages[0]?.code ?? requested ?? "en"
    );
  }, [overview, searchParams]);

  const theme = useMemo(() => {
    const requested = searchParams.get("theme");
    if (requested && blockThemes.some((entry) => entry.value === requested)) return requested;
    return blockThemes[0]?.value ?? requested ?? "";
  }, [blockThemes, searchParams]);

  const selection = searchParams.get("p") ?? "";
  const pageId = searchParams.get("id") ?? "";
  const zone = searchParams.get("zone") ?? "";
  const slug = searchParams.get("slug") ?? "";

  function hrefFor(next: {
    p: string;
    id?: string;
    theme?: string;
    zone?: string;
    lang?: string;
  }): string {
    const params = new URLSearchParams();
    params.set("p", next.p);
    if (next.id) params.set("id", next.id);
    if (next.theme) params.set("theme", next.theme);
    if (next.zone) params.set("zone", next.zone);
    params.set("lang", next.lang ?? language);
    return `/site?${params.toString()}`;
  }

  function select(next: Parameters<typeof hrefFor>[0]): void {
    router.replace(hrefFor(next));
  }

  // Storefront deep links arrive by slug (Phase 3D): resolve to the
  // page id once the overview lands (prefer the current language's
  // translation, else any translation carrying the slug).
  useEffect(() => {
    if (!overview || selection !== "page" || pageId || !slug) return;
    const page =
      overview.pages.find((entry) =>
        entry.translations.some((t) => t.language === language && t.slug === slug),
      ) ?? overview.pages.find((entry) => entry.translations.some((t) => t.slug === slug));
    if (page) select({ p: "page", id: String(page.id) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, overview, pageId, selection, slug]);

  // Canonicalize a bare /site visit to the home region of the first
  // block theme (or the first CMS page when no block theme exists).
  useEffect(() => {
    if (!overview || selection) return;
    if (theme) {
      select({ p: "home", theme });
    } else if (overview.pages[0]) {
      select({ p: "page", id: String(overview.pages[0].id) });
    }
    // select/hrefFor close over the current params; the guards above
    // (overview + empty selection) are the intended trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overview, selection, theme]);

  const target: EditorTarget | null = useMemo(() => {
    if (!selection) return null;
    if (selection === "header" || selection === "footer" || selection === "home") {
      return theme ? { kind: "themeLayout", theme, region: selection, language } : null;
    }
    if (selection === "page") {
      return pageId ? { kind: "page", pageId, language } : null;
    }
    const entry = (overview?.sitePages ?? []).find((page) => page.key === selection);
    if (!entry || entry.capability === "fixed") return null;
    if (entry.capability === "semi") {
      const valid = [...(entry.zones ?? []), "labels"];
      const effectiveZone = valid.includes(zone) ? zone : (entry.zones?.[0] ?? "labels");
      return { kind: "pageType", pageType: `${entry.key}:${effectiveZone}`, language };
    }
    return { kind: "pageType", pageType: entry.key, language };
  }, [language, overview, pageId, selection, theme, zone]);

  const needle = query.trim().toLowerCase();
  const matches = (label: string): boolean =>
    needle === "" || label.toLowerCase().includes(needle);

  const catalog = overview?.sitePages ?? [];
  const commerce = catalog.filter((entry) => entry.group === "commerce");
  const system = catalog.filter((entry) => entry.capability === "fixed");
  const homeLabel = catalog.find((entry) => entry.key === "home")?.label ?? "Home";

  const itemStyle = (active: boolean): React.CSSProperties => ({
    display: "block",
    width: "100%",
    textAlign: "left",
    padding: "6px 10px",
    borderRadius: 6,
    border: "none",
    background: active ? "#e0e7ff" : "transparent",
    fontWeight: active ? 700 : 400,
    cursor: "pointer",
  });

  const sectionTitle: React.CSSProperties = {
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    opacity: 0.6,
    margin: "18px 0 6px",
  };

  return (
    <div style={{ display: "flex", height: "100vh" }}>
      <aside
        style={{
          width: 280,
          flexShrink: 0,
          borderRight: "1px solid #e5e5e5",
          padding: 16,
          overflowY: "auto",
        }}
      >
        <div style={{ display: "flex", gap: 12, alignItems: "baseline" }}>
          <strong style={{ fontSize: 18 }}>Site</strong>
          <Link href="/pages">Pages</Link>
          <Link href="/templates">Templates</Link>
          <Link href="/themes">Themes</Link>
        </div>

        <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 16 }}>
          Language
          <select
            value={language}
            onChange={(e) => select({ p: selection || "home", id: pageId || undefined, theme: theme || undefined, zone: zone || undefined, lang: e.target.value })}
            style={{ padding: 6, border: "1px solid #ccc", borderRadius: 6, flex: 1 }}
          >
            {(overview?.languages ?? []).map((entry) => (
              <option key={entry.code} value={entry.code}>
                {entry.name} ({entry.code}){entry.is_default ? " — default" : ""}
              </option>
            ))}
          </select>
        </label>

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search pages…"
          style={{
            width: "100%",
            marginTop: 12,
            padding: 8,
            border: "1px solid #ccc",
            borderRadius: 6,
            boxSizing: "border-box",
          }}
        />

        {error ? (
          <p role="alert" style={{ color: "#b91c1c", marginTop: 16 }}>
            {error}
          </p>
        ) : null}
        {overview === null && !error ? <p style={{ marginTop: 16 }}>Loading pages…</p> : null}

        {overview !== null ? (
          <>
            <h2 style={sectionTitle}>Theme chrome</h2>
            {blockThemes.length === 0 ? (
              <p style={{ opacity: 0.7, fontSize: 13 }}>No block theme — chrome is coded.</p>
            ) : (
              blockThemes.map((blockTheme) => (
                <div key={blockTheme.value}>
                  {blockThemes.length > 1 ? (
                    <p style={{ margin: "8px 0 2px", fontSize: 13, fontWeight: 600 }}>
                      {blockTheme.label}
                    </p>
                  ) : null}
                  {REGIONS.filter((region) =>
                    matches(region === "home" ? homeLabel : region),
                  ).map((region) => (
                    <button
                      key={region}
                      type="button"
                      style={itemStyle(selection === region && theme === blockTheme.value)}
                      onClick={() => select({ p: region, theme: blockTheme.value })}
                    >
                      {region === "home"
                        ? homeLabel
                        : region[0].toUpperCase() + region.slice(1)}
                    </button>
                  ))}
                </div>
              ))
            )}

            <h2 style={sectionTitle}>Pages</h2>
            {overview.pages
              .filter((page) => matches(cmsPageTitle(page, language)))
              .map((page) => (
                <button
                  key={page.id}
                  type="button"
                  style={itemStyle(selection === "page" && pageId === String(page.id))}
                  onClick={() => select({ p: "page", id: String(page.id) })}
                >
                  {cmsPageTitle(page, language)}
                </button>
              ))}
            {overview.pages.length === 0 ? (
              <p style={{ opacity: 0.7, fontSize: 13 }}>No CMS pages yet.</p>
            ) : null}

            <h2 style={sectionTitle}>Commerce</h2>
            {commerce
              .filter((entry) => matches(entry.label))
              .map((entry) => {
                if (entry.capability !== "semi") {
                  return (
                    <button
                      key={entry.key}
                      type="button"
                      style={itemStyle(selection === entry.key)}
                      onClick={() => select({ p: entry.key })}
                    >
                      {entry.label}
                    </button>
                  );
                }
                const zones = entry.zones ?? [];
                const effectiveZone =
                  selection === entry.key && [...zones, "labels"].includes(zone)
                    ? zone
                    : (zones[0] ?? "labels");
                return (
                  <div key={entry.key}>
                    <p style={{ margin: "8px 0 2px", fontSize: 13, fontWeight: 600 }}>
                      {entry.label}
                    </p>
                    {zones
                      .filter((zoneName) => matches(entry.label) || matches(zoneName))
                      .map((zoneName) => (
                        <button
                          key={zoneName}
                          type="button"
                          style={{
                            ...itemStyle(selection === entry.key && effectiveZone === zoneName),
                            paddingLeft: 22,
                          }}
                          onClick={() => select({ p: entry.key, zone: zoneName })}
                        >
                          {zoneName[0].toUpperCase() + zoneName.slice(1)} zone
                        </button>
                      ))}
                    {matches(entry.label) || matches("Labels") ? (
                      <button
                        type="button"
                        style={{
                          ...itemStyle(selection === entry.key && effectiveZone === "labels"),
                          paddingLeft: 22,
                        }}
                        onClick={() => select({ p: entry.key, zone: "labels" })}
                      >
                        Labels
                      </button>
                    ) : null}
                  </div>
                );
              })}

            <h2 style={sectionTitle}>System</h2>
            {system
              .filter((entry) => matches(entry.label))
              .map((entry) => (
                <button
                  key={entry.key}
                  type="button"
                  disabled
                  style={{ ...itemStyle(false), opacity: 0.45, cursor: "not-allowed" }}
                  title="Coded page — not editable here"
                >
                  {entry.label}
                </button>
              ))}
          </>
        ) : null}
      </aside>

      <main style={{ flex: 1, minWidth: 0 }}>
        {target ? (
          <EditorShell key={JSON.stringify(target)} target={target} embedded />
        ) : overview !== null ? (
          <p style={{ padding: 24 }}>Select a page on the left.</p>
        ) : null}
      </main>
    </div>
  );
}
