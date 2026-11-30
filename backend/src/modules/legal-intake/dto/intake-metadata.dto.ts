import { IsEnum, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { LegalCategory } from '../../legal-case/enums/legal-category.enum';

/**
 * T-4.7 — Métadonnées de l'Intake renvoyées par le client lors de la
 * confirmation (US-003). Uniquement acceptées à la création : la proposition
 * IA (`suggestedCategory`) est stockée séparément de la valeur confirmée
 * (`category`) et reste non modifiable via PATCH (Sprint 2).
 */
export class IntakeMetadataDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  suggestedTitle?: string;

  @IsOptional()
  @IsEnum(LegalCategory)
  suggestedCategory?: LegalCategory;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence?: number;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  promptVersion?: string;
}
