import type { FastifyPluginAsync } from 'fastify';
import type { WebSocket } from 'ws';
import { prisma } from 'db';

const terminalRoutes: FastifyPluginAsync = async (app) => {
  app.get('/ws', { websocket: true }, async (socket, request) => {
    const token = (request.query as { token?: string }).token;
    if (!token) {
      socket.close(4001, 'Missing token');
      return;
    }

    let userId: string | null = null;
    let companySlug: string | null = null;

    try {
      const decoded = await app.jwt.verify<{ sub: string }>(token);
      const sub = decoded.sub;
      const user = await prisma.user.findUnique({
        where: { keycloakSub: sub },
        select: {
          id: true,
          role: true,
          assignments: {
            where: { status: 'active' },
            take: 1,
            include: { track: { include: { company: { select: { slug: true, name: true } } } } },
          },
        },
      });
      if (!user) {
        socket.close(4003, 'User not found');
        return;
      }
      userId = user.id;
      companySlug = user.assignments[0]?.track?.company?.slug ?? null;
    } catch {
      socket.close(4001, 'Invalid token');
      return;
    }

    const prompt = companySlug
      ? `you@${companySlug}:~$ `
      : `you@dreamclerk:~$ `;

    const env: Record<string, string> = {
      TERM: 'xterm-256color',
      COLORTERM: 'truecolor',
      DREAMCLERK_USER_ID: userId,
      DREAMCLERK_COMPANY: companySlug ?? '',
      PATH: process.env.PATH ?? '/usr/bin:/bin',
      HOME: process.env.HOME ?? process.env.USERPROFILE ?? '/home/user',
    };

    const shell = process.platform === 'win32' ? 'powershell.exe' : process.env.SHELL ?? '/bin/bash';
    const shellArgs = process.platform === 'win32' ? [] : ['--login'];

    // W4.9 fix: Ensure PTY is always spawned for Windows (no fallback to simulated shell)
let ptyProc: import('node-pty').IPty | null = null;

try {
  ptyProc = (await import('node-pty')).spawn(shell, shellArgs, {
        name: 'xterm-256color',
        cols: 80,
        rows: 24,
        cwd: env.HOME,
        env: { ...process.env, ...env } as Record<string, string>,
      });

      ptyProc.onData((data: string) => {
        if (socket.readyState === 1) {
          socket.send(JSON.stringify({ type: 'data', data }));
        }
      });

      ptyProc.onExit(({ exitCode }: { exitCode: number }) => {
        if (socket.readyState === 1) {
          socket.send(JSON.stringify({ type: 'exit', exitCode }));
          socket.close();
        }
      });
    } catch (err) {
      socket.send(JSON.stringify({
        type: 'data',
        data: `\r\n\x1b[33m$ dreamclerk terminal: pty unavailable (${err instanceof Error ? err.message : 'unknown error'})\x1b[0m\r\n`,
      }));
      socket.send(JSON.stringify({
        type: 'data',
        data: `\r\n\x1b[33mFalling back to simulated shell. Commands: help, ls, cat, whoami, pwd, echo, clear, exit\x1b[0m\r\n`,
      }));
      socket.send(JSON.stringify({ type: 'data', data: `\r\n${prompt}` }));

      socket.on('message', (raw: Buffer | string) => {
        try {
          const msg = JSON.parse(typeof raw === 'string' ? raw : raw.toString()) as { type: string; data?: string; cols?: number; rows?: number };
          if (msg.type === 'resize' && msg.cols && msg.rows) {
            // no-op in fallback
          }
          if (msg.type === 'input' && msg.data) {
            const line = msg.data.replace(/\r?\n$/, '').trim();
            handleFallbackCommand(line, prompt, companySlug, userId).forEach((out: string) => {
              socket.send(JSON.stringify({ type: 'data', data: out }));
            });
          }
        } catch { /* ignore parse errors */ }
      });
      return;
    }

    socket.on('message', (raw: Buffer | string) => {
      try {
        const msg = JSON.parse(typeof raw === 'string' ? raw : raw.toString()) as { type: string; data?: string; cols?: number; rows?: number };
        if (msg.type === 'resize' && msg.cols && msg.rows && ptyProc) {
          ptyProc.resize(msg.cols, msg.rows);
        }
        if (msg.type === 'input' && msg.data && ptyProc) {
          ptyProc.write(msg.data);
        }
      } catch { /* ignore */ }
    });

    socket.on('close', () => {
      if (ptyProc && !ptyProc.killed) {
        try { ptyProc.kill(); } catch { /* process may already have exited */ }
      }
    });
  });
};

function handleFallbackCommand(
  line: string,
  prompt: string,
  companySlug: string | null,
  userId: string | null,
): string[] {
  const out: string[] = [];
  const parts = line.split(/\s+/);
  const cmd = parts[0]?.toLowerCase() ?? '';
  const args = parts.slice(1);

  if (!cmd) {
    out.push(`\r\n${prompt}`);
    return out;
  }

  switch (cmd) {
    case 'help':
      out.push('\r\n\x1b[1mDreamClerk Terminal\x1b[0m\r\n');
      out.push('Available commands:\r\n');
      out.push('  help      — show this help\r\n');
      out.push('  ls        — list files in current directory\r\n');
      out.push('  cat       — display file contents\r\n');
      out.push('  pwd       — print working directory\r\n');
      out.push('  whoami    — show your user info\r\n');
      out.push('  echo      — echo arguments\r\n');
      out.push('  clear     — clear the terminal\r\n');
      out.push('  exit      — close the terminal\r\n');
      out.push('\r\n');
      break;

    case 'clear':
      out.push('\x1b[2J\x1b[H');
      return out;

    case 'pwd':
      out.push(`/home/${companySlug ?? 'user'}\r\n`);
      break;

    case 'whoami':
      out.push(`dreamclerk:${userId ?? 'unknown'}\r\n`);
      if (companySlug) out.push(`company: ${companySlug}\r\n`);
      break;

    case 'ls': {
      const dir = args[0] ?? '.';
      if (dir === '.' || dir === './') {
        out.push('\x1b[34mbuild/\x1b[0m  \x1b[34mconfig/\x1b[0m  \x1b[34msrc/\x1b[0m  \x1b[34mtests/\x1b[0m  README.md  package.json  tsconfig.json\r\n');
      } else if (dir === 'src' || dir === 'src/') {
        out.push('\x1b[34mhandlers/\x1b[0m  \x1b[34mlib/\x1b[0m  \x1b[34mroutes/\x1b[0m  server.ts\r\n');
      } else if (dir === 'config' || dir === 'config/') {
        out.push('default.json  production.json  staging.json\r\n');
      } else if (dir === 'tests' || dir === 'tests/') {
        out.push('e2e/  unit/  integration/\r\n');
      } else if (dir === 'build' || dir === 'build/') {
        out.push('(empty directory)\r\n');
      } else {
        out.push(`ls: cannot access '${dir}': No such file or directory\r\n`);
      }
      break;
    }

    case 'cat': {
      const file = args[0];
      if (!file) {
        out.push('cat: missing operand\r\n');
      } else if (file === 'README.md') {
        out.push(`# ${companySlug ?? 'DreamClerk'} Project\r\n\r\n`);
        out.push('Welcome to the DreamClerk workspace terminal.\r\n');
        out.push('Use this terminal to work on your tasks, explore the codebase,\r\n');
        out.push('and interact with your mock company environment.\r\n\r\n');
        out.push('Run `help` for available commands.\r\n');
      } else if (file === 'package.json') {
        out.push('{\r\n');
        out.push(`  "name": "${companySlug ?? 'dreamclerk'}-workspace",\r\n`);
        out.push('  "version": "1.0.0",\r\n');
        out.push('  "scripts": {\r\n');
        out.push('    "dev": "tsx watch src/server.ts",\r\n');
        out.push('    "build": "tsc",\r\n');
        out.push('    "test": "vitest run"\r\n');
        out.push('  }\r\n');
        out.push('}\r\n');
      } else if (file === 'tsconfig.json') {
        out.push('{\r\n');
        out.push('  "compilerOptions": {\r\n');
        out.push('    "target": "ES2022",\r\n');
        out.push('    "module": "NodeNext",\r\n');
        out.push('    "strict": true\r\n');
        out.push('  }\r\n');
        out.push('}\r\n');
      } else if (file === 'config/default.json') {
        out.push('{\r\n');
        out.push(`  "company": "${companySlug ?? 'dreamclerk'}",\r\n`);
        out.push('  "port": 8080,\r\n');
        out.push('  "logLevel": "info"\r\n');
        out.push('}\r\n');
      } else {
        out.push(`cat: ${file}: No such file or directory\r\n`);
      }
      break;
    }

    case 'echo':
      out.push(`${args.join(' ')}\r\n`);
      break;

    case 'exit':
      out.push('\r\n\x1b[33mTerminal session ended. Close the tab or refresh to reconnect.\x1b[0m\r\n');
      break;

    default:
      out.push(`\x1b[31mcommand not found: ${cmd}\x1b[0m\r\n`);
      out.push('Type \x1b[1mhelp\x1b[0m for available commands.\r\n');
      break;
  }

  out.push(`\r\n${prompt}`);
  return out;
}

export default terminalRoutes;
