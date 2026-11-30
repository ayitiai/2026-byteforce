# AI.3 — Lexical Retrieval

## Stored text and query behavior

The implementation uses the real `legal_source_chunk.reference` and `legal_source_chunk.content` columns. It preserves stored content verbatim in returned passages. It does not depend on the existing stored `searchVector`: that column is generated with the French configuration and would not provide suitable Haitian Creole or English tokenization.

The parameterized lexical query combines:

- case-insensitive reference substring matching for article numbers and legal references;
- exact phrase detection with `strpos` against the original text;
- PostgreSQL `websearch_to_tsquery` and `to_tsvector` with a server-side whitelisted configuration;
- deterministic ordering by exact phrase, text rank, reference, and chunk ID.

Language configuration mapping is `ht -> simple`, `fr -> french`, `en -> english`. PostgreSQL 17.12 in the isolated database exposes `simple`, `french`, and `english`; it has no Haitian Creole configuration. The Haitian fallback lowercases text, replaces punctuation with spaces, and requires exact whitespace-token membership. No Creole stemming rules are invented. The fallback can miss spelling variants, inflection, accents, and OCR errors by design.

All user text is passed as SQL parameters. The retrieval request rejects blank, overlong, extra-field, and out-of-range top-k values. Candidate count is capped at 100.

## Index and performance limitation

The existing GIN index is built over the French-only generated `searchVector`. The multilingual query currently constructs a language-appropriate vector at query time, so it does not use that generated-column GIN index. This is acceptable only as a correctness baseline for the empty/tiny local test corpus. A later backend-owned schema proposal should evaluate per-language indexing or a versioned multilingual search projection after measuring the actual corpus.
