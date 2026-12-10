import { Global, Module } from '@nestjs/common';
import { GatewayRegistry } from './gateway-registry';

@Global()
@Module({
    providers: [GatewayRegistry],
    exports: [GatewayRegistry],
})
export class CoreGatewaysModule {}
