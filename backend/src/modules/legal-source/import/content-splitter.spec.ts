import { splitLegalText } from './content-splitter';

describe('splitLegalText (T-5.2)', () => {
  it('decoupe un texte par article', () => {
    const chunks = splitLegalText(
      [
        'Article 1. La liberte est garantie a tout citoyen.',
        '',
        'Article 2. Nul ne peut etre prive de sa propriete.',
        'Sauf expropriation legale.',
      ].join('\n'),
    );

    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toEqual({
      reference: 'art. 1',
      content: 'Article 1. La liberte est garantie a tout citoyen.',
    });
    expect(chunks[1]?.reference).toBe('art. 2');
    expect(chunks[1]?.content).toContain('Sauf expropriation legale.');
  });

  it('decoupe un texte par section', () => {
    const chunks = splitLegalText(
      ['Section 1 Dispositions generales', 'Le present code regit...', 'SECTION 2 Dispositions finales'].join('\n'),
    );

    expect(chunks.map((chunk) => chunk.reference)).toEqual(['section 1', 'section 2']);
  });

  it('accepte les numeros romains et la forme abrevee Art.', () => {
    const chunks = splitLegalText(
      ['Art. I Premier principe.', 'ARTICLE II Deuxieme principe.'].join('\n'),
    );

    expect(chunks.map((chunk) => chunk.reference)).toEqual(['art. i', 'art. ii']);
  });

  it('conserve le texte integral comme un seul morceau cite sans en-tete', () => {
    const text = 'Le present decret porte organisation judiciaire nationale.';
    const chunks = splitLegalText(text);

    expect(chunks).toEqual([{ reference: 'texte', content: text }]);
  });

  it('ne renvoie aucun morceau pour un texte vide', () => {
    expect(splitLegalText('   \n  ')).toEqual([]);
  });

  it('conserve le texte precedant le premier en-tete dans un morceau preambule', () => {
    const chunks = splitLegalText(
      ['Preambule du texte.', 'Article 1 Premier article.'].join('\n'),
    );

    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toEqual({ reference: 'preambule', content: 'Preambule du texte.' });
    expect(chunks[1]?.reference).toBe('art. 1');
    expect(chunks[1]?.content).toBe('Article 1 Premier article.');
  });
});
