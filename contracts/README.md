# contracts/ — canonical Template Builder data

This directory is the **canonical template-builder contracts** store (bindings,
blocks, fixtures, `rich-text.json`). It is shared source data, read by the
Laravel backend (bind-mounted into the `app` container) and — after Phase AI of
the NestJS port — by `apps/api` as well. It is deliberately NOT forked per app.

This is **not** the generated API types package. The NestJS-port contracts
package (OpenAPI-derived TS types for admin/storefront) lives at
`packages/contracts` — see `docs/port/plan/MASTER.md` (OQ-2).
