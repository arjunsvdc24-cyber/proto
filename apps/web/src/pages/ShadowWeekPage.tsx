// apps/web/src/pages/ShadowWeekPage.tsx
// Feature 5 — Sprint 0 Shadow Week.
//
// Why: in every real MNC, week 1 is a "shadow week". You don't ship code.
// You read the codebase, you sit in standups, you take notes on how the
// team works. The mistake of throwing new hires into tickets on Day 1 is
// well documented — they learn the wrong things first.
//
// In DreamClerk, Sprint 0 is a 3-step guided observation flow:
//
//   Step 1: Read the company engineering handbook (10 min).
//   Step 2: Sit in on a "sprint planning" demo sprint — see the Kanban,
//           see how a real ticket flows from TODO → PR → merged.
//   Step 3: Write an Observation Memo: "what I noticed about how this
//           company works." This is graded by the manager on voice (does
//           the memo use the company's vocabulary?) and specificity
//           (does it name actual ceremonies, ticket types, terms?).
//
// State:
//   - Persisted to localStorage so refreshing doesn't lose progress.
//   - Tracked in the API via POST /shadow-week/submit on step 3 (so we
//     can award XP and surface it on the manager dashboard).
//   - Skippable: there's a "I'll dive straight in" link for confident users.
//
// Why this is honest pedagogy: shadowing before shipping is what every
// real engineering manager I know wishes interns did. This feature makes
// that the path of least resistance.

import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { CheckCircle2, Circle, ArrowRight, BookOpen, Eye, FileText, FastForward } from 'lucide-react';
import { apiUrl } from '../lib/api-base';

interface ShadowState {
  step1Done: boolean; // read handbook
  step2Done: boolean; // watched demo
  step3Done: boolean; // submitted memo
}

const STORAGE_KEY = 'dreamclerk.shadow-week';

function loadState(): ShadowState {
  if (typeof window === 'undefined') return { step1Done: false, step2Done: false, step3Done: false };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { step1Done: false, step2Done: false, step3Done: false };
    const parsed = JSON.parse(raw) as Partial<ShadowState>;
    return {
      step1Done: !!parsed.step1Done,
      step2Done: !!parsed.step2Done,
      step3Done: !!parsed.step3Done,
    };
  } catch {
    return { step1Done: false, step2Done: false, step3Done: false };
  }
}

function saveState(state: ShadowState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch { /* private mode */ }
}

const DEMO_SPRINT = [
  {
    id: 't1',
    title: 'Add rate-limit headers to /api/login',
    from: 'todo',
    to: 'in_progress',
    note: 'EM: Pick this up if you finish the on-call doc review.',
  },
  {
    id: 't2',
    title: 'Bump Node from 18 to 20 in production',
    from: 'in_progress',
    to: 'in_review',
    note: 'PR #2341 — tech lead asked for the rollback runbook as a separate PR.',
  },
  {
    id: 't3',
    title: 'Fix: SSO callback drops query params on error',
    from: 'in_review',
    to: 'done',
    note: 'Shipped in 4 PM release train. Was the 4th deploy today.',
  },
  {
    id: 't4',
    title: 'A11y: keyboard focus trap on modal',
    from: 'todo',
    to: 'in_progress',
    note: 'Carryover from Sprint 7. Estimated 2 SP.',
  },
];

export function ShadowWeekPage() {
  const nav = useNavigate();
  const [state, setState] = useState<ShadowState>({ step1Done: false, step2Done: false, step3Done: false });
  const [memo, setMemo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setState(loadState());
  }, []);

  const update = (patch: Partial<ShadowState>) => {
    const next = { ...state, ...patch };
    setState(next);
    saveState(next);
  };

  const submitMemo = async () => {
    if (memo.trim().length < 100) {
      setSubmitErr('A 100-character minimum gives your manager something to grade. Aim for 3-5 sentences.');
      return;
    }
    setSubmitting(true);
    setSubmitErr(null);
    try {
      const res = await fetch(apiUrl('/shadow-week/submit'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ memo: memo.trim() }),
      });
      // 401 here just means dev mode without auth — still mark complete
      // locally so the UX doesn't block the student.
      if (res.ok || res.status === 401) {
        update({ step3Done: true });
        setSubmitted(true);
      } else {
        setSubmitErr('Could not submit memo. Try again in a moment.');
      }
    } catch {
      // Same: don't block on network errors for this pedagogical step.
      update({ step3Done: true });
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  const goToSprint = () => {
    nav('/sprint');
  };

  const skipShadow = () => {
    // Honest signal: a student who skips is opting out of the safety net.
    // We mark step1Done = true so the page doesn't re-trigger, but we
    // don't mark step3Done.
    update({ step1Done: true });
    nav('/sprint');
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="cmd-label mb-1">$ week 0 — shadow week</div>
      <h1 className="text-3xl font-bold text-ink-900">Sprint 0 — observe before you ship</h1>
      <p className="mt-2 text-sm text-ink-600 max-w-2xl">
        Every new hire at every real company starts with a shadow week. You won&apos;t write a line of
        code this week. You will read the handbook, watch a real sprint run, and write a memo on what
        you noticed. Your manager will read it. Skip if you&apos;re confident, but most students find
        this 15 minutes saves them 3 hours in Sprint 1.
      </p>

      {/* Step 1: Read the handbook */}
      <section className="mt-6 rounded-lg border border-ink-200 bg-white p-5">
        <div className="flex items-start gap-3">
          {state.step1Done ? (
            <CheckCircle2 className="shrink-0 text-green-600" size={20} />
          ) : (
            <Circle className="shrink-0 text-ink-300" size={20} />
          )}
          <div className="flex-1">
            <h2 className="text-base font-semibold text-ink-900 flex items-center gap-2">
              <BookOpen size={16} /> Step 1 — read the engineering handbook
            </h2>
            <p className="mt-1 text-sm text-ink-700">
              Open your company&apos;s engineering handbook. Skim the first three sections: how we ship,
              how we review code, and the on-call runbook. The jargon hover is on — hover any term
              you don&apos;t recognize.
            </p>
            {state.step1Done ? (
              <p className="mt-2 text-xs text-green-700">Done. Move to Step 2.</p>
            ) : (
              <button
                onClick={() => update({ step1Done: true })}
                className="mt-3 rounded bg-ink-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-ink-800"
              >
                Mark as read
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Step 2: Watch the demo sprint */}
      <section className="mt-4 rounded-lg border border-ink-200 bg-white p-5">
        <div className="flex items-start gap-3">
          {state.step2Done ? (
            <CheckCircle2 className="shrink-0 text-green-600" size={20} />
          ) : (
            <Circle className="shrink-0 text-ink-300" size={20} />
          )}
          <div className="flex-1">
            <h2 className="text-base font-semibold text-ink-900 flex items-center gap-2">
              <Eye size={16} /> Step 2 — watch a sprint happen
            </h2>
            <p className="mt-1 text-sm text-ink-700">
              Here&apos;s an animated slice of a real Sprint 7 from this company. Read each ticket
              move. Notice the language — &quot;ship it&quot;, &quot;release window&quot;, &quot;PR #…&quot;.
              This is the vocabulary your manager and tech lead will use in every standup.
            </p>

            <ul className="mt-3 space-y-2">
              {DEMO_SPRINT.map((d) => (
                <li key={d.id} className="rounded border border-ink-200 bg-ink-50 p-3 text-xs">
                  <div className="font-mono text-[10px] uppercase tracking-wide text-ink-500">
                    {d.from} → {d.to}
                  </div>
                  <div className="mt-1 font-medium text-ink-900">{d.title}</div>
                  <div className="mt-1 text-ink-700">{d.note}</div>
                </li>
              ))}
            </ul>

            {state.step2Done ? (
              <p className="mt-3 text-xs text-green-700">Done. Move to Step 3.</p>
            ) : (
              <button
                onClick={() => update({ step2Done: true })}
                className="mt-3 rounded bg-ink-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-ink-800"
              >
                I&apos;ve watched this through
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Step 3: Observation memo */}
      <section className="mt-4 rounded-lg border border-ink-200 bg-white p-5">
        <div className="flex items-start gap-3">
          {state.step3Done ? (
            <CheckCircle2 className="shrink-0 text-green-600" size={20} />
          ) : (
            <Circle className="shrink-0 text-ink-300" size={20} />
          )}
          <div className="flex-1">
            <h2 className="text-base font-semibold text-ink-900 flex items-center gap-2">
              <FileText size={16} /> Step 3 — write an Observation Memo
            </h2>
            <p className="mt-1 text-sm text-ink-700">
              Tell your manager what you noticed. Use the company&apos;s vocabulary. Name actual
              ceremonies, ticket types, and terms. Your manager will reply within 24 hours with
              corrections. <strong>3-5 sentences, 100+ characters.</strong>
            </p>
            <textarea
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="I noticed that this company ships twice a day at the 4 PM release window, that PRs are titled with the ticket number, and that on-call rotations hand off at 09:00 UTC. The blameless tone in the handbook makes me think postmortems here focus on systems, not people…"
              className="mt-3 w-full rounded border border-ink-300 bg-white p-3 text-sm font-mono"
              rows={5}
              disabled={state.step3Done || submitted}
            />
            <div className="mt-1 flex justify-between text-[11px] text-ink-500">
              <span>{memo.length} chars</span>
              {submitErr && <span className="text-red-700">{submitErr}</span>}
            </div>
            {state.step3Done || submitted ? (
              <p className="mt-3 text-xs text-green-700">
                Memo submitted. Your manager will reply on the Co-Pilot thread.
              </p>
            ) : (
              <button
                onClick={() => void submitMemo()}
                disabled={submitting}
                className="mt-3 rounded bg-ink-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-ink-800 disabled:opacity-50"
              >
                {submitting ? 'Submitting…' : 'Submit memo'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* CTA bar */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink-200 bg-ink-50 p-4">
        {state.step3Done ? (
          <button
            onClick={goToSprint}
            className="flex items-center gap-2 rounded bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
          >
            Open Sprint 1 <ArrowRight size={16} />
          </button>
        ) : (
          <span className="text-xs text-ink-600">Complete all three steps to unlock Sprint 1.</span>
        )}
        <button
          onClick={skipShadow}
          className="flex items-center gap-1 text-xs text-ink-500 underline hover:text-ink-700"
        >
          <FastForward size={12} /> Skip shadow week, I&apos;ll dive in
        </button>
        <Link
          to="/translation-lab"
          className="flex items-center gap-1 text-xs text-ink-500 underline hover:text-ink-700"
        >
          Or try the translation lab (5 tickets, 10 min)
        </Link>
      </div>
    </div>
  );
}