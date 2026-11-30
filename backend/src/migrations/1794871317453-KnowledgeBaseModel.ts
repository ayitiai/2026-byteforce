import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * T-5.1 — Modele de la base de connaissances (US-034, US-037) :
 * - `legal_source` : texte juridique source (titre, type, domaine, juridiction,
 *   version, statut en vigueur, dates de publication/application/repeal —
 *   base pour la gestion des versions et des textes abroges, T-5.5).
 * - `legal_source_chunk` : decoupage citable du texte (reference unique par
 *   source, ex. "art. 12") pour la recuperation de passages (T-5.4).
 * - Index sur domaine, statut en vigueur et date de creation.
 * - Cohérence Sprint 3 (T-3.7) : RLS activee + REVOKE anon/authenticated
 *   (deny by default), le backend utilisant le role `postgres` (BYPASSRLS).
 */
export class KnowledgeBaseModel1794871317453 implements MigrationInterface {
    name = 'KnowledgeBaseModel1794871317453'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."legal_source_sourceType_enum" AS ENUM('constitution', 'code', 'law', 'decree', 'regulation', 'treaty')`);
        await queryRunner.query(`CREATE TYPE "public"."legal_source_domain_enum" AS ENUM('civil_law', 'criminal_law', 'labor_law', 'commercial_law', 'family_law', 'real_estate_law', 'administrative_law', 'other')`);
        await queryRunner.query(`CREATE TABLE "legal_source" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying(300) NOT NULL, "sourceType" "public"."legal_source_sourceType_enum" NOT NULL, "domain" "public"."legal_source_domain_enum" NOT NULL, "jurisdiction" "public"."legal_case_jurisdiction_enum" NOT NULL DEFAULT 'HT', "language" character varying(10) NOT NULL DEFAULT 'fr', "version" character varying(50), "officialUrl" character varying(500), "inForce" boolean NOT NULL DEFAULT true, "publishedAt" DATE, "effectiveFrom" DATE, "repealedAt" DATE, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updateAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_legal_source" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_legal_source_domain" ON "legal_source" ("domain")`);
        await queryRunner.query(`CREATE INDEX "IDX_legal_source_in_force" ON "legal_source" ("inForce")`);
        await queryRunner.query(`CREATE INDEX "IDX_legal_source_created_at" ON "legal_source" ("createdAt")`);
        await queryRunner.query(`CREATE TABLE "legal_source_chunk" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "source-id" uuid NOT NULL, "reference" character varying(100) NOT NULL, "content" text NOT NULL, "chunkIndex" integer NOT NULL, "language" character varying(10) NOT NULL DEFAULT 'fr', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_legal_source_chunk" PRIMARY KEY ("id"), CONSTRAINT "UQ_legal_source_chunk_source_reference" UNIQUE ("source-id", "reference"))`);
        await queryRunner.query(`CREATE INDEX "IDX_legal_source_chunk_source_id" ON "legal_source_chunk" ("source-id")`);
        await queryRunner.query(`ALTER TABLE "legal_source_chunk" ADD CONSTRAINT "FK_legal_source_chunk_source_id" FOREIGN KEY ("source-id") REFERENCES "legal_source"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "public"."legal_source" ENABLE ROW LEVEL SECURITY`);
        await queryRunner.query(`REVOKE ALL ON "public"."legal_source" FROM anon, authenticated`);
        await queryRunner.query(`ALTER TABLE "public"."legal_source_chunk" ENABLE ROW LEVEL SECURITY`);
        await queryRunner.query(`REVOKE ALL ON "public"."legal_source_chunk" FROM anon, authenticated`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "legal_source_chunk" DROP CONSTRAINT "FK_legal_source_chunk_source_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_legal_source_chunk_source_id"`);
        await queryRunner.query(`DROP TABLE "legal_source_chunk"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_legal_source_created_at"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_legal_source_in_force"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_legal_source_domain"`);
        await queryRunner.query(`DROP TABLE "legal_source"`);
        await queryRunner.query(`DROP TYPE "public"."legal_source_domain_enum"`);
        await queryRunner.query(`DROP TYPE "public"."legal_source_sourceType_enum"`);
    }
}
