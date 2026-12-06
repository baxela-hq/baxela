"use client";

import { Suspense } from "react";
import { RequireAuth } from "../../src/components/require-auth";
import { PagesList } from "./pages-list";

export default function PagesPage() {
  return (
    <Suspense>
      <RequireAuth>
        <PagesList />
      </RequireAuth>
    </Suspense>
  );
}
