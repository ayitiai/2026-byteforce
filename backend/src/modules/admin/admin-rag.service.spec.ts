import { ServiceUnavailableException } from '@nestjs/common';
import { AdminRagService } from './admin-rag.service';

function setup(adminRag?: jest.Mock) {
  const auditLogs = { insert: jest.fn(async () => undefined) };
  const service = new AdminRagService({ adminRag } as never, auditLogs as never);
  return { service, auditLogs };
}

describe('AdminRagService', () => {
  it('maps installed LLMs, the embedding and transcription models, marking the active LLM', async () => {
    const adminRag = jest.fn(async () => ({
      active_llm: 'qwen2.5:3b',
      llms: [
        { name: 'qwen2.5:3b', parameter_size: '3.1B', quantization: 'Q4_K_M', loaded: true, size_bytes: 10 },
        { name: 'qwen2.5:1.5b', parameter_size: '1.5B', quantization: 'Q4_K_M', loaded: false },
      ],
      embedding: { model_id: 'intfloat/multilingual-e5-small', revision: 'fd1525a9fd15316a2d503bf26ab031a61d056e98' },
      transcription: { model: 'faster-whisper-small' },
    }));
    const { service, auditLogs } = setup(adminRag);
    const result = await service.listModels('admin-1');
    expect(adminRag).toHaveBeenCalledWith('GET', 'models', undefined);
    expect(result.items.map((item) => [item.id, item.task, item.status])).toEqual([
      ['llm:qwen2.5:3b', 'rag', 'active'],
      ['llm:qwen2.5:1.5b', 'rag', 'configured'],
      ['embedding', 'embeddings', 'active'],
      ['transcription', 'transcription', 'active'],
    ]);
    expect(result.items[0].activeVersion).toBe('3.1B · Q4_K_M');
    expect(auditLogs.insert).toHaveBeenCalledWith({ actorId: 'admin-1', action: 'models.list', resourceType: 'models', resourceId: null });
  });

  it('sends only the changed settings in the engine format and audits which fields changed', async () => {
    const adminRag = jest.fn(async () => ({
      llm_model: 'qwen2.5:1.5b', temperature: 0.2, top_k: 4, passage_chars: 600, first_passage_chars: 1200, abstain_without_sources: true,
    }));
    const { service, auditLogs } = setup(adminRag);
    const result = await service.updateSettings('admin-1', { llmModel: 'qwen2.5:1.5b', temperature: 0.2 });
    expect(adminRag).toHaveBeenCalledWith('PATCH', 'settings', { llm_model: 'qwen2.5:1.5b', temperature: 0.2 });
    expect(result).toEqual({
      llmModel: 'qwen2.5:1.5b', temperature: 0.2, topK: 4, passageChars: 600, firstPassageChars: 1200, citationGrounding: true,
      abstainWithoutSources: true,
    });
    expect(auditLogs.insert).toHaveBeenCalledWith({
      actorId: 'admin-1', action: 'settings.ai.update', resourceType: 'settings', resourceId: 'llm_model,temperature',
    });
  });

  it('maps benchmark jobs with their real metrics, never inventing missing ones', async () => {
    const adminRag = jest.fn(async () => ({ items: [{
      id: 'j1', name: 'Base', kind: 'retrieval', model: 'retrieval only (no LLM)', status: 'running', settings: {},
      progress: { done: 3, total: 10 }, metrics: null, cases: [], error: null, started_at: '2026-12-01T00:00:00Z', finished_at: null,
    }] }));
    const { service } = setup(adminRag);
    const { items } = await service.listEvaluations('admin-1');
    expect(items[0]).toMatchObject({
      id: 'j1', status: 'running', progress: { done: 3, total: 10 }, sourceRecall: null, citationPrecision: null, abstention: null,
    });
  });

  it('fails with 503 and performs nothing when the engine has no admin interface', async () => {
    const { service, auditLogs } = setup(undefined);
    await expect(service.getSettings('admin-1')).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(auditLogs.insert).not.toHaveBeenCalled();
  });
});
