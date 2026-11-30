import { MigrationInterface, QueryRunner } from 'typeorm';

/** Adds the account lifecycle fields used by the admin users list and a durable,
 * content-free event ledger for privileged admin reads. Client roles get no policy. */
export class AdminAccountLifecycleAndAudit1794877000000 implements MigrationInterface {
  name = 'AdminAccountLifecycleAndAudit1794877000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "public"."user" ADD COLUMN "status" character varying(20) NOT NULL DEFAULT 'active'`,
    );
    await queryRunner.query(
      `ALTER TABLE "public"."user" ADD CONSTRAINT "CHK_user_admin_status" CHECK ("status" IN ('active', 'invited', 'suspended'))`,
    );
    await queryRunner.query(
      `ALTER TABLE "public"."user" ADD COLUMN "lastActive" TIMESTAMPTZ`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_user_status_created_at" ON "public"."user" ("status", "createdAt")`,
    );
    await queryRunner.query(`CREATE TABLE "public"."admin_audit_log" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
      "actorId" uuid NOT NULL,
      "action" character varying(100) NOT NULL,
      "resourceType" character varying(100) NOT NULL,
      "resourceId" character varying(200),
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT "PK_admin_audit_log" PRIMARY KEY ("id")
    )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_admin_audit_log_actor_created" ON "public"."admin_audit_log" ("actorId", "createdAt")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_admin_audit_log_resource_created" ON "public"."admin_audit_log" ("resourceType", "resourceId", "createdAt")`,
    );
    await queryRunner.query(
      `ALTER TABLE "public"."admin_audit_log" ENABLE ROW LEVEL SECURITY`,
    );
    await queryRunner.query(
      `REVOKE ALL ON "public"."admin_audit_log" FROM PUBLIC, anon, authenticated`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "public"."admin_audit_log"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_user_status_created_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "public"."user" DROP CONSTRAINT "CHK_user_admin_status"`,
    );
    await queryRunner.query(
      `ALTER TABLE "public"."user" DROP COLUMN "lastActive"`,
    );
    await queryRunner.query(
      `ALTER TABLE "public"."user" DROP COLUMN "status"`,
    );
  }
}
