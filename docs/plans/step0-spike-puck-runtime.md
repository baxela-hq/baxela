# Step 0 spike 1 — Puck at runtime in Next 16.3.3 (close-out record)

**Provenance:** run on the throwaway `spike/step0-phase-c` branch
(commit `6f69b5c9`, evidence assets under its `docs/plans/step0-assets/`);
this file is the durable record on `feat/template-builder`. Phase C's
implementation (`apps/builder`) re-confirmed every finding below in the
real editor.

## Results

- **Mounts and works in Next 16.3.3** (App Router, React 19.2.8): `<Puck>`
  via `next/dynamic` `ssr: false`; editor chrome, canvas iframe, sidebar
  fields and `<Render>` all function. No SSR crashes.
- **Every manifest field kind edits and serializes** (text, textarea,
  richtext with `options.heading.levels [2,3,4]`, number, checkbox
  boolean, select, radio, custom color/link/image-picker, array, object —
  all driven end-to-end in the Phase C adapter tests and live gate).
- **Rich-text value shapes (load-bearing for the adapter):** publish /
  change data carries the field as an **HTML string**; canvas render
  props receive a **React element** (Puck's inline editor), not a plain
  JSON object. The builder adapter therefore resolves canvas HTML from
  change data by block+field (Phase C review note, deviation 3).
- **Rich-text HTML per control:** all 18 controls Puck offers produce
  markup inside `contracts/rich-text.json`'s allow-list (paragraph, bold,
  italic, underline, strike, inline code, headings 2–4, code block,
  blockquote, lists, hard break, hr, https link with exactly
  `target="_blank" rel="noopener noreferrer nofollow"`, javascript:
  links stripped to text, `style="text-align: …"`). Nothing the editor
  offers is stripped by the §3.7 sanitizer.
- **CSP finding:** Puck's default `puck.css` remotely imports
  `https://cdn.puck.run/editor/inter.css`, which the builder CSP blocks
  (total editor load failure). The app uses `@puckeditor/core/no-external.css`.
- **Canvas styles:** host CSS does not cross into the canvas iframe
  automatically; `iframe={{ syncHostStyles: true }}` copies host
  stylesheets and was verified live in Phase C (block Tailwind classes
  styled inside the canvas).
- **Bundle size:** Puck-containing client chunks ≈ 706 KiB raw /
  196 KiB gzip — editor-only payload, never in storefront bundles
  (block-kit/blocks carry no Puck dependency; CI scan per §9.1).

**Verdict:** Puck is usable in our setup with the `no-external.css`
caveat and the adapter duties above. No hard-gate stop.
