"use client";

// /site: the full-site editor — a searchable page sidebar beside the
// embedded editor shell (header/footer/home regions, CMS pages,
// commerce zones/labels and page types).

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { RequireAuth } from "../../src/components/require-auth";
import { SiteShell } from "./site-shell";

const EditorShell = dynamic(() => import("../../src/editor/editor-shell"), {
  ssr: false,
});

export default function SitePage() {
  return (
    <Suspense>
      <RequireAuth>
        <SiteShell EditorShell={EditorShell} />
      </RequireAuth>
    </Suspense>
  );
}
