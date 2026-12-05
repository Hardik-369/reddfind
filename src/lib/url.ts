export function toSafeHttpsUrl(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 300) return fallback;
  if (/[\s\u0000-\u001F\u007F]/.test(trimmed)) return fallback;
  if (trimmed.startsWith('//')) return fallback;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/i.test(trimmed) && !/^https:\/\//i.test(trimmed)) {
    return fallback;
  }

  let candidate: string;
  if (/^https:\/\//i.test(trimmed)) {
    candidate = `https://${trimmed.slice(8)}`;
  } else if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:[/?#].*)?$/.test(trimmed)) {
    candidate = `https://${trimmed}`;
  } else {
    return fallback;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return fallback;
    if (parsed.username || parsed.password) return fallback;
    if (!parsed.hostname || !parsed.hostname.includes('.') || parsed.hostname.startsWith('.') || parsed.hostname.endsWith('.')) {
      return fallback;
    }
    return parsed.toString();
  } catch {
    return fallback;
  }
}
