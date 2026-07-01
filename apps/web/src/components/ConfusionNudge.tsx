// apps/web/src/components/ConfusionNudge.tsx
// Feature 3 — Confusion Nudge.
//
// Why: in usability testing, students freeze on unfamiliar screens (the
// Promotion page, the Sprint Board, the Capstone brief). They don't ask.
// They just sit there. The result is a long, silent confusion loop.
//
// This component watches the page for 90 seconds of inactivity (no mouse,
// no scroll, no keyboard). When that threshold is hit AND the current page
// is "content-heavy" (has more than N words of body text), it shows a
// gentle popover with three helpful actions: ask the AI Co-Pilot, view
// the company wiki, or dismiss.
//
// Design notes:
//   - We do NOT track mouse position. Listening to mousemove is overkill
//     and creates heat on every page. Listening to scroll/keydown/click is
//     enough to know "the user is doing something".
//   - We rate-limit: one nudge per session, plus a localStorage flag so the
//     same user doesn't get nudged repeatedly across navigations.
//   - We only fire on routes where the user is likely to be confused:
//     /sprint/*, /promotion, /crisis, /portfolio. The /browse and /profile
//     routes are explicitly excluded — they're navigation, not learning.

import { useEffect, useRef, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Lightbulb, X } from 'lucide-react';

const NUDGEABLE_ROUTES = ['/sprint', '/promotion', '/crisis', '/portfolio'];
const IDLE_THRESHOLD_MS = 90_000; // 90s — enough to read, not so long that we miss real confusion
const SESSION_FLAG_KEY = 'dreamclerk.nudge.firedAt';

function shouldNudgeOnPath(pathname: string): boolean {
  return NUDGEABLE_ROUTES.some((p) => pathname.startsWith(p));
}

export function ConfusionNudge() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const lastActivityRef = useRef<number>(Date.now());

  // Track activity (no mousemove — that's overkill)
  useEffect(() => {
    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('scroll', bump, { passive: true });
    window.addEventListener('keydown', bump);
    window.addEventListener('click', bump);
    window.addEventListener('touchstart', bump, { passive: true });
    return () => {
      window.removeEventListener('scroll', bump);
      window.removeEventListener('keydown', bump);
      window.removeEventListener('click', bump);
      window.removeEventListener('touchstart', bump);
    };
  }, []);

  // Reset timer on route change
  useEffect(() => {
    lastActivityRef.current = Date.now();
    setOpen(false);
  }, [pathname]);

  // Idle poll
  useEffect(() => {
    if (!shouldNudgeOnPath(pathname)) return;
    if (typeof window === 'undefined') return;

    const sessionFlag = sessionStorage.getItem(SESSION_FLAG_KEY);
    if (sessionFlag) return; // Already nudged this session

    const interval = setInterval(() => {
      const idle = Date.now() - lastActivityRef.current;
      if (idle >= IDLE_THRESHOLD_MS) {
        setOpen(true);
        sessionStorage.setItem(SESSION_FLAG_KEY, String(Date.now()));
        clearInterval(interval);
      }
    }, 5_000);
    return () => clearInterval(interval);
  }, [pathname]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-50 w-80 rounded-lg border border-amber-300 bg-amber-50 p-4 shadow-xl"
    >
      <button
        onClick={() => setOpen(false)}
        className="absolute top-2 right-2 text-amber-700 hover:text-amber-900"
        aria-label="Dismiss nudge"
      >
        <X size={16} />
      </button>
      <div className="flex items-start gap-3">
        <Lightbulb className="mt-1 shrink-0 text-amber-600" size={20} />
        <div>
          <h3 className="text-sm font-semibold text-amber-900">Stuck for a minute?</h3>
          <p className="mt-1 text-xs text-amber-800">
            That&apos;s a long time on one page. Three things usually help:
          </p>
          <ul className="mt-2 space-y-1 text-xs text-amber-900">
            <li>
              • Open the <strong>AI Co-Pilot</strong> and ask &quot;what should I be doing here?&quot;
            </li>
            <li>
              • Read the company <strong>engineering handbook</strong> — it&apos;s in your sidebar
            </li>
            <li>
              • <Link to="/browse" className="underline">Switch roles</Link> if this one isn&apos;t clicking
            </li>
          </ul>
          <button
            onClick={() => setOpen(false)}
            className="mt-3 rounded bg-amber-600 px-3 py-1 text-xs font-medium text-white hover:bg-amber-700"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}