import type { LegalCategory } from '../../legal-case/enums/legal-category.enum';

export interface IntakePromptInfo {
  version: string;
  system: string;
  outputContract: string;
}

export interface AIProviderIntakeInput {
  description: string;
  jurisdiction: string;
  language: string;
  prompt: IntakePromptInfo;
}

export interface AIProviderIntakeResult {
  suggestedTitle: string;
  suggestedCategory: LegalCategory;
  confidence: number;
  summary: string;
  missingInformation: string[];
}

/**
 * T-4.1 — Fournisseur IA interchangeable par injection (T-0.5).
 * Toute implémentation réelle (Anthropic, OpenAI, ...) devra :
 * - respecter un timeout et un nombre d'essais borné,
 * - lever une exception en cas de panne (le service gère l'échec),
 * - ne renvoyer que le résultat structuré brut (validation effectuée en aval).
 */
export const AI_PROVIDER = 'AI_PROVIDER';

export interface AIProvider {
  analyzeIntake(input: AIProviderIntakeInput): Promise<AIProviderIntakeResult>;
}
