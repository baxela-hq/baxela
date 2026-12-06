"use client";

// /pages/{pageId}/preview?lang= (§8.4, §8.5). The route sends
// Cache-Control: private, no-store from next.config headers (the
// preview is rendered in the browser; see §8.5).

import { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { RequireAuth } from "../../../../src/components/require-auth";
import PreviewShell from "../../../../src/editor/preview-shell";

function PagePreview() {
  const params = useParams();
  const searchParams = useSearchParams();
  const pageId = typeof params.id === "string" ? params.id : String(params.id ?? "");
  const language = searchParams.get("lang") || "en";
  return <PreviewShell pageId={pageId} language={language} />;
}

export default function PagePreviewPage() {
  return (
    <Suspense>
      <RequireAuth>
        <PagePreview />
      </RequireAuth>
    </Suspense>
  );
}
