"use client";

// Sign-in (plan §8.4): the same flow as the admin panel —
// POST auth/public/auth/signin, optional 2FA verify, token in
// localStorage, selected store sent as X-Tenant-Id by the client.
// Forced 2FA enrollment goes to the admin panel (§8.4 step 2).

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, verifyTwoFactor, type SignInResponse } from "../../src/api/endpoints";
import {
  membershipTenantId,
  saveSession,
  setSelectedTenant,
  type TenantMembership,
} from "../../src/api/session";

type Stage =
  | { kind: "credentials"; error: string | null }
  | { kind: "two-factor"; challenge: string; error: string | null }
  | {
      kind: "select-store";
      response: SignInResponse;
      memberships: TenantMembership[];
      error: string | null;
    }
  | { kind: "enrollment" };

function tenantLabel(membership: TenantMembership, index: number): string {
  if (typeof membership.name === "string" && membership.name !== "") return membership.name;
  const tenant = membership.tenant as { name?: string } | undefined;
  if (tenant?.name) return tenant.name;
  return `Store ${membershipTenantId(membership) ?? index + 1}`;
}

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/pages";

  const [stage, setStage] = useState<Stage>({ kind: "credentials", error: null });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [chosenTenant, setChosenTenant] = useState<string>("");

  function finish(response: SignInResponse) {
    if (!response.token) {
      setStage({ kind: "credentials", error: "Sign-in did not return a token." });
      return;
    }
    const memberships = response.memberships ?? [];
    const activeId = response.active_tenant ? membershipTenantId(response.active_tenant) : null;
    saveSession({
      token: response.token,
      memberships,
      activeTenantId: activeId,
      locale:
        typeof response.settings?.language === "string" ? response.settings.language : "en",
    });
    if (!activeId && memberships.length > 1) {
      setChosenTenant(membershipTenantId(memberships[0]) ?? "");
      setStage({ kind: "select-store", response, memberships, error: null });
      return;
    }
    router.replace(next);
  }

  function handleResponse(response: SignInResponse) {
    if (response.two_factor_enrollment_required && response.challenge_token) {
      setStage({ kind: "enrollment" });
      return;
    }
    if (response.two_factor_required && response.challenge_token) {
      setStage({ kind: "two-factor", challenge: response.challenge_token, error: null });
      return;
    }
    finish(response);
  }

  async function onCredentials(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      handleResponse(await signIn(email, password));
    } catch (err) {
      setStage({
        kind: "credentials",
        error: err instanceof Error ? err.message : "Sign-in failed.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function onTwoFactor(event: FormEvent) {
    event.preventDefault();
    if (stage.kind !== "two-factor") return;
    setBusy(true);
    try {
      handleResponse(await verifyTwoFactor(stage.challenge, code));
    } catch (err) {
      setStage({
        kind: "two-factor",
        challenge: stage.challenge,
        error: err instanceof Error ? err.message : "Verification failed.",
      });
    } finally {
      setBusy(false);
    }
  }

  function onSelectStore(event: FormEvent) {
    event.preventDefault();
    if (chosenTenant) setSelectedTenant(chosenTenant);
    router.replace(next);
  }

  const inputStyle = {
    display: "block",
    width: "100%",
    marginTop: 4,
    padding: 8,
    border: "1px solid #ccc",
    borderRadius: 6,
  } as const;

  return (
    <main style={{ maxWidth: 400, margin: "10vh auto", padding: 24 }}>
      <h1 style={{ fontSize: 24, fontWeight: 700 }}>Baxela Builder</h1>

      {stage.kind === "credentials" ? (
        <form onSubmit={onCredentials} style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 12 }}>
          <label>
            Email
            <input style={inputStyle} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
          </label>
          <label>
            Password
            <input style={inputStyle} type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </label>
          {stage.error ? <p role="alert" style={{ color: "#b91c1c" }}>{stage.error}</p> : null}
          <button type="submit" disabled={busy} style={{ padding: "8px 16px", border: "1px solid #111", borderRadius: 8 }}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      ) : null}

      {stage.kind === "two-factor" ? (
        <form onSubmit={onTwoFactor} style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 12 }}>
          <p>Enter the code from your authenticator app or a recovery code.</p>
          <label>
            Code
            <input style={inputStyle} required value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" />
          </label>
          {stage.error ? <p role="alert" style={{ color: "#b91c1c" }}>{stage.error}</p> : null}
          <button type="submit" disabled={busy} style={{ padding: "8px 16px", border: "1px solid #111", borderRadius: 8 }}>
            {busy ? "Verifying…" : "Verify"}
          </button>
        </form>
      ) : null}

      {stage.kind === "select-store" ? (
        <form onSubmit={onSelectStore} style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 12 }}>
          <p>Choose the store to edit.</p>
          <select value={chosenTenant} onChange={(e) => setChosenTenant(e.target.value)} style={inputStyle}>
            {stage.memberships.map((membership, index) => (
              <option key={membershipTenantId(membership) ?? index} value={membershipTenantId(membership) ?? ""}>
                {tenantLabel(membership, index)}
              </option>
            ))}
          </select>
          <button type="submit" style={{ padding: "8px 16px", border: "1px solid #111", borderRadius: 8 }}>
            Continue
          </button>
        </form>
      ) : null}

      {stage.kind === "enrollment" ? (
        <p role="alert" style={{ marginTop: 24 }}>
          Two-factor authentication enrollment is required. Please complete it in the admin panel,
          then sign in here again.
        </p>
      ) : null}
    </main>
  );
}

export default function SignInPage() {
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}
