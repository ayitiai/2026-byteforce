import type { QueryRunner } from 'typeorm';
import { AdminAccountLifecycleAndAudit1794877000000 } from './1794877000000-AdminAccountLifecycleAndAudit';

describe('AdminAccountLifecycleAndAudit1794877000000', () => {
  it('adds account fields and a client-denied audit table without permissive policies', async () => {
    const statements: string[] = [];
    const runner = {
      query: jest.fn(async (sql: string) => { statements.push(sql); }),
    } as unknown as QueryRunner;

    await new AdminAccountLifecycleAndAudit1794877000000().up(runner);

    expect(statements).toHaveLength(9);
    expect(statements[0]).toContain(`ADD COLUMN "status" character varying(20) NOT NULL DEFAULT 'active'`);
    expect(statements[1]).toContain(`CHECK ("status" IN ('active', 'invited', 'suspended'))`);
    expect(statements[4]).toContain('CREATE TABLE "public"."admin_audit_log"');
    expect(statements[7]).toContain('ENABLE ROW LEVEL SECURITY');
    expect(statements[8]).toContain('REVOKE ALL ON "public"."admin_audit_log" FROM PUBLIC, anon, authenticated');
    expect(statements.join('\n')).not.toContain('CREATE POLICY');
  });

  it('rolls back only the additive objects and never disables RLS', async () => {
    const statements: string[] = [];
    const runner = {
      query: jest.fn(async (sql: string) => { statements.push(sql); }),
    } as unknown as QueryRunner;

    await new AdminAccountLifecycleAndAudit1794877000000().down(runner);

    expect(statements).toHaveLength(5);
    expect(statements[0]).toBe('DROP TABLE "public"."admin_audit_log"');
    expect(statements.some((sql) => sql.includes('DISABLE ROW LEVEL SECURITY'))).toBe(false);
  });
});
