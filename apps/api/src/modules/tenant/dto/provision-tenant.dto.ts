// Port of User\Onboarding\ProvisionTenantRequest.
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])$/;

export class ProvisionTenantDto {
    @ApiProperty()
    @MaxLength(255, { message: 'The name field must not be greater than 255 characters.' })
    @IsString({ message: 'The name field must be a string.' })
    @IsNotEmpty({ message: 'The name field is required.' })
    name!: string;

    @ApiProperty()
    @MaxLength(63, { message: 'The slug field must not be greater than 63 characters.' })
    @IsString({ message: 'The slug field must be a string.' })
    @IsNotEmpty({ message: 'The slug field is required.' })
    @Matches(SLUG, { message: 'The slug field format is invalid.' })
    slug!: string;
}