// Ports of Admin\Role\RoleRequest + Admin\User\UserRequest. DB rules
// (ScopedUnique, unique LOWER(email), exists) are enforced in the actions
// (identical single-error 422 envelopes — see otp.dto.ts note).
// Password::default() locally = min:8 (max:40 input cap).
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsEmail, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RoleDto {
    @ApiProperty()
    @Matches(/^[A-Za-z0-9_-]+$/, { message: 'The name field must only contain letters, numbers, dashes, and underscores.' })
    @MaxLength(64, { message: 'The name field must not be greater than 64 characters.' })
    @MinLength(2, { message: 'The name field must be at least 2 characters.' })
    @IsString({ message: 'The name field must be a string.' })
    @IsNotEmpty({ message: 'The name field is required.' })
    name!: string;

    @ApiPropertyOptional({ type: [Number], nullable: true })
    @IsOptional()
    @IsInt({ each: true, message: 'The permission ids field must contain integers.' })
    @IsArray({ message: 'The permission ids field must be an array.' })
    permission_ids?: number[] | null;
}

export class AdminUserDto {
    @ApiPropertyOptional({ nullable: true })
    @IsOptional()
    @MaxLength(40, { message: 'The password field must not be greater than 40 characters.' })
    @MinLength(8, { message: 'The password field must be at least 8 characters.' })
    @IsString({ message: 'The password field must be a string.' })
    password?: string | null;

    @ApiProperty()
    @MaxLength(255, { message: 'The email field must not be greater than 255 characters.' })
    @IsEmail({}, { message: 'The email field must be a valid email address.' })
    @IsNotEmpty({ message: 'The email field is required.' })
    email!: string;

    @ApiProperty()
    @IsBoolean({ message: 'The is active field must be true or false.' })
    @IsNotEmpty({ message: 'The is active field is required.' })
    is_active!: boolean;

    @ApiPropertyOptional({ nullable: true })
    @IsOptional()
    @MaxLength(255, { message: 'The comment field must not be greater than 255 characters.' })
    @IsString({ message: 'The comment field must be a string.' })
    comment?: string | null;

    @ApiPropertyOptional({ type: [Number], nullable: true })
    @IsOptional()
    @IsInt({ each: true, message: 'The role ids field must contain integers.' })
    @IsArray({ message: 'The role ids field must be an array.' })
    role_ids?: number[] | null;
}

export class RedeemTicketDto {
    @ApiProperty()
    @Matches(/^[a-f0-9]{64}$/, { message: 'The ticket field format is invalid.' })
    @IsString({ message: 'The ticket field must be a string.' })
    @IsNotEmpty({ message: 'The ticket field is required.' })
    ticket!: string;
}
