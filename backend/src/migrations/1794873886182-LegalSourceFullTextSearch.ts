import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * T-5.3 — Indexation full-text (US-035) :
 * - colonne generee `searchVector` (tsvector, configuration `french`) sur
 *   `legal_source_chunk` : reference + contenu indexes automatiquement a
 *   l'ecriture, aucune maintenance applicative.
 * - index GIN pour la recherche. L'indexation vectorielle (pgvector) sera
 *   ajoutee dans une migration dediee apres le choix des embeddings (T-0.5).
 * La recherche n'est utile que sur les textes en vigueur : le filtre
 * `inForce` est applique par la requete de recherche (T-5.4).
 */
export class LegalSourceFullTextSearch1794873886182 implements MigrationInterface {
    name = 'LegalSourceFullTextSearch1794873886182'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE "legal_source_chunk" ADD COLUMN "searchVector" tsvector GENERATED ALWAYS AS (to_tsvector('french', coalesce("reference", '') || ' ' || coalesce("content", ''))) STORED`,
        );
        await queryRunner.query(
            `CREATE INDEX "IDX_legal_source_chunk_search" ON "legal_source_chunk" USING GIN ("searchVector")`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_legal_source_chunk_search"`);
        await queryRunner.query(`ALTER TABLE "legal_source_chunk" DROP COLUMN "searchVector"`);
    }
}
