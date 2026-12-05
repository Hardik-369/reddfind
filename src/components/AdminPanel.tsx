import {
  ArrowLeft,
  BarChart3,
  Check,
  Copy,
  Database,
  Download,
  Edit2,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Megaphone,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GROQ_MODEL,
  FREE_GEMINI_MODELS,
  FREE_GROQ_MODELS,
  type FreeGeminiModelId,
  type FreeGroqModelId,
} from '../lib/aiModels.ts';
import { toSafeHttpsUrl } from '../lib/url.ts';
import { MascotMark } from './MascotMark.tsx';
import type {
  AdminAuthStatus,
  AnalyticsSummary,
  CachedSearchSummary,
  CustomNicheRecord,
  KofiEventRecord,
  LeadRecord,
  LeadStatus,
  SiteConfig,
  SponsorSpot,
  SubscriberRecord,
  SupporterEntry,
} from '../types.ts';

interface AdminPanelProps {
  onBackHome: () => void;
  onPublicDataChanged: () => void;
}

type AdminTab = 'analytics' | 'sponsors' | 'settings' | 'leads' | 'cache';

interface AdminOverviewPayload {
  sponsors: SponsorSpot[];
  supporters: SupporterEntry[];
  kofiEvents: KofiEventRecord[];
  analytics?: AnalyticsSummary;
  siteConfig: SiteConfig;
  leads: LeadRecord[];
  subscribers: SubscriberRecord[];
  cachedSearches: CachedSearchSummary[];
  customNiches: CustomNicheRecord[];
}

function escapeCsvCell(value: string): string {
  const safeVal = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safeVal.replace(/"/g, '""')}"`;
}

function adminFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'ReddFind-Admin');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, {
    ...init,
    credentials: 'same-origin',
    headers,
  });
}

export function AdminPanel({ onBackHome, onPublicDataChanged }: AdminPanelProps) {
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Change password state (in Site Settings tab)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [loadingData, setLoadingData] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ text: string; error?: boolean } | null>(null);

  // Overview state
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const [sponsors, setSponsors] = useState<SponsorSpot[]>([]);
  const [supporters, setSupporters] = useState<SupporterEntry[]>([]);
  const [kofiEvents, setKofiEvents] = useState<KofiEventRecord[]>([]);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberRecord[]>([]);
  const [cachedSearches, setCachedSearches] = useState<CachedSearchSummary[]>([]);
  const [customNiches, setCustomNiches] = useState<CustomNicheRecord[]>([]);

  // Site Settings form state
  const [heroHeadline, setHeroHeadline] = useState('');
  const [heroSubtitle, setHeroSubtitle] = useState('');
  const [announcementEnabled, setAnnouncementEnabled] = useState(false);
  const [announcementText, setAnnouncementText] = useState('');
  const [dailyRunLimit, setDailyRunLimit] = useState(2);
  const [primaryAiEngine, setPrimaryAiEngine] = useState<'groq' | 'gemini'>('groq');
  const [groqModel, setGroqModel] = useState<FreeGroqModelId>(DEFAULT_GROQ_MODEL);
  const [geminiModel, setGeminiModel] = useState<FreeGeminiModelId>(DEFAULT_GEMINI_MODEL);
  const [dmUrl, setDmUrl] = useState('');
  const [kofiUrl, setKofiUrl] = useState('');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Add Sponsor form
  const [brandName, setBrandName] = useState('');
  const [tagline, setTagline] = useState('');
  const [sponsorUrl, setSponsorUrl] = useState('');
  const [sponsorBadge, setSponsorBadge] = useState('Featured');
  const [sponsorExpiresAt, setSponsorExpiresAt] = useState('');
  const [sponsorActive, setSponsorActive] = useState(true);

  // Edit Sponsor state
  const [editingSponsorId, setEditingSponsorId] = useState<string | null>(null);
  const [editBrandName, setEditBrandName] = useState('');
  const [editTagline, setEditTagline] = useState('');
  const [editSponsorUrl, setEditSponsorUrl] = useState('');
  const [editSponsorBadge, setEditSponsorBadge] = useState('Featured');
  const [editSponsorExpiresAt, setEditSponsorExpiresAt] = useState('');

  // Add Supporter form
  const [supporterName, setSupporterName] = useState('');
  const [supporterUrl, setSupporterUrl] = useState('');
  const [supporterAmount, setSupporterAmount] = useState('$5 USD');
  const [supporterTier, setSupporterTier] = useState('Donation');
  const [supporterMessage, setSupporterMessage] = useState('');

  // Edit Supporter state
  const [editingSupporterId, setEditingSupporterId] = useState<string | null>(null);
  const [editSupporterName, setEditSupporterName] = useState('');
  const [editSupporterUrl, setEditSupporterUrl] = useState('');
  const [editSupporterAmount, setEditSupporterAmount] = useState('');
  const [editSupporterTier, setEditSupporterTier] = useState('');
  const [editSupporterMessage, setEditSupporterMessage] = useState('');

  // Add Lead & Subscriber forms
  const [leadName, setLeadName] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadWebsite, setLeadWebsite] = useState('');
  const [leadNotes, setLeadNotes] = useState('');
  const [newSubEmail, setNewSubEmail] = useState('');

  // Custom Niche form
  const [nicheSlug, setNicheSlug] = useState('');
  const [nicheName, setNicheName] = useState('');
  const [nicheHeadline, setNicheHeadline] = useState('');
  const [nicheDescription, setNicheDescription] = useState('');
  const [nicheQuery, setNicheQuery] = useState('');
  const [nicheSubreddits, setNicheSubreddits] = useState('');
  const [nicheKeywords, setNicheKeywords] = useState('');
  const [nichePainPoints, setNichePainPoints] = useState('');
  const [nicheReplyAngle, setNicheReplyAngle] = useState('');

  const syncSettingsForm = useCallback((cfg: SiteConfig) => {
    setHeroHeadline(cfg.heroHeadline);
    setHeroSubtitle(cfg.heroSubtitle);
    setAnnouncementEnabled(cfg.announcementEnabled);
    setAnnouncementText(cfg.announcementText);
    setDailyRunLimit(cfg.dailyRunLimit);
    setPrimaryAiEngine(cfg.primaryAiEngine);
    setGroqModel(cfg.groqModel || DEFAULT_GROQ_MODEL);
    setGeminiModel(cfg.geminiModel || DEFAULT_GEMINI_MODEL);
    setDmUrl(cfg.dmUrl);
    setKofiUrl(cfg.kofiUrl);
    setMaintenanceMode(cfg.maintenanceMode);
  }, []);

  const loadOverview = useCallback(async () => {
    setLoadingData(true);
    try {
      const res = await adminFetch('/api/admin/overview');
      if (res.status === 401) {
        setAuthStatus((prev) => (prev ? { ...prev, authenticated: false } : prev));
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as AdminOverviewPayload;
        setSponsors(data.sponsors);
        setSupporters(data.supporters);
        setKofiEvents(data.kofiEvents);
        setAnalytics(data.analytics ?? null);
        setLeads(data.leads ?? []);
        setSubscribers(data.subscribers ?? []);
        setCachedSearches(data.cachedSearches ?? []);
        setCustomNiches(data.customNiches ?? []);
        if (data.siteConfig) {
          syncSettingsForm(data.siteConfig);
        }
      }
    } finally {
      setLoadingData(false);
    }
  }, [syncSettingsForm]);

  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await adminFetch('/api/admin/auth');
      if (!res.ok) {
        setAuthError(`Unable to check admin status (HTTP ${res.status}).`);
        return;
      }
      const rawText = await res.text();
      const data = JSON.parse(rawText) as AdminAuthStatus;
      setAuthStatus(data);
      if (data.authenticated) {
        await loadOverview();
      }
    } catch {
      setAuthError('Unable to check admin authentication status.');
    }
  }, [loadOverview]);

  useEffect(() => {
    void fetchAuthStatus();
  }, [fetchAuthStatus]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const isSetup = Boolean(authStatus && !authStatus.configuredViaEnv && !authStatus.claimed);
    if (isSetup && password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }

    setAuthBusy(true);
    try {
      const res = await adminFetch('/api/admin/auth', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
          ...(isSetup ? { confirmPassword } : {}),
        }),
      });
      const rawText = await res.text();
      let data: { message?: string } = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as { message?: string };
        } catch {
          data = {};
        }
      }
      if (!res.ok) {
        setAuthError(
          data.message || `Authentication request failed (HTTP ${res.status}).`
        );
        return;
      }
      setPassword('');
      setConfirmPassword('');
      await fetchAuthStatus();
    } catch {
      setAuthError('Network error during authentication.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setActionMsg(null);
    if (newPassword !== confirmNewPassword) {
      setActionMsg({ text: 'New passwords do not match.', error: true });
      return;
    }
    setChangingPassword(true);
    try {
      const res = await adminFetch('/api/admin/auth/password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword: confirmNewPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMsg({ text: data.message || 'Failed to update password.', error: true });
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setActionMsg({ text: 'Admin password rotated and active session refreshed.' });
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLogout = async () => {
    await adminFetch('/api/admin/auth', { method: 'DELETE' });
    setAuthStatus((prev) => (prev ? { ...prev, authenticated: false } : prev));
    setActionMsg(null);
  };

  const handleCopyStatsSummary = async () => {
    if (!analytics) return;
    const summaryText = [
      `ReddFind Sponsor Proof Summary (UTC ${analytics.today.dateUtc})`,
      `Last 7 Days: ${analytics.last7DaysTotals.searches} searches · ${analytics.last7DaysTotals.sponsor_click} sponsor clicks · ${analytics.last7DaysTotals.copy_reply} AI reply copies`,
      `All-Time Totals: ${analytics.totals.searches} searches · ${analytics.totals.sponsor_click} sponsor clicks · ${analytics.totals.dm_claim_click} DM claim clicks`,
      `Today: ${analytics.today.searches} searches · ${analytics.today.sponsor_click} sponsor clicks`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      setActionMsg({ text: 'Clipboard permission denied by browser.', error: true });
    }
  };

  // --- Sponsors CRUD ---
  const handleAddSponsor = async (e: FormEvent) => {
    e.preventDefault();
    setActionMsg(null);
    const safeUrl = toSafeHttpsUrl(sponsorUrl);
    if (!safeUrl) {
      setActionMsg({
        text: 'Sponsor URL must be a valid https:// URL (javascript:, data:, and http:// are blocked).',
        error: true,
      });
      return;
    }
    const res = await adminFetch('/api/admin/sponsors', {
      method: 'POST',
      body: JSON.stringify({
        brandName,
        tagline,
        url: safeUrl,
        badge: sponsorBadge || 'Featured',
        expiresAt: sponsorExpiresAt.trim(),
        active: sponsorActive,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg({ text: data.message || 'Failed to add sponsor.', error: true });
      return;
    }
    setBrandName('');
    setTagline('');
    setSponsorUrl('');
    setSponsorBadge('Featured');
    setSponsorExpiresAt('');
    setSponsorActive(true);
    setActionMsg({ text: 'Sponsor spot saved.' });
    await loadOverview();
    onPublicDataChanged();
  };

  const handleToggleSponsor = async (sponsor: SponsorSpot) => {
    const res = await adminFetch(`/api/admin/sponsors/${sponsor.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: !sponsor.active }),
    });
    if (res.ok) {
      await loadOverview();
      onPublicDataChanged();
    }
  };

  const handleSaveSponsorEdit = async (id: string) => {
    setActionMsg(null);
    const safeUrl = toSafeHttpsUrl(editSponsorUrl);
    if (!safeUrl) {
      setActionMsg({ text: 'Sponsor URL must be a valid https:// URL.', error: true });
      return;
    }
    const res = await adminFetch(`/api/admin/sponsors/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        brandName: editBrandName,
        tagline: editTagline,
        url: safeUrl,
        badge: editSponsorBadge || 'Featured',
        expiresAt: editSponsorExpiresAt.trim(),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg({ text: data.message || 'Failed to update sponsor.', error: true });
      return;
    }
    setEditingSponsorId(null);
    setActionMsg({ text: 'Sponsor spot updated.' });
    await loadOverview();
    onPublicDataChanged();
  };

  const handleDeleteSponsor = async (id: string) => {
    const res = await adminFetch(`/api/admin/sponsors/${id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await loadOverview();
      onPublicDataChanged();
    }
  };

  // --- Supporters CRUD ---
  const handleAddSupporter = async (e: FormEvent) => {
    e.preventDefault();
    setActionMsg(null);
    const trimmedUrl = supporterUrl.trim();
    const safeUrl = trimmedUrl ? toSafeHttpsUrl(trimmedUrl) : '';
    if (trimmedUrl && !safeUrl) {
      setActionMsg({ text: 'Supporter URL must be a valid https:// URL or left blank.', error: true });
      return;
    }
    const res = await adminFetch('/api/admin/supporters', {
      method: 'POST',
      body: JSON.stringify({
        name: supporterName,
        url: safeUrl,
        amount: supporterAmount,
        tier: supporterTier,
        message: supporterMessage,
        active: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg({ text: data.message || 'Failed to add supporter.', error: true });
      return;
    }
    setSupporterName('');
    setSupporterUrl('');
    setSupporterAmount('$5 USD');
    setSupporterMessage('');
    setActionMsg({ text: 'Supporter added.' });
    await loadOverview();
    onPublicDataChanged();
  };

  const handleToggleSupporter = async (supporter: SupporterEntry) => {
    const res = await adminFetch(`/api/admin/supporters/${supporter.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: !supporter.active }),
    });
    if (res.ok) {
      await loadOverview();
      onPublicDataChanged();
    }
  };

  const handleSaveSupporterEdit = async (id: string) => {
    setActionMsg(null);
    const trimmedUrl = editSupporterUrl.trim();
    const safeUrl = trimmedUrl ? toSafeHttpsUrl(trimmedUrl) : '';
    if (trimmedUrl && !safeUrl) {
      setActionMsg({ text: 'Supporter URL must be a valid https:// URL or left blank.', error: true });
      return;
    }
    const res = await adminFetch(`/api/admin/supporters/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: editSupporterName,
        url: safeUrl,
        amount: editSupporterAmount,
        tier: editSupporterTier,
        message: editSupporterMessage,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg({ text: data.message || 'Failed to update supporter.', error: true });
      return;
    }
    setEditingSupporterId(null);
    setActionMsg({ text: 'Supporter updated.' });
    await loadOverview();
    onPublicDataChanged();
  };

  const handleDeleteSupporter = async (id: string) => {
    const res = await adminFetch(`/api/admin/supporters/${id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await loadOverview();
      onPublicDataChanged();
    }
  };

  // --- Site Settings Save ---
  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setActionMsg(null);
    const safeDm = dmUrl.trim() ? toSafeHttpsUrl(dmUrl.trim()) : '';
    if (dmUrl.trim() && !safeDm) {
      setActionMsg({ text: 'DM URL must be a valid https:// URL or blank.', error: true });
      return;
    }
    const safeKofi = kofiUrl.trim() ? toSafeHttpsUrl(kofiUrl.trim()) : '';
    if (kofiUrl.trim() && !safeKofi) {
      setActionMsg({ text: 'Ko-fi URL must be a valid https:// URL or blank.', error: true });
      return;
    }

    setSavingSettings(true);
    try {
      const res = await adminFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          heroHeadline,
          heroSubtitle,
          announcementEnabled,
          announcementText,
          dailyRunLimit: Number(dailyRunLimit),
          primaryAiEngine,
          groqModel,
          geminiModel,
          dmUrl: safeDm,
          kofiUrl: safeKofi,
          maintenanceMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMsg({ text: data.message || 'Failed to save site settings.', error: true });
        return;
      }
      syncSettingsForm(data.siteConfig as SiteConfig);
      setActionMsg({ text: 'Live site settings updated.' });
      onPublicDataChanged();
    } finally {
      setSavingSettings(false);
    }
  };

  // --- Leads & Subscribers CRUD ---
  const handleAddLead = async (e: FormEvent) => {
    e.preventDefault();
    setActionMsg(null);
    const trimmedUrl = leadWebsite.trim();
    const safeUrl = trimmedUrl ? toSafeHttpsUrl(trimmedUrl) : '';
    if (trimmedUrl && !safeUrl) {
      setActionMsg({ text: 'Website URL must be a valid https:// URL or blank.', error: true });
      return;
    }
    const res = await adminFetch('/api/admin/leads', {
      method: 'POST',
      body: JSON.stringify({
        name: leadName,
        email: leadEmail.trim(),
        websiteUrl: safeUrl,
        notes: leadNotes,
        source: 'manual',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg({ text: data.message || 'Failed to add lead.', error: true });
      return;
    }
    setLeadName('');
    setLeadEmail('');
    setLeadWebsite('');
    setLeadNotes('');
    setActionMsg({ text: 'Lead added.' });
    await loadOverview();
  };

  const handleUpdateLeadStatus = async (id: string, status: LeadStatus) => {
    const res = await adminFetch(`/api/admin/leads/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadOverview();
    }
  };

  const handleDeleteLead = async (id: string) => {
    const res = await adminFetch(`/api/admin/leads/${id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await loadOverview();
    }
  };

  const handleAddSubscriber = async (e: FormEvent) => {
    e.preventDefault();
    setActionMsg(null);
    const res = await adminFetch('/api/admin/subscribers', {
      method: 'POST',
      body: JSON.stringify({ email: newSubEmail, source: 'admin' }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg({ text: data.message || 'Invalid email address.', error: true });
      return;
    }
    setNewSubEmail('');
    setActionMsg({ text: 'Subscriber added.' });
    await loadOverview();
  };

  const handleDeleteSubscriber = async (id: string) => {
    const res = await adminFetch(`/api/admin/subscribers/${id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await loadOverview();
    }
  };

  const handleExportSubscribersCsv = () => {
    const header = ['email', 'source', 'subscribed_at_utc'].map(escapeCsvCell).join(',');
    const rows = subscribers.map((sub) =>
      [sub.email, sub.source, new Date(sub.createdAtMs).toISOString()].map(escapeCsvCell).join(',')
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reddfind-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // --- Cache & Custom Niches ---
  const handleDeleteCacheEntry = async (searchHash: string) => {
    const res = await adminFetch(`/api/admin/cache/${searchHash}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setActionMsg({ text: 'Cached search removed.' });
      await loadOverview();
    }
  };

  const handleClearAllCache = async () => {
    const res = await adminFetch('/api/admin/cache', {
      method: 'DELETE',
    });
    if (res.ok) {
      setActionMsg({ text: 'All cached Reddit searches cleared.' });
      await loadOverview();
    }
  };

  const handleSaveCustomNiche = async (e: FormEvent) => {
    e.preventDefault();
    setActionMsg(null);
    const topSubreddits = nicheSubreddits
      .split(',')
      .map((s) => s.trim().replace(/^\/?r\//i, ''))
      .filter(Boolean);
    const buyingIntentKeywords = nicheKeywords
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const commonPainPoints = nichePainPoints
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await adminFetch('/api/admin/niches', {
      method: 'POST',
      body: JSON.stringify({
        slug: nicheSlug.trim().toLowerCase(),
        name: nicheName.trim(),
        headline: nicheHeadline.trim(),
        description: nicheDescription.trim(),
        defaultSearchQuery: nicheQuery.trim(),
        topSubreddits,
        buyingIntentKeywords,
        commonPainPoints,
        sampleReplyAngle: nicheReplyAngle.trim(),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg({ text: data.message || 'Failed to save custom SEO niche.', error: true });
      return;
    }
    setNicheSlug('');
    setNicheName('');
    setNicheHeadline('');
    setNicheDescription('');
    setNicheQuery('');
    setNicheSubreddits('');
    setNicheKeywords('');
    setNichePainPoints('');
    setNicheReplyAngle('');
    setActionMsg({ text: `Custom niche /reddit-leads-for/${data.niche.slug} published.` });
    await loadOverview();
    onPublicDataChanged();
  };

  const handleEditCustomNiche = (n: CustomNicheRecord) => {
    setNicheSlug(n.slug);
    setNicheName(n.name);
    setNicheHeadline(n.headline);
    setNicheDescription(n.description);
    setNicheQuery(n.defaultSearchQuery);
    setNicheSubreddits(n.topSubreddits.map((s) => s.name).join(', '));
    setNicheKeywords(n.buyingIntentKeywords.join(', '));
    setNichePainPoints(n.commonPainPoints.join(', '));
    setNicheReplyAngle(n.sampleReplyAngle);
  };

  const handleDeleteCustomNiche = async (slug: string) => {
    const res = await adminFetch(`/api/admin/niches/${slug}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setActionMsg({ text: `Removed custom niche "${slug}".` });
      await loadOverview();
      onPublicDataChanged();
    }
  };

  const isAuthenticated = Boolean(authStatus?.authenticated);
  const needsFirstRunClaim = Boolean(authStatus && !authStatus.configuredViaEnv && !authStatus.claimed);

  const tabs: { id: AdminTab; label: string; icon: typeof BarChart3 }[] = [
    { id: 'analytics', label: 'Live Analytics', icon: BarChart3 },
    { id: 'sponsors', label: 'Sponsors & Supporters', icon: Megaphone },
    { id: 'settings', label: 'Site Settings', icon: Settings },
    { id: 'leads', label: 'Leads & Subscribers', icon: Users },
    { id: 'cache', label: 'Cache & SEO Niches', icon: Database },
  ];

  return (
    <div className="min-h-screen bg-[var(--rf-canvas)] text-[var(--rf-ink)]">
      <header className="border-b border-[var(--rf-border)] bg-[var(--rf-surface)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="inline-flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--rf-muted)] hover:text-[var(--rf-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>ReddFind</span>
              </button>
              <MascotMark sizeClassName="w-8 h-8" alt="ReddFind interactive mascot" />
            </div>
            <span className="text-[var(--rf-border-strong)]">/</span>
            <span className="font-display text-base font-bold tracking-tight text-[var(--rf-ink)] truncate">
              Control Center
            </span>
          </div>

          {isAuthenticated && (
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => void loadOverview()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[var(--rf-muted)] hover:text-[var(--rf-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-ink)] text-xs font-medium text-[var(--rf-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 text-[var(--rf-muted)]" />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-8 py-10">
        {!isAuthenticated ? (
          <div className="max-w-md mx-auto bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--rf-muted)]">
              <Lock className="w-3.5 h-3.5 text-[var(--rf-accent)]" />
              <span>Restricted access</span>
            </div>
            <h1 className="mt-2 text-xl font-bold tracking-tight text-[var(--rf-ink)]">
              {needsFirstRunClaim ? 'Set Your Admin Password' : 'Admin Sign-In'}
            </h1>
            <p className="mt-1.5 text-xs text-[var(--rf-muted)] leading-relaxed">
              {needsFirstRunClaim
                ? 'Access is locked to the configured admin email. Create your strong admin password now (hashed server-side with scrypt).'
                : 'Sign in with your authorized admin email and password. Protected by a 7-day signed HttpOnly session cookie and brute-force lockout.'}
            </p>

            <form onSubmit={handleAuthSubmit} className="mt-5 space-y-3.5">
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-medium text-[var(--rf-ink)] mb-1"
                >
                  Admin Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="username"
                  placeholder="Enter authorized admin email"
                  required
                  className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-sm font-mono bg-[var(--rf-surface)] text-[var(--rf-ink)] placeholder:text-[var(--rf-muted)]/60"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-medium text-[var(--rf-ink)] mb-1"
                >
                  {needsFirstRunClaim ? 'New Admin Password' : 'Password'}
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={needsFirstRunClaim ? 'new-password' : 'current-password'}
                    placeholder={needsFirstRunClaim ? '10+ chars, upper, lower, number, symbol' : 'Enter your password'}
                    required
                    minLength={needsFirstRunClaim ? 10 : 1}
                    className="w-full px-3 py-2 pr-9 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-sm bg-[var(--rf-surface)] text-[var(--rf-ink)] placeholder:text-[var(--rf-muted)]/60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--rf-muted)] hover:text-[var(--rf-ink)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {needsFirstRunClaim && (
                <div>
                  <label
                    htmlFor="admin-confirm-password"
                    className="block text-xs font-medium text-[var(--rf-ink)] mb-1"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="admin-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    required
                    minLength={10}
                    className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-sm bg-[var(--rf-surface)] text-[var(--rf-ink)]"
                  />
                </div>
              )}

              {authError && (
                <p className="text-xs text-[var(--rf-accent)]" role="alert">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-2.5 rounded-md bg-[var(--rf-accent)] hover:bg-[var(--rf-accent-hover)] disabled:opacity-50 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                {authBusy
                  ? 'Verifying...'
                  : needsFirstRunClaim
                    ? 'Save Password & Unlock Control Center'
                    : 'Sign In to Control Center'}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Horizontal Tab Bar */}
            <nav
              aria-label="Admin Control Center sections"
              className="flex items-center gap-2 overflow-x-auto border-b border-[var(--rf-border)] pb-px"
            >
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setActionMsg(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[var(--rf-accent)] text-[var(--rf-ink)]'
                        : 'border-transparent text-[var(--rf-muted)] hover:text-[var(--rf-ink)]'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${active ? 'text-[var(--rf-accent)]' : 'text-[var(--rf-muted)]'}`} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            {actionMsg && (
              <div
                className={`bg-[var(--rf-surface)] border rounded-md px-4 py-2.5 text-xs flex items-center justify-between ${
                  actionMsg.error
                    ? 'border-[var(--rf-accent)]/50 text-[var(--rf-accent)]'
                    : 'border-[var(--rf-border)] text-[var(--rf-positive)]'
                }`}
              >
                <span>{actionMsg.text}</span>
                <button
                  type="button"
                  onClick={() => setActionMsg(null)}
                  className="text-[var(--rf-muted)] hover:text-[var(--rf-ink)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* TAB 1: LIVE ANALYTICS (SPONSOR PROOF) */}
            {activeTab === 'analytics' && (
              <div className="space-y-6">
                <section className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--rf-border)]">
                    <div>
                      <h1 className="text-lg font-semibold tracking-tight text-[var(--rf-ink)]">
                        Live Analytics &amp; Sponsor Proof
                      </h1>
                      <p className="text-xs text-[var(--rf-muted)] mt-0.5">
                        Today, 7-day rolling totals, and all-time metrics for sponsor DM outreach.
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {analytics?.today.dateUtc && (
                        <span className="text-xs font-mono text-[var(--rf-muted)] tabular-nums">
                          UTC {analytics.today.dateUtc}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleCopyStatsSummary()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--rf-ink)] hover:bg-[#272A2E] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {copiedSummary ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copied Stats</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Stats Summary</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Hairline-divided 5-column KPI strip */}
                  <div className="mt-5 border border-[var(--rf-border)] rounded-md grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[var(--rf-border)] bg-[var(--rf-canvas)] overflow-hidden">
                    {[
                      {
                        label: 'Searches (7d)',
                        today: analytics?.today.searches ?? 0,
                        sevenDay: analytics?.last7DaysTotals.searches ?? 0,
                        total: analytics?.totals.searches ?? 0,
                      },
                      {
                        label: 'Sponsor Clicks (7d)',
                        today: analytics?.today.sponsor_click ?? 0,
                        sevenDay: analytics?.last7DaysTotals.sponsor_click ?? 0,
                        total: analytics?.totals.sponsor_click ?? 0,
                      },
                      {
                        label: 'Reply Copies (7d)',
                        today: analytics?.today.copy_reply ?? 0,
                        sevenDay: analytics?.last7DaysTotals.copy_reply ?? 0,
                        total: analytics?.totals.copy_reply ?? 0,
                      },
                      {
                        label: 'DM Clicks (7d)',
                        today: analytics?.today.dm_claim_click ?? 0,
                        sevenDay: analytics?.last7DaysTotals.dm_claim_click ?? 0,
                        total: analytics?.totals.dm_claim_click ?? 0,
                      },
                      {
                        label: 'Ko-fi Clicks (7d)',
                        today: analytics?.today.kofi_click ?? 0,
                        sevenDay: analytics?.last7DaysTotals.kofi_click ?? 0,
                        total: analytics?.totals.kofi_click ?? 0,
                      },
                    ].map((metric) => (
                      <div key={metric.label} className="p-4">
                        <div className="text-xs font-medium text-[var(--rf-muted)]">
                          {metric.label}
                        </div>
                        <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[var(--rf-ink)]">
                          {metric.sevenDay.toLocaleString()}
                        </div>
                        <div className="mt-1 text-[11px] font-mono text-[var(--rf-muted)] tabular-nums">
                          +{metric.today} today · {metric.total} total
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 pt-5 border-t border-[var(--rf-border)] overflow-x-auto">
                    <h2 className="text-sm font-semibold text-[var(--rf-ink)] mb-3">
                      Recent Daily Breakdown
                    </h2>
                    {!analytics || analytics.recentDays.length === 0 ? (
                      <p className="text-xs text-[var(--rf-muted)]">
                        No daily analytics events logged yet.
                      </p>
                    ) : (
                      <table className="w-full text-left text-xs font-mono tabular-nums">
                        <thead>
                          <tr className="border-b border-[var(--rf-border)] text-[var(--rf-muted)] font-sans">
                            <th className="py-2 pr-3 font-medium">UTC Date</th>
                            <th className="py-2 pr-3 font-medium">Searches</th>
                            <th className="py-2 pr-3 font-medium">Reply Copies</th>
                            <th className="py-2 pr-3 font-medium">Sponsor Clicks</th>
                            <th className="py-2 pr-3 font-medium">DM Clicks</th>
                            <th className="py-2 font-medium">Ko-fi Clicks</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--rf-border)]">
                          {analytics.recentDays.map((day) => (
                            <tr key={day.dateUtc}>
                              <td className="py-2.5 pr-3 text-[var(--rf-ink)]">{day.dateUtc}</td>
                              <td className="py-2.5 pr-3">{day.searches}</td>
                              <td className="py-2.5 pr-3">{day.copy_reply}</td>
                              <td className="py-2.5 pr-3">{day.sponsor_click}</td>
                              <td className="py-2.5 pr-3">{day.dm_claim_click}</td>
                              <td className="py-2.5">{day.kofi_click}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* TAB 2: SPONSORS & SUPPORTERS WALL */}
            {activeTab === 'sponsors' && (
              <div className="space-y-6">
                {/* Sponsors CRUD */}
                <section className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--rf-border)]">
                    <div>
                      <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
                        DM-Only Sponsor Spots
                      </h2>
                      <p className="text-xs text-[var(--rf-muted)] mt-0.5">
                        Top 2 active, non-expired brands render above search results.
                      </p>
                    </div>
                    <span className="text-xs font-mono text-[var(--rf-muted)] tabular-nums">
                      {sponsors.filter((s) => s.active).length}/2 active
                    </span>
                  </div>

                  <form onSubmit={handleAddSponsor} className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                        Brand Name
                      </label>
                      <input
                        type="text"
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        placeholder="Acme CRM"
                        maxLength={60}
                        required
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                        Tagline
                      </label>
                      <input
                        type="text"
                        value={tagline}
                        onChange={(e) => setTagline(e.target.value)}
                        placeholder="Pipeline tracking for founders."
                        maxLength={160}
                        required
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                        URL (https://)
                      </label>
                      <input
                        type="url"
                        value={sponsorUrl}
                        onChange={(e) => setSponsorUrl(e.target.value)}
                        placeholder="https://example.com"
                        maxLength={300}
                        required
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs font-mono bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                        Label
                      </label>
                      <input
                        type="text"
                        value={sponsorBadge}
                        onChange={(e) => setSponsorBadge(e.target.value)}
                        placeholder="Featured"
                        maxLength={24}
                        className="w-full px-2.5 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                        Expiry Date
                      </label>
                      <input
                        type="date"
                        value={sponsorExpiresAt}
                        onChange={(e) => setSponsorExpiresAt(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs font-mono bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-1 flex items-center gap-1.5">
                      <button
                        type="submit"
                        className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 rounded-md bg-[var(--rf-accent)] hover:bg-[var(--rf-accent-hover)] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </form>

                  <div className="mt-5 divide-y divide-[var(--rf-border)]">
                    {sponsors.length === 0 ? (
                      <p className="py-4 text-xs text-[var(--rf-muted)]">No sponsor spots added yet.</p>
                    ) : (
                      sponsors.map((sponsor) => (
                        <div key={sponsor.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          {editingSponsorId === sponsor.id ? (
                            <div className="flex-1 grid grid-cols-1 sm:grid-cols-5 gap-2">
                              <input
                                type="text"
                                value={editBrandName}
                                onChange={(e) => setEditBrandName(e.target.value)}
                                className="px-2.5 py-1.5 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                              />
                              <input
                                type="text"
                                value={editTagline}
                                onChange={(e) => setEditTagline(e.target.value)}
                                className="px-2.5 py-1.5 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                              />
                              <input
                                type="url"
                                value={editSponsorUrl}
                                onChange={(e) => setEditSponsorUrl(e.target.value)}
                                className="px-2.5 py-1.5 rounded-md border border-[var(--rf-border)] text-xs font-mono bg-[var(--rf-surface)]"
                              />
                              <input
                                type="text"
                                value={editSponsorBadge}
                                onChange={(e) => setEditSponsorBadge(e.target.value)}
                                placeholder="Label"
                                className="px-2.5 py-1.5 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                              />
                              <input
                                type="date"
                                value={editSponsorExpiresAt}
                                onChange={(e) => setEditSponsorExpiresAt(e.target.value)}
                                className="px-2.5 py-1.5 rounded-md border border-[var(--rf-border)] text-xs font-mono bg-[var(--rf-surface)]"
                              />
                            </div>
                          ) : (
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-baseline gap-2 text-xs">
                                <span className="text-sm font-semibold text-[var(--rf-ink)]">
                                  {sponsor.brandName}
                                </span>
                                <span className="font-mono text-[var(--rf-muted)]">
                                  {sponsor.badge || 'Featured'}
                                </span>
                                <span className="text-[var(--rf-border-strong)]">·</span>
                                <span
                                  className={`font-mono font-medium ${
                                    sponsor.active
                                      ? 'text-[var(--rf-positive)]'
                                      : 'text-[var(--rf-muted)]'
                                  }`}
                                >
                                  {sponsor.active ? 'Active' : 'Paused'}
                                </span>
                                {sponsor.expiresAt && (
                                  <>
                                    <span className="text-[var(--rf-border-strong)]">·</span>
                                    <span className="font-mono text-[var(--rf-muted)]">
                                      Expires {sponsor.expiresAt}
                                    </span>
                                  </>
                                )}
                              </div>
                              <p className="text-xs text-[var(--rf-muted)] mt-0.5">{sponsor.tagline}</p>
                              <span className="text-[11px] font-mono text-[var(--rf-muted)]">{sponsor.url}</span>
                            </div>
                          )}

                          <div className="flex items-center gap-2 shrink-0">
                            {editingSponsorId === sponsor.id ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleSaveSponsorEdit(sponsor.id)}
                                  className="px-2.5 py-1 rounded-md bg-[var(--rf-ink)] text-white text-xs whitespace-nowrap cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingSponsorId(null)}
                                  className="px-2.5 py-1 rounded-md border border-[var(--rf-border)] text-xs whitespace-nowrap cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleSponsor(sponsor)}
                                  className="px-2.5 py-1 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-ink)] text-xs font-medium text-[var(--rf-ink)] whitespace-nowrap cursor-pointer"
                                >
                                  {sponsor.active ? 'Pause' : 'Activate'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSponsorId(sponsor.id);
                                    setEditBrandName(sponsor.brandName);
                                    setEditTagline(sponsor.tagline);
                                    setEditSponsorUrl(sponsor.url);
                                    setEditSponsorBadge(sponsor.badge || 'Featured');
                                    setEditSponsorExpiresAt(sponsor.expiresAt || '');
                                  }}
                                  aria-label={`Edit ${sponsor.brandName}`}
                                  className="p-1.5 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-ink)] text-[var(--rf-muted)] hover:text-[var(--rf-ink)] cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteSponsor(sponsor.id)}
                                  aria-label={`Delete ${sponsor.brandName}`}
                                  className="p-1.5 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-accent)] text-[var(--rf-muted)] hover:text-[var(--rf-accent)] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* Supporters Wall CRUD */}
                <section className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--rf-border)]">
                    <div>
                      <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
                        Supporters Wall
                      </h2>
                      <p className="text-xs text-[var(--rf-muted)] mt-0.5">
                        Auto-populated by Ko-fi webhooks or managed manually below.
                      </p>
                    </div>
                    <span className="text-xs font-mono text-[var(--rf-muted)] tabular-nums">
                      {supporters.filter((s) => s.active).length} visible
                    </span>
                  </div>

                  <form onSubmit={handleAddSupporter} className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                        Name
                      </label>
                      <input
                        type="text"
                        value={supporterName}
                        onChange={(e) => setSupporterName(e.target.value)}
                        placeholder="Alex · LaunchKit"
                        maxLength={60}
                        required
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                        Startup URL
                      </label>
                      <input
                        type="url"
                        value={supporterUrl}
                        onChange={(e) => setSupporterUrl(e.target.value)}
                        placeholder="https://launchkit.dev"
                        maxLength={300}
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs font-mono bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                        Amount
                      </label>
                      <input
                        type="text"
                        value={supporterAmount}
                        onChange={(e) => setSupporterAmount(e.target.value)}
                        placeholder="$5 USD"
                        maxLength={24}
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs font-mono bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                        Tier
                      </label>
                      <input
                        type="text"
                        value={supporterTier}
                        onChange={(e) => setSupporterTier(e.target.value)}
                        placeholder="Donation"
                        maxLength={40}
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                        Message
                      </label>
                      <input
                        type="text"
                        value={supporterMessage}
                        onChange={(e) => setSupporterMessage(e.target.value)}
                        placeholder="Love the free tool!"
                        maxLength={240}
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <button
                        type="submit"
                        className="w-full inline-flex items-center justify-center px-3 py-2 rounded-md bg-[var(--rf-ink)] hover:bg-[#272A2E] text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </form>

                  <div className="mt-5 divide-y divide-[var(--rf-border)]">
                    {supporters.length === 0 ? (
                      <p className="py-4 text-xs text-[var(--rf-muted)]">No supporters yet.</p>
                    ) : (
                      supporters.map((supporter) => (
                        <div key={supporter.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          {editingSupporterId === supporter.id ? (
                            <div className="flex-1 grid grid-cols-1 sm:grid-cols-5 gap-2">
                              <input
                                type="text"
                                value={editSupporterName}
                                onChange={(e) => setEditSupporterName(e.target.value)}
                                className="px-2.5 py-1.5 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                              />
                              <input
                                type="url"
                                value={editSupporterUrl}
                                onChange={(e) => setEditSupporterUrl(e.target.value)}
                                className="px-2.5 py-1.5 rounded-md border border-[var(--rf-border)] text-xs font-mono bg-[var(--rf-surface)]"
                              />
                              <input
                                type="text"
                                value={editSupporterAmount}
                                onChange={(e) => setEditSupporterAmount(e.target.value)}
                                placeholder="Amount"
                                className="px-2.5 py-1.5 rounded-md border border-[var(--rf-border)] text-xs font-mono bg-[var(--rf-surface)]"
                              />
                              <input
                                type="text"
                                value={editSupporterTier}
                                onChange={(e) => setEditSupporterTier(e.target.value)}
                                className="px-2.5 py-1.5 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                              />
                              <input
                                type="text"
                                value={editSupporterMessage}
                                onChange={(e) => setEditSupporterMessage(e.target.value)}
                                className="px-2.5 py-1.5 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                              />
                            </div>
                          ) : (
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-baseline gap-2 text-xs">
                                <span className="text-sm font-semibold text-[var(--rf-ink)]">
                                  {supporter.name}
                                </span>
                                <span className="font-mono text-[var(--rf-muted)]">
                                  {supporter.tier}
                                  {supporter.amount ? ` · ${supporter.amount}` : ''}
                                </span>
                                <span className="text-[var(--rf-border-strong)]">·</span>
                                <span
                                  className={`font-mono font-medium ${
                                    supporter.active
                                      ? 'text-[var(--rf-positive)]'
                                      : 'text-[var(--rf-muted)]'
                                  }`}
                                >
                                  {supporter.active ? 'Visible' : 'Hidden'}
                                </span>
                              </div>
                              {supporter.message && (
                                <p className="text-xs text-[var(--rf-muted)] mt-0.5">{supporter.message}</p>
                              )}
                              {supporter.url && (
                                <span className="text-[11px] font-mono text-[var(--rf-muted)]">{supporter.url}</span>
                              )}
                            </div>
                          )}

                          <div className="flex items-center gap-2 shrink-0">
                            {editingSupporterId === supporter.id ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleSaveSupporterEdit(supporter.id)}
                                  className="px-2.5 py-1 rounded-md bg-[var(--rf-ink)] text-white text-xs whitespace-nowrap cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingSupporterId(null)}
                                  className="px-2.5 py-1 rounded-md border border-[var(--rf-border)] text-xs whitespace-nowrap cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleSupporter(supporter)}
                                  className="px-2.5 py-1 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-ink)] text-xs font-medium text-[var(--rf-ink)] whitespace-nowrap cursor-pointer"
                                >
                                  {supporter.active ? 'Hide' : 'Show'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingSupporterId(supporter.id);
                                    setEditSupporterName(supporter.name);
                                    setEditSupporterUrl(supporter.url);
                                    setEditSupporterAmount(supporter.amount || '');
                                    setEditSupporterTier(supporter.tier);
                                    setEditSupporterMessage(supporter.message);
                                  }}
                                  aria-label={`Edit ${supporter.name}`}
                                  className="p-1.5 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-ink)] text-[var(--rf-muted)] hover:text-[var(--rf-ink)] cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteSupporter(supporter.id)}
                                  aria-label={`Delete ${supporter.name}`}
                                  className="p-1.5 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-accent)] text-[var(--rf-muted)] hover:text-[var(--rf-accent)] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* Read-Only Ko-fi Events Feed */}
                <section className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--rf-border)]">
                    <div>
                      <h2 className="text-sm font-semibold text-[var(--rf-ink)]">
                        Recent Ko-fi Webhook Events (Read-Only)
                      </h2>
                      <p className="text-xs text-[var(--rf-muted)] mt-0.5">
                        Verified donations, shop orders, commissions, and memberships via <code className="font-mono text-[var(--rf-ink)]">POST /api/kofi-webhook</code>.
                      </p>
                    </div>
                    <span className="text-xs font-mono text-[var(--rf-muted)] tabular-nums">
                      {kofiEvents.length} logged
                    </span>
                  </div>

                  {kofiEvents.length === 0 ? (
                    <p className="mt-3 text-xs text-[var(--rf-muted)]">No Ko-fi events logged yet.</p>
                  ) : (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[var(--rf-border)] text-[var(--rf-muted)]">
                            <th className="py-2 pr-3 font-medium">Type</th>
                            <th className="py-2 pr-3 font-medium">Supporter</th>
                            <th className="py-2 pr-3 font-medium">Amount</th>
                            <th className="py-2 pr-3 font-medium">Startup URL</th>
                            <th className="py-2 font-medium">Message ID</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--rf-border)] font-mono">
                          {kofiEvents.map((ev) => (
                            <tr key={ev.messageId}>
                              <td className="py-2.5 pr-3 font-sans text-[var(--rf-ink)]">{ev.type}</td>
                              <td className="py-2.5 pr-3 font-sans text-[var(--rf-ink)]">{ev.fromName}</td>
                              <td className="py-2.5 pr-3 tabular-nums">
                                {ev.amount} {ev.currency}
                              </td>
                              <td className="py-2.5 pr-3 text-[var(--rf-muted)] truncate max-w-[200px]">
                                {ev.startupUrl || '—'}
                              </td>
                              <td className="py-2.5 text-[var(--rf-muted)]">{ev.messageId}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* TAB 3: SITE SETTINGS & LIMITS (config/site) */}
            {activeTab === 'settings' && (
              <section className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6">
                <div className="pb-4 border-b border-[var(--rf-border)]">
                  <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
                    Live Site Settings &amp; Limits
                  </h2>
                  <p className="text-xs text-[var(--rf-muted)] mt-0.5">
                    Update hero copy, announcement banner, daily free run quota, AI routing, and maintenance mode without redeploying.
                  </p>
                </div>

                <form onSubmit={handleSaveSettings} className="mt-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[var(--rf-ink)] mb-1">
                        Hero Headline
                      </label>
                      <input
                        type="text"
                        value={heroHeadline}
                        onChange={(e) => setHeroHeadline(e.target.value)}
                        maxLength={160}
                        required
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--rf-ink)] mb-1">
                        Hero Subtitle
                      </label>
                      <input
                        type="text"
                        value={heroSubtitle}
                        onChange={(e) => setHeroSubtitle(e.target.value)}
                        maxLength={280}
                        required
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs bg-[var(--rf-surface)]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end bg-[var(--rf-canvas)] border border-[var(--rf-border)] rounded-md p-3.5">
                    <div className="sm:col-span-9">
                      <label className="block text-xs font-medium text-[var(--rf-ink)] mb-1">
                        Announcement Banner Text
                      </label>
                      <input
                        type="text"
                        value={announcementText}
                        onChange={(e) => setAnnouncementText(e.target.value)}
                        placeholder="e.g. 1 Featured Sponsor slot open this week — DM to claim."
                        maxLength={220}
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-3 flex items-center pb-2">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--rf-ink)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={announcementEnabled}
                          onChange={(e) => setAnnouncementEnabled(e.target.checked)}
                          className="rounded border-[var(--rf-border-strong)]"
                        />
                        <span>Show Banner Live</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[var(--rf-ink)] mb-1">
                        Daily Free Run Limit (per IP/day)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={dailyRunLimit}
                        onChange={(e) => setDailyRunLimit(Number(e.target.value))}
                        required
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs font-mono tabular-nums bg-[var(--rf-surface)]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[var(--rf-ink)] mb-1">
                        Primary AI Engine
                      </label>
                      <select
                        value={primaryAiEngine}
                        onChange={(e) =>
                          setPrimaryAiEngine(e.target.value === 'gemini' ? 'gemini' : 'groq')
                        }
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs bg-[var(--rf-surface)]"
                      >
                        <option value="groq">Groq Primary (Gemini fallback)</option>
                        <option value="gemini">Gemini Primary (Groq fallback)</option>
                      </select>
                    </div>

                    <div className="flex items-end pb-2">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--rf-ink)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={maintenanceMode}
                          onChange={(e) => setMaintenanceMode(e.target.checked)}
                          className="rounded border-[var(--rf-border-strong)]"
                        />
                        <span>Enable Maintenance Mode (503)</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[var(--rf-ink)] mb-1">
                        Groq Free Model
                      </label>
                      <select
                        value={groqModel}
                        onChange={(e) => setGroqModel(e.target.value as FreeGroqModelId)}
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs bg-[var(--rf-surface)] font-mono"
                      >
                        {FREE_GROQ_MODELS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[var(--rf-ink)] mb-1">
                        Gemini Free Model
                      </label>
                      <select
                        value={geminiModel}
                        onChange={(e) => setGeminiModel(e.target.value as FreeGeminiModelId)}
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs bg-[var(--rf-surface)] font-mono"
                      >
                        {FREE_GEMINI_MODELS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[var(--rf-ink)] mb-1">
                        DM URL Override (https://)
                      </label>
                      <input
                        type="url"
                        value={dmUrl}
                        onChange={(e) => setDmUrl(e.target.value)}
                        placeholder="https://x.com/messages/compose?..."
                        maxLength={300}
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs font-mono bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--rf-ink)] mb-1">
                        Ko-fi URL Override (https://)
                      </label>
                      <input
                        type="url"
                        value={kofiUrl}
                        onChange={(e) => setKofiUrl(e.target.value)}
                        placeholder="https://ko-fi.com/yourhandle"
                        maxLength={300}
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs font-mono bg-[var(--rf-surface)]"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="px-4 py-2 rounded-md bg-[var(--rf-accent)] hover:bg-[var(--rf-accent-hover)] disabled:opacity-50 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {savingSettings ? 'Saving...' : 'Save Live Settings'}
                    </button>
                  </div>
                </form>

                {!authStatus?.configuredViaEnv && (
                  <div className="mt-8 pt-6 border-t border-[var(--rf-border)]">
                    <h3 className="text-sm font-semibold text-[var(--rf-ink)]">
                      Rotate Admin Password
                    </h3>
                    <p className="text-xs text-[var(--rf-muted)] mt-0.5">
                      Update your scrypt-hashed admin password without changing environment secrets.
                    </p>
                    <form onSubmit={handleChangePassword} className="mt-3 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                          Current Password
                        </label>
                        <input
                          type="password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          required
                          className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                          New Password (10+ chars)
                        </label>
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          minLength={10}
                          required
                          className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                          Confirm New Password
                        </label>
                        <input
                          type="password"
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          minLength={10}
                          required
                          className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                        />
                      </div>
                      <div>
                        <button
                          type="submit"
                          disabled={changingPassword}
                          className="w-full px-4 py-2 rounded-md bg-[var(--rf-ink)] hover:bg-[#272A2E] disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                        >
                          {changingPassword ? 'Updating...' : 'Update Password'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </section>
            )}

            {/* TAB 4: LEADS & SUBSCRIBERS */}
            {activeTab === 'leads' && (
              <div className="space-y-6">
                {/* Done-For-You Leads */}
                <section className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--rf-border)]">
                    <div>
                      <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
                        Done-For-You Growth Sprint Leads
                      </h2>
                      <p className="text-xs text-[var(--rf-muted)] mt-0.5">
                        Track incoming commission leads or log DM inquiries with status updates.
                      </p>
                    </div>
                    <span className="text-xs font-mono text-[var(--rf-muted)] tabular-nums">
                      {leads.length} total
                    </span>
                  </div>

                  <form onSubmit={handleAddLead} className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                        Contact / Brand
                      </label>
                      <input
                        type="text"
                        value={leadName}
                        onChange={(e) => setLeadName(e.target.value)}
                        placeholder="Sam · MetricFlow"
                        required
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        value={leadEmail}
                        onChange={(e) => setLeadEmail(e.target.value)}
                        placeholder="sam@metricflow.io"
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs font-mono bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                        Website (https://)
                      </label>
                      <input
                        type="url"
                        value={leadWebsite}
                        onChange={(e) => setLeadWebsite(e.target.value)}
                        placeholder="https://metricflow.io"
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs font-mono bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                        Notes
                      </label>
                      <input
                        type="text"
                        value={leadNotes}
                        onChange={(e) => setLeadNotes(e.target.value)}
                        placeholder="Interested in sprint"
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <button
                        type="submit"
                        className="w-full px-3 py-2 rounded-md bg-[var(--rf-accent)] hover:bg-[var(--rf-accent-hover)] text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </form>

                  <div className="mt-5 divide-y divide-[var(--rf-border)]">
                    {leads.length === 0 ? (
                      <p className="py-4 text-xs text-[var(--rf-muted)]">No leads recorded yet.</p>
                    ) : (
                      leads.map((lead) => (
                        <div key={lead.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-2 text-xs">
                              <span className="text-sm font-semibold text-[var(--rf-ink)]">{lead.name}</span>
                              {lead.email && (
                                <span className="font-mono text-[var(--rf-muted)]">{lead.email}</span>
                              )}
                              <span className="text-[var(--rf-border-strong)]">·</span>
                              <span className="text-[11px] font-mono text-[var(--rf-muted)]">
                                {lead.source}
                              </span>
                            </div>
                            {lead.notes && (
                              <p className="text-xs text-[var(--rf-muted)] mt-0.5">{lead.notes}</p>
                            )}
                            {lead.websiteUrl && (
                              <span className="text-[11px] font-mono text-[var(--rf-muted)]">{lead.websiteUrl}</span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              aria-label={`Status for ${lead.name}`}
                              value={lead.status}
                              onChange={(e) =>
                                void handleUpdateLeadStatus(lead.id, e.target.value as LeadStatus)
                              }
                              className="px-2.5 py-1 rounded-md border border-[var(--rf-border)] bg-[var(--rf-surface)] text-xs font-medium text-[var(--rf-ink)]"
                            >
                              <option value="New">New</option>
                              <option value="Contacted">Contacted</option>
                              <option value="Closed">Closed</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => void handleDeleteLead(lead.id)}
                              aria-label={`Delete ${lead.name}`}
                              className="p-1.5 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-accent)] text-[var(--rf-muted)] hover:text-[var(--rf-accent)] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* Weekly Subscribers & CSV Export */}
                <section className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--rf-border)]">
                    <div>
                      <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
                        Weekly Leads Club Subscribers
                      </h2>
                      <p className="text-xs text-[var(--rf-muted)] mt-0.5">
                        {subscribers.length} total weekly subscribers captured via Ko-fi memberships or admin entry.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={subscribers.length === 0}
                      onClick={handleExportSubscribersCsv}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-ink)] disabled:opacity-50 text-xs font-medium text-[var(--rf-ink)] whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export CSV ({subscribers.length})</span>
                    </button>
                  </div>

                  <form onSubmit={handleAddSubscriber} className="mt-4 flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="email"
                      value={newSubEmail}
                      onChange={(e) => setNewSubEmail(e.target.value)}
                      placeholder="founder@startup.com"
                      required
                      className="flex-1 px-3 py-2 rounded-md border border-[var(--rf-border)] focus:border-[var(--rf-ink)] focus:outline-none text-xs font-mono bg-[var(--rf-surface)]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-md bg-[var(--rf-ink)] hover:bg-[#272A2E] text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                    >
                      Add Subscriber
                    </button>
                  </form>

                  <div className="mt-5 divide-y divide-[var(--rf-border)]">
                    {subscribers.length === 0 ? (
                      <p className="py-4 text-xs text-[var(--rf-muted)]">No subscribers yet.</p>
                    ) : (
                      subscribers.map((sub) => (
                        <div key={sub.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-baseline gap-2.5 min-w-0">
                            <span className="font-mono text-[var(--rf-ink)] truncate">{sub.email}</span>
                            <span className="text-[var(--rf-border-strong)]">·</span>
                            <span className="font-mono text-[11px] text-[var(--rf-muted)]">
                              {sub.source}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteSubscriber(sub.id)}
                            aria-label={`Remove ${sub.email}`}
                            className="p-1.5 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-accent)] text-[var(--rf-muted)] hover:text-[var(--rf-accent)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* TAB 5: CACHE & SEO NICHES */}
            {activeTab === 'cache' && (
              <div className="space-y-6">
                {/* Cached Searches */}
                <section className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--rf-border)]">
                    <div>
                      <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
                        Cached Reddit Searches (30m TTL)
                      </h2>
                      <p className="text-xs text-[var(--rf-muted)] mt-0.5">
                        Clear stale search results anytime to force a fresh Reddit + Dual-AI scan.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={cachedSearches.length === 0}
                      onClick={() => void handleClearAllCache()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-accent)] hover:text-[var(--rf-accent)] disabled:opacity-50 text-xs font-medium text-[var(--rf-ink)] whitespace-nowrap cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear All Cache ({cachedSearches.length})</span>
                    </button>
                  </div>

                  {cachedSearches.length === 0 ? (
                    <p className="mt-4 text-xs text-[var(--rf-muted)]">No active cached searches.</p>
                  ) : (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[var(--rf-border)] text-[var(--rf-muted)]">
                            <th className="py-2 pr-3 font-medium">Keywords</th>
                            <th className="py-2 pr-3 font-medium">Subreddits</th>
                            <th className="py-2 pr-3 font-medium">Threads</th>
                            <th className="py-2 pr-3 font-medium">Engine</th>
                            <th className="py-2 text-right font-medium">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--rf-border)]">
                          {cachedSearches.map((item) => (
                            <tr key={item.searchHash}>
                              <td className="py-2.5 pr-3 font-medium text-[var(--rf-ink)]">{item.keywords}</td>
                              <td className="py-2.5 pr-3 font-mono text-[var(--rf-muted)]">
                                {item.subreddits.length > 0
                                  ? item.subreddits.map((s) => `r/${s}`).join(', ')
                                  : 'All'}
                              </td>
                              <td className="py-2.5 pr-3 font-mono tabular-nums">{item.threadCount}</td>
                              <td className="py-2.5 pr-3 font-mono text-[var(--rf-muted)]">{item.engineUsed}</td>
                              <td className="py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteCacheEntry(item.searchHash)}
                                  className="px-2.5 py-1 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-accent)] hover:text-[var(--rf-accent)] text-[11px] font-medium whitespace-nowrap cursor-pointer"
                                >
                                  Clear
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Custom Programmatic SEO Niches */}
                <section className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg p-6">
                  <div className="pb-4 border-b border-[var(--rf-border)]">
                    <h2 className="text-base font-semibold tracking-tight text-[var(--rf-ink)]">
                      Custom Programmatic SEO Niches
                    </h2>
                    <p className="text-xs text-[var(--rf-muted)] mt-0.5">
                      Add or override <code className="font-mono text-[var(--rf-ink)]">/reddit-leads-for/[niche]</code> pages and automatically include them in <code className="font-mono text-[var(--rf-ink)]">/sitemap.xml</code>.
                    </p>
                  </div>

                  <form onSubmit={handleSaveCustomNiche} className="mt-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                          URL Slug (lowercase, hyphens)
                        </label>
                        <input
                          type="text"
                          value={nicheSlug}
                          onChange={(e) => setNicheSlug(e.target.value)}
                          placeholder="legal-tech"
                          required
                          className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs font-mono bg-[var(--rf-surface)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                          Niche Name
                        </label>
                        <input
                          type="text"
                          value={nicheName}
                          onChange={(e) => setNicheName(e.target.value)}
                          placeholder="LegalTech"
                          required
                          className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                          Target Subreddits (comma-separated)
                        </label>
                        <input
                          type="text"
                          value={nicheSubreddits}
                          onChange={(e) => setNicheSubreddits(e.target.value)}
                          placeholder="lawyers, lawfirm, SaaS"
                          required
                          className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs font-mono bg-[var(--rf-surface)]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                          Page Headline (H1)
                        </label>
                        <input
                          type="text"
                          value={nicheHeadline}
                          onChange={(e) => setNicheHeadline(e.target.value)}
                          placeholder="Find High-Intent Reddit Leads for LegalTech"
                          className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                          Default Search Query
                        </label>
                        <input
                          type="text"
                          value={nicheQuery}
                          onChange={(e) => setNicheQuery(e.target.value)}
                          placeholder="contract review software for small law firms"
                          className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                        Meta Description / Subtitle
                      </label>
                      <input
                        type="text"
                        value={nicheDescription}
                        onChange={(e) => setNicheDescription(e.target.value)}
                        placeholder="Surface attorneys and paralegals asking for document automation recommendations on Reddit."
                        className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                          Buying-Intent Keywords (comma-separated)
                        </label>
                        <input
                          type="text"
                          value={nicheKeywords}
                          onChange={(e) => setNicheKeywords(e.target.value)}
                          placeholder="best legal billing software, Clio alternative"
                          className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                          Buyer Pain Points (comma-separated)
                        </label>
                        <input
                          type="text"
                          value={nichePainPoints}
                          onChange={(e) => setNichePainPoints(e.target.value)}
                          placeholder="Manual redlining delays, Seat pricing lock-in"
                          className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--rf-muted)] mb-1">
                          Sample Reply Angle
                        </label>
                        <input
                          type="text"
                          value={nicheReplyAngle}
                          onChange={(e) => setNicheReplyAngle(e.target.value)}
                          placeholder="Share a 2-step intake checklist first."
                          className="w-full px-3 py-2 rounded-md border border-[var(--rf-border)] text-xs bg-[var(--rf-surface)]"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[var(--rf-accent)] hover:bg-[var(--rf-accent-hover)] text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Publish Custom Niche</span>
                      </button>
                    </div>
                  </form>

                  <div className="mt-5 divide-y divide-[var(--rf-border)]">
                    {customNiches.length === 0 ? (
                      <p className="py-3 text-xs text-[var(--rf-muted)]">
                        No custom SEO niches published yet (all 32 built-in niches remain active).
                      </p>
                    ) : (
                      customNiches.map((n) => (
                        <div key={n.slug} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-2">
                              <span className="text-sm font-semibold text-[var(--rf-ink)]">{n.name}</span>
                              <span className="text-[11px] font-mono text-[var(--rf-muted)]">
                                /reddit-leads-for/{n.slug}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--rf-muted)] truncate">{n.headline}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleEditCustomNiche(n)}
                              className="p-1.5 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-ink)] text-[var(--rf-muted)] hover:text-[var(--rf-ink)] cursor-pointer"
                              aria-label={`Edit ${n.name}`}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteCustomNiche(n.slug)}
                              className="p-1.5 rounded-md border border-[var(--rf-border)] hover:border-[var(--rf-accent)] text-[var(--rf-muted)] hover:text-[var(--rf-accent)] cursor-pointer"
                              aria-label={`Delete ${n.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
