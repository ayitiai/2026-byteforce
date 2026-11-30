import { IsString, MaxLength, MinLength } from 'class-validator';

export class IntakeRequestDto {
  @IsString()
  @MinLength(20)
  @MaxLength(5000)
  description: string;
}
