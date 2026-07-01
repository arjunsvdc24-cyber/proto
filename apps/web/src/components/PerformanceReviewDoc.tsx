// apps/web/src/components/PerformanceReviewDoc.tsx
//
// Phase 3C — Performance Review Doc (web view).
//
// Pulls /performance-review (Phase 3C API) and renders a Markdown-ish
// terminal card. The intern can copy the doc, or "refresh" it after
// completing more work.

import { useEffect, useState } from 'react';
import { Download, FileText, Loader2, RefreshCw } from 'lucide-react';

interface ReviewResponse {
  generatedAt: string;
  user: { name: string; company: string; track: string; level: string };
  sprint: { ordinal: number; id: string } | null;
  metrics: {
    tasksTotal: number;
    tasksDone: number;
    tasksInReview: number;
    tasksOpen: number;
    avgReviewScore: number | null;
    totalXp: number;
    standupCount: number;
    submissionCount: number;
    approvedCount: number;
  };
  standupHighlights: string[];
  managerSummary: string;
}

interface Props {
  apiFetch: (path: string, init?: RequestInit) => Promise<Response>;
}

function toMarkdown(r: ReviewResponse): string {
  const lines: string[] = [];
  lines.push(`# Performance Review`);
  lines.push('');
  lines.push(`- **Name:** ${r.user.name}`);
  lines.push(`- **Company:** ${r.user.company}`);
  lines.push(`- **Track / Level:** ${r.user.track} / ${r.user.level}`);
  if (r.sprint) lines.push(`- **Sprint:** ${r.sprint.ordinal}`);
  lines.push(`- **Generated:** ${new Date(r.generatedAt).toLocaleString()}`);
  lines.push('');
  lines.push(`## Sprint progress`);
  lines.push(
    `- ${r.metrics.tasksDone}/${r.metrics.tasksTotal} tasks done; ${r.metrics.tasksInReview} in review, ${r.metrics.tasksOpen} open.`,
  );
  lines.push(
    `- Reviews: ${r.metrics.approvedCount}/${r.metrics.submissionCount} approved${
      r.metrics.avgReviewScore ? ` (avg ${r.metrics.avgReviewScore}/5)` : ''
    }`,
  );
  lines.push(`- XP: ${r.metrics.totalXp}`);
  lines.push(`- Standups: ${r.metrics.standupCount}`);
  lines.push('');
  lines.push(`## Manager note`);
  lines.push(r.managerSummary);
  if (r.standupHighlights.length > 0) {
    lines.push('');
    lines.push(`## Standup highlights`);
    for (const s of r.standupHighlights) lines.push(`- ${s.slice(0, 240)}`);
  }
  return lines.join('\n');
}

export function PerformanceReviewDoc({ apiFetch }: Props) {
  const [data, setData] = useState<ReviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const r = await apiFetch('/performance-review');
      if (!r.ok) {
        const data = (await r.json().catch(() => ({}))) as { error?: string };
        if (r.status === 404 && data.error === 'no_active_assignment') {
          setData(null);
          return;
        }
        throw new Error(`HTTP ${r.status}`);
      }
      const data = (await r.json()) as ReviewResponse;
      setData(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'failed to load');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading && !data) {
    return (
      <div className="terminal-window" data-testid="perf-doc-loading">
        <div className="terminal-header">
          <span>$ ./perf-review --build</span>
        </div>
        <div className="p-3 flex items-center gap-2 text-xs text-ink-500 font-mono">
          <Loader2 className="h-3 w-3 animate-spin" /> building performance review…
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="terminal-window">
        <div className="terminal-header">
          <span>$ ./perf-review</span>
        </div>
        <div className="p-3 text-xs text-rose-700 font-mono">⚠ {error}</div>
      </div>
    );
  }

  if (!data) return null;

  const markdown = toMarkdown(data);

  function download() {
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `performance-review-${data?.sprint?.ordinal ?? 'current'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(markdown);
    } catch {
      /* silent */
    }
  }

  return (
    <div className="terminal-window" data-testid="perf-doc">
      <div className="terminal-header">
        <span>
          $ ./perf-review · {data.user.company} · {data.user.track}/{data.user.level}
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void load()}
            aria-label="Refresh"
            className="text-ink-500 hover:text-ink-900"
            disabled={loading}
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => void copy()}
            aria-label="Copy"
            className="text-ink-500 hover:text-ink-900"
          >
            <FileText className="h-3 w-3" />
          </button>
          <button
            onClick={download}
            aria-label="Download markdown"
            className="text-ink-500 hover:text-ink-900"
          >
            <Download className="h-3 w-3" />
          </button>
        </div>
      </div>
      <div className="p-3 space-y-2">
        <div className="grid grid-cols-2 gap-2 text-xs font-mono">
          <Stat label="tasks" value={`${data.metrics.tasksDone}/${data.metrics.tasksTotal}`} />
          <Stat label="approved" value={`${data.metrics.approvedCount}/${data.metrics.submissionCount}`} />
          <Stat
            label="avg score"
            value={data.metrics.avgReviewScore ? `${data.metrics.avgReviewScore}/5` : 'n/a'}
          />
          <Stat label="XP" value={String(data.metrics.totalXp)} />
          <Stat label="standups" value={String(data.metrics.standupCount)} />
          <Stat
            label="sprint"
            value={data.sprint ? `#${data.sprint.ordinal}` : 'none'}
          />
        </div>
        <div className="border-t border-ink-200 pt-2">
          <div className="text-[10px] uppercase text-ink-500 tracking-wider font-mono mb-1">
            manager note
          </div>
          <p className="text-xs font-mono text-ink-700 whitespace-pre-line">
            {data.managerSummary}
          </p>
        </div>
        {data.standupHighlights.length > 0 && (
          <div className="border-t border-ink-200 pt-2">
            <div className="text-[10px] uppercase text-ink-500 tracking-wider font-mono mb-1">
              recent standups
            </div>
            <ul className="text-xs font-mono space-y-1">
              {data.standupHighlights.map((s, i) => (
                <li key={i} className="text-ink-700">
                  • {s.slice(0, 200)}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-ink-200 bg-white/60 rounded p-2">
      <div className="text-[10px] uppercase text-ink-500 tracking-wider">{label}</div>
      <div className="text-sm font-medium text-ink-900">{value}</div>
    </div>
  );
}