// Port of Admin\Membership\MemberRolesRequest (present array of integers).
import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsInt } from 'class-validator';

export class MemberRolesDto {
    @ApiProperty({ type: [Number] })
    @IsArray({ message: 'The role ids field must be an array.' })
    @IsInt({ each: true, message: 'The role ids field must contain integers.' })
    role_ids!: number[];
}