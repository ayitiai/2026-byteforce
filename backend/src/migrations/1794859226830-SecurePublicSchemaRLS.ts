import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * T-3.7 — Sécurisation du schéma public Supabase :
 * 1. Active la Row Level Security sur toutes les tables du domaine.
 *    Le backend se connecte via le rôle `postgres` (BYPASSRLS) : il n'est pas
 *    impacté. En revanche les accès REST (PostgREST) anon/authenticated sont
 *    désormais refusés par défaut ("deny by default") tant qu'aucune policy
 *    n'est définie.
 * 2. Révoque tous les privilèges des rôles PostgREST (anon, authenticated)
 *    sur le schéma public : la plateforme n'expose les données qu'au travers
 *    de son API backend, jamais directement via l'API REST Supabase.
 */
export class SecurePublicSchemaRLS1794859226830 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      'user',
      'user-role',
      'roles',
      'legal_case',
      'legal_case_revision',
      'migrations',
    ]) {
      await queryRunner.query(`ALTER TABLE "public"."${table}" ENABLE ROW LEVEL SECURITY`);
      await queryRunner.query(
        `REVOKE ALL ON "public"."${table}" FROM anon, authenticated`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      'migrations',
      'legal_case_revision',
      'legal_case',
      'roles',
      'user-role',
      'user',
    ]) {
      await queryRunner.query(
        `GRANT ALL ON "public"."${table}" TO anon, authenticated`,
      );
      await queryRunner.query(`ALTER TABLE "public"."${table}" DISABLE ROW LEVEL SECURITY`);
    }
  }
}
