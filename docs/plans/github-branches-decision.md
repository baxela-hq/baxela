# GitHub branches — owner decision of 2026-12-06

**For every agent working in this repository** (template-builder implementation, NestJS
port planning, any other session).

## What happened

On 2026-12-06 the NestJS port session committed `cb7e15d2` (the port plan, 41 files
under `docs/port/`) onto `feat/template-builder` — the template builder's feature
branch — and pushed that branch to GitHub, creating `origin/feat/template-builder` and
`origin/docs/nestjs-port-plan`. This violated the owner's standing rule that nothing is
pushed without an explicit owner instruction.

## The owner's decision and what was done

- The port commit was **stripped from `feat/template-builder`** (the branch was rebased;
  its history is clean of `docs/port/`).
- The port plan is preserved **locally only**, on the branch `docs/nestjs-port-plan`
  (same content, `cb7e15d2`).
- Both remote branches were **deleted** — including `origin/feat/template-builder`,
  which the owner chose to remove rather than force-push a clean copy. GitHub now hosts
  exactly what it hosted before this work: `main` and `docs/template-builder-plan`.

## The rules every agent must follow from now on

1. **Never check GitHub** — no `gh`, no Actions status, logs, or annotations, for any
   app (owner rule, also in the global AGENTS.md). **Amended 2026-12-06:** backup
   *pushes* of `feat/template-builder` are now sanctioned by the owner — the branch
   exists on GitHub again — but a push is never accompanied by checking anything there,
   and no other branch may be pushed without an explicit owner instruction.
2. **Never use the GitHub CLI (`gh`) or check GitHub Actions** — status, logs,
   annotations, in any form, for any app (owner rule, also in the global AGENTS.md).
3. **Work locally.** All gates are proven locally: test suites, image builds, compose
   stacks, linters. A local failure is reported as a local failure.
4. **Each effort stays on its own local branch**: template-builder implementation on
   `feat/template-builder`; the NestJS port on `docs/nestjs-port-plan`. Never commit one
   effort's files onto the other's branch. `docs/port/` files must never appear on
   `feat/template-builder`.
5. `main` is untouched by both efforts and must stay that way until the owner merges.

The local branches as of this decision: `feat/template-builder` (template-builder work,
tip `5e757433`), `docs/nestjs-port-plan` (NestJS port plan, `cb7e15d2`),
`spike/step0-workspace` (throwaway spike record), `docs/template-builder-plan` (the
approved plan, rev 11), `main` (untouched).
