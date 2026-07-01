// apps/web/src/components/CoPilotPanel.tsx
// The Co-Pilot slide-out panel. Opens from the right, calls the persona
// assistant endpoint, and exposes the "looks wrong to me" button on
// every reply so the student can flag seeded-wrong content (Phase 2C).
//
// We deliberately keep this as a self-contained component rather than
// a page route: the Co-Pilot is meant to be a *sidecar* the student
// keeps open while they work in the workspace, not a destination they
// navigate to.

import { useEffect, useRef, useState } from 'react';
import { X, Send, AlertTriangle, CheckCircle2, MessageCircle } from 'lucide-react';
import { useAuth } from '../auth/auth-context';
import { apiUrl } from '../lib/api-base';

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
  seededWrong?: string | null;
  /** Local-only flag: did the student already report this seeded wrong? */
  reportedSeeded?: boolean;
}

interface CoPilotPanelProps {
  open: boolean;
  onClose: () => void;
  personaId: string;
  personaName: string;
  personaRole: string;
  companySlug: string;
  sprintOrdinal: number;
}

export function CoPilotPanel({
  open,
  onClose,
  personaId,
  personaName,
  personaRole,
  companySlug,
  sprintOrdinal,
}: CoPilotPanelProps) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmSeeded, setConfirmSeeded] = useState<{ patternId: string; msgIdx: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  // Reset on close.
  useEffect(() => {
    if (!open) setMessages([]);
  }, [open]);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', content: text }]);
    setBusy(true);
    try {
      const r = await fetch(apiUrl('/persona/assistant', { raw: true }), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          userId: user?.id ?? 'dev-user',
          personaId,
          perCallContext: { sprintOrdinal, companySlug },
          messages: [...messages, { role: 'user', content: text }].map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });
      if (!r.ok) throw new Error(`assistant ${r.status}`);
      const data = (await r.json()) as { content: string; seededWrong?: string | null };
      setMessages((m) => [
        ...m,
        { role: 'assistant', content: data.content, seededWrong: data.seededWrong ?? null },
      ]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: 'assistant', content: 'Co-Pilot is offline. Try again in a moment.' },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const reportSeeded = async (patternId: string, msgIdx: number) => {
    if (!user) return;
    try {
      await fetch(apiUrl('/seeded-wrong/report'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          userId: user.id,
          patternId,
          sprintOrdinal,
          companySlug,
        }),
      });
    } catch { /* silent — XP is a nice-to-have, not a hard requirement */ }
    setMessages((m) =>
      m.map((msg, i) => (i === msgIdx ? { ...msg, reportedSeeded: true } : msg)),
    );
    setConfirmSeeded(null);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-ink-200 bg-white shadow-2xl">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-ink-200 bg-ink-50 px-4 py-3">
        <div>
          <div className="text-[10px] uppercase tracking-wide text-ink-500">Co-Pilot · {personaRole}</div>
          <div className="text-sm font-semibold text-ink-900">{personaName}</div>
        </div>
        <button
          onClick={onClose}
          className="rounded p-1 text-ink-500 hover:bg-ink-200 hover:text-ink-900"
          aria-label="Close Co-Pilot"
        >
          <X size={18} />
        </button>
      </header>

      {/* Thread */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <div className="rounded border border-dashed border-ink-300 bg-ink-50 p-4 text-xs text-ink-600">
            <div className="flex items-center gap-2 font-semibold text-ink-800">
              <MessageCircle size={14} /> What Co-Pilot is for
            </div>
            <p className="mt-2">
              Ask your {personaRole} questions about the sprint, ticket, or how the company works.
              They will not write code for you — they will help you think.
            </p>
            <p className="mt-2 text-[10px] text-ink-500">
              Tip: if a Co-Pilot reply looks off (wrong unit, off-by-one, bad status code), hit
              &ldquo;looks wrong to me&rdquo;. We seed a small number of subtle wrong answers so you can
              practice verifying AI output — catching one earns you XP.
            </p>
          </div>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`rounded-lg p-3 text-sm ${
              m.role === 'user'
                ? 'ml-6 bg-ink-100 text-ink-900'
                : 'mr-6 border border-ink-200 bg-white text-ink-900'
            }`}
          >
            <div className="whitespace-pre-wrap text-xs leading-relaxed">{m.content}</div>
            {m.role === 'assistant' && m.seededWrong && !m.reportedSeeded && (
              <button
                onClick={() => setConfirmSeeded({ patternId: m.seededWrong!, msgIdx: i })}
                className="mt-2 flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] font-medium text-amber-900 hover:bg-amber-100"
              >
                <AlertTriangle size={12} /> Looks wrong to me
              </button>
            )}
            {m.role === 'assistant' && m.seededWrong && m.reportedSeeded && (
              <div className="mt-2 flex items-center gap-1 text-[10px] text-green-700">
                <CheckCircle2 size={12} /> Reported (+5 XP)
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div className="mr-6 rounded-lg border border-ink-200 bg-white p-3 text-xs text-ink-500 italic">
            {personaName} is typing…
          </div>
        )}
      </div>

      {/* Confirm dialog */}
      {confirmSeeded && (
        <div className="border-t border-amber-300 bg-amber-50 p-3">
          <div className="text-xs text-amber-900">
            You flagged this as wrong. Are you sure? You&apos;ll get 5 XP if you&apos;re right.
          </div>
          <div className="mt-2 flex gap-2">
            <button
              onClick={() => reportSeeded(confirmSeeded.patternId, confirmSeeded.msgIdx)}
              className="rounded bg-amber-700 px-3 py-1 text-[11px] font-medium text-white hover:bg-amber-800"
            >
              Yes, I&apos;m sure
            </button>
            <button
              onClick={() => setConfirmSeeded(null)}
              className="rounded border border-ink-300 bg-white px-3 py-1 text-[11px] text-ink-700 hover:bg-ink-50"
            >
              Never mind
            </button>
          </div>
        </div>
      )}

      {/* Composer */}
      <footer className="border-t border-ink-200 p-3">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder="Ask a question… ⌘/Ctrl+Enter to send"
            rows={2}
            className="flex-1 rounded border border-ink-300 bg-white p-2 text-xs"
            disabled={busy}
          />
          <button
            onClick={() => void send()}
            disabled={busy || !input.trim()}
            className="flex items-center gap-1 rounded bg-ink-900 px-3 py-2 text-xs font-medium text-white hover:bg-ink-800 disabled:opacity-50"
          >
            <Send size={12} /> Send
          </button>
        </div>
      </footer>
    </div>
  );
}