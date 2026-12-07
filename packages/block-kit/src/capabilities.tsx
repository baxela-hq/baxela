"use client";

// Host capabilities (§3.7): the context blocks use for side effects.
// The default — and the editor canvas/preview provider — is inert:
// a missing provider can never enable a side effect. Live behaviour
// exists only in the storefront's provider (Step D).

import { createContext, useContext, type ReactNode } from "react";

export interface NewsletterResult {
  ok: boolean;
  simulated: boolean;
  message?: string;
}

/** A flattened, host-safe navigation item for chrome blocks. */
export interface ChromeNavItem {
  id: number;
  title: string | null;
  href: string;
  target: "_self" | "_blank";
  children: ChromeNavItem[];
}

/**
 * Host chrome widgets (theme composition): the storefront injects its
 * interactive header widgets through these slots — full parity on the
 * storefront, inert placeholders in the editor canvas. The provider
 * value is constructed client-side, so no function or element crosses
 * a server→client boundary.
 */
export interface BlockChromeCapabilities {
  /** The storefront's interactive utility row (search, cart, account…). */
  utilityBar?: ReactNode;
  /** The storefront's mobile drawer over the resolved nav items. */
  mobileMenu?: (items: ChromeNavItem[]) => ReactNode;
}

export interface BlockCapabilities {
  submitNewsletter: (email: string) => Promise<NewsletterResult>;
  /** Host chrome widgets; absent outside the storefront. */
  chrome?: BlockChromeCapabilities;
}

export const inertCapabilities: BlockCapabilities = {
  submitNewsletter: async () => ({ ok: true, simulated: true }),
};

const BlockCapabilitiesContext = createContext<BlockCapabilities>(inertCapabilities);

export function useBlockCapabilities(): BlockCapabilities {
  return useContext(BlockCapabilitiesContext);
}

export function InertBlockCapabilitiesProvider({ children }: { children: ReactNode }) {
  return (
    <BlockCapabilitiesContext.Provider value={inertCapabilities}>
      {children}
    </BlockCapabilitiesContext.Provider>
  );
}

export { BlockCapabilitiesContext };
