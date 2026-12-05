import { ArrowUpRight, Coffee, Sparkles } from 'lucide-react';
import { trackEvent } from '../lib/analytics.ts';
import { toSafeHttpsUrl } from '../lib/url.ts';
import type { SupporterEntry } from '../types.ts';

interface KofiSuiteProps {
  kofiUrl: string;
  supporters: SupporterEntry[];
  limitReached: boolean;
  onOpenKofiFallback: () => void;
}

function buildKofiLink(baseUrl: string, suffix: string): string {
  const safeBase = toSafeHttpsUrl(baseUrl);
  if (!safeBase) return '';
  const trimmed = safeBase.replace(/\/+$/, '');
  return toSafeHttpsUrl(suffix ? `${trimmed}/${suffix}` : trimmed);
}

export function KofiSuite({
  kofiUrl,
  supporters,
  limitReached,
  onOpenKofiFallback,
}: KofiSuiteProps) {
  const offerings = [
    {
      id: 'tip',
      label: 'Ko-fi Tip',
      title: 'Buy me a coffee ($5+)',
      description:
        'Keep ReddFind 100% free and include your startup URL in your Ko-fi message to get listed on the Supporters Wall below.',
      cta: 'Support on Ko-fi',
      href: buildKofiLink(kofiUrl, ''),
      icon: Coffee,
    },
    {
      id: 'membership',
      label: 'Ko-fi Membership',
      title: 'Join the Weekly Curated Leads Club',
      description:
        'Monthly Ko-fi tier with weekly curated high-intent threads and buyer signals delivered straight to your inbox.',
      cta: 'Join Club',
      href: buildKofiLink(kofiUrl, 'tiers'),
      icon: Sparkles,
    },
  ];

  return (
    <section
      id="support-pro-resources"
      aria-label="Support and Pro Resources"
      className={`mt-12 pt-10 border-t ${
        limitReached ? 'border-[var(--rf-accent)]/50' : 'border-[var(--rf-border)]'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--rf-ink)]">
            {limitReached
              ? 'Out of free runs today? Explore Support & Pro Resources'
              : 'Support & Pro Resources'}
          </h2>
          <p className="mt-1 text-sm text-[var(--rf-muted)] leading-relaxed">
            ReddFind has zero subscriptions or paywalls. Back the project or join the Weekly Curated Leads Club on Ko-fi.
          </p>
        </div>

        {toSafeHttpsUrl(kofiUrl) ? (
          <a
            href={toSafeHttpsUrl(kofiUrl)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('kofi_click')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[var(--rf-ink)] hover:bg-[#272A2E] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open Ko-fi Page</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        ) : (
          <button
            type="button"
            onClick={() => {
              trackEvent('kofi_click');
              onOpenKofiFallback();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[var(--rf-ink)] hover:bg-[#272A2E] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Configure Ko-fi Link</span>
          </button>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        {offerings.map((item) => {
          const Icon = item.icon;
          const cardContent = (
            <>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-[var(--rf-muted)]">
                    {item.label}
                  </span>
                  <Icon className="w-4 h-4 text-[var(--rf-muted)] group-hover:text-[var(--rf-accent)] transition-colors shrink-0" />
                </div>
                <h3 className="mt-2.5 text-base font-semibold text-[var(--rf-ink)] leading-snug">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm text-[var(--rf-muted)] leading-relaxed max-w-[58ch]">
                  {item.description}
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-[var(--rf-border)] flex items-center justify-between text-xs font-medium text-[var(--rf-ink)] group-hover:text-[var(--rf-accent)] transition-colors">
                <span>{item.cta}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </div>
            </>
          );

          const cardClass =
            'group bg-[var(--rf-surface)] border border-[var(--rf-border)] hover:border-[var(--rf-border-strong)] transition-colors rounded-lg p-5 flex flex-col justify-between text-left';

          if (item.href) {
            return (
              <a
                key={item.id}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent('kofi_click')}
                className={cardClass}
              >
                {cardContent}
              </a>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                trackEvent('kofi_click');
                onOpenKofiFallback();
              }}
              className={`${cardClass} cursor-pointer`}
            >
              {cardContent}
            </button>
          );
        })}
      </div>

      {/* Supporters Wall (Single-elevation ledger, zero nested cards) */}
      <div className="mt-6 bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--rf-border)] flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--rf-ink)]">
              Supporters Wall
            </h3>
            <p className="text-xs text-[var(--rf-muted)] mt-0.5">
              Founders who bought a coffee ($5+) and included their startup URL in their Ko-fi message are listed automatically.
            </p>
          </div>
          <span className="text-xs font-mono text-[var(--rf-muted)] tabular-nums">
            {supporters.length} {supporters.length === 1 ? 'supporter' : 'supporters'}
          </span>
        </div>

        {supporters.length === 0 ? (
          <div className="px-5 py-4 text-xs text-[var(--rf-muted)]">
            Be the first startup listed on the Supporters Wall by dropping your URL in a Ko-fi message.
          </div>
        ) : (
          <div className="divide-y divide-[var(--rf-border)] sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:divide-y-0">
            {supporters.map((supporter) => {
              const safeSupporterUrl = toSafeHttpsUrl(supporter.url);
              return (
                <div
                  key={supporter.id}
                  className="px-5 py-4 border-b sm:border-r border-[var(--rf-border)] flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      {safeSupporterUrl ? (
                        <a
                          href={safeSupporterUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-[var(--rf-ink)] hover:text-[var(--rf-accent)] transition-colors truncate"
                        >
                          {supporter.name}
                        </a>
                      ) : (
                        <span className="text-xs font-semibold text-[var(--rf-ink)] truncate">
                          {supporter.name}
                        </span>
                      )}
                      <span className="text-[11px] font-mono text-[var(--rf-muted)] tabular-nums shrink-0">
                        · {supporter.tier}
                        {supporter.amount ? ` · ${supporter.amount}` : ''}
                      </span>
                    </div>
                    {supporter.message && (
                      <p className="mt-1 text-xs text-[var(--rf-muted)] line-clamp-2">
                        {supporter.message}
                      </p>
                    )}
                  </div>
                  {safeSupporterUrl && (
                    <a
                      href={safeSupporterUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Visit ${supporter.name}`}
                      className="text-[var(--rf-muted)] hover:text-[var(--rf-ink)] shrink-0 mt-0.5"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
