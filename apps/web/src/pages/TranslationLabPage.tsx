// apps/web/src/pages/TranslationLabPage.tsx
// Feature 6 — Ticket Translation Lab.
//
// Why: the single biggest mistake new hires make is treating the
// manager's Slack message and the tech lead's JIRA ticket as the same
// thing. They are not. The Slack message has *intent* (urgency, who to
// ping, when). The JIRA ticket has *acceptance* (what 'done' looks like,
// what's out of scope, what risks to flag). The translator is the new
// hire.
//
// In this lab, the student reads 5 ticket pairs (one per major scenario
// in the company), identifies who wrote the voice version (manager vs
// tech lead vs PM), and writes 3-5 acceptance criteria in their own
// words. The page then shows the company's "right answer" so they can
// see how their version compares.
//
// Why this is the bridge to Sprint 1: writing good acceptance criteria
// is the difference between a ticket that ships in 4 hours and a ticket
// that bounces for 3 days. We surface this in the lab so the student
// doesn't have to learn it from a code review comment.

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Lightbulb, ArrowRight } from 'lucide-react';
import { useAuth } from '../auth/auth-context';

interface TranslationExercise {
  id: string;
  voiceVersion: string;
  ticketVersion: {
    title: string;
    type: string;
    priority: string;
    description: string;
    outOfScope: string;
  };
  hints: {
    voice: string;
    ceremony: string;
    risk: string;
    postMerge: string;
  };
}

interface TranslationFile {
  companySlug: string;
  exerciseTitle: string;
  intro: string;
  exercises: TranslationExercise[];
}

interface StudentAnswer {
  voiceGuess: string;
  acceptance: string;
  riskGuess: string;
}

const STORAGE_KEY = 'dreamclerk.translation-lab';

function loadAnswers(): Record<string, StudentAnswer> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, StudentAnswer>) : {};
  } catch {
    return {};
  }
}

function saveAnswers(answers: Record<string, StudentAnswer>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
  } catch { /* private mode */ }
}

export function TranslationLabPage() {
  const { user } = useAuth();
  const companySlug = user?.companySlug ?? 'nexara';
  const nav = useNavigate();
  const [data, setData] = useState<TranslationFile | null>(null);
  const [answers, setAnswers] = useState<Record<string, StudentAnswer>>({});
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    setAnswers(loadAnswers());
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Load the exercise file from the content package. We use a
        // Vite import.meta.glob so we don't need an API endpoint for
        // static content.
        const modules = import.meta.glob('/content/companies/*/translation-exercises.json') as Record<
          string,
          () => Promise<TranslationFile>
        >;
        const match = Object.entries(modules).find(([p]) => p.includes(`/${companySlug}/`));
        if (!match) return;
        const mod = await match[1]();
        if (!cancelled) setData(mod);
      } catch (err) {
        // Silent — page renders an empty state if content is missing
        // (e.g. a company that doesn't have a translation lab yet).
        console.error('translation lab load failed', err);
      }
    })();
    return () => { cancelled = true; };
  }, [companySlug]);

  const setAnswer = (id: string, patch: Partial<StudentAnswer>) => {
    const next = { ...answers, [id]: { ...(answers[id] ?? { voiceGuess: '', acceptance: '', riskGuess: '' }), ...patch } };
    setAnswers(next);
    saveAnswers(next);
  };

  if (!data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <p className="text-sm text-ink-600">
          No translation lab found for company <code>{companySlug}</code>. Your company hasn&apos;t authored
          one yet — go straight to Sprint 1.
        </p>
      </div>
    );
  }

  const ex = data.exercises[activeIdx];
  if (!ex) return null;
  const a = answers[ex.id] ?? { voiceGuess: '', acceptance: '', riskGuess: '' };
  const completed = Object.values(answers).filter(
    (x) => x.voiceGuess && x.acceptance.length > 50,
  ).length;
  const allDone = completed === data.exercises.length;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="cmd-label mb-1">$ ticket-translation --lab</div>
      <h1 className="text-3xl font-bold text-ink-900">{data.exerciseTitle}</h1>
      <p className="mt-2 text-sm text-ink-600 max-w-2xl">{data.intro}</p>

      {/* Progress bar */}
      <div className="mt-4 flex items-center gap-3">
        <span className="text-xs text-ink-500">
          {completed} / {data.exercises.length} complete
        </span>
        <div className="h-1.5 flex-1 rounded-full bg-ink-100">
          <div
            className="h-full rounded-full bg-green-500 transition-all"
            style={{ width: `${(completed / data.exercises.length) * 100}%` }}
          />
        </div>
        {allDone && (
          <button
            onClick={() => nav('/sprint')}
            className="flex items-center gap-1 rounded bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700"
          >
            Open Sprint 1 <ArrowRight size={12} />
          </button>
        )}
      </div>

      {/* Tab nav */}
      <div className="mt-5 flex flex-wrap gap-2 border-b border-ink-200 pb-1">
        {data.exercises.map((e, i) => {
          const ans = answers[e.id];
          const isDone = ans && ans.voiceGuess && ans.acceptance.length > 50;
          return (
            <button
              key={e.id}
              onClick={() => setActiveIdx(i)}
              className={`flex items-center gap-1.5 rounded-t px-3 py-1.5 text-xs ${
                i === activeIdx
                  ? 'border-b-2 border-ink-900 bg-ink-50 font-semibold text-ink-900'
                  : 'text-ink-500 hover:text-ink-700'
              }`}
            >
              {isDone ? <CheckCircle2 size={12} className="text-green-600" /> : null}
              {i + 1}. {e.ticketVersion.title.slice(0, 32)}…
            </button>
          );
        })}
      </div>

      {/* Active exercise */}
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {/* Voice version */}
        <div className="rounded-lg border border-ink-200 bg-white p-4">
          <div className="text-[10px] uppercase tracking-wide text-ink-500">Voice version</div>
          <p className="mt-1 text-sm text-ink-900 italic">&ldquo;{ex.voiceVersion}&rdquo;</p>
        </div>

        {/* Ticket version */}
        <div className="rounded-lg border border-ink-200 bg-white p-4">
          <div className="text-[10px] uppercase tracking-wide text-ink-500">Ticket version</div>
          <div className="mt-1 space-y-1 text-xs">
            <div><span className="text-ink-500">Title:</span> {ex.ticketVersion.title}</div>
            <div><span className="text-ink-500">Type:</span> {ex.ticketVersion.type}</div>
            <div><span className="text-ink-500">Priority:</span> {ex.ticketVersion.priority}</div>
          </div>
          <p className="mt-2 text-xs text-ink-700 whitespace-pre-wrap">{ex.ticketVersion.description}</p>
          <p className="mt-2 text-[11px] text-ink-500">
            <span className="font-semibold">Out of scope:</span> {ex.ticketVersion.outOfScope}
          </p>
        </div>
      </div>

      {/* Student answers */}
      <div className="mt-5 space-y-4 rounded-lg border border-ink-300 bg-ink-50 p-4">
        <h2 className="text-sm font-semibold text-ink-900">Your translation</h2>

        <div>
          <label className="block text-xs font-medium text-ink-700">Who wrote the voice version?</label>
          <select
            value={a.voiceGuess}
            onChange={(e) => setAnswer(ex.id, { voiceGuess: e.target.value })}
            className="mt-1 rounded border border-ink-300 bg-white px-2 py-1 text-sm"
          >
            <option value="">— pick one —</option>
            <option value="manager">manager (EM / Priya)</option>
            <option value="tech_lead">tech lead (Ravi)</option>
            <option value="interviewer">interviewer / recruiter</option>
            <option value="colleague">peer engineer</option>
            <option value="pm">product manager</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-700">
            3-5 acceptance criteria in your own words (50+ chars)
          </label>
          <textarea
            value={a.acceptance}
            onChange={(e) => setAnswer(ex.id, { acceptance: e.target.value })}
            placeholder="- [ ] Acceptance criterion 1&#10;- [ ] Acceptance criterion 2&#10;- [ ] ..."
            rows={5}
            className="mt-1 w-full rounded border border-ink-300 bg-white p-2 text-xs font-mono"
          />
          <div className="mt-0.5 text-[10px] text-ink-500">{a.acceptance.length} chars</div>
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-700">What&apos;s the production risk?</label>
          <select
            value={a.riskGuess}
            onChange={(e) => setAnswer(ex.id, { riskGuess: e.target.value })}
            className="mt-1 rounded border border-ink-300 bg-white px-2 py-1 text-sm"
          >
            <option value="">— pick one —</option>
            <option value="none">none (internal doc, no user impact)</option>
            <option value="low">low (behind feature flag, easy rollback)</option>
            <option value="medium">medium (could break a non-critical path)</option>
            <option value="high">high (payments, auth, data loss)</option>
            <option value="incident">live incident (already impacting users)</option>
          </select>
        </div>
      </div>

      {/* Reveal answer */}
      <details className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4">
        <summary className="cursor-pointer text-sm font-semibold text-amber-900 flex items-center gap-2">
          <Lightbulb size={16} /> Show the company&apos;s answer
        </summary>
        <div className="mt-3 space-y-2 text-xs text-amber-900">
          <div><span className="font-semibold">Voice:</span> {ex.hints.voice}</div>
          <div><span className="font-semibold">Ceremony:</span> {ex.hints.ceremony}</div>
          <div><span className="font-semibold">Production risk:</span> {ex.hints.risk}</div>
          <div><span className="font-semibold">After merge:</span> {ex.hints.postMerge}</div>
        </div>
      </details>

      {/* Nav buttons */}
      <div className="mt-5 flex items-center justify-between">
        <button
          onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
          disabled={activeIdx === 0}
          className="rounded border border-ink-300 bg-white px-3 py-1.5 text-xs text-ink-700 hover:bg-ink-50 disabled:opacity-50"
        >
          ← Previous
        </button>
        <span className="text-[11px] text-ink-500">
          {activeIdx + 1} / {data.exercises.length}
        </span>
        <button
          onClick={() => setActiveIdx((i) => Math.min(data.exercises.length - 1, i + 1))}
          disabled={activeIdx === data.exercises.length - 1}
          className="rounded border border-ink-300 bg-white px-3 py-1.5 text-xs text-ink-700 hover:bg-ink-50 disabled:opacity-50"
        >
          Next →
        </button>
      </div>
    </div>
  );
}