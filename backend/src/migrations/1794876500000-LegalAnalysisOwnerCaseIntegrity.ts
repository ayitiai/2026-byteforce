import { MigrationInterface, QueryRunner } from 'typeorm';

/** Prevents analyses from pairing one owner's ID with another owner's case. */
export class LegalAnalysisOwnerCaseIntegrity1794876500000 implements MigrationInterface {
  name = 'LegalAnalysisOwnerCaseIntegrity1794876500000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "legal_case" ADD CONSTRAINT "UQ_legal_case_id_owner" UNIQUE ("id", "user-id")`);
    await queryRunner.query(`ALTER TABLE "legal_analysis" ADD CONSTRAINT "FK_legal_analysis_owner_case" FOREIGN KEY ("legalCaseId", "proprietaireId") REFERENCES "legal_case" ("id", "user-id") ON DELETE CASCADE`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "legal_analysis" DROP CONSTRAINT "FK_legal_analysis_owner_case"`);
    await queryRunner.query(`ALTER TABLE "legal_case" DROP CONSTRAINT "UQ_legal_case_id_owner"`);
  }
}
