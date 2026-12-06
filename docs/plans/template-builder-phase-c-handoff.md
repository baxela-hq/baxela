# Template Builder — Phase C handoff (block-kit, blocks, builder app)

You are implementing **Step C** of the approved Template Builder plan. After your round,
this session reviews the phase senior-level — that workflow is now fixed: another model
implements, this session reviews. The plan (`docs/plans/template-builder.md`, rev 11)
wins on every disagreement.

## State you inherit

- Branch `feat/template-builder` (tip `5e757433` and later), pushed to GitHub as a
  **backup** on the owner's instruction (`2026-12-06`). Keep pushing your commits as
  backups as you go — but never check anything on GitHub (no `gh`, no Actions), never
  push any other branch, and never open PRs.
- Phases A (backend) and B (workspace migration) are complete and review-approved. The
  root pnpm workspace exists with `apps/storefront` only; the storefront production image
  builds from the repo root; the dev storefront runs under the root-mount arrangement.
- The six invented block manifests are **owner-confirmed as-is** (`ec54051f` records it):
  build against exactly those fields, no reinterpretation.
- Phase B review fixes in force: `verifyDepsBeforeRun: false` in the workspace file
  (installs are owned by the dev entrypoint's stamp check — never trigger hidden
  installs), and the network-tolerance keys live in the workspace file.

## Read first

- **§3.2** (Puck adapter and the canonical document), **§3.3** (manifests, the four
  version kinds, field kinds and roles), **§3.7** (block interface: BlockContext, the
  money contract with its verdict order, rich-text sanitizer, capabilities, the
  three-host rules), **§3.4** (the TypeScript binding provider and the storefront
  resolution budget), **§8.5** (preview data path), **§9.1–§9.4** (rendering pipeline,
  the same block in both hosts, caching, Server/Client split, the block table),
  **§12** (the test series and what each proves).

## Task 0 — the rest of Step 0 first (hard gate for C)

Step 0 is a hard gate (§14 risk table) and four of its questions are still open. Run
them on a throwaway branch as before; record each result in a short file under
`docs/plans/` on that branch; never merge the branch.

1. **Puck at runtime** (§11 spike 1) in Next 16.3.3 on the real workspace: mount, canvas
   style sync, right-to-left canvas, `dictionary` coverage, bundle size, and editing plus
   serialising every manifest kind. Record the HTML the rich-text field produces for
   every control it offers and check it against `contracts/rich-text.json` (§3.7).
2. **Persian experience** (spike 2): a recorded demo of the editor in Persian. This is
   the **evidence for D8** — hand it to the owner; the owner decides D8. RTL-specific
   editor configuration waits for that decision; do not guess it.
3. **Server Component architecture** (spike 3): a server block renders with resolved
   data and `ctx`; a client leaf hydrates and uses the capabilities context; the same
   components render in the Puck canvas; the sanitizer returns identical output in the
   canvas and on the server for the rich-text corpus.
4. **CLI** (spike 5): whether `@puckeditor/core` imports `@puckeditor/cli` at runtime
   (§10.4). If it does not, record that — it decides whether the pnpm override for the
   canary CLI (§10.4/§11) is load-bearing or inert.

**If any spike proves Puck unusable in our setup, stop and report.** That is the hard
gate doing its job, not a failure. D8 and D10 stay owner decisions; do not guess them.

## Task 1 — extend the workspace

Add `packages/block-kit`, `packages/blocks` and `apps/builder` to the root
`pnpm-workspace.yaml`; add the storefront's `transpilePackages` for them (§10.1);
add the pnpm override for `@puckeditor/cli` per §10.4; extend the CI workflow files for
packages and builder jobs **as code only** (§10.3 row — never verified on GitHub). The
admin app stays untouched.

## Task 2 — `@baxela/block-kit` (§3.7, §3.3, §3.4, §3.5)

- The TypeScript zod schemas interpreted from the canonical manifests, and the generated,
  committed prop types with the CI freshness check (§3.3 table).
- The TypeScript `DocumentValidator` (§3.5), reaching the **same verdict and error code**
  as the PHP side on every fixture.
- `sanitizeRichText` on `isomorphic-dompurify` pinned `4.4.0` (§10.4), configured from
  `contracts/rich-text.json`; the cross-environment corpus test (§12 R series).
- The money contract **exactly as §3.7 defines it**: `toDisplayAmount` with the fixed
  verdict order (amount_malformed → precision → overflow), `createMoney` reporting
  overflow once and only on that verdict, each host passing **one reporter to both
  calls**. Tests Y1–Y5 and Y11–Y21 in Vitest, on both this package and where the plan
  says "both packages".
- The binding provider and the storefront resolution pipeline (§3.4): one HTTP request
  per distinct source, at most six in flight, 2,000 ms per request and 3,000 ms per
  document aborts passed through `apiFetch`, resolution wrapped in React `cache()`.
  Query fixtures (§3.4 P/C/B/S) and golden responses (O series) run through it.
- `BlockRenderer`, the capabilities contexts (`Live`/`Inert` providers, §3.7 capability
  table), and the V-series document fixtures through the TS validator.

## Task 3 — `@baxela/blocks` (§9.4)

The nine first-party blocks against the confirmed manifests, each one implementation
used by storefront, canvas and preview (§3.7: "A block has one implementation"). Server
and client split follows §9.4's table. Blocks never format money their own way, never
touch the network directly, and read everything through `ctx` (§3.7 CI scan stays).

## Task 4 — `apps/builder` (§3.2, §8.5, §8.6, §9.2)

The Puck editor app: the adapter (§3.2 — document⇄Puck conversions, `$unsupported`
placeholder, save aborts on zones/slot props), the canvas with
`InertBlockCapabilitiesProvider` and the navigation guard, the preview running the same
three steps as the storefront (§8.5), the API client per §8.6 (one absolute base URL,
`NEXT_PUBLIC_API_BASE_URL`, no cookies, timeouts per the table), and the media picker
against the A1/A2 admin endpoints (§8.2). The canvas context gets its money values from
`createMoney` too, rate `"1"`, one reporter (§3.7).

## The gate (§11, Step C row)

Contract fixtures agree (TypeScript and PHP sides reach the same verdicts on V, R, M, S
and O); the editor **saves, reloads and previews** a page layout end-to-end against the
dev stack; sanitizer output is identical in the canvas and on the server. Backend suites
are not run — per §12's opening decision — and **no backend file changes in Step C**;
if you find yourself wanting one, stop and report.

## Rules

- Conventional commits on `feat/template-builder`; committing as you go is sanctioned.
  The branch has a remote **as a backup only** (owner decision, 2026-12-06): keep pushing
  your commits as you go, but never check anything on GitHub (no `gh`, no Actions), never
  push any other branch, and never open PRs; no rebases of landed history.
- **Start every round from the current tip and never force-push.** Before pushing, fetch
  and rebase your own unpushed commits onto the moved tip (`git fetch && git rebase
  origin/feat/template-builder`). Only this session may rewrite pushed history. Phase C
  began from a stale base and force-pushed over the reviewer's D11-recording commit,
  silently dropping the owner's decision from the backup — never again.
- **§7.4 / Step A4 stays out of your scope.** D11 is approved (2026-12-06) and A4 is
  scheduled as the last build step, after Phase D — do not start it. The gate test G1
  stays in the suite until A4 begins. Also frozen: the six confirmed manifests (no field
  changes), the plan document, and `main`.
- No GitHub CLI or Actions, in any form, for any app (owner rule, in your instructions).
- `docs/port/` does not exist on this branch; if you ever see it, it belongs to another
  effort — leave it alone.
- Heavy commands one at a time (4-core laptop); `nice -n 10` per the global default
  unless the owner lifts it for this phase. Scope checks during iteration; the full set
  once.
- When done: append a round note to the phase B review-note file (or a new
  `…-phase-c-review-note.md`) with what you built, the gate evidence and the commands,
  then stop for review.
