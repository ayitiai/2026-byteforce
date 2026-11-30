import { MigrationInterface, QueryRunner } from 'typeorm';

export class LegalChunkEmbeddings1794879000000 implements MigrationInterface {
  name = 'LegalChunkEmbeddings1794879000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const extensionsSchema = await queryRunner.query(
      `SELECT n.nspname AS schema_name
       FROM pg_extension e
       JOIN pg_namespace n ON n.oid = e.extnamespace
       WHERE e.extname = 'vector'`,
    );
    if (extensionsSchema.length > 0 && extensionsSchema[0].schema_name !== 'extensions') {
      throw new Error(
        `pgvector is already installed in schema ${extensionsSchema[0].schema_name}; reconcile its location before this migration.`,
      );
    }
    if (extensionsSchema.length === 0) {
      await queryRunner.query('CREATE SCHEMA IF NOT EXISTS extensions');
      await queryRunner.query('CREATE EXTENSION vector WITH SCHEMA extensions');
    }

    await queryRunner.query(`
      CREATE TABLE public.legal_chunk_embeddings (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        chunk_id uuid NOT NULL,
        embedding extensions.vector(384) NOT NULL,
        embedding_model varchar(200) NOT NULL,
        model_revision varchar(100) NOT NULL,
        embedding_dimension integer NOT NULL DEFAULT 384,
        normalization_method varchar(20) NOT NULL,
        preprocessing_version varchar(100) NOT NULL,
        chunker_version varchar(100) NOT NULL,
        chunk_checksum varchar(64) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT PK_legal_chunk_embeddings PRIMARY KEY (id),
        CONSTRAINT FK_legal_chunk_embeddings_chunk
          FOREIGN KEY (chunk_id) REFERENCES public.legal_source_chunk(id) ON DELETE RESTRICT,
        CONSTRAINT UQ_legal_chunk_embeddings_config
          UNIQUE (chunk_id, embedding_model, model_revision, preprocessing_version, chunker_version, chunk_checksum),
        CONSTRAINT CHK_legal_chunk_embeddings_dimension CHECK (embedding_dimension = 384),
        CONSTRAINT CHK_legal_chunk_embeddings_normalization CHECK (normalization_method = 'l2'),
        CONSTRAINT CHK_legal_chunk_embeddings_checksum CHECK (chunk_checksum ~ '^[0-9a-f]{64}$')
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IDX_legal_chunk_embeddings_chunk_model
      ON public.legal_chunk_embeddings (chunk_id, embedding_model, model_revision)
    `);
    await queryRunner.query(
      'ALTER TABLE public.legal_chunk_embeddings ENABLE ROW LEVEL SECURITY',
    );
    await queryRunner.query(
      'REVOKE ALL ON public.legal_chunk_embeddings FROM PUBLIC, anon, authenticated',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP TABLE public.legal_chunk_embeddings',
    );
    // pgvector may be shared by other objects; intentionally leave the extension installed.
  }
}
