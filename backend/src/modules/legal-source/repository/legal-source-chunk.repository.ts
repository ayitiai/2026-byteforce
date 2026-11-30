import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LegalSource } from '../entities/legal-source.entity';
import { LegalSourceChunk } from '../entities/legal-source-chunk.entity';
import { LegalSourceDomain } from '../enums/legal-source-domain.enum';
import { LegalJurisdiction } from '../../legal-case/enums/legal-jurisdiction.enum';

export interface SearchedPassage {
  chunkId: string;
  sourceId: string;
  reference: string;
  content: string;
  chunkIndex: number;
  rank: number;
  source: {
    title: string;
    sourceType: LegalSource['sourceType'];
    domain: LegalSource['domain'];
    jurisdiction: LegalSource['jurisdiction'];
    language: string;
    version: string | null;
    inForce: boolean;
    officialUrl: string | null;
    publishedAt: string | null;
    effectiveFrom: string | null;
  };
}

export interface SearchPassagesOptions {
  domain?: LegalSourceDomain;
  limit?: number;
  jurisdiction?: LegalJurisdiction;
  corpora?: string[];
}

const MAX_LIMIT = 20;

/**
 * T-5.3 — Recherche full-text sur les morceaux cites (US-035).
 * Seuls les textes en vigueur (`inForce`) participent : un texte abroge
 * n'est jamais propose (T-5.5). La limite est plafonnee a 20 passages.
 */
@Injectable()
export class LegalSourceChunkRepository {
  constructor(
    @InjectRepository(LegalSourceChunk)
    private readonly chunkRepo: Repository<LegalSourceChunk>,
  ) {}

  async searchPassages(
    query: string,
    options: SearchPassagesOptions = {},
  ): Promise<SearchedPassage[]> {
    const trimmed = query.trim();
    if (trimmed.length === 0) {
      return [];
    }
    const limit = Math.min(Math.max(options.limit ?? 10, 1), MAX_LIMIT);
    const params: unknown[] = [trimmed, limit];

    let filter = '';
    if (options.domain !== undefined) {
      params.push(options.domain);
      filter = ` AND s."domain" = $${params.length}`;
    }

    if (options.jurisdiction !== undefined) {
      params.push(options.jurisdiction);
      filter += ` AND s."jurisdiction" = $${params.length}`;
    }

    const requestedCorpora = [...new Set(options.corpora ?? [])]
      .filter((id) => id !== 'GLOBAL_MULTI_CORPUS_RAG');
    const corpusClauses: string[] = [];
    if (requestedCorpora.includes('CONSTITUTIONAL_RAG')) corpusClauses.push(`s."sourceType" = 'constitution'`);
    if (requestedCorpora.includes('PENAL_RAG')) corpusClauses.push(`(s."sourceType" = 'code' AND s."domain" = 'criminal_law')`);
    if (corpusClauses.length) filter += ` AND (${corpusClauses.join(' OR ')})`;

    const rows = await this.chunkRepo.query(
      `SELECT
        c."id" AS "chunkId",
        c."source-id" AS "sourceId",
        c."reference" AS "reference",
        c."content" AS "content",
        c."chunkIndex" AS "chunkIndex",
        s."title" AS "sourceTitle",
        s."sourceType" AS "sourceType",
        s."domain" AS "sourceDomain",
        s."jurisdiction" AS "sourceJurisdiction",
        s."language" AS "sourceLanguage",
        s."version" AS "sourceVersion",
        s."inForce" AS "sourceInForce",
        s."officialUrl" AS "sourceOfficialUrl",
        s."publishedAt" AS "sourcePublishedAt",
        s."effectiveFrom" AS "sourceEffectiveFrom",
        ts_rank(c."searchVector", plainto_tsquery('french', $1)) AS "rank"
      FROM "legal_source_chunk" c
      JOIN "legal_source" s ON s."id" = c."source-id"
      WHERE s."inForce" = true
        AND s."verificationStatus" = 'validated'
        AND (s."publishedAt" IS NULL OR s."publishedAt" <= CURRENT_DATE)
        AND (s."effectiveFrom" IS NULL OR s."effectiveFrom" <= CURRENT_DATE)
        AND (s."repealedAt" IS NULL OR s."repealedAt" > CURRENT_DATE)
        ${filter}
        AND c."searchVector" @@ plainto_tsquery('french', $1)
      ORDER BY "rank" DESC, s."createdAt" DESC, c."chunkIndex" ASC
      LIMIT $2`,
      params,
    );

    return (rows as unknown as Array<Record<string, unknown>>).map((row) => ({
      chunkId: row.chunkId as string,
      sourceId: row.sourceId as string,
      reference: row.reference as string,
      content: row.content as string,
      chunkIndex: Number(row.chunkIndex),
      rank: Number(row.rank),
      source: {
        title: row.sourceTitle as string,
        sourceType: row.sourceType as LegalSource['sourceType'],
        domain: row.sourceDomain as LegalSource['domain'],
        jurisdiction: row.sourceJurisdiction as LegalSource['jurisdiction'],
        language: row.sourceLanguage as string,
        version: (row.sourceVersion as string | null) ?? null,
        inForce: row.sourceInForce === true,
        officialUrl: (row.sourceOfficialUrl as string | null) ?? null,
        publishedAt: (row.sourcePublishedAt as string | null) ?? null,
        effectiveFrom: (row.sourceEffectiveFrom as string | null) ?? null,
      },
    }));
  }
}
