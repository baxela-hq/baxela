// Port of SubscribeNewsletterRequest.
import { IsEmail, IsNotEmpty, MaxLength } from 'class-validator';

export class SubscribeNewsletterDto {
    @MaxLength(255, { message: 'The email field must not be greater than 255 characters.' })
    @IsEmail({}, { message: 'The email field must be a valid email address.' })
    @IsNotEmpty({ message: 'The email field is required.' })
    email!: string;
}
