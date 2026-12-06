"use client";

import { Suspense } from "react";
import { RequireAuth } from "../../src/components/require-auth";
import { TemplatesList } from "./templates-list";

export default function TemplatesPage() {
  return (
    <Suspense>
      <RequireAuth>
        <TemplatesList />
      </RequireAuth>
    </Suspense>
  );
}
