// Port of Admin\TenantDomain\TenantDomainRequest.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const DOMAIN = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export class TenantDomainDto {
    @ApiProperty()
    @MaxLength(253, { message: 'The domain field must not be greater than 253 characters.' })
    @IsString({ message: 'The domain field must be a string.' })
    @IsNotEmpty({ message: 'The domain field is required.' })
    @Matches(DOMAIN, { message: 'The domain field format is invalid.' })
    domain!: string;

    @ApiPropertyOptional({ nullable: true })
    @IsOptional()
    @IsBoolean({ message: 'The is primary field must be true or false.' })
    is_primary?: boolean | null;
}