import { Analytics } from '@vercel/analytics/react';
import { ArrowUpRight, X } from 'lucide-react';
import { motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminPanel } from './components/AdminPanel.tsx';
import { FaqSection } from './components/FaqSection.tsx';
import { KofiSuite } from './components/KofiSuite.tsx';
import { PrivacyPage, TermsPage } from './components/LegalPages.tsx';
import { MascotMark, type MascotPose } from './components/MascotMark.tsx';
import { NichePage } from './components/NichePage.tsx';
import { SearchWorkspace } from './components/SearchWorkspace.tsx';
import { NICHES, type NicheProfile } from './data/niches.ts';
import { DEFAULT_GEMINI_MODEL, DEFAULT_GROQ_MODEL } from './lib/aiModels.ts';
import { trackEvent } from './lib/analytics.ts';
import { testConnection } from './lib/firebase.ts';
import { buildHomeJsonLd, buildNicheJsonLd, HOME_FAQS } from './lib/seo.ts';
import { toSafeHttpsUrl } from './lib/url.ts';
import type { PublicConfigResponse, RateLimitStatus, SiteConfig } from './types.ts';

function safeInitialUrl(envVal: unknown): string {
  if (typeof envVal !== 'string') return '';
  const trimmed = envVal.trim();
  if (!trimmed || trimmed.startsWith('MY_')) return '';
  return toSafeHttpsUrl(trimmed);
}

const DEFAULT_SITE_CONFIG: SiteConfig = {
  heroHeadline: 'Find high-intent buyers on Reddit, 100% free.',
  heroSubtitle:
    'Enter your product or keywords to surface active questions and draft value-first replies in seconds.',
  announcementEnabled: false,
  announcementText: '',
  dailyRunLimit: 2,
  primaryAiEngine: 'groq',
  groqModel: DEFAULT_GROQ_MODEL,
  geminiModel: DEFAULT_GEMINI_MODEL,
  dmUrl: '',
  kofiUrl: '',
  maintenanceMode: false,
  updatedAtMs: 0,
};

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);

  const [rateLimit, setRateLimit] = useState<RateLimitStatus>({
    remaining: 2,
    limit: 2,
    used: 0,
    resetAtUtc: '',
  });
  const [limitReached, setLimitReached] = useState(false);

  const [publicConfig, setPublicConfig] = useState<PublicConfigResponse>(() => ({
    dmUrl: safeInitialUrl(import.meta.env.VITE_DM_URL),
    kofiUrl: safeInitialUrl(import.meta.env.VITE_KOFI_URL),
    sponsors: [],
    supporters: [],
    openSponsorSlots: 2,
    totalSponsorSlots: 2,
    siteConfig: DEFAULT_SITE_CONFIG,
    customNiches: [],
  }));

  const [sponsorModalOpen, setSponsorModalOpen] = useState(false);
  const [kofiModalOpen, setKofiModalOpen] = useState(false);
  const [mascotMood, setMascotMood] = useState<MascotPose | undefined>(undefined);

  const navigate = useCallback((to: string) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
      setPathname(to);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSponsorModalOpen(false);
        setKofiModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadRateLimit = useCallback(async () => {
    try {
      const res = await fetch('/api/rate-limit');
      if (!res.ok) return;
      const data = (await res.json()) as RateLimitStatus | null;
      if (data && typeof data.remaining === 'number') {
        setRateLimit(data);
        setLimitReached(data.remaining <= 0);
      }
    } catch {
      // Keep current rate limit status
    }
  }, []);

  const loadPublicConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/public-config');
      if (!res.ok) return;
      const data = (await res.json()) as PublicConfigResponse;
      setPublicConfig({
        dmUrl: toSafeHttpsUrl(data.dmUrl) || safeInitialUrl(import.meta.env.VITE_DM_URL),
        kofiUrl: toSafeHttpsUrl(data.kofiUrl) || safeInitialUrl(import.meta.env.VITE_KOFI_URL),
        sponsors: Array.isArray(data.sponsors) ? data.sponsors : [],
        supporters: Array.isArray(data.supporters) ? data.supporters : [],
        openSponsorSlots: typeof data.openSponsorSlots === 'number' ? data.openSponsorSlots : 2,
        totalSponsorSlots: typeof data.totalSponsorSlots === 'number' ? data.totalSponsorSlots : 2,
        siteConfig: data.siteConfig ? { ...DEFAULT_SITE_CONFIG, ...data.siteConfig } : DEFAULT_SITE_CONFIG,
        customNiches: Array.isArray(data.customNiches) ? data.customNiches : [],
      });
    } catch {
      // Keep default public config state
    }
  }, []);

  useEffect(() => {
    void testConnection();
    void loadPublicConfig();
    void loadRateLimit();
  }, [loadPublicConfig, loadRateLimit]);

  const handleRateLimitUpdate = useCallback((next: RateLimitStatus) => {
    setRateLimit(next);
    setLimitReached(next.remaining <= 0);
  }, []);

  const mergedNiches = useMemo<NicheProfile[]>(() => {
    const customMap = new Map<string, NicheProfile>();
    for (const c of publicConfig.customNiches) {
      customMap.set(c.slug, {
        slug: c.slug,
        name: c.name,
        headline: c.headline,
        description: c.description,
        defaultSearchQuery: c.defaultSearchQuery,
        topSubreddits: c.topSubreddits,
        buyingIntentKeywords: c.buyingIntentKeywords,
        commonPainPoints: c.commonPainPoints,
        sampleReplyAngle: c.sampleReplyAngle,
        faqs: c.faqs,
      });
    }
    const baseSlugs = new Set(NICHES.map((n) => n.slug));
    const result = NICHES.map((n) => customMap.get(n.slug) ?? n);
    for (const c of customMap.values()) {
      if (!baseSlugs.has(c.slug)) {
        result.push(c);
      }
    }
    return result;
  }, [publicConfig.customNiches]);

  const normalizedPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '') || '/';
  const isAdminRoute = normalizedPath === '/admin' || normalizedPath.startsWith('/admin/');

  const nicheSlug = normalizedPath.startsWith('/reddit-leads-for/')
    ? normalizedPath.slice('/reddit-leads-for/'.length)
    : null;
  const activeNiche = useMemo(
    () => (nicheSlug ? mergedNiches.find((n) => n.slug === nicheSlug) ?? null : null),
    [mergedNiches, nicheSlug]
  );

  // Keep document title, meta description, canonical, and JSON-LD synced on SPA navigation
  useEffect(() => {
    let robotsMeta = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (isAdminRoute) {
      document.title = 'Admin Control Center — ReddFind';
      if (!robotsMeta) {
        robotsMeta = document.createElement('meta');
        robotsMeta.name = 'robots';
        document.head.appendChild(robotsMeta);
      }
      robotsMeta.content = 'noindex, nofollow';
      return;
    }
    if (robotsMeta) {
      robotsMeta.remove();
    }

    const isPrivacy = normalizedPath === '/privacy';
    const isTerms = normalizedPath === '/terms';
    const origin = window.location.origin;
    const title = activeNiche
      ? `${activeNiche.headline} | ReddFind`
      : isPrivacy
        ? 'Privacy Policy | ReddFind'
        : isTerms
          ? 'Terms of Service | ReddFind'
          : 'ReddFind — Reddit Buying-Intent & Opportunity Finder';
    const description = activeNiche
      ? activeNiche.description
      : isPrivacy
        ? 'Learn how ReddFind hashes IP addresses one-way daily for its free run limit without storing raw IPs or personal profiles.'
        : isTerms
          ? 'Terms of Service for ReddFind, an independent Reddit buying-intent tool not affiliated with Reddit Inc.'
          : publicConfig.siteConfig.heroSubtitle;

    document.title = title;

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', description);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', title);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', description);

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    const canonicalPath = activeNiche
      ? `/reddit-leads-for/${activeNiche.slug}`
      : isPrivacy
        ? '/privacy'
        : isTerms
          ? '/terms'
          : '/';
    canonical.href = `${origin}${canonicalPath}`;

    const jsonLd = activeNiche ? buildNicheJsonLd(origin, activeNiche) : buildHomeJsonLd(origin);
    let script = document.getElementById('reddfind-jsonld') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = 'reddfind-jsonld';
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(jsonLd);
  }, [normalizedPath, isAdminRoute, activeNiche, publicConfig.siteConfig.heroSubtitle]);

  if (isAdminRoute) {
    return (
      <MotionConfig reducedMotion="user">
        <AdminPanel
          onBackHome={() => navigate('/')}
          onPublicDataChanged={() => {
            void loadPublicConfig();
            void loadRateLimit();
          }}
        />
        <Analytics />
      </MotionConfig>
    );
  }

  const { siteConfig } = publicConfig;

  const scrollToSection = (id: string) => {
    if (pathname !== '/') {
      navigate('/');
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[var(--rf-canvas)] text-[var(--rf-ink)] flex flex-col">
        {/* Live Announcement Banner */}
        {siteConfig.announcementEnabled && siteConfig.announcementText.trim() && (
          <div className="bg-[var(--rf-ink)] text-white text-xs py-2 px-4 text-center">
            <span className="font-medium">{siteConfig.announcementText}</span>
          </div>
        )}

        {/* Top Bar Contract: [Brand wordmark] — [4 clean nav links] — [1 primary action] */}
        <header className="border-b border-[var(--rf-border)] bg-[var(--rf-surface)]">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
            <div className="inline-flex items-center gap-2 shrink-0">
              <MascotMark sizeClassName="w-10 h-10" mood={mascotMood} alt="ReddFind interactive mascot" />
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/');
                }}
                className="font-display text-xl font-bold tracking-tight text-[var(--rf-ink)] whitespace-nowrap"
              >
                ReddFind
              </a>
            </div>

            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--rf-muted)]"
            >
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/');
                }}
                className="hover:text-[var(--rf-ink)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Search
              </a>
              <a
                href="#niche-guides"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('niche-guides');
                }}
                className="hover:text-[var(--rf-ink)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Niche Guides
              </a>
              <a
                href="#faq"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('faq');
                }}
                className="hover:text-[var(--rf-ink)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                FAQ
              </a>
              <a
                href="#support-pro-resources"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('support-pro-resources');
                }}
                className="hover:text-[var(--rf-ink)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Support
              </a>
            </nav>

            <div className="flex items-center shrink-0">
              {publicConfig.dmUrl ? (
                <a
                  href={publicConfig.dmUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('dm_claim_click')}
                  className="px-4 py-2 rounded-md bg-[var(--rf-ink)] hover:bg-[#272A2E] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Claim Sponsor Spot
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    trackEvent('dm_claim_click');
                    setSponsorModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-md bg-[var(--rf-ink)] hover:bg-[#272A2E] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Claim Sponsor Spot
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <motion.main
          key={pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 pt-10 pb-16"
        >
          {normalizedPath === '/privacy' ? (
            <PrivacyPage onNavigate={navigate} />
          ) : normalizedPath === '/terms' ? (
            <TermsPage onNavigate={navigate} />
          ) : activeNiche ? (
            <NichePage
              niche={activeNiche}
              allNiches={mergedNiches}
              rateLimit={rateLimit}
              limitReached={limitReached}
              maintenanceMode={siteConfig.maintenanceMode}
              publicConfig={publicConfig}
              onRateLimitUpdate={handleRateLimitUpdate}
              onOpenDmFallback={() => setSponsorModalOpen(true)}
              onNavigate={navigate}
            />
          ) : nicheSlug ? (
            <div className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-8 text-center">
              <h1 className="text-lg font-semibold tracking-tight text-[var(--rf-ink)]">
                Niche guide not found
              </h1>
              <p className="mt-2 text-sm text-[var(--rf-muted)]">
                Choose one of the {mergedNiches.length} Reddit opportunity guides below or run a custom search on the homepage.
              </p>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="mt-4 px-4 py-2 rounded-md bg-[var(--rf-accent)] hover:bg-[var(--rf-accent-hover)] text-xs font-semibold text-white cursor-pointer"
              >
                Back to ReddFind Search
              </button>
            </div>
          ) : (
            <>
              <SearchWorkspace
                headline={siteConfig.heroHeadline}
                subtitle={siteConfig.heroSubtitle}
                rateLimit={rateLimit}
                limitReached={limitReached}
                maintenanceMode={siteConfig.maintenanceMode}
                publicConfig={publicConfig}
                onRateLimitUpdate={handleRateLimitUpdate}
                onOpenDmFallback={() => setSponsorModalOpen(true)}
                onScanningChange={(scanning) => setMascotMood(scanning ? 'strong' : undefined)}
              />

              {/* AEO Question-Based H2 FAQs */}
              <FaqSection faqs={HOME_FAQS} />

              {/* Programmatic Niche Directory for Organic Discovery */}
              <section
                id="niche-guides"
                aria-label="Reddit Lead Guides by Niche"
                className="mt-12 pt-10 border-t border-[var(--rf-border)]"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight text-[var(--rf-ink)]">
                      Reddit Lead Guides by Niche
                    </h2>
                    <p className="mt-1 text-xs text-[var(--rf-muted)]">
                      Pre-configured buying-intent searches, subreddit rules, and reply angles for {mergedNiches.length} markets.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[var(--rf-muted)] tabular-nums">
                    {mergedNiches.length} niches
                  </span>
                </div>

                <div className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 overflow-hidden">
                  {mergedNiches.map((item) => (
                    <a
                      key={item.slug}
                      href={`/reddit-leads-for/${item.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(`/reddit-leads-for/${item.slug}`);
                      }}
                      className="group px-4 py-3 border-b border-r border-[var(--rf-border)] hover:bg-[var(--rf-canvas)]/70 transition-colors flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-medium text-[var(--rf-ink)] group-hover:text-[var(--rf-accent)] transition-colors truncate">
                        {item.name}
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[var(--rf-muted)] shrink-0" />
                    </a>
                  ))}
                </div>
              </section>
            </>
          )}

          {/* Ko-fi Support & Pro Resources + Supporters Wall */}
          <KofiSuite
            kofiUrl={publicConfig.kofiUrl}
            supporters={publicConfig.supporters}
            limitReached={limitReached}
            onOpenKofiFallback={() => setKofiModalOpen(true)}
          />
        </motion.main>

        {/* Quiet Footer */}
        <footer className="border-t border-[var(--rf-border)] bg-[var(--rf-surface)]">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--rf-muted)]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span>ReddFind · Independent tool, not affiliated with Reddit Inc.</span>
              <span aria-hidden="true" className="hidden sm:inline text-[var(--rf-border-strong)]">|</span>
              <div className="flex items-center gap-4">
                <a
                  href="https://x.com/itshardik44"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Hardik Kawale on X"
                  className="inline-flex items-center gap-1 hover:text-[var(--rf-ink)] transition-colors"
                >
                  <span>X</span>
                  <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                </a>
                <a
                  href="https://www.instagram.com/technohardik/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Hardik Kawale on Instagram"
                  className="inline-flex items-center gap-1 hover:text-[var(--rf-ink)] transition-colors"
                >
                  <span>Instagram</span>
                  <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                </a>
                <a
                  href="https://www.linkedin.com/in/hardikkawale/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Hardik Kawale on LinkedIn"
                  className="inline-flex items-center gap-1 hover:text-[var(--rf-ink)] transition-colors"
                >
                  <span>LinkedIn</span>
                  <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/privacy');
                }}
                className="hover:text-[var(--rf-ink)] transition-colors"
              >
                Privacy
              </a>
              <a
                href="/terms"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/terms');
                }}
                className="hover:text-[var(--rf-ink)] transition-colors"
              >
                Terms
              </a>
              <a href="/llms.txt" className="hover:text-[var(--rf-ink)] transition-colors font-mono">
                llms.txt
              </a>
              <a href="/sitemap.xml" className="hover:text-[var(--rf-ink)] transition-colors font-mono">
                sitemap.xml
              </a>
            </div>
          </div>
        </footer>
        <Analytics />

        {/* DM Sponsor Fallback Modal */}
        {sponsorModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sponsor-modal-title"
            onClick={() => setSponsorModalOpen(false)}
          >
            <div
              className="max-w-md w-full bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4">
                <h2 id="sponsor-modal-title" className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
                  DM-Only Sponsor Spot
                </h2>
                <button
                  type="button"
                  onClick={() => setSponsorModalOpen(false)}
                  aria-label="Close modal"
                  className="text-[var(--rf-muted)] hover:text-[var(--rf-ink)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-2.5 text-sm text-[var(--rf-muted)] leading-relaxed">
                Featured Brand slots are booked first-come, first-served directly via DM. Direct booking links are currently being updated—please check back shortly.
              </p>
              <div className="mt-5 pt-4 border-t border-[var(--rf-border)] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSponsorModalOpen(false)}
                  className="px-4 py-2 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-ink)] text-xs font-medium text-[var(--rf-ink)] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Ko-fi URL Fallback Modal */}
        {kofiModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="kofi-modal-title"
            onClick={() => setKofiModalOpen(false)}
          >
            <div
              className="max-w-md w-full bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4">
                <h2 id="kofi-modal-title" className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
                  Support &amp; Weekly Curated Leads
                </h2>
                <button
                  type="button"
                  onClick={() => setKofiModalOpen(false)}
                  aria-label="Close modal"
                  className="text-[var(--rf-muted)] hover:text-[var(--rf-ink)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-2.5 text-sm text-[var(--rf-muted)] leading-relaxed">
                Ko-fi Tip and Weekly Curated Leads Club links are currently being updated—please check back shortly.
              </p>
              <div className="mt-5 pt-4 border-t border-[var(--rf-border)] flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setKofiModalOpen(false)}
                  className="px-4 py-2 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-ink)] text-xs font-medium text-[var(--rf-ink)] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
