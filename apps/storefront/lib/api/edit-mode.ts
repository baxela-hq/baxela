import "server-only";

// Storefront edit mode (Phase 3A): present only with a valid edit
// session cookie. The cookie is an opaque, server-side-verified
// token (the backend stores only its hash) — presence alone never
// enables editing; every page load verifies it against the builder
// backend for the host-resolved store (tenant-bound). Verification
// is React-cache()d per request and the cookie is read per request
// via cookies() — nothing about edit mode is cached across requests.
// Any failure (no cookie, invalid/expired/foreign token, backend
// unreachable) resolves to the normal storefront: fail closed.

import { cache } from "react";
import { cookies } from "next/headers";
import { serverApiPost } from "@/lib/api/server";
import { EDIT_SESSION_COOKIE } from "@/lib/edit-session-cookie";

export interface EditSession {
  userId: number;
}

interface ApiVerifyResponse {
  valid: boolean;
  user_id: number | null;
}

export const resolveEditSession = cache(async (): Promise<EditSession | null> => {
  try {
    const token = (await cookies()).get(EDIT_SESSION_COOKIE)?.value;
    if (!token) return null;
    const result = await serverApiPost<ApiVerifyResponse>(
      "/builder/public/edit-mode/verify",
      { token },
    ).catch(() => null);
    if (!result?.valid || result.user_id === null) return null;
    return { userId: result.user_id };
  } catch {
    // cookies() throws during static generation — no session then.
    return null;
  }
});

export async function isEditMode(): Promise<boolean> {
  return (await resolveEditSession()) !== null;
}
