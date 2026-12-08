import { InternalServerErrorException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { PublicApiService } from './public-api.service';
import { UnavailableAIEngineClient } from './ai-engine/unavailable-ai-engine.client';

describe('PublicApiService', () => {
  const passage = {
    chunkId: 'd6f6c3c4-2da9-43ba-bbde-4c3dafadd5da',
    sourceId: 'c3941d6e-2afe-4e77-97d2-2d2a8248b76d',
    reference: 'article 12',
    content: 'Corpus text',
    chunkIndex: 0,
    rank: 0.8,
    source: {
      title: 'Verified code', sourceType: 'code', domain: 'civil_law',
      jurisdiction: 'HT', language: 'fr', version: '1', inForce: true,
      officialUrl: 'https://example.test/code',
    },
  };
  const search = { searchPassages: jest.fn() };
  const queryBuilder = {
    leftJoin: jest.fn().mockReturnThis(),
    innerJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    addGroupBy: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
    getMany: jest.fn(),
    getRawMany: jest.fn(),
  };
  const chunks = { createQueryBuilder: jest.fn(() => queryBuilder) };
  const sources = { createQueryBuilder: jest.fn(() => queryBuilder) };
  const service = new PublicApiService(search as never, chunks as never, sources as never, new UnavailableAIEngineClient());

  beforeEach(() => jest.clearAllMocks());

  it('discovers only verified and effective corpora using stored chunk counts', async () => {
    queryBuilder.getRawMany.mockResolvedValue([
      { source_type: 'constitution', domain: 'other', source_count: '12', indexed_chunk_count: '20', last_synced_at: new Date('2026-01-01') },
      { source_type: 'code', domain: 'criminal_law', source_count: '8', indexed_chunk_count: '15', last_synced_at: new Date('2026-02-01') },
      { source_type: 'law', domain: 'civil_law', source_count: '3', indexed_chunk_count: '5', last_synced_at: new Date('2026-03-01') },
    ]);
    await expect(service.listCorpora()).resolves.toMatchObject({
      globalAvailable: true,
      corpora: [
        { id: 'CONSTITUTIONAL_RAG', status: 'available', source_count: 12, indexed_chunk_count: 20 },
        { id: 'PENAL_RAG', status: 'available', source_count: 8, indexed_chunk_count: 15 },
        { id: 'GLOBAL_MULTI_CORPUS_RAG', status: 'available' },
      ],
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('source.verificationStatus = :status', { status: 'validated' });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('(source.repealedAt IS NULL OR source.repealedAt > CURRENT_DATE)');
  });

  it('marks empty corpora as empty and disables global search', async () => {
    queryBuilder.getRawMany.mockResolvedValue([]);
    await expect(service.listCorpora()).resolves.toMatchObject({
      globalAvailable: false,
      corpora: [{ status: 'empty' }, { status: 'empty' }, { id: 'GLOBAL_MULTI_CORPUS_RAG', status: 'empty' }],
    });
  });

  it('maps search passages to the frontend article shape without claiming verification', async () => {
    search.searchPassages.mockResolvedValue([passage]);
    await expect(service.search('question')).resolves.toEqual([{
      id: passage.chunkId,
      document_title: 'Verified code',
      document: 'Verified code',
      document_type: 'code',
      jurisdiction: 'HT',
      version: '1',
      publication_date: null,
      effective_date: null,
      verification_status: 'unverified',
      verified: false,
      article_number: 'article 12',
      title: 'article 12',
      chapter: null,
      content: 'Corpus text',
      file_url: 'https://example.test/code',
    }]);
    expect(search.searchPassages).toHaveBeenCalledWith('question', { limit: 20, jurisdiction: 'HT', corpora: undefined });
  });

  it('preserves an empty search result', async () => {
    search.searchPassages.mockResolvedValue([]);
    await expect(service.search('nothing')).resolves.toEqual([]);
  });

  it('returns only current verified article rows and maps the response', async () => {
    queryBuilder.getOne.mockResolvedValue({
      id: passage.chunkId,
      reference: passage.reference,
      content: passage.content,
      source: { title: 'Verified code', officialUrl: passage.source.officialUrl },
    });
    await expect(service.getArticle(passage.chunkId)).resolves.toMatchObject({
      id: passage.chunkId, document_title: 'Verified code', content: 'Corpus text',
      verified: false, verification_status: 'unverified',
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('source.inForce = true');
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('source.verificationStatus = :status', { status: 'validated' });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('(source.publishedAt IS NULL OR source.publishedAt <= CURRENT_DATE)');
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('(source.effectiveFrom IS NULL OR source.effectiveFrom <= CURRENT_DATE)');
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('(source.repealedAt IS NULL OR source.repealedAt > CURRENT_DATE)');
  });

  it('returns 404 for a missing or ineligible article', async () => {
    queryBuilder.getOne.mockResolvedValue(null);
    await expect(service.getArticle(passage.chunkId)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('does not fabricate legal analysis, explanations or answers without an AI engine', async () => {
    await expect(service.analyze({ query: 'legal facts with enough detail' })).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(service.explain({ text: 'legal text' })).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(service.answer({ question: 'question', jurisdictions: ['HT'], language: 'fr' })).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('replaces AI citation metadata with the stored source passage', async () => {
    const aiEngine = {
      answer: jest.fn().mockResolvedValue({
        status: 'success', answer: 'Réponse', jurisdictions: ['HT'], limitations: [],
        citations: [{ source_id: passage.chunkId, document: 'invented title', article: 'invented article' }],
      }),
      analyze: jest.fn(), explain: jest.fn(),
    };
    queryBuilder.getMany.mockResolvedValue([{
      id: passage.chunkId,
      sourceId: passage.sourceId,
      reference: passage.reference,
      content: passage.content,
      createdAt: new Date('2026-02-01T00:00:00Z'),
      source: { title: 'Verified code', sourceType: 'code', jurisdiction: 'HT', version: '1', officialUrl: 'https://example.test/code', verificationStatus: 'validated', publishedAt: null, effectiveFrom: null },
    }]);
    const connectedService = new PublicApiService(search as never, chunks as never, sources as never, aiEngine as never);

    const response = await connectedService.answer({ question: 'question', jurisdictions: ['HT'], language: 'fr' });
    expect(response.citations[0]).toMatchObject({
      document: 'Verified code', article: passage.reference, source_id: passage.chunkId,
      excerpt: passage.content, verified: false, verification_status: 'unverified',
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('source.verificationStatus = :status', { status: 'validated' });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('(source.repealedAt IS NULL OR source.repealedAt > CURRENT_DATE)');
  });

  describe('D-03: no public verification claim without a traceable review decision', () => {
    // The frontend treats a citation as verified when `verified === true` OR
    // `verification_status === 'verified'` (frontend/src/lib/citations.js).
    const claimsVerification = (value: { verified?: unknown; verification_status?: unknown }) =>
      value.verified === true || value.verification_status === 'verified' || value.verification_status === 'validated';

    it('never claims verification in search results, even for legacy "validated" sources', async () => {
      search.searchPassages.mockResolvedValue([passage, { ...passage, chunkId: 'a1b2c3d4-0000-4000-8000-000000000001' }]);
      const results = await service.search('question');
      expect(results).toHaveLength(2);
      expect(results.some(claimsVerification)).toBe(false);
    });

    it('never claims verification for a single article, whatever the legacy flag says', async () => {
      queryBuilder.getOne.mockResolvedValue({
        id: passage.chunkId, reference: passage.reference, content: passage.content,
        source: { title: 'Verified code', officialUrl: null, verificationStatus: 'validated' },
      });
      const article = await service.getArticle(passage.chunkId);
      expect(claimsVerification(article)).toBe(false);
    });

    it('overrides a verification claim supplied by the AI engine in a citation', async () => {
      const aiEngine = {
        answer: jest.fn().mockResolvedValue({
          status: 'success', answer: 'Réponse', jurisdictions: ['HT'], limitations: [],
          citations: [{ source_id: passage.chunkId, verified: true, verification_status: 'verified' }],
        }),
        analyze: jest.fn(), explain: jest.fn(),
      };
      queryBuilder.getMany.mockResolvedValue([{
        id: passage.chunkId, sourceId: passage.sourceId, reference: passage.reference, content: passage.content,
        createdAt: new Date('2026-02-01T00:00:00Z'),
        source: { title: 'Verified code', sourceType: 'code', jurisdiction: 'HT', version: '1', officialUrl: null, verificationStatus: 'validated', publishedAt: null, effectiveFrom: null },
      }]);
      const connectedService = new PublicApiService(search as never, chunks as never, sources as never, aiEngine as never);
      const response = await connectedService.answer({ question: 'question', jurisdictions: ['HT'], language: 'fr' });
      expect(response.citations.some(claimsVerification)).toBe(false);
    });
  });

  it('rejects AI legal answers with ungrounded or unknown citation ids', async () => {
    const aiEngine = {
      answer: jest.fn().mockResolvedValue({
        status: 'success', answer: 'Réponse', jurisdictions: ['HT'], limitations: [],
        citations: [{ source_id: 'not-a-uuid', document: 'unknown' }],
      }),
      analyze: jest.fn(), explain: jest.fn(),
    };
    const connectedService = new PublicApiService(search as never, chunks as never, sources as never, aiEngine as never);
    await expect(connectedService.answer({ question: 'question', jurisdictions: ['HT'], language: 'fr' }))
      .rejects.toBeInstanceOf(InternalServerErrorException);
    expect(queryBuilder.getMany).not.toHaveBeenCalled();
  });

  describe('hackathon demo mode (unverified local corpus)', () => {
    const demoChunk = {
      id: 'd6f6c3c4-2da9-43ba-bbde-4c3dafadd5da', source_id: 'c3941d6e-2afe-4e77-97d2-2d2a8248b76d',
      article_label: 'Article 135', text_normalized: 'Pour être élu Président…', page_start: 31,
      structure_context: ['TITRE V'], title: 'Constitution 1987', corpus_id: 'CONSTITUTIONAL_RAG',
      document_type: 'constitution', document_version: 'demo', official_url: 'https://example.test/c.pdf',
      indexed_at: new Date('2026-12-01T00:00:00Z'),
    };
    const demoChunks = { createQueryBuilder: jest.fn(() => queryBuilder), query: jest.fn() };
    const engine = (result: object) => ({ answer: jest.fn().mockResolvedValue(result), analyze: jest.fn(), explain: jest.fn() });

    describe('keyword search and article lookup on the demo corpus', () => {
      const row = {
        id: demoChunk.id, article_number: '28', article_label: 'Article 28', text_normalized: 'Tout Haïtien a le droit d’exprimer…',
        page_start: 9, structure_context: ['TITRE III', 'Chapitre II'], title: 'Constitution 1987', document_type: 'constitution',
        document_version: 'OCR non relu', official_url: 'https://example.test/c.pdf', applicability_note: 'Applicabilité non vérifiée.',
      };
      const demoService = () => new PublicApiService(search as never, demoChunks as never, sources as never, new UnavailableAIEngineClient(), true);

      it('searches the demo schema, not the official tables, and never claims verification', async () => {
        demoChunks.query.mockResolvedValueOnce([row]);
        const results = await demoService().search('liberté', { corpora: ['GLOBAL_MULTI_CORPUS_RAG', 'CONSTITUTIONAL_RAG'] });
        expect(search.searchPassages).not.toHaveBeenCalled();
        const [sql, params] = demoChunks.query.mock.calls[0];
        expect(sql).toContain('FROM demo.chunk');
        expect(sql).toContain("plainto_tsquery('french', $1)");
        expect(params).toEqual(['liberté', 20, ['CONSTITUTIONAL_RAG']]);
        expect(results).toEqual([expect.objectContaining({
          id: row.id, document: 'Constitution 1987', article_number: '28', title: 'Article 28', chapter: 'Chapitre II',
          content: row.text_normalized, file_url: row.official_url, applicability_note: 'Applicabilité non vérifiée.', page: 9,
          verified: false, verification_status: 'unverified',
        })]);
      });

      it('searches every demo corpus for global search and drops non-https or missing links', async () => {
        demoChunks.query.mockResolvedValueOnce([{ ...row, article_number: null, article_label: 'Page PDF 12', official_url: null }]);
        const [result] = await demoService().search('vol');
        expect(demoChunks.query.mock.calls[0][1]).toEqual(['vol', 20, []]);
        expect(result).toMatchObject({ article_number: '', title: 'Page PDF 12', file_url: null });
      });

      it('returns nothing for a blank query or another jurisdiction without querying', async () => {
        await expect(demoService().search('   ')).resolves.toEqual([]);
        await expect(demoService().search('vol', { jurisdiction: 'FR' as never })).resolves.toEqual([]);
        expect(demoChunks.query).not.toHaveBeenCalled();
      });

      it('reads one demo passage by id and answers 404 when it is not in the demo corpus', async () => {
        demoChunks.query.mockResolvedValueOnce([row]).mockResolvedValueOnce([]);
        await expect(demoService().getArticle(row.id)).resolves.toMatchObject({ id: row.id, title: 'Article 28', verified: false });
        expect(demoChunks.query.mock.calls[0][0]).toContain('WHERE c.id = $1::uuid');
        await expect(demoService().getArticle(row.id)).rejects.toBeInstanceOf(NotFoundException);
        expect(queryBuilder.getOne).not.toHaveBeenCalled();
      });
    });

    it('accepts an explicit abstention without citations', async () => {
      const demo = new PublicApiService(search as never, demoChunks as never, sources as never, engine({
        status: 'partial', code: 'insufficient_evidence', answer: 'Aucune réponse fiable.', jurisdictions: ['HT'], limitations: [], citations: [],
      }) as never, true);
      await expect(demo.answer({ question: 'q', jurisdictions: ['HT'], language: 'fr' })).resolves.toMatchObject({ citations: [] });
    });

    it('accepts a clarification request from the engine without citations', async () => {
      const demo = new PublicApiService(search as never, demoChunks as never, sources as never, engine({
        status: 'partial', code: 'clarification_required', answer: 'De quel texte parlez-vous ?', jurisdictions: ['HT'], limitations: ['Article sans loi'], citations: [],
      }) as never, true);
      await expect(demo.answer({ question: 'Que dit l’article 12 ?', jurisdictions: ['HT'], language: 'fr' }))
        .resolves.toMatchObject({ code: 'clarification_required', answer: 'De quel texte parlez-vous ?', citations: [] });
    });

    it('still rejects a non-abstaining answer without citations', async () => {
      const demo = new PublicApiService(search as never, demoChunks as never, sources as never, engine({
        status: 'success', answer: 'Réponse', jurisdictions: ['HT'], limitations: [], citations: [],
      }) as never, true);
      await expect(demo.answer({ question: 'q', jurisdictions: ['HT'], language: 'fr' })).rejects.toBeInstanceOf(InternalServerErrorException);
    });

    it('resolves demo citations from the demo schema and never marks them verified', async () => {
      demoChunks.query.mockResolvedValueOnce([demoChunk]);
      const demo = new PublicApiService(search as never, demoChunks as never, sources as never, engine({
        status: 'success', answer: 'Réponse [1]', jurisdictions: ['HT'], limitations: [],
        citations: [{ source_id: demoChunk.id, relevance_score: 0.5, verified: true, verification_status: 'verified' }],
      }) as never, true);
      const response = await demo.answer({ question: 'q', jurisdictions: ['HT'], language: 'fr' });
      expect(response.citations[0]).toMatchObject({
        document: 'Constitution 1987', article: 'Article 135', page: 31, verified: false,
        verification_status: 'unverified', legal_status: 'to_be_verified',
      });
      expect(demoChunks.query.mock.calls[0][0]).toContain('FROM demo.chunk');
    });

    it('rejects a demo citation that is not in the demo corpus', async () => {
      demoChunks.query.mockResolvedValueOnce([]);
      const demo = new PublicApiService(search as never, demoChunks as never, sources as never, engine({
        status: 'success', answer: 'Réponse', jurisdictions: ['HT'], limitations: [], citations: [{ source_id: demoChunk.id }],
      }) as never, true);
      await expect(demo.answer({ question: 'q', jurisdictions: ['HT'], language: 'fr' })).rejects.toBeInstanceOf(InternalServerErrorException);
    });

    it('explains a text through the grounded answer pipeline, with verified citations', async () => {
      demoChunks.query.mockResolvedValueOnce([demoChunk]);
      const demoEngine = engine({
        status: 'success', answer: 'Ce texte fixe les conditions [1].', jurisdictions: ['HT'], limitations: ['Démonstration'],
        citations: [{ source_id: demoChunk.id }],
      });
      const demo = new PublicApiService(search as never, demoChunks as never, sources as never, demoEngine as never, true);
      const response = await demo.explain({ text: 'Pour être élu Président…', language: 'ht', reference: 'Article 135' });
      expect(response).toMatchObject({ explanation: 'Ce texte fixe les conditions [1].', limitations: ['Démonstration'] });
      expect(response.citations?.[0]).toMatchObject({ article: 'Article 135', verified: false });
      const sent = demoEngine.answer.mock.calls[0][0];
      expect(sent).toMatchObject({ jurisdictions: ['HT'], language: 'ht' });
      expect(sent.question).toContain('Article 135');
      expect(sent.question).toContain('Pour être élu Président…');
      expect(demoEngine.explain).not.toHaveBeenCalled();
    });

    describe('Claude post-processing', () => {
      const claude = (overrides: object = {}) => {
        const processor = {
          configured: true,
          model: 'claude-sonnet-5-5',
          features: ['translate', 'voice', 'regenerate'],
          review: jest.fn().mockResolvedValue({ answer: '**En bref** : il faut 35 ans [1].', review: { scores: { relevance: 5 }, critical_errors: [], weaknesses: [], model: 'claude-sonnet-5-5' } }),
          analyze: jest.fn().mockResolvedValue({ legal_analysis: 'Appuyé par [1].', model: 'claude-opus-5-5', requires_human_review: true, final_status: 'APPROVED_WITH_LIMITATIONS' }),
          // Question (to French) then answer (to Kreyòl).
          translate: jest.fn((_text: string, target: string) => Promise.resolve(target === 'fr' ? 'Quel âge faut-il ?' : 'Fò w gen 35 an [1].')),
          ...overrides,
        };
        // Like the real processor: a feature is on only when Claude is configured.
        return { ...processor, enabled: jest.fn((feature: string) => processor.configured && processor.features.includes(feature)) };
      };
      const engineResult = (warnings: object[] = []) => ({
        status: 'success', answer: 'Il faut 35 ans [1].', jurisdictions: ['HT'], limitations: [], warnings,
        citations: [{ source_id: demoChunk.id }],
      });
      const buildWith = (result: object, processor: object) => {
        const aiEngine = engine(result);
        return { aiEngine, service: new PublicApiService(search as never, demoChunks as never, sources as never, aiEngine as never, true, undefined, undefined, processor as never) };
      };
      const build = (result: object, processor: object) => buildWith(result, processor).service;

      it('structures and analyzes a regenerated answer against its verified passages, keeping the RAG answer', async () => {
        demoChunks.query.mockResolvedValueOnce([demoChunk]);
        const processor = claude();
        const response = await build(engineResult(), processor).answer({ question: 'Âge ?', jurisdictions: ['HT'], language: 'fr', regenerate: true });
        expect(response).toMatchObject({
          answer: '**En bref** : il faut 35 ans [1].',
          original_answer: 'Il faut 35 ans [1].',
          analysis: { legal_analysis: 'Appuyé par [1].', requires_human_review: true },
          review: { scores: { relevance: 5 } },
          postprocessing: { provider: 'claude', tasks: ['review', 'structure', 'analyze'], models: ['claude-opus-5-5', 'claude-sonnet-5-5'] },
        });
        expect(processor.analyze).toHaveBeenCalledWith('Âge ?', 'Il faut 35 ans [1].', [
          { number: 1, source_id: demoChunk.id, document: 'Constitution 1987', article: 'Article 135', page: 31, version: 'demo', legal_status: 'to_be_verified', verified: false, excerpt: 'Pour être élu Président…' },
        ]);
        expect(processor.translate).not.toHaveBeenCalled();
        expect(response.warnings ?? []).toEqual([]);
      });

      it('shows the final gate as a warning when the audit requires a revision or blocks the answer', async () => {
        demoChunks.query.mockResolvedValueOnce([demoChunk]).mockResolvedValueOnce([demoChunk]);
        const audit = (final_status: string) => claude({ analyze: jest.fn().mockResolvedValue({ legal_analysis: 'x', model: 'claude-opus-5-5', final_status }) });
        const revision = await build(engineResult(), audit('REQUIRES_REVISION')).answer({ question: 'q', jurisdictions: ['HT'], language: 'fr', regenerate: true });
        expect(revision.warnings).toEqual([expect.objectContaining({ type: 'claude_requires_revision' })]);
        const blocked = await build(engineResult(), audit('BLOCKED')).answer({ question: 'q', jurisdictions: ['HT'], language: 'fr', regenerate: true });
        expect(blocked.warnings).toEqual([expect.objectContaining({ type: 'claude_blocked' })]);
      });

      it('keeps the review scores even when the revised answer fails the checks', async () => {
        demoChunks.query.mockResolvedValueOnce([demoChunk]);
        const processor = claude({ review: jest.fn().mockResolvedValue({ answer: null, review: { scores: { relevance: 2 }, critical_errors: ['Article inventé'], weaknesses: [], model: 'claude-sonnet-5-5' } }) });
        const response = await build(engineResult(), processor).answer({ question: 'q', jurisdictions: ['HT'], language: 'fr', regenerate: true });
        expect(response.answer).toBe('Il faut 35 ans [1].');
        expect(response).not.toHaveProperty('original_answer');
        expect(response.review?.critical_errors).toEqual(['Article inventé']);
      });

      it('leaves a first answer untouched', async () => {
        demoChunks.query.mockResolvedValueOnce([demoChunk]);
        const processor = claude();
        const response = await build(engineResult(), processor).answer({ question: 'q', jurisdictions: ['HT'], language: 'fr' });
        expect(response.answer).toBe('Il faut 35 ans [1].');
        expect(response).not.toHaveProperty('postprocessing');
        expect(processor.review).not.toHaveBeenCalled();
      });

      it('translates a Kreyòl answer the engine left in French, and swaps the warning', async () => {
        demoChunks.query.mockResolvedValueOnce([demoChunk]);
        const fallback = { type: 'language_fallback', message: 'présentée en français' };
        const response = await build(engineResult([{ type: 'demo_unverified', message: 'démo' }, fallback]), claude())
          .answer({ question: 'q', jurisdictions: ['HT'], language: 'ht' });
        expect(response.answer).toBe('Fò w gen 35 an [1].');
        expect(response.original_answer).toBe('Il faut 35 ans [1].');
        expect(response.warnings?.map((warning) => typeof warning === 'string' ? warning : warning.type)).toEqual(['demo_unverified', 'machine_translation']);
      });

      it('keeps the RAG answer and its warnings when Claude fails or is not configured', async () => {
        demoChunks.query.mockResolvedValueOnce([demoChunk]).mockResolvedValueOnce([demoChunk]);
        const fallback = { type: 'language_fallback', message: 'présentée en français' };
        const failing = claude({ review: jest.fn().mockResolvedValue(null), analyze: jest.fn().mockResolvedValue(null), translate: jest.fn().mockResolvedValue(null) });
        const failed = await build(engineResult([fallback]), failing).answer({ question: 'q', jurisdictions: ['HT'], language: 'ht', regenerate: true });
        expect(failed).toMatchObject({ answer: 'Il faut 35 ans [1].', warnings: [fallback] });
        expect(failed).not.toHaveProperty('original_answer');
        const off = await build(engineResult([fallback]), claude({ configured: false })).answer({ question: 'q', jurisdictions: ['HT'], language: 'ht', regenerate: true });
        expect(off.answer).toBe('Il faut 35 ans [1].');
      });

      it('analyzes a partial answer (article mentioned outside the cited passages)', async () => {
        demoChunks.query.mockResolvedValueOnce([demoChunk]);
        const processor = claude();
        const partial = { ...engineResult([{ type: 'unsupported_reference', message: 'Article 149 à vérifier.' }]), status: 'partial' };
        const response = await build(partial, processor).answer({ question: 'q', jurisdictions: ['HT'], language: 'fr', regenerate: true });
        expect(response.status).toBe('partial');
        expect(response.analysis).toBeDefined();
        expect(processor.analyze).toHaveBeenCalled();
      });

      it('never reviews or analyzes an abstention', async () => {
        const processor = claude();
        await build({ status: 'partial', code: 'insufficient_evidence', answer: 'Aucune réponse fiable.', jurisdictions: ['HT'], limitations: [], citations: [] }, processor)
          .answer({ question: 'q', jurisdictions: ['HT'], language: 'fr', regenerate: true });
        expect(processor.review).not.toHaveBeenCalled();
        expect(processor.analyze).not.toHaveBeenCalled();
        expect(processor.translate).not.toHaveBeenCalled();
      });

      describe('Kreyòl questions answered in French by the engine, then translated', () => {
        it('sends the engine a French question and request, and translates the answer to Kreyòl', async () => {
          demoChunks.query.mockResolvedValueOnce([demoChunk]);
          const processor = claude();
          const { aiEngine, service } = buildWith(engineResult([{ type: 'demo_unverified', message: 'démo' }]), processor);
          const response = await service.answer({ question: 'Ki laj pou w genyen ?', jurisdictions: ['HT'], language: 'ht' });
          expect(processor.translate).toHaveBeenNthCalledWith(1, 'Ki laj pou w genyen ?', 'fr');
          expect(aiEngine.answer.mock.calls[0][0]).toMatchObject({ question: 'Quel âge faut-il ?', language: 'fr' });
          expect(processor.translate).toHaveBeenNthCalledWith(2, 'Il faut 35 ans [1].', 'ht');
          expect(response).toMatchObject({
            answer: 'Fò w gen 35 an [1].',
            original_answer: 'Il faut 35 ans [1].',
            postprocessing: { provider: 'claude', tasks: ['translate'] },
          });
          expect(response.warnings?.map((warning) => typeof warning === 'string' ? warning : warning.type)).toEqual(['demo_unverified', 'machine_translation']);
        });

        it('keeps the Kreyòl question when its translation fails, and says so when the answer stays in French', async () => {
          demoChunks.query.mockResolvedValueOnce([demoChunk]);
          const processor = claude({ translate: jest.fn().mockResolvedValue(null) });
          const { aiEngine, service } = buildWith(engineResult(), processor);
          const response = await service.answer({ question: 'Ki laj ?', jurisdictions: ['HT'], language: 'ht' });
          expect(aiEngine.answer.mock.calls[0][0]).toMatchObject({ question: 'Ki laj ?', language: 'fr' });
          expect(response.answer).toBe('Il faut 35 ans [1].');
          expect(response.warnings).toEqual([expect.objectContaining({ type: 'language_fallback' })]);
        });

        it('translates an abstention without reviewing it', async () => {
          const processor = claude({ translate: jest.fn((_text: string, target: string) => Promise.resolve(target === 'fr' ? 'q' : 'Pa gen repons ki fyab.')) });
          const response = await build({ status: 'partial', code: 'insufficient_evidence', answer: 'Aucune réponse fiable.', jurisdictions: ['HT'], limitations: [], citations: [] }, processor)
            .answer({ question: 'q', jurisdictions: ['HT'], language: 'ht', regenerate: true });
          expect(response).toMatchObject({ answer: 'Pa gen repons ki fyab.', original_answer: 'Aucune réponse fiable.', code: 'insufficient_evidence' });
          expect(processor.review).not.toHaveBeenCalled();
        });

        it('sends the Kreyòl request unchanged when Claude translation is off', async () => {
          demoChunks.query.mockResolvedValueOnce([demoChunk]);
          const processor = claude({ features: ['voice'] });
          const { aiEngine, service } = buildWith(engineResult(), processor);
          const response = await service.answer({ question: 'Ki laj ?', jurisdictions: ['HT'], language: 'ht' });
          expect(aiEngine.answer.mock.calls[0][0]).toMatchObject({ question: 'Ki laj ?', language: 'ht' });
          expect(processor.translate).not.toHaveBeenCalled();
          expect(response.answer).toBe('Il faut 35 ans [1].');
        });
      });
    });

    it('rejects an explanation whose citation is not in the demo corpus', async () => {
      demoChunks.query.mockResolvedValueOnce([]);
      const demo = new PublicApiService(search as never, demoChunks as never, sources as never, engine({
        status: 'success', answer: 'Explication', jurisdictions: ['HT'], limitations: [], citations: [{ source_id: demoChunk.id }],
      }) as never, true);
      await expect(demo.explain({ text: 'texte' })).rejects.toBeInstanceOf(InternalServerErrorException);
    });

    describe('streaming answers', () => {
      const streamingEngine = (events: object[]) => ({
        answer: jest.fn(), analyze: jest.fn(), explain: jest.fn(),
        answerStream: jest.fn(async function* () { yield* events as never[]; }),
      });
      const collect = async (service: PublicApiService, signal = new AbortController().signal) => {
        const events = [];
        for await (const event of service.answerStream({ question: 'q', jurisdictions: ['HT'], language: 'fr' }, signal)) events.push(event);
        return events;
      };

      it('relays provisional tokens and validates the final result exactly like /answers', async () => {
        demoChunks.query.mockResolvedValueOnce([demoChunk]);
        const demo = new PublicApiService(search as never, demoChunks as never, sources as never, streamingEngine([
          { event: 'start', data: { request_id: 'r' } },
          { event: 'stage', data: { stage: 'generating' } },
          { event: 'token', data: { text: 'Pour être élu ' } },
          { event: 'complete', data: {
            status: 'success', answer: 'Réponse [1]', jurisdictions: ['HT'], limitations: [],
            citations: [{ source_id: demoChunk.id, verified: true, verification_status: 'verified' }],
          } },
        ]) as never, true);
        const events = await collect(demo);
        expect(events.map((e) => e.event)).toEqual(['start', 'stage', 'token', 'complete']);
        const final = events[3].data as { citations: object[] };
        // Same verification as the classic route: resolved from the demo corpus, never "verified".
        expect(final.citations[0]).toMatchObject({ article: 'Article 135', verified: false, verification_status: 'unverified' });
      });

      it('turns an ungrounded final result into an error event, not an answer', async () => {
        const demo = new PublicApiService(search as never, demoChunks as never, sources as never, streamingEngine([
          { event: 'token', data: { text: 'Réponse' } },
          { event: 'complete', data: { status: 'success', answer: 'Réponse', jurisdictions: ['HT'], limitations: [], citations: [] } },
        ]) as never, true);
        const events = await collect(demo);
        expect(events.at(-1)).toEqual({ event: 'error', data: expect.objectContaining({ code: 'ai_engine_bad_response' }) });
        expect(events.some((e) => e.event === 'complete')).toBe(false);
      });

      it('reports an interrupted or timed-out stream as an error, never as complete', async () => {
        const cut = new PublicApiService(search as never, demoChunks as never, sources as never,
          streamingEngine([{ event: 'token', data: { text: 'Début' } }]) as never, true);
        expect((await collect(cut)).at(-1)).toEqual({ event: 'error', data: expect.objectContaining({ code: 'stream_incomplete' }) });
        const aborted = new AbortController();
        aborted.abort();
        expect((await collect(cut, aborted.signal)).at(-1)).toEqual({ event: 'error', data: expect.objectContaining({ code: 'stream_timeout' }) });
      });

      it('relays only the safe code and message of an engine error', async () => {
        const demo = new PublicApiService(search as never, demoChunks as never, sources as never, streamingEngine([
          { event: 'error', data: { code: 'llm_unavailable', message: 'Indisponible.', detail: 'stack trace' } },
        ]) as never, true);
        expect(await collect(demo)).toEqual([{ event: 'error', data: { code: 'llm_unavailable', message: 'Indisponible.' } }]);
      });
    });

    it('refuses transcription outside demo mode and for unsupported audio', async () => {
      const transcribe = jest.fn().mockResolvedValue({ text: 'bonjour', language: 'fr', duration_seconds: 1, processing_seconds: 1, model: 'm' });
      const client = { answer: jest.fn(), analyze: jest.fn(), explain: jest.fn(), transcribe };
      const off = new PublicApiService(search as never, demoChunks as never, sources as never, client as never, false);
      await expect(off.transcribe(Buffer.from('a'), 'audio/webm', 'fr')).rejects.toBeInstanceOf(ServiceUnavailableException);
      const on = new PublicApiService(search as never, demoChunks as never, sources as never, client as never, true);
      await expect(on.transcribe(Buffer.from('a'), 'text/plain', 'fr')).rejects.toThrow('Unsupported audio format');
      await expect(on.transcribe(Buffer.from('a'), 'audio/webm;codecs=opus', 'de')).rejects.toThrow('language must be fr or ht');
      await expect(on.transcribe(Buffer.from('a'), 'audio/webm;codecs=opus', 'ht')).resolves.toMatchObject({ text: 'bonjour' });
    });
  });
});
