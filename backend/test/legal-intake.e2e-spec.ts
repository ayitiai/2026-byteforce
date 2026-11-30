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
import type { AuthenticatedUser } from '../src/modules/auth/interface/authenticated.interface';

const LONG_DESCRIPTION =
  'Mon employeur me laisse avec un salaire impaye depuis trois mois malgre mon contrat de travail signe.';
const OTHER_LONG_DESCRIPTION =
  'Deuxieme description suffisamment longue pour la validation de la confirmation de dossier.';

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

describe('Legal intake et confirmation (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  const user = { id: randomUUID(), email: `e2e-intake-${Date.now()}@test.local` };
  const auth = (): Record<string, string> => ({ 'x-test-user-id': user.id });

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
       VALUES ($1, $2, 'e2e-placeholder', 'user')`,
      [user.id, user.email],
    );
  }, 120_000);

  it("refuse un accès anonyme à l'intake", () => {
    return request(app.getHttpServer())
      .post('/legal-cases/intake')
      .send({ description: LONG_DESCRIPTION })
      .expect(401);
  });

  it('renvoie une indisponibilité explicite sans simuler de suggestions', async () => {
    const res = await request(app.getHttpServer())
      .post('/legal-cases/intake')
      .set(auth())
      .send({ description: LONG_DESCRIPTION })
      .expect(503);
    expect(res.body).toMatchObject({ code: 'ai_engine_unavailable' });
  });

  it('rejette une description trop courte (400)', () => {
    return request(app.getHttpServer())
      .post('/legal-cases/intake')
      .set(auth())
      .send({ description: 'trop court' })
      .expect(400);
  });

  it('crée le dossier en distinguant proposition IA et valeurs confirmées (US-003)', async () => {
    const res = await request(app.getHttpServer())
      .post('/legal-cases')
      .set(auth())
      .send({
        description: OTHER_LONG_DESCRIPTION,
        title: 'Titre confirmé par le client',
        category: 'labor_law',
        intake: {
          suggestedCategory: 'family_law',
          promptVersion: 'intake-v1',
          confidence: 0.85,
        },
      })
      .expect(201);

    expect(res.body.category).toBe('labor_law');
    expect(res.body.suggestedCategory).toBe('family_law');
    expect(res.body.intakePromptVersion).toBe('intake-v1');
  });

  it('rejette les métadonnées intake sur PATCH (suggestion non modifiable, Sprint 2)', async () => {
    const created = await request(app.getHttpServer())
      .post('/legal-cases')
      .set(auth())
      .send({ description: OTHER_LONG_DESCRIPTION })
      .expect(201);
    const caseId = created.body.id;

    await request(app.getHttpServer())
      .patch(`/legal-cases/${caseId}`)
      .set(auth())
      .send({ intake: { suggestedCategory: 'other', promptVersion: 'intake-v1' } })
      .expect(400);
  });

  afterAll(async () => {
    await dataSource.query(`DELETE FROM "user" WHERE "id" = $1`, [user.id]);
    await app.close();
  }, 120_000);
});
