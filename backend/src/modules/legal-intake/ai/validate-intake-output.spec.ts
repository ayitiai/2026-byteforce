import { validateIntakeOutput, IntakeOutputError } from './validate-intake-output';
import { LegalCategory } from '../../legal-case/enums/legal-category.enum';

const validOutput = {
  suggestedTitle: 'Refus de paiement de salaire',
  suggestedCategory: LegalCategory.LABOR_LAW,
  confidence: 0.92,
  summary: "L'utilisateur indique que son employeur ne lui verse plus son salaire.",
  missingInformation: ["Existence d'un contrat de travail"],
};

describe('validateIntakeOutput (T-4.3)', () => {
  it('accepte une sortie valide et retourne exactement les champs du contrat', () => {
    const result = validateIntakeOutput(validOutput);
    expect(result.suggestedTitle).toBe('Refus de paiement de salaire');
    expect(result.suggestedCategory).toBe(LegalCategory.LABOR_LAW);
    expect(result.confidence).toBe(0.92);
    expect(result.summary).toContain('salaire');
    expect(result.missingInformation).toEqual(["Existence d'un contrat de travail"]);
  });

  it('convertit une categorie inconnue en unclassified avec confiance plafonnee a 0,4', () => {
    const result = validateIntakeOutput({
      ...validOutput,
      suggestedCategory: 'tax_law_invented',
      confidence: 0.9,
    });
    expect(result.suggestedCategory).toBe(LegalCategory.UNCLASSIFIED);
    expect(result.confidence).toBeLessThanOrEqual(0.4);
  });

  it('rejette une sortie sans summary', () => {
    const { summary: _ignored, ...invalid } = validOutput;
    expect(() => validateIntakeOutput(invalid)).toThrow(IntakeOutputError);
  });

  it('rejette une confiance hors bornes', () => {
    expect(() =>
      validateIntakeOutput({ ...validOutput, confidence: 5 }),
    ).toThrow(IntakeOutputError);
  });

  it('rejette des informations manquantes non textuelles', () => {
    expect(() =>
      validateIntakeOutput({ ...validOutput, missingInformation: [42] }),
    ).toThrow(IntakeOutputError);
  });

  it('rejette une entree non objet', () => {
    expect(() => validateIntakeOutput('pas un objet')).toThrow(IntakeOutputError);
    expect(() => validateIntakeOutput(null)).toThrow(IntakeOutputError);
  });
});
