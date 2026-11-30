import { LegalCategory } from '../../legal-case/enums/legal-category.enum';
import type { UrgencyLevel } from '../urgency';

export interface IntakeSuggestions {
  suggestedTitle: string;
  suggestedCategory: LegalCategory;
  confidence: number;
  summary: string;
  missingInformation: string[];
  urgencyLevel: UrgencyLevel;
  urgencyNote: string;
  promptVersion: string;
  disclaimer: string;
  language: string;
  intakePromptVersion: string;
}
