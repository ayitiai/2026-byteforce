import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { DataSource } from 'typeorm';
import { AuthGuard } from '../src/common/guard/auth.guard';
import { LegalCaseRepository } from '../src/modules/legal-case/repository/legal-case.repository';
import { LegalCaseService } from '../src/modules/legal-case/legal-case.service';
import { LegalAnalysisService } from '../src/modules/legal-analysis/legal-analysis.service';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('initializes the complete AppModule dependency graph against PostgreSQL', () => {
    expect(app.get(DataSource).isInitialized).toBe(true);
    expect(app.get(AuthGuard)).toBeInstanceOf(AuthGuard);
    expect(app.get(LegalCaseRepository)).toBeInstanceOf(LegalCaseRepository);
    expect(app.get(LegalCaseService)).toBeInstanceOf(LegalCaseService);
    expect(app.get(LegalAnalysisService)).toBeInstanceOf(LegalAnalysisService);
  });

  it('does not expose the former database diagnostic endpoint', () => {
    return request(app.getHttpServer()).get('/db-check').expect(404);
  });

  afterEach(async () => {
    await app?.close();
  });
});
