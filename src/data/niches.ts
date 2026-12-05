export interface SubredditRuleEntry {
  name: string;
  subscribers: string;
  selfPromoRule: string;
  bestPostingStyle: string;
}

export interface NicheFaqItem {
  question: string;
  answer: string;
}

export interface NicheProfile {
  slug: string;
  name: string;
  headline: string;
  description: string;
  defaultSearchQuery: string;
  topSubreddits: SubredditRuleEntry[];
  buyingIntentKeywords: string[];
  commonPainPoints: string[];
  sampleReplyAngle: string;
  faqs: NicheFaqItem[];
}

function buildNicheFaqs(
  name: string,
  topSubNames: string[],
  intentPhrase: string,
  painPoint: string
): NicheFaqItem[] {
  const subsList = topSubNames.slice(0, 3).map((s) => `r/${s}`).join(', ');
  return [
    {
      question: `How do I find high-intent Reddit leads for ${name} without spamming?`,
      answer: `Filter ${subsList} for recent threads containing high-intent triggers like "${intentPhrase}" or "alternative". Instead of dropping cold links, answer the poster's specific constraint in two practical sentences first, then briefly share how your ${name.toLowerCase()} solution handles ${painPoint.toLowerCase()}.`,
    },
    {
      question: `Which subreddits have the highest buying intent for ${name}?`,
      answer: `The highest-converting communities for ${name} are ${subsList}. Users in these subreddits frequently post active tool comparisons, budget frustrations, and migration requests. Monitoring new threads daily lets you reply within the first hour while buyers are actively evaluating options.`,
    },
    {
      question: `How does ReddFind score ${name} opportunities for free?`,
      answer: `ReddFind is 100% free with 2 daily runs and no login required. Its Dual-AI Engine pairs Groq Llama 3.3 70B for fast 1-to-10 buying-intent scoring with Gemini 2.5 Flash for fallback reliability and a tactical strategy brief tailored to ${name.toLowerCase()} buyers.`,
    },
  ];
}

export const NICHES: NicheProfile[] = [
  {
    slug: 'saas',
    name: 'B2B SaaS',
    headline: 'Find High-Intent Reddit Leads for B2B SaaS',
    description:
      'Discover founders and operators asking for B2B SaaS recommendations, software alternatives, and workflow fixes on Reddit—100% free with Dual-AI reply drafts.',
    defaultSearchQuery: 'lightweight SaaS tool alternative for growing teams',
    topSubreddits: [
      { name: 'SaaS', subscribers: '180k+', selfPromoRule: 'Value-first replies; promo limited to weekly threads', bestPostingStyle: 'Transparent pricing & architecture tradeoffs' },
      { name: 'entrepreneur', subscribers: '3.6M+', selfPromoRule: 'Strict anti-spam; answer without affiliate links', bestPostingStyle: 'Step-by-step operational breakdown' },
      { name: 'smallbusiness', subscribers: '1.7M+', selfPromoRule: 'No unsolicited pitches; disclose affiliation if asked', bestPostingStyle: 'ROI and time-saved examples' },
      { name: 'startups', subscribers: '1.5M+', selfPromoRule: 'Feedback allowed in designated threads only', bestPostingStyle: 'Candid founder lessons learned' },
    ],
    buyingIntentKeywords: ['SaaS alternative to', 'looking for software that', 'what tool do you use for', 'too expensive switched from', 'recommend a CRM or'],
    commonPainPoints: [
      'Bloated enterprise pricing tiers for small teams',
      'Complex multi-week onboarding and rigid contracts',
      'Disconnected spreadsheets causing manual data entry',
    ],
    sampleReplyAngle: 'Acknowledge the pricing or complexity trap of legacy incumbents, share a 2-step workaround they can apply today, and mention your simpler workflow only if it directly matches their seat count.',
    faqs: buildNicheFaqs('B2B SaaS', ['SaaS', 'entrepreneur', 'smallbusiness'], 'looking for software', 'enterprise pricing bloat'),
  },
  {
    slug: 'ai-tools',
    name: 'AI Tools',
    headline: 'Find High-Intent Reddit Leads for AI Tools',
    description:
      'Locate buyers comparing AI copilots, automation agents, and LLM wrappers on Reddit. Score buying intent 1–10 and draft credible replies with ReddFind.',
    defaultSearchQuery: 'best AI tool recommendation for automating daily workflows',
    topSubreddits: [
      { name: 'ArtificialInteligence', subscribers: '950k+', selfPromoRule: 'No low-effort launch spam; explain benchmarks', bestPostingStyle: 'Clear model behavior and latency notes' },
      { name: 'ChatGPT', subscribers: '6.5M+', selfPromoRule: 'Strict promotional bans; helpful workflow tips only', bestPostingStyle: 'Prompting pattern + tool comparison' },
      { name: 'LocalLLaMA', subscribers: '380k+', selfPromoRule: 'Technical specs required; open weights favored', bestPostingStyle: 'VRAM, quantization, and privacy metrics' },
      { name: 'SaaS', subscribers: '180k+', selfPromoRule: 'Disclose founder status; avoid hype claims', bestPostingStyle: 'Real customer use-case walkthrough' },
    ],
    buyingIntentKeywords: ['best AI tool for', 'ChatGPT alternative for', 'AI workflow recommendation', 'accurate AI without hallucinations', 'automate with AI'],
    commonPainPoints: [
      'Generic AI outputs that require heavy manual editing',
      'Unpredictable token costs and opaque usage credits',
      'Data privacy concerns with sending client files to third parties',
    ],
    sampleReplyAngle: 'Explain why generic prompts fail on their exact task, share the structured input pattern that fixes accuracy, and note how your tool enforces deterministic guardrails.',
    faqs: buildNicheFaqs('AI Tools', ['ArtificialInteligence', 'ChatGPT', 'SaaS'], 'best AI tool for', 'inconsistent AI outputs'),
  },
  {
    slug: 'shopify-apps',
    name: 'Shopify Apps',
    headline: 'Find High-Intent Reddit Leads for Shopify Apps',
    description:
      'Spot Shopify merchants actively asking for checkout, upsell, shipping, and retention apps on Reddit. Get instant intent scores and value-first replies.',
    defaultSearchQuery: 'Shopify app recommendation to improve store conversion',
    topSubreddits: [
      { name: 'shopify', subscribers: '270k+', selfPromoRule: 'No cold app links; disclose developer status', bestPostingStyle: 'Theme speed and conversion impact data' },
      { name: 'ecommerce', subscribers: '510k+', selfPromoRule: 'Strict no-shilling; practical store advice first', bestPostingStyle: 'AOV and margin math breakdown' },
      { name: 'dropship', subscribers: '290k+', selfPromoRule: 'No referral links; tactical store setup help', bestPostingStyle: 'Fulfillment and checkout friction fixes' },
      { name: 'smallbusiness', subscribers: '1.7M+', selfPromoRule: 'Helpful peer tone required', bestPostingStyle: 'Simple install steps without code' },
    ],
    buyingIntentKeywords: ['best Shopify app for', 'Shopify alternative app', 'how do I add on Shopify', 'app slowing down store', 'Shopify checkout recommend'],
    commonPainPoints: [
      'App bloat slowing down storefront Core Web Vitals',
      'Percentage-of-revenue fees eating into store margins',
      'Broken styling on custom OS 2.0 Shopify themes',
    ],
    sampleReplyAngle: 'Walk through the native Shopify theme or liquid setting first if possible, warn about script bloat, and introduce your lightweight app only when native settings fall short.',
    faqs: buildNicheFaqs('Shopify Apps', ['shopify', 'ecommerce', 'smallbusiness'], 'best Shopify app for', 'theme script bloat'),
  },
  {
    slug: 'indie-games',
    name: 'Indie Games',
    headline: 'Find High-Intent Reddit Players for Indie Games',
    description:
      'Discover gamers actively asking for hidden gems, Steam Deck favorites, and genre recommendations on Reddit—plus value-first reply drafts.',
    defaultSearchQuery: 'recommend an indie game similar to roguelike strategy',
    topSubreddits: [
      { name: 'IndieGaming', subscribers: '310k+', selfPromoRule: 'Follow 9:1 community engagement ratio', bestPostingStyle: 'Short gameplay GIF + honest inspirations' },
      { name: 'gamingsuggestions', subscribers: '290k+', selfPromoRule: 'Disclose if you are the developer immediately', bestPostingStyle: 'Exact mechanic match to their request' },
      { name: 'roguelites', subscribers: '85k+', selfPromoRule: 'Transparent dev participation welcomed if relevant', bestPostingStyle: 'Run length, meta-progression, and build variety' },
      { name: 'SteamDeck', subscribers: '820k+', selfPromoRule: 'Verified performance & battery notes required', bestPostingStyle: '60fps settings and controller layout details' },
    ],
    buyingIntentKeywords: ['games like', 'recommend an indie game', 'looking for a game where', 'best Steam Deck indie', 'hidden gem RPG'],
    commonPainPoints: [
      'Overpriced AAA titles with repetitive filler quests',
      'Games that run poorly on handhelds or lack controller support',
      'Looking for tight 20-minute session loops with deep replayability',
    ],
    sampleReplyAngle: 'List 2 well-known games that fit their exact prompt first, then transparently disclose "I am a solo dev working on..." if your mechanics directly match.',
    faqs: buildNicheFaqs('Indie Games', ['gamingsuggestions', 'IndieGaming', 'SteamDeck'], 'games like', 'poorly optimized handheld controls'),
  },
  {
    slug: 'freelancers',
    name: 'Freelancers',
    headline: 'Find High-Intent Reddit Leads for Freelancers',
    description:
      'Catch founders and businesses asking for vetted freelance help, audits, and project troubleshooting on Reddit before job boards get flooded.',
    defaultSearchQuery: 'looking to hire freelancer or need help fixing',
    topSubreddits: [
      { name: 'forhire', subscribers: '370k+', selfPromoRule: 'Follow strict [Hiring]/[For Hire] title format', bestPostingStyle: 'Concise portfolio link + turnaround time' },
      { name: 'freelance', subscribers: '420k+', selfPromoRule: 'No solicitation in discussion threads', bestPostingStyle: 'Scope clarity and scoping red flags' },
      { name: 'smallbusiness', subscribers: '1.7M+', selfPromoRule: 'Give actionable free diagnostic first', bestPostingStyle: 'Specific fix they can try in 10 minutes' },
      { name: 'EntrepreneurRideAlong', subscribers: '490k+', selfPromoRule: 'Case-study tone; avoid copy-paste pitches', bestPostingStyle: 'Before/after breakdown from past work' },
    ],
    buyingIntentKeywords: ['looking to hire', 'need someone to build', 'how much does a freelancer cost', 'struggling to fix my', 'recommend a reliable'],
    commonPainPoints: [
      'Burned by flaky marketplace contractors who missed deadlines',
      'Unclear scoping leading to surprise hourly overruns',
      'Needing fast turnaround on a specific technical bottleneck',
    ],
    sampleReplyAngle: 'Diagnose the root cause visible in their post in 3 bullet points, estimate realistic effort honestly, and offer to share a quick Loom or scope checklist.',
    faqs: buildNicheFaqs('Freelancers', ['forhire', 'smallbusiness', 'freelance'], 'looking to hire', 'unpredictable contractor scope'),
  },
  {
    slug: 'b2b-agencies',
    name: 'B2B Agencies',
    headline: 'Find High-Intent Reddit Leads for B2B Agencies',
    description:
      'Surface B2B buyers searching for vetted growth, SEO, design, and paid media agencies on Reddit with instant intent scoring and authentic reply angles.',
    defaultSearchQuery: 'recommend a B2B agency or help with customer acquisition',
    topSubreddits: [
      { name: 'marketing', subscribers: '1.1M+', selfPromoRule: 'Zero cold pitching; share verified campaign math', bestPostingStyle: 'CAC, payback window, and channel benchmarks' },
      { name: 'SEO', subscribers: '330k+', selfPromoRule: 'No agency spam; technical audits welcome', bestPostingStyle: 'Crawl/intent analysis on real examples' },
      { name: 'PPC', subscribers: '210k+', selfPromoRule: 'Practical bid/creative strategy only', bestPostingStyle: 'Ad spend allocation by funnel stage' },
      { name: 'SaaS', subscribers: '180k+', selfPromoRule: 'Transparent B2B experience required', bestPostingStyle: 'Pipeline attribution insights' },
    ],
    buyingIntentKeywords: ['recommend an agency for', 'agency vs in-house', 'wasted money on ads', 'looking for B2B lead gen', 'help scaling pipeline'],
    commonPainPoints: [
      'Locked into 6-month retainers with vanity impression reports',
      'Agencies delegating accounts to junior generalists',
      'Poor alignment between ad clicks and qualified sales pipeline',
    ],
    sampleReplyAngle: 'Show them the exact 3 audit questions to ask any agency before signing a retainer, then share a brief benchmark from a comparable B2B engagement.',
    faqs: buildNicheFaqs('B2B Agencies', ['marketing', 'SEO', 'SaaS'], 'recommend an agency', 'opaque agency retainers'),
  },
  {
    slug: 'mobile-apps',
    name: 'Mobile Apps',
    headline: 'Find High-Intent Reddit Users for Mobile Apps',
    description:
      'Find iOS and Android users requesting clean, fast, subscription-fair mobile apps on Reddit. Score buying intent and draft natural replies.',
    defaultSearchQuery: 'recommend an iOS or Android app without annoying ads',
    topSubreddits: [
      { name: 'iphone', subscribers: '4.1M+', selfPromoRule: 'Promo allowed only on designated days', bestPostingStyle: 'Privacy-first, native iOS polish details' },
      { name: 'androidapps', subscribers: '350k+', selfPromoRule: 'Disclose developer status; follow flair rules', bestPostingStyle: 'One-time purchase or clean free tier notes' },
      { name: 'productivity', subscribers: '2.9M+', selfPromoRule: 'Focus on habit workflow over app features', bestPostingStyle: 'Frictionless capture workflow example' },
      { name: 'iosapps', subscribers: '95k+', selfPromoRule: 'Share TestFlight or transparent pricing', bestPostingStyle: 'Before/after UI simplicity explanation' },
    ],
    buyingIntentKeywords: ['best iOS app for', 'Android app alternative', 'app without subscription', 'looking for an app that', 'clean habit tracker app'],
    commonPainPoints: [
      'Every simple utility app demanding $12/month subscriptions',
      'Aggressive ad banners and invasive third-party trackers',
      'Slow cross-platform wrappers that drain battery',
    ],
    sampleReplyAngle: 'Validate their frustration with subscription fatigue, name 1–2 solid native options, and explain clearly if your app offers offline mode or fair pricing.',
    faqs: buildNicheFaqs('Mobile Apps', ['androidapps', 'iphone', 'productivity'], 'best iOS app for', 'aggressive app subscriptions'),
  },
  {
    slug: 'chrome-extensions',
    name: 'Chrome Extensions',
    headline: 'Find High-Intent Reddit Users for Chrome Extensions',
    description:
      'Discover browser power users asking for lightweight Chrome and Firefox extensions to automate repetitive tasks on Reddit.',
    defaultSearchQuery: 'is there a Chrome extension that automates or saves time',
    topSubreddits: [
      { name: 'chrome', subscribers: '240k+', selfPromoRule: 'No spam; explain permissions clearly', bestPostingStyle: 'Minimal permissions & zero-telemetry proof' },
      { name: 'productivity', subscribers: '2.9M+', selfPromoRule: 'Workflow context required', bestPostingStyle: 'Keyboard shortcut and time-saved demo' },
      { name: 'webdev', subscribers: '2.4M+', selfPromoRule: 'Technical implementation details appreciated', bestPostingStyle: 'Manifest V3 performance notes' },
      { name: 'SideProject', subscribers: '290k+', selfPromoRule: 'Open to honest builder feedback', bestPostingStyle: 'Origin story + Chrome Web Store link' },
    ],
    buyingIntentKeywords: ['is there a Chrome extension', 'browser extension recommendation', 'extension alternative to', 'automate in Chrome', 'extension stopped working'],
    commonPainPoints: [
      'Favorite extensions breaking after Manifest V3 updates',
      'Extensions requesting broad "read all site data" permissions',
      'High RAM usage slowing down multi-tab workflows',
    ],
    sampleReplyAngle: 'Share a native Chrome DevTools or bookmarklet trick first if one exists, then explain how your extension uses narrow host permissions safely.',
    faqs: buildNicheFaqs('Chrome Extensions', ['chrome', 'productivity', 'webdev'], 'is there a Chrome extension', 'excessive browser permissions'),
  },
  {
    slug: 'developer-tools',
    name: 'Developer Tools',
    headline: 'Find High-Intent Reddit Leads for Developer Tools',
    description:
      'Connect with software engineers evaluating SDKs, CLI tools, testing frameworks, and API platforms on Reddit with technical, zero-hype replies.',
    defaultSearchQuery: 'developer tool recommendation or alternative for faster builds',
    topSubreddits: [
      { name: 'webdev', subscribers: '2.4M+', selfPromoRule: 'Showoff Saturday only for direct launches', bestPostingStyle: 'Code snippet + latency benchmark' },
      { name: 'ExperiencedDevs', subscribers: '340k+', selfPromoRule: 'Strict senior engineering bar; zero marketing fluff', bestPostingStyle: 'Operational tradeoffs and failure modes' },
      { name: 'reactjs', subscribers: '480k+', selfPromoRule: 'Explain bundle size and DX benefits', bestPostingStyle: 'Minimal TypeScript example' },
      { name: 'devops', subscribers: '320k+', selfPromoRule: 'Production reliability details required', bestPostingStyle: 'CI/CD YAML snippet & cost breakdown' },
    ],
    buyingIntentKeywords: ['what stack or tool for', 'alternative to Datadog', 'best SDK for', 'debugging nightmare help', 'CI pipeline too slow'],
    commonPainPoints: [
      'Vendor lock-in and sudden per-seat enterprise paywalls',
      'Outdated documentation and flaky local dev environments',
      'Observability bills exceeding actual compute spend',
    ],
    sampleReplyAngle: 'Lead with a concrete CLI command or architecture pattern that solves their bottleneck directly, and disclose your project transparently with docs/GitHub links.',
    faqs: buildNicheFaqs('Developer Tools', ['webdev', 'ExperiencedDevs', 'devops'], 'best SDK for', 'vendor lock-in and flaky docs'),
  },
  {
    slug: 'no-code-tools',
    name: 'No-Code & Automation Tools',
    headline: 'Find High-Intent Reddit Leads for No-Code Tools',
    description:
      'Spot non-technical founders and ops leads asking for Zapier alternatives, workflow builders, and internal dashboards on Reddit.',
    defaultSearchQuery: 'Zapier alternative or no-code automation tool recommendation',
    topSubreddits: [
      { name: 'nocode', subscribers: '110k+', selfPromoRule: 'Share real template/workflow breakdowns', bestPostingStyle: 'Step-by-step trigger/action logic' },
      { name: 'automation', subscribers: '65k+', selfPromoRule: 'Avoid generic promo; solve the exact webhook issue', bestPostingStyle: 'Error handling and rate-limit tips' },
      { name: 'smallbusiness', subscribers: '1.7M+', selfPromoRule: 'Plain English, zero jargon', bestPostingStyle: 'Hours saved per week estimate' },
      { name: 'SaaS', subscribers: '180k+', selfPromoRule: 'Transparent comparison to Make/Zapier', bestPostingStyle: 'Task-pricing math comparison' },
    ],
    buyingIntentKeywords: ['Zapier alternative', 'how to automate without code', 'best no-code builder', 'Make vs n8n', 'internal tool builder'],
    commonPainPoints: [
      'Per-task automation pricing exploding as volume scales',
      'Silent webhook failures breaking customer onboarding',
      'Hitting layout limits on rigid form and portal builders',
    ],
    sampleReplyAngle: 'Map out the exact 3-step webhook or database flow they need, mention common rate-limit pitfalls, and compare cost per 10k tasks.',
    faqs: buildNicheFaqs('No-Code & Automation Tools', ['nocode', 'automation', 'smallbusiness'], 'Zapier alternative', 'escalating per-task pricing'),
  },
  {
    slug: 'email-marketing',
    name: 'Email Marketing & Newsletters',
    headline: 'Find High-Intent Reddit Leads for Email Marketing',
    description:
      'Find creators and SaaS teams asking for Mailchimp alternatives, deliverability fixes, and transactional email tools on Reddit.',
    defaultSearchQuery: 'Mailchimp or ConvertKit alternative better deliverability',
    topSubreddits: [
      { name: 'Emailmarketing', subscribers: '75k+', selfPromoRule: 'No cold pitching; deliverability depth valued', bestPostingStyle: 'DMARC/DKIM and warm-up checklist' },
      { name: 'Newsletters', subscribers: '45k+', selfPromoRule: 'Disclose platform affiliation clearly', bestPostingStyle: 'List-growth and open-rate benchmarks' },
      { name: 'marketing', subscribers: '1.1M+', selfPromoRule: 'Case-study lessons without hype', bestPostingStyle: 'Onboarding sequence structure' },
      { name: 'SaaS', subscribers: '180k+', selfPromoRule: 'Compare transactional vs broadcast pricing', bestPostingStyle: 'API reliability and bounce handling' },
    ],
    buyingIntentKeywords: ['Mailchimp alternative', 'emails going to spam', 'best newsletter platform', 'transactional email API', 'cheaper than HubSpot email'],
    commonPainPoints: [
      'Emails landing in Gmail Promotions or Spam folders',
      'Paying double for unsubscribed or duplicate contacts',
      'Clunky drag-and-drop editors breaking on dark mode',
    ],
    sampleReplyAngle: 'Diagnose their SPF/DKIM/DMARC or list-hygiene issue first, explain why shared IPs hurt inbox placement, and compare pricing fairly.',
    faqs: buildNicheFaqs('Email Marketing & Newsletters', ['Emailmarketing', 'Newsletters', 'SaaS'], 'Mailchimp alternative', 'poor inbox deliverability'),
  },
  {
    slug: 'crm-software',
    name: 'CRM & Sales Software',
    headline: 'Find High-Intent Reddit Leads for CRM Software',
    description:
      'Identify founders and sales leads tired of bloated CRMs and asking for fast, pipeline-focused alternatives on Reddit.',
    defaultSearchQuery: 'simple CRM alternative to Salesforce or HubSpot',
    topSubreddits: [
      { name: 'sales', subscribers: '410k+', selfPromoRule: 'No SDR spam; tactical pipeline talk only', bestPostingStyle: 'Follow-up cadence and deal hygiene tips' },
      { name: 'smallbusiness', subscribers: '1.7M+', selfPromoRule: 'Keep setup simple and practical', bestPostingStyle: '15-minute migration path from spreadsheets' },
      { name: 'CRM', subscribers: '32k+', selfPromoRule: 'Honest feature comparison required', bestPostingStyle: 'Two-way email sync & pricing tiers' },
      { name: 'entrepreneur', subscribers: '3.6M+', selfPromoRule: 'No hard sells; answer workflow question', bestPostingStyle: 'Solo-founder pipeline checklist' },
    ],
    buyingIntentKeywords: ['simple CRM for', 'HubSpot too expensive', 'CRM alternative to Pipedrive', 'best CRM for small team', 'moving off spreadsheets CRM'],
    commonPainPoints: [
      'Reps refusing to log calls because data entry takes too long',
      'Sudden $800+/month jumps when adding basic automation',
      'Messy duplicate contacts after importing CSVs',
    ],
    sampleReplyAngle: 'Share a clean 4-stage pipeline structure they can use immediately, warn against over-customizing fields early, and offer a clear pricing comparison.',
    faqs: buildNicheFaqs('CRM & Sales Software', ['sales', 'CRM', 'smallbusiness'], 'simple CRM for', 'bloated CRM data entry'),
  },
  {
    slug: 'seo-tools',
    name: 'SEO & Content Tools',
    headline: 'Find High-Intent Reddit Leads for SEO Tools',
    description:
      'Surface marketers and site owners looking for affordable keyword research, technical audit, and AEO/GEO tracking tools on Reddit.',
    defaultSearchQuery: 'affordable Ahrefs or Semrush alternative for keyword research',
    topSubreddits: [
      { name: 'SEO', subscribers: '330k+', selfPromoRule: 'Strict anti-spam; back up claims with data', bestPostingStyle: 'SERP intent and internal linking tactics' },
      { name: 'TechSEO', subscribers: '42k+', selfPromoRule: 'Technical precision required', bestPostingStyle: 'Schema, canonicals, and log analysis' },
      { name: 'juststart', subscribers: '140k+', selfPromoRule: 'No affiliate dumps; real site metrics', bestPostingStyle: 'Traffic recovery & topical cluster steps' },
      { name: 'marketing', subscribers: '1.1M+', selfPromoRule: 'Focus on pipeline impact over vanity traffic', bestPostingStyle: 'Bottom-of-funnel comparison strategy' },
    ],
    buyingIntentKeywords: ['Ahrefs alternative', 'cheaper SEO tool', 'best keyword research tool', 'track AI search citations', 'technical SEO audit tool'],
    commonPainPoints: [
      '$129+/month SEO suites priced out of reach for indie founders',
      'Inaccurate search volume estimates for emerging B2B niches',
      'Need to track visibility in AI answers alongside Google SERPs',
    ],
    sampleReplyAngle: 'Explain how to validate keyword difficulty manually from live SERP competitors first, then note where lightweight tools save hours.',
    faqs: buildNicheFaqs('SEO & Content Tools', ['SEO', 'TechSEO', 'marketing'], 'Ahrefs alternative', 'expensive monthly SEO suites'),
  },
  {
    slug: 'ecommerce-brands',
    name: 'DTC & E-Commerce Brands',
    headline: 'Find High-Intent Reddit Buyers for E-Commerce Brands',
    description:
      'Spot shoppers asking for durable, trustworthy product recommendations and brand alternatives across Reddit buying communities.',
    defaultSearchQuery: 'recommend a durable high quality alternative brand',
    topSubreddits: [
      { name: 'BuyItForLife', subscribers: '2.2M+', selfPromoRule: 'Disclose brand affiliation; durability proof mandatory', bestPostingStyle: 'Materials, warranty, and repairability specs' },
      { name: 'gadgets', subscribers: '22M+', selfPromoRule: 'No blatant self-promo; objective specs only', bestPostingStyle: 'Honest pros/cons vs category leader' },
      { name: 'malefashionadvice', subscribers: '5.7M+', selfPromoRule: 'Follow review/disclosure rules strictly', bestPostingStyle: 'Fabric weight, sizing, and care notes' },
      { name: 'SkincareAddiction', subscribers: '2.4M+', selfPromoRule: 'Zero astroturfing; ingredient transparency', bestPostingStyle: 'Active percentages and formulation rationale' },
    ],
    buyingIntentKeywords: ['worth buying or alternative', 'best quality brand for', 'anyone tried', 'looking for durable', 'discontinued replacement'],
    commonPainPoints: [
      'Flood of cheap drop-shipped clones on major marketplaces',
      'Brands cutting material quality while raising prices',
      'Unclear sizing charts and difficult return policies',
    ],
    sampleReplyAngle: 'Answer directly with exact material specs, care expectations, and honest caveats on who your product is NOT built for.',
    faqs: buildNicheFaqs('DTC & E-Commerce Brands', ['BuyItForLife', 'gadgets', 'malefashionadvice'], 'worth buying or alternative', 'cheap marketplace knockoffs'),
  },
  {
    slug: 'fintech',
    name: 'Fintech & Bookkeeping',
    headline: 'Find High-Intent Reddit Leads for Fintech & Bookkeeping',
    description:
      'Find founders and operators asking for expense tracking, multi-currency banking, invoicing, and QuickBooks alternatives on Reddit.',
    defaultSearchQuery: 'QuickBooks alternative or business expense tracking software',
    topSubreddits: [
      { name: 'smallbusiness', subscribers: '1.7M+', selfPromoRule: 'Helpful clarity; zero deceptive financial claims', bestPostingStyle: 'Tax-ready categorization & bank sync tips' },
      { name: 'Bookkeeping', subscribers: '48k+', selfPromoRule: 'Respect accounting standards and workflows', bestPostingStyle: 'Reconciliation accuracy & audit trail' },
      { name: 'accounting', subscribers: '1.1M+', selfPromoRule: 'No spam; practical workflow discussion', bestPostingStyle: 'Month-end close time savings' },
      { name: 'freelance', subscribers: '420k+', selfPromoRule: 'Simple quarterly tax & invoice guidance', bestPostingStyle: 'Zero-fee payment and receipt tips' },
    ],
    buyingIntentKeywords: ['QuickBooks alternative', 'best business bank for', 'track receipts and expenses', 'multi-currency invoicing', 'accounting software recommendation'],
    commonPainPoints: [
      'Broken bank feeds causing hours of manual reconciliation',
      'Opaque international wire and FX conversion fees',
      'Steep annual price hikes on legacy bookkeeping software',
    ],
    sampleReplyAngle: 'Outline the clean chart-of-accounts or receipt workflow they should enforce regardless of tool, and clarify exact fee transparency.',
    faqs: buildNicheFaqs('Fintech & Bookkeeping', ['smallbusiness', 'Bookkeeping', 'freelance'], 'QuickBooks alternative', 'broken bank feed reconciliation'),
  },
  {
    slug: 'cybersecurity',
    name: 'Cybersecurity & Privacy Tools',
    headline: 'Find High-Intent Reddit Leads for Cybersecurity',
    description:
      'Locate IT leads, developers, and privacy-conscious buyers evaluating password managers, VPNs, SOC2 tools, and threat scanners on Reddit.',
    defaultSearchQuery: 'security audit tool or privacy alternative recommendation',
    topSubreddits: [
      { name: 'cybersecurity', subscribers: '790k+', selfPromoRule: 'Technical rigor required; zero FUD marketing', bestPostingStyle: 'Threat model and CVE/compliance specifics' },
      { name: 'sysadmin', subscribers: '960k+', selfPromoRule: 'No vendor cold pitches; real admin context', bestPostingStyle: 'Deployment footprint, SSO, and audit logs' },
      { name: 'privacy', subscribers: '1.5M+', selfPromoRule: 'Open-source audits and zero-knowledge proof', bestPostingStyle: 'Encryption model and jurisdiction clarity' },
      { name: 'netsec', subscribers: '610k+', selfPromoRule: 'Deep technical writeups only', bestPostingStyle: 'Architecture diagram & reproducible tests' },
    ],
    buyingIntentKeywords: ['SOC2 compliance tool', 'alternative to LastPass', 'best vulnerability scanner', 'privacy-respecting', 'secure team access'],
    commonPainPoints: [
      'Enterprise security vendors hiding pricing behind 4 sales calls',
      'Alert fatigue from noisy false-positive scanners',
      'Compliance checklists slowing down engineering shipping velocity',
    ],
    sampleReplyAngle: 'Address their exact threat model and compliance requirement objectively, cite verifiable architecture details, and skip fear-based language.',
    faqs: buildNicheFaqs('Cybersecurity & Privacy Tools', ['cybersecurity', 'sysadmin', 'privacy'], 'SOC2 compliance tool', 'noisy false-positive alerts'),
  },
  {
    slug: 'edtech',
    name: 'EdTech & Online Courses',
    headline: 'Find High-Intent Reddit Learners for EdTech',
    description:
      'Discover motivated learners and cohort creators asking for structured courses, study tools, and LMS alternatives on Reddit.',
    defaultSearchQuery: 'best platform or course recommendation to learn faster',
    topSubreddits: [
      { name: 'learnprogramming', subscribers: '4.3M+', selfPromoRule: 'Free resources prioritized; disclose paid links', bestPostingStyle: 'Clear learning roadmap + practice projects' },
      { name: 'edtech', subscribers: '28k+', selfPromoRule: 'Evidence-based pedagogy discussion', bestPostingStyle: 'Completion rate and student outcomes' },
      { name: 'languagelearning', subscribers: '950k+', selfPromoRule: 'Strict self-promo caps; methodology focus', bestPostingStyle: 'Spaced repetition & immersion routine' },
      { name: 'datascience', subscribers: '1.5M+', selfPromoRule: 'Project-backed recommendations only', bestPostingStyle: 'Curriculum prerequisites and portfolio tips' },
    ],
    buyingIntentKeywords: ['best course for', 'Teachable alternative', 'how did you learn', 'interactive platform for', 'worth paying for course'],
    commonPainPoints: [
      'Passive video courses that fail to build real muscle memory',
      'LMS platforms taking high transaction cuts on creator sales',
      'Outdated curriculums that lag behind current tools',
    ],
    sampleReplyAngle: 'Give them a concrete 4-week self-study milestone plan first, then mention how structured feedback or interactive drills fit in.',
    faqs: buildNicheFaqs('EdTech & Online Courses', ['learnprogramming', 'edtech', 'languagelearning'], 'best course for', 'passive low-completion lessons'),
  },
  {
    slug: 'healthtech',
    name: 'HealthTech & Fitness Apps',
    headline: 'Find High-Intent Reddit Users for Health & Fitness Apps',
    description:
      'Spot users asking for workout loggers, nutrition trackers, sleep insights, and clean wellness apps without dark-pattern upsells on Reddit.',
    defaultSearchQuery: 'fitness or macro tracking app recommendation without bloat',
    topSubreddits: [
      { name: 'Fitness', subscribers: '11M+', selfPromoRule: 'Wiki-aligned advice only; zero spam', bestPostingStyle: 'Evidence-based training progression' },
      { name: 'loseit', subscribers: '4.1M+', selfPromoRule: 'Supportive, non-judgmental practical tips', bestPostingStyle: 'Simple sustainable calorie/habit logging' },
      { name: 'running', subscribers: '2.9M+', selfPromoRule: 'Disclose dev affiliation; Garmin/Strava context', bestPostingStyle: 'Pacing zones & recovery tracking insights' },
      { name: 'QuantifiedSelf', subscribers: '55k+', selfPromoRule: 'Data export & wearable sync details valued', bestPostingStyle: 'CSV/API export and metric accuracy' },
    ],
    buyingIntentKeywords: ['MyFitnessPal alternative', 'best workout tracker app', 'app that syncs with Apple Health', 'simple macro tracker', 'sleep tracking recommendation'],
    commonPainPoints: [
      'Barcode scanners locked behind expensive paywalls',
      'Cluttered social feeds inside simple workout logs',
      'Poor Apple Health / Garmin wearable synchronization',
    ],
    sampleReplyAngle: 'Recommend a simple tracking habit they can keep consistent for 30 days, and clearly state whether barcode scanning and exports are included.',
    faqs: buildNicheFaqs('HealthTech & Fitness Apps', ['Fitness', 'loseit', 'QuantifiedSelf'], 'MyFitnessPal alternative', 'paywalled basic logging features'),
  },
  {
    slug: 'hr-recruiting',
    name: 'HR & Recruiting Software',
    headline: 'Find High-Intent Reddit Leads for HR & Recruiting',
    description:
      'Find hiring managers and people-ops teams asking for ATS alternatives, async onboarding tools, and payroll platforms on Reddit.',
    defaultSearchQuery: 'lightweight ATS or remote hiring software recommendation',
    topSubreddits: [
      { name: 'humanresources', subscribers: '190k+', selfPromoRule: 'Strict compliance and peer-only tone', bestPostingStyle: 'Candidate experience & EEOC audit notes' },
      { name: 'recruiting', subscribers: '130k+', selfPromoRule: 'No vendor blast; practical sourcing workflows', bestPostingStyle: 'Time-to-hire & ATS integration details' },
      { name: 'startups', subscribers: '1.5M+', selfPromoRule: 'Focus on lean early-stage hiring', bestPostingStyle: 'Structured rubric & async screening tips' },
      { name: 'smallbusiness', subscribers: '1.7M+', selfPromoRule: 'Simple compliance & onboarding checklists', bestPostingStyle: 'Clear per-employee pricing math' },
    ],
    buyingIntentKeywords: ['best ATS for small team', 'Greenhouse alternative', 'remote onboarding tool', 'candidate screening software', 'payroll for international contractors'],
    commonPainPoints: [
      'Overwhelmed by hundreds of AI-generated generic resumes',
      'Enterprise ATS contracts requiring annual upfront commitments',
      'Messy handoffs between hiring managers and payroll onboarding',
    ],
    sampleReplyAngle: 'Share a 3-question async screening rubric that cuts noise immediately, then explain how lightweight ATS pipelines prevent candidate drop-off.',
    faqs: buildNicheFaqs('HR & Recruiting Software', ['humanresources', 'recruiting', 'startups'], 'best ATS for small team', 'noisy high-volume applicant screening'),
  },
  {
    slug: 'real-estate-tech',
    name: 'Real Estate & PropTech',
    headline: 'Find High-Intent Reddit Leads for PropTech',
    description:
      'Surface landlords, property managers, and real estate teams asking for rent collection, maintenance, and CRM tools on Reddit.',
    defaultSearchQuery: 'property management or rent collection software recommendation',
    topSubreddits: [
      { name: 'realestateinvesting', subscribers: '2.1M+', selfPromoRule: 'No spam; share deal/ops math', bestPostingStyle: 'Unit-level ROI & tenant screening flow' },
      { name: 'Landlord', subscribers: '220k+', selfPromoRule: 'Practical tenant/lease ops advice first', bestPostingStyle: 'Maintenance ticketing & ACH payout speed' },
      { name: 'PropertyManagement', subscribers: '38k+', selfPromoRule: 'Compare cleanly with AppFolio/Buildium', bestPostingStyle: 'Owner reporting and trust accounting' },
      { name: 'realtors', subscribers: '110k+', selfPromoRule: 'Zero cold broker pitches', bestPostingStyle: 'Lead follow-up & showing coordination' },
    ],
    buyingIntentKeywords: ['best software for landlords', 'AppFolio alternative', 'rent collection app', 'track rental expenses', 'tenant screening tool'],
    commonPainPoints: [
      'High per-unit minimums pricing out landlords with 2–15 doors',
      'Slow 5-day ACH rent payout holds',
      'Disorganized text-message maintenance requests from tenants',
    ],
    sampleReplyAngle: 'Give a clean tenant maintenance intake checklist first, then explain how transparent ACH timelines and unit-based pricing work.',
    faqs: buildNicheFaqs('Real Estate & PropTech', ['Landlord', 'realestateinvesting', 'PropertyManagement'], 'best software for landlords', 'high per-unit software minimums'),
  },
  {
    slug: 'design-tools',
    name: 'Design & UI/UX Tools',
    headline: 'Find High-Intent Reddit Leads for Design Tools',
    description:
      'Connect with product designers and creative teams evaluating Figma plugins, prototyping tools, and asset libraries on Reddit.',
    defaultSearchQuery: 'Figma alternative or UI design workflow tool recommendation',
    topSubreddits: [
      { name: 'UI_Design', subscribers: '170k+', selfPromoRule: 'Feedback/critique context required', bestPostingStyle: 'Design system tokens & handoff speed' },
      { name: 'userexperience', subscribers: '140k+', selfPromoRule: 'Research-backed UX discussion only', bestPostingStyle: 'Usability testing & synthesis workflows' },
      { name: 'graphic_design', subscribers: '1.9M+', selfPromoRule: 'No blatant promo; portfolio utility focus', bestPostingStyle: 'Export formats (SVG/PDF) & licensing clarity' },
      { name: 'web_design', subscribers: '820k+', selfPromoRule: 'Show working code/design parity', bestPostingStyle: 'Responsive grid & accessibility contrast' },
    ],
    buyingIntentKeywords: ['Figma alternative', 'best tool for wireframing', 'design handoff tool', 'free UI icon library', 'prototype testing tool'],
    commonPainPoints: [
      'Surprise developer seat charges for read-only inspect access',
      'Design systems drifting out of sync with production CSS',
      'Slow asset exports and messy version history',
    ],
    sampleReplyAngle: 'Share a practical Figma component or token naming convention first, then explain how your tool simplifies developer handoff.',
    faqs: buildNicheFaqs('Design & UI/UX Tools', ['UI_Design', 'userexperience', 'web_design'], 'Figma alternative', 'design-to-code handoff friction'),
  },
  {
    slug: 'podcast-tools',
    name: 'Podcast & Audio Tools',
    headline: 'Find High-Intent Reddit Leads for Podcast Tools',
    description:
      'Find podcasters and audio creators asking for remote recording, noise cleanup, hosting, and clip-repurposing software on Reddit.',
    defaultSearchQuery: 'podcast recording or audio cleanup tool recommendation',
    topSubreddits: [
      { name: 'podcasting', subscribers: '210k+', selfPromoRule: 'No episode spam; gear/software help welcome', bestPostingStyle: 'LUFS loudness, drift sync & WAV backup tips' },
      { name: 'audioengineering', subscribers: '390k+', selfPromoRule: 'Objective DSP/signal-chain facts only', bestPostingStyle: 'Noise floor & de-reverb tradeoffs' },
      { name: 'NewTubers', subscribers: '420k+', selfPromoRule: 'Workflow efficiency focus', bestPostingStyle: 'Minutes saved per episode edit' },
      { name: 'ContentCreators', subscribers: '45k+', selfPromoRule: 'Disclose tool ownership clearly', bestPostingStyle: 'Multi-platform repurposing steps' },
    ],
    buyingIntentKeywords: ['Riverside alternative', 'remove echo from podcast', 'best podcast hosting', 'auto edit podcast silences', 'remote interview recording'],
    commonPainPoints: [
      'Browser-based remote recordings dropping guest audio tracks',
      'Harsh robotic artifacts from overly aggressive AI noise removal',
      'Hours spent cutting filler words and creating vertical clips',
    ],
    sampleReplyAngle: 'Explain how local-track fallback prevents browser audio dropouts and share target LUFS (-16 stereo / -19 mono) settings.',
    faqs: buildNicheFaqs('Podcast & Audio Tools', ['podcasting', 'audioengineering', 'NewTubers'], 'Riverside alternative', 'dropped remote audio tracks'),
  },
  {
    slug: 'video-editing',
    name: 'Video Editing & Creator Tools',
    headline: 'Find High-Intent Reddit Leads for Video Editing Tools',
    description:
      'Spot YouTubers and short-form video editors looking for faster captioning, timeline editing, and cloud rendering alternatives on Reddit.',
    defaultSearchQuery: 'video editing or auto captioning software recommendation',
    topSubreddits: [
      { name: 'VideoEditing', subscribers: '410k+', selfPromoRule: 'Software recommendation threads only; no spam', bestPostingStyle: 'Codec support, proxy speed & export quality' },
      { name: 'NewTubers', subscribers: '420k+', selfPromoRule: 'Actionable retention & pacing tips', bestPostingStyle: 'Workflow speedup for weekly uploads' },
      { name: 'editors', subscribers: '170k+', selfPromoRule: 'Pro workflow standards; no AI hype', bestPostingStyle: 'XML/EDL round-tripping with Premiere/Resolve' },
      { name: 'TikTokCreators', subscribers: '35k+', selfPromoRule: 'Practical hook & caption clarity', bestPostingStyle: 'Clean subtitle styling without watermarks' },
    ],
    buyingIntentKeywords: ['CapCut alternative', 'best auto caption tool', 'lightweight video editor', 'faster video rendering', 'remove watermark editor'],
    commonPainPoints: [
      'Forced watermarks and sudden pro-tier paywalls on basic exports',
      'Slow timeline scrubbing on 4K H.265 footage',
      'Inaccurate auto-captions requiring line-by-line fixes',
    ],
    sampleReplyAngle: 'Suggest a proxy or keyboard-cut habit that halves edit time first, then note watermark-free export options.',
    faqs: buildNicheFaqs('Video Editing & Creator Tools', ['VideoEditing', 'NewTubers', 'editors'], 'CapCut alternative', 'paywalled basic video exports'),
  },
  {
    slug: 'analytics',
    name: 'Web & Product Analytics',
    headline: 'Find High-Intent Reddit Leads for Product Analytics',
    description:
      'Find founders and devs replacing GA4 with privacy-first, lightweight web and funnel analytics tools via high-intent Reddit threads.',
    defaultSearchQuery: 'simple privacy-friendly Google Analytics GA4 alternative',
    topSubreddits: [
      { name: 'webdev', subscribers: '2.4M+', selfPromoRule: 'Share script size & GDPR compliance details', bestPostingStyle: 'Sub-2KB script & cookieless architecture' },
      { name: 'SaaS', subscribers: '180k+', selfPromoRule: 'Show funnel & retention metric clarity', bestPostingStyle: 'Activation funnel tracking example' },
      { name: 'analytics', subscribers: '130k+', selfPromoRule: 'No generic pitches; attribution rigor required', bestPostingStyle: 'Event schema & UTM hygiene tips' },
      { name: 'selfhosted', subscribers: '510k+', selfPromoRule: 'Docker compose & resource specs valued', bestPostingStyle: 'Self-hosting RAM/CPU footprint' },
    ],
    buyingIntentKeywords: ['GA4 alternative', 'Plausible or PostHog alternative', 'cookie-free analytics', 'track conversion funnels', 'self-hosted web analytics'],
    commonPainPoints: [
      'GA4 interface too complex for quick daily traffic checks',
      'Annoying cookie consent banners hurting first-visit conversion',
      'Heavy analytics scripts slowing down landing page speed',
    ],
    sampleReplyAngle: 'Show how to track the 3 metrics that actually matter (referrers, signup conversion, activation) without cookies, and state script KB size upfront.',
    faqs: buildNicheFaqs('Web & Product Analytics', ['webdev', 'SaaS', 'selfhosted'], 'GA4 alternative', 'complex analytics dashboards'),
  },
  {
    slug: 'customer-support',
    name: 'Customer Support & Helpdesk',
    headline: 'Find High-Intent Reddit Leads for Customer Support Tools',
    description:
      'Catch SaaS and e-commerce teams looking for shared inboxes, help centers, and Intercom alternatives on Reddit.',
    defaultSearchQuery: 'affordable Intercom or Zendesk alternative shared inbox',
    topSubreddits: [
      { name: 'SaaS', subscribers: '180k+', selfPromoRule: 'Transparent per-agent vs usage pricing', bestPostingStyle: 'Ticket deflection & SLA metrics' },
      { name: 'ecommerce', subscribers: '510k+', selfPromoRule: 'Focus on order-lookup speed & WISMO tickets', bestPostingStyle: 'Shopify/Stripe sidebar integration' },
      { name: 'CustomerSuccess', subscribers: '45k+', selfPromoRule: 'Strategic CS workflow insights first', bestPostingStyle: 'Onboarding health & churn signals' },
      { name: 'smallbusiness', subscribers: '1.7M+', selfPromoRule: 'Zero bloat; easy Gmail forwarding setup', bestPostingStyle: 'Shared inbox setup in 5 minutes' },
    ],
    buyingIntentKeywords: ['Intercom alternative', 'Zendesk too expensive', 'best shared inbox for', 'lightweight helpdesk', 'knowledge base software'],
    commonPainPoints: [
      'Per-resolution AI fees inflating support bills unexpectedly',
      'Customers stuck in robotic chat loops unable to reach a human',
      'Scattered emails across personal Gmail inboxes',
    ],
    sampleReplyAngle: 'Share a clean tagging and macro setup that cuts repetitive WISMO/billing tickets by 30%, then compare flat-rate inbox pricing.',
    faqs: buildNicheFaqs('Customer Support & Helpdesk', ['SaaS', 'ecommerce', 'smallbusiness'], 'Intercom alternative', 'unpredictable per-resolution fees'),
  },
  {
    slug: 'project-management',
    name: 'Project Management & Productivity',
    headline: 'Find High-Intent Reddit Leads for Project Management',
    description:
      'Surface teams migrating off Jira, Asana, or Trello and searching for fast, keyboard-driven project trackers on Reddit.',
    defaultSearchQuery: 'fast Jira or Asana alternative for small product teams',
    topSubreddits: [
      { name: 'productivity', subscribers: '2.9M+', selfPromoRule: 'Habit & system clarity before tool links', bestPostingStyle: 'Weekly planning & triage workflow' },
      { name: 'projectmanagement', subscribers: '160k+', selfPromoRule: 'No tool shilling; realistic team constraints', bestPostingStyle: 'Dependency & sprint visibility tradeoffs' },
      { name: 'startups', subscribers: '1.5M+', selfPromoRule: 'Lean engineering/product sync focus', bestPostingStyle: 'Issue cycle time & GitHub sync' },
      { name: 'SaaS', subscribers: '180k+', selfPromoRule: 'Disclose builder status', bestPostingStyle: 'Speed & keyboard-first navigation' },
    ],
    buyingIntentKeywords: ['Jira alternative', 'Asana too slow', 'Linear alternative', 'best task manager for', 'manage client projects'],
    commonPainPoints: [
      'Teams spending more time updating tickets than shipping work',
      'Sluggish web apps with 4-second page loads',
      'Client portals requiring extra paid guest seats',
    ],
    sampleReplyAngle: 'Suggest pruning workflow statuses down to 4 states first, then mention fast keyboard shortcuts or free client-guest views.',
    faqs: buildNicheFaqs('Project Management & Productivity', ['productivity', 'projectmanagement', 'startups'], 'Jira alternative', 'slow bloated issue trackers'),
  },
  {
    slug: 'legal-tech',
    name: 'LegalTech & Compliance',
    headline: 'Find High-Intent Reddit Leads for LegalTech & Contracts',
    description:
      'Discover founders and ops managers asking for contract review, NDA templates, e-signature, and DocuSign alternatives on Reddit.',
    defaultSearchQuery: 'DocuSign alternative or contract management tool for startups',
    topSubreddits: [
      { name: 'smallbusiness', subscribers: '1.7M+', selfPromoRule: 'Include "not legal advice" clarity; no spam', bestPostingStyle: 'Audit trail & e-sign validity notes' },
      { name: 'startups', subscribers: '1.5M+', selfPromoRule: 'Practical founder contract ops focus', bestPostingStyle: 'MSA/DPA turnaround speed' },
      { name: 'freelance', subscribers: '420k+', selfPromoRule: 'Helpful scope/payment protection tips', bestPostingStyle: 'Simple milestone clause checklist' },
      { name: 'SaaS', subscribers: '180k+', selfPromoRule: 'Transparent per-envelope pricing', bestPostingStyle: 'API & CRM webhook integration' },
    ],
    buyingIntentKeywords: ['DocuSign alternative', 'cheaper e-signature', 'manage client contracts', 'GDPR privacy policy tool', 'redline contracts faster'],
    commonPainPoints: [
      'Strict envelope limits forcing expensive annual DocuSign upgrades',
      'Deals stalling in email threads over minor NDA edits',
      'Manually chasing renewal dates in spreadsheets',
    ],
    sampleReplyAngle: 'Remind them of ESIGN/eIDAS audit-trail requirements (timestamp, IP, consent hash), then share flat-rate signing options.',
    faqs: buildNicheFaqs('LegalTech & Compliance', ['smallbusiness', 'startups', 'freelance'], 'DocuSign alternative', 'restrictive e-signature envelope caps'),
  },
  {
    slug: 'open-source',
    name: 'Open-Source & Self-Hosted Software',
    headline: 'Find High-Intent Reddit Users for Open-Source Software',
    description:
      'Connect with homelab builders and engineering teams seeking Docker-ready, open-source alternatives to proprietary SaaS on Reddit.',
    defaultSearchQuery: 'open source self-hosted alternative Docker compose',
    topSubreddits: [
      { name: 'selfhosted', subscribers: '510k+', selfPromoRule: 'Disclose maintainer status; show license & Docker setup', bestPostingStyle: 'docker-compose.yml & resource usage' },
      { name: 'opensource', subscribers: '270k+', selfPromoRule: 'OSI license transparency mandatory', bestPostingStyle: 'Architecture & contribution guide' },
      { name: 'homelab', subscribers: '1.7M+', selfPromoRule: 'Hardware footprint & backup safety focus', bestPostingStyle: 'Low-RAM container & reverse proxy notes' },
      { name: 'linux', subscribers: '1.6M+', selfPromoRule: 'Zero proprietary lock-in', bestPostingStyle: 'Package availability & CLI control' },
    ],
    buyingIntentKeywords: ['self-hosted alternative to', 'open source alternative', 'Docker compose for', 'de-Google my', 'local-first app'],
    commonPainPoints: [
      'Projects labeled "open source" that paywall SSO or backups',
      'Missing ARM64 Docker images or undocumented env vars',
      'High idle RAM usage from heavy bundled runtimes',
    ],
    sampleReplyAngle: 'Lead with the exact license (MIT/AGPL), ARM64/x86 image size, and a clean 10-line Docker Compose snippet.',
    faqs: buildNicheFaqs('Open-Source & Self-Hosted Software', ['selfhosted', 'opensource', 'homelab'], 'self-hosted alternative to', 'paywalled SSO in open-core apps'),
  },
  {
    slug: 'micro-saas',
    name: 'Micro-SaaS Products',
    headline: 'Find High-Intent Reddit Leads for Micro-SaaS',
    description:
      'Reach indie founders and niche buyers actively looking for focused, single-purpose Micro-SaaS utilities on Reddit.',
    defaultSearchQuery: 'simple tool or micro-SaaS alternative without enterprise bloat',
    topSubreddits: [
      { name: 'microsaas', subscribers: '35k+', selfPromoRule: 'Share real user problem & metrics', bestPostingStyle: 'Niche focus & fast time-to-value' },
      { name: 'SideProject', subscribers: '290k+', selfPromoRule: 'Feedback & demo posts welcome', bestPostingStyle: 'Clean screenshot + clear 1-line pitch' },
      { name: 'IndieBiz', subscribers: '42k+', selfPromoRule: 'Practical unit economics focus', bestPostingStyle: 'Solo-founder reliability story' },
      { name: 'entrepreneur', subscribers: '3.6M+', selfPromoRule: 'Answer question directly without links first', bestPostingStyle: 'Tactical workflow fix' },
    ],
    buyingIntentKeywords: ['simple tool that just', 'alternative without bloat', 'one-time payment tool', 'lightweight software for', 'anyone built a tool'],
    commonPainPoints: [
      'Paying $99/mo for a suite when you only need 1 feature',
      'Waiting weeks for enterprise support on tiny bugs',
      'Complex onboarding wizards blocking immediate use',
    ],
    sampleReplyAngle: 'Show how your focused workflow solves their single job in under 60 seconds without requiring team seats or onboarding calls.',
    faqs: buildNicheFaqs('Micro-SaaS Products', ['microsaas', 'SideProject', 'entrepreneur'], 'simple tool that just', 'paying for unused suite features'),
  },
  {
    slug: 'wordpress-plugins',
    name: 'WordPress Plugins',
    headline: 'Find High-Intent Reddit Leads for WordPress Plugins',
    description:
      'Find WordPress site owners and agencies asking for fast, conflict-free caching, SEO, form, and WooCommerce plugins on Reddit.',
    defaultSearchQuery: 'WordPress plugin recommendation lightweight fast no bloat',
    topSubreddits: [
      { name: 'WordPress', subscribers: '250k+', selfPromoRule: 'Strict anti-spam; disclose plugin author status', bestPostingStyle: 'PHP 8.2+ compatibility & query impact' },
      { name: 'woocommerce', subscribers: '75k+', selfPromoRule: 'HPOS compatibility details valued', bestPostingStyle: 'Checkout speed & hook safety' },
      { name: 'webdev', subscribers: '2.4M+', selfPromoRule: 'Zero bloat; clean code standards', bestPostingStyle: 'Core Web Vitals & asset dequeuing' },
      { name: 'SEO', subscribers: '330k+', selfPromoRule: 'Schema & crawl cleanliness focus', bestPostingStyle: 'Clean XML sitemap & redirect logic' },
    ],
    buyingIntentKeywords: ['best WordPress plugin for', 'Elementor alternative', 'WordPress site slow plugin', 'WooCommerce plugin recommendation', 'lightweight form plugin'],
    commonPainPoints: [
      'Plugins injecting 15 CSS/JS files on every frontend page',
      'Aggressive wp-admin upsell banners cluttering client dashboards',
      'Fatal errors during WooCommerce HPOS or PHP 8 upgrades',
    ],
    sampleReplyAngle: 'Point out how to inspect slow queries or autoloaded options in wp_options first, then share zero-bloat plugin architecture details.',
    faqs: buildNicheFaqs('WordPress Plugins', ['WordPress', 'woocommerce', 'SEO'], 'best WordPress plugin for', 'frontend script bloat and admin upsells'),
  },
  {
    slug: 'notion-templates',
    name: 'Notion Templates & Systems',
    headline: 'Find High-Intent Reddit Buyers for Notion Systems',
    description:
      'Spot founders, students, and operators asking for Notion CRM, habit, finance, and second-brain templates on Reddit.',
    defaultSearchQuery: 'Notion template recommendation for CRM or project tracking',
    topSubreddits: [
      { name: 'Notion', subscribers: '420k+', selfPromoRule: 'Paid templates restricted to self-promo threads', bestPostingStyle: 'Database relations & formula walkthrough' },
      { name: 'productivity', subscribers: '2.9M+', selfPromoRule: 'Explain system logic before sharing template', bestPostingStyle: 'Weekly review & inbox-zero structure' },
      { name: 'freelance', subscribers: '420k+', selfPromoRule: 'Focus on client portal & invoice tracking', bestPostingStyle: 'Client dashboard layout tips' },
      { name: 'ObsidianMD', subscribers: '180k+', selfPromoRule: 'Respect local markdown workflows', bestPostingStyle: 'Cross-linking & retrieval structure' },
    ],
    buyingIntentKeywords: ['Notion template for', 'how do you organize in Notion', 'Notion CRM setup', 'best Notion dashboard', 'Notion vs Obsidian for'],
    commonPainPoints: [
      'Over-engineered aesthetic templates that take too long to maintain',
      'Slow database views once tasks exceed 1,000 rows',
      'Broken linked views when duplicating complex setups',
    ],
    sampleReplyAngle: 'Share the exact 2-database relation (Projects -> Tasks) they can build in 5 minutes themselves, then link a clean starter.',
    faqs: buildNicheFaqs('Notion Templates & Systems', ['Notion', 'productivity', 'freelance'], 'Notion template for', 'over-engineered slow databases'),
  },
  {
    slug: 'api-products',
    name: 'APIs & Infrastructure',
    headline: 'Find High-Intent Reddit Leads for APIs & Infrastructure',
    description:
      'Find engineers evaluating scraping, PDF generation, email, auth, and webhook APIs on Reddit with technical, latency-backed replies.',
    defaultSearchQuery: 'reliable API recommendation for PDF scraping or webhooks',
    topSubreddits: [
      { name: 'webdev', subscribers: '2.4M+', selfPromoRule: 'Code-first answers; disclose affiliation', bestPostingStyle: 'cURL example, p95 latency & rate limits' },
      { name: 'node', subscribers: '240k+', selfPromoRule: 'TypeScript SDK & error handling clarity', bestPostingStyle: 'Minimal npm/fetch example' },
      { name: 'Python', subscribers: '1.3M+', selfPromoRule: 'Practical library/API tradeoffs', bestPostingStyle: 'Async support & retry pattern' },
      { name: 'SaaS', subscribers: '180k+', selfPromoRule: 'Predictable usage-based pricing', bestPostingStyle: 'Cost per 10k API calls breakdown' },
    ],
    buyingIntentKeywords: ['best API for', 'alternative to Puppeteer', 'reliable webhook service', 'PDF generation API', 'cheaper API than'],
    commonPainPoints: [
      'Headless browser lambdas timing out or eating memory in production',
      'Undocumented rate limits causing 429 cascades under load',
      'Confusing tiered API pricing with surprise overage bills',
    ],
    sampleReplyAngle: 'Explain why self-hosting headless Chrome fails at concurrency, share an exponential-backoff tip, and quote exact cost per 1k calls.',
    faqs: buildNicheFaqs('APIs & Infrastructure', ['webdev', 'node', 'SaaS'], 'best API for', 'headless browser timeouts and rate limits'),
  },
];

export const NICHE_MAP = new Map<string, NicheProfile>(
  NICHES.map((niche) => [niche.slug, niche])
);
