# Phase M — Media module

Written against MASTER v0.1 · Track: Platform β · Executor: agent · Depends on: J (tenancy middleware); I · Parallel with: N, P

## Goal

Port Media (3,938 prod LOC, 8 controllers, 13 actions, 2 models, 4 migrations, 4 requests, 8 routes): folder/file trees, multipart upload, image processing (sharp), storage via F's abstraction, public serving + URL parity.

Laravel source: `apps/backend/Modules/Media/**` (note: LayoutMediaReferences moved to Core recently — treat Core as owner), `config/filesystems.php` + image preset configs, `Modules/Media/lang/*`.

## Steps

1. Loop 0–4: media tables (folders, files — tenant-scoped; check §4.4), entities, migrations; DDL parity.
2. **Upload pipeline:** multipart handling (Nest `FileInterceptor`/`FilesInterceptor`): field names, size limits, MIME allow-list — all extracted from the FormRequests and config; error parity on oversize/bad-type (same codes).
3. **Image processing:** port every preset/variant transformation from Laravel (intervention/image usage) to sharp — the variant list, dimensions, quality, format, and generated-path conventions must be identical; file layout on disk via F's storage (local driver paths byte-compatible so goldens' file URLs normalize cleanly).
4. Folder tree operations (create/rename/move/delete with child constraints — error families), file listing/patch/delete, media reference cleanup events (LayoutMediaReferences contract in Core — emit the same contract events).
5. Routes: admin CRUD + public serving endpoints; URL shapes identical.
6. Loop 14 matrix: upload happy/oversize/bad-mime, folder-cycle/move-into-child errors, public URL fetch (binary compare: content-length + content-type + a hash — the differ needs a binary mode for these specs), tenant isolation on file access.
7. Loop 15–16.

## Verification

- Parity matrix green incl. binary fetch specs; uploaded test image produces byte-identical variants (hash compare) vs Laravel's output for the same source.
- Schema allow-list shrinks by media tables.

## Acceptance criteria

- [ ] Upload/processing/serving parity proven; variants hash-identical.

## Ported log

(executing agent fills this in.)
