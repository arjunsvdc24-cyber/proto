// apps/web/src/pages/CertsPage.tsx
// Certificate vault. Calls GET /certificates/mine and renders each
// certificate as a card with verify + download links.
//
// The brand color band on each card comes from the company record (hex
// stored at seed time). The "Download" link points at the public verify
// page — actual PDF generation is deferred to W6 hardening.

import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../auth/auth-context';
import { useT } from '../i18n/useT';

// ---------------------------------------------------------------------------
// Types — mirror the API contract for /certificates/mine.
// ---------------------------------------------------------------------------

type Tier = 'pass' | 'merit' | 'distinction';

interface AnchorRecord {
  chainId: number | null;
  network: string | null;
  txHash: string;
  anchoredAt: string | null;
  polygonscanUrl: string;
  isPlaceholder: boolean;
}

interface CertificateRecord {
  id: string;
  userId: string;
  capstoneId: string;
  tier: Tier;
  hash: string;
  qrPayload: string;
  issuedAt: string;
  capstone: {
    id: string;
    title: string;
    tier: Tier;
    passed: boolean;
  };
  track: { id: string; name: string };
  level: { id: string; name: string; ordinal: number };
  company: { id: string; name: string; brandColor: string | null };
  anchor: AnchorRecord | null;
  // Phase 6A — Industry-Workforce-Readiness score.
  // Computed server-side (apps/api/src/lib/cert-hash.ts::computeIWR).
  iwr?: {
    score: number;
    band: 'foundational' | 'proficient' | 'advanced' | 'expert';
    breakdown: {
      onTime: number;
      firstPass: number;
      reviewScore: number;
      sprintTenure: number;
      xpDepth: number;
    };
  };
}

interface CertificatesResponse {
  certificates: CertificateRecord[];
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

// Verify-link base. Empty string means same-origin (Vercel proxy or Vite dev proxy).
const CERT_BASE_URL: string = '';

const TIER_STYLES: Record<Tier, { className: string }> = {
  pass: {
    className: 'bg-ink-100 text-ink-700 border border-ink-300',
  },
  merit: {
    className: 'bg-white text-ink-900 border border-ink-900',
  },
  distinction: {
    className: 'bg-ink-900 text-white border border-ink-900',
  },
};

// ---------------------------------------------------------------------------
// Small UI primitives
// ---------------------------------------------------------------------------

function Spinner({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-ink-500 font-mono">
      <Loader2 className="h-4 w-4 animate-spin" />
      <span>{label}</span>
    </div>
  );
}

function EmptyState() {
  const t = useT();
  return (
    <div className="terminal-window max-w-2xl mt-6">
      <div className="terminal-header">
        <span>$ ls /certificates/</span>
        <span className="text-ink-500">0 issued</span>
      </div>
      <div className="p-6 text-center font-mono">
        <Award className="h-10 w-10 text-ink-500 mx-auto" />
        <h2 className="mt-4 text-lg font-bold text-ink-900">
          {t('certs.emptyHeading')}
        </h2>
        <p className="mt-1 text-xs text-ink-500">
          {t('certs.emptyBody')}
        </p>
      </div>
    </div>
  );
}

function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  const t = useT();
  return (
    <div className="terminal-window max-w-2xl mt-6">
      <div className="terminal-header">
        <span>$ ./certs --error</span>
      </div>
      <div className="p-4 font-mono">
        <div className="text-xs font-bold text-ink-900">$ {t('certs.loadFail')}</div>
        <p className="mt-1 text-xs text-ink-700">{message}</p>
        <button onClick={onRetry} className="btn btn-secondary text-xs mt-3">
          <RefreshCw className="h-3 w-3 mr-1" />
          ↻ {t('certs.retry')}
        </button>
      </div>
    </div>
  );
}

function TierBadge({ tier }: { tier: Tier }) {
  const style = TIER_STYLES[tier] ?? TIER_STYLES.pass;
  const t = useT();
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider',
        style.className,
      )}
    >
      <span>●</span>
      {t(`certs.tier.${tier}`)}
    </span>
  );
}

// Phase 6A — IWR (Industry-Workforce-Readiness) score chip.
// Renders as a 2-line block: big score + small band label. We don't
// want this to out-shout the capstone title, so we keep it monochrome
// ink-700 with a 1px border. The badge inherits the card's terminal
// aesthetic (mono font, lowercase, no rounded corners).
const IWR_BAND_CLASS: Record<string, string> = {
  foundational: 'border-ink-300 text-ink-600',
  proficient: 'border-ink-500 text-ink-700',
  advanced: 'border-ink-900 text-ink-900',
  expert: 'border-ink-900 text-ink-900 bg-ink-900 text-white',
};
function IWRBadge({ iwr }: { iwr: NonNullable<CertificateRecord['iwr']> }) {
  const bandClass = IWR_BAND_CLASS[iwr.band] ?? IWR_BAND_CLASS.foundational;
  return (
    <div
      className={clsx(
        'inline-flex flex-col items-end border px-2 py-1',
        bandClass,
      )}
      title={`IWR ${iwr.score}/100 — ${iwr.band}`}
      data-testid="iwr-badge"
    >
      <span className="font-mono text-[10px] uppercase tracking-wider opacity-70">
        IWR
      </span>
      <span className="font-mono text-base font-bold leading-none tabular-nums" data-testid="iwr-score">
        {iwr.score}
      </span>
    </div>
  );
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function CertificateCard({ cert }: { cert: CertificateRecord }) {
  const brandColor = cert.company.brandColor ?? '#0f172a'; // neutral-900 fallback
  const verifyUrl = `${CERT_BASE_URL.replace(/\/$/, '')}/${cert.id}`;
  const t = useT();

  return (
    <article className="terminal-window overflow-hidden">
      <div className="terminal-header">
        <span>$ cat /cert/{cert.id.slice(0, 8)}</span>
        <span className="text-ink-500">issued</span>
      </div>
      {/* Brand color band */}
      <div
        className="h-1 w-full"
        style={{ backgroundColor: brandColor }}
        aria-hidden="true"
      />
      <div className="p-5 font-mono">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-2.5 w-2.5 border border-ink-900"
                style={{ backgroundColor: brandColor }}
                aria-hidden="true"
              />
              <h3 className="text-sm font-bold text-ink-900 truncate">
                {cert.company.name}
              </h3>
            </div>
            <p className="mt-0.5 text-[10px] text-ink-500 uppercase tracking-wider">
              {cert.track.name} · {cert.level.name}
            </p>
          </div>
          <div className="flex items-start gap-2">
            {cert.iwr && <IWRBadge iwr={cert.iwr} />}
            <TierBadge tier={cert.tier} />
          </div>
        </div>

        <h4 className="mt-3 text-sm font-bold text-ink-900 leading-snug accent-serif">
          {cert.capstone.title}
        </h4>

        <div className="mt-3 flex items-center gap-1.5 text-xs text-ink-500">
          <Calendar className="h-3 w-3" />
          <span>{t('certs.issuedOn', { date: formatDate(cert.issuedAt) })}</span>
        </div>

        {cert.anchor && (
          <a
            href={cert.anchor.polygonscanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 text-[10px] text-ink-700 hover:text-ink-900 border border-ink-300 px-1.5 py-0.5"
            title={
              cert.anchor.isPlaceholder
                ? t('certs.anchoredPlaceholder')
                : t('certs.anchored', { network: cert.anchor.network ?? '' })
            }
          >
            <Link2 className="h-3 w-3" />
            <span className="font-mono">
              {cert.anchor.network === 'polygon-mainnet' ? t('certs.networkMainnet') : t('certs.networkAmoy')} ·{' '}
              {cert.anchor.txHash.slice(0, 6)}…{cert.anchor.txHash.slice(-4)}
            </span>
            {cert.anchor.isPlaceholder && (
              <span className="keycap text-[9px] normal-case">
                {t('certs.chipTestnet')}
              </span>
            )}
          </a>
        )}

        <div className="mt-4 flex items-center gap-2">
          <a
            href={verifyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary text-xs flex-1"
          >
            <ExternalLink className="h-3 w-3 mr-1" />
            ↵ {t('certs.verify')}
          </a>
          <a
            href={verifyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary text-xs flex-1"
            aria-label={t('certs.downloadAria')}
          >
            <Download className="h-3 w-3 mr-1" />
            {t('certs.download')}
          </a>
        </div>
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

export function CertsPage() {
  const { apiFetch, user, loading: authLoading } = useAuth();
  const t = useT();
  const [certs, setCerts] = useState<CertificateRecord[]>([]);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFetching(true);
    setError(null);
    try {
      const res = await apiFetch('/certificates/mine');
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as CertificatesResponse;
      // API already returns newest first, but enforce the order defensively.
      const sorted = [...data.certificates].sort(
        (a, b) =>
          new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime(),
      );
      setCerts(sorted);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error');
      setCerts([]);
    } finally {
      setFetching(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setFetching(false);
      return;
    }
    void load();
  }, [authLoading, user, load]);

  return (
    <div className="p-6 max-w-5xl mx-auto font-mono">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="cmd-label mb-2">$ ./certs</div>
          <h1 className="text-2xl font-bold text-ink-900">
            {t('certs.title')}
          </h1>
          <p className="text-xs text-ink-500 mt-1">
            {t('certs.sub')}
          </p>
        </div>
        {!fetching && certs.length > 0 && (
          <button
            onClick={() => void load()}
            className="btn btn-secondary text-xs"
            aria-label={t('certs.refreshAria')}
          >
            <RefreshCw className="h-3 w-3 mr-1" />
            ↻ {t('certs.refresh')}
          </button>
        )}
      </div>

      {authLoading || (fetching && certs.length === 0) ? (
        <div className="mt-6">
          <Spinner label={t('certs.loading')} />
        </div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => void load()} />
      ) : certs.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {certs.map((cert) => (
            <CertificateCard key={cert.id} cert={cert} />
          ))}
        </div>
      )}
    </div>
  );
}

export default CertsPage;
