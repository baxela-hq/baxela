# Phase Z — Notification module

Written against MASTER v0.2 (round-1 correction R1-09: Telegram is in scope) · Track: Services ζ · Executor: agent · Depends on: K (actor events), E/F (bus+queue) · Parallel with: commerce ε

## Goal

Port Notification (6,735 prod LOC, 23 controllers, 21 actions, 4 models, 4 migrations, 4 requests, 23 routes): channels (**mail, database, web-push, Telegram**), templates, the event→notification listener farm (main cross-module consumer), digests/queued sends.

Laravel source: `apps/backend/Modules/Notification/**` incl. `Emails/`, `Console/` (**Telegram polling/webhook-registration commands**), `Services/Notification/Channels/{EmailChannel,DatabaseChannel,WebPushChannel,TelegramChannel}.php`, `routes/api/{public,user,webhook}.php` (the **`api.notification.webpush.*` / `api.notification.telegram.*` public families** — the two declared audience exceptions); B's events catalog (the subscription list is the spec).

## Steps

1. Loop 0–4: notification tables (tenant-scoped), entities, DDL parity.
2. **Channel abstraction:** port the channel interface + `NotificationService` dispatch (channel selection rules, per-recipient preferences); mail channel via nodemailer-compatible transport pointed at the compose `mail` service (mailpit) — template rendering: extract the Laravel Blade/text templates under `Emails/` and port to a TS template mechanism (handlebars or template literals — keep output byte-comparable for parity specs where user-visible; decide and record).
3. **Listeners:** port every listener from B's catalog: which contract events trigger which notifications, immediate vs queued (BullMQ), retry/backoff per F's mapping table.
4. web-push channel via `web-push` npm (VAPID keys via env; parity of payload shape for the storefront service-worker contract).
5. **Telegram channel (R1-09 — full integration, not a mention):** `TelegramChannel` + payload builder; subscription management; user link/unlink; test notification; bot-info endpoint; **incoming Telegram webhook route** (audience: webhook — one of Notification's route files) with verification; polling + webhook-registration console commands (nest-commander, coordinate with AF); Telegram translations in all six languages (lang files → TS maps).
6. Database channel (in-app notifications): list/read/unread routes (23 routes via loop 5–13), preferences management if present.
7. Loop 14 matrix: trigger→send observable for each major event family (checkout completed, order state change, auth events like lockout per security-s4), unread/read flows, template output specs, preference filtering, **Telegram link/unlink/test/webhook-verification families**.
8. Loop 15–16.

## Verification

- Parity matrix green; mailpit receives identical subjects/bodies for template specs; listener catalog coverage checklist (B's list ↔ ported listeners) complete; Telegram webhook rejects unverified updates identically.

## Acceptance criteria

- [ ] Channels (all four incl. Telegram) + listeners + templates ported; matrix green; freeze logged.

## Ported log

(executing agent fills this in.)
