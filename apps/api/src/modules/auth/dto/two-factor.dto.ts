// Ports of the inline validation in the S.1 2FA controllers (Laravel uses
// $request->validate, not FormRequests). Messages match Laravel's defaults.
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';

const HEX64 = /^[a-f0-9]{64}$/;

export class ChallengeTokenDto {
    @ApiProperty()
    @Matches(HEX64, { message: 'The challenge token field format is invalid.' })
    @IsString({ message: 'The challenge token field must be a string.' })
    @IsNotEmpty({ message: 'The challenge token field is required.' })
    challenge_token!: string;
}

export class VerifyTwoFactorDto extends ChallengeTokenDto {
    @ApiProperty()
    @MaxLength(16, { message: 'The code field must not be greater than 16 characters.' })
    @MinLength(6, { message: 'The code field must be at least 6 characters.' })
    @IsString({ message: 'The code field must be a string.' })
    @IsNotEmpty({ message: 'The code field is required.' })
    code!: string;
}

export class TwoFactorCodeDto {
    @ApiProperty()
    @MaxLength(16, { message: 'The code field must not be greater than 16 characters.' })
    @MinLength(6, { message: 'The code field must be at least 6 characters.' })
    @IsString({ message: 'The code field must be a string.' })
    @IsNotEmpty({ message: 'The code field is required.' })
    code!: string;
}
