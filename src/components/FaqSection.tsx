import type { NicheFaqItem } from '../data/niches.ts';

interface FaqSectionProps {
  title?: string;
  faqs: NicheFaqItem[];
}

export function FaqSection({ title = 'Frequently Asked Questions', faqs }: FaqSectionProps) {
  return (
    <section
      id="faq"
      aria-label={title}
      className="mt-12 pt-10 border-t border-[var(--rf-border)]"
    >
      <div className="mb-5">
        <span className="text-sm font-semibold tracking-tight text-[var(--rf-ink)]">
          {title}
        </span>
      </div>

      <div className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg divide-y divide-[var(--rf-border)]">
        {faqs.map((faq, idx) => (
          <article key={faq.question} className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6">
            <div className="md:col-span-5 flex items-baseline gap-3">
              <span className="text-xs font-mono tabular-nums text-[var(--rf-muted)] shrink-0">
                {String(idx + 1).padStart(2, '0')}.
              </span>
              <h2 className="text-[15px] sm:text-base font-semibold tracking-tight text-[var(--rf-ink)] leading-snug">
                {faq.question}
              </h2>
            </div>
            <p className="md:col-span-7 text-sm text-[var(--rf-muted)] leading-relaxed max-w-[65ch]">
              {faq.answer}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
