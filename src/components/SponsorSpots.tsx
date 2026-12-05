import { ArrowUpRight, MessageSquare } from 'lucide-react';
import { trackEvent } from '../lib/analytics.ts';
import { toSafeHttpsUrl } from '../lib/url.ts';
import type { SponsorSpot } from '../types.ts';

interface SponsorSpotsProps {
  sponsors: SponsorSpot[];
  openSlots: number;
  dmUrl: string;
  onOpenDmFallback: () => void;
}

export function SponsorSpots({
  sponsors,
  openSlots,
  dmUrl,
  onOpenDmFallback,
}: SponsorSpotsProps) {
  const statusLabel =
    openSlots === 1
      ? '1 Spot Open This Week — First-Come, First-Served'
      : openSlots > 1
        ? `${openSlots} Spots Open This Week — First-Come, First-Served`
        : 'All Weekly Spots Claimed — DM for Waitlist';

  const renderDmAction = (label: string, compact = false) => {
    const className = compact
      ? 'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-ink)] bg-[var(--rf-surface)] text-xs font-medium text-[var(--rf-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-ink)] bg-[var(--rf-surface)] text-xs font-medium text-[var(--rf-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer';

    const safeDmUrl = toSafeHttpsUrl(dmUrl);
    if (safeDmUrl) {
      return (
        <a
          href={safeDmUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent('dm_claim_click')}
          className={className}
        >
          <MessageSquare className="w-3.5 h-3.5 text-[var(--rf-accent)]" />
          <span>{label}</span>
          <ArrowUpRight className="w-3.5 h-3.5 text-[var(--rf-muted)]" />
        </a>
      );
    }

    return (
      <button
        type="button"
        onClick={() => {
          trackEvent('dm_claim_click');
          onOpenDmFallback();
        }}
        className={className}
      >
        <MessageSquare className="w-3.5 h-3.5 text-[var(--rf-accent)]" />
        <span>{label}</span>
      </button>
    );
  };

  return (
    <section
      id="featured-sponsors"
      aria-label="Featured Brand Sponsors"
      className="mt-8"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2.5 border-b border-[var(--rf-border)]">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <h2 className="text-sm font-semibold tracking-tight text-[var(--rf-ink)]">
            Featured Brands
          </h2>
          <span className="text-xs text-[var(--rf-muted)] font-mono tabular-nums">
            · {statusLabel}
          </span>
        </div>

        {sponsors.length >= 2 && renderDmAction('DM Me to Claim Next Week', true)}
      </div>

      {sponsors.length === 0 ? (
        <div className="mt-3 bg-[var(--rf-surface)] border border-dashed border-[var(--rf-border-strong)] rounded-lg px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[var(--rf-ink)]">
              Put your B2B tool in front of founders actively researching Reddit leads
            </div>
            <p className="text-xs text-[var(--rf-muted)] mt-1">
              Direct DM booking with zero ad-network clutter. Maximum 2 featured brands per week.
            </p>
          </div>
          {renderDmAction('DM Me to Claim This Spot')}
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
          {sponsors.slice(0, 2).map((sponsor) => {
            const safeSponsorUrl = toSafeHttpsUrl(sponsor.url);
            const cardBody = (
              <>
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-semibold text-[var(--rf-ink)] group-hover:text-[var(--rf-accent)] transition-colors truncate">
                      {sponsor.brandName}
                    </span>
                    <span className="text-xs font-mono text-[var(--rf-muted)] shrink-0">
                      · {sponsor.badge || 'Featured'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--rf-muted)] leading-relaxed line-clamp-2">
                    {sponsor.tagline}
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[var(--rf-muted)] group-hover:text-[var(--rf-ink)] shrink-0 mt-0.5" />
              </>
            );

            if (!safeSponsorUrl) {
              return (
                <div
                  key={sponsor.id}
                  className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-4 flex items-start justify-between gap-3"
                >
                  {cardBody}
                </div>
              );
            }

            return (
              <a
                key={sponsor.id}
                href={safeSponsorUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent('sponsor_click')}
                className="group bg-[var(--rf-surface)] border border-[var(--rf-border)] hover:border-[var(--rf-border-strong)] transition-colors rounded-lg p-4 flex items-start justify-between gap-3"
              >
                {cardBody}
              </a>
            );
          })}

          {sponsors.length === 1 && (
            <div className="bg-[var(--rf-surface)] border border-dashed border-[var(--rf-border-strong)] rounded-lg p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--rf-ink)]">
                  1 Featured Brand slot open
                </div>
                <p className="mt-0.5 text-xs text-[var(--rf-muted)]">
                  Claim this week&apos;s second placement via DM.
                </p>
              </div>
              {renderDmAction('DM Me to Claim This Spot', true)}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
