import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateLegalCaseDto } from './create-legal-case.dto';

/**
 * Les métadonnées Intake (`intake`) ne sont acceptées qu'à la création
 * (T-4.7) : la proposition IA n'est jamais modifiable via PATCH.
 */
export class UpdateLegalCaseDto extends PartialType(
  OmitType(CreateLegalCaseDto, ['intake'] as const),
) {}
