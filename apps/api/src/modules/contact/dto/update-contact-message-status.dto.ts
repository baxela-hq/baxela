// Port of UpdateContactMessageStatusRequest (Laravel Enum rule message).
import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty } from 'class-validator';
import { CONTACT_MESSAGE_STATUSES } from '../entities/contact-message.entity';

export class UpdateContactMessageStatusDto {
    @ApiProperty()
    @IsIn(CONTACT_MESSAGE_STATUSES, { message: 'The selected status is invalid.' })
    @IsNotEmpty({ message: 'The status field is required.' })
    status!: string;
}
