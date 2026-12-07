# List-endpoint query param format (spatie/laravel-query-builder parity)

Extracted 2026-12-07 from `grep allowedFilters|allowedSorts|allowedIncludes|allowedFields`
across all modules + the admin client's outgoing params. Sources cited per rule.
NestJS implementation: `src/core/query/query.service.ts`.

## Query params

| Param | Format | Source |
| ----- | ------ | ------ |
| `filter[<name>]=<v>` | filter object; arrays via `filter[name][]=a&filter[name][]=b` (qs extended parsing) | spatie `AllowedFilter`; exact arrays → `WHERE IN` (`vendor/spatie/.../Filters/FiltersExact.php:26-29`) |
| `sort=<col>` / `sort=-<col>` | `-` prefix = desc; comma-separated = multiple keys | spatie `AllowedSort`; actions also chain a trailing `->orderBy()` tiebreaker after `allowedSorts` (e.g. `ListContactMessageAction.php:35`) |
| `include=<rel>` | comma-separated relations | spatie `AllowedInclude` — used in exactly TWO places: `Catalog/app/Repositories/Queries/ProductQuery.php:23` (variants/options/categories/images) and `Order/app/Actions/Admin/Order/ListOrderAction.php:17` (items) |
| `page` / `per_page` | paginator; `per_page` clamped `[1,100]`, default 15 | `Modules/Core/app/Utils/Pagination.php:7-22`; shape in E's paginator |
| `fields[...]` | **never used** in this codebase (0 hits) — not implemented | grep census |

## Filter operators in use (census: 131 declarations)

| Operator | Count | SQL | Notes |
| -------- | ----- | --- | ----- |
| `AllowedFilter::exact` | 75 | `col = v` / `col IN (…)` for arrays | |
| `AllowedFilter::partial` | 20 | `col LIKE '%v%'` (no wildcard escaping — spatie passes the raw value) | |
| `AllowedFilter::callback` | 16 | arbitrary (`whereIn`, `whereHas`, raw LOWER LIKE) | e.g. `ListProductCommentAction.php:22-30` — comma-splitting of ids happens HERE (`filterIds`), not in spatie |
| `AllowedFilter::custom` | 20 | custom classes | `NullableExactFilter` (3), `TranslationTitleFilter` (14), `CreatedFromFilter`/`CreatedToFilter`, `FailedJobExceptionSearchFilter` — port as per-module callbacks |

Client evidence (admin): `filter[id]`, `filter[status]`, `filter[email]`, …
sent as single values; `'sort'` referenced in 61 places.

## Rejection parity (invalid filter/sort/include)

spatie throws `InvalidFilterQuery`/`InvalidSortQuery`/`InvalidIncludeQuery`
(`vendor/spatie/.../Exceptions/`), which extend Symfony `HttpException(400)`.
`ExceptionMapper.php:46-49` maps `HttpExceptionInterface` →
`BaseException(code: 'http.400')`. **Core's catalog has no `400` message key**
(`Modules/Core/lang/en/errors.php:6-10` lists 401/403/404/422/429/500 only), so
message resolution falls back to the code itself. Rendered envelope, verbatim:

```json
{ "message": "http.400", "code": "http.400", "errors": {}, "meta": {} }
```

The spatie exception's descriptive message (`Requested filter(s) … are not
allowed. …`) is **never rendered** — the mapper only uses the code. Strict mode
is on (`vendor/spatie/.../config/query-builder.php:47-59`:
`disable_invalid_*_exception => false`).

## Cross-engine caveat (recorded for Phase G)

Laravel runs MySQL (ci collation ⇒ case-insensitive `LIKE`); the NestJS port
runs PostgreSQL (`LIKE` is case-sensitive; parity uses `ILIKE` for partial
filters where behavior must match — the harness diff will confirm). spatie's
partial filter does not escape `%`/`_` in client input on either engine.
