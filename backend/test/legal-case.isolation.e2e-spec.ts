import { Test } from '@nestjs/testing';
import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { AuthGuard } from '../src/common/guard/auth.guard';
import { LegalAnalysisService } from '../src/modules/legal-analysis/legal-analysis.service';
import { LegalCaseService } from '../src/modules/legal-case/legal-case.service';
import { LegalAnalysis } from '../src/modules/legal-analysis/legal-analysis.entity';
import type { AuthenticatedUser } from '../src/modules/auth/interface/authenticated.interface';

const LONG_DESCRIPTION = 'Une description de dossier suffisamment longue pour la validation e2e.';
const OTHER_LONG_DESCRIPTION = 'Deuxieme description de dossier suffisamment longue pour la validation e2e.';

class TestUserGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Record<string, unknown>>();
    const header = req.headers['x-test-user-id'];
    const userId =
      typeof header === 'string' && /^[0-9a-fA-F-]{36}$/.test(header) ? header : null;
    if (!userId) {
      throw new UnauthorizedException('Missing test user');
    }
    const user: AuthenticatedUser = { id: userId, email: 'e2e@test.local', roles: [] };
    req['user'] = user;
    return true;
  }
}

describe('LegalCase isolation entre deux utilisateurs (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const userA = { id: randomUUID(), email: `e2e-a-${Date.now()}@test.local` };
  const userB = { id: randomUUID(), email: `e2e-b-${Date.now()}@test.local` };

  let caseIdA = '';
  let caseIdB = '';

  const auth = (id: string): Record<string, string> => ({ 'x-test-user-id': id });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(AuthGuard)
      .useValue(new TestUserGuard())
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
    dataSource = app.get(DataSource);

    await dataSource.query(
      `INSERT INTO "user" ("id", "email", "password", "UserRole")
       VALUES ($1, $2, 'e2e-placeholder', 'user'), ($3, $4, 'e2e-placeholder', 'user')`,
      [userA.id, userA.email, userB.id, userB.email],
    );
  }, 120_000);

  it('refuse un accès anonyme (garde active)', () => {
    return request(app.getHttpServer()).get('/legal-cases').expect(401);
  });

  it("l'utilisateur A crée un dossier", async () => {
    const res = await request(app.getHttpServer())
      .post('/legal-cases')
      .set(auth(userA.id))
      .send({ description: LONG_DESCRIPTION })
      .expect(201);
    expect(typeof res.body.id).toBe('string');
    caseIdA = res.body.id;
  });

  it("B ne peut pas lire le dossier de A (404 non révélatrice)", () => {
    return request(app.getHttpServer())
      .get(`/legal-cases/${caseIdA}`)
      .set(auth(userB.id))
      .expect(404);
  });

  it('Aucun appel interutilisateur ne peut contourner le contrôle avant le 503 du moteur', async () => {
    const validBody = { idempotencyKey: 'integration-key-123456', modele: 'future-engine' };
    await request(app.getHttpServer())
      .post(`/legal-cases/${caseIdA}/analyses`).set(auth(userA.id)).send(validBody).expect(503);
    await request(app.getHttpServer())
      .post(`/legal-cases/${caseIdA}/analyses`).set(auth(userB.id)).send(validBody).expect(404);
  });

  it("B ne peut pas modifier le dossier de A (404)", () => {
    return request(app.getHttpServer())
      .patch(`/legal-cases/${caseIdA}`)
      .set(auth(userB.id))
      .send({ description: OTHER_LONG_DESCRIPTION })
      .expect(404);
  });

  it("B ne peut ni archiver ni restaurer le dossier de A (404)", async () => {
    await request(app.getHttpServer())
      .post(`/legal-cases/${caseIdA}/archive`)
      .set(auth(userB.id))
      .expect(404);
    return request(app.getHttpServer())
      .post(`/legal-cases/${caseIdA}/restore`)
      .set(auth(userB.id))
      .expect(404);
  });

  it("la liste de B n'expose aucun dossier de A", async () => {
    const res = await request(app.getHttpServer())
      .get('/legal-cases')
      .set(auth(userB.id))
      .expect(200);
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items).toHaveLength(0);
  });

  it("l'utilisateur A retrouve son dossier dans sa liste", async () => {
    const res = await request(app.getHttpServer())
      .get('/legal-cases')
      .set(auth(userA.id))
      .expect(200);
    const ids = res.body.items.map((c: { id: string }) => c.id);
    expect(ids).toContain(caseIdA);
  });

  it("B opère librement sur son propre dossier (création, modification, archivage, restauration)", async () => {
    const created = await request(app.getHttpServer())
      .post('/legal-cases')
      .set(auth(userB.id))
      .send({ description: OTHER_LONG_DESCRIPTION })
      .expect(201);
    caseIdB = created.body.id;

    await request(app.getHttpServer())
      .patch(`/legal-cases/${caseIdB}`)
      .set(auth(userB.id))
      .send({ title: 'Dossier B' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/legal-cases/${caseIdB}/archive`)
      .set(auth(userB.id))
      .expect(201);

    await request(app.getHttpServer())
      .post(`/legal-cases/${caseIdB}/restore`)
      .set(auth(userB.id))
      .expect(201);

    const res = await request(app.getHttpServer())
      .get(`/legal-cases/${caseIdB}`)
      .set(auth(userB.id))
      .expect(200);
    expect(res.body.title).toBe('Dossier B');
    expect(res.body.status).toBe('pending');
  });

  it('persists isolated analyses and action steps with race-safe scoped idempotency', async () => {
    const analysisService = app.get(LegalAnalysisService);
    const key = `phase3-${randomUUID()}`;
    const createForA = () => analysisService.creerAnalyseAvecIdempotence(
      userA.id, caseIdA, 'test-fixture-only', 'test-prompt', 'test-corpus', key,
    );

    const [first, repeat, ...concurrent] = await Promise.all([
      createForA(), createForA(), createForA(), createForA(), createForA(),
    ]);
    expect(first?.id).toBe(repeat?.id);
    expect(concurrent.every((analysis) => analysis?.id === first?.id)).toBe(true);

    const sameKeyOtherOwner = await analysisService.creerAnalyseAvecIdempotence(
      userB.id, caseIdB, 'test-fixture-only', 'test-prompt', 'test-corpus', key,
    );
    expect(sameKeyOtherOwner?.id).not.toBe(first?.id);
    expect(sameKeyOtherOwner).toMatchObject({ proprietaireId: userB.id, legalCaseId: caseIdB });

    const caseForA2 = await app.get(LegalCaseService).create(userA.id, {
      description: `${LONG_DESCRIPTION} Deuxieme dossier de test independant.`,
    });
    const sameOwnerOtherCase = await analysisService.creerAnalyseAvecIdempotence(
      userA.id, caseForA2.id, 'test-fixture-only', 'test-prompt', 'test-corpus', key,
    );
    expect(sameOwnerOtherCase?.id).not.toBe(first?.id);
    expect(await dataSource.getRepository(LegalAnalysis).count()).toBe(3);

    await expect(analysisService.creerAnalyseAvecIdempotence(
      userA.id, caseIdB, 'test-fixture-only', 'test-prompt', 'test-corpus', `other-${randomUUID()}`,
    )).rejects.toBeDefined();

    const step = await analysisService.creerEtapa({
      legalAnalysisId: first!.id,
      stepNumber: 1,
      description: '[TEST FIXTURE] Persisted action step',
    });
    expect(await analysisService.trouverEtapesParAnalysis(first!.id)).toHaveLength(1);
    const updated = await analysisService.mettreAJourEtape(step.id, { status: 'completed' });
    expect(updated).toMatchObject({ status: 'completed', legalAnalysisId: first!.id });
    await expect(dataSource.query(
      `UPDATE "legal_analysis" SET "status" = 'invented' WHERE "id" = $1`, [first!.id],
    )).rejects.toBeDefined();

    await expect(analysisService.creerEtapa({
      legalAnalysisId: first!.id,
      stepNumber: 1,
      description: '[TEST FIXTURE] Duplicate step number',
    })).rejects.toBeDefined();
  });

  afterAll(async () => {
    await dataSource.query(`DELETE FROM "user" WHERE "id" IN ($1, $2)`, [userA.id, userB.id]);
    await app.close();
  }, 120_000);
});
