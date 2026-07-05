// apps/web/src/app/DashboardLayout.tsx
// Sidebar layout for the authenticated student dashboard.
// Terminal-native: black activity rail, mono labels, wordmark in logo font,
// nav items in VS Code sidebar style. Active item = left border + ink-200 bg.
import { Outlet, NavLink, Link } from 'react-router-dom';
import {
  Home,
  Briefcase,
  KanbanSquare,
  FolderOpen,
  Award,
  Shield,
  Siren,
  Mail,
  FileText,
  Users,
  Bot,
  Hash,
  MessageCircle,
  Inbox as InboxIcon,
  CalendarDays,
  Terminal,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../auth/auth-context';
import { OnboardingTour } from './OnboardingTour';
import { SpotlightOverlay } from './SpotlightOverlay';
import { LocaleSwitcher } from './LocaleSwitcher';
import { JargonProvider } from '../components/JargonProvider';
import { ConfusionNudge } from '../components/ConfusionNudge';

// W4.9: Top-level Dev Tools — visible in sidebar ONLY when ?dev=1 OR /health query present (no auth required)
function shouldShowDevTools() {
  return window.location.search.includes('dev=') || window.location.search.includes('?next=/health'); 
}

const devTools: {to: string; label: string; desc: string; icon: any; priority?: 'top' | 'bottom'}[] = shouldShowDevTools() ? [
  { to: '?dev=1&next=terminal', label: '🚀 DEV BYPASS', desc: 'Skip auth → /terminal', icon: Terminal, priority: 'top' },
  { to: '/', label: 'Home', icon: Home, end: true, tutorialId: 'welcome-on-dashboard' },
  { to: '/browse', label: 'Browse', icon: Briefcase },
  { to: '/team', label: 'Team', icon: Users },
  { to: '/agent', label: 'AI Agent', icon: Bot, tutorialId: 'ask-guide' },
  { to: '/sprint', label: 'Board', icon: KanbanSquare, tutorialId: 'open-sprints' },
  { to: '/terminal', label: 'Terminal', icon: Terminal },
];

// Chat-as-center (W5.1D) — channels + DM + mail + calendar. SPEC §3.4
// ("the manager walks over to your desk in chat form, not email form")
// means these should be visible at all times once the user is hired,
// so they sit at the same hierarchy as Inbox/Board.
const commsItems = [
  { to: '/inbox', label: 'Inbox', icon: InboxIcon },
  { to: '/channels', label: 'Channels', icon: Hash },
  { to: '/dm', label: 'DM', icon: MessageCircle },
  { to: '/mail', label: 'Mail', icon: Mail },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
];

const bottomItems = [
  { to: '/crisis', label: 'Crisis', icon: Siren },
  { to: '/resign', label: 'Resign', icon: FileText },
  { to: '/portfolio', label: 'Portfolio', icon: FolderOpen },
  { to: '/certs', label: 'Certs', icon: Award },
];

export function DashboardLayout() {
  const { user, loading, login, logout } = useAuth();

  return (
    <div className="flex h-full bg-[#f4f1ea]">
      <aside className="w-60 border-r border-ink-300 bg-white flex flex-col font-mono">
        // W4.9: Enhanced logo area with DEV BYPASS visual indicator (always visible)
<div className="flex items-center gap-2 w-full">
  <div>
    <Link to="/" className="wordmark text-lg block flex items-center gap-2">
      DreamClerk
      {shouldShowDevTools() && (
        <span className="text-[9px] bg-green-100 text-green-700 px-1.5 rounded border border-green-300">
          ▲ DEV BYPASS READY
        </span>
      )}
    </Link>
    <div className="text-[10px] text-ink-500 tracking-wider uppercase">$ live-the-job (W4.9: skip auth via terminal)</div>
  </div>
  <LocaleSwitcher />
</div>
        <nav className="flex-1 p-2 space-y-2 overflow-y-auto">
          <div>
            <div className="px-2 py-1 text-[10px] text-ink-500 uppercase tracking-wider">$ ls /</div>
            {devTools.sort((a, b) => (b.priority === 'top' ? -1 : a.priority === 'top' ? 1 : 0)).map((item) => (
              <NavLink
key={item.to}
            to={item.to}
            end={item.end}
            data-tutorial-id={(item as { tutorialId?: string }).tutorialId}
            className={({ isActive }) =>
              clsx(
                'flex items-center gap-2 px-3 py-1.5 text-sm transition-colors rounded-sm',
                // W4.9: DEV BYPASS uses inverse colors for visibility
                item.label.includes('DEV') 
                  ? 'bg-yellow-200 text-black font-bold'
                  : isActive
                    ? 'bg-ink-900 text-white font-medium'
                    : 'text-ink-700 hover:bg-ink-100',
              )
            }
          >
            <item.icon className="h-4 w-4" />
            <span className="font-mono">{item.label}</span>
          </NavLink>
        ))}
      </div>

          {/* Comms (SPEC §3.4 — "manager walks over in chat form") */}
          {user && (
            <div>
              <div className="px-2 py-1 text-[10px] text-ink-500 uppercase tracking-wider">$ comms</div>
              {commsItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-2 px-3 py-1.5 text-sm transition-colors rounded-sm',
                      isActive
                        ? 'bg-ink-900 text-white font-medium'
                        : 'text-ink-700 hover:bg-ink-100',
                    )
                  }
                >
                  <item.icon className="h-4 w-4" />
                  <span className="font-mono">{item.label}</span>
                </NavLink>
              ))}
            </div>
          )}

          {/* Bottom nav (specialized tools) */}
          <div>
            <div className="px-2 py-1 text-[10px] text-ink-500 uppercase tracking-wider">$ tools</div>
            {bottomItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-2 px-3 py-1.5 text-sm transition-colors rounded-sm',
                    isActive
                      ? 'bg-ink-900 text-white font-medium'
                      : 'text-ink-700 hover:bg-ink-100',
                  )
                }
              >
                <item.icon className="h-4 w-4" />
                <span className="font-mono">{item.label}</span>
              </NavLink>
            ))}
          </div>

          {/* Admin link (10.5 Slice A) — only for accounts with the
              `admin` realm role. The route's AdminGuard will refuse
              anyone who bypasses the link. */}
          {user?.roles.includes('admin') && (
            <div>
              <div className="px-2 py-1 text-[10px] text-ink-500 uppercase tracking-wider border-t border-ink-200 mt-1 pt-2">$ admin</div>
              <NavLink
                to="/admin/users"
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-2 px-3 py-1.5 text-sm transition-colors rounded-sm',
                    isActive
                      ? 'bg-ink-900 text-white font-medium'
                      : 'text-ink-700 hover:bg-ink-100',
                  )
                }
              >
                <Shield className="h-4 w-4" />
                <span className="font-mono">Users</span>
              </NavLink>
            </div>
          )}
          {/* Public marketplace link — visible to everyone. */}
          <div>
            <div className="px-2 py-1 text-[10px] text-ink-500 uppercase tracking-wider border-t border-ink-200 mt-1 pt-2">$ public</div>
            <NavLink
              to="/recruiter/search"
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-2 px-3 py-1.5 text-sm transition-colors rounded-sm',
                  isActive
                    ? 'bg-ink-900 text-white font-medium'
                    : 'text-ink-700 hover:bg-ink-100',
                )
              }
            >
              <Briefcase className="h-4 w-4" />
              <span className="font-mono">Recruiter</span>
            </NavLink>
          </div>
        </nav>
        <div className="p-3 border-t border-ink-300 text-xs text-ink-500 font-mono">
          {loading ? (
            <div>$ whoami …</div>
          ) : user ? (
            <>
              <div className="text-ink-500 text-[10px] uppercase tracking-wider">$ whoami</div>
              <div className="text-ink-900 mt-0.5">
                {user.givenName || user.preferredUsername || user.email}
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[11px]">
                <Link to="/profile" className="hover:underline hover:text-ink-900">
                  ./profile
                </Link>
                <span className="text-ink-300">·</span>
                <Link to="/?tour=1" className="hover:underline hover:text-ink-900" data-testid="tour-restart">
                  ./tour
                </Link>
                <span className="text-ink-300">·</span>
                <button onClick={() => void logout()} className="hover:underline hover:text-ink-900">
                  esc logout
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="text-ink-500">not signed in</div>
              <button onClick={login} className="mt-1 text-ink-900 hover:underline font-medium">
                $ login
              </button>
            </>
          )}
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto bg-[#f4f1ea]">
        {/* JargonProvider pulls the current company wiki glossary so any
            <JargonTooltip term="...">inline</JargonTooltip> can resolve a
            definition. Wrapping at the layout level means every child page
            gets glossary awareness for free. */}
        <JargonProvider companySlug={user?.companySlug ?? null}>
          <Outlet />
        </JargonProvider>
      </main>
      {/* 3-step first-login tour (SPEC §10.5.4). Re-open with ?tour=1. */}
      <OnboardingTour />
      {/* In-page spotlight overlay (W4.9). Pins a hint card to a real
          DOM target. Re-open with ?tutorial=1. */}
      <SpotlightOverlay />
      {/* Idle-detection popover (Feature 3 — Confusion Nudge). Fires after
          the user has been still for 90s on a content-heavy page. */}
      <ConfusionNudge />
    </div>
  );
}
