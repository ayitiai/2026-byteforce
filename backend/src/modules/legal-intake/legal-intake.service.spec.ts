import { ServiceUnavailableException } from '@nestjs/common';
import { LegalIntakeService, INTAKE_FAILURE_MESSAGE } from './legal-intake.service';
import { getActiveIntakePrompt } from './prompts/intake.prompt';
import { LegalCategory } from '../legal-case/enums/legal-category.enum';

const DESCRIPTION =
  'Mon employeur refuse de me payer mon salaire depuis trois mois malgre mon contrat de travail.';
const PROMPT = getActiveIntakePrompt();

function validProviderResult() {
  return {
    suggestedTitle: 'Refus de paiement de salaire',
    suggestedCategory: LegalCategory.LABOR_LAW,
    confidence: 0.9,
    summary: 'Salaire impaye depuis trois mois.',
    missingInformation: ["Existence d'un contrat de travail"],
  };
}

describe('LegalIntakeService (T-4.4, T-4.6, T-4.8)', () => {
  let service: LegalIntakeService;
  let aiProvider: { analyzeIntake: jest.Mock };

  beforeEach(() => {
    aiProvider = { analyzeIntake: jest.fn() };
    service = new LegalIntakeService(aiProvider as never);
  });

  it('retourne des suggestions completes avec urgence, version de prompt et avertissement', async () => {
    aiProvider.analyzeIntake.mockResolvedValue(validProviderResult());

    const result = await service.analyze(
      'Mon employeur me laisse avec un salaire impaye depuis trois mois et je ne peux plus nourrir ma famille.',
      'HT',
      'fr',
    );

    expect(result.suggestedCategory).toBe(LegalCategory.LABOR_LAW);
    expect(result.promptVersion).toBe('intake-v1');
    expect(result.urgencyLevel).toBe('medium');
    expect(result.urgencyNote).toContain('indicatif');
    expect(result.disclaimer).toContain('pas un avis juridique');
  });

  it('ne transmet aucune identite de compte au fournisseur (T-4.5)', async () => {
    aiProvider.analyzeIntake.mockResolvedValue(validProviderResult());

    await service.analyze(DESCRIPTION, 'HT', 'fr');

    expect(aiProvider.analyzeIntake).toHaveBeenCalledWith(
      expect.objectContaining({
        description: DESCRIPTION,
        jurisdiction: 'HT',
        language: 'fr',
        prompt: PROMPT,
      }),
    );
    const call = aiProvider.analyzeIntake.mock.calls[0][0];
    expect(Object.keys(call)).toEqual(['description', 'jurisdiction', 'language', 'prompt']);
  });

  it('detecte une urgence haute sur des mots-cles graves (US-039)', async () => {
    aiProvider.analyzeIntake.mockResolvedValue(validProviderResult());

    const result = await service.analyze(
      'Des hommes armes ont profere une menace de mort contre ma famille a Port-au-Prince ce matin.',
      'HT',
      'fr',
    );

    expect(result.urgencyLevel).toBe('high');
  });

  it('traduit une panne fournisseur en erreur generique 503 sans details internes (US-004)', async () => {
    aiProvider.analyzeIntake.mockRejectedValue(
      new Error('ECONNRESET aws-0-us-east-2.pooler.supabase.com token=SECRET'),
    );

    const promise = service.analyze(DESCRIPTION, 'HT', 'fr');

    await expect(promise).rejects.toThrow(ServiceUnavailableException);
    await expect(promise).rejects.toMatchObject({ message: INTAKE_FAILURE_MESSAGE });
    const error = await promise.catch((e) => e);
    expect(error.message).not.toContain('ECONNRESET');
    expect(error.message).not.toContain('SECRET');
  });

  it('rejette une sortie IA invalide comme une panne fournisseur (T-4.3, T-4.8)', async () => {
    aiProvider.analyzeIntake.mockResolvedValue({ confidence: 7 });

    await expect(service.analyze(DESCRIPTION, 'HT', 'fr')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
