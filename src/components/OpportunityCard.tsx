import { Check, ChevronDown, ChevronUp, Copy, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { trackEvent } from '../lib/analytics.ts';
import { toSafeHttpsUrl } from '../lib/url.ts';
import type { ScoredOpportunity } from '../types.ts';

interface OpportunityCardProps {
  thread: ScoredOpportunity;
}

function formatRelativeTime(createdUtc: number): string {
  const diffSec = Math.max(0, Math.floor(Date.now() / 1000) - createdUtc);
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export function OpportunityCard({ thread }: OpportunityCardProps) {
  const [copied, setCopied] = useState(false);
  const [draftOpen, setDraftOpen] = useState(true);
  const [replyText, setReplyText] = useState(thread.replyDraft);

  const isHighIntent = thread.intentScore >= 8;
  const isMidIntent = thread.intentScore >= 5 && thread.intentScore < 8;

  const handleCopy = async () => {
    trackEvent('copy_reply');
    try {
      await navigator.clipboard.writeText(replyText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = replyText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const safePermalink = toSafeHttpsUrl(thread.permalink, 'https://www.reddit.com');

  return (
    <article className="bg-[var(--rf-surface)] border border-[var(--rf-border)] hover:border-[var(--rf-border-strong)] transition-colors duration-150 rounded-lg overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:divide-x lg:divide-[var(--rf-border)]">
        {/* Left: Reddit Thread Intelligence */}
        <div className="lg:col-span-7 p-5 sm:p-6 min-w-0 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono tabular-nums text-[var(--rf-muted)]">
              <span className="text-[var(--rf-ink)] font-medium whitespace-nowrap">
                r/{thread.subreddit}
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-medium whitespace-nowrap ${
                  isHighIntent
                    ? 'text-[var(--rf-positive)]'
                    : isMidIntent
                      ? 'text-[var(--rf-accent)]'
                      : 'text-[var(--rf-muted)]'
                }`}
              >
                {thread.intentScore}/10{' '}
                <span className="font-sans">
                  {isHighIntent ? 'High intent' : isMidIntent ? 'Active intent' : 'Moderate'}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">{formatRelativeTime(thread.createdUtc)}</span>
              {thread.numComments > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="whitespace-nowrap">
                    {thread.numComments} {thread.numComments === 1 ? 'reply' : 'replies'}
                  </span>
                </>
              )}
            </div>

            <h3 className="mt-2.5 text-[17px] sm:text-[18px] font-semibold tracking-tight text-[var(--rf-ink)] leading-snug">
              <a
                href={safePermalink}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[var(--rf-accent)] transition-colors duration-150"
              >
                {thread.title}
              </a>
            </h3>

            {thread.selftext ? (
              <p className="mt-2.5 text-sm text-[var(--rf-muted)] leading-relaxed line-clamp-3 max-w-[68ch]">
                {thread.selftext}
              </p>
            ) : (
              <p className="mt-2.5 text-xs text-[var(--rf-muted)]">
                Detected signal: {thread.intentSignal}
              </p>
            )}
          </div>

          <div className="mt-5 pt-3 border-t border-[var(--rf-border)] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[var(--rf-muted)] truncate max-w-full">
              {thread.intentSignal}
            </span>

            <div className="flex items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => setDraftOpen((prev) => !prev)}
                className="lg:hidden inline-flex items-center gap-1 text-xs font-medium text-[var(--rf-ink)] hover:text-[var(--rf-accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{draftOpen ? 'Hide draft' : 'Show draft'}</span>
                {draftOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              <a
                href={safePermalink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--rf-ink)] hover:text-[var(--rf-accent)] transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                <span>Open Thread</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Right: Integrated Value-First Reply Draft Pane */}
        {draftOpen && (
          <div className="lg:col-span-5 p-5 sm:p-6 bg-[var(--rf-canvas)]/65 border-t lg:border-t-0 border-[var(--rf-border)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="text-xs font-medium text-[var(--rf-ink)]">
                  Suggested Value-First Reply
                </span>
                <span className="text-[11px] font-mono text-[var(--rf-muted)] whitespace-nowrap">
                  {thread.scoredBy === 'groq' ? 'Groq' : 'Gemini'}
                </span>
              </div>
              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                rows={4}
                aria-label={`Suggested reply for ${thread.title}`}
                className="w-full bg-[var(--rf-surface)] border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none rounded-md p-3 text-[13px] text-[var(--rf-ink)] leading-relaxed resize-y"
              />
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-[var(--rf-muted)] tabular-nums">
                {replyText.length} chars
              </span>

              <button
                type="button"
                onClick={handleCopy}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  copied
                    ? 'bg-[var(--rf-positive-bg)] text-[var(--rf-positive)] border border-[var(--rf-positive)]/25'
                    : 'bg-[var(--rf-surface)] text-[var(--rf-ink)] border border-[var(--rf-border)] hover:border-[var(--rf-border-strong)]'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Reply</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
