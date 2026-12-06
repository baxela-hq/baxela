# Template Builder — Implementation Plan (rev 11 — targeted corrections, not yet approved)

**Created:** 2026-12-05 · **Owner:** solo maintainer · **Status:** **not approved.** Rev 1 was
reviewed at 6.4/10 (F1–F23), rev 2 at 7.6/10 (F24–F36), rev 3 at 8.2/10 (F37–F47), rev 4 with
findings F48–F57, rev 5 with F59–F63, rev 6 with F64–F68, rev 7 with F69–F73, rev 8 at
8.9/10 with F74–F80, rev 9 at 9.2/10 with F81–F82, and rev 10 at 9.3/10 with F83. Rev 11
answers F83 and supersedes rev 10 in full. It changes no decision. The architecture and the
owner's settled decisions are those of rev 8 (§13). Nothing in the plan is implemented. This
file, kept in the repository on the branch `docs/template-builder-plan`, is the only thing
committed for the plan.

**This file is the whole plan.** There is no separate short version. Every contract the plan
relies on is written out below, in the sections listed in §0.

**One part of this plan was a proposal on hold; it is now approved.** §7.4, the transfer of
layouts between stores, is written out and **approved by the owner on 2026-12-06** (§13, F61,
F68). The build order in §11 keeps it in one step, A4, scheduled as the last build step, after
Phase D. §13 contains the approval summary the owner decided on.

**Purpose.** An Elementor-style visual editor for Baxela, built as a separate app now and
mergeable into the storefront later, with a block and template marketplace to follow under the
gates in the owner's blocks-marketplace plan. This slice is Phase 0 (block contract) and Phase A
(editor and first-party blocks) only.

**Decisions already settled with the owner (unchanged):**

- separate `apps/builder` Next.js app, later merged into the storefront;
- shared packages between builder and storefront;
- Phase 0 and A scope; secondary pages only, with homepage and commerce pages untouched;
- editor UI in English and Persian from day one;
- block instances stored in one central normalized table, owned by a new Builder module;
- each language of a page has its own independent layout;
- templates are copied into pages, never linked.

---

## 0. How rev 11 answers review v10

Review v10 scored rev 10 at 9.3/10, marked F81 and F82 as resolved, and asked for one targeted
correction. Class: **C** is a correction of a claim, **D** a missing implementation detail
added. No architecture is redesigned. Every settled owner decision and the D11 gate are
unchanged (§13).

| ID | Finding | Class | Resolution | Section |
|---|---|---|---|---|
| F83 | Round trips counted for one transaction instead of one per source | C, D | The resolver wraps every source in a transaction of its own. So `BEGIN`, the first guard and the commit or rollback happen once per source that reaches the database: up to 12 transactions and 36 such round trips in a request. Rev 10 wrote that three round trips reach the database. Rev 11 counts them per transaction and states what bounds each. A `BEGIN` and the first guard of a transaction are bounded by nothing, because a new transaction starts with the session default. A later guard runs under the duration installed for the statement before it, which PostgreSQL starts afresh. That is not the time the statement had left. The latency estimate is now derived, with its assumptions: a source starts only while time is left, and after the deadline the callback issues nothing. So all those round trips fall inside the 2,500 ms except at most two, and the response leaves by 2,500 ms plus two round trips, the one in flight and the rollback or commit after it, for any number of sources. What the 36 round trips cost the providers is stated too. Tests E18 and E19 use twelve sources and record the transaction boundaries. E20 and E21 pin the rules for guards. One expectation of E2 was wrong by the algorithm and is corrected. | §3.4, §12 |

**D11 is unchanged (F54, F61, F65, F68).** It is open and not approved. Step A4 stays blocked.
(This paragraph is the rev 11 record; the owner approved D11 on 2026-12-06 — see §13 and §11.)
The approval summary in §13 reads as in rev 8, with one sentence added, because F78 lets an
import delete a layout in one case. A yes to D11 authorises the whole of §7.4, including the
signature that every one of the thirteen standard Transfer exports gains. The raw-id behaviour
of other modules is not changed by this plan, and §13 says so.

**Where each contract added or corrected in rev 11 is written out.**

| Item | Section |
|---|---|
| The round trips of each provider transaction that no limit covers: how many, what bounds each, which fall inside the 2,500 ms, and the estimate of a request's duration with its assumptions | §3.4 |
| Tests, by identifier: E1–E21, N1–N6, W1–W9, H1–H6, L1–L21, X1–X14, J1–J21, Q1–Q22, Y1–Y22, V1–V29, T1–T19, M1–M18 | §12 |

**F81 and F82 were answered in rev 10 and are kept:**

| ID | Finding | Answer | Section |
|---|---|---|---|
| F81 | Money failure reported with the wrong reason, and twice | One function gives the verdict for a refused amount, each reason has one reporter, and each host passes one reporter to both calls. | §3.7, §9.2 |
| F82 | The 2,500 ms deadline does not bound the request | A budget for the statements of the providers, not a limit on the request. Every step of a request is listed as inside or outside it. Rev 11 counts its round trips per transaction (F83). | §3.4, §8.6, §14 |

**F74–F80 were answered in rev 9 and are kept:**

| ID | Finding | Answer | Section |
|---|---|---|---|
| F74 | Request envelopes against the JSON contract | One decoder in Core decodes the envelope with objects kept, takes the `layout` member alone and hands it to `fromJson()` as text. The framework's request helpers are never used on these endpoints. | §4.5 |
| F75 | Deadline algorithm against its own test | Two statements before each provider statement: a 25 ms guard, then the limit, which is computed after the guard and installed under it. Rev 10 states the result as a budget for provider statements (F82). | §3.4 |
| F76 | Builder CSP and media origins | A build-time allow-list, `BUILDER_MEDIA_ORIGINS`. A command prints the origins the backend will use. | §8.6 |
| F77 | Admin to Builder URL in the build | `VITE_BUILDER_URL` is in the admin Dockerfile, both compose files, both env example files and the admin documentation. | §10.3 |
| F78 | Null and absent layout on import | Three cases. A string replaces or creates, `null` deletes, an absent key leaves untouched. | §5.2, §7.4 |
| F79 | What tests W4 and W5 prove | Command-line tests, labelled as such. The H series sends dead and normal requests through one real php-fpm worker. | §3.4, §12 |
| F80 | Currency exactness range | The money function refuses amounts from 2^51 upward and currencies with more than eight decimal places. Rev 10 gives each refusal its own reason (F81). | §3.7 |

**Where the contracts written out since rev 5 are.** They are unchanged by this revision, apart
from the rows named above.

| Item | Section |
|---|---|
| Provider output contracts: every key, its wire type, and an example item for each provider | §3.4 |
| Request mappings: the exact request for every query a provider accepts | §3.4 |
| Query rules and their required, omitted and null semantics | §3.4 |
| Capability table, for all three hosts | §3.7 |
| Sanitizer configuration: the tag list, the attributes, the URI rule and the editor options that match it | §3.7 |
| Validation contract: document rules, field rules for each of the twelve kinds, rich-text rules, link rules, error codes | §3.5 |
| Money contract and its constructor | §3.7 |
| Media states, the lock of each, the media-lock matrix, concurrent deletion, lock order and transaction boundaries | §3.6, §5.1 |
| JSON identity of `props` | §4.5 |
| Export-signature trust model and its place in the shared export format | §7.4 |
| Builder API base URL, client and environments | §8.6 |
| Parity fixtures: 34 query cases, 11 output cases, 29 document cases, 18 money cases, 24 rich-text cases | §3.4, §3.5, §3.7 |
| Tests, by identifier | §12 |

**F69–F73 were answered in rev 8 and are kept:**

| ID | Finding | Answer | Section |
|---|---|---|---|
| F69 | Runtime and request lifecycle | PHP-FPM behind nginx. The binding budget lives on the request object. Rev 9 corrects what tests W4 and W5 prove (F79). | §1.7, §3.4 |
| F70 | JSON object/array persistence | No cast. `props` is stored and read as JSON text. Rev 9 adds the request envelope (F74). | §4.5, §7.4 |
| F71 | beforeExecuting re-entrancy | A guard flag stops the second run of the callback. Rev 9 corrects the limit computation (F75). | §3.4 |
| F72 | Legacy media locking | Staging and legacy media are locked on the media row. | §3.6 |
| F73 | Builder API origin | One absolute base URL, called cross-origin. Rev 9 adds the media origins of the CSP (F76). | §8.6 |

**F64–F68 were answered in rev 7 and are kept:**

| ID | Finding | Answer | Section |
|---|---|---|---|
| F64 | Export-signature trust establishment | A raw number is admitted only for a file of the importing installation itself. The key is derived from the importer's own application key and identity. | §7.4 |
| F65 | Shared Transfer scope and compatibility | Every module exported through the standard runner gains one optional key. The thirteen modules are listed, their importers do not change, and verification runs before the first write. | §1.50–§1.55, §7.4 |
| F66 | Persistent connection timeout isolation | The limit is installed with `SET LOCAL`, which ends with the transaction. | §1.7, §3.4 |
| F67 | Atomic currency fallback | The three money values a block receives come from one constructor. | §3.7, §9.2 |
| F68 | D11 gate across all implementation paths | Every transfer-related item is in Step A4. The gate test G1 fails the suite if one appears earlier. | §11, §12 |

**F59–F63 were answered in rev 6 and are kept:**

| ID | Finding | Answer | Section |
|---|---|---|---|
| F59 | Trusted media provenance | A signature over the whole export file. | §7.4 |
| F60 | Enforceable aggregate deadline | The time still left is applied to every SQL statement of a provider. That bounds the statements, not the request (F82, rev 10). | §3.4 |
| F61 | D11 approval gate | §7.4 is a proposal. Step A4 is blocked until the owner approves D11. | §7.4, §11, §13 |
| F62 | Complete media-lock matrix | One matrix for every reference kind and state. | §3.6 |
| F63 | Currency failure and precision | Rate source, parsing, conversion and rounding order defined. Each reason has one reporter since rev 10 (F81). | §3.7 |

**F48–F57 were answered in rev 5 and are kept:**

| ID | Finding | Answer | Section |
|---|---|---|---|
| F48 | Cross-store media identity | A raw number is admitted only for the same installation and the same store, and only for a signed file. | §7.4 |
| F49 | Retired media references | An old reference that is missing or retired never blocks an operation and never reaches the strict lock. | §3.6 |
| F50 | Editor binding deadline | A per-provider timeout and a request deadline. Since rev 10 the latter is stated as a budget for the statements of the providers (F82). | §3.4 |
| F51 | Provider contract verification | All four providers checked against their endpoints and written out. | §3.4 |
| F52 | Preview side effects | The canvas and preview use the inert capability provider. | §3.7 |
| F53 | Currency contract | Prices are base-currency strings. | §3.7 |
| F54 | D11 owner decision | D11 stays open. No media importer exists. | §7.4, §13 |
| F55 | Preview capabilities | Capability table for three hosts. | §3.7 |
| F56 | SSR-safe sanitization | `isomorphic-dompurify` with one written-out configuration. | §3.7 |
| F57 | Binding query consistency | Required, omitted and null semantics with parity fixtures. | §3.4 |

**Two corrections made in rev 5 beyond its findings, kept:**

1. A deleted category bound in a layout would have blocked every later save. Existence is now
   checked only for a binding that is new or changed (§3.4).
2. Category and brand ids in a layout had the same cross-store problem as images. They follow
   the same rule (§7.4).

**Noticed, left for a later round:**

- The plan does not say how a merchant picks a category, brand or post category inside the
  editor. The binding lookup returns at most 24 rows, so it is not a picker.
- For other modules' references, the transfer standard still accepts a raw id from another
  installation's identified file. Layouts opt out (§7.4). Changing the rule for every module is
  the owner's separate decision.
- The backend has no HTML allow-list for post and page content today (§1.48). That is outside
  this plan.
- The storefront's existing product card skips conversion without a warning when a rate is
  malformed (§1.46). The block money function handles that case (§3.7). The product card is not
  changed here.
- Inside the Media module, deletion and publication of one staging medium take the media row and
  the outbox row in opposite orders. A deadlock there is detected by PostgreSQL and ends one of
  the two. This is existing behaviour, and no layout operation takes an outbox row, so it is
  outside this plan.
- The binding endpoint's own body, `{ "sources", "locale" }`, is not decoded by the new request
  decoder. Its query values are scalars, so nothing in it needs objects kept apart.

F37–F47 were answered in rev 4, F24–F36 in rev 3 and F1–F23 in rev 2. All are kept.

---

## 1. Verified repository state

Facts checked in the code on 2026-12-04 and 2026-12-05. Those added or corrected in a later
revision are marked with that revision.

1. **Translation ids are recycled.** `UpdatePageAction` deletes and recreates every translation
   on each save (`Modules/Content/app/Actions/Admin/Page/UpdatePageAction.php:51`). Layouts are
   keyed to `(page id, language)` instead.
2. **The backend is multi-store.** Admin routes select a store with `X-Tenant-Id`, public routes
   with `X-Tenant-Host`. Store-owned models use `TenantScopedTrait`. New tables must be listed in
   `TenantTableInventory` and in §4.4 of `docs/plans/multi-tenancy.md`. Permissions are route
   names; store owners hold the wildcards in `AccessGateway::TENANT_OWNER_WILDCARDS`.
3. **PostgreSQL 18** is the dev and production database; SQLite runs in tests, with a PostgreSQL
   leg in CI. Identifier names must stay under 63 bytes.
4. **The storefront renders every route per request.** `serverApiGet` reads `headers()`
   (`apps/storefront/lib/api/server.ts`), and the tenancy implementation record confirms the
   build succeeds "with every route dynamic".
5. **Puck's format** (`@puckeditor/core` 0.24.2, MIT, `react ^18 || ^19`):
   `Data = { root, content: ComponentData[], zones? }`, and each component is
   `{ type, props: { id, … } }`. `@measured/puck` is deprecated. The editor has a `dictionary`
   prop but nothing for right-to-left panels.
6. **No JavaScript workspace exists.** Admin and storefront install separately, production
   images admit only their own app, and the commit hook allows only
   `backend|admin|storefront|api|infra` (`.githooks/commit-msg:28`).
7. **Runtime is PHP-FPM behind nginx (rev 7, checked again in rev 8 against the repository's own
    runtime documents).**
    - `README.md:15` lists "Served by **PHP-FPM behind nginx**". `apps/backend/AGENTS.md:20`
      and its section "Runtime (PHP-FPM)" (`:29–39`) state that the API is served by php-fpm
      behind nginx, that the framework boots per request and that request-scoped state dies with
      the request. `apps/backend/README.md:39` says the same.
    - The develop image ends with `CMD ["php-fpm"]`
      (`infrastructure/docker/develop/backend/Dockerfile:72`). The production image runs two
      programs under supervisord, `php-fpm` and `nginx`
      (`infrastructure/docker/production/backend/supervisord.conf:18–30`).
    - `apps/backend/composer.json` has no Octane, RoadRunner or Swoole package, and there is no
      `config/octane.php`. The only Octane mentions in configuration are two framework defaults:
      a cache driver name in `config/cache.php` and `'register_octane_reset_listener' => false`
      in `config/permission.php`.
    - The Octane and RoadRunner runtime was introduced and then removed again:
      `01fc29da revert(backend): drop laravel octane and the roadrunner runtime` and
      `840100de revert(infra): serve the backend via php-fpm and nginx again`.
      `docs/plans/multi-tenancy.md:290–293` records it (rev 6, 2026-11-26): "The Octane/RoadRunner
      runtime was removed (branch `revert/php-fpm`, merged to `main`); the API boots per request
      again". The approved runtime architecture is therefore PHP-FPM.
    - Two older plan documents still describe the RoadRunner period. `docs/plans/multi-tenancy.md:280`
      marks its own rev 5 text as superseded. `docs/plans/postgres-migration.md:355` ("Octane /
      PG session state") holds one rule that this plan follows: "`SET LOCAL` inside transactions
      only; no session-level SETs".
    - A database connection therefore lives for one request. Two kinds of process outlive a
      request whatever the server is, as the same tenancy document notes (`:294–298`): the test
      process, because Pest runs the suite in one process, and queue workers. Neither handles the
      binding endpoint. The request-boundary rules of §3.4 are written to hold in any process
      that handles more than one request, and are tested that way (tests N and W).
8. **Server Components cannot call `useContext`.** The installed React 19.2.8 server build
   (`react/cjs/react.react-server.development.js`) does not export it.
9. **The tenant trigger migration**
   (`Modules/Core/database/migrations/2026_11_27_000001_create_tenant_id_immutability_triggers.php`)
   loops over the inventory, throws if a listed table is missing, and never runs again.
10. **Media deletion** (`MediaDeletionCoordinator::requestDeletion`) locks the generation row,
    retires it and deletes the media row, all in one transaction. It does not check business
    records. Media rows are not soft-deleted. **(rev 5)**
11. **The media lock is strict, in three different ways (rev 5; corrected in rev 8, F72).**
    `MediaReferenceLocks::forIds()` (`Modules/Core/app/Support/Media/MediaReferenceLocks.php`)
    wraps every id in `withGenerationLock()`
    (`Modules/Media/app/Gateways/MediaReferenceLock.php`), which: throws when the media row is
    missing; throws `media_generation_retired` when the row exists and its generation is retired;
    and runs the caller's work **without any lock** when the row's path is not a standard object
    key (staging and legacy rows, §1.60). `forIds()` takes the ids in ascending order, runs the
    work directly when the list is empty, and `withGenerationLock()` opens a nested transaction,
    which is a savepoint when the caller already has one. **(rev 6)**
12. **Media object keys embed the content hash (rev 5).** The key is
    `media/{tenant_id}/{ab}/{sha256}-{ulid}.{ext}`. `MediaGenerationRegistry` has `isRetired()`
    and `findReusable(hash)` for one store. The `Media` model is tenant-scoped.
13. **The transfer standard** (`apps/backend/docs/transfer.md`): rows are `{ source_id, payload }`;
    translations carry language codes; references carry source ids; import replays through the
    module's own actions; a failing row is recorded, not thrown; media files never travel.
14. **No media importer exists (rev 5).** Thirteen modules implement `ModuleTransferInterface`;
    Media is not one of them. No section carries media files, so no media mapping is ever
    recorded. Media has no natural key a transfer can use: `media_media` has no hash column, the
    hash is inside the object key, and the gateway has no method that reads it or finds a medium
    by it.
15. **The export file names its store (rev 5).** The envelope carries `source_installation` (a
    uuid) and `source_tenant` (the exporting store's slug), both written by
    `ModuleTransferRunner::envelope()` (`TransferFormat::KEY_SOURCE_TENANT`, commit `9fefd98f`).
    Store slugs are unique (`2026_11_25_000001_create_tenant_tenants_table.php:16`).
    `docs/transfer.md` does not mention `source_tenant`; `docs/plans/multi-tenancy.md` §6.10 does.
16. **The runner gates raw ids by store (rev 5).** In `ModuleTransferRunner::run()`, a file is
    `identified` when its `source_installation` is a well-formed uuid. When such a file comes
    from this installation and its `source_tenant` is missing or differs from the importing
    store's slug, the runner sets `identified` to false. So an `identified` file is either from
    this installation and this store, or from another installation.
17. **The reference resolver** (`Modules/Core/app/Support/Transfer/CrossModuleResolver.php`)
    tries four tiers: a recorded mapping, verified alive; a natural key; the raw source id,
    allowed when `ImportOptions->identified` is true **or** the request passed `allow_raw_ids`;
    and finally the caller's policy of failing the row or nulling the field with a warning. The
    raw tier is therefore automatic for any identified file, including one from another
    installation.
18. **The local installation identity** is available to importers through
    `Modules\Core\Support\Transfer\InstallationIdentity::current()`. It is a uuid in a single-row
    table `transfer_installation`, created on first export and replaced only by
    `transfer:reset-identity`, which is the mandatory step after cloning a database.
19. **No column has ever been altered by a migration here.** There is no `->change()` usage in
    `Modules/*/database/migrations`. Adding columns with a dated `Schema::table()` migration is
    established practice (`2026_10_11_000002_add_image_to_pages_table.php`).
20. **Puck's CLI** is a dependency of core at `latest`. Every published version is a canary;
    `latest` is `0.25.0-canary.8b6e0f33`.
21. **The public product list (rev 5)** (`PublicProductQuery`, `ListProductAction`): `per_page`
    (1–50, default 15), `page`, `featured`, `sort` (`id`, `created_at`, `price`, `rating`, with
    `-` for descending; default `-id`, or the featured order when `featured` is true),
    `filter[title]`, `filter[categories.id]`, `filter[brand.id]`, `filter[option_value_id]`,
    `filter[price_min]`, `filter[price_max]`. There is no filter by product ids. Only in-stock,
    published products are returned.
22. **The public category and brand lists (rev 5)** accept only `per_page` (1–100, default 15)
    and `featured`. There is no other filter and no sort. Without `featured`, rows come back by
    `position` with unpositioned rows last, then by id.
23. **The public post list (rev 5)** (`ListPostsAction`) accepts `per_page` (1–100, default 15),
    `featured` and `category`, which is a post-category **slug**. Only published posts whose
    `published_at` is null or has passed are returned.
24. **List responses (rev 5)** are Laravel paginated collections: `{ data, links, meta }`. The
    storefront types them as `Paginated<T>` (`apps/storefront/lib/api/types.ts:15`).
25. **Two stores exist in the dev stack**: `StorefrontHostsSeeder` maps `store-a` to
    `a.localhost` and `store-b` to `b.localhost`.
26. **Laravel column facts:** `$table->json()` is `json` on PostgreSQL and `text` on SQLite;
    `$table->enum()` yields a check constraint on both; `Blueprint` has no check-constraint
    helper.
27. **No platform hostname per store.** A store without a verified domain has no public identity.
28. **Newsletter subscription** is `POST /api/v1/contact/public/newsletter-subscribers`, public,
    with `email` required and at most 255 characters, throttled by `throttle:contact-subscribe`.
    `SubscribeNewsletterAction` creates or updates one `newsletter_subscribers` row. The
    storefront form posts `{ email }` (`apps/storefront/components/newsletter-form.tsx`).
29. **Media admin routes** exist for listing, creating, updating and deleting media and folders
    (`media.admin.media.*`, `media.admin.folders.*`).
30. **There is no store-language deactivation action** in the backend today; store languages are
    set when a store is provisioned.
31. **Prices are base-currency values (rev 5).** The storefront receives prices in the store's
    base currency and converts them to the visitor's display currency before formatting
    (`apps/storefront/lib/currency.ts`, `lib/display-currency.ts`). The display currency is the
    currency cookie, then the locale's default, then the store default; USD when the backend is
    unreachable. `convertAmount()` takes a number in base major units and returns display major
    units.
32. **PostgreSQL returns `decimal` columns as strings; SQLite returns numbers (rev 5).** The
    public resources emit the driver's value for prices. The storefront types prices as strings.
33. **The storefront already sanitizes on the server (rev 5).** `lib/sanitize-html.ts` uses
    `isomorphic-dompurify` 4.4.0, which resolves to `dompurify` 3.4.16 and `jsdom` 30.1.1. It
    runs in a Server Component (the blog page) and in client components (the product tabs, the
    site header). `next.config.ts` has no `serverExternalPackages` setting.
34. **No statement timeout is configured** for PostgreSQL anywhere in the backend. **(rev 5)**
35. **The default currency is readable through an existing contract (rev 5).**
    `CoreGatewayInterface::getDefaultCurrency(): ?CurrencyDto`, with `code`, `symbol`,
    `is_symbol_right`, `decimal_places` and `is_default`. The post import already resolves
    product ids through the standard resolver and fails the row when it cannot
    (`ContentTransfer::importPosts`). `CatalogGatewayInterface` has `productExists()` and
    `categoryExists()`; it has no `brandExists()`.
36. **Nothing signs an export file (rev 6).** `source_installation` and `source_tenant` are
    ordinary keys in the uploaded JSON. There is no hash, signature or checksum anywhere in the
    transfer code, so a person who can edit the file can change both keys.
37. **The mapping ledger is scoped to the destination store (rev 6).** `TransferRemap` uses
    `TenantScopedTrait`, and its unique index starts with `tenant_id`, which the migration
    comment calls "the destination store".
38. **Import runs are locked per store (rev 6).**
    `TransferImportSession::lockNameFor()` builds the lock name from the tenant id and the
    module.
39. **Import endpoints live in each module's admin route group (rev 6).** The group runs
    `auth:sanctum` and `PermissionMiddleware`, so the permission is the route name, for example
    `content.admin.data.import`. The store comes from `X-Tenant-Id` under the module's tenant
    middleware. Each module's import controller extends the shared
    `ModuleTransferImportController`, which hands the upload to the runner.
40. **The framework runs callbacks before every statement (rev 6; extended in rev 8).**
    `Connection::beforeExecuting()` registers a callback that `Connection::run()` invokes before
    each statement, with the SQL, the bindings and the connection. There is no API to remove one.
    `run()` invokes them before it reconnects and before the statement is prepared, so a callback
    that throws stops the statement. A statement issued from inside a callback, such as a
    `SET LOCAL` through `Connection::statement()`, goes through `run()` again and invokes the
    callbacks a second time (`Connection.php:806–811`, framework 13.38.0).
41. **A framework transaction does not retry by default (rev 6).**
    `DB::transaction($callback, $attempts = 1)` rolls back and rethrows on any exception.
42. **Two PostgreSQL timeouts, two behaviours (rev 6).** The PostgreSQL 18 documentation:
    `statement_timeout` "abort[s] any statement that takes more than the specified amount of
    time", and it is "applied to each statement separately". `transaction_timeout` will
    "terminate any session that spans longer than the specified amount of time in a
    transaction", so it closes the connection.
43. **PostgreSQL 18 in every plane (rev 6).** CI, the develop stack and the production stack all
    use `postgres:18-alpine`.
44. **One database connection (rev 6).** `config/database.php` defines a single `pgsql`
    connection with no read and write split, and no persistent option. The only `persistent`
    setting in the file is for Redis.
45. **A promoted product's prices change meaning (rev 6).** `AppliesProductPromotions` runs on
    every read: while a promotion is live, `price` is the effective price and `compare_price` is
    the price before the promotion.
46. **Exchange rates (rev 6).** `currencies.exchange_rate` is `decimal(16,8)`, cast to an
    8-digit decimal string, with a default of `1.00000000`. `SyncExchangeRatesAction` fetches
    rates relative to the default currency and skips any that is missing, malformed, zero or too
    large (`FxRateFormatter`). `Money::convert()` works in integer minor units, rounds half-up
    once, and throws on a malformed rate. The storefront's `convertAmount()` returns the amount
    unchanged instead, without a warning.
47. **The editor's rich-text field is Tiptap (rev 6).** `@puckeditor/core` 0.24.2 bundles the
    Tiptap extensions document, paragraph, text, heading, bold, italic, underline, strike, code,
    code block, blockquote, bullet list, ordered list, list item, hard break, horizontal rule,
    link and text align. The field takes `heading: { levels: […] }` or `heading: false`, and its
    menus can be replaced through `renderMenu` and `renderInlineMenu`.
48. **The backend has no HTML allow-list today (rev 6).** Post and page `content` are validated
    as `required|string`; the only sanitizing is the storefront's. `ext-dom` is not declared in
    `composer.json`. The official PHP images ship that extension enabled.
49. **Server-side number formatting is already used (rev 6).** The storefront pages call
    `getFormatter()` from `next-intl/server`, and `lib/currency.ts` has
    `currencyNumberOptions(currency)` for formatting in a chosen currency.
50. **An export reader ignores unknown keys (rev 7).** `TransferFile::decode()` checks `format`,
    `module`, `version` and `sections` by name and reads nothing else. An unknown key passes.
    `source_installation` and `source_tenant` were added to version 1 in exactly this way.
51. **Import options are created in one place (rev 7).** `new ImportOptions(…)` appears once in
    production code, in `ModuleTransferRunner::run()` (line 215).
52. **The first write of an import is its lock (rev 7).** In `run()`, decoding, the structure
    check and the row cap come first and touch no database. The first write is the lock
    acquisition of `TransferImportSession::run()`. The audit row is written after the session
    has ended. `preview()` writes nothing.
53. **The installation identity is created on first read (rev 7).** `InstallationIdentity`
    has `current()`, which inserts the identity row when there is none, and `rotate()`. It has
    no lookup that only reads.
54. **A per-connection before-statement hook is already in use (rev 7).**
    `TransferGuardRegistry::installGuardOnce()` registers a `beforeExecuting` callback the first
    time it sees a connection. The callback does one lookup and returns when no import run is
    active on that connection. `activate()` attaches a run to the connection and
    `deactivate()` detaches it, in the session's `finally` block. Its comment reads "Inert
    outside an import run: one map lookup."
55. **Catalog has its own export format (rev 7).** Catalog's data endpoints are
    `catalog/admin/data/*`, with a format of their own that predates the standard. They do not
    pass through `ModuleTransferRunner`, so nothing the runner does touches them.
56. **No Baxela application shares an origin with the API (rev 8).** In the develop compose file
    the backend's `web` service publishes `${BACKEND_APP_PORT:-8085}:80` (`docker-compose.yml:108`),
    the admin panel `${ADMIN_DEV_PORT:-5173}:5173` (`:148`) and the storefront
    `${STOREFRONT_DEV_PORT:-3000}:3000` (`:187`). In production the backend's proxy publishes
    `${BACKEND_PORT:-8080}:80` (`docker-compose.prod.yml:85`), the admin panel
    `${ADMIN_PORT:-8081}:80` (`:157`) and the storefront `${STOREFRONT_PORT:-8082}:3000` (`:190`).
    No application rewrites `/api`, and no proxy that gives several apps one origin is part of
    the repository. `infrastructure/docker/develop/README.md:90–93`: "Browser code reaches the
    API through the host-published port".
57. **How the admin panel and the storefront reach the API (rev 8).** The admin panel sets its
    base URL from `VITE_API_BASE_URL` (`apps/admin/src/shared/lib/api-client.ts:7,54`) and sends
    `Authorization` and `X-Tenant-Id` from its stores (`:62–80`). The develop compose passes
    `http://localhost:${BACKEND_APP_PORT:-8085}/api/v1` by default (`docker-compose.yml:155`). The
    production compose passes `VITE_API_BASE_URL` as a build argument with no default
    (`docker-compose.prod.yml:146`). The storefront's browser code uses `NEXT_PUBLIC_API_BASE_URL`,
    inlined at build (`infrastructure/docker/production/storefront/Dockerfile:24,33`), and its
    server code uses `SERVER_API_BASE_URL`, with a default of `http://backend-nginx/api/v1`
    (`docker-compose.prod.yml:180`).
58. **CORS is an exact list of browser origins (rev 8).** `config/cors.php:27–29` reads
    `CORS_ALLOWED_ORIGINS` from the environment, as a comma-separated list. `allowed_headers` is
    `['*']` (`:34`) and `supports_credentials` is false (`:40`). `apps/backend/.env.example:16`
    lists `http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173`. In the develop
    stack the backend reads `apps/backend/.env`: the `app` service mounts the app directory and
    sets only a few variables itself (`docker-compose.yml:35–51`). The production README (`:150–151`)
    requires the exact storefront and admin origins and says "No wildcard fallback exists".
59. **Production terminates no TLS itself (rev 8).** The operator puts a reverse proxy in front
    of the published ports (`infrastructure/docker/production/README.md:138–148`). The storefront
    derives the `connect-src` of its CSP from its API base URL
    (`infrastructure/docker/production/storefront/Dockerfile:22–23`).
60. **An upload whose publication is deferred keeps a staging path (rev 8).** `CreateMediaAction`
    writes the media row with `path = .staging/media/<uuid>.<ext>` and an outbox row in one
    transaction, then publishes that entry in the same request
    (`Modules/Media/app/Actions/Admin/Media/CreateMediaAction.php:63–113`). A publication failure
    is swallowed on purpose: "Never fail the creation for a deferred publication" (`:112`).
    The row then keeps its staging path until the scheduled processor publishes it.
    `MediaGateway::create()` returns the outbox row's final key for such a row
    (`Modules/Media/app/Gateways/MediaGateway.php:60–65`). Rows with other non-standard paths
    exist as well: the factory uses `faker->filePath()`, and tests insert paths such as
    `images/source.jpg`.
61. **How a row without a standard key is published and deleted (rev 8).** Publication
    (`MediaPublicationProcessor::processEntry`) is one transaction. The generation row of the
    final key is locked first. Then the outbox row is updated and `media.path` is set to the final
    key (`Modules/Media/app/Support/MediaPublicationProcessor.php:130–170`). Deletion
    (`MediaDeletionCoordinator::requestDeletion`) takes no generation lock for such a row, because
    `$objectKey` is null (`:49–55`). It inserts an intent and deletes the media row and its outbox
    rows (`:68–85`, `:223–228`). Both writers need the lock of the media row itself for their
    `UPDATE` or `DELETE`.
62. **The export reader decodes into associative arrays (rev 8).** `TransferFile::decode()` calls
    `json_decode($content, true)` (`TransferFile.php:27`). In that form an empty JSON object and
    an empty JSON array are the same PHP value. §7.4 already decodes an upload a second time, with
    objects kept, for the signature.
63. **Laravel's `array` and `json` casts decode into associative arrays (rev 8).**
    `HasAttributes::fromJson()` calls `Json::decode($value, ! $asObject)`
    (`vendor/laravel/framework/src/Illuminate/Database/Eloquent/Concerns/HasAttributes.php:1444–1451`).
    On the development machine's PHP 8.5, `{"a":{},"b":[],"c":[{}],"d":{"e":{}}}` decoded that
    way and encoded again gives `{"a":[],"b":[],"c":[[]],"d":{"e":[]}}`. Decoded with objects
    kept, it gives the input back exactly.
64. **The cost of installing the limit, measured (rev 8).** 400 `SET LOCAL statement_timeout`
    round trips between the backend container and the develop PostgreSQL 18.7: median 0.38 ms,
    99th percentile 2.8 ms, maximum 2.9 ms. A `SELECT 1` round trip in the same run measured the
    same. After the rollback, `SHOW statement_timeout` returned `0`, the session default.
65. **The framework's request helpers decode into associative arrays (rev 9).** `Request::json()`
    builds its input bag from `json_decode(…, true)`
    (`vendor/laravel/framework/src/Illuminate/Http/Request.php:466–471`), and `getInputSource()`
    returns that bag for every JSON request (`:487–492`). So `$request->json()`,
    `$request->input()` and `$request->all()` all lose the difference between `{}` and `[]`.
66. **Media URLs come from the storage disk (rev 9).** `config/filesystems.php` selects the
    default disk with `FILESYSTEM_DISK` (`:16`) and defines four disks. `public` builds its URL
    from `APP_URL` plus `/storage` (`:41–44`). `s3` uses `AWS_URL` and `AWS_ENDPOINT`
    (`:64–75`). `MediaDiskEnum` has `LOCAL`, `PUBLIC` and `S3`. Every media URL is built with
    `Storage::disk($disk)->url(…)` (`Modules/Media/app/Gateways/MediaGateway.php:69,228,270–279`),
    so it can be on an origin that is neither the API's nor the storefront's.
67. **How the storefront and the admin panel treat image origins today (rev 9).** The
    storefront's CSP allows `img-src 'self' data: https: <API origin>` in production and adds
    `http:` in development, under the comment "Backend-served product/category images may live
    on any https host" (`apps/storefront/next.config.ts:50–54`). The admin panel sends no CSP.
    It resolves stored keys against the API origin
    (`apps/admin/src/shared/lib/media-url.ts:43–51`).
68. **The admin panel's build arguments (rev 9).** The production Dockerfile declares and exports
    seven `VITE_*` arguments before `pnpm build`
    (`infrastructure/docker/production/admin/Dockerfile:20–36`). The develop compose passes them
    as environment (`docker-compose.yml:152–164`). They are documented in
    `apps/admin/README.md:62–65`, `apps/admin/.env.example:1–2`, `.env.example:51,53` and
    `.env.production.example:100–101`, and typed in `apps/admin/src/vite-env.d.ts:3–10`. None of
    them is a builder URL. A compose build argument that the Dockerfile does not declare never
    reaches the build.
69. **The php-fpm process manager (rev 9).** Production keeps "the stock process manager …
    (dynamic, 5 children)" (`infrastructure/docker/production/backend/php-fpm-pool.conf:9–11`).
    The develop image uses the base image's default pool. No pool has a status page. PHP's
    `max_execution_time` (30 s) owns the request limit in production
    (`infrastructure/docker/production/README.md:96–98`). That is the time the script itself
    runs. A wait for the database is not counted (§1.71, rev 10).
70. **Where number formatting stops being exact (rev 9).** The storefront's
    `currencyNumberOptions()` sets both fraction limits to the currency's decimal places
    (`apps/storefront/lib/currency.ts:49–61`), and `convertAmount()` returns a JavaScript number
    (`:68–103`). Formatting `minor / 10^d` with `d` fraction digits was measured on Node 22.22.2
    with ICU 78.2: one million uniform random values per precision between 2^48 and 2^56, and
    every value in windows of 800,001 around the boundaries. Every value below 2^52 minor units
    was exact. The first inexact values were at 2^52.29 for four decimal places, 2^52.32 for one,
    2^52.58 for eight, 2^52.64 for two, 2^52.97 for three and 2^53.00 for zero. Every value within
    1,000,000 of 2^51 was exact at one, two, three, four and eight decimal places.
    `currencies.decimal_places` is an `unsignedTinyInteger`
    (`Modules/Core/database/migrations/2026_05_27_141758_create_currencies_table.php:21`), so the
    column allows 0 to 255. `Money::convert()` hands a product that does not fit in 64 bits to
    bcmath (`Modules/Core/app/Support/Money.php:95–150`).
71. **Nothing ends a request that waits for the database (rev 10).** The API runs as PHP-FPM
    behind nginx (§1.7). No layer of that has a limit for a request that is waiting.
    - Neither pool sets `request_terminate_timeout`. Its default is 0, which is off. The
      manual, under the pool options: "The timeout for serving a single request after which
      the worker process will be killed. This option should be used when the 'max_execution_time'
      ini option does not stop script execution for some reason. A value of '0' means 'Off'."
      The production pool sets only `clear_env`
      (`infrastructure/docker/production/backend/php-fpm-pool.conf:12–13`). The develop image
      copies only `php.ini` and `entrypoint.sh`
      (`infrastructure/docker/develop/backend/Dockerfile:61–62`), so it uses the base image's pool.
    - Neither `php.ini` sets `max_execution_time`. Neither
      `infrastructure/docker/production/backend/php.ini` nor
      `infrastructure/docker/develop/backend/php.ini` names it. PHP's default of 30 s applies.
      `php-fpm -i` reports 30 in both local images.
    - That limit counts the time the script itself runs. The manual, on the page of
      `set_time_limit()`: "The set_time_limit() function and the configuration directive
      max_execution_time only affect the execution time of the script itself. Any time spent on
      activity that happens outside the execution of the script such as system calls using
      system(), stream operations, database queries, etc. is not included when determining the
      maximum time that the script has been running. This is not true on Windows where the
      measured time is real."
    - Measured in the develop `app` container (PHP 8.4.28). With `set_time_limit(1)`,
      `SELECT pg_sleep(3)` completed after 3.10 s. A loop that only computes was stopped after
      1 s with "Maximum execution time of 1 second exceeded".
    - nginx sets no `fastcgi_read_timeout` on the php-fpm location
      (`infrastructure/docker/production/backend/nginx-app.conf:28–41`) and no
      `proxy_read_timeout` on the API location
      (`infrastructure/docker/production/backend/nginx.conf:33–42`). Its default for both is
      60 s: "If the FastCGI server does not transmit anything within this time, the connection
      is closed." The only proxy timeout in the repository, 300 s, is on the Reverb websocket
      location (`nginx.conf:46–58`).
    - Measured with a throwaway pool of one worker, on the develop backend image, behind an
      `nginx:stable-bookworm` container with its defaults. A request whose script slept 70 s
      was answered with a 504 at 60.1 s. A fast request sent at 62 s then waited until 70 s,
      when the worker came free, and one sent at 82 s was answered at once. The timeout of
      nginx closes the connection, not the worker.
    - The pgsql connection has no connect timeout and no options
      (`config/database.php:46–59`). No statement timeout is configured anywhere (§1.34).
    - The production README says that `max_execution_time` (30 s) "owns the request limit"
      (`infrastructure/docker/production/README.md:96–98`). That is true of the time the script
      itself runs, not of a wait for the database.

72. **The start, the commit and the rollback of a transaction do not pass the callback
    (rev 10).** The framework starts a transaction with `$this->getPdo()->beginTransaction()`
    (`vendor/laravel/framework/src/Illuminate/Database/Connection.php:1697–1700`, reached
    through `Concerns/ManagesTransactions.php:124–139`). It commits with
    `$this->getPdo()->commit()` (`ManagesTransactions.php:49–55`) and rolls back with
    `$pdo->rollBack()` (`:300–307`). None of the three goes through `run()`, where the
    `beforeExecuting` callbacks run (`Connection.php:806–811`, §1.40). The callback of the
    budget therefore never sees them, and no `SET LOCAL` is issued before them. The start
    calls `reconnectIfMissingConnection()` before it sends `BEGIN`
    (`ManagesTransactions.php:150–154`). The framework has a hook for that moment,
    `Connection::beforeStartingTransaction()` (`Connection.php:1104–1107`), which
    `beginTransaction()` runs (`ManagesTransactions.php:126–128`). This plan does not use it.

73. **The limit left in a transaction does not cancel its commit (rev 10, measured).** On the
    develop PostgreSQL 18.7, a session began a transaction, created a temporary table and a
    deferred trigger that sleeps one second per row, inserted three rows, and ran
    `SET LOCAL statement_timeout = 50ms`. `COMMIT` completed after 3,010 ms. In the same
    session, the same limit had cancelled `SELECT pg_sleep(1)` after 50 ms. Afterwards
    `statement_timeout` was 0 again, so the transaction had ended. Nothing was left in the
    database. So the limit of a provider's last statement covers the statements after it and
    none of the commit. The manual describes the limit as "measured from the time a command
    arrives at the server until it is completed by the server" and does not mention the commit.
74. **A duration for each statement, and none in a new transaction (rev 11, measured).** On the
    develop PostgreSQL 18.7, a transaction ran `SET LOCAL statement_timeout = 300ms`. Two
    statements of `pg_sleep(0.2)` both completed, after 202 ms each, 404 ms in all. A third,
    `pg_sleep(0.35)`, was cancelled after 300 ms. After `ROLLBACK`, a new transaction of the
    same session showed `statement_timeout` 0, and `pg_sleep(0.35)` completed. So the value
    installed for one statement is a duration that each later statement gets in full. It is not
    a countdown. And a new transaction starts with the session default, whatever the one before
    installed. The manual says the same: the timeout "is applied to each statement separately"
    (§1.42).

---

## 2. Architecture

```
packages/
  block-kit/   @baxela/block-kit  types, validators, binding resolver, renderer, sanitizer   (no editor dependency)
  blocks/      @baxela/blocks     9 first-party block components and migrations
contracts/
  blocks/*.json       canonical block manifests (hand-authored)
  bindings/*.json     canonical binding-provider manifests (hand-authored)
  rich-text.json      the canonical rich-text allow-list
  fixtures/           queries, responses, currency cases and rich-text cases, run through both validators
apps/
  backend/     Core layout contract · Builder module · Content module (layout endpoints, hooks)
  admin/       "Open in Builder" links only
  storefront/  renders saved layouts; hosts the only live capabilities; no editor code
  builder/     Puck editor; the only place that imports Puck
```

```
builder (Puck) ── save canonical document ──▶ backend ──▶ builder_documents + builder_blocks
storefront ◀── page + layout ─────────────── backend ◀── reads documents
builder canvas and preview ◀── resolved binding data ─── backend admin endpoint
```

---

### 3.1 Canonical block document

The API format and the persisted meaning is Baxela's own document. Puck's format is converted
at the edge and never stored.

```json
{
  "version": 1,
  "blocks": [
    { "id": "c1a94f2e", "type": "hero", "schemaVersion": 1,
      "props": { "heading": "Summer Sale", "image": { "media_id": 412, "alt": "Summer collection" },
                 "ctaLabel": "Shop now", "ctaHref": "/products", "align": "start" } },
    { "id": "7f2e91bc", "type": "product-grid", "schemaVersion": 1,
      "props": { "columns": 4,
                 "products": { "provider": "catalog.products",
                               "query": { "pick": "featured", "category_id": null, "brand_id": null, "limit": 8 } } } },
    { "id": "b3d47a10", "type": "newsletter", "schemaVersion": 1, "props": { "heading": "Join our list" } }
  ]
}
```

- `version` is the document format version. v1 is flat; nesting later means v2 and a converter.
- `id` is an opaque string of at most 64 characters, unique in the document, assigned on insert
  and kept across saves.
- `type` matches `^[a-z0-9][a-z0-9-]*$` for first-party blocks, or the same with a `vendor/`
  prefix that is reserved for third-party blocks and rejected in this slice.
- `props` holds merchant content, fallback content, presentation settings and binding
  declarations. It never holds resolved data or media URLs.
- A binding query always carries every key of its provider (§3.4).
- No `props` object may contain `id`, `puck`, `editMode` or `children`.
- Limits, enforced by both validators: 300 blocks, 1 MiB of JSON, 64 KiB of props per block,
  50 bound slots, 12 distinct binding sources, 100 media references.

### 3.2 Puck adapter

One module, `apps/builder/src/editor/puck-adapter.ts`. The Puck component key equals the
canonical `type`.

| Direction | Rule |
|---|---|
| Document to Puck | `content = blocks.map(b => ({ type: b.type, props: { ...b.props, id: b.id } }))`. `id` is spread last, so a stray `props.id` cannot override it. A type missing from the registry becomes a `$unsupported` placeholder. |
| Puck to document | `root` is dropped. `props.id` becomes `id` and is removed from `props`. Blocks without an id get a new one. Non-empty `zones` or slot props abort the save. |
| Components | Declared with the signature in §3.7. The adapter wraps each one (§9.2) and strips `id`, `puck` and `editMode`. |

Field adapters are explicit; none is assumed to equal a built-in Puck field:

| Manifest kind | Puck field |
|---|---|
| `text`, `textarea`, `number`, `boolean`, `select`, `radio` | Built-in `text`, `textarea`, `number`, `checkbox`, `select`, `radio` |
| `richtext` | Built-in `richText`, always with `heading: { levels: [2, 3, 4] }` (§3.7) |
| `color` | Custom field on a native colour input |
| `link` | Custom field: text input with validation |
| `image` | Custom field that opens the editor's media picker |
| `array`, `object` | `array` and `object` with nested adapters |

**Unknown blocks.** A document that still contains a `$unsupported` placeholder cannot be saved.
The editor lists those blocks and asks the merchant to delete them first. The backend keeps
rejecting unknown types, so nothing is dropped silently.

Worked example for page 12, language `en` (id 2), store 1:

`builder_documents`

| id | tenant_id | owner_type | owner_id | language_id | revision |
|---|---|---|---|---|---|
| 51 | 1 | page | 12 | 2 | 7 |

`builder_blocks`

| id | tenant_id | document_id | block_id | block_type | schema_version | position | props |
|---|---|---|---|---|---|---|---|
| 901 | 1 | 51 | c1a94f2e | hero | 1 | 0 | `{"heading":"Summer Sale", …}` |
| 902 | 1 | 51 | 7f2e91bc | product-grid | 1 | 1 | `{"columns":4,"products":{…}}` |
| 903 | 1 | 51 | b3d47a10 | newsletter | 1 | 2 | `{"heading":"Join our list"}` |

Reconstruction is `ORDER BY position`.

### 3.3 Manifest: one canonical source

**The hand-authored JSON manifest is canonical**: `contracts/blocks/<type>.json`. Everything
else is derived.

```json
{
  "type": "hero",
  "label": "Hero",
  "category": "content",
  "contractVersion": 1,
  "schemas": [
    { "version": 1,
      "fields": {
        "heading":    { "kind": "text",     "role": "content",      "required": true,  "maxLength": 200 },
        "subheading": { "kind": "textarea", "role": "content",      "required": false, "maxLength": 1000 },
        "image":      { "kind": "image",    "role": "content",      "required": false },
        "ctaLabel":   { "kind": "text",     "role": "content",      "required": false, "maxLength": 60 },
        "ctaHref":    { "kind": "link",     "role": "content",      "required": false, "maxLength": 2048 },
        "align":      { "kind": "select",   "role": "presentation", "required": false,
                        "options": ["start", "center", "end"], "default": "start" }
      } }
  ],
  "bindings": {}
}
```

| Artifact | Derived how | Checked by |
|---|---|---|
| TypeScript zod schema | Interpreted at runtime from the JSON | Contract fixtures |
| TypeScript prop types | Generated `.ts` files, committed | CI freshness check |
| PHP validation rules | Interpreted at runtime from `Modules/Builder/block-manifests.php` | Contract fixtures |
| `block-manifests.php` | Generated from the JSON by `php artisan builder:sync-manifests` | Test compares it with the JSON |
| Puck field config | Built at runtime by the adapter | Step 0 |

The PHP projection is generated by PHP, so the backend never depends on a JavaScript build.
The command's run mode is declared in `core.tenancy.command_modes`. Block components and
migration functions stay TypeScript.

Field kinds: `text`, `textarea`, `richtext`, `number`, `boolean`, `select`, `radio`, `color`,
`link`, `image`, `array`, `object`. Roles: `content`, `fallback`, `presentation`.

Four versions are kept apart:

| Version | Lives on | Changes when |
|---|---|---|
| SDK version | `@baxela/block-kit` | The SDK API changes |
| Package version | `@baxela/blocks` | Any block in the package changes |
| Block schema version | `schemas[].version` | A block's props change incompatibly |
| Contract version | `contractVersion` | The platform compatibility range changes |

- Adding an optional field with a default needs no bump.
- Renaming, removing, retyping or changing the meaning of a field bumps the schema version. The
  old entry stays, and the package ships a pure migration.
- Stored rows keep their version. The renderer migrates in memory; the next save stores the new
  version.

### 3.4 Data bindings

A block declares slots in its manifest; the merchant fills each in `props`. An unbound slot is
`null`.

**Provider manifests.** Each provider has a canonical, hand-authored manifest,
`contracts/bindings/<provider>.json`, with four parts: the query schema, the request mapping,
the output schema and the maximum result count. No block can name a URL or a raw query.

#### Providers (F51)

Every row was checked against the list action and the resource named in §1.21–§1.24.

| Provider | Query keys | Public endpoint | Rows and order | Max |
|---|---|---|---|---|
| `catalog.products` | `pick`, `category_id`, `brand_id`, `limit` | `GET /api/v1/catalog/public/products` | In-stock, published products. Newest first by id, unless `featured` sets the featured order | 24 |
| `catalog.categories` | `featured`, `limit` | `GET /api/v1/catalog/public/categories` | By `position` with unpositioned rows last, then by id. With `featured`, by featured position | 24 |
| `catalog.brands` | `featured`, `limit` | `GET /api/v1/catalog/public/brands` | The same rule as categories | 24 |
| `content.posts` | `featured`, `category_slug`, `limit` | `GET /api/v1/content/public/posts` | Published posts whose publish time has passed. Newest first by id. With `featured`, by featured position | 24 |

#### Request mappings (F51)

The provider sends exactly the parameters of its row, in the order shown, on page 1. Brackets
are percent-encoded in the request, as shown.

| Provider | Query | Request |
|---|---|---|
| `catalog.products` | `pick: "featured"`, ids `null`, `limit: 8` | `GET /api/v1/catalog/public/products?per_page=8&featured=true` |
| `catalog.products` | `pick: "latest"`, ids `null`, `limit: 24` | `GET /api/v1/catalog/public/products?per_page=24&sort=-created_at` |
| `catalog.products` | `pick: "category"`, `category_id: 15`, `brand_id: null`, `limit: 12` | `GET /api/v1/catalog/public/products?per_page=12&filter%5Bcategories.id%5D=15` |
| `catalog.products` | `pick: "brand"`, `category_id: null`, `brand_id: 7`, `limit: 4` | `GET /api/v1/catalog/public/products?per_page=4&filter%5Bbrand.id%5D=7` |
| `catalog.categories` | `featured: true`, `limit: 12` | `GET /api/v1/catalog/public/categories?per_page=12&featured=true` |
| `catalog.categories` | `featured: false`, `limit: 6` | `GET /api/v1/catalog/public/categories?per_page=6` |
| `catalog.brands` | `featured: true`, `limit: 5` | `GET /api/v1/catalog/public/brands?per_page=5&featured=true` |
| `catalog.brands` | `featured: false`, `limit: 24` | `GET /api/v1/catalog/public/brands?per_page=24` |
| `content.posts` | `featured: true`, `category_slug: null`, `limit: 3` | `GET /api/v1/content/public/posts?per_page=3&featured=true` |
| `content.posts` | `featured: false`, `category_slug: "guides"`, `limit: 4` | `GET /api/v1/content/public/posts?per_page=4&category=guides` |
| `content.posts` | `featured: true`, `category_slug: "guides"`, `limit: 4` | `GET /api/v1/content/public/posts?per_page=4&featured=true&category=guides` |

Request rules:

- No other parameter is sent. The endpoints accept more (`filter[title]`, `sort=price`, a
  larger `per_page`); the providers never use it.
- `Accept-Language` carries the layout's language. The storefront adds `X-Tenant-Host`.
- The endpoints cap `per_page` at 50 for products and 100 for the others. The provider maximum of
  24 is below both.
- The product endpoint returns only in-stock, published products, and the post endpoint only
  published posts whose publish time has passed, whatever a provider sends.
- Rev 4 listed a `parent_id` filter for categories and a `category_id` filter for posts. Neither
  exists (§1.22, §1.23).
- A post-category slug belongs to a translation, so it is language-specific like the layout that
  holds it.
- Selecting products by id is not offered in v1, because the public product list has no id filter
  (§13 D10).

#### Query rules (F57)

A query is a JSON object with exactly the declared keys of its provider.

| Provider | Rules |
|---|---|
| `catalog.products` | `pick` is one of `featured`, `latest`, `category`, `brand`. `category_id` is an integer of 1 or more when `pick` is `category`, and `null` otherwise. `brand_id` is an integer of 1 or more when `pick` is `brand`, and `null` otherwise. `limit` is an integer from 1 to 24. |
| `catalog.categories` | `featured` is a boolean. `limit` is an integer from 1 to 24. |
| `catalog.brands` | The same as `catalog.categories`. |
| `content.posts` | `featured` is a boolean. `category_slug` is a string of 1 to 255 characters with no whitespace, or `null`. `limit` is an integer from 1 to 24. |

**Query semantics (F57).**

| Case | Verdict | Error code |
|---|---|---|
| A declared key is absent | Invalid | `query.missing_key:<key>` |
| A declared key is `null` | Valid only where the rules above expect or allow `null` for that key | `query.null_not_allowed:<key>` |
| An undeclared key is present | Invalid | `query.unknown_key:<key>` |
| A value has the wrong type | Invalid | `query.type:<key>` |
| A value breaks a rule, such as an id given with `pick: "latest"` | Invalid | `query.rule:<key>` |
| The query is not a JSON object | Invalid | `query.not_an_object` |

The manifest states nullability per key and per condition, so both validators read the same rule
from the same file. The editor always writes every key.

#### Output contracts (F51)

Each provider returns `{ status, items }`, with `status` being `ready`, `empty`, `unavailable`
or `invalid`. The list endpoints answer with a paginated collection; a provider takes `data`:

```json
{
  "data": [ …items ],
  "links": { "first": "…", "last": "…", "prev": null, "next": null },
  "meta":  { "current_page": 1, "from": 1, "last_page": 1, "path": "…",
             "per_page": 8, "to": 8, "total": 8, "links": [ … ] }
}
```

- Money is a decimal string with exactly two fraction digits: `^\d+\.\d{2}$`.
- A timestamp is an ISO-8601 string:

```
^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$
```

  The resources emit two forms, shown below. Both parse with `new Date()` in JavaScript.
- Every key listed for a provider is always present in that provider's response.

**`catalog.products`** (`ListProductResource`)

| Key | Wire type | When |
|---|---|---|
| `id` | integer | |
| `title`, `slug`, `description` | string or `null` | The translation in the requested language, or the fallback translation. `null` when there is none. |
| `price` | decimal string or `null` | What the customer pays. The default variant's price, or the first variant's, or the promoted price while a promotion is live (§1.45). `null` when the product has no variant. |
| `compare_price` | decimal string or `null` | The configured compare price, or the price before the promotion while one is live. |
| `brand` | object or `null` | Keys: `id` (integer), `title` (string or `null`), `slug` (string or `null`) |
| `promotion` | object or `null` | Only while a promotion is live. Keys: `id` (integer), `type` (`"percent"` or `"fixed"`), `value` (decimal string), `ends_at` (timestamp or `null`) |
| `image_url` | string or `null` | The first image |
| `image_variants` | object, possibly empty | Each value is `{ url: string, width: integer, height: integer }` |
| `rating_avg` | decimal string or `null` | `null` until an approved rated review exists |
| `rating_count` | integer, 0 or more | |
| `created_at` | timestamp or `null` | Form `2026-11-02T09:30:00+00:00` |

```json
{ "id": 501, "title": "Linen shirt", "slug": "linen-shirt", "description": "Relaxed fit.",
  "price": "41.65", "compare_price": "49.00",
  "brand": { "id": 7, "title": "Northwind", "slug": "northwind" },
  "promotion": { "id": 33, "type": "percent", "value": "15.00", "ends_at": "2026-12-31T23:59:59+00:00" },
  "image_url": "https://cdn.example.com/media/1/ab/9f…-01J…jpg",
  "image_variants": { "thumb": { "url": "https://cdn.example.com/…/thumb-9f….jpg", "width": 320, "height": 320 } },
  "rating_avg": "4.50", "rating_count": 12, "created_at": "2026-11-02T09:30:00+00:00" }
```

**`catalog.categories`** (`CategoryResource`)

| Key | Wire type |
|---|---|
| `id` | integer |
| `parent_id` | integer or `null` |
| `position` | integer or `null` |
| `image_url` | string or `null` |
| `title`, `slug` | string or `null` |

```json
{ "id": 15, "parent_id": null, "position": 2, "image_url": null, "title": "Shirts", "slug": "shirts" }
```

**`catalog.brands`** (`BrandResource`)

| Key | Wire type |
|---|---|
| `id` | integer |
| `position` | integer or `null` |
| `image_url`, `title`, `slug`, `description` | string or `null` |

```json
{ "id": 7, "position": 1, "image_url": "https://cdn.example.com/northwind.png",
  "title": "Northwind", "slug": "northwind", "description": null }
```

**`content.posts`** (`PostResource`)

| Key | Wire type | When |
|---|---|---|
| `id` | integer | |
| `title`, `slug`, `description`, `content` | string or `null` | |
| `published_at` | timestamp or `null` | Form `2026-10-20T08:00:00.000000Z` |
| `image_url` | string or `null` | |
| `image_variants` | object, possibly empty | As for products |
| `created_at`, `updated_at` | timestamp or `null` | The same form as `published_at` |
| `categories` | array | Each entry: `id` (integer), `parent_id` (integer or `null`), `position` (integer or `null`), `title`, `slug`, `description` (string or `null`) |

```json
{ "id": 88, "title": "How linen is made", "slug": "how-linen-is-made",
  "description": "A short guide.", "content": "<p>…</p>",
  "published_at": "2026-10-20T08:00:00.000000Z",
  "image_url": "https://cdn.example.com/linen.jpg", "image_variants": {},
  "created_at": "2026-10-19T15:12:00.000000Z", "updated_at": "2026-10-20T07:55:00.000000Z",
  "categories": [ { "id": 4, "parent_id": null, "position": 1, "title": "Guides",
                    "slug": "guides", "description": null } ] }
```

The post resource has a `products` key only when that relation was loaded. The list action does
not load it, so the list endpoint omits the key. It is not declared and is ignored.

**Output semantics (F57).**

| Case | Verdict | Error code |
|---|---|---|
| A declared key is present with the declared type | Valid | |
| A declared key is absent | The result is `invalid` | `output.missing_key:<key>` |
| A declared key is `null` | Valid only where the tables say "or `null`" | `output.null_not_allowed:<key>` |
| An undeclared key is present | Ignored | |

#### PHP and TypeScript parity (F57)

Both validators receive the same JSON text and answer with a verdict and an error code.

| Item | Rule |
|---|---|
| What is validated | The JSON text. Each validator decodes it with objects kept distinct from arrays: `JSON.parse` in TypeScript and `json_decode($text, false)` in PHP. The PHP validator decodes the request body this way too, instead of using the arrays Laravel hands it. |
| `3` and `3.0` | Both are the integer 3. PHP accepts a float without a fraction. |
| An integer outside ±(2^53 − 1) | Invalid in both, with `query.rule:<key>`. |
| A string where a number or a boolean is declared (`"8"`, `"true"`) | Invalid in both. Nothing is coerced. |
| `{}` and `[]` | Two different values. `{}` is an empty object and is valid for an object field. `[]` is an array and is invalid for an object field, in both validators. |
| A number where a decimal string is declared | Invalid on the wire, in both. |
| The length of a string | Counted in Unicode code points in both: `mb_strlen` in PHP, a custom check in TypeScript instead of `z.string().max()`. |
| The same key twice in one JSON object | The last value wins, in both parsers. |
| Anything but an object at the top level | Invalid in both. |

**The PHP resolver produces the wire shape itself.** It makes no HTTP call. It calls the owning
module's gateway, inside the bounded transaction of the endpoint, and converts the values to
the types in the tables: decimal columns to two-digit strings, with the same `Money::toDecimal()`
the Discount module uses, and timestamps in the resource's format. PostgreSQL returns `decimal`
columns as strings and SQLite returns numbers (§1.32), so without this step the two engines
would produce different JSON. The resolver encodes its result, decodes it again as described
above, and validates it against the manifest before returning it. The TypeScript provider
validates the HTTP response it receives.

#### Parity fixtures (F57, F51)

A fixture is one JSON document with an input and an expected verdict. The same file is read by
a Pest test and by a Vitest test. Both must return the verdict and, when it is invalid, the
error code.

`contracts/fixtures/bindings/catalog.products.json`:

| ID | Query | Verdict |
|---|---|---|
| P1 | `{"pick":"featured","category_id":null,"brand_id":null,"limit":8}` | valid |
| P2 | `{"pick":"latest","category_id":null,"brand_id":null,"limit":24}` | valid |
| P3 | `{"pick":"category","category_id":15,"brand_id":null,"limit":12}` | valid |
| P4 | `{"pick":"brand","category_id":null,"brand_id":7,"limit":4}` | valid |
| P5 | `{"pick":"latest","category_id":15,"brand_id":null,"limit":8}` | invalid, `query.rule:category_id` |
| P6 | `{"pick":"category","category_id":null,"brand_id":null,"limit":8}` | invalid, `query.rule:category_id` |
| P7 | `{"pick":"brand","category_id":null,"brand_id":7,"limit":0}` | invalid, `query.rule:limit` |
| P8 | `{"pick":"brand","category_id":null,"brand_id":7,"limit":25}` | invalid, `query.rule:limit` |
| P9 | `{"pick":"featured","category_id":null,"limit":8}` | invalid, `query.missing_key:brand_id` |
| P10 | `{"pick":null,"category_id":null,"brand_id":null,"limit":8}` | invalid, `query.null_not_allowed:pick` |
| P11 | `{"pick":"featured","category_id":null,"brand_id":null,"limit":8,"sort":"price"}` | invalid, `query.unknown_key:sort` |
| P12 | `{"pick":"featured","category_id":null,"brand_id":null,"limit":"8"}` | invalid, `query.type:limit` |
| P13 | `{"pick":"featured","category_id":null,"brand_id":null,"limit":8.0}` | valid |
| P14 | `{"pick":"featured","category_id":null,"brand_id":null,"limit":8.5}` | invalid, `query.type:limit` |
| P15 | `{"pick":"category","category_id":-1,"brand_id":null,"limit":8}` | invalid, `query.rule:category_id` |
| P16 | `{"pick":"category","category_id":9007199254740992,"brand_id":null,"limit":8}` | invalid, `query.rule:category_id` |
| P17 | `{"pick":"sale","category_id":null,"brand_id":null,"limit":8}` | invalid, `query.rule:pick` |
| P18 | `[]` | invalid, `query.not_an_object` |
| P19 | `{"pick":"featured","category_id":null,"brand_id":null,"limit":8,"limit":4}` as raw JSON | valid, with `limit` 4 |

`catalog.categories.json`:

| ID | Query | Verdict |
|---|---|---|
| C1 | `{"featured":true,"limit":12}` | valid |
| C2 | `{"featured":false}` | invalid, `query.missing_key:limit` |
| C3 | `{"featured":null,"limit":12}` | invalid, `query.null_not_allowed:featured` |
| C4 | `{"featured":"true","limit":12}` | invalid, `query.type:featured` |
| C5 | `{"featured":true,"limit":12,"parent_id":3}` | invalid, `query.unknown_key:parent_id` |

`catalog.brands.json`:

| ID | Query | Verdict |
|---|---|---|
| B1 | `{"featured":false,"limit":24}` | valid |
| B2 | `{"featured":false,"limit":0}` | invalid, `query.rule:limit` |
| B3 | `{"featured":true,"limit":5,"parent_id":1}` | invalid, `query.unknown_key:parent_id` |
| B4 | `{"limit":5}` | invalid, `query.missing_key:featured` |

`content.posts.json`:

| ID | Query | Verdict |
|---|---|---|
| S1 | `{"featured":true,"category_slug":null,"limit":3}` | valid |
| S2 | `{"featured":false,"category_slug":"guides","limit":4}` | valid |
| S3 | `{"featured":false,"category_slug":"has space","limit":4}` | invalid, `query.rule:category_slug` |
| S4 | `{"featured":false,"category_slug":12,"limit":4}` | invalid, `query.type:category_slug` |
| S5 | `{"featured":false,"category_slug":null,"limit":4,"category_id":3}` | invalid, `query.unknown_key:category_id` |
| S6 | `{"category_slug":null,"limit":4}` | invalid, `query.missing_key:featured` |

`contracts/fixtures/responses/<provider>.json` holds the golden output of each provider. Its
production is described in §12. Each golden file is copied with one change, and each copy is
also a fixture:

| ID | Change | Verdict |
|---|---|---|
| O1 | `price` removed | invalid, `output.missing_key:price` |
| O2 | `price` set to `null` | valid |
| O3 | `id` set to `null` | invalid, `output.null_not_allowed:id` |
| O4 | `price` set to the number `49` | invalid, `output.type:price` |
| O5 | `image_variants` set to `[]` | invalid, `output.type:image_variants` |
| O6 | `price` set to `"49.000"` | invalid, `output.type:price` |
| O7 | an undeclared key `foo` added | valid |
| O8 | `rating_count` set to `-1` | invalid, `output.rule:rating_count` |
| O9 | `promotion` set to `{ "id": 33 }` | invalid, `output.missing_key:type` |
| O10 | `created_at` set to `"2026-13-45"` | invalid, `output.type:created_at` |
| O11 | posts: a `categories` entry reduced to `{ "id": 4 }` | invalid, `output.missing_key:parent_id` |

#### Manifest contract (F45)

The binding manifests follow the same rule as block manifests:

| Artifact | Derived how | Checked by |
|---|---|---|
| TypeScript query and output schemas, and the request mapping | Interpreted at runtime from the JSON | Contract fixtures |
| TypeScript types for query and output | Generated `.ts` files, committed | CI freshness check |
| PHP projection | `Modules/Builder/binding-manifests.php`, generated by the same command `php artisan builder:sync-manifests` | Test compares it with the JSON |

The executable part stays in each runtime: the TypeScript provider makes the HTTP request, the
PHP resolver calls the gateway. What they share, the query schema, the output schema and the
request mapping, is always read from the canonical files. CI fails when either generated file
is stale.

#### Save-time validation

The PHP validator checks the provider name and the whole query, including the conditional rules,
against the provider manifest.

*Existence is checked for a new or changed binding only.* A binding is new or changed when its
slot held a different source, or none, in the layout as currently stored. For those, every
category id, brand id and post-category slug must exist in the store. An unchanged binding is
not checked, so a category that was deleted afterwards never blocks a save; the block shows its
empty state. This is the same principle as the media rule in §3.6. A binding copied inside one
store (apply a template, save a page as a template) was checked when it was saved and is not
checked again.

#### Resolution budget (storefront)

One pipeline in `@baxela/block-kit/server`:

1. Collect `(block id, slot, source)`.
2. Normalise and group identical sources.
3. Resolve each distinct source once: one HTTP request per distinct source, at most six in
   flight.
4. Hand each block its results by slot.

Each request is aborted after 2,000 ms and the whole document after 3,000 ms. Both are abort
signals passed to `fetch`, which `apiFetch` forwards whenever a signal is given
(`apps/storefront/lib/api/client.ts:108`). A request that is already in flight is therefore
cancelled, not merely ignored. Twelve distinct sources make at most two waves. Worst-case added
latency is 3 s. Resolution is wrapped in React `cache()`.

#### Editor endpoint budget (F44, F50, F60, F66, F69, F71, F75, F79, F82, F83)

`POST /api/v1/builder/admin/bindings/resolve` is a separate entry point, so it has its own
limits, enforced before any provider runs:

- Request body at most 64 KiB. `sources` holds 1–12 entries. `locale` must be an active store
  language.
- Sources are validated against the provider manifests (422 on failure), then normalised and
  de-duplicated, so identical sources cost one provider call.
- Sources are resolved one after another inside the request, each in a transaction of its own
  (F83). Each provider returns at most 24 items.
- Two time limits bound the work. Both are configuration:
  `builder.bindings.provider_timeout_ms` is 1,500 and `builder.bindings.deadline_ms` is 2,500.
  They bound the statements of the providers. They are not a limit on how long the request
  takes (F82, "What the 2,500 ms is, and what it is not").
- The clock starts when the endpoint's controller is entered, after authentication and the
  permission check.

```
controller:
  controllerEntry = now()
  try:
      return resolver.resolve(sources, locale, controllerEntry)
  finally:
      BindingBudgets::sweep()        // the request-boundary cleanup (F69): removes any budget
                                    // this request holds, whatever happened above it

resolver:
  deadline = controllerEntry + 2,500 ms
  for each source, in order:
      remaining = deadline − now()
      if remaining <= 0:  unavailable (deadline_exceeded);  continue

      providerStartedAt = now()
      providerDeadline  = min(providerStartedAt + 1,500 ms, deadline)
      try:
          items = DB::transaction(function () use (providerDeadline) {
              BindingBudgets::activate($connection, new Budget(providerDeadline))
              try {
                  return gateway.list…(query, locale)
              } finally {
                  BindingBudgets::deactivate($connection)     // every exit of the provider
              }
          })                                                // commit or rollback ends SET LOCAL
      catch QueryException with SQLSTATE 57014:  unavailable (provider_timeout);  continue
      catch BindingProviderTimeout:             unavailable (provider_timeout);  continue
      catch Throwable:                          report it;  unavailable (provider_error); continue

      if now() > providerDeadline:              unavailable (provider_timeout);  continue
      result = validate(items):  ready, empty or invalid
```

**The time still left reaches every statement (F60, F75).** `BindingBudgets::installOnce()`
registers one callback per connection object, and the framework runs it before each statement on
that connection (§1.40). This is all the callback does:

```
budget = BindingBudgets::activeFor($connection)       // one lookup, on the request
if budget is null:      return                        // nothing happens
if budget.installing:   return                        // re-entrancy guard (F71)
if $connection->transactionLevel() === 0:
                        throw LogicException           // a budget is valid only inside the
                                                    // provider's transaction

left = budget.deadline − now()
if left <= 0:        throw BindingProviderTimeout     // nothing is sent
if left − 25 < 1:    throw BindingProviderTimeout     // too little left for any statement

budget.installing = true
try:
    if PostgreSQL:
        SET LOCAL statement_timeout = 25                  // 1. the guard (F75)
        left = budget.deadline − now()                    // 2. measured after the guard
        if left − 25 < 1:  throw BindingProviderTimeout   //    the statement is never sent
        SET LOCAL statement_timeout = ceil(left) − 25     // 3. the limit. It runs under the
                                                         //    guard, so it is cancelled at 25 ms
finally:
    budget.installing = false

if now() >= budget.deadline:  throw BindingProviderTimeout
```

Each provider statement may therefore run only as long as the provider's own limit and the
request deadline still allow at the moment its limit is installed. A provider that makes ten
statements does not get ten timeouts.

| Question | Answer |
|---|---|
| One slow statement | Cancelled when it has used up what was left. |
| Several statements in a row | Each is limited to what is left when its limit is installed. The statement that crosses the limit is cancelled. Their total cannot exceed the budget. |
| A provider that waits between statements | The next statement is never sent: the callback throws first. |
| A statement that waits for a lock | Covered. The limit counts from the moment the statement reaches the server (§1.42). |
| Cancellation | PostgreSQL cancels the statement with SQLSTATE `57014`. The framework transaction rolls back and rethrows, and makes one attempt only (§1.41). The connection stays open. The source is `provider_timeout`. |
| Work after the provider's last statement | Converting at most 24 rows. Checked by the clock: a late result is discarded. |
| Cost | Two extra `SET LOCAL` round trips per provider statement. Measured on the develop stack: median 0.38 ms each, at most 2.9 ms each (§1.64). They happen only inside this endpoint's provider transactions. |
| Not interrupted | Pure PHP that never touches the database. None of the four providers does that. The rules below keep it so. |
| SQLite | Has no statement timeout. There the limit is soft: the callback stops the next statement and a late result is discarded, but one long statement runs to its end. |
| Beginning and ending each provider transaction | Not covered. Each transaction has three round trips that no limit covers: its `BEGIN`, its first guard and its commit or rollback. Up to 36 in a request (F83). Each is one round trip when the database answers, and nothing cuts them short when it does not (F82). |
| A guard that is slow to return | Not held to any deadline. Nothing bounds the first guard of a transaction. A later one is bounded by the duration installed for the statement before it, which PostgreSQL starts afresh. When a guard returns, the callback sends nothing unless 26 ms at least are left. Tests E20 and E21 |

**How `SET LOCAL` is issued without recursion (F71).**

- The callback sends each `SET LOCAL` through `$connection->statement()`. Each call goes through
  the framework's `run()` a second time, which invokes the callbacks again (§1.40).
- Each second run finds the same budget with `installing` set and returns at its second line. It
  issues nothing.
- The flag belongs to the budget of one provider call, not to the process. It is set before the
  first `SET LOCAL` and reset after the second, in a `finally` block, so a `SET LOCAL` that
  fails cannot leave it set for a later statement.
- The values are integers the callback computes from the clock. They are written as integer
  literals, so there is no binding and no input to inject.
- The transfer import's own callback (`TransferGuardRegistry`, §1.54) sees the `SET LOCAL`
  statements too. It is inert, because no import is active (last rule below).
- Result: exactly two `SET LOCAL` before each provider statement, in a fixed order, and none
  before a `SET LOCAL` itself. Test E4 counts the statements and E11 counts the runs of the
  callback.

**Installation cost and the exact guarantee (F71, F75).** Every provider statement is preceded
by two statements of the callback's own, and each is a round trip that no limit covers on its
own. Rev 8 computed the limit before the one round trip it made. With 300 ms left and a round
trip of 200 ms, it installed a limit of 275 ms when 100 ms remained, and the statement could run
175 ms past the deadline. Its 25 ms reserve was a hope, not a bound. Rev 9 orders the two round
trips so that no such case is left.

| Statement of the callback | What it does | What bounds it |
|---|---|---|
| 1. `SET LOCAL statement_timeout = 25` | Puts a 25 ms limit on the session, for the next statement. | Nothing above it for the first guard of a transaction, which starts with the session default. For a later guard of the same transaction, the duration installed for the statement before it, which PostgreSQL starts afresh. That is not the time the statement had left (F83). |
| 2. `SET LOCAL statement_timeout = N` | Installs the limit of the provider statement. | The 25 ms limit from statement 1. PostgreSQL cancels it if it takes longer. |

**The guarantee.** No provider statement starts after its provider's deadline. A provider
statement ends by that deadline plus 1 ms, unless more than 25 ms pass in the web request between
its last clock reading and its arrival at the database. It is a guarantee about provider
statements, not about the request as a whole (F82). The two `SET LOCAL` statements are not
provider statements, and no guarantee is made about how long a guard takes (F83).

**Why it holds.** The limit `N` is computed after round trip 1, so the time round trip 1 took is
already taken off. Round trip 2 runs under the 25 ms limit, so it is either quick or cancelled.
What remains outside is the time PHP spends between the clock reading and sending the statement,
after both round trips. In practice that is a few function calls.

**Three round trips in every provider transaction that no limit covers (F83).** The resolver
wraps every source in a transaction of its own: `DB::transaction` runs once per source that
reaches the database. So `BEGIN`, the first guard and the commit or rollback happen once per
transaction, not once per request. With twelve distinct sources there are twelve transactions
and 36 such round trips. Rev 10 wrote that three round trips reach the database and named
those of the last transaction. That read as one transaction per request, and it left out where
the time of the other transactions goes.

| Round trip | How many in a request | What bounds it |
|---|---|---|
| `BEGIN` | One per transaction, so at most 12 | Nothing (§1.72) |
| The first guard of a transaction | One per transaction, so at most 12 | Nothing. The transaction before has ended, and with it its `SET LOCAL`. This transaction starts with the session default (§1.74) |
| A later guard: before the second statement of a transaction and before each one after it | One per provider statement after the first | The duration installed for the statement before it, which PostgreSQL starts afresh for the guard (§1.74). That is not the time the statement had left, so this guard can run past the provider's deadline |
| The second `SET LOCAL` | One per provider statement | The 25 ms guard, which PostgreSQL enforces |
| A provider statement | As many as the provider makes | Its limit: the time left, less 25 ms |
| `COMMIT`, or the `ROLLBACK` after a failure | One per transaction, so at most 12 | Nothing that this plan sets (§1.73) |

Three rules follow. Tests E18 to E21 pin them.

- **A guard is held to no deadline.** The guarantee is about provider statements. When a guard
  returns, the callback measures the time left and sends nothing unless 26 ms at least are
  left. A late guard therefore costs time and nothing else: the statement it was for is not
  sent. E20 is a later guard that outlives the provider's deadline. E21 is a first guard that
  runs with no limit after a transaction that had one.
- **All of the 3S uncovered round trips are paid from the 2,500 ms, except at most two.** S is
  the number of sources that reach the database. A source is started only while time is left,
  so every transaction but the last one to reach the database has ended before the deadline.
  Its three round trips have taken time from the sources after it and nothing else. After the
  deadline the callback issues nothing. One round trip of that last transaction can be in
  flight when the deadline passes. When it returns, the transaction sends its rollback or its
  commit, and nothing else. E18 counts the round trips of twelve transactions. E19 shows, with
  twelve sources, where they end.
- **So the response leaves the endpoint by 2,500 ms plus two round trips.** The two are the one
  in flight at the deadline and the rollback or commit after it. The remainders named in the
  guarantee, authentication before the clock and the writing of the response come on top. This
  holds for any number of sources. It rests on two assumptions: that every round trip returns,
  and that the time PHP spends between two round trips is small, a few function calls.

What the uncovered round trips cost the providers is a separate matter. With S sources there
are 3S of them, at most 36. On the develop stack a round trip is 0.38 ms at the median and
2.9 ms at most (§1.64), so 36 take about 14 ms at the median and 104 ms at most. On a link
where a round trip takes 10 ms, they take 360 ms of the 2,500 ms, and the providers get the
rest. They are spent inside the 2,500 ms. They do not add to it.

**What the 2,500 ms is, and what it is not (F82).** Rev 9 called it an aggregate deadline and
wrote that the web layer ends a request whose database stops answering. The first is wider than
what the mechanism does, and the second is not true of this repository: nothing ends such a
request (§1.71). Rev 10 keeps the mechanism and states its guarantee exactly.
`builder.bindings.deadline_ms` is a **budget for the statements of the providers** in one
request. It is not a bound on the duration of the request. The name of the setting stays.

| Step of a request | In the budget? | What bounds its wait for the database |
|---|---|---|
| Authentication, the store check and the permission check | No. They run before the clock starts. | Nothing specific to this endpoint. They wait as those of any other endpoint wait. |
| Getting a database connection, or reconnecting a lost one | No. | None is configured. The pgsql connection has no connect timeout (`config/database.php:46–59`). |
| `BEGIN`, at the start of each provider transaction. One per source that reaches the database, at most 12 | No. It is sent before the budget is active, and the callback never sees it (§1.72). | Nothing. The session default, which is no limit (§1.34). |
| The first guard of a transaction. One per transaction, at most 12 | Yes, in part. Its time is taken off what the first statement gets. It is not cut short. | Nothing. A new transaction starts with the session default, because the one before has ended its `SET LOCAL` (F83). |
| A later guard of the same transaction | Yes, in part. Its time is taken off what the next statement gets. It is not cut short. | The duration installed for the statement before it, which PostgreSQL starts afresh. That is not the time the statement had left (F83). |
| The second `SET LOCAL` | Yes. | The 25 ms guard, which PostgreSQL enforces. |
| Every provider statement | Yes. | Its limit: the time left, less 25 ms. |
| `COMMIT`, or the `ROLLBACK` after a failure. One per transaction, at most 12 | No. The provider's `finally` has removed the budget, and the callback never sees either. The limit left by the last statement does not cancel the commit either (§1.73). | Nothing that this plan sets. |
| Converting at most 24 rows and validating the output | After the provider's last statement. | No database access. The clock is checked once more, and a late result is discarded. |
| Writing the response | After the last source. | No database access. |

**When the database answers.** Each provider transaction has three round trips that no limit
covers: its `BEGIN`, its first guard and its commit or rollback. With S sources there are 3S,
at most 36. All are paid from the 2,500 ms except at most two, which the last transaction that
reaches the database can leave until after the deadline. So the response leaves the endpoint
by 2,500 ms plus two round trips, plus the small remainders named in the guarantee, plus
authentication before the clock and the writing of the response after the last source. The
counting is written out before this subsection (F83). It assumes that the connection is
already open. If a lost connection has to be reopened, that wait comes on top. On the develop
stack a round trip is 0.38 ms at the median and 2.9 ms at most (§1.64). That is the "about
2.5 seconds" the plan claims. E2 and E19 assert it with the usual margin.

**When the database does not answer.** The request waits, and nothing ends it.

- Not the budget. It is spent on statements only. No limit covers a `BEGIN`, the first guard of
  a transaction, or a commit. A request with twelve sources has 36 such round trips, and a
  database that stops answering can hold any of them (F83).
- Not PHP. `max_execution_time` is 30 s, and it counts only the time the script itself runs. A
  wait for the database is not counted (§1.71).
- Not PHP-FPM. `request_terminate_timeout` is not set in either pool, and its default is off
  (§1.71).
- Not nginx. The embedded server and the outer proxy each wait 60 s for the layer behind them,
  their default. Then the client gets a 504. The worker is not released by that. It stays in
  the database call until the database answers or the connection is dropped, and PHP notices
  the closed client only when the script next writes its output (§1.71).
- The editor has stopped waiting before any of this. Its client gives up at 5,000 ms and shows
  the badge (§8.6).

So a database that stops answering holds every request that is waiting on it, from this
endpoint as from any other, for as long as it stays silent. Production has five workers
(§1.69). That is a failure of the whole API, and it belongs to the infrastructure. A hard limit
on the duration of a request is recorded in §14 as the owner's decision, with what it would
take. This plan does not build it, and does not claim 2,500 ms for that case.

**Cost.** Two round trips per provider statement instead of one. On the develop stack that is
about 0.8 ms per statement at the median and at most 5.8 ms (§1.64). A provider with twenty
statements spends about 15 ms of its 1,500 ms on them. A transaction adds three round trips
that no limit covers: its `BEGIN`, its first guard and its commit (F83).

**Where the budget lives (F69).** Rev 7 kept the budget in a registry keyed by connection, and
cleared it in `finally`. A request in which `finally` does not run would have left it there.
Since rev 8 it lives on the request.

| Item | Rule |
|---|---|
| Storage | On the request object, in its attribute bag, under one key. A budget is never held in a static map, a registry or the connection. |
| `activate()` | Requires a bound HTTP request. It refuses with `LogicException` when the request already holds a budget, so two providers are never active at once. |
| `activeFor($connection)` | Returns the budget only when a request is bound, it holds the attribute, and the attribute names this connection object. Otherwise it returns null. |
| `deactivate()` | Removes the attribute. It runs in the provider's `finally` block. |
| `sweep()` | Removes the attribute whatever else is true. It runs in the controller's own `finally` block, so it depends neither on the resolver nor on a terminating middleware, which a server may not run. |
| Hard lifetime | A budget is ignored once its deadline plus 10 seconds has passed, and is removed on sight. This is a second guard, behind the first. |
| Process-wide state | Only the set of connections whose callback is registered. It holds no budget, no deadline and no request. |
| Lifetime of the callback | Registered once per connection object, by `installOnce()`. It follows the pattern the import already uses for its ownership hook, `TransferGuardRegistry::installGuardOnce()` (§1.54). The framework offers no way to remove such a callback (§1.40), so it stays for the life of the connection and does nothing without a budget. |
| How the limit is reset | By PostgreSQL. `SET LOCAL` lasts until the end of its transaction, on commit and on rollback alike. The plan issues no reset of its own, so there is no reset that could be forgotten. |
| The application server | PHP-FPM, so a connection lives for one request (§1.7). Nothing in the design depends on that. Under a persistent worker the connection and its registered callback would outlive the request, and every rule in this table still holds. |

**Why a fatal or aborted request cannot leave a budget behind (F69, F79).** Three things are
easy to confuse here.

1. **PHP request state is reset when the request ends.** That holds on every server, and it does
   not depend on the process ending. A budget lives in the attribute bag of one request object,
   which is request memory. The next request starts with none of it.
2. **The process may well stay alive.** A PHP-FPM worker normally finishes the request, after a
   fatal error or an `exit()` alike, and then handles the next one. The plan does not depend on
   a worker being replaced. It depends on the first point.
3. **The request's database connection is closed with the request**, because the connection is
   not persistent (§1.44). That is what ends a transaction left open, and its `SET LOCAL`.

So a budget exists in exactly one place, and the next request cannot reach it, whatever became
of the process. The two `finally` blocks are the first line of cleanup. The storage on the
request is what holds when they do not run.

**Every exit path (F66, F69).**

| Exit path | The statement limit | The budget | The next statement on this connection |
|---|---|---|---|
| The provider returns normally | Does not cover the commit (§1.73). Ends with the commit. | Removed by the provider's `finally`. | Runs with the session's own default. |
| A statement is cancelled, `57014` | Expires with the rollback. | Removed by the provider's `finally`. | The same. The connection stays open. |
| The provider throws another exception | Expires with the rollback. | Removed by the provider's `finally`. | The same. |
| The callback throws before a statement is sent | Nothing was set for that statement. | Removed by the provider's `finally`. | The same. |
| The deadline passes between two sources | No transaction is open. | None is active. | The same. |
| The resolver throws after a provider | A transaction still open is rolled back by the framework. | Removed by the controller's `sweep()`. | The same. |
| The client disconnects | PHP notices a disconnected client when the script writes its output. That is after the controller has returned. | Removed by `sweep()`, which has already run. | The same. |
| A fatal error inside the provider | `finally` does not run. The open transaction is rolled back when the connection closes. | `finally` does not run. The budget was on the request object, which is released when the request ends. Nothing process-wide holds it. | Under PHP-FPM a new connection. The worker can be reused. Tests W4 and H3. |
| `exit()` inside the provider | The same. | The same. | The same. Tests W5 and H4. |

**What the tests of this show, and what they do not (F79).** Tests W1 to W3 send several requests
through one process. They are defensive. They show the cleanup when `finally` runs. Tests W4 and
W5 run a child process of the test runner, which dies as a command-line process does. They show
what a dead request leaves in the database, which is nothing. They are not a test of PHP-FPM.
Tests H1 to H6 are. They send a request that dies and then normal requests through one real
php-fpm worker, and check that the same worker handled all of them.

**Rules that make it hold:**

- A provider may only call its gateway method. It makes no HTTP call to another service.
- A gateway runs every query inside the resolver's transaction and returns plain arrays. Models
  do not leave it. A test asserts that no provider query runs outside the bounded transaction.
- A gateway does no long computation. A test with a stub provider that waits in PHP proves the
  callback throws before the next statement.
- The import's own hook is never active at the same time. Imports run on the data endpoints and
  never call the binding resolver.

**What the budget guarantees, stated exactly (F60, F71, F75, F82, F83):**

- No provider statement starts after its provider's deadline.
- No provider statement runs past that deadline by more than 1 ms, unless more than 25 ms pass
  in the web request between its last clock reading and its arrival at the database.
- A guard is not a provider statement. Nothing bounds the first guard of a transaction. A later
  guard is bounded by the duration installed for the statement before it, which PostgreSQL
  starts afresh. When a guard returns, the callback sends nothing unless 26 ms at least are
  left.
- The 2,500 ms is the time the providers of one request may spend on their statements. It is
  not a limit on how long the request takes.
- Each provider transaction has three round trips that no limit covers: its `BEGIN`, its first
  guard and its commit or rollback. With S sources that reach the database there are 3S, at
  most 36.
- When the database answers, all of them are paid from the 2,500 ms except at most two, which
  the last transaction that reaches the database can leave until after the deadline. So the
  response leaves the endpoint by 2,500 ms plus two round trips at most, for any number of
  sources: the one in flight when the deadline passes and the rollback or commit after it. The
  remainders named in the guarantee, authentication before the clock and the writing of the
  response come on top. The plan claims "about 2.5 seconds", not exactly 2.5.
- When the database stops answering, the request waits as every other request of the API waits,
  and nothing ends it (§1.71). The plan does not claim 2,500 ms for that case, and it does not
  claim that the request ends.
- It is no limit on how long a request can wait for a guard to be answered, and no limit on
  pure PHP execution.

**Why not the other two mechanisms:**

- `statement_timeout` set once per provider, as rev 5 had it, limits each statement separately
  (§1.42), so ten statements could take ten times the budget.
- `transaction_timeout` bounds a whole transaction in one setting, but when it fires it
  terminates the database session (§1.42), which would drop the connection of a live web
  request.

- Response: `{ results: [{ source, status, items, reason }] }`, with the same four statuses as the
  storefront.
- Rate limit: 60 requests per minute per user. Permission: `builder.admin.bindings.resolve`.
- The tests of this section are E1 to E21, N1 to N6, W1 to W9 and H1 to H6 in §12. E15 to E17
  are the tests of F82 and E18 to E21 those of F83.

#### Failure isolation

A dynamic block is never a critical dependency of the page.

| Situation | Storefront | Editor canvas and preview |
|---|---|---|
| Valid data | Render | Render |
| No matching records | Empty state | Empty state |
| A referenced entity was deleted | Render the remaining items | Render the remaining items |
| Provider timeout or unavailable | Block fallback, one warning per document | Badge with the reason |
| Response fails the output contract | Block fallback, warning | Badge "Data shape invalid" |
| Invalid binding | Skip block, warning | Badge "Binding invalid" |
| Unknown block type | Skip block, warning | Unsupported placeholder |

The badge shows the reason code: `provider_timeout`, `deadline_exceeded` or `provider_error`.

#### Diagnostics

The storefront emits one structured warning per document through a reporter the host injects
(`reportBindingFailure`). It is logged and sent to Sentry at warning level. It contains the page
id, block type, provider id, status and a reason code. It never contains merchant content, query
values, URLs or response bodies.

#### Tenant isolation

Storefront providers call public endpoints with the store's host in `X-Tenant-Host`; the
backend's tenant scope does the filtering.

#### Editor canvas and preview (D9)

Both get data from `POST /api/v1/builder/admin/bindings/resolve`. The store comes from
`X-Tenant-Id` under the backend's membership check (`AuthorizeTenantAccess`), so it works for a
store without a verified domain (§1.27) and the builder forwards no host. The backend's
`BindingResolver` validates the sources against the provider manifests and calls the public
actions of the owning modules through four narrow gateway methods (§6), with the editor's locale
as `Accept-Language`. Each provider therefore exists twice: once in TypeScript for the
storefront and once in PHP for the editor. The PHP side produces the wire types of this section.
Fixtures give each provider's exact request for a source, and both are tested against them
(§12).

### 3.5 Validation

This is the complete validation contract of a layout.

- TypeScript validates with zod schemas interpreted from the JSON manifests.
- PHP validates with `Modules\Builder\app\Layout\DocumentValidator`, driven by the PHP
  projection of the same manifests.
- The same fixture files in `contracts/fixtures/` run through both validators. Both must reach
  the same verdict and, for an invalid fixture, the same error code.
- The parity rules of §3.4 apply to documents too: both validators read JSON text, with objects
  kept distinct from arrays.

Every write passes through the PHP validator inside the layout gateway. Failures return 422
with one error per finding.

**Document rules.**

| Rule | Error code |
|---|---|
| `version` is 1 | `layout.version` |
| The request body is JSON and its top level is an object | `request.malformed_json` |
| `layout` is present and is an object | `layout.type` |
| `blocks` is an array of at most 300 objects, and the document has no other key | `layout.blocks` |
| The document is at most 1 MiB of JSON | `layout.too_large` |
| A block has exactly `id`, `type`, `schemaVersion` and `props` | `layout.block_shape` |
| `id` is 1 to 64 characters matching `^[A-Za-z0-9_-]+$` | `layout.block_id` |
| `id` appears once in the document | `layout.duplicate_block_id:<id>` |
| `type` matches `^[a-z0-9][a-z0-9-]*$` and is a known first-party block | `layout.block_type`, or `layout.unknown_block_type:<type>` |
| `type` carries a `vendor/` prefix | `layout.third_party_type:<type>` |
| `schemaVersion` is an integer of 1 or more that the block declares | `layout.unknown_schema:<type>@<n>` |
| `props` is an object of at most 64 KiB | `layout.props` |
| `props` contains none of `id`, `puck`, `editMode`, `children` | `layout.reserved_key:<key>` |
| At most 50 bound slots, 12 distinct binding sources and 100 media references | `layout.too_many_slots`, `layout.too_many_sources`, `layout.too_many_media` |

A block is validated against the fields of its own `schemaVersion`.

**Props semantics.** The same for every block, and the same in both validators.

| Case | Verdict | Error code |
|---|---|---|
| A declared field is absent | Valid. A field with `required: true` may not be absent. When the manifest has a `default`, the renderer reads it. Otherwise the block sees the field as absent. The stored document is not rewritten. | `props.missing_field:<name>` |
| A declared field is `null` | The same as absent | `props.missing_field:<name>` |
| An undeclared field is present | Invalid | `props.unknown_field:<name>` |
| A value has the wrong JSON type | Invalid | `props.type:<name>` |
| A value breaks a rule of its kind | Invalid | `props.rule:<name>` |

**Field kinds.** A manifest declares one of twelve kinds for each field. Each kind accepts one
JSON type.

| Kind | JSON type | Rules |
|---|---|---|
| `text` | string | 1 to `maxLength` code points, 500 by default. No line break and no control character. Leading and trailing whitespace is kept as typed. |
| `textarea` | string | Up to `maxLength` code points, 5,000 by default. Tab and line break are the only control characters allowed. |
| `richtext` | string | HTML inside the rich-text contract (table below), up to 50,000 code points. |
| `number` | number | Finite, and at most 2^53 − 1 in absolute value. Within `min` and `max` when the manifest gives them. Integral when the manifest says `integer`. |
| `boolean` | boolean | |
| `select` | string | One of the manifest's `options`. |
| `radio` | string | One of the manifest's `options`. |
| `color` | string | `^#[0-9a-f]{6}$` |
| `link` | string | The link rules below, up to 2,048 code points. |
| `image` | object | Exactly `media_id` and `alt`. `media_id` is an integer of 1 or more. `alt` is a string of up to 500 code points. |
| `array` | array | Between `minItems` (0) and `maxItems` (50). Each item is validated by the kind named in `items`. |
| `object` | object | Exactly the fields declared in `fields`, each validated by its own kind. The props semantics apply to these fields too. |

An empty string is not a valid `text`. An optional field that the merchant leaves empty is
omitted.

**Binding declarations.** A bound slot is declared in `props`.

| Rule | Error code |
|---|---|
| A bound slot is an object with exactly `provider` and `query` | `binding.shape:<slot>` |
| `provider` is one of the providers the block manifest allows for that slot | `binding.provider:<slot>` |
| `query` follows the query rules of §3.4 | The error codes of §3.4, unchanged |

**Rich text.** The allow-list lives in one canonical file, `contracts/rich-text.json`, and is
written out in §3.7. The PHP validator parses each `richtext` value with `DOMDocument` and
rejects the save with 422 when it finds any of these. It does not clean: what is stored is what
the merchant saved, so the merchant is told at once when pasted content carries something the
storefront would strip.

| Finding | Error code |
|---|---|
| An element outside the tag list | `richtext.tag:<tag>` |
| An attribute not allowed on that element | `richtext.attribute:<name>` |
| `href` outside the link rules | `richtext.link` |
| `style` with anything but one `text-align` declaration from the list | `richtext.style` |
| `target` other than `_blank` | `richtext.attribute:target` |
| `rel` with a token outside the list | `richtext.attribute:rel` |
| A comment, a CDATA section or a processing instruction | `richtext.comment` |
| More than 50,000 code points | `richtext.too_long` |
| HTML that `DOMDocument` cannot parse | `richtext.unparsable` |

No backend allow-list exists today (§1.48). This one is new, and `ext-dom` is added to
`composer.json`.

**Link rules.** A `link` field, and the `href` of a rich-text link, accept exactly two forms:

- A root-relative path: it starts with exactly one `/`, and the second character is neither `/`
  nor `\`.
- An absolute URL that starts with `https://` and has a host.

Rejected in both cases: `http:`, protocol-relative URLs such as `//example.com`, a backslash
anywhere, `javascript:`, `data:`, every other scheme, and any whitespace or control character.
The maximum length is 2048. Query strings and fragments are allowed.

**Media references.** The validator checks the shape of an `image` field only: exactly
`media_id` and `alt`, with the types above.

**What the validator does not check.** It does not check that anything exists. Whether a medium
or a bound entity exists is decided separately: media by the reference-change rule (§3.6), bound
entities for new or changed bindings (§3.4). That separation is what keeps a layout with a
dangling reference saveable.

**Document parity fixtures.** `contracts/fixtures/documents/cases.json`:

| ID | Document | Verdict |
|---|---|---|
| V1 | The example of §3.1 | valid |
| V2 | 301 blocks | invalid, `layout.blocks` |
| V3 | A block with `puck: {}` inside `props` | invalid, `layout.reserved_key:puck` |
| V4 | Two blocks with the same `id` | invalid, `layout.duplicate_block_id:c1a94f2e` |
| V5 | A block of type `Vendor/Card` | invalid, `layout.third_party_type:Vendor/Card` |
| V6 | A `hero` with `schemaVersion` 2 | invalid, `layout.unknown_schema:hero@2` |
| V7 | A block id of 65 characters | invalid, `layout.block_id` |
| V8 | `blocks` is an object, not an array | invalid, `layout.blocks` |
| V9 | `hero` without `heading` | invalid, `props.missing_field:heading` |
| V10 | `hero` with `heading: null` | invalid, `props.missing_field:heading` |
| V11 | `hero` with `align: "middle"` | invalid, `props.rule:align` |
| V12 | `hero` with `align: 3` | invalid, `props.type:align` |
| V13 | `hero` with a field `foo` | invalid, `props.unknown_field:foo` |
| V14 | `image` with `media_id: 0` | invalid, `props.rule:media_id` |
| V15 | `image` with an extra key `url` | invalid, `props.unknown_field:image.url` |
| V16 | `ctaHref: "//example.com"` | invalid, `props.rule:ctaHref` |
| V17 | `product-grid` with `columns: 4.5`, declared `integer` | invalid, `props.rule:columns` |
| V18 | A bound slot with an extra key `url` | invalid, `binding.shape:products` |
| V19 | A bound slot whose provider the block does not declare | invalid, `binding.provider:products` |
| V20 | A binding with the query of P5 | invalid, `query.rule:category_id` |
| V21 | The rich text of R10 | invalid, `richtext.attribute:onclick` |
| V22 | `image: null` on an optional field | valid |
| V23 | `identity-probe` with `tags: []` | valid |
| V24 | `identity-probe` with `box: {}` | valid |
| V25 | `identity-probe` with `items: [{}, {}]` | valid |
| V26 | `identity-probe` with `matrix: [[], ["a"]]` | valid |
| V27 | `identity-probe` with `tags: {}` | invalid, `props.type:tags` |
| V28 | `identity-probe` with `box: []` | invalid, `props.type:box` |
| V29 | `identity-probe` with `ratio: 9007199254740992` | invalid, `props.rule:ratio` |

V23 to V29 use the test-only manifest described in §12 (F70). V27 and V28 are the two
verdicts that associative decoding gets wrong, because it sees one value where JSON has two,
an empty object and an empty array. V29 is the smallest number that JavaScript cannot hold as
an integer (F74).

### 3.6 Media

- An image field stores `{ "media_id": 123, "alt": "…" }`. URLs are resolved at read time
  through `MediaGatewayInterface::getVariantsByIds()`.
- **Extraction is manifest-driven.** `LayoutMediaReferences::extract()` walks only fields of
  kind `image`, including inside `array` and `object` fields. A property named `media_id`
  elsewhere is not a reference. `LayoutGateway::mediaReferences(owner)` returns every reference
  of an owner's layouts.

#### Four states, and the lock each one gets (F49, F72)

One definition is used everywhere in this plan. Rev 7 had three states and called every active
medium locked. That was wrong for staging and legacy media, because the existing lock helper
takes no lock for them (§1.11). There are now four states, and each one names its lock.

| State | Meaning | Lock of a layout operation |
|---|---|---|
| Generation-backed | The media row exists in the current store. Its path is a standard object key, and the generation row for that path exists and is not retired. | The generation row, `FOR UPDATE`, through the unchanged `MediaReferenceLocks::forIds()`. |
| Row-backed | The media row exists in the current store and there is no retired generation for its path. And either the path is not a standard object key, which is a staging or a legacy row (§1.60), or the path is a standard key with no generation row. | The media row itself, `FOR UPDATE`, through the new `withReferenceRowLock()`. |
| Retired | The row exists in the current store and the generation for its path is retired. | None. |
| Missing | There is no row in the current store. A row that belongs to another store is missing from this store's point of view. | None. |

**Active** means generation-backed or row-backed. Every active reference is protected by a real
lock, and no other reference is described as locked. Retired and missing media have nothing
left to protect ("Why skipping does not weaken locking", below).

#### Two new methods on existing contracts (F49, F72)

```php
// Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface.php
/**
 * @param  list<int|string>  $mediaIds
 * @return array<int, 'generation'|'row'>   media id => the lock that protects it.
 *                                          An id that is not active is absent.
 */
public function mediaLockKinds(array $mediaIds): array;

// Modules\Core\Contracts\Gateways\Media\MediaReferenceLockInterface.php
/**
 * Locks the media row FOR UPDATE inside the caller's transaction, then runs $work($dto).
 * Requires an open transaction. Throws ModelNotFoundException when the row is gone.
 */
public function withReferenceRowLock(int|string $mediaId, callable $work): mixed;
```

- `mediaLockKinds()` takes no lock and needs no transaction. The Media module implements it with
  one tenant-scoped read of the media table joined to the generation table on
  `path = object_key`. `generation` requires a standard key and a generation row that is not
  retired. `row` covers every other existing row, except one whose generation is retired. It
  replaces the `activeMediaIds()` of rev 7, because the rule now needs to know which lock
  protects each medium. `activeMediaIds()` is not built.
- `withReferenceRowLock()` is implemented in Media on the pattern of `withGenerationLock()`:
  a transaction, `Media::query()->lockForUpdate()->findOrFail($id)`, the same Core DTO, then the
  work. The transaction is a savepoint when the caller already has one. When the row is gone, the
  lock waits for the transaction that is removing it, finds nothing and throws.
- `forIds()` and `withGenerationLock()` are unchanged. No existing caller changes.

#### Reference-change rule (F39, F49, F72)

The existing helper is strict (§1.11), so it is never given a missing, a retired or a row-backed
id. A new method beside it is used by layout operations only:

```
MediaReferenceLocks::forReferenceChange(gateway, oldIds, newIds, work)
  introduced = newIds − oldIds
  kinds      = gateway->mediaLockKinds(oldIds ∪ newIds)
  if any introduced id is absent from kinds → 422 builder.layout.media_missing

  generationIds = the ids with kind "generation", sorted ascending
  rowIds        = the ids with kind "row",        sorted ascending

  MediaReferenceLocks::forIds(gateway, generationIds, fn () =>       // the unchanged strict helper
      foreach rowIds as id, ascending:                              // each one
          gateway->withReferenceRowLock(id, …)
      work())
```

Generation rows come first and media rows after, in one call per operation. Point 7 of "Lock
order and transaction boundaries" gives the reason for the order. A `ModelNotFoundException`
from `withReferenceRowLock()` is reported like the helper's own exceptions: 422
`builder.layout.media_missing`.

#### Media-lock matrix (F62, F72)

`oldIds` is what the operation's layouts and thumbnail hold before it. `newIds` is what they
hold after it. The rule above is one function, so the behaviour of each kind of reference is the
same in every operation.

| Kind of reference | Where it is | State read | Lock | Effect on the operation |
|---|---|---|---|---|
| Unchanged, generation-backed | `oldIds` and `newIds` | generation-backed | Generation row | None |
| Unchanged, row-backed | `oldIds` and `newIds` | row-backed | Media row | None |
| Unchanged, retired or missing | `oldIds` and `newIds` | not active | None. There is nothing to lock | None. The id stays in the document and no image is shown |
| Removed, active | `oldIds` only | generation-backed or row-backed | The lock of its state | None |
| Removed, retired or missing | `oldIds` only | not active | None | None |
| Introduced, generation-backed | `newIds` only | generation-backed | Generation row | None. The reference is saved |
| Introduced, row-backed | `newIds` only | row-backed | Media row | None. The reference is saved |
| Introduced, missing, retired, or another store's | `newIds` only | not active | None | Fails with 422 `builder.layout.media_missing` |
| Replaced | One reference removed, one introduced | Each on its own | The removed one's lock if it is active, the introduced one's lock if it is active | Fails only when the introduced one is not active |
| Copied from a same-store source | In the source's references, and therefore in `oldIds` | As unchanged | The lock of each active one | A dangling image in the source does not block the copy |

What each operation puts into the two sets, and the only thing that can block it:

| Operation | `oldIds` | `newIds` | Blocks the operation |
|---|---|---|---|
| Save a page layout | references of the current layout | references of the new layout | an introduced medium that is not active |
| Apply a template to a page | references of the current page layout and of the template layout | references of the new layout | nothing new: every reference of the template counts as old |
| Delete a page | references of every language's layout | none | nothing |
| Remove languages from a page | references of the removed languages' layouts, and the current featured image | the new featured image | a new featured image that is not active |
| Create a template | none | references of the layout, and the thumbnail | any medium that is not active |
| Update a template | references of the current layout, and the current thumbnail | references of the new layout, and the new thumbnail | an introduced medium that is not active |
| Delete a template | references of the layout, and the thumbnail | none | nothing |
| Save a page as a template | references of the page layout | references of the new layout, and the thumbnail | a thumbnail that is not active. The layout's references count as old |
| Import pages or templates | references of the existing destination layout, or none on create | references of the resolved layout, and the resolved thumbnail | a resolved medium that is not active; it is nulled beforehand (§7.4) |

In a copy, the ids carried over from the same-store source count as old, so a dangling image in
a template does not stop a merchant from applying it.

The import row of that table exists only once Step A4 is built. Until then no import
calls `forReferenceChange`.

#### What row-backed means for a merchant

- A staging medium is accepted as a new reference. Every other reference holder in the
  repository accepts it the same way: product and post images go through the same
  `withGenerationLock()`. The upload has committed, so the editor knows the id.
- Until the publication processor publishes the row, its URL may not resolve. That is the Media
  module's behaviour today for every reference, and this plan does not change it.
- A legacy medium is one whose path was written before object keys existed, or by a factory in a
  test. It is treated the same way.
- Refusing such media would make the editor reject an image the media library has just offered,
  at random, right after an upload whose publication was deferred.

#### Concurrent deletion (F62, F72)

Generation-backed media meet a deletion on the generation row:

| Situation | What happens |
|---|---|
| The deletion has committed before the state read | The medium reads as missing. It is not locked. The operation succeeds. If the document still names the medium, the id is dangling. |
| The deletion is in flight at the state read | The operation waits on the generation row until the deletion commits. The lock helper then finds a retired generation or a missing row and throws. The operation fails with 422 `builder.layout.media_missing`. A retry succeeds, because the medium now reads as missing or retired. Nothing was written. |
| The operation takes the generation lock first | The deletion waits until the operation commits. It then retires and deletes the medium. It does not look at layouts (§1.10). The operation succeeds, and the saved document names a deleted medium, so no image is shown. Blocking the deletion of images in use is deferred (§14). |
| Another medium shares the same object | The deletion removes only that row and leaves the generation as it is. For this rule the medium is then missing, as in the first row. |

Row-backed media have no generation row, and their deletion takes no generation lock (§1.61).
The operation and the deletion meet on the **media row** instead:

| Situation | What happens |
|---|---|
| The deletion has committed before the state read | The medium reads as missing. Nothing is locked. An old reference stays in the document. An introduced one gives 422. |
| The deletion is in flight at the state read | The operation's `SELECT … FOR UPDATE` waits for the media row until the deletion commits. It then finds no row and throws. The operation fails with 422 `builder.layout.media_missing`. A retry succeeds. Nothing was written. |
| The operation locks the media row first | The deletion's `DELETE` waits for the commit. It then deletes the medium and its outbox row. The operation succeeds, and the saved document names a deleted medium, so no image is shown. |

A publication sets `path` to the final key, so it meets the operation on the same media row
(§1.61). Whichever commits first, the reference stays valid: it names the media id, and the media
row keeps its id through a publication.

#### Lock order and transaction boundaries (F62, F72)

1. One transaction per operation, opened by the action that runs it (§5.2).
2. Inside the transaction, in this order:
   1. The owner rows, `FOR UPDATE`: templates before pages, ascending id.
   2. The media generation rows, ascending media id.
   3. The media rows of row-backed media, ascending id. Both in one call to `forReferenceChange`.
   4. The document rows, written by `LayoutGateway::save`.
3. The state read is a plain read inside the transaction, after the owner lock and the revision
   check and before any media lock. It takes no lock, so it adds nothing to the order.
4. The state read is not the last word. Each lock checks its medium again under its own lock.
   `forIds()` reads the media row, locks the generation row and checks its status (§1.11).
   `withReferenceRowLock()` locks the media row and fails when it is gone. A medium that became
   inactive after the state read makes the lock helper throw.
5. Locks last until the outermost commit or rollback. The nested transactions of the two lock
   helpers are savepoints and do not release them (§1.11).
6. The deletion of a generation-backed medium is one transaction: generation row locked, retired,
   media row deleted. The deletion of a row-backed medium is one transaction without a generation
   lock: media row deleted (§1.61). The file is moved only after commit.
7. **Why generation rows come before media rows.** When the Media module locks a generation
   row, it does so before it touches a media row, in deletion and in publication alike (§1.61).
   A layout operation keeps the same order: all generation locks, then all media row locks, each
   in ascending id. A Media writer deals with one medium. It holds at most one media row, and
   after that row it touches only outbox rows, which no layout operation takes. A layout
   operation that holds a media row wants only a media row with a higher id, or a document row.
   So when the two want the same media row, the writer holds nothing the operation still needs.
   The deletion of a row-backed medium holds only its intent row at that point. The publication
   holds the generation row of the final key and its outbox row. If the operation were waiting
   for that generation row, it would still be in its generation phase and would hold no media
   row. The two can wait for each other in one direction only, and there is no deadlock between
   them.
8. **A medium that changes state during the operation.** A staging medium can be published, and
   so become generation-backed, between the state read and its lock. The operation still locks
   its media row. That is what a later deletion needs for its `DELETE`, and what the publication
   needs for its `UPDATE`. The operation never takes a generation row after a media row.

Inside the Media module, deletion and publication of one staging medium take the media row and
the outbox row in opposite orders. PostgreSQL detects such a deadlock and ends one of the two.
That is existing behaviour. No layout operation takes an outbox row, so it is outside this plan.

#### Why skipping does not weaken locking (F62)

- Locking is decided per reference, from `mediaLockKinds(oldIds ∪ newIds)`. A missing or retired
  id in either set never removes an active id from the lock set.
- A skipped reference has no live generation left to protect. Retirement is final, and a deleted
  row is not re-created under its id. A new upload of the same file is a new medium with a new
  id.
- A medium that is missing at the state read cannot appear during the operation. The editor
  learns a medium's id only after its upload has committed, and the read sees committed rows.
- If a medium is deleted or retired between the state read and its lock, the lock helper throws
  and the operation fails with 422 `builder.layout.media_missing`. A retry then succeeds when
  the reference was an old one, because it is classified as missing or retired and skipped.

#### Remaining rules

- The `alt` text of an image field is kept when its medium is gone.
- Rev 4 said that a retired reference makes `forIds()` throw, and also that a layout containing
  one can be saved. Both cannot hold. The first statement was withdrawn in rev 5. The second is
  the rule, and §12 tests it.
- Rev 7 said a staging or a legacy reference is locked. It was not. Rev 8 adds the media row
  lock for it (F72), and tests X6 to X14.

**One change to existing behaviour.** `UpdatePageAction` today locks the featured image with the
strict helper, so a page whose featured image was deleted cannot be saved. Under the table it
uses the reference-change rule together with the layout references, in one sorted lock set.
Splitting the locks into two calls could deadlock against any operation that takes the union.
The side effect is that such a page becomes saveable.

- Media ids are never checked for existence by the validator (§3.5). The reference-change rule
  is the only place that decides.
- A template's thumbnail is resolved at read time into `{ url, variants }` or null. A missing or
  retired thumbnail gives null, and the editor shows a placeholder.
- The block SDK does not know the media module; the host injects an "open media picker"
  capability (§3.7).

### 3.7 Block interface

A block is an isomorphic function with three explicit inputs. It never calls hooks, is never
`async`, and never calls `headers()`, `cookies()` or `fetch`.

```ts
// @baxela/block-kit
export interface BlockContext {
  locale: string;                         // "fa"
  dir: "ltr" | "rtl";
  isEditing: boolean;                     // true only inside the editor canvas
  baseCurrency: string;                   // ISO code of the currency provider prices are in
  displayCurrency: string;                // ISO code of the currency formatMoney() formats in
  storeName: string;
  href: (path: string) => string;         // locale-aware
  formatMoney: (baseAmount: string | null) => string | null;
}

export interface SlotResult<T> {
  status: "ready" | "empty" | "unavailable" | "invalid";
  items: T[];
}

export type Block<P, Slots> = (input: {
  props: P;
  data: { [K in keyof Slots]?: SlotResult<Slots[K]> | null };
  ctx: BlockContext;
}) => ReactNode;
```

**Server block: data arrives as a prop.**

```tsx
// packages/blocks/src/product-grid/index.tsx — no "use client"
export const ProductGrid: Block<ProductGridProps, { products: ProductSummary }> =
  ({ props, data, ctx }) => {
    const slot = data.products;
    if (!slot || slot.status === "unavailable" || slot.status === "invalid") return <Fallback />;
    if (slot.status === "empty" || slot.items.length === 0) return <EmptyState />;
    return (
      <ul className={props.columns === 4 ? "grid grid-cols-4 gap-6" : "grid grid-cols-3 gap-6"}>
        {slot.items.map((product) => (
          <li key={product.id}>
            <a href={ctx.href(`/products/${product.slug}`)}>
              {product.image_url && <img src={product.image_url} alt="" />}
              <span>{product.title}</span>
              <span>{ctx.formatMoney(product.price)}</span>
            </a>
          </li>
        ))}
      </ul>
    );
  };
```

**Interactive leaf: a Client Component with serialisable props only.**

```tsx
// packages/blocks/src/newsletter/index.tsx — no "use client"
export const Newsletter: Block<NewsletterProps> = ({ props, ctx }) => (
  <section dir={ctx.dir}>
    <h2>{props.heading}</h2>
    <NewsletterForm locale={ctx.locale} />
  </section>
);

// packages/blocks/src/newsletter/newsletter-form.tsx
"use client";
export function NewsletterForm({ locale }: { locale: string }) {
  const { submitNewsletter } = useBlockCapabilities();   // client-only context
  // form state and submit
}
```

Rules:

- `ctx` is built in the server tree of the storefront, and in the browser in the editor. Its
  functions are never passed to a Client Component.
- Client leaves receive only what they need and may read the host's capabilities context.
- Blocks cannot read auth state, touch the cart, call endpoints, or submit forms except through
  a host capability.
- A block has one implementation. The storefront's `BlockRenderer` and the builder's Puck adapter
  both call it with the same three inputs.

#### Money contract (F53, F63, F67)

| Item | Rule |
|---|---|
| Source-currency semantics | Provider prices are decimal strings in the store's base currency: the currency row marked default when the request is handled. `price` is what the customer pays, and `compare_price` is the price before the promotion while one is live (§1.45). |
| Exchange-rate source | The store's active currency rows, which the storefront reads once per request through `GET /api/v1/core/public/currencies`. Each row carries `exchange_rate`: how much of that currency one unit of the base currency buys, as an 8-digit decimal string. The base row carries `1.00000000`. The rows are written by the existing rate synchronisation, which refuses missing, malformed, zero and overflowing rates (§1.46). |
| Selection | The display currency is the visitor's choice: the cookie, then the locale's default, then the store default (`lib/display-currency.ts`). |
| A usable rate | A string matching `^\d+(\.\d{1,8})?$` that is not zero. Anything else is not usable: absent, `null`, a number, exponent notation, a sign, more than eight fraction digits, or zero. |
| Decimal parsing | `formatMoney` accepts only a decimal string with one or two fraction digits and no sign, and returns `null` for anything else, including `null`. The amount is parsed into integer minor units at two decimals, straight from its digits, with no float arithmetic. |
| Source precision | Two fraction digits, which is the wire format. The decimal places of the base currency are not an input of the conversion. |
| Conversion | In integer arithmetic, and only with a usable rate. `rateMinor` is the rate as an 8-digit integer. `displayMinor = baseMinor × rateMinor × 10^d ÷ 10^10`, with `d` the decimal places of the display currency. |
| Rounding order | One rounding only: half-up, on the final display minor unit. There is no intermediate rounding. This is the rule of the backend's `Money::convert()` (§1.46). |
| Formatting | The display minor units are shown with exactly the decimal places of the currency the formatter is given, which is the precision the conversion already rounded to. Formatting never rounds again. |
| No usable rate | The money context has no rate. Nothing is converted. The display currency is the base currency, and the formatter is given the base currency. The host is told once and logs one warning with the two currency codes and no amount. |
| Backend unreachable, or no active currencies | Both settings are the static USD fallback of `resolveDisplayCurrency()`, the rate is 1 and nothing is converted. |
| Supported amount | Exact while the amount in minor units of the currency being formatted is at most 2^51 − 1, which is 2,251,799,813,685,247. From 2^51 upward `formatMoney` returns `null`. The host is told once, with the reason `overflow`. |
| Supported decimal places | 0 to 8, of the currency being formatted: `context.display` in both kinds. With a value outside 0 to 8, `formatMoney` returns `null` for every amount. The host is told once, with the reason `precision`. |
| Blocks | Never receive an exchange rate, and never convert or format money in any other way. |
| Editor canvas and preview | The base currency is also the display currency, and the rate is `"1"`. The amount is shown with the store's symbol, symbol side and decimal places from the context endpoint (§8.2). When the store has no default currency, the settings are `code: ""`, `symbol: ""`, `isSymbolRight: false` and `decimalPlaces: 2`. Both codes are empty strings, and `formatMoney` returns the amount with two decimals and no symbol, which is the decimal string unchanged for an amount of two decimals. |

**Why the bound is 2^51 (F80).** The host formatter divides the minor units by `10^d` and hands
the result, a JavaScript number, to the number formatter, which rounds to `d` digits. A
JavaScript number carries 53 bits of precision, and the `d` fraction digits of the result take
some of them. So an amount can be formatted exactly only while its minor units stay below about
2^52. Rev 8 said 2^53, which was too wide. The limit was measured (§1.70): formatting is exact
for every value below 2^52, and the first wrong values appear just above it, the earliest at
four decimal places. The function refuses everything from 2^51 upward, which keeps a factor of
two as margin. The largest amount of the product contract is far below it (M7).

**One constructor for all three money values (F67).** A block receives three money values in
its context: `baseCurrency`, `displayCurrency` and `formatMoney`. They are built by one function
from one context, so no host and no block can combine them another way.

```ts
// @baxela/block-kit
export interface MoneySettings {
  code: string; symbol: string; isSymbolRight: boolean; decimalPlaces: number;
}

/** Either the rate is usable and present, or there is no rate at all. */
export type MoneyContext =
  | { kind: "convert"; base: MoneySettings; display: MoneySettings; rate: string }
  | { kind: "base";   base: MoneySettings; display: MoneySettings };

/** What a host is told about money: a reason and the two currency codes. Never an amount. */
export interface MoneyEvent {
  reason: "missing" | "malformed" | "zero" | "precision" | "overflow";
  base: string;
  display: string;
}

/** Why an amount cannot be shown. One verdict for one amount. */
export type DisplayAmount =
  | { ok: true; minorUnits: number }
  | { ok: false; reason: "amount_malformed" | "precision" | "overflow" };

/**
 * Called once per context: once per request in the storefront, once per editing session in
 * the editor. In the "base" kind, display is the same object as base. Reports what is wrong
 * with the rate, or with the decimal places of the currency being formatted. It never
 * reports an amount.
 */
export function resolveMoneyContext(
  base: MoneySettings,
  display: MoneySettings,
  rate: string | null | undefined,
  report?: (event: {
    reason: "missing" | "malformed" | "zero" | "precision";
    base: string;
    display: string;
  }) => void,
): MoneyContext;

/** The largest amount the money function handles, in minor units. */
export const MAX_MONEY_MINOR = 2 ** 51 - 1;

/** The decimal places a currency may have: a whole number from 0 to this. */
const MAX_DECIMAL_PLACES = 8;

/** The amount as minor units at two decimals, read from its digits. Null when malformed. */
function parseAmount(amount: string | null): bigint | null;

/**
 * The conversion rule and the rounding order of the table, in exact integers. In the "base"
 * kind it only moves the amount from two decimals to the base currency's decimal places.
 */
function toMinor(baseMinor: bigint, context: MoneyContext): bigint;

/**
 * The only function that decides why an amount cannot be shown. It reports nothing.
 * The checks run in a fixed order: the form of the amount, then the decimal places
 * of the currency, then the size.
 */
export function toDisplayAmount(context: MoneyContext, amount: string | null): DisplayAmount {
  const baseMinor = parseAmount(amount);        // null for anything but a decimal string with
  if (baseMinor === null) {                     // one or two fraction digits and no sign
    return { ok: false, reason: "amount_malformed" };
  }
  const places = context.display.decimalPlaces; // the currency being formatted
  if (!Number.isInteger(places) || places < 0 || places > MAX_DECIMAL_PLACES) {
    return { ok: false, reason: "precision" };
  }
  const displayMinor = toMinor(baseMinor, context);
  if (displayMinor > MAX_MONEY_MINOR) {         // a BigInt against a small integer: exact
    return { ok: false, reason: "overflow" };
  }
  return { ok: true, minorUnits: Number(displayMinor) };   // exact: at most 2^51 − 1
}

/** The minor units, or null. For a caller that does not need the reason. */
export function toDisplayMinor(context: MoneyContext, amount: string | null): number | null {
  const result = toDisplayAmount(context, amount);
  return result.ok ? result.minorUnits : null;
}

export interface Money {
  baseCurrency: string;
  displayCurrency: string;
  formatMoney: (amount: string | null) => string | null;
}

/**
 * The only way a host builds the money values of a BlockContext.
 * Reports `overflow`, at most once per context, and only when toDisplayAmount says so.
 */
export function createMoney(
  context: MoneyContext,
  format: (minorUnits: number, currency: MoneySettings) => string,
  report?: (event: { reason: "overflow"; base: string; display: string }) => void,
): Money {
  let overflowReported = false;
  return {
    baseCurrency: context.base.code,
    displayCurrency: context.display.code,
    formatMoney: (amount) => {
      const result = toDisplayAmount(context, amount);
      if (!result.ok) {
        if (result.reason === "overflow" && !overflowReported) {
          overflowReported = true;      // set before the call, so it holds if the reporter throws
          report?.({ reason: "overflow", base: context.base.code, display: context.display.code });
        }
        return null;
      }
      return format(result.minorUnits, context.display);   // always this currency
    },
  };
}
```

- The rate is examined exactly once, in `resolveMoneyContext`.
- **One function classifies, and the others obey it (F81).** `toDisplayAmount` is the only
  place that decides why an amount cannot be shown. `createMoney` never draws a reason from a
  `null`. It reads the verdict, and reports `overflow` only when the verdict says `overflow`.
- **The checks run in a fixed order:** the form of the amount, then the decimal places of the
  currency, then the size. An amount with two problems gets the first. So a currency with nine
  decimal places and an amount above the limit is `precision`, and no `overflow` is reported
  for it (Y15).
- `toDisplayMinor` is the same verdict without the reason. It exists for the parity fixtures
  and for a caller that needs only the number.
- `parseAmount` follows the decimal parsing row of the table. `toMinor` follows the conversion
  row and the rounding order. On the `base` kind, `toMinor` has no rate to apply. It only moves
  the amount from two decimals to the decimal places of the base currency, which rounds half-up
  when that currency has fewer than two.
- Both compute with `BigInt`, because neither the amount nor the rate is bounded. The size on
  which `overflow` is decided is therefore exact. A number leaves `toDisplayAmount` only after
  it has been found to be at most 2^51 − 1, and every number that small is exact.
- `formatMoney` always hands `context.display` to the host's formatter.
- A host sets the money values of a `BlockContext` only through `createMoney`.
- The type makes the claim checkable. The `convert` kind is the only one that has a `rate`, so
  the conversion code cannot be reached without a usable rate.

| Reason | What it means | Classified by | Reported by | How often |
|---|---|---|---|---|
| `missing` | The rate is absent or `null` | `resolveMoneyContext` | `resolveMoneyContext` | Once per context |
| `malformed` | The rate is present and is not a usable string | `resolveMoneyContext` | `resolveMoneyContext` | Once per context |
| `zero` | The rate is a usable string whose value is zero | `resolveMoneyContext` | `resolveMoneyContext` | Once per context |
| `precision` | The currency being formatted has decimal places outside 0 to 8 | `resolveMoneyContext`, and `toDisplayAmount` for each amount | `resolveMoneyContext` | Once per context |
| `overflow` | A well-formed amount whose minor units in the currency being formatted exceed 2^51 − 1 | `toDisplayAmount` | `createMoney` | Once per context |
| `amount_malformed` | The amount is not a decimal string with one or two fraction digits and no sign. `null` included | `toDisplayAmount` | Nobody | Never |

- Each reason has one reporter (F81). The two reporter parameters have different types:
  `resolveMoneyContext` accepts the four reasons of the rate and the currency, and
  `createMoney` only `overflow`. Neither function can report the other's reasons.
- `amount_malformed` is a verdict and not an event. A `null` amount is normal: `compare_price`
  is `null` for a product that has no compare price and no live promotion (§3.4). A malformed
  amount therefore returns `null`, and nothing is logged (Y19).
- **One reporter per request (F81).** A host creates one reporter and passes it to both calls.
  One problem is then logged once, whichever function found it. The reporter logs one warning
  per event, with the reason and the two currency codes and never an amount. It never throws:
  a log line must not break a page.

| Concern | Why it cannot happen |
|---|---|
| A figure converted with a missing or malformed rate | The `base` kind has no `rate`. The conversion branch is reachable only from the `convert` kind. |
| A figure formatted in the target currency without conversion | `formatMoney` always passes `context.display` to the formatter. In the `base` kind that is the base settings. |
| A label that disagrees with the figure | `displayCurrency` and `formatMoney` read the same `context.display` object. |
| Two decisions that differ | The rate is examined once. `formatMoney` never looks at it. |
| A block formatting money its own way | A CI check fails if `packages/blocks` contains `Intl.NumberFormat`, a `format.number` call or a currency style. The only money API a block has is `ctx.formatMoney`. |
| A refused amount reported with the wrong reason | The reason comes from `toDisplayAmount` alone, in a fixed order. `createMoney` reports only on an `overflow` verdict. Tests Y14, Y15, Y18 to Y21 |
| One problem reported twice | Each reason has one reporter (F81). Tests Y18, Y20, Y21 |
| A host that passes its reporter to one call only | A scan of both apps fails the build. Test Y22 |

**Hosts.**

| Host | Settings and rate | `format` |
|---|---|---|
| Storefront | Base and display from `resolveDisplayCurrency(locale)`. The rate from the same context. | `(minor, currency) => format.number(minor / 10^decimalPlaces, currencyNumberOptions(currency))`, with next-intl's formatter. The currency is always the one passed in, never the request's registered `"price"` format. |
| Editor canvas and preview | Base and display are the store's default currency from the context endpoint (§8.2). The rate is `"1"`. | The editor's own formatter: the amount with the store's symbol on the side `is_symbol_right` names, and `decimal_places` digits. |

- For a store whose base currency has two decimal places and a usable rate, this gives the same
  figure as the product card does today (`components/product-card.tsx:77`). The product card
  passes the base currency's decimal places to `convertAmount()` instead of the wire precision.
  For a base currency with another number of decimal places the two can differ in the last
  digit. The product card is not changed here. Step C records the difference for such a store,
  and aligning it is the owner's call.
- A known difference: the preview always shows base-currency prices. A currency switcher in the
  preview is not in this slice (§14).
- The existing product card skips conversion silently when a rate is malformed (§1.46). The
  block function does not.

**One reporter and one context per host (F81).**

- The storefront builds one context per request, in the page's server tree. It passes
  `reportCurrencyFailure` to both calls (§9.2). The reporter logs one warning per event.
- The editor builds one context per editing session, when `admin/context` has answered, and
  keeps it for the session. A re-render of the canvas reports nothing new. Its reporter writes
  one `console.warn` per event and sends nothing.

**Which block paths show money.** In v1 one block formats money: ProductGrid, for `price` and
`compare_price`. A figure that `formatMoney` refuses is left out: the item is shown without
it. The tests Y1 to Y22 (§12) go through `createMoney`, through both host formatters, and
through ProductGrid rendered in the storefront, the canvas and the preview. Y14, Y15 and Y18 to
Y22 pass one reporter to both calls, as the hosts do.

**Currency parity fixtures (F63).** `contracts/fixtures/currency.json` is read by a Pest test,
which runs `Money::fromDecimal()`, `Money::convert()` and `Money::toDecimal()`, and by a Vitest
test, which runs `toDisplayMinor()`. Both use a source precision of 2 and must produce the same
amount in display minor units.

| ID | Amount | Rate | Display decimals | Display minor units |
|---|---|---|---|---|
| M1 | `10.00` | `0.90000000` | 2 | 900 |
| M2 | `19.99` | `0.12345678` | 2 | 247 |
| M3 | `10.05` | `0.50000000` | 2 | 503 |
| M4 | `0.01` | `0.50000000` | 2 | 1 |
| M5 | `12.34` | `600000.00000000` | 0 | 7404000 |
| M6 | `10.00` | `0.30659000` | 3 | 3066 |
| M7 | `99999999.99` | `1.00000000` | 2 | 9999999999 |
| M8 | `100.00` | `3.50000000` | 2 | 35000 |
| M9 | `10.50` | `1.00000000` | 0 | 11 |
| M10 | `0.03` | `0.16666667` | 2 | 1 |
| M11 | `10.00` | `abc` | 2 | Backend throws `InvalidArgumentException`. The money context is `base`. |
| M12 | `10.00` | `0.00000000` | 2 | Backend gives 0. The money context is `base`. |
| M13 | `10.00` | missing | 2 | The money context is `base`. |
| M14 | `10.00` | `1e1` | 2 | Backend throws. The money context is `base`. |
| M15 | `22517998136852.47` | `1.00000000` | 2 | 2251799813685247, on both sides. The largest supported amount: 2^51 − 1 |
| M16 | `22517998136852.48` | `1.00000000` | 2 | 2251799813685248 on the backend. The money function returns `null` and reports `overflow` |
| M17 | `10.00` | `1.00000000` | 9 | 10000000000 on the backend. The money function returns `null` and reports `precision` |
| M18 | `10.00` | `1000000.00000000` | 2 | 1000000000 on both sides. The product exceeds 64 bits, so the backend takes its bcmath path |

M3 and M4 are exactly halfway, so they tell half-up from half-even. M9 rounds to a display
currency without decimals. M2 uses every digit of the rate, and M10 rounds a repeating
fraction. M7 is the largest amount the product contract allows. M11 to M14 are the cases with
no usable rate, on which both sides return the original amount. M15 to M18 are the boundaries
of F80: the largest supported amount, the first refused amount, an unsupported number of
decimal places, and a product the backend can only compute in arbitrary precision.

#### Rich text (F56)

Rich text is sanitized by the renderer, not by a page. `BlockRenderer` runs one sanitizer,
`sanitizeRichText` from block-kit, on every `richtext` value before the block sees it. The
storefront, the editor canvas and the preview therefore run the same code with the same
configuration. The backend allow-list at save (§3.5) is the first line of defence.

**The allow-list.** `contracts/rich-text.json` is canonical. One list serves three places: what
the editor is configured to offer, what the backend validator accepts, and what the renderer
keeps.

```json
{
  "version": 1,
  "maxLength": 50000,
  "tags": ["p", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li",
           "strong", "em", "u", "s", "code", "pre", "blockquote", "hr", "br", "a"],
  "attributes": {
    "a":  { "href": "link", "target": ["_blank"], "rel": ["noopener", "noreferrer", "nofollow"] },
    "p":  { "style": "text-align" }, "h1": { "style": "text-align" },
    "h2": { "style": "text-align" }, "h3": { "style": "text-align" },
    "h4": { "style": "text-align" }, "h5": { "style": "text-align" },
    "h6": { "style": "text-align" }
  },
  "style": { "text-align": ["left", "center", "right", "justify"] }
}
```

- `link` is the link rule of §3.5: an `https://` URL with a host, or a root-relative path, and
  no whitespace or control character.
- The tags are exactly what the pinned editor can hold (§1.47), and nothing more. Tables,
  images, video, forms, `class`, `id`, and inline styles other than alignment are outside the
  list.
- The editor offers less than it accepts. Every `richtext` field is configured with
  `heading: { levels: [2, 3, 4] }`, so its heading menu offers levels 2 to 4 and the page keeps
  one level-1 heading. Content pasted with another heading level is still valid and is kept.
- `target` is kept only when it is `_blank`. `rel` is kept only with tokens from the list.

**The sanitizer.** `packages/block-kit/src/sanitize/config.ts` holds one object, used by every
call and built from the JSON above:

| Option | Value |
|---|---|
| `ALLOWED_TAGS` | the `tags` list |
| `ALLOWED_ATTR` | `href`, `target`, `rel`, `style` |
| `ALLOWED_URI_REGEXP` | the `link` rule |
| `ALLOW_DATA_ATTR`, `ALLOW_ARIA_ATTR` | `false` |
| `KEEP_CONTENT` | `true`. A tag outside the list is removed and its text kept. |
| `uponSanitizeAttribute` hook | `style` is kept only when it is exactly one `text-align` declaration with a value from the list. Otherwise the attribute is dropped. `target` and `rel` are checked against their lists. |
| Library | `isomorphic-dompurify`, pinned to exactly `4.4.0`. It is DOMPurify bound to a window: the browser's window when there is one, and a `jsdom` window on the server. The storefront already uses it this way in a Server Component and in client components (§1.33), without a `serverExternalPackages` setting. |
| Versions | The storefront's range dependency `^4.4.0` becomes the same exact pin, so one workspace lockfile holds one copy: `dompurify` 3.4.16 and `jsdom` 30.1.1 today. CI fails when the lockfile holds two copies of either. |

| Item | Rule |
|---|---|
| Server rendering | Sanitizing happens on the server. The storefront never passes unsanitized rich text to a Client Component. |
| Canvas and preview | The same function runs in the browser before the HTML enters the DOM. |
| Known limit | `jsdom` and browsers parse HTML differently, so a crafted input could in theory survive one and not the other. The allow-list is small and the URI rule is strict, which keeps the exposure low. The cross-environment test in §12 is the check. |

**Rich-text corpus.** `contracts/fixtures/richtext/cases.json` lists every case with the verdict
of the backend validator and the expected output of the sanitizer.

| ID | Input | Backend | Sanitizer output |
|---|---|---|---|
| R1 | `<p>Bold <strong>text</strong>, <em>italic</em>, <u>underline</u>, <s>strike</s>, <code>code</code></p>` | accept | unchanged |
| R2 | `<h2>Title</h2><p>Body</p><h3>Sub</h3>` | accept | unchanged |
| R3 | `<ul><li><p>One</p></li></ul><ol><li><p>Two</p></li></ol>` | accept | unchanged |
| R4 | `<blockquote><p>Quote</p></blockquote><hr><pre><code>x = 1</code></pre>` | accept | unchanged |
| R5 | `<p style="text-align: center">Centred</p><h2 style="text-align: right">Right</h2>` | accept | unchanged |
| R6 | `<a href="https://example.com/a" target="_blank" rel="noopener noreferrer nofollow">Link</a>` | accept | unchanged |
| R7 | `<a href="/products">Local</a>` | accept | unchanged |
| R8 | `<p>Line<br>Break</p>` | accept | unchanged |
| R9 | `<h1>Big</h1><h5>Small</h5>` | accept. Not offered by the menu, but valid. | unchanged |
| R10 | `<p onclick="alert(1)">x</p>` | reject, `richtext.attribute:onclick` | `<p>x</p>` |
| R11 | `<script>alert(1)</script><p>ok</p>` | reject, `richtext.tag:script` | `<p>ok</p>` |
| R12 | `<a href="javascript:alert(1)">x</a>` | reject, `richtext.link` | `<a>x</a>` |
| R13 | `<a href="data:text/html,x">x</a>` | reject, `richtext.link` | `<a>x</a>` |
| R14 | `<a href="//example.com">x</a>` | reject, `richtext.link` | `<a>x</a>` |
| R15 | `<a href="http://example.com">x</a>` | reject, `richtext.link` | `<a>x</a>` |
| R16 | `<a href="https://example.com" target="_top">x</a>` | reject, `richtext.attribute:target` | `<a href="https://example.com">x</a>` |
| R17 | `<p style="text-align:center;background:url(x)">x</p>` | reject, `richtext.style` | `<p style="text-align:center">x</p>` |
| R18 | `<p style="color:red">x</p>` | reject, `richtext.style` | `<p>x</p>` |
| R19 | `<table><tr><td>x</td></tr></table><img src="x" onerror="alert(1)"><iframe src="x"></iframe><form><input></form>` | reject, `richtext.tag:table` | `x` |
| R20 | `<p class="a" id="b" data-x="1">x</p>` | reject, `richtext.attribute:class` | `<p>x</p>` |
| R21 | `<p>a</p><!-- comment --><svg onload="alert(1)"></svg>` | reject, `richtext.comment` | `<p>a</p>` |
| R22 | `<p>Text with <span style="color: red">a span</span></p>` | reject, `richtext.tag:span` | `<p>Text with a span</p>` |
| R23 | 50,001 characters of `<p>x</p>` | reject, `richtext.too_long` | not run |
| R24 | `<p>دو زبانه</p>` and `<p>😀</p>` | accept | unchanged |

**What parity means for rich text.** For a case the backend accepts, sanitizing leaves the HTML
unchanged, character for character. For a case it rejects, the sanitized output contains no tag,
attribute or URI outside the list. A checker built from the same JSON file asserts the second
part, so it is not a matter of eyeballing.

#### Host capabilities (F52, F55)

The complete list for v1, in each of the three hosts:

| Capability | Storefront | Editor canvas | Editor preview |
|---|---|---|---|
| Navigation | `ctx.href(path)` returns a locale-aware path, and links work | Returns the path unchanged. Clicks on links inside the canvas are cancelled by the editor, so nothing navigates away | The same as the canvas |
| `openMedia` | Not provided | Not given to blocks. The editor's own field adapter opens the media picker, on the existing admin endpoints (`media.admin.media.list`, `media.admin.media.create`, `media.admin.folders.list`) | Not provided |
| `submitNewsletter(email)` | Calls `POST /api/v1/contact/public/newsletter-subscribers` with the email only. Public, validated server-side, throttled. Returns `{ ok: true, simulated: false }` or `{ ok: false, message }` | Makes no request. Returns `{ ok: true, simulated: true }` | The same as the canvas |

**Which provider wraps which host.**

| Host | Provider | Lives in |
|---|---|---|
| Storefront page | `LiveBlockCapabilitiesProvider` | `apps/storefront`, the only place in the repository that knows the subscribe endpoint |
| Editor canvas and preview | `InertBlockCapabilitiesProvider` | `@baxela/block-kit` |

- The mode is a property of the host, not of `ctx.isEditing`. The canvas has `isEditing: true`
  and the preview `false`; both are inert.
- `useBlockCapabilities()` returns the inert capability set when no provider is above the block.
  A missing provider can never enable a side effect.
- The builder app and both packages do not contain the string `newsletter-subscribers`. A CI
  test asserts it.
- The storefront's behaviour is unchanged: its newsletter form still calls the endpoint through
  the live provider.

---

## 4. Storage

### 4.1 Tables

Three tables in the Builder module, all store-owned.

`builder_documents` (one row per layout)

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | bigint, auto-increment | no | Primary key |
| `tenant_id` | bigint unsigned | no | Stamped by `TenantScopedTrait` |
| `owner_type` | varchar | no | `page` or `template`; no Eloquent morph relation |
| `owner_id` | bigint unsigned | no | Page id or template id |
| `language_id` | bigint unsigned | yes | Required for `page`, null for `template` |
| `revision` | int unsigned | no | Starts at 1 |
| `created_at`, `updated_at` | timestamp | yes | |

`builder_blocks` (one row per block instance)

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | bigint, auto-increment | no | Transient |
| `tenant_id` | bigint unsigned | no | |
| `document_id` | bigint unsigned | no | Composite FK to `builder_documents (tenant_id, id)`, cascade delete |
| `block_id` | varchar(64) | no | Stable instance id |
| `block_type` | varchar(100) | no | |
| `schema_version` | smallint unsigned | no | |
| `props` | json | no | PostgreSQL `json`, SQLite `text`. No cast: it is stored and read as JSON text (§4.5) |
| `position` | smallint unsigned | no | 0-based order |
| `created_at`, `updated_at` | timestamp | yes | |

`builder_templates`

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | bigint, auto-increment | no | Primary key |
| `tenant_id` | bigint unsigned | no | |
| `name` | varchar(255) | no | Unique per store |
| `status` | enum `draft`, `published` | no | §7.3 |
| `thumbnail_media_id` | bigint unsigned | yes | No cross-module FK |
| `created_at`, `updated_at` | timestamp | yes | |

### 4.2 Constraints

- **JSON type.** `$table->json()`, the repository convention: `json` on PostgreSQL, `text` on
  SQLite. No raw SQL on the column. It stays `json` and is not changed to `jsonb`: `json` stores
  the text as it is given, so the stored text is the canonical encoding of §4.5 and nothing
  rewrites it. `jsonb` would keep objects and arrays apart as well, but it reorders keys, so the
  byte-level test J8 would no longer hold. JSON indexing is not needed by any query of this plan.
- **One layout per owner.** Two partial unique indexes:
  `(tenant_id, owner_type, owner_id, language_id) WHERE language_id IS NOT NULL` and
  `(tenant_id, owner_id) WHERE owner_type = 'template'`.
- **Owner kind.** `owner_type` is declared with `$table->enum()`, which gives a check
  constraint on both engines.
- **Owner and language consistency.**
  `(owner_type = 'page' AND language_id IS NOT NULL) OR (owner_type = 'template' AND
  language_id IS NULL)`. PostgreSQL gets a `CHECK` constraint. SQLite gets `BEFORE INSERT` and
  `BEFORE UPDATE` triggers, because it cannot add a constraint to a table. One explicit driver
  branch.
- **Block identity.** Unique `(tenant_id, document_id, block_id)` and
  `(tenant_id, document_id, position)`.
- **Template name.** Unique `(tenant_id, name)`.
- **Lookups.** Index `(tenant_id, owner_type, owner_id)`; unique `(tenant_id, id)` on documents
  for the composite FK.
- **Names.** Every composite index gets an explicit name of 58 characters or fewer.

### 4.3 Integrity rules in the application

- A layout's language must be an active language of the store; unknown codes give 404.
- Template names are trimmed and internal whitespace collapsed. Uniqueness is checked after
  normalisation. A store can hold 200 templates (configurable).
- The existence of an owner is the calling module's responsibility (§6).
- Source and target of a copy must be in one store. Both are loaded under the request's tenant
  scope, and the gateway asserts each document's `tenant_id` matches the request tenant and the
  other.

### 4.4 Tenancy registration

- The three models use `TenantScopedTrait`; the tables are added to
  `TenantTableInventory::STORE_OWNED` and to §4.4 of the tenancy plan.
- **Two migrations**, because the Core trigger migration covers only tables that exist when it
  runs and never runs again:
  1. `2026_11_27_000000_create_builder_tables.php` creates the tables. It sorts before the Core
     migration, which would otherwise throw on a listed table that does not exist.
  2. `2026_12_05_000001_create_builder_tenant_immutability_triggers.php` creates the trigger on
     each Builder table, idempotently, on both engines, reusing the Core function on PostgreSQL.
     This protects databases where the Core migration already ran.
- `TenantTableInventoryTest` is extended to the Builder tables.
- Rows are written through Eloquent so the trait stamps `tenant_id`.

### 4.5 JSON identity of `props` (F70)

**The rule.** A saved layout reloads with exactly the JSON types it was saved with. An object is
an object again, an array is an array again, a string is a string, an integer is an integer, a
float is a float and `null` is `null`. Object keys keep their order. This holds on PostgreSQL and
on SQLite, through the HTTP API and through the transfer file.

**What rev 7 got wrong.** It cast `props` to `array`. That cast decodes into associative arrays
(§1.63), in which `{}` and `[]` are the same value. These rows show what would have come back:

| Sent | Stored through the cast | Read back |
|---|---|---|
| `{}` | `[]` | `[]` |
| `{"a": {}}` | `{"a":[]}` | `{"a":[]}` |
| `[{}, {}]` | `[[],[]]` | `[[],[]]` |
| `[]` | `[]` | `[]` |

The validator accepts an `object` field whose sub-fields are all optional and absent, written
`{}`, and an `array` field with no items (§3.5). Both are reachable from the editor, because the
Puck adapter maps the two kinds to Puck's `array` and `object` fields (§3.2). So a document the
validator accepted could have come back as one it rejects, with `props.type`.

**The contract.**

| Item | Rule |
|---|---|
| Column type | PostgreSQL `json`, SQLite `text`, through `$table->json()`. Unchanged. |
| Eloquent cast | None. `BuilderBlock::$casts` has no entry for `props`. |
| What the model exposes | The stored text, as a string. `$block->props` is that text, because there is no cast. |
| Form in memory | The tree that `json_decode($text, false)` returns: objects as `stdClass`, arrays as PHP lists. Nothing in the backend converts it to associative arrays. |
| Decoding | `LayoutDocument::fromJson(string $json): LayoutDocument`. It is the only way a document enters the backend. Text that is not JSON throws `InvalidLayoutException` with `layout.malformed_json`. |
| Encoding | `LayoutDocument::toJson(): string`. `json_encode` with `JSON_UNESCAPED_SLASHES`, `JSON_UNESCAPED_UNICODE`, `JSON_PRESERVE_ZERO_FRACTION` and `JSON_THROW_ON_ERROR`. Each block row stores this encoding of its `props`. |
| Key order | Kept. Nothing sorts keys. |
| The three callers of `fromJson()` | The request decoder, on the `layout` member of a request envelope (below). The gateway, on the stored text of each block row. The transfer import, on the `layout` text of a row (§7.4). |
| Laravel's request helpers | `$request->json()`, `$request->input()` and `$request->all()` are never used by a layout endpoint. They decode into associative arrays (§1.65). |
| Responses | A resource returns the decoded tree, objects included. Laravel's JSON response keeps `{}` and `[]` apart. |
| A corrupt row | A stored text that does not decode, or that fails the validator, makes the read fail with `builder.layout.corrupted`. That is a server error and it is reported. A layout is never shown as empty because a row could not be read. |

**Request envelopes (F74).**
A layout never arrives as the whole body. The page endpoint takes `{ "revision", "layout" }`
and the template endpoints take `{ "name", "status", "thumbnail_media_id", "revision", "layout" }`
(§8.1, §8.2). Rev 8 said the endpoints hand the raw body to `fromJson()`. That would have sent
the envelope to the document validator. One decoder in Core now does it in six steps:

```php
// Modules\Core\Support\Layout\LayoutRequestDecoder
final class LayoutRequestDecoder
{
    /** Steps 1 and 2. Throws InvalidLayoutException with `request.malformed_json`. */
    public function envelope(Request $request): stdClass;

    /** Steps 3 to 5. Throws InvalidLayoutException with `layout.type`. */
    public function document(stdClass $envelope): LayoutDocument;
}
```

| Step | What happens | On failure |
|---|---|---|
| 1 | The raw body is read with `$request->getContent()`. | |
| 2 | It is decoded once, with `json_decode($body, false, 512, JSON_THROW_ON_ERROR)`. The top level must be an object. | 422 `request.malformed_json` |
| 3 | The member `layout` is taken out. It must be present and be an object. No other member is passed on. | 422 `layout.type` |
| 4 | That member alone is encoded with the canonical options of the table above. This is where the document becomes text. | |
| 5 | `LayoutDocument::fromJson()` receives that text. | The document rules of §3.5 |
| 6 | The other members are read from the same decoded envelope and validated by the request class: `revision`, `name`, `status`, `thumbnail_media_id`. | 422, naming the member |

- Step 6 comes first in time. A request with a bad `revision` or `name` is answered before any
  document is decoded.
- The members of step 6 are integers, strings or `null`. No object can be lost in them.
- Step 4 cannot change a type. An object decoded in step 2 is an object when it is encoded, and
  a list is a list.
- A `number` in a document is at most 2^53 − 1 (§3.5). So every number PHP decodes in step 2 is
  decoded exactly, and step 4 writes it back exactly.
- Both modules use the one decoder, so a page layout and a template layout cannot be decoded two
  ways. It is in the contract inventory (§6.1).
- The framework's helpers are left alone on purpose. `$request->json()`, `$request->input()` and
  `$request->all()` all decode into associative arrays (§1.65), and one of them is what
  `getInputSource()` returns for every JSON request.

**Three places that could have lost the types again.**

1. **The request.** Covered by "Request envelopes" above: the envelope is decoded once, with
   objects kept, and the `layout` member alone becomes the document text.
2. **The transfer file.** The export reader decodes the whole file into associative arrays
   (§1.62). A layout written as a nested object in that file would lose its empty objects on
   import. §7.4 therefore carries each layout as JSON text, and the import hands that text to
   `fromJson()`. This belongs to Step A4.
3. **The storefront.** It reads the layout with `response.json()`, and JavaScript keeps objects
   and arrays apart by itself. No change.

**Numbers.** JavaScript has one number type, so the editor never writes `1.0`. The backend keeps
an integer an integer and a float a float. A number written in exponent notation, such as `1e2`,
is stored in plain notation with the same value. That is the one case in which the stored text
differs from the text that was sent.

**If the column ever becomes `jsonb`.** PostgreSQL would then reorder keys and rewrite numbers
when it stores. Object and array identity would survive, because `jsonb` keeps the two apart, so
the type-level tests would still pass. The byte-level test J8 would not.

**Tests.** J1 to J16 and the fixtures V23 to V28 are in §12.

---

## 5. Concurrency

### 5.1 One lock order

1. Template rows, then page rows, each by ascending id.
2. Media generation rows, ascending media id.
3. Media rows of row-backed media, that is staging and legacy media, ascending id.
4. Document rows.

Three rules make it hold:

- **The caller locks the owner row first**, with `SELECT … FOR UPDATE`, before any layout
  operation.
- **Every gateway method that locks or writes requires an open transaction** and refuses to run
  without one (§6).
- **`UpdatePageAction` is re-ordered** to lock the page row before taking any media lock. Today
  it takes the media lock first and the page row's lock later, so against a layout save it could
  deadlock.

Media locks are always taken in one call per operation, over the sorted sets from the rule in
§3.6: generation-backed media by their generation rows, then row-backed media by their media
rows. So no two operations can acquire the same media in opposite orders, and an operation never
takes a generation row after a media row. Reading which lock each medium needs takes no lock, so
it does not affect the order. The full matrix of reference states, the behaviour under a
concurrent deletion or publication, and the transaction boundaries are written out in §3.6
(F62, F72).

### 5.2 Transaction sequences

**Save a page layout** (`Content\Actions\Admin\Page\SavePageLayoutAction`)

```
BEGIN
 1  page = Page::lockForUpdate()->findOrFail(pageId)             else 404
 2  translation for (page, language) exists                     else 404
 3  current = LayoutGateway::find(page, language)
 4  expectedRevision === (current?->revision ?? 0)              else 409
 5  validate(document)                                          else 422
 6  MediaReferenceLocks::forReferenceChange(refs(current), refs(document)):
 7      LayoutGateway::save(page, language, document, expectedRevision)
COMMIT
```

**Apply a template to a page** (`Content\Actions\Admin\Page\ApplyPageTemplateAction`)

```
BEGIN
 1  templateDocument = TemplateGateway::lockDocument(templateId)   locks template; else 404
 2  page = Page::lockForUpdate()->findOrFail(pageId)               else 404
 3  translation for (page, language) exists                       else 404
 4  current = LayoutGateway::find(page, language)
 5  expectedRevision === (current?->revision ?? 0)                else 409
 6  new = templateDocument.withRegeneratedBlockIds()
 7  validate(new)                                                 else 422
 8  MediaReferenceLocks::forReferenceChange(refs(current) ∪ refs(templateDocument), refs(new)):
 9      LayoutGateway::save(page, language, new, expectedRevision)
COMMIT
```

**Delete a page** (`DeletePageAction`)

```
BEGIN
 1  page = Page::lockForUpdate()->findOrFail(pageId)               else 404
 2  old = LayoutGateway::mediaReferences(LayoutOwner::page(pageId))
 3  MediaReferenceLocks::forReferenceChange(old, []):
 4      LayoutGateway::deleteAll(LayoutOwner::page(pageId))
 5      delete page
COMMIT
```

**Remove languages from a page** (`UpdatePageAction`)

```
BEGIN
 1  page = Page::lockForUpdate()->findOrFail(pageId)
 2  removed = existing translation languages − submitted languages
 3  old = references of each removed language's layout ∪ {current featured image}
 4  MediaReferenceLocks::forReferenceChange(old, {new featured image}):
 5      delete translations; recreate translations; replace SEO
 6      for each language in removed: LayoutGateway::delete(page, language)
COMMIT
```

**Create a template** (`Builder\Actions\Admin\Template\CreateTemplateAction`)

```
BEGIN
 1  validate(name, document)                                      else 422
 2  MediaReferenceLocks::forReferenceChange([], refs(document) ∪ {thumbnail}):
 3      create template row
 4      LayoutGateway::save(template, document, 0)
COMMIT
```

**Update a template** (`Builder\Actions\Admin\Template\UpdateTemplateAction`)

```
BEGIN
 1  template = BuilderTemplate::lockForUpdate()->findOrFail(id)    else 404
 2  current = LayoutGateway::find(template)
 3  expectedRevision === (current?->revision ?? 0)                else 409
 4  validate(document)                                            else 422
 5  MediaReferenceLocks::forReferenceChange(refs(current) ∪ {current thumbnail},
                                            refs(document) ∪ {new thumbnail}):
 6      update template row; LayoutGateway::save(template, document, expectedRevision)
COMMIT
```

**Delete a template**

```
BEGIN
 1  template = BuilderTemplate::lockForUpdate()->findOrFail(id)    else 404
 2  old = LayoutGateway::mediaReferences(LayoutOwner::template(id)) ∪ {thumbnail}
 3  MediaReferenceLocks::forReferenceChange(old, []):
 4      LayoutGateway::delete(template)
 5      delete template
COMMIT
```

**Save a page as a template**
(`Builder\Actions\Admin\Template\CreateTemplateFromPageAction`)

```
BEGIN
 1  snapshot = ContentGateway::lockPageLayout(pageId, languageId)  locks page; else 404
 2  new = snapshot.document.withRegeneratedBlockIds()             else 404 when none
 3  MediaReferenceLocks::forReferenceChange(refs(snapshot.document), refs(new) ∪ {thumbnail}):
 4      create template row; LayoutGateway::save(template, new, 0)
COMMIT
```

**Import pages or templates** (`ContentTransfer`, `BuilderTransfer`). This sequence belongs to
Step A4 (§11) and is built only when A4 begins. The `layout` member of a row follows the
three-case rule of §7.4.

```
BEGIN (one per row)
 1  resolve the page or template, and lock its row when it exists
 2  resolve every store-scoped id: media, category ids, brand ids, post-category slugs (§7.4)
 3  MediaReferenceLocks::forReferenceChange(refs(existing layout), refs(resolved layout) ∪ {thumbnail}):
 4      write the page or template
 5      layout is JSON text:  save the resolved layout, which replaces the existing one
        layout is null:        LayoutGateway::delete(target)        // the new set of step 3 is empty
        layout is absent:      nothing
COMMIT
```

### 5.3 Why this is sufficient

- Two saves of one layout serialise on the owner row. The second sees the new revision and gets
  409 `builder.layout.conflict`, with the current revision in `meta`.
- A save cannot recreate a layout for a page or template being deleted: the deletion holds the
  owner row, the save waits for it, then finds no row.
- The source of a copy is read after its owner is locked, so it is a committed snapshot.
- Two-owner operations always lock template before page, so concurrent applies cannot deadlock.
- The unique index on documents is the backstop for any path that bypasses the owner lock; a
  violation is reported as 409.

SQLite ignores `FOR UPDATE`; its single-writer lock gives the same result for sequential
stale-revision tests. Interleaving is tested on PostgreSQL (§12).

---

## 6. Gateway contracts

### 6.1 Inventory (F42)

Contracts live in `Modules\Core\Contracts\Gateways\` under a namespace per kind of contract.
Layout lifecycle contracts and binding-data contracts are separate. The last column names the
step of §11 that builds the row. Step A4 waits for its scheduling.

| Contract | Namespace | Methods | Transaction | Implemented by | Used by | Built in |
|---|---|---|---|---|---|---|
| Layout storage | `Layout\LayoutGatewayInterface` | `find`, `save`, `delete`, `deleteAll`, `mediaReferences` | required for `save`, `delete`, `deleteAll` | Builder | Content, Builder | A1 |
| Value objects | `Layout\LayoutOwner`, `Layout\LayoutTarget`, `Layout\LayoutDocument`, `Layout\LayoutOwnerKind` | | | Core | both | A1 |
| Request decoding | `Layout\LayoutRequestDecoder`, a support class in Core | `envelope`, `document` | not required | Core | Content, Builder | A1 |
| Page layout access | `Content\ContentGatewayInterface` | `lockPageLayout` | required | Content | Builder | A2 |
| Template access | `Builder\TemplateGatewayInterface` | `lockDocument` | required | Builder | Content | A3 |
| Binding data, catalog | `Bindings\CatalogBindingGatewayInterface` | `listProductsForBinding`, `listCategoriesForBinding`, `listBrandsForBinding` | not required | Catalog | Builder | A3 |
| Binding data, content | `Bindings\ContentBindingGatewayInterface` | `listPostsForBinding` | not required | Content | Builder | A3 |
| Media reference state | `Media\MediaGatewayInterface`, an existing contract | `mediaLockKinds`, new | not required | Media | Builder, Content | A2 |
| Media row lock | `Media\MediaReferenceLockInterface`, an existing contract | `withReferenceRowLock`, new | required | Media | Builder, Content | A2 |
| Default currency | `Core\CoreGatewayInterface`, an existing contract | `getDefaultCurrency`, existing | not required | Core | Builder | A3 |
| Category existence | `Catalog\CatalogGatewayInterface`, an existing contract | `categoryExists`, existing | not required | Catalog | Builder | A1 |
| Brand existence | `Catalog\CatalogGatewayInterface`, an existing contract | `brandExists`, new | not required | Catalog | Builder | A1 |
| Post-category lookup | `Content\ContentGatewayInterface`, an existing contract | `postCategorySlugExists`, new | not required | Content | Builder | A1 |
| Export signature (Step A4) | `Core\Support\Transfer\TransferEnvelopeSignature`, a support class | `sign`, `verify` | not required | Core | the transfer runner | A4 |
| Store-scoped id import (Step A4) | `Core\Support\Transfer\StoreScopedIdImport`, a support class | `resolve` | not required | Core | Content, Builder | A4 |

Content has two separate contracts on purpose. `lockPageLayout` takes a row lock and is part
of the concurrency protocol; `listPostsForBinding` is a read with no lock. They have different
callers and different transaction rules, so they are not one interface. The binding contracts
get their own namespace and are not placed under `Layout`.

- The rows built in A1 to A3 rest on contracts that already exist. Only `mediaLockKinds()`,
  `withReferenceRowLock()`, `brandExists()` and `postCategorySlugExists()` are new methods
  before A4, and none of them has anything to do with import or export. The validator needs
  the three existence probes for the rule on new or changed bindings (§3.4). The two media
  methods serve the reference-change rule of §3.6.
- The two rows of A4 are the only transfer-related entries in this table.
- `ImportOptions` gains one property in A4, `provenanceVerified`.

### 6.2 Layout storage

```php
enum LayoutOwnerKind: string { case Page = 'page'; case Template = 'template'; }

final readonly class LayoutOwner
{
    public static function page(int $id): self;
    public static function template(int $id): self;
}

final readonly class LayoutTarget          // an owner plus, for a page, its language
{
    public static function pageLanguage(int $pageId, int $languageId): self;
    public static function template(int $templateId): self;
}

interface LayoutGatewayInterface            // implemented once in Builder
{
    /** Null when the layout was never saved. */
    public function find(LayoutTarget $target): ?LayoutDocument;

    /** Validates, replaces, increments. Throws on a stale revision. */
    public function save(LayoutTarget $target, LayoutDocument $document, int $expectedRevision): LayoutDocument;

    /** Idempotent. */
    public function delete(LayoutTarget $target): void;

    /** Every language of a page owner. Idempotent. */
    public function deleteAll(LayoutOwner $owner): void;

    /** Every media id referenced by the owner's layouts, found from the manifests. */
    public function mediaReferences(LayoutOwner $owner): array;
}
```

`LayoutDocument` carries `revision` and the blocks. It offers `withRegeneratedBlockIds()`, the
single implementation of copy semantics, and `fromJson()` and `toJson()` (§4.5). There is no
`copy` method: a copy is `find`, `withRegeneratedBlockIds()` and `save`.

| Question | Answer |
|---|---|
| Transactions | `save`, `delete` and `deleteAll` refuse to run without an open transaction (`LayoutTransactionRequiredException`, a server error). `find` and `mediaReferences` run independently. |
| Caller duty | The caller opened the transaction and locked the owner row |
| Document row | `save` locks it, or inserts it on a first save |
| Errors | `LayoutConflictException` (409), `InvalidLayoutException` (422), `InvalidArgumentException` for a malformed target |
| Block ids | Preserved by `save`; regenerated only by `withRegeneratedBlockIds()` |
| Empty layout | A document with zero blocks; "never saved" is `null` |
| `props` | An object tree in memory, with objects kept as objects. In the table, the canonical JSON text of §4.5. Never an associative array |

### 6.3 Cross-module access (F41)

| Contract | Method | Rule |
|---|---|---|
| `Builder\TemplateGatewayInterface` | `lockDocument(int $templateId): ?LayoutDocument` | Requires an open transaction and throws `LayoutTransactionRequiredException` without one. Locks the template row with `FOR UPDATE` and returns the document. |
| `Content\ContentGatewayInterface` | `lockPageLayout(int $pageId, int $languageId): LockedPageLayout` | Same rule. Locks the page row, checks the translation and returns `revision` and document (or null). |

A row lock only lasts until the transaction ends, so both methods are useless outside one. The
caller must keep the same transaction open through the save, apply or copy that follows; every
sequence in §5.2 does. No morph map is used, so Core never references Builder.

### 6.4 Binding data

Each method takes a validated query array and a locale, calls the owning module's public list
action with that locale as `Accept-Language`, and returns the items in the wire types of §3.4:
money as two-digit decimal strings and timestamps in the resource's format. They take no locks
and belong to the builder's binding endpoint only.

Three rules follow from the endpoint's time limit (§3.4):

- Every query of a gateway method runs inside the transaction the resolver opens around it. The
  methods open no transaction of their own.
- A method returns plain arrays. No model or collection leaves it, so nothing is loaded lazily
  after the transaction has ended.
- A method makes no HTTP call and does no long computation.

A test asserts the first rule for all four methods.

---

## 7. Pages

### 7.1 Identity

- The entity in every URL and route is the **Content page id**.
- The language is explicit: `?lang=en` in the builder, `/{language}` in the layout endpoints.
- The editor edits one language at a time.
- Admin deep link: `VITE_BUILDER_URL/pages/{pageId}/edit?lang={code}`. The variable is wired into
  both admin builds (§10.3, F77). When it is absent, the admin panel renders no "Open in Builder"
  link, so an unwired build loses the link instead of producing a broken one.

### 7.2 Lifecycle, nullable content and languages

Content owns publication through `pages.status`, and the public endpoint only returns published
pages. The builder adds no second lifecycle.

| Action | Effect |
|---|---|
| Save layout | Writes the document for `(page, language)`; does not change page status |
| Save on a published page | Live on the next storefront request |
| Publish or unpublish | Sets `pages.status`, permission `content.admin.pages.status` |
| Preview | Inside the builder only, on an authenticated route (§8.5) |
| Draft page on the storefront | Not reachable |

Staged publishing is out of scope.

**`content` becomes nullable (D2, F38).** A new dated migration in the Content module,
`2026_12_05_000002_make_page_translation_content_nullable.php`, changes
`content_page_translations.content` to nullable with `->nullable()->change()`. The original
`create_pages_table` migration is left untouched.

- This departs from the pre-v1 rule of editing the original migration in place, because that
  does not reach a database that already ran the original migration.
- No migration in this repository has altered a column before, so this is confirmed on
  PostgreSQL and SQLite at the start of Step A. If `change()` misbehaves on either engine, the
  migration uses one raw statement behind a driver branch.
- Rolling back first replaces null values with an empty string, then restores `NOT NULL`.
- `PageRequest` changes the rule to `nullable|string`.
- Consumers are checked and adjusted: the admin page form (null shows an empty editor),
  the public and admin resources, the factory and seeder.
- The storefront already reads `page.content ?? ""`.
- `ContentTransfer` changes in one way before Step A4: its rule for `content` becomes
  nullable, so that a page whose `content` is null exports and imports. It gains no
  `layout` key. Carrying the layout is Step A4, which waits for its scheduling (§7.4).

**Store languages.** A layout's language must be active when a layout is saved or opened. If a
store language is switched off later, its layouts stay stored: they cannot be opened (404) and
are not rendered, and they come back when the language is switched on again. Nothing is deleted
automatically. No action to switch off a store language exists in the backend today.

### 7.3 Templates

- A template has one document and no locale (D4). Its text is copied as-is; the merchant edits
  afterwards.
- **Apply** replaces the whole target layout in one transaction, guarded by the target's
  revision. A retried request gets 409, so it cannot apply twice.
- Name and thumbnail are not copied. Block ids are regenerated. Media ids are kept.
- **Deleting a template never affects pages.**
- `published` templates appear in "New page from template"; `draft` ones only in the template
  manager.

### 7.4 Transfer

**Status: approved by the owner (2026-12-06) and scheduled as the last build step (F61, F68).**
This section is the recommended design. None of it is built until Step A4 begins, after Phase
D. Everything in it is Step A4 in §11, and A4 is the only step that implements anything in
this section. Until then pages export and import exactly as they do today, with no `layout`,
and there is no template section.

Builder participates in the existing standard (D5); no second format is introduced.

**Page layouts travel inside Content's `pages` section.**

- Export (`ContentTransfer::exportPages`): each translation row gains `layout`. It is a JSON
  string that holds the document, or null. The document is read through `LayoutGateway::find()`
  and written with `LayoutDocument::toJson()`. Languages are codes.
- Import (`ContentTransfer::importPages`): after the page is created or matched, the `layout` of
  each translation row follows the three-case rule below, inside the row's transaction and with
  the page row locked.
- Ownership is rebuilt from the page the import just created or matched, so identity survives
  different database ids.
- Block instance ids are preserved; they are document-internal.

**Three cases on import (F78).** Whether the key is there matters as much as what it holds.

| The translation row's `layout` | What the import does | Run summary |
|---|---|---|
| A JSON string | Decoded with `fromJson()`, its ids resolved, validated and saved. It replaces the destination layout of that page and language, or creates it. | `layout_saved` |
| Explicitly `null` | The destination layout of that page and language is deleted, if there is one. | `layout_deleted` |
| Absent, which only an export made before layouts existed is | The destination layout is left exactly as it is. | `layout_untouched` |

- Absent and `null` are told apart with `array_key_exists('layout', $payload)`. A current export
  writes the key for every translation row, so only an older file lacks it.
- Why `null` deletes: an export is the state of its store. A language whose layout was never
  saved exports `null`. Importing that into a store that has a layout for the language has to
  reproduce the exported state, or a restore would keep a layout the store no longer had.
- Why absent keeps: an older file says nothing about layouts. Reading its silence as an order
  to delete would make every restore of an old export drop layouts.
- The rule applies when the row is created or updated. With the `skip` strategy and an existing
  page or template, nothing is touched in any of the three cases.
- A deletion takes the same locks as any layout change (§5.2): the references of the existing
  layout are locked, the new set is empty, and then the layout is deleted. A dangling image in
  it does not block the deletion.
- The dry run reads the same rows, reports the same three outcomes, and writes nothing.
- A translation row that fails for another reason leaves its layout untouched in all three
  cases.
- The template section follows the same rule for the `layout` member of a template payload.

**Templates are a `BuilderTransfer` section**, registered in the Builder module config.

- Rows are `{ source_id, payload: { name, status, thumbnail_media_id, layout } }`, the template
  create shape. `layout` is the same JSON string.
- Import matches existing templates by name, honours the `update` or `skip` strategy, replays
  through the template actions, and records the id in the remap ledger (`builder`, `templates`).

**Layouts travel as JSON text (F70).** In the file, `layout` is a string and not a nested
object. It holds the document exactly as `LayoutDocument::toJson()` writes it (§4.5). The reason
is the export reader. It decodes the whole file into associative arrays (§1.62), in which an
empty object and an empty array are the same value, so a layout carried as an object would come
back changed. On import the text goes through the same entry point as an API request,
`LayoutDocument::fromJson()`. The store-scoped ids are then resolved on the decoded tree, the
tree is validated, and the canonical text is stored. Text that is not JSON fails the row with
`layout_invalid:layout_json`. A `layout` that is an object instead of a string fails the row in
the same way.

#### What changes in the shared export format (F65)

Signing changes the shared export file. Rev 6 wrote that every export is signed and, in another
place, that signatures are outside the scope of other modules. Both are true once two things are
told apart. **Signing and checking apply to every export and import that passes through the
standard runner. Using the result to decide anything is, in this plan, limited to layouts.**

| Item | Change | Where |
|---|---|---|
| Envelope | One optional key, `signature`. The envelope version stays 1. | `TransferFormat::KEY_SIGNATURE` |
| Export | Every module exported through the runner is signed. Thirteen modules. | `ModuleTransferRunner::envelope()` |
| Import | The signature is verified after decoding and before the first write. The result is passed to the module. | `ModuleTransferRunner::run()` |
| Preview | The same verification, reported. | `ModuleTransferRunner::preview()` |
| Options | One property, `provenanceVerified`, with a default of false. It is created in one place (§1.51). | `ImportOptions` |
| Identity | A lookup that reads the uuid and creates nothing. | `InstallationIdentity::find()`, new |
| Signature code | A new support class. | `TransferEnvelopeSignature` |
| Modules | No module's transfer implementation changes. The thirteen `importRows()` methods are untouched and none of them reads the new property in this plan. | none |
| Catalog | Has its own export format and endpoints, which do not pass through the runner (§1.55). It is not signed and not changed. | none |
| Documentation | Gains `source_tenant` and `signature`. | `docs/transfer.md` |

This is a change to shared code that thirteen modules use. It is not made implicitly. It is
listed here, it belongs to Step A4, and it is built only when A4 begins (§13).

**Legacy files and compatibility.**

| File | Read by | Result |
|---|---|---|
| An older export, without `signature` | New code | Valid, as today. `unverified`, with the warning `provenance_unverified`. Every module resolves its references exactly as before. |
| A new export, with `signature` | Older code | Valid. The older reader checks `format`, `module`, `version` and `sections` by name and ignores every other key (§1.50), as it already does for `source_installation` and `source_tenant`. |
| A new export, with `signature` | New code, signature valid | `verified`. Recorded in the run summary. |
| Envelope version | | Stays 1. `signature` is optional, as `source_installation` was before it. |

**Order of operations in an import (F65).**

```
run()
 1  decode the upload: JSON, format, module, version, sections       no database access
 2  structure check: declared sections, row cap                      no database access
 3  verify the signature                                             reads one row, writes nothing
 4  narrow `identified` by store                                     no database access
 5  acquire the import lock                                          the first database write
 6  replay the rows through the module's actions                     the first module import action
 7  write the audit row
```

- Verification is step 3. The first database write is step 5 and the first module import action
  is step 6, as in the runner today (§1.52).
- Step 3 decodes the upload a second time, with objects kept distinct from arrays, for the
  canonical form. It reads the identity row and creates nothing, through the new `find()`
  (§1.53).
- `preview()` runs steps 1 to 3 and reports the result.
- A signature that does not verify never stops an import. It sets `provenanceVerified` to false
  and adds a warning.

#### Whom a signature can be trusted by (F64)

The importing installation trusts one signer: itself.

A raw number is admitted only for a file of this installation and this store (next subsection).
A file from another installation never gets that tier, whatever it carries. So no installation
ever needs to trust another's key, and this plan builds nothing for that: no registry of keys,
no key exchange, no public key in a file.

| Item | Rule |
|---|---|
| Algorithm | HMAC-SHA-256. The message is `baxela.module-export/v1` followed by the canonical JSON of the file without its `signature` key. The result is a 64-character lowercase hex string. |
| Canonical form | The upload decoded with objects kept distinct from arrays, object keys sorted, lists left in order, and encoded with fixed options. Reformatting the file or reordering its keys does not change it. Changing any value does. |
| Key | `K = HMAC-SHA-256(key = the application key, message = "baxela.module-export/signing-key/v1" + the installation uuid)`. |
| Key storage | Nowhere. `K` is derived when it is needed and dropped. Its inputs are `APP_KEY`, in the server environment, and the uuid in `transfer_installation`. Reading the database, or every exported file, is not enough to compute it. |
| Which uuid | Always the importing installation's own uuid, read from its own row. Never the uuid the file claims. |
| Verification key | The importing installation's own `K`. No other key is ever used to verify. |
| Key distribution | None. No key is sent, published or carried in a file. |
| Identity binding | The uuid is bound twice. It is an input of `K`, and it is inside the signed message as `source_installation`. A file verifies only if it was signed with the key of the uuid it names, and only if that uuid is the importer's own. |
| Key substitution | Not possible. The file carries no key, and the verifier selects its key without reading the file, beyond the signature itself. A key added to the file is ordinary payload. It is ignored, and because it changes the signed content it voids the signature. |
| Rotation | `transfer:reset-identity` replaces the uuid and so replaces `K`. Changing `APP_KEY` does the same. Every file signed before the change then fails verification. It still imports. Only raw-number resolution is refused for it. Exporting again restores it. There is no periodic rotation, because no key is distributed. |
| Revocation | Rotation is revocation. It invalidates every earlier signature at once. There is no per-file revocation, and none is needed: a valid signature grants nothing beyond what the importer's own permissions in its own store already allow. |
| Unknown key | A signature that does not verify under the importer's `K` is `unverified`. A file without a signature is `unverified`. Neither can authorise a raw number. |
| An installation that has never exported | Has no identity row and so no `K`. Every file is `unverified`. Verification reads and does not create the row. |
| Another installation | Can never produce a signature this installation accepts. That is intended. |
| A database clone | Shares the uuid and `K` until `transfer:reset-identity` runs, which is already the mandatory first step on a clone (§1.18). |
| What a valid signature proves | That the file was produced by someone holding this installation's application key and uuid, and has not changed since. |
| What it does not prove | That the content is safe. The file is validated like any upload. It also does not stop someone who holds the application key and the database, who can already do anything. |

`TransferEnvelopeSignature` is a new support class in `Modules\Core\Support\Transfer` with
`sign()` and `verify()`. The comparison uses `hash_equals()`.

**Why not public keys.** A public-key design would let one installation trust another's exports.
It would need a registry of installation keys, a way to distribute them, a way to revoke them,
and a rule for a file that presents an unknown key. Nothing in this plan gains from that, because
no file from another installation is ever resolved by raw number. Such a registry is deferred
(§14). If it is ever built, one rule is already fixed here: **an unknown key never authorises
raw-number resolution.**

**The signature is checked for every standard export and import. Whether the result is used is a
separate decision.** For the other modules' own references, raw-id resolution is unchanged in
this plan (§0). Applying the result there is the owner's separate decision.

#### Store-scoped ids in an exported layout (F48, F59)

Three kinds of value in a layout belong to the store that exported it: media ids, the
`category_id` and `brand_id` of binding queries, and the `category_slug`. The export carries
them as they are stored, which is what the standard asks for. On import each one is resolved
before anything is written, by one small support class in Core,
`Modules\Core\Support\Transfer\StoreScopedIdImport`, used by both `ContentTransfer` and
`BuilderTransfer`.

A raw number is admitted only when all three conditions hold:

| Condition | Checked by |
|---|---|
| The file's signature verifies under this installation's key | The runner, as `provenanceVerified` |
| The file names this installation | `StoreScopedIdImport`, comparing the file's uuid with `InstallationIdentity::current()` |
| The file names the importing store | The runner. For a file of this installation it sets `identified` to false unless the file's `source_tenant` equals the importing store's slug (§1.16). The slug is inside the signed file, so it cannot be edited. |

```
rawNumberAdmitted =
       options.provenanceVerified
   &&  options.identified
   &&  options.sourceInstallation === InstallationIdentity::current()
```

| File | What runs |
|---|---|
| All three conditions | The standard resolver, unchanged: a recorded mapping, a natural key where the kind has one, then the raw number if the row exists |
| Any other file | The standard resolver with **both raw switches off**: `identified` false and `allowRawIds` false, on a copy of the options. A recorded mapping is still honoured. Otherwise the reference is unresolved |

- The request flag `allow_raw_ids=true` does not reach the raw tier for a layout. A number from
  another store or installation, or from an edited file, can only be a coincidence.
- The mapping tier does not need the signature. A mapping can only ever name a row of the
  importing store, because the ledger is scoped to that store (§1.37) and the row is probed in
  that store.
- The dry run performs the same resolution, which only reads, and reports the same outcome.

**Tenant scoping stays enforced, whatever the file says (F59).**

| Layer | Rule |
|---|---|
| Who may import | A signed-in user who holds `{module}.admin.data.import` and is a member of the store named in `X-Tenant-Id` (§1.39). Such a user can already change every reference of that store through the admin endpoints. |
| Mapping ledger | Scoped to the importing store (§1.37). |
| Existence probes | `MediaGatewayInterface::findById()`, `categoryExists()`, `brandExists()` and `postCategorySlugExists()` all run under the importing store's tenant scope. A row of another store does not exist for them. |
| Writes | Every row the import writes is tenant-stamped. |
| Import lock | Held per store (§1.38). |

A file with a false identity can therefore never read or attach a row of another store. Before
the signature, the most it could do inside the importing store was to attach an unrelated row
with the same number. The signature removes that as well.

What happens to an unresolved reference depends on the kind:

| Kind | Unresolved reference |
|---|---|
| Media: layout images and template thumbnails | Nulled with a warning: `ref_unresolvable_legacy:media.media:<id>`, or `unknown_media:<id>` when the raw tier applied and the medium is missing. Every other property of the field, such as `alt`, is kept. |
| `category_id`, `brand_id` | The row fails: `layout_invalid:binding_ref:<provider>:<id>`. The query cannot hold `null` there (§3.4), and the same number would name an unrelated row. The post import already treats an unresolved product this way (§1.35). |
| `category_slug` | Looked up in the importing store through `postCategorySlugExists()`. If no post category has that slug, the row fails: `layout_invalid:binding_ref:content.posts:<slug>`. Nulling it would widen the list to every post. |

- A media id that resolves but is no longer active in the importing store, because it was
  deleted between the lookup and the save, is nulled with the same warning instead of failing
  the row.
- A recorded mapping for `catalog.categories` or `catalog.brands` is used when the ledger has
  one. Whether the Catalog import writes those two entities is confirmed at the start of Step
  A4. If it does not, the mapping tier is empty for them and the raw tier decides.

**No media importer exists (F54).** Thirteen modules implement the transfer standard and Media
is not one of them (§1.14). No file carries a medium, and nothing ever records a media mapping.
An import can therefore never assume that a medium exists in the destination, in the same
installation or in another. A media number without a recorded mapping is nulled with a warning,
and the merchant chooses a new image. Matching an imported image by its content hash is possible
in principle (§1.12) and is not in this slice (§14).

**D11 (F61, F65, F68).** This section is the proposal that became D11; the owner approved it on
2026-12-06, and it is implemented in Step A4, scheduled after Phase D. Approving D11 approved
this section as a whole, including the one optional key it adds to the shared export format.
The three conditions above keep out a file from another store and an edited file. If the owner
ever chooses to admit raw numbers from another installation as well, the comparison with the
local installation is the one line that changes.

| Other case | Behaviour |
|---|---|
| Unknown block type | The row fails: `layout_invalid:unknown_block_type:<type>` |
| Schema version the installation does not know | The row fails: `layout_invalid:unsupported_schema:<type>@<n>` |
| Any other invalid layout | The row fails; nothing partial is written |
| A `layout` that is not JSON text, or not a string | The row fails: `layout_invalid:layout_json` |
| Per-row failure | Recorded; the section continues |
| Tenant isolation | The import runs in the store's tenant mode; every write is tenant-stamped |

Builder's data endpoints get `builder.admin.data.*` permissions, and Builder is added after
Content in the recommended whole-install order. The tests of this section are T1 to T19, K1
to K9 and U1 to U8 in §12.

---

## 8. API and authentication

Every admin route runs `auth:sanctum` and `PermissionMiddleware`. The permission is the route
name without `api.`.

### 8.1 Content module (`/api/v1/content`)

| Method and path | Route name | Body | Result |
|---|---|---|---|
| GET `admin/pages` | `content.admin.pages.list` (existing) | | unchanged |
| POST `admin/pages` | `content.admin.pages.create` (existing) | `content` now nullable | page |
| GET `admin/pages/{id}` | `content.admin.pages.show` (existing) | | unchanged |
| PATCH `admin/pages/{id}` | `content.admin.pages.update` (existing) | unchanged | page |
| PATCH `admin/pages/{id}/status` | `content.admin.pages.status` (new) | `{ "status" }` | page |
| DELETE `admin/pages/{id}` | `content.admin.pages.delete` (existing) | | transaction; deletes layouts |
| GET `admin/pages/{id}/layouts/{language}` | `content.admin.pages.layout.show` (new) | | `{ "revision", "layout", "media" }`; revision 0 when never saved |
| PUT `admin/pages/{id}/layouts/{language}` | `content.admin.pages.layout.update` (new) | `{ "revision", "layout" }` | same shape; 409 stale, 422 invalid, 404 |
| POST `admin/pages/{id}/layouts/{language}/apply-template` | `content.admin.pages.layout.apply-template` (new) | `{ "template_id", "revision" }` | same shape; 409, 404 |
| GET `public/pages/{slug}` | `content.public.pages.show` (existing) | | adds `layout` (or null) and `media` |

`media` is the map of media id to `{ url, variants }` for every image the layout references.
Ids that no longer resolve, because they are missing or retired, are absent from it.

- The two bodies that carry a layout are envelopes, and `layout` is decoded as written in §4.5.
  `revision` is an integer of 0 or more, and 0 is right only for a language that was never saved.
  A stale `revision` gives 409 and a malformed one 422, before any document is decoded.

### 8.2 Builder module (`/api/v1/builder`)

| Method and path | Route name | Body | Result |
|---|---|---|---|
| GET `admin/blocks` | `builder.admin.blocks.list` | | block manifests |
| GET `admin/context` (rev 5) | `builder.admin.context.show` | | `{ "store": { "name", "currency": { "code", "symbol", "is_symbol_right", "decimal_places" } } }`, with `currency` null when the store has none marked default |
| POST `admin/bindings/resolve` | `builder.admin.bindings.resolve` | `{ "sources": [...], "locale" }` | `{ results: [...] }`; budget in §3.4 |
| GET `admin/templates` | `builder.admin.templates.list` | | templates, each with `thumbnail` |
| POST `admin/templates` | `builder.admin.templates.create` | `{ name, status, thumbnail_media_id, revision: null, layout }` | template |
| GET `admin/templates/{id}` | `builder.admin.templates.show` | | template with `revision`, `layout` and `media` |
| PATCH `admin/templates/{id}` | `builder.admin.templates.update` | `{ name, status, thumbnail_media_id, revision, layout }` | template; 409 stale |
| DELETE `admin/templates/{id}` | `builder.admin.templates.delete` | | 204 |
| POST `admin/templates/from-page` | `builder.admin.templates.from-page` | `{ name, thumbnail_media_id, page_id, language }` | template |
| `admin/data/*` (Step A4) | `builder.admin.data.*` | | transfer endpoints, built with §7.4 |

- One `TemplateRequest` serves create and update. `revision` is null on create and an integer of
  0 or more on update. `name`, `status` and `thumbnail_media_id` are validated from the decoded
  envelope, before the document (§4.5).
- The context endpoint gives the editor what it needs to build `ctx` for the canvas and the
  preview (§3.7): the store's name and its default currency, read through
  `CoreGatewayInterface::getDefaultCurrency()`. The editor loads it once per session. It exists
  because the editor cannot call the public currency endpoints: a store without a verified
  domain has no public identity (§1.27).
- The existing import preview endpoints of every module gain `provenance` and the warning
  `provenance_unverified` with the signature (Step A4).

### 8.3 Authorization

Each permission follows the resource it modifies.

| Permission | Lets a user |
|---|---|
| `content.admin.pages.layout.show` | View a page layout |
| `content.admin.pages.layout.update` | Save a page layout |
| `content.admin.pages.layout.apply-template` | Apply a template to a page, if the user also holds `builder.admin.templates.show` |
| `content.admin.pages.status` | Publish or unpublish |
| `builder.admin.templates.list`, `.show` | View templates |
| `builder.admin.templates.create`, `.update`, `.delete` | Manage templates |
| `builder.admin.templates.from-page` | Create a template from a page, if the user also holds `content.admin.pages.layout.show` |
| `builder.admin.blocks.list`, `builder.admin.bindings.resolve`, `builder.admin.context.show` | Use the editor |

- **Applying a template reads the template (F46).** The route permission covers the page. The
  request's `authorize()` additionally requires `builder.admin.templates.show`, so a user who
  cannot view templates cannot apply one by id. Both checks are tested in both directions.
- **Creating a template from a page reads the page layout.** The request's `authorize()`
  additionally requires `content.admin.pages.layout.show`.
- A user who can manage templates but not pages cannot change any page.
- Every new route gets its permission row from `SyncPermissionsAction`.
- Store owners are covered: `content.admin.*` already exists, and `builder.admin.*` is added to
  `TENANT_OWNER_WILDCARDS` and backfilled with `seedTenantRoles()`, which is idempotent.
- The binding endpoint takes the store from `X-Tenant-Id` under `AuthorizeTenantAccess`, so
  membership, selected store and resolved store are the same thing by construction.

### 8.4 Builder authentication

The builder uses the same flow as the admin panel
(`apps/admin/src/features/auth/sign-in/hooks/use-sign-in.ts`):

1. `POST /api/v1/auth/public/auth/signin` returns a Sanctum bearer token and the user's
   memberships.
2. Two-factor, when required: `POST /api/v1/auth/public/auth/2fa/verify`. Forced enrollment sends
   the user to the admin panel.
3. The token is kept in `localStorage`; no cookies.
4. The selected store is sent as `X-Tenant-Id` on every admin request.
5. A 401 clears the session and returns to sign-in.
6. Permissions shown in the builder are presentation only; the backend stays authoritative.

The origin the builder calls, and how its own origin reaches `CORS_ALLOWED_ORIGINS`, are in
§8.6.

Builder app routes: `/sign-in`, `/pages`, `/pages/{pageId}/edit?lang=`,
`/pages/{pageId}/preview?lang=`, `/templates`, `/templates/{templateId}/edit`.

### 8.5 Preview data path (F47)

Preview needs no new endpoint and is not a second rendering pipeline. It runs the same three
steps as the storefront, `parseDocument`, the binding resolution and `BlockRenderer`, inside the
builder.

| Need | Source | Permission |
|---|---|---|
| Is the page a draft, and what is its title? | `GET /api/v1/content/admin/pages/{id}` | `content.admin.pages.show` |
| The saved layout of the previewed language, and its media URLs | `GET /api/v1/content/admin/pages/{id}/layouts/{language}` | `content.admin.pages.layout.show` |
| Live data for bound blocks | `POST /api/v1/builder/admin/bindings/resolve` | `builder.admin.bindings.resolve` |
| The store's default currency, for `formatMoney` | `GET /api/v1/builder/admin/context` | `builder.admin.context.show` |

- The preview route requires sign-in and sends `Cache-Control: private, no-store`.
- It is rendered in the browser with the same block components. `ctx.isEditing` is `false`;
  the Puck canvas passes `true`.
- The preview is wrapped by `InertBlockCapabilitiesProvider`, like the canvas (§3.7). A
  newsletter form in the preview makes no request.
- Prices are formatted in the store's base currency (§3.7).
- A draft page is only ever fetched through admin endpoints. Nothing is written for a public
  route, so the storefront keeps returning 404 for a draft (§7.2).
- The preview shows the saved layout, like the storefront does.

### 8.6 Builder API origin (F73)

**The contract is one absolute base URL, called cross-origin.** The builder is a browser
application. All of its backend calls are made by browser code, to the backend's own origin. Its
Next.js server never proxies an API call. That is how the admin panel and the storefront's
browser code work (§1.57), and it matches the repository: no Baxela application shares an origin
with the API (§1.56). A same-origin proxy was considered and not chosen. It would add a second
origin for one API, and a second place to configure.

**The variable.** There is one variable, `NEXT_PUBLIC_API_BASE_URL`. Its value is the backend's
public origin including the `/api/v1` prefix.

| Environment | Value | Set by |
|---|---|---|
| Development, compose | `http://localhost:${BACKEND_APP_PORT:-8085}/api/v1` | `docker-compose.yml`, the `builder` service's `environment`. The dev server reads it when it starts. |
| Development, without Docker | The same value when the variable is absent, with one warning | `apps/builder/.env.local` |
| Production | Required. No default. It is the value the storefront image is built with (`docker-compose.prod.yml:166`). | `docker-compose.prod.yml`, the `builder` service's `build.args`. Next inlines it into the browser bundle at build. |

**Resolution, in `apps/builder/src/api/base-url.ts`.**

```
resolveApiBaseUrl(raw, nodeEnv) -> URL
  1  trim whitespace
  2  parse it. The protocol must be http or https, and a host is required
  3  no username, no password, no query, no fragment
  4  the path must be exactly "/api/v1", with or without one trailing slash
  5  when raw is absent:
         nodeEnv is "production"  → throw, naming the variable
         otherwise                → "http://localhost:8085/api/v1", with one warning
```

- In a production build the function is called in `next.config.ts`, so a missing or malformed
  value fails the build. It cannot reach a running container.
- The same function checks `NEXT_PUBLIC_STOREFRONT_URL`, the origin the builder opens for "view
  on the storefront". It must be an origin with no path.
- Why not `VITE_API_BASE_URL`: that name belongs to Vite, and the builder is a Next.js app.
- Why no `SERVER_API_BASE_URL`: the builder makes no API call from its server. The editor, the
  canvas and the preview all run in the browser (§8.5). If a server-side call is ever added, it
  gets its own variable with the storefront's defaults: `http://web:80/api/v1` in development
  and `http://backend-nginx/api/v1` in production.

**The client, `apps/builder/src/api/client.ts`.** It is written on the storefront's
`lib/api/client.ts`: `fetch` with an abort signal.

| Item | Rule |
|---|---|
| Headers on every request | `Authorization: Bearer <token>`, `X-Tenant-Id` (the selected store), `Accept-Language` (`en` or `fa`), `Accept: application/json`, and `Content-Type: application/json` when there is a body. |
| Cookies | None. `credentials` is `omit`. The backend has `supports_credentials` set to false (§1.58). |
| Timeouts | 15,000 ms by default, the storefront's value. 5,000 ms for `bindings/resolve`, whose budget for provider statements is 2,500 ms (§3.4). The client's timeout is what ends the editor's wait when the server does not answer. Each request carries an `AbortController`. |
| Retries | None. A write is never sent twice. |
| Network failure | A `TypeError` from `fetch` becomes the message "The API at `<origin>` could not be reached", with the origin shown. A wrong base URL and a missing CORS entry both end here, and the message says which origin was tried. |
| 401 | Clears the session and returns to sign-in (§8.4). |
| 422 | Shows the error codes of §3.5 next to the block. |

**Cross-origin permission.** The backend allows exact browser origins (§1.58). The builder's
origin is added in both environments:

| Environment | Added to `CORS_ALLOWED_ORIGINS` | Where |
|---|---|---|
| Development | `http://localhost:3001` and `http://127.0.0.1:3001` | `apps/backend/.env`, and `apps/backend/.env.example` |
| Production | The builder's exact origin, for example `https://builder.example.com` | The backend's production environment. `infrastructure/docker/production/README.md` lists it next to the storefront and admin origins. |

The browser sends a preflight before every write, because of the `Authorization` and `X-Tenant-Id`
headers. `allowed_headers` is `['*']`, so the preflight answers them.

**Content Security Policy (F73, F76).** The builder sets its own headers in `next.config.ts`,
as the storefront does. The storefront allows any `https:` host for images
(`apps/storefront/next.config.ts:50–54`, §1.67). The builder is an internal editor behind a
sign-in, so it allows less: only the origins it is configured with.

| Directive | Value |
|---|---|
| `default-src` | `'self'` |
| `script-src` | `'self'`, `'unsafe-inline'`, and `'unsafe-eval'` in development only. Erratum (phase C review, 2026-12-06): this row was missing from the table; without it browsers fall back to `default-src 'self'`, Next's inline bootstrap scripts are blocked, and hydration fails — verified live in the phase C gate. It matches the storefront's own CSP (`apps/storefront/next.config.ts`). |
| `style-src` | `'self'`, `'unsafe-inline'` |
| `connect-src` | `'self'` and the API origin |
| `img-src` | `'self'`, `data:`, `blob:`, the API origin, the storefront origin, and every origin of `BUILDER_MEDIA_ORIGINS` |
| `frame-ancestors` | `'none'` |

**Media origins (F76).** The image URLs of a layout come from the backend's storage disk, and
the backend supports an S3 disk (`config/filesystems.php:64–75`, §1.66). So an image can be on
an origin that is neither the API's nor the storefront's.

| Item | Rule |
|---|---|
| Variable | `BUILDER_MEDIA_ORIGINS`, a comma-separated list of exact origins. It is read at build time, because Next.js bakes the headers into the build. |
| Validation | Each entry is parsed by the function that checks the storefront origin. A wildcard, a bare scheme such as `https:`, a path, a query or credentials fail the build, and the message names the entry. |
| Development | Empty by default. The API origin is always in `img-src`, which covers a store on the `public` disk when `APP_URL` has the origin of the API. |
| Production | One entry for each origin that the store's media URLs use. |
| How the origins are found | `php artisan builder:media-origins`. For each disk the Media module can use, it prints the origin of the URL that `Storage::disk($disk)->url()` returns. That is the call the gateway makes (§1.66), so the answer cannot drift from the real URLs. |
| If an origin is missing | The editor listens for the browser's `securitypolicyviolation` event. It shows a banner with the blocked origin and the sentence "Add it to `BUILDER_MEDIA_ORIGINS` and rebuild the builder", and reports `media_origin_blocked` through the diagnostics channel. A missing origin is seen on first use, not as a silent broken image. |

**Compose files and images.** Written out in §10.3.

**Tests.** Q1 to Q22 in §12.

---

## 9. Storefront rendering

### 9.1 Pipeline

```
page payload ─▶ parseDocument (zod) ─▶ resolveBindings (server-only) ─▶ BlockRenderer ─▶ blocks
```

| Module in `@baxela/block-kit` | Responsibility |
|---|---|
| `document` | Types, zod schemas, `parseDocument`, limits |
| `server` | `collectBindings`, `resolveBindings`, providers; imports `server-only` |
| `render` | `BlockRenderer`: registry lookup, schema migrations, rich-text sanitizing, unknown-type skip |
| `sanitize` | `sanitizeRichText` and its one configuration, built from `contracts/rich-text.json` (§3.7) |
| `capabilities` | The client-only capabilities context, `InertBlockCapabilitiesProvider` and `useBlockCapabilities` |

A CI check fails the build if `@baxela/block-kit` or `@baxela/blocks` depends on
`@puckeditor/*`.

### 9.2 The same block in both hosts

```tsx
// apps/storefront/app/[locale]/(shop)/pages/[slug]/page.tsx — Server Component
const currency = await resolveDisplayCurrency(locale);
const resolved = await resolveBindings({ document: page.layout, tenantHost, locale });

// One reporter per request, and one constructor that builds baseCurrency, displayCurrency
// and formatMoney (§3.7). Both calls get the reporter (F81).
const report = reportCurrencyFailure;
const money = createMoney(
  resolveMoneyContext(toSettings(currency.base), toSettings(currency.currency), currency.rate,
                      report),
  (minorUnits, target) =>
    format.number(minorUnits / 10 ** target.decimalPlaces, currencyNumberOptions(target)),
  report,
);

return (
  <LiveBlockCapabilitiesProvider>                            {/* "use client"; serialisable props */}
    <BlockRenderer
      document={page.layout}
      resolved={resolved}
      ctx={{ locale, dir, isEditing: false, ...money, storeName,
             href: (path) => `/${locale}${path}` }}
    />
  </LiveBlockCapabilitiesProvider>
);
```

- Without a usable rate the context is `base`. Then `money.displayCurrency` is the base code,
  and `money.formatMoney` formats in the base currency. Both come from the same object (§3.7).
- The host formatter is given the currency on every call. It does not use the request's
  registered `"price"` format, so it cannot label a figure with a currency other than the one
  handed to it.

```tsx
// apps/builder/src/editor/puck-adapter.ts — client
function canvasRender(Block) {
  return ({ id, puck, editMode, ...fieldProps }) => {
    const data = useCanvasBlockData(id);                  // client hook; fed by the binding endpoint
    return <Block props={fieldProps} data={data} ctx={canvasCtx} />;
  };
}
// The canvas tree is wrapped once in <InertBlockCapabilitiesProvider> and in the
// editor's navigation guard, which cancels clicks on links (§3.7). The canvas
// context gets its money values from createMoney() too, with the rate "1" and the editor's
// reporter passed to both calls. It is built once per editing session (§3.7).
```

### 9.3 Caching

- `apiFetch` forwards request options to `fetch` (`apps/storefront/lib/api/client.ts:105`). The
  page request and every binding request pass `cache: "no-store"`.
- The `revalidate = 60` export in `app/[locale]/layout.tsx` does not cache a `no-store` request
  and is inert on dynamic routes.
- No invalidation, outbox or revalidation endpoint is needed. If ISR is introduced later, layout
  saves will need an authenticated invalidation call outside the database transaction.

### 9.4 Server and Client Components

| Block | Rendering |
|---|---|
| Hero, RichText, CategoryShowcase, BrandRow, FeaturedPosts, PromoBanner | Server |
| FAQ | Server, using native `<details>` |
| ProductGrid | Server. The existing product card uses storefront contexts (`useFormatter`, `useCurrency`), so the block has its own tile and receives formatted prices through `ctx.formatMoney` |
| Newsletter | Server wrapper with a Client Component for the form |

### 9.5 Storefront changes

- `pages/[slug]/page.tsx`: when `page.layout` is not null, resolve bindings and render
  `BlockRenderer` after the breadcrumb; otherwise legacy rendering.
- `lib/api/types.ts`: `layout` and `media` on `ApiPage`.
- `next.config.ts`: `transpilePackages` for both packages.
- `app/globals.css`: `@source` for `packages/blocks/src`, so Tailwind generates the block
  classes.
- `package.json`: `isomorphic-dompurify` changes from `^4.4.0` to exactly `4.4.0`, the pin the
  packages use (§3.7).
- A new `LiveBlockCapabilitiesProvider` (§3.7). The existing `NewsletterForm` of the storefront
  keeps calling the endpoint as it does today.
- No CSP change.

---

## 10. Workspace and deployment

### 10.1 Inventory

| Area | Today |
|---|---|
| Root tooling | No `package.json`, workspace file or lockfile |
| `apps/admin` | Own lockfile; pnpm 11.21.0 in CI, `pnpm@10` in its Dockerfile, 10.31.0 locally |
| `apps/storefront` | Own lockfile; pins `pnpm@11.21.0`; `output: "standalone"`; no `transpilePackages` |
| `apps/backend` | npm for Vite assets only; its `package.json` has no name |
| Production images | Repo-root context, but each `Dockerfile.dockerignore` admits only its own app |
| Dev containers | Mount only `apps/<app>`; install when `pnpm-lock.yaml` is newer than a stamp file |
| CI | Per-app installs and lockfile cache keys; the e2e job boots the compose stack |
| Git ignore | No root `node_modules` rule |

### 10.2 Decision (D6)

```yaml
# pnpm-workspace.yaml
packages:
  - apps/storefront
  - apps/builder
  - packages/*
```

Admin and backend are not listed and stay as they are. The root `package.json` pins
`pnpm@11.21.0`. The storefront's lockfile and workspace file are removed, leaving one root
lockfile. The root `.gitignore` gains `node_modules/`.

### 10.3 Required changes

| File | Change |
|---|---|
| `infrastructure/docker/production/storefront/Dockerfile` and its ignore file | Admit the root manifests and `packages/**`; install at the root; `pnpm --filter storefront build`; copy `.next/standalone/apps/storefront/…`; run `node apps/storefront/server.js` |
| `infrastructure/docker/production/builder/` | New `Dockerfile` and ignore file on the storefront pattern: repo-root context, `ARG NEXT_PUBLIC_API_BASE_URL`, `ARG NEXT_PUBLIC_STOREFRONT_URL` and `ARG BUILDER_MEDIA_ORIGINS`, standalone output, `node apps/builder/server.js`, port 3000, non-root user |
| `infrastructure/docker/develop/{storefront,builder}/` | Mount the repo root; stamp check against the root lockfile; anonymous volumes for each `node_modules` |
| `docker-compose.yml` | `storefront` and new `builder` services (`frontend` profile). `builder` publishes `${BUILDER_DEV_PORT:-3001}:3000` and receives `NEXT_PUBLIC_API_BASE_URL: ${NEXT_PUBLIC_API_BASE_URL:-http://localhost:${BACKEND_APP_PORT:-8085}/api/v1}`, `NEXT_PUBLIC_STOREFRONT_URL` and `BUILDER_MEDIA_ORIGINS`. It depends on `web`. The `admin` service's `environment` gains `VITE_BUILDER_URL: ${VITE_BUILDER_URL:-http://localhost:${BUILDER_DEV_PORT:-3001}}`. |
| `docker-compose.prod.yml` | New `builder` service: image `baxela/builder:production`, build arguments `NEXT_PUBLIC_API_BASE_URL: ${NEXT_PUBLIC_API_BASE_URL}`, which is the variable the storefront image uses, and `BUILDER_MEDIA_ORIGINS: ${BUILDER_MEDIA_ORIGINS:-}`, and port `${BUILDER_PORT:-8083}:3000`. It is reached through the operator's reverse proxy, like the other three ports. The `admin` service's `build.args` gains `VITE_BUILDER_URL: ${VITE_BUILDER_URL}`. |
| `infrastructure/docker/production/admin/Dockerfile` | `ARG VITE_BUILDER_URL` and `ENV VITE_BUILDER_URL=$VITE_BUILDER_URL`, beside the seven existing arguments and before `pnpm build` (`:20–36`). Without these two lines the compose argument never reaches Vite (§1.68). |
| `apps/backend/.env.example`, and `apps/backend/.env` on each development machine | `CORS_ALLOWED_ORIGINS` gains `http://localhost:3001` and `http://127.0.0.1:3001` |
| `infrastructure/docker/develop/README.md`, `infrastructure/docker/production/README.md` | The URL tables gain the builder row. The production note on `CORS_ALLOWED_ORIGINS` gains the builder origin. The production README gains a paragraph on `BUILDER_MEDIA_ORIGINS` that names `builder:media-origins` as the way to find the values. |
| `apps/builder/.env.example` | `NEXT_PUBLIC_API_BASE_URL=http://localhost:8085/api/v1`, `NEXT_PUBLIC_STOREFRONT_URL=http://localhost:3000` and `BUILDER_MEDIA_ORIGINS=` |
| `.env.example`, `.env.production.example` | Gain `VITE_BUILDER_URL`, as `http://localhost:3001` and `https://builder.example.com`, and the production example gains `BUILDER_MEDIA_ORIGINS=` |
| `apps/admin/.env.example`, `apps/admin/README.md`, `apps/admin/src/vite-env.d.ts` | Gain `VITE_BUILDER_URL`: the example line, the row of the variable table and the type declaration |
| `apps/admin/src/shared/lib/builder-url.ts` | New, on the pattern of `storefront-url.ts`. Reads `VITE_BUILDER_URL`, strips trailing slashes and builds `/pages/{pageId}/edit?lang={code}`. Without the variable it returns `undefined`, and the link is not rendered. |
| `.github/workflows/ci.yml`, `e2e.yml` | Root install for storefront; jobs for builder and packages; the admin job is unchanged. One step builds the production builder image without `NEXT_PUBLIC_API_BASE_URL` and expects the build to fail (Q12). One builds the production admin image with `VITE_BUILDER_URL` and checks the bundle (Q22). The e2e job gains the one-worker php-fpm override of tests H and the third media origin of test Q18. |
| `.githooks/commit-msg`, `docs/COMMIT_CONVENTION.md`, `AGENTS.md` | Add the `builder` app scope and a `packages` root scope |
| `.github/workflows/ci.yml`, `e2e.yml` | Root install for storefront; jobs for builder and packages; the admin job is unchanged. One step builds the production builder image without `NEXT_PUBLIC_API_BASE_URL` and expects the build to fail (Q12). |
| `.githooks/commit-msg`, `docs/COMMIT_CONVENTION.md`, `AGENTS.md` | Add the `builder` app scope and a `packages` root scope |

Packages are consumed from TypeScript source through `transpilePackages`, so there is no package
build step. Runtime stages copy only Next's standalone output. `outputFileTracingRoot` is set
to the repo root.

### 10.4 Dependencies

- Both packages declare `react` as a peer dependency and never bundle it.
- Every direct dependency of the builder is pinned to an exact version. `@puckeditor/core` is
  pinned to `0.24.2`.
- `@baxela/block-kit` depends on `isomorphic-dompurify` at exactly `4.4.0`, and the storefront
  takes the same pin, so one lockfile holds one `dompurify` and one `jsdom` (§3.7).
- `@puckeditor/core` depends on `@puckeditor/cli` at `latest`, and only canaries exist. A pnpm
  override in the root `package.json` pins it to `0.25.0-canary.8b6e0f33`. Step 0 checks whether
  core uses the CLI at runtime.

---

## 11. Build order

Each step ends with a gate. Backend work does not depend on the JavaScript workspace. Static
analysis runs before the test suite, per the repository convention.

| Step | Content | Gate |
|---|---|---|
| 0 | Spikes on a throwaway branch (see below) | Written result per question |
| A1 | Backend foundations: the nine block manifests, the four binding manifests and `rich-text.json`; the nullable-`content` migration, with the matching rule in `ContentTransfer`; the Builder module's three tables, with `props` as JSON text and no cast (§4.5); the layout gateway; the request decoder (§4.5); the validator and its three existence probes; the gate test G1 | `composer analyse`, then `composer test`, then `pint`; PostgreSQL leg |
| A2 | Content integration: page layout endpoints, through the request decoder (§4.5), apply-template, the status endpoint, page deletion and language removal under the lock order; `mediaLockKinds()` and `withReferenceRowLock()` (§3.6) | The same gate, plus the media tests and the JSON identity tests of §12 |
| A3 | Editor endpoints: `admin/blocks`, `admin/context`, `admin/bindings/resolve` with its time limit, the request lifecycle of its budget (§3.4) and its test-only fault provider (§12, tests H), and the template endpoints | The same gate, plus the binding and currency tests of §12 |
| **A4** | **Everything in §7.4: the export signature in the shared runner, `StoreScopedIdImport`, layouts in the `pages` section, the `BuilderTransfer` section, Builder's data endpoints. D11 is approved (2026-12-06); A4 is scheduled as the last build step, after Phase D.** | The transfer tests of §12 |
| B | Workspace migration, storefront only | CI green; storefront and admin images build; e2e stack boots |
| C | `block-kit`, `blocks`, builder app | Contract fixtures agree; editor saves, reloads and previews; sanitizer output is identical in the canvas and on the server |
| D | Storefront renderer; admin links, with `VITE_BUILDER_URL` in both admin builds; the `builder:media-origins` command; builder API client, base URL and media origins (§8.6); builder Docker services (§10.3) | Checks in §12, including the origin tests Q and the php-fpm tests H |

**The D11 gate (F61, F68) — D11 approved (owner decision, 2026-12-06).**

- D11 is approved as recommended (§13). Step A4 is unblocked and scheduled as the **last build
  step, after Phase D**. Until A4's first commit, no line of §7.4 is written.
- Until A4 begins, pages export and import exactly as they do today, with no `layout`, there is
  no template section, and Builder has no data endpoints.
- D5, that Builder joins the export and import standard, stays approved. D11 decided how a
  layout resolves the ids it carries and, with it, the signature in the shared runner.
- Builder is not released before Step A4 is done. A store export that omitted layouts would
  lose them on restore.
- The gate test G1 stays in the suite until A4's first commit, which removes it and replaces
  it with the transfer tests T1 to T19 and K1 to K9.

**Every transfer-related item and its step (F68).** All of them are in A4.

| Item | Step | Built before D11 is approved |
|---|---|---|
| The envelope key `signature` and `TransferFormat::KEY_SIGNATURE` | A4 | No |
| `TransferEnvelopeSignature` | A4 | No |
| The signature in `ModuleTransferRunner::envelope()` | A4 | No |
| Verification in `ModuleTransferRunner::run()` and `preview()` | A4 | No |
| `ImportOptions::$provenanceVerified` | A4 | No |
| `InstallationIdentity::find()` | A4 | No |
| `StoreScopedIdImport` | A4 | No |
| `layout` in Content's `pages` export and import | A4 | No |
| `BuilderTransfer` and its registration in the Builder module config | A4 | No |
| Builder's data endpoints `admin/data/*` and their permissions | A4 | No |
| Media resolution on import, nulled with a warning | A4 | No |
| Binding-id resolution on import, the row fails | A4 | No |
| Builder in the recommended whole-install order | A4 | No |
| The update of `docs/transfer.md` | A4 | No |
| The transfer tests T1 to T19 and K1 to K9 | A4 | No |
| Each `layout` in a transfer file as JSON text, on export and on import (§7.4, F70) | A4 | No |
| The three-case rule for a null and an absent layout, on import and in the dry run (§7.4, F78) | A4 | No |

**What A1 to A3 may and may not touch (F68).**

| Step | May | May not |
|---|---|---|
| A1 | Change one rule in `ContentTransfer`, so that a page whose `content` is null exports and imports. Store `props` as JSON text (§4.5) | Add a `layout` key to any exported row. Read or write a `builder_*` table. Add a class under `Support\Transfer`. Touch `ModuleTransferRunner`, `TransferFormat`, `ImportOptions` or `InstallationIdentity`. |
| A2 | Make page deletion and language removal delete layouts | Change any import or export |
| A3 | Template create, update, delete and from-page. The data lookup. The context endpoint. | Register a transfer class for Builder. Add a `admin/data/*` route. |

The three existence probes of A1 (`categoryExists`, `brandExists`,
`postCategorySlugExists`) serve the validator's rule on new or changed bindings (§3.4). They are
not transfer code. A4 reuses them.

**The gate test (F68).** Step A1 adds a Pest test, G1, that stays in the suite through A3. It
asserts all of this:

1. `ContentTransfer::exportPages()` returns, for a page with a saved layout, translation rows
   whose payload has no `layout` key.
2. A page file whose translation rows carry a `layout` key, imported with the existing importer,
   creates no row in `builder_documents` and none in `builder_blocks`.
3. The classes `StoreScopedIdImport` and `TransferEnvelopeSignature` do not exist.
4. `TransferFormat` has no constant named `KEY_SIGNATURE`.
5. `InstallationIdentity` has no method named `find`.
6. `ImportOptions` has no property named `provenanceVerified`.
7. No class in the Builder module implements `ModuleTransferInterface`, and the Builder module
   config has no `transfer` key.
8. No route name begins with `builder.admin.data.`.
9. No file exists under `Modules/Builder/app/Transfer/`.
10. `ModuleTransferRunner::envelope()` returns an array without a `signature` key.

G1 is the mechanical check that A1 to A3 implemented nothing of §7.4. It is removed in the first
commit of A4 and replaced by the T and K tests. Removing it earlier fails the review of that
commit, because it is listed here.

**The other open decisions.**

- D8 is decided after the Step 0 demo of the Persian editor. The direction of the editor's
  panels is built in Step C, after that decision.
- D10 stays open. Nothing in this order builds product picking.

Step 0 spikes:

1. **Puck at runtime** in Next 16.3.3: mount, canvas style sync, right-to-left canvas,
   `dictionary` coverage, bundle size, and editing plus serialising every manifest kind. The
   HTML the rich-text field produces for every control it offers is recorded and checked against
   `contracts/rich-text.json` (§3.7).
2. **Persian experience**: a recorded demo of the editor in Persian, as the evidence for D8.
3. **Server Component architecture**: a server block renders with resolved data and `ctx`, a
   client leaf hydrates and uses the capabilities context, the same components render in the
   Puck canvas, and the sanitizer returns the same output in the canvas as on the server for
   the rich-text corpus (§12).
4. **Workspace**: pnpm 11 root workspace with Next standalone output.
5. **CLI**: whether core imports `@puckeditor/cli` at runtime.

Step A1 starts with three things, before any other backend work:

1. The nine block manifests, the four binding manifests and `contracts/rich-text.json`, since
   the PHP validator needs them.
2. **The nullable-`content` migration**, confirmed on PostgreSQL and SQLite on both a fresh
   database and one that already ran the original migration.
3. **A concurrency spike on PostgreSQL**: `LayoutGateway::save`, the lock order, the
   reference-change media rule with a generation-backed, a staging, a legacy, a missing and a
   retired medium, and the forked-process test.

Eight facts are confirmed before the code that depends on them is written:

- in Step A1, that `DOMDocument` parses every case of the rich-text corpus on both engines;
- in Step A1, that a `props` tree with `{}`, `[]` and nested empties is stored and read back
  with the same types, on PostgreSQL and on SQLite (§4.5);
- in Step A3, that the before-statement callback stops a provider which runs several slow
  statements within its budget, on PostgreSQL 18 (§3.4);
- in Step A3, that a `SET LOCAL` sent from inside that callback does not run the callback
  again, and that a query listener sees exactly two before each provider statement, the guard
  and the limit (§3.4);
- in Step A3, that PostgreSQL cancels the second `SET LOCAL` when it exceeds the 25 ms guard
  (§3.4);
- in Step A3, that a statement cancelled with SQLSTATE `57014` leaves the connection usable;
- in Step A4, whether the Catalog import records `catalog.categories` and `catalog.brands` in
  the mapping ledger (§7.4);
- in Step A4, that a file with a `signature` key is accepted by the code as it is today,
  which is what the compatibility table of §7.4 relies on.

---

## 12. Verification

**Owner decision (2026-12-06): the backend Pest suite is out of scope for the rest of
this plan.** The backend is slated for the NestJS port (`docs/port/`), so the remaining
steps — B, C and D — neither change backend code nor run backend tests: no Pest runs as
gates or regression checks, no maintenance or fixing of existing backend tests, and the
known pre-existing PostgreSQL failures (`StoreIdentitySettingsTest`, the PostSeeder
ordering flake) are never investigated. The A1–A3 suites and the gate test G1 stay in
the tree as built assets; G1 is not run again unless Step A4 begins.
Frontend and deployment verification — lint, typecheck, the storefront's own tests,
production image builds and the compose stack — is the whole of the B, C and D gates.
Static analysis runs only if backend files change, which B, C and D do not. Where
earlier sections name `composer test` in a gate, that wording is historical to the
completed Steps A1–A3.

Static analysis runs before the test suite, per the repository convention. Test identifiers are
unique in this plan: each series has its own letter.

**Persistence, on both engines.** Migration and round trip; a document of the first-party
blocks saved and read back unchanged (tests J); empty layout; maximum-size document; the owner
and language constraint rejects `page` with a null language and `template` with one; duplicate
template name rejected; invalid block type; invalid props.

**JSON identity of `props` (F70).** The contract is §4.5. Each J test runs against the real
tables, on PostgreSQL and on SQLite. `assertJsonIdentical(a, b)` decodes both texts with
`json_decode($text, false)` and compares them recursively. An object must meet an object, a list
a list, an integer an integer and a float a float, and object keys must be in the same order.

The tests need a block with fields that can be empty at every level. They use a test-only
manifest, `contracts/fixtures/documents/manifests/identity-probe.json`, which is never
registered in the editor. Every field in it is optional:

| Field | Kind | Item or sub-field kind |
|---|---|---|
| `tags` | `array` | `text` |
| `matrix` | `array` | `array` of `text` |
| `items` | `array` | `object` with `label` (`text`) and `image` (`image`), both optional |
| `box` | `object` | `title` (`text`) and `inner` (`object` with `note`, a `text`), both optional |
| `body` | `textarea` | |
| `count` | `number`, integer | |
| `ratio` | `number` | |

| ID | What is saved | Expected |
|---|---|---|
| J1 | `box: {}` | Reloads as an object with no keys. Valid before the save and after the reload |
| J2 | `tags: []` | Reloads as an array with no items |
| J3 | `box: {"inner": {}}` | The same, with `inner` an object |
| J4 | `matrix: [[], ["a"], []]` | The same |
| J5 | `items: [{}, {}, {}]` | Three empty objects |
| J6 | `{"tags": [], "box": {}, "items": []}`, in an order other than the manifest's | The keys reload in the order that was sent |
| J7 | `count: 1`, `ratio: 1.0`, then `count: -3` and `ratio: 0` | Integer, float, integer, integer. `1.0` reloads as `1.0` |
| J8 | The document of J1, J2 and J5 | `SELECT props` returns the canonical encoding of what was sent, byte for byte. The expected text is a literal in the test, so one assertion holds on PostgreSQL and on SQLite |
| J9 | `body` holding Persian text, an emoji, a combining mark, `</script>`, a double quote, a backslash, a line break and U+2028 | Identical. No character escaped or altered |
| J10 | PUT `admin/pages/{id}/layouts/{language}` with J1, J2 and J5, then GET | The `layout` of the response is type-identical to the `layout` that was sent |
| J11 | `GET public/pages/{slug}` after J10 | The same |
| J12 | Template create with the same document, then show | The same |
| J13 | 300 blocks, and a document one byte under 1 MiB, with empties in every block | Identical, with no encoding error |
| J14 | A row whose `props` is written directly as `{not json` | PostgreSQL rejects the write, because the column is `json`. On SQLite the next read fails with `builder.layout.corrupted` and is reported. The layout is never returned as empty |
| J15 | Reflection on `BuilderBlock` | `$casts` has no `props` key. A loaded model's `props` is a string |
| J16 | A request whose body is not JSON, and one whose body is a JSON array | 422 `request.malformed_json`. Nothing is stored |
| J17 | PUT with the envelope `{ "revision": 0, "layout": { "version": 1, "blocks": [] } }`, and a template request with the same `layout` and its four other members | Both are accepted, as an empty layout. The validator received the `layout` member alone. Given the whole envelope, it would have answered `layout.blocks` |
| J18 | PUT with an envelope whose `layout` holds `box: {}`, `tags: []` and `items: [{}, {}]`. Then GET. Then POST and PATCH a template with the same `layout` | The `layout` of each of the four responses is type-identical to the one that was sent |
| J19 | `revision` absent, `"7"`, `-1` and `1.5` on the page endpoint. `name` absent on template create | 422 naming that member, in each case. The document is not decoded and nothing is stored |
| J20 | `Request::json()`, `input()` and `all()` replaced by test doubles that throw, then J17 and J18 | Both still pass. No layout endpoint uses the associative helpers |
| J21 | `ratio: 9007199254740991`, then `ratio: 9007199254740992` | The first is accepted and reloads as an integer. The second gives 422 `props.rule:ratio` |

J1 to J9 and J13 show that a document goes through the validator, the gateway and the table and
comes back with the same types. J10 to J12 and J18 add the HTTP layer in both directions, with the
envelope. J17 and J20 are the proof of F74: the decoder takes the `layout` member and never
touches the framework's helpers.

**Nullable content.** Fresh `migrate:fresh` and an upgrade from a database that already ran the
original migration, on PostgreSQL and SQLite; rollback with and without null values present.

**Tenant trigger.** Fresh `migrate:fresh` has all three triggers. With the Builder triggers
dropped, the second migration alone recreates them. An `UPDATE … SET tenant_id` is rejected on
PostgreSQL and SQLite.

**Concurrency, on PostgreSQL.** Forked processes run saves, applies, from-page, template updates
and deletes, page deletes and language removals against overlapping owners in many
interleavings. Assert: no deadlock error surfaces, a stale save gets 409, a layout cannot outlive
its page or template, and calling a locking or mutating gateway method outside a transaction
throws.

**Media-lock matrix (F49, F62, F72).** A spying gateway records every call to
`withGenerationLock()` and to `withReferenceRowLock()`, with the id, in order. Each row is a
test. "Generation" and "Row" are the ids the spy recorded for each method.

| ID | Operation | References | Expected |
|---|---|---|---|
| L1 | Save page layout | generation-backed 10 kept, retired 11 kept, missing 12 kept | Saved. Generation {10}. Row {}. The document still names 10, 11 and 12 |
| L2 | Save page layout | generation-backed 10 removed | Saved. Generation {10}. Row {} |
| L3 | Save page layout | retired 11 removed, missing 12 removed | Saved. Generation {}. Row {} |
| L4 | Save page layout | retired 11 replaced by generation-backed 13 | Saved. Generation {13}. Row {} |
| L5 | Save page layout | generation-backed 10 replaced by generation-backed 13 | Saved. Generation {10, 13}, in that order. Row {} |
| L6 | Save page layout | generation-backed 10 replaced by missing 14 | 422 `media_missing`. Generation {}. Row {} |
| L7 | Save page layout | generation-backed 13 added | Saved. Generation {13}. Row {} |
| L8 | Save page layout | missing 14 added | 422 `media_missing` |
| L9 | Save page layout | a medium of another store added | 422 `media_missing` |
| L10 | Apply a template | template: generation-backed 20 and missing 21. Page: generation-backed 10 | Saved. Generation {10, 20}. Row {}. The page now names 20 and 21 |
| L11 | Save a page as a template | page: generation-backed 10 and retired 11. Thumbnail: generation-backed 30 | Saved. Generation {10, 30}. Row {} |
| L12 | Save a page as a template | thumbnail: missing | 422 `media_missing` |
| L13 | Update a template | thumbnail: generation-backed 30 replaced by generation-backed 31 | Saved. Generation {30, 31}. Row {} |
| L14 | Delete a template | layout: generation-backed 20 and retired 21. Thumbnail: generation-backed 30 | Deleted. Generation {20, 30}. Row {} |
| L15 | Remove a language | its layout: generation-backed 40. Featured image: generation-backed 50 replaced by generation-backed 51 | Saved. Generation {40, 50, 51}. Row {} |
| L16 | Delete a page | layouts: generation-backed 10 and missing 12 | Deleted. Generation {10}. Row {} |
| L17 | Apply a template, twice | the second apply with the old revision | 409. Locks were taken in the first apply only |
| L18 | Save page layout | staging 60 kept and legacy 61 kept | Saved. Generation {}. Row {60, 61} |
| L19 | Save page layout | generation-backed 10 kept, staging 60 introduced, legacy 61 replaced by staging 62 | Saved. Generation {10}. Row {60, 62}, in that order |
| L20 | Save page layout | staging 63 introduced, and nothing else | Saved. Generation {}. Row {63} |
| L21 | Update a template | thumbnail: staging 65 replaced by generation-backed 30 | Saved. Generation {30}. Row {} |

- L1, L4 and L10 are the rows that show skipping does not weaken locking: a dangling reference
  sits next to an active one, and the active one is still locked.
- L18 to L21 are the rows of F72. A staging or a legacy medium gets a real lock, on its media
  row, and never reaches the lock-free path of `withGenerationLock()`.
- How the fixtures are made. A generation-backed medium is created through the Media gateway's
  `upsertLocal()`. A staging medium is a media row with a `.staging/media/<uuid>.png` path and a
  pending outbox row, the state `CreateMediaAction` leaves when publication is deferred (§1.60).
  A legacy medium is a media row with a path such as `images/source.jpg` and no outbox row. A
  retired medium is a media row with a retired generation row for its key.
- In every L test the spy also asserts the opposite: `withGenerationLock()` never receives a
  row-backed id, and `withReferenceRowLock()` never receives a generation-backed id.
- A medium deleted between the state read and the lock gives 422, and the retry succeeds.

**Media against a concurrent deletion or publication, on PostgreSQL (F62, F72).** Forked
processes. X1 to X5 use a generation-backed medium.

| ID | Situation | Expected |
|---|---|---|
| X1 | The deletion commits before the state read | The medium reads as missing. The operation succeeds |
| X2 | The deletion is in flight at the state read | The operation waits, then fails with 422 `media_missing`. The retry succeeds. Nothing was written by the failed attempt |
| X3 | The operation takes the generation lock first | The deletion waits for the commit. The operation succeeds. The document then names a deleted medium and the storefront shows no image |
| X4 | Two operations with overlapping active media | No deadlock. The media are locked in ascending id in both |
| X5 | The medium has a sibling row for the same object, and only one row is deleted | The deleted row reads as missing. The sibling is untouched |

X6 to X14 use media without a generation: a staging medium, a legacy medium, and a standard key
with no generation row.

| ID | Situation | Expected |
|---|---|---|
| X6 | Staging medium. The deletion commits before the state read | The medium reads as missing. An old reference stays in the document. An introduced one gives 422 |
| X7 | Staging medium. The deletion is in flight at the state read | The operation waits on the media row, then fails with 422 `media_missing`. The retry succeeds. Nothing was written |
| X8 | Staging medium. The operation locks the media row first | The deletion waits for the commit. It then deletes the medium and its outbox row. The document names a deleted medium and the storefront shows no image |
| X9 | Legacy medium. X6 to X8 repeated | The same outcomes |
| X10 | A standard key with no generation row. X7 repeated | The same outcome |
| X11 | The publication of a staging medium is in flight, and the operation holds the media row | The publication's `UPDATE` waits for the commit and then succeeds. The layout references the same id, and the medium is generation-backed afterwards |
| X12 | The publication commits between the state read and the lock | The operation succeeds on the media row lock. A deletion started right after it takes the generation row, then the media row, in that order. No deadlock |
| X13 | Two operations with overlapping generation-backed and row-backed media | No deadlock. Each takes generation rows in ascending id, then media rows in ascending id |
| X14 | The spy over X6 to X13 | `withGenerationLock()` is never called for a row-backed medium. `withReferenceRowLock()` is called once for each |

- X7 and X8 are the proof of F72. Before rev 8, a staging or a legacy medium reached the
  lock-free path of the existing helper, and a deletion could have run in the middle of the
  operation.
- X11 and X12 cover the state change that only a staging medium has.

**The D11 gate (F68).**

| ID | Test | Expected |
|---|---|---|
| G1 | The ten assertions of §11 | All hold after A1, A2 and A3. G1 is removed with the first commit of A4 |
| G2 | A review check, not code: the diff of every commit in A1 to A3 | Contains none of the items in the table of §11 |

**Content integration.** Independent layout per language; removing a language removes only its
layout; a save from the admin panel keeps layouts; a page whose featured image was deleted can
be saved; the admin form edits a page with null `content`; a layout of a language that is
switched off cannot be opened and comes back when the language is switched on. A layout whose
bound category was deleted can still be saved, and the block shows its empty state. A page with
null `content` renders as legacy and goes through the existing page transfer, which the test
asserts carries no `layout` key, as in G1.

**Binding endpoint (F60, F71, F82, F83).** The stub provider is registered only in tests. Timings
are measured on PostgreSQL 18 and asserted with a margin of 300 ms. The margin covers the 25 ms
reserve, the time of an installation and scheduling. The test double of E12 to E21 is a subclass
of the connection. The test registers it with `DB::extend()` under the connection's name and
calls `DB::purge()`, so that the next use of the connection builds the subclass
(`DatabaseManager.php:197–199`, `:307–312`, `:439–442`). It overrides `statement()` and
`beginTransaction()`. From E17 on, the test also sets, through `setPdo()` (`Connection.php:1416`),
a subclass of `Pdo\Pgsql` whose `commit()` and `rollBack()` can wait and be recorded. Both can
be done on PHP 8.4, which the images run. In E18 and E19 the double and the query listener
record every call with its time.

| ID | Setup | Expected |
|---|---|---|
| E1 | One source. The stub runs six statements of `SELECT pg_sleep(0.5)` | `unavailable` with `provider_timeout` after about 1,500 ms, not 3,000 ms |
| E2 | Four sources. The stub runs three statements of 300 ms each, about 900 ms per source | Sources 1 and 2 are `ready`. Source 3 is `provider_timeout`: its third statement is cancelled about 25 ms before the deadline. Source 4 starts a fourth transaction with about 20 ms left, and the callback throws before its first guard: `provider_timeout`. The request ends within 2,500 ms plus the margin. Four transactions in all, with four `BEGIN` and four commits or rollbacks |
| E3 | The stub runs three statements, with 200 ms of PHP waiting before each | `provider_timeout`, thrown by the callback before a statement is sent |
| E4 | A query listener records every statement of E1 | In order: `SET LOCAL`, `SET LOCAL`, provider statement, and so on. Twelve `SET LOCAL` and six provider statements. Before each provider statement there are exactly two `SET LOCAL`: first `statement_timeout = 25`, then `statement_timeout = N`. None is missing and none is doubled. Within a source, N never increases and never exceeds the time left when it was installed |
| E5 | After the request | `SHOW statement_timeout` on the connection returns the session default |
| E6 | A provider that throws another exception | `provider_error`. It is reported. The request returns 200 |
| E7 | Each of the four real gateway methods, with a query listener | No query runs outside the resolver's transaction |
| E8 | More than 12 sources; two identical sources | 422 for the first. One provider call for the second |
| E9 | On SQLite: the stub waits 2,000 ms in PHP | The source is `provider_timeout` through the discarded result. The test documents that this is the soft path |
| E10 | The arithmetic of the budget, with a controlled clock | Each source's budget is the smaller of 1,500 ms and the time left to the deadline. The installed limit is the time left when the guard returned, rounded up, minus 25 ms. With 25 ms or less left at that moment, the callback throws and the provider statement is not sent |
| E11 | A counter on the runs of the callback, over E1 | Three runs per provider statement: one for the statement and one for each of the two `SET LOCAL` statements. The latter two return at the guard. There is no fourth run |
| E12 | A test double delays the first `SET LOCAL` of a statement by 200 ms. Case A: 300 ms are left when the callback starts. Case B: 100 ms are left | A: the statement is sent with a limit of 75 ms, computed after the delay, so it ends by the deadline. B: `provider_timeout`, and the statement is never sent |
| E13 | Installation time is paid from the budget. A test double delays each `SET LOCAL` by 100 ms. The stub runs three statements of 100 ms, then six | Three statements: `ready`, in about 900 ms. Six statements: `provider_timeout`. Six statements without the delay are `ready` |
| E14 | The guard is enforced by PostgreSQL. A test double replaces the second `SET LOCAL` of a statement with `SELECT pg_sleep(1)` | Cancelled after 25 ms with SQLSTATE `57014`. The source is `provider_timeout`, the provider statement is never sent, and the request moves on within about 25 ms, not 1 s |
| E15 | The double makes the transaction's `beginTransaction()` wait 300 ms before it starts. One source. The stub runs six statements of `pg_sleep(0.5)`, as in E1 | The double's own record reads `beginTransaction()`, then two `SET LOCAL`, then the provider statement. No `SET LOCAL` comes before the transaction starts, and nothing cuts the 300 ms wait. The first limit is about 1,175 ms, which is 1,500 − 300 − 25: the wait is paid from the provider's budget. The source is `provider_timeout` about 1,800 ms after the request began, not 1,500 ms |
| E16 | The double makes the first `SET LOCAL` of the first source wait 2,900 ms, then lets it through. Two sources. The stub would run six statements of `pg_sleep(0.5)` | During the wait nothing else is sent: no statement and no second `SET LOCAL`. When the wait ends, the callback measures the time left, finds that the provider's deadline has passed, and throws. The provider statement is never sent. Source 1 is `provider_timeout` and source 2 is `deadline_exceeded`. The response is 200 and arrives about 2,900 ms after the request began. The request outlived its budget, and nothing cut the wait |
| E17 | The double makes the commit of the provider transaction wait 200 ms. One source. The stub runs one fast statement | The callback runs three times in all: for the statement and for its two `SET LOCAL`. It does not run for `BEGIN` or for the commit, and no limit is issued for either. The source is `ready`. The response arrives about 200 ms after the request began. The commit's time is not taken from any budget |
| E18 | Twelve distinct sources, all for the stub provider. The stub runs one fast statement for each. The query listener records each statement with its time. The double records `beginTransaction()`, and its PDO subclass records `commit()` and `rollBack()`, with theirs | Both records read, twelve times over: `beginTransaction()`, `SET LOCAL` with 25, `SET LOCAL` with `N`, one provider statement, `commit()`. Nothing else. Twelve transactions and 60 round trips. 36 are covered by no limit: 12 `BEGIN`, 12 first guards and 12 commits. 24 are covered: 12 second `SET LOCAL` and 12 provider statements. Every source is `ready`. The response leaves well inside 2,500 ms |
| E19 | Twelve distinct sources. The double makes every `BEGIN`, every first guard, every commit and every rollback wait 100 ms, in place of a round trip of 100 ms. The stub runs one statement of 160 ms for each source. Everything is recorded with its time | Sources 1 to 5 are `ready`. Each of their transactions takes about 465 ms, and the fifth ends at about 2,320 ms. The sixth transaction starts before the deadline and does not finish before it. Source 6 is `provider_timeout`. No transaction starts for sources 7 to 12: they are `deadline_exceeded`. In the usual run the sixth transaction's first guard is sent at about 2,420 ms and is in flight when the deadline passes. After the deadline the double sees at most two round trips, both of that transaction: the one in flight and then the rollback. Of the 18 uncovered round trips, 16 end before the deadline. The response is 200 and arrives at about 2,620 ms, and by 2,700 ms at the latest, which is the deadline plus two round trips, with the margin |
| E20 | One source. The stub's first statement is `SELECT pg_sleep(0.7)`. The double replaces the guard before the second statement with `SELECT pg_sleep(1)`. Case B: `SELECT pg_sleep(2)` instead | The first statement runs under a limit of about 1,475 ms. Case A: the guard is not cancelled. It runs for 1 s, although only about 775 ms were left when it began, because PostgreSQL starts the 1,475 ms afresh. It returns about 1,700 ms after the provider started. The callback finds no time left and throws. The second statement is never sent, and the source is `provider_timeout`, about 200 ms after the provider's deadline. Case B: the guard is cancelled after about 1,475 ms with SQLSTATE `57014`. The duration of the statement before it is what bounds it |
| E21 | Two sources. In the first, the stub runs one statement of 100 ms under a limit of about 1,475 ms, and the transaction commits. The double replaces the first guard of the second source's transaction with `SELECT pg_sleep(1)` | The guard is not cancelled. It runs for 1 s with no limit, because the first transaction's commit ended its `SET LOCAL`. The callback then finds about 500 ms left and installs a limit of about 475 ms. The statement takes 100 ms. Both sources are `ready`, the second about 1,100 ms after it started. E14 is the contrast inside one transaction, where the second `SET LOCAL` is cancelled at 25 ms |

E1 is the case rev 5 did not cover: several slow statements inside one provider. E4 and E11 are
the re-entrancy test of F71: two `SET LOCAL` before each provider statement, in a fixed order, and
no recursion. E12 is the case of F75: a limit computed after the delay cannot overrun. E14 shows
that the 25 ms guard is enforced by the database and not assumed. E13 shows that both round trips
are paid from the budget. E15 to E17 are the tests of F82. They pin the three waits that no limit
covers, the start of the transaction, its first guard and its commit. E15 shows that the start is
waited for in full and paid from the budget. E16 shows a request that outlives its 2,500 ms while
it waits, with nothing sent. E17 shows that the commit is outside the budget. E18 to E21 are the
tests of F83. E18 counts the round trips of twelve transactions. E19 shows, again with twelve
sources, that the uncovered round trips before the deadline are paid from the 2,500 ms and that
at most two end after it. E20 shows that a later guard gets the duration of the statement before
it afresh. E21 shows that a new transaction starts with the session default.

**Connection isolation (F66).** Each N test runs two or more requests in one PHP process, on one
connection object. That is what a persistent worker would give, whatever the application server
is.

| ID | Setup | Expected |
|---|---|---|
| N1 | A lookup is cancelled by the statement limit, as in E1. Then a second request calls an ordinary admin endpoint on the same connection | The second request succeeds. `SHOW statement_timeout` returns the same value before the first request, between the two, and after the second. The second request's query log contains no `SET LOCAL` |
| N2 | The same, after a provider that threw another exception | The same |
| N3 | The same, after the callback threw before a statement was sent | The same |
| N4 | After each of N1 to N3, `SHOW` of `statement_timeout`, `transaction_timeout`, `lock_timeout` and `idle_in_transaction_session_timeout` | Each equals the value recorded before the first request |
| N5 | A statement issued directly on the connection right after a bounded provider | The callback returned at its first lookup. A counting test double records no `SET LOCAL` |
| N6 | Twenty requests through the endpoint on one connection object | The callback was registered once. No request holds a budget afterwards |

N1 is the persistent-connection test the review asked for: a timed-out lookup followed by a
normal request on the same connection.

**Worker lifecycle (F69, F79).** Two series. Tests W run in the ordinary suite and do not
depend on the server. Tests H run against the real php-fpm server in CI.

Tests W1 to W3 reproduce what a persistent worker does to PHP state. They are defensive. The
backend runs PHP-FPM (§1.7), where request state is reset at the end of every request, so they
prove nothing about the server. They run on PostgreSQL.

The harness, `tests/Support/WorkerLifecycle`: one application, booted by the test case as usual.
One connection object, never reconnected between requests. Each request is a new
`Illuminate\Http\Request` with a token and `X-Tenant-Id`, sent through the HTTP kernel with
`handle()`. The kernel binds the new request into the container for each call, as a worker does.
The stub provider is registered only in tests.

| ID | Setup | Expected |
|---|---|---|
| W1 | Twelve requests in one process: a timed-out lookup, then an ordinary admin request, six times | All succeed. `SHOW statement_timeout` is the same before the first request, after each pair and after the last. The ordinary requests' query logs contain no `SET LOCAL`. After each request no budget is active and the transaction level is 0 |
| W2 | The test keeps request A's object alive after A has ended, then sends request B | No budget is found for B. A's attribute bag no longer holds one either, because `sweep()` removed it. A budget is found only during the request that created it |
| W3 | A request whose provider throws an exception that no catch block handles | The next request succeeds, with the assertions of W1 |
| W4 | A child process of the test runner: `fork`, a fresh connection, then a request whose provider runs out of memory inside the transaction | The child dies with a fatal error and a non-zero exit code. Its database session is gone from `pg_stat_activity` within 5 s. No session of the test database is `idle in transaction`. The parent's connection shows the recorded default |
| W5 | The same, but the provider calls `exit()` inside the transaction | The child exits with 0. The assertions of W4 |
| W6 | After W4, the parent opens a second connection object, as a replacement process would, and sends an ordinary request on it | The request succeeds. The new connection has one callback registration of its own and the session default |
| W7 | A counting test double on the callback, over W1 to W3 and W6 | One registration for the first connection across all its requests. One for the second connection object |
| W8 | A controlled clock: a budget whose deadline passed 10 s ago | `activeFor()` returns null and removes it. No `SET LOCAL` is issued for the statement that follows |
| W9 | `activate()` twice on one request. `deactivate()` and `sweep()` on a request that holds no budget | The second `activate()` throws `LogicException`. The other two return without an error |

- W4 and W5 show what a request that dies leaves in the database, which is nothing. They run a
  command-line process, which ends with the request. They say nothing about a PHP-FPM worker,
  which does not (§1.69). Tests H1 to H6 do.
- A client disconnect is noticed by PHP when the script writes its output. That is after the
  controller's `finally` block has run, so W2 covers the state it leaves.
- Each child process reconnects before it runs its request. It never uses the parent's
  connection.
- If Octane or RoadRunner is adopted later, W1 to W3 and W7 to W9 run unchanged, because they
  drive the kernel directly, and the H series is repeated against that server.

**Through php-fpm (F79).** These tests send their requests over HTTP to the compose stack, where
nginx fastcgi-passes to the php-fpm pool (§1.7). They run in CI only, with a compose override
that no other environment uses.

| Setting of the override | Value | Why |
|---|---|---|
| Pool | `pm = static` and `pm.max_children = 1` | One worker handles every request, one after another |
| `BUILDER_TEST_FAULTS` | `1` | Binds a test-only fault provider to the binding endpoint. Without the variable the endpoint answers 422 for that provider name, and a test in the ordinary suite asserts it |
| `X-Test-Worker` | Added to every response while the variable is set | Carries the process id of the worker |

| ID | Step | Expected |
|---|---|---|
| H1 | An ordinary admin request | 200. The `X-Test-Worker` of the response is recorded |
| H2 | A binding request whose provider runs out of memory inside its transaction | A 500 response |
| H3 | Then a timed-out lookup and an ordinary admin request | Both succeed, and both carry the recorded `X-Test-Worker`. The same worker handled them after the fatal error |
| H4 | A binding request whose provider calls `exit()` inside its transaction, then the two requests of H3 | The same |
| H5 | After H2 to H4, read `pg_stat_activity` on a test connection | No session of the application is `idle in transaction`. The session of each dead request is gone. A fresh connection shows the session default of `statement_timeout` |
| H6 | After H2 to H4, a binding request timed as in E1 | `provider_timeout` after about 1,500 ms. The worker that survived two dead requests handles budgets like a fresh one |

- H3 and H4 are the test the review asked for: a request that dies, then normal requests,
  through the same worker.
- No shipped compose file sets `BUILDER_TEST_FAULTS`. The override lives with the CI job.

**Currency (F63, F67).**

| ID | Setup | Expected |
|---|---|---|
| Y1 | Rate `"abc"` | The context is `base`. `display` is the base object. `toDisplayMinor("10.00")` is 1000. One `malformed` event |
| Y2 | Rate absent | `base`. One `missing` event |
| Y3 | Rate `"0.00000000"` | `base`. One `zero` event |
| Y4 | Rate `"1e1"`, `"-1"`, `" 1.0"`, the number 1, `null` | `base` for each |
| Y5 | Rate `"0.90000000"` | `convert`. `toDisplayMinor("10.00")` is 900 |
| Y6 | Storefront page with a ProductGrid. Base USD, display EUR, rate `"abc"` | The HTML contains `$10.00` and no `€`. The context's `displayCurrency` is `USD` |
| Y7 | The same page with a usable rate | The HTML contains `€9.00` and no `$10.00`. `displayCurrency` is `EUR` |
| Y8 | Canvas and preview. Store currency USD, price `"10.00"` | `$10.00` in both, with the store's symbol and two decimals |
| Y9 | Backend unreachable | `$10.00`, and both codes are `USD` |
| Y10 | Base currency with two decimals and a usable rate | `formatMoney("19.99")` equals the product card's figure |
| Y11 | `formatMoney(null)`, `formatMoney("abc")`, `formatMoney("-1.00")`, `formatMoney("1.005")` | `null` for each. The reporter receives nothing |
| Y12 | A scan of `packages/blocks` | No `Intl.NumberFormat`, no `format.number` call, no currency style |
| Y13 | Display minor units of 2^51 − 1, two decimal places, through the storefront formatter | `22,517,998,136,852.47`, exactly |
| Y14 | Display minor units of 2^51. One recorder is passed to both calls | `formatMoney` returns `null`. The recorder holds exactly one event, `overflow`, and nothing else |
| Y15 | A display currency with 9 decimal places. One recorder is passed to both calls | `null` for every amount. The recorder holds exactly one event, `precision`, received when the context was built. `createMoney` reports nothing, also for the amount of Y14 |
| Y16 | 100,000 seeded random amounts below 2^51, at 0, 1, 2, 3, 4 and 8 decimal places, through `toDisplayMinor` and the storefront formatter | Every figure equals the one built from the digits of the amount. This is the measurement of §1.70, kept in the suite |
| Y17 | The fixtures M15 to M18 on both sides | As the fixture table says |
| Y18 | One recorder, passed to both calls. USD to EUR, rate `"1.00000000"`. `formatMoney` is called with `"22517998136852.48"`, `"99999999.99"`, the first again, `"0.01"`, `"abc"` and `null` | `null`, `"€99,999,999.99"`, `null`, `"€0.01"`, `null`, `null`. One event in all, `overflow`. A context reports it once, however many amounts it refuses |
| Y19 | The amounts `null`, `"abc"`, `"-1.00"`, `"1.005"`, `"1"`, `" 1.00"`, `"1e2"` and `""`, on a supported currency and on one with 9 decimal places | `formatMoney` returns `null` for each, and `toDisplayAmount` says `amount_malformed` for each, on both currencies. The recorder is empty for the first. For the second it holds the one `precision` event and nothing else |
| Y20 | The `base` kind with two problems: rate `"abc"` and two decimal places. Then `formatMoney("22517998136852.48")`, `formatMoney("10.00")` and `formatMoney("abc")` | `null`, `"$10.00"`, `null`. The recorder holds two events, in this order: `malformed`, when the context was built, then `overflow`. Each once |
| Y21 | Every context of a fixed list with every amount of a fixed list, one recorder each time. Contexts: a usable rate, no rate, a malformed rate, a zero rate, 8 decimal places and 9. Amounts: well formed below the limit and above it, a 30-digit amount, malformed and `null` | For each context, no reason appears twice. `overflow` appears only when the amount is well formed, the currency has 0 to 8 decimal places and the minor units are above 2^51 − 1. `precision` appears only when a currency has decimal places outside 0 to 8. `missing`, `malformed` and `zero` appear only from the rate. This is the reason table of §3.7, checked at runtime |
| Y22 | The hosts. A storefront page with two ProductGrid blocks, where the provider returns `"22517998136852.48"` as the price of one item in each. The same document in the canvas, re-rendered ten times. A scan of `apps/storefront` and `apps/builder` | Storefront: `reportCurrencyFailure` is called once in the request, with `overflow` and the page's two currency codes. Both items are shown without a price. Canvas: the editor's reporter is called once in the ten renders. Scan: every `resolveMoneyContext(` call and every `createMoney(` call names a reporter, and each pair names the same one |

Y1 to Y5 go through `resolveMoneyContext`, `toDisplayMinor` and `createMoney`. Y6 to Y8 go
through ProductGrid in each of the three hosts. Y11 to Y21 run in CI for both packages. Y13 to
Y17 are the boundaries of F80. Y14, Y15 and Y18 to Y22 are the tests of F81. Each passes one
recorder to `resolveMoneyContext` and to `createMoney`, as the hosts do.

**Capabilities (F52, F55).**

- In the preview, submitting the newsletter form makes no HTTP request: the test replaces
  `fetch` and `XMLHttpRequest` and asserts that neither is called. The subscriber count in the
  dev stack is the same before and after.
- The same in the canvas.
- A block never receives `openMedia` in the canvas or the preview.
- A click on a link inside the canvas or the preview does not navigate.
- Without a provider, `useBlockCapabilities()` returns the inert set.
- The storefront's live provider calls the subscribe endpoint exactly once per submission, which
  is its behaviour today.

**Sanitization (F56).**

- The corpus R1 to R24 runs through the PHP validator. The verdict and the code of each row
  are asserted on PostgreSQL and SQLite.
- The same corpus runs through `sanitizeRichText` in a Node test. For an accepted row the output
  equals the input, character for character. For a rejected row the output equals the expected
  string, and a checker built from `contracts/rich-text.json` finds nothing outside the list.
- A builder test route runs the same corpus in a real browser, in the canvas and in the preview,
  and returns the results. A Playwright test compares them with the server's. Any difference
  fails the build.
- CI asserts that the lockfile holds one copy of `dompurify` and one of `jsdom`.

**Rendering.** Every row of the failure table; server and client blocks both render; RTL; a
protocol-relative link is rejected; the same rich text renders identically after sanitizing in
the storefront, the canvas and the preview.

**Caching and isolation.** With `a.localhost` and `b.localhost`: fetch the same slug on both,
update Store A's layout, fetch both again. Store A shows the new layout, and Store B never shows
A's content. A unit test asserts the page and binding requests carry `cache: "no-store"`, and
that each binding request carries an abort signal.

**Contract (F51, F57).**

- Every fixture of §3.4 gets the same verdict and the same error code from TypeScript and PHP:
  P1 to P19, C1 to C5, B1 to B4, S1 to S6 and O1 to O11.
- Every document fixture of §3.5, V1 to V29, gets the same verdict and error code from both.
- The golden response files in `contracts/fixtures/responses/<provider>.json` are produced by a
  backend test from the real public endpoints on PostgreSQL, with a frozen clock and a fixed
  public disk URL. On SQLite the same test asserts that the PHP resolver's output equals the
  golden file. A storefront test asserts that the TypeScript output contract accepts them.
- Each binding fixture's expected request, as written in the request table of §3.4, is produced
  by the TypeScript provider and by the PHP resolver.
- The generated PHP projections and TypeScript types equal the canonical JSON for blocks, for
  bindings and for rich text.

When a public resource changes, its golden test fails, and the fixture is regenerated on purpose.

**Transfer (F48, F54, F59, F64, F65).** These tests belong to Step A4 and are written with it.
Export and import into a store with different page and template ids; languages survive; unknown
blocks and unknown schema versions fail their rows; dry run reports the same; block ids are
preserved. Two stores of one installation are created, and each media case is run for layout
images and for template thumbnails.

| ID | File | Imported into | Expected |
|---|---|---|---|
| T1 | A genuine export of Store B | Store A | The signature verifies. The store differs, so no raw number is admitted. The image is nulled with `ref_unresolvable_legacy:media.media:412` |
| T2 | The same file with `source_tenant` changed to Store A's slug | Store A | `provenance_unverified`. The image is nulled. Store A's medium 412 is not used |
| T3 | An export of another installation, with `source_installation` changed to this installation's uuid | Store A | `provenance_unverified`. The same result |
| T4 | The file of T1 with the `signature` key removed | Store A | `provenance_unverified`. The same result |
| T5 | The file of T1 with a random string as `signature` | Store A | `provenance_unverified`. The same result |
| T6 | A genuine export of Store A with one media id replaced, signature kept | Store A | `provenance_unverified`. The edited id is not resolved by number |
| T7 | A genuine export of Store A, re-encoded with indentation and sorted keys | Store A | The signature verifies. The layout references 412 again and keeps `alt` |
| T8 | An export of Store A signed before the identity was reset | Store A | `provenance_unverified`. No raw number |
| T9 | The file of T2, with the request flag `allow_raw_ids=true` | Store A | No raw number for the layout. The image is nulled |
| T10 | The file of T2, with a mapping for the same source namespace recorded in Store B | Store A | Store A does not use Store B's mapping. Store B's rows and ledger are unchanged |
| T11 | A genuine export of Store A whose layout holds `{}`, `[]`, nested empties and a Persian string | Store A | The imported layout is type-identical to the exported one (`assertJsonIdentical`). The stored text is the same canonical text |
| T12 | The file of T11, with the `layout` text replaced by `{not json` | Store A | The row fails with `layout_invalid:layout_json`. Nothing partial is written |
| T13 | The file of T11, with `layout` as a nested object instead of a text | Store A | `layout_invalid:layout_json`. The import never builds a layout from an associative array |
| T14 | The file of T11, imported into a destination that has another layout for the page language | Store A | The destination layout is replaced by the imported one. The summary says `layout_saved` |
| T15 | The same file with the translation row's `layout` set to an explicit `null`, imported into a destination that has a layout for that language | Store A | The destination layout is deleted, and `builder_blocks` has no row for it. The summary says `layout_deleted` |
| T16 | The same file with the `layout` key removed from the translation row, as an export made before layouts existed is | Store A | The destination layout is untouched and type-identical to what it was. The summary says `layout_untouched` |
| T17 | T14, T15 and T16 with the `skip` strategy, into an existing page | Store A | The destination layout is untouched in all three cases |
| T18 | T14, T15 and T16 as a dry run | Store A | The summary reports `layout_saved`, `layout_deleted` and `layout_untouched`. `builder_documents` and `builder_blocks` are unchanged |
| T19 | Store A has never saved a layout for one language. Store A is exported, and the file is imported into a store that has a layout for that language | Store B | The layout of that language is deleted in Store B. An export of Store B afterwards carries `null` for it |

- In every row the stored document is asserted directly: it never references Store A's medium 412
  unless the file is T7.
- A genuine export imported into its own store, with the medium present: the layout references
  412 again. With the medium deleted: the image is nulled with `unknown_media:412`.
- A ledger row that maps source 412 to the destination's medium 900: the imported layout
  references 900, for a verified file and for an unverified one alike, because the mapping tier
  does not need the signature.

**Whom the signature is trusted by (F64).** The five cases the review asked for are K1, K2, K4,
K5 and K6.

| ID | Case | How the file is built | Expected |
|---|---|---|---|
| K1 | A forged export made with an attacker-generated key pair | The test generates an Ed25519 key pair. The file carries its public key under `public_key` and a signature made with the private key under `signature` | `provenance_unverified`. The added keys are ignored. No raw number is admitted. Store A's medium 412 is not used |
| K2 | A substituted public key | A genuine export of Store B with a different `public_key` inserted | `provenance_unverified`. The insertion changes the signed content |
| K3 | A signature computed with an arbitrary symmetric key | An HMAC over the correct canonical bytes, with a random key | `provenance_unverified` |
| K4 | A revoked key | An export of Store A, then `transfer:reset-identity`, then the import | `provenance_unverified`. No raw number |
| K5a | An unknown source installation | A file of another installation | `provenance_unverified`. No raw number |
| K5b | An unknown source installation, signed locally | The test signs a file with the local key, through `TransferEnvelopeSignature::sign()`, but with another uuid as `source_installation` | The signature verifies, because the test used the local key. The uuid differs from the local one, so no raw number is admitted |
| K6 | A valid trusted source | A genuine export of Store A | `provenance_verified`. The raw number is admitted. The layout references 412 |
| K7 | An installation that has never exported | No identity row. Any file | `provenance_unverified` for every file. The identity row is still absent afterwards |
| K8 | Reformatting only | The file of K6, re-encoded with indentation and sorted keys | `provenance_verified` |
| K9 | The file of K1 with the request flag `allow_raw_ids=true` | | No raw number for the layout |

K5b shows that the uuid comparison holds on its own, without relying on the signature.

**The shared format (F65).**

| ID | Case | Expected |
|---|---|---|
| U1 | An export file produced before the signature existed, imported by the new code | Valid. `provenance_unverified`. The module's own references resolve exactly as before the change |
| U2 | A new export, with `signature`, read by the code as it is today | Accepted. The reader checks four keys by name and ignores the rest (§1.50) |
| U3 | The export of each of the thirteen standard modules | Carries a `signature` of 64 lowercase hex characters. Nothing else in the file changed |
| U4 | The import of each of the thirteen standard modules, with a valid file | `provenance_verified` in the run summary. The number of rows created, updated, skipped and failed is the same as before the change |
| U5 | `preview()` with a verified, an unverified and an unsigned file | Reports `verified`, `unverified` and `unverified` |
| U6 | A Catalog export | Unchanged. It has no `signature` |
| U7 | The order of operations | With a query listener: between the start of `run()` and the verification, no database write and no module action. The lock row is the first write |
| U8 | A file with an invalid signature, imported for any module | The import runs exactly as it does today. Only `provenanceVerified` is false and the warning is added |

Binding references on import, each with Store A's layout binding category 7:

| Case | Expected |
|---|---|
| Store B has an unrelated category 7 | The row fails with `layout_invalid:binding_ref:catalog.products:7`. The stored layout never binds Store B's category 7 |
| Store B has no category 7 | The row fails with the same error |
| A ledger row maps category 7 to the destination's category 12 | The layout binds 12 |
| A post-category slug that the importing store does not have | The row fails with `layout_invalid:binding_ref:content.posts:<slug>` |

The transfer module's own tests already cover that the runner marks another store's file as not
identified (`docs/plans/multi-tenancy.md` §6.10). One test is added here to show that such a file
reaches the layout import with `identified` false.

**Authorization.** Applying a template with and without `builder.admin.templates.show`; creating
a template from a page with and without `content.admin.pages.layout.show`; a template manager
without page permissions cannot change a page; the context endpoint with and without
`builder.admin.context.show`.

**Builder.** Token expiry, permission rejection, stale revision, language switch, apply,
from-page, media selection, invalid document rejected before it reaches the backend, two-factor
sign-in, preview of a draft page that stays unreachable on the storefront.

**Builder API origin (F73), media origins (F76) and the admin link (F77).** The contracts are §8.6
and §10.3. Q1 to Q11, Q16, Q17 and Q20 are unit tests. The others run in CI against the built
images and the compose stack.

| ID | Case | Expected |
|---|---|---|
| Q1 | `https://api.example.com/api/v1` | Accepted, unchanged |
| Q2 | `http://localhost:8085/api/v1/` | The trailing slash is removed |
| Q3 | `"  https://api.example.com/api/v1  "` | The whitespace is trimmed |
| Q4 | `http://localhost:8085`, and `http://localhost:8085/api` | Rejected. The path must be `/api/v1` |
| Q5 | `ftp://api.example.com/api/v1`, and `api.example.com/api/v1` | Rejected. The protocol must be http or https |
| Q6 | `https://user:pass@api.example.com/api/v1`, a value with `?a=1`, and one with `#x` | Rejected |
| Q7 | The variable is absent, and `NODE_ENV` is `production` | Throws, naming `NEXT_PUBLIC_API_BASE_URL` |
| Q8 | The variable is absent, in development | `http://localhost:8085/api/v1`, with one warning |
| Q9 | Every request of the client | Carries `Authorization`, `X-Tenant-Id` and `Accept-Language`. `credentials` is `omit`. There is no `Cookie` header |
| Q10 | The binding request, and an ordinary GET | Aborted after 5,000 ms and after 15,000 ms. Neither is retried |
| Q11 | `fetch` rejects with a `TypeError` | The message contains the API origin |
| Q12 | The production builder image is built without `NEXT_PUBLIC_API_BASE_URL` | The build fails |
| Q13 | `docker compose config` on the develop file | The `builder` service publishes `${BUILDER_DEV_PORT:-3001}:3000`, and its base URL follows `BACKEND_APP_PORT` |
| Q14 | `docker compose config` on the production file | The `builder` service publishes `${BUILDER_PORT:-8083}:3000`. Its build argument is `NEXT_PUBLIC_API_BASE_URL`, the variable the storefront service uses |
| Q15 | The e2e stack: a preflight from origin `http://localhost:3001` to `POST http://localhost:8085/api/v1/builder/admin/bindings/resolve` | 204, with `Access-Control-Allow-Origin: http://localhost:3001`. The builder page's CSP lists the API origin in `connect-src` |
| Q16 | `buildContentSecurityPolicy` with `BUILDER_MEDIA_ORIGINS="https://cdn.example.com, https://images.example.com:8443"` | `img-src` is exactly `'self' data: blob:`, the API origin, the storefront origin and the two media origins. `connect-src` is `'self'` and the API origin. No other origin appears |
| Q17 | `*`, `https:`, `https://cdn.example.com/media`, `https://user@cdn.example.com` and `cdn.example.com` as entries | Each fails the build, and the message names the entry |
| Q18 | The e2e stack with `FILESYSTEM_DISK=s3`, `AWS_URL=http://localhost:9000`, `AWS_BUCKET=baxela` and `AWS_USE_PATH_STYLE_ENDPOINT=true`. A static server on `localhost:9000` answers every path with a fixture image, and a second one on `localhost:9001` answers with the same bytes. The builder is built with `BUILDER_MEDIA_ORIGINS=http://localhost:9000` | A block image whose URL is on `localhost:9000` loads: `naturalWidth` is greater than 0 and no `securitypolicyviolation` fires. The same bytes from `localhost:9001` are blocked: one event with `blockedURI` set to that origin, and the banner names it |
| Q19 | `php artisan builder:media-origins`, once with the `public` disk and once with the `s3` disk | Each run prints the origin of the URLs that `MediaGateway::getVariantsByIds()` returns for a medium on that disk |
| Q20 | `builderUrlForPage(12, "fa")` in the admin panel, with `VITE_BUILDER_URL` set to `https://builder.example.com`, set to `http://localhost:3001/`, and unset | `https://builder.example.com/pages/12/edit?lang=fa`, then `http://localhost:3001/pages/12/edit?lang=fa`, then `undefined`. With `undefined` the link is not rendered |
| Q21 | `docker compose config` on the develop file | The `admin` service's `VITE_BUILDER_URL` follows `BUILDER_DEV_PORT` |
| Q22 | The production admin image, built with `--build-arg VITE_BUILDER_URL=https://builder.example.com`, and once without the argument | The first bundle contains `https://builder.example.com`. The second contains no "Open in Builder" link. This is the proof that the Dockerfile consumes the argument |

---

## 13. Decisions

| ID | Decision | Status |
|---|---|---|
| D1 | Layouts are anchored to page plus language, with a document header row | Approved by the owner, 2026-12-05 |
| D2 | Page `content` becomes nullable, including the column, through a new dated migration | Approved by the owner, 2026-12-05; migration approach updated for F38 |
| D3 | Publishing from the builder uses a dedicated status endpoint | Approved by the owner, 2026-12-05 |
| D4 | One locale-less document per template in v1 | Approved by the owner, 2026-12-05 |
| D5 | Builder joins the store export and import standard | Approved by the owner, 2026-12-05 |
| D6 | The root workspace covers storefront, builder and packages | Approved by the owner, 2026-12-05 |
| D7 | Preview runs inside the builder | Approved by the owner, 2026-12-05 |
| D8 | Right-to-left editor: Persian strings and a right-to-left canvas, panels left-to-right unless CSS overrides work | **Open.** Needs the owner's approval after the Step 0 demo |
| D9 | The canvas and preview get live data from the backend admin endpoint, which runs the public actions | Decided by the owner, 2026-12-05 |
| D10 | Selecting products by id in v1 | **Open.** Recommended: defer, because the public product list has no id filter |
| D11 | On import, a media id from another installation is never resolved by its raw number; it needs a recorded mapping, or it is nulled with a warning | **Approved by the owner, 2026-12-06, as recommended (§7.4).** Implementation of §7.4 is Step A4, scheduled as the last build step after Phase D. The approval summary is below |

D1–D7 and D9 are unchanged. D8 and D10 are unchanged and still open. D11 was approved by
the owner on 2026-12-06.

**D11 is approved (owner decision, 2026-12-06). Until Step A4 begins, nothing of §7.4 is buildable (F54, F61, F65, F68).**

- The recommendation above became the owner's decision on 2026-12-06.
- §7.4 is written out so the owner can read what is being proposed. It is Step A4 in §11, and
  A4 is the only step that implements any of it.
- Until Step A4 begins, no code of §7.4 is written: no signature in the shared runner, no
  `StoreScopedIdImport`, no layout in the page export, no template section. The gate test G1
  fails the suite if any of it appears.
- D5 remains approved. What D11 decides is how a transferred layout resolves the ids it carries,
  and what makes that possible.
- No media importer exists today (§1.14), so an import can never assume that a mapping or a
  medium exists in the destination.

**The approval summary for D11.** This is the text the owner decides on. A yes approves all of
it and nothing else.

> **D11. Layouts take part in the store export and import, as written in §7.4.**
>
> 1. On import, an image id in a layout or in a template thumbnail is resolved by its raw number
>    only when all three conditions of §7.4 hold. The file's signature verifies under this
>    installation's key, the file names this installation, and the file names the importing
>    store. Otherwise the image needs a recorded mapping, or it is emptied with a warning and the
>    merchant chooses a new image.
> 2. To make the first condition possible, **every export of the thirteen standard Transfer
>    modules gains one optional key, `signature`**: Contact, Content, Core, Discount, Inventory,
>    Menu, Order, Payment, Setting, Shipping, Support, Tax and User. The shared runner computes
>    the signature, checks it on every import and reports it on every preview.
> 3. **No importer of those modules changes.** For their own references, a raw id from an
>    identified file is still accepted exactly as today. **This plan does not change the raw-id
>    behaviour of any other module.** Only layouts read the result of the check.
> 4. Pages carry their layouts in the `pages` section, and templates form a new `BuilderTransfer`
>    section. Each layout travels as JSON text (§7.4, F70). **A layout exported as `null`
>    deletes the destination's layout for that page and language on import.** A file from
>    before layouts existed leaves it untouched.
> 5. The work is Step A4, with tests T1 to T19, K1 to K9 and U1 to U8. Builder is not released
>    before A4 is done.

**A no, or no decision,** leaves A4 blocked. Nothing in §7.4 is written. Pages then export and
import as they do today, without layouts, and a store export would not carry its layouts.

**Not decided by D11.**

| Question | Status |
|---|---|
| May another installation's image be matched by its content hash? | Deferred (§14). No media importer exists (§1.14). |
| Should the signature also gate raw ids for other modules' own references? | The owner's separate decision. This plan leaves that behaviour as it is. |
| Should one installation trust another's exports? | Deferred (§14). Nothing in this plan needs it. |

---

## 14. Deferred and risks

**Deferred, unchanged:** marketplace browsing, install and publishing; paid blocks; templates for
product and category pages; the homepage; single sign-on between admin and editor; staged
publishing; a cache for data lookups; picking products by id (§13 D10); a media importer that
would record media mappings; blocking deletion of images still in use; an action to switch off a
store language; publishing the block SDK to npm.

**Deferred since rev 5:**

- matching an imported image by its content hash. The object key holds the hash (§1.12), and a
  gateway method could expose it to the transfer later;
- a currency switcher in the preview (§3.7);
- the panel in which a merchant picks a category, brand or post category (§0);
- a registry of installation keys, which would let one installation trust another's exports
  (§7.4). Nothing in this plan needs it. If it is built, an unknown key never authorises
  raw-number resolution;
- applying the result of signature verification to the raw tier of every other module (§7.4);
- manifest-driven id resolution on import (§7.4): A4 walks the decoded layout tree
  generically, treating `{media_id, …}` objects as media references and
  `{provider, query}` objects as binding declarations. Safe for every confirmed v1
  manifest; a future block whose `object` fields carry numeric `media_id` keys for
  other purposes would need the walk to become manifest-driven;
- an HTML allow-list for post and page content, which the backend does not have today (§1.48);
- aligning the product card's conversion with the block money function for a base currency with
  a number of decimal places other than two (§3.7).

**Deferred since rev 10: a hard limit on the duration of a request (F82).** It is the owner's
decision, and it is not part of this plan. The budget of §3.4 bounds the statements of the
providers. It leaves three round trips of every provider transaction without a limit, its
`BEGIN`, its first guard and its commit or rollback: up to 36 in a request (F83).
A limit on the whole request would cover them, and it would apply to every endpoint of
the API. What it would take:

- a connect timeout on the pgsql connection, which has none (`config/database.php:46–59`);
- a limit in the session before the first statement of a request, so that authentication,
  `BEGIN` and the first statements are covered. The framework has a hook for the start of a
  transaction, `beforeStartingTransaction` (§1.72). Such a limit is not `SET LOCAL`, so it
  needs a reset that cannot be forgotten. That is the isolation problem of F66 again;
- `request_terminate_timeout` in both php-fpm pools, above that limit. It is off today
  (§1.71). `max_execution_time` cannot stand in for it, because it does not count a wait for
  the database;
- `fastcgi_read_timeout` in the embedded nginx and `proxy_read_timeout` in the outer proxy,
  set to agree with it. The timeouts of the edge proxy are outside this repository;
- a way to make the database stop answering in CI, and tests for a stalled connection, a
  stalled transaction start, a stalled first installation and a stalled commit. Each is
  followed by a request on the same worker;
- a review of the long requests of the API, such as imports, exports and PDFs, since the limit
  would apply to them too, and a way to exempt them;
- a correction of the production README, which says that `max_execution_time` owns the request
  limit (`infrastructure/docker/production/README.md:96–98`).

| Risk | Handling |
|---|---|
| Puck at runtime is verified only through its type definitions and its bundled source | Step 0 is a hard gate |
| The editor's rich-text field could produce markup outside the allow-list | The editor is pinned to 0.24.2. Step 0 records the HTML of every control against `contracts/rich-text.json`, and the corpus test runs in CI |
| Puck's panels have no right-to-left layout | D8 needs the owner's decision after the demo |
| Root workspace changes the storefront's build and image | Step B is isolated and gated |
| No migration here has altered a column before | Confirmed on both engines at the start of Step A, with a raw-statement fallback |
| The canvas data path adds narrow gateway methods and a second, PHP implementation of each provider | Same provider manifests, request fixtures and golden responses for both paths; freshness checks in CI |
| An edited or forged export file could turn on raw-number resolution | §7.4: a raw number needs a signature made with the importing installation's own key, over the whole file. Tests T1 to T19 and K1 to K9 |
| The signing key is derived from the application key | Whoever holds that key and the database can already do anything. The identity reset rotates the derived key as well. There is no key to distribute, lose or revoke on its own |
| No media importer exists | Images in a file from another store or installation are emptied with a warning. Recorded in D11, which is approved (2026-12-06) |
| D11 was undecided until 2026-12-06; it is now approved | Step A4 is scheduled after Phase D, and the gate test G1 stays in the suite until A4 begins. Builder is not released before A4 |
| The signature changes the export file of thirteen modules | One optional key, listed in §7.4. Older files and older readers are covered by tests U1 and U2. Built only with D11 |
| A provider that waits on the database holds the binding endpoint | The time left is applied to every statement (§3.4). Tested with several slow statements and several slow providers. Tests E1 to E21 |
| A provider that loops without touching the database | Not interrupted. No provider does it; a rule and a test keep it so |
| A statement limit leaking to another request | `SET LOCAL` ends with the transaction, the budget lives on the request object, and the endpoint clears it in `finally`. The callback is inert without a budget. Tests N1 to N6 and W1 to W9 |
| A fatal error or a disconnect inside a provider | `finally` may not run. The budget is on the request object, which is discarded with the request, and the open transaction ends with the connection. Nothing process-wide holds a budget. Tests W2, H3 and H4. The backend uses PHP-FPM (§1.7) |
| A slow installation of the statement limit lets a statement overrun | The limit is computed after the first round trip, and the second runs under a 25 ms guard that PostgreSQL enforces. Tests E4, E12, E13 and E14 |
| A database that stops answering | Not covered, and not claimed. Nothing in the application, in PHP-FPM or in the repository's nginx configuration ends such a request (§1.71). It holds a worker as every other endpoint does. The editor stops waiting at 5,000 ms. A hard limit is the owner's decision (§14). Tests E15 to E17 pin what the budget covers |
| Round trips are counted for one transaction when every source has its own | Counted per transaction, up to 36. All are paid from the 2,500 ms except at most two after the deadline, because a source starts only while time is left and the callback issues nothing after the deadline (§3.4). Tests E18 and E19 |
| An empty object in `props` comes back as an array | No cast, JSON text in and out, objects kept in memory. Tests J1 to J16 and V23 to V28 |
| A layout in a transfer file loses its empty objects | It travels as JSON text (§7.4). Tests T11 to T13. Built with D11 |
| A staging or legacy medium is deleted or published while a layout is saved | Its media row is locked `FOR UPDATE`. Tests X6 to X14 |
| A wrong or missing builder API base URL | The production build fails without it. A wrong origin is named in the error message. Tests Q1 to Q15 |
| The builder's origin is missing from `CORS_ALLOWED_ORIGINS` | The browser blocks the call, and the message names the origin that was tried. Tests Q11 and Q15 |
| The body of a layout endpoint is decoded the wrong way | One decoder in Core takes the `layout` member of an envelope decoded with objects kept. The framework's helpers are never used. Tests J16 to J21 |
| An import treats `null` and an absent layout alike | Three cases, told apart with `array_key_exists`. Tests T14 to T19. Built with D11 |
| The builder's CSP blocks the store's media | `BUILDER_MEDIA_ORIGINS`, the command that prints the origins, and a banner when an origin is missing. Tests Q16 to Q19 |
| The admin panel links to a builder URL that never reached its build | The argument is declared in the admin Dockerfile. Without it no link is rendered. Tests Q20 to Q22 |
| A large amount is formatted with a wrong last digit | Amounts from 2^51 minor units and currencies with more than eight decimal places return `null`. Tests Y13 to Y17 |
| The lifecycle tests are read as proof about PHP-FPM | W4 and W5 are labelled as command-line tests. H1 to H6 run against the real server |
| The preview shows base-currency prices | Accepted and documented in §3.7 |
| A rate that is missing or malformed shows a wrong currency label | One constructor builds the label and the formatter, and without a usable rate the context has no rate (§3.7). Tests Y1 to Y12 |
| A refused amount is reported with the wrong reason, or one problem is reported twice | One function gives the verdict, in a fixed order, and each reason has one reporter (§3.7). Tests Y14, Y15, Y18 to Y21 |
| A host passes its reporter to one of the two calls only | A scan of both apps fails the build. Test Y22 |
| `jsdom` and browsers parse HTML differently | Strict allow-list and URI rule; the cross-environment sanitizer test |
| For other modules, the transfer standard trusts an unsigned identity | Outside this plan. Raised in §0 for the owner |
| A third frontend repeats sign-in, 2FA, store switching and a media picker | Accepted for the separate-app decision |
| A dependency of Puck core has only canary releases | Pinned by override; re-checked at every upgrade |
