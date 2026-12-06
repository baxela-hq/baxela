# Step 0 spike 2 — Persian editor experience, evidence for D8 (close-out)

**This spike produces evidence; the owner decides D8.** Nothing here
pre-empts that decision. The mechanical findings below come from the
Step 0 spike (`spike/step0-phase-c`, screenshots on that branch) and
were re-confirmed live in Phase D against the real builder app
(screenshots in `step0-assets/puck-fa-phase-d*.png` on this branch).

## What was captured (Phase D, live app)

The builder editor opened on a Persian layout (`/pages/6/edit?lang=fa`,
Terms of Service, fa translation) with a real Hero block dragged from
the drawer into the canvas, its heading set to «فروش پاییزه» in the
sidebar, and published successfully (stored layout revision 2 with the
Persian heading). The wrapper carries `dir="rtl"` inherited from the
layout language (`fa` → rtl, `en` → ltr, as built in Phase C).

## Findings

1. **The whole editor chrome mirrors cleanly under `dir=rtl`.** Header
   (Publish moves top-left), fields panel (left) and blocks drawer
   (right) swap sides automatically in Puck's CSS logical properties —
   see `puck-fa-phase-d-saved.png`. No manual CSS overrides needed for
   a usable mirrored layout.
2. **Puck ships no Persian strings.** Its `Dictionary` is override-only
   (`Partial<Record<key, string>>`, ~73 keys: header, actions, outline,
   drawer, field and richtext labels). The Phase C/D builder passes no
   dictionary, so the chrome visible in the Phase D screenshots is
   Puck's built-in English. The Step 0 spike confirmed a partial fa
   dictionary (publish/undo/redo/delete/duplicate, bold/italic) renders
   Persian labels with English fallback elsewhere. Authoring the full
   fa dictionary is part of whatever D8 decides.
3. **Canvas user content needs bidi care.** With RTL inherited, Persian
   text renders correctly; mixed-direction content follows CSS bidi
   rules per block. The canvas itself does not solve user-content
   direction.
4. **Both panel directions are cheap; the tooling's grain is
   full-mirror.** Mirrored panels come free from inherited `dir`;
   forcing panels LTR inside an RTL page would need a `dir="ltr"`
   subtree wrapper — also trivial, but it fights the mirrored
   affordances (sidebar toggle sides, drawer position). D8's leaning
   ("Persian strings and a right-to-left canvas, panels left-to-right
   unless CSS overrides work") is therefore not forced by the tooling.

## Evidence quality note

The Phase D capture used the real blocks and a real save round-trip in
fa, which the Step 0 probe-content demo could not. A verdict on
Persian *merchant experience* (typing Persian in every field kind,
mixed content) still needs a Persian-speaking pass. D8 remains the
owner's decision; no setting was flipped by producing this evidence.
