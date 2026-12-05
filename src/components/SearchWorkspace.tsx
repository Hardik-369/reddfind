import { ArrowUpRight, ChevronDown, ChevronUp, Plus, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { FindThreadsResponse, PublicConfigResponse, RateLimitStatus } from '../types.ts';
import { MascotMark } from './MascotMark.tsx';
import { OpportunityCard } from './OpportunityCard.tsx';
import { SkeletonFeed } from './SkeletonFeed.tsx';
import { SponsorSpots } from './SponsorSpots.tsx';

const EXAMPLE_CHIPS = [
  {
    label: 'AI invoice tool',
    keywords: 'AI invoice tool',
    subreddits: [] as string[],
  },
  {
    label: 'Notion calendar sync',
    keywords: 'Notion calendar sync',
    subreddits: [] as string[],
  },
  {
    label: 'Shopify upsell app',
    keywords: 'Shopify upsell app',
    subreddits: [] as string[],
  },
];

const QUICK_SUBREDDITS = ['SaaS', 'entrepreneur', 'startups', 'smallbusiness', 'marketing', 'webdev'];
const EMPTY_SUBREDDITS: string[] = [];

type IntentFilter = 'all' | 'high' | 'mid';

interface SearchWorkspaceProps {
  headline: string;
  subtitle: string;
  initialKeywords?: string;
  initialSubreddits?: string[];
  showQuickPresets?: boolean;
  externalSubredditSync?: string[];
  rateLimit: RateLimitStatus;
  limitReached: boolean;
  maintenanceMode?: boolean;
  publicConfig: PublicConfigResponse;
  onRateLimitUpdate: (next: RateLimitStatus) => void;
  onOpenDmFallback: () => void;
  onScanningChange?: (scanning: boolean) => void;
}

export function SearchWorkspace({
  headline,
  subtitle,
  initialKeywords = '',
  initialSubreddits = EMPTY_SUBREDDITS,
  showQuickPresets = true,
  externalSubredditSync,
  rateLimit,
  limitReached,
  maintenanceMode = false,
  publicConfig,
  onRateLimitUpdate,
  onOpenDmFallback,
  onScanningChange,
}: SearchWorkspaceProps) {
  const [keywords, setKeywords] = useState(initialKeywords);
  const [subredditInput, setSubredditInput] = useState('');
  const [subreddits, setSubreddits] = useState<string[]>(initialSubreddits);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<FindThreadsResponse | null>(null);
  const [intentFilter, setIntentFilter] = useState<IntentFilter>('all');
  const [strategyOpen, setStrategyOpen] = useState(true);

  useEffect(() => {
    onScanningChange?.(loading);
  }, [loading, onScanningChange]);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const initialSubredditsKey = initialSubreddits.join(',');
  const prevInitRef = useRef({ keywords: initialKeywords, subsKey: initialSubredditsKey });
  const externalSyncKey = externalSubredditSync ? externalSubredditSync.join(',') : '';

  useEffect(() => {
    if (
      prevInitRef.current.keywords === initialKeywords &&
      prevInitRef.current.subsKey === initialSubredditsKey
    ) {
      return;
    }
    prevInitRef.current = { keywords: initialKeywords, subsKey: initialSubredditsKey };
    setKeywords(initialKeywords);
    setSubreddits(initialSubreddits);
    setResult(null);
    setErrorMsg(null);
  }, [initialKeywords, initialSubredditsKey, initialSubreddits]);

  useEffect(() => {
    if (externalSubredditSync && externalSubredditSync.length > 0) {
      setSubreddits(externalSubredditSync);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalSyncKey]);

  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const addSubreddit = (raw: string) => {
    const clean = raw.trim().replace(/^\/?r\//i, '').replace(/,/g, '');
    if (!/^[a-zA-Z0-9_]{2,24}$/.test(clean)) return;
    if (subreddits.some((s) => s.toLowerCase() === clean.toLowerCase())) return;
    if (subreddits.length >= 6) return;
    setSubreddits((prev) => [...prev, clean]);
  };

  const removeSubreddit = (target: string) => {
    setSubreddits((prev) => prev.filter((s) => s !== target));
  };

  const handleSubredditKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (subredditInput.trim()) {
        addSubreddit(subredditInput);
        setSubredditInput('');
      }
    } else if (e.key === 'Backspace' && !subredditInput && subreddits.length > 0) {
      setSubreddits((prev) => prev.slice(0, -1));
    }
  };

  const runSearch = async (overrideKeywords?: string, overrideSubreddits?: string[]) => {
    const queryKeywords = (overrideKeywords ?? keywords).trim();
    const pendingSub = subredditInput.trim();
    const activeSubs =
      overrideSubreddits ?? (pendingSub ? [...subreddits, pendingSub.replace(/^\/?r\//i, '')] : subreddits);

    if (pendingSub && !overrideSubreddits) {
      addSubreddit(pendingSub);
      setSubredditInput('');
    }

    if (queryKeywords.length < 2) {
      setErrorMsg('Enter a product description or 1–3 keywords to scan Reddit.');
      searchInputRef.current?.focus();
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/find-threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keywords: queryKeywords,
          subreddits: activeSubs,
        }),
      });

      const data = await response.json();

      if (response.status === 429 && data.error === 'DAILY_LIMIT_REACHED') {
        const activeLimit = data.limit ?? rateLimit.limit;
        onRateLimitUpdate({
          remaining: 0,
          limit: activeLimit,
          used: data.used ?? activeLimit,
          resetAtUtc: data.resetAtUtc ?? '',
        });
        setErrorMsg(`Daily limit of ${activeLimit} free runs reached. Your allowance resets at 00:00 UTC.`);
        return;
      }

      if (!response.ok) {
        if (data.rateLimit) onRateLimitUpdate(data.rateLimit);
        setErrorMsg(data.message || 'Unable to fetch Reddit leads right now. Please try again.');
        return;
      }

      const payload = data as FindThreadsResponse;
      setResult(payload);
      onRateLimitUpdate(payload.rateLimit);
      setIntentFilter('all');
      setStrategyOpen(true);
    } catch {
      setErrorMsg('Network error while connecting to ReddFind API.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch();
  };

  const runExampleChip = (chip: (typeof EXAMPLE_CHIPS)[number]) => {
    if (loading || limitReached || maintenanceMode) return;
    setKeywords(chip.keywords);
    setSubreddits(chip.subreddits);
    setSubredditInput('');
    setErrorMsg(null);
    void runSearch(chip.keywords, chip.subreddits);
  };

  const filteredThreads = useMemo(() => {
    if (!result) return [];
    if (intentFilter === 'high') {
      return result.threads.filter((t) => t.intentScore >= 8);
    }
    if (intentFilter === 'mid') {
      return result.threads.filter((t) => t.intentScore >= 5 && t.intentScore < 8);
    }
    return result.threads;
  }, [result, intentFilter]);

  const highIntentCount = useMemo(
    () => (result ? result.threads.filter((t) => t.intentScore >= 8).length : 0),
    [result]
  );

  return (
    <>
      <section aria-label="Search Reddit buying intent">
        <div className="max-w-3xl">
          <h1 className="text-[clamp(2rem,3.6vw,2.85rem)] font-bold tracking-[-0.03em] text-[var(--rf-ink)] leading-[1.12] text-balance">
            {headline}
          </h1>
          <p className="mt-3 text-[15px] sm:text-base text-[var(--rf-muted)] leading-relaxed max-w-[65ch]">
            {subtitle}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-6 bg-[var(--rf-surface)] border border-[var(--rf-border)] focus-within:border-[var(--rf-ink)] transition-colors duration-150 rounded-lg overflow-hidden"
        >
          <div className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1 flex items-center min-w-0">
              <Search className="w-4 h-4 text-[var(--rf-muted)] shrink-0 mr-3" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="text"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="Describe your product or enter buying-intent keywords..."
                maxLength={300}
                aria-label="Describe your product or enter keywords"
                className="w-full min-h-[40px] text-[15px] text-[var(--rf-ink)] placeholder:text-[var(--rf-muted)] bg-transparent focus:outline-none pr-12"
              />
              <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[11px] font-mono text-[var(--rf-muted)] border border-[var(--rf-border)] rounded shrink-0">
                ⌘K
              </kbd>
            </div>

            <button
              type="submit"
              disabled={loading || limitReached || maintenanceMode}
              className="min-h-[42px] px-5 py-2 rounded-md text-sm font-semibold text-white bg-[var(--rf-accent)] hover:bg-[var(--rf-accent-hover)] disabled:bg-[#C8C8C0] disabled:cursor-not-allowed transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {maintenanceMode ? 'Maintenance Mode' : loading ? 'Scanning Reddit...' : 'Find Leads'}
            </button>
          </div>

          <div className="px-3 sm:px-4 py-2.5 bg-[var(--rf-canvas)]/55 border-t border-[var(--rf-border)] flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 flex-1 min-w-0">
              <span className="text-xs font-medium text-[var(--rf-muted)] whitespace-nowrap">
                Subreddits:
              </span>

              {subreddits.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => removeSubreddit(sub)}
                  aria-label={`Remove r/${sub}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--rf-surface)] border border-[var(--rf-border)] hover:border-[var(--rf-ink)] text-xs font-mono text-[var(--rf-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>r/{sub}</span>
                  <X className="w-3 h-3 text-[var(--rf-muted)]" />
                </button>
              ))}

              <input
                type="text"
                value={subredditInput}
                onChange={(e) => setSubredditInput(e.target.value)}
                onKeyDown={handleSubredditKeyDown}
                placeholder={subreddits.length === 0 ? 'Optional e.g. SaaS, startups (Enter)' : 'Add subreddit...'}
                aria-label="Target subreddit"
                className="min-w-[180px] flex-1 text-xs font-mono text-[var(--rf-ink)] placeholder:text-[var(--rf-muted)] bg-transparent focus:outline-none py-1"
              />
            </div>

            <div
              className="text-xs font-mono tabular-nums text-[var(--rf-muted)] whitespace-nowrap shrink-0"
              aria-live="polite"
            >
              <span className={rateLimit.remaining > 0 ? 'text-[var(--rf-ink)] font-medium' : 'text-[var(--rf-accent)] font-medium'}>
                {rateLimit.remaining}/{rateLimit.limit}
              </span>{' '}
              free runs left today
            </div>
          </div>
        </form>

        {showQuickPresets && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[var(--rf-muted)]">Examples:</span>
              {EXAMPLE_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={loading || limitReached || maintenanceMode}
                  onClick={() => runExampleChip(chip)}
                  className="px-3 py-1.5 rounded-md bg-[var(--rf-surface)] border border-[var(--rf-border)] hover:border-[var(--rf-accent)] hover:text-[var(--rf-accent)] disabled:opacity-50 disabled:cursor-not-allowed text-[var(--rf-ink)] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="hidden md:flex items-center gap-2">
              <span className="text-[var(--rf-muted)]">Quick add:</span>
              {QUICK_SUBREDDITS.filter((s) => !subreddits.includes(s))
                .slice(0, 3)
                .map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => addSubreddit(sub)}
                    className="inline-flex items-center gap-0.5 px-2 py-1 text-[var(--rf-muted)] hover:text-[var(--rf-ink)] font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>r/{sub}</span>
                  </button>
                ))}
            </div>
          </div>
        )}

        {maintenanceMode && (
          <div
            role="status"
            className="mt-4 bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg px-4 py-3.5 text-sm text-[var(--rf-ink)]"
          >
            ReddFind is currently in maintenance mode while we upgrade our search workers. Please check back shortly.
          </div>
        )}

        {(errorMsg || limitReached) && !maintenanceMode && (
          <div
            role="alert"
            className="mt-4 bg-[var(--rf-surface)] border border-[var(--rf-accent)]/40 rounded-lg px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <p className="text-sm font-medium text-[var(--rf-ink)]">
                {errorMsg || `Daily limit of ${rateLimit.limit} free runs reached. Your allowance resets at 00:00 UTC.`}
              </p>
              {limitReached && rateLimit.resetAtUtc && (
                <p className="mt-0.5 text-xs font-mono text-[var(--rf-muted)] tabular-nums">
                  Reset UTC: {new Date(rateLimit.resetAtUtc).toUTCString()}
                </p>
              )}
            </div>

            {limitReached && (
              <a
                href="#support-pro-resources"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[var(--rf-accent)] hover:bg-[var(--rf-accent-hover)] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                <span>See Weekly Leads Club &amp; Ko-fi Support</span>
              </a>
            )}
          </div>
        )}
      </section>

      <SponsorSpots
        sponsors={publicConfig.sponsors}
        openSlots={publicConfig.openSponsorSlots}
        dmUrl={publicConfig.dmUrl}
        onOpenDmFallback={onOpenDmFallback}
      />

      <section className="mt-8" aria-label="Opportunity feed">
        {loading && <SkeletonFeed />}

        {!loading && result && (
          <div className="space-y-5">
            {result.strategy && (
              <div className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-5 sm:p-6">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
                      Deep Strategy Brief
                    </h2>
                    <span className="text-xs font-mono text-[var(--rf-muted)]">
                      · Gemini synthesis
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStrategyOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--rf-muted)] hover:text-[var(--rf-ink)] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{strategyOpen ? 'Collapse' : 'Expand'}</span>
                    {strategyOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {strategyOpen && (
                  <div className="mt-4 pt-4 border-t border-[var(--rf-border)] space-y-4">
                    <p className="text-sm text-[var(--rf-ink)] leading-relaxed max-w-[72ch]">
                      {result.strategy.summary}
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
                      <div>
                        <div className="text-xs font-medium text-[var(--rf-muted)]">
                          Recurring Buyer Pain Point
                        </div>
                        <p className="mt-1 text-sm text-[var(--rf-ink)] leading-relaxed">
                          {result.strategy.topPainPoint}
                        </p>
                      </div>

                      <div>
                        <div className="text-xs font-medium text-[var(--rf-muted)]">
                          Recommended Reply Angle
                        </div>
                        <p className="mt-1 text-sm text-[var(--rf-ink)] leading-relaxed">
                          {result.strategy.recommendedAngle}
                        </p>
                      </div>
                    </div>

                    {result.strategy.suggestedSubreddits.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--rf-border)]">
                        <span className="text-xs text-[var(--rf-muted)]">Also monitor:</span>
                        {result.strategy.suggestedSubreddits.map((sub) => (
                          <button
                            key={sub}
                            type="button"
                            onClick={() => addSubreddit(sub)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--rf-canvas)] border border-[var(--rf-border)] hover:border-[var(--rf-ink)] text-xs font-mono text-[var(--rf-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Plus className="w-3 h-3 text-[var(--rf-muted)]" />
                            <span>r/{sub}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 bg-[var(--rf-subtle)] rounded-md">
                <button
                  type="button"
                  onClick={() => setIntentFilter('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    intentFilter === 'all'
                      ? 'bg-[var(--rf-surface)] text-[var(--rf-ink)] shadow-xs'
                      : 'text-[var(--rf-muted)] hover:text-[var(--rf-ink)]'
                  }`}
                >
                  All ({result.threads.length})
                </button>
                <button
                  type="button"
                  onClick={() => setIntentFilter('high')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    intentFilter === 'high'
                      ? 'bg-[var(--rf-surface)] text-[var(--rf-ink)] shadow-xs'
                      : 'text-[var(--rf-muted)] hover:text-[var(--rf-ink)]'
                  }`}
                >
                  High Intent 8–10 ({highIntentCount})
                </button>
                <button
                  type="button"
                  onClick={() => setIntentFilter('mid')}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    intentFilter === 'mid'
                      ? 'bg-[var(--rf-surface)] text-[var(--rf-ink)] shadow-xs'
                      : 'text-[var(--rf-muted)] hover:text-[var(--rf-ink)]'
                  }`}
                >
                  Active 5–7
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs font-mono text-[var(--rf-muted)] tabular-nums">
                <span>
                  {result.engineUsed === 'groq+gemini'
                    ? 'Groq + Gemini'
                    : result.engineUsed === 'groq'
                      ? 'Groq'
                      : 'Gemini'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{result.cached ? 'Cached (30m TTL)' : 'Live scan'}</span>
              </div>
            </div>

            {filteredThreads.length > 0 ? (
              <div className="space-y-4">
                {filteredThreads.map((thread) => (
                  <OpportunityCard key={thread.id} thread={thread} />
                ))}
              </div>
            ) : (
              <div className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-8 text-center">
                <p className="text-sm font-semibold text-[var(--rf-ink)]">
                  {result.threads.length === 0
                    ? 'No high-intent Reddit threads matched right now.'
                    : 'No threads matched this filter.'}
                </p>
                <p className="mt-1.5 text-xs text-[var(--rf-muted)] max-w-lg mx-auto leading-relaxed">
                  {result.threads.length === 0
                    ? result.emptyMessage ||
                      'Try broader 1–2 word keywords or remove subreddit restrictions to scan across more communities.'
                    : 'Switch back to All to inspect every discovered Reddit discussion.'}
                </p>
                {result.threads.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIntentFilter('all')}
                    className="mt-4 px-3.5 py-2 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-ink)] text-xs font-medium text-[var(--rf-ink)] cursor-pointer"
                  >
                    Show all {result.threads.length} threads
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {!loading && !result && (
          <div className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-start gap-4 max-w-2xl">
              <MascotMark sizeClassName="w-16 h-16 hidden sm:inline-flex" mood={loading ? 'strong' : undefined} alt="ReddFind interactive mascot" />
              <div>
                <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
                  Scan live Reddit threads for active buyer intent
                </h2>
                <p className="mt-1 text-sm text-[var(--rf-muted)] leading-relaxed">
                  ReddFind monitors public subreddit feeds for phrases like &ldquo;looking for&rdquo;, &ldquo;recommend&rdquo;, and &ldquo;alternative&rdquo;, scores purchase readiness from 1 to 10, and drafts non-promotional replies.
                </p>
              </div>
            </div>
            {showQuickPresets && (
              <button
                type="button"
                disabled={loading || limitReached || maintenanceMode}
                onClick={() => runExampleChip(EXAMPLE_CHIPS[0])}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-accent)] hover:text-[var(--rf-accent)] disabled:opacity-50 text-xs font-medium text-[var(--rf-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Run &ldquo;{EXAMPLE_CHIPS[0].label}&rdquo;</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </section>
    </>
  );
}
