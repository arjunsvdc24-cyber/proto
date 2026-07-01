// apps/web/src/pages/AgentPage.tsx
// AI Agent — a unified chat surface that talks to a chosen persona via
// the persona-runtime service.
//
// Why: SPEC §3.2 — the AI manager / tech lead / interviewer / peer /
// client / HR / compliance officer are the product. Until now the only
// way to talk to them was through the recruiter-interview flow at
// /interview/:applicationId. That hid the rest of the cast (Priya the
// manager is the most important chat surface for an active sprint,
// not the recruiter interview).
//
// This page gives the user a launcher + an in-place chat UI:
//   1. Pick a company (sidebar or pre-fill from /team)
//   2. Pick a persona (filter by kind)
//   3. Send a message → POST /message on persona-runtime
//   4. The persona replies with the company-voice system prompt + the
//      conversation history as context (memoryWindow from Persona row).
//
// The chat is in-memory per persona — refresh starts a new thread.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/auth-context';
import { Send, Bot, Loader2, MessageSquare, RefreshCw } from 'lucide-react';

type PersonaKind =
  | 'manager'
  | 'tech_lead'
  | 'interviewer'
  | 'colleague'
  | 'client'
  | 'hr'
  | 'recruiter'
  | 'compliance_officer'
  | 'pm'
  | 'peer'
  | 'partner'
  | 'brand_lead';

interface Persona {
  id: string;
  kind: PersonaKind;
  name: string;
  displayTraits: string[];
  voicePresetKey: string | null;
}

interface CompanyLite {
  id: string;
  slug: string;
  name: string;
  personas: Persona[];
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  ts: number;
}

const KIND_LABEL: Record<PersonaKind, string> = {
  manager: 'Manager',
  tech_lead: 'Tech Lead',
  interviewer: 'Interviewer',
  hr: 'HR',
  recruiter: 'Recruiter',
  client: 'Client',
  pm: 'PM',
  peer: 'Peer',
  colleague: 'Colleague',
  partner: 'Partner',
  compliance_officer: 'Compliance Officer',
  brand_lead: 'Brand Lead',
};

export function AgentPage() {
  const { user, apiFetch, loading: authLoading } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  // Company + persona selection — from query params or user state or nexara default
  const companySlug = params.get('company') ?? user?.companySlug ?? 'nexara';
  const personaIdParam = params.get('persona');

  const [company, setCompany] = useState<CompanyLite | null>(null);
  const [activePersonaId, setActivePersonaId] = useState<string | null>(personaIdParam);
  const [filterKind, setFilterKind] = useState<PersonaKind | 'all'>('all');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  // Chat state — per persona, in-memory
  const [threads, setThreads] = useState<Record<string, ChatMessage[]>>({});
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  // Load company + personas
  useEffect(() => {
    if (authLoading) return;
    setLoading(true);
    setErr(null);
    void (async () => {
      try {
        const r = await apiFetch(`/companies/${companySlug}/personas`);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const data = (await r.json()) as { company: CompanyLite };
        setCompany(data.company);
        // If no persona selected, pick the manager by default
        if (!activePersonaId) {
          const mgr = data.company.personas.find((p) => p.kind === 'manager');
          setActivePersonaId(mgr?.id ?? data.company.personas[0]?.id ?? null);
        }
      } catch (e) {
        setErr(e instanceof Error ? e.message : 'failed to load personas');
      } finally {
        setLoading(false);
      }
    })();
  }, [apiFetch, companySlug, authLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  const activePersona = useMemo(
    () => company?.personas.find((p) => p.id === activePersonaId) ?? null,
    [company, activePersonaId],
  );

  const filteredPersonas = useMemo(() => {
    if (!company) return [];
    return filterKind === 'all'
      ? company.personas
      : company.personas.filter((p) => p.kind === filterKind);
  }, [company, filterKind]);

  const activeThread = activePersonaId ? threads[activePersonaId] ?? [] : [];

  // Auto-scroll to the bottom on new messages
  useEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [activeThread.length, sending]);

  // Reset thread when switching persona
  const onPickPersona = (id: string) => {
    setActivePersonaId(id);
    navigate(`/agent?company=${companySlug}&persona=${encodeURIComponent(id)}`, { replace: true });
  };

  const onSwitchCompany = (slug: string) => {
    navigate(`/agent?company=${slug}`, { replace: true });
  };

  const onClearThread = () => {
    if (!activePersonaId) return;
    setThreads((prev) => ({ ...prev, [activePersonaId]: [] }));
  };

  const onSend = async () => {
    if (!draft.trim() || !activePersona || !user) return;
    const text = draft.trim();
    setDraft('');
    setSending(true);
    const personaId = activePersona.id;
    const prior = threads[personaId] ?? [];
    // Append user message immediately for snappy UX
    setThreads((prev) => ({
      ...prev,
      [personaId]: [...(prev[personaId] ?? []), { role: 'user', content: text, ts: Date.now() }],
    }));

    try {
      // The web never talks to the persona-runtime container directly —
      // it goes through the API at /me/agent-message, which proxies to
      // the persona microservice. That keeps the auth envelope + CORS in
      // one place and avoids having to expose persona-runtime publicly.
      const r = await apiFetch(`/me/agent-message`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          personaId,
          text,
        }),
      });
      if (!r.ok) {
        const detail = await r.text();
        throw new Error(`HTTP ${r.status} — ${detail.slice(0, 120)}`);
      }
      const data = (await r.json()) as { content: string };
      setThreads((prev) => ({
        ...prev,
        [personaId]: [
          ...(prev[personaId] ?? prior),
          { role: 'assistant', content: data.content, ts: Date.now() },
        ],
      }));
    } catch (e) {
      setThreads((prev) => ({
        ...prev,
        [personaId]: [
          ...(prev[personaId] ?? prior),
          {
            role: 'assistant',
            content:
              '(persona-runtime unreachable — ' +
              (e instanceof Error ? e.message : 'unknown') +
              '. The chat is offline until the persona-runtime service is back.)',
            ts: Date.now(),
          },
        ],
      }));
    } finally {
      setSending(false);
    }
  };

  if (authLoading || loading) {
    return <div className="p-8 text-ink-500 font-mono">$ loading agent…</div>;
  }
  if (err) {
    return (
      <div className="p-8 font-mono">
        <div className="cmd-label mb-2">$ ./agent</div>
        <h1 className="text-2xl font-bold">$ error: {err}</h1>
      </div>
    );
  }

  return (
    <div className="flex h-full font-mono" data-testid="agent-page">
      {/* Persona picker */}
      <aside className="w-72 border-r border-ink-300 bg-white flex flex-col">
        <div className="p-3 border-b border-ink-300">
          <div className="cmd-label">$ ./agent</div>
          <h1 className="text-lg font-bold mt-1">AI Agent</h1>
          <p className="text-[10px] text-ink-500 mt-1">
            Talk to the cast. Powered by persona-runtime + Claude.
          </p>
          <select
            value={companySlug}
            onChange={(e) => onSwitchCompany(e.target.value)}
            className="mt-2 w-full border border-ink-300 bg-white px-2 py-1 text-xs font-mono"
            data-testid="agent-company-switcher"
          >
            {/* We only know the current company here. The /team page has the
                full list. Show the current one + a link to switch. */}
            <option value={companySlug}>{company?.name ?? companySlug}</option>
          </select>
          <Link to="/team" className="text-[10px] underline text-ink-500 hover:text-ink-900 mt-1 inline-block">
            ← change company in /team
          </Link>
          <Link
            to="/agent/guide"
            className="text-[10px] underline text-ink-500 hover:text-ink-900 mt-1 inline-block"
            data-testid="agent-guide-link"
          >
            ? what / why / how guide →
          </Link>
        </div>

        <div className="p-2 border-b border-ink-300">
          <label className="text-[10px] uppercase tracking-wider text-ink-500">Filter</label>
          <select
            value={filterKind}
            onChange={(e) => setFilterKind(e.target.value as PersonaKind | 'all')}
            className="mt-1 w-full border border-ink-300 bg-white px-2 py-1 text-xs font-mono"
          >
            <option value="all">All kinds ({company?.personas.length ?? 0})</option>
            {Array.from(new Set(company?.personas.map((p) => p.kind) ?? [])).map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k as PersonaKind]} ({(company?.personas ?? []).filter((p) => p.kind === k).length})
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredPersonas.length === 0 ? (
            <div className="text-xs text-ink-500 p-2">$ no personas match the filter.</div>
          ) : (
            filteredPersonas.map((p) => (
              <button
                key={p.id}
                onClick={() => onPickPersona(p.id)}
                className={`w-full text-left px-2 py-2 rounded text-xs transition-colors ${
                  p.id === activePersonaId
                    ? 'bg-ink-900 text-white'
                    : 'hover:bg-ink-100 text-ink-900'
                }`}
                data-testid={`agent-pick-${p.id}`}
              >
                <div className="font-bold">{p.name}</div>
                <div className={`text-[10px] uppercase tracking-wider ${p.id === activePersonaId ? 'text-ink-300' : 'text-ink-500'}`}>
                  {KIND_LABEL[p.kind]}
                  {p.displayTraits[0] ? ` · ${p.displayTraits[0]}` : ''}
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Chat surface */}
      <main className="flex-1 flex flex-col bg-[#f4f1ea]">
        {activePersona ? (
          <>
            <header className="px-4 py-3 border-b border-ink-300 bg-white flex items-center justify-between gap-2 flex-wrap">
              <div>
                <div className="text-[10px] text-ink-500 uppercase tracking-wider">in conversation with</div>
                <div className="text-base font-bold">{activePersona.name}</div>
                <div className="text-[10px] text-ink-500">
                  {KIND_LABEL[activePersona.kind]}
                  {activePersona.voicePresetKey ? ` · voice: ${activePersona.voicePresetKey}` : ''}
                  {activePersona.displayTraits.length > 0 ? ` · traits: ${activePersona.displayTraits.join(', ')}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={onClearThread}
                  className="btn border border-ink-300 bg-white text-xs flex items-center gap-1"
                  data-testid="agent-clear"
                  title="Start a fresh thread (in-memory only)"
                >
                  <RefreshCw className="h-3 w-3" /> Clear
                </button>
              </div>
            </header>

            <div
              ref={scrollerRef}
              className="flex-1 overflow-y-auto p-4 space-y-3"
              data-testid="agent-thread"
            >
              {activeThread.length === 0 && (
                <div className="text-xs text-ink-500 p-4 border border-dashed border-ink-300 rounded">
                  <Bot className="h-4 w-4 inline mr-1" />
                  $ start the conversation. <strong>{activePersona.name}</strong> will reply in the {KIND_LABEL[activePersona.kind].toLowerCase()} voice for{' '}
                  <strong>{company?.name}</strong>.
                </div>
              )}
              {activeThread.map((m, i) => (
                <div
                  key={i}
                  className={`max-w-2xl p-3 rounded text-sm whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'ml-auto bg-ink-900 text-white'
                      : 'mr-auto bg-white border border-ink-300'
                  }`}
                  data-testid={`agent-msg-${m.role}`}
                >
                  {m.content}
                </div>
              ))}
              {sending && (
                <div className="mr-auto bg-white border border-ink-300 p-3 rounded text-sm text-ink-500 flex items-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  {activePersona.name} is typing…
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void onSend();
              }}
              className="border-t border-ink-300 bg-white px-3 py-2 flex items-center gap-2"
              data-testid="agent-form"
            >
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void onSend();
                  }
                }}
                rows={2}
                placeholder={`Message ${activePersona.name}…  (Enter to send · Shift+Enter newline)`}
                className="flex-1 border border-ink-300 px-2 py-1 text-sm font-mono resize-none"
                data-testid="agent-input"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="btn btn-primary px-4 py-2 flex items-center gap-1 disabled:opacity-50"
                data-testid="agent-send"
              >
                <Send className="h-3 w-3" /> Send
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-ink-500">
            <MessageSquare className="h-4 w-4 mr-2" /> Pick a persona from the left to start.
          </div>
        )}
      </main>
    </div>
  );
}

export default AgentPage;
