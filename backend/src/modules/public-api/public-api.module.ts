import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LegalSourceModule } from '../legal-source/legal-source.module';
import { LegalSourceChunk } from '../legal-source/entities/legal-source-chunk.entity';
import { LegalSource } from '../legal-source/entities/legal-source.entity';
import { AuthModule } from '../auth/auth.module';
import { PublicApiController } from './public-api.controller';
import { PUBLIC_API_DEMO_MODE, PUBLIC_API_STREAMING, PublicApiService } from './public-api.service';
import { AI_ENGINE_CLIENT } from './ai-engine/ai-answer.contract';
import { createAIEngineClient } from './ai-engine/ai-engine-client.factory';
import { LAMBBI_CLIENT, LambbiClient } from './voice/lambbi.client';
import { OPENAI_SPEECH_CLIENT, OpenAISpeechClient } from './voice/openai-speech.client';
import { CLAUDE_POSTPROCESSOR, ClaudePostProcessor, type ClaudeEffort, type ClaudeFeature } from './claude/claude-postprocessor';

@Module({
  imports: [AuthModule, LegalSourceModule, TypeOrmModule.forFeature([LegalSource, LegalSourceChunk])],
  controllers: [PublicApiController],
  providers: [
    PublicApiService,
    {
      provide: PUBLIC_API_DEMO_MODE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => config.get<boolean>('configuration.aiEngine.demoMode', false) === true,
    },
    {
      provide: LAMBBI_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => new LambbiClient({
        apiKey: config.get<string>('configuration.lambbi.apiKey') || undefined,
        baseUrl: config.get<string>('configuration.lambbi.baseUrl', 'https://www.lambbi.xyz'),
        ttsModel: config.get<string>('configuration.lambbi.ttsModel', 'v3'),
        ttsVoice: config.get<string>('configuration.lambbi.ttsVoice', 'female1'),
        asrEnabled: config.get<boolean>('configuration.lambbi.asrEnabled', true) === true,
        timeoutMs: Number(config.get<string | number>('configuration.lambbi.timeoutMs', 120_000)),
      }),
    },
    {
      provide: OPENAI_SPEECH_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => new OpenAISpeechClient({
        apiKey: config.get<string>('configuration.openaiVoice.apiKey') || undefined,
        enabled: config.get<boolean>('configuration.openaiVoice.enabled', true) === true,
        ttsModel: config.get<string>('configuration.openaiVoice.ttsModel', 'gpt-4o-mini-tts'),
        ttsVoice: config.get<string>('configuration.openaiVoice.ttsVoice', 'coral'),
        sttModel: config.get<string>('configuration.openaiVoice.sttModel', 'gpt-4o-mini-transcribe'),
        timeoutMs: Number(config.get<string | number>('configuration.openaiVoice.timeoutMs', 60_000)),
      }),
    },
    {
      provide: CLAUDE_POSTPROCESSOR,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const efforts: ClaudeEffort[] = ['low', 'medium', 'high', 'xhigh', 'max'];
        const effort = (key: string, fallback: ClaudeEffort): ClaudeEffort => {
          const value = config.get<string>(key, fallback) as ClaudeEffort;
          return efforts.includes(value) ? value : fallback;
        };
        const features = config.get<string>('configuration.claude.features', 'translate,voice,regenerate')
          .split(',').map((feature) => feature.trim())
          .filter((feature): feature is ClaudeFeature => ['translate', 'voice', 'regenerate'].includes(feature));
        return new ClaudePostProcessor({
          apiKey: config.get<string>('configuration.claude.apiKey') || undefined,
          model: config.get<string>('configuration.claude.model', 'claude-sonnet-5-5'),
          analysisModel: config.get<string>('configuration.claude.analysisModel', 'claude-opus-5-5'),
          effort: effort('configuration.claude.effort', 'low'),
          analysisEffort: effort('configuration.claude.analysisEffort', 'medium'),
          timeoutMs: Number(config.get<string | number>('configuration.claude.timeoutMs', 20_000)),
          analysisTimeoutMs: Number(config.get<string | number>('configuration.claude.analysisTimeoutMs', 45_000)),
          maxRetries: Number(config.get<string | number>('configuration.claude.maxRetries', 1)),
          features,
        });
      },
    },
    {
      provide: PUBLIC_API_STREAMING,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        enabled: config.get<boolean>('configuration.aiEngine.streamingEnabled', false) === true,
        timeoutMs: Number(config.get<string | number>('configuration.aiEngine.answerTimeoutMs', 15_000)),
      }),
    },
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
          demoMode: config.get<boolean>('configuration.aiEngine.demoMode', false) === true,
        });
      },
    },
  ],
  exports: [PublicApiService, AI_ENGINE_CLIENT],
})
export class PublicApiModule {}
