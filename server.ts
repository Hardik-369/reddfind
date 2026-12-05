import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { runDualAiAnalysis } from './server/dualAi.ts';
import { fetchRedditOpportunities, sanitizeSubreddits } from './server/reddit.ts';
import {
  buildAdminSessionCookieHeader,
  checkAdminLoginRateLimit,
  checkTrackRateLimit,
  clearAdminLoginFailures,
  createAdminSessionToken,
  extractStartupUrlFromMessage,
  getAdminEmail,
  hashPasscode,
  isValidRecordId,
  recordAdminLoginFailure,
  sanitizeDateString,
  sanitizeEmail,
  sanitizeExternalUrl,
  sanitizePlainText,
  timingSafeStringEqual,
  validateStrongPassword,
  verifyAdminCsrf,
  verifyAdminRequestCookie,
  verifyPasscodeHash,
} from './server/security.ts';
import {
  claimAdminPasscodeTransaction,
  clearAllCachedSearches,
  computeDailyKey,
  computeSearchHash,
  consumeDailyRunTransaction,
  createLead,
  createSponsor,
  createSupporter,
  deleteCachedSearch,
  deleteCustomNiche,
  deleteLead,
  deleteSponsor,
  deleteSubscriber,
  deleteSupporter,
  getAnalyticsSummary,
  getCachedSearch,
  getClaimedAdminHash,
  getRateLimitStatus,
  getSiteConfig,
  getUtcDateString,
  incrementDailyAnalyticsTransaction,
  listActiveSponsors,
  listActiveSupporters,
  listAllSponsors,
  listAllSupporters,
  listCachedSearches,
  listCustomNiches,
  listKofiEvents,
  listLeads,
  listSubscribers,
  recordKofiEventTransaction,
  saveCachedSearch,
  updateAdminPasscodeHashTransaction,
  updateLeadStatus,
  updateSiteConfig,
  updateSponsor,
  updateSupporter,
  upsertCustomNiche,
  upsertSubscriber,
} from './server/store.ts';
import { NICHES, type NicheProfile } from './src/data/niches.ts';
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GROQ_MODEL,
  isValidFreeGeminiModel,
  isValidFreeGroqModel,
} from './src/lib/aiModels.ts';
import { buildHomeJsonLd, buildNicheJsonLd } from './src/lib/seo.ts';
import type {
  AnalyticsEventName,
  CustomNicheRecord,
  FindThreadsResponse,
  KofiEventRecord,
  LeadStatus,
  PublicConfigResponse,
} from './src/types.ts';

const VALID_ANALYTICS_EVENTS = new Set<AnalyticsEventName>([
  'searches',
  'copy_reply',
  'sponsor_click',
  'dm_claim_click',
  'kofi_click',
]);

const VALID_LEAD_STATUSES = new Set<LeadStatus>(['New', 'Contacted', 'Closed']);

const TOTAL_SPONSOR_SLOTS = 2;

function extractClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0].split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || '127.0.0.1';
}

function isHttpsRequest(req: express.Request): boolean {
  const rawProto = req.headers['x-forwarded-proto'];
  const forwarded = (Array.isArray(rawProto) ? rawProto[0] : rawProto || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return Boolean(req.secure || forwarded === 'https' || process.env.NODE_ENV === 'production');
}

function getEnvAdminSecret(): string | null {
  const raw = process.env.ADMIN_SECRET?.trim();
  if (!raw || raw.startsWith('MY_')) return null;
  return raw;
}

function getPublicUrlFromEnv(keys: string[]): string {
  for (const key of keys) {
    const val = process.env[key]?.trim();
    if (!val || val.startsWith('MY_')) continue;
    const safe = sanitizeExternalUrl(val);
    if (safe) return safe;
  }
  return '';
}

function requireAdminAuth(req: express.Request, res: express.Response, next: express.NextFunction): void {
  if (!verifyAdminRequestCookie(req.headers.cookie)) {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Admin authentication required.' });
    return;
  }
  if (!verifyAdminCsrf(req)) {
    res.status(403).json({ error: 'CSRF_FAILED', message: 'Invalid request origin for admin action.' });
    return;
  }
  next();
}

function customNicheToProfile(record: CustomNicheRecord): NicheProfile {
  return {
    slug: record.slug,
    name: record.name,
    headline: record.headline,
    description: record.description,
    defaultSearchQuery: record.defaultSearchQuery,
    topSubreddits: record.topSubreddits,
    buyingIntentKeywords: record.buyingIntentKeywords,
    commonPainPoints: record.commonPainPoints,
    sampleReplyAngle: record.sampleReplyAngle,
    faqs: record.faqs,
  };
}

function getMergedNiches(): NicheProfile[] {
  const custom = listCustomNiches().map(customNicheToProfile);
  const customBySlug = new Map(custom.map((n) => [n.slug, n]));
  const merged = NICHES.map((base) => customBySlug.get(base.slug) ?? base);
  const baseSlugs = new Set(NICHES.map((n) => n.slug));
  for (const c of custom) {
    if (!baseSlugs.has(c.slug)) {
      merged.push(c);
    }
  }
  return merged;
}

function clearAdminCookieHeader(req: express.Request): string {
  return buildAdminSessionCookieHeader('', { secure: isHttpsRequest(req), maxAgeSec: 0 });
}

function parseOptionalHttpsUrl(raw: unknown): { valid: boolean; value: string } {
  if (typeof raw !== 'string') return { valid: false, value: '' };
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, value: '' };
  const safe = sanitizeExternalUrl(trimmed);
  return safe ? { valid: true, value: safe } : { valid: false, value: '' };
}

function sanitizeCustomNicheBody(
  rawBody: Record<string, unknown>,
  slugOverride?: string
): { error?: string; niche?: Omit<CustomNicheRecord, 'updatedAtMs'> } {
  const rawSlug = slugOverride ?? (typeof rawBody.slug === 'string' ? rawBody.slug : '');
  const slug = rawSlug.trim().toLowerCase();
  if (!/^[a-z0-9-]{2,50}$/.test(slug)) {
    return { error: 'Slug must be 2–50 lowercase letters, numbers, or hyphens.' };
  }

  const name = sanitizePlainText(rawBody.name, 60);
  if (name.length < 2) {
    return { error: 'Niche name must be 2–60 characters.' };
  }

  const headline =
    sanitizePlainText(rawBody.headline, 140) || `Find High-Intent Reddit Leads for ${name}`;
  const description =
    sanitizePlainText(rawBody.description, 260) ||
    `Discover high-intent buyers and software recommendations for ${name} on Reddit.`;
  const defaultSearchQuery =
    sanitizePlainText(rawBody.defaultSearchQuery, 180) || `${name} tool recommendation`;

  const rawSubs = Array.isArray(rawBody.topSubreddits) ? rawBody.topSubreddits : [];
  const topSubreddits = rawSubs
    .slice(0, 8)
    .map((entry) => {
      if (typeof entry === 'string') {
        const subName = entry.trim().replace(/^\/?r\//i, '');
        if (!/^[a-zA-Z0-9_]{2,24}$/.test(subName)) return null;
        return {
          name: subName,
          subscribers: 'Active',
          selfPromoRule: 'Lead with direct help; follow weekly promo threads',
          bestPostingStyle: 'Practical workflow guidance & honest tradeoffs',
        };
      }
      if (entry && typeof entry === 'object') {
        const obj = entry as Record<string, unknown>;
        const subName = String(obj.name ?? '').trim().replace(/^\/?r\//i, '');
        if (!/^[a-zA-Z0-9_]{2,24}$/.test(subName)) return null;
        return {
          name: subName,
          subscribers: sanitizePlainText(obj.subscribers, 24) || 'Active',
          selfPromoRule:
            sanitizePlainText(obj.selfPromoRule, 140) ||
            'Value-first replies; disclose affiliation',
          bestPostingStyle:
            sanitizePlainText(obj.bestPostingStyle, 140) ||
            'Direct solution before mentioning product',
        };
      }
      return null;
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  if (topSubreddits.length === 0) {
    return { error: 'Include at least 1 valid target subreddit.' };
  }

  const buyingIntentKeywords = (Array.isArray(rawBody.buyingIntentKeywords)
    ? rawBody.buyingIntentKeywords
    : []
  )
    .map((k) => sanitizePlainText(k, 80))
    .filter(Boolean)
    .slice(0, 8);

  const commonPainPoints = (Array.isArray(rawBody.commonPainPoints)
    ? rawBody.commonPainPoints
    : []
  )
    .map((p) => sanitizePlainText(p, 160))
    .filter(Boolean)
    .slice(0, 8);

  const sampleReplyAngle =
    sanitizePlainText(rawBody.sampleReplyAngle, 320) ||
    `Answer the poster's exact workflow bottleneck in two actionable sentences before mentioning your ${name} tool.`;

  const faqsRaw = Array.isArray(rawBody.faqs) ? rawBody.faqs : [];
  const parsedFaqs = faqsRaw
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const question = sanitizePlainText(obj.question, 160);
      const answer = sanitizePlainText(obj.answer, 400);
      if (!question || !answer) return null;
      return { question, answer };
    })
    .filter((f): f is NonNullable<typeof f> => Boolean(f))
    .slice(0, 5);

  const subNames = topSubreddits
    .slice(0, 3)
    .map((s) => `r/${s.name}`)
    .join(', ');

  const faqs =
    parsedFaqs.length > 0
      ? parsedFaqs
      : [
          {
            question: `How do I find high-intent Reddit leads for ${name}?`,
            answer: `Monitor recent posts in ${subNames} for buying signals like "looking for", "recommend", or "alternative". Solve the user's question first in plain language before mentioning your product.`,
          },
          {
            question: `Which subreddits work best for ${name}?`,
            answer: `Founders and buyers frequently post comparison and workflow threads in ${subNames}. Checking new posts daily helps you reply early with practical guidance.`,
          },
        ];

  return {
    niche: {
      slug,
      name,
      headline,
      description,
      defaultSearchQuery,
      topSubreddits,
      buyingIntentKeywords:
        buyingIntentKeywords.length > 0
          ? buyingIntentKeywords
          : [`best ${name.toLowerCase()} tool`, `${name.toLowerCase()} alternative`],
      commonPainPoints:
        commonPainPoints.length > 0
          ? commonPainPoints
          : [`Slow manual workflows for ${name.toLowerCase()} teams`, 'Overpriced legacy software'],
      sampleReplyAngle,
      faqs,
    },
  };
}

export async function createApp(): Promise<express.Express> {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use(express.json({ limit: '128kb' }));
  app.use(express.urlencoded({ extended: true, limit: '128kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/public-config', (_req, res) => {
    const siteConfig = getSiteConfig();
    const activeSponsors = listActiveSponsors(TOTAL_SPONSOR_SLOTS);
    const activeSupporters = listActiveSupporters(24);
    const payload: PublicConfigResponse = {
      dmUrl: siteConfig.dmUrl || getPublicUrlFromEnv(['VITE_DM_URL', 'NEXT_PUBLIC_DM_URL']),
      kofiUrl: siteConfig.kofiUrl || getPublicUrlFromEnv(['VITE_KOFI_URL', 'NEXT_PUBLIC_KOFI_URL']),
      sponsors: activeSponsors,
      supporters: activeSupporters,
      openSponsorSlots: Math.max(0, TOTAL_SPONSOR_SLOTS - activeSponsors.length),
      totalSponsorSlots: TOTAL_SPONSOR_SLOTS,
      siteConfig,
      customNiches: listCustomNiches(),
    };
    res.setHeader('Cache-Control', 'no-store');
    res.json(payload);
  });

  app.get('/api/rate-limit', (req, res) => {
    const siteConfig = getSiteConfig();
    const clientIp = extractClientIp(req);
    const utcDate = getUtcDateString();
    const dailyKey = computeDailyKey(clientIp, utcDate);
    res.json(getRateLimitStatus(dailyKey, siteConfig.dailyRunLimit));
  });

  app.post('/api/find-threads', async (req, res) => {
    const siteConfig = getSiteConfig();
    if (siteConfig.maintenanceMode) {
      res.status(503).json({
        error: 'MAINTENANCE_MODE',
        message: 'ReddFind is currently undergoing brief maintenance. Please check back shortly.',
      });
      return;
    }

    const keywords = sanitizePlainText(req.body?.keywords, 300);

    if (keywords.length < 2 || keywords.length > 300) {
      res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'Enter a product description or 1–3 keywords (2–300 characters).',
      });
      return;
    }

    const subreddits = sanitizeSubreddits(req.body?.subreddits);
    const clientIp = extractClientIp(req);
    const utcDate = getUtcDateString();
    const dailyKey = computeDailyKey(clientIp, utcDate);

    // Enforce server-side transactional daily limit (configured in config/site)
    const limitTx = await consumeDailyRunTransaction(dailyKey, utcDate, siteConfig.dailyRunLimit);
    if (!limitTx.allowed) {
      res.status(429).json({
        error: 'DAILY_LIMIT_REACHED',
        remaining: 0,
        limit: limitTx.status.limit,
        used: limitTx.status.used,
        resetAtUtc: limitTx.status.resetAtUtc,
      });
      return;
    }

    await incrementDailyAnalyticsTransaction('searches', utcDate);

    const searchHash = computeSearchHash(keywords, subreddits);
    const cached = getCachedSearch(searchHash);
    if (cached) {
      const emptyMessage =
        cached.threads.length === 0
          ? 'No high-intent Reddit threads matched right now. Try broader 1–2 word keywords or remove subreddit filters.'
          : undefined;
      const payload: FindThreadsResponse = {
        threads: cached.threads,
        strategy: cached.strategy,
        cached: true,
        cacheExpiresAtMs: cached.expiresAtMs,
        engineUsed: cached.engineUsed,
        rateLimit: limitTx.status,
        emptyMessage,
        queryNormalized: {
          keywords,
          subreddits,
        },
      };
      res.json(payload);
      return;
    }

    try {
      const candidates = await fetchRedditOpportunities(keywords, subreddits);
      if (candidates.length === 0) {
        const emptyMessage =
          'No recent high-intent Reddit threads matched those exact terms. Try broader 1–2 word keywords or remove subreddit filters to scan across more communities.';
        const payload: FindThreadsResponse = {
          threads: [],
          strategy: null,
          cached: false,
          cacheExpiresAtMs: Date.now(),
          engineUsed: siteConfig.primaryAiEngine,
          rateLimit: limitTx.status,
          emptyMessage,
          queryNormalized: {
            keywords,
            subreddits,
          },
        };
        res.json(payload);
        return;
      }

      const { threads, strategy, engineUsed } = await runDualAiAnalysis(
        keywords,
        candidates,
        siteConfig.primaryAiEngine,
        {
          groqModel: siteConfig.groqModel,
          geminiModel: siteConfig.geminiModel,
        }
      );

      const saved = await saveCachedSearch({
        searchHash,
        keywords,
        subreddits,
        engineUsed,
        threads,
        strategy,
      });

      const payload: FindThreadsResponse = {
        threads: saved.threads,
        strategy: saved.strategy,
        cached: false,
        cacheExpiresAtMs: saved.expiresAtMs,
        engineUsed: saved.engineUsed,
        rateLimit: limitTx.status,
        queryNormalized: {
          keywords,
          subreddits,
        },
      };
      res.json(payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to analyze Reddit threads.';
      res.status(502).json({
        error: 'UPSTREAM_ERROR',
        message,
        rateLimit: limitTx.status,
      });
    }
  });

  // --- Lightweight Conversion & Sponsor Analytics (/api/track) ---
  app.post('/api/track', async (req, res) => {
    const clientIp = extractClientIp(req);
    if (!checkTrackRateLimit(clientIp)) {
      res.status(429).json({ error: 'RATE_LIMITED' });
      return;
    }

    const rawEvent = typeof req.body?.event === 'string' ? req.body.event.trim() : '';
    if (!VALID_ANALYTICS_EVENTS.has(rawEvent as AnalyticsEventName)) {
      res.status(400).json({ error: 'INVALID_EVENT' });
      return;
    }

    await incrementDailyAnalyticsTransaction(rawEvent as AnalyticsEventName);
    res.status(202).json({ ok: true });
  });

  // --- Ko-fi Webhook (form-urlencoded `data={...}` or JSON) ---
  app.post('/api/kofi-webhook', async (req, res) => {
    const expectedToken = process.env.KOFI_VERIFICATION_TOKEN?.trim();
    if (!expectedToken || expectedToken.startsWith('MY_')) {
      res.status(503).json({
        error: 'WEBHOOK_NOT_CONFIGURED',
        message: 'KOFI_VERIFICATION_TOKEN is not configured on the server.',
      });
      return;
    }

    let eventData: Record<string, unknown> | null = null;
    try {
      const rawData = req.body?.data;
      if (typeof rawData === 'string') {
        eventData = JSON.parse(rawData) as Record<string, unknown>;
      } else if (rawData && typeof rawData === 'object') {
        eventData = rawData as Record<string, unknown>;
      } else if (req.body && typeof req.body === 'object' && 'verification_token' in req.body) {
        eventData = req.body as Record<string, unknown>;
      }
    } catch {
      res.status(400).json({ error: 'INVALID_PAYLOAD', message: 'Malformed Ko-fi webhook payload.' });
      return;
    }

    if (!eventData || typeof eventData.verification_token !== 'string') {
      res.status(400).json({ error: 'INVALID_PAYLOAD', message: 'Missing verification_token.' });
      return;
    }

    if (!timingSafeStringEqual(eventData.verification_token, expectedToken)) {
      res.status(401).json({ error: 'INVALID_VERIFICATION_TOKEN' });
      return;
    }

    const messageId = typeof eventData.message_id === 'string' ? eventData.message_id.trim().slice(0, 128) : '';
    if (!messageId) {
      res.status(400).json({ error: 'INVALID_PAYLOAD', message: 'Missing message_id.' });
      return;
    }

    const rawType = typeof eventData.type === 'string' ? eventData.type : 'Donation';
    const validTypes = new Set(['Donation', 'Subscription', 'Shop Order', 'Commission']);
    const eventType = (validTypes.has(rawType) ? rawType : 'Donation') as KofiEventRecord['type'];

    const fromName = sanitizePlainText(eventData.from_name, 60) || 'Anonymous Supporter';
    const message = sanitizePlainText(eventData.message, 240);
    const amount = eventData.amount !== undefined ? sanitizePlainText(String(eventData.amount), 24) || '0' : '0';
    const currency = sanitizePlainText(eventData.currency, 10) || 'USD';
    const tierName = sanitizePlainText(eventData.tier_name, 40) || eventType;
    const isPublic = eventData.is_public !== false;
    const senderEmail = sanitizeEmail(eventData.email);

    const startupUrl = extractStartupUrlFromMessage(message);

    const kofiEvent: KofiEventRecord = {
      messageId,
      type: eventType,
      fromName,
      amount,
      currency,
      startupUrl,
      receivedAtMs: Date.now(),
    };

    const supporterInput =
      isPublic && startupUrl
        ? {
            name: fromName,
            url: startupUrl,
            amount: amount && currency ? `${amount} ${currency}` : amount,
            message,
            tier: tierName,
          }
        : null;

    const result = await recordKofiEventTransaction(kofiEvent, supporterInput, {
      subscriberEmail: eventType === 'Subscription' && senderEmail ? senderEmail : null,
      commissionLead:
        eventType === 'Commission'
          ? {
              name: fromName,
              email: senderEmail || '',
              websiteUrl: startupUrl,
              notes: message || `Ko-fi Commission (${amount} ${currency})`,
            }
          : null,
    });

    res.json({
      ok: true,
      duplicate: result.duplicate,
      supporterAdded: Boolean(result.supporterAdded),
    });
  });

  // --- Admin Auth Routes (Email + Strong Password + Signed HttpOnly Session Cookie) ---
  const sendAuthStatus = (req: express.Request, res: express.Response) => {
    const envSecret = getEnvAdminSecret();
    const claimed = Boolean(getClaimedAdminHash());
    const authenticated = verifyAdminRequestCookie(req.headers.cookie);
    res.json({
      configuredViaEnv: Boolean(envSecret),
      claimed,
      authenticated,
    });
  };

  app.get('/api/admin/auth', sendAuthStatus);
  app.get('/api/admin/auth/status', sendAuthStatus);

  app.post('/api/admin/auth', async (req, res) => {
    if (!verifyAdminCsrf(req)) {
      res.status(403).json({ error: 'CSRF_FAILED', message: 'Invalid request origin.' });
      return;
    }

    const mode = typeof req.body?.mode === 'string' ? req.body.mode : 'auto';
    if (mode === 'logout') {
      res.setHeader('Set-Cookie', clearAdminCookieHeader(req));
      res.json({ ok: true });
      return;
    }

    const clientIp = extractClientIp(req);
    const rateCheck = checkAdminLoginRateLimit(clientIp);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
      res.status(429).json({
        error: 'TOO_MANY_ATTEMPTS',
        message: `Too many failed sign-in attempts. Try again in ${Math.ceil(rateCheck.retryAfterSec / 60)} minute(s).`,
      });
      return;
    }

    const submittedEmail = sanitizeEmail(req.body?.email);
    const password =
      typeof req.body?.password === 'string'
        ? req.body.password
        : typeof req.body?.passcode === 'string'
          ? req.body.passcode
          : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : undefined;

    const allowedAdminEmail = getAdminEmail();
    if (!submittedEmail || !timingSafeStringEqual(submittedEmail, allowedAdminEmail)) {
      const failure = recordAdminLoginFailure(clientIp);
      if (failure.locked) {
        res.setHeader('Retry-After', String(failure.retryAfterSec));
        res.status(429).json({
          error: 'TOO_MANY_ATTEMPTS',
          message: 'Too many failed sign-in attempts. Locked for 15 minutes.',
        });
        return;
      }
      res.status(401).json({
        error: 'INVALID_CREDENTIALS',
        message: 'Invalid admin email or password.',
      });
      return;
    }

    const envSecret = getEnvAdminSecret();

    // First-run setup when ADMIN_SECRET is unset and no password hash has been claimed yet
    if (!envSecret && !getClaimedAdminHash()) {
      const strengthError = validateStrongPassword(password);
      if (strengthError) {
        res.status(400).json({ error: 'WEAK_PASSWORD', message: strengthError });
        return;
      }
      if (confirmPassword !== undefined && password !== confirmPassword) {
        res.status(400).json({ error: 'PASSWORD_MISMATCH', message: 'Passwords do not match.' });
        return;
      }

      const hash = hashPasscode(password);
      const claimed = await claimAdminPasscodeTransaction(hash);
      if (!claimed) {
        res.status(409).json({
          error: 'ALREADY_CLAIMED',
          message: 'Admin credentials have already been claimed. Sign in instead.',
        });
        return;
      }

      clearAdminLoginFailures(clientIp);
      const session = createAdminSessionToken(allowedAdminEmail);
      res.setHeader(
        'Set-Cookie',
        buildAdminSessionCookieHeader(session.token, { secure: isHttpsRequest(req) })
      );
      res.json({ ok: true, expiresAtMs: session.expiresAtMs });
      return;
    }

    if (!password) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'Enter your admin email and password.' });
      return;
    }

    if (envSecret) {
      if (!timingSafeStringEqual(password, envSecret)) {
        const failure = recordAdminLoginFailure(clientIp);
        if (failure.locked) {
          res.setHeader('Retry-After', String(failure.retryAfterSec));
          res.status(429).json({
            error: 'TOO_MANY_ATTEMPTS',
            message: 'Too many failed sign-in attempts. Locked for 15 minutes.',
          });
          return;
        }
        res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid admin email or password.' });
        return;
      }
    } else {
      const claimedHash = getClaimedAdminHash();
      if (!claimedHash || !verifyPasscodeHash(password, claimedHash)) {
        const failure = recordAdminLoginFailure(clientIp);
        if (failure.locked) {
          res.setHeader('Retry-After', String(failure.retryAfterSec));
          res.status(429).json({
            error: 'TOO_MANY_ATTEMPTS',
            message: 'Too many failed sign-in attempts. Locked for 15 minutes.',
          });
          return;
        }
        res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid admin email or password.' });
        return;
      }
    }

    clearAdminLoginFailures(clientIp);
    const session = createAdminSessionToken(allowedAdminEmail);
    res.setHeader(
      'Set-Cookie',
      buildAdminSessionCookieHeader(session.token, { secure: isHttpsRequest(req) })
    );
    res.json({ ok: true, expiresAtMs: session.expiresAtMs });
  });

  app.post('/api/admin/auth/password', requireAdminAuth, async (req, res) => {
    if (getEnvAdminSecret()) {
      res.status(409).json({
        error: 'ENV_SECRET_ACTIVE',
        message: 'Password is managed via ADMIN_SECRET in environment variables.',
      });
      return;
    }

    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : undefined;

    const claimedHash = getClaimedAdminHash();
    if (!claimedHash || !verifyPasscodeHash(currentPassword, claimedHash)) {
      res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Current password is incorrect.' });
      return;
    }

    const strengthError = validateStrongPassword(newPassword);
    if (strengthError) {
      res.status(400).json({ error: 'WEAK_PASSWORD', message: strengthError });
      return;
    }
    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      res.status(400).json({ error: 'PASSWORD_MISMATCH', message: 'New passwords do not match.' });
      return;
    }

    await updateAdminPasscodeHashTransaction(hashPasscode(newPassword));
    const session = createAdminSessionToken(getAdminEmail());
    res.setHeader(
      'Set-Cookie',
      buildAdminSessionCookieHeader(session.token, { secure: isHttpsRequest(req) })
    );
    res.json({ ok: true });
  });

  app.delete('/api/admin/auth', (req, res) => {
    if (!verifyAdminCsrf(req)) {
      res.status(403).json({ error: 'CSRF_FAILED' });
      return;
    }
    res.setHeader('Set-Cookie', clearAdminCookieHeader(req));
    res.json({ ok: true });
  });

  app.post('/api/admin/auth/logout', (req, res) => {
    if (!verifyAdminCsrf(req)) {
      res.status(403).json({ error: 'CSRF_FAILED' });
      return;
    }
    res.setHeader('Set-Cookie', clearAdminCookieHeader(req));
    res.json({ ok: true });
  });

  // --- Admin Protected Control Center APIs ---
  app.get('/api/admin/overview', requireAdminAuth, (_req, res) => {
    res.json({
      sponsors: listAllSponsors(),
      supporters: listAllSupporters(),
      kofiEvents: listKofiEvents(40),
      analytics: getAnalyticsSummary(),
      siteConfig: getSiteConfig(true),
      leads: listLeads(),
      subscribers: listSubscribers(),
      cachedSearches: listCachedSearches(40),
      customNiches: listCustomNiches(),
    });
  });

  // Sponsors CRUD
  app.get('/api/admin/sponsors', requireAdminAuth, (_req, res) => {
    res.json({ sponsors: listAllSponsors() });
  });

  app.post('/api/admin/sponsors', requireAdminAuth, async (req, res) => {
    const brandName = sanitizePlainText(req.body?.brandName, 60);
    const tagline = sanitizePlainText(req.body?.tagline, 160);
    const safeUrl = sanitizeExternalUrl(req.body?.url);
    const badge = sanitizePlainText(req.body?.badge, 24) || 'Featured';
    const active = req.body?.active !== false;
    const expiresAt = sanitizeDateString(req.body?.expiresAt);

    if (brandName.length < 1 || brandName.length > 60) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'Brand Name must be 1–60 characters.' });
      return;
    }
    if (tagline.length < 4 || tagline.length > 160) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'Tagline must be 4–160 characters.' });
      return;
    }
    if (!safeUrl) {
      res.status(400).json({ error: 'INVALID_URL', message: 'Enter a valid public https:// URL.' });
      return;
    }
    if (req.body?.expiresAt && !expiresAt) {
      res.status(400).json({ error: 'INVALID_DATE', message: 'Expiry date must use YYYY-MM-DD format.' });
      return;
    }

    const sponsor = await createSponsor({
      brandName,
      tagline,
      url: safeUrl,
      badge,
      active,
      expiresAt,
    });
    res.status(201).json({ sponsor });
  });

  app.patch('/api/admin/sponsors/:id', requireAdminAuth, async (req, res) => {
    const { id } = req.params;
    if (!isValidRecordId(id)) {
      res.status(400).json({ error: 'INVALID_ID' });
      return;
    }

    const patch: Partial<{
      brandName: string;
      tagline: string;
      url: string;
      badge: string;
      active: boolean;
      expiresAt: string;
    }> = {};
    if (req.body?.brandName !== undefined) {
      const val = sanitizePlainText(req.body.brandName, 60);
      if (val.length < 1 || val.length > 60) {
        res.status(400).json({ error: 'INVALID_INPUT', message: 'Brand Name must be 1–60 characters.' });
        return;
      }
      patch.brandName = val;
    }
    if (req.body?.tagline !== undefined) {
      const val = sanitizePlainText(req.body.tagline, 160);
      if (val.length < 4 || val.length > 160) {
        res.status(400).json({ error: 'INVALID_INPUT', message: 'Tagline must be 4–160 characters.' });
        return;
      }
      patch.tagline = val;
    }
    if (req.body?.url !== undefined) {
      const safeUrl = sanitizeExternalUrl(req.body.url);
      if (!safeUrl) {
        res.status(400).json({ error: 'INVALID_URL', message: 'Enter a valid public https:// URL.' });
        return;
      }
      patch.url = safeUrl;
    }
    if (req.body?.badge !== undefined) {
      patch.badge = sanitizePlainText(req.body.badge, 24) || 'Featured';
    }
    if (req.body?.expiresAt !== undefined) {
      const rawDate = String(req.body.expiresAt).trim();
      if (rawDate) {
        const cleanDate = sanitizeDateString(rawDate);
        if (!cleanDate) {
          res.status(400).json({ error: 'INVALID_DATE', message: 'Expiry date must use YYYY-MM-DD format.' });
          return;
        }
        patch.expiresAt = cleanDate;
      } else {
        patch.expiresAt = '';
      }
    }
    if (req.body?.active !== undefined) {
      patch.active = Boolean(req.body.active);
    }

    const updated = await updateSponsor(id, patch);
    if (!updated) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    res.json({ sponsor: updated });
  });

  app.delete('/api/admin/sponsors/:id', requireAdminAuth, async (req, res) => {
    const { id } = req.params;
    if (!isValidRecordId(id)) {
      res.status(400).json({ error: 'INVALID_ID' });
      return;
    }
    const deleted = await deleteSponsor(id);
    if (!deleted) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    res.json({ ok: true });
  });

  // Supporters CRUD
  app.post('/api/admin/supporters', requireAdminAuth, async (req, res) => {
    const name = sanitizePlainText(req.body?.name, 60);
    const amount = sanitizePlainText(req.body?.amount, 24);
    const message = sanitizePlainText(req.body?.message, 240);
    const tier = sanitizePlainText(req.body?.tier, 40) || 'Donation';
    const active = req.body?.active !== false;
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    const safeUrl = rawUrl ? sanitizeExternalUrl(rawUrl) : '';

    if (name.length < 1 || name.length > 60) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'Supporter name must be 1–60 characters.' });
      return;
    }
    if (rawUrl && !safeUrl) {
      res.status(400).json({ error: 'INVALID_URL', message: 'Enter a valid public https:// URL or leave blank.' });
      return;
    }

    const supporter = await createSupporter({
      name,
      url: safeUrl || '',
      amount,
      message,
      tier,
      active,
    });
    res.status(201).json({ supporter });
  });

  app.patch('/api/admin/supporters/:id', requireAdminAuth, async (req, res) => {
    const { id } = req.params;
    if (!isValidRecordId(id)) {
      res.status(400).json({ error: 'INVALID_ID' });
      return;
    }

    const patch: Partial<{
      name: string;
      url: string;
      amount: string;
      message: string;
      tier: string;
      active: boolean;
    }> = {};
    if (req.body?.name !== undefined) {
      const val = sanitizePlainText(req.body.name, 60);
      if (val.length < 1 || val.length > 60) {
        res.status(400).json({ error: 'INVALID_INPUT', message: 'Supporter name must be 1–60 characters.' });
        return;
      }
      patch.name = val;
    }
    if (req.body?.url !== undefined) {
      const rawUrl = typeof req.body.url === 'string' ? req.body.url.trim() : '';
      if (rawUrl) {
        const safeUrl = sanitizeExternalUrl(rawUrl);
        if (!safeUrl) {
          res.status(400).json({ error: 'INVALID_URL', message: 'Enter a valid public https:// URL or leave blank.' });
          return;
        }
        patch.url = safeUrl;
      } else {
        patch.url = '';
      }
    }
    if (req.body?.amount !== undefined) {
      patch.amount = sanitizePlainText(req.body.amount, 24);
    }
    if (req.body?.message !== undefined) {
      patch.message = sanitizePlainText(req.body.message, 240);
    }
    if (req.body?.tier !== undefined) {
      patch.tier = sanitizePlainText(req.body.tier, 40) || 'Donation';
    }
    if (req.body?.active !== undefined) {
      patch.active = Boolean(req.body.active);
    }

    const updated = await updateSupporter(id, patch);
    if (!updated) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    res.json({ supporter: updated });
  });

  app.delete('/api/admin/supporters/:id', requireAdminAuth, async (req, res) => {
    const { id } = req.params;
    if (!isValidRecordId(id)) {
      res.status(400).json({ error: 'INVALID_ID' });
      return;
    }
    const deleted = await deleteSupporter(id);
    if (!deleted) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    res.json({ ok: true });
  });

  // Site Settings & Limits (config/site)
  app.get('/api/admin/settings', requireAdminAuth, (_req, res) => {
    res.json({ siteConfig: getSiteConfig(true) });
  });

  app.put('/api/admin/settings', requireAdminAuth, async (req, res) => {
    const heroHeadline = sanitizePlainText(req.body?.heroHeadline, 160);
    const heroSubtitle = sanitizePlainText(req.body?.heroSubtitle, 280);
    const announcementEnabled = Boolean(req.body?.announcementEnabled);
    const announcementText = sanitizePlainText(req.body?.announcementText, 220);
    const dailyRunLimitRaw = Number(req.body?.dailyRunLimit);
    const primaryAiEngine = req.body?.primaryAiEngine === 'gemini' ? 'gemini' : 'groq';
    const rawGroqModel = req.body?.groqModel;
    const rawGeminiModel = req.body?.geminiModel;
    const groqModel =
      rawGroqModel === undefined ? DEFAULT_GROQ_MODEL : isValidFreeGroqModel(rawGroqModel) ? rawGroqModel : null;
    const geminiModel =
      rawGeminiModel === undefined
        ? DEFAULT_GEMINI_MODEL
        : isValidFreeGeminiModel(rawGeminiModel)
          ? rawGeminiModel
          : null;
    const maintenanceMode = Boolean(req.body?.maintenanceMode);

    if (!groqModel) {
      res.status(400).json({ error: 'INVALID_MODEL', message: 'Select a supported free Groq model.' });
      return;
    }
    if (!geminiModel) {
      res.status(400).json({ error: 'INVALID_MODEL', message: 'Select a supported free Gemini model.' });
      return;
    }
    if (heroHeadline.length < 4) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'Hero Headline must be 4–160 characters.' });
      return;
    }
    if (heroSubtitle.length < 4) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'Hero Subtitle must be 4–280 characters.' });
      return;
    }
    if (!Number.isInteger(dailyRunLimitRaw) || dailyRunLimitRaw < 1 || dailyRunLimitRaw > 100) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'Daily Free Run Limit must be an integer from 1 to 100.' });
      return;
    }

    const dmUrlCheck = parseOptionalHttpsUrl(req.body?.dmUrl ?? '');
    if (!dmUrlCheck.valid) {
      res.status(400).json({ error: 'INVALID_URL', message: 'DM URL must be a valid https:// URL or left blank.' });
      return;
    }

    const kofiUrlCheck = parseOptionalHttpsUrl(req.body?.kofiUrl ?? '');
    if (!kofiUrlCheck.valid) {
      res.status(400).json({ error: 'INVALID_URL', message: 'Ko-fi URL must be a valid https:// URL or left blank.' });
      return;
    }

    const updated = await updateSiteConfig({
      heroHeadline,
      heroSubtitle,
      announcementEnabled,
      announcementText,
      dailyRunLimit: dailyRunLimitRaw,
      primaryAiEngine,
      groqModel,
      geminiModel,
      dmUrl: dmUrlCheck.value,
      kofiUrl: kofiUrlCheck.value,
      maintenanceMode,
    });
    res.json({ siteConfig: updated });
  });

  // Done-For-You Leads Management
  app.get('/api/admin/leads', requireAdminAuth, (_req, res) => {
    res.json({ leads: listLeads() });
  });

  app.post('/api/admin/leads', requireAdminAuth, async (req, res) => {
    const name = sanitizePlainText(req.body?.name, 80);
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const email = rawEmail ? sanitizeEmail(rawEmail) : '';
    const websiteCheck = parseOptionalHttpsUrl(req.body?.websiteUrl ?? '');
    const notes = sanitizePlainText(req.body?.notes, 320);
    const source = sanitizePlainText(req.body?.source, 40) || 'manual';
    const rawStatus = req.body?.status as LeadStatus;
    const status = VALID_LEAD_STATUSES.has(rawStatus) ? rawStatus : 'New';

    if (name.length < 1) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'Lead name is required.' });
      return;
    }
    if (rawEmail && !email) {
      res.status(400).json({ error: 'INVALID_EMAIL', message: 'Enter a valid email address or leave blank.' });
      return;
    }
    if (!websiteCheck.valid) {
      res.status(400).json({ error: 'INVALID_URL', message: 'Website URL must be a valid https:// URL or blank.' });
      return;
    }

    const lead = await createLead({
      name,
      email: email || '',
      websiteUrl: websiteCheck.value,
      notes,
      source,
      status,
    });
    res.status(201).json({ lead });
  });

  app.patch('/api/admin/leads/:id', requireAdminAuth, async (req, res) => {
    const { id } = req.params;
    if (!isValidRecordId(id)) {
      res.status(400).json({ error: 'INVALID_ID' });
      return;
    }
    const status = req.body?.status as LeadStatus;
    if (!VALID_LEAD_STATUSES.has(status)) {
      res.status(400).json({ error: 'INVALID_STATUS', message: 'Status must be New, Contacted, or Closed.' });
      return;
    }
    const updated = await updateLeadStatus(id, status);
    if (!updated) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    res.json({ lead: updated });
  });

  app.delete('/api/admin/leads/:id', requireAdminAuth, async (req, res) => {
    const { id } = req.params;
    if (!isValidRecordId(id)) {
      res.status(400).json({ error: 'INVALID_ID' });
      return;
    }
    const deleted = await deleteLead(id);
    if (!deleted) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    res.json({ ok: true });
  });

  // Subscribers Management
  app.get('/api/admin/subscribers', requireAdminAuth, (_req, res) => {
    res.json({ subscribers: listSubscribers() });
  });

  app.post('/api/admin/subscribers', requireAdminAuth, async (req, res) => {
    const email = sanitizeEmail(req.body?.email);
    const source = sanitizePlainText(req.body?.source, 40) || 'admin';
    if (!email) {
      res.status(400).json({ error: 'INVALID_EMAIL', message: 'Enter a valid subscriber email.' });
      return;
    }
    const subscriber = await upsertSubscriber(email, source);
    res.status(201).json({ subscriber });
  });

  app.delete('/api/admin/subscribers/:id', requireAdminAuth, async (req, res) => {
    const { id } = req.params;
    if (!isValidRecordId(id)) {
      res.status(400).json({ error: 'INVALID_ID' });
      return;
    }
    const deleted = await deleteSubscriber(id);
    if (!deleted) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    res.json({ ok: true });
  });

  // Cache Management
  app.get('/api/admin/cache', requireAdminAuth, (_req, res) => {
    res.json({ cachedSearches: listCachedSearches(40) });
  });

  app.delete('/api/admin/cache/:hash', requireAdminAuth, async (req, res) => {
    const hash = req.params.hash;
    if (!/^[a-f0-9]{32,64}$/i.test(hash)) {
      res.status(400).json({ error: 'INVALID_HASH' });
      return;
    }
    const deleted = await deleteCachedSearch(hash);
    if (!deleted) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    res.json({ ok: true });
  });

  app.delete('/api/admin/cache', requireAdminAuth, async (_req, res) => {
    const cleared = await clearAllCachedSearches();
    res.json({ ok: true, cleared });
  });

  // Custom SEO Niches CRUD
  app.get('/api/admin/niches', requireAdminAuth, (_req, res) => {
    res.json({ customNiches: listCustomNiches() });
  });

  app.post('/api/admin/niches', requireAdminAuth, async (req, res) => {
    const parsed = sanitizeCustomNicheBody((req.body ?? {}) as Record<string, unknown>);
    if (parsed.error || !parsed.niche) {
      res.status(400).json({ error: 'INVALID_INPUT', message: parsed.error || 'Invalid niche payload.' });
      return;
    }
    const niche = await upsertCustomNiche(parsed.niche);
    res.status(201).json({ niche });
  });

  app.patch('/api/admin/niches/:slug', requireAdminAuth, async (req, res) => {
    const parsed = sanitizeCustomNicheBody(
      (req.body ?? {}) as Record<string, unknown>,
      req.params.slug
    );
    if (parsed.error || !parsed.niche) {
      res.status(400).json({ error: 'INVALID_INPUT', message: parsed.error || 'Invalid niche payload.' });
      return;
    }
    const niche = await upsertCustomNiche(parsed.niche);
    res.json({ niche });
  });

  app.delete('/api/admin/niches/:slug', requireAdminAuth, async (req, res) => {
    const slug = req.params.slug.trim().toLowerCase();
    if (!/^[a-z0-9-]{2,50}$/.test(slug)) {
      res.status(400).json({ error: 'INVALID_SLUG' });
      return;
    }
    const deleted = await deleteCustomNiche(slug);
    if (!deleted) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    res.json({ ok: true });
  });

  const escapeHtml = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const resolveBaseUrl = (req: express.Request): string => {
    const envAppUrl = process.env.APP_URL?.trim();
    if (envAppUrl && !envAppUrl.startsWith('MY_')) {
      try {
        return new URL(envAppUrl).origin;
      } catch {
        // Fall back to request host
      }
    }
    const rawProto = ((req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https').toLowerCase();
    const proto = rawProto === 'http' || rawProto === 'https' ? rawProto : 'https';
    const rawHost = ((req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || 'localhost:3000').trim();
    const host = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(rawHost) ? rawHost : 'localhost:3000';
    return `${proto}://${host}`;
  };

  const injectSeoIntoHtml = (html: string, reqPath: string, baseUrl: string): string => {
    const cleanPath = reqPath === '/' ? '/' : reqPath.replace(/\/+$/, '') || '/';
    if (cleanPath === '/admin' || cleanPath.startsWith('/admin/')) {
      const safeTitle = escapeHtml('Admin Control Center — ReddFind');
      return html
        .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
        .replace('</head>', `    <meta name="robots" content="noindex, nofollow" />\n  </head>`);
    }

    const slug = cleanPath.startsWith('/reddit-leads-for/')
      ? cleanPath.slice('/reddit-leads-for/'.length)
      : null;
    const mergedNiches = getMergedNiches();
    const niche = slug ? mergedNiches.find((n) => n.slug === slug) ?? null : null;
    const isPrivacy = cleanPath === '/privacy';
    const isTerms = cleanPath === '/terms';
    const siteConfig = getSiteConfig();

    const title = niche
      ? `${niche.headline} | ReddFind`
      : isPrivacy
        ? 'Privacy Policy | ReddFind'
        : isTerms
          ? 'Terms of Service | ReddFind'
          : 'ReddFind — Reddit Buying-Intent & Opportunity Finder';
    const description = niche
      ? niche.description
      : isPrivacy
        ? 'Learn how ReddFind hashes IP addresses one-way daily for its free run limit without storing raw IPs or personal profiles.'
        : isTerms
          ? 'Terms of Service for ReddFind, an independent Reddit buying-intent tool not affiliated with Reddit Inc.'
          : siteConfig.heroSubtitle ||
            '100% free, zero-paywall Reddit buying-intent finder powered by a Dual-AI Engine (Groq + Gemini).';
    const canonicalPath = niche
      ? `/reddit-leads-for/${niche.slug}`
      : isPrivacy
        ? '/privacy'
        : isTerms
          ? '/terms'
          : '/';
    const canonicalUrl = `${baseUrl}${canonicalPath}`;
    const ogImageUrl = `${baseUrl}/opengraph-image`;
    const jsonLd = niche ? buildNicheJsonLd(baseUrl, niche) : buildHomeJsonLd(baseUrl);
    const safeJsonLd = JSON.stringify(jsonLd).replace(/</g, '\\u003c');

    const safeTitle = escapeHtml(title);
    const safeDesc = escapeHtml(description);
    const safeCanonical = escapeHtml(canonicalUrl);
    const safeOgImage = escapeHtml(ogImageUrl);

    const out = html
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
      .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${safeDesc}" />`)
      .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${safeTitle}" />`)
      .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${safeDesc}" />`);

    const headInjection = [
      `<link rel="canonical" href="${safeCanonical}" />`,
      `<meta property="og:url" content="${safeCanonical}" />`,
      `<meta property="og:image" content="${safeOgImage}" />`,
      `<meta property="og:image:width" content="1200" />`,
      `<meta property="og:image:height" content="630" />`,
      `<meta name="twitter:title" content="${safeTitle}" />`,
      `<meta name="twitter:description" content="${safeDesc}" />`,
      `<meta name="twitter:image" content="${safeOgImage}" />`,
      `<script id="reddfind-jsonld" type="application/ld+json">${safeJsonLd}</script>`,
    ].join('\n    ');

    return out.replace('</head>', `    ${headInjection}\n  </head>`);
  };

  // --- Dynamic Open Graph Preview Image (1200x630) ---
  app.get(['/opengraph-image', '/opengraph-image.png'], async (_req, res) => {
    try {
      const { renderOpenGraphPng } = await import('./server/ogImage.ts');
      const pngBuffer = await renderOpenGraphPng();
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
      res.status(200).send(pngBuffer);
    } catch {
      res.status(500).send('Failed to render Open Graph image.');
    }
  });

  // --- GEO / AEO / SEO Endpoints ---
  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolveBaseUrl(req);
    const lines = [
      'User-agent: GPTBot',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /api/',
      '',
      'User-agent: PerplexityBot',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /api/',
      '',
      'User-agent: Google-Extended',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /api/',
      '',
      'User-agent: ClaudeBot',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /api/',
      '',
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /api/',
      '',
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ];
    res.type('text/plain').send(lines.join('\n'));
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolveBaseUrl(req);
    const today = new Date().toISOString().slice(0, 10);
    const mergedNiches = getMergedNiches();
    const urls = [
      { loc: `${baseUrl}/`, priority: '1.0', changefreq: 'daily' },
      { loc: `${baseUrl}/privacy`, priority: '0.4', changefreq: 'monthly' },
      { loc: `${baseUrl}/terms`, priority: '0.4', changefreq: 'monthly' },
      ...mergedNiches.map((niche) => ({
        loc: `${baseUrl}/reddit-leads-for/${niche.slug}`,
        priority: '0.8',
        changefreq: 'daily',
      })),
    ];

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls.map(
        (u) =>
          `  <url><loc>${escapeHtml(u.loc)}</loc><lastmod>${today}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
      ),
      '</urlset>',
    ].join('\n');

    res.type('application/xml').send(xml);
  });

  app.get('/llms.txt', (_req, res) => {
    const llmsPath = path.resolve(process.cwd(), 'public', 'llms.txt');
    if (fs.existsSync(llmsPath)) {
      res.type('text/plain; charset=utf-8').sendFile(llmsPath);
    } else {
      res.status(404).send('llms.txt not found.');
    }
  });

  if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.get(['/', '/admin', '/admin/*', '/privacy', '/terms', '/reddit-leads-for/:slug'], async (req, res, next) => {
      try {
        const templatePath = path.resolve(process.cwd(), 'index.html');
        const rawHtml = fs.readFileSync(templatePath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const withSeo = injectSeoIntoHtml(transformed, req.path, resolveBaseUrl(req));
        if (req.path === '/admin' || req.path.startsWith('/admin/')) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
          res.setHeader('Cache-Control', 'no-store');
        } else if (req.path.startsWith('/reddit-leads-for/')) {
          res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=3600');
        }
        res.status(200).set({ 'Content-Type': 'text/html' }).end(withSeo);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: false }));
    }
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'API route not found.' });
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        const rawHtml = fs.readFileSync(indexFile, 'utf8');
        const withSeo = injectSeoIntoHtml(rawHtml, req.path, resolveBaseUrl(req));
        if (req.path === '/admin' || req.path.startsWith('/admin/')) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
          res.setHeader('Cache-Control', 'no-store');
        } else if (req.path.startsWith('/reddit-leads-for/')) {
          res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=3600');
        }
        res.status(200).set({ 'Content-Type': 'text/html' }).end(withSeo);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  return app;
}

if (!process.env.VERCEL) {
  createApp().then((app) => {
    const port = Number(process.env.PORT || 3000);
    app.listen(port, '0.0.0.0', () => {
      console.log(`ReddFind server listening on http://0.0.0.0:${port}`);
    });
  });
}
