# Port inventory — events, listeners, jobs & queue (2026-12-07)

Source: live tree at 6b3561bf (+uncommitted). Grep-verified.

## Event dispatch sites (`event(new …)`)

| Module | Count | Notes |
|---|---:|---|
| Auth | 5 | incl. lockout notification trigger (security-s4) |
| Core | 3 | incl. TenantResolved (§3.1) |
| Catalog | 1 | product/variant lifecycle |
| Setting | 1 | |
| Tenant | 1 | |
| Webhooks | 1 | |

Baxela is **gateway-heavy, event-light** — the event surface is small; the listener farm is concentrated in Notification.

## Contract events (`Modules\Core\Contracts\Events\*`) and the Notification listener map

Cross-module events are Core-declared contracts; Notification subscribes (its `EventServiceProvider::$listen`):

| Contract event | Notification listeners |
|---|---|
| PostCommentCreatedEvent | NotifyAdminPostCommentCreated |
| PostCommentApprovedEvent | SendPostCommentApprovedToUser |
| OtpRequestedEvent | SendOtpCodeToUser |
| NewDeviceSignInEvent | SendNewDeviceSignInNotification |
| ContactMessageCreatedEvent | NotifyAdminContactMessageCreated |
| OrderCreatedEvent | NotifyAdminNewOrder + SendOrderConfirmationToUser |
| OrderPaidEvent | SendPaymentReceivedNotificationToUser |
| InvoiceReadyEvent | SendInvoiceReadyToUser |
| CreditNoteReadyEvent | SendCreditNoteReadyToUser |
| OrderRefundedEvent | SendOrderRefundedNotificationToUser |
| OrderReturnRequestedEvent | NotifyAdminReturnRequested |
| OrderReturnApprovedEvent / Rejected / Received / Completed | respective Send*ToUser listeners |
| OrderShippedEvent / OrderCompletedEvent / OrderCancelledEvent | respective Send*ToUser listeners |
| PaymentSucceededEvent | NotifyAdminPaymentSucceeded |
| PaymentFailedEvent | (admin notify listener) |

(Z-phase port: one listener class per row; contract events typed in `core/events/contracts` per E step 5.)

## Jobs & queue

- Queue connection: **database**; worker: `queue:work --sleep=3 --tries=3 --max-time=3600` (compose `queue` service).
- §6.1 payload stamping: `Modules/Core/app/Providers/CoreServiceProvider.php:78` (`Queue::createPayloadUsing`) — the F-phase port site.
- `ShouldQueue` classes: 27 (queued listeners + notifications). Dedicated `Jobs/` dirs: 1 module (Webhooks: DeliverWebhookJob per §6.2 — the TenantAware-middleware pattern carrier).
- Broadcast: `NotificationCreated` (ShouldBroadcast) — AG's channel inventory entry.
