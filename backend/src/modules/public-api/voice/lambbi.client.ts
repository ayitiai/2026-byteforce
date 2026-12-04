import {
  BadRequestException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { concatWav } from './wav';

/**
 * Server-side client for the Lambbi Haitian Creole voice API
 * (https://www.lambbi.xyz/en/docs): POST /api/tts and POST /api/asr.
 *
 * - The API key never leaves the backend and is never logged.
 * - Only the answer text or the question audio is sent: no identity.
 * - ASR `correct` and `translate` are never requested (processed by a third
 *   party outside the documented Lambbi pipeline).
 * - Lambbi limits each address to 90 TTS and 30 ASR requests per 10 minutes:
 *   synthesized audio is cached to spare quota and paid minutes.
 */
export interface LambbiOptions {
  apiKey?: string;
  baseUrl: string;
  ttsModel: string;
  ttsVoice: string;
  asrEnabled: boolean;
  timeoutMs: number;
}

export interface LambbiTranscription {
  text: string;
  language: string;
  duration_seconds: number;
  processing_seconds: number;
  model: string;
}

export const LAMBBI_CLIENT = 'LAMBBI_CLIENT';
export const LAMBBI_MAX_TEXT = 1200;
/** Lambbi's host refuses request bodies above about 4.5 MB. */
export const LAMBBI_MAX_AUDIO_BYTES = 4_500_000;
const CACHE_MAX_ENTRIES = 50;

const MESSAGES = {
  unavailable: 'La voix créole est momentanément indisponible.',
  timeout: 'La voix créole n’a pas répondu à temps.',
  misconfigured: 'La voix créole n’est pas correctement configurée sur le serveur.',
  credit: 'Le crédit de la voix créole est épuisé.',
  rateLimited: 'Trop de demandes vocales en peu de temps. Réessayez dans un instant.',
} as const;

/** Splits text into pieces of at most `max` characters, preferring sentence ends. */
export function splitForTts(text: string, max = LAMBBI_MAX_TEXT): Array<{ text: string; continues: boolean }> {
  const sentences = text.match(/[^.!?…]+[.!?…]*\s*/g) ?? [text];
  const pieces: Array<{ text: string; continues: boolean }> = [];
  let current = '';
  const flush = (continues: boolean) => {
    if (current.trim()) pieces.push({ text: current.trim(), continues });
    current = '';
  };
  for (const sentence of sentences) {
    if ((current + sentence).length <= max) {
      current += sentence;
      continue;
    }
    flush(false);
    if (sentence.length <= max) {
      current = sentence;
      continue;
    }
    // A single sentence longer than the limit: cut at spaces, marked as continuing.
    let rest = sentence;
    while (rest.length > max) {
      const cut = rest.lastIndexOf(' ', max) > 0 ? rest.lastIndexOf(' ', max) : max;
      current = rest.slice(0, cut);
      flush(true);
      rest = rest.slice(cut);
    }
    current = rest;
  }
  flush(false);
  return pieces;
}

/** Removes what should not be read aloud: citation markers and Markdown syntax. */
export function speakableText(text: string): string {
  return text
    .replace(/\[\s*\d+(?:\s*,\s*\d+)*\s*\]/g, '')
    .replace(/[*_`#>]+/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export class LambbiClient {
  private readonly cache = new Map<string, Buffer>();

  constructor(private readonly options: LambbiOptions) {
    const url = new URL(options.baseUrl);
    if (url.protocol !== 'https:') throw new Error('LAMBBI_BASE_URL must use https');
  }

  get configured(): boolean {
    return Boolean(this.options.apiKey);
  }

  get asrEnabled(): boolean {
    return this.configured && this.options.asrEnabled;
  }

  /** Synthesizes Haitian Creole speech; returns one WAV file. */
  async speak(text: string): Promise<Buffer> {
    if (!this.configured) throw new ServiceUnavailableException({ code: 'voice_unavailable', message: MESSAGES.misconfigured });
    const clean = speakableText(text);
    if (!clean) throw new BadRequestException('Nothing to read aloud');
    const key = createHash('sha256').update(`${this.options.ttsModel}|${this.options.ttsVoice}|${clean}`).digest('hex');
    const cached = this.cache.get(key);
    if (cached) return cached;
    const segments: Buffer[] = [];
    for (const piece of splitForTts(clean)) {
      const response = await this.request('/api/tts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: piece.text, voice: this.options.ttsVoice, model: this.options.ttsModel, continues: piece.continues }),
      });
      segments.push(Buffer.from(await response.arrayBuffer()));
    }
    const audio = concatWav(segments);
    this.cache.set(key, audio);
    if (this.cache.size > CACHE_MAX_ENTRIES) this.cache.delete(this.cache.keys().next().value as string);
    return audio;
  }

  /** Transcribes Haitian Creole audio (punctuated, never "corrected" or translated). */
  async transcribe(audio: Buffer, contentType: string): Promise<LambbiTranscription> {
    if (!this.asrEnabled) throw new ServiceUnavailableException({ code: 'voice_unavailable', message: MESSAGES.misconfigured });
    if (audio.length > LAMBBI_MAX_AUDIO_BYTES) {
      throw new HttpException({ code: 'audio_too_large', message: 'Enregistrement trop long pour la transcription créole.' }, HttpStatus.PAYLOAD_TOO_LARGE);
    }
    const response = await this.request('/api/asr?lang=ht&punctuate=1', {
      method: 'POST',
      headers: { 'content-type': contentType },
      body: new Uint8Array(audio),
    });
    const body = (await response.json().catch(() => null)) as { text?: unknown; seconds?: unknown; ms?: unknown } | null;
    if (!body || typeof body.text !== 'string') {
      throw new ServiceUnavailableException({ code: 'voice_unavailable', message: MESSAGES.unavailable });
    }
    return {
      text: body.text,
      language: 'ht',
      duration_seconds: typeof body.seconds === 'number' ? body.seconds : 0,
      processing_seconds: typeof body.ms === 'number' ? body.ms / 1000 : 0,
      model: 'lambbi-asr',
    };
  }

  /**
   * One retry on 502/504 or a network error (cold start), as recommended by the
   * provider. No retry after our own timeout: a measured cold start already
   * took 56-71 s, so a second full wait would only double the delay.
   */
  private async request(path: string, init: RequestInit, attempt = 1): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.options.timeoutMs);
    let response: Response;
    try {
      response = await fetch(`${this.options.baseUrl}${path}`, {
        ...init,
        redirect: 'error',
        headers: { ...(init.headers as Record<string, string>), authorization: `Bearer ${this.options.apiKey}` },
        signal: controller.signal,
      });
    } catch {
      if (controller.signal.aborted) {
        throw new ServiceUnavailableException({ code: 'voice_timeout', message: MESSAGES.timeout });
      }
      if (attempt === 1) return this.request(path, init, 2);
      throw new ServiceUnavailableException({ code: 'voice_unavailable', message: MESSAGES.unavailable });
    } finally {
      clearTimeout(timeout);
    }
    if (response.ok) return response;
    if ((response.status === 502 || response.status === 504) && attempt === 1) return this.request(path, init, 2);
    if (response.status === 429) {
      throw new HttpException({ code: 'voice_rate_limited', message: MESSAGES.rateLimited, retry_after: response.headers.get('retry-after') }, HttpStatus.TOO_MANY_REQUESTS);
    }
    if (response.status === 402) throw new ServiceUnavailableException({ code: 'voice_credit_exhausted', message: MESSAGES.credit });
    if (response.status === 401) throw new ServiceUnavailableException({ code: 'voice_unavailable', message: MESSAGES.misconfigured });
    if (response.status === 400 || response.status === 413) throw new BadRequestException('Voice request refused by the provider');
    throw new ServiceUnavailableException({ code: 'voice_unavailable', message: MESSAGES.unavailable });
  }
}
