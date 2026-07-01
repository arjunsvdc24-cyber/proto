// apps/web/src/components/StandupHistory.tsx
//
// Phase 3A — Daily Standup history view.
//
// Shows every standup the user has posted in the current sprint, oldest
// at the top. Each row is a single thread day with the manager prompt
// (role: user) and the persona reply (role: assistant).
//
// The thread is per-user-per-sprint, tagged context.kind === 'standup'
// by the API; we fetch via GET /sprints/:id/standups.

import { useEffect, useState } from 'react';
import { Calendar, Loader2, MessageSquare, User } from 'lucide-react';

export interface StandupMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
}

export interface StandupEntry {
  id: string;
  createdAt: string;
  day: number | null;
  manager: { id: string; name: string; role: string } | null;
  messages: StandupMessage[];
}

interface Props {
  sprintId: string;
  apiFetch: (path: string, init?: RequestInit) => Promise<Response>;
  /** Bump to force a reload after a fresh standup is posted. */
  refreshKey: number;
}

export function StandupHistory({ sprintId, apiFetch, refreshKey }: Props) {
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState<StandupEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const r = await apiFetch(`/sprints/${sprintId}/standups`);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const data = (await r.json()) as { standups: StandupEntry[] };
        if (!cancelled) setEntries(data.standups ?? []);
      } catch (err) {
        if (!cancelled)
          setError(err instanceof Error ? err.message : 'failed to load standups');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [sprintId, refreshKey]);

  if (loading && entries.length === 0) {
    return (
      <div className="terminal-window" data-testid="standup-history-loading">
        <div className="terminal-header">
          <span>$ ./standups --history --loading</span>
        </div>
        <div className="p-3 flex items-center gap-2 text-xs text-ink-500 font-mono">
          <Loader2 className="h-3 w-3 animate-spin" />
          reading your standup thread…
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="terminal-window" data-testid="standup-history-error">
        <div className="terminal-header">
          <span>$ ./standups --history</span>
        </div>
        <div className="p-3 text-xs text-rose-700 font-mono">
          ⚠ failed to load: {error}
        </div>
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="terminal-window" data-testid="standup-history-empty">
        <div className="terminal-header">
          <span>$ ./standups --history</span>
        </div>
        <div className="p-3 text-xs text-ink-500 font-mono">
          <MessageSquare className="h-3 w-3 inline mr-1" />
          no standups posted yet. hit{' '}
          <span className="text-ink-900 font-medium">↵ standup</span> on day 1 to
          start the daily rhythm.
        </div>
      </div>
    );
  }

  return (
    <div className="terminal-window" data-testid="standup-history">
      <div className="terminal-header">
        <span>
          $ ./standups --history · {entries.length} day
          {entries.length === 1 ? '' : 's'}
        </span>
      </div>
      <div className="p-3 space-y-3">
        {entries.map((entry) => (
          <StandupDayRow key={entry.id} entry={entry} />
        ))}
      </div>
    </div>
  );
}

function StandupDayRow({ entry }: { entry: StandupEntry }) {
  const day = entry.day ?? '?';
  const dateLabel = new Date(entry.createdAt).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const prompt = entry.messages.find((m) => m.role === 'user');
  const reply = entry.messages.find((m) => m.role === 'assistant');
  return (
    <div
      data-testid="standup-day"
      className="border border-ink-200 bg-white/60 rounded p-2 font-mono text-xs"
    >
      <div className="flex items-center gap-2 text-ink-500 mb-2">
        <Calendar className="h-3 w-3" />
        <span className="font-medium text-ink-700">day {day}</span>
        <span>·</span>
        <span>{dateLabel}</span>
        {entry.manager && (
          <>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <User className="h-3 w-3" />
              {entry.manager.name}
            </span>
          </>
        )}
      </div>
      {prompt && (
        <div className="text-ink-700">
          <span className="text-ink-400">$ standup</span>
          <div className="mt-1 whitespace-pre-line">{prompt.content}</div>
        </div>
      )}
      {reply && (
        <div className="mt-2 text-ink-900">
          <span className="text-ink-400">↳ {entry.manager?.name ?? 'manager'}:</span>
          <div className="mt-1 whitespace-pre-line text-ink-700">
            {reply.content}
          </div>
        </div>
      )}
    </div>
  );
}