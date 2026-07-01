// apps/web/src/components/ChatCenter/ChannelsPage.tsx
//
// W5.1D: chat-as-center — channels page.
// Lists the user's channels, with message thread view + composer.
//
// API:
//   GET  /companies/:slug/channels
//   GET  /companies/:slug/channels/:channelId/messages
//   POST /companies/:slug/channels/:channelId/messages
//
// Falls back to "no channels yet" empty state for users not yet onboarded.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Hash, Lock, MessageSquare, Send, Loader2, ChevronRight } from 'lucide-react';
import { apiUrl } from '../../lib/api-base';

export interface Channel {
  id: string;
  slug: string;
  name: string;
  kind: string;
  description?: string | null;
  isPrivate: boolean;
  trackId?: string | null;
  role: string;
}

export interface ChannelMessage {
  id: string;
  body: string;
  kind: string;
  createdAt: string;
  authorUser?: { id: string; name: string } | null;
  authorPersona?: { id: string; name: string; kind: string } | null;
}

interface Props {
  apiFetch: (path: string, init?: RequestInit) => Promise<Response>;
  companySlug: string;
}

export function ChannelsPage({ apiFetch, companySlug }: Props) {
  const [channels, setChannels] = useState<Channel[]>([]);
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
        setChannels(data.channels);
        if (data.channels.length > 0 && !selectedId) {
          setSelectedId(data.channels[0].id);
        }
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
    if (scrollerRef.current) {
      scrollerRef.current.scrollTop = scrollerRef.current.scrollHeight;
    }
  }, [messages]);

  const selected = useMemo(() => channels.find((c) => c.id === selectedId) ?? null, [channels, selectedId]);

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
        <Loader2 className="w-4 h-4 animate-spin" /> loading channels…
      </div>
    );
  }

  if (channels.length === 0) {
    return (
      <div className="p-6 max-w-2xl mx-auto font-mono text-sm">
        <div className="bg-white border border-ink-300 rounded p-6">
          <div className="flex items-center gap-2 text-ink-700 font-semibold mb-2">
            <MessageSquare className="w-4 h-4" /> # no channels yet
          </div>
          <p className="text-ink-600 leading-relaxed">
            You haven't been onboarded to any team channels for{' '}
            <span className="bg-ink-100 px-1.5 py-0.5 rounded">{companySlug}</span> yet.
            Once your scenario kicks off (W5.1E), channels like{' '}
            <code className="bg-ink-100 px-1">#general</code>,{' '}
            <code className="bg-ink-100 px-1">#tickets</code>, and{' '}
            <code className="bg-ink-100 px-1">#welcome</code> will appear here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full font-mono text-sm">
      {/* Channel list */}
      <aside className="w-60 border-r border-ink-300 bg-white flex flex-col">
        <div className="px-3 py-2 border-b border-ink-300 text-[10px] text-ink-500 uppercase tracking-wider">
          $ ls /{companySlug}/channels
        </div>
        <div className="flex-1 overflow-y-auto p-1">
          {channels.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={
                'w-full text-left px-2 py-1.5 rounded flex items-center gap-2 hover:bg-ink-100 ' +
                (selectedId === c.id ? 'bg-ink-200 font-semibold' : '')
              }
            >
              {c.isPrivate ? (
                <Lock className="w-3.5 h-3.5 text-ink-500" />
              ) : (
                <Hash className="w-3.5 h-3.5 text-ink-500" />
              )}
              <span className="truncate">{c.name}</span>
              {selectedId === c.id && <ChevronRight className="w-3 h-3 ml-auto text-ink-500" />}
            </button>
          ))}
        </div>
      </aside>

      {/* Thread */}
      <main className="flex-1 flex flex-col bg-[#f4f1ea]">
        {selected ? (
          <>
            <div className="px-4 py-2 border-b border-ink-300 bg-white">
              <div className="flex items-center gap-2 font-semibold">
                {selected.isPrivate ? <Lock className="w-4 h-4" /> : <Hash className="w-4 h-4" />}
                {selected.name}
              </div>
              {selected.description && (
                <div className="text-xs text-ink-500 mt-0.5">{selected.description}</div>
              )}
            </div>
            <div ref={scrollerRef} className="flex-1 overflow-y-auto p-4 space-y-2">
              {loadingMsgs ? (
                <div className="text-ink-500 flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" /> loading…
                </div>
              ) : messages.length === 0 ? (
                <div className="text-ink-500 italic">no messages yet — be the first.</div>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="bg-white border border-ink-300 rounded px-3 py-2">
                    <div className="text-[11px] text-ink-500 mb-0.5">
                      <span className="font-semibold text-ink-800">
                        {m.authorUser?.name ?? m.authorPersona?.name ?? 'system'}
                      </span>
                      {m.authorPersona && (
                        <span className="ml-1 text-ink-500">({m.authorPersona.kind})</span>
                      )}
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
                placeholder={`message #${selected.slug}`}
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
            select a channel
          </div>
        )}
      </main>
    </div>
  );
}
