"""Index the provisions of the constitutional law of 9 May 2011 (Le Moniteur No. 96,
19 June 2012) as a separate, derived source of the demo corpus.

Source: the article-level mapping (scripts/build_constitution_amendment_mapping.py).
Only AMENDED and ADDED provisions are indexed, with their text exactly as OCR
produced it (unreviewed). The 1987 source is left untouched: the engine picks the
version a question needs (app/demo/answer.py, constitutional version rules).

Status: DERIVED_CONSOLIDATED_TEXT_PENDING_JURIST_REVIEW. This is NOT an official
consolidation. Reversible:  DELETE FROM demo.source WHERE source_key = '<SOURCE_KEY>';

Usage (from ai-engine/, AI_ENGINE_DATABASE_URL on a loopback *_test database):
  .venv/Scripts/python.exe scripts/index_constitution_amendment.py \
      data/document-artifacts/constitution-amendment-crosswalk/run-20261203/amendment-mapping.json
"""

import asyncio
from hashlib import sha256
import json
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "scripts"))

import asyncpg  # noqa: E402

from build_demo_index import _file_sha256, _guard  # noqa: E402
from app.demo.constitution_versions import (  # noqa: E402
    AMENDMENT_SOURCE_KEY,
    AMENDMENT_STATUS,
    AMENDMENT_TITLE,
)
from app.embedding.multilingual_e5_small import (  # noqa: E402
    APPROVED_MODEL_REVISION,
    MODEL_ID,
    PREPROCESSING_VERSION,
    MultilingualE5SmallProvider,
)

PDF = ROOT / "data/source-originals/constitution/constitution-haiti-amendment-2011-dgb.pdf"
PDF_SHA256 = "3932f6a3a9c808f978839aed820456b12e9a39578c7da84574bf8da8efa74ccb"
APPLICABILITY_NOTE = (
    "Texte consolidé dérivé (non officiel) : dispositions de la loi constitutionnelle du 9 mai 2011 telles que "
    "reproduites au Moniteur n° 96 du 19 juin 2012 (PDF de la DGB), transcrites par OCR non relu. Statut "
    f"{AMENDMENT_STATUS} : à vérifier sur le texte officiel ; aucune validation par un juriste."
)


def db_number(article: str) -> str:
    return article.replace(".", "-")


async def main(mapping_path: Path) -> None:
    if _file_sha256(PDF) != PDF_SHA256:
        sys.exit("amendment PDF SHA-256 mismatch")
    mapping = json.loads(mapping_path.read_text(encoding="utf-8"))
    entries = [e for e in mapping["entries"] if e["type"] in ("AMENDED", "ADDED") and e["amended_text"].strip()
               and e["article"] != "Préambule"]
    url = os.environ.get("AI_ENGINE_DATABASE_URL", "")
    _guard(url)
    provider = MultilingualE5SmallProvider.from_local_cache(
        model_id=MODEL_ID, model_revision=APPROVED_MODEL_REVISION,
        cache_dir=Path(os.environ.get("AI_ENGINE_EMBEDDING_CACHE_DIR", Path.home() / ".cache/huggingface/hub")),
        batch_size=16,
    )
    tokenizer = provider._encoder.tokenizer
    labels = [f"Article {e['article']} (version 2012)" for e in entries]
    texts = [f"{label}\n{e['amended_text']}" for label, e in zip(labels, entries)]
    too_long = [l for l, t in zip(labels, texts) if len(tokenizer(f"passage: {t}")["input_ids"]) > 512]
    vectors = []
    for start in range(0, len(texts), 16):
        vectors.extend(provider.embed_documents(texts[start:start + 16]))
    conn = await asyncpg.connect(url)
    try:
        async with conn.transaction():
            await conn.execute("DELETE FROM demo.source WHERE source_key = $1", AMENDMENT_SOURCE_KEY)
            source_id = await conn.fetchval(
                """INSERT INTO demo.source (source_key, corpus_id, title, document_type, source_sha256,
                       document_version, official_url, extraction_method, applicability_note)
                   VALUES ($1,'CONSTITUTIONAL_RAG',$2,'law',$3,$4,$5,'tesseract_ocr_fra',$6) RETURNING id""",
                AMENDMENT_SOURCE_KEY, AMENDMENT_TITLE, PDF_SHA256, AMENDMENT_STATUS,
                "https://budget.gouv.ht/storage/app/uploads/public/5f4/5d4/ae1/5f45d4ae19a58461335480.pdf",
                APPLICABILITY_NOTE,
            )
            for index, (entry, label, text, vector) in enumerate(zip(entries, labels, texts, vectors, strict=True)):
                checksum = sha256(text.encode("utf-8")).hexdigest()
                status = "repaired" if entry["number_ocr_fixed"] else "parsed"
                chunk_id = await conn.fetchval(
                    """INSERT INTO demo.chunk (source_id, chunk_key, article_number, article_number_status,
                           article_label, header_raw, part_index, part_count, page_start, page_end,
                           structure_context, text_original, text_normalized, text_sha256,
                           chunker_version, normalizer_version)
                       VALUES ($1,$2,$3,$4,$5,$6,1,1,$7,$7,$8,$9,$10,$11,'amendment-mapping-v2','none')
                       RETURNING id""",
                    source_id, f"{AMENDMENT_SOURCE_KEY}:{index:04d}", db_number(entry["article"]), status, label,
                    entry["formula"], int(entry["page_2012"]),
                    ["Loi constitutionnelle du 9 mai 2011", f"Modification : {entry['type']}"],
                    entry["amended_text"], text, checksum,
                )
                await conn.execute(
                    """INSERT INTO demo.embedding (chunk_id, embedding_model, model_revision,
                           preprocessing_version, chunk_checksum, embedding)
                       VALUES ($1,$2,$3,$4,$5,$6::extensions.vector)""",
                    chunk_id, MODEL_ID, APPROVED_MODEL_REVISION, PREPROCESSING_VERSION, checksum,
                    "[" + ",".join(format(v, ".9g") for v in vector) + "]",
                )
    finally:
        await conn.close()
    print(json.dumps({"source": AMENDMENT_SOURCE_KEY, "chunks": len(entries), "over_512_tokens": too_long}, ensure_ascii=False))


if __name__ == "__main__":
    asyncio.run(main(Path(sys.argv[1])))
