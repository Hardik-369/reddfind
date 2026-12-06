import crypto from 'node:crypto';
import type express from 'express';

const RUNTIME_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
export const ADMIN_COOKIE_NAME = 'reddfind_admin_session';
export const ADMIN_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const DEFAULT_ADMIN_EMAIL = 'hardikjk3132006@gmail.com';
// Salted one-way scrypt hash used as pre-configured backend verifier when ADMIN_SECRET env var is unset
export const DEFAULT_ADMIN_PASSWORD_HASH =
  'scrypt:9796fe53855b7763e26aeb8eb8b336e6:036e99a31618c30a7ec9eba6922388416847bc384a1b98cc13c5ce298e1e87cdc4a7cd9ceded15ce71ba8500429abf1b08abdc57a49ae544600669f012327a9a';

export function getAdminEmail(): string {
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (envEmail && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(envEmail)) {
    return envEmail;
  }
  return DEFAULT_ADMIN_EMAIL;
}

function getSessionSecret(): string {
  const sessionSecret = process.env.SESSION_SECRET?.trim();
  if (sessionSecret && sessionSecret.length >= 16) {
    return sessionSecret;
  }
  const adminSecret = process.env.ADMIN_SECRET?.trim();
  if (adminSecret && !adminSecret.startsWith('MY_') && adminSecret.length >= 6) {
    return crypto
      .createHash('sha256')
      .update(`reddfind-session-v2:${adminSecret}:${getAdminEmail()}`)
      .digest('hex');
  }
  return RUNTIME_SESSION_SECRET;
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function validateStrongPassword(password: string): string | null {
  if (password.length < 10 || password.length > 128) {
    return 'Password must be between 10 and 128 characters.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must include at least one uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must include at least one lowercase letter.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must include at least one number.';
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Password must include at least one special character (e.g. @, #, !).';
  }
  return null;
}

export function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const mappedIpv4 = lower.startsWith('::ffff:') ? lower.slice(7) : lower;
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.startsWith('fe80:') ||
    lower.startsWith('fc') ||
    lower.startsWith('fd')
  ) {
    return true;
  }
  if (/^127\./.test(mappedIpv4)) return true;
  if (/^10\./.test(mappedIpv4)) return true;
  if (/^192\.168\./.test(mappedIpv4)) return true;
  if (/^169\.254\./.test(mappedIpv4)) return true;
  if (/^0\./.test(mappedIpv4)) return true;
  const match172 = mappedIpv4.match(/^172\.(\d+)\./);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) return true;
  }
  return false;
}

export function sanitizePlainText(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed.length > 160) return null;
  if (/[\s\u0000-\u001F\u007F<>]/.test(trimmed)) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) return null;
  return trimmed;
}

export function sanitizeDateString(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return '';
  return trimmed;
}

export function sanitizeExternalUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 300) return null;
  if (/[\s\u0000-\u001F\u007F]/.test(trimmed)) return null;
  if (trimmed.startsWith('//')) return null;

  // Reject any explicit scheme other than https:// (e.g. javascript:, data:, vbscript:, http:, file:)
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/i.test(trimmed) && !/^https:\/\//i.test(trimmed)) {
    return null;
  }

  let candidate: string;
  if (/^https:\/\//i.test(trimmed)) {
    candidate = `https://${trimmed.slice(8)}`;
  } else if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:[/?#].*)?$/.test(trimmed)) {
    candidate = `https://${trimmed}`;
  } else {
    return null;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (!parsed.hostname || !parsed.hostname.includes('.') || parsed.hostname.startsWith('.') || parsed.hostname.endsWith('.')) {
      return null;
    }
    if (isPrivateOrLoopbackHost(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractStartupUrlFromMessage(message: unknown): string {
  if (typeof message !== 'string' || !message.trim()) return '';
  const matches = message.match(
    /[a-zA-Z][a-zA-Z0-9+.-]*:[^\s<>"')]+|(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(?:\/[^\s<>"')]*)?/g
  );
  if (!matches) return '';

  for (const token of matches) {
    const cleaned = token.replace(/[.,!?;:]+$/, '');
    const safe = sanitizeExternalUrl(cleaned);
    if (!safe) continue;
    try {
      const host = new URL(safe).hostname.toLowerCase();
      if (host === 'ko-fi.com' || host.endsWith('.ko-fi.com')) continue;
      return safe;
    } catch {
      continue;
    }
  }
  return '';
}

export function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPasscodeHash(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  try {
    const derived = crypto.scryptSync(passcode, salt, 64);
    const expected = Buffer.from(hexDigest, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function createAdminSessionToken(email = getAdminEmail()): {
  token: string;
  expiresAtMs: number;
} {
  const expiresAtMs = Date.now() + ADMIN_SESSION_TTL_MS;
  const nonce = crypto.randomBytes(16).toString('hex');
  const normalizedEmail = email.trim().toLowerCase();
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', email: normalizedEmail, exp: expiresAtMs, nonce })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return {
    token: `${payload}.${sig}`,
    expiresAtMs,
  };
}

export function verifySignedToken(token: unknown, expectedEmail = getAdminEmail()): boolean {
  if (typeof token !== 'string') return false;
  const trimmed = token.trim();
  const dotIdx = trimmed.indexOf('.');
  if (dotIdx <= 0) return false;

  const payload = trimmed.slice(0, dotIdx);
  const sig = trimmed.slice(dotIdx + 1);
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  if (!timingSafeStringEqual(sig, expectedSig)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      email?: string;
      exp?: number;
    };
    return (
      parsed.role === 'admin' &&
      typeof parsed.email === 'string' &&
      timingSafeStringEqual(parsed.email.toLowerCase(), expectedEmail.toLowerCase()) &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export function parseCookieHeader(cookieHeader: unknown): Record<string, string> {
  if (typeof cookieHeader !== 'string' || !cookieHeader.trim()) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export function verifyAdminRequestCookie(
  cookieHeader: unknown,
  expectedEmail = getAdminEmail()
): boolean {
  const cookies = parseCookieHeader(cookieHeader);
  const cookieToken = cookies[ADMIN_COOKIE_NAME];
  return verifySignedToken(cookieToken, expectedEmail);
}

export function buildAdminSessionCookieHeader(
  token: string,
  options: { secure: boolean; maxAgeSec?: number }
): string {
  const maxAge = options.maxAgeSec ?? Math.floor(ADMIN_SESSION_TTL_MS / 1000);
  const parts = [
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    'HttpOnly',
  ];
  if (options.secure) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

export function verifyAdminCsrf(req: express.Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const requestedWith = req.get('x-requested-with');
  if (requestedWith && requestedWith.trim() === 'ReddFind-Admin') {
    return true;
  }
  const origin = req.get('origin');
  const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
  const host = (forwardedHost || req.get('host') || '').trim().toLowerCase();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (timingSafeStringEqual(originHost, host)) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

// Brute-force lockout for admin sign-in (max 5 failed attempts per 15-minute window per IP)
const loginAttemptWindows = new Map<string, { windowStartMs: number; failures: number; lockedUntilMs: number }>();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;
const MAX_LOGIN_FAILURES = 5;

function ipLockKey(clientIp: string): string {
  return crypto.createHash('sha256').update(`admin-login:${clientIp}`).digest('hex').slice(0, 24);
}

export function checkAdminLoginRateLimit(clientIp: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const key = ipLockKey(clientIp);
  const entry = loginAttemptWindows.get(key);
  if (!entry) return { allowed: true, retryAfterSec: 0 };

  if (entry.lockedUntilMs > now) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.lockedUntilMs - now) / 1000)),
    };
  }
  if (now - entry.windowStartMs > LOGIN_WINDOW_MS) {
    loginAttemptWindows.delete(key);
    return { allowed: true, retryAfterSec: 0 };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordAdminLoginFailure(clientIp: string): { locked: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (loginAttemptWindows.size > 1000) {
    for (const [k, v] of loginAttemptWindows.entries()) {
      if (now - v.windowStartMs > LOGIN_WINDOW_MS && v.lockedUntilMs <= now) {
        loginAttemptWindows.delete(k);
      }
    }
  }
  const key = ipLockKey(clientIp);
  const existing = loginAttemptWindows.get(key);
  if (!existing || now - existing.windowStartMs > LOGIN_WINDOW_MS) {
    loginAttemptWindows.set(key, { windowStartMs: now, failures: 1, lockedUntilMs: 0 });
    return { locked: false, retryAfterSec: 0 };
  }
  existing.failures += 1;
  if (existing.failures >= MAX_LOGIN_FAILURES) {
    existing.lockedUntilMs = now + LOGIN_LOCKOUT_MS;
    return { locked: true, retryAfterSec: Math.ceil(LOGIN_LOCKOUT_MS / 1000) };
  }
  return { locked: false, retryAfterSec: 0 };
}

export function clearAdminLoginFailures(clientIp: string): void {
  loginAttemptWindows.delete(ipLockKey(clientIp));
}

export function isValidRecordId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id);
}

const trackWindows = new Map<string, { windowStartMs: number; count: number }>();
const TRACK_WINDOW_MS = 60 * 1000;
const TRACK_MAX_PER_WINDOW = 45;

export function checkTrackRateLimit(clientIp: string): boolean {
  const now = Date.now();
  if (trackWindows.size > 2000) {
    for (const [key, entry] of trackWindows.entries()) {
      if (now - entry.windowStartMs > TRACK_WINDOW_MS) {
        trackWindows.delete(key);
      }
    }
  }

  const keyHash = crypto.createHash('sha256').update(clientIp).digest('hex').slice(0, 24);
  const existing = trackWindows.get(keyHash);
  if (!existing || now - existing.windowStartMs >= TRACK_WINDOW_MS) {
    trackWindows.set(keyHash, { windowStartMs: now, count: 1 });
    return true;
  }
  if (existing.count >= TRACK_MAX_PER_WINDOW) {
    return false;
  }
  existing.count += 1;
  return true;
}
