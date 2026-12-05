export const FREE_GROQ_MODELS = [
  {
    id: 'llama-3.3-70b-versatile',
    label: 'Llama 3.3 70B Versatile (Recommended)',
  },
  {
    id: 'llama-3.1-8b-instant',
    label: 'Llama 3.1 8B Instant (Ultra-Fast)',
  },
  {
    id: 'openai/gpt-oss-120b',
    label: 'OpenAI GPT-OSS 120B (Reasoning)',
  },
  {
    id: 'openai/gpt-oss-20b',
    label: 'OpenAI GPT-OSS 20B (Fastest)',
  },
] as const;

export const FREE_GEMINI_MODELS = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Flash / Hydrogen (Recommended)',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash Lite (Lightweight)',
  },
  {
    id: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash (Balanced)',
  },
] as const;

export type FreeGroqModelId = (typeof FREE_GROQ_MODELS)[number]['id'];
export type FreeGeminiModelId = (typeof FREE_GEMINI_MODELS)[number]['id'];

export const DEFAULT_GROQ_MODEL: FreeGroqModelId = 'llama-3.3-70b-versatile';
export const DEFAULT_GEMINI_MODEL: FreeGeminiModelId = 'gemini-4-hydrogen';

const GROQ_MODEL_IDS = new Set<string>(FREE_GROQ_MODELS.map((m) => m.id));
const GEMINI_MODEL_IDS = new Set<string>(FREE_GEMINI_MODELS.map((m) => m.id));

export function isValidFreeGroqModel(value: unknown): value is FreeGroqModelId {
  return typeof value === 'string' && GROQ_MODEL_IDS.has(value);
}

export function isValidFreeGeminiModel(value: unknown): value is FreeGeminiModelId {
  return typeof value === 'string' && GEMINI_MODEL_IDS.has(value);
}
