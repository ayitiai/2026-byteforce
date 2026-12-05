"""Build the hackathon demo index (local *_test PostgreSQL, schema "demo").

Usage (AI_ENGINE_DATABASE_URL must point to a loopback database ending in _test):
  python scripts/build_demo_index.py constitution-haiti-1987 [penal-code-2020[:page|:layout] ...]

Reads committed page artifacts, segments them with the demo segmenter (no
silent repair), splits passages that exceed the E5 limit, embeds them with the
pinned multilingual-e5-small revision and (re)loads one source at a time.
Every row is stored as unreviewed / not legally verified (enforced by CHECK
constraints in demo/schema.sql). Nothing is written to the official schema.
"""

import asyncio
from hashlib import sha256
import json
import os
from pathlib import Path
import sys
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import asyncpg  # noqa: E402

from app.demo.layout_segmentation import segment_two_column_pages  # noqa: E402
from app.demo.segmentation import DemoPassage, apply_header_corrections, segment_by_page, segment_pages  # noqa: E402
from app.embedding.multilingual_e5_small import (  # noqa: E402
    APPROVED_MODEL_REVISION,
    MODEL_ID,
    PREPROCESSING_VERSION,
    MultilingualE5SmallProvider,
)

MAX_PASSAGE_TOKENS = 480  # below the 512-token E5 limit, prefix included

SOURCES = {
    # Demo default: the embedded text layer (run-20261125), kept because the new
    # segmentation separates article 149 (vacancy) from 147, which pushes
    # article 135 out of the top passages for "conditions pour être élu
    # Président" until a reranker is added (docs/legal-corpus/CONSTITUTION_1987_RESEGMENTATION.md).
    "constitution-haiti-1987": {
        "pages": ROOT / "data/document-artifacts/constitution-haiti-1987/run-20261125/extracted-pages.jsonl",
        "pdf": ROOT / "data/source-originals/constitution/constitution-haiti-1987-dgb.pdf",
        "sha256": "aa09a9c5d3d979b69dc84f3624a375a22e1226bd167c22d322b2adc7ff351221",
        "corpus_id": "CONSTITUTIONAL_RAG",
        "title": "Constitution de la République d'Haïti du 29 mars 1987",
        "document_type": "constitution",
        "document_version": "PDF publié par la DGB (budget.gouv.ht), téléchargé le 25 novembre 2026",
        "official_url": "https://budget.gouv.ht/storage/app/uploads/public/5f4/5d6/08d/5f45d608db0a3669745147.pdf",
        "extraction_method": "embedded_text_layer",
        "applicability_note": (
            "Texte original de 1987 issu de la couche texte du PDF (qualité OCR dégradée). La loi constitutionnelle "
            "de 2011 (Moniteur n° 96 du 19 juin 2012) n'est pas indexée : plusieurs articles, dont 134 et 135, ont été "
            "modifiés. Applicabilité non vérifiée."
        ),
    },
    # Re-segmented 1987 text (opt-in): new OCR (Tesseract fra, 300 dpi, 5 Dec 2026)
    # of the same verified PDF; all 499 articles separate (1-298 complete, 149
    # apart from 147). Article numbers corrected only where checked on the page
    # image (header-corrections.json); article text unchanged. Loaded under the
    # same source key: build_demo_index.py constitution-haiti-1987-reocr
    "constitution-haiti-1987-reocr": {
        "source_key": "constitution-haiti-1987",
        "pages": ROOT / "data/document-artifacts/constitution-haiti-1987/run-20261205-ocr/extracted-pages.jsonl",
        "header_corrections": ROOT / "data/document-artifacts/constitution-haiti-1987/run-20261205-ocr/header-corrections.json",
        "strip_header_noise": True,
        "pdf": ROOT / "data/source-originals/constitution/constitution-haiti-1987-dgb.pdf",
        "sha256": "aa09a9c5d3d979b69dc84f3624a375a22e1226bd167c22d322b2adc7ff351221",
        "corpus_id": "CONSTITUTIONAL_RAG",
        "title": "Constitution de la République d'Haïti du 29 mars 1987",
        "document_type": "constitution",
        "document_version": "PDF publié par la DGB (budget.gouv.ht) ; OCR Tesseract du 5 décembre 2026, non relu",
        "official_url": "https://budget.gouv.ht/storage/app/uploads/public/5f4/5d6/08d/5f45d608db0a3669745147.pdf",
        "extraction_method": "tesseract_ocr_fra",
        "applicability_note": (
            "Texte original de 1987 (OCR non relu ; numéros d'articles corrigés seulement après contrôle sur l'image). "
            "La loi constitutionnelle de 2011 (Moniteur n° 96 du 19 juin 2012) a modifié ou abrogé plusieurs articles, "
            "dont 134, 135, 137 et 149. Applicabilité non vérifiée."
        ),
    },
    "penal-code-2020": {
        "pages": ROOT / "data/document-artifacts/penal-code-2020/run-20261130-ocr/extracted-pages.jsonl",
        "pdf": ROOT.parent / "frontend/public/resources/legal/haiti-penal-code-supplied-copy.pdf",
        "sha256": "0a29240986269f0a370585b416755d613811b3e90e6386ad4e89a6c562c893fe",
        "corpus_id": "PENAL_RAG",
        "title": "Code pénal (Décret du 11 mars 2020, Le Moniteur spécial n° 10 du 24 juin 2020)",
        "document_type": "code",
        "document_version": "Copie fournie (214 pages), OCR automatique Tesseract du 30 novembre 2026, non relu",
        "official_url": None,
        "extraction_method": "tesseract_ocr_fra",
        # Two-column layout: OCR reading order separates headers from text.
        # "page": one passage per page, no article attribution (default).
        # "layout": article attribution from word geometry (needs the boxes run).
        "segmentation": "page",
        "layout_pages": ROOT / "data/document-artifacts/penal-code-2020/run-20261130-ocr-layout/extracted-pages.jsonl",
        "applicability_note": (
            "Décret de 2020 publié au Moniteur mais non en vigueur au 1er décembre 2026 selon les sources consultées "
            "(révisé par un décret adopté le 24 juin 2025, absent du corpus ; entrée en vigueur des codes révisés "
            "annoncée pour le 1er janvier 2027). Référence historique, pas le droit pénal applicable. Texte obtenu par "
            "OCR automatique non relu, copie non comparée à l'original."
        ),
    },
}


def _file_sha256(path: Path) -> str:
    digest = sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def _guard(url: str) -> None:
    parsed = urlsplit(url)
    if parsed.hostname not in {"127.0.0.1", "localhost", "::1"} or not parsed.path.lstrip("/").endswith("_test"):
        sys.exit("Refusing to write: AI_ENGINE_DATABASE_URL must be a loopback database ending in _test")


def _split(passage: DemoPassage, count_tokens) -> list[str]:
    """Split a passage on line boundaries so each part fits the embedding limit."""
    if count_tokens(passage.text_normalized) <= MAX_PASSAGE_TOKENS:
        return [passage.text_normalized]
    parts: list[str] = []
    current: list[str] = []
    for line in passage.text_normalized.split("\n"):
        candidate = "\n".join([*current, line])
        if current and count_tokens(candidate) > MAX_PASSAGE_TOKENS:
            parts.append("\n".join(current))
            current = [line]
        else:
            current.append(line)
    if current:
        parts.append("\n".join(current))
    return [p for p in parts if p.strip()]


async def _load_source(conn, key: str, spec: dict, provider, mode: str | None = None) -> dict:
    if _file_sha256(spec["pdf"]) != spec["sha256"]:
        sys.exit(f"{key}: source PDF SHA-256 mismatch")
    mode = mode or spec.get("segmentation", "articles")
    if mode == "layout":
        records = [json.loads(line) for line in spec["layout_pages"].read_text(encoding="utf-8").splitlines() if line.strip()]
        passages = segment_two_column_pages(records)
    else:
        pages = [json.loads(line) for line in spec["pages"].read_text(encoding="utf-8").splitlines() if line.strip()]
        records = [(p["pdf_page"], p["text_original"]) for p in pages]
        if mode == "page":
            passages = segment_by_page(records)
        else:
            passages = segment_pages(records, strip_noise=spec.get("strip_header_noise", False))
            if spec.get("header_corrections"):
                corrections = json.loads(spec["header_corrections"].read_text(encoding="utf-8"))["corrections"]
                passages = apply_header_corrections(passages, corrections)
    tokenizer = provider._encoder.tokenizer  # tokenizer of the pinned model
    count = lambda text: len(tokenizer(f"passage: {text}", add_special_tokens=True)["input_ids"])  # noqa: E731

    rows = []
    for index, passage in enumerate(passages):
        parts = _split(passage, count)
        for part_index, text in enumerate(parts, start=1):
            rows.append((index, passage, part_index, len(parts), text))
    vectors: list[list[float]] = []
    texts = [row[4] for row in rows]
    for start in range(0, len(texts), 16):
        vectors.extend(provider.embed_documents(texts[start:start + 16]))
        print(f"{key}: embedded {min(start + 16, len(texts))}/{len(texts)}", flush=True)

    async with conn.transaction():
        source_key = spec.get("source_key", key)
        await conn.execute("DELETE FROM demo.source WHERE source_key = $1", source_key)
        source_id = await conn.fetchval(
            """INSERT INTO demo.source (source_key, corpus_id, title, document_type, source_sha256,
                   document_version, official_url, extraction_method, applicability_note)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id""",
            source_key, spec["corpus_id"], spec["title"], spec["document_type"], spec["sha256"],
            spec["document_version"], spec["official_url"], spec["extraction_method"], spec["applicability_note"],
        )
        for (index, passage, part_index, part_count, text), vector in zip(rows, vectors, strict=True):
            label = passage.article_label if part_count == 1 else f"{passage.article_label} (partie {part_index}/{part_count})"
            checksum = sha256(text.encode("utf-8")).hexdigest()
            chunk_id = await conn.fetchval(
                """INSERT INTO demo.chunk (source_id, chunk_key, article_number, article_number_status,
                       article_label, header_raw, part_index, part_count, page_start, page_end,
                       structure_context, text_original, text_normalized, text_sha256,
                       chunker_version, normalizer_version)
                   VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id""",
                source_id, f"{source_key}:{index:04d}:{part_index}", passage.article_number,
                passage.article_number_status, label, passage.header_raw, part_index, part_count,
                passage.page_start, passage.page_end, passage.structure_context,
                passage.text_original, text, checksum, passage.chunker_version, passage.normalizer_version,
            )
            await conn.execute(
                """INSERT INTO demo.embedding (chunk_id, embedding_model, model_revision,
                       preprocessing_version, chunk_checksum, embedding)
                   VALUES ($1,$2,$3,$4,$5,$6::extensions.vector)""",
                chunk_id, MODEL_ID, APPROVED_MODEL_REVISION, PREPROCESSING_VERSION, checksum,
                "[" + ",".join(format(v, ".9g") for v in vector) + "]",
            )
    statuses: dict[str, int] = {}
    for passage in passages:
        statuses[passage.article_number_status] = statuses.get(passage.article_number_status, 0) + 1
    return {"source": key, "segmentation": mode, "passages": len(passages), "chunks": len(rows), "statuses": statuses}


async def main(args: list[str]) -> None:
    requested = [(a.split(":", 1)[0], a.split(":", 1)[1] if ":" in a else None) for a in args]
    keys = [key for key, _ in requested]
    unknown = [k for k in keys if k not in SOURCES]
    if not keys or unknown:
        sys.exit(f"Usage: build_demo_index.py {' '.join(SOURCES)} (unknown: {unknown})")
    url = os.environ.get("AI_ENGINE_DATABASE_URL", "")
    _guard(url)
    provider = MultilingualE5SmallProvider.from_local_cache(
        model_id=MODEL_ID,
        model_revision=APPROVED_MODEL_REVISION,
        cache_dir=Path(os.environ.get("AI_ENGINE_EMBEDDING_CACHE_DIR", Path.home() / ".cache/huggingface/hub")),
        batch_size=16,
    )
    conn = await asyncpg.connect(url)
    try:
        await conn.execute((ROOT / "demo/schema.sql").read_text(encoding="utf-8"))
        for key, mode in requested:
            print(json.dumps(await _load_source(conn, key, SOURCES[key], provider, mode), ensure_ascii=False), flush=True)
    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1:]))
