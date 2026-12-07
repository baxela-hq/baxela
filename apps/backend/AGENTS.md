# AGENTS.md

Guidelines for AI agents working on this codebase. Read this before making changes.

> **Maintaining this file:** when adding or updating a guideline, never paste the requester's words verbatim. Summarize the intent and rewrite it in clear, concise English, matching the style of the surrounding sections.

## Project Overview

**Baxela** — a developer-first, headless (API-only) e-commerce platform built as a **modular monolith** on **Laravel**. The backend serves a Next.js storefront and a React/Vite admin panel.

Guiding principles (from README):
- Modular monolith (`nwidart/laravel-modules`)
- Event-driven architecture
- Headless / API-first (no Blade UI is user-facing; everything goes through JSON APIs)
- SOLID & Open/Closed compliant

## Tech Stack

- PHP **^8.3**, Laravel **^13**, `nwidart/laravel-modules` **^12**
- Runtime: **PHP-FPM behind nginx** (see below)
- Auth: `laravel/sanctum` (token auth)
- Query/filtering: `spatie/laravel-query-builder`
- API docs: `dedoc/scramble` serves OpenAPI 3.1 at `/docs/api` (config: `config/scramble.php`, scoped to `api/v1`, bearer security via middleware strategy; local-only docs access)
- Tests: **Pest** (`pestphp/pest`) + PHPUnit
- Code style: **Laravel Pint** (4-space indent, LF — see `.editorconfig`)
- DB: PostgreSQL 18 in dev (Docker), SQLite `:memory:` in tests
- Frontend tooling: Vite + Tailwind (used only for assets, not the product UI)

## Runtime (PHP-FPM)

The API is served by **php-fpm behind nginx**. In dev, the compose `web` service fastcgi-passes
to the `app` container's fpm pool (`:9000`) over the isolated `proxy` network. In production the
backend container embeds nginx + php-fpm under supervisord (HTTP `:8000`) and the outer
`backend-nginx` proxy reverse-proxies to it.

The framework boots per request:

- Code, config, `.env` and **extension lifecycle** (`baxela:install/enable/disable/remove`)
  changes all take effect on the next request — there is no worker reload step.
- Request-scoped state dies with the request. State that must survive across requests belongs in
  the database, cache or queue payloads — not in singletons or statics. (Processes that DO
  outlive a request — queue workers, `queue:work` — still snapshot/restore per job; keep that
  pattern for anything tenant-scoped.)
- Ops (pool sizing, timeout coordination, healthchecks) live in
  `infrastructure/docker/develop/README.md` and `infrastructure/docker/production/README.md`.

## Multi-Tenancy

The platform is multi-tenant by default. `docs/plans/multi-tenancy.md` is the authoritative
plan; this section is the day-to-day rule set.

- **Store-owned models use `TenantScopedTrait`.** Add it only to a model backed by a
  store-owned table (§4.4's classification is the source of truth). The trait registers the
  fail-closed global scope (reads filter by the request tenant, writes stamp `tenant_id`,
  `MODE_INACTIVE` throws) and makes `tenant_id` immutable. Installation-level tables never
  get it.
- **Global / installation-level tables** (no tenant scope): `auth_users` and the
  auth/permission pivots; the Tenant module's metadata (`tenant_tenants`, `tenant_domains`,
  `tenant_memberships`, `tenant_languages`, `tenant_currencies`); Core reference data
  (`core_countries`, `core_currencies`, `core_languages`, `core_regions`,
  `core_extensions`, `core_idempotency_keys`, `core_transfer_locks`); the platform-tier rows
  of `setting_settings` (`tenant_id` NULL); Laravel infrastructure (`migrations`, `cache`,
  `cache_locks`, `sessions`, `password_reset_tokens`, `personal_access_tokens`, `jobs`,
  `job_batches`, `failed_jobs`). A new table must be classified in §4.4 before it ships.
- **`CentralOperations` is the only MODE_CENTRAL entry.** Register the exact final operation
  class in the registry with its handler and its single authorized caller, and pass a
  mandatory reason. Never call `TenantContext::central()` or write store-owned rows in
  central mode. Platform operations are super-admin routes; store operations (membership
  management) run in ordinary tenant mode.
- **Composite foreign keys between store-owned tables in one module carry `tenant_id`**
  (§4.3), so a cross-tenant parent/child insert is rejected by the database, not just the
  scope.
- **Raw query-builder chains on store-owned tables must be allowlisted** through
  `TenantQueryScope` (writes through `TenantWriteStamp::tenantIdForWrite()`); the query-site
  architecture test fails an unregistered chain. Prefer Eloquent with the trait.
- **Console commands declare a run mode** in `core.tenancy.command_modes` (§6.7.2); an
  undeclared command fails the architecture test.
- **Host contract (§7):** public/user routes may receive `X-Tenant-Host` (the storefront
  host); admin routes select a store with `X-Tenant-Id` only, membership-enforced. Never
  trust `X-Forwarded-Host`; never send `X-Tenant-Id` from a storefront.

## Repository Layout

```
app/                        # Global app: base Controller, AppServiceProvider
bootstrap/app.php           # App config incl. global exception rendering
config/                     # Laravel config (incl. modules.php)
docs/                       # Architecture, flows, events, module templates
Modules/
  Core/                     # Shared infrastructure (schema traits, errors, events, gateways, middleware)
  Auth/                     # Users, OTP, auth flows
  Catalog/                  # Products, categories, options/option values, variants, images
  Cart/  Order/  Payment/   # Commerce flow
  Inventory/                # Stock
  User/                     # Profiles, addresses
  Media/                    # Files, folders
  Setting/  Content/  Notification/
  Transfer/                 # Data import/export orchestration (see docs/transfer.md)
tests/                      # Global Pest tests
```

Each enabled module is listed in `modules_statuses.json`. There is **no** `Identity` or `Pricing` module — docs files are partly aspirational; treat the actual `Modules/` directory as ground truth.

## Module Structure

Every module is self-contained. Its namespace root is `Modules\{Name}\` (autoloaded from `Modules/*/composer.json` via composer merge-plugin; `Modules\{Name}\Database\Factories\` and `...\Seeders\` map separately).

```
Modules/{Name}/
  app/
    Actions/{Admin|Public|User|Webhook}/{Feature}/*Action.php   # business logic (handle())
    Http/Controllers/{Admin|Public|User|Webhook}/{Feature}/*Controller.php  # invokable, thin
    Http/Requests/{Admin|Public|User}/{Feature}/*Request.php        # validation
    Models/*.php                                              # Eloquent models
    Schemas/{Entity}/*Schema.php                              # table/column constants
    Schemas/Module.php                                        # NAME, NAME_LOWER, DB_PREFIX, ROUTE_PREFIX
    Transformers/{Admin|Public|User}/{Feature}/*Resource.php  # JsonResource (API shape)
    Exceptions/ErrorCodeEnum.php, *Exception.php
    DTOs/  Gateways/  Repositories/
    Providers/{Module}ServiceProvider.php, EventServiceProvider.php, RouteServiceProvider.php
  database/
    migrations/  factories/  seeders/
  routes/api/{public,user,admin,webhook}.php   (or routes/api.php + require)
  lang/{en}/errors.php, seeder.php
  tests/Feature/  tests/Unit/
  config/config.php  module.json  composer.json
```

**The `Admin`/`Public`/`User`/`Webhook` directory under `Actions`, `Http/Controllers`, etc. denotes API audience.** Keep this naming convention for new features. `Webhook` is machine-to-machine callbacks (no tokens); `Public` is any unauth'd caller.

## Non-Negotiable Conventions

### 1. Never hardcode table or column names — use Schema constants
Every table/column name is a constant in a `Schemas\...\*Schema` class. This is used consistently in models, migrations, requests, actions, seeders, and transformers.

- `Modules\{Name}\Schemas\{Entity}\{Entity}Schema.php` — `TABLE` (from `Module::DB_PREFIX`), column constants, and `RES_*`/`REQ_*` request/response keys.
- `Modules\{Name}\Schemas\Module.php` — `NAME`, `NAME_LOWER`, `DB_PREFIX` (e.g. `catalog_`), `ROUTE_PREFIX`.
- Shared constants come from traits in `Modules\Core\Schemas\Shared\`: `PkAndTimestampsTrait` (`ID`, `CREATED_AT`, `UPDATED_AT`), `SoftDeleteTrait` (`DELETED_AT`), etc.
- Enums are referenced as `Schema::FIELD => SomeEnum::class` for casts and `new Enum(SomeEnum::class)` in validation.

### 2. Thin invokable controllers → Action classes
Controllers are one-per-route `__invoke()` classes. They do three things only: inject an Action, validate via a FormRequest, return an API Resource.

```php
class CreateProductController extends Controller
{
    public function __construct(protected CreateProductAction $action) {}

    public function __invoke(ProductRequest $request): JsonResponse
    {
        return (new ProductResource($this->action->handle($request->validated())))
            ->response()->setStatusCode(Response::HTTP_CREATED);
    }
}
```

Business logic lives in Action classes with a single `handle()` method. Multi-step writes wrap `DB::beginTransaction()/commit()/rollBack()` and `report($e)` before re-throwing a module exception.

### 3. Error handling
- Each module defines `ErrorCodeEnum: string implements Modules\Core\Exceptions\ErrorCodeInterface` with dotted codes, e.g. `catalog.product.creation_failed`.
- Exceptions extend `Modules\Core\Exceptions\BaseException` (fields: `code`, `httpStatus`, `meta`, `isSafe`). E.g. `Modules\Catalog\Exceptions\Product\CreationFailedException`.
- `bootstrap/app.php` renders all JSON exceptions through `ExceptionMapper` → `ExceptionHelper::format_exception_response()`. The user-facing message resolves to `{module}::errors.{rest}` (see `Modules\{Name}\lang\en\errors.php`), falling back to `core::errors.500` when `isSafe = false`.
- Add a matching lang key in `Modules\{Name}\lang\en\errors.php` whenever you add an error code.

### 4. Cross-module communication
- **Events** (async/de-coupled): define the event contract in `Modules\Core\Contracts\Events\...`, dispatch it with `event(new XxxEvent(...))` from the Action. Other modules subscribe via their `EventServiceProvider`. The `Notification` module is the main consumer today.
- **Gateways** (sync reads): implement `Modules\{Name}\app\Gateways\*Gateway.php` against interfaces declared in `Modules\Core\Contracts\Gateways\...` (e.g. `CoreGatewayInterface::getActiveLanguages()`).
- **Data import/export**: modules expose their data through the transfer standard — implement `Modules\Core\Contracts\Gateways\Transfer\ModuleTransferInterface` in `app/Transfer/{Name}Transfer.php` and register it under `'transfer' => ['class' => ...]` in the module config. See `docs/transfer.md` before touching the Transfer module or adding participants.
- Do **not** reach into another module's models directly for cross-module concerns.
- **Schemas are module-internal.** Never `use` another module's `Schemas\*` classes — the table/column constants and the enums living under `Schemas\` belong to the owning module alone. The only exporter is `Modules\Core` (shared schema traits, language/currency/country schemas). Cross-module table facts and lifecycle checks go through the Core gateway contracts instead — existence checks (`variantExists()`), read views (`getProductSlugForVariant()`), or derived DTO flags (`is_payable`) — and migrations/seeders likewise call gateways rather than querying another module's tables. Tests are exempt for models/factories but follow the same rule for Schema imports.

### 5. Multi-language entities
Localizable entities (products, categories, options, option values) use a `*_translations` table (title/slug/content/description keyed by `language_id`).

- Requests use `Modules\Core\Http\Requests\ResolvesLanguagesTrait`, which maps the payload's `translations.*.language` code (e.g. `en`) → `language_id` automatically.
- Slug uniqueness per language uses `Modules\Core\Rules\LanguageUniquePair`; slug auto-slugifies via `Modules\Core\Models\Traits\SlugTrait`.
- Resolve languages via `Modules\Core\Models\Language` (seeded by Core). For admin requests needing language ids outside FormRequests, use `CoreGatewayInterface`.

### 6. API routing & auth
- Module `RouteServiceProvider` mounts everything under `api` middleware with `prefix('api')` + `name('api.')`.
- Module `routes/api.php` then groups under `prefix('v1'.'/'.$moduleRoutePrefix)` (e.g. `api/v1/catalog/...`, `api/v1/auth/...`), and is further split by audience:
  - `public.php` — no auth
  - `webhook.php` — no auth, machine-to-machine callbacks (payment gateways, carriers). Each driver verifies the payload signature itself; never add `auth:sanctum` here. Per-module opt-in via `require` from `routes/api.php`.
  - `user.php` — `auth:sanctum` (any authenticated user)
  - `admin.php` — `auth:sanctum` + `Modules\Core\Http\Middleware\PermissionMiddleware` (derives the required spatie permission from the route name `api.{module}.admin.{resource}.{action}`, fails closed on unnamed/malformed routes; super-admins bypass via `Gate::before`)
- Auth uses `RouteSchema` constants for paths; other modules use inline strings. Route names: `{module}.{area}.{entity}.{action}`.
- Token auth: `Auth::guard(...)->attempt()`, then `$user->createToken(...)->plainTextToken`.

### 7. One FormRequest per entity — shared by create and update
Create and update controllers inject the same request class. Never split validation into separate `Create*Request` / `Update*Request` files.

- E.g. `Modules/Media/app/Http/Requests/Admin/Folder/FolderRequest.php` backs both the create and update folder endpoints.
- For slug-bearing entities, tell the two cases apart inside `rules()` via the route's `{id}` parameter — `null` on create, the entity's id on update. Pass that id to `LanguageUniquePair` (when the slug lives on the translation schema) so the record being updated is exempt from the uniqueness check:

```php
$id = $this->route('id'); // null on create, entity id on update — /api/v1/catalog/admin/categories/{id}

CSchema::RES_TRANSLATIONS.'.*.'.CTSchema::SLUG => ['required', 'string',
    new LanguageUniquePair(CTSchema::TABLE, CTSchema::SLUG, $this->languageMap, $id)],
```

See `Modules/Catalog/app/Http/Requests/Admin/Category/CategoryRequest.php` for a full reference implementation.

### 8. Never use the `sometimes` validation rule
Request payloads must keep a fixed shape: every key is always present — its value may be `null` (use `nullable`), but the key itself can never be omitted. Because `sometimes` makes keys conditionally absent, it is forbidden in any new request. Leave existing requests that use it untouched. The only exception: a rare case where no alternative exists and the maintainer explicitly approves it.

## Database & Migrations

- Migrations live in `Modules\{Name}\database\migrations` (auto-loaded by the module's ServiceProvider). They use Schema constants for the table and every column.
- **Column removals/changes (pre-v1):** edit the original table migration in place instead of adding a `drop_*` migration. No release has shipped yet, so rewriting history keeps it clean, and the per-entity Schema classes (e.g. `CategorySchema`) make every affected reference easy to locate. **After v1 is published this flips** — schema changes must then go through new, dedicated migrations.
- Pivot/relational tables (e.g. `variant_option_values`) are created in the owning module.
- **Composite index names must stay under PostgreSQL's 63-byte identifier limit** (target ≤58 for headroom; the enforced audit test lives in `Modules/Core/tests/Feature/PostgresValidationTest.php`). The Laravel-generated name (`table_col1_col2_unique`) easily overruns it — pass an explicit short name: `$table->unique([...], 'tax_rates_country_region_class_unique')`.
- Soft-deleted entities use `SoftDeletes` and `SoftDeleteTrait` constants.
- Seeders are per-module under `database/seeders`; seed data for catalog uses lang files (`Modules\Catalog\lang\{en}\seeder.php`). Core seeds `languages`, `currencies`, `countries`.
- Run migrations with `php artisan migrate`; seed individual modules with `php artisan db:seed --class="Modules\{Name}\Database\Seeders\...Seeder"`.
- **Never `module:migrate` / `module:migrate-fresh`** — migrations carry cross-module date dependencies (e.g. the tenant-immutability triggers assert every module's tables exist) that only hold under the globally date-sorted `php artisan migrate:fresh`. Module-by-module order leaves later modules unmigrated when Core runs and fails loudly.
- **Canonical dev reseed** (order matters — Core reference data before Media, Media before Catalog/Content):
  ```sh
  docker compose exec -e ADMIN_USER_PASSWORD='...' app \
    php artisan module:seed Core Auth Tenant Media Catalog Content Tax Setting Shipping Payment User Inventory Discount Menu Carousel Cart Order Contact Notification Support
  docker compose exec app php artisan db:seed --class='Modules\Tenant\Database\Seeders\StorefrontHostsSeeder' --force
  ```
  `module:seed` runs the named modules in the order given — never pick "ALL" (alphabetical order breaks the dependencies). **Auth must precede Tenant**: `TenantDatabaseSeeder` grants the default store's owner membership to the super-admins existing at the moment it runs (re-running it after Auth repairs a missed grant). Store-owned data seeders wrap themselves in the default tenant (`SeedsDefaultTenant`), so each is also safe to run alone after Core.

## Testing

- **Pest, slim and focused.** Cover the happy path plus the 2–3 most plausible failure guards per flow (auth, validation, ownership, stock, state machine). No exhaustive CRUD matrices or unlikely-scenario tests; one representative covers a family of similar resources (e.g. nested admin resources).
- **Hybrid test level:**
  - HTTP feature tests for user-facing flows (checkout, payment, cart, cancellation) — request in through the route, assert status + key fields + DB state.
  - Direct Action/Gateway/Service calls for domain logic (`OrderGateway`, `InventoryGateway`, `ShippingGateway`, `NotificationService`, `PaymentDriverManager`).
- **Assert payloads loosely:** status code, `code` error key, `data.id`-style anchors, and database state — never full response shapes, so pre-v1 payload churn doesn't break the suite.
- `phpunit.xml` auto-includes `Modules/*/tests/{Unit,Feature}` plus root `tests/`. The global binding in `tests/Pest.php` already extends `Tests\TestCase` over `Modules/*/tests/*` — do **not** re-declare `uses(TestCase::class)` in module test files (Pest fails on the double registration). Keep per-file `uses(RefreshDatabase::class)` and `uses(HelperTrait::class)`.
- Each module keeps a `tests/Feature/HelperTrait.php` with `baseUrl()` plus fixture/actor helpers (`superAdminUser()` = `User::factory()->superAdmin()`). Auth via `$this->actingAs($user)`; guest carts via the `X-Cart-Token` header. Shared cross-module fixtures live on `Tests\TestCase` (e.g. `TestCase::defaultLanguage()`).
- **Test fixtures are HelperTrait methods, never file-level `function`s.** Pest loads every test file into one process, so two files declaring the same global function fatal the whole suite (and the failure surfaces as a silent exit — see `composer test` below). If a fixture is needed by a second file, move it to the module HelperTrait.
- SQLite returns decimal columns as numbers, not strings: assert DB-level money values with `(float)` casts (`expect((float) $order->{OrderSchema::TOTAL_AMOUNT})->toBe(222.43)`), and remember `toBe()` on arrays compares key **order**, not just contents.
- `RefreshDatabase` wipes the seeded core rows (`countries`, `languages`, `currencies`). Requests validated by `CountryCodeRule` (or anything checking seeded tables) must re-create the rows they reference in the test.
- Prefer DB-state assertions over event fakes. Never blanket-`Event::fake()` where listeners carry the behavior under test (stock restore on cancel); use `Event::fakeFor()`/`assertDispatched` for dispatch-count checks and `Mail::fake()` for notification assertions.
- Tests run against SQLite `:memory:` (configured in `phpunit.xml`), with a full PostgreSQL leg in CI — engine-specific SQL in `DB::statement` calls breaks one of them. Prefer portable SQL, or branch on the driver like `ShowStatsAction`'s date truncation.
- Some factories are known-broken (`CategoryTranslationFactory` targets the wrong model; `OptionFactory` references removed schema constants) — build such rows through model relations instead.
- Always run the full suite (`composer test`) and `vendor/bin/pint` on touched paths after changes.
- **`composer test` is a plain-output wrapper** (`scripts/test.sh`): Pest's collision TUI emits ANSI/binary output that vanishes or reads as binary when piped, hiding failures in agent/CI logs. The wrapper strips escapes, echoes everything, and leaves a greppable log at `storage/logs/pest.log` — grep it with `grep -a`. Use it (not raw `vendor/bin/pest`) whenever output is captured or piped.

## Static analysis (Larastan)

- `composer analyse` runs PHPStan via **`larastan/larastan`** (the current repo — `nunomaduro/larastan` is deprecated) at level 6 over `app/` + `Modules/`, with `--memory-limit=1G`.
- Pre-existing debt is absorbed by `phpstan-baseline.neon` (5,665 entries); **new code must add zero new errors**. After intentional refactors, regenerate with `vendor/bin/phpstan analyse --generate-baseline --memory-limit=1G` and commit the updated baseline.
- Run it before Pest: it catches wrong/unresolved imports, invalid method overrides (a class-link fatal that Pest reports as a silent exit-2 with no output), and unknown properties in seconds — classes of bugs that otherwise cost a full debugging session.

## Commands

```bash
# Dev stack is the root docker-compose.yml (run compose from the repo root)
docker compose up -d        # PostgreSQL/Redis/nginx dev environment
docker compose exec app composer install
docker compose exec app php artisan migrate
composer test               # Pest via scripts/test.sh (plain, greppable output)
composer analyse            # Larastan (phpstan level 6 + baseline)
vendor/bin/pint             # format code (use --test to check only)
composer dev                # artisan serve + queue + logs + vite (concurrently)
```


## Git Conventions

- Conventional commits: `type(scope): subject` — types observed: `feat`, `fix`, `refactor`, `chore`, `test`, `docs`, `build`, `ci`. Scope is the module or cross-cutting area: `catalog`, `auth`, `core`, `all`, `deps`, `infra`.
- Examples: `feat(catalog): implement products seeder`, `refactor(catalog): make multi-language products schema`, `chore(auth): add language & currency to response after sign-in`.
- Only commit when explicitly asked.

## Workflow for Adding a Feature (Checklist)

1. Identify the owning module (or create a new one via `php artisan module:make` — it scaffolds providers, `module.json`, `composer.json` and routes including `web.php`, which the RouteServiceProvider expects to exist; then mirror Shipping's structure for the bindings/config/lang/tests layout).
2. Add `Schemas\{Entity}\*Schema.php` (+ `Module.php` constants) and a migration using them.
3. Add the model (with `$table`, fillable via schema constants, casts, relations, factory). **Every new column must reach `$fillable`** — Eloquent mass assignment (`create()`/`update()` with an array) silently drops unlisted attributes instead of erroring.
4. Add the FormRequest (schema-constant keys, `ResolvesLanguagesTrait` where needed).
5. Add the Action (`handle()`), using transactions for multi-table writes and throwing module exceptions.
6. Add the invokable Controller + Transformer resource.
7. Register the route in the correct `routes/api/{audience}.php` (and `require` it from `routes/api.php` if needed).
8. Add `ErrorCodeEnum`/exception + lang key if new failure modes exist.
9. Dispatch/define event contracts if other modules must react.
10. Run `composer test` and `pint`, and add slim tests per the Testing section above.
