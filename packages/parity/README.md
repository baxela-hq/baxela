# `@baxela/parity` — golden-master parity harness

The verification machinery for the Laravel → NestJS port. Laravel is the oracle:
**record** its responses as committed goldens, **replay** the same requests against
NestJS, and **diff** status + headers-of-record + body after an explicit,
safety-bounded normalization pass. Plus the **expanded DDL schema gate**
(`parity:schema`) that compares the two databases across every object type the
plan names.

> No test suite is written during the port. This harness, together with
> `typecheck`/`lint`/`build`, *is* the verification (MASTER locked decision #10).

## Quick start (owner's dev stack)

```sh
# Oracles
docker compose up -d                          # Laravel dev stack on :8085 (Postgres)
pnpm --filter api dev                         # Nest on :8090 (needs TENANT_DEV_DEFAULT=1)

# From the repo root:
pnpm parity:record --module=core              # capture Laravel -> goldens/
pnpm parity:check  --module=core              # replay committed goldens against Nest
pnpm parity:schema                            # expanded DDL gate (baxela_backend vs baxela_nest)
pnpm parity:capabilities --sweep              # completed phases + specs still waiting
pnpm parity:bruno  --module=core              # tagged Bruno smoke (goldens stay authoritative)
pnpm parity                                    # turbo task (runs the package `parity` script)
```

`parity:check` / `record` / `replay` accept `--module=<name>` and `--spec=<id>`.
`PARITY_MODULE=<name>` works as a fallback if a shell/package manager swallows the flag.

`record` is read-only against Laravel and **never** reseeds/wipes the Laravel dev
DB (see *Fixtures*). `check` exits non-zero on any `DIFF`/`ERROR`; `SKIPPED` is
visible but not a failure.

## Layout

```
packages/parity/
  specs/<module>/<area>-<entity>.json   # the authored matrix (committed)
  specs/fixtures/<name>.json            # stable id maps for the `ids` normalizer
  goldens/<module>/<spec-id>.json       # the Laravel contract (committed)
  capabilities.json                     # completed phases / capability registry
  schema-allowlist.json                 # tolerated objects, each with a reason
  .runs/<timestamp>/                    # per-run report + diffs (gitignored)
  src/                                  # cli, loader, recorder, replayer, differ,
                                        # normalizers, redaction, schema gate
```

## Spec format

One `*.json` file per route family (and one per error family). Single request or
a scripted flow of captures:

```json
{
  "id": "reference-countries-list",
  "module": "core",
  "request": {
    "method": "GET",
    "path": "/core/public/countries",
    "query": { "country_code": "US" },
    "headers": { "X-Cart-Token": "..." },
    "body": {},
    "tenantHost": "localhost",
    "tenantId": null
  },
  "auth": { "mode": "none" },
  "seedFixtures": [],
  "requiresPhase": "K",
  "notes": "why any normalizer below is safe",
  "normalize": [ { "rule": "ids", "fields": ["data[].id"], "reason": "..." } ],
  "redact": ["access_token"],
  "binary": { "compare": "decoded", "media": "pdf" }
}
```

- `request.path` is relative to the API root (`/api/v1`). `query` is serialized
  spatie/qs-style (`filter[name]`, `filter[name][]`, `sort`, `page`, `per_page`).
  `tenantHost` defaults to `localhost`; `null` sends no tenant signal.
- `auth.mode`: `none | super-admin | admin:<perm> | user:<role> | machine:<abilities>`.
  Real logins land in **Phase K**; until then auth-having specs carry
  `requiresPhase` (see below). The HTTP client always sends
  `Accept: application/json` (Laravel renders the envelope only for JSON).
- `captures`: `[{ "name": "...", "request": { ... } }]` for scripted flows
  (each capture is replayed in order).

### Capability registry & `requiresPhase` (R2-05)

`capabilities.json` lists the completed phases. `requiresPhase: X` resolves
against it:

- phase completed → the spec runs **immediately** (never a stale skip);
- not completed → **skipped-with-report** (never silently passed).

The reverse direction is the **global sweep**: `pnpm parity:capabilities`
prints every spec still waiting on a phase, so the phase that lands `K` (auth)
or `Y` (checkout) knows exactly what to unskip, record, and verify. A module is
not frozen-complete until its previously-skipped specs are green. `AO` asserts
zero stale skips remain.

Each completed phase appends its letter to `capabilities.json` in the same commit
that fills its ported log.

## Normalizers — safety rules enforced in code

Normalization is **opt-in per spec** and validated by `src/safety.ts` at load
time (a bad spec never records or replays). The default is byte-exact: status,
envelope, error codes, message keys, and **pagination meta
(`current_page`, `last_page`, `per_page`, `total`, `from`, `to`, `links`) are
never normalized.**

| Rule | Allowed | Enforced |
| --- | --- | --- |
| `ids` | Explicit id fields only; optional stable fixture map (`fixtureMap`) so cross-entity identity still verifies. | Free-text/wildcard masking rejected; missing fields + fixture map rejected; pagination meta rejected. |
| `timestamps` | Only explicitly named fields. | Whole-object / `*` rejected. Canonicalized to epoch seconds (both sides). | Canonicalizes parseable timestamps to `<ts>` (the tick can never match; parseability is asserted). |
| `fileUrls` | Strip scheme + host only. | Tenant segment + object path are preserved (path only). |
| `sortArraysByKey` | Only semantically unordered collections. | `reason` must say “unordered”. |
| `tokens` | Token/OTP fields → shape descriptor. | Raw values are never stored. |
| `enumValues` | Engine-specific values (queue driver names) → declared-set placeholder. | At least two declared `values`; any UNDECLARED value still diffs loudly. |


**The forbidden move:** normalizing away a real diff without a logged reason in
`notes`. A spec with any `normalize` entry must have non-empty `notes` that
references each rule, and each entry needs its own `reason`. The differ applies
normalizers symmetrically (golden and actual), so a genuine difference survives.

### Bigint ids

Laravel/PDO emits bigint ids as JSON numbers; TypeORM bigint entities emit
strings (`"1"`). The `ids` rule canonicalizes the *named* id field to a number on
both sides, preserving identity (same entity → same value) — it never masks a
different id. This is a cross-engine representation rule, not per-spec masking.

## Binary specs

Binary responses are first-class: a golden stores `status`, `content-type`,
`content-disposition`, `content-length`, and a **SHA-256** of the bytes.
Comparison modes:

- `sha256` — byte equality (deterministic export artifacts);
- `decoded` — image/PDF: content-type + metadata + size tolerance today;
  pixel/text-level comparison wires in with the encoders (Media = sharp,
  Order = headless Chromium) — never byte equality for re-encoded media;
- `structure` — size-tolerant structural compare (export artifacts).

Author binary specs with `"binary": { "compare": "...", "media": "..." }`.

## Fixtures — deterministic, Laravel is never wiped

Every run must start from deterministic seeded state.

- **Nest**: `PARITY_RESEED=1 pnpm parity:check …` re-runs the canonical
  `db:seed` (idempotent upserts) before replay.
- **Laravel**: the oracle is **never** reseeded/wiped without the owner. There is
  no code path that does so; `assertLaravelUntouched()` fails loudly if a spec
  ever asks for a Laravel-side reset.

**Seed-state note (found during G):** the live `baxela_backend` has 2 active
languages (`en`, `fa`) while the current `CoreDatabaseSeeder` activates 6
(`en, fa, de, fr, es, ar`). The live DB is stale relative to its own seeder.
Until the owner decides whether to reseed Laravel, G aligned the Nest dev DB to
the live oracle (`UPDATE core_languages SET is_active=false WHERE code IN
('de','fr','es','ar')`) so the reference-read goldens reflect the committed
oracle. Re-record this spec if Laravel is reseeded.

## Report

Each run writes `packages/parity/.runs/<id>/`:

- `summary.md` / `summary.json` — PASS / DIFF / SKIPPED / ERROR + the per-phase
  skip sweep;
- `<spec-id>.diff.txt` — unified diff;
- `<spec-id>.expected.json` / `<spec-id>.actual.json` — normalized bodies.

Exit code is usable: `1` when any `DIFF` or `ERROR`, else `0`.

## Schema gate (`parity:schema`)

Compares `baxela_backend` (Laravel) against `baxela_nest` (Nest) across:

- tables + columns (type/nullability/default, including numeric precision/scale);
- foreign keys (incl. composite tenant FKs);
- indexes **including partial-unique predicates** (`pg_indexes.indexdef`);
- CHECK constraints;
- **triggers + trigger functions** (tenant-immutability set);
- sequences + ownership;
- enum types;
- views + functions.

`schema-allowlist.json` excuses objects that are not yet ported or are accepted
divergences — **each with a written reason**. A table-level `not_ported` entry
cascades to its columns/indexes/constraints/triggers/sequences. Anything not
allow-listed fails the gate — notably a **dropped trigger even when tables and
columns still match** (verified in G). Regenerate after a structural change with
`pnpm parity:schema --update`; then review the new entries (they are written as
`not_ported` or `accepted_divergence` with reasons).

## Current status (Phase G bootstrap)

- `pnpm parity:check` → **PASS 7 · DIFF 1 · SKIPPED 16 · ERROR 0**.
  The single DIFF is the **known health-route drift**: Laravel serves
  `api.core.public.health.show` at `/core/public/health`, Nest still serves
  `/health` from the D foundation (and the tenancy guard shadows it). It is
  surfaced on purpose and not papered over; route alignment is a follow-up fix.
- `pnpm parity:schema` → **PASSED** (2749 differences accounted for: 2694
  not-yet-ported objects cascaded from 140 pending tables, 55 accepted
  divergences on already-ported core tables — all listed with reasons in
  `schema-allowlist.json`).
- Skipped-with-report (the mechanism works): auth/pagination/error-family specs
  wait on `K`; checkout/idempotency on `Y`; machine routes on `AA`; the FX 500
  path on `L`; contact throttle on `H`; catalog/binary on `Q`.

## Authoring specs in a module phase

Per MASTER loop step 14: one spec per route family **and** one per error family
(`400/401/403/404/409/422/429/500` where the module produces them). Author
auth/tenancy specs now, mark them `requiresPhase: K` (or the owning phase), and
record → replay → diff until clean. Never add a normalizer to hide a real diff;
fix the port or log the divergence.