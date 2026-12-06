# Phase AG — Realtime: Reverb → socket.io

Written against MASTER v0.2 (OQ-7 resolved in round 1) · Track: Infra η · Executor: agent · Depends on: Z (broadcast-worthy events), K (channel auth) · Parallel with: AE/AF

## Goal

Replace Reverb with a Nest websocket layer. **OQ-7 is resolved (round 1): swap both frontend clients to socket.io-client** — we own both ends; no Laravel-broadcasting-protocol emulation on the server. Channel semantics (names, payloads, auth rules) are preserved; only the transport client changes.

Laravel source: broadcast events (B's events catalog flagged as broadcastable — grep `ShouldBroadcast`), Reverb config in compose + `apps/backend/.env`, laravel-echo usage in `apps/admin` + `apps/storefront` (how channels are joined/authed today).

## Steps

1. ~~Decision input (if OQ-7 still open)~~ — resolved: client swap. If the owner reopens it, write the one-page comparison and record the reversal here.
2. **Channel inventory:** public/private/presence channels, names/patterns, payload shapes, auth endpoint semantics (Laravel's `/broadcasting/auth` equivalent — membership-enforced private channels per tenancy rules).
3. Implement `@nestjs/websockets` socket.io gateway(s): namespace/channel mapping 1:1 with the inventory; emit points wired into Z's notification/event flows at the same Laravel broadcast points; private-channel auth guard (tenant + membership semantics identical).
4. Compose: `api` serves the socket path; **`reverb` service stays running** until AJ/AK (or this phase, if client-swap chosen and both apps are switched) prove nothing connects to it — then remove in this phase or defer removal to AO (record which).
5. If client swap: minimal PRs to admin/storefront replacing laravel-echo with socket.io-client at their existing subscription points (kept surgical; full type rewiring stays in AJ/AK).
6. Parity: harness gains a socket listener fixture (subscribe as a seeded actor, trigger the producing event via API, assert channel + payload); matrix rows for each broadcast family.

## Verification

- Live end-to-end: trigger order-status change → connected test client receives the same channel/payload Laravel's Reverb would deliver (compare against a recorded Reverb session golden).
- Auth: cross-tenant subscriber rejected identically.

## Acceptance criteria

- [ ] Channel inventory complete; gateway + auth parity proven; reverb decommission decision recorded.

## Ported log

(executing agent fills this in.)
