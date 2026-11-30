import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateLegalAnalysisRequestDto {
  @IsString()
  @MinLength(16)
  @MaxLength(128)
  @Matches(/^[A-Za-z0-9._:-]+$/)
  idempotencyKey: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  modele: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  version_prompt: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  version_corpus: string;
}
