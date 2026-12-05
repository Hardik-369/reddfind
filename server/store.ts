import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GROQ_MODEL,
  isValidFreeGeminiModel,
  isValidFreeGroqModel,
} from '../src/lib/aiModels.ts';
import type {
  AnalyticsEventName,
  AnalyticsSummary,
  CachedSearchSummary,
  CustomNicheRecord,
  DailyAnalyticsRecord,
  DeepStrategyBrief,
  KofiEventRecord,
  LeadRecord,
  LeadStatus,
  RateLimitStatus,
  ScoredOpportunity,
  SiteConfig,
  SponsorSpot,
  SubscriberRecord,
  SupporterEntry,
} from '../src/types.ts';

export const DEFAULT_DAILY_RUN_LIMIT = 2;
export const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const SITE_CONFIG_CACHE_TTL_MS = 60 * 1000; // 60 seconds

function resolveWritableDataDir(): string {
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), 'reddfind-data');
  }
  const localDir = path.resolve(process.cwd(), '.data');
  try {
    fs.mkdirSync(localDir, { recursive: true });
    return localDir;
  } catch {
    return path.join(os.tmpdir(), 'reddfind-data');
  }
}

const DATA_DIR = resolveWritableDataDir();
const STORE_PATH = path.join(DATA_DIR, 'reddfind-store.json');

export interface CachedSearchEntry {
  searchHash: string;
  keywords: string;
  subreddits: string[];
  createdAtMs: number;
  expiresAtMs: number;
  engineUsed: 'groq+gemini' | 'gemini' | 'groq';
  threads: ScoredOpportunity[];
  strategy: DeepStrategyBrief | null;
}

interface RateLimitRecord {
  dailyKey: string;
  dateUtc: string;
  count: number;
  updatedAtMs: number;
}

interface DailyRateLimitSaltRecord {
  dateUtc: string;
  salt: string;
}

interface StoreShape {
  cachedSearches: Record<string, CachedSearchEntry>;
  rateLimits: Record<string, RateLimitRecord>;
  rateLimitSalt: DailyRateLimitSaltRecord | null;
  sponsors: Record<string, SponsorSpot>;
  supporters: Record<string, SupporterEntry>;
  kofiEvents: Record<string, KofiEventRecord>;
  analytics: Record<string, DailyAnalyticsRecord>;
  siteConfig: SiteConfig;
  leads: Record<string, LeadRecord>;
  subscribers: Record<string, SubscriberRecord>;
  customNiches: Record<string, CustomNicheRecord>;
  adminCredentialHash: string | null;
}

function defaultSiteConfig(): SiteConfig {
  return {
    heroHeadline: 'Find high-intent buyers on Reddit, 100% free.',
    heroSubtitle:
      'Enter your product or keywords to surface active questions and draft value-first replies in seconds.',
    announcementEnabled: false,
    announcementText: '',
    dailyRunLimit: DEFAULT_DAILY_RUN_LIMIT,
    primaryAiEngine: 'groq',
    groqModel: DEFAULT_GROQ_MODEL,
    geminiModel: DEFAULT_GEMINI_MODEL,
    dmUrl: '',
    kofiUrl: '',
    maintenanceMode: false,
    updatedAtMs: Date.now(),
  };
}

let memoryStore: StoreShape | null = null;
let txQueue: Promise<unknown> = Promise.resolve();
let siteConfigCache: { value: SiteConfig; expiresAtMs: number } | null = null;

function normalizeSponsor(raw: Partial<SponsorSpot> & { id: string }): SponsorSpot {
  return {
    id: raw.id,
    brandName: raw.brandName ?? '',
    tagline: raw.tagline ?? '',
    url: raw.url ?? '',
    badge: raw.badge || 'Featured',
    active: raw.active !== false,
    expiresAt: raw.expiresAt ?? '',
    createdAtMs: raw.createdAtMs ?? Date.now(),
    updatedAtMs: raw.updatedAtMs ?? Date.now(),
  };
}

function normalizeSupporter(raw: Partial<SupporterEntry> & { id: string }): SupporterEntry {
  return {
    id: raw.id,
    name: raw.name ?? '',
    url: raw.url ?? '',
    amount: raw.amount ?? '',
    message: raw.message ?? '',
    tier: raw.tier ?? 'Donation',
    active: raw.active !== false,
    createdAtMs: raw.createdAtMs ?? Date.now(),
  };
}

function loadStore(): StoreShape {
  if (memoryStore) return memoryStore;
  const fallbackConfig = defaultSiteConfig();
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreShape>;

      const normalizedSponsors: Record<string, SponsorSpot> = {};
      for (const [k, v] of Object.entries(parsed.sponsors ?? {})) {
        if (v) normalizedSponsors[k] = normalizeSponsor({ ...v, id: v.id || k });
      }

      const normalizedSupporters: Record<string, SupporterEntry> = {};
      for (const [k, v] of Object.entries(parsed.supporters ?? {})) {
        if (v) normalizedSupporters[k] = normalizeSupporter({ ...v, id: v.id || k });
      }

      const parsedSiteConfig = parsed.siteConfig
        ? {
            ...fallbackConfig,
            ...parsed.siteConfig,
            groqModel: isValidFreeGroqModel(parsed.siteConfig.groqModel)
              ? parsed.siteConfig.groqModel
              : DEFAULT_GROQ_MODEL,
            geminiModel: isValidFreeGeminiModel(parsed.siteConfig.geminiModel)
              ? parsed.siteConfig.geminiModel
              : DEFAULT_GEMINI_MODEL,
          }
        : fallbackConfig;

      const parsedSalt =
        parsed.rateLimitSalt &&
        typeof parsed.rateLimitSalt.dateUtc === 'string' &&
        typeof parsed.rateLimitSalt.salt === 'string' &&
        parsed.rateLimitSalt.salt.length >= 32
          ? parsed.rateLimitSalt
          : null;

      memoryStore = {
        cachedSearches: parsed.cachedSearches ?? {},
        rateLimits: parsed.rateLimits ?? {},
        rateLimitSalt: parsedSalt,
        sponsors: normalizedSponsors,
        supporters: normalizedSupporters,
        kofiEvents: parsed.kofiEvents ?? {},
        analytics: parsed.analytics ?? {},
        siteConfig: parsedSiteConfig,
        leads: parsed.leads ?? {},
        subscribers: parsed.subscribers ?? {},
        customNiches: parsed.customNiches ?? {},
        adminCredentialHash:
          typeof parsed.adminCredentialHash === 'string'
            ? parsed.adminCredentialHash
            : null,
      };
      return memoryStore;
    }
  } catch {
    // Fall back to fresh store if file is unreadable or corrupt
  }
  memoryStore = {
    cachedSearches: {},
    rateLimits: {},
    rateLimitSalt: null,
    sponsors: {},
    supporters: {},
    kofiEvents: {},
    analytics: {},
    siteConfig: fallbackConfig,
    leads: {},
    subscribers: {},
    customNiches: {},
    adminCredentialHash: null,
  };
  return memoryStore;
}

function persistStore(store: StoreShape): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch {
    // Keep serving from memory if filesystem write is restricted
  }
}

function withTransactionLock<T>(fn: () => T): Promise<T> {
  const run = txQueue.then(() => fn());
  txQueue = run.catch(() => undefined);
  return run;
}

export function getUtcDateString(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function getNextUtcMidnightIso(date = new Date()): string {
  const next = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1, 0, 0, 0, 0)
  );
  return next.toISOString();
}

function getOrRotateDailyRateLimitSalt(utcDate: string): string {
  const envSalt = process.env.RATE_LIMIT_SALT?.trim();
  if (envSalt && !envSalt.startsWith('MY_')) {
    return crypto.createHmac('sha256', envSalt).update(`reddfind-rl:${utcDate}`).digest('hex');
  }

  const store = loadStore();
  if (store.rateLimitSalt && store.rateLimitSalt.dateUtc === utcDate && store.rateLimitSalt.salt.length >= 32) {
    return store.rateLimitSalt.salt;
  }

  const freshSalt = crypto.randomBytes(32).toString('hex');
  store.rateLimitSalt = { dateUtc: utcDate, salt: freshSalt };
  persistStore(store);
  return freshSalt;
}

export function computeDailyKey(clientIp: string, utcDate = getUtcDateString()): string {
  const salt = getOrRotateDailyRateLimitSalt(utcDate);
  return crypto.createHash('sha256').update(`${clientIp}:${utcDate}:${salt}`).digest('hex');
}

export function computeSearchHash(keywords: string, subreddits: string[]): string {
  const normKeywords = keywords.trim().toLowerCase().replace(/\s+/g, ' ');
  const normSubs = [...subreddits]
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .sort()
    .join(',');
  return crypto.createHash('sha256').update(`${normKeywords}|${normSubs}`).digest('hex');
}

// --- Site Config (config/site, 60s memory cache) ---

export function getSiteConfig(bypassCache = false): SiteConfig {
  const now = Date.now();
  if (!bypassCache && siteConfigCache && siteConfigCache.expiresAtMs > now) {
    return siteConfigCache.value;
  }
  const store = loadStore();
  const cfg: SiteConfig = {
    ...defaultSiteConfig(),
    ...store.siteConfig,
  };
  siteConfigCache = {
    value: cfg,
    expiresAtMs: now + SITE_CONFIG_CACHE_TTL_MS,
  };
  return cfg;
}

export function updateSiteConfig(
  patch: Partial<Omit<SiteConfig, 'updatedAtMs'>>
): Promise<SiteConfig> {
  return withTransactionLock(() => {
    const store = loadStore();
    const updated: SiteConfig = {
      ...defaultSiteConfig(),
      ...store.siteConfig,
      ...patch,
      updatedAtMs: Date.now(),
    };
    store.siteConfig = updated;
    siteConfigCache = {
      value: updated,
      expiresAtMs: Date.now() + SITE_CONFIG_CACHE_TTL_MS,
    };
    persistStore(store);
    return updated;
  });
}

// --- Rate Limits ---

export function getRateLimitStatus(
  dailyKey: string,
  dailyLimit = getSiteConfig().dailyRunLimit
): RateLimitStatus {
  const store = loadStore();
  const todayUtc = getUtcDateString();
  const record = store.rateLimits[dailyKey];
  const used = record && record.dateUtc === todayUtc ? record.count : 0;
  return {
    remaining: Math.max(0, dailyLimit - used),
    limit: dailyLimit,
    used,
    resetAtUtc: getNextUtcMidnightIso(),
  };
}

export function consumeDailyRunTransaction(
  dailyKey: string,
  dateUtc = getUtcDateString(),
  dailyLimit = getSiteConfig().dailyRunLimit
): Promise<{ allowed: boolean; status: RateLimitStatus }> {
  return withTransactionLock(() => {
    const store = loadStore();
    const now = Date.now();

    for (const [key, rec] of Object.entries(store.rateLimits)) {
      if (rec.dateUtc !== dateUtc) {
        delete store.rateLimits[key];
      }
    }

    const existing = store.rateLimits[dailyKey];
    const currentCount = existing && existing.dateUtc === dateUtc ? existing.count : 0;

    if (currentCount >= dailyLimit) {
      return {
        allowed: false,
        status: {
          remaining: 0,
          limit: dailyLimit,
          used: currentCount,
          resetAtUtc: getNextUtcMidnightIso(),
        },
      };
    }

    const nextCount = currentCount + 1;
    store.rateLimits[dailyKey] = {
      dailyKey,
      dateUtc,
      count: nextCount,
      updatedAtMs: now,
    };
    persistStore(store);

    return {
      allowed: true,
      status: {
        remaining: Math.max(0, dailyLimit - nextCount),
        limit: dailyLimit,
        used: nextCount,
        resetAtUtc: getNextUtcMidnightIso(),
      },
    };
  });
}

// --- Search Cache ---

export function getCachedSearch(searchHash: string): CachedSearchEntry | null {
  const store = loadStore();
  const entry = store.cachedSearches[searchHash];
  if (!entry) return null;
  if (entry.expiresAtMs <= Date.now()) {
    delete store.cachedSearches[searchHash];
    persistStore(store);
    return null;
  }
  return entry;
}

export function saveCachedSearch(
  entry: Omit<CachedSearchEntry, 'createdAtMs' | 'expiresAtMs'>
): Promise<CachedSearchEntry> {
  return withTransactionLock(() => {
    const store = loadStore();
    const now = Date.now();

    for (const [hash, item] of Object.entries(store.cachedSearches)) {
      if (item.expiresAtMs <= now) {
        delete store.cachedSearches[hash];
      }
    }

    const fullEntry: CachedSearchEntry = {
      ...entry,
      createdAtMs: now,
      expiresAtMs: now + CACHE_TTL_MS,
    };
    store.cachedSearches[entry.searchHash] = fullEntry;
    persistStore(store);
    return fullEntry;
  });
}

export function listCachedSearches(limit = 40): CachedSearchSummary[] {
  const store = loadStore();
  const now = Date.now();
  return Object.values(store.cachedSearches)
    .filter((item) => item.expiresAtMs > now)
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, limit)
    .map((item) => ({
      searchHash: item.searchHash,
      keywords: item.keywords,
      subreddits: item.subreddits,
      engineUsed: item.engineUsed,
      threadCount: item.threads.length,
      createdAtMs: item.createdAtMs,
      expiresAtMs: item.expiresAtMs,
    }));
}

export function deleteCachedSearch(searchHash: string): Promise<boolean> {
  return withTransactionLock(() => {
    const store = loadStore();
    if (!store.cachedSearches[searchHash]) return false;
    delete store.cachedSearches[searchHash];
    persistStore(store);
    return true;
  });
}

export function clearAllCachedSearches(): Promise<number> {
  return withTransactionLock(() => {
    const store = loadStore();
    const count = Object.keys(store.cachedSearches).length;
    store.cachedSearches = {};
    persistStore(store);
    return count;
  });
}

// --- Sponsors ---

export function listActiveSponsors(limit = 2): SponsorSpot[] {
  const store = loadStore();
  const todayUtc = getUtcDateString();
  return Object.values(store.sponsors)
    .filter((s) => s.active && (!s.expiresAt || s.expiresAt >= todayUtc))
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
    .slice(0, limit);
}

export function listAllSponsors(): SponsorSpot[] {
  const store = loadStore();
  return Object.values(store.sponsors).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

export function createSponsor(input: {
  brandName: string;
  tagline: string;
  url: string;
  badge: string;
  active: boolean;
  expiresAt: string;
}): Promise<SponsorSpot> {
  return withTransactionLock(() => {
    const store = loadStore();
    const now = Date.now();
    const id = `sp_${crypto.randomBytes(6).toString('hex')}`;
    const sponsor: SponsorSpot = {
      id,
      brandName: input.brandName,
      tagline: input.tagline,
      url: input.url,
      badge: input.badge || 'Featured',
      active: input.active,
      expiresAt: input.expiresAt,
      createdAtMs: now,
      updatedAtMs: now,
    };
    store.sponsors[id] = sponsor;
    persistStore(store);
    return sponsor;
  });
}

export function updateSponsor(
  id: string,
  patch: Partial<Pick<SponsorSpot, 'brandName' | 'tagline' | 'url' | 'badge' | 'active' | 'expiresAt'>>
): Promise<SponsorSpot | null> {
  return withTransactionLock(() => {
    const store = loadStore();
    const existing = store.sponsors[id];
    if (!existing) return null;
    const updated: SponsorSpot = {
      ...existing,
      ...patch,
      updatedAtMs: Date.now(),
    };
    store.sponsors[id] = updated;
    persistStore(store);
    return updated;
  });
}

export function deleteSponsor(id: string): Promise<boolean> {
  return withTransactionLock(() => {
    const store = loadStore();
    if (!store.sponsors[id]) return false;
    delete store.sponsors[id];
    persistStore(store);
    return true;
  });
}

// --- Supporters ---

export function listActiveSupporters(limit = 24): SupporterEntry[] {
  const store = loadStore();
  return Object.values(store.supporters)
    .filter((s) => s.active)
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, limit);
}

export function listAllSupporters(): SupporterEntry[] {
  const store = loadStore();
  return Object.values(store.supporters).sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function createSupporter(input: {
  name: string;
  url: string;
  amount: string;
  message: string;
  tier: string;
  active: boolean;
}): Promise<SupporterEntry> {
  return withTransactionLock(() => {
    const store = loadStore();
    const id = `sup_${crypto.randomBytes(6).toString('hex')}`;
    const supporter: SupporterEntry = {
      id,
      name: input.name,
      url: input.url,
      amount: input.amount,
      message: input.message,
      tier: input.tier,
      active: input.active,
      createdAtMs: Date.now(),
    };
    store.supporters[id] = supporter;
    persistStore(store);
    return supporter;
  });
}

export function updateSupporter(
  id: string,
  patch: Partial<Pick<SupporterEntry, 'name' | 'url' | 'amount' | 'message' | 'tier' | 'active'>>
): Promise<SupporterEntry | null> {
  return withTransactionLock(() => {
    const store = loadStore();
    const existing = store.supporters[id];
    if (!existing) return null;
    const updated: SupporterEntry = {
      ...existing,
      ...patch,
    };
    store.supporters[id] = updated;
    persistStore(store);
    return updated;
  });
}

export function deleteSupporter(id: string): Promise<boolean> {
  return withTransactionLock(() => {
    const store = loadStore();
    if (!store.supporters[id]) return false;
    delete store.supporters[id];
    persistStore(store);
    return true;
  });
}

// --- Ko-fi Webhook Events (Idempotent) ---

export function listKofiEvents(limit = 50): KofiEventRecord[] {
  const store = loadStore();
  return Object.values(store.kofiEvents)
    .sort((a, b) => b.receivedAtMs - a.receivedAtMs)
    .slice(0, limit);
}

export function recordKofiEventTransaction(
  event: KofiEventRecord,
  supporterInput: { name: string; url: string; amount: string; message: string; tier: string } | null,
  extra?: { subscriberEmail?: string | null; commissionLead?: { name: string; email: string; websiteUrl: string; notes: string } | null }
): Promise<{ duplicate: boolean; supporterAdded: SupporterEntry | null }> {
  return withTransactionLock(() => {
    const store = loadStore();
    if (store.kofiEvents[event.messageId]) {
      return { duplicate: true, supporterAdded: null };
    }

    store.kofiEvents[event.messageId] = event;

    let supporterAdded: SupporterEntry | null = null;
    if (supporterInput) {
      const id = `kofi_${crypto.createHash('sha256').update(event.messageId).digest('hex').slice(0, 12)}`;
      supporterAdded = {
        id,
        name: supporterInput.name,
        url: supporterInput.url,
        amount: supporterInput.amount,
        message: supporterInput.message,
        tier: supporterInput.tier,
        active: true,
        createdAtMs: Date.now(),
      };
      store.supporters[id] = supporterAdded;
    }

    if (extra?.subscriberEmail) {
      const subId = `sub_${crypto.createHash('sha256').update(extra.subscriberEmail).digest('hex').slice(0, 12)}`;
      if (!store.subscribers[subId]) {
        store.subscribers[subId] = {
          id: subId,
          email: extra.subscriberEmail,
          source: `kofi_${event.type.toLowerCase()}`,
          createdAtMs: Date.now(),
        };
      }
    }

    if (extra?.commissionLead) {
      const leadId = `lead_${crypto.createHash('sha256').update(event.messageId).digest('hex').slice(0, 12)}`;
      store.leads[leadId] = {
        id: leadId,
        name: extra.commissionLead.name,
        email: extra.commissionLead.email,
        websiteUrl: extra.commissionLead.websiteUrl,
        notes: extra.commissionLead.notes,
        source: 'kofi_commission',
        status: 'New',
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
    }

    persistStore(store);
    return { duplicate: false, supporterAdded };
  });
}

// --- Done-For-You Leads & Weekly Subscribers ---

export function listLeads(): LeadRecord[] {
  const store = loadStore();
  return Object.values(store.leads).sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function createLead(input: {
  name: string;
  email: string;
  websiteUrl: string;
  notes: string;
  source: string;
  status?: LeadStatus;
}): Promise<LeadRecord> {
  return withTransactionLock(() => {
    const store = loadStore();
    const now = Date.now();
    const id = `lead_${crypto.randomBytes(6).toString('hex')}`;
    const lead: LeadRecord = {
      id,
      name: input.name,
      email: input.email,
      websiteUrl: input.websiteUrl,
      notes: input.notes,
      source: input.source,
      status: input.status ?? 'New',
      createdAtMs: now,
      updatedAtMs: now,
    };
    store.leads[id] = lead;
    persistStore(store);
    return lead;
  });
}

export function updateLeadStatus(id: string, status: LeadStatus): Promise<LeadRecord | null> {
  return withTransactionLock(() => {
    const store = loadStore();
    const existing = store.leads[id];
    if (!existing) return null;
    const updated: LeadRecord = {
      ...existing,
      status,
      updatedAtMs: Date.now(),
    };
    store.leads[id] = updated;
    persistStore(store);
    return updated;
  });
}

export function deleteLead(id: string): Promise<boolean> {
  return withTransactionLock(() => {
    const store = loadStore();
    if (!store.leads[id]) return false;
    delete store.leads[id];
    persistStore(store);
    return true;
  });
}

export function listSubscribers(): SubscriberRecord[] {
  const store = loadStore();
  return Object.values(store.subscribers).sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function upsertSubscriber(email: string, source = 'admin'): Promise<SubscriberRecord> {
  return withTransactionLock(() => {
    const store = loadStore();
    const id = `sub_${crypto.createHash('sha256').update(email.toLowerCase()).digest('hex').slice(0, 12)}`;
    const existing = store.subscribers[id];
    if (existing) return existing;
    const record: SubscriberRecord = {
      id,
      email: email.toLowerCase(),
      source,
      createdAtMs: Date.now(),
    };
    store.subscribers[id] = record;
    persistStore(store);
    return record;
  });
}

export function deleteSubscriber(id: string): Promise<boolean> {
  return withTransactionLock(() => {
    const store = loadStore();
    if (!store.subscribers[id]) return false;
    delete store.subscribers[id];
    persistStore(store);
    return true;
  });
}

// --- Custom pSEO Niches (customNiches) ---

export function listCustomNiches(): CustomNicheRecord[] {
  const store = loadStore();
  return Object.values(store.customNiches).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

export function upsertCustomNiche(niche: Omit<CustomNicheRecord, 'updatedAtMs'>): Promise<CustomNicheRecord> {
  return withTransactionLock(() => {
    const store = loadStore();
    const record: CustomNicheRecord = {
      ...niche,
      updatedAtMs: Date.now(),
    };
    store.customNiches[niche.slug] = record;
    persistStore(store);
    return record;
  });
}

export function deleteCustomNiche(slug: string): Promise<boolean> {
  return withTransactionLock(() => {
    const store = loadStore();
    if (!store.customNiches[slug]) return false;
    delete store.customNiches[slug];
    persistStore(store);
    return true;
  });
}

// --- Admin Credentials (First-run Claim Fallback when ADMIN_SECRET is unset) ---

export function getClaimedAdminHash(): string | null {
  const store = loadStore();
  return store.adminCredentialHash;
}

export function claimAdminPasscodeTransaction(passcodeHash: string): Promise<boolean> {
  return withTransactionLock(() => {
    const store = loadStore();
    if (store.adminCredentialHash) return false;
    store.adminCredentialHash = passcodeHash;
    persistStore(store);
    return true;
  });
}

export function updateAdminPasscodeHashTransaction(passcodeHash: string): Promise<void> {
  return withTransactionLock(() => {
    const store = loadStore();
    store.adminCredentialHash = passcodeHash;
    persistStore(store);
  });
}

// --- Lightweight Daily Conversion & Sponsor Analytics ---

function emptyAnalyticsDay(dateUtc: string): DailyAnalyticsRecord {
  return {
    dateUtc,
    searches: 0,
    copy_reply: 0,
    sponsor_click: 0,
    dm_claim_click: 0,
    kofi_click: 0,
    updatedAtMs: Date.now(),
  };
}

export function incrementDailyAnalyticsTransaction(
  event: AnalyticsEventName,
  dateUtc = getUtcDateString()
): Promise<DailyAnalyticsRecord> {
  return withTransactionLock(() => {
    const store = loadStore();
    const existing = store.analytics[dateUtc] ?? emptyAnalyticsDay(dateUtc);
    const updated: DailyAnalyticsRecord = {
      ...existing,
      [event]: (existing[event] ?? 0) + 1,
      updatedAtMs: Date.now(),
    };
    store.analytics[dateUtc] = updated;
    persistStore(store);
    return updated;
  });
}

export function getAnalyticsSummary(): AnalyticsSummary {
  const store = loadStore();
  const now = new Date();
  const todayUtc = getUtcDateString(now);

  const last7Keys = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    last7Keys.add(getUtcDateString(d));
  }

  const days = Object.values(store.analytics).sort((a, b) => b.dateUtc.localeCompare(a.dateUtc));

  const totals = {
    searches: 0,
    copy_reply: 0,
    sponsor_click: 0,
    dm_claim_click: 0,
    kofi_click: 0,
  };

  const last7DaysTotals = {
    searches: 0,
    copy_reply: 0,
    sponsor_click: 0,
    dm_claim_click: 0,
    kofi_click: 0,
  };

  for (const day of days) {
    totals.searches += day.searches ?? 0;
    totals.copy_reply += day.copy_reply ?? 0;
    totals.sponsor_click += day.sponsor_click ?? 0;
    totals.dm_claim_click += day.dm_claim_click ?? 0;
    totals.kofi_click += day.kofi_click ?? 0;

    if (last7Keys.has(day.dateUtc)) {
      last7DaysTotals.searches += day.searches ?? 0;
      last7DaysTotals.copy_reply += day.copy_reply ?? 0;
      last7DaysTotals.sponsor_click += day.sponsor_click ?? 0;
      last7DaysTotals.dm_claim_click += day.dm_claim_click ?? 0;
      last7DaysTotals.kofi_click += day.kofi_click ?? 0;
    }
  }

  return {
    totals,
    last7DaysTotals,
    today: store.analytics[todayUtc] ?? emptyAnalyticsDay(todayUtc),
    recentDays: days.slice(0, 7),
  };
}
