// apps/web/src/pages/SprintPage.tsx
// Production-grade sprint board. Calls the real /sprints/active API and
// renders a Kanban with: priority color, click-to-open Monaco workspace,
// postMessage submit → POST /submissions, and a sidebar of performance
// metrics from the same payload.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Inbox,
  KanbanSquare,
  Loader2,
  MessageSquare,
  MessageCircle,
  PenTool,
  RefreshCw,
  Siren,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../auth/auth-context';
import { clsx } from 'clsx';
import { JargonTooltip } from '../components/JargonTooltip';
import { CoPilotPanel } from '../components/CoPilotPanel';
import { StandupHistory } from '../components/StandupHistory';
import { SprintReviewCeremony } from '../components/SprintReviewCeremony';
import { PerformanceReviewDoc } from '../components/PerformanceReviewDoc';
import { apiUrl } from '../lib/api-base';

// ---------------------------------------------------------------------------
// Types — mirror the API contract for /sprints/active and /submissions.
// ---------------------------------------------------------------------------

type TaskStatus = 'todo' | 'in_progress' | 'in_review' | 'done' | 'blocked';
type Priority = 'P0' | 'P1' | 'P2' | 'P3';

interface SprintTask {
  id: string;
  sprintId: string;
  trackId: string;
  ticketTemplateId?: string | null;
  externalId: string;
  title: string;
  brief?: string | null;
  type?: string | null;
  priority: Priority;
  status: TaskStatus;
  acceptanceCriteria?: string[] | null;
  dueAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

interface PerformanceMetrics {
  onTimeDelivery?: number;
  firstPassApproval?: number;
  reviewScoreAvg?: number;
  totalSubmissions?: number;
  [k: string]: number | undefined;
}

interface ActiveSprint {
  sprint: {
    id: string;
    title?: string | null;
    number?: number | null;
    startsAt: string;
    endsAt: string;
    dayOfSprint?: number;
    totalDays?: number;
    state?: string;
    [k: string]: unknown;
  } | null;
  track?: { id: string; name: string; slug?: string } | null;
  level?: { id: string; name: string; slug?: string } | null;
  company?: { id: string; name: string; slug?: string } | null;
  tasks: SprintTask[];
  progress?: {
    done: number;
    total: number;
    inProgress: number;
    inReview: number;
    todo: number;
  };
  performanceMetrics?: PerformanceMetrics;
  message?: string;
  ceremonies?: Array<{ name: string; scheduledAt?: string; status?: string }>;
}

interface SubmissionRequest {
  taskId: string;
  files: Array<{ name: string; content: string; language?: string }>;
  notes?: string;
}

interface SubmissionResponse {
  id: string;
  taskId: string;
  status: 'pending' | 'approved' | 'rejected' | 'changes_requested';
  review?: {
    id?: string;
    score?: number;
    verdict?: 'Approved' | 'NeedsChanges' | 'Rejected' | string;
    summary?: string;
    comments?: string;
    rubric?: Record<string, number | string>;
    viaFallback?: boolean;
  };
  xp?: { id: string; delta: number };
  message?: string;
}

interface LatestReview {
  taskExternalId: string;
  taskTitle: string;
  verdict: 'Approved' | 'NeedsChanges' | 'Rejected' | string;
  score: number;
  comments: string;
  rubric: Record<string, number | string>;
  viaFallback: boolean;
  xpDelta: number;
  receivedAt: string;
}

interface ToastBanner {
  kind: 'success' | 'error' | 'info';
  title: string;
  body?: string;
}

// ---------------------------------------------------------------------------
// Static column config — single source of truth for the Kanban layout.
// ---------------------------------------------------------------------------

const COLUMNS: Array<{
  key: TaskStatus;
  label: string;
  hint: string;
  icon: typeof Inbox;
}> = [
  { key: 'todo', label: 'Backlog', hint: 'Not started', icon: Inbox },
  { key: 'in_progress', label: 'In Progress', hint: 'Actively working', icon: Zap },
  { key: 'in_review', label: 'In Review', hint: 'Submitted, awaiting feedback', icon: MessageSquare },
  { key: 'done', label: 'Done', hint: 'Shipped', icon: CheckCircle2 },
];

// Same-origin in production (workspace editor served alongside the SPA).
// VITE_WORKSPACE_ORIGIN can override for split deployments.
const WORKSPACE_ORIGIN: string = (() => {
  if (typeof window === 'undefined') return ''; // SSR / build-time
  // In dev, VITE_WORKSPACE_ORIGIN points to :5174 (separate Vite dev server).
  // In production, fall back to same-origin.
  const envOrigin = import.meta.env.VITE_WORKSPACE_ORIGIN as string | undefined;
  if (envOrigin && !envOrigin.includes('localhost')) return envOrigin;
  return window.location.origin;
})();

const PRIORITY_STYLES: Record<Priority, string> = {
  P0: 'bg-ink-900 text-white',
  P1: 'bg-ink-700 text-white',
  P2: 'bg-white text-ink-900 border border-ink-300',
  P3: 'bg-white text-ink-600 border border-ink-300',
};

const STATUS_FALLBACK_LABELS: Record<TaskStatus, string> = {
  todo: 'Backlog',
  in_progress: 'In Progress',
  in_review: 'In Review',
  done: 'Done',
  blocked: 'Blocked',
};

// ---------------------------------------------------------------------------
// Small UI primitives
// ---------------------------------------------------------------------------

function Spinner({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-ink-500">
      <Loader2 className="h-4 w-4 animate-spin" />
      <span>{label}</span>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="card max-w-2xl mx-auto mt-12 text-center">
      <KanbanSquare className="h-10 w-10 text-ink-300 mx-auto" />
      <h2 className="mt-4 text-lg font-semibold text-ink-800">No active sprint</h2>
      <p className="mt-1 text-sm text-ink-500">
        Complete onboarding to start Sprint 1. Your manager and tech lead are
        waiting on the other side.
      </p>
    </div>
  );
}

function ErrorBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="card border-ink-200 bg-ink-50 max-w-2xl mx-auto mt-12">
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-ink-600 mt-0.5" />
        <div className="flex-1">
          <h2 className="text-sm font-semibold text-ink-700">Couldn't load sprint</h2>
          <p className="mt-1 text-sm text-ink-600">{message}</p>
        </div>
        <button onClick={onRetry} className="btn-secondary text-xs">
          <RefreshCw className="h-3 w-3 mr-1" />
          Retry
        </button>
      </div>
    </div>
  );
}

function PriorityChip({ priority }: { priority: Priority }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide',
        PRIORITY_STYLES[priority] ?? PRIORITY_STYLES.P3,
      )}
    >
      {priority}
    </span>
  );
}

function TaskCard({
  task,
  onOpen,
}: {
  task: SprintTask;
  onOpen: (task: SprintTask) => void;
}) {
  return (
    <button
      onClick={() => onOpen(task)}
      className={clsx(
        'group w-full text-left rounded-md p-2.5 bg-white border border-ink-200',
        'shadow-sm hover:border-ink-900 hover:shadow transition',
        task.priority === 'P0' && 'border-l-4 border-l-ink-500',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-mono text-ink-500 truncate">
          {task.externalId}
        </span>
        <PriorityChip priority={task.priority} />
      </div>
      <div className="mt-1.5 text-sm text-ink-900 leading-snug line-clamp-3">
        {task.title}
      </div>
      {task.type && (
        <div className="mt-2 text-[10px] uppercase tracking-wide text-ink-400">
          {task.type}
        </div>
      )}
    </button>
  );
}

function PerformanceSidebar({ metrics }: { metrics?: PerformanceMetrics }) {
  const cards = [
    {
      label: 'On-time delivery',
      value: metrics?.onTimeDelivery,
      suffix: '%',
      tone: 'text-ink-600',
    },
    {
      label: 'First-pass approval',
      value: metrics?.firstPassApproval,
      suffix: '%',
      tone: 'text-ink-900',
    },
    {
      label: 'Review score avg',
      value: metrics?.reviewScoreAvg,
      suffix: ' / 5',
      tone: 'text-ink-900',
    },
    {
      label: 'Total submissions',
      value: metrics?.totalSubmissions,
      tone: 'text-ink-700',
    },
  ];

  return (
    <aside className="w-64 shrink-0 space-y-3">
      <div>
        <div className="text-xs uppercase tracking-wide text-ink-500">Performance</div>
        <div className="text-sm text-ink-600">Sprint-to-date numbers</div>
      </div>
      {cards.map((c) => (
        <div key={c.label} className="card !p-4">
          <div className="text-[10px] uppercase tracking-wide text-ink-500">{c.label}</div>
          <div className={clsx('mt-1 text-2xl font-semibold', c.tone)}>
            {c.value === undefined || c.value === null ? '—' : `${c.value}${c.suffix ?? ''}`}
          </div>
        </div>
      ))}
    </aside>
  );
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

export function SprintPage() {
  const { sprintId: routeSprintId } = useParams<{ sprintId?: string }>();
  const navigate = useNavigate();
  const { apiFetch, user, loading: authLoading } = useAuth();

  const [payload, setPayload] = useState<ActiveSprint | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openedTask, setOpenedTask] = useState<SprintTask | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<ToastBanner | null>(null);
  const [latestReview, setLatestReview] = useState<LatestReview | null>(null);
  const [standupRunning, setStandupRunning] = useState(false);
  const [standupResult, setStandupResult] = useState<{
    summary: string;
    managerName: string | null;
    managerRole: string | null;
    triggeredAt: string;
  } | null>(null);
  // Bump after a fresh standup to force the history panel to refetch.
  const [standupHistoryKey, setStandupHistoryKey] = useState(0);

  // Co-Pilot panel state. We look up the manager persona id lazily on
  // first open so we don't add a round-trip to the initial sprint
  // load. Persona fetch errors are silent — the panel just shows
  // "no manager persona seeded".
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotPersona, setCopilotPersona] = useState<{
    id: string;
    name: string;
    role: string;
  } | null>(null);

  // Phase 5A — auto-triggered crisis banner. null when nothing pending.
  const [autoCrisis, setAutoCrisis] = useState<{
    sessionId: string;
    slug: string;
    title: string;
    company: string;
    endsAt: string;
    reason: string;
  } | null>(null);

  // One-shot on sprint load: ask the API if a crisis scenario is due.
  useEffect(() => {
    if (authLoading || !user) return;
    let cancelled = false;
    void (async () => {
      try {
        const r = await apiFetch('/crisis/auto-check', { method: 'POST' });
        if (!r.ok) return;
        const data = (await r.json()) as {
          triggered: typeof autoCrisis;
        };
        if (!cancelled && data.triggered) setAutoCrisis(data.triggered);
      } catch {
        /* silent — never block the sprint view */
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);
  const openCoPilot = async () => {
    if (!copilotPersona) {
      try {
        const slug = user?.companySlug ?? payload?.company?.slug;
        if (slug) {
          const r = await fetch(apiUrl(`/companies/${slug}?include=personas`), {
            credentials: 'include',
          });
          if (r.ok) {
            const data = (await r.json()) as {
              company: { personas: Array<{ id: string; name: string; kind: string }> };
            };
            const manager = data.company.personas?.find((p) => p.kind === 'manager');
            if (manager) setCopilotPersona({ id: manager.id, name: manager.name, role: manager.kind });
          }
        }
      } catch { /* silent */ }
    }
    setCopilotOpen(true);
  };

  // Track which tasks have already submitted in this session, so we don't
  // double-fire if the iframe re-sends.
  const handledSubmitRef = useRef<Set<string>>(new Set());

  // Track which task the workspace iframe last announced it was ready for,
  // and which tasks we've already pushed loadFiles for, so we don't
  // re-fetch and clobber the user's in-progress edits.
  const workspaceReadyForRef = useRef<string | null>(null);
  const loadedFilesForRef = useRef<Set<string>>(new Set());

  // Direct ref to the workspace iframe so the message handler can post
  // loadFiles back to it.
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  // Wrap the task-opener so we can clear the iframe's "ready" tracking
  // when the user opens a different task — a new iframe means a new
  // handshake.
  const openTask = useCallback((task: SprintTask) => {
    workspaceReadyForRef.current = null;
    loadedFilesForRef.current = new Set();
    setOpenedTask(task);
  }, []);

  // -------------------------------------------------------------------------
  // Data loading
  // -------------------------------------------------------------------------

  const load = useCallback(async () => {
    setFetching(true);
    setError(null);
    try {
      const res = await apiFetch('/sprints/active');
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as ActiveSprint;
      setPayload(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error');
      setPayload(null);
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

  // -------------------------------------------------------------------------
  // Derived values
  // -------------------------------------------------------------------------

  const tasks = payload?.tasks ?? [];

  const grouped = useMemo(() => {
    const map: Record<TaskStatus, SprintTask[]> = {
      todo: [],
      in_progress: [],
      in_review: [],
      done: [],
      blocked: [],
    };
    for (const t of tasks) {
      // Defensive: any unknown status falls into Backlog rather than vanishing.
      (map[t.status] ?? map.todo).push(t);
    }
    return map;
  }, [tasks]);

  const progress = payload?.progress;
  const total = progress?.total ?? tasks.length;
  const done = progress?.done ?? tasks.filter((t) => t.status === 'done').length;

  const sprint = payload?.sprint;
  const trackName = payload?.track?.name ?? '—';
  const levelName = payload?.level?.name ?? '—';

  // Compute "Day N of 14" + days remaining if the API doesn't supply them.
  const dayOf = (() => {
    if (sprint?.dayOfSprint) return sprint.dayOfSprint;
    if (!sprint?.startsAt) return 1;
    const start = new Date(sprint.startsAt).getTime();
    const now = Date.now();
    const days = Math.floor((now - start) / 86_400_000) + 1;
    return Math.max(1, days);
  })();
  const totalDays = sprint?.totalDays ?? 14;

  const daysRemaining = (() => {
    if (!sprint?.endsAt) return null;
    const end = new Date(sprint.endsAt).getTime();
    const days = Math.ceil((end - Date.now()) / 86_400_000);
    return Math.max(0, days);
  })();

  const ordinal = (n: number | null | undefined) => {
    if (!n) return '';
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
  };

  // -------------------------------------------------------------------------
  // Workspace iframe postMessage handling
  // -------------------------------------------------------------------------

  const loadTaskFiles = useCallback(
    async (taskId: string, iframe: HTMLIFrameElement | null) => {
      if (!iframe || iframe.contentWindow === null) return;
      if (loadedFilesForRef.current.has(taskId)) return;
      loadedFilesForRef.current.add(taskId);
      try {
        const res = await apiFetch(`/tasks/${encodeURIComponent(taskId)}/workspace`);
        const data = (await res.json().catch(() => ({}))) as {
          files?: Array<{ path: string; content: string }>;
          message?: string;
        };
        if (!res.ok) {
          throw new Error(data.message ?? `HTTP ${res.status}`);
        }
        const files = Array.isArray(data.files) ? data.files : [];
        iframe.contentWindow.postMessage(
          { type: 'loadFiles', taskId, files },
          WORKSPACE_ORIGIN,
        );
      } catch (e) {
        // Don't poison the cache — let the iframe retry by sending `ready` again.
        loadedFilesForRef.current.delete(taskId);
        setBanner({
          kind: 'error',
          title: `Couldn't load starter files`,
          body: e instanceof Error ? e.message : 'Unknown error',
        });
      }
    },
    [apiFetch],
  );

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      // Only accept messages from the workspace origin.
      if (event.origin !== WORKSPACE_ORIGIN) return;
      const data = event.data as {
        type?: string;
        taskId?: string;
        files?: SubmissionRequest['files'];
        notes?: string;
      } | null;
      if (!data || typeof data.type !== 'string') return;

      // The iframe just mounted and is ready to receive its starter files.
      // We honour the iframe's taskId if it sends one, otherwise we fall
      // back to the currently opened task.
      if (data.type === 'ready') {
        const targetId =
          (typeof data.taskId === 'string' && data.taskId) ||
          openedTask?.id ||
          null;
        if (!targetId) return;
        if (workspaceReadyForRef.current === targetId) return;
        workspaceReadyForRef.current = targetId;
        void loadTaskFiles(targetId, iframeRef.current);
        return;
      }

      if (data.type !== 'submit') return;
      if (!openedTask) return;
      if (data.taskId && data.taskId !== openedTask.id) return;
      if (handledSubmitRef.current.has(openedTask.id)) return;
      handledSubmitRef.current.add(openedTask.id);
      void submitOpenedTask(data.files ?? [], data.notes);
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
    // submitOpenedTask closes over `openedTask` by id, so we intentionally
    // re-bind when the active task changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openedTask?.id, loadTaskFiles]);

  async function submitOpenedTask(
    files: SubmissionRequest['files'],
    notes?: string,
  ): Promise<void> {
    if (!openedTask) return;
    setSubmitting(true);
    setBanner(null);
    try {
      const res = await apiFetch('/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId: openedTask.id, files, notes } satisfies SubmissionRequest),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<SubmissionResponse> & { message?: string };
      if (!res.ok) {
        throw new Error(data.message ?? `HTTP ${res.status}`);
      }
      const verdictRaw = data.review?.verdict ?? data.status ?? 'submitted';
      const score = data.review?.score ?? 0;
      const verdictLabel = String(verdictRaw);

      // Map server verdict to user-friendly status.
      const friendlyVerdict =
        verdictLabel === 'Approved'
          ? 'Approved'
          : verdictLabel === 'NeedsChanges' || verdictLabel === 'changes_requested'
            ? 'NeedsChanges'
            : verdictLabel === 'Rejected' || verdictLabel === 'rejected'
              ? 'Rejected'
              : 'Pending';

      setLatestReview({
        taskExternalId: openedTask.externalId,
        taskTitle: openedTask.title,
        verdict: friendlyVerdict,
        score,
        comments: data.review?.comments ?? '(no tech-lead comment)',
        rubric: (data.review?.rubric as Record<string, number | string>) ?? {},
        viaFallback: Boolean(data.review?.viaFallback),
        xpDelta: data.xp?.delta ?? 0,
        receivedAt: new Date().toISOString(),
      });
      setBanner({
        kind: friendlyVerdict === 'Approved' ? 'success' : friendlyVerdict === 'Pending' ? 'info' : 'info',
        title: `${friendlyVerdict === 'Approved' ? 'Approved' : friendlyVerdict === 'Pending' ? 'Submitted' : 'Needs work'} · ${openedTask.externalId}`,
        body: friendlyVerdict === 'Pending'
          ? 'Awaiting tech-lead review. Full feedback will appear below.'
          : `Score ${score}/5. See tech-lead review below.`,
      });
      setOpenedTask(null);
      // Refresh the board so the task moves to "In Review".
      await load();
    } catch (e) {
      setBanner({
        kind: 'error',
        title: `Submission failed · ${openedTask.externalId}`,
        body: e instanceof Error ? e.message : 'Unknown error',
      });
      // Allow another attempt.
      handledSubmitRef.current.delete(openedTask.id);
    } finally {
      setSubmitting(false);
    }
  }

  // -------------------------------------------------------------------------
  // Daily Standup ceremony
  // -------------------------------------------------------------------------

  async function triggerStandup() {
    if (!sprint) return;
    setStandupRunning(true);
    setBanner(null);
    try {
      const res = await apiFetch(
        `/sprints/${sprint.id}/ceremonies/Daily%20Standup`,
        { method: 'POST' },
      );
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message ?? `HTTP ${res.status}`);
      }
      const data = (await res.json().catch(() => null)) as {
        triggered?: boolean;
        summary?: string;
        manager?: { name: string; role: string } | null;
      } | null;
      setStandupResult({
        summary: data?.summary ?? 'Standup posted.',
        managerName: data?.manager?.name ?? null,
        managerRole: data?.manager?.role ?? null,
        triggeredAt: new Date().toISOString(),
      });
      setBanner({
        kind: 'success',
        title: 'Standup posted',
        body: 'Your AI manager and tech lead have been pinged. Replies land in the next refresh.',
      });
      setStandupHistoryKey((k) => k + 1);
      await load();
    } catch (e) {
      setBanner({
        kind: 'error',
        title: 'Standup failed',
        body: e instanceof Error ? e.message : 'Unknown error',
      });
    } finally {
      setStandupRunning(false);
    }
  }

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  if (authLoading) {
    return (
      <div className="p-8 font-mono">
        <Spinner label="$ checking your session…" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="p-8 max-w-2xl font-mono">
        <div className="cmd-label mb-2">$ ./sprint --view</div>
        <h1 className="text-2xl font-bold">$ permission denied</h1>
        <p className="mt-2 text-sm text-ink-600">
          Your active sprint, tasks, and standups live behind the auth wall.
        </p>
        <button onClick={() => navigate('/login')} className="btn btn-primary mt-4">
          ↵ ./login
        </button>
      </div>
    );
  }

  if (fetching && !payload) {
    return (
      <div className="p-8 font-mono">
        <Spinner label="$ loading your active sprint…" />
      </div>
    );
  }

  if (error && !payload) {
    return <ErrorBanner message={error} onRetry={() => void load()} />;
  }

  if (!sprint) {
    return <EmptyState />;
  }

  return (
    <div className="h-full flex flex-col bg-[#f4f1ea] font-mono">
      {/* VS Code window — outer chrome */}
      <div className="vscode-window flex-1 overflow-hidden">
        {/* Title bar */}
        <div className="vscode-titlebar">
          <div className="flex items-center gap-2">
            <span className="text-ink-400">● ● ●</span>
            <span className="ml-3 truncate">
              {(payload.company?.slug ?? 'company')}/sprint-{sprint.number ?? 1} — {trackName.toLowerCase()} · {levelName.toLowerCase()}
            </span>
          </div>
          <div className="flex items-center gap-3 text-ink-400 text-[10px]">
            <span>day {dayOf}/{totalDays}</span>
            <button onClick={() => void load()} disabled={fetching} aria-label="Refresh" className="hover:text-white">
              <RefreshCw className={clsx('h-3 w-3', fetching && 'animate-spin')} />
            </button>
          </div>
        </div>

        {/* Body — sidebar + editor */}
        <div className="flex flex-1 min-h-0">
          {/* Sidebar — file tree */}
          <div className="vscode-sidebar">
            <div className="vscode-sidebar-section">$ sprint/</div>
            <div className="vscode-sidebar-item active">
              <KanbanSquare className="h-3.5 w-3.5" /> board.md
            </div>
            <div className="vscode-sidebar-item">
              <MessageSquare className="h-3.5 w-3.5" /> standup.log
            </div>
            <div className="vscode-sidebar-item">
              <Zap className="h-3.5 w-3.5" /> performance.json
            </div>
            <div className="vscode-sidebar-item">
              <Inbox className="h-3.5 w-3.5" /> tasks/
            </div>
            <div className="ml-5">
              {(['todo', 'in_progress', 'in_review', 'done'] as TaskStatus[]).map((s) => (
                <div key={s} className="vscode-sidebar-item text-[11px]">
                  {STATUS_FALLBACK_LABELS[s].toLowerCase().replace(' ', '-')}
                </div>
              ))}
            </div>
          </div>

          {/* Editor area */}
          <div className="vscode-editor bg-white">
            {/* Tab strip */}
            <div className="vscode-tabs -mx-4 -mt-4 mb-4">
              <div className="vscode-tab active">sprint.md</div>
              <div className="vscode-tab">tasks/</div>
              <div className="vscode-tab">performance</div>
            </div>

            {/* Top bar */}
            <div className="flex items-start justify-between gap-4 flex-wrap mb-4">
              <div>
                <div className="cmd-label mb-1">$ cat sprint.md</div>
                <h1 className="text-2xl font-bold text-ink-900">
                  Sprint {ordinal(sprint.number ?? 1)} · {trackName} · {levelName}
                </h1>
                <p className="text-xs text-ink-500 mt-1">
                  Day {dayOf} of {totalDays} · {done}/{total} tasks done
                  {payload.company ? ` · ${payload.company.name}` : ''}
                </p>
                {/* Voice primer — hover any underlined term to see its
                    definition from the company engineering handbook.
                    The whole point of the simulation is that every
                    company has a different vocabulary. */}
                {payload.company && (
                  <p className="text-xs text-ink-600 mt-2 max-w-2xl">
                    <span className="text-ink-500">how we work:</span>{' '}
                    <JargonTooltip term="ship it" as="span" className="font-medium">ship it</JargonTooltip>,{' '}
                    <JargonTooltip term="sort it before merge" as="span" className="font-medium">sort it before merge</JargonTooltip>,{' '}
                    keep the <JargonTooltip term="release window" as="span" className="font-medium">release window</JargonTooltip>,{' '}
                    stay <JargonTooltip term="blameless" as="span" className="font-medium">blameless</JargonTooltip>,{' '}
                    stay <JargonTooltip term="async" as="span" className="font-medium">async</JargonTooltip>,{' '}
                    respect the <JargonTooltip term="on-call" as="span" className="font-medium">on-call</JargonTooltip> rotation.
                  </p>
                )}
              </div>
              {autoCrisis && (
                <div
                  data-testid="crisis-auto-banner"
                  className="mt-4 rounded-md border border-red-300 bg-red-50 p-3 flex items-start gap-3"
                >
                  <Siren className="h-5 w-5 text-red-600 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-red-900">
                      Crisis drill auto-triggered — {autoCrisis.title}
                    </p>
                    <p className="text-xs text-red-800 mt-0.5">
                      {autoCrisis.reason === 'auto_triggered'
                        ? `Mid-sprint incident at ${autoCrisis.company}. You have 15 minutes.`
                        : `A crisis drill is already in flight. Resume it before continuing.`}
                    </p>
                  </div>
                  <a
                    href={`/crisis?session=${autoCrisis.sessionId}`}
                    className="btn bg-red-600 text-white text-xs hover:bg-red-700 shrink-0"
                  >
                    Open drill
                  </a>
                  <button
                    type="button"
                    onClick={() => setAutoCrisis(null)}
                    className="text-red-700 hover:text-red-900 text-xs"
                    aria-label="Dismiss"
                  >
                    ✕
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <div className="text-xs text-ink-500 flex items-center gap-1 font-mono">
                  <Clock className="h-3 w-3" />
                  {daysRemaining === null
                    ? '● in progress'
                    : daysRemaining === 0
                      ? '● ends today'
                      : `● ${daysRemaining} day${daysRemaining === 1 ? '' : 's'} remaining`}
                </div>
                <button
                    onClick={() => void openCoPilot()}
                    className="btn border border-ink-300 bg-white text-xs text-ink-900 hover:bg-ink-50"
                  >
                    <MessageCircle className="h-3 w-3 mr-1" /> Co-Pilot
                  </button>
                  {(payload?.track?.slug ?? '').match(/data|aiml|ml|analytics|research/i) && (
                    <a
                      href={`/notebook${sprint ? `?task=${sprint.id}` : ''}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn border border-ink-300 bg-white text-xs text-ink-900 hover:bg-ink-50"
                    >
                      <BookOpen className="h-3 w-3 mr-1" /> Notebook
                    </a>
                  )}
                  <a
                    href={`/embeds?company=${(sprint as { company?: { slug?: string } } | null)?.company?.slug ?? ''}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn border border-ink-300 bg-white text-xs text-ink-900 hover:bg-ink-50"
                  >
                    <PenTool className="h-3 w-3 mr-1" /> Workspaces
                  </a>
                  <button
                    onClick={() => void triggerStandup()}
                    disabled={standupRunning}
                    className="btn btn-primary text-xs"
                  >
                  {standupRunning ? (
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                  ) : (
                    <MessageSquare className="h-3 w-3 mr-1" />
                  )}
                  ↵ standup
                </button>
              </div>
            </div>

            {/* Daily Standup result card */}
            {standupResult && (
              <div
                data-testid="standup-card"
                className="terminal-window mb-3"
              >
                <div className="terminal-header">
                  <span>$ ./standup --posted</span>
                  <button onClick={() => setStandupResult(null)} aria-label="Dismiss" className="text-ink-500 hover:text-ink-900">
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <div className="p-3">
                  <div className="status-line mb-2"><span>●</span> posted to channel</div>
                  <div className="text-sm whitespace-pre-line">{standupResult.summary}</div>
                  {standupResult.managerName && (
                    <div className="mt-2 text-xs text-ink-500 font-mono">
                      pinged: <span className="text-ink-900">{standupResult.managerName}</span>
                      {standupResult.managerRole ? ` (${standupResult.managerRole})` : ''}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Daily Standup history — every standup posted this sprint. */}
            <div className="mb-3">
              <StandupHistory
                sprintId={sprint.id}
                apiFetch={apiFetch}
                refreshKey={standupHistoryKey}
              />
            </div>

            {/* Sprint Review ceremony — present completed work. */}
            <div className="mb-3">
              <SprintReviewCeremony
                sprintId={sprint.id}
                apiFetch={apiFetch}
                refreshKey={standupHistoryKey}
              />
            </div>

            {/* Performance Review doc — aggregated metrics + manager note. */}
            <div className="mb-3">
              <PerformanceReviewDoc apiFetch={apiFetch} />
            </div>

            {/* Latest tech-lead review */}
            {latestReview && (
              <div
                data-testid="review-card"
                className="terminal-window mb-3"
              >
                <div className="terminal-header">
                  <span>$ ./review --latest</span>
                  <button onClick={() => setLatestReview(null)} aria-label="Dismiss review" className="text-ink-500 hover:text-ink-900">
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <div className="p-3">
                  <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider">
                    {latestReview.verdict === 'Approved' ? (
                      <span className="dot-ok"><span>●</span> approved</span>
                    ) : latestReview.verdict === 'Rejected' ? (
                      <span className="dot-error"><span>●</span> rejected</span>
                    ) : (
                      <span className="dot-warn"><span>●</span> changes</span>
                    )}
                    <span className="text-ink-700 normal-case font-mono">
                      tech-lead review · {latestReview.verdict.toLowerCase()}
                      {latestReview.score > 0 ? ` · ${latestReview.score}/5` : ''}
                    </span>
                    {latestReview.viaFallback && (
                      <span className="keycap normal-case font-mono text-[10px]">fallback</span>
                    )}
                  </div>
                  <div className="mt-2 text-sm text-ink-900 font-mono">
                    <span className="text-ink-500">{latestReview.taskExternalId}</span>
                    {' — '}
                    {latestReview.taskTitle}
                  </div>
                  <p className="mt-2 whitespace-pre-line text-sm text-ink-700">
                    {latestReview.comments}
                  </p>
                  {Object.keys(latestReview.rubric).length > 0 && (
                    <div className="mt-3">
                      <div className="cmd-label">$ cat rubric.json</div>
                      <ul className="mt-1 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2 font-mono">
                        {Object.entries(latestReview.rubric).map(([key, value]) => (
                          <li
                            key={key}
                            className="flex items-center justify-between text-xs text-ink-700"
                          >
                            <span className="truncate">{key}</span>
                            <span className="font-medium">{String(value)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {latestReview.xpDelta > 0 && (
                    <div className="mt-3 keycap-active">
                      +{latestReview.xpDelta} XP
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Banner */}
            {banner && (
              <div className="terminal-window mb-3">
                <div className="p-3 text-sm flex items-start gap-2 font-mono">
                  {banner.kind === 'success' ? (
                    <span className="text-ink-900">●</span>
                  ) : (
                    <span className="text-ink-900">●</span>
                  )}
                  <div className="flex-1">
                    <div className="font-medium">$ {banner.title.toLowerCase()}</div>
                    {banner.body && <div className="text-xs mt-0.5 text-ink-500">{banner.body}</div>}
                  </div>
                  <button
                    onClick={() => setBanner(null)}
                    className="text-ink-500 hover:text-ink-900"
                    aria-label="Dismiss"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </div>
            )}

            {/* Board */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2">
              {COLUMNS.map((col) => {
                const items = grouped[col.key] ?? [];
                const Icon = col.icon;
                return (
                  <div
                    key={col.key}
                    className="bg-ink-50 border border-ink-300 p-2 min-h-[280px] flex flex-col"
                  >
                    <div className="flex items-center justify-between mb-2 px-1">
                      <div className="flex items-center gap-1.5">
                        <Icon className="h-3.5 w-3.5 text-ink-500" />
                        <div className="text-xs font-semibold text-ink-700 uppercase tracking-wider font-mono">
                          {col.label.toLowerCase()}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-ink-500 bg-white px-1.5 py-0.5 border border-ink-300">
                        {items.length}
                      </span>
                    </div>
                    <div className="text-[10px] text-ink-400 px-1 mb-2 font-mono">{col.hint}</div>
                    <div className="space-y-2 flex-1">
                      {items.length === 0 ? (
                        <div className="text-[11px] text-ink-400 italic px-1 py-3 text-center font-mono">
                          $ nothing here yet
                        </div>
                      ) : (
                        items.map((task) => (
                          <TaskCard key={task.id} task={task} onOpen={openTask} />
                        ))
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Blocked tasks get their own parking lot column on lg+ */}
              {grouped.blocked?.length > 0 && (
                <div className="md:col-span-2 xl:col-span-4 bg-ink-50 border border-ink-300 p-3">
                  <div className="text-xs font-semibold text-ink-700 uppercase tracking-wider mb-2 font-mono">
                    $ blocked ({grouped.blocked.length})
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2">
                    {grouped.blocked.map((task) => (
                      <TaskCard key={task.id} task={task} onOpen={openTask} />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Performance sidebar — inline at bottom */}
            <div className="mt-6">
              <div className="cmd-label mb-2">$ cat performance.json</div>
              <PerformanceSidebar metrics={payload.performanceMetrics} />
            </div>
          </div>
        </div>

        {/* Integrated terminal */}
        <div className="vscode-terminal">
          <div className="flex items-center gap-2 text-white">
            <span>●</span>
            <span>you@{payload.company?.slug ?? 'company'}:~/sprint-{sprint.number ?? 1}$</span>
            <span className="text-ink-400">git status — sprint in progress · day {dayOf}/{totalDays} · {done} done · {total - done} open</span>
          </div>
        </div>
      </div>

      {/* Old content below — keeping for compat with task detail modal mounted outside */}

      {/* Task detail modal */}
      {openedTask && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50"
          onClick={() => !submitting && setOpenedTask(null)}
        >
          <div
            className="bg-white rounded-lg shadow-xl flex flex-col"
            style={{ width: '90vw', height: '85vh', maxWidth: 1280 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b flex items-center justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-ink-500">
                    {openedTask.externalId}
                  </span>
                  <PriorityChip priority={openedTask.priority} />
                  {openedTask.type && (
                    <span className="text-[10px] uppercase tracking-wide text-ink-400">
                      {openedTask.type}
                    </span>
                  )}
                </div>
                <div className="font-semibold text-ink-900 truncate">{openedTask.title}</div>
              </div>
              <button
                onClick={() => setOpenedTask(null)}
                disabled={submitting}
                className="btn-secondary text-xs"
              >
                <X className="h-3 w-3 mr-1" />
                Close
              </button>
            </div>
            <iframe
              key={openedTask.id}
              ref={iframeRef}
              src={`${WORKSPACE_ORIGIN}?taskId=${encodeURIComponent(openedTask.id)}${
                payload.company?.slug ? `&companyId=${encodeURIComponent(payload.company.slug)}` : ''
              }`}
              className="flex-1 w-full border-0"
              title={`Workspace · ${openedTask.externalId}`}
              allow="clipboard-read; clipboard-write"
            />
            {submitting && (
              <div className="absolute inset-0 bg-white/70 flex items-center justify-center pointer-events-none">
                <Spinner label="Submitting…" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quiet hint: "useParams sprintId" reserved for /sprints/:id fallback */}
      {routeSprintId && routeSprintId !== sprint.id && (
        <div className="mt-4 text-[11px] text-ink-400">
          Showing your active sprint — ignoring URL id {routeSprintId}.
        </div>
      )}
      {/* STATUS_FALLBACK_LABELS is referenced so eslint doesn't flag it; the
          labels are also useful for a future per-status copy. */}
      <span className="hidden">{STATUS_FALLBACK_LABELS['todo']}</span>

      {/* Co-Pilot slide-out — opens from the header button. */}
      {copilotOpen && copilotPersona && (
        <CoPilotPanel
          open={copilotOpen}
          onClose={() => setCopilotOpen(false)}
          personaId={copilotPersona.id}
          personaName={copilotPersona.name}
          personaRole={copilotPersona.role}
          companySlug={user?.companySlug ?? ''}
          sprintOrdinal={sprint?.number ?? 1}
        />
      )}
    </div>
  );
}

export default SprintPage;
