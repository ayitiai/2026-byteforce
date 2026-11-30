import { SimulatedAIProvider } from './simulated-ai.provider';
import { getActiveIntakePrompt } from '../prompts/intake.prompt';
import { LegalCategory } from '../../legal-case/enums/legal-category.enum';

const provider = new SimulatedAIProvider();
const prompt = getActiveIntakePrompt();

function analyze(description: string) {
  return provider.analyzeIntake({
    description,
    jurisdiction: 'HT',
    language: 'fr',
    prompt,
  });
}

describe('SimulatedAIProvider (T-4.1)', () => {
  it('classifie un probleme de travail en labor_law', async () => {
    const result = await analyze(
      'Mon employeur refuse de me payer mon salaire depuis trois mois malgre mon contrat de travail.',
    );
    expect(result.suggestedCategory).toBe(LegalCategory.LABOR_LAW);
  });

  it('classifie un litige immobilier en real_estate_law', async () => {
    const result = await analyze(
      'Mon bailleur veut me mettre dehors sans preavis alors que je paie mon loyer chaque mois.',
    );
    expect(result.suggestedCategory).toBe(LegalCategory.REAL_ESTATE_LAW);
  });

  it('retourne unclassified avec une confiance basse quand la categorie est inconnue', async () => {
    const result = await analyze(
      'Je ne sais pas quoi faire avec cette situation bizarre que personne ne comprend jamais.',
    );
    expect(result.suggestedCategory).toBe(LegalCategory.UNCLASSIFIED);
    expect(result.confidence).toBeLessThanOrEqual(0.4);
  });

  it('respecte toujours le contrat de sortie du prompt', async () => {
    const result = await analyze(
      'Mon employeur refuse de me payer mon salaire depuis trois mois malgre mon contrat de travail.',
    );
    expect(result.suggestedTitle.length).toBeLessThanOrEqual(100);
    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
    expect(result.summary.length).toBeGreaterThan(0);
    expect(result.summary.length).toBeLessThanOrEqual(2000);
    expect(result.missingInformation.length).toBeLessThanOrEqual(10);
    expect(result.missingInformation.every((info) => info.length <= 200)).toBe(true);
  });

  it('genere un titre borne a 100 caracteres meme pour une description tres longue', async () => {
    const result = await analyze(
      'Une description de dossier particulierement longue qui contient des details juridiques '.repeat(10),
    );
    expect(result.suggestedTitle.length).toBeLessThanOrEqual(100);
  });
});
