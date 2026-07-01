// apps/web/src/components/ChatCenter/DMPage.tsx
//
// W5.1D: chat-as-center — direct messages (DM) page.
// Filters the user's channel list to those with kind=dm or kind=track+private.
//
// API: same /companies/:slug/channels endpoint as ChannelsPage.

import { useEffect, useMemo, useRef, useState } from 'react';
import { User, Send, Loader2 } from 'lucide-react';
import { apiUrl } from '../../lib/api-base';
import type { Channel, ChannelMessage } from './ChannelsPage';

interface Props {
  apiFetch: (path: string, init?: RequestInit) => Promise<Response>;
  companySlug: string;
}

export function DMPage({ apiFetch, companySlug }: Props) {
  const [dms, setDms] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChannelMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);

  async function loadChannels() {
    setLoading(true);
    try {
      const r = await apiFetch(apiUrl(`/companies/${companySlug}/channels`));
      if (r.ok) {
        const data = (await r.json()) as { channels: Channel[] };
        // DM-like channels: private OR kind=track with small membership
        const filtered = data.channels.filter((c) => c.isPrivate || c.kind === 'track');
        setDms(filtered);
        if (filtered.length > 0 && !selectedId) setSelectedId(filtered[0].id);
      }
    } finally {
      setLoading(false);
    }
  }

  async function loadMessages(channelId: string) {
    setLoadingMsgs(true);
    try {
      const r = await apiFetch(apiUrl(`/companies/${companySlug}/channels/${channelId}/messages`));
      if (r.ok) {
        const data = (await r.json()) as { messages: ChannelMessage[] };
        setMessages(data.messages);
      }
    } finally {
      setLoadingMsgs(false);
    }
  }

  useEffect(() => {
    if (companySlug) loadChannels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companySlug]);

  useEffect(() => {
    if (selectedId) loadMessages(selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  useEffect(() => {
    if (scrollerRef.current) scrollerRef.current.scrollTop = scrollerRef.current.scrollHeight;
  }, [messages]);

  const selected = useMemo(() => dms.find((c) => c.id === selectedId) ?? null, [dms, selectedId]);

  async function send() {
    if (!selected || !draft.trim()) return;
    setSending(true);
    try {
      const r = await apiFetch(
        apiUrl(`/companies/${companySlug}/channels/${selected.id}/messages`),
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ body: draft.trim(), kind: 'chat' }),
        },
      );
      if (r.ok) {
        const data = (await r.json()) as { message: ChannelMessage };
        setMessages((m) => [...m, data.message]);
        setDraft('');
      }
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <div className="p-6 text-ink-600 font-mono text-sm flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> loading DMs…
      </div>
    );
  }

  if (dms.length === 0) {
    return (
      <div className="p-6 max-w-2xl mx-auto font-mono text-sm">
        <div className="bg-white border border-ink-300 rounded p-6">
          <div className="flex items-center gap-2 text-ink-700 font-semibold mb-2">
            <User className="w-4 h-4" /> @ no direct messages
          </div>
          <p className="text-ink-600 leading-relaxed">
            1-on-1s with your tech lead and peer chats will appear here as your
            scenario progresses.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full font-mono text-sm">
      <aside className="w-56 border-r border-ink-300 bg-white">
        <div className="px-3 py-2 border-b border-ink-300 text-[10px] text-ink-500 uppercase tracking-wider">
          @ DMs
        </div>
        <div className="p-1">
          {dms.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={
                'w-full text-left px-2 py-1.5 rounded flex items-center gap-2 hover:bg-ink-100 ' +
                (selectedId === c.id ? 'bg-ink-200 font-semibold' : '')
              }
            >
              <User className="w-3.5 h-3.5 text-ink-500" />
              <span className="truncate">{c.name}</span>
            </button>
          ))}
        </div>
      </aside>

      <main className="flex-1 flex flex-col bg-[#f4f1ea]">
        {selected ? (
          <>
            <div className="px-4 py-2 border-b border-ink-300 bg-white font-semibold flex items-center gap-2">
              <User className="w-4 h-4" /> {selected.name}
            </div>
            <div ref={scrollerRef} className="flex-1 overflow-y-auto p-4 space-y-2">
              {loadingMsgs ? (
                <div className="text-ink-500 flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" /> loading…
                </div>
              ) : messages.length === 0 ? (
                <div className="text-ink-500 italic">no messages yet</div>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="bg-white border border-ink-300 rounded px-3 py-2">
                    <div className="text-[11px] text-ink-500 mb-0.5">
                      <span className="font-semibold text-ink-800">
                        {m.authorUser?.name ?? m.authorPersona?.name ?? 'system'}
                      </span>
                      <span className="ml-2">{new Date(m.createdAt).toLocaleString()}</span>
                    </div>
                    <div className="whitespace-pre-wrap">{m.body}</div>
                  </div>
                ))
              )}
            </div>
            <div className="border-t border-ink-300 bg-white p-3 flex items-center gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder={`DM @${selected.slug}`}
                className="flex-1 border border-ink-300 rounded px-2 py-1.5 font-mono text-sm"
                disabled={sending}
              />
              <button
                onClick={send}
                disabled={sending || !draft.trim()}
                className="px-3 py-1.5 bg-ink-800 text-white rounded text-xs font-mono flex items-center gap-1 disabled:opacity-50"
              >
                {sending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                send
              </button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-ink-500 italic">
            select a DM
          </div>
        )}
      </main>
    </div>
  );
}
