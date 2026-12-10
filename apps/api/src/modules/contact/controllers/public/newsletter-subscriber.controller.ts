// Port of Public\NewsletterSubscriber\SubscribeNewsletterController — 201
// explicit (Laravel ->setStatusCode(201)).
import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiTags, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import { BaseController } from '../../../../core/http/base.controller';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { SubscribeNewsletterAction } from '../../actions/public/subscribe-newsletter.action';
import { SubscribeNewsletterDto } from '../../dto/subscribe-newsletter.dto';
import { resolveLocale } from '../../http/request-context';
import { toNewsletterSubscriber } from '../../mappers/newsletter-subscriber.mapper';

@ApiTags('Contact')
@Controller('contact/public')
export class PublicNewsletterSubscriberController extends BaseController {
    constructor(private readonly subscribeAction: SubscribeNewsletterAction) {
        super();
    }

    @Post('newsletter-subscribers')
    @HttpCode(201)
    @RouteName('api.contact.public.newsletter-subscribers.subscribe')
    @ApiOperation({ summary: 'Subscribe to the newsletter (public)' })
    @ApiCreatedResponse({ schema: { type: 'object' } })
    @ApiUnprocessableEntityResponse()
    async subscribe(@Body() dto: SubscribeNewsletterDto, @Req() req: Request) {
        const record = await this.subscribeAction.handle(dto, resolveLocale(req));
        return this.respondSingle(toNewsletterSubscriber(record));
    }
}
