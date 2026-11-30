import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LegalSourceModule } from '../legal-source/legal-source.module';
import { LegalSourceChunk } from '../legal-source/entities/legal-source-chunk.entity';
import { LegalSource } from '../legal-source/entities/legal-source.entity';
import { AuthModule } from '../auth/auth.module';
import { PublicApiController } from './public-api.controller';
import { PublicApiService } from './public-api.service';
import { AI_ENGINE_CLIENT } from './ai-engine/ai-answer.contract';
import { createAIEngineClient } from './ai-engine/ai-engine-client.factory';

@Module({
  imports: [AuthModule, LegalSourceModule, TypeOrmModule.forFeature([LegalSource, LegalSourceChunk])],
  controllers: [PublicApiController],
  providers: [
    PublicApiService,
    {
      provide: AI_ENGINE_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        return createAIEngineClient({
          baseUrl: config.get<string>('configuration.aiEngine.baseUrl'),
          serviceToken: config.get<string>('configuration.aiEngine.serviceToken'),
          allowedHosts: config.get<string>('configuration.aiEngine.allowedHosts', '').split(',').map((host) => host.trim()).filter(Boolean),
          allowedPorts: config.get<string>('configuration.aiEngine.allowedPorts', process.env.NODE_ENV === 'production' ? '443' : '443,8443,3000,8000').split(',').map(Number),
          production: process.env.NODE_ENV === 'production',
          allowLocalhost: config.get<boolean>('configuration.aiEngine.allowLocalhost', false),
          answerTimeoutMs: Number(config.get<string | number>('configuration.aiEngine.answerTimeoutMs', 15_000)),
          analysisTimeoutMs: Number(config.get<string | number>('configuration.aiEngine.analysisTimeoutMs', 30_000)),
        });
      },
    },
  ],
  exports: [PublicApiService],
})
export class PublicApiModule {}
