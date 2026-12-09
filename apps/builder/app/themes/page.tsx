"use client";

import { Suspense } from "react";
import { RequireAuth } from "../../src/components/require-auth";
import { ThemesList } from "./themes-list";

export default function ThemesPage() {
  return (
    <Suspense>
      <RequireAuth>
        <ThemesList />
      </RequireAuth>
    </Suspense>
  );
}
