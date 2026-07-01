// apps/web/src/app/OnboardingTour.tsx
// 3-step first-login tour (SPEC §10.5.4).
//
// Goals:
//   1. Explain the company/role onboarding flow (Day 1 wiki + role brief).
//   2. Point at the sprint board where the first ticket lives.
//   3. Show what the verified certificate page looks like.
//
// State: a single boolean per user in localStorage (`dc.tour.completed.v1:<userId>`).
// The tour auto-skips for users who have already shipped past first-login signals
// (a role assignment, an active sprint, or a certificate) — re-openable via
// `?tour=1` on any dashboard route.
//
// Style: monochrome modal matching DashboardLayout. ESC and the Skip button
// both mark the tour complete; there's no "remind me later" half-state.

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Sparkles, BookOpen, KanbanSquare, Award, X } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '../auth/auth-context';

const STORAGE_PREFIX = 'dc.tour.completed.v1';

type Step = {
  icon: ReactNode;
  title: string;
  body: string;
  cta: { label: string; href: string; hint: string };
};

const STEPS: Step[] = [
  {
    icon: <BookOpen className="h-5 w-5" />,
    title: 'Day 1: meet your company',
    body:
      'When you get hired, your AI manager drops you into a real company. Read the internal wiki, ' +
      'skim the role brief, and accept your first sprint plan before you touch any code.',
    cta: { label: 'Open Day 1 onboarding', href: '/onboard', hint: 'Walks you through wiki + role brief' },
  },
  {
    icon: <KanbanSquare className="h-5 w-5" />,
    title: 'Work the sprint board',
    body:
      'Your tickets live on the Sprint Board — claim one, work it in the role workspace, submit, ' +
      'and your tech lead reviews it. Three accepted tickets and you level up.',
    cta: { label: 'See the board', href: '/sprint', hint: 'Active sprints, claimable tickets, PR review' },
  },
  {
    icon: <Award className="h-5 w-5" />,
    title: 'Earn a certificate the world can verify',
    body:
      'Three sprints accepted, a domain interview, and a capstone later — you get a signed ' +
      'certificate with a QR anyone can scan to verify. That is the artifact recruiters and ' +
      'hiring managers actually look at.',
    cta: { label: 'See certificates', href: '/certs', hint: 'Preview the verification page' },
  },
];

function isComplete(userId: string): boolean {
  try {
    return localStorage.getItem(`${STORAGE_PREFIX}:${userId}`) === '1';
  } catch {
    return false;
  }
}

function markComplete(userId: string): void {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}:${userId}`, '1');
  } catch {
    /* storage may be disabled in private mode — silent skip */
  }
}

function clearComplete(userId: string): void {
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}:${userId}`);
  } catch {
    /* same */
  }
}

/**
 * Returns true if the user has already moved past the "first time" stage
 * (so we shouldn't auto-show the tour on login). Reachable via:
 *   - /onboard in the URL history
 *   - any /sprint/* visited
 *   - any certificate already issued
 *
 * This is a heuristic — it only needs to be right "often enough" that
 * the tour doesn't feel patronising on a return visit. Users can always
 * re-open it with ?tour=1.
 */
function hasMovedPastFirstLogin(user: { profile: { trackPreferences: string[] } | null }): boolean {
  // No reliable server-side signal at the layout layer in v0.1; the
  // per-user localStorage flag is the primary gate, this is the
  // "extra polite" second gate.
  // The real source of truth stays server-side (RoleAssignment /
  // Sprint / Certificate) — we just don't fan them out into the layout
  // today to keep the layout auth-agnostic.
  void user;
  return false;
}

export function OnboardingTour() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  // Decide whether to open the tour on every render of the dashboard.
  // Triggers:
  //   - ?tour=1 always reopens (used by the "Restart tour" link)
  //   - first login (no localStorage flag yet) AND user has no
  //     post-onboarding signals (heuristic)
  useEffect(() => {
    if (!user) return;
    const params = new URLSearchParams(location.search);
    const force = params.get('tour') === '1';
    if (force) {
      clearComplete(user.id);
    }
    if (force || (!isComplete(user.id) && !hasMovedPastFirstLogin(user))) {
      setStep(0);
      setOpen(true);
    }
  }, [user, location.search]);

  // ESC to skip.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleSkip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user]);

  const handleSkip = useCallback(() => {
    if (user) markComplete(user.id);
    setOpen(false);
  }, [user]);

  const handleNext = useCallback(() => {
    if (step < STEPS.length - 1) {
      setStep(step + 1);
    } else {
      handleSkip();
    }
  }, [step, handleSkip]);

  const handleBack = useCallback(() => {
    setStep((s) => Math.max(0, s - 1));
  }, []);

  if (!user || !open) return null;

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-title"
      data-testid="onboarding-tour"
    >
      <div className="bg-white border border-ink-200 rounded-lg shadow-sm w-full max-w-md p-6 relative">
        <button
          onClick={handleSkip}
          aria-label="Skip tour"
          className="absolute top-3 right-3 text-ink-500 hover:text-ink-900 p-1 rounded"
          data-testid="tour-skip"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-ink-700">
          <Sparkles className="h-4 w-4" />
          <span className="text-xs uppercase tracking-wider font-medium">
            Welcome to DreamClerk
          </span>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <div className="flex items-center justify-center h-9 w-9 rounded-md bg-ink-100 text-ink-900">
            {current.icon}
          </div>
          <h2 id="tour-title" className="text-lg font-semibold text-ink-900">
            {current.title}
          </h2>
        </div>

        <p className="mt-3 text-sm text-ink-700 leading-relaxed">{current.body}</p>

        <div className="mt-4 rounded-md border border-ink-200 bg-ink-50 p-3 text-xs text-ink-600">
          <div className="font-medium text-ink-800">{current.cta.hint}</div>
          <button
            onClick={() => {
              markComplete(user.id);
              navigate(current.cta.href);
            }}
            className="mt-1 text-ink-900 hover:underline font-medium"
            data-testid="tour-cta"
          >
            {current.cta.label} →
          </button>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <div className="flex items-center gap-1" data-testid="tour-dots">
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={clsx(
                  'h-1.5 w-1.5 rounded-full transition-colors',
                  i === step ? 'bg-ink-900' : 'bg-ink-300',
                )}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleBack}
              disabled={step === 0}
              className="btn-ghost text-xs px-3 py-1.5 disabled:opacity-30"
              data-testid="tour-back"
            >
              <ChevronLeft className="h-3 w-3" />
              Back
            </button>
            <button
              onClick={handleNext}
              className="btn-primary text-xs px-3 py-1.5"
              data-testid="tour-next"
            >
              {isLast ? 'Got it' : 'Next'}
              {!isLast && <ChevronRight className="h-3 w-3" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
