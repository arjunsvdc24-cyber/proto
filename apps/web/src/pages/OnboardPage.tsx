// apps/web/src/pages/OnboardPage.tsx
// Day 1: the manager welcomes you, hands you the role brief, and you click
// "open sprint" to go to the work.
//
// The :assignmentId in the URL actually points to the applicationId (kept
// for SPA route compatibility) — the API returns the assignment + sprint
// for the application. This way the user lands here directly after the
// recruiter's "hired" decision.

import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/auth-context';

interface OnboardResponse {
  assignment: {
    id: string;
    status: string;
    startDate: string;
    sprints: Array<{ id: string; ordinal: number; endsAt: string }>;
  };
  welcome: { messageId: string; content: string } | null;
  created: boolean;
}

export function OnboardPage() {
  // For W3 the URL param is the applicationId; we use it to onboard.
  const { assignmentId } = useParams();
  const { apiFetch } = useAuth();
  const nav = useNavigate();

  const [data, setData] = useState<OnboardResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Guard against StrictMode double-fire. The /onboard endpoint is
  // idempotent on the server (it returns the existing assignment if
  // called twice) but firing it twice still costs a roundtrip and
  // a second welcome-message record. We mirror the InterviewPage
  // bootRef pattern: one effect owns the side effect, the other
  // owns the gate.
  const bootRef = useRef(false);

  useEffect(() => {
    if (bootRef.current || !assignmentId) return;
    bootRef.current = true;
    (async () => {
      try {
        // The :assignmentId param holds the applicationId for the Day 1 flow.
        const r = await apiFetch(`/applications/${assignmentId}/onboard`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        if (!r.ok) {
          setErr(`Onboard failed (${r.status})`);
          return;
        }
        const d = (await r.json()) as OnboardResponse;
        setData(d);
      } catch (e) {
        setErr((e as Error).message);
      }
    })();
  }, [assignmentId, apiFetch]);

  if (err) {
    return (
      <div className="p-8 max-w-3xl font-mono">
        <div className="cmd-label mb-2">$ ./onboard --error</div>
        <div className="terminal-window">
          <div className="terminal-header text-ink-900">$ error</div>
          <div className="p-4 text-sm text-ink-900">{err}</div>
        </div>
      </div>
    );
  }
  if (!data) return <div className="p-8 text-ink-500 font-mono">$ setting up your workspace…</div>;

  const firstSprint = data.assignment.sprints[0];

  return (
    <div className="p-6 max-w-3xl mx-auto font-mono">
      <div className="cmd-label mb-2">$ ./onboard --day-1</div>
      <div className="text-[10px] text-ink-500 uppercase tracking-wider mb-1">Day 1</div>
      <h1 className="text-2xl font-bold mt-1">Welcome to the team.</h1>
      <p className="text-xs text-ink-500 mt-1">
        Your manager just dropped a message below. Read it, then open Sprint 1 to start work.
      </p>

      {data.welcome && (
        <div className="mt-6 terminal-window">
          <div className="terminal-header">
            <span>$ cat /manager/welcome.md</span>
          </div>
          <div className="p-4">
            <div className="cmd-label mb-2">from your manager</div>
            <div className="text-sm whitespace-pre-line text-ink-900">{data.welcome.content}</div>
          </div>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="terminal-window">
          <div className="terminal-header">
            <span>$ cat /sprint/info.json</span>
          </div>
          <div className="p-4">
            <div className="cmd-label">sprint</div>
            <div className="text-lg font-bold mt-1">
              Sprint {firstSprint?.ordinal ?? 1}
            </div>
            <div className="text-xs text-ink-500 mt-1 font-mono">
              ends {firstSprint ? new Date(firstSprint.endsAt).toLocaleDateString() : 'in 2 weeks'}
            </div>
          </div>
        </div>
        <div className="terminal-window">
          <div className="terminal-header">
            <span>$ cat /assignment/status</span>
          </div>
          <div className="p-4">
            <div className="cmd-label">status</div>
            <div className="text-lg font-bold mt-1 capitalize">{data.assignment.status}</div>
            <div className="text-xs text-ink-500 mt-1 font-mono">
              started {new Date(data.assignment.startDate).toLocaleDateString()}
            </div>
          </div>
        </div>
      </div>

      {firstSprint && (
        <>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              onClick={() => nav('/shadow-week')}
              className="btn px-5 py-3 border border-ink-300 bg-white text-ink-900 hover:bg-ink-50"
            >
              ⇢ start shadow week first (recommended)
            </button>
            <button
              onClick={() => nav(`/sprint/${firstSprint.id}`)}
              className="btn btn-primary px-5 py-3"
            >
              ↵ open sprint {firstSprint.ordinal}
            </button>
          </div>
          <p className="mt-2 text-[10px] text-ink-500 max-w-md">
            Shadow week is a 15-minute observation flow that mirrors how real MNCs onboard new hires.
            Skip if you&apos;re confident.
          </p>
        </>
      )}
    </div>
  );
}
