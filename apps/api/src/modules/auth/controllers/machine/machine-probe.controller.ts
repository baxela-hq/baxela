// DEV-ONLY machine-route probe (K): proves the machine guard chain on a real
// route before AA wires the four Webhooks endpoints. Registered only when
// NODE_ENV !== production (see AuthModule). Route name carries the `machine`
// audience so ResolveTenantGuard resolves the tenant from the token row and
// MachineTokenGuard enforces bearer-only + the `orders.read` ability.
import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { RequireAbility } from '../../decorators/require-ability.decorator';

@ApiTags('Auth (machine probe — dev only)')
@Controller({ path: 'auth/machine/probe', version: '1' })
export class MachineProbeController {
    @Get()
    @RouteName('api.auth.machine.probe')
    @RequireAbility('orders.read')
    @ApiOperation({ summary: 'Dev-only machine-guard probe (requires orders.read)' })
    probe() {
        return { data: { ok: true } };
    }
}
