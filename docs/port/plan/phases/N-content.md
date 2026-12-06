# Phase N — Content module

Written against MASTER v0.3 · Track: Platform β · Executor: agent · Depends on: J, I (K for protected-route specs — skip/unskip rule, MASTER §5 step 14) · Parallel with: M, P

## Goal

Port Content (6,433 prod LOC, 39 controllers, 47 actions, 11 models, 11 migrations, 7 requests, 39 routes): pages/blocks with the multi-language `*_translations` system, publishing states, hreflang + structured data (gap-b2).

Laravel source: `apps/backend/Modules/Content/**`, `docs/plans/gap-b2-hreflang-structured-data.md`, `ResolvesLanguagesTrait`/`LanguageUniquePair` equivalents from F.

## Steps

1. Loop 0–4: content tables incl. `content_page_translations`-family (tenant-scoped; §4.4), entities, migrations, relations to media (references via events/gateways, not direct).
2. **Translations in anger:** this is the first big consumer of F's language pipe + slug validator — page create/update with multi-language payloads, per-language slug uniqueness with update-exemption (`id` param), slug auto-generation parity.
3. Publishing states/drafts/scheduling as implemented; public read endpoints (by slug per language) incl. hreflang alternates + structured-data payloads exactly per gap-b2.
4. Blocks: block storage/rendering payloads as data (block rendering is storefront-side; API only carries structured content — verify against transformers).
5. All 39 routes via loop 5–13; events (page.published etc. per B's catalog) as contract events.
6. **Transfer (R2-04):** port Content's standard participant (own endpoints per the standard) in THIS phase — loop step 11b.
7. Loop 14 matrix: multi-language create/update (incl. duplicate-slug-per-language errors), publish transitions, public slug resolution per language, 404 families, permission denials.
8. Loop 15–16.

## Verification

- Parity matrix green; hreflang/structured-data specs compared field-by-field.
- Language resolution errors (unknown code) parity-checked.

## Acceptance criteria

- [ ] Translations/slug system proven here (template for Catalog's heavier use).
- [ ] Matrix green; freeze recorded.

## Ported log

(executing agent fills this in.)
