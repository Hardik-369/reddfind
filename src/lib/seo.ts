import type { NicheFaqItem, NicheProfile } from '../data/niches.ts';

export const HOME_FAQS: NicheFaqItem[] = [
  {
    question: 'Is ReddFind really 100% free with no paywall or login?',
    answer:
      'Yes. ReddFind is 100% free to use without creating an account, entering a credit card, or hitting a SaaS paywall. Every visitor gets 2 free live Reddit opportunity scans per day, and identical keyword-subreddit searches stay cached for 30 minutes for instant loading.',
  },
  {
    question: 'How does ReddFind’s Dual-AI Engine score Reddit buying intent?',
    answer:
      'ReddFind scans live public Reddit search feeds for high-intent signals like "looking for", "recommend", and "alternative". Groq Llama 3.3 70B scores each thread from 1 to 10 and drafts a value-first reply in under a second, while Gemini 2.5 Flash provides automatic fallback and strategy synthesis.',
  },
  {
    question: 'Why does ReddFind limit free searches to 2 runs per day?',
    answer:
      'Enforcing 2 free runs per IP each UTC day keeps server and AI inference costs sustainable so ReddFind can remain zero-paywall forever. Results are cached for 30 minutes, and founders needing extra weekly research can join the optional Ko-fi Weekly Curated Leads Club.',
  },
  {
    question: 'How can brands claim a Featured Brand sponsor spot on ReddFind?',
    answer:
      'ReddFind reserves only 2 Featured Brand sponsor spots per week above search results on a first-come, first-served basis. Instead of automated ad auctions, brands click "DM Me to Claim This Spot" to message the founder directly and go live within minutes.',
  },
];

export function buildHomeJsonLd(baseUrl: string) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: 'ReddFind',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        url: `${cleanBase}/`,
        description:
          '100% free, zero-paywall Reddit buying-intent finder powered by a Dual-AI Engine (Groq Llama 3.3 70B + Gemini 2.5 Flash).',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'ReddFind',
            item: `${cleanBase}/`,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: HOME_FAQS.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  };
}

export function buildNicheJsonLd(baseUrl: string, niche: NicheProfile) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const pageUrl = `${cleanBase}/reddit-leads-for/${niche.slug}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: `ReddFind for ${niche.name}`,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        url: pageUrl,
        description: niche.description,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'ReddFind',
            item: `${cleanBase}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: `Reddit Leads for ${niche.name}`,
            item: pageUrl,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: niche.faqs.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  };
}
