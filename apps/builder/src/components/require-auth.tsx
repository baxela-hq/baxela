"use client";

// Route guard (§8.4): the builder's session lives in localStorage, so
// protection is a client-side check. A 401 from the API client clears
// the session and returns here as well.

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { hasSession } from "../api/session";

function subscribeNoop(): () => void {
  return () => {};
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const allowed = useSyncExternalStore(
    subscribeNoop,
    () => hasSession(),
    () => false,
  );

  useEffect(() => {
    if (allowed) return;
    // On a hard navigation the first committed render still carries
    // the server snapshot (false); the client snapshot flips right
    // after. Re-check storage directly so a signed-in user is never
    // bounced before that flip.
    if (hasSession()) return;
    const next = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
    router.replace(`/sign-in?next=${encodeURIComponent(next)}`);
  }, [allowed, pathname, router, searchParams]);

  if (!allowed) return null;
  return <>{children}</>;
}
