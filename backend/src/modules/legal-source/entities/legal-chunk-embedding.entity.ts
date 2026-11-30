import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { LegalSourceChunk } from './legal-source-chunk.entity';

@Entity({ name: 'legal_chunk_embeddings', schema: 'public' })
@Unique('uq_legal_chunk_embeddings_config', [
  'chunkId',
  'embeddingModel',
  'modelRevision',
  'preprocessingVersion',
  'chunkerVersion',
  'chunkChecksum',
])
@Index('idx_legal_chunk_embeddings_chunk_model', [
  'chunkId',
  'embeddingModel',
  'modelRevision',
])
@Check('chk_legal_chunk_embeddings_dimension', '"embeddingDimension" = 384')
@Check(
  'chk_legal_chunk_embeddings_normalization',
  '"normalizationMethod" = \'l2\'',
)
@Check(
  'chk_legal_chunk_embeddings_checksum',
  '"chunkChecksum" ~ \'^[0-9a-f]{64}$\'',
)
export class LegalChunkEmbedding {
  @PrimaryColumn({
    type: 'uuid',
    default: () => 'gen_random_uuid()',
    primaryKeyConstraintName: 'pk_legal_chunk_embeddings',
  })
  id: string;

  @Column({ name: 'chunk_id', type: 'uuid' })
  chunkId: string;

  @ManyToOne(() => LegalSourceChunk, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'chunk_id', foreignKeyConstraintName: 'fk_legal_chunk_embeddings_chunk' })
  chunk: LegalSourceChunk;

  @Column({ type: 'vector', length: 384 })
  embedding: number[];

  @Column({ name: 'embedding_model', type: 'varchar', length: 200 })
  embeddingModel: string;

  @Column({ name: 'model_revision', type: 'varchar', length: 100 })
  modelRevision: string;

  @Column({ name: 'embedding_dimension', type: 'integer', default: 384 })
  embeddingDimension: number;

  @Column({ name: 'normalization_method', type: 'varchar', length: 20 })
  normalizationMethod: string;

  @Column({ name: 'preprocessing_version', type: 'varchar', length: 100 })
  preprocessingVersion: string;

  @Column({ name: 'chunker_version', type: 'varchar', length: 100 })
  chunkerVersion: string;

  @Column({ name: 'chunk_checksum', type: 'varchar', length: 64 })
  chunkChecksum: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
