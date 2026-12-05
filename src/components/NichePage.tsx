import { ArrowUpRight, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { NICHES, type NicheProfile } from '../data/niches.ts';
import type { PublicConfigResponse, RateLimitStatus } from '../types.ts';
import { FaqSection } from './FaqSection.tsx';
import { SearchWorkspace } from './SearchWorkspace.tsx';

interface NichePageProps {
  niche: NicheProfile;
  allNiches?: NicheProfile[];
  rateLimit: RateLimitStatus;
  limitReached: boolean;
  maintenanceMode?: boolean;
  publicConfig: PublicConfigResponse;
  onRateLimitUpdate: (next: RateLimitStatus) => void;
  onOpenDmFallback: () => void;
  onNavigate: (path: string) => void;
}

export function NichePage({
  niche,
  allNiches = NICHES,
  rateLimit,
  limitReached,
  maintenanceMode = false,
  publicConfig,
  onRateLimitUpdate,
  onOpenDmFallback,
  onNavigate,
}: NichePageProps) {
  const defaultSubs = useMemo(
    () => niche.topSubreddits.map((s) => s.name),
    [niche]
  );

  const [syncedSubs, setSyncedSubs] = useState<string[] | undefined>(undefined);

  const otherNiches = useMemo(
    () => allNiches.filter((item) => item.slug !== niche.slug),
    [allNiches, niche.slug]
  );

  const handleLoadSubreddit = (subName: string) => {
    setSyncedSubs((prev) => {
      const base = prev ?? defaultSubs;
      if (base.some((s) => s.toLowerCase() === subName.toLowerCase())) {
        return [...base];
      }
      return [...base.slice(0, 5), subName];
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div>
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-xs text-[var(--rf-muted)]">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="hover:text-[var(--rf-ink)] transition-colors"
        >
          ReddFind
        </a>
        <span aria-hidden="true">/</span>
        <span>Niche Guides</span>
        <span aria-hidden="true">/</span>
        <span className="text-[var(--rf-ink)] font-medium">{niche.name}</span>
      </nav>

      {/* Pre-filled Interactive Search Workspace */}
      <SearchWorkspace
        headline={niche.headline}
        subtitle={niche.description}
        initialKeywords={niche.defaultSearchQuery}
        initialSubreddits={defaultSubs}
        showQuickPresets={false}
        externalSubredditSync={syncedSubs}
        rateLimit={rateLimit}
        limitReached={limitReached}
        maintenanceMode={maintenanceMode}
        publicConfig={publicConfig}
        onRateLimitUpdate={onRateLimitUpdate}
        onOpenDmFallback={onOpenDmFallback}
      />

      {/* Subreddit Rules Table */}
      <section aria-label={`${niche.name} subreddit rules`} className="mt-12 pt-10 border-t border-[var(--rf-border)]">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[var(--rf-ink)]">
              Top {niche.name} Subreddits &amp; Self-Promotion Rules
            </h2>
            <p className="mt-1 text-xs text-[var(--rf-muted)]">
              Follow each community’s disclosure rules and lead with direct help before mentioning your product.
            </p>
          </div>
          <span className="text-xs font-mono text-[var(--rf-muted)] tabular-nums">
            {niche.topSubreddits.length} vetted communities
          </span>
        </div>

        <div className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--rf-border)] bg-[var(--rf-canvas)]/70 text-xs font-medium text-[var(--rf-muted)]">
                  <th className="py-2.5 px-4">Subreddit</th>
                  <th className="py-2.5 px-4">Members</th>
                  <th className="py-2.5 px-4">Self-Promotion Rule</th>
                  <th className="py-2.5 px-4">Best Reply Angle</th>
                  <th className="py-2.5 px-4 text-right">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--rf-border)] text-xs">
                {niche.topSubreddits.map((sub) => (
                  <tr key={sub.name} className="hover:bg-[var(--rf-canvas)]/60 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-[var(--rf-ink)] whitespace-nowrap">
                      <a
                        href={`https://www.reddit.com/r/${sub.name}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:text-[var(--rf-accent)] transition-colors"
                      >
                        <span>r/{sub.name}</span>
                        <ArrowUpRight className="w-3 h-3 text-[var(--rf-muted)]" />
                      </a>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[var(--rf-muted)] whitespace-nowrap">
                      {sub.subscribers}
                    </td>
                    <td className="py-3 px-4 text-[var(--rf-ink)]">{sub.selfPromoRule}</td>
                    <td className="py-3 px-4 text-[var(--rf-muted)]">{sub.bestPostingStyle}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleLoadSubreddit(sub.name)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--rf-border)] hover:border-[var(--rf-ink)] text-xs font-medium text-[var(--rf-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Search</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Buying-Intent Keywords, Common Pain Points & Sample Reply Angle */}
      <section aria-label={`${niche.name} playbooks`} className="mt-8 bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[var(--rf-border)]">
        <div className="p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-[var(--rf-ink)]">
            Buying-Intent Keywords
          </h2>
          <ul className="mt-3 divide-y divide-[var(--rf-border)] text-xs font-mono text-[var(--rf-ink)]">
            {niche.buyingIntentKeywords.map((kw) => (
              <li key={kw} className="py-2 first:pt-0 last:pb-0">
                &ldquo;{kw}&rdquo;
              </li>
            ))}
          </ul>
        </div>

        <div className="p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-[var(--rf-ink)]">
            Common Buyer Pain Points
          </h2>
          <ul className="mt-3 space-y-2.5 text-xs text-[var(--rf-muted)] leading-relaxed">
            {niche.commonPainPoints.map((pain) => (
              <li key={pain} className="flex items-start gap-2">
                <span className="text-[var(--rf-accent)] font-mono mt-0.5" aria-hidden="true">
                  /
                </span>
                <span className="text-[var(--rf-ink)]">{pain}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--rf-ink)]">
              Sample Value-First Reply Angle
            </h2>
            <p className="mt-3 text-xs text-[var(--rf-muted)] leading-relaxed">
              {niche.sampleReplyAngle}
            </p>
          </div>
          <p className="mt-4 pt-3 border-t border-[var(--rf-border)] text-xs font-mono text-[var(--rf-muted)]">
            Always answer the core question before mentioning a link.
          </p>
        </div>
      </section>

      {/* AEO Question-Based H2 FAQs */}
      <FaqSection title={`${niche.name} Reddit Lead FAQ`} faqs={niche.faqs} />

      {/* Explore Other Niches Internal-Linking Grid */}
      <section aria-label="Explore other niches" className="mt-12 pt-10 border-t border-[var(--rf-border)]">
        <div className="flex items-baseline justify-between gap-2 mb-4">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--rf-ink)]">
            Explore Other Niches
          </h2>
          <span className="text-xs font-mono text-[var(--rf-muted)] tabular-nums">
            {allNiches.length} guides
          </span>
        </div>

        <div className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 overflow-hidden">
          {otherNiches.map((item) => (
            <a
              key={item.slug}
              href={`/reddit-leads-for/${item.slug}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(`/reddit-leads-for/${item.slug}`);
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
    </div>
  );
}
