# Phase S — Cart module + totals-pipeline contract

Written against MASTER v0.1 · Track: Commerce ε · Executor: agent · Depends on: J, K, I (R for product-read specs) · Parallel with: T/U/V/W (they implement pipeline calculators against this phase's contract)

## Goal

Port Cart (2,655 prod LOC, 13 controllers, 15 actions, 2 models, 2 migrations, 7 requests, 13 routes): guest carts via `X-Cart-Token`, items, quantities, and — the key deliverable — the **totals pipeline contract** (extension interfaces) that Discount/Tax/Shipping plug into, with the composition order extracted from Laravel.

Laravel source: `apps/backend/Modules/Cart/**`, plus wherever totals are computed today (grep for total calculation/collector classes — Cart actions or a shared service; B's events/jobs catalog for cart events). `TestCase`/HelperTrait cart fixtures show the `X-Cart-Token` flow.

## Steps

1. Loop 0–4: cart + cart_items tables (tenant-scoped), token-guest semantics (token format, single-use?, expiry) extracted from Laravel middleware/helpers; entities + DDL parity.
2. **Totals pipeline contract** (`src/modules/cart/pipeline/`): FIRST read how Laravel composes cart totals (subtotal, discount, tax, shipping, grand total — which classes, which order, where rounding happens) and write `pipeline.md` citing it. Then define: `TotalsCalculator` interface per participant (discount/tax/shipping), a `TotalsPipeline` service running them in Laravel's exact order, rounding rules (decimal places, half-up/down per Laravel), and the totals DTO shape the transformers emit. **This interface is the contract T/U/V implement — publish it in `apps/api/AGENTS.md` in this phase.**
3. Cart lifecycle actions: create/resume guest cart by token, add/update/remove items (variant validation via CatalogGateway, quantity guards, stock-preview via InventoryGateway interface — no-op impl until W), merge guest cart on login (read the exact merge semantics), totals recalc, expiry/cleanup jobs (BullMQ per F).
4. Routes (13) across public/user audiences via loop 5–13; cart events per B's catalog (`cart.updated`-family as contract events); CartGateway impl for Order's checkout.
5. Loop 14 matrix: guest-cart happy path with `X-Cart-Token` round-trips, item add/update/remove errors (bad variant, qty bounds), merge-on-login, totals composition (with zero discount/tax/shipping — baseline totals), token error families.
6. Loop 15–16.

## Verification

- Parity matrix green; totals baseline (no plugins active) matches Laravel to the cent (decimal strings).
- Pipeline doc reviewed by owner — T/U/V depend on it being right.

## Acceptance criteria

- [ ] Pipeline contract published; cart frozen; matrix green.

## Ported log

(executing agent fills this in.)
