"use client";

// Root route: signed-in users land on the pages list (§8.4); without
// a session the sign-in screen takes over.

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { hasSession } from "../src/api/session";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    router.replace(hasSession() ? "/pages" : "/sign-in");
  }, [router]);

  return (
    <main style={{ padding: 24 }}>
      <h1>Baxela Builder</h1>
      <p>Loading…</p>
    </main>
  );
}
