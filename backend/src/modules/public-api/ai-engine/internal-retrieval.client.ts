import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type {
  InternalRetrievalRequestV1,
  InternalRetrievalResponseV1,
} from '../../legal-source/contracts/legal-document-metadata-v1';
import { LEGAL_DOCUMENT_TYPES, validateInternalRetrievalResponseV1 } from '../../legal-source/contracts/legal-document-metadata-v1';
import { validateAIEngineDestination, type AIEngineDestinationOptions } from './ai-engine-destination';

const RETRIEVAL_PATH = '/internal/v1/retrieve';
const MAX_TIMEOUT_MS = 120_000;

export interface InternalRetrievalClientOptions extends Omit<AIEngineDestinationOptions, 'baseUrl'> {
  readonly baseUrl: string;
  readonly serviceToken: string;
  readonly timeoutMs?: number;
}

/** Private service-to-service retrieval transport. It is intentionally not registered on a public route. */
export class InternalRetrievalClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(
    private readonly serviceToken: string,
    options: InternalRetrievalClientOptions,
  ) {
    this.baseUrl = validateAIEngineDestination(options).toString().replace(/\/$/, '');
    this.timeoutMs = options.timeoutMs ?? 15_000;
    if (!serviceToken.trim()) throw new Error('AI_ENGINE_SERVICE_TOKEN is required');
    if (!Number.isInteger(this.timeoutMs) || this.timeoutMs < 100 || this.timeoutMs > MAX_TIMEOUT_MS) {
      throw new Error('AI_ENGINE_RETRIEVAL_TIMEOUT_MS must be between 100 and 120000 milliseconds');
    }
  }

  async retrieve(request: unknown, callerSignal?: AbortSignal): Promise<InternalRetrievalResponseV1> {
    const validatedRequest = validateInternalRetrievalRequestV1(request);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    const abortFromCaller = () => controller.abort();
    callerSignal?.addEventListener('abort', abortFromCaller, { once: true });
    if (callerSignal?.aborted) controller.abort();

    try {
      const response = await fetch(`${this.baseUrl}${RETRIEVAL_PATH}`, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          authorization: `Bearer ${this.serviceToken}`,
          'content-type': 'application/json',
          'x-request-id': randomUUID(),
        },
        body: JSON.stringify(validatedRequest),
        signal: controller.signal,
      });
      if (response.status === 429 || response.status >= 500) {
        throw unavailable();
      }
      if (!response.ok) throw badResponse();

      let body: unknown;
      try {
        body = await response.json();
      } catch {
        throw badResponse();
      }
      try {
        return validateInternalRetrievalResponseV1(body);
      } catch {
        throw badResponse();
      }
    } catch (error) {
      if (error instanceof ServiceUnavailableException || error instanceof BadGatewayException) throw error;
      throw unavailable();
    } finally {
      clearTimeout(timeout);
      callerSignal?.removeEventListener('abort', abortFromCaller);
    }
  }
}

export function validateInternalRetrievalRequestV1(value: unknown): InternalRetrievalRequestV1 {
  if (!isRecord(value)) throw new TypeError('Retrieval request must be an object');
  const allowed = ['contract_version', 'query', 'jurisdictions', 'document_types', 'language', 'as_of', 'top_k'];
  if (Object.keys(value).some((key) => !allowed.includes(key))) throw new TypeError('Unexpected retrieval request field');
  if (value.contract_version !== 'legal-retrieval/v1') throw new TypeError('Unsupported retrieval contract version');
  if (typeof value.query !== 'string' || value.query.length < 1 || value.query.length > 500 ||
    !value.query.trim() || !/[\p{L}\p{N}]/u.test(value.query)) {
    throw new TypeError('query must contain 1 to 500 characters and at least one letter or number');
  }
  if (value.jurisdictions !== undefined &&
    (!Array.isArray(value.jurisdictions) || value.jurisdictions.length !== 1 || value.jurisdictions[0] !== 'HT')) {
    throw new TypeError('jurisdictions must contain only HT');
  }
  if (!['ht', 'fr', 'en'].includes(String(value.language))) throw new TypeError('Unsupported retrieval language');
  if (value.document_types !== undefined && value.document_types !== null &&
    (!Array.isArray(value.document_types) || value.document_types.length > 8 ||
      value.document_types.some((item) => !LEGAL_DOCUMENT_TYPES.includes(item as (typeof LEGAL_DOCUMENT_TYPES)[number])))) {
    throw new TypeError('Unsupported retrieval document type');
  }
  const asOf = value.as_of ?? new Date().toISOString().slice(0, 10);
  if (typeof asOf !== 'string' || !isIsoDate(asOf)) throw new TypeError('as_of must be a valid YYYY-MM-DD date');
  const topK = value.top_k ?? 10;
  if (!Number.isInteger(topK) || Number(topK) < 1 || Number(topK) > 50) {
    throw new TypeError('top_k must be an integer between 1 and 50');
  }
  return {
    contract_version: 'legal-retrieval/v1',
    query: value.query,
    jurisdictions: ['HT'],
    document_types: value.document_types as InternalRetrievalRequestV1['document_types'],
    language: value.language as InternalRetrievalRequestV1['language'],
    as_of: asOf,
    top_k: Number(topK),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function unavailable(): ServiceUnavailableException {
  return new ServiceUnavailableException({
    code: 'ai_engine_unavailable',
    message: 'Le moteur de recherche est momentanément indisponible.',
  });
}

function badResponse(): BadGatewayException {
  return new BadGatewayException({
    code: 'ai_engine_bad_response',
    message: 'Le moteur de recherche a retourné une réponse invalide.',
  });
}
