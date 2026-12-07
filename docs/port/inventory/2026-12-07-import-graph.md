# Port inventory — cross-module import graph (2026-12-07)

Source: `use Modules\X` statements in `apps/backend/Modules/*/app` at live tree commit 6b3561bf (+uncommitted).

## Edges (imports → / imported by ←)

| Module | Imports (→) | Imported by (←) |
|---|---|---|
| Audit | Auth,Core,Webhooks | Auth |
| Auth | Audit,Core | Audit,Order |
| Builder | Carousel,Catalog,Content,Core,Discount,Media,Menu | — |
| Carousel | Core | Builder |
| Cart | Core | — |
| Catalog | Core | Builder,Discount,Inventory,Webhooks |
| Contact | Core | — |
| Content | Core | Builder |
| Core | Order | Audit,Auth,Builder,Carousel,Cart,Catalog,Contact,Content,Discount,Inventory,Media,Menu,Notification,Order,Payment,Setting,Shipping,Support,Tax,Tenant,Transfer,User,Webhooks |
| Discount | Catalog,Core | Builder |
| Inventory | Catalog,Core | — |
| Media | Core | Builder |
| Menu | Core | Builder |
| Notification | Core | — |
| Order | Auth,Core,Payment | Core,Webhooks |
| Payment | Core | Order |
| Setting | Core | — |
| Shipping | Core | — |
| Support | Core | — |
| Tax | Core | — |
| Tenant | Core | — |
| Transfer | Core | — |
| User | Core | — |
| Webhooks | Catalog,Core,Order | Audit |

## Cycle & edge analyses (Phase E/F/Y inputs)

### 1. `Core → Order` — single edge, precise inversion available

Evidence: exactly ONE import in all of Core:
- `Modules/Core/app/Contracts/Gateways/Order/OrderGatewayInterface.php:6` → `use Modules\Order\Gateways\DTOs\GetOrderOutput;`

The edge is interface-DTO only. **Recommendation (E step 6 / Y):** declare `GetOrderOutput` beside the interface in `core/gateways/order/` (contract-owned DTO); Order implements the interface. Edge gone; Core stays dependency-free (enforced by the core-never-imports-modules lint rule from Y).

### 2. `Auth ↔ Audit` — true static cycle, broken by contract events in Nest

Evidence (both directions):
- Auth → Audit: `Modules/Auth/app/Http/Controllers/Admin/Token/{CreateMachineTokenController.php:8-9, RevokeMachineTokenController.php:10-11}` import `Audit\Models\AuditLog` + `AuditLogSchema` — machine-token controllers write audit rows directly.
- Audit → Auth: `Modules/Audit/app/Models/AuditLog.php:9`, `Modules/Audit/app/Transformers/Admin/AuditLog/AuditLogResource.php:9-10` import `Auth\Models\User` + `UserSchema`.

Laravel tolerates the cycle (lazy class loading); Nest must not. **Recommendation (K step 7 / AC):** Auth's machine-token controllers dispatch a Core contract event (`MachineTokenCreated/Revoked`) instead of writing AuditLog; Audit listens (its listener farm) for all audit writes; Audit's user reads go through the Core user gateway contract. No direct imports either way (lint-enforced like the Core→Order rule).

### 3. `Webhooks → Catalog/Order` — direct model reads in the machine API

Evidence: `Modules/Webhooks/app/Http/Controllers/Machine/{ListMachineOrdersController.php:6-8, ShowMachineOrderController.php:6-8, ListMachineProductsController.php:6-8, ShowMachineProductController.php:6+}` import Order/Catalog models + schemas + transformers directly.

These are cross-module reads outside the gateway rule (existing reality, not guideline-compliant). **Recommendation (AA step 5):** the machine controllers consume `OrderGateway`/`CatalogGateway` (both exist) instead of direct models/transformers — reads become gateway calls; response mapping via the owning modules' mapper contracts. Behavior parity preserved; the guideline violation is not carried into Nest.

### 4. New module: `Carousel` (drift vs plan v1.1)

Not present at the 2026-12-05 measurement; now 2,161 prod LOC, 13 routes, imports Core; imported by Builder (fixtures command). Template-builder lineage. **Needs an owner decision:** add a phase (natural slot: with N/Content lane or alongside AI/Builder) or fold into AI. Recorded here so the pre-flight drift rule catches it; MASTER's table remains at 23 modules until decided.

### 5. Notable non-edges (confirmations)

- `Cart` is imported by nobody — checkout is reached over HTTP, consistent with S owning the route.
- `Core` imports only Order (analyzed above); everything else imports Core — the kernel-first ordering holds.
- `Payment` imports nothing but Core (webhooks resolve tenants via route param, not Tenant imports) — X stays parallel-safe.
