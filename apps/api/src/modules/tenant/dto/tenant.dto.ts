// Port of Admin\Tenant\TenantRequest (create/update share it; slug required on
// create, nullable on update). The create controller enforces the required
// slug (Laravel's $id === null branch) so one DTO serves both routes.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])$/;

export class TenantDto {
    @ApiProperty()
    @MaxLength(255, { message: 'The name field must not be greater than 255 characters.' })
    @IsString({ message: 'The name field must be a string.' })
    @IsNotEmpty({ message: 'The name field is required.' })
    name!: string;

    @ApiProperty()
    @MaxLength(255, { message: 'The email field must not be greater than 255 characters.' })
    @IsEmail({}, { message: 'The email field must be a valid email address.' })
    @IsNotEmpty({ message: 'The email field is required.' })
    email!: string;

    @ApiPropertyOptional()
    @IsOptional()
    @MaxLength(63, { message: 'The slug field must not be greater than 63 characters.' })
    @Matches(SLUG, { message: 'The slug field format is invalid.' })
    slug?: string | null;
}