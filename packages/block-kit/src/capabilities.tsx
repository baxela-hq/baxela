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

export interface BlockCapabilities {
  submitNewsletter: (email: string) => Promise<NewsletterResult>;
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
