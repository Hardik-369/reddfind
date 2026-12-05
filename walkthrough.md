# Security Summary

**Reviewed Files**: 20
**Issues Resolved**: 5

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Weak URL Protocol Check | `server/security.ts` | 48 | `sanitizeExternalUrl` allowed unencrypted `http://` links, embedded credentials (`user:pass@`), and lacked an explicit pre-parse block for non-HTTPS schemes (`javascript:`, `data:`). | Medium | Fixed | Restricted `sanitizeExternalUrl` to strict `https://` URLs only, blocked explicit non-HTTPS schemes, blocked `//` protocol-relative URLs, rejected embedded credentials, and expanded private IPv4/IPv6 host checks. |
| Client Link Protocol Filtering | `src/components/SponsorSpots.tsx`, `src/components/KofiSuite.tsx`, `src/components/OpportunityCard.tsx`, `src/App.tsx`, `src/components/AdminPanel.tsx` | 29–105 | Client components rendered `sponsor.url`, `supporter.url`, `dmUrl`, `kofiUrl`, and Reddit permalinks into `<a href>` with either no client check or an `http:` fallback. | High | Fixed | Added `src/lib/url.ts` (`toSafeHttpsUrl`) enforcing strict `https://` protocol validation on all outbound links and Admin form submissions before rendering or submitting. |
| External Feed & AI Text Normalization | `server/reddit.ts`, `server/dualAi.ts`, `server.ts` | 131–387 | Reddit JSON/RSS posts, grounded URIs, AI outputs, and admin/webhook strings lacked uniform tag-stripping, control-character removal, and strict `https://` permalink enforcement. | Medium | Fixed | Added `sanitizeRedditText`, `sanitizeRedditPermalink`, and `sanitizePlainText` across Reddit ingestion, Groq/Gemini analysis, Ko-fi webhook parsing, and admin endpoints. |
| Header Host & Security Headers | `server.ts` | 83–91, 555–560 | `resolveBaseUrl` accepted unvalidated `x-forwarded-host` / `x-forwarded-proto` strings, and responses lacked `X-Content-Type-Options` and `Referrer-Policy` headers. | Low | Fixed | Validated forwarded protocol (`http`/`https`) and hostname syntax in `resolveBaseUrl`, disabled `X-Powered-By`, and added `nosniff`, `Referrer-Policy`, and `Permissions-Policy` headers. |
| Transitive Package Advisory | `package.json` | 20 | `bun audit` flagged 2 advisories (1 high, 1 low) in transitive `@grpc/grpc-js@1.9.16` pulled by `firebase@13.4.0`. | Low | Needs Follow-Up | Verified `firebase@13.4.0` is already the latest release; the browser Firestore client does not run a gRPC server, and upgrading `firebase` once upstream updates `@grpc/grpc-js` will clear the advisory. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Firestore Access Rules | `firestore.rules` | Enforces global default-deny (`allow read, write: if false`), public read-only access with blocked client writes for `sponsors`, `supporters`, and `cachedSearches`, and full client lockouts (`allow read, write: if false`) for `rateLimits`, `kofiEvents`, and `leads`. |
| API Keys & Secrets | `.env.example`, `server/dualAi.ts`, `server.ts` | `GEMINI_API_KEY`, `GROQ_API_KEY`, `RATE_LIMIT_SALT`, `ADMIN_SECRET`, and `KOFI_VERIFICATION_TOKEN` are accessed exclusively on the Express backend and never bundled into client assets. |
| HTML & JSON-LD Output | `server.ts`, React components | All UI components render text via React text bindings with zero `dangerouslySetInnerHTML`, `innerHTML`, or `document.write`; server-side SEO tags use `escapeHtml` and escape `<` as `\u003c` inside JSON-LD. |
| Admin Authentication | `server.ts`, `server/security.ts`, `src/components/AdminPanel.tsx` | Verifies `ADMIN_SECRET` (constant-time SHA-256 comparison) or one-time `scrypt`-hashed bootstrap passcode and issues HMAC-SHA256 Bearer tokens stored only in React memory. |
| Webhook Verification & Idempotency | `server.ts`, `server/store.ts` | Validates `verification_token` in constant time against `KOFI_VERIFICATION_TOKEN` and deduplicates deliveries via `kofiEvents/{messageId}`. |
| Daily Rate Limiting | `server.ts`, `server/store.ts` | Hashes client IP, UTC date, and `RATE_LIMIT_SALT` with SHA-256 and enforces 2 runs/day inside a serialized transaction (`consumeDailyRunTransaction`). |

## PoC Verification

### 1. Unsafe Protocol Injection in Sponsor / Supporter URLs
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe URL Scheme (`javascript:` / `data:` / `http://`) in Link Sink |
| Impact | High |
| Affected File | `server/security.ts:48` and `src/components/SponsorSpots.tsx:92` |
| Test Scenario | `javascript:alert(document.domain)` or `data:text/html,<script>alert(1)</script>` or `http://example.com` submitted as a sponsor or supporter URL. |

#### How It Was Fixed
Both the backend validator (`sanitizeExternalUrl`) and the new client-side guard (`toSafeHttpsUrl` in `src/lib/url.ts`) now explicitly reject any scheme other than `https://`, protocol-relative `//` URLs, whitespace/control characters, and embedded credentials before storage or `<a href>` rendering.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Payload `"javascript:alert(1.com)"` or `"data:text/html,<script>alert(1)</script>"` is submitted to `POST /api/admin/sponsors` or received via Ko-fi message extraction (`server.ts:378`, `server/security.ts:86`). | Enters `sanitizeExternalUrl` |
| 2 | `server/security.ts:62` checks `/^[a-zA-Z][a-zA-Z0-9+.-]*:/i` and detects a scheme not starting with `https://`; any `http://` link also fails `parsed.protocol !== 'https:'` at line 76. | Returns `null` (`HTTP 400 INVALID_URL` on admin routes) |
| 3 | Even if an invalid URL existed in client props, `toSafeHttpsUrl` (`src/lib/url.ts:7`) runs on `SponsorSpots.tsx:90`, `KofiSuite.tsx:163`, and `OpportunityCard.tsx:60` and falls back to non-link rendering or `https://www.reddit.com`. | **Handled Safely** |

#### Conclusion
**Fix Verified** — Non-HTTPS schemes (`javascript:`, `data:`, `vbscript:`, `http://`) are rejected on both server validation and client rendering, preventing script execution or insecure link downgrades.

### 2. HTML/Script Markup in External Reddit Feeds and AI Outputs
#### Summary
| Field | Value |
|---|---|
| Issue Type | Untrusted Third-Party Feed & AI Output Handling |
| Impact | Medium |
| Affected File | `server/reddit.ts:131` and `server/dualAi.ts:87` |
| Test Scenario | Reddit RSS/JSON title containing `&lt;img src=x onerror=alert(1)&gt;` or grounded `http://` permalink arriving in `/api/find-threads`. |

#### How It Was Fixed
`sanitizeRedditText` strips HTML tags before and after entity decoding and removes ASCII control characters; `sanitizeRedditPermalink` enforces `https://` on `reddit.com` domains; `sanitizePlainText` cleans Groq/Gemini outputs; and React renders all fields via escaped text bindings.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Malformed Reddit entry with HTML markup and `http://www.reddit.com/r/SaaS/comments/abc` enters `normalizeRedditPost` (`server/reddit.ts:166`) or RSS parser (`server/reddit.ts:254`). | Enters feed normalizer |
| 2 | `sanitizeRedditPermalink` (`server/reddit.ts:144`) upgrades/enforces `https:` and verifies `.reddit.com` hostname; `sanitizeRedditText` (`server/reddit.ts:131`) strips `<[^>]*>` and control chars; `sanitizePlainText` cleans AI outputs (`server/dualAi.ts:90`). | Sanitized text and strict HTTPS URL stored |
| 3 | UI renders `thread.title`, `thread.selftext`, and `thread.replyDraft` as React text nodes (`OpportunityCard.tsx:100-160`) and `toSafeHttpsUrl(thread.permalink, 'https://www.reddit.com')` for links. | **Handled Safely** |

#### Conclusion
**Fix Verified** — Untrusted Reddit and AI text cannot inject executable HTML or unsafe link protocols into the browser DOM.
