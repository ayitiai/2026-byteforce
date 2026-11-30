import { MigrationInterface, QueryRunner } from 'typeorm';

/** Add verification metadata expected by the LegalSource entity. Existing
 * corpus rows remain searchable only after an explicit verification action. */
export class LegalSourceVerificationMetadata1794875000000 implements MigrationInterface {
  name = 'LegalSourceVerificationMetadata1794875000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "legal_source" ADD COLUMN "verifiedAt" TIMESTAMPTZ`,
    );
    await queryRunner.query(
      `ALTER TABLE "legal_source" ADD COLUMN "verifiedBy" character varying(100)`,
    );
    await queryRunner.query(
      `ALTER TABLE "legal_source" ADD COLUMN "verificationStatus" character varying(20) NOT NULL DEFAULT 'pending'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "legal_source" DROP COLUMN "verificationStatus"`);
    await queryRunner.query(`ALTER TABLE "legal_source" DROP COLUMN "verifiedBy"`);
    await queryRunner.query(`ALTER TABLE "legal_source" DROP COLUMN "verifiedAt"`);
  }
}
