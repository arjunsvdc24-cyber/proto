// apps/web/src/pages/CrisisPage.tsx
// Crisis Mode (SPEC §10.5.5) — student-facing timed simulation.
//
// Flow:
//   1. POST /crisis/start  → returns sessionId, endsAt, scenario summary
//   2. GET  /crisis/:id    → hydrates full brief + decisions (no scoring)
//   3. POST /crisis/:id/decide → locks the session, returns score + feedback + XP
//   4. POST /crisis/:id/finish → optional early-out; if the user walks away
//      or the timer hits 0 before they decide, this closes the session.
//
// The page is intentionally read-only on the server. The student sees the
// brief and a list of options; the server is the only thing that knows
// the per-option scores (we never ship those to the client).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Loader2,
  Save,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../auth/auth-context';
import { getApiBase } from '../lib/api-base';

const API_BASE = getApiBase();

// ---- Types — mirror apps/api/src/routes/crisis/index.ts ----

type CrisisStatus = 'in_progress' | 'completed' | 'expired' | 'abandoned';

interface ScenarioDecision {
  id: string;
  label: string;
  rationaleHint?: string;
}

interface Scenario {
  title: string;
  company: string;
  voice: string;
  brief: string;
  facts: string[];
  decisions: ScenarioDecision[];
  voiceRules?: string[];
}

interface SessionSummary {
  sessionId: string;
  slug: string;
  startedAt: string;
  endsAt: string;
  durationMinutes: number;
}

interface SessionDetail {
  id: string;
  slug: string;
  track: string;
  status: CrisisStatus;
  startedAt: string;
  endsAt: string;
  remainingMs: number;
  decision: { chosen: string; rationale?: string | null; decidedAt: string } | null;
  score: number | null;
  scenario: Scenario;
}

interface DecideResponse {
  id: string;
  status: CrisisStatus;
  score: number;
  xpAwarded: number;
  feedback: string;
  decidedAt: string;
}

// ---- Helpers ----

function formatMMSS(totalSec: number): string {
  if (totalSec < 0) totalSec = 0;
  const m = Math.floor(totalSec / 60).toString().padStart(2, '0');
  const s = Math.floor(totalSec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function computeRemainingSec(endsAtIso: string, nowMs: number): number {
  const endsMs = new Date(endsAtIso).getTime();
  return Math.max(0, Math.floor((endsMs - nowMs) / 1000));
}

// ---- Page ----

export function CrisisPage() {
  const { apiFetch } = useAuth();
  const navigate = useNavigate();

  const [session, setSession] = useState<SessionDetail | null>(null);
  const [result, setResult] = useState<DecideResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rationale, setRationale] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [now, setNow] = useState<number>(() => Date.now());
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ---- Boot: start the session, then hydrate detail ----
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const startRes = await apiFetch(`${API_BASE}/api/crisis/start`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        if (!startRes.ok) {
          // 409 means there's an active session — hydrate it instead of
          // creating a second one. Server returns the existing sessionId.
          if (startRes.status === 409) {
            const body = (await startRes.json()) as { sessionId: string };
            await hydrate(body.sessionId);
            return;
          }
          const text = await startRes.text();
          throw new Error(text || `HTTP ${startRes.status}`);
        }
        const summary = (await startRes.json()) as SessionSummary;
        if (cancelled) return;
        await hydrate(summary.sessionId);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to start');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    async function hydrate(sessionId: string) {
      const res = await apiFetch(`${API_BASE}/api/crisis/${sessionId}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as SessionDetail;
      if (!cancelled) setSession(data);
    }
    return () => {
      cancelled = true;
    };
  }, [apiFetch]);

  // ---- 1s ticker for the countdown ----
  useEffect(() => {
    if (!session) return;
    tickRef.current = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, [session]);

  const remainingSec = useMemo(() => {
    if (!session) return 0;
    return computeRemainingSec(session.endsAt, now);
  }, [session, now]);

  // ---- Submit a decision ----
  const submitDecision = useCallback(
    async (decisionId: string) => {
      if (!session) return;
      setSubmitting(true);
      setError(null);
      try {
        const res = await apiFetch(`${API_BASE}/api/crisis/${session.id}/decide`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decisionId,
            rationale: rationale.trim() || undefined,
          }),
        });
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || `HTTP ${res.status}`);
        }
        const data = (await res.json()) as DecideResponse;
        setResult(data);
        setSession((s) => (s ? { ...s, status: data.status, score: data.score } : s));
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to submit decision');
      } finally {
        setSubmitting(false);
      }
    },
    [session, rationale, apiFetch],
  );

  // ---- Finish early (no decision). Score 0. ----
  const finishEarly = useCallback(async () => {
    if (!session) return;
    try {
      const res = await apiFetch(`${API_BASE}/api/crisis/${session.id}/finish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `HTTP ${res.status}`);
      }
      setSession((s) => (s ? { ...s, status: 'completed', score: 0 } : s));
      setResult({
        id: session.id,
        status: 'completed',
        score: 0,
        xpAwarded: 0,
        feedback: 'You finished the drill without picking an option. Real on-calls do that sometimes too — it just means no XP and no rubric credit. Try the next one.',
        decidedAt: new Date().toISOString(),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to finish');
    }
  }, [session, apiFetch]);

  // ---- Renders ----

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12 font-mono">
        <Loader2 className="h-6 w-6 animate-spin text-ink-900" />
        <span className="ml-2 text-xs text-ink-900 font-mono">$ spinning up the war room…</span>
      </div>
    );
  }

  if (error && !session) {
    return (
      <div className="flex-1 p-8">
        <div className="max-w-xl mx-auto terminal-window">
          <div className="terminal-header">
            <span>$ ./crisis --error</span>
          </div>
          <div className="p-6 font-mono">
            <div className="flex items-center gap-2 dot-error font-bold text-sm">
              <AlertTriangle className="h-4 w-4" />
              <span>Could not start Crisis Mode</span>
            </div>
            <div className="text-xs text-ink-700 mt-2 font-mono">$ {error}</div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn btn-primary mt-4 text-xs"
            >
              ↵ try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (result && session) {
    return <CrisisRecapView result={result} sessionId={session.id} onBack={() => navigate('/')} />;
  }

  if (!session) return null;

  const scenario = session.scenario;

  return (
    <div className="flex-1 overflow-y-auto bg-[#f4f1ea] font-mono">
      <div className="max-w-3xl mx-auto p-6">
        {/* Header: title + countdown */}
        <header className="terminal-window mb-4">
          <div className="terminal-header">
            <span>$ cat /crisis/{session.slug}.md</span>
            <CountdownPill remainingSec={remainingSec} />
          </div>
          <div className="p-5">
            <div className="text-[10px] text-ink-500 uppercase tracking-wider font-mono">
              $ crisis mode · {session.track} · {scenario.company}
            </div>
            <h1 className="text-xl font-bold text-ink-900 mt-1 accent-serif">{scenario.title}</h1>
            <p className="text-sm text-ink-700 mt-3 whitespace-pre-line">{scenario.brief}</p>
          </div>
        </header>

        {/* Facts the on-call should keep in mind */}
        {scenario.facts.length > 0 && (
          <section className="terminal-window mb-4">
            <div className="terminal-header">
              <span>$ cat /crisis/{session.slug}/facts.md</span>
            </div>
            <div className="p-5">
              <div className="cmd-label">$ what you know</div>
              <ul className="text-sm text-ink-700 list-none pl-0 space-y-1 font-mono mt-2">
                {scenario.facts.map((f, i) => (
                  <li key={i}><span className="text-ink-500 mr-1">→</span>{f}</li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* Decision options */}
        <section className="terminal-window">
          <div className="terminal-header">
            <span>$ ./decide --options</span>
          </div>
          <div className="p-5">
            <div className="cmd-label">$ pick a move</div>
            <ol className="space-y-2 mt-2">
              {scenario.decisions.map((d, idx) => (
                <li key={d.id}>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void submitDecision(d.id)}
                    className={clsx(
                      'w-full text-left border p-3 transition-colors',
                      'border-ink-300 hover:border-ink-900 hover:bg-ink-50',
                      'disabled:opacity-50 disabled:cursor-not-allowed',
                      'flex items-start justify-between gap-3',
                      'bg-white',
                    )}
                  >
                    <div>
                      <div className="text-sm font-bold text-ink-900 font-mono">
                        <span className="text-ink-500 mr-1">[{idx + 1}]</span>
                        {d.label}
                      </div>
                      {d.rationaleHint && (
                        <div className="text-xs text-ink-500 mt-1 font-mono">// {d.rationaleHint}</div>
                      )}
                    </div>
                    <ChevronRight className="h-4 w-4 text-ink-500 mt-1" />
                  </button>
                </li>
              ))}
            </ol>

            <div className="mt-5">
              <div className="cmd-label">$ reasoning (optional)</div>
              <div className="flex items-start mt-1">
                <span className="px-2 py-2 text-sm bg-ink-50 border-l-2 border-y border-ink-300 select-none">$</span>
                <textarea
                  id="crisis-rationale"
                  rows={3}
                  maxLength={2000}
                  value={rationale}
                  onChange={(e) => setRationale(e.target.value)}
                  placeholder="One or two lines on why you picked this."
                  className="flex-1 border-y border-r border-ink-300 px-3 py-2 text-sm font-mono bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <div className="text-xs text-ink-500 font-mono">
                {scenario.voiceRules && scenario.voiceRules.length > 0 && (
                  <span>$ voice: {scenario.voiceRules[0]}</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => void finishEarly()}
                disabled={submitting}
                className="text-xs text-ink-500 hover:text-ink-900 underline disabled:opacity-50 font-mono"
              >
                ↳ finish without deciding
              </button>
            </div>
          </div>
        </section>

        {error && (
          <div className="mt-4 terminal-window">
            <div className="p-3 text-xs font-mono">
              <div className="dot-error"><span>●</span> {error}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---- Subcomponents ----

function CountdownPill({ remainingSec }: { remainingSec: number }) {
  const lowTime = remainingSec < 60;
  return (
    <div
      className={clsx(
        'flex items-center gap-2 px-2.5 py-0.5 border text-xs font-mono tabular-nums',
        lowTime
          ? 'dot-error border-ink-900'
          : 'border-ink-300 text-ink-700',
      )}
      aria-label="Time remaining"
    >
      <Clock className="h-3 w-3" />
      {formatMMSS(remainingSec)}
    </div>
  );
}

function CrisisRecapView({
  result,
  sessionId,
  onBack,
}: {
  result: DecideResponse;
  sessionId: string;
  onBack: () => void;
}) {
  const { apiFetch } = useAuth();
  const passed = result.score >= 60;
  return (
    <div className="flex-1 overflow-y-auto bg-[#f4f1ea] font-mono">
      <div className="max-w-2xl mx-auto p-6">
        <div className="terminal-window">
          <div className="terminal-header">
            <span>$ cat /crisis/result.json</span>
            <span className={passed ? 'dot-ok' : 'text-ink-500'}>
              {passed ? '● passed' : '○ failed'}
            </span>
          </div>
          <div className="p-6">
            <div className="cmd-label">$ crisis mode · complete</div>
            <h1 className="text-2xl font-bold text-ink-900 mt-1">
              Score: {result.score}/100
            </h1>
            <p
              className={clsx(
                'text-xs mt-1 font-mono',
                passed ? 'dot-ok' : 'text-ink-700',
              )}
            >
              {result.xpAwarded > 0
                ? `+${result.xpAwarded} XP added to your ledger`
                : '// no XP awarded — try another drill'}
            </p>

            <div className="mt-6">
              <div className="cmd-label">$ what the senior on-call would have done</div>
              <p className="text-sm text-ink-700 mt-2 whitespace-pre-line">{result.feedback}</p>
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onBack}
                className="btn btn-primary text-xs"
              >
                ↵ back to dashboard
              </button>
              <Link
                to="/portfolio"
                className="btn btn-secondary text-xs"
              >
                ./portfolio
              </Link>
              {passed && (
                <span className="ml-auto inline-flex items-center gap-1 text-xs dot-ok font-mono">
                  <CheckCircle2 className="h-3 w-3" />
                  counts toward your certificate
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Phase 5B — blameless postmortem. The form is always shown
            after a drill resolves (completed or expired). We persist
            the user's draft to /crisis/:id/postmortem as they fill it. */}
        <PostmortemForm sessionId={sessionId} apiFetch={apiFetch} />
      </div>
    </div>
  );
}

interface PostmortemShape {
  impact: string;
  rootCause: string;
  whatWorked: string;
  whatChanges: string;
}

const EMPTY_PM: PostmortemShape = {
  impact: '',
  rootCause: '',
  whatWorked: '',
  whatChanges: '',
};

function PostmortemForm({
  sessionId,
  apiFetch,
}: {
  sessionId: string;
  apiFetch: (path: string, init?: RequestInit) => Promise<Response>;
}) {
  const [pm, setPm] = useState<PostmortemShape>(EMPTY_PM);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await apiFetch(`${API_BASE}/api/crisis/${sessionId}/postmortem`);
        if (r.ok) {
          const data = (await r.json()) as { postmortem: PostmortemShape | null };
          if (!cancelled && data.postmortem) {
            setPm({ ...EMPTY_PM, ...data.postmortem });
          }
        }
      } catch {
        /* silent */
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  function update<K extends keyof PostmortemShape>(key: K, value: PostmortemShape[K]) {
    setPm((p) => ({ ...p, [key]: value }));
  }

  async function save() {
    setSaving(true);
    try {
      await apiFetch(`${API_BASE}/api/crisis/${sessionId}/postmortem`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pm),
      });
      setSavedAt(new Date().toISOString());
    } finally {
      setSaving(false);
    }
  }

  const filled = Object.values(pm).filter((v) => v.trim().length > 0).length;

  return (
    <div className="terminal-window mt-4" data-testid="postmortem-form">
      <div className="terminal-header">
        <span>
          <FileText className="inline h-3 w-3 mr-1" /> $ write-postmortem.md
        </span>
        <span className="text-[10px] text-ink-500 font-mono">
          {filled}/4 sections filled
        </span>
      </div>
      <div className="p-5 space-y-4">
        <p className="text-xs text-ink-700 font-mono">
          // blameless postmortem — keep the language factual. The point
          // is to learn from the system, not to name-and-shame a person.
        </p>
        <Field
          label="1 · impact"
          hint="Who was affected, for how long, and how we measured it."
          value={pm.impact}
          onChange={(v) => update('impact', v)}
        />
        <Field
          label="2 · root cause"
          hint="The actual technical/systemic cause. Not the human who clicked."
          value={pm.rootCause}
          onChange={(v) => update('rootCause', v)}
        />
        <Field
          label="3 · what worked"
          hint="Detections, mitigations, comms, runbooks that held up."
          value={pm.whatWorked}
          onChange={(v) => update('whatWorked', v)}
        />
        <Field
          label="4 · what we'll change"
          hint="Concrete action items for the next sprint."
          value={pm.whatChanges}
          onChange={(v) => update('whatChanges', v)}
        />
        <div className="flex items-center justify-between pt-2 border-t border-ink-200">
          <div className="text-[10px] font-mono text-ink-500">
            {savedAt ? `saved ${new Date(savedAt).toLocaleTimeString()}` : loaded ? 'unsaved' : 'loading…'}
          </div>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || !loaded}
            className="btn btn-primary text-xs"
          >
            {saving ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Save className="h-3 w-3 mr-1" />}
            {saving ? 'saving…' : 'save postmortem'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="block text-[10px] uppercase tracking-wider text-ink-500 font-mono mb-1">
        {label}
      </label>
      <p className="text-[10px] text-ink-500 font-mono mb-1">// {hint}</p>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        className="w-full border border-ink-200 bg-white px-2 py-1 text-xs font-mono"
      />
    </div>
  );
}

export default CrisisPage;
