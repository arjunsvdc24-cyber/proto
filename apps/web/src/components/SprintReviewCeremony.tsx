// apps/web/src/components/SprintReviewCeremony.tsx
//
// Phase 3B — Sprint Review Ceremony UI.
//
// After the user completes the daily standup + final tasks, they hit
// "Sprint Review" to present completed work. The API returns a list of
// "demo items" (tasks marked done this sprint). The user can add a
// short note per item, then submit to the tech-lead + manager.
//
// The backend tags the conversation as `context.kind === 'sprint_review'`
// so the transcript persists and the Performance Review doc (Phase 3C)
// can pick it up later.

import { useEffect, useState } from 'react';
import { CheckSquare, Loader2, MessageSquare } from 'lucide-react';

interface DemoItem {
  id: string;
  externalId: string;
  title: string;
}

interface ReviewReply {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
}

interface Props {
  sprintId: string;
  apiFetch: (path: string, init?: RequestInit) => Promise<Response>;
  /** Set externally after a successful standup result so we re-load demo items. */
  refreshKey: number;
}

interface SprintReviewState {
  threadId: string;
  demoItems: DemoItem[];
  notes: Record<string, string>; // externalId -> note
  submitting: boolean;
  replies: ReviewReply[];
}

export function SprintReviewCeremony({
  sprintId,
  apiFetch,
  refreshKey,
}: Props) {
  const [state, setState] = useState<SprintReviewState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function trigger() {
    setLoading(true);
    setError(null);
    try {
      const r = await apiFetch(
        `/sprints/${sprintId}/ceremonies/Sprint%20Review`,
        { method: 'POST' },
      );
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = (await r.json()) as {
        threadId: string | null;
        demoItems?: DemoItem[];
      };
      setState({
        threadId: data.threadId ?? '',
        demoItems: data.demoItems ?? [],
        notes: {},
        submitting: false,
        replies: [],
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'failed to start review');
    } finally {
      setLoading(false);
    }
  }

  async function loadReplies(threadId: string) {
    if (!threadId) return;
    try {
      const r = await apiFetch(`/threads/${threadId}/messages`);
      if (!r.ok) return;
      const data = (await r.json()) as { messages: ReviewReply[] };
      setState((prev) =>
        prev && prev.threadId === threadId
          ? { ...prev, replies: data.messages ?? [] }
          : prev,
      );
    } catch {
      /* silent */
    }
  }

  // Re-load replies when threadId changes or refresh key bumps.
  useEffect(() => {
    if (state?.threadId) void loadReplies(state.threadId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.threadId, refreshKey]);

  async function submitNotes() {
    if (!state || state.demoItems.length === 0) return;
    setState((p) => (p ? { ...p, submitting: true } : p));
    try {
      // Compose a single message with all demo items + notes.
      const lines = state.demoItems.map((d) => {
        const note = state.notes[d.externalId]?.trim();
        return note ? `• ${d.externalId} — ${d.title}: ${note}` : `• ${d.externalId} — ${d.title}`;
      });
      const body = `Sprint Review — demo walkthrough:\n${lines.join('\n')}`;
      const r = await apiFetch(
        `/sprints/${sprintId}/ceremonies/${encodeURIComponent('Sprint Review')}/submit-notes`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ threadId: state.threadId, text: body }),
        },
      );
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await loadReplies(state.threadId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'failed to submit');
    } finally {
      setState((p) => (p ? { ...p, submitting: false } : p));
    }
  }

  if (!state && !loading && !error) {
    return (
      <div className="terminal-window" data-testid="sprint-review-cta">
        <div className="terminal-header">
          <span>$ ./ceremony --sprint-review</span>
        </div>
        <div className="p-3 text-xs font-mono space-y-2">
          <p className="text-ink-700">
            Present your completed work to the AI manager + tech lead.
            They'll score each demo item and you can iterate before
            running the Retro.
          </p>
          <button
            data-testid="sprint-review-start"
            onClick={() => void trigger()}
            className="btn btn-primary text-xs"
          >
            <MessageSquare className="h-3 w-3 mr-1" /> start review
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="terminal-window">
        <div className="terminal-header">
          <span>$ ./ceremony --sprint-review</span>
        </div>
        <div className="p-3 flex items-center gap-2 text-xs text-ink-500 font-mono">
          <Loader2 className="h-3 w-3 animate-spin" /> loading review…
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="terminal-window">
        <div className="terminal-header">
          <span>$ ./ceremony --sprint-review</span>
        </div>
        <div className="p-3 text-xs text-rose-700 font-mono">
          ⚠ {error}
        </div>
      </div>
    );
  }

  if (!state) return null;

  return (
    <div className="terminal-window" data-testid="sprint-review">
      <div className="terminal-header">
        <span>
          $ ./ceremony --sprint-review · {state.demoItems.length} demo item
          {state.demoItems.length === 1 ? '' : 's'}
        </span>
      </div>
      <div className="p-3 space-y-3">
        {state.demoItems.length === 0 ? (
          <p className="text-xs font-mono text-ink-500">
            No tasks marked done yet. Wrap up the in-progress tickets first.
          </p>
        ) : (
          state.demoItems.map((d) => (
            <div
              key={d.id}
              data-testid="demo-item"
              className="border border-ink-200 bg-white/60 rounded p-2 font-mono text-xs"
            >
              <div className="flex items-center gap-2 text-ink-700 font-medium">
                <CheckSquare className="h-3 w-3 text-emerald-700" />
                {d.externalId} — {d.title}
              </div>
              <textarea
                aria-label={`demo note for ${d.externalId}`}
                placeholder="what did you do / how does it work?"
                value={state.notes[d.externalId] ?? ''}
                onChange={(e) =>
                  setState((p) =>
                    p
                      ? {
                          ...p,
                          notes: { ...p.notes, [d.externalId]: e.target.value },
                        }
                      : p,
                  )
                }
                className="mt-1 w-full border border-ink-200 rounded p-1 text-xs font-mono"
                rows={2}
              />
            </div>
          ))
        )}

        {state.demoItems.length > 0 && (
          <button
            data-testid="sprint-review-submit"
            onClick={() => void submitNotes()}
            disabled={state.submitting}
            className="btn btn-primary text-xs"
          >
            {state.submitting ? (
              <Loader2 className="h-3 w-3 mr-1 animate-spin" />
            ) : (
              <MessageSquare className="h-3 w-3 mr-1" />
            )}
            submit to manager + tech lead
          </button>
        )}

        {state.replies.length > 0 && (
          <div className="border-t border-ink-200 pt-2 space-y-2">
            <div className="text-[10px] uppercase text-ink-500 tracking-wider font-mono">
              transcript
            </div>
            {state.replies.map((m) => (
              <div
                key={m.id}
                data-testid={`review-msg-${m.role}`}
                className="text-xs font-mono whitespace-pre-line text-ink-700"
              >
                <span className="text-ink-400">
                  {m.role === 'user' ? 'you' : m.role === 'assistant' ? '↳ manager' : '·'}:
                </span>{' '}
                {m.content}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}