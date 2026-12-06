# Phase M — Media module

Written against MASTER v0.2 (round-1 correction R1-14) · Track: Platform β · Executor: agent · Depends on: J (tenancy middleware); I · Parallel with: N, P

## Goal

Port Media (3,938 prod LOC, 8 controllers, 13 actions, 2 models, 4 migrations, 4 requests, 8 routes): folder/file trees, multipart upload, image processing (sharp), storage via F's abstraction, public serving + URL parity, **and the full object-lifecycle machinery from `multi-tenancy.md` §6.4** — Media is NOT "CRUD plus sharp".

Laravel source: `apps/backend/Modules/Media/**` (note: LayoutMediaReferences moved to Core recently — treat Core as owner), `config/filesystems.php` + image preset configs, `Modules/Media/lang/*`, **`docs/plans/multi-tenancy.md` §6.4 (media coordination tables + locking order + deletion semantics)**.

## Steps

1. Loop 0–4: media tables — folders/files **plus the §6.4 coordination tables: `media_object_locks`, `media_deletion_intents`, `media_object_generations`** (§4.4 rev 4.5–4.9 additions; tenant-scoped). Entities + migrations; DDL parity.
2. **Upload pipeline:** multipart handling (Nest `FileInterceptor`/`FilesInterceptor`): field names, size limits, MIME allow-list — all extracted from the FormRequests and config; error parity on oversize/bad-type (same codes). Per-store media paths (§6.4) via F's storage.
3. **Image processing:** port every preset/variant transformation from Laravel (intervention/image usage) to sharp — the variant list, dimensions, quality, format, and generated-path conventions must be identical; file layout on disk via F's storage (local driver paths byte-compatible so goldens' file URLs normalize cleanly).
4. **Object lifecycle (R1-14 — port §6.4 exactly):** object locking (same-key concurrency protection), generations (`media_object_generations` fencing), deletion intents + **generation-fenced deletion**, the documented **critical locking order**, safe retry + cleanup behavior. Do not reduce this to plain delete.
5. Folder tree operations (create/rename/move/delete with child constraints — error families), file listing/patch/delete, media reference cleanup events (LayoutMediaReferences contract in Core — emit the same contract events).
6. Routes: admin CRUD + public serving endpoints; URL shapes identical.
7. Loop 14 matrix: upload happy/oversize/bad-mime, folder-cycle/move-into-child errors, public URL fetch (binary representation per G: content-length + content-type + SHA-256 + pixel-compare for variants), tenant isolation on file access, **lifecycle specs: concurrent same-key upload (lock behavior), delete-during-generation (fencing), deletion-intent retry**. Protected-route specs follow the skip/unskip rule (`requiresPhase: K` where not yet available — usually K has landed by M; check).
8. Loop 15–16.

## Verification

- Parity matrix green incl. binary + lifecycle specs; uploaded test image produces pixel-identical variants vs Laravel's output for the same source.
- Schema allow-list shrinks by media tables incl. the three coordination tables.

## Acceptance criteria

- [ ] Upload/processing/serving parity proven; variants pixel-identical.
- [ ] §6.4 locking/generation/deletion semantics ported and proven by lifecycle specs.

## Ported log

(executing agent fills this in.)
