// apps/web/src/pages/PortfolioPage.tsx
// Recruiter-readable work record. Aggregates the user's submissions, reviews,
// capstones, and certificates from the relevant endpoints into a single
// portfolio view.
//
// The server-side /portfolio/:userId route is currently a stub that returns
// an empty list, so we do a fan-out client-side merge:
//   GET /submissions/mine   — recent sprint submissions
//   GET /sprints/active     — the AI Tech Lead's review summary (from
//                             performance metrics) for the active sprint
//   GET /certificates/mine  — issued certificates
// (Capstones surface once the capstone route is wired — we show an empty
// group with a "no capstones yet" hint rather than fabricating data.)

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  Code2,
  FileText,
  Loader2,
  MessageSquare,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../auth/auth-context';

// ---------------------------------------------------------------------------
// Types — mirror the relevant API contracts.
// ---------------------------------------------------------------------------

type ItemKind = 'submission' | 'review' | 'capstone' | 'cert';

interface PortfolioItem {
  id: string;
  kind: ItemKind;
  title: string;
  summary: string;
  score: number | null;
  tier: 'pass' | 'merit' | 'distinction' | null;
  companyName: string | null;
  trackName: string | null;
  createdAt: string;
}

// Submissions: /submissions/mine
interface SubmissionReview {
  id: string;
  score: number;
  verdict: string;
  comments: string | null;
  createdAt: string;
}
interface SubmissionRecord {
  id: string;
  taskId: string;
  submittedAt: string;
  task: {
    id: string;
    title: string;
    externalId: string;
    status: string;
    type: string | null;
    priority: string;
  } | null;
  review: SubmissionReview | null;
}

// Active sprint: /sprints/active (just the bits we need)
interface ActiveSprintRecord {
  sprint: {
    id: string;
    ordinal: number;
    status: string;
    finalScore: number | null;
    completedAt: string | null;
  } | null;
  track: { id: string; name: string } | null;
  level: { id: string; name: string } | null;
  company: { id: string; name: string } | null;
  metrics: {
    onTimeDeliveryRate: number | null;
    firstPassApprovalRate: number | null;
    reviewScoreAvg: number | null;
    totalSubmissions: number;
  } | null;
}

// Certificates: /certificates/mine
type Tier = 'pass' | 'merit' | 'distinction';
interface CertificateRecord {
  id: string;
  tier: Tier;
  issuedAt: string;
  capstone: { id: string; title: string };
  track: { id: string; name: string };
  level: { id: string; name: string };
  company: { id: string; name: string };
}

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
  return (
    <div className="terminal-window max-w-2xl mt-6">
      <div className="terminal-header">
        <span>$ ls /portfolio/</span>
        <span className="text-ink-500">0 items</span>
      </div>
      <div className="p-6 text-center font-mono">
        <Briefcase className="h-10 w-10 text-ink-500 mx-auto" />
        <h2 className="mt-4 text-lg font-bold text-ink-900">
          Your portfolio is empty
        </h2>
        <p className="mt-1 text-xs text-ink-500">
          $ start a sprint to add work here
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
  return (
    <div className="terminal-window max-w-2xl mt-6">
      <div className="terminal-header">
        <span>$ ./portfolio --error</span>
      </div>
      <div className="p-4 font-mono">
        <div className="text-xs font-bold text-ink-900">$ Couldn&apos;t load portfolio</div>
        <p className="mt-1 text-xs text-ink-700">{message}</p>
        <button onClick={onRetry} className="btn btn-secondary text-xs mt-3">
          <RefreshCw className="h-3 w-3 mr-1" />
          ↻ retry
        </button>
      </div>
    </div>
  );
}

function ScoreBadge({ score }: { score: number | null }) {
  if (score === null || Number.isNaN(score)) {
    return (
      <span className="text-[11px] font-bold text-ink-500 font-mono">—</span>
    );
  }
  return (
    <span className="keycap text-[10px]">
      {Math.round(score)}/100
    </span>
  );
}

function TierBadge({ tier }: { tier: 'pass' | 'merit' | 'distinction' }) {
  const style =
    tier === 'distinction'
      ? 'bg-ink-900 text-white border border-ink-900'
      : tier === 'merit'
        ? 'bg-white text-ink-900 border border-ink-900'
        : 'bg-ink-100 text-ink-700 border border-ink-300';
  const label = tier.toLowerCase();
  return (
    <span
      className={clsx(
        'inline-flex items-center px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider',
        style,
      )}
    >
      {label}
    </span>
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

function GroupHeader({
  title,
  count,
  icon: Icon,
}: {
  title: string;
  count: number;
  icon: typeof Code2;
}) {
  return (
    <div className="flex items-center gap-2 mb-3 font-mono">
      <Icon className="h-4 w-4 text-ink-500" />
      <h2 className="text-xs font-bold text-ink-900 uppercase tracking-wider">
        {title.toLowerCase()}
      </h2>
      <span className="text-[10px] font-mono text-ink-900 bg-ink-100 px-1.5 py-0.5 border border-ink-300">
        {count}
      </span>
    </div>
  );
}

function ItemRow({ item }: { item: PortfolioItem }) {
  return (
    <div className="flex items-start gap-3 py-3 border-b border-ink-100 last:border-0">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-sm font-bold text-ink-900 truncate">
            {item.title}
          </h3>
          {item.tier && <TierBadge tier={item.tier} />}
        </div>
        {item.summary && (
          <p className="mt-1 text-xs text-ink-500 line-clamp-2 font-mono">
            {item.summary}
          </p>
        )}
        <div className="mt-1.5 flex items-center gap-2 text-[11px] text-ink-500 font-mono">
          {item.companyName && <span>{item.companyName}</span>}
          {item.companyName && item.trackName && <span>·</span>}
          {item.trackName && <span>{item.trackName}</span>}
          {(item.companyName || item.trackName) && <span>·</span>}
          <span>{formatDate(item.createdAt)}</span>
        </div>
      </div>
      {item.kind === 'review' ? (
        <ScoreBadge score={item.score} />
      ) : item.kind === 'cert' ? null : item.score !== null ? (
        <ScoreBadge score={item.score} />
      ) : null}
    </div>
  );
}

function GroupCard({
  title,
  icon,
  items,
  emptyHint,
}: {
  title: string;
  icon: typeof Code2;
  items: PortfolioItem[];
  emptyHint: string;
}) {
  return (
    <section className="terminal-window">
      <div className="terminal-header">
        <span>$ ./portfolio/{title.toLowerCase()}</span>
      </div>
      <div className="p-4">
        <GroupHeader title={title} count={items.length} icon={icon} />
        {items.length === 0 ? (
          <p className="text-xs text-ink-500 italic font-mono">$ {emptyHint}</p>
        ) : (
          <div>
            {items.map((item) => (
              <ItemRow key={`${item.kind}-${item.id}`} item={item} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Helpers — turn each API payload into a list of PortfolioItem.
// ---------------------------------------------------------------------------

function submissionsToItems(
  subs: SubmissionRecord[],
  companyName: string | null,
  trackName: string | null,
): PortfolioItem[] {
  return subs.slice(0, 10).map<PortfolioItem>((s) => ({
    id: s.id,
    kind: 'submission',
    title: s.task?.title ?? 'Submission',
    summary: s.review?.comments
      ? s.review.comments
      : `Submitted on ${formatDate(s.submittedAt)}`,
    score: s.review?.score ?? null,
    tier: null,
    companyName,
    trackName,
    createdAt: s.submittedAt,
  }));
}

function activeSprintToReviewItem(
  payload: ActiveSprintRecord | null,
): PortfolioItem | null {
  if (!payload?.sprint) return null;
  const m = payload.metrics;
  // Build a one-line summary from the available metrics.
  const parts: string[] = [];
  if (m?.reviewScoreAvg !== null && m?.reviewScoreAvg !== undefined) {
    parts.push(`avg review ${m.reviewScoreAvg}/5`);
  }
  if (m?.onTimeDeliveryRate !== null && m?.onTimeDeliveryRate !== undefined) {
    parts.push(`on-time ${m.onTimeDeliveryRate}%`);
  }
  if (m?.firstPassApprovalRate !== null && m?.firstPassApprovalRate !== undefined) {
    parts.push(`first-pass ${m.firstPassApprovalRate}%`);
  }
  return {
    id: `review-${payload.sprint.id}`,
    kind: 'review',
    title: `Sprint ${payload.sprint.ordinal} · Tech Lead review summary`,
    summary:
      parts.length > 0
        ? parts.join(' · ')
        : 'Sprint metrics will appear after the first reviews land.',
    score: m?.reviewScoreAvg !== null && m?.reviewScoreAvg !== undefined
      ? Math.round(m.reviewScoreAvg * 20) // normalize /5 → /100
      : null,
    tier: null,
    companyName: payload.company?.name ?? null,
    trackName: payload.track?.name ?? null,
    createdAt:
      payload.sprint.completedAt ??
      new Date().toISOString(),
  };
}

function certificatesToItems(certs: CertificateRecord[]): PortfolioItem[] {
  return certs.map<PortfolioItem>((c) => ({
    id: c.id,
    kind: 'cert',
    title: c.capstone.title,
    summary: `${c.track.name} · ${c.level.name}`,
    score: null,
    tier: c.tier,
    companyName: c.company.name,
    trackName: c.track.name,
    createdAt: c.issuedAt,
  }));
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

export function PortfolioPage() {
  const { apiFetch, user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setFetching(true);
    setError(null);
    try {
      // Fan out in parallel — each endpoint is independent. If one fails we
      // still surface the others rather than failing the whole page.
      const results = await Promise.allSettled([
        apiFetch('/submissions/mine'),
        apiFetch('/sprints/active'),
        apiFetch('/certificates/mine'),
      ]);

      const merged: PortfolioItem[] = [];
      let companyName: string | null = null;
      let trackName: string | null = null;

      // --- Submissions ---
      const subsRes = results[0];
      if (subsRes.status === 'fulfilled' && subsRes.value.ok) {
        const data = (await subsRes.value.json()) as {
          submissions: SubmissionRecord[];
        };
        merged.push(
          ...submissionsToItems(data.submissions, null, null),
        );
      }

      // --- Active sprint (review summary) ---
      const sprintRes = results[1];
      if (sprintRes.status === 'fulfilled' && sprintRes.value.ok) {
        const data = (await sprintRes.value.json()) as ActiveSprintRecord;
        companyName = data.company?.name ?? null;
        trackName = data.track?.name ?? null;
        const reviewItem = activeSprintToReviewItem(data);
        if (reviewItem) merged.push(reviewItem);
      }

      // --- Certificates ---
      const certsRes = results[2];
      if (certsRes.status === 'fulfilled' && certsRes.value.ok) {
        const data = (await certsRes.value.json()) as {
          certificates: CertificateRecord[];
        };
        merged.push(...certificatesToItems(data.certificates));
      }

      // Track-level fields may exist on submissions via a different fetch;
      // for now, the company/track shown next to submissions stays generic.
      // (We backfill from active sprint data when available.)
      for (const it of merged) {
        if (it.kind === 'submission' && !it.companyName) {
          it.companyName = companyName;
          it.trackName = trackName;
        }
      }

      // Sort newest first.
      merged.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      setItems(merged);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error');
      setItems([]);
    } finally {
      setFetching(false);
    }
  }, [apiFetch, user]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setFetching(false);
      return;
    }
    void load();
  }, [authLoading, user, load]);

  // Group by kind. Capstones surface as an empty group for now.
  const grouped = useMemo(() => {
    const submissions = items.filter((i) => i.kind === 'submission');
    const reviews = items.filter((i) => i.kind === 'review');
    const capstones = items.filter((i) => i.kind === 'capstone');
    const certs = items.filter((i) => i.kind === 'cert');
    return { submissions, reviews, capstones, certs };
  }, [items]);

  const totalItems = items.length;

  return (
    <div className="p-6 max-w-4xl mx-auto font-mono">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="cmd-label mb-2">$ ./portfolio</div>
          <h1 className="text-2xl font-bold text-ink-900">Portfolio</h1>
          <p className="text-xs text-ink-500 mt-1">
            Every PR, every design, every doc — compiled into a recruiter-readable
            work record.
          </p>
        </div>
        {!fetching && totalItems > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="btn btn-secondary text-xs"
              aria-label="Export portfolio as PDF"
              data-testid="portfolio-print"
            >
              <Printer className="h-3 w-3 mr-1" /> save as PDF
            </button>
            <button
              onClick={() => void load()}
              className="btn btn-secondary text-xs"
              aria-label="Refresh portfolio"
            >
              <RefreshCw className="h-3 w-3 mr-1" />
              ↻
            </button>
          </div>
        )}
      </div>

      {authLoading || (fetching && totalItems === 0) ? (
        <div className="mt-6">
          <Spinner label="$ compiling your portfolio…" />
        </div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => void load()} />
      ) : totalItems === 0 ? (
        <EmptyState />
      ) : (
        <div className="mt-6 space-y-4">
          <GroupCard
            title="Sprint submissions"
            icon={Code2}
            items={grouped.submissions}
            emptyHint="No submissions yet."
          />
          <GroupCard
            title="Reviews"
            icon={MessageSquare}
            items={grouped.reviews}
            emptyHint="No review summaries yet."
          />
          <GroupCard
            title="Capstones"
            icon={FileText}
            items={grouped.capstones}
            emptyHint="No capstones completed yet."
          />
          <GroupCard
            title="Certificates"
            icon={Award}
            items={grouped.certs}
            emptyHint="No certificates issued yet."
          />
        </div>
      )}
    </div>
  );
}

export default PortfolioPage;
