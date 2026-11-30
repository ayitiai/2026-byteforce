import type { QueryRunner } from 'typeorm';
import { EnforceBackendOnlyDataAccess1794878000000 } from './1794878000000-EnforceBackendOnlyDataAccess';

describe('EnforceBackendOnlyDataAccess1794878000000', () => {
  it('enables RLS and revokes client and PUBLIC grants on every protected table', async () => {
    const statements: string[] = [];
    const runner = { query: jest.fn(async (sql: string) => { statements.push(sql); }) } as unknown as QueryRunner;
    await new EnforceBackendOnlyDataAccess1794878000000().up(runner);

    expect(statements).toHaveLength(22);
    expect(statements.filter((sql) => sql.includes('ENABLE ROW LEVEL SECURITY'))).toHaveLength(11);
    expect(statements.filter((sql) => sql.includes('FROM PUBLIC, anon, authenticated'))).toHaveLength(11);
    expect(statements.join('\n')).not.toContain('CREATE POLICY');
    expect(statements.join('\n')).not.toContain('DISABLE ROW LEVEL SECURITY');
  });

  it('refuses an automatic rollback that could reopen direct database access', async () => {
    await expect(new EnforceBackendOnlyDataAccess1794878000000().down()).rejects.toThrow(
      'Refusing to roll back backend-only access controls automatically',
    );
  });
});
