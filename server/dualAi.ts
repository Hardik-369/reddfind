import { GoogleGenAI, Type } from '@google/genai';
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GROQ_MODEL,
  isValidFreeGeminiModel,
  isValidFreeGroqModel,
  type FreeGeminiModelId,
  type FreeGroqModelId,
} from '../src/lib/aiModels.ts';
import type { DeepStrategyBrief, RedditPostCandidate, ScoredOpportunity } from '../src/types.ts';
import { sanitizePlainText } from './security.ts';

interface AiScoreItem {
  id: string;
  intentScore: number;
  intentSignal: string;
  replyDraft: string;
}

function clampScore(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 5;
  return Math.max(1, Math.min(10, Math.round(num)));
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey.startsWith('MY_')) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function scoreWithGroq(
  productQuery: string,
  posts: RedditPostCandidate[],
  groqModel: FreeGroqModelId = DEFAULT_GROQ_MODEL
): Promise<Map<string, AiScoreItem> | null> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey || groqKey.startsWith('MY_')) return null;

  const compactPosts = posts.map((p) => ({
    id: p.id,
    subreddit: p.subreddit,
    title: p.title,
    selftext: p.selftext.slice(0, 450),
  }));

  const modelsToTry: FreeGroqModelId[] = [groqModel];
  if (groqModel !== DEFAULT_GROQ_MODEL) modelsToTry.push(DEFAULT_GROQ_MODEL);
  if (groqModel !== 'llama-3.1-8b-instant') modelsToTry.push('llama-3.1-8b-instant');

  for (const model of modelsToTry) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${groqKey}`,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0.3,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'You evaluate Reddit threads for buying intent and write helpful, non-spammy, value-first Reddit comments. Output valid JSON only with shape: {"results":[{"id":string,"intentScore":number,"intentSignal":string,"replyDraft":string}]}. Score 1-10 (8-10 = actively asking for a product/alternative/recommendation matching the user offering). intentSignal must be 3-6 words. replyDraft must be 2-4 concise, authentic sentences that solve the poster problem first before naturally mentioning the offering without hype or emojis.',
            },
            {
              role: 'user',
              content: JSON.stringify({
                userProductOrKeywords: productQuery,
                posts: compactPosts,
              }),
            },
          ],
        }),
      });

      if (!response.ok) {
        if (response.status === 404 || response.status === 400 || response.status === 429) {
          continue;
        }
        return null;
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) continue;

      const parsed = JSON.parse(content) as { results?: AiScoreItem[] };
      if (!Array.isArray(parsed.results)) continue;

      const map = new Map<string, AiScoreItem>();
      for (const item of parsed.results) {
        if (item && typeof item.id === 'string') {
          map.set(item.id, {
            id: item.id,
            intentScore: clampScore(item.intentScore),
            intentSignal: sanitizePlainText(item.intentSignal, 70) || 'General discussion',
            replyDraft: sanitizePlainText(item.replyDraft, 1200),
          });
        }
      }
      if (map.size > 0) return map;
    } catch {
      // Try next fallback model or fall back to Gemini
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

async function callGeminiWithFallbackModel(
  ai: GoogleGenAI,
  contents: string,
  config: Record<string, unknown>,
  preferredModel: FreeGeminiModelId = DEFAULT_GEMINI_MODEL
) {
  const candidates: FreeGeminiModelId[] = [preferredModel];
  if (preferredModel !== 'gemini-4-hydrogen') candidates.push('gemini-4-hydrogen');
  if (preferredModel !== 'gemini-2.5-flash') candidates.push('gemini-2.5-flash');

  let lastError: unknown;
  for (const model of candidates) {
    try {
      return await ai.models.generateContent({
        model,
        contents,
        config,
      });
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('404') || msg.includes('NOT_FOUND') || msg.includes('not found')) {
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function scoreWithGemini(
  ai: GoogleGenAI,
  productQuery: string,
  posts: RedditPostCandidate[],
  geminiModel: FreeGeminiModelId = DEFAULT_GEMINI_MODEL
): Promise<Map<string, AiScoreItem>> {
  const compactPosts = posts.map((p) => ({
    id: p.id,
    subreddit: p.subreddit,
    title: p.title,
    selftext: p.selftext.slice(0, 450),
  }));

  const response = await callGeminiWithFallbackModel(
    ai,
    `Evaluate these Reddit threads for buying intent relative to this product/keywords: "${productQuery}".\nPosts:\n${JSON.stringify(compactPosts)}`,
    {
      systemInstruction:
        'Score each Reddit post from 1 to 10 on buying intent (8-10 means the author is actively seeking recommendations, alternatives, or solutions matching the product). Provide a 3-6 word intentSignal and a helpful, non-spammy, value-first Reddit replyDraft (2-4 concise sentences, authentic peer tone, answer the question first).',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          results: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                intentScore: { type: Type.INTEGER },
                intentSignal: { type: Type.STRING },
                replyDraft: { type: Type.STRING },
              },
              required: ['id', 'intentScore', 'intentSignal', 'replyDraft'],
            },
          },
        },
        required: ['results'],
      },
    },
    geminiModel
  );

  const parsed = JSON.parse((response.text ?? '{"results":[]}').trim()) as { results?: AiScoreItem[] };
  const map = new Map<string, AiScoreItem>();
  for (const item of parsed.results ?? []) {
    if (item && typeof item.id === 'string') {
      map.set(item.id, {
        id: item.id,
        intentScore: clampScore(item.intentScore),
        intentSignal: sanitizePlainText(item.intentSignal, 70) || 'Relevant thread',
        replyDraft: sanitizePlainText(item.replyDraft, 1200),
      });
    }
  }
  return map;
}

async function generateDeepStrategyWithGemini(
  ai: GoogleGenAI,
  productQuery: string,
  posts: RedditPostCandidate[],
  geminiModel: FreeGeminiModelId = DEFAULT_GEMINI_MODEL
): Promise<DeepStrategyBrief | null> {
  if (posts.length === 0) return null;

  const digest = posts.slice(0, 8).map((p) => ({
    subreddit: p.subreddit,
    title: p.title,
    snippet: p.selftext.slice(0, 220),
  }));

  try {
    const response = await callGeminiWithFallbackModel(
      ai,
      `Product / Keywords: "${productQuery}"\nMatched Reddit Threads:\n${JSON.stringify(digest)}`,
      {
        systemInstruction:
          'Synthesize a concise, tactical Reddit go-to-market strategy brief based strictly on the provided threads. Be concrete, zero fluff, no marketing buzzwords.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING, description: 'Two concise sentences summarizing buyer demand observed in these threads.' },
            topPainPoint: { type: Type.STRING, description: 'Single recurring friction or objection buyers mentioned.' },
            recommendedAngle: { type: Type.STRING, description: 'Best non-promotional reply hook to build trust in these communities.' },
            suggestedSubreddits: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 4 subreddit names (without r/ prefix) to monitor next.',
            },
          },
          required: ['summary', 'topPainPoint', 'recommendedAngle', 'suggestedSubreddits'],
        },
      },
      geminiModel
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<DeepStrategyBrief>;
    const summary = sanitizePlainText(parsed.summary, 600);
    const topPainPoint = sanitizePlainText(parsed.topPainPoint, 300);
    const recommendedAngle = sanitizePlainText(parsed.recommendedAngle, 350);
    if (!summary || !topPainPoint || !recommendedAngle) return null;

    return {
      summary,
      topPainPoint,
      recommendedAngle,
      suggestedSubreddits: Array.isArray(parsed.suggestedSubreddits)
        ? parsed.suggestedSubreddits
            .map((s) => String(s).replace(/^\/?r\//i, '').replace(/[^a-zA-Z0-9_]/g, '').trim())
            .filter(Boolean)
            .slice(0, 4)
        : [],
      generatedBy: 'gemini',
    };
  } catch {
    return null;
  }
}

export async function runDualAiAnalysis(
  productQuery: string,
  posts: RedditPostCandidate[],
  primaryAiEngine: 'groq' | 'gemini' = 'groq',
  options?: {
    groqModel?: FreeGroqModelId;
    geminiModel?: FreeGeminiModelId;
  }
): Promise<{
  threads: ScoredOpportunity[];
  strategy: DeepStrategyBrief | null;
  engineUsed: 'groq+gemini' | 'gemini' | 'groq';
}> {
  if (posts.length === 0) {
    return { threads: [], strategy: null, engineUsed: 'gemini' };
  }

  const groqModel = isValidFreeGroqModel(options?.groqModel)
    ? options.groqModel
    : DEFAULT_GROQ_MODEL;
  const geminiModel = isValidFreeGeminiModel(options?.geminiModel)
    ? options.geminiModel
    : DEFAULT_GEMINI_MODEL;

  const ai = getGeminiClient();

  let scoreMap: Map<string, AiScoreItem> | null = null;
  let scoredBy: 'groq' | 'gemini' = primaryAiEngine;
  let strategyResult: DeepStrategyBrief | null = null;

  if (primaryAiEngine === 'gemini') {
    const [geminiScore, strategy] = await Promise.all([
      ai ? scoreWithGemini(ai, productQuery, posts, geminiModel).catch(() => null) : Promise.resolve(null),
      ai ? generateDeepStrategyWithGemini(ai, productQuery, posts, geminiModel) : Promise.resolve(null),
    ]);
    strategyResult = strategy;
    if (geminiScore && geminiScore.size > 0) {
      scoreMap = geminiScore;
      scoredBy = 'gemini';
    } else {
      const groqFallback = await scoreWithGroq(productQuery, posts, groqModel);
      if (!groqFallback) {
        throw new Error('Neither GEMINI_API_KEY nor GROQ_API_KEY is configured on the server.');
      }
      scoreMap = groqFallback;
      scoredBy = 'groq';
    }
  } else {
    // Run Groq fast pass and Gemini Deep Strategy in parallel
    const [groqResult, strategy] = await Promise.all([
      scoreWithGroq(productQuery, posts, groqModel),
      ai ? generateDeepStrategyWithGemini(ai, productQuery, posts, geminiModel) : Promise.resolve(null),
    ]);
    strategyResult = strategy;
    scoreMap = groqResult;
    scoredBy = 'groq';

    // Automatic fallback to Gemini if Groq failed, rate-limited, or key is unset
    if (!scoreMap) {
      if (!ai) {
        throw new Error('Neither GROQ_API_KEY nor GEMINI_API_KEY is configured on the server.');
      }
      scoreMap = await scoreWithGemini(ai, productQuery, posts, geminiModel);
      scoredBy = 'gemini';
    }
  }

  const threads: ScoredOpportunity[] = posts
    .map((post) => {
      const scored = scoreMap?.get(post.id);
      const fallbackScore = Math.min(8, 4 + post.intentSignals.length);
      return {
        ...post,
        intentScore: scored ? scored.intentScore : fallbackScore,
        intentSignal:
          scored?.intentSignal ||
          (post.intentSignals[0] ? `Signal: ${post.intentSignals[0]}` : 'Relevant discussion'),
        replyDraft:
          scored?.replyDraft ||
          `Happy to share what's worked for us around ${post.title.slice(0, 60)}—happy to compare notes on what constraints matter most for your setup.`,
        scoredBy,
      };
    })
    .sort((a, b) => b.intentScore - a.intentScore || b.createdUtc - a.createdUtc);

  const engineUsed: 'groq+gemini' | 'gemini' | 'groq' =
    scoredBy === 'groq' && strategyResult ? 'groq+gemini' : scoredBy === 'groq' ? 'groq' : 'gemini';

  return {
    threads,
    strategy: strategyResult,
    engineUsed,
  };
}
