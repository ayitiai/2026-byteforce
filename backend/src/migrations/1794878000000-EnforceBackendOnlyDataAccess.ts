import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Keeps Supabase REST client roles out of the backend-owned schema. PostgreSQL
 * has no trusted per-request JWT context in the TypeORM connection, so this
 * migration intentionally adds no user or admin policies.
 */
export class EnforceBackendOnlyDataAccess1794878000000 implements MigrationInterface {
  name = 'EnforceBackendOnlyDataAccess1794878000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      'user',
      'user-role',
      'roles',
      'legal_case',
      'legal_case_revision',
      'migrations',
      'legal_source',
      'legal_source_chunk',
      'legal_analysis',
      'legal_action_step',
      'admin_audit_log',
    ]) {
      await queryRunner.query(`ALTER TABLE "public"."${table}" ENABLE ROW LEVEL SECURITY`);
      await queryRunner.query(
        `REVOKE ALL ON TABLE "public"."${table}" FROM PUBLIC, anon, authenticated`,
      );
    }
  }

  async down(): Promise<void> {
    throw new Error(
      'Refusing to roll back backend-only access controls automatically; use a reviewed forward migration after validating grants and policies.',
    );
  }
}
