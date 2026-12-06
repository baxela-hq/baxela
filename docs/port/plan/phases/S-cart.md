# Phase S — Cart module + checkout orchestration

Written against MASTER v0.2 (round-1 correction R1-06 — checkout ownership + real gateway contracts) · Track: Commerce ε · Executor: agent · Depends on: J, K, I, L (UserGateway), P (product reads) · Parallel with: T/U/V/W (they implement the gateway contracts S consumes — no new abstraction is authored here)

## Goal

Port Cart (2,655 prod LOC, 13 controllers, 15 actions, 2 models, 2 migrations, 7 requests, 13 routes): guest carts via `X-Cart-Token`, items, quantities, pricing refresh, **and the checkout orchestration — which stays in Cart, exactly as in Laravel**. There is no new "TotalsPipeline" abstraction: checkout is a direct port of `Modules/Cart/app/Actions/User/Cart/CheckoutAction.php` over the existing Core gateway interfaces.

Laravel source: `apps/backend/Modules/Cart/**` — especially `app/Actions/User/Cart/CheckoutAction.php` and `routes/api/user.php` (the checkout route is Cart-owned), `RefreshesCartPrices`/`CartSubtotal` (or their real names — locate via the checkout action), the Core gateway interfaces it calls, B's events catalog. Read `Modules/Core/app/Contracts/Gateways/*` for the interface list below.

## Steps

1. Loop 0–4: cart + cart_items tables (tenant-scoped), token-guest semantics (format, single-use?, expiry) from middleware/helpers; entities + DDL parity.
2. **Checkout contract document FIRST** (`src/modules/cart/checkout-contract.md`, R1-06): extract from `CheckoutAction` and write down, with file:line citations: checkout pricing inputs; pricing context; each gateway's responsibility (`DiscountGatewayInterface` — coupon re-evaluation against refreshed subtotal + per-item allocation via the tax contract; `TaxGatewayInterface` — item + shipping taxes after `PricingModeResolverInterface` resolves the tenant pricing mode; `ShippingGatewayInterface`; `InventoryGatewayInterface` — availability + decrement; `OrderGatewayInterface` — order creation from snapshots; `UserGatewayInterface` — address book); the **exact execution order** (refresh effective prices incl. promotions → merchandise subtotal in **integer minor units** → coupon re-evaluate → allocate across items → pricing mode → item+shipping taxes → create order from snapshots → decrement inventory → remove cart → **commit idempotency marker last**); rounding rules; error/failure semantics per step; **transaction propagation: every cross-module call participates in ONE shared TypeORM QueryRunner/transaction-bound EntityManager** (the contract names the transaction owner: Cart). Owner reviews this doc before T/U/V/W/Y execute against it.
3. Cart lifecycle actions: create/resume guest cart by token, add/update/remove items (variant validation via CatalogGateway, quantity guards, stock-preview via InventoryGateway interface — no-op impl until W), merge-on-login (exact merge semantics), totals recalc, expiry/cleanup jobs (BullMQ per F).
4. **CheckoutAction port:** orchestration exactly per the contract; idempotency marker participation (F's §6.6 helper, same-transaction marker) — the commit-last invariant is mandatory.
5. Routes (13, incl. the Cart-owned checkout route) via loop 5–13; cart events per B's catalog; CartGateway for other modules.
6. Loop 14 matrix: guest-cart happy path with `X-Cart-Token` round-trips, item add/update/remove errors, merge-on-login, baseline totals (zero discount/tax/shipping), token error families. **Checkout e2e specs are authored here but marked `requiresPhase: Y`** (they need T/U/V/W/X + order assertions); Y unskips and verifies them.
7. Loop 15–16.

## Verification

- Cart-only matrix green; baseline totals match Laravel to the minor unit.
- Checkout contract doc reviewed and signed off by the owner — T/U/V/W and Y build against it verbatim.

## Acceptance criteria

- [ ] CheckoutAction + gateway wiring ported per contract; cart frozen; cart matrix green; checkout e2e specs staged for Y.

## Ported log

(executing agent fills this in.)
