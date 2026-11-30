import { LegalSourceType } from '../enums/legal-source-type.enum';
import { LegalSourceDomain } from '../enums/legal-source-domain.enum';
import { splitLegalText } from './content-splitter';

export interface CorpusChunkDraft {
  reference: string;
  content: string;
}

export interface CorpusSourceDraft {
  title: string;
  sourceType: LegalSourceType;
  domain: LegalSourceDomain;
  language?: string;
  version?: string | null;
  officialUrl?: string | null;
  inForce?: boolean;
  publishedAt?: string | null;
  effectiveFrom?: string | null;
  repealedAt?: string | null;
  text?: string;
  chunks?: CorpusChunkDraft[];
}

export interface CorpusFile {
  format: string;
  sources: CorpusSourceDraft[];
}

export interface ValidatedCorpusSource {
  title: string;
  sourceType: LegalSourceType;
  domain: LegalSourceDomain;
  language: string;
  version: string | null;
  officialUrl: string | null;
  inForce: boolean;
  publishedAt: string | null;
  effectiveFrom: string | null;
  repealedAt: string | null;
  chunks: CorpusChunkDraft[];
}

export interface ValidatedCorpusFile {
  sources: ValidatedCorpusSource[];
}

export class CorpusImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CorpusImportError';
  }
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const URL_MAX = 500;
const TITLE_MAX = 300;
const REFERENCE_MAX = 100;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(source: Record<string, unknown>, key: string): unknown {
  return source[key];
}

function requireText(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new CorpusImportError(`${field} requis (texte non vide)`);
  }
  return value.trim();
}

function requireEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  field: string,
): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new CorpusImportError(`${field} invalide (recu : ${JSON.stringify(value)})`);
  }
  return value as T;
}

function optionalText(
  value: unknown,
  field: string,
  maxLength: number,
): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new CorpusImportError(`${field} doit etre une chaine`);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed.length > maxLength) {
    throw new CorpusImportError(`${field} depasse ${maxLength} caracteres`);
  }
  return trimmed;
}

function optionalIsoDate(value: unknown, field: string): string | null {
  const text = optionalText(value, field, 10);
  if (text === null) {
    return null;
  }
  if (!ISO_DATE.test(text)) {
    throw new CorpusImportError(`${field} doit etre une date ISO (YYYY-MM-DD)`);
  }
  return text;
}

function optionalInForce(value: unknown, field: string): boolean {
  if (value === undefined) return false;
  if (typeof value !== 'boolean') {
    throw new CorpusImportError(`${field} doit etre un booleen explicite`);
  }
  return value;
}

function validateChunks(
  raw: unknown,
  title: string,
): CorpusChunkDraft[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new CorpusImportError(`${title} : au moins un morceau (text ou chunks) est requis`);
  }
  const seen = new Set<string>();
  return raw.map((entry, index) => {
    if (!isRecord(entry)) {
      throw new CorpusImportError(`${title} : morceau ${index} invalide`);
    }
    const reference = requireText(readString(entry, 'reference'), `${title} : reference du morceau ${index}`);
    if (reference.length > REFERENCE_MAX) {
      throw new CorpusImportError(`${title} : reference du morceau ${index} depasse ${REFERENCE_MAX} caracteres`);
    }
    const content = requireText(readString(entry, 'content'), `${title} : contenu du morceau ${index}`);
    if (seen.has(reference)) {
      throw new CorpusImportError(`${title} : reference dupliquee "${reference}"`);
    }
    seen.add(reference);
    return { reference, content };
  });
}

/**
 * T-5.2 — Validation stricte du fichier de corpus d'import.
 * Toute entree non fiable est rejetee explicitement (jamais silencieusement
 * ignoree) : le corpus sert a fonder des citations juridiques.
 */
export function validateCorpusFile(raw: unknown): ValidatedCorpusFile {
  if (!isRecord(raw)) {
    throw new CorpusImportError('Fichier de corpus invalide (objet attendu)');
  }
  const format = readString(raw, 'format');
  if (format !== 'juripredict-corpus/v1') {
    throw new CorpusImportError(`format non supporte : ${JSON.stringify(format)}`);
  }
  const rawSources = raw['sources'];
  if (!Array.isArray(rawSources) || rawSources.length === 0) {
    throw new CorpusImportError('sources requis (tableau non vide)');
  }

  const sources = rawSources.map((entry, index) => {
    if (!isRecord(entry)) {
      throw new CorpusImportError(`source ${index} invalide (objet attendu)`);
    }
    const title = optionalText(readString(entry, 'title'), `source ${index} : title`, TITLE_MAX);
    if (title === null) {
      throw new CorpusImportError(`source ${index} : title requis (300 caracteres max)`);
    }
    const sourceType = requireEnum(
      readString(entry, 'sourceType'),
      Object.values(LegalSourceType),
      `source "${title}" : sourceType`,
    );
    const domain = requireEnum(
      readString(entry, 'domain'),
      Object.values(LegalSourceDomain),
      `source "${title}" : domain`,
    );

    let chunks: CorpusChunkDraft[];
    if (readString(entry, 'text') !== undefined) {
      const text = requireText(readString(entry, 'text'), `source "${title}" : text`);
      const split = splitLegalText(text);
      if (split.length === 0) {
        throw new CorpusImportError(`source "${title}" : text ne peut pas etre vide`);
      }
      chunks = split;
    } else {
      chunks = validateChunks(entry['chunks'], title);
    }

    return {
      title,
      sourceType,
      domain,
      language: optionalText(readString(entry, 'language'), `source "${title}" : language`, 10) ?? 'fr',
      version: optionalText(readString(entry, 'version'), `source "${title}" : version`, 50),
      officialUrl: optionalText(readString(entry, 'officialUrl'), `source "${title}" : officialUrl`, URL_MAX),
      inForce: optionalInForce(entry['inForce'], `source "${title}" : inForce`),
      publishedAt: optionalIsoDate(readString(entry, 'publishedAt'), `source "${title}" : publishedAt`),
      effectiveFrom: optionalIsoDate(readString(entry, 'effectiveFrom'), `source "${title}" : effectiveFrom`),
      repealedAt: optionalIsoDate(readString(entry, 'repealedAt'), `source "${title}" : repealedAt`),
      chunks,
    };
  });

  return { sources };
}
