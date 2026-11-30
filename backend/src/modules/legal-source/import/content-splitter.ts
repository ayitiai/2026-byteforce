import type { CorpusChunkDraft } from './corpus-file';

const ARTICLE_HEADER = /^\s*(?:art\.?|article)\s+([0-9]+|[ivxlcdm]+(?:-[0-9]+)*)\b\s*[.:—–-]?\s*/i;
const SECTION_HEADER = /^\s*(?:section)\s+([0-9]+|[ivxlcdm]+)\b\s*[.:—–-]?\s*/i;

function toReference(kind: 'art.' | 'section', raw: string): string {
  const normalized = raw.toLowerCase().trim();
  return kind === 'art.' ? `art. ${normalized}` : `section ${normalized}`;
}

/**
 * T-5.2 — Decoupage d'un texte juridique par article ou section.
 * Deterministe, sans reseau : chaque en-tete "Article N" / "Section N" (avec
 * ou sans contenu sur la meme ligne) ouvre un morceau cite. Le texte qui
 * precede le premier en-tete devient un morceau "preambule" (aucune perte) ;
 * sans aucun en-tete reconnu, le texte reste un unique morceau cite "texte".
 * Les articles a numero en toutes lettres ("Article premier") ne sont pas
 * decoupes : ils restent dans le morceau precedent ou dans "texte".
 */
export function splitLegalText(content: string): CorpusChunkDraft[] {
  const lines = content.split(/\r?\n/);
  const chunks: Array<{ reference: string; lines: string[] }> = [];
  let current: { reference: string; lines: string[] } | null = null;
  let foundHeader = false;

  for (const line of lines) {
    const article = ARTICLE_HEADER.exec(line);
    const section = article === null ? SECTION_HEADER.exec(line) : null;
    const match = article ?? section;
    if (match) {
      foundHeader = true;
      current = {
        reference: toReference(article ? 'art.' : 'section', match[1]),
        lines: [line.trim()],
      };
      chunks.push(current);
      continue;
    }
    if (current === null) {
      if (line.trim().length === 0) {
        continue;
      }
      current = { reference: 'preambule', lines: [line.trim()] };
      chunks.push(current);
      continue;
    }
    current.lines.push(line.trimEnd());
  }

  if (!foundHeader) {
    const trimmed = content.trim();
    if (trimmed.length === 0) {
      return [];
    }
    return [{ reference: 'texte', content: trimmed }];
  }

  return chunks
    .map((chunk) => ({
      reference: chunk.reference,
      content: chunk.lines.join('\n').trim(),
    }))
    .filter((chunk) => chunk.content.length > 0);
}
