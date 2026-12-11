// Ports of the Public\Auth FormRequests (signup + OTP families). Laravel's
// `unique`/`exists` rules need DB access and are enforced in the actions
// (identical single-error 422 envelopes; combined-error aggregation differs —
// see the pass note). Password::default() locally is min:8 (production adds
// letters+numbers+uncompromised, deliberately not ported).
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsEmail,
    IsNotEmpty,
    IsOptional,
    IsString,
    Length,
    MaxLength,
    MinLength,
    registerDecorator,
    type ValidationArguments,
    type ValidationOptions,
} from 'class-validator';

/** Laravel `confirmed`: the sibling `{field}_confirmation` must match. */
function MatchPassword(validationOptions?: ValidationOptions) {
    return (object: object, propertyName: string) => {
        registerDecorator({
            name: 'matchPassword',
            target: object.constructor,
            propertyName,
            options: validationOptions,
            validator: {
                validate(value: unknown, args: ValidationArguments) {
                    const sibling = `${propertyName}_confirmation`;
                    return value === (args.object as Record<string, unknown>)[sibling];
                },
            },
        });
    };
}

export class SignUpDto {
    @ApiProperty()
    @MatchPassword({ message: 'The password field confirmation does not match.' })
    @MinLength(8, { message: 'The password field must be at least 8 characters.' })
    @IsString({ message: 'The password field must be a string.' })
    @IsNotEmpty({ message: 'The password field is required.' })
    password!: string;

    @ApiPropertyOptional({ nullable: true })
    @IsOptional()
    @IsString({ message: 'The password confirmation field must be a string.' })
    password_confirmation?: string | null;

    @ApiProperty()
    @IsEmail({}, { message: 'The email field must be a valid email address.' })
    @IsNotEmpty({ message: 'The email field is required.' })
    email!: string;
}

export class RequestActivationDto {
    @ApiProperty()
    @IsEmail({}, { message: 'The email field must be a valid email address.' })
    @MaxLength(255, { message: 'The email field must not be greater than 255 characters.' })
    @MinLength(8, { message: 'The email field must be at least 8 characters.' })
    @IsNotEmpty({ message: 'The email field is required.' })
    email!: string;
}

export class VerifyActivationDto {
    @ApiProperty()
    @Length(6, 6, { message: 'The code field must be 6 characters.' })
    @IsString({ message: 'The code field must be a string.' })
    @IsNotEmpty({ message: 'The code field is required.' })
    code!: string;

    @ApiProperty()
    @IsEmail({}, { message: 'The email field must be a valid email address.' })
    @MaxLength(255, { message: 'The email field must not be greater than 255 characters.' })
    @MinLength(8, { message: 'The email field must be at least 8 characters.' })
    @IsNotEmpty({ message: 'The email field is required.' })
    email!: string;
}

export class RequestResetDto {
    @ApiProperty()
    @IsEmail({}, { message: 'The email field must be a valid email address.' })
    @IsNotEmpty({ message: 'The email field is required.' })
    email!: string;
}

export class VerifyResetDto {
    @ApiProperty()
    @Length(6, 6, { message: 'The code field must be 6 characters.' })
    @IsString({ message: 'The code field must be a string.' })
    @IsNotEmpty({ message: 'The code field is required.' })
    code!: string;

    @ApiProperty()
    @IsEmail({}, { message: 'The email field must be a valid email address.' })
    @IsNotEmpty({ message: 'The email field is required.' })
    email!: string;

    @ApiProperty()
    @MatchPassword({ message: 'The password field confirmation does not match.' })
    @MinLength(8, { message: 'The password field must be at least 8 characters.' })
    @IsString({ message: 'The password field must be a string.' })
    @IsNotEmpty({ message: 'The password field is required.' })
    password!: string;

    @ApiPropertyOptional({ nullable: true })
    @IsOptional()
    @IsString({ message: 'The password confirmation field must be a string.' })
    password_confirmation?: string | null;
}
