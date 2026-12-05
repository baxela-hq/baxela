# Phase Z — Notification module

Written against MASTER v0.1 · Track: Services ζ · Executor: agent · Depends on: K (actor events), E/F (bus+queue) · Parallel with: commerce ε

## Goal

Port Notification (6,735 prod LOC, 23 controllers, 21 actions, 4 models, 4 migrations, 4 requests, 23 routes): channels (mail, database, web-push), templates, the event→notification listener farm (main cross-module consumer), digests/queued sends.

Laravel source: `apps/backend/Modules/Notification/**` incl. `Emails/`, `Console/`, `Services/`; B's events catalog (the subscription list is the spec).

## Steps

1. Loop 0–4: notification tables (tenant-scoped), entities, DDL parity.
2. **Channel abstraction:** port the channel interface + `NotificationService` dispatch (channel selection rules, per-recipient preferences if present); mail channel via nodemailer-compatible transport pointed at the compose `mail` service (mailpit) — template rendering: extract the Laravel Blade/text templates under `Emails/` and port to a TS template mechanism (handlebars or template literals — keep output byte-comparable for parity specs where user-visible; decide and record).
3. **Listeners:** port every listener from B's catalog: which contract events trigger which notifications, immediate vs queued (BullMQ), retry/backoff per F's mapping table.
4. web-push channel via `web-push` npm (VAPID keys via env; parity of payload shape for the storefront service-worker contract).
5. Database channel (in-app notifications): list/read/unread routes (23 routes via loop 5–13), preferences management if present.
6. Loop 14 matrix: trigger→send observable for each major event family (checkout completed, order state change, auth events like lockout per security-s4), unread/read flows, template output specs, preference filtering.
7. Loop 15–16.

## Verification

- Parity matrix green; mailpit receives identical subjects/bodies for template specs; listener catalog coverage checklist (B's list ↔ ported listeners) complete.

## Acceptance criteria

- [ ] Channels + listeners + templates ported; matrix green; freeze logged.

## Ported log

(executing agent fills this in.)
