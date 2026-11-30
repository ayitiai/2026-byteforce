import { Inject, Injectable } from '@nestjs/common';
import { DataSource, EntityManager, IsNull } from 'typeorm';
import { LegalJurisdiction } from '../../legal-case/enums/legal-jurisdiction.enum';
import { LegalSource } from '../entities/legal-source.entity';
import { LegalSourceChunk } from '../entities/legal-source-chunk.entity';
import {
  CorpusImportError,
  ValidatedCorpusFile,
} from './corpus-file';

export interface CorpusImportReport {
  importedSources: number;
  updatedSources: number;
  importedChunks: number;
}

export const LEGAL_SOURCE_IMPORT_DATA_SOURCE = 'LEGAL_SOURCE_IMPORT_DATA_SOURCE';

/**
 * T-5.2 — Pipeline d'import du corpus (US-034, US-035).
 * Idempotent : une source est reconnue par (title, sourceType, version) —
 * un re-import remplace ses morceaux au lieu de dupliquer. Chaque source est
 * importee en transaction : jamais de source sans morceaux ni de moitie
 * d'import en base. Aucun endpoint HTTP : le corpus est importe hors ligne
 * apres validation par le verificateur juridique (T-5.7, depend de T-0.8).
 */
@Injectable()
export class LegalSourceImportService {
  constructor(
    @Inject(LEGAL_SOURCE_IMPORT_DATA_SOURCE)
    private readonly dataSource: DataSource,
  ) {}

  async importCorpus(file: ValidatedCorpusFile): Promise<CorpusImportReport> {
    const report: CorpusImportReport = {
      importedSources: 0,
      updatedSources: 0,
      importedChunks: 0,
    };

    for (const source of file.sources) {
      const imported = await this.dataSource.transaction(async (manager) =>
        this.importSource(manager, source),
      );
      if (imported) {
        report.importedSources += 1;
      } else {
        report.updatedSources += 1;
      }
      report.importedChunks += source.chunks.length;
    }

    return report;
  }

  private async importSource(
    manager: EntityManager,
    source: ValidatedCorpusFile['sources'][number],
  ): Promise<boolean> {
    const sourceRepository = manager.getRepository(LegalSource);
    const chunkRepository = manager.getRepository(LegalSourceChunk);

    const existing = await sourceRepository.findOne({
      where: {
        title: source.title,
        sourceType: source.sourceType,
        jurisdiction: LegalJurisdiction.HAITI,
        ...(source.version === null
          ? { version: IsNull() }
          : { version: source.version }),
      },
    });

    let legalSource: LegalSource;
    if (existing) {
      existing.domain = source.domain;
      existing.language = source.language;
      existing.officialUrl = source.officialUrl;
      existing.inForce = source.inForce;
      existing.publishedAt = source.publishedAt;
      existing.effectiveFrom = source.effectiveFrom;
      existing.repealedAt = source.repealedAt;
      legalSource = await sourceRepository.save(existing);
      await chunkRepository.delete({ sourceId: existing.id });
    } else {
      legalSource = await sourceRepository.save(
        sourceRepository.create({
          title: source.title,
          sourceType: source.sourceType,
          domain: source.domain,
          jurisdiction: LegalJurisdiction.HAITI,
          language: source.language,
          version: source.version,
          officialUrl: source.officialUrl,
          inForce: source.inForce,
          publishedAt: source.publishedAt,
          effectiveFrom: source.effectiveFrom,
          repealedAt: source.repealedAt,
        }),
      );
    }

    const chunks = await chunkRepository.save(
      source.chunks.map((chunk, index) =>
        chunkRepository.create({
          sourceId: legalSource.id,
          reference: chunk.reference,
          content: chunk.content,
          chunkIndex: index,
          language: source.language,
        }),
      ),
    );

    if (chunks.length !== source.chunks.length) {
      throw new CorpusImportError(
        `Import incomplet pour "${source.title}" (${chunks.length}/${source.chunks.length} morceaux)`,
      );
    }

    return existing === null;
  }
}
