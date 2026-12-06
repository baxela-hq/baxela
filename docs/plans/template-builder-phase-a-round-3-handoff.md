# Template Builder — Phase A round 3 handoff (senior review verdict + close-out)

Your round 2 was reviewed senior-level, against the plan and against the running code.
**Verdict: no mistakes found. Nothing to rework.** Phase A (A1–A3) is complete against the
plan's gates. This note gives you the review verdict, two small close-out tasks, and an
explicit stop.

## Review verdict on round 2 (all verified, not taken from your note)

- **Task 0** — six commits on `feat/template-builder` (docs → A1–A3 bundle → E/N/W tests →
  contracts/goldens/Core move → generator fix → round 2 note). `main` untouched at
  `86c84c1a`. Nothing pushed. ✓
- **Task 1** — I read every new test against §12 and traced the arithmetic: E10's limits
  `[1475, 475, 995]` are exactly what the controlled clock produces; E12's 65–85 ms window,
  E15's 1,150–1,200, E18's 60 round trips (12 begins + 12 commits + 36 statements), E19's
  boundary and E20/E21's PostgreSQL semantics all match rev 11, including the corrected E2.
  The `DelayedPgsqlConnection` recording-after-execution semantics (callback-stopped
  statements unrecorded, 57014 ones recorded) are correct and documented in the class.
  **I re-ran the whole new series plus G1 on PostgreSQL: 27 passed, 725 assertions, ~70 s.**
- **The probes** (`$beforeStatementProbeForTests`, `$installProbeForTests`) are
  production-safe: null by default, inert in production, and every test usage clears them
  in `finally`. The controlled clock is cleared by `restoreDefaultConnection()`
  (HelperTrait.php:192) — I checked, because E10 not clearing it would have poisoned E11;
  it doesn't.
- **Task 2** — compose mount `./contracts:/var/contracts:ro` verified live in the
  container (read-only), README documents it, manual copy gone. ✓
- **Task 3** — fixtures committed; generated via the real gateways; the
  freshly-migrated-database caveat is documented in the command docblock. ✓
- **Task 4** — `LayoutMediaReferences` in Core; zero `Modules\Builder` references in
  Content. ✓
- `composer analyse`: clean (re-run by me). Full SQLite suite: re-run by the reviewer
  separately; your 1920/52/0 claim matches the skip accounting (26 PG-only E/N/W + 26
  round-1 skips).
- W6/W7's commit-then-reopen dance around `RefreshDatabase` is delicate but deliberate and
  commented — accepted as built.
- One observation, no action: E19 is the tightest timing test (~2,700 ms expected against a
  2,800 ms ceiling). If it ever flakes on loaded hardware, widen the ceiling with a comment
  citing §12's margin — do not tighten anything else.

## Task 1 — the manifest confirmation table (the only blocking item left)

The six invented manifests (`rich-text`, `category-showcase`, `brand-row`, `featured-posts`,
`promo-banner`, `faq`) still await the owner's field-by-field confirmation, and Step C
cannot start without it. Make the owner's decision cheap:

- Create `docs/plans/template-builder-manifests-for-confirmation.md`.
- For each of the six: a table of every field — name, kind, role, required, default,
  constraints — followed by the plan evidence it was derived from (§3.3 field kinds and
  roles, §3.4 providers and their contracts, §9.4 block list, §3.7 for rich-text), and an
  explicit marker for what is pure invention with no plan basis.
- End with one summary question per manifest: confirm as-is / amend / drop from v1.
- **Do not change the manifest files themselves** while awaiting the owner's answers.

## Task 2 — reconcile the review note header (small doc fix)

`docs/plans/template-builder-phase-a-review-note.md` still opens with "Implemented on
branch `main`, uncommitted" and gate numbers from round 1 (1918/24). The round 2 addendum
at the bottom contradicts it. The external reviewer reads this file top-to-bottom — update
the **State** line at the top to the round 2 facts (branch `feat/template-builder`,
committed, current gate numbers, G1 green) and mark the round 1 table as the first-round
record. Commit as `docs(monorepo): reconcile phase A review note state`.

## Task 3 — stop

Nothing else remains in A1–A3 scope. In particular, do **not**:

- start A4 (§7.4 transfer — blocked on D11, G1 enforces it);
- start Steps B, C or D, or Step 0 (owner-run spikes);
- wire CI jobs or compose overrides for the H series (§10.3 puts CI work in B/D);
- touch `docs/port/` — it belongs to a separate effort by another session; keep it out of
  every Phase A commit;
- modify the plan document or the six frozen manifests.

When Tasks 1 and 2 are committed on `feat/template-builder`, report and stop. The owner
confirms the manifests, then hands the diff to the external reviewer.
