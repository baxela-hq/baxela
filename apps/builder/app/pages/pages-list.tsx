"use client";

// Pages list (§8.4 route /pages): every page with per-language Edit
// and Preview links into the builder.

import { useEffect, useState } from "react";
import Link from "next/link";
import { listPages, type BuilderPage } from "../../src/api/endpoints";

export function PagesList() {
  const [pages, setPages] = useState<BuilderPage[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listPages()
      .then(setPages)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load pages."));
  }, []);

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: 24 }}>
      <div style={{ display: "flex", gap: 16, alignItems: "baseline" }}>
        <h1 style={{ fontSize: 24, fontWeight: 700 }}>Pages</h1>
        <Link href="/templates">Templates</Link>
        <Link href="/themes">Themes</Link>
        <Link href="/site">Site</Link>
      </div>
      {error ? <p role="alert" style={{ color: "#b91c1c", marginTop: 16 }}>{error}</p> : null}
      {pages === null && !error ? <p style={{ marginTop: 16 }}>Loading pages…</p> : null}
      {pages !== null && pages.length === 0 ? <p style={{ marginTop: 16 }}>No pages yet.</p> : null}

      {/* E3: the store's commerce page-type layouts (product/category). */}
      <h2 style={{ fontSize: 16, fontWeight: 700, marginTop: 28 }}>Page types</h2>
      <ul style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
        {[
          { type: "product", label: "Product page" },
          { type: "category", label: "Category page" },
        ].map((entry) => (
          <li key={entry.type} style={{ border: "1px solid #e5e5e5", borderRadius: 8, padding: 12, display: "flex", gap: 12, alignItems: "baseline" }}>
            <strong style={{ minWidth: 140 }}>{entry.label}</strong>
            <Link href={`/page-types/${entry.type}/edit?lang=en`}>Edit layout</Link>
          </li>
        ))}
      </ul>
      <ul style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 12 }}>
        {(pages ?? []).map((page) => (
          <li key={page.id} style={{ border: "1px solid #e5e5e5", borderRadius: 8, padding: 12 }}>
            <strong>Page {page.id}</strong> <span style={{ opacity: 0.7 }}>({page.status})</span>
            {page.is_home ? <span style={{ marginLeft: 8, color: "#0f766e" }}>🏠 Homepage</span> : null}
            <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
              {(page.translations ?? []).map((translation) => (
                <span key={translation.language_id} style={{ display: "flex", gap: 12, alignItems: "baseline" }}>
                  <span style={{ minWidth: 180 }}>
                    {translation.title ?? translation.slug ?? translation.language}
                    <span style={{ opacity: 0.6 }}> ({translation.language})</span>
                  </span>
                  <Link href={`/pages/${page.id}/edit?lang=${translation.language}`}>Edit layout</Link>
                  <Link href={`/pages/${page.id}/preview?lang=${translation.language}`}>Preview</Link>
                </span>
              ))}
              {(page.translations ?? []).length === 0 ? <span>No translations.</span> : null}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
