import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from './modules/users/users.module';
import { AuthModule } from './modules/auth/auth.module';
import { LegalCaseModule } from './modules/legal-case/legal-case.module';
import { LegalSourceModule } from './modules/legal-source/legal-source.module';
import { LegalAnalysisModule } from './modules/legal-analysis/legal-analysis.module';
import { PublicApiModule } from './modules/public-api/public-api.module';
import configuration from './config/configuration';
import { postgresConnectionOptions } from './database/postgres-connection';
import { AdminModule } from './modules/admin/admin.module';
export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: process.env.NODE_ENV === 'test' ? '.env.test' : '.env',
      load: [configuration]
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (_configService: ConfigService) => ({
        type: 'postgres',
        ...postgresConnectionOptions(),
        autoLoadEntities: true,
        synchronize: false,
      })
    }),
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      // External telemetry is opt-in until the provider's payload and retention controls are reviewed.
      enabled: process.env.NODE_ENV !== 'test' && process.env.OBSERVE_ENABLED === 'true',
      appKey: process.env.OBSERVE_APP_KEY,
      appSecret: process.env.OBSERVE_APP_SECRET,
      serviceId: 'predict',
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    UsersModule,
    AuthModule,
    LegalCaseModule,
    LegalSourceModule,
    LegalAnalysisModule,
    PublicApiModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule { }
