import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

describe('Rate limiting global (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  }, 120_000);

  it('renvoie 429 au-delà de la limite globale de 100 req/min', async () => {
    const server = request(app.getHttpServer());
    let underLimit = 0;
    for (let i = 0; i < 100; i++) {
      const res = await server.get('/');
      if (res.status === 200) {
        underLimit++;
      }
    }
    expect(underLimit).toBe(100);

    const blocked = await server.get('/');
    expect(blocked.status).toBe(429);
  }, 120_000);

  afterAll(async () => {
    await app?.close();
  }, 120_000);
});
