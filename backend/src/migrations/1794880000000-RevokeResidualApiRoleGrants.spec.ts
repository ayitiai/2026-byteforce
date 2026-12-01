import type { QueryRunner } from 'typeorm';
import { RevokeResidualApiRoleGrants1794880000000 } from './1794880000000-RevokeResidualApiRoleGrants';

function recordingRunner(role: string | undefined) {
  const statements: string[] = [];
  const runner = {
    query: jest.fn(async (sql: string) => {
      statements.push(sql);
      return sql.startsWith('SELECT quote_ident') ? (role ? [{ role }] : []) : undefined;
    }),
  } as unknown as QueryRunner;
  return { runner, statements };
}

describe('RevokeResidualApiRoleGrants1794880000000', () => {
  it('revokes API-role grants on existing sequences and functions and on future objects of the migration role', async () => {
    const { runner, statements } = recordingRunner('postgres');
    await new RevokeResidualApiRoleGrants1794880000000().up(runner);

    expect(statements.slice(1)).toEqual([
      'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated',
      'REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated',
      'ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated',
      'ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated',
      'ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated',
    ]);
    const sql = statements.join('\n');
    expect(sql).not.toMatch(/\bGRANT\b(?!.*REVOKE)/);
    expect(sql).not.toContain('ROW LEVEL SECURITY');
    expect(sql).not.toContain('POLICY');
  });

  it('uses the quoted migration role returned by the database', async () => {
    const { runner, statements } = recordingRunner('"Migrator"');
    await new RevokeResidualApiRoleGrants1794880000000().up(runner);
    expect(statements[3]).toContain('FOR ROLE "Migrator" IN SCHEMA public');
  });

  it('fails closed when the migration role cannot be resolved', async () => {
    const { runner, statements } = recordingRunner(undefined);
    await expect(new RevokeResidualApiRoleGrants1794880000000().up(runner)).rejects.toThrow('Unable to resolve the migration role.');
    expect(statements).toHaveLength(1);
  });

  it('refuses an automatic rollback that would reopen API-role access', async () => {
    await expect(new RevokeResidualApiRoleGrants1794880000000().down()).rejects.toThrow(
      'Refusing to restore Supabase API-role grants automatically',
    );
  });
});
