import { IsString, MaxLength, MinLength } from 'class-validator';

export class AnalyzeRequestDto {
  @IsString()
  @MinLength(1)
  @MaxLength(10_000)
  query: string;
}
