import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ValidationError, validateSync } from 'class-validator';
import { LegalCategory } from '../../legal-case/enums/legal-category.enum';

export class IntakeOutputSchema {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  suggestedTitle: string;

  @IsEnum(LegalCategory)
  suggestedCategory: LegalCategory;

  @IsNumber()
  @Min(0)
  @Max(1)
  confidence: number;

  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  summary: string;

  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  missingInformation: string[];
}

export class IntakeOutputError extends Error {
  constructor() {
    super('Invalid AI intake output');
    this.name = 'IntakeOutputError';
  }
}

/**
 * T-4.3 — Validation stricte de la sortie IA (US-002, US-011).
 * La sortie du modèle est une donnée non fiable : elle est normalisée puis
 * validée. Une catégorie hors énumération devient `unclassified` avec une
 * confiance plafonnée à 0,4 (confiance faible signalée). Toute sortie
 * toujours invalide est rejetée par une `IntakeOutputError`.
 */
export function validateIntakeOutput(raw: unknown): IntakeOutputSchema {
  if (raw === null || typeof raw !== 'object') {
    throw new IntakeOutputError();
  }

  const rawRecord = raw as Record<string, unknown>;
  const normalized: Record<string, unknown> = { ...rawRecord };
  const enumValues = Object.values(LegalCategory) as string[];

  if (typeof normalized.suggestedCategory === 'string' && !enumValues.includes(normalized.suggestedCategory)) {
    normalized.suggestedCategory = LegalCategory.UNCLASSIFIED;
    if (typeof normalized.confidence === 'number') {
      normalized.confidence = Math.min(normalized.confidence, 0.4);
    } else {
      normalized.confidence = 0.4;
    }
  }

  const instance = plainToInstance(IntakeOutputSchema, normalized);
  const errors: ValidationError[] = validateSync(instance);

  if (errors.length > 0) {
    throw new IntakeOutputError();
  }

  return instance;
}
