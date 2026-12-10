// Port of Modules\Auth\Http\Requests\Public\Auth\SignInRequest.
// Laravel rule order (required → string → min → max → email/boolean) is
// reproduced with decorator ordering: the BOTTOM decorator is evaluated first
// under stopAtFirstError (MASTER amendment #6).
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class SignInDto {
    @ApiProperty()
    @IsEmail({}, { message: 'The email field must be a valid email address.' })
    @MaxLength(255, { message: 'The email field must not be greater than 255 characters.' })
    @MinLength(5, { message: 'The email field must be at least 5 characters.' })
    @IsNotEmpty({ message: 'The email field is required.' })
    email!: string;

    @ApiProperty()
    @MaxLength(255, { message: 'The password field must not be greater than 255 characters.' })
    @MinLength(8, { message: 'The password field must be at least 8 characters.' })
    @IsString({ message: 'The password field must be a string.' })
    @IsNotEmpty({ message: 'The password field is required.' })
    password!: string;

    @ApiPropertyOptional({ nullable: true })
    @IsOptional()
    @MaxLength(100, { message: 'The device name field must not be greater than 100 characters.' })
    @IsString({ message: 'The device name field must be a string.' })
    device_name?: string | null;

    @ApiPropertyOptional({ nullable: true })
    @IsOptional()
    @IsBoolean({ message: 'The remember field must be true or false.' })
    remember?: boolean | null;
}
