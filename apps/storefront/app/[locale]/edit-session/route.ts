import { NextResponse, type NextRequest } from "next/server";
import { serverApiPost } from "@/lib/api/server";
import { EDIT_SESSION_COOKIE } from "@/lib/edit-session-cookie";

// Storefront edit-session redemption (Phase 3A). The builder opens
// this URL in its live-page iframe with a freshly minted single-use
// ticket; the ticket is exchanged server-side for an edit session
// (the token never reaches browser JavaScript) and set as the
// httpOnly edit cookie before redirecting to the target page.
// Failures (unknown/replayed/expired/wrong-tenant ticket, backend
// down) redirect without a cookie — the page renders normally and
// edit mode simply never appears (fail closed, no oracle).

interface ApiRedeemResponse {
  edit_cookie: string;
  max_age: number;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ locale: string }> },
) {
  const { locale } = await params;
  const ticket = request.nextUrl.searchParams.get("ticket") ?? "";
  const rawNext = request.nextUrl.searchParams.get("next") ?? "";
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : `/${locale}`;

  const response = NextResponse.redirect(new URL(next, request.url), 307);
  response.headers.set("Cache-Control", "no-store");

  if (/^[a-f0-9]{64}$/.test(ticket)) {
    const redeemed = await serverApiPost<ApiRedeemResponse>(
      "/builder/public/edit-mode/redeem",
      { ticket },
      { locale },
    ).catch((error: unknown) => {
      console.warn("[edit-session] redeem failed", error instanceof Error ? error.message : error);
      return null;
    });
    if (redeemed) {
      const secure =
        request.nextUrl.protocol === "https:" ||
        request.headers.get("x-forwarded-proto") === "https";
      response.cookies.set(EDIT_SESSION_COOKIE, redeemed.edit_cookie, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: redeemed.max_age,
        secure,
      });
    }
  }

  return response;
}
