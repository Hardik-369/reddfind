import type { FreeGeminiModelId, FreeGroqModelId } from './lib/aiModels.ts';

export interface RedditPostCandidate {
  id: string;
  title: string;
  selftext: string;
  subreddit: string;
  author: string;
  createdUtc: number;
  score: number;
  numComments: number;
  permalink: string;
  url: string;
  intentSignals: string[];
}

export interface ScoredOpportunity extends RedditPostCandidate {
  intentScore: number;
  intentSignal: string;
  replyDraft: string;
  scoredBy: 'groq' | 'gemini';
}

export interface DeepStrategyBrief {
  summary: string;
  topPainPoint: string;
  recommendedAngle: string;
  suggestedSubreddits: string[];
  generatedBy: 'gemini';
}

export interface RateLimitStatus {
  remaining: number;
  limit: number;
  used: number;
  resetAtUtc: string;
}

export interface FindThreadsResponse {
  threads: ScoredOpportunity[];
  strategy: DeepStrategyBrief | null;
  cached: boolean;
  cacheExpiresAtMs: number;
  engineUsed: 'groq+gemini' | 'gemini' | 'groq';
  rateLimit: RateLimitStatus;
  emptyMessage?: string;
  queryNormalized: {
    keywords: string;
    subreddits: string[];
  };
}

export type AnalyticsEventName =
  | 'searches'
  | 'copy_reply'
  | 'sponsor_click'
  | 'dm_claim_click'
  | 'kofi_click';

export interface DailyAnalyticsRecord {
  dateUtc: string;
  searches: number;
  copy_reply: number;
  sponsor_click: number;
  dm_claim_click: number;
  kofi_click: number;
  updatedAtMs: number;
}

export interface AnalyticsSummary {
  totals: {
    searches: number;
    copy_reply: number;
    sponsor_click: number;
    dm_claim_click: number;
    kofi_click: number;
  };
  last7DaysTotals: {
    searches: number;
    copy_reply: number;
    sponsor_click: number;
    dm_claim_click: number;
    kofi_click: number;
  };
  today: DailyAnalyticsRecord;
  recentDays: DailyAnalyticsRecord[];
}

export interface SponsorSpot {
  id: string;
  brandName: string;
  tagline: string;
  url: string;
  badge: string;
  active: boolean;
  expiresAt: string; // YYYY-MM-DD or ''
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SupporterEntry {
  id: string;
  name: string;
  url: string;
  amount: string;
  message: string;
  tier: string;
  active: boolean;
  createdAtMs: number;
}

export interface KofiEventRecord {
  messageId: string;
  type: 'Donation' | 'Subscription' | 'Shop Order' | 'Commission';
  fromName: string;
  amount: string;
  currency: string;
  startupUrl: string;
  receivedAtMs: number;
}

export interface SiteConfig {
  heroHeadline: string;
  heroSubtitle: string;
  announcementEnabled: boolean;
  announcementText: string;
  dailyRunLimit: number;
  primaryAiEngine: 'groq' | 'gemini';
  groqModel: FreeGroqModelId;
  geminiModel: FreeGeminiModelId;
  dmUrl: string;
  kofiUrl: string;
  maintenanceMode: boolean;
  updatedAtMs: number;
}

export type LeadStatus = 'New' | 'Contacted' | 'Closed';

export interface LeadRecord {
  id: string;
  name: string;
  email: string;
  websiteUrl: string;
  notes: string;
  source: string;
  status: LeadStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SubscriberRecord {
  id: string;
  email: string;
  source: string;
  createdAtMs: number;
}

export interface CachedSearchSummary {
  searchHash: string;
  keywords: string;
  subreddits: string[];
  engineUsed: 'groq+gemini' | 'gemini' | 'groq';
  threadCount: number;
  createdAtMs: number;
  expiresAtMs: number;
}

export interface NicheSubredditRulePublic {
  name: string;
  subscribers: string;
  selfPromoRule: string;
  bestPostingStyle: string;
}

export interface NicheFaqPublic {
  question: string;
  answer: string;
}

export interface CustomNicheRecord {
  slug: string;
  name: string;
  headline: string;
  description: string;
  defaultSearchQuery: string;
  topSubreddits: NicheSubredditRulePublic[];
  buyingIntentKeywords: string[];
  commonPainPoints: string[];
  sampleReplyAngle: string;
  faqs: NicheFaqPublic[];
  updatedAtMs: number;
}

export interface PublicConfigResponse {
  dmUrl: string;
  kofiUrl: string;
  sponsors: SponsorSpot[];
  supporters: SupporterEntry[];
  openSponsorSlots: number;
  totalSponsorSlots: number;
  siteConfig: SiteConfig;
  customNiches: CustomNicheRecord[];
}

export interface AdminAuthStatus {
  configuredViaEnv: boolean;
  claimed: boolean;
  authenticated: boolean;
}
