# Phase AG — Realtime: Reverb → socket.io

Written against MASTER v0.1 · Track: Infra η · Executor: agent · Depends on: Z (broadcast-worthy events), K (channel auth) · Parallel with: AE/AF

## Goal

Replace Reverb with a Nest websocket layer per OQ-7's resolved strategy, preserving the channel semantics (names, payloads, auth rules) the two frontends rely on via laravel-echo — or swapping clients to socket.io-client if that's the review-round decision.

Laravel source: broadcast events (B's events catalog flagged as broadcastable — grep `ShouldBroadcast`), Reverb config in compose + `apps/backend/.env`, laravel-echo usage in `apps/admin` + `apps/storefront` (how channels are joined/authed today).

## Steps

1. **Decision input (if OQ-7 still open):** write a one-page comparison (effort: protocol emulation vs client swap; risk: breaking third-party storefront integrations) and record the owner's decision here. Recommended default per MASTER: client swap.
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
