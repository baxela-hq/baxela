// Port of Admin\Token\* — /api/v1/auth/admin/machine-tokens (create/list/revoke).
import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiForbiddenResponse, ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { MachineTokenDto } from '../../dto/machine-token.dto';
import { CreateMachineTokenAction, ListMachineTokensAction, RevokeMachineTokenAction } from '../../actions/admin/machine-token.actions';
import { toCreatedMachineToken, toMachineTokenList } from '../../mappers/machine-token.mapper';

@ApiTags('Auth (admin)')
@Controller({ path: 'auth/admin/machine-tokens', version: '1' })
export class AdminMachineTokenController {
    constructor(
        private readonly create: CreateMachineTokenAction,
        private readonly list: ListMachineTokensAction,
        private readonly revoke: RevokeMachineTokenAction,
    ) {}

    @Post()
    @HttpCode(201)
    @RouteName('api.auth.admin.machine-tokens.create')
    @ApiOperation({ summary: 'Mint a machine token (explicit abilities, shown once)' })
    @ApiCreatedResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    @ApiNotFoundResponse()
    @ApiUnprocessableEntityResponse()
    async createToken(@Body() dto: MachineTokenDto) {
        return toCreatedMachineToken(await this.create.handle(dto));
    }

    @Get()
    @RouteName('api.auth.admin.machine-tokens.list')
    @ApiOperation({ summary: 'List machine tokens (metadata only)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    async listTokens() {
        return toMachineTokenList(await this.list.handle());
    }

    @Delete(':id')
    @HttpCode(204)
    @RouteName('api.auth.admin.machine-tokens.revoke')
    @ApiOperation({ summary: 'Revoke a machine token' })
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    @ApiNotFoundResponse()
    async revokeToken(@Param('id') id: string) {
        await this.revoke.handle(id);
    }
}
