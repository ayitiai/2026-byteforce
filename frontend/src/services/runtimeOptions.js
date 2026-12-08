// Runtime options added for the local demo, kept apart from config.js so
// existing module mocks of config.js stay valid. Bundled into the browser:
// never put secrets here.
// Each variable is read on its own (import.meta.env.VITE_X): Vite then inlines
// only that value. Reading the whole import.meta.env object would copy every
// exposed variable into the bundle (on Vercel: commit message, author, deployment id).

// Dictation engine: 'browser' (Web Speech API, default) or 'server' (local
// Whisper through POST /api/v1/voice/transcribe; audio stays on the backend).
export const VOICE_TRANSCRIPTION = import.meta.env.VITE_VOICE_TRANSCRIPTION === 'server' ? 'server' : 'browser'

// Answers from a local CPU model can take well over the default 30 s.
const answerTimeout = Number(import.meta.env.VITE_ANSWER_TIMEOUT_MS)
export const ANSWER_TIMEOUT_MS = Number.isFinite(answerTimeout) && answerTimeout >= 10_000 ? answerTimeout : 30_000

// Progressive answers (POST /api/v1/answers/stream). Off unless the exact string
// 'true'; when the server has streaming disabled (404) the classic endpoint is used.
export const AI_STREAMING = import.meta.env.VITE_AI_STREAMING === 'true'

// Read-aloud voice for Haitian Creole answers: 'server' (Lambbi through
// POST /api/v1/voice/speak; the provider key stays on the backend) or 'browser'.
export const VOICE_TTS = import.meta.env.VITE_VOICE_TTS === 'server' ? 'server' : 'browser'

// Document analysis (attach a PDF/DOCX/TXT/MD to a question). On unless the exact
// string 'false': the local demo turns it off for the jury, because a test
// produced wrong legal reasoning (docs/final-audit/06_PRODUCT_FUNCTIONALITY_AUDIT.md).
export const DOCUMENT_ANALYSIS = import.meta.env.VITE_DOCUMENT_ANALYSIS !== 'false'
