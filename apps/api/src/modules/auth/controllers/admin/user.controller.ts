// Ports of Admin\User\* controllers + the admin session actions
// (ListUserSessions / RevokeUserSession / RevokeAllUserSessions).
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiCreatedResponse, ApiForbiddenResponse, ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import { BaseController } from '../../../../core/http/base.controller';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { AdminUserDto } from '../../dto/admin.dto';
import { AdminUserActions } from '../../actions/admin/user.actions';
import { SessionActions } from '../../actions/user/sessions.actions';
import { bearerOf } from '../../guards/guard-support';
import { toAdminUser, toSession } from '../../mappers/admin.mapper';

interface ListQueryShape {
    filter?: Record<string, unknown>;
    sort?: string | string[];
    page?: string;
    per_page?: string;
}

@ApiTags('Auth (admin)')
@Controller({ path: 'auth/admin/users', version: '1' })
export class AdminUserController extends BaseController {
    constructor(
        private readonly users: AdminUserActions,
        private readonly sessions: SessionActions,
    ) {
        super();
    }

    @Get()
    @RouteName('api.auth.admin.users.list')
    @ApiOperation({ summary: 'List users (spatie filters, per_page 10)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    async list(@Query() query: ListQueryShape, @Req() req: Request) {
        const sort = query.sort === undefined ? [] : Array.isArray(query.sort) ? query.sort : [query.sort];
        const page = await this.users.list({
            filters: query.filter ?? {},
            sort,
            page: Number(query.page ?? 1),
            perPage: Number(query.per_page ?? 10),
        });
        return this.respondPaginated(
            {
                items: page.items.map((item) => toAdminUser(item.user, item.roles)),
                total: page.total,
                perPage: page.perPage,
                currentPage: page.currentPage,
            },
            req,
        );
    }

    @Post()
    @HttpCode(201)
    @RouteName('api.auth.admin.users.create')
    @ApiOperation({ summary: 'Create a user' })
    @ApiCreatedResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    @ApiUnprocessableEntityResponse()
    async create(@Body() dto: AdminUserDto) {
        const created = await this.users.create(dto);
        return this.respondSingle(toAdminUser(created.user, created.roles));
    }

    @Get(':id')
    @RouteName('api.auth.admin.users.show')
    @ApiOperation({ summary: 'Show a user' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    @ApiNotFoundResponse()
    async show(@Param('id') id: string) {
        const found = await this.users.show(id);
        return this.respondSingle(toAdminUser(found.user, found.roles));
    }

    @Patch(':id')
    @RouteName('api.auth.admin.users.update')
    @ApiOperation({ summary: 'Update a user' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    @ApiNotFoundResponse()
    @ApiUnprocessableEntityResponse()
    async update(@Param('id') id: string, @Body() dto: AdminUserDto) {
        const updated = await this.users.update(id, dto);
        return this.respondSingle(toAdminUser(updated.user, updated.roles));
    }

    @Delete(':id')
    @HttpCode(204)
    @RouteName('api.auth.admin.users.delete')
    @ApiOperation({ summary: 'Delete a user' })
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    @ApiNotFoundResponse()
    async remove(@Param('id') id: string) {
        await this.users.delete(id);
    }

    @Get(':id/sessions')
    @RouteName('api.auth.admin.users.sessions.list')
    @ApiOperation({ summary: 'List a user’s sessions' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    @ApiNotFoundResponse()
    async listSessions(@Param('id') id: string, @Req() req: Request) {
        const rows = await this.sessions.listForUser(Number(id));
        const currentId = await this.sessions.currentTokenId(bearerOf(req));
        return this.respondCollection(rows.map((t) => toSession(t, currentId)));
    }

    @Delete(':id/sessions')
    @HttpCode(204)
    @RouteName('api.auth.admin.users.sessions.destroy-all')
    @ApiOperation({ summary: 'Revoke all of a user’s sessions' })
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    @ApiNotFoundResponse()
    async revokeAll(@Param('id') id: string) {
        await this.sessions.revokeAllForUser(Number(id));
    }

    @Delete(':id/sessions/:tokenId')
    @HttpCode(204)
    @RouteName('api.auth.admin.users.sessions.destroy')
    @ApiOperation({ summary: 'Revoke one session' })
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    @ApiForbiddenResponse()
    @ApiNotFoundResponse()
    async revokeOne(@Param('id') id: string, @Param('tokenId') tokenId: string) {
        await this.sessions.revokeForUser(Number(id), tokenId);
    }
}
