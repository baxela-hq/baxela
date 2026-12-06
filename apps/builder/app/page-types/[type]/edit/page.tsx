"use client";

// /page-types/{type}/edit?lang= (E3): the store's layout for a commerce
// page type (product/category) — the same editor shell as a page, over
// the builder module's page-type layout endpoints.

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { useParams, useSearchParams } from "next/navigation";
import { RequireAuth } from "../../../../src/components/require-auth";

const EditorShell = dynamic(() => import("../../../../src/editor/editor-shell"), {
  ssr: false,
});

const KNOWN_TYPES = new Set(["product", "category"]);

function PageTypeEditor() {
  const params = useParams();
  const searchParams = useSearchParams();
  const type = typeof params.type === "string" ? params.type : String(params.type ?? "");
  const language = searchParams.get("lang") || "en";
  const embedded = searchParams.get("embed") === "1";

  if (!KNOWN_TYPES.has(type)) {
    return (
      <main style={{ padding: 24 }}>
        <p role="alert">Unknown page type.</p>
      </main>
    );
  }

  return <EditorShell target={{ kind: "pageType", pageType: type, language }} embedded={embedded} />;
}

export default function PageTypeEditPage() {
  return (
    <Suspense>
      <RequireAuth>
        <PageTypeEditor />
      </RequireAuth>
    </Suspense>
  );
}
