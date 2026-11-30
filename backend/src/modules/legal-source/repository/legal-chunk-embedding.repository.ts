import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

export interface PersistChunkEmbedding {
  readonly chunkId: string;
  readonly embedding: readonly number[];
  readonly embeddingModel: string;
  readonly modelRevision: string;
  readonly normalizationMethod: 'l2';
  readonly preprocessingVersion: string;
  readonly chunkerVersion: string;
  readonly chunkChecksum: string;
}

export interface StoredChunkEmbedding extends PersistChunkEmbedding {
  readonly id: string;
  readonly embeddingDimension: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface RetrievedChunkEmbedding extends StoredChunkEmbedding {
  readonly embeddingDimension: 384;
}

@Injectable()
export class LegalChunkEmbeddingRepository {
  constructor(private readonly dataSource: DataSource) {}

  async getByChunk(
    chunkId: string,
    options: {
      readonly embeddingModel: string;
      readonly modelRevision: string;
      readonly preprocessingVersion: string;
      readonly chunkerVersion: string;
    },
  ): Promise<RetrievedChunkEmbedding | null> {
    const rows: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT id, chunk_id, embedding::text AS embedding,
              embedding_model, model_revision, embedding_dimension,
              normalization_method, preprocessing_version, chunker_version,
              chunk_checksum, created_at, updated_at
       FROM public.legal_chunk_embeddings
       WHERE chunk_id = $1 AND embedding_model = $2 AND model_revision = $3
         AND preprocessing_version = $4
         AND chunker_version = $5
       LIMIT 1`,
      [chunkId, options.embeddingModel, options.modelRevision, options.preprocessingVersion, options.chunkerVersion],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      id: String(row.id),
      chunkId: String(row.chunk_id),
      embedding: String(row.embedding).slice(1, -1).split(',').map(Number),
      embeddingModel: String(row.embedding_model),
      modelRevision: String(row.model_revision),
      embeddingDimension: Number(row.embedding_dimension) as 384,
      normalizationMethod: String(row.normalization_method) as 'l2',
      preprocessingVersion: String(row.preprocessing_version),
      chunkerVersion: String(row.chunker_version),
      chunkChecksum: String(row.chunk_checksum),
      createdAt: new Date(String(row.created_at)),
      updatedAt: new Date(String(row.updated_at)),
    };
  }

  async insert(record: PersistChunkEmbedding): Promise<'inserted' | 'already_exists'> {
    this.validateVector(record.embedding);
    const result: Array<{ id: string }> = await this.dataSource.query(
      `INSERT INTO public.legal_chunk_embeddings (
         chunk_id, embedding, embedding_model, model_revision,
         embedding_dimension, normalization_method, preprocessing_version,
         chunker_version, chunk_checksum
       ) VALUES ($1, $2::extensions.vector, $3, $4, 384, $5, $6, $7, $8)
       ON CONFLICT ON CONSTRAINT uq_legal_chunk_embeddings_config DO NOTHING
       RETURNING id`,
      [
        record.chunkId,
        `[${record.embedding.join(',')}]`,
        record.embeddingModel,
        record.modelRevision,
        record.normalizationMethod,
        record.preprocessingVersion,
        record.chunkerVersion,
        record.chunkChecksum,
      ],
    );
    return result.length > 0 ? 'inserted' : 'already_exists';
  }

  async search(
    queryVector: readonly number[],
    options: {
      readonly embeddingModel: string;
      readonly modelRevision: string;
      readonly preprocessingVersion: string;
      readonly chunkerVersion: string;
      readonly limit: number;
    },
  ): Promise<Array<{ chunkId: string; distance: number }>> {
    this.validateVector(queryVector);
    if (!Number.isInteger(options.limit) || options.limit < 1 || options.limit > 100) {
      throw new RangeError('Search limit must be an integer between 1 and 100');
    }
    return this.dataSource.query(
      `SELECT chunk_id AS "chunkId",
              embedding OPERATOR(extensions.<=>) $1::extensions.vector AS distance
       FROM public.legal_chunk_embeddings
       WHERE embedding_model = $2 AND model_revision = $3
         AND preprocessing_version = $4
         AND chunker_version = $5
       ORDER BY embedding OPERATOR(extensions.<=>) $1::extensions.vector
       LIMIT $6::integer`,
      [
        `[${queryVector.join(',')}]`,
        options.embeddingModel,
        options.modelRevision,
        options.preprocessingVersion,
        options.chunkerVersion,
        options.limit,
      ],
    );
  }

  private validateVector(vector: readonly number[]): void {
    if (vector.length !== 384 || vector.some((value) => !Number.isFinite(value))) {
      throw new RangeError('Embedding must contain exactly 384 finite numbers');
    }
    const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
    if (Math.abs(norm - 1) > 1e-3) {
      throw new RangeError('Embedding must be L2-normalized');
    }
  }
}
