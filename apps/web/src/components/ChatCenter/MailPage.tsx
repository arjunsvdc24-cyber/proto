// apps/web/src/components/ChatCenter/MailPage.tsx
//
// W5.1D: chat-as-center — mail page (inbox / sent).
//
// API:
//   GET  /mail?folder=inbox|sent
//   GET  /mail/:id             (auto-marks read)
//   POST /mail/:id/read

import { useEffect, useState } from 'react';
import { Inbox, Send, Mail, MailOpen, Loader2 } from 'lucide-react';
import { apiUrl } from '../../lib/api-base';

interface MailMessage {
  id: string;
  subject: string;
  body: string;
  kind: string;
  isRead: boolean;
  sentAt: string;
  readAt?: string | null;
  fromUser: { id: string; name: string; email: string };
  toUser: { id: string; name: string; email: string };
}

interface Props {
  apiFetch: (path: string, init?: RequestInit) => Promise<Response>;
}

export function MailPage({ apiFetch }: Props) {
  const [folder, setFolder] = useState<'inbox' | 'sent'>('inbox');
  const [messages, setMessages] = useState<MailMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<MailMessage | null>(null);

  async function load() {
    setLoading(true);
    try {
      const r = await apiFetch(apiUrl(`/mail?folder=${folder}`));
      if (r.ok) {
        const data = (await r.json()) as { messages: MailMessage[] };
        setMessages(data.messages);
        // Auto-select first unread
        if (folder === 'inbox') {
          const firstUnread = data.messages.find((m) => !m.isRead);
          if (firstUnread) setSelected(firstUnread);
        } else if (data.messages.length > 0) {
          setSelected(data.messages[0]);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  async function openMessage(id: string) {
    const r = await apiFetch(apiUrl(`/mail/${id}`));
    if (r.ok) {
      const data = (await r.json()) as { message: MailMessage };
      setSelected(data.message);
      setMessages((m) => m.map((x) => (x.id === id ? { ...x, isRead: true } : x)));
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folder]);

  const counterparty = (m: MailMessage) =>
    folder === 'inbox' ? m.fromUser : m.toUser;

  return (
    <div className="flex h-full font-mono text-sm">
      <aside className="w-56 border-r border-ink-300 bg-white flex flex-col">
        <div className="px-3 py-2 border-b border-ink-300 text-[10px] text-ink-500 uppercase tracking-wider">
          $ mail
        </div>
        <div className="p-1">
          {(['inbox', 'sent'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFolder(f)}
              className={
                'w-full text-left px-2 py-1.5 rounded flex items-center gap-2 hover:bg-ink-100 ' +
                (folder === f ? 'bg-ink-200 font-semibold' : '')
              }
            >
              {f === 'inbox' ? <Inbox className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
              {f}
              {f === 'inbox' && (
                <span className="ml-auto text-[10px] text-ink-500">
                  {messages.filter((m) => !m.isRead).length}
                </span>
              )}
            </button>
          ))}
        </div>
      </aside>

      <section className="w-80 border-r border-ink-300 bg-white flex flex-col">
        <div className="px-3 py-2 border-b border-ink-300 text-[10px] text-ink-500 uppercase tracking-wider">
          {folder} · {messages.length} {messages.length === 1 ? 'message' : 'messages'}
        </div>
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="p-3 text-ink-500 flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" /> loading…
            </div>
          ) : messages.length === 0 ? (
            <div className="p-3 text-ink-500 italic">no mail yet</div>
          ) : (
            messages.map((m) => {
              const cp = counterparty(m);
              const isWelcome = m.subject === 'Welcome to DreamClerk';
              return (
                <button
                  key={m.id}
                  onClick={() => openMessage(m.id)}
                  data-testid={isWelcome ? 'mail-row-welcome' : undefined}
                  className={
                    'w-full text-left px-3 py-2 border-b border-ink-200 hover:bg-ink-100 ' +
                    (selected?.id === m.id ? 'bg-ink-200' : '') +
                    (!m.isRead && folder === 'inbox' ? ' font-semibold' : '') +
                    (isWelcome ? ' bg-amber-50 border-l-2 border-l-amber-400' : '')
                  }
                >
                  <div className="flex items-center gap-1.5">
                    {m.isRead || folder === 'sent' ? (
                      <MailOpen className="w-3 h-3 text-ink-400" />
                    ) : (
                      <Mail className="w-3 h-3 text-ink-700" />
                    )}
                    <span className="truncate">{cp.name}</span>
                    {isWelcome && (
                      <span className="ml-auto text-[9px] uppercase tracking-wider text-amber-700 bg-amber-100 px-1 rounded">
                        welcome
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-ink-700 truncate mt-0.5">{m.subject}</div>
                  <div className="text-[10px] text-ink-500 mt-0.5">
                    {new Date(m.sentAt).toLocaleString()}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      <main className="flex-1 bg-[#f4f1ea] flex flex-col">
        {selected ? (
          <>
            <div className="px-6 py-4 border-b border-ink-300 bg-white">
              <div className="text-lg font-semibold">{selected.subject}</div>
              <div className="text-xs text-ink-500 mt-1">
                {folder === 'inbox' ? 'from' : 'to'}: {counterparty(selected).name} ·{' '}
                {new Date(selected.sentAt).toLocaleString()}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <div className="whitespace-pre-wrap bg-white border border-ink-300 rounded p-4">
                {selected.body}
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-ink-500 italic">
            select a message
          </div>
        )}
      </main>
    </div>
  );
}
