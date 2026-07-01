// apps/web/src/pages/InterviewPage.tsx
// Multi-turn recruiter interview. Driven by /applications/:id/interview/turn.

import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/auth-context';

interface TurnResponse {
  transcriptId: string;
  question: string;
  turnIndex: number;
  totalTurns: number;
  finished: boolean;
  decision?: 'hired' | 'rejected';
  score?: number;
  feedback?: string;
  perAxisScores?: Record<string, number>;
}

interface ApplicationDetail {
  application: {
    id: string;
    status: string;
    track: { name: string; company: { name: string; voice: string } };
    level: { name: string };
  };
}

export function InterviewPage() {
  const { applicationId } = useParams();
  const { apiFetch } = useAuth();
  const nav = useNavigate();

  const [application, setApplication] = useState<ApplicationDetail['application'] | null>(null);
  const [turn, setTurn] = useState<TurnResponse | null>(null);
  const [transcript, setTranscript] = useState<Array<{ role: 'persona' | 'student'; content: string }>>([]);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const bootRef = useRef(false);

  // Load application detail (to show track + level in the header).
  useEffect(() => {
    (async () => {
      if (!applicationId) return;
      try {
        const r = await apiFetch(`/applications/${applicationId}`);
        if (r.ok) {
          const data = (await r.json()) as ApplicationDetail;
          setApplication(data.application);
        }
      } catch {
        // ignore
      }
    })();
  }, [applicationId, apiFetch]);

  // Open the interview with the first question (idempotent on the server).
  useEffect(() => {
    if (bootRef.current || !applicationId) return;
    bootRef.current = true;
    void sendTurn(undefined);
  }, [applicationId]);

  async function sendTurn(studentReply: string | undefined) {
    if (!applicationId) return;
    setSending(true);
    setErr(null);
    try {
      const res = await apiFetch(`/applications/${applicationId}/interview/turn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(studentReply ? { studentReply } : {}),
      });
      if (!res.ok) {
        setErr(`Interview failed (${res.status})`);
        setSending(false);
        return;
      }
      const t = (await res.json()) as TurnResponse;
      if (studentReply) {
        setTranscript((cur) => [...cur, { role: 'student', content: studentReply }]);
      }
      setTranscript((cur) => [...cur, { role: 'persona', content: t.question }]);
      setTurn(t);
      setReply('');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSending(false);
    }
  }

  async function onSubmitReply(e: React.FormEvent) {
    e.preventDefault();
    if (!reply.trim() || sending) return;
    await sendTurn(reply.trim());
  }

  if (!application) {
    return <div className="p-8 text-ink-500 font-mono">$ loading interview…</div>;
  }

  if (turn?.finished) {
    const isHired = turn.decision === 'hired';
    return (
      <div className="p-6 max-w-3xl mx-auto font-mono">
        <div className="cmd-label mb-2">$ ./interview --result</div>
        <h1 className="text-2xl font-bold">
          {isHired ? (
            <>● <span className="accent-serif">You got the role.</span></>
          ) : (
            <>○ Decision: not this time.</>
          )}
        </h1>
        <p className="text-xs text-ink-500 mt-1">
          {application.track.company.name} · {application.level.name} {application.track.name}
        </p>
        <div className="mt-6 terminal-window">
          <div className="terminal-header">
            <span>$ cat score.json</span>
            <span className={isHired ? 'text-ink-900' : 'text-ink-500'}>
              {isHired ? '● hired' : '○ not hired'}
            </span>
          </div>
          <div className="p-5">
            <div className="cmd-label">final score</div>
            <div className="text-3xl font-bold mt-1">{turn.score ?? 0} / 100</div>
            <div className="mt-4 whitespace-pre-line text-sm text-ink-700">{turn.feedback}</div>
          </div>
        </div>
        {isHired && (
          <button
            onClick={() => nav(`/onboard/${applicationId}`)}
            className="mt-6 btn btn-primary px-5 py-3"
          >
            ↵ Start Day 1
          </button>
        )}
        {!isHired && (
          <button
            onClick={() => nav('/browse')}
            className="mt-6 btn btn-secondary px-5 py-3"
          >
            ./browse other roles
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl mx-auto font-mono">
      <div className="cmd-label mb-2">$ ./interview --live</div>
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-bold">Recruiter Interview</h1>
        <div className="text-xs text-ink-500">
          {application.track.company.name} · {application.level.name} {application.track.name}
          {' · '}
          {turn ? `turn ${turn.turnIndex + 1} of ${turn.totalTurns}` : 'starting…'}
        </div>
      </div>

      <div className="mt-6 terminal-window">
        <div className="terminal-header">
          <span>$ tail -f /transcript.log</span>
          <span className="text-ink-500">live</span>
        </div>
        <div className="p-4 space-y-3">
          {transcript.map((m, i) => (
            <div
              key={i}
              className={`p-3 font-mono text-sm ${
                m.role === 'persona'
                  ? 'bg-ink-100 border-l-2 border-ink-900'
                  : 'bg-white border-l-2 border-ink-500'
              }`}
            >
              <div className="cmd-label mb-1">
                {m.role === 'persona' ? '$ recruiter' : '$ you'}
              </div>
              <div className="whitespace-pre-line text-ink-900">{m.content}</div>
            </div>
          ))}
        </div>
      </div>

      {err && <div className="mt-3 text-xs text-ink-900 font-mono">$ error: {err}</div>}

      <form onSubmit={onSubmitReply} className="mt-6">
        <div className="cmd-label mb-1">$ reply</div>
        <div className="flex items-start">
          <span className="px-2 py-2 text-sm bg-ink-50 border-l-2 border-y border-ink-300 select-none">$</span>
          <textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Type your reply (markdown ok, but plain text is fine)…"
            rows={4}
            className="flex-1 border-y border-r border-ink-300 px-3 py-2 text-sm font-mono bg-white focus:outline-none"
          />
        </div>
        <div className="mt-2 flex items-center justify-between">
          <div className="text-[10px] text-ink-500 font-mono">
            $ be specific · reference the question · under 2,000 chars
          </div>
          <button
            type="submit"
            disabled={!reply.trim() || sending}
            className="btn btn-primary px-4 py-2 text-sm disabled:opacity-50"
          >
            ↵ {sending ? 'sending…' : 'send reply'}
          </button>
        </div>
      </form>
    </div>
  );
}
