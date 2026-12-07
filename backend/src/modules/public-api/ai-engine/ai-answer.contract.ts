import type { ClaudeAnalysis, ClaudeReview } from '../claude/claude-postprocessor';

/** Shared base request documented by frontend/README-INTEGRATION.md §4.1.
 * Optional extensions are intentionally open until the backend/AI team agrees
 * which extensions this service will implement. */
export interface AIAnswerRequest {
  question: string;
  jurisdictions: string[];
  language: 'fr' | 'ht';
  conversation_id?: string;
  engine?: 'rag' | 'pretrained';
  search_mode?: 'global' | 'targeted';
  corpora?: string[];
  filters?: {
    document_type?: string[];
    legal_status?: string[];
    date_range?: { from?: string; to?: string } | null;
  };
  ephemeral?: boolean;
  preferences?: {
    response_language: string;
    style: string;
    audience: string;
  };
  /** Opaque per-user scope of the engine's answer cache (SHA-256 hex). */
  cache_scope?: string;
}

export interface AIAnswerCitation {
  document: string;
  article?: string;
  source_id?: string;
  jurisdiction?: string;
  version?: string;
  date?: string;
  source_url?: string;
  excerpt?: string;
  verified?: boolean;
  verification_status?: string;
  document_id?: string;
  corpus_id?: string;
  document_type?: string;
  chapter?: string;
  section?: string;
  page?: number | string;
  publication_date?: string;
  effective_date?: string;
  amendment_date?: string;
  indexed_at?: string;
  legal_status?: string;
  source_reference?: string;
  quote_type?: 'direct' | 'paraphrase';
  relevance_score?: number;
}

export interface AIAnswerResponse {
  status: 'success' | 'partial' | 'error';
  answer: string;
  jurisdictions: string[];
  citations: AIAnswerCitation[];
  sources?: AIAnswerCitation[];
  limitations: string[];
  warnings?: Array<string | { type: string; message: string }>;
  request_id?: string;
  engine?: 'rag' | 'pretrained';
  language?: 'fr' | 'ht';
  code?: string;
  corpora_used?: string[];
  search_mode?: 'global' | 'targeted';
  processing?: { retrieval_mode?: string; retrieved_documents?: number };
  /** Set by the backend when Claude rewrote the answer: the RAG answer as the engine returned it. */
  original_answer?: string;
  /** In-depth check of a regenerated answer against its retrieved passages (Claude). */
  analysis?: ClaudeAnalysis;
  /** Quality review of a regenerated answer (Claude, scores 0 to 5). */
  review?: ClaudeReview;
  /** What Claude did to this answer, for traceability. */
  postprocessing?: { provider: 'claude'; tasks: Array<'translate' | 'structure' | 'analyze' | 'review'>; models: string[] };
}

export interface AIAnalysisRequest { query: string }
export interface AIAnalysisResponse {
  case_summary: string;
  possible_qualifications: unknown[];
  scenarios: unknown[];
  limitations: string[];
  clarification_questions: string[];
}
export interface AIExplainRequest { text: string }
export interface AIExplainResponse {
  explanation: string;
  /** Demo corpus mode: the passages the explanation relies on, verified like answer citations. */
  citations?: AIAnswerCitation[];
  limitations?: string[];
  warnings?: Array<string | { type: string; message: string }>;
}

export interface AIEngineClient {
  answer(request: AIAnswerRequest, signal?: AbortSignal): Promise<AIAnswerResponse>;
  analyze(request: AIAnalysisRequest, signal?: AbortSignal): Promise<AIAnalysisResponse>;
  explain(request: AIExplainRequest, signal?: AbortSignal): Promise<AIExplainResponse>;
  /** Local speech-to-text (demo). Optional: clients without it report the service as unavailable. */
  transcribe?(audio: Buffer, contentType: string, language: 'fr' | 'ht', signal?: AbortSignal): Promise<AITranscription>;
  /** Analysis of a user-supplied document against the corpus. Optional: clients without it report 503. */
  analyzeDocument?(request: AIDocumentAnalysisRequest): Promise<AIAnswerResponse>;
  /** Streaming answer (SSE from the private engine). Optional: clients without it cannot stream. */
  answerStream?(request: AIAnswerRequest, signal: AbortSignal): AsyncGenerator<AIStreamEvent>;
  /** Private RAG administration (demo engine). Optional: clients without it report the service as unavailable. */
  adminRag?<T>(method: 'GET' | 'POST' | 'PATCH', path: AdminRagPath, body?: unknown): Promise<T>;
}

/**
 * Events of a streaming answer. `token` text is provisional and never validated;
 * only `complete` carries a result, which the API validates exactly like /answers.
 * `heartbeat` keeps the connection alive while the model reads the prompt.
 */
export type AIStreamEvent =
  | { event: 'start'; data: { request_id: string } }
  | { event: 'stage'; data: { stage: string; [key: string]: unknown } }
  | { event: 'token'; data: { text: string } }
  | { event: 'complete'; data: AIAnswerResponse }
  | { event: 'error'; data: { code: string; message: string } }
  | { event: 'heartbeat'; data: Record<string, never> };

/** A document sent to the private engine (in memory only, never stored). */
export interface AIDocumentAnalysisRequest {
  question: string;
  language: 'fr' | 'ht';
  filename: string;
  content_base64: string;
}

/** The only AI Engine admin paths the API may call (no caller-controlled path). */
export const ADMIN_RAG_PATHS = ['models', 'settings', 'retrieval-test', 'evaluations'] as const;
export type AdminRagPath = (typeof ADMIN_RAG_PATHS)[number];

export interface AITranscription {
  text: string;
  language: string;
  duration_seconds: number;
  processing_seconds: number;
  model: string;
}

export const AI_ENGINE_CLIENT = Symbol('AI_ENGINE_CLIENT');
