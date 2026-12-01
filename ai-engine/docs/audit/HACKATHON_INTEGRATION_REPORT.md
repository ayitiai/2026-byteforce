# JuriPredict — Hackathon AI integration report

**Date:** 2026-12-01 · **Branch:** `feat/hackathon-demo` · **Deadline:** 2026-12-04
**Mode:** local, unverified demo (`AI_ENGINE_DEMO_MODE=unverified_local_demo`). No production deployment.
**Governance:** `AI_3F_BLOCKED_APPROVAL` unchanged. No AI.3F decision, eligibility flag or official schema was modified.

---

## 1. Decisions taken by the project owner (2026-11-30)

| Topic | Decision |
|---|---|
| LLM | Local Qwen via Ollama |
| Answer generation | "Demo mode", labelled *not legally verified*, local only |
| Index | Local PostgreSQL (Docker) |
| Installs allowed | Tesseract OCR, faster-whisper, LLM provider runtime. Piper TTS was **not** authorized, so text-to-speech uses the browser. |

## 2. What was built

```text
React (localhost:5174)
  → NestJS /api/v1/answers, /corpora, /voice/transcribe   (Supabase auth, demo citation check)
      → FastAPI private engine (127.0.0.1:8000, bearer token)
          ├─ E5-small query embedding (pinned revision, local cache)
          ├─ PostgreSQL 17 + pgvector, schema "demo" (127.0.0.1:55433, *_test DB)
          │     dense cosine + French full-text (OR query) + exact-article pinning → RRF (top 4)
          ├─ Ollama qwen2.5:3b (127.0.0.1:11434), JSON-schema output
          ├─ answer validation: citations ⊆ provided sources, unknown article mentions flagged,
          │     foreign-jurisdiction and insufficient-evidence abstention
          └─ faster-whisper "small" (local files only) for dictation
```

| Area | Files |
|---|---|
| AI engine | `app/demo/` (config, retrieval, llm, answer, speech, segmentation, layout_segmentation), `app/main.py`, `app/api/routes/internal.py`, `scripts/ocr_document.py`, `scripts/build_demo_index.py`, `scripts/validate_demo_rag.py`, `demo/schema.sql`, tests `test_demo_answer.py`, `test_demo_layout_segmentation.py` |
| Backend | demo mode in `configuration.ts`, `public-api.service.ts` (demo corpora, demo citation check, abstention, transcription), `public-api.controller.ts` (`POST /api/v1/voice/transcribe`), demo-aware timeout bound in `ai-engine-client.factory.ts`, tests |
| Frontend | `hooks/useServerDictation.js`, `services/runtimeOptions.js`, binary uploads in `services/http.js`, `Composer.jsx`, Creole strings, `README-INTEGRATION.md` §4.5 c |
| Launch | `demo/*.sh`, `demo/README.md` (demonstration script and limits) |

**Safety properties kept:**
- **Never in production.** Demo mode is off by default and refused when `NODE_ENV=production`.
- **No fabricated approvals.** The demo schema has `CHECK` constraints that forbid any "reviewed" or "verified" status. Every response carries the *not legally verified* warning, and citations are always `verified: false`.
- **Local only.** The engine, LLM and database are loopback-only. The Whisper model loads from local files only.
- **Explicit abstention.** An empty-citation answer is accepted only with `code: insufficient_evidence`.

## 3. Model selection

| Option | Assessment on this workstation (i5-6300U, 2 cores, 16 GB, no GPU) |
|---|---|
| **qwen2.5:3b (chosen, owner decision)** | Prompt evaluation about 24 tokens/s and generation about 7 tokens/s (measured while OCR was running). **65–120 s per answer.** Good French, follows the JSON schema; Creole output is mixed with French. |
| qwen2.5 / llama 7–8B | About 2× slower on this CPU, so several minutes per answer; not practical for a live demo. |
| API models (Claude, OpenAI-compatible) | Much faster and better in Creole, but questions and passages leave the machine. Not chosen. |
| bge-reranker-v2-m3 (cached) | Clearly better ranking, but 60–78 s for 15 pairs on this CPU. Disabled. |

## 4. Corpus

| Document | Source text | Segmentation | Indexed |
|---|---|---|---|
| Constitution 1987 (DGB PDF, SHA-256 verified) | Embedded text layer (degraded OCR quality) | RAG-1 article grammar; ambiguous headers kept as "Article non identifié" | 457 passages → 460 chunks (405 parsed, 33 repaired and flagged, 19 unresolved) |
| Code pénal 2020 (supplied copy, SHA-256 verified) | **New** Tesseract 5.4 `fra` OCR at 300 dpi, mean word confidence 88.6 %; pages 207–214 below 70 % | **Layout-aware**: word geometry re-attaches the left-column `Article N.-` headers to the right-column text; out-of-sequence numbers (OCR misreads such as "7852") are not cited | 946 passages → 1,011 chunks (804 attributed `layout_inferred`, 142 unresolved; article numbers 1–1056, monotonic) |

Not indexed: the 2011 constitutional amendment (needs OCR; not authorized), and the 2025 revision of the penal code (not available).

## 5. RAG validation (self-labelled, not legally reviewed)

The expected articles were identified by reading the indexed text itself. This is a smoke test of retrieval behaviour, not a legal evaluation. Results are in `docs/audit/demo_rag_validation_results.json`.

**Retrieval, 10 labelled questions, top 4:**

| Metric | Value |
|---|---|
| hit@4 | 0.9 |
| hit@1 | 0.4 |
| MRR@4 | 0.6 |

- Explicit article references (« article 135 », « article 588 ») rank first.
- One miss: a Creole penal question whose machine translation was wrong (« crise de lalwa »).

**Generation, first run:**
- The grounded French answers were correct in substance (article 135 conditions; article 4 strict interpretation), with numbered citations.
- **Grounding failure:** the out-of-corpus question (divorce in France) produced a general-knowledge answer citing unrelated Haitian articles.

**Fixes:**
- Abstention when a foreign jurisdiction is named in the question.
- An explicit "Haitian law only" rule in the prompt.

A lexical-support check was prototyped and **rejected**: on degraded OCR text it scored a correct answer at 0.23 and the hallucination at 0.55.

**Second run:** see §5.1.

### 5.1 Second validation run (after guards)

**Retrieval:** unchanged — hit@4 0.9, hit@1 0.4, MRR@4 0.6.

| Case | Time | Status | Observation |
|---|---|---|---|
| FR, president conditions | 100 s | success, 3 citations | Correct conditions of article 135, cited [1] |
| FR, strict interpretation | 61 s | success, 4 citations | « d'interprétation stricte » cited correctly; also adds content from other cited articles (scope, minors) |
| HT, president conditions | 87 s | success, 4 citations | Content mostly right, but **answered in French, not Creole**, and paraphrases « bonne santé civile » |
| Out of corpus (divorce, France) | 0 s | **abstention** (`insufficient_evidence`) | Fixed: no model call, no citation |

**Creole translation pass (added after this run).** When a Creole question receives a French answer, detected by a function-word heuristic, a second LLM call translates it into Creole.
- The translation is kept only if it preserves the citation markers and every number exactly. It is then labelled `machine_translation`, as an unreviewed translation.
- Otherwise, or if the call fails or is truncated, the grounded French answer is returned with a `language_fallback` warning.
- Cost: one more LLM call, so Creole answers take about 3–4 minutes on this CPU.
- Results of the live re-test: see §5.2.

### 5.2 Live re-test of the Creole question (after the translation pass)

| Case | Time | Result |
|---|---|---|
| HT, president conditions | 202 s | `success`, 4 citations. The answer came back **in French**, with the `language_fallback` warning. |

- **What happened.** The translation pass produced a candidate that the safeguards rejected: markers or numbers did not match, the text still looked French, or the call was truncated. The grounded French answer was therefore kept, as designed.
- **What this means for the demo.** With `qwen2.5:3b` on this CPU, Creole questions are understood (through the search translation), but the answer is presented in French with an explicit warning.
- **Content issues.** The answer also includes points from other cited articles, such as the Prime Minister and a vacancy of the presidency, and keeps an imprecise paraphrase (« bonne et due forme civile »).

Remaining gaps:
- Creole quality is not validated by a native speaker, and machine translation by a 3B model may be approximate. A larger model, or an API model, would be needed for reliable Creole output.
- A question about Haiti whose answer is not in the corpus (e.g. the 2026 VAT rate) has no deterministic guard. It relies on the prompt rule, and was not re-tested.

## 6. Voice

| Function | Status |
|---|---|
| Dictation, server mode | **Working** (2026-12-01). `MediaRecorder` → `POST /api/v1/voice/transcribe` (authenticated, 20/min, audio/*, 10 MB) → FastAPI → faster-whisper `small` (int8, CPU, local files only; `model.bin` SHA-256 verified against Hugging Face). A 4 s clip is transcribed in about 6–7 s. faster-whisper's own decoder is incompatible with PyAV 19 (`metadata_errors`); `app/demo/speech.py` decodes audio itself. Versions are pinned in `requirements-demo.txt`. |
| Dictation, browser mode | Existing Web Speech API fallback (`VITE_VOICE_TRANSCRIPTION=browser`). Audio goes to the browser vendor. |
| Audio playback | Existing browser `speechSynthesis` "read aloud". French voices depend on the OS/browser; no Haitian Creole voice. |
| Haitian Creole speech | **Not validated.** Whisper lists `ht`, but no Creole audio was tested; the Windows machine only has English system voices. |

## 7. Tests

| Suite | Result |
|---|---|
| AI engine (`unittest`) | 89 tests OK, 4 skipped (as before); 12 new demo tests |
| Backend (Jest) | 207 / 207 |
| Backend type-check (`tsconfig.build.json`) | Clean |
| Frontend (Vitest) | 226 / 228. The 2 failures (Google / GitHub sign-in) were already failing before these changes. |
| Frontend build | OK |
| Lint | No new warnings |

Not executed:
- full UI journey with a signed-in Supabase user (requires the owner's account);
- Whisper transcription quality with real French or Creole speech (only a synthetic English clip was available; mechanics verified);
- Playwright e2e.

## 8. Remaining blockers and risks

1. **Voice quality not measured**: test French and Creole dictation with real voices before the demo.
2. **Latency:** 1–2 minutes per answer on this CPU. There is no streaming; the UI waits up to 300 s.
3. **Answer quality of a 3B model.** It can add items from other cited passages, paraphrase imperfectly, and its Creole is weak.
4. **Corpus is unverified.** OCR is not reviewed, article attribution of the penal code comes from page layout, and applicability (2011 amendment, 2025 penal revision) is not established.
5. **Interface not tested end to end.** The full UI journey still needs a Supabase account sign-in on `http://localhost:5174`.

## 9. Demo instructions

See `demo/README.md`: start-up commands, demonstration script (French question, citations, penal code, abstention, voice, read aloud) and the limits to state on stage.
