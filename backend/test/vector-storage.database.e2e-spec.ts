import { randomUUID } from 'node:crypto';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { Client } from 'pg';
import { DataSource } from 'typeorm';
import { AppDataSource } from '../src/database/data-source';
import { LegalChunkEmbeddingRepository } from '../src/modules/legal-source/repository/legal-chunk-embedding.repository';

describe('pgvector persistence (isolated PostgreSQL e2e)', () => {
  let dataSource: DataSource;
  let repository: LegalChunkEmbeddingRepository;
  const sourceId = randomUUID();
  const chunkId = randomUUID();
  const secondChunkId = randomUUID();
  const realFixtureIds = [randomUUID(), randomUUID(), randomUUID()];
  const realSentences = [
    'Yon rezo òdinatè voye done ant de aparèy atravè yon koneksyon lokal.',
    'Un réseau informatique transmet des données entre deux appareils sur une connexion locale.',
    'A computer network sends data between two devices over a local connection.',
  ];
  const checksum = 'a'.repeat(64);
  const model = 'intfloat/multilingual-e5-small';
  const revision = 'fd1525a9fd15316a2d503bf26ab031a61d056e98';
  const preprocessingVersion = 'test-preprocess-v1';
  const chunkerVersion = 'test-chunker-v1';

  const vector = (index: number): number[] => {
    const values = Array.from({ length: 384 }, () => 0);
    values[index] = 1;
    return values;
  };
  const record = (id: string, values = vector(0), modelRevision = revision) => ({
    chunkId: id,
    embedding: values,
    embeddingModel: model,
    modelRevision,
    normalizationMethod: 'l2' as const,
    preprocessingVersion,
    chunkerVersion,
    chunkChecksum: checksum,
  });

  beforeAll(async () => {
    dataSource = AppDataSource;
    await dataSource.initialize();
    repository = new LegalChunkEmbeddingRepository(dataSource);
    await dataSource.query(
      `INSERT INTO public.legal_source
         (id, title, "sourceType", domain, jurisdiction, language, "verificationStatus")
       VALUES ($1, '[TEST FIXTURE] technical vector source', 'law', 'civil_law', 'HT', 'fr', 'pending')`,
      [sourceId],
    );
    await dataSource.query(
      `INSERT INTO public.legal_source_chunk
         (id, "source-id", reference, content, "chunkIndex", language)
       VALUES ($1, $3, 'test-1', 'Synthetic technical fixture: a local database stores vectors.', 1, 'en'),
              ($2, $3, 'test-2', 'Synthetic technical fixture: PostgreSQL orders cosine distance.', 2, 'en')`,
      [chunkId, secondChunkId, sourceId],
    );
    for (let index = 0; index < realFixtureIds.length; index += 1) {
      await dataSource.query(
        `INSERT INTO public.legal_source_chunk
           (id, "source-id", reference, content, "chunkIndex", language)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [realFixtureIds[index], sourceId, `e5-${index}`, realSentences[index], index + 10, index === 0 ? 'ht' : index === 1 ? 'fr' : 'en'],
      );
    }
  }, 30_000);

  afterAll(async () => {
    if (!dataSource?.isInitialized) return;
    await dataSource.query('DELETE FROM public.legal_chunk_embeddings WHERE chunk_id = ANY($1::uuid[])', [[chunkId, secondChunkId, ...realFixtureIds]]);
    await dataSource.query('DELETE FROM public.legal_source WHERE id = $1', [sourceId]);
    await dataSource.destroy();
  });

  it('has pgvector installed in extensions and a 384-dimension column', async () => {
    const extension = await dataSource.query(
      `SELECT n.nspname AS schema_name, e.extversion
       FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
       WHERE e.extname = 'vector'`,
    );
    expect(extension).toHaveLength(1);
    expect(extension[0].schema_name).toBe('extensions');
    expect(extension[0].extversion).toBeTruthy();
    const column = await dataSource.query(
      `SELECT format_type(a.atttypid, a.atttypmod) AS type
       FROM pg_attribute a WHERE a.attrelid = 'public.legal_chunk_embeddings'::regclass
         AND a.attname = 'embedding' AND NOT a.attisdropped`,
    );
    expect(column[0].type).toBe('extensions.vector(384)');
  });

  it('inserts, deduplicates, separates model revisions, and verifies metadata', async () => {
    expect(await repository.insert(record(chunkId))).toBe('inserted');
    expect(await repository.insert(record(chunkId))).toBe('already_exists');
    expect(await repository.insert(record(chunkId, vector(0), `${revision}-other`))).toBe('inserted');
    const stored = await repository.getByChunk(chunkId, {
      embeddingModel: model,
      modelRevision: revision,
      preprocessingVersion,
      chunkerVersion,
    });
    expect(stored?.embedding).toHaveLength(384);
    expect(stored?.embeddingModel).toBe(model);
    expect(stored?.modelRevision).toBe(revision);
    expect(stored?.normalizationMethod).toBe('l2');
    expect(stored?.chunkChecksum).toBe(checksum);
    expect(stored?.embedding[0]).toBe(1);
  });

  it('rejects malformed vectors and missing source chunks', async () => {
    await expect(repository.insert(record(chunkId, vector(0).slice(1)))).rejects.toThrow(/384 finite/);
    const invalidNumber = vector(0);
    invalidNumber[0] = Number.NaN;
    await expect(repository.insert(record(chunkId, invalidNumber))).rejects.toThrow(/384 finite/);
    await expect(repository.insert(record(chunkId, vector(0).map(() => 0.5)))).rejects.toThrow(/L2-normalized/);
    await expect(dataSource.query(`SELECT '[1,2,3]'::extensions.vector(384)`)).rejects.toThrow();
    await expect(dataSource.query(`SELECT '[NaN]'::extensions.vector`)).rejects.toThrow();
    await expect(repository.insert(record(randomUUID()))).rejects.toThrow();
  });

  it('returns exact cosine-distance ordering and persists across a separate connection', async () => {
    await repository.insert(record(chunkId, vector(0)));
    await repository.insert({ ...record(secondChunkId, vector(1)), chunkChecksum: 'b'.repeat(64) });
    const matches = await repository.search(vector(0), {
      embeddingModel: model,
      modelRevision: revision,
      preprocessingVersion,
      chunkerVersion,
      limit: 2,
    });
    expect(matches[0].chunkId).toBe(chunkId);
    expect(Number(matches[0].distance)).toBeCloseTo(0);
    expect(matches[1].chunkId).toBe(secondChunkId);
    const secondConnection = new Client({ connectionString: process.env.TEST_DATABASE_URL });
    await secondConnection.connect();
    try {
      const persisted = await secondConnection.query(
        `SELECT embedding::text AS embedding, model_revision FROM public.legal_chunk_embeddings
         WHERE chunk_id = $1 AND model_revision = $2`,
        [chunkId, revision],
      );
      expect(persisted.rows).toHaveLength(1);
      expect(persisted.rows[0].embedding.split(',')).toHaveLength(384);
      expect(persisted.rows[0].model_revision).toBe(revision);
    } finally {
      await secondConnection.end();
    }
  });

  const realModelSuite = process.env.AI_ENGINE_RUN_REAL_MODEL_TESTS === 'true' ? describe : describe.skip;
  realModelSuite('cached multilingual E5 persistence', () => {
    it('persists Haitian Creole, French, and English embeddings and retrieves them on another connection', async () => {
      const aiEngineRoot = resolve(process.cwd(), '..', 'ai-engine');
      const python = process.env.AI_ENGINE_PYTHON
        || join(aiEngineRoot, '.venv', 'Scripts', 'python.exe');
      const encoderScript = [
        'import json, os',
        'from pathlib import Path',
        'from app.embedding.multilingual_e5_small import APPROVED_MODEL_REVISION, MODEL_ID, MultilingualE5SmallProvider',
        'provider = MultilingualE5SmallProvider.from_local_cache(model_id=MODEL_ID, model_revision=APPROVED_MODEL_REVISION, cache_dir=Path(os.environ["AI_ENGINE_EMBEDDING_CACHE_DIR"]))',
        `sentences = ${JSON.stringify(realSentences)}`,
        'print(json.dumps({"documents": provider.embed_documents(sentences), "query": provider.embed_query(sentences[1]), "revision": provider.model_revision, "model": provider.model_id}))',
      ].join('\n');
      const encoded = spawnSync(python, ['-c', encoderScript], {
        cwd: aiEngineRoot,
        encoding: 'utf8',
        env: { ...process.env, HF_HUB_OFFLINE: '1', TRANSFORMERS_OFFLINE: '1' },
        maxBuffer: 1024 * 1024,
      });
      if (encoded.status !== 0) {
        throw new Error(`Pinned local E5 encoding failed: ${(encoded.stderr || encoded.error?.message || 'unknown error').trim()}`);
      }
      const result = JSON.parse(encoded.stdout.trim()) as {
        model: string;
        revision: string;
        documents: number[][];
        query: number[];
      };
      expect(result.model).toBe(model);
      expect(result.revision).toBe(revision);
      expect(result.documents).toHaveLength(3);
      for (let index = 0; index < result.documents.length; index += 1) {
        const values = result.documents[index];
        expect(values).toHaveLength(384);
        expect(values.every(Number.isFinite)).toBe(true);
        const chunkChecksum = createHash('sha256').update(realSentences[index]).digest('hex');
        expect(await repository.insert({
          ...record(realFixtureIds[index], values),
          chunkChecksum,
          preprocessingVersion: 'e5-prefix-normalize-v1',
          chunkerVersion: 'technical-fixture-v1',
        })).toBe('inserted');
      }
      const matchingIndex = 1;
      const stored = await repository.getByChunk(realFixtureIds[matchingIndex], {
        embeddingModel: model,
        modelRevision: revision,
        preprocessingVersion: 'e5-prefix-normalize-v1',
        chunkerVersion: 'technical-fixture-v1',
      });
      expect(stored?.embedding).toHaveLength(384);
      expect(stored?.chunkChecksum).toBe(createHash('sha256').update(realSentences[matchingIndex]).digest('hex'));
      const matches = await repository.search(result.query, {
        embeddingModel: model,
        modelRevision: revision,
        preprocessingVersion: 'e5-prefix-normalize-v1',
        chunkerVersion: 'technical-fixture-v1',
        limit: 3,
      });
      expect(matches[0].chunkId).toBe(realFixtureIds[matchingIndex]);

      const secondConnection = new Client({ connectionString: process.env.TEST_DATABASE_URL });
      await secondConnection.connect();
      try {
        const persisted = await secondConnection.query(
          `SELECT embedding::text AS embedding, embedding_model, model_revision,
                  embedding_dimension, normalization_method, preprocessing_version,
                  chunker_version, chunk_checksum
           FROM public.legal_chunk_embeddings WHERE chunk_id = $1`,
          [realFixtureIds[matchingIndex]],
        );
        expect(persisted.rows).toHaveLength(1);
        expect(persisted.rows[0].embedding.split(',')).toHaveLength(384);
        expect(persisted.rows[0]).toMatchObject({
          embedding_model: model,
          model_revision: revision,
          embedding_dimension: 384,
          normalization_method: 'l2',
          preprocessing_version: 'e5-prefix-normalize-v1',
          chunker_version: 'technical-fixture-v1',
          chunk_checksum: createHash('sha256').update(realSentences[matchingIndex]).digest('hex'),
        });
      } finally {
        await secondConnection.end();
      }
    }, 180_000);
  });
});
