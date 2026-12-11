// Port of Modules\Auth\Http\Requests\Public\Auth\GoogleSignInRequest. The
// credential is a bearer-grade secret: it is never logged/persisted (`dontFlash`
// parity — the message catalog never echoes input).
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class GoogleSignInDto {
    @ApiProperty()
    @MaxLength(4096, { message: 'The credential field must not be greater than 4096 characters.' })
    @MinLength(16, { message: 'The credential field must be at least 16 characters.' })
    @IsString({ message: 'The credential field must be a string.' })
    @IsNotEmpty({ message: 'The credential field is required.' })
    credential!: string;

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
