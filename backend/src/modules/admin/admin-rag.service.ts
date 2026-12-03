import { Inject, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AI_ENGINE_CLIENT, type AIEngineClient, type AdminRagPath } from '../public-api/ai-engine/ai-answer.contract';
import { AdminAuditLog } from './entities/admin-audit-log.entity';
import type { RetrievalTestDto, StartEvaluationDto, UpdateAiSettingsDto } from './dto/admin-rag.dto';

interface EngineModels {
  active_llm: string;
  llms: Array<{ name: string; size_bytes?: number; parameter_size?: string; quantization?: string; family?: string; loaded: boolean }>;
  embedding: { model_id: string; revision: string };
  transcription: { model: string } | null;
}

interface EngineSettings {
  llm_model: string;
  temperature: number;
  top_k: number;
  passage_chars: number;
  first_passage_chars: number;
  citation_grounding?: boolean;
  abstain_without_sources: boolean;
}

interface EngineEvaluation {
  id: string;
  name: string;
  kind: string;
  model: string;
  status: string;
  settings: Record<string, unknown>;
  progress: { done: number; total: number };
  metrics: Record<string, number | null> | null;
  cases: unknown[];
  error: string | null;
  started_at: string;
  finished_at: string | null;
}

export interface AdminModelItem {
  id: string;
  name: string;
  task: 'rag' | 'embeddings' | 'transcription';
  activeVersion: string;
  status: 'active' | 'configured';
  loaded?: boolean;
  sizeBytes?: number;
}

/**
 * Admin operations on the RAG pipeline, delegated to the private AI Engine.
 * Every operation is real and audited; nothing is simulated when the engine
 * is unavailable (the request fails with 503).
 */
@Injectable()
export class AdminRagService {
  private readonly logger = new Logger(AdminRagService.name);

  constructor(
    @Inject(AI_ENGINE_CLIENT) private readonly engine: AIEngineClient,
    @InjectRepository(AdminAuditLog) private readonly auditLogs: Repository<AdminAuditLog>,
  ) {}

  async listModels(actorId: string) {
    const models = await this.call<EngineModels>('GET', 'models');
    const items: AdminModelItem[] = [
      ...models.llms.map((llm) => ({
        id: `llm:${llm.name}`,
        name: llm.name,
        task: 'rag' as const,
        activeVersion: [llm.parameter_size, llm.quantization].filter(Boolean).join(' · '),
        status: llm.name === models.active_llm ? 'active' as const : 'configured' as const,
        loaded: llm.loaded,
        sizeBytes: llm.size_bytes,
      })),
      {
        id: 'embedding',
        name: models.embedding.model_id,
        task: 'embeddings',
        activeVersion: models.embedding.revision.slice(0, 12),
        status: 'active',
      },
      ...(models.transcription
        ? [{ id: 'transcription', name: models.transcription.model, task: 'transcription' as const, activeVersion: 'local', status: 'active' as const }]
        : []),
    ];
    await this.audit(actorId, 'models.list', 'models');
    return { items, total: items.length, page: 1, pageSize: items.length };
  }

  async getModel(actorId: string, id: string) {
    const { items } = await this.listModels(actorId);
    const model = items.find((item) => item.id === id);
    if (!model) throw new NotFoundException('Modèle introuvable.');
    return model;
  }

  async getSettings(actorId: string) {
    const settings = await this.call<EngineSettings>('GET', 'settings');
    await this.audit(actorId, 'settings.ai.read', 'settings');
    return this.toSettings(settings);
  }

  async updateSettings(actorId: string, dto: UpdateAiSettingsDto) {
    const body = Object.fromEntries(Object.entries({
      llm_model: dto.llmModel,
      temperature: dto.temperature,
      top_k: dto.topK,
      passage_chars: dto.passageChars,
      first_passage_chars: dto.firstPassageChars,
      citation_grounding: dto.citationGrounding,
    }).filter(([, value]) => value !== undefined));
    const settings = await this.call<EngineSettings>('PATCH', 'settings', body);
    await this.audit(actorId, 'settings.ai.update', 'settings', Object.keys(body).sort().join(','));
    this.logger.log(JSON.stringify({ event: 'admin.settings.ai.update', actorId, changes: body, occurredAt: new Date().toISOString() }));
    return this.toSettings(settings);
  }

  async retrievalTest(actorId: string, dto: RetrievalTestDto) {
    const result = await this.call<{ corpus_inferred: boolean; passages: unknown[] }>('POST', 'retrieval-test', {
      query: dto.query,
      corpus: dto.corpus ?? 'GLOBAL_MULTI_CORPUS_RAG',
      top_k: dto.topK ?? 4,
    });
    await this.audit(actorId, 'retrieval.test', 'retrieval');
    return { corpusInferred: result.corpus_inferred, passages: result.passages };
  }

  async listEvaluations(actorId: string) {
    const { items } = await this.call<{ items: EngineEvaluation[] }>('GET', 'evaluations');
    await this.audit(actorId, 'evaluations.list', 'evaluations');
    const mapped = items.map((job) => this.toEvaluation(job));
    return { items: mapped, total: mapped.length, page: 1, pageSize: Math.max(mapped.length, 1) };
  }

  async startEvaluation(actorId: string, dto: StartEvaluationDto) {
    const job = await this.call<EngineEvaluation>('POST', 'evaluations', { name: dto.name, kind: dto.kind });
    await this.audit(actorId, 'evaluations.start', 'evaluations', job.id);
    return this.toEvaluation(job);
  }

  private toSettings(settings: EngineSettings) {
    return {
      llmModel: settings.llm_model,
      temperature: settings.temperature,
      topK: settings.top_k,
      passageChars: settings.passage_chars,
      firstPassageChars: settings.first_passage_chars,
      citationGrounding: settings.citation_grounding ?? true,
      abstainWithoutSources: settings.abstain_without_sources,
    };
  }

  private toEvaluation(job: EngineEvaluation) {
    const metrics = job.metrics ?? {};
    return {
      id: job.id,
      name: job.name,
      kind: job.kind,
      model: job.model,
      status: job.status,
      progress: job.progress,
      sourceRecall: metrics.source_recall ?? null,
      mrr: metrics.mrr ?? null,
      citationPrecision: metrics.citation_precision ?? null,
      abstention: metrics.abstention ?? null,
      avgLatencySeconds: metrics.avg_latency_s ?? null,
      errors: metrics.errors ?? null,
      settings: job.settings,
      cases: job.cases,
      error: job.error,
      startedAt: job.started_at,
      finishedAt: job.finished_at,
    };
  }

  private async call<T>(method: 'GET' | 'POST' | 'PATCH', path: AdminRagPath, body?: unknown): Promise<T> {
    if (!this.engine.adminRag) {
      throw new ServiceUnavailableException({
        code: 'ai_engine_unavailable',
        message: 'Le moteur IA n’est pas configuré. Aucune opération n’a été effectuée.',
      });
    }
    return this.engine.adminRag<T>(method, path, body);
  }

  private async audit(actorId: string, action: string, resourceType: string, resourceId: string | null = null): Promise<void> {
    await this.auditLogs.insert({ actorId, action, resourceType, resourceId });
  }
}
