import { validateCorpusFile, CorpusImportError } from './corpus-file';

const VALID_SOURCE = {
  title: 'Code du travail',
  sourceType: 'law',
  domain: 'labor_law',
  text: 'Article 1. Dispositions generales.\nArticle 2. Contrat de travail.',
};

describe('validateCorpusFile (T-5.2)', () => {
  it('valide un fichier corpus conforme et decoupe le texte par article', () => {
    const file = validateCorpusFile({
      format: 'juripredict-corpus/v1',
      sources: [VALID_SOURCE],
    });

    expect(file.sources).toHaveLength(1);
    const source = file.sources[0];
    expect(source?.title).toBe('Code du travail');
    expect(source?.language).toBe('fr');
    expect(source?.inForce).toBe(false);
    expect(source?.chunks.map((chunk) => chunk.reference)).toEqual(['art. 1', 'art. 2']);
  });

  it('accepte des morceaux pre-decoupes avec references citeables', () => {
    const file = validateCorpusFile({
      format: 'juripredict-corpus/v1',
      sources: [
        {
          ...VALID_SOURCE,
          text: undefined,
          chunks: [
            { reference: 'art. 12', content: 'Le salaire minimum est garanti.' },
            { reference: 'art. 13', content: 'Le preavis est de un mois.' },
          ],
        },
      ],
    });

    expect(file.sources[0]?.chunks).toHaveLength(2);
  });

  it('rejette un format non supporte', () => {
    expect(() =>
      validateCorpusFile({ format: 'autre-format', sources: [VALID_SOURCE] }),
    ).toThrow(CorpusImportError);
  });

  it('rejette une source sans type ou domaine connu', () => {
    expect(() =>
      validateCorpusFile({
        format: 'juripredict-corpus/v1',
        sources: [{ ...VALID_SOURCE, sourceType: 'journal' }],
      }),
    ).toThrow(/sourceType/);
    expect(() =>
      validateCorpusFile({
        format: 'juripredict-corpus/v1',
        sources: [{ ...VALID_SOURCE, domain: 'astronomie' }],
      }),
    ).toThrow(/domain/);
  });

  it('n\'infere jamais que le texte est en vigueur depuis un champ absent ou invalide', () => {
    const missing = validateCorpusFile({ format: 'juripredict-corpus/v1', sources: [VALID_SOURCE] });
    expect(missing.sources[0]?.inForce).toBe(false);
    expect(() => validateCorpusFile({
      format: 'juripredict-corpus/v1',
      sources: [{ ...VALID_SOURCE, inForce: 'true' }],
    })).toThrow(/inForce/);
  });

  it('rejette des references dupliquees dans une meme source', () => {
    expect(() =>
      validateCorpusFile({
        format: 'juripredict-corpus/v1',
        sources: [
          {
            ...VALID_SOURCE,
            text: undefined,
            chunks: [
              { reference: 'art. 1', content: 'Premier texte.' },
              { reference: 'art. 1', content: 'Autre texte.' },
            ],
          },
        ],
      }),
    ).toThrow(/dupliquee/);
  });

  it('rejette des dates non ISO et une URL trop longue', () => {
    expect(() =>
      validateCorpusFile({
        format: 'juripredict-corpus/v1',
        sources: [{ ...VALID_SOURCE, publishedAt: '01/02/1984' }],
      }),
    ).toThrow(/publishedAt/);
    expect(() =>
      validateCorpusFile({
        format: 'juripredict-corpus/v1',
        sources: [{ ...VALID_SOURCE, officialUrl: 'a'.repeat(501) }],
      }),
    ).toThrow(/officialUrl/);
  });

  it('rejette une source vide', () => {
    expect(() =>
      validateCorpusFile({ format: 'juripredict-corpus/v1', sources: [] }),
    ).toThrow(/sources/);
  });
});
