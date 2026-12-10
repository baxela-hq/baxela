// Port of Public\ContactMessage\SubmitContactMessageController — thin; the
// action owns the logic, the mapper owns the shape. 201 mirrors Laravel's
// JsonResource::toResponse (created model).
import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiResponse, ApiTags, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import { BaseController } from '../../../../core/http/base.controller';
import { RouteName } from '../../../../core/tenancy/route-name.decorator';
import { SubmitContactMessageAction } from '../../actions/public/submit-contact-message.action';
import { SubmitContactMessageDto } from '../../dto/submit-contact-message.dto';
import { clientIp } from '../../http/request-context';
import { toPublicContactMessage } from '../../mappers/contact-message.mapper';

@ApiTags('Contact')
@Controller('contact/public')
export class PublicContactMessageController extends BaseController {
    constructor(private readonly submitAction: SubmitContactMessageAction) {
        super();
    }

    @Post('messages')
    @HttpCode(201)
    @RouteName('api.contact.public.messages.submit')
    @ApiOperation({ summary: 'Submit a public contact message' })
    // Scramble records the resource default (200); Laravel/Nest return 201 for
    // a freshly-created model — both are documented (baseline ⊆ spec).
    @ApiResponse({ status: 200, schema: { type: 'object' } })
    @ApiCreatedResponse({ schema: { type: 'object' } })
    @ApiUnprocessableEntityResponse()
    async submit(@Body() dto: SubmitContactMessageDto, @Req() req: Request) {
        const record = await this.submitAction.handle(dto, clientIp(req));
        return this.respondSingle(toPublicContactMessage(record));
    }
}
