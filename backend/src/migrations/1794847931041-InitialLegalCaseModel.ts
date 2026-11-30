import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialLegalCaseModel1794847931041 implements MigrationInterface {
    name = 'InitialLegalCaseModel1794847931041'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "roles" ("code" character varying(50) NOT NULL, "name" character varying(100) NOT NULL, "description" text, CONSTRAINT "PK_f6d54f95c31b73fb1bdd8e91d0c" PRIMARY KEY ("code"))`);
        await queryRunner.query(`CREATE TABLE "user-role" ("user-id" uuid NOT NULL, "roleCode" character varying(50) NOT NULL, CONSTRAINT "PK_b39c5954d4b75ec4c9f0e797ac2" PRIMARY KEY ("user-id", "roleCode"))`);
        await queryRunner.query(`CREATE TABLE "user" ("id" uuid NOT NULL, "first-name" character varying(150), "lastName" character varying(200), "email" character varying NOT NULL, "password" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "UserRole" character varying NOT NULL, CONSTRAINT "UQ_e12875dfb3b1d92d7d7c5377e22" UNIQUE ("email"), CONSTRAINT "PK_cace4a159ff9f2512dd42373760" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "legal_case_revision" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "legal-case-id" uuid NOT NULL, "description" text NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_3dcc7cb624fb9138a860e8ac492" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_legal_case_revision_case_id" ON "legal_case_revision"  ("legal-case-id") `);
        await queryRunner.query(`CREATE TYPE "public"."legal_case_category_enum" AS ENUM('civil_law', 'criminal_law', 'labor_law', 'commercial_law', 'family_law', 'real_estate_law', 'administrative_law', 'other', 'unclassified')`);
        await queryRunner.query(`CREATE TYPE "public"."legal_case_suggestedcategory_enum" AS ENUM('civil_law', 'criminal_law', 'labor_law', 'commercial_law', 'family_law', 'real_estate_law', 'administrative_law', 'other', 'unclassified')`);
        await queryRunner.query(`CREATE TYPE "public"."legal_case_jurisdiction_enum" AS ENUM('HT')`);
        await queryRunner.query(`CREATE TYPE "public"."legal_case_status_enum" AS ENUM('pending', 'in_progress', 'completed', 'archived')`);
        await queryRunner.query(`CREATE TABLE "legal_case" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user-id" uuid NOT NULL, "title" character varying(100), "description" text NOT NULL, "category" "public"."legal_case_category_enum" NOT NULL DEFAULT 'unclassified', "suggestedCategory" "public"."legal_case_suggestedcategory_enum", "jurisdiction" "public"."legal_case_jurisdiction_enum" NOT NULL DEFAULT 'HT', "status" "public"."legal_case_status_enum" NOT NULL DEFAULT 'pending', "language" character varying(10) NOT NULL DEFAULT 'fr', "urgencyLevel" character varying(20), "intakePromptVersion" character varying(50), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updateAt" TIMESTAMP NOT NULL DEFAULT now(), "archivedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_48b0b3e802db98d0a581ee5a11f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_legal_case_created_at" ON "legal_case"  ("createdAt") `);
        await queryRunner.query(`CREATE INDEX "IDX_legal_case_status" ON "legal_case"  ("status") `);
        await queryRunner.query(`CREATE INDEX "IDX_legal_case_user_id" ON "legal_case"  ("user-id") `);
        await queryRunner.query(`ALTER TABLE "user-role" ADD CONSTRAINT "FK_06b01315b3ca783fe5db80b7d0b" FOREIGN KEY ("user-id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "user-role" ADD CONSTRAINT "FK_7952c8635632378509775e14bbf" FOREIGN KEY ("roleCode") REFERENCES "roles"("code") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "legal_case_revision" ADD CONSTRAINT "FK_445414f10409ba492f76a201340" FOREIGN KEY ("legal-case-id") REFERENCES "legal_case"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "legal_case" ADD CONSTRAINT "FK_d9f15ef6e6f31e43f79d42f8836" FOREIGN KEY ("user-id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "legal_case" DROP CONSTRAINT "FK_d9f15ef6e6f31e43f79d42f8836"`);
        await queryRunner.query(`ALTER TABLE "legal_case_revision" DROP CONSTRAINT "FK_445414f10409ba492f76a201340"`);
        await queryRunner.query(`ALTER TABLE "user-role" DROP CONSTRAINT "FK_7952c8635632378509775e14bbf"`);
        await queryRunner.query(`ALTER TABLE "user-role" DROP CONSTRAINT "FK_06b01315b3ca783fe5db80b7d0b"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_legal_case_user_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_legal_case_status"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_legal_case_created_at"`);
        await queryRunner.query(`DROP TABLE "legal_case"`);
        await queryRunner.query(`DROP TYPE "public"."legal_case_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."legal_case_jurisdiction_enum"`);
        await queryRunner.query(`DROP TYPE "public"."legal_case_suggestedcategory_enum"`);
        await queryRunner.query(`DROP TYPE "public"."legal_case_category_enum"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_legal_case_revision_case_id"`);
        await queryRunner.query(`DROP TABLE "legal_case_revision"`);
        await queryRunner.query(`DROP TABLE "user"`);
        await queryRunner.query(`DROP TABLE "user-role"`);
        await queryRunner.query(`DROP TABLE "roles"`);
    }

}
