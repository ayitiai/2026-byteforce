import { registerAs } from '@nestjs/config';

const getEnv = (key: string, defaultValue?: string) => {
  const value = process.env[key];
  return value !== undefined ? value : defaultValue;
};

export default registerAs('configuration', () => {
  const supabaseUrl = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl) {
    throw new Error('SUPABASE_URL is not defined');
  }

  if (!anonKey) {
    throw new Error('SUPABASE_ANON_KEY is not defined');
  }


  return {
    supabase: {
      url: supabaseUrl,
      anonKey,
    },

    ai: {
      provider: getEnv('AI_PROVIDER', 'unavailable'),
      apiKey: process.env.API_KEY || getEnv('AI_API_KEY'),
      endpoint: process.env.API_ENDPOINT || getEnv('AI_ENDPOINT'),
      model: getEnv('AI_MODEL', 'gpt-4o-mini'),
      timeoutMs: Number(getEnv('AI_TIMEOUT_MS', '30000')),
      maxRetries: Number(getEnv('AI_MAX_RETRIES', '3')),
    },
    // French voice for the voice conversation (OpenAI speech only: answers
    // still come from the RAG). The key stays server-side; unset = disabled.
    openaiVoice: {
      apiKey: getEnv('OPENAI_API_KEY'),
      enabled: getEnv('OPENAI_VOICE_ENABLED', 'true') === 'true',
      ttsModel: getEnv('OPENAI_TTS_MODEL', 'gpt-4o-mini-tts'),
      ttsVoice: getEnv('OPENAI_TTS_VOICE', 'coral'),
      sttModel: getEnv('OPENAI_STT_MODEL', 'gpt-4o-mini-transcribe'),
      timeoutMs: Number(getEnv('OPENAI_VOICE_TIMEOUT_MS', '60000')),
    },
    // Claude API (Anthropic): post-processing of validated RAG answers only
    // (translation, spoken version, structure and analysis of regenerated
    // answers). The key stays server-side; unset = disabled, RAG unchanged.
    claude: {
      apiKey: getEnv('ANTHROPIC_API_KEY'),
      model: getEnv('CLAUDE_MODEL', 'claude-sonnet-5-5'),
      analysisModel: getEnv('CLAUDE_MODEL_COMPLEX', 'claude-opus-5-5'),
      effort: getEnv('CLAUDE_EFFORT', 'low'),
      analysisEffort: getEnv('CLAUDE_ANALYSIS_EFFORT', 'medium'),
      timeoutMs: Number(getEnv('CLAUDE_TIMEOUT_MS', '20000')),
      analysisTimeoutMs: Number(getEnv('CLAUDE_ANALYSIS_TIMEOUT_MS', '45000')),
      maxRetries: Number(getEnv('CLAUDE_MAX_RETRIES', '1')),
      features: getEnv('CLAUDE_FEATURES', 'translate,voice,regenerate'),
    },
    // Haitian Creole voice (Lambbi). The key stays server-side; unset = disabled.
    lambbi: {
      apiKey: getEnv('LAMBBI_API_KEY'),
      baseUrl: getEnv('LAMBBI_BASE_URL', 'https://www.lambbi.xyz'),
      ttsModel: getEnv('LAMBBI_TTS_MODEL', 'v3'),
      ttsVoice: getEnv('LAMBBI_TTS_VOICE', 'female1'),
      asrEnabled: getEnv('LAMBBI_ASR_ENABLED', 'true') === 'true',
      timeoutMs: Number(getEnv('LAMBBI_REQUEST_TIMEOUT_MS', '120000')),
    },
    aiEngine: {
      baseUrl: getEnv('AI_ENGINE_BASE_URL'),
      allowedHosts: getEnv('AI_ENGINE_ALLOWED_HOSTS', ''),
      allowedPorts: getEnv('AI_ENGINE_ALLOWED_PORTS', process.env.NODE_ENV === 'production' ? '443' : '443,8443,3000,8000'),
      allowLocalhost: getEnv('AI_ENGINE_ALLOW_LOCALHOST', 'false') === 'true',
      serviceToken: getEnv('AI_ENGINE_SERVICE_TOKEN'),
      answerTimeoutMs: Number(getEnv('AI_ENGINE_ANSWER_TIMEOUT_MS', '15000')),
      analysisTimeoutMs: Number(getEnv('AI_ENGINE_ANALYSIS_TIMEOUT_MS', '30000')),
      // Hackathon demo over an unverified local corpus. Never enabled in production.
      demoMode: getEnv('AI_ENGINE_DEMO_MODE', '') === 'unverified_local_demo' && process.env.NODE_ENV !== 'production',
      // Progressive answers (SSE). Off unless explicitly enabled; the classic
      // /answers route is always available.
      streamingEnabled: getEnv('AI_STREAMING_ENABLED', 'false') === 'true',
    },
  };
});
