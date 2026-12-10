# Error envelope specification — NestJS ↔ Laravel parity

Every error response the API emits has exactly this shape (Phase E port;
verified by boot probe 2026-12-07, deleted after verification):

```json
{ "message": "...", "code": "...", "errors": {}, "meta": {} }
```

Field-by-field, with the Laravel source that defines each behavior.

## Envelope fields

| Field    | Behavior | Laravel source |
| -------- | -------- | -------------- |
| `message` | Resolved message; unsafe errors hide detail; missing translations fall back to the code itself | `apps/backend/Modules/Core/app/Exceptions/ExceptionHelper.php:7-15` (`format_exception_response`) |
| `code`    | The dotted error code verbatim (`http.404`, `contact.email.required`) | `ExceptionHelper.php:11` |
| `errors`  | `meta.errors ?? {}` — always an **object** (Laravel `(object) []`), never array/null | `ExceptionHelper.php:12` |
| `meta`    | `meta` with the `errors` key removed | `ExceptionHelper.php:56-63` (`filter_exception_meta`) |

NestJS implementation: `src/core/errors/all-exceptions.filter.ts` →
`{ message, code, errors, meta }` in that key order.

## Message resolution (`ExceptionHelper::resolve_exception_message`, lines 17-34)

1. `!isSafe` → `core::errors.internal_server_error` → `"Something went wrong"`
   (unsafe detail is never leaked; `Modules/Core/lang/en/errors.php:10`).
2. Safe: resolve the translation key (`resolve_translation_key`, lines 36-53):
   - `http.X` → `core::errors.X`
   - `module.rest.of.key` → `module::errors.rest.of.key` — **first** dot splits
     module from key; the key keeps remaining dots (`explode('.', 2)` PHP
     semantics; JS `split('.', 2)` truncates and is wrong).
   - no dot → the code itself is the key.
3. Translate with `:param` interpolation from `messageParams`
   (`BaseException.php:11-20`); unknown `:placeholders` are left verbatim.
4. Translation missing → the code itself.

NestJS: `src/core/errors/i18n/messages.ts` (`CORE_ERRORS` is the full port of
`Modules/Core/lang/en/errors.php`; `MODULE_ERROR_CATALOGS` +
`registerErrorCatalog(module, catalog)` replace `module::errors.*` lookups).
One kernel-only addition, no Laravel counterpart: `core.gateway.unimplemented`
(fail-closed gateway placeholders, 503).

## Mapping (`ExceptionMapper.php:14-58`)

| Laravel exception | code | http | errors |
| ----------------- | ---- | ---- | ------ |
| `BaseException`   | passthrough | passthrough | from meta |
| `ValidationException` | `http.422` | 422 | `$e->errors()` → `{field: [messages]}` |
| `AuthenticationException` | `http.401` | 401 | `{}` |
| `AuthorizationException` | `http.403` | 403 | `{}` |
| `ModelNotFoundException` | `http.404` | 404 | `{}` |
| `HttpExceptionInterface` | `http.{status}` | status | `{}` |
| anything else | `http.500` | 500 | `{}` + `isSafe: false` |

NestJS: `src/core/errors/exception-mapper.ts`. The validation row is fed by
`src/core/errors/validation.factory.ts` — class-validator messages grouped
into Laravel's `{field: [messages]}` shape on the global `ValidationPipe`
(`whitelist` + `forbidNonWhitelisted` mirror FormRequest's reject-unknown-keys).

`BaseException` parity: `code`, `httpStatus` (default 400), `meta = []`,
`isSafe = true`, `messageParams = []` — `src/core/errors/base.exception.ts`.

## Verified responses (Phase G golden-master, 2026-12-09)

The empty-`meta` cases were corrected in Phase G: `ExceptionHelper::filter_exception_meta`
returns a PHP **array**, and an empty PHP array encodes as `[]`, not `{}`. The
filter now renders `meta: []` when there are no meta keys (verified against the
running Laravel oracle), so error envelopes byte-match.

| Case | Response |
| ---- | -------- |
| unknown route | `{"message":"Resource not found","code":"http.404","errors":{},"meta":[]}` |
| DTO validation | `{"message":"Validation failed","code":"http.422","errors":{"name":["name must be longer than or equal to 3 characters"],"email":["email must be an email"]},"meta":[]}` |
| module-coded throw | `{"message":"contact.email.required","code":"contact.email.required","errors":{},"meta":{"field":"email"}}` (no registered Contact catalog yet → code-as-message fallback, rule 4) |
| unsafe throw | `{"message":"Something went wrong","code":"http.500","errors":{},"meta":[]}` |
| unimplemented gateway | `{"message":"This capability is not available yet.","code":"core.gateway.unimplemented","errors":{},"meta":{"gateway":"TenantGateway"}}` |

Catalog strings verified against `Modules/Core/lang/en/errors.php:6-10`.

## Success envelope (companion, `src/core/http/mapper.ts`)

Laravel's resource layer wraps responses; the shapes:

- single `JsonResource` → `{ data: {...} }` (default wrap; `ContactMessageResource.php` uses no `withoutWrapping`)
- plain collection → `{ data: [...] }`
- paginated → `{ data: [...], links, meta }` — `links` =
  `{first,last,prev,next}`; `meta` = `{current_page, from, last_page, links,
  path, per_page, to, total}` — `vendor/laravel/framework/src/Illuminate/Http/Resources/Json/ResourceCollection.php`
  (`paginationInformation`/`paginationLinks`/`meta`) over
  `LengthAwarePaginator::toArray()` (vendor …/Pagination/LengthAwarePaginator.php:206-222,
  `linkCollection` :113-139, `UrlWindow` with `onEachSide = 3`).
  `meta.links` entries: `{url, label, page, active}`; gap entries `{url: null,
  label: '...', active: false}` (no `page` key); prev/next labels
  `&laquo; Previous` / `Next &raquo;` from `apps/backend/lang/en/pagination.php:16-17`.

Page-URL rule: `path?page=N` only (no query appends; controllers never call
`appends()`). `per_page` clamps to `[1, 100]`, default 15
(`Modules/Core/app/Utils/Pagination.php:7-22`).

Phase G's golden-master replay is the authoritative check of this document.
