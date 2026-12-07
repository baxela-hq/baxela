import type { EntityManager } from 'typeorm';

// R2-03: the transaction propagation contract for checkout participants.
// Cart's checkout creates ONE transaction; every participating gateway call
// receives this context and executes against ctx.manager — never its
// module's default manager. Covers at minimum: OrderGateway.createFromCart,
// InventoryGateway.decrement, cart deletion, the idempotency commit marker.
export interface CheckoutTransactionContext {
    readonly manager: EntityManager;
    readonly transactionId: string;
}
