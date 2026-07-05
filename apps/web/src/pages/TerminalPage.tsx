import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/auth-context';
import { Terminal as TerminalIcon, Loader2, X } from 'lucide-react';
import { apiUrl } from '../lib/api-base';

export function TerminalPage() {
  const { user, accessToken, loading: authLoading } = useAuth();
  const termRef = useRef<HTMLDivElement | null>(null);
  const xtermRef = useRef<import('@xterm/xterm').Terminal | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const fitAddonRef = useRef<import('@xterm/addon-fit').FitAddon | null>(null);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('connecting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inputBuffer, setInputBuffer] = useState('');

  const companySlug = user?.companySlug ?? null;

  const connect = useCallback(() => {
    if (!accessToken) return;

    setStatus('connecting');
    setErrorMsg(null);

    const wsBase = apiUrl('/terminal/ws', { raw: true });
    const wsUrl = wsBase.startsWith('http')
      ? wsBase.replace(/^http/, 'ws')
      : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}${wsBase}`;
    const url = `${wsUrl}?token=${encodeURIComponent(accessToken)}`;

    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus('connected');
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as { type: string; data?: string; exitCode?: number };
        if (msg.type === 'data' && msg.data && xtermRef.current) {
          xtermRef.current.write(msg.data);
        }
        if (msg.type === 'exit') {
          setStatus('disconnected');
        }
      } catch { /* ignore malformed */ }
    };

    ws.onclose = () => {
      setStatus('disconnected');
    };

    ws.onerror = () => {
      setStatus('error');
      setErrorMsg('WebSocket connection failed. The terminal backend may not be running.');
    };

    return ws;
  }, [accessToken]);

  useEffect(() => {
    if (authLoading || !accessToken) {
      if (!authLoading) setStatus('disconnected');
      return;
    }

    let cancelled = false;
    let Terminal: typeof import('@xterm/xterm').Terminal | null = null;
    let FitAddon: typeof import('@xterm/addon-fit').FitAddon | null = null;
    let WebLinksAddon: typeof import('@xterm/addon-web-links').WebLinksAddon | null = null;

    (async () => {
      try {
        const [xtermMod, fitMod, linksMod] = await Promise.all([
          import('@xterm/xterm'),
          import('@xterm/addon-fit'),
          import('@xterm/addon-web-links'),
        ]);
        Terminal = xtermMod.Terminal;
        FitAddon = fitMod.FitAddon;
        WebLinksAddon = linksMod.WebLinksAddon;
      } catch {
        if (!cancelled) {
          setStatus('error');
          setErrorMsg('Failed to load xterm.js. Check your installation.');
        }
        return;
      }

      if (cancelled || !termRef.current || !Terminal || !FitAddon || !WebLinksAddon) return;

      const term = new Terminal({
        cursorBlink: true,
        cursorStyle: 'block',
        fontSize: 13,
        fontFamily: "'Geist Mono', 'JetBrains Mono', 'Consolas', monospace",
        theme: {
          background: '#171717',
          foreground: '#e5e5e5',
          cursor: '#ffffff',
          cursorAccent: '#171717',
          selectionBackground: '#404040',
          black: '#171717',
          red: '#a3a3a3',
          green: '#e5e5e5',
          yellow: '#d4d4d4',
          blue: '#737373',
          magenta: '#a3a3a3',
          cyan: '#737373',
          white: '#e5e5e5',
          brightBlack: '#404040',
          brightRed: '#d4d4d4',
          brightGreen: '#ffffff',
          brightYellow: '#ffffff',
          brightBlue: '#a3a3a3',
          brightMagenta: '#d4d4d4',
          brightCyan: '#a3a3a3',
          brightWhite: '#ffffff',
        },
        allowProposedApi: true,
      });
      xtermRef.current = term;

      const fitAddon = new FitAddon();
      fitAddonRef.current = fitAddon;

      const webLinksAddon = new WebLinksAddon();

      term.loadAddon(fitAddon);
      term.loadAddon(webLinksAddon);
      term.open(termRef.current);

      try { fitAddon.fit(); } catch { /* ignore */ }

      const resizeObserver = new ResizeObserver(() => {
        try { fitAddon.fit(); } catch { /* ignore */ }
        if (wsRef.current?.readyState === WebSocket.OPEN && term) {
          wsRef.current.send(JSON.stringify({
            type: 'resize',
            cols: term.cols,
            rows: term.rows,
          }));
        }
      });
      resizeObserver.observe(termRef.current);

      term.onData((data: string) => {
        if (data === '\r' && !wsRef.current) {
          handleLocalCommand('\r');
          return;
        }
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'input', data }));
        } else if (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED) {
          handleLocalCommand(data);
        }
      });

      term.onResize(({ cols, rows }) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'resize', cols, rows }));
        }
      });

      connect();

      term.focus();
    })();

    return () => {
      cancelled = true;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      if (xtermRef.current) {
        xtermRef.current.dispose();
        xtermRef.current = null;
      }
    };
  }, [authLoading, accessToken, connect]);

  const prompt = companySlug
    ? `\x1b[32myou@${companySlug}\x1b[0m:\x1b[34m~\x1b[0m$ `
    : `\x1b[32myou@dreamclerk\x1b[0m:\x1b[34m~\x1b[0m$ `;

  const handleLocalCommand = useCallback((data: string) => {
    const term = xtermRef.current;
    if (!term) return;

    if (data === '\r') {
      term.write('\r\n');
      const line = inputBuffer.trim().toLowerCase();
      setInputBuffer('');

      if (!line) {
        term.write(prompt);
        return;
      }

      const parts = line.split(/\s+/);
      const cmd = parts[0] ?? '';
      const args = parts.slice(1);

      switch (cmd) {
        case 'help':
          term.write('\x1b[1mDreamClerk Terminal (offline mode)\x1b[0m\r\n\r\n');
          term.write('  help     — show available commands\r\n');
          term.write('  ls       — list files\r\n');
          term.write('  cat      — display file\r\n');
          term.write('  pwd      — print working directory\r\n');
          term.write('  whoami   — show user info\r\n');
          term.write('  echo     — echo text\r\n');
          term.write('  clear    — clear terminal\r\n');
          term.write('  neofetch — system info\r\n');
          term.write('  connect  — reconnect to shell\r\n');
          term.write('  exit     — close\r\n\r\n');
          break;
        case 'clear':
          term.clear();
          term.write('\x1b[2J\x1b[H');
          term.write(prompt);
          return;
        case 'pwd':
          term.write(`/home/${companySlug ?? 'user'}\r\n`);
          break;
        case 'whoami':
          term.write(`dreamclerk:${user?.id ?? 'unknown'}\r\n`);
          if (companySlug) term.write(`company: ${companySlug}\r\n`);
          break;
        case 'ls':
          if (!args[0] || args[0] === '.' || args[0] === './') {
            term.write('\x1b[34mbuild/\x1b[0m  \x1b[34mconfig/\x1b[0m  \x1b[34msrc/\x1b[0m  \x1b[34mtests/\x1b[0m  README.md  package.json  tsconfig.json\r\n');
          } else if (args[0] === 'src') {
            term.write('\x1b[34mhandlers/\x1b[0m  \x1b[34mlib/\x1b[0m  \x1b[34mroutes/\x1b[0m  server.ts\r\n');
          } else {
            term.write(`ls: cannot access '${args[0]}': No such file or directory\r\n`);
          }
          break;
        case 'cat':
          if (!args[0]) {
            term.write('cat: missing operand\r\n');
          } else if (args[0] === 'README.md') {
            term.write(`# ${companySlug ?? 'DreamClerk'} Project\r\n\r\nWelcome to your workspace terminal.\r\nRun 'help' for commands.\r\n`);
          } else if (args[0] === 'package.json') {
            term.write(`{\r\n  "name": "${companySlug ?? 'dreamclerk'}-workspace",\r\n  "version": "1.0.0"\r\n}\r\n`);
          } else {
            term.write(`cat: ${args[0]}: No such file\r\n`);
          }
          break;
        case 'echo':
          term.write(`${args.join(' ')}\r\n`);
          break;
        case 'neofetch':
          term.write('\x1b[1m  ____                          _       \x1b[0m\r\n');
          term.write('\x1b[1m |  _ \\ ___  ___ _ __ ___   __ _| |_ ___ \x1b[0m\r\n');
          term.write('\x1b[1m | | | / _ \\/ __| \'_ ` _ \\ / _` | __/ _ \\\x1b[0m\r\n');
          term.write('\x1b[1m | |_| |  __/\\__ \\ | | | | | (_| | ||  __/\x1b[0m\r\n');
          term.write('\x1b[1m |____/ \\___||___/_| |_| |_|\\__,_|\\__\\___|\x1b[0m\r\n\r\n');
          term.write(`  company:  ${companySlug ?? '(not hired)'}\r\n`);
          term.write(`  user:     ${user?.preferredUsername ?? user?.email ?? 'unknown'}\r\n`);
          term.write(`  role:     ${user?.roles?.join(', ') ?? 'none'}\r\n`);
          term.write(`  shell:    dreamclerk-term\r\n`);
          term.write(`  terminal: xterm-256color\r\n\r\n`);
          break;
        case 'connect':
          term.write('\r\n\x1b[33mReconnecting…\x1b[0m\r\n');
          connect();
          return;
        case 'exit':
          term.write('\r\n\x1b[33mSession ended. Type "connect" to reconnect.\x1b[0m\r\n');
          break;
        default:
          term.write(`\x1b[31mcommand not found: ${cmd}\x1b[0m\r\n`);
          term.write('Type \x1b[1mhelp\x1b[0m for available commands.\r\n');
      }
      term.write(prompt);
    } else if (data === '\x7f' || data === '\b') {
      if (inputBuffer.length > 0) {
        setInputBuffer((prev) => prev.slice(0, -1));
        term.write('\b \b');
      }
    } else if (data === '\x03') {
      term.write('^C\r\n');
      setInputBuffer('');
      term.write(prompt);
    } else if (data.length === 1 && data.charCodeAt(0) >= 32) {
      setInputBuffer((prev) => prev + data);
      term.write(data);
    }
  }, [inputBuffer, companySlug, user, prompt, connect]);

  if (authLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12 font-mono bg-ink-900">
        <Loader2 className="h-5 w-5 animate-spin text-white mr-2" />
        <span className="text-xs text-ink-400">$ loading session…</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex-1 p-8 max-w-2xl font-mono bg-ink-900 text-white">
        <div className="cmd-label mb-2 text-ink-500">$ ./terminal</div>
        <h1 className="text-2xl font-bold">$ permission denied</h1>
        <p className="mt-2 text-sm text-ink-400">Sign in to access your company terminal.</p>
      </div>
    );
  }

  return (
      <div className="flex-1 flex flex-col overflow-hidden font-mono relative">
        <div className="vscode-titlebar h-[40px] shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-ink-400">● ● ●</span>
          <TerminalIcon className="h-3.5 w-3.5 ml-2" />
          <span className="ml-1 truncate">
            {companySlug ? `${companySlug}/terminal` : 'dreamclerk/terminal'} — bash
          </span>
        </div>
        <div className="flex items-center gap-3 text-ink-400 text-[10px]">
          {status === 'connected' && (
            <span className="dot-ok border-ink-700 bg-ink-800 text-ink-200">
              <span>●</span> live
            </span>
          )}
          {status === 'connecting' && (
            <span className="dot-warn border-ink-700 bg-ink-800 text-ink-300">
              <Loader2 className="h-3 w-3 animate-spin mr-1" /> connecting
            </span>
          )}
          {status === 'disconnected' && (
            <button
              onClick={() => connect()}
              className="dot-error border-ink-700 bg-ink-800 text-ink-400 cursor-pointer hover:text-white transition-colors"
            >
              <span>●</span> offline — click to reconnect
            </button>
          )}
          {status === 'error' && (
            <span className="dot-error border-red-500 bg-red-950 text-red-300">
              <span>●</span> error
            </span>
          )}
          {status === 'error' && errorMsg && (
            <span className="text-red-400 max-w-[200px] truncate" title={errorMsg}>
              {errorMsg}
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 flex">
        <div className="vscode-sidebar w-[200px] h-full min-w-0">
          <div className="vscode-sidebar-section text-xs font-mono text-ink-500 uppercase tracking-wider">$ terminal/</div>
          <div className="vscode-sidebar-item active">
            <TerminalIcon className="h-3.5 w-3.5" /> bash
          </div>
          <div className="vscode-sidebar-item">
            <span className="text-ink-500">~/</span> workspace
          </div>
          <div className="ml-5">
            <div className="vscode-sidebar-item text-[11px]">src/</div>
            <div className="vscode-sidebar-item text-[11px]">config/</div>
            <div className="vscode-sidebar-item text-[11px]">tests/</div>
          </div>
        </div>

        <div className="flex-1 min-h-0 bg-[#171717] p-0 relative overflow-hidden">
          <div
            ref={termRef}
            className="w-full h-full"
            style={{ padding: '4px 8px' }}
          />
        </div>
      </div>
    </div>
  );
}

export default TerminalPage;
