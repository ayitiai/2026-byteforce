/**
 * Shapes exchanged with the JuriPredict backend (JSDoc, the project stays in JavaScript).
 * Source of truth: README-INTEGRATION.md, section 4.1.
 */

/** @typedef {'HT' | 'FR' | 'US' | 'CA'} JurisdictionCode */

/**
 * Backend corpus identifiers (lib/corpora.js). Never displayed: the UI shows labels.
 * Other ids may be announced by GET /api/v1/corpora.
 * @typedef {'CONSTITUTIONAL_RAG' | 'PENAL_RAG' | string} CorpusId
 */

/**
 * @typedef {'in_force' | 'repealed' | 'amended' | 'historical' | 'to_be_verified' | 'unknown'} LegalStatus
 */

/**
 * POST /api/v1/answers — request.
 * question, jurisdictions and language are the shared contract; the other
 * fields are optional extensions the backend may ignore.
 * @typedef {object} AnswerRequest
 * @property {string} question
 * @property {JurisdictionCode[]} jurisdictions
 * @property {'fr' | 'ht'} language        Also selects the RAG (French or Haitian Creole corpus).
 * @property {string} [conversation_id]
 * @property {'rag' | 'pretrained'} [engine] RAG over the Haitian corpus, or pre-trained model without retrieval.
 * @property {'global' | 'targeted'} [search_mode] Global: every corpus the user may search. Ignored with engine "pretrained".
 * @property {CorpusId[]} [corpora]        Targeted corpora; [] in global mode.
 * @property {{ document_type?: string[], legal_status?: LegalStatus[], date_range?: { from?: string, to?: string } | null }} [filters]
 *                                         Sent only when at least one filter is set.
 * @property {boolean} [ephemeral]         The server must not keep this conversation.
 * @property {{ response_language: string, style: string, audience: string }} [preferences]
 */

/**
 * Citation as returned by the backend (`citations` or, multi-corpus, `sources`).
 * Only the document title is expected; every other field is displayed when
 * present. Both spellings are accepted (lib/citations.js normalizeCitation).
 * @typedef {object} Citation
 * @property {string} document          Document title (alias: document_title).
 * @property {string} [article]         Article number (alias: article_number).
 * @property {string} [source_id]       Stable id of the retrieved passage (alias: id).
 * @property {string} [document_id]
 * @property {CorpusId} [corpus_id]     Corpus the passage comes from.
 * @property {string} [document_type]   constitution | code | law | decree | decision | treaty.
 * @property {JurisdictionCode} [jurisdiction]
 * @property {string} [chapter]
 * @property {string} [section]
 * @property {number | string} [page]
 * @property {string} [version]         Version or edition of the text (alias: document_version).
 * @property {string} [publication_date] ISO 8601. Each date keeps its own meaning:
 * @property {string} [effective_date]   entry into force,
 * @property {string} [amendment_date]   last documented amendment,
 * @property {string} [indexed_at]       indexing in JuriPredict (not a legal date).
 * @property {string} [date]            Legacy date of unspecified meaning.
 * @property {LegalStatus} [legal_status] Only when established by a reliable source.
 * @property {string} [source_url]      http(s) only; PDFs open at `#page=N`.
 * @property {string} [source_reference] Bibliographic or official reference.
 * @property {string} [excerpt]         Retrieved passage (alias: content_excerpt).
 * @property {'direct' | 'paraphrase'} [quote_type] Verbatim passage or reformulation.
 * @property {boolean} [verified]       true only if the backend validated the passage.
 * @property {string} [verification_status] e.g. verified | unverified | pending.
 * @property {number} [relevance_score] Technical retrieval score, not legal certainty.
 */

/**
 * POST /api/v1/answers — response.
 * @typedef {object} AnswerResponse
 * @property {'success' | 'partial' | 'error'} status  partial: some fields are missing; what was sent is shown.
 * @property {string} answer             May be empty only when status is 'partial' and sources are present.
 * @property {JurisdictionCode[]} jurisdictions
 * @property {Citation[]} citations
 * @property {Citation[]} [sources]      Multi-corpus name of `citations`; preferred when non-empty.
 * @property {string[]} limitations
 * @property {(string | { type: 'contradiction' | 'outdated' | string, message: string })[]} [warnings]
 * @property {CorpusId[]} [corpora_used] Corpora actually searched.
 * @property {'global' | 'targeted'} [search_mode]
 * @property {string} [request_id]       Server trace id, kept with the message.
 * @property {{ retrieval_mode?: string, retrieved_documents?: number }} [processing]
 * @property {string} [code]             Machine-readable error code, e.g. 'corpus_unavailable'.
 * @property {'rag' | 'pretrained'} [engine] Engine actually used (defaults to the requested one).
 * @property {'fr' | 'ht'} [language]        Language actually used.
 * @property {string} [id]               Optional message id.
 * @property {string} [message]          Error message when status is 'error'.
 */

/**
 * GET /api/v1/corpora — discovery of searchable corpora.
 * An entry with id GLOBAL_MULTI_CORPUS_RAG gives the availability of the global search.
 * @typedef {object} CorpusDescriptor
 * @property {CorpusId | 'GLOBAL_MULTI_CORPUS_RAG'} id
 * @property {string} [label]            Required for corpora unknown to the frontend.
 * @property {string} [description]
 * @property {string} [document_type]
 * @property {'available' | 'empty' | 'indexing' | 'unavailable' | 'planned'} status
 * @property {number} [document_count]
 * @property {number} [source_count]
 * @property {number} [indexed_chunk_count]
 * @property {string} [jurisdiction]
 * @property {string} [last_synced_at]   ISO 8601.
 */

export {}
