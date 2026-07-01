// apps/web/src/components/InboxPage.tsx
//
// Phase 3D — Inbox + Resignation UI.

import { useEffect, useState } from 'react';
import { Inbox, Mail, MailOpen, Send, FileText, Loader2 } from 'lucide-react';

interface EmailEntry {
  id: string;
  fromName: string;
  fromRole: string;
  subject: string;
  body: string;
  createdAt: string;
  threadId: string;
  kind: 'inbox' | 'sent' | 'system';
}

interface Persona {
  id: string;
  name: string;
  kind: string;
}

interface Props {
  apiFetch: (path: string, init?: RequestInit) => Promise<Response>;
}

export function InboxPanel({ apiFetch }: Props) {
  const [emails, setEmails] = useState<EmailEntry[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<EmailEntry | null>(null);
  const [composing, setComposing] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [targetPersona, setTargetPersona] = useState('');
  const [sending, setSending] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [emailRes, compRes] = await Promise.all([
        apiFetch('/email'),
        apiFetch('/me/active-personas'),
      ]);
      if (emailRes.ok) {
        const data = (await emailRes.json()) as { emails: EmailEntry[] };
        setEmails(data.emails ?? []);
      }
      if (compRes.ok) {
        const comp = (await compRes.json()) as { personas: Persona[] };
        setPersonas(comp.personas ?? []);
        if (comp.personas?.length && !targetPersona) {
          const mgr = comp.personas.find((p) => p.kind === 'manager');
          setTargetPersona(mgr?.id ?? comp.personas[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function send() {
    if (!targetPersona || !subject.trim() || body.trim().length < 4) return;
    setSending(true);
    try {
      await apiFetch('/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          personaId: targetPersona,
          subject: subject.trim(),
          body: body.trim(),
          kind: 'email',
        }),
      });
      setSubject('');
      setBody('');
      setComposing(false);
      await load();
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <div className="p-4 flex items-center gap-2 text-xs text-ink-500">
        <Loader2 className="h-3 w-3 animate-spin" /> loading inbox…
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="inbox-page">
      <div className="terminal-window">
        <div className="terminal-header">
          <span>
            <Inbox className="inline h-3 w-3 mr-1" /> inbox · {emails.length} message
            {emails.length === 1 ? '' : 's'}
          </span>
          <button
            onClick={() => setComposing((c) => !c)}
            className="text-ink-700 hover:text-ink-900"
          >
            <Send className="h-3 w-3" />
          </button>
        </div>
        {composing && (
          <div className="p-3 space-y-2 border-b border-ink-200">
            <select
              value={targetPersona}
              onChange={(e) => setTargetPersona(e.target.value)}
              className="w-full border border-ink-200 bg-white/70 px-2 py-1 text-xs font-mono"
            >
              {personas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.kind})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="w-full border border-ink-200 bg-white/70 px-2 py-1 text-xs font-mono"
            />
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={4}
              placeholder="Body…"
              className="w-full border border-ink-200 bg-white/70 px-2 py-1 text-xs font-mono"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setComposing(false)}
                className="text-xs text-ink-500 hover:text-ink-900"
              >
                cancel
              </button>
              <button
                onClick={send}
                disabled={sending || !subject.trim() || body.trim().length < 4}
                className="text-xs text-white bg-ink-900 px-2 py-1 disabled:opacity-50"
              >
                {sending ? 'sending…' : 'send'}
              </button>
            </div>
          </div>
        )}
        <ul className="divide-y divide-ink-200 max-h-[600px] overflow-y-auto">
          {emails.length === 0 ? (
            <li className="p-3 text-xs text-ink-500 font-mono">inbox empty</li>
          ) : (
            emails.map((e) => (
              <li
                key={e.id}
                onClick={() => setSelected(e)}
                className={`p-3 cursor-pointer hover:bg-white/60 ${
                  selected?.id === e.id ? 'bg-white/80' : ''
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-mono">
                  {e.kind === 'inbox' ? (
                    <Mail className="h-3 w-3 text-ink-700" />
                  ) : (
                    <MailOpen className="h-3 w-3 text-ink-500" />
                  )}
                  <span className="font-medium text-ink-900">
                    {e.subject}
                  </span>
                </div>
                <div className="text-[10px] text-ink-500 font-mono mt-1">
                  {e.fromName} · {new Date(e.createdAt).toLocaleString()}
                </div>
              </li>
            ))
          )}
        </ul>
      </div>

      <div className="terminal-window">
        <div className="terminal-header">
          <span>
            <FileText className="inline h-3 w-3 mr-1" /> view
          </span>
        </div>
        {selected ? (
          <div className="p-3 space-y-2">
            <div className="text-sm font-mono font-medium text-ink-900">
              {selected.subject}
            </div>
            <div className="text-[10px] font-mono text-ink-500">
              {selected.fromName} ({selected.fromRole}) ·{' '}
              {new Date(selected.createdAt).toLocaleString()}
            </div>
            <pre className="text-xs font-mono whitespace-pre-wrap text-ink-800 mt-2">
              {selected.body}
            </pre>
          </div>
        ) : (
          <div className="p-3 text-xs text-ink-500 font-mono">
            pick a message to view
          </div>
        )}
      </div>
    </div>
  );
}