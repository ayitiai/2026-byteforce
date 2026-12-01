-- JuriPredict hackathon demo schema (local *_test database only).
--
-- Deliberately separate from the official TypeORM schema and migrations:
-- it does not anticipate any AI.3F decision (D-01..D-09) and never writes
-- legal_source.ragEligible / verificationStatus. CHECK constraints make it
-- impossible to store a reviewed or legally verified status here.

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
CREATE SCHEMA IF NOT EXISTS demo;

CREATE TABLE IF NOT EXISTS demo.source (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    source_key         text NOT NULL UNIQUE,
    corpus_id          text NOT NULL CHECK (corpus_id IN ('CONSTITUTIONAL_RAG', 'PENAL_RAG')),
    title              text NOT NULL,
    document_type      text NOT NULL CHECK (document_type IN ('constitution', 'code', 'law', 'decree', 'regulation', 'treaty')),
    jurisdiction       text NOT NULL DEFAULT 'HT' CHECK (jurisdiction = 'HT'),
    language           text NOT NULL DEFAULT 'fr',
    source_sha256      char(64) NOT NULL CHECK (source_sha256 ~ '^[0-9a-f]{64}$'),
    document_version   text NOT NULL,
    official_url       text,
    extraction_method  text NOT NULL CHECK (extraction_method IN ('embedded_text_layer', 'tesseract_ocr_fra')),
    applicability_note text NOT NULL,
    review_status      text NOT NULL DEFAULT 'unreviewed' CHECK (review_status = 'unreviewed'),
    legal_verification text NOT NULL DEFAULT 'not_verified' CHECK (legal_verification = 'not_verified'),
    indexed_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS demo.chunk (
    id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id             uuid NOT NULL REFERENCES demo.source(id) ON DELETE CASCADE,
    chunk_key             text NOT NULL UNIQUE,
    article_number        text,
    article_number_status text NOT NULL CHECK (article_number_status IN ('parsed', 'repaired', 'layout_inferred', 'unresolved')),
    article_label         text NOT NULL,
    header_raw            text,
    part_index            integer NOT NULL DEFAULT 1 CHECK (part_index >= 1),
    part_count            integer NOT NULL DEFAULT 1 CHECK (part_count >= part_index),
    page_start            integer NOT NULL CHECK (page_start >= 1),
    page_end              integer NOT NULL CHECK (page_end >= page_start),
    structure_context     text[] NOT NULL DEFAULT '{}',
    text_original         text NOT NULL,
    text_normalized       text NOT NULL,
    text_sha256           char(64) NOT NULL,
    chunker_version       text NOT NULL,
    normalizer_version    text NOT NULL,
    search                tsvector GENERATED ALWAYS AS (
        to_tsvector('french', coalesce(article_label, '') || ' ' || text_normalized)
    ) STORED,
    -- An unresolved passage never carries an article number.
    CHECK ((article_number_status = 'unresolved') = (article_number IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_demo_chunk_search ON demo.chunk USING gin (search);
CREATE INDEX IF NOT EXISTS idx_demo_chunk_source ON demo.chunk (source_id);

CREATE TABLE IF NOT EXISTS demo.embedding (
    chunk_id              uuid PRIMARY KEY REFERENCES demo.chunk(id) ON DELETE CASCADE,
    embedding_model       text NOT NULL,
    model_revision        text NOT NULL,
    preprocessing_version text NOT NULL,
    chunk_checksum        char(64) NOT NULL,
    embedding             extensions.vector(384) NOT NULL
);
