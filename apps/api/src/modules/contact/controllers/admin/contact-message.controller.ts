// Port of the four Admin\ContactMessage controllers — thin routes over the
// actions. Auth/permission arrive with Phase K (guard); route identity is
// carried now so the tenancy guard classifies them (admin audience).
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Req } from '@nestjs/common';
import {
    ApiNoContentResponse,
    ApiOkResponse,
    ApiOperation,
    ApiTags,
    ApiUnauthorizedResponse,
    ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { BaseController } from '../../../../core/http/base.controller';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { DeleteContactMessageAction } from '../../actions/admin/delete-contact-message.action';
import { ListContactMessageAction } from '../../actions/admin/list-contact-message.action';
import { ShowContactMessageAction } from '../../actions/admin/show-contact-message.action';
import { UpdateContactMessageStatusAction } from '../../actions/admin/update-contact-message-status.action';
import { UpdateContactMessageStatusDto } from '../../dto/update-contact-message-status.dto';
import { toAdminContactMessage } from '../../mappers/contact-message.mapper';

@ApiTags('Contact (admin)')
@Controller('contact/admin')
export class AdminContactMessageController extends BaseController {
    constructor(
        private readonly listAction: ListContactMessageAction,
        private readonly showAction: ShowContactMessageAction,
        private readonly updateStatusAction: UpdateContactMessageStatusAction,
        private readonly deleteAction: DeleteContactMessageAction,
    ) {
        super();
    }

    @Get('messages')
    @RouteName('api.contact.admin.messages.list')
    @ApiOperation({ summary: 'List contact messages (admin)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    async list(@Req() req: Request) {
        const page = await this.listAction.handle(req.query as Record<string, unknown>);
        return this.respondPaginated(page, req);
    }

    @Get('messages/:id')
    @RouteName('api.contact.admin.messages.show')
    @ApiOperation({ summary: 'Show a contact message (admin)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    async show(@Param('id') id: string) {
        return this.respondSingle(toAdminContactMessage(await this.showAction.handle(id)));
    }

    @Patch('messages/:id/status')
    @RouteName('api.contact.admin.messages.update-status')
    @ApiOperation({ summary: 'Update a contact message status (admin)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiUnprocessableEntityResponse()
    async updateStatus(@Param('id') id: string, @Body() dto: UpdateContactMessageStatusDto) {
        return this.respondSingle(toAdminContactMessage(await this.updateStatusAction.handle(id, dto)));
    }

    @Delete('messages/:id')
    @HttpCode(204)
    @RouteName('api.contact.admin.messages.delete')
    @ApiOperation({ summary: 'Delete a contact message (admin)' })
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    async remove(@Param('id') id: string): Promise<void> {
        await this.deleteAction.handle(id);
    }
}
