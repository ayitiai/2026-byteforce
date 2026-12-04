import {
  BadRequestException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { speakableText } from './lambbi.client';

/**
 * Server-side client for OpenAI speech, French only, used by the voice
 * conversation: POST /v1/audio/transcriptions (listening) and
 * POST /v1/audio/speech (speaking).
 *
 * OpenAI never writes the answer: the question is answered by the JuriPredict
 * RAG (sources, citation checks, warnings). Only the recorded question and the
 * validated answer text are sent; no identity. The key never leaves the
 * backend and is never logged.
 */
export interface OpenAISpeechOptions {
  apiKey?: string;
  enabled: boolean;
  ttsModel: string;
  ttsVoice: string;
  sttModel: string;
  timeoutMs: number;
}

export const OPENAI_SPEECH_CLIENT = 'OPENAI_SPEECH_CLIENT';
const API_URL = 'https://api.openai.com/v1';
/** The speech endpoint accepts at most 4,096 characters. */
export const OPENAI_TTS_MAX_TEXT = 4000;
/** The transcription endpoint accepts files up to 25 MB. */
const MAX_AUDIO_BYTES = 25_000_000;
const CACHE_MAX_ENTRIES = 50;
const AUDIO_EXTENSIONS: Record<string, string> = { webm: 'webm', ogg: 'ogg', wav: 'wav', mpeg: 'mp3', mp4: 'mp4', 'x-m4a': 'm4a' };

const MESSAGES = {
  unavailable: 'La voix française est momentanément indisponible.',
  timeout: 'La voix française n’a pas répondu à temps.',
  misconfigured: 'La voix française n’est pas configurée sur le serveur.',
  credit: 'Le crédit du service de voix française est épuisé.',
  rateLimited: 'Trop de demandes vocales en peu de temps. Réessayez dans un instant.',
} as const;

/** Keeps whole sentences up to the provider limit. */
export function truncateForSpeech(text: string, max = OPENAI_TTS_MAX_TEXT): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return end > max / 2 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : max);
}

export class OpenAISpeechClient {
  private readonly cache = new Map<string, Buffer>();

  constructor(private readonly options: OpenAISpeechOptions) {}

  get configured(): boolean {
    return this.options.enabled && Boolean(this.options.apiKey);
  }

  /** French speech for a validated answer; returns a WAV file. */
  async speak(text: string): Promise<Buffer> {
    if (!this.configured) throw new ServiceUnavailableException({ code: 'voice_unavailable', message: MESSAGES.misconfigured });
    const clean = truncateForSpeech(speakableText(text));
    if (!clean) throw new BadRequestException('Nothing to read aloud');
    const key = createHash('sha256').update(`${this.options.ttsModel}|${this.options.ttsVoice}|${clean}`).digest('hex');
    const cached = this.cache.get(key);
    if (cached) return cached;
    const response = await this.request('/audio/speech', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: this.options.ttsModel,
        voice: this.options.ttsVoice,
        input: clean,
        response_format: 'wav',
        instructions: 'Lis en français, d’un ton calme, neutre et posé, comme un assistant d’information juridique.',
      }),
    });
    const audio = Buffer.from(await response.arrayBuffer());
    this.cache.set(key, audio);
    if (this.cache.size > CACHE_MAX_ENTRIES) this.cache.delete(this.cache.keys().next().value as string);
    return audio;
  }

  /** Transcribes a French spoken question. */
  async transcribe(audio: Buffer, contentType: string) {
    if (!this.configured) throw new ServiceUnavailableException({ code: 'voice_unavailable', message: MESSAGES.misconfigured });
    if (audio.length > MAX_AUDIO_BYTES) {
      throw new HttpException({ code: 'audio_too_large', message: 'Enregistrement trop long pour la transcription.' }, HttpStatus.PAYLOAD_TOO_LARGE);
    }
    const subtype = contentType.split(';')[0].trim().split('/')[1] ?? '';
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(audio)], { type: contentType.split(';')[0] }), `question.${AUDIO_EXTENSIONS[subtype] ?? 'webm'}`);
    form.append('model', this.options.sttModel);
    form.append('language', 'fr');
    form.append('response_format', 'json');
    const started = Date.now();
    const response = await this.request('/audio/transcriptions', { method: 'POST', body: form });
    const body = (await response.json().catch(() => null)) as { text?: unknown } | null;
    if (!body || typeof body.text !== 'string') {
      throw new ServiceUnavailableException({ code: 'voice_unavailable', message: MESSAGES.unavailable });
    }
    return {
      text: body.text.trim(),
      language: 'fr',
      duration_seconds: 0,
      processing_seconds: (Date.now() - started) / 1000,
      model: this.options.sttModel,
    };
  }

  private async request(path: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.options.timeoutMs);
    let response: Response;
    try {
      response = await fetch(`${API_URL}${path}`, {
        ...init,
        redirect: 'error',
        headers: { ...(init.headers as Record<string, string> | undefined), authorization: `Bearer ${this.options.apiKey}` },
        signal: controller.signal,
      });
    } catch {
      throw new ServiceUnavailableException(
        controller.signal.aborted
          ? { code: 'voice_timeout', message: MESSAGES.timeout }
          : { code: 'voice_unavailable', message: MESSAGES.unavailable },
      );
    } finally {
      clearTimeout(timeout);
    }
    if (response.ok) return response;
    if (response.status === 429) {
      // OpenAI also answers 429 when the account has no credit left.
      const body = (await response.json().catch(() => null)) as { error?: { code?: unknown; type?: unknown } } | null;
      const reason = `${String(body?.error?.code ?? '')} ${String(body?.error?.type ?? '')}`;
      if (/insufficient_quota|credit_balance/.test(reason)) {
        throw new ServiceUnavailableException({ code: 'voice_credit_exhausted', message: MESSAGES.credit });
      }
      throw new HttpException({ code: 'voice_rate_limited', message: MESSAGES.rateLimited }, HttpStatus.TOO_MANY_REQUESTS);
    }
    if (response.status === 401 || response.status === 403) {
      throw new ServiceUnavailableException({ code: 'voice_unavailable', message: MESSAGES.misconfigured });
    }
    if (response.status === 400 || response.status === 413) throw new BadRequestException('Voice request refused by the provider');
    throw new ServiceUnavailableException({ code: 'voice_unavailable', message: MESSAGES.unavailable });
  }
}
