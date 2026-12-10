// Port of SubmitContactMessageRequest (fixed-shape; messages match Laravel's
// default validation messages so the 422 envelope is byte-parity). @ApiProperty
// documents the request body for the OpenAPI export.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class SubmitContactMessageDto {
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

    @ApiPropertyOptional({ nullable: true })
    @MaxLength(30, { message: 'The phone field must not be greater than 30 characters.' })
    @IsOptional()
    @IsString({ message: 'The phone field must be a string.' })
    phone?: string | null;

    @ApiProperty()
    @MaxLength(255, { message: 'The subject field must not be greater than 255 characters.' })
    @IsString({ message: 'The subject field must be a string.' })
    @IsNotEmpty({ message: 'The subject field is required.' })
    subject!: string;

    @ApiProperty()
    @MaxLength(5000, { message: 'The content field must not be greater than 5000 characters.' })
    @IsString({ message: 'The content field must be a string.' })
    @IsNotEmpty({ message: 'The content field is required.' })
    content!: string;
}
