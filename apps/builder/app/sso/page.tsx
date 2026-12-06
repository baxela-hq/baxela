"use client";

// /sso?ticket=&tenant=&next= (E2): the admin panel's SSO entry. The
// panel (already authenticated, 2FA satisfied) mints a one-time ticket
// and loads this route in an iframe or tab; the ticket is redeemed into
// the same session the password sign-in establishes, then the browser
// lands on `next` (the editor, typically). Failure burns the ticket and
// offers the ordinary sign-in.

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { redeemBuilderSsoTicket } from "../../src/api/endpoints";
import { membershipTenantId, saveSession } from "../../src/api/session";

function SsoForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const ticket = searchParams.get("ticket") ?? "";
  const tenant = searchParams.get("tenant") ?? "";
  const next = searchParams.get("next") || "/pages";

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (!/^[a-f0-9]{64}$/.test(ticket)) {
      setBusy(false);
      setError("The sign-in link is malformed.");
      return;
    }

    redeemBuilderSsoTicket(ticket)
      .then((response) => {
        if (!response.token) {
          throw new Error("no token");
        }
        // The panel names the store it was scoped to; validated against
        // the user's real memberships before it is honored — a spoofed
        // ?tenant= falls back to the response's own default.
        const memberships = response.memberships ?? [];
        const membershipIds = memberships.map(membershipTenantId);
        const activeTenantId = tenant && membershipIds.includes(tenant)
          ? tenant
          : (response.active_tenant ? membershipTenantId(response.active_tenant) : undefined);
        saveSession({
          token: response.token,
          memberships,
          activeTenantId,
          locale: response.settings?.language,
        });
        router.replace(next);
      })
      .catch(() => {
        // Unknown, used or expired — one message, the ticket is burned
        // either way; a fresh embed mints a fresh ticket.
        setBusy(false);
        setError("This sign-in link is no longer valid. Reopen the editor from the admin panel.");
      });
  }, [ticket, tenant, next, router]);

  return (
    <main style={{ maxWidth: 460, margin: "80px auto", padding: 24, fontFamily: "inherit" }}>
      <h1 style={{ fontSize: 22, fontWeight: 700 }}>Baxela Builder</h1>
      {busy ? <p style={{ marginTop: 16 }}>Signing you in…</p> : null}
      {error ? (
        <p role="alert" style={{ marginTop: 16, color: "#b91c1c" }}>
          {error}
        </p>
      ) : null}
      {error ? (
        <p style={{ marginTop: 12 }}>
          <Link href="/sign-in">Sign in with your password instead</Link>
        </p>
      ) : null}
    </main>
  );
}

export default function SsoPage() {
  return (
    <Suspense>
      <SsoForm />
    </Suspense>
  );
}
