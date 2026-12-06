# Step 0 spike 3 — Server Component architecture (close-out record)

**Provenance:** run on the throwaway `spike/step0-phase-c` branch
(commit `6f69b5c9`); durable record on `feat/template-builder`. Phase C
and Phase D (storefront renderer) re-confirmed each point in the real
apps.

## Results

1. **Server block renders with resolved data and `ctx`.** Plain function
   components in `@baxela/blocks` render identically as storefront
   Server Components (Phase D page route), builder canvas blocks and
   builder preview — one implementation per block (§3.7), proven live
   in the Phase C browser gate and the Phase D storefront gate.
2. **Client leaf hydrates and uses the capabilities context.** The
   newsletter form (client leaf in `@baxela/blocks`) reads
   `useBlockCapabilities()`; under the inert provider it made **zero**
   network requests in spike, canvas and preview (request-tracked);
   under the storefront's `LiveBlockCapabilitiesProvider` it calls the
   endpoint. A missing provider defaults to inert.
3. **The same component renders in the Puck canvas.** Blocks are invoked
   by the adapter's canvas wrapper with the same `{props, data, ctx}`
   inputs as `BlockRenderer` (§9.2); verified visually and by text
   extraction from the canvas iframe in the Phase C gate.
4. **Sanitizer output is identical server vs browser.** The full
   rich-text corpus (R1–R24, `contracts/fixtures/richtext/cases.json`)
   produced byte-identical output server-side (Node/jsdom) and in the
   browser — 24/24 in the spike, and the same corpus is green in the
   block-kit suite that ships in both hosts.

**Verdict:** the §9 architecture (server blocks + client leaves +
capabilities context + one component in both hosts + isomorphic
sanitizer) works in Next 16.3.3 as designed.
