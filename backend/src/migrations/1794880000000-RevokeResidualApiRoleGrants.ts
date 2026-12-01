import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Closes the residual Supabase API-role access left after the backend-only
 * migrations (observed on the hosted database on 2026-12-01):
 *
 * 1. Existing sequences and functions in `public` (e.g. `migrations_id_seq`,
 *    created before the table revocations) keep grants for `anon` and
 *    `authenticated`: they are revoked, together with `PUBLIC`.
 * 2. Supabase's default privileges grant `anon` and `authenticated` full rights
 *    on every new table, sequence and function that the migration role creates
 *    in `public`. Those schema-level defaults are revoked for the role running
 *    the migrations (the owner of the backend tables).
 *
 * Limits, by PostgreSQL design:
 * - schema-level default privileges cannot remove the global `EXECUTE` that
 *   PostgreSQL grants to `PUBLIC` on new functions: a migration that creates a
 *   function must still revoke it explicitly;
 * - default privileges of other roles (e.g. `supabase_admin`) can only be
 *   changed by those roles; backend tables are not created by them.
 *
 * No table, row, policy or RLS setting is changed.
 */
export class RevokeResidualApiRoleGrants1794880000000 implements MigrationInterface {
  name = 'RevokeResidualApiRoleGrants1794880000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    const rows: Array<{ role: string }> = await queryRunner.query('SELECT quote_ident(current_user) AS role');
    const owner = rows[0]?.role;
    if (!owner) {
      throw new Error('Unable to resolve the migration role.');
    }

    await queryRunner.query('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated');
    await queryRunner.query('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated');

    await queryRunner.query(
      `ALTER DEFAULT PRIVILEGES FOR ROLE ${owner} IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated`,
    );
    await queryRunner.query(
      `ALTER DEFAULT PRIVILEGES FOR ROLE ${owner} IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated`,
    );
    await queryRunner.query(
      `ALTER DEFAULT PRIVILEGES FOR ROLE ${owner} IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated`,
    );
  }

  async down(): Promise<void> {
    throw new Error(
      'Refusing to restore Supabase API-role grants automatically; use a reviewed forward migration if access must change.',
    );
  }
}
