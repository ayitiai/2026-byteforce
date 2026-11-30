"""Opt-in technical integration tests using a disposable schema in AI.2B.5's local DB.

All passages and approvals here are fabricated fixtures for mechanics testing. They are not
legal documents, valid legal metadata, or a retrieval quality benchmark.
"""

import os
import re
import unittest
from datetime import date, datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4

import asyncpg

from app.core.config import Settings
from app.embedding.multilingual_e5_small import APPROVED_MODEL_REVISION, MODEL_ID, MultilingualE5SmallProvider
from app.embedding.runtime import EmbeddingRuntime
from app.evaluation.retrieval_metrics import duplicate_passage_rate, ndcg_at_k, precision_at_k, recall_at_k, reciprocal_rank
from app.retrieval.models import RetrievalRequest
from app.retrieval.postgres import PostgresRetrievalRepository, RetrievalSchemaUnavailable
from app.retrieval.service import RetrievalNotReady, RetrievalService


def _test_database_url() -> str:
    value = os.getenv("TEST_DATABASE_URL", "")
    if not value:
        path = Path(__file__).resolve().parents[2] / "backend" / ".env.test"
        if path.is_file():
            contents = path.read_text(encoding="utf-8")
            match = re.search(r"^\s*TEST_DATABASE_URL\s*=\s*[\"']?([^\"'#\r\n]+)", contents, re.M)
            value = match.group(1).strip() if match else ""
    parsed = urlsplit(value)
    if parsed.hostname not in {"127.0.0.1", "localhost", "::1"} or parsed.path.lstrip("/") != "juripredict_ai2b5_test":
        raise RuntimeError("Retrieval integration tests require only the isolated AI.2B.5 *_test database")
    return value


ENABLED = os.getenv("AI_ENGINE_RUN_RETRIEVAL_DB_TESTS", "false").lower() == "true"
MODEL_REVISION = os.getenv("AI_ENGINE_EMBEDDING_MODEL_REVISION", "")
CACHE_DIR = os.getenv("AI_ENGINE_EMBEDDING_CACHE_DIR", "")


@unittest.skipUnless(ENABLED and MODEL_REVISION and CACHE_DIR, "requires explicit local DB and cached real E5 opt-in")
class RetrievalPostgresIntegrationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.database_url = _test_database_url()
        self.schema = "ai3_test_" + uuid4().hex[:12]
        self.conn = await asyncpg.connect(self.database_url)
        await self.conn.execute(f'CREATE SCHEMA "{self.schema}"')
        self.repo = PostgresRetrievalRepository(self.database_url, schema=self.schema)
        self.addAsyncCleanup(self._cleanup_fixture_schema)
        await self.conn.execute(f'''
            CREATE TABLE "{self.schema}".legal_source (
                id uuid PRIMARY KEY, title text NOT NULL, "sourceType" text NOT NULL,
                jurisdiction text NOT NULL, language text NOT NULL,
                version text, "publishedAt" date, "inForce" boolean, "effectiveFrom" date, "repealedAt" date,
                "verificationStatus" text, "verifiedAt" timestamptz, "verifiedBy" text,
                "sourceVerificationStatus" text, "legalApplicabilityStatus" text, "ragEligible" boolean
            );
            CREATE TABLE "{self.schema}".legal_source_chunk (
                id uuid PRIMARY KEY, "source-id" uuid NOT NULL, reference text NOT NULL, content text NOT NULL,
                language text NOT NULL, "extractionReviewStatus" text, "chunkReviewStatus" text, "ragEligible" boolean
            );
            CREATE TABLE "{self.schema}".legal_chunk_embeddings (
                id uuid PRIMARY KEY DEFAULT gen_random_uuid(), chunk_id uuid NOT NULL,
                embedding extensions.vector(384) NOT NULL, embedding_model text NOT NULL, model_revision text NOT NULL,
                embedding_dimension integer NOT NULL, normalization_method text NOT NULL,
                preprocessing_version text NOT NULL, chunker_version text NOT NULL
            );
        ''')
        self.settings = Settings(
            service_token="test-only-secret", embedding_model_id=MODEL_ID,
            embedding_model_revision=MODEL_REVISION, embedding_cache_dir=CACHE_DIR,
            database_url=self.database_url, retrieval_timeout_seconds=30,
        )
        self.now = datetime.now(timezone.utc)
        self.source_ids: dict[str, object] = {}
        self.chunk_ids: dict[str, object] = {}
        self.negative_chunk_ids: list[object] = []
        self.texts = {
            "ht": "Atik 12: Konje anyèl se yon dwa pou travayè a.",
            "fr": "Article 12 : Le congé annuel est un droit du travailleur.",
            "en": "Article 12: Annual leave is a worker's right.",
        }
        for language, content in self.texts.items():
            source_id, chunk_id = uuid4(), uuid4()
            self.source_ids[language], self.chunk_ids[language] = source_id, chunk_id
            await self.conn.execute(
                f'''INSERT INTO "{self.schema}".legal_source
                    (id,title,"sourceType",jurisdiction,language,version,"publishedAt","inForce","effectiveFrom","repealedAt",
                     "verificationStatus","verifiedAt","verifiedBy","sourceVerificationStatus",
                     "legalApplicabilityStatus","ragEligible")
                    VALUES($1,'[SYNTHETIC TEST FIXTURE]','law','HT',$2,'fixture-v1',NULL,TRUE,NULL,NULL,$3,$4,'fixture-reviewer',$5,$6,$7)''',
                source_id, language, "validated", self.now, "verified", "approved", True,
            )
            await self.conn.execute(
                f'''INSERT INTO "{self.schema}".legal_source_chunk
                    (id,"source-id",reference,content,language,"extractionReviewStatus","chunkReviewStatus","ragEligible")
                    VALUES($1,$2,'Article 12',$3,$4,'approved','approved',TRUE)''',
                chunk_id, source_id, content, language,
            )
        # Negative fixtures verify each strict exclusion and are never described as legal sources.
        for label, status, in_force, extraction, chunk_review, rag_eligible in (
            ("unverified", "pending", True, "approved", "approved", True),
            ("repealed", "validated", False, "approved", "approved", True),
            ("pending_extraction", "validated", True, "pending", "approved", True),
            ("pending_chunk_review", "validated", True, "approved", "pending", True),
            ("rag_disabled", "validated", True, "approved", "approved", False),
        ):
            source_id, chunk_id = uuid4(), uuid4()
            self.negative_chunk_ids.append(chunk_id)
            await self.conn.execute(
                f'''INSERT INTO "{self.schema}".legal_source
                    (id,title,"sourceType",jurisdiction,language,version,"publishedAt","inForce","effectiveFrom","repealedAt",
                     "verificationStatus","verifiedAt","verifiedBy","sourceVerificationStatus",
                     "legalApplicabilityStatus","ragEligible")
                    VALUES($1,$2,'law','HT','fr','fixture-v1',NULL,$3,NULL,NULL,$4,$5,'fixture-reviewer','verified','approved',$6)''',
                source_id, "[SYNTHETIC TEST FIXTURE] " + label, in_force, status, self.now, rag_eligible,
            )
            await self.conn.execute(
                f'''INSERT INTO "{self.schema}".legal_source_chunk
                    (id,"source-id",reference,content,language,"extractionReviewStatus","chunkReviewStatus","ragEligible")
                    VALUES($1,$2,'Article 12','Synthetic fixture content','fr',$3,$4,TRUE)''',
                chunk_id, source_id, extraction, chunk_review,
            )
    async def _cleanup_fixture_schema(self):
        await self.repo.close()
        if not self.conn.is_closed():
            await self.conn.execute(f'DROP SCHEMA IF EXISTS "{self.schema}" CASCADE')
            await self.conn.close()

    async def test_real_e5_vector_lexical_hybrid_and_eligibility(self):
        provider = MultilingualE5SmallProvider.from_local_cache(
            model_id=MODEL_ID, model_revision=MODEL_REVISION, cache_dir=Path(CACHE_DIR)
        )
        vectors = provider.embed_documents(list(self.texts.values()))
        for language, vector in zip(self.texts, vectors, strict=True):
            await self.conn.execute(
                f'''INSERT INTO "{self.schema}".legal_chunk_embeddings
                    (chunk_id,embedding,embedding_model,model_revision,embedding_dimension,normalization_method,
                     preprocessing_version,chunker_version)
                    VALUES($1,$2::extensions.vector,$3,$4,384,'l2','e5-prefix-normalize-v1','ai3-synthetic-fixture-v1')''',
                self.chunk_ids[language], "[" + ",".join(map(str, vector)) + "]", MODEL_ID, APPROVED_MODEL_REVISION,
            )
        negative_vector = "[" + ",".join(map(str, vectors[0])) + "]"
        for chunk_id in self.negative_chunk_ids:
            await self.conn.execute(
                f'''INSERT INTO "{self.schema}".legal_chunk_embeddings
                    (chunk_id,embedding,embedding_model,model_revision,embedding_dimension,normalization_method,
                     preprocessing_version,chunker_version)
                    VALUES($1,$2::extensions.vector,$3,$4,384,'l2','e5-prefix-normalize-v1','ai3-synthetic-fixture-v1')''',
                chunk_id, negative_vector, MODEL_ID, APPROVED_MODEL_REVISION,
            )
        self.runtime = EmbeddingRuntime(self.settings)
        self.service = RetrievalService(self.runtime, self.repo, self.settings)
        request = RetrievalRequest(contract_version="legal-retrieval/v1", query="Article 12 congé annuel", language="fr", top_k=5)
        response = await self.service.retrieve(request)
        self.assertEqual(response.contract_version, "legal-retrieval/v1")
        ids = {item.chunk_id for item in response.hybrid}
        expected = {str(self.chunk_ids[language]) for language in self.texts}
        self.assertTrue(ids <= expected)
        self.assertIn(str(self.chunk_ids["fr"]), ids)
        self.assertEqual(response.timings.eligible_document_count, 3)
        self.assertEqual(len(ids), len(response.hybrid))
        self.assertTrue(all(item.embedding_model == MODEL_ID for item in response.hybrid))
        self.assertTrue(all(item.embedding_model_revision == APPROVED_MODEL_REVISION for item in response.hybrid))
        self.assertTrue({str(item.chunk_id) for item in response.hybrid}.isdisjoint(
            str(chunk_id) for chunk_id in self.negative_chunk_ids
        ))
        metric_rows = []
        for language, query in (("ht", "Konje anyèl"), ("fr", "congé annuel"), ("en", "Annual leave")):
            multilingual = await self.service.retrieve(RetrievalRequest(contract_version="legal-retrieval/v1", query=query, language=language, top_k=5))
            self.assertTrue(multilingual.hybrid)
            ranked_ids = [str(item.chunk_id) for item in multilingual.hybrid]
            self.assertTrue(set(ranked_ids) <= expected)
            relevant = {str(self.chunk_ids[language])}
            self.assertIn(next(iter(relevant)), ranked_ids)
            metric_rows.append((
                recall_at_k(ranked_ids, relevant, 5), precision_at_k(ranked_ids, relevant, 5),
                reciprocal_rank(ranked_ids, relevant), ndcg_at_k(ranked_ids, relevant, 5),
                multilingual.timings.total_ms, duplicate_passage_rate(ranked_ids),
                multilingual.timings.query_embedding_ms, multilingual.timings.vector_search_ms,
                multilingual.timings.lexical_search_ms, multilingual.timings.hybrid_fusion_ms,
            ))
        no_eligible = await self.service.retrieve(
            RetrievalRequest(contract_version="legal-retrieval/v1", query="Article 12", language="fr", document_types=["treaty"], top_k=5)
        )
        self.assertEqual(no_eligible.timings.eligible_document_count, 0)
        self.assertEqual(no_eligible.hybrid, [])
        averages = [sum(row[index] for row in metric_rows) / len(metric_rows) for index in range(10)]
        print(
            "SYNTHETIC_METRICS recall@5=%.3f precision@5=%.3f mrr=%.3f ndcg@5=%.3f total_ms_avg=%.3f duplicate_rate=%.3f query_embedding_ms_avg=%.3f vector_search_ms_avg=%.3f lexical_search_ms_avg=%.3f fusion_ms_avg=%.3f"
            % tuple(averages)
        )

    async def test_local_public_schema_fails_closed_on_missing_eligibility_fields(self):
        public_repo = PostgresRetrievalRepository(self.database_url)
        with self.assertRaises(RetrievalSchemaUnavailable):
            await public_repo.search_lexical(RetrievalRequest(contract_version="legal-retrieval/v1", query="Article 12", language="fr"), 5)
        await public_repo.close()

    async def test_missing_embedding_configuration_returns_not_ready(self):
        no_model = EmbeddingRuntime(Settings(service_token="test-only-secret"))
        service = RetrievalService(no_model, self.repo, self.settings)
        with self.assertRaises(RetrievalNotReady):
            await service.retrieve(RetrievalRequest(contract_version="legal-retrieval/v1", query="Article 12", language="fr"))


if __name__ == "__main__":
    unittest.main()
