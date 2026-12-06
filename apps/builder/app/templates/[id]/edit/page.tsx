"use client";

// /templates/{templateId}/edit (§8.4): the same editor shell as
// pages, saving through the template endpoints (§8.2).

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { RequireAuth } from "../../../../src/components/require-auth";

const EditorShell = dynamic(() => import("../../../../src/editor/editor-shell"), {
  ssr: false,
});

function TemplateEditor() {
  const params = useParams();
  const templateId = typeof params.id === "string" ? params.id : String(params.id ?? "");
  return <EditorShell target={{ kind: "template", templateId }} />;
}

export default function TemplateEditPage() {
  return (
    <Suspense>
      <RequireAuth>
        <TemplateEditor />
      </RequireAuth>
    </Suspense>
  );
}
