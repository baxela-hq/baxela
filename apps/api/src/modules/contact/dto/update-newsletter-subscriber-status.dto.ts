// Port of UpdateNewsletterSubscriberStatusRequest (Laravel Enum rule message).
import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty } from 'class-validator';
import { NEWSLETTER_SUBSCRIBER_STATUSES } from '../entities/newsletter-subscriber.entity';

export class UpdateNewsletterSubscriberStatusDto {
    @ApiProperty()
    @IsIn(NEWSLETTER_SUBSCRIBER_STATUSES, { message: 'The selected status is invalid.' })
    @IsNotEmpty({ message: 'The status field is required.' })
    status!: string;
}
