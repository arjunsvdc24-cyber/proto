// apps/web/src/pages/CapstonePage.tsx
// W6.2B — Capstone view: shows the user's active capstone(s) and submission flow.
// Talks to GET /capstones/mine and POST /capstones/:id/submit.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Loader2, RefreshCw, Send } from 'lucide-react';
import { useAuth } from '../auth/auth-context';

interface Capstone {
  id: string;
  status: 'not_started' | 'in_progress' | 'submitted' | 'passed' | 'failed';
  tier?: 'pass' | 'merit' | 'distinction';
  title: string;
  brief: string;
  acceptanceCriteria: string[];
  assignmentId: string;
  submittedAt: string | null;
  score: number | null;
  certificateId?: string;
}

const STATUS_LABEL: Record<Capstone['status'], string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  submitted: 'Submitted — awaiting review',
  passed: 'Passed',
  failed: 'Needs another pass',
};

export function CapstonePage() {
  const { accessToken, apiFetch } = useAuth();
  const [list, setList] = useState<Capstone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<string | null>(null);

  const fetchMine = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const r = await apiFetch('/capstones/mine');
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = (await r.json()) as { capstones: Capstone[] };
      setList(data.capstones ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [accessToken, apiFetch]);

  useEffect(() => {
    void fetchMine();
  }, [fetchMine]);

  const handleSubmit = useCallback(
    async (capstoneId: string) => {
      if (!accessToken) return;
      setSubmitting(capstoneId);
      try {
        const r = await apiFetch(`/capstones/${capstoneId}/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notes: 'Submitted from capstone page' }),
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        await fetchMine();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Submit failed');
      } finally {
        setSubmitting(null);
      }
    },
    [accessToken, apiFetch, fetchMine],
  );

  const summary = useMemo(() => {
    const passed = list.filter((c) => c.status === 'passed').length;
    const inProgress = list.filter((c) => c.status === 'in_progress').length;
    return { total: list.length, passed, inProgress };
  }, [list]);

  return (
    <div className="mx-auto max-w-5xl p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Award className="h-6 w-6" /> Capstones
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            The end-of-engagement project. Pass it to receive a blockchain-verified
            certificate.
          </p>
        </div>
        <button
          onClick={() => void fetchMine()}
          className="flex items-center gap-1 rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
          aria-label="Refresh capstones"
        >
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>

      <div className="mb-6 grid grid-cols-3 gap-4">
        <div className="rounded-lg border bg-card p-4">
          <div className="text-xs uppercase text-muted-foreground">Total</div>
          <div className="mt-1 text-2xl font-bold">{summary.total}</div>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <div className="text-xs uppercase text-muted-foreground">In progress</div>
          <div className="mt-1 text-2xl font-bold text-amber-500">
            {summary.inProgress}
          </div>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <div className="text-xs uppercase text-muted-foreground">Passed</div>
          <div className="mt-1 text-2xl font-bold text-emerald-500">
            {summary.passed}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 p-8 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </div>
      ) : error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-md border bg-muted/30 p-8 text-center text-sm text-muted-foreground">
          No capstones yet. They'll appear here when you finish a track.
        </div>
      ) : (
        <ul className="space-y-4">
          {list.map((c) => (
            <li
              key={c.id}
              className="rounded-lg border bg-card p-5 shadow-sm"
            >
              <div className="mb-2 flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">{c.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{c.brief}</p>
                </div>
                <div className="flex items-center gap-2">
                  {c.status === 'passed' ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  ) : null}
                  <span
                    className={
                      'rounded-full px-2.5 py-0.5 text-xs font-medium ' +
                      (c.status === 'passed'
                        ? 'bg-emerald-500/10 text-emerald-600'
                        : c.status === 'failed'
                        ? 'bg-destructive/10 text-destructive'
                        : c.status === 'submitted'
                        ? 'bg-blue-500/10 text-blue-600'
                        : 'bg-muted text-muted-foreground')
                    }
                  >
                    {STATUS_LABEL[c.status]}
                  </span>
                  {c.tier ? (
                    <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-600">
                      Tier: {c.tier}
                    </span>
                  ) : null}
                </div>
              </div>

              {c.acceptanceCriteria.length > 0 ? (
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                    Acceptance criteria ({c.acceptanceCriteria.length})
                  </summary>
                  <ul className="ml-5 mt-2 list-disc space-y-1 text-foreground/80">
                    {c.acceptanceCriteria.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </details>
              ) : null}

              {c.submittedAt ? (
                <div className="mt-3 text-xs text-muted-foreground">
                  Submitted {new Date(c.submittedAt).toLocaleString()}
                  {c.score != null ? ` · Score ${c.score}` : ''}
                </div>
              ) : null}

              {c.status === 'not_started' || c.status === 'in_progress' ? (
                <div className="mt-4 flex items-center gap-2">
                  <button
                    disabled={submitting === c.id}
                    onClick={() => void handleSubmit(c.id)}
                    className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {submitting === c.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Submit capstone
                  </button>
                  <span className="text-xs text-muted-foreground">
                    Once submitted, an AI tech lead will score your work.
                  </span>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
