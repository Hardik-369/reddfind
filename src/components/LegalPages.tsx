import { ArrowLeft } from 'lucide-react';

interface LegalPageProps {
  onNavigate: (path: string) => void;
}

export function PrivacyPage({ onNavigate }: LegalPageProps) {
  return (
    <article className="max-w-3xl mx-auto bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6 sm:p-8">
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--rf-muted)] hover:text-[var(--rf-ink)] transition-colors cursor-pointer mb-5"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to ReddFind</span>
      </button>

      <h1 className="text-2xl font-bold tracking-tight text-[var(--rf-ink)]">
        Privacy Policy
      </h1>
      <p className="mt-1.5 text-xs font-mono text-[var(--rf-muted)]">
        Last updated: December 5, 2026
      </p>

      <div className="mt-6 space-y-5 text-sm text-[var(--rf-ink)] leading-relaxed max-w-[68ch]">
        <section>
          <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
            1. Zero-Account Usage &amp; IP Address Hashing
          </h2>
          <p className="mt-1.5 text-[var(--rf-muted)]">
            ReddFind requires no sign-up, login, or personal profile. To enforce the 2 free runs per UTC day allowance fairly without storing personal identifiers, visitor IP addresses are only one-way hashed daily using SHA-256 with a server-side rotating salt (<code className="font-mono text-[var(--rf-ink)]">RATE_LIMIT_SALT</code>) and are never stored in raw form in our database or logs.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
            2. Search Queries &amp; 30-Minute Result Caching
          </h2>
          <p className="mt-1.5 text-[var(--rf-muted)]">
            Normalized keyword and subreddit combinations are hashed and cached for 30 minutes so identical lookups return faster and avoid unnecessary upstream AI or Reddit requests. Avoid entering confidential or sensitive personal data into the public opportunity search bar.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
            3. Lightweight Aggregate Analytics
          </h2>
          <p className="mt-1.5 text-[var(--rf-muted)]">
            ReddFind uses privacy-friendly Vercel Web Analytics and aggregate daily counter increments (such as total searches, reply copy actions, sponsor clicks, and Ko-fi outbound clicks) keyed only by UTC date—without third-party ad cookies or cross-site behavioral profiling.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
            4. Supporters Wall &amp; Ko-fi Webhooks
          </h2>
          <p className="mt-1.5 text-[var(--rf-muted)]">
            If you choose to support ReddFind on Ko-fi and explicitly include your public startup <code className="font-mono text-[var(--rf-ink)]">https://</code> URL in a public supporter message, that display name, message, and URL may appear on the homepage Supporters Wall. You can request removal anytime via the founder DM link.
          </p>
        </section>
      </div>
    </article>
  );
}

export function TermsPage({ onNavigate }: LegalPageProps) {
  return (
    <article className="max-w-3xl mx-auto bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6 sm:p-8">
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--rf-muted)] hover:text-[var(--rf-ink)] transition-colors cursor-pointer mb-5"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to ReddFind</span>
      </button>

      <h1 className="text-2xl font-bold tracking-tight text-[var(--rf-ink)]">
        Terms of Service
      </h1>
      <p className="mt-1.5 text-xs font-mono text-[var(--rf-muted)]">
        Last updated: December 5, 2026
      </p>

      <div className="mt-6 space-y-5 text-sm text-[var(--rf-ink)] leading-relaxed max-w-[68ch]">
        <section>
          <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
            1. Independent Tool &amp; No Reddit Affiliation
          </h2>
          <p className="mt-1.5 text-[var(--rf-muted)]">
            ReddFind is an independent software tool built for founders and makers and is not affiliated with, endorsed by, sponsored by, or connected to Reddit Inc. All Reddit thread titles, snippets, and links originate from publicly accessible Reddit search feeds.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
            2. Responsible Community Participation
          </h2>
          <p className="mt-1.5 text-[var(--rf-muted)]">
            AI-generated buying-intent scores and value-first reply drafts are starting points only. You are solely responsible for reviewing replies before posting and complying with each subreddit’s self-promotion, disclosure, and moderation rules as well as Reddit’s User Agreement. Automated spamming is strictly prohibited.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
            3. Free Allowance, Sponsors &amp; Ko-fi Support
          </h2>
          <p className="mt-1.5 text-[var(--rf-muted)]">
            ReddFind is provided &ldquo;as is&rdquo; with a 2-runs-per-day server allowance per hashed IP address and no uptime warranty. Optional Ko-fi donations or memberships help cover hosting and AI inference costs, and DM-booked Featured Brand sponsor placements are reviewed for basic URL safety (<code className="font-mono text-[var(--rf-ink)]">https://</code> required).
          </p>
        </section>
      </div>
    </article>
  );
}
