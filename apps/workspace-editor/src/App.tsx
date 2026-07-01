// apps/workspace-editor/src/App.tsx
// Week 1: Monaco editor + iframe postMessage bridge skeleton.
// Week 4: full submission flow wired up to API.

import { useEffect, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import type { SubmissionFile, WorkspaceMessage, ParentMessage } from 'shared';

// Per-company workspace chrome (header label, accent, tech-lead name placeholder,
// welcome copy). Match by content/companies/<slug>/company.json.
const COMPANY_CHROME: Record<
  string,
  { label: string; accent: string; accentBg: string; welcome: string; techLead: string }
> = {
  'orbit-labs': {
    label: 'Orbit Labs · Workspace',
    accent: 'text-emerald-300',
    accentBg: 'bg-[#0e3b2e]',
    welcome:
      '// Orbit Labs research workspace — you are working inside an active experiment.\n// Submissions go through peer review on the internal ML forum.\n// Tip: hit Run (top-right) to execute the active file in the terminal below.',
    techLead: 'Dr. Aanya (Tech Lead)',
  },
  nexara: {
    label: 'Nexara · Workspace',
    accent: 'text-orange-300',
    accentBg: 'bg-[#7a2e0e]',
    welcome:
      '// Welcome to your Nexara workspace.\n// Edit this file, then click Run to execute it (terminal below),\n// or Submit to send it to Rahul (Tech Lead) for review.',
    techLead: 'Rahul (Tech Lead)',
  },
  vaultx: {
    label: 'VaultX · Workspace',
    accent: 'text-cyan-300',
    accentBg: 'bg-[#0e3b4a]',
    welcome:
      '// VaultX workspace — regulated environment.\n// Submissions require 3-person sign-off (engineering + compliance + risk).\n// All work is audit-logged.',
    techLead: 'Marcus (Tech Lead)',
  },
};

const DEFAULT_CHROME = {
  label: 'DreamClerk · Workspace',
  accent: 'text-blue-300',
  accentBg: 'bg-[#007acc]',
  welcome: '// DreamClerk workspace.\n// Hit Run to execute the active file in the terminal below.',
  techLead: 'Tech Lead',
};

function chromeFor(slug: string | null) {
  if (!slug) return DEFAULT_CHROME;
  return COMPANY_CHROME[slug] ?? { ...DEFAULT_CHROME, label: `${slug} · Workspace` };
}

function defaultFilesFor(slug: string | null): SubmissionFile[] {
  const c = chromeFor(slug);
  return [
    {
      path: 'src/index.js',
      content: `${c.welcome}

function solve(input) {
  // TODO: implement
  return input;
}

module.exports = { solve };
`,
    },
    {
      path: 'tests/solve.test.js',
      content: `const { solve } = require('../src/index');

test('solve returns the input', () => {
  expect(solve('hello')).toBe('hello');
});
`,
    },
    {
      path: 'README.md',
      content: `# Task

Fix the auth bug. The /api/auth/refresh endpoint loops when the token is
expired. Add a guard so the refresh fails fast and returns 401.

Acceptance criteria:
- [ ] Refresh returns 401 when token is expired
- [ ] No infinite loop
- [ ] Tests cover the new behavior
`,
    },
  ];
}

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const companyId = params.get('companyId');
  const chrome = chromeFor(companyId);
  const initialFiles = defaultFilesFor(companyId);

  const [files, setFiles] = useState<SubmissionFile[]>(initialFiles);
  const [activeFile, setActiveFile] = useState<string>(initialFiles[0]?.path ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [running, setRunning] = useState(false);
  const [terminalLines, setTerminalLines] = useState<Array<{ kind: 'in' | 'out' | 'err' | 'sys'; text: string }>>([
    { kind: 'sys', text: '// terminal ready. type `node src/index.js` or hit Run on a file.' },
  ]);
  const [stdin, setStdin] = useState('');
  const [cmd, setCmd] = useState('');
  const lastSubmittedRef = useRef<string | null>(null);
  const termEndRef = useRef<HTMLDivElement>(null);

  // Tell parent we're ready to receive files
  useEffect(() => {
    const ready: WorkspaceMessage = { type: 'ready' };
    window.parent.postMessage(ready, '*');
  }, []);

  // Listen for load files from parent
  useEffect(() => {
    const handler = (event: MessageEvent<ParentMessage>) => {
      const msg = event.data;
      if (msg?.type === 'loadFiles') {
        setFiles(msg.payload);
        if (msg.payload[0]) setActiveFile(msg.payload[0].path);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  // Notify parent on file changes (debounced)
  useEffect(() => {
    const t = setTimeout(() => {
      const message: WorkspaceMessage = { type: 'filesChanged', payload: files };
      window.parent.postMessage(message, '*');
    }, 300);
    return () => clearTimeout(t);
  }, [files]);

  // Auto-scroll terminal to bottom on new lines.
  useEffect(() => {
    termEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [terminalLines]);

  const handleSubmit = () => {
    if (submitting) return;
    setSubmitting(true);
    const taskId = new URLSearchParams(window.location.search).get('taskId') ?? 'unknown';
    const submitMsg: WorkspaceMessage = {
      type: 'submit',
      payload: { taskId, files, notes: 'First-pass submission' },
    };
    lastSubmittedRef.current = JSON.stringify(files);
    window.parent.postMessage(submitMsg, '*');
    setTerminalLines((l) => [...l, { kind: 'sys', text: '// submitted to tech lead for review' }]);
    setTimeout(() => setSubmitting(false), 1500);
  };

  // Run the active file on Judge0 via the API proxy.
  // /codegen/run lives at http://localhost:4000/codegen/run (or /api/codegen/run
  // when called through the Vite proxy). When the workspace-editor is loaded
  // standalone, we hit the API origin directly because there is no
  // /workspace → /api rewrite.
  const runActiveFile = async () => {
    if (running) return;
    const file = files.find((f) => f.path === activeFile);
    if (!file) return;
    const ext = (activeFile.split('.').pop() ?? '').toLowerCase();
    const lang = LANGUAGE_BY_EXT[ext];
    if (!lang) {
      setTerminalLines((l) => [
        ...l,
        { kind: 'err', text: `// cannot run .${ext} files — supported: ${Object.keys(LANGUAGE_BY_EXT).join(', ')}` },
      ]);
      return;
    }
    setRunning(true);
    setTerminalLines((l) => [...l, { kind: 'in', text: `$ run ${activeFile}` }]);
    try {
      // The workspace-editor is hosted at :5174. We talk to the API at
      // :4000 directly. The browser already loaded the iframe at :5174
      // so this is a same-origin call from a different origin — that
      // needs credentials: 'omit' + the API must allow the workspace
      // origin in CORS.
      const res = await fetch('http://localhost:4000/codegen/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: file.content, languageId: lang, stdin }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        setTerminalLines((l) => [...l, { kind: 'err', text: `// HTTP ${res.status}: ${text.slice(0, 200)}` }]);
        return;
      }
      const data = (await res.json()) as { stdout: string; stderr: string; exitCode: number; hadError: boolean };
      if (data.stdout) setTerminalLines((l) => [...l, { kind: 'out', text: data.stdout }]);
      if (data.stderr) setTerminalLines((l) => [...l, { kind: 'err', text: data.stderr }]);
      setTerminalLines((l) => [
        ...l,
        {
          kind: data.exitCode === 0 ? 'sys' : 'err',
          text: `// exit ${data.exitCode}`,
        },
      ]);
    } catch (err) {
      setTerminalLines((l) => [
        ...l,
        { kind: 'err', text: `// run failed: ${err instanceof Error ? err.message : 'unknown'}` },
      ]);
    } finally {
      setRunning(false);
    }
  };

  // Handle a typed command in the terminal. Currently supports:
  //   - `node <path>`, `python <path>`, `tsc <path>`, etc. (delegated to judge0)
  //   - `clear` — clear the terminal
  //   - `ls` / `cat <path>` — operate on the in-memory workspace files
  const runCommand = async (raw: string) => {
    const line = raw.trim();
    if (!line) return;
    setTerminalLines((l) => [...l, { kind: 'in', text: `$ ${line}` }]);
    if (line === 'clear') {
      setTerminalLines([{ kind: 'sys', text: '// terminal cleared' }]);
      return;
    }
    if (line === 'help') {
      setTerminalLines((l) => [
        ...l,
        {
          kind: 'sys',
          text:
            'commands: help | clear | ls | cat <path> | run <path> | node <path> | python <path>',
        },
      ]);
      return;
    }
    if (line === 'ls') {
      setTerminalLines((l) => [...l, { kind: 'out', text: files.map((f) => f.path).join('\n') }]);
      return;
    }
    if (line.startsWith('cat ')) {
      const target = line.slice(4).trim();
      const file = files.find((f) => f.path === target);
      if (!file) {
        setTerminalLines((l) => [...l, { kind: 'err', text: `// no such file: ${target}` }]);
        return;
      }
      setTerminalLines((l) => [...l, { kind: 'out', text: file.content }]);
      return;
    }
    // run <path> / node <path> / python <path> / go <path> etc.
    const m = line.match(/^(?:run|node|python3?|tsc|go|java|sql)\s+(.+)$/);
    if (m) {
      const target = m[1].trim();
      const file = files.find((f) => f.path === target);
      if (!file) {
        setTerminalLines((l) => [...l, { kind: 'err', text: `// no such file: ${target}` }]);
        return;
      }
      const ext = (target.split('.').pop() ?? '').toLowerCase();
      const lang = LANGUAGE_BY_EXT[ext];
      if (!lang) {
        setTerminalLines((l) => [...l, { kind: 'err', text: `// unsupported: .${ext}` }]);
        return;
      }
      setRunning(true);
      try {
        const res = await fetch('http://localhost:4000/codegen/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source: file.content, languageId: lang, stdin }),
        });
        const data = (await res.json()) as { stdout: string; stderr: string; exitCode: number; hadError: boolean };
        if (data.stdout) setTerminalLines((l) => [...l, { kind: 'out', text: data.stdout }]);
        if (data.stderr) setTerminalLines((l) => [...l, { kind: 'err', text: data.stderr }]);
        setTerminalLines((l) => [
          ...l,
          { kind: data.exitCode === 0 ? 'sys' : 'err', text: `// exit ${data.exitCode}` },
        ]);
      } catch (err) {
        setTerminalLines((l) => [
          ...l,
          { kind: 'err', text: `// run failed: ${err instanceof Error ? err.message : 'unknown'}` },
        ]);
      } finally {
        setRunning(false);
      }
      return;
    }
    setTerminalLines((l) => [...l, { kind: 'err', text: `// unknown command: ${line}. type "help".` }]);
  };

  const handleCmdSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = cmd;
    setCmd('');
    void runCommand(next);
  };

  const activeFileContent = files.find((f) => f.path === activeFile)?.content ?? '';

  return (
    <div className="flex h-full">
      {/* File tree */}
      <aside className="w-56 bg-[#252526] border-r border-black/40 p-2 overflow-y-auto text-sm">
        <div className="text-[10px] uppercase text-neutral-400 px-2 py-1">Files</div>
        {files.map((f) => (
          <button
            key={f.path}
            onClick={() => setActiveFile(f.path)}
            className={`w-full text-left px-2 py-1 rounded text-xs font-mono ${
              f.path === activeFile
                ? 'bg-[#094771] text-white'
                : 'text-neutral-300 hover:bg-[#2a2d2e]'
            }`}
          >
            {f.path}
          </button>
        ))}
      </aside>

      {/* Right pane: editor on top, terminal on bottom */}
      <div className="flex-1 flex flex-col">
        {/* Editor + actions */}
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 min-h-0">
            <Editor
              height="100%"
              path={activeFile}
              language={detectLanguage(activeFile)}
              value={activeFileContent}
              theme="vs-dark"
              onChange={(value) => {
                setFiles((prev) =>
                  prev.map((f) => (f.path === activeFile ? { ...f, content: value ?? '' } : f))
                );
              }}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                automaticLayout: true,
                tabSize: 2,
              }}
            />
          </div>
          <div className={`border-t border-black/40 ${chrome.accentBg} px-4 py-2 flex items-center justify-between`}>
            <div className="text-xs text-white">
              <span className={`font-semibold ${chrome.accent}`}>{chrome.label}</span>
              <span className="opacity-70"> · {files.length} files · reviewed by {chrome.techLead}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={runActiveFile}
                disabled={running}
                data-testid="workspace-run"
                className="bg-emerald-400 text-neutral-900 px-3 py-1 rounded text-sm font-medium hover:bg-emerald-300 disabled:opacity-50"
                title="Run the active file on Judge0 (or use the terminal below)"
              >
                {running ? 'Running…' : '▶ Run'}
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="bg-white text-neutral-900 px-3 py-1 rounded text-sm font-medium hover:bg-neutral-100 disabled:opacity-50"
              >
                {submitting ? 'Submitting…' : 'Submit for review'}
              </button>
            </div>
          </div>
        </div>

        {/* Terminal panel */}
        <div className="h-56 flex flex-col border-t border-black/40 bg-[#1e1e1e] text-[12px] font-mono">
          <div className="flex items-center justify-between px-3 py-1 border-b border-black/40 bg-[#252526] text-neutral-400">
            <div className="flex items-center gap-3">
              <span className="uppercase text-[10px]">terminal</span>
              <span className="text-[10px] opacity-60">judge0 · {Object.keys(LANGUAGE_BY_EXT).join(' · ')}</span>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-[10px] uppercase opacity-70">stdin</label>
              <input
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
                placeholder="(optional)"
                className="bg-[#1e1e1e] border border-black/40 px-2 py-0.5 rounded text-[11px] text-neutral-100 w-40"
                data-testid="workspace-stdin"
              />
              <button
                onClick={() => setTerminalLines([{ kind: 'sys', text: '// terminal cleared' }])}
                className="text-[10px] uppercase opacity-70 hover:opacity-100"
                title="Clear terminal"
              >
                clear
              </button>
            </div>
          </div>
          <div
            className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5"
            data-testid="workspace-terminal"
            onClick={(e) => {
              // focus the input when the user clicks anywhere in the
              // terminal body
              const el = e.currentTarget.querySelector('input');
              (el as HTMLInputElement | null)?.focus();
            }}
          >
            {terminalLines.map((l, i) => (
              <div
                key={i}
                className={
                  l.kind === 'in'
                    ? 'text-emerald-300'
                    : l.kind === 'err'
                      ? 'text-rose-300'
                      : l.kind === 'sys'
                        ? 'text-neutral-500 italic'
                        : 'text-neutral-100 whitespace-pre-wrap'
                }
              >
                {l.text}
              </div>
            ))}
            <div ref={termEndRef} />
          </div>
          <form
            onSubmit={handleCmdSubmit}
            className="flex items-center gap-2 px-3 py-1 border-t border-black/40 bg-[#252526]"
          >
            <span className="text-emerald-300">$</span>
            <input
              value={cmd}
              onChange={(e) => setCmd(e.target.value)}
              placeholder="type a command — try `help`, `ls`, `run src/index.js`"
              className="flex-1 bg-transparent outline-none text-neutral-100 placeholder:text-neutral-600"
              data-testid="workspace-cmd"
              autoFocus
            />
            <span className="text-[10px] text-neutral-600">↵</span>
          </form>
        </div>
      </div>
    </div>
  );
}

// judge0 CE 1.13 language IDs — keep in sync with the API's submissions.ts.
const LANGUAGE_BY_EXT: Record<string, number> = {
  js: 63,   // JavaScript (Node.js 12.14.0)
  py: 71,   // Python (3.8.1)
  ts: 74,   // TypeScript
  go: 60,   // Go (1.13.5)
  java: 62, // Java (OpenJDK 13.0.1)
  sql: 82,  // SQL (SQLite 3.27.2)
};

function detectLanguage(path: string): string {
  if (path.endsWith('.ts') || path.endsWith('.tsx')) return 'typescript';
  if (path.endsWith('.js') || path.endsWith('.jsx')) return 'javascript';
  if (path.endsWith('.py')) return 'python';
  if (path.endsWith('.go')) return 'go';
  if (path.endsWith('.java')) return 'java';
  if (path.endsWith('.sql')) return 'sql';
  if (path.endsWith('.md')) return 'markdown';
  if (path.endsWith('.json')) return 'json';
  return 'plaintext';
}
