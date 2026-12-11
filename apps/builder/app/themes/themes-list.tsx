"use client";

// Themes (/themes): the landing page for theme composition. The registry
// arrives with the store's active languages; each block theme offers its
// regions (header/footer/home) per language — the links open the same
// editor shell pages use. Coded themes are listed for orientation but
// have nothing to compose.

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  fetchThemesOverview,
  type BuilderLanguage,
  type BuilderThemeInfo,
} from "../../src/api/endpoints";

const REGIONS = ["header", "footer", "home"] as const;

export function ThemesList() {
  const [themes, setThemes] = useState<BuilderThemeInfo[] | null>(null);
  const [languages, setLanguages] = useState<BuilderLanguage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [language, setLanguage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const overview = await fetchThemesOverview();
        if (cancelled) return;
        setThemes(overview.themes);
        setLanguages(overview.languages);
        // Region compositions initialize on the store's default language;
        // start there so the first click is always the seeded document.
        setLanguage(
          overview.languages.find((entry) => entry.is_default)?.code
            ?? overview.languages[0]?.code
            ?? "en",
        );
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load themes.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: 24 }}>
      <div style={{ display: "flex", gap: 16, alignItems: "baseline" }}>
        <h1 style={{ fontSize: 24, fontWeight: 700 }}>Themes</h1>
        <Link href="/pages">Pages</Link>
        <Link href="/templates">Templates</Link>
        <Link href="/site">Site</Link>
      </div>
      {error ? <p role="alert" style={{ color: "#b91c1c", marginTop: 16 }}>{error}</p> : null}
      {themes === null && !error ? <p style={{ marginTop: 16 }}>Loading themes…</p> : null}

      {themes !== null && languages !== null ? (
        <>
          <label style={{ display: "inline-flex", gap: 8, alignItems: "center", marginTop: 16 }}>
            Language
            <select
              value={language ?? ""}
              onChange={(e) => setLanguage(e.target.value)}
              style={{ padding: 8, border: "1px solid #ccc", borderRadius: 6 }}
            >
              {languages.map((entry) => (
                <option key={entry.code} value={entry.code}>
                  {entry.name} ({entry.code}){entry.is_default ? " — default" : ""}
                </option>
              ))}
            </select>
          </label>

          <ul style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 12, listStyle: "none", padding: 0 }}>
            {themes.map((theme) => (
              <li
                key={theme.value}
                style={{ border: "1px solid #e5e5e5", borderRadius: 8, padding: 12 }}
              >
                <strong>{theme.label}</strong>{" "}
                <span style={{ opacity: 0.7 }}>
                  ({theme.value} · {theme.type === "block" ? "block-based" : "coded"})
                </span>
                <div style={{ marginTop: 8, display: "flex", gap: 12 }}>
                  {theme.type === "block" ? (
                    REGIONS.map((region) => (
                      <Link
                        key={region}
                        href={`/themes/${theme.value}/${region}/edit?lang=${language ?? "en"}`}
                      >
                        {region[0].toUpperCase() + region.slice(1)}
                      </Link>
                    ))
                  ) : (
                    <span style={{ opacity: 0.7 }}>
                      Hardcoded in the storefront — no editable regions.
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <p style={{ marginTop: 16, opacity: 0.7 }}>
            A region without a translation for the chosen language falls back to the store&apos;s
            default language on the storefront until it is saved.
          </p>
        </>
      ) : null}
    </main>
  );
}
