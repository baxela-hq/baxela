# Phase S — Cart module + checkout orchestration

Written against MASTER v1.0 (round-2: R2-02/03/07 — Q dependency, S₁ milestone, Catalog/Core gateways, pre-transaction phases, CheckoutTransactionContext, fail-closed adapters) · Track: Commerce ε · Executor: agent · Depends on: J, K, I, L (UserGateway), **Q (CatalogGateway impl — checkout calls it; P transitively)** · Parallel with: T/U/V/W after the S₁ milestone (below)

## Goal

Port Cart (2,655 prod LOC, 13 controllers, 15 actions, 2 models, 2 migrations, 7 requests, 13 routes): guest carts via `X-Cart-Token`, items, quantities, pricing refresh, **and the checkout orchestration — which stays in Cart, exactly as in Laravel**. There is no new "TotalsPipeline" abstraction: checkout is a direct port of `Modules/Cart/app/Actions/User/Cart/CheckoutAction.php` over the existing Core gateway interfaces.

Laravel source: `apps/backend/Modules/Cart/**` — especially `app/Actions/User/Cart/CheckoutAction.php` and `routes/api/user.php` (the checkout route is Cart-owned), `RefreshesCartPrices`/`CartSubtotal` (or their real names — locate via the checkout action), the Core gateway interfaces it calls, B's events catalog. Read `Modules/Core/app/Contracts/Gateways/*` for the interface list below.

## Steps

1. Loop 0–4: cart + cart_items tables (tenant-scoped), token-guest semantics (format, single-use?, expiry) from middleware/helpers; entities + DDL parity.
2. **Checkout contract document FIRST** (`src/modules/cart/checkout-contract.md`, R1-06 + R2-03/07): extract from `CheckoutAction` and write down, with file:line citations:
   - **Complete gateway inventory (per source imports + call sites):** `UserGatewayInterface` (address fetch + country guard), `InventoryGatewayInterface` (pre-check `availableQuantity` + decrement), `CatalogGatewayInterface` (`getVariantSummaries` — feeds out-of-stock error payloads), `CoreGatewayInterface` (default currency + display-currency snapshot incl. fx rate), `ShippingGatewayInterface` (quote resolution), `PricingModeResolverInterface` (tenant pricing mode), `DiscountGatewayInterface` (coupon re-evaluation against the refreshed subtotal + per-item allocation via the tax contract), `TaxGatewayInterface` (item + shipping taxes), `OrderGatewayInterface` (order creation from snapshots).
   - **Pre-transaction phase vs transaction-bound phase (R2-07)** — pre-transaction: empty-cart guard, address validation, initial inventory availability checks (out-of-stock errors carry variant summaries from CatalogGateway), currency snapshot via CoreGateway, shipping quote resolution (null quote → invalid-shipping-method). Transaction-bound (ONE transaction): lock + refresh cart (`lockForUpdate`), refresh effective prices incl. promotions, merchandise subtotal in **integer minor units**, coupon re-evaluate + allocate across items, pricing mode, item + shipping taxes, create order, decrement inventory, delete cart, **commit idempotency marker last**. Preserve the source's nesting semantics: a participating gateway's own transaction nests as a savepoint.
   - **Transaction propagation API (R2-03):** define `CheckoutTransactionContext` (wrapping Cart's transaction-bound EntityManager/QueryRunner) passed **explicitly to every participating gateway call** — at minimum `OrderGateway.createFromCart(ctx, …)`, `InventoryGateway.decrement(ctx, …)`, cart deletion, and the idempotency commit-marker helper. Participating modules execute against `ctx.manager`, never their default manager; the contract spells out the code pattern, and E's gateway interface signatures accept the context.
   - Rounding rules; error/failure semantics per step.

   **S₁ milestone (`S-contract-ready`) + release record (R3-05):** when this doc is written + gateway signatures settled + owner-approved, S₁ is released (MASTER §6) — T/U/V/W may start against it; S continues its own implementation in parallel. The release is recorded as a durable artifact in S's ported log: (1) the `checkout-contract.md` commit hash; (2) the final gateway signature list with owning phases; (3) confirmation that `CheckoutTransactionContext` is defined consistently in E and S; (4) the owner's approval (date + how given); (5) the explicit authorization point for T/U/V/W to begin. No informal approval — the log entry IS the unblock evidence.
3. **Provider strategy (R2-02 + R3-02):** checkout-consumed gateway tokens resolve through E's `GatewayRegistry` — fail-closed default adapters keep the app bootable with only S landed; T/U/V/W/Y register their real implementations via the registry's registration call (E step 6e pattern). **Proof required in this phase:** a boot check showing every checkout gateway resolving fail-closed pre-registration, and — in a scratch branch once a stub impl registers — resolving to it; the real-provider proof re-runs in T/U/V/W/Y. Cart-only specs never hit checkout.
4. Cart lifecycle actions: create/resume guest cart by token, add/update/remove items (variant validation via CatalogGateway, quantity guards, stock-preview via the InventoryGateway token — fail-closed adapter until W), merge-on-login (exact merge semantics), totals recalc, expiry/cleanup jobs (BullMQ per F). **Transfer (R2-04):** Cart is intentionally NOT a transfer participant (per the standard's exclusion list) — do not add one.
5. **CheckoutAction port:** orchestration exactly per the contract — pre-transaction guards, then the single transaction with `CheckoutTransactionContext` threaded through every gateway call; idempotency marker participation (F's §6.6 helper, same-transaction marker) — the commit-last invariant is mandatory.
6. Routes (13, incl. the Cart-owned checkout route) via loop 5–13; cart events per B's catalog; CartGateway for other modules.
7. Loop 14 matrix: guest-cart happy path with `X-Cart-Token` round-trips, item add/update/remove errors, merge-on-login, baseline totals (zero discount/tax/shipping), token error families. **Checkout e2e specs are authored here but marked `requiresPhase: Y`** (they need T/U/V/W/X + order assertions); Y's global sweep unskips and verifies them.
8. Loop 15–16.

## Verification

- Cart-only matrix green; baseline totals match Laravel to the minor unit.
- Checkout contract doc reviewed and signed off by the owner — S₁ released; T/U/V/W and Y build against it verbatim.
- App boots with fail-closed adapters (checkout route errors cleanly, no DI crash).

## Acceptance criteria

- [ ] S₁ released (contract approved); CheckoutAction + gateway wiring ported per contract; cart frozen; cart matrix green; checkout e2e specs staged for Y.

## Ported log

(executing agent fills this in.)
