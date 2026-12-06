import { withCacheScope } from './public-api.service';
import type { AnswerRequestDto } from './dto/answer-request.dto';

const request = { question: 'Quel âge pour être Président ?', jurisdictions: ['HT'], language: 'fr' } as unknown as AnswerRequestDto;

describe('answer cache scope (per user)', () => {
  it('adds an opaque per-user SHA-256, never the user id', () => {
    const scoped = withCacheScope(request, 'user-a');
    expect(scoped.cache_scope).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(scoped)).not.toContain('user-a');
    expect(withCacheScope(request, 'user-a').cache_scope).toBe(scoped.cache_scope);
    expect(withCacheScope(request, 'user-b').cache_scope).not.toBe(scoped.cache_scope);
  });

  it('leaves the request unchanged without an authenticated user', () => {
    expect(withCacheScope(request)).toEqual(request);
  });

  it('gives a regeneration a one-off scope and never forwards the flag to the engine', () => {
    const regenerate = { question: request.question, jurisdictions: request.jurisdictions, language: request.language, regenerate: true } as AnswerRequestDto;
    const first = withCacheScope(regenerate, 'user-a');
    expect(first).not.toHaveProperty('regenerate');
    expect(first.cache_scope).toMatch(/^[0-9a-f]{64}$/);
    expect(first.cache_scope).not.toBe(withCacheScope(request, 'user-a').cache_scope);
    expect(withCacheScope(regenerate, 'user-a').cache_scope).not.toBe(first.cache_scope);
    expect(withCacheScope(regenerate).cache_scope).toMatch(/^[0-9a-f]{64}$/);
  });
});
