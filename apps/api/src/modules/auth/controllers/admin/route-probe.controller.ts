// DEV-ONLY fail-closed route-name probe (K): an admin-audience route whose
// name (`api.auth.admin`) does NOT match PermissionMiddleware's regex
// (`api.{module}.admin.{resource}…`) must be rejected 403 by PermissionGuard —
// proving the fail-closed check fires exactly like Laravel's. Registered only
// when NODE_ENV !== production.
import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';

@ApiTags('Auth (route-name probe — dev only)')
@Controller({ path: 'auth/admin/__route-probe', version: '1' })
export class RouteNameProbeController {
    @Get()
    @RouteName('api.auth.admin')
    @ApiOperation({ summary: 'Malformed admin route name — must 403 (fail-closed)' })
    probe() {
        return { data: { reached: true } };
    }
}
