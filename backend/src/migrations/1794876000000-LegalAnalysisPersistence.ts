import { MigrationInterface, QueryRunner } from 'typeorm';

export class LegalAnalysisPersistence1794876000000 implements MigrationInterface {
  name = 'LegalAnalysisPersistence1794876000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "legal_analysis" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "status" character varying NOT NULL DEFAULT 'pending',
      "proprietaireId" uuid NOT NULL,
      "legalCaseId" uuid NOT NULL,
      "modele" character varying NOT NULL,
      "version_prompt" character varying NOT NULL,
      "version_corpus" character varying NOT NULL,
      "debut_traitement" TIMESTAMP WITH TIME ZONE,
      "fin_traitement" TIMESTAMP WITH TIME ZONE,
      "resultat" text NOT NULL,
      "sources" jsonb NOT NULL DEFAULT '[]'::jsonb,
      "groundingStatus" character varying NOT NULL DEFAULT 'pending',
      "disclaimer" character varying NOT NULL,
      "idempotencyKey" character varying(128) NOT NULL,
      "missingInformation" jsonb,
      "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
      "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
      CONSTRAINT "PK_legal_analysis" PRIMARY KEY ("id"),
      CONSTRAINT "FK_legal_analysis_owner" FOREIGN KEY ("proprietaireId") REFERENCES "user"("id") ON DELETE CASCADE,
      CONSTRAINT "FK_legal_analysis_case" FOREIGN KEY ("legalCaseId") REFERENCES "legal_case"("id") ON DELETE CASCADE,
      CONSTRAINT "CHK_legal_analysis_status" CHECK ("status" IN ('pending','processing','completed','failed')),
      CONSTRAINT "CHK_legal_analysis_grounding" CHECK ("groundingStatus" IN ('grounded','partially_grounded','ungrounded','pending'))
    )`);
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_legal_analysis_owner_case_idempotency" ON "legal_analysis" ("proprietaireId", "legalCaseId", "idempotencyKey")`);
    await queryRunner.query(`CREATE INDEX "IDX_legal_analysis_status" ON "legal_analysis" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_legal_analysis_created_at" ON "legal_analysis" ("createdAt")`);
    await queryRunner.query(`CREATE TABLE "legal_action_step" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "legalAnalysisId" uuid NOT NULL,
      "stepNumber" integer NOT NULL,
      "description" text NOT NULL,
      "status" character varying NOT NULL DEFAULT 'in_progress',
      "completedAt" TIMESTAMP WITH TIME ZONE,
      "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      CONSTRAINT "PK_legal_action_step" PRIMARY KEY ("id"),
      CONSTRAINT "FK_legal_action_step_analysis" FOREIGN KEY ("legalAnalysisId") REFERENCES "legal_analysis"("id") ON DELETE CASCADE,
      CONSTRAINT "CHK_legal_action_step_status" CHECK ("status" IN ('in_progress','completed','cancelled')),
      CONSTRAINT "UQ_legal_action_step_number" UNIQUE ("legalAnalysisId", "stepNumber")
    )`);
    await queryRunner.query(`CREATE INDEX "IDX_legal_action_step_analysis_id" ON "legal_action_step" ("legalAnalysisId")`);
    await queryRunner.query(`CREATE INDEX "IDX_legal_action_step_status" ON "legal_action_step" ("status")`);
    for (const table of ['legal_analysis', 'legal_action_step']) {
      await queryRunner.query(`ALTER TABLE "public"."${table}" ENABLE ROW LEVEL SECURITY`);
      await queryRunner.query(`REVOKE ALL ON "public"."${table}" FROM anon, authenticated`);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "legal_action_step"`);
    await queryRunner.query(`DROP TABLE "legal_analysis"`);
  }
}
