import type { AIEngineClient } from './ai-answer.contract';
import { HttpAIEngineClient } from './http-ai-engine.client';
import { UnavailableAIEngineClient } from './unavailable-ai-engine.client';
import { validateAIEngineDestination } from './ai-engine-destination';

export interface AIEngineClientConfiguration {
  baseUrl?: string;
  serviceToken?: string;
  allowedHosts?: string[];
  allowedPorts?: number[];
  production: boolean;
  allowLocalhost: boolean;
  answerTimeoutMs?: number;
  analysisTimeoutMs?: number;
}

function timeout(value: number | undefined, fallback: number, name: string): number {
  const resolved = value ?? fallback;
  if (!Number.isFinite(resolved) || resolved < 100 || resolved > 120_000) {
    throw new Error(`${name} must be between 100 and 120000 milliseconds`);
  }
  return resolved;
}

export function createAIEngineClient(options: AIEngineClientConfiguration): AIEngineClient {
  if (!options.baseUrl && !options.serviceToken) return new UnavailableAIEngineClient();
  if (!options.baseUrl || !options.serviceToken) {
    throw new Error('AI_ENGINE_BASE_URL and AI_ENGINE_SERVICE_TOKEN must be configured together');
  }
  const allowedHosts = options.allowedHosts ?? [];
  if (allowedHosts.length === 0 && !options.allowLocalhost) {
    throw new Error('AI_ENGINE_ALLOWED_HOSTS must be configured with AI Engine');
  }
  const allowedPorts = options.allowedPorts ?? (options.production ? [443] : [443, 8443, 3000, 8000]);
  if (allowedPorts.some((port) => !Number.isInteger(port) || port < 1 || port > 65535)) {
    throw new Error('AI_ENGINE_ALLOWED_PORTS must contain valid TCP ports');
  }
  const baseUrl = validateAIEngineDestination({
    baseUrl: options.baseUrl,
    allowedHosts,
    allowedPorts,
    production: options.production,
    allowLocalhost: options.allowLocalhost,
  }).toString().replace(/\/$/, '');
  return new HttpAIEngineClient(
    baseUrl,
    options.serviceToken,
    timeout(options.answerTimeoutMs, 15_000, 'AI_ENGINE_ANSWER_TIMEOUT_MS'),
    timeout(options.analysisTimeoutMs, 30_000, 'AI_ENGINE_ANALYSIS_TIMEOUT_MS'),
  );
}
