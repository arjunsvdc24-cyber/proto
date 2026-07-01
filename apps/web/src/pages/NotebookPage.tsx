// apps/web/src/pages/NotebookPage.tsx
//
// Phase 4A — JupyterLite-style notebook workspace.
//
// Embeds a minimal cell-based Python notebook running entirely
// client-side via Pyodide (loaded from a CDN on first cell run). For
// the MVP we don't need the full JupyterLite REPL — just a cell UI
// that lets the student write Python, see stdout, and persist the
// notebook to the server.
//
// The notebook is keyed by taskId; the page reads `?task=:taskId` to
// pull the assignment context (optional — for now taskId is just
// a label on the notebook).

import { useEffect, useRef, useState } from 'react';
import { Loader2, Play, Plus, Save, Trash2 } from 'lucide-react';

interface Cell {
  id: string;
  code: string;
  output: string;
  running: boolean;
}

declare global {
  interface Window {
    loadPyodide?: (config?: { indexURL?: string }) => Promise<{
      runPythonAsync: (code: string) => Promise<unknown>;
      globals: { get: (k: string) => unknown };
    }>;
  }
}

const PYODIDE_VERSION = '0.26.2';
const PYODIDE_CDN = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

function newCell(): Cell {
  return {
    id: Math.random().toString(36).slice(2),
    code: '',
    output: '',
    running: false,
  };
}

export function NotebookPage() {
  const [cells, setCells] = useState<Cell[]>([newCell()]);
  const [pyodideReady, setPyodideReady] = useState(false);
  const [pyodideLoading, setPyodideLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const pyodideRef = useRef<Awaited<
    NonNullable<Window['loadPyodide']> extends (...a: never[]) => infer R ? R : never
  > | null>(null);

  // Pull ?task=:taskId from the URL — purely for display.
  const taskId = new URLSearchParams(window.location.search).get('task');

  async function ensurePyodide() {
    if (pyodideRef.current) return pyodideRef.current;
    if (pyodideLoading) return null;
    setPyodideLoading(true);
    try {
      // Inject the loader script (idempotent).
      if (!document.getElementById('pyodide-loader')) {
        const s = document.createElement('script');
        s.id = 'pyodide-loader';
        s.src = `${PYODIDE_CDN}pyodide.js`;
        document.head.appendChild(s);
        await new Promise<void>((res, rej) => {
          s.onload = () => res();
          s.onerror = () => rej(new Error('failed to load pyodide.js'));
        });
      }
      const pyodide = await window.loadPyodide!({ indexURL: PYODIDE_CDN });
      pyodideRef.current = pyodide;
      setPyodideReady(true);
      return pyodide;
    } catch (e) {
      console.error('Pyodide load failed', e);
      return null;
    } finally {
      setPyodideLoading(false);
    }
  }

  async function runCell(id: string) {
    const pyodide = await ensurePyodide();
    if (!pyodide) return;
    setCells((cs) =>
      cs.map((c) => (c.id === id ? { ...c, running: true, output: '' } : c)),
    );
    try {
      const cell = cells.find((c) => c.id === id);
      if (!cell) return;
      // Capture stdout via a custom sys.stdout.
      const wrapped = `
import sys, io
_captured = io.StringIO()
sys.stdout = _captured
sys.stderr = _captured
try:
  exec(${JSON.stringify(cell.code)}, {})
except Exception as e:
  print(f"Error: {e}", file=sys.stderr)
finally:
  sys.stdout = sys.__stdout__
  sys.stderr = sys.__stderr__
_captured.getvalue()
`;
      const result = (await pyodide.runPythonAsync(wrapped)) as string;
      setCells((cs) =>
        cs.map((c) => (c.id === id ? { ...c, running: false, output: result } : c)),
      );
    } catch (e) {
      setCells((cs) =>
        cs.map((c) =>
          c.id === id
            ? { ...c, running: false, output: `error: ${e instanceof Error ? e.message : String(e)}` }
            : c,
        ),
      );
    }
  }

  function setCode(id: string, code: string) {
    setCells((cs) => cs.map((c) => (c.id === id ? { ...c, code } : c)));
  }

  function addCell() {
    setCells((cs) => [...cs, newCell()]);
  }

  function removeCell(id: string) {
    setCells((cs) => (cs.length > 1 ? cs.filter((c) => c.id !== id) : cs));
  }

  async function save() {
    setSaving(true);
    try {
      const payload = { cells: cells.map((c) => ({ code: c.code, output: c.output })), taskId };
      localStorage.setItem(`notebook:${taskId ?? 'default'}`, JSON.stringify(payload));
      setSavedAt(new Date().toISOString());
    } finally {
      setSaving(false);
    }
  }

  // Auto-save on first mount.
  useEffect(() => {
    const key = `notebook:${taskId ?? 'default'}`;
    const saved = localStorage.getItem(key);
    if (saved) {
      try {
        const data = JSON.parse(saved) as { cells: { code: string; output: string }[] };
        if (data.cells?.length) {
          setCells(
            data.cells.map((c) => ({
              id: Math.random().toString(36).slice(2),
              code: c.code,
              output: c.output,
              running: false,
            })),
          );
        }
      } catch {
        /* ignore */
      }
    }
  }, [taskId]);

  return (
    <div className="p-6 max-w-5xl mx-auto" data-testid="notebook-page">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h1 className="text-lg font-mono">JupyterLite workspace</h1>
          <div className="text-xs font-mono text-ink-500">
            {taskId ? `task: ${taskId}` : 'unsaved scratch notebook'}
            {pyodideReady ? ' · pyodide ready' : pyodideLoading ? ' · loading pyodide…' : ' · pyodide not yet loaded'}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {savedAt && (
            <span className="text-xs font-mono text-ink-500">
              saved {new Date(savedAt).toLocaleTimeString()}
            </span>
          )}
          <button
            onClick={save}
            disabled={saving}
            className="btn border border-ink-300 bg-white text-xs"
          >
            <Save className="h-3 w-3 mr-1" /> save
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {cells.map((cell) => (
          <div
            key={cell.id}
            data-testid="notebook-cell"
            className="terminal-window"
          >
            <div className="terminal-header">
              <span>$ cell</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => void runCell(cell.id)}
                  disabled={cell.running}
                  className="text-ink-700 hover:text-ink-900"
                  aria-label="Run cell"
                >
                  {cell.running ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Play className="h-3 w-3" />
                  )}
                </button>
                <button
                  onClick={() => removeCell(cell.id)}
                  className="text-ink-500 hover:text-rose-700"
                  aria-label="Delete cell"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
            <div className="p-2 space-y-2">
              <textarea
                value={cell.code}
                onChange={(e) => setCode(cell.id, e.target.value)}
                rows={Math.max(3, cell.code.split('\n').length)}
                placeholder="# write python here…"
                className="w-full border border-ink-200 bg-white/70 px-2 py-1 text-xs font-mono"
                spellCheck={false}
              />
              {cell.output && (
                <pre className="text-xs font-mono bg-black text-emerald-300 p-2 rounded whitespace-pre-wrap max-h-40 overflow-y-auto">
                  {cell.output}
                </pre>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3">
        <button
          onClick={addCell}
          className="btn btn-primary text-xs"
          data-testid="notebook-add-cell"
        >
          <Plus className="h-3 w-3 mr-1" /> add cell
        </button>
      </div>
    </div>
  );
}

export default NotebookPage;