-- First start of the deployment database only (official postgres entrypoint,
-- empty data volume). Same preparation as `backend/scripts/test-database.mjs
-- setup`, done before the corpus is loaded because that script requires an
-- empty database:
--   * pgvector in schema "extensions" (expected by the demo schema and by the
--     backend migration LegalChunkEmbeddings);
--   * uuid-ossp (backend migrations);
--   * the NOLOGIN roles anon / authenticated referenced by the RLS migrations
--     (Supabase names; here they are inert fixtures, no one can log in with them);
--   * the isolated-database marker checked by the backend migration guard.
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  EXECUTE format('COMMENT ON DATABASE %I IS %L', current_database(), 'juripredict:isolated-test:v1');
END
$$;
