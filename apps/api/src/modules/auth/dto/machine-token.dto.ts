// Port of Modules\Auth\Http\Requests\Admin\Token\MachineTokenRequest.
// Abilities are an explicit default-deny allow-list; wildcard minting is
// impossible through the endpoint.
import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsIn, IsInt, IsNotEmpty, IsString, Max, MaxLength, Min } from 'class-validator';

export const ALLOWED_MACHINE_ABILITIES = ['orders.read', 'products.read'] as const;

export class MachineTokenDto {
    @ApiProperty()
    @MaxLength(255, { message: 'The name field must not be greater than 255 characters.' })
    @IsString({ message: 'The name field must be a string.' })
    @IsNotEmpty({ message: 'The name field is required.' })
    name!: string;

    @ApiProperty()
    @IsInt({ message: 'The user id field must be an integer.' })
    @IsNotEmpty({ message: 'The user id field is required.' })
    user_id!: number;

    @ApiProperty({ type: [String] })
    @IsIn([...ALLOWED_MACHINE_ABILITIES], { each: true, message: 'The selected abilities is invalid.' })
    @ArrayMinSize(1, { message: 'The abilities field must have at least 1 items.' })
    @IsArray({ message: 'The abilities field must be an array.' })
    @IsNotEmpty({ message: 'The abilities field is required.' })
    abilities!: string[];

    @ApiProperty()
    @Max(3650, { message: 'The expires days field must not be greater than 3650.' })
    @Min(1, { message: 'The expires days field must be at least 1.' })
    @IsInt({ message: 'The expires days field must be an integer.' })
    @IsNotEmpty({ message: 'The expires days field is required.' })
    expires_days!: number;
}
