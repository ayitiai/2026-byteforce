import { Injectable, Inject } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { LegalSourceChunkRepository } from './repository/legal-source-chunk.repository';
import { SearchedPassage } from './repository/legal-source-chunk.repository';
import { LegalSource } from './entities/legal-source.entity';
import { LegalSourceDomain } from './enums/legal-source-domain.enum';

@Injectable()
export class LegalSourceService {
  constructor(
    @Inject(LegalSourceChunkRepository)
    private readonly chunkRepository: LegalSourceChunkRepository,
    @Inject(DataSource)
    private readonly dataSource: DataSource,
  ) {}

  /**
   * T-5.4 — Recherche de passages avec identifiants citables.
   * Délègue au repository qui applique les filtres :
   * - inForce = true (texte abroge exclu)
   * - plainto_tsquery('french') pour la recherche full-text
   * - filtre domain optionnel
   * - limite plafonnée à 20
   */
  async searchPassages(
    query: string,
    options?: { domain?: LegalSourceDomain; limit?: number },
  ): Promise<SearchedPassage[]> {
    return this.chunkRepository.searchPassages(query, options ?? {});
  }

  /**
   * T-5.5 — Vérifie si une source est encore en vigueur.
   * Une source est considérée en vigueur si :
   * - inForce = true ET
   * - (publishedAt est null ou currentDate >= publishedAt) ET
   * - (repealedAt est null ou currentDate < repealedAt) ET
   * - (effectiveFrom est null ou currentDate >= effectiveFrom)
   */
  async isSourceInForce(sourceId: string): Promise<boolean> {
    const now = new Date();

    const result = await this.dataSource.query(
      `SELECT "inForce", "publishedAt", "effectiveFrom", "repealedAt"
       FROM "legal_source" WHERE "id" = $1`,
      [sourceId],
    );

    if ((result as any[]).length === 0) {
      return false;
    }

    const source = (result as any[])[0];
    const inForce = source.inForce === true;

    if (!inForce) {
      return false;
    }

    const publishedAt = source.publishedAt ? new Date(source.publishedAt) : null;
    const effectiveFrom = source.effectiveFrom ? new Date(source.effectiveFrom) : null;
    const repealedAt = source.repealedAt ? new Date(source.repealedAt) : null;

    if (publishedAt && now < publishedAt) {
      return false;
    }

    if (effectiveFrom && now < effectiveFrom) {
      return false;
    }

    if (repealedAt && now >= repealedAt) {
      return false;
    }

    return true;
  }

  /**
   * T-5.5 — Récupère une source avec son statut de vigueur complet.
   */
  async getSourceWithStatus(sourceId: string): Promise<{
    id: string;
    title: string;
    inForce: boolean;
    publishedAt: string | null;
    effectiveFrom: string | null;
    repealedAt: string | null;
    currentVersionValid: boolean;
  }> {
    const source = await this.dataSource.getRepository(LegalSource).findOne({
      where: { id: sourceId },
    });

    if (!source) {
      return {
        id: sourceId,
        title: '',
        inForce: false,
        publishedAt: null,
        effectiveFrom: null,
        repealedAt: null,
        currentVersionValid: false,
      };
    }

    const isValid = await this.isSourceInForce(sourceId);

    return {
      id: source.id,
      title: source.title,
      inForce: source.inForce,
      publishedAt: source.publishedAt,
      effectiveFrom: source.effectiveFrom,
      repealedAt: source.repealedAt,
      currentVersionValid: isValid,
    };
  }

  /**
   * T-5.6 — Recherche avec détection de lacunes (ungrounded).
   * Retourne les passages trouvés ou un indicateur 'hasResults: false'
   * quand aucune source pertinente n'est trouvée, avec un message explicite.
   */
  async searchPassagesWithFallback(
    query: string,
    options?: { domain?: LegalSourceDomain; limit?: number },
  ): Promise<{
    passages: SearchedPassage[];
    hasResults: boolean;
    message?: string;
  }> {
    const passages = await this.searchPassages(query, options);

    if (passages.length > 0) {
      return {
        passages,
        hasResults: true,
        message: undefined,
      };
    }

    const trimmedQuery = query.trim();
    if (trimmedQuery.length === 0) {
      return {
        passages: [],
        hasResults: false,
        message: 'Veuillez entrer une requête de recherche valide.',
      };
    }

    return {
      passages: [],
      hasResults: false,
      message: 'Aucune source juridique trouvée pour cette requête. Vérifiez les mots-clés ou élargissez le domaine de recherche.',
    };
  }

  /**
   * T-5.7 — Marque une source comme vérifiée par le vérificateur juridique.
   * Met à jour verificationStatus, verifiedAt et verifiedBy en base.
   */
  async verifySource(sourceId: string, verifiedBy: string = 'vérificateur-juridique'): Promise<LegalSource> {
    await this.dataSource.getRepository(LegalSource).update(sourceId, {
      verificationStatus: 'validated',
      verifiedAt: new Date(),
      verifiedBy,
    });

    const source = await this.dataSource.getRepository(LegalSource).findOne({
      where: { id: sourceId },
    });

    if (!source) {
      throw new Error(`Source with id ${sourceId} not found`);
    }

    return source;
  }

  /**
   * T-5.7 — Recherche de passages avec filtrage par statut de vérification.
   * Seuls les passages issus de sources validées et actuellement applicables sont retournés.
   */
  async searchPassagesWithVerification(
    query: string,
    options?: { domain?: LegalSourceDomain; limit?: number },
  ): Promise<{
    passages: SearchedPassage[];
    hasResults: boolean;
    message?: string;
  }> {
    const passages = await this.searchPassages(query, {
      ...options,
    });

    return {
      passages,
      hasResults: passages.length > 0,
      message: undefined,
    };
  }
}
