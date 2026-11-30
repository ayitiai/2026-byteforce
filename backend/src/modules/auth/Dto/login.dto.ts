import {
    IsEmail,
    IsNotEmpty,
    matches,
    MinLength,
    MaxLength
} from "class-validator";
export class LoginDto {
    @IsEmail()
    @IsNotEmpty()
    @MaxLength(255)
    readonly email: string;

    @IsNotEmpty()
    @MinLength(8)
    @MaxLength(128)
    readonly password: string;
}