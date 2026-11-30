import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { AI_PROVIDER } from './ai/ai-provider.interface';
import type { AIProvider } from './ai/ai-provider.interface';
import { getActiveIntakePrompt } from './prompts/intake.prompt';
import { validateIntakeOutput } from './ai/validate-intake-output';
import { INTAKE_DISCLAIMER, URGENCY_NOTE, detectUrgency } from './urgency';
import { ACTIVE_INTAKE_PROMPT_VERSION } from './prompts/intake.prompt';
import { IntakeSuggestions } from './interfaces/intake-suggestions.interface';

export const INTAKE_FAILURE_MESSAGE =
  "Le service d'analyse est momentanement indisponible. Votre description est conservee : vous pouvez reessayer ou completer le dossier manuellement (US-004).";

const CREOLE_DISCLAIMER = 'Se lekòl ini yw enfòmasyon juridik jeneral ak pa respè legální. Konsilta yw avocat pou des konseil personalize.';

@Injectable()
export class LegalIntakeService {
  private readonly logger = new Logger(LegalIntakeService.name);

  constructor(@Inject(AI_PROVIDER) private readonly aiProvider: AIProvider) {}

  /**
   * T-4.4 — Suggestions Intake, sans aucune persistance (US-002).
   * T-4.5 — Seule la description (deja validee et bornee) est transmise au
   * fournisseur : aucune identite de compte, aucun champ du client.
   * T-4.8 — Toute panne fournisseur ou sortie invalide devient une erreur
   * generique 503 : la description reste du cote du client, qui peut
   * reessayer ou saisir manuellement.
   * T-8.3 — Support créole : la langue 'ht' est transmise au provider
   * qui adaptera ses classifications et notes.
   */
  async analyze(description: string, jurisdiction: string, language: string): Promise<IntakeSuggestions> {
    const prompt = getActiveIntakePrompt();

    let validated;
    try {
      const raw = await this.aiProvider.analyzeIntake({
        description,
        jurisdiction,
        language,
        prompt,
      });
      validated = validateIntakeOutput(raw);
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      // Provider exceptions may contain credentials, connection strings or user text.
      this.logger.error(`AI intake failure (promptVersion: ${prompt.version})`);
      throw new ServiceUnavailableException(INTAKE_FAILURE_MESSAGE);
    }

    const disclaimer = language === 'ht' ? CREOLE_DISCLAIMER : INTAKE_DISCLAIMER;

    return {
      suggestedTitle: validated.suggestedTitle,
      suggestedCategory: validated.suggestedCategory,
      confidence: validated.confidence,
      summary: validated.summary,
      missingInformation: validated.missingInformation,
      urgencyLevel: detectUrgency(description),
      urgencyNote: URGENCY_NOTE,
      promptVersion: prompt.version,
      disclaimer,
      language,
      intakePromptVersion: ACTIVE_INTAKE_PROMPT_VERSION,
    };
  }
}
