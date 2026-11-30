import { Test } from '@nestjs/testing';
import { APP_GUARD } from '@nestjs/core';
import { INestApplication } from '@nestjs/common';
import { Controller, Get } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { App } from 'supertest/types';

@Controller('ping')
class PingController {
  @Get()
  ping(): string {
    return 'pong';
  }
}

describe('ThrottlerGuard wiring (unit)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 2 }])],
      controllers: [PingController],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  it('laisse passer les requêtes sous la limite puis renvoie 429', async () => {
    const server = request(app.getHttpServer());
    await server.get('/ping').expect(200);
    await server.get('/ping').expect(200);
    const res = await server.get('/ping').expect(429);
    expect(res.headers['retry-after']).toBeDefined();
  });

  afterAll(async () => {
    await app.close();
  });
});
