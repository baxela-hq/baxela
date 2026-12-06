"use client";

// LiveBlockCapabilitiesProvider (plan §3.7, §9.2): the ONLY place in
// the repository that knows the newsletter endpoint. The storefront
// page wraps its BlockRenderer in this provider; the builder canvas
// and preview use the inert provider from @baxela/block-kit instead.
// The existing storefront NewsletterForm keeps calling the endpoint
// directly as it does today (§9.5).

import { useMemo, type ReactNode } from "react";
import {
  BlockCapabilitiesContext,
  type BlockCapabilities,
} from "@baxela/block-kit";
import { ApiError, api } from "@/lib/api/client";

export function LiveBlockCapabilitiesProvider({
  children,
}: {
  children: ReactNode;
}) {
  const capabilities = useMemo<BlockCapabilities>(
    () => ({
      submitNewsletter: async (email: string) => {
        try {
          await api.post("contact/public/newsletter-subscribers", { email });
          return { ok: true, simulated: false };
        } catch (cause) {
          return {
            ok: false,
            simulated: false,
            message:
              cause instanceof ApiError
                ? cause.message
                : "Subscription failed. Please try again.",
          };
        }
      },
    }),
    [],
  );

  return (
    <BlockCapabilitiesContext.Provider value={capabilities}>
      {children}
    </BlockCapabilitiesContext.Provider>
  );
}
