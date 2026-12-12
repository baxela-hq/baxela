import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { EDIT_SESSION_COOKIE } from "./lib/edit-session-cookie";

// Next.js 16 renamed middleware.ts to proxy.ts; the next-intl factory is
// unchanged. Handles locale negotiation, / -> /en redirects and hreflang
// alternate links, plus (Phase 3A) edit-mode responses: any request
// carrying the storefront edit cookie is marked no-store. Note Next
// computes document Cache-Control contributions after the proxy, so
// ƒ (Dynamic) pages answer `no-cache, must-revalidate` regardless
// (verified live); the proxy header survives on redirects and route
// responses (the redeem route sets its own as well). Without the
// cookie the response is untouched.
const intlMiddleware = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  const response = intlMiddleware(request);
  if (request.cookies.has(EDIT_SESSION_COOKIE)) {
    response.headers.set("Cache-Control", "no-store");
  }
  return response;
}

export const config = {
  // Match all pathnames except for
  // - … if they start with `/api`, `/_next` or `/_vercel`
  // - … the ones containing a dot (e.g. `favicon.ico`)
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
