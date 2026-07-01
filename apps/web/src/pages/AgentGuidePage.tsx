// apps/web/src/pages/AgentGuidePage.tsx
//
// W4.9 — dedicated What/Why/How guide surface. This is a deterministic
// FAQ, not a real persona — every answer is sourced from
// content/guide/entries.json. The page is split into:
//   1. Sidebar — list of all guide topics (so the user can browse)
//   2. Search bar — POST /guide/ask returns the best-match entry
//   3. Detail pane — the What / Why / How of the active entry,
//      with deep links into the actual platform (so the answer is
//      a launching pad, not a dead end)

import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  HelpCircle,
  Search,
  ArrowRight,
  Lightbulb,
  Wrench,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../auth/auth-context';

interface GuideLink {
  label: string;
  href: string;
}

interface GuideEntry {
  id: string;
  topic: string;
  what: string;
  why: string;
  how: string;
  links: GuideLink[];
}

interface GuideResponse {
  matched: boolean;
  score: number;
  queryTokens: string[];
  totalEntries: number;
  answer: GuideEntry & { id: string; topic: string };
}

export function AgentGuidePage() {
  const { apiFetch, loading: authLoading } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const initialEntryId = params.get('entry');
  const initialQuery = params.get('q') ?? '';

  const [entries, setEntries] = useState<{ id: string; topic: string }[]>([]);
  const [active, setActive] = useState<GuideEntry | null>(null);
  const [query, setQuery] = useState(initialQuery);
  const [lastResult, setLastResult] = useState<GuideResponse | null>(null);
  const [searching, setSearching] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Load entry list on mount
  useEffect(() => {
    if (authLoading) return;
    void (async () => {
      try {
        const r = await apiFetch('/guide/entries');
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const data = (await r.json()) as { entries: { id: string; topic: string }[] };
        setEntries(data.entries);
        if (initialEntryId) {
          await loadEntry(initialEntryId);
        } else if (data.entries[0]) {
          await loadEntry(data.entries[0].id);
        }
      } catch (e) {
        setErr(e instanceof Error ? e.message : 'failed to load guide');
      }
    })();
  }, [apiFetch, authLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadEntry = async (id: string) => {
    try {
      const r = await apiFetch(`/guide/entry/${encodeURIComponent(id)}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = (await r.json()) as { entry: GuideEntry };
      setActive(data.entry);
      setLastResult(null);
      navigate(`/agent/guide?entry=${encodeURIComponent(id)}`, { replace: true });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'failed to load entry');
    }
  };

  const onAsk = async (qOverride?: string) => {
    const q = (qOverride ?? query).trim();
    if (!q) return;
    setSearching(true);
    setErr(null);
    try {
      const r = await apiFetch('/guide/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = (await r.json()) as GuideResponse;
      setLastResult(data);
      setActive(data.answer);
      navigate(`/agent/guide?q=${encodeURIComponent(q)}`, { replace: true });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'search failed');
    } finally {
      setSearching(false);
    }
  };

  const onPick = (id: string) => {
    setQuery('');
    void loadEntry(id);
  };

  const matchBadge = useMemo(() => {
    if (!lastResult) return null;
    const pct = Math.round(lastResult.score * 100);
    if (lastResult.matched) {
      return (
        <span
          data-testid="guide-match-badge"
          className="text-[10px] uppercase tracking-wider text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded"
        >
          match · {pct}%
        </span>
      );
    }
    return (
      <span className="text-[10px] uppercase tracking-wider text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
        no direct match
      </span>
    );
  }, [lastResult]);

  if (authLoading) {
    return <div className="p-8 text-ink-500 font-mono">$ loading guide…</div>;
  }

  return (
    <div className="flex h-full font-mono" data-testid="guide-page">
      {/* Sidebar */}
      <aside className="w-72 border-r border-ink-300 bg-white flex flex-col">
        <div className="p-3 border-b border-ink-300">
          <div className="cmd-label">$ ./agent --guide</div>
          <h1 className="text-lg font-bold mt-1 flex items-center gap-1.5">
            <BookOpen className="w-4 h-4" /> What / Why / How
          </h1>
          <p className="text-[10px] text-ink-500 mt-1">
            Curated FAQ. Deterministic — no LLM, no drift, no hallucinated links.
          </p>
        </div>

        <form
          className="p-2 border-b border-ink-300 flex gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            void onAsk();
          }}
        >
          <div className="flex-1 relative">
            <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ask the guide…"
              className="w-full border border-ink-300 bg-white pl-7 pr-2 py-1 text-xs font-mono"
              data-testid="guide-search-input"
            />
          </div>
          <button
            type="submit"
            disabled={searching || !query.trim()}
            className="border border-ink-300 bg-ink-900 text-white px-2 py-1 text-xs disabled:opacity-50"
            data-testid="guide-search-button"
          >
            {searching ? '…' : 'ask'}
          </button>
        </form>

        <div className="flex-1 overflow-y-auto">
          <div className="px-3 py-1 text-[10px] text-ink-500 uppercase tracking-wider border-b border-ink-200">
            topics
          </div>
          {entries.map((e) => (
            <button
              key={e.id}
              onClick={() => onPick(e.id)}
              data-testid={`guide-topic-${e.id}`}
              className={
                'w-full text-left px-3 py-2 text-xs border-b border-ink-200 hover:bg-ink-100 ' +
                (active?.id === e.id ? 'bg-ink-200 font-semibold' : '')
              }
            >
              {e.topic}
            </button>
          ))}
        </div>

        <div className="p-2 border-t border-ink-300 text-[10px] text-ink-500">
          <Link to="/agent" className="underline hover:text-ink-900">
            ← back to live agents
          </Link>
        </div>
      </aside>

      {/* Detail */}
      <main className="flex-1 bg-[#f4f1ea] flex flex-col overflow-y-auto">
        {err ? (
          <div className="p-6 text-amber-700 font-mono">$ error: {err}</div>
        ) : !active ? (
          <div className="flex-1 flex items-center justify-center text-ink-500 italic">
            pick a topic
          </div>
        ) : (
          <div className="p-6 max-w-3xl" data-testid="guide-entry-detail">
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-2xl font-bold">{active.topic}</h1>
              {matchBadge}
            </div>
            <div className="text-[10px] text-ink-500 mb-6">
              id: <code>{active.id}</code>
              {lastResult && (
                <>
                  {' '}
                  · query tokens:{' '}
                  <code>{lastResult.queryTokens.join(', ') || '∅'}</code>
                </>
              )}
            </div>

            <section className="mb-6">
              <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-ink-500 mb-2">
                <HelpCircle className="w-3.5 h-3.5" /> What
              </div>
              <div className="bg-white border border-ink-300 rounded p-4 text-sm leading-relaxed">
                {active.what}
              </div>
            </section>

            <section className="mb-6">
              <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-ink-500 mb-2">
                <Lightbulb className="w-3.5 h-3.5" /> Why
              </div>
              <div className="bg-white border border-ink-300 rounded p-4 text-sm leading-relaxed">
                {active.why}
              </div>
            </section>

            <section className="mb-6">
              <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-ink-500 mb-2">
                <Wrench className="w-3.5 h-3.5" /> How
              </div>
              <div className="bg-white border border-ink-300 rounded p-4 text-sm leading-relaxed">
                {active.how}
              </div>
            </section>

            {active.links && active.links.length > 0 && (
              <section className="mb-6">
                <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-ink-500 mb-2">
                  <ArrowRight className="w-3.5 h-3.5" /> Try it
                </div>
                <div className="flex flex-wrap gap-2">
                  {active.links.map((l) => (
                    <Link
                      key={l.href}
                      to={l.href}
                      className="inline-flex items-center gap-1 border border-ink-300 bg-white px-3 py-1.5 text-xs rounded hover:bg-ink-100"
                    >
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      {l.label}
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <div className="text-[10px] text-ink-500 border-t border-ink-300 pt-3 flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              This answer is from the curated guide — exact source:{' '}
              <code>content/guide/entries.json#{active.id}</code>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}