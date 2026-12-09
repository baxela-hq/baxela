"use client";

// /themes/{theme}/{region}/edit?lang= (theme composition): the store's
// layout for a block theme's region — the same editor shell as a page,
// over the builder module's theme-layout endpoints. The theme and
// region travel through load AND save, so one theme's composition can
// never overwrite another's. Reached full-page from /themes (the admin
// panel's customize entry points deep-link here too).

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { useParams, useSearchParams } from "next/navigation";
import { RequireAuth } from "../../../../../src/components/require-auth";

const EditorShell = dynamic(
  () => import("../../../../../src/editor/editor-shell"),
  {
    ssr: false,
  }
);

const KNOWN_REGIONS = new Set(["header", "footer", "home"]);

function ThemeRegionEditor() {
  const params = useParams();
  const searchParams = useSearchParams();
  const theme = typeof params.theme === "string" ? params.theme : String(params.theme ?? "");
  const region = typeof params.region === "string" ? params.region : String(params.region ?? "");
  const language = searchParams.get("lang") || "en";

  if (theme === "" || !KNOWN_REGIONS.has(region)) {
    return (
      <main style={{ padding: 24 }}>
        <p role="alert">Unknown theme region.</p>
      </main>
    );
  }

  return (
    <EditorShell
      target={{ kind: "themeLayout", theme, region, language }}
    />
  );
}

export default function ThemeRegionEditPage() {
  return (
    <Suspense>
      <RequireAuth>
        <ThemeRegionEditor />
      </RequireAuth>
    </Suspense>
  );
}
