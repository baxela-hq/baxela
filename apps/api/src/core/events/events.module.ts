import { Global, Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';

// Global event bus (@nestjs/event-emitter over eventemitter2). Consumers
// subscribe with @OnEvent(EventClass.name) in their module providers;
// producers inject EventEmitter2. Cross-module payloads are DomainEvent
// subclasses under core/events/contracts (one namespace per module,
// ported by the owning module phase per MASTER loop step 10).
@Global()
@Module({
    imports: [EventEmitterModule.forRoot({ wildcard: false })],
    exports: [EventEmitterModule],
})
export class CoreEventsModule {}
