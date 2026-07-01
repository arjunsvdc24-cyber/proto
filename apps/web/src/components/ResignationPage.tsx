// apps/web/src/components/ResignationPage.tsx
//
// Phase 3D — Resignation flow. Shows the active assignment, lets the
// user write a letter, on submit closes the assignment + issues an
// experience letter, then displays the experience letter.

import { useEffect, useState } from 'react';
import { AlertTriangle, FileText, Loader2 } from 'lucide-react';

interface LetterResp {
  letter: string;
  context: { company: string; track: string; level: string; totalXp: number; tasksDone: number; avgScore: number | null };
  managerName: string | null;
}

interface ResignResp {
  ok: boolean;
  experienceLetter: string;
  metrics: { tasksDone: number; avgScore: number | null; totalXp: number };
}

interface ActiveResp {
  assignment: {
    id: string;
    track: { name: string; company: { name: string } };
    level: { name: string };
  } | null;
  manager: { id: string; name: string } | null;
}

interface Props {
  apiFetch: (path: string, init?: RequestInit) => Promise<Response>;
}

export function ResignationPanel({ apiFetch }: Props) {
  const [active, setActive] = useState<ActiveResp | null>(null);
  const [letter, setLetter] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ResignResp | null>(null);
  const [existing, setExisting] = useState<LetterResp | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const [actRes, existingRes] = await Promise.all([
      apiFetch('/me/active'),
      apiFetch('/resignation/letter'),
    ]);
    if (actRes.ok) {
      const data = (await actRes.json()) as ActiveResp;
      setActive(data);
    }
    if (existingRes.ok) {
      const data = (await existingRes.json()) as LetterResp;
      setExisting(data);
    } else {
      setExisting(null);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit() {
    if (letter.trim().length < 20) {
      setError('Letter must be at least 20 characters.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const r = await apiFetch('/resignation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ letter: letter.trim() }),
      });
      if (!r.ok) {
        const data = (await r.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? `HTTP ${r.status}`);
        return;
      }
      const data = (await r.json()) as ResignResp;
      setResult(data);
      setLetter('');
      await load();
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <div className="terminal-window" data-testid="resignation-result">
        <div className="terminal-header">
          <span>
            <FileText className="inline h-3 w-3 mr-1" /> experience letter
          </span>
        </div>
        <div className="p-3 space-y-2">
          <pre className="text-xs font-mono whitespace-pre-wrap text-ink-800 max-h-[600px] overflow-y-auto">
            {result.experienceLetter}
          </pre>
          <button
            onClick={() => setResult(null)}
            className="text-xs text-ink-500 hover:text-ink-900"
          >
            back
          </button>
        </div>
      </div>
    );
  }

  if (existing) {
    return (
      <div className="terminal-window" data-testid="existing-letter">
        <div className="terminal-header">
          <span>
            <FileText className="inline h-3 w-3 mr-1" /> experience letter (issued)
          </span>
        </div>
        <div className="p-3">
          <pre className="text-xs font-mono whitespace-pre-wrap text-ink-800 max-h-[600px] overflow-y-auto">
            {existing.letter}
          </pre>
        </div>
      </div>
    );
  }

  if (!active || !active.assignment) {
    return (
      <div className="terminal-window">
        <div className="terminal-header">
          <span>$ ./resign</span>
        </div>
        <div className="p-3 text-xs font-mono text-ink-500">
          no active assignment to resign from
        </div>
      </div>
    );
  }

  return (
    <div className="terminal-window" data-testid="resignation-page">
      <div className="terminal-header">
        <span>
          $ ./resign · {active.assignment.track.company.name} · {active.assignment.track.name}/
          {active.assignment.level.name}
        </span>
      </div>
      <div className="p-3 space-y-3">
        <div className="flex items-start gap-2 text-xs font-mono text-amber-700 bg-amber-50 border border-amber-200 p-2">
          <AlertTriangle className="h-3 w-3 mt-0.5" />
          <span>
            Resigning closes your active assignment and issues an experience
            letter signed by {active.manager?.name ?? 'your manager'}. This
            action can&apos;t be undone.
          </span>
        </div>
        <div>
          <label className="text-[10px] uppercase text-ink-500 tracking-wider font-mono">
            letter
          </label>
          <textarea
            value={letter}
            onChange={(e) => setLetter(e.target.value)}
            rows={8}
            placeholder="Dear [Manager], I am writing to formally resign from my position as [Track] at [Company]…"
            className="w-full border border-ink-200 bg-white/70 px-2 py-1 text-xs font-mono"
          />
          <div className="text-[10px] font-mono text-ink-500 mt-1">
            {letter.length} chars · 20 minimum
          </div>
        </div>
        {error && (
          <div className="text-xs font-mono text-rose-700">⚠ {error}</div>
        )}
        <div className="flex justify-end gap-2">
          <button
            onClick={submit}
            disabled={submitting || letter.trim().length < 20}
            className="text-xs text-white bg-rose-700 px-3 py-1 disabled:opacity-50 flex items-center gap-1"
          >
            {submitting ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
            {submitting ? 'submitting…' : 'submit resignation'}
          </button>
        </div>
      </div>
    </div>
  );
}