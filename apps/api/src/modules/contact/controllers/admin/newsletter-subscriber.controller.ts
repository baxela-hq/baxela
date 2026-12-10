// Port of the three Admin\NewsletterSubscriber controllers.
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
import { DeleteNewsletterSubscriberAction } from '../../actions/admin/delete-newsletter-subscriber.action';
import { ListNewsletterSubscriberAction } from '../../actions/admin/list-newsletter-subscriber.action';
import { UpdateNewsletterSubscriberStatusAction } from '../../actions/admin/update-newsletter-subscriber-status.action';
import { UpdateNewsletterSubscriberStatusDto } from '../../dto/update-newsletter-subscriber-status.dto';
import { toNewsletterSubscriber } from '../../mappers/newsletter-subscriber.mapper';

@ApiTags('Contact (admin)')
@Controller('contact/admin')
export class AdminNewsletterSubscriberController extends BaseController {
    constructor(
        private readonly listAction: ListNewsletterSubscriberAction,
        private readonly updateStatusAction: UpdateNewsletterSubscriberStatusAction,
        private readonly deleteAction: DeleteNewsletterSubscriberAction,
    ) {
        super();
    }

    @Get('newsletter-subscribers')
    @RouteName('api.contact.admin.newsletter-subscribers.list')
    @ApiOperation({ summary: 'List newsletter subscribers (admin)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    async list(@Req() req: Request) {
        const page = await this.listAction.handle(req.query as Record<string, unknown>);
        return this.respondPaginated(page, req);
    }

    @Patch('newsletter-subscribers/:id/status')
    @RouteName('api.contact.admin.newsletter-subscribers.update-status')
    @ApiOperation({ summary: 'Update a newsletter subscriber status (admin)' })
    @ApiOkResponse({ schema: { type: 'object' } })
    @ApiUnauthorizedResponse()
    @ApiUnprocessableEntityResponse()
    async updateStatus(@Param('id') id: string, @Body() dto: UpdateNewsletterSubscriberStatusDto) {
        return this.respondSingle(toNewsletterSubscriber(await this.updateStatusAction.handle(id, dto)));
    }

    @Delete('newsletter-subscribers/:id')
    @HttpCode(204)
    @RouteName('api.contact.admin.newsletter-subscribers.delete')
    @ApiOperation({ summary: 'Delete a newsletter subscriber (admin)' })
    @ApiNoContentResponse()
    @ApiUnauthorizedResponse()
    async remove(@Param('id') id: string): Promise<void> {
        await this.deleteAction.handle(id);
    }
}
