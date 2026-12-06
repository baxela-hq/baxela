"use client";

// /pages/{pageId}/edit?lang= (§8.4). Puck is editor-only weight, so
// the shell loads client-side (spike-verified mounting path).

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { useParams, useSearchParams } from "next/navigation";
import { RequireAuth } from "../../../../src/components/require-auth";

const EditorShell = dynamic(() => import("../../../../src/editor/editor-shell"), {
  ssr: false,
});

function PageEditor() {
  const params = useParams();
  const searchParams = useSearchParams();
  const pageId = typeof params.id === "string" ? params.id : String(params.id ?? "");
  const language = searchParams.get("lang") || "en";
  // E2: embedded in the admin panel — the shell drops its navigation.
  const embedded = searchParams.get("embed") === "1";
  return <EditorShell target={{ kind: "page", pageId, language }} embedded={embedded} />;
}

export default function PageEditPage() {
  return (
    <Suspense>
      <RequireAuth>
        <PageEditor />
      </RequireAuth>
    </Suspense>
  );
}
