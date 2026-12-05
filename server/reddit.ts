import { GoogleGenAI } from '@google/genai';
import type { RedditPostCandidate } from '../src/types.ts';

const HIGH_INTENT_PHRASES = [
  '?',
  'looking for',
  'recommend',
  'recommendation',
  'recommendations',
  'alternative',
  'alternatives',
  'help',
  'best ',
  'suggest',
  'suggestion',
  'anyone use',
  'anyone tried',
  'what do you use',
  'switch from',
  'worth it',
  'need a ',
  'struggling with',
];

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 'have',
  'how', 'i', 'in', 'is', 'it', 'its', 'my', 'of', 'on', 'or', 'our', 'that',
  'the', 'their', 'this', 'to', 'tool', 'app', 'software', 'platform', 'product',
  'we', 'what', 'which', 'with', 'you', 'your', 'helps', 'help', 'build', 'built',
]);

const SUBREDDIT_TOPIC_BUCKETS: Array<{ keywords: string[]; subreddits: string[] }> = [
  {
    keywords: ['saas', 'b2b', 'crm', 'churn', 'onboarding', 'subscription', 'mrr', 'startup', 'founder', 'lead', 'sales', 'outreach', 'email'],
    subreddits: ['SaaS', 'entrepreneur', 'startups', 'smallbusiness', 'sales'],
  },
  {
    keywords: ['marketing', 'seo', 'ads', 'content', 'social', 'reddit', 'growth', 'newsletter', 'copywriting', 'analytics'],
    subreddits: ['marketing', 'SEO', 'digital_marketing', 'growthhacking', 'entrepreneur'],
  },
  {
    keywords: ['code', 'api', 'dev', 'developer', 'react', 'nextjs', 'typescript', 'ai', 'llm', 'hosting', 'deploy', 'database', 'docker', 'cli'],
    subreddits: ['webdev', 'reactjs', 'selfhosted', 'SaaS', 'ExperiencedDevs'],
  },
  {
    keywords: ['ecommerce', 'shopify', 'store', 'dropship', 'inventory', 'checkout', 'cart', 'merchant', 'amazon'],
    subreddits: ['ecommerce', 'shopify', 'smallbusiness', 'entrepreneur'],
  },
  {
    keywords: ['freelance', 'invoice', 'client', 'agency', 'design', 'figma', 'notion', 'productivity', 'task', 'project', 'time'],
    subreddits: ['freelance', 'productivity', 'smallbusiness', 'EntrepreneurRideAlong'],
  },
  {
    keywords: ['finance', 'accounting', 'bookkeeping', 'tax', 'expense', 'budget', 'payroll'],
    subreddits: ['smallbusiness', 'accounting', 'Bookkeeping', 'entrepreneur'],
  },
];

export function sanitizeSubreddits(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(/[\s,]+/)
      : [];

  const cleaned: string[] = [];
  const seen = new Set<string>();

  for (const item of list) {
    if (typeof item !== 'string') continue;
    const stripped = item.trim().replace(/^\/?r\//i, '').replace(/\/+$/, '');
    if (/^[a-zA-Z0-9_]{2,24}$/.test(stripped)) {
      const lower = stripped.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        cleaned.push(stripped);
      }
    }
    if (cleaned.length >= 6) break;
  }
  return cleaned;
}

export function extractSearchTokens(keywords: string): string[] {
  const rawTokens = keywords
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  return Array.from(new Set(rawTokens)).slice(0, 8);
}

function inferTargetSubreddits(tokens: string[]): string[] {
  const scores = new Map<string, number>();

  for (const bucket of SUBREDDIT_TOPIC_BUCKETS) {
    let hits = 0;
    for (const token of tokens) {
      if (bucket.keywords.some((k) => k.includes(token) || token.includes(k))) {
        hits += 1;
      }
    }
    if (hits > 0) {
      for (const sub of bucket.subreddits) {
        scores.set(sub, (scores.get(sub) ?? 0) + hits);
      }
    }
  }

  const ranked = Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([sub]) => sub)
    .slice(0, 4);

  return ranked.length > 0 ? ranked : ['SaaS', 'entrepreneur', 'smallbusiness', 'startups'];
}

function detectIntentSignals(title: string, body: string): string[] {
  const combined = `${title}\n${body}`.toLowerCase();
  const matched: string[] = [];
  for (const phrase of HIGH_INTENT_PHRASES) {
    if (combined.includes(phrase)) {
      matched.push(phrase === '?' ? 'direct question' : phrase.trim());
    }
  }
  return Array.from(new Set(matched)).slice(0, 4);
}

function sanitizeRedditText(str: string, maxLength = 800): string {
  return str
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function sanitizeRedditPermalink(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\s\u0000-\u001F\u007F]/.test(trimmed)) return null;

  const candidate = trimmed.startsWith('/')
    ? `https://www.reddit.com${trimmed}`
    : /^https?:\/\//i.test(trimmed)
      ? trimmed
      : null;
  if (!candidate) return null;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:') parsed.protocol = 'https:';
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (host !== 'reddit.com' && !host.endsWith('.reddit.com')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeHttpsOnlyUrl(rawUrl: unknown, fallback: string): string {
  if (typeof rawUrl !== 'string') return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\s\u0000-\u001F\u007F]/.test(trimmed)) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:') parsed.protocol = 'https:';
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return fallback;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return fallback;
    return parsed.toString();
  } catch {
    return fallback;
  }
}

async function fetchWithTimeout(
  url: string,
  headers: Record<string, string>,
  timeoutMs = 5000
): Promise<Response> {
  return fetch(url, {
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  });
}

interface RedditListingChild {
  data?: {
    id?: string;
    title?: string;
    selftext?: string;
    subreddit?: string;
    author?: string;
    created_utc?: number;
    score?: number;
    num_comments?: number;
    permalink?: string;
    url?: string;
  };
}

function normalizeRedditPost(raw: NonNullable<RedditListingChild['data']>): RedditPostCandidate | null {
  if (!raw.id || !raw.title || !raw.permalink) return null;
  const permalink = sanitizeRedditPermalink(raw.permalink);
  if (!permalink) return null;

  const title = sanitizeRedditText(raw.title, 300);
  if (!title) return null;
  const selftext = sanitizeRedditText(raw.selftext ?? '', 800);
  const intentSignals = detectIntentSignals(title, selftext);
  const cleanSub = sanitizeRedditText(raw.subreddit ?? 'reddit', 32).replace(/[^a-zA-Z0-9_]/g, '') || 'reddit';
  const cleanAuthor = sanitizeRedditText(raw.author ?? 'redditor', 40) || 'redditor';

  return {
    id: String(raw.id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || Buffer.from(permalink).toString('base64url').slice(0, 12),
    title,
    selftext,
    subreddit: cleanSub,
    author: cleanAuthor,
    createdUtc: typeof raw.created_utc === 'number' ? raw.created_utc : Math.floor(Date.now() / 1000),
    score: typeof raw.score === 'number' ? raw.score : 1,
    numComments: typeof raw.num_comments === 'number' ? raw.num_comments : 0,
    permalink,
    url: sanitizeHttpsOnlyUrl(raw.url, permalink),
    intentSignals,
  };
}

async function fetchFromRedditJsonAndRss(
  query: string,
  subreddits: string[]
): Promise<RedditPostCandidate[]> {
  const headers = {
    'User-Agent': 'web:reddfind:v1.0.0 (by /u/reddfind_app)',
    Accept: 'application/json, application/atom+xml, application/xml;q=0.9',
  };

  const urls: string[] = [];
  const encodedQuery = encodeURIComponent(query);

  if (subreddits.length > 0) {
    for (const sub of subreddits.slice(0, 3)) {
      urls.push(`https://www.reddit.com/r/${encodeURIComponent(sub)}/search.json?q=${encodedQuery}&restrict_sr=1&sort=new&limit=15&t=month`);
      urls.push(`https://www.reddit.com/r/${encodeURIComponent(sub)}/search.json?q=${encodedQuery}&restrict_sr=1&sort=relevance&limit=15&t=month`);
    }
  } else {
    urls.push(`https://www.reddit.com/search.json?q=${encodedQuery}&sort=new&limit=20&t=month`);
    urls.push(`https://www.reddit.com/search.json?q=${encodedQuery}&sort=relevance&limit=20&t=month`);
  }

  const results: RedditPostCandidate[] = [];

  const responses = await Promise.allSettled(
    urls.map((u) => fetchWithTimeout(u, headers, 5000))
  );

  let anyJsonSucceeded = false;
  let blockedByStatus = false;

  for (const res of responses) {
    if (res.status !== 'fulfilled') continue;
    if (res.value.status === 403 || res.value.status === 429) {
      blockedByStatus = true;
      continue;
    }
    if (!res.value.ok) continue;
    try {
      const json = (await res.value.json()) as { data?: { children?: RedditListingChild[] } };
      const children = json.data?.children ?? [];
      anyJsonSucceeded = true;
      for (const child of children) {
        if (!child.data) continue;
        const post = normalizeRedditPost(child.data);
        if (post) results.push(post);
      }
    } catch {
      // Ignore malformed individual response
    }
  }

  // Automatic RSS fallback when .json returns HTTP 403/429 or fails to yield posts
  if (!anyJsonSucceeded || blockedByStatus || results.length === 0) {
    const rssUrls =
      subreddits.length > 0
        ? [
            ...subreddits
              .slice(0, 2)
              .map((sub) => `https://www.reddit.com/r/${encodeURIComponent(sub)}/search.rss?q=${encodedQuery}&restrict_sr=1&sort=new`),
            `https://www.reddit.com/search.rss?q=${encodedQuery}&sort=new`,
          ]
        : [`https://www.reddit.com/search.rss?q=${encodedQuery}&sort=new`];

    const rssResponses = await Promise.allSettled(
      rssUrls.map((u) => fetchWithTimeout(u, headers, 5000))
    );
    for (const res of rssResponses) {
      if (res.status !== 'fulfilled' || !res.value.ok) continue;
      const xml = await res.value.text();
      const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? [];
      for (const entry of entries) {
        const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
        const linkMatch = entry.match(/<link[^>]*href="([^"]+)"/);
        const contentMatch = entry.match(/<content[^>]*>([\s\S]*?)<\/content>/);
        const authorMatch = entry.match(/<author><name>\/u\/([^<]+)<\/name><\/author>/);
        const updatedMatch = entry.match(/<updated>([^<]+)<\/updated>/);
        const categoryMatch = entry.match(/<category[^>]*term="([^"]+)"/);

        const link = sanitizeRedditPermalink(linkMatch?.[1] ?? '');
        const title = sanitizeRedditText(titleMatch?.[1] ?? '', 300);
        if (!title || !link) continue;

        const idMatch = link.match(/\/comments\/([a-z0-9]+)/i);
        const id = idMatch?.[1] ?? Buffer.from(link).toString('base64url').slice(0, 12);
        const selftext = sanitizeRedditText(contentMatch?.[1] ?? '', 700);
        const createdUtc = updatedMatch?.[1] ? Math.floor(new Date(updatedMatch[1]).getTime() / 1000) : Math.floor(Date.now() / 1000);
        const subreddit = sanitizeRedditText(categoryMatch?.[1] ?? 'reddit', 32).replace(/[^a-zA-Z0-9_]/g, '') || 'reddit';
        const author = sanitizeRedditText(authorMatch?.[1] ?? 'redditor', 40) || 'redditor';

        results.push({
          id,
          title,
          selftext,
          subreddit,
          author,
          createdUtc,
          score: 1,
          numComments: 0,
          permalink: link,
          url: link,
          intentSignals: detectIntentSignals(title, selftext),
        });
      }
    }
  }

  return results;
}

async function fetchFromArcticShift(subreddits: string[]): Promise<RedditPostCandidate[]> {
  const targetSubs = subreddits.slice(0, 4);
  const requests = targetSubs.map((sub) =>
    fetchWithTimeout(
      `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(sub)}&limit=45&sort=desc`,
      { Accept: 'application/json', 'User-Agent': 'web:reddfind:v1.0.0 (by /u/reddfind_app)' },
      5000
    )
  );

  const settled = await Promise.allSettled(requests);
  const posts: RedditPostCandidate[] = [];

  for (const res of settled) {
    if (res.status !== 'fulfilled' || !res.value.ok) continue;
    try {
      const payload = (await res.value.json()) as { data?: Array<NonNullable<RedditListingChild['data']>> };
      if (!Array.isArray(payload.data)) continue;
      for (const item of payload.data) {
        const post = normalizeRedditPost(item);
        if (post) posts.push(post);
      }
    } catch {
      // Skip invalid JSON chunk
    }
  }

  return posts;
}

async function fetchViaGeminiSearchGrounding(
  keywords: string,
  subreddits: string[]
): Promise<RedditPostCandidate[]> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey.startsWith('MY_')) return [];

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const subClause = subreddits.length > 0 ? subreddits.map((s) => `site:reddit.com/r/${s}`).join(' OR ') : 'site:reddit.com/r';
    const prompt = `Find real recent Reddit threads where users are asking for recommendations, alternatives, or help related to: "${keywords}". Focus on ${subClause} with high buying intent.`;

    let response;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: { tools: [{ googleSearch: {} }] },
      });
    } catch {
      response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: { tools: [{ googleSearch: {} }] },
      });
    }

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const results: RedditPostCandidate[] = [];
    const seenUrls = new Set<string>();

    for (const chunk of chunks) {
      const rawUri = chunk.web?.uri;
      const rawTitle = chunk.web?.title?.trim();
      if (!rawUri || !rawTitle) continue;

      const safePermalink = sanitizeRedditPermalink(rawUri);
      if (!safePermalink) continue;

      let parsed: URL;
      try {
        parsed = new URL(safePermalink);
      } catch {
        continue;
      }

      if (!parsed.pathname.includes('/comments/')) continue;
      if (seenUrls.has(safePermalink)) continue;
      seenUrls.add(safePermalink);

      const subMatch = parsed.pathname.match(/\/r\/([^/]+)/i);
      const idMatch = parsed.pathname.match(/\/comments\/([a-z0-9]+)/i);
      const cleanTitle = sanitizeRedditText(
        rawTitle.replace(/\s*:\s*r\/[a-zA-Z0-9_]+\s*$/, ''),
        300
      );
      if (!cleanTitle) continue;

      results.push({
        id: idMatch?.[1] ?? Buffer.from(safePermalink).toString('base64url').slice(0, 10),
        title: cleanTitle,
        selftext: '',
        subreddit: subMatch?.[1]?.replace(/[^a-zA-Z0-9_]/g, '') || 'reddit',
        author: 'reddit_thread',
        createdUtc: Math.floor(Date.now() / 1000),
        score: 1,
        numComments: 0,
        permalink: safePermalink,
        url: safePermalink,
        intentSignals: detectIntentSignals(cleanTitle, ''),
      });
    }

    return results;
  } catch {
    return [];
  }
}

function rankAndFilterPosts(
  posts: RedditPostCandidate[],
  tokens: string[],
  preferredSubreddits: string[]
): RedditPostCandidate[] {
  const deduped = new Map<string, RedditPostCandidate>();
  for (const post of posts) {
    if (!post.title || post.title === '[deleted]' || post.title === '[removed]') continue;
    const key = post.id || post.permalink;
    if (!deduped.has(key)) {
      deduped.set(key, post);
    }
  }

  const prefSet = new Set(preferredSubreddits.map((s) => s.toLowerCase()));
  const nowSec = Math.floor(Date.now() / 1000);

  const scored = Array.from(deduped.values()).map((post) => {
    const text = `${post.title}\n${post.selftext}`.toLowerCase();
    let tokenHits = 0;
    for (const token of tokens) {
      if (text.includes(token)) tokenHits += 1;
    }

    const hasIntent = post.intentSignals.length > 0;
    const subBoost = prefSet.has(post.subreddit.toLowerCase()) ? 2 : 0;
    const ageDays = Math.max(0, (nowSec - post.createdUtc) / 86400);
    const recencyBoost = Math.max(0, 3 - ageDays * 0.1);

    const relevanceScore =
      tokenHits * 4 +
      (hasIntent ? 3 + post.intentSignals.length : 0) +
      subBoost +
      recencyBoost;

    return { post, tokenHits, hasIntent, relevanceScore };
  });

  // Prefer posts that match keywords OR show clear buying intent
  const strongMatches = scored.filter((item) => item.tokenHits > 0 && item.hasIntent);
  const keywordMatches = scored.filter((item) => item.tokenHits > 0);
  const intentMatches = scored.filter((item) => item.hasIntent);

  const pool =
    strongMatches.length >= 4
      ? strongMatches
      : keywordMatches.length >= 3
        ? keywordMatches
        : intentMatches.length > 0
          ? intentMatches
          : scored;

  return pool
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, 10)
    .map((item) => item.post);
}

export async function fetchRedditOpportunities(
  keywords: string,
  subreddits: string[]
): Promise<RedditPostCandidate[]> {
  const tokens = extractSearchTokens(keywords);
  const searchQuery = tokens.length > 0 ? tokens.slice(0, 4).join(' ') : keywords.trim();
  const targetSubreddits = subreddits.length > 0 ? subreddits : inferTargetSubreddits(tokens);

  // Tier 1: Direct Reddit JSON / RSS
  const directPosts = await fetchFromRedditJsonAndRss(
    `${searchQuery} (recommend OR alternative OR looking for OR help)`,
    subreddits
  );

  let combined = [...directPosts];

  // Tier 2: Arctic Shift public Reddit feed across target subreddits
  if (combined.length < 6) {
    const arcticPosts = await fetchFromArcticShift(targetSubreddits);
    combined = [...combined, ...arcticPosts];
  }

  let ranked = rankAndFilterPosts(combined, tokens, subreddits);

  // Tier 3: Gemini Google Search Grounding fallback for niche queries with <3 strong matches
  const hasKeywordRelevant = ranked.filter((p) => {
    const lower = `${p.title} ${p.selftext}`.toLowerCase();
    return tokens.some((t) => lower.includes(t));
  });

  if (hasKeywordRelevant.length < 3) {
    const groundedPosts = await fetchViaGeminiSearchGrounding(keywords, subreddits);
    if (groundedPosts.length > 0) {
      ranked = rankAndFilterPosts([...groundedPosts, ...ranked], tokens, subreddits);
    }
  }

  return ranked;
}
