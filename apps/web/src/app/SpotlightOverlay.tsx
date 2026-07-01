// apps/web/src/app/SpotlightOverlay.tsx
// W4.9 — In-page spotlight overlay (separate from the modal OnboardingTour).
//
// The modal tour talks AT the user; this overlay points AT a real
// DOM element. For each step we resolve a target via
// [data-tutorial-id="<id>"] on the live page, position a hint card
// beside it, and advance when the user either clicks the target or
// presses the "next" button. The intent is "show me where it is,
// not what it says."
//
// Source of truth: content/tutorial/steps.json (loaded via the
// /tutorial route registered in apps/api). This file is purely
// the client-side renderer — no content here, no copy here.
//
// Auto-skip rules: skip the overlay entirely if the user has
// already shipped past first-day signals (assignment, active sprint,
// certificate), the same way OnboardingTour does. Re-openable
// via ?tutorial=1 on any dashboard route.
//
// Position: top/bottom/left/right of the target with simple
// collision avoidance — flips if it would clip the viewport.
// The math is intentionally minimal: a real engineering version
// would use Floating UI, but for a 3-step onboarding the rect
// arithmetic is fine.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, X, Sparkles } from 'lucide-react';
import { useAuth } from '../auth/auth-context';

const TRACK_ID = 'first-day';
const STORAGE_PREFIX = 'dc.tutorial.completed.v1';
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

type StepPosition = 'top' | 'bottom' | 'left' | 'right';

interface TutorialStep {
  id: string;
  route: string;
  target: string;
  title: string;
  body: string;
  position: StepPosition;
  cta?: { label: string; href: string };
}

interface ApiResponse {
  steps: TutorialStep[];
}

function storageKey(userId: string): string {
  return `${STORAGE_PREFIX}:${userId}`;
}

function isComplete(userKey: string): boolean {
  try {
    return localStorage.getItem(storageKey(userKey)) === '1';
  } catch {
    return false;
  }
}

function markComplete(userKey: string): void {
  try {
    localStorage.setItem(storageKey(userKey), '1');
  } catch {
    /* no-op — privacy mode etc. */
  }
}

function userKey(user: { id: string; email: string } | null): string {
  if (!user) return 'anon';
  return user.id || user.email || 'anon';
}

function hasShipped(user: { companySlug?: string | null } | null): boolean {
  if (!user) return false;
  return Boolean(user.companySlug);
}

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

function clampBox(box: RectBox, margin = 8): RectBox {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  return {
    top: Math.max(margin, Math.min(box.top, vh - box.height - margin)),
    left: Math.max(margin, Math.min(box.left, vw - box.width - margin)),
    width: box.width,
    height: box.height,
  };
}

function placeCard(target: DOMRect, card: { width: number; height: number }, preferred: StepPosition): RectBox {
  const gap = 12;
  let top = 0;
  let left = 0;
  switch (preferred) {
    case 'right':
      top = target.top + target.height / 2 - card.height / 2;
      left = target.left + target.width + gap;
      break;
    case 'left':
      top = target.top + target.height / 2 - card.height / 2;
      left = target.left - card.width - gap;
      break;
    case 'bottom':
      top = target.bottom + gap;
      left = target.left + target.width / 2 - card.width / 2;
      break;
    case 'top':
    default:
      top = target.top - card.height - gap;
      left = target.left + target.width / 2 - card.width / 2;
      break;
  }
  return clampBox({ top, left, width: card.width, height: card.height });
}

export function SpotlightOverlay() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [steps, setSteps] = useState<TutorialStep[]>([]);
  const [stepIdx, setStepIdx] = useState(0);
  const [cardSize, setCardSize] = useState({ width: 320, height: 180 });
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  // Step 0: should we even render?
  const enabled = useMemo(() => {
    if (loading) return false;
    if (!user) return false;
    const params = new URLSearchParams(location.search);
    const forceOpen = params.get('tutorial') === '1';
    if (isComplete(userKey(user)) && !forceOpen) return false;
    if (hasShipped(user) && !forceOpen) return false;
    return true;
  }, [user, loading, location.search]);

  // Step 1: fetch steps for the current route
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const route = location.pathname;
    fetch(`${API_BASE}/tutorial/tracks/${TRACK_ID}/for-route?route=${encodeURIComponent(route)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ApiResponse | null) => {
        if (cancelled) return;
        setSteps(data?.steps ?? []);
        setStepIdx(0);
      })
      .catch(() => {
        if (!cancelled) setSteps([]);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, location.pathname]);

  // Re-measure the target when step changes or window resizes
  useEffect(() => {
    if (!enabled || steps.length === 0) return;
    const measure = () => {
      const step = steps[stepIdx];
      if (!step) return;
      const el = document.querySelector(`[data-tutorial-id="${step.target}"]`) as HTMLElement | null;
      if (!el) {
        setTargetRect(null);
        return;
      }
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      setTargetRect(el.getBoundingClientRect());
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [enabled, steps, stepIdx]);

  // Re-measure card size after first render
  useEffect(() => {
    if (!cardRef.current) return;
    const r = cardRef.current.getBoundingClientRect();
    if (r.width && r.height && (r.width !== cardSize.width || r.height !== cardSize.height)) {
      setCardSize({ width: r.width, height: r.height });
    }
  });

  const advance = useCallback(() => {
    if (!user) return;
    if (stepIdx + 1 >= steps.length) {
      markComplete(userKey(user));
      setSteps([]);
      setStepIdx(0);
      return;
    }
    setStepIdx((i) => i + 1);
  }, [stepIdx, steps.length, user]);

  const skip = useCallback(() => {
    if (!user) return;
    markComplete(userKey(user));
    setSteps([]);
  }, [user]);

  const onTargetClick = useCallback(() => {
    advance();
  }, [advance]);

  // Wire the target element to advance on click while step is active
  useEffect(() => {
    if (!enabled || steps.length === 0 || !targetRect) return;
    const step = steps[stepIdx];
    if (!step) return;
    const el = document.querySelector(`[data-tutorial-id="${step.target}"]`) as HTMLElement | null;
    if (!el) return;
    el.addEventListener('click', onTargetClick, { once: true });
    return () => el.removeEventListener('click', onTargetClick);
  }, [enabled, steps, stepIdx, targetRect, onTargetClick]);

  if (!enabled) return null;
  if (steps.length === 0) return null;
  const step = steps[stepIdx];
  if (!step) return null;

  const cardBox = targetRect
    ? placeCard(targetRect, cardSize, step.position)
    : clampBox({ top: window.innerHeight / 2 - cardSize.height / 2, left: window.innerWidth / 2 - cardSize.width / 2, width: cardSize.width, height: cardSize.height });

  return (
    <>
      {/* Dim layer with a "hole" around the target */}
      {targetRect && (
        <div
          aria-hidden
          className="fixed inset-0 z-40 pointer-events-none"
          style={{
            background: `radial-gradient(circle at ${targetRect.left + targetRect.width / 2}px ${
              targetRect.top + targetRect.height / 2
            }px, transparent ${Math.max(targetRect.width, targetRect.height) / 2 + 18}px, rgba(0,0,0,0.55) ${
              Math.max(targetRect.width, targetRect.height) / 2 + 60
            }px)`,
          }}
        />
      )}
      {/* Highlight ring */}
      {targetRect && (
        <div
          aria-hidden
          className="fixed z-40 rounded-md ring-2 ring-emerald-400 pointer-events-none"
          style={{
            top: targetRect.top - 4,
            left: targetRect.left - 4,
            width: targetRect.width + 8,
            height: targetRect.height + 8,
          }}
        />
      )}
      {/* Hint card */}
      <div
        ref={cardRef}
        role="dialog"
        aria-live="polite"
        aria-label={`Tutorial step ${stepIdx + 1} of ${steps.length}`}
        className="fixed z-50 bg-white border border-ink-300 rounded-md shadow-xl font-mono text-sm"
        style={cardBox}
      >
        <div className="flex items-center justify-between px-3 py-2 border-b border-ink-200">
          <div className="flex items-center gap-1.5 text-ink-700 text-xs uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
            <span>first day · {stepIdx + 1}/{steps.length}</span>
          </div>
          <button
            type="button"
            onClick={skip}
            className="text-ink-500 hover:text-ink-900"
            aria-label="Skip tutorial"
            data-testid="tutorial-skip"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="px-3 py-2.5">
          <div className="font-medium text-ink-900 mb-1">{step.title}</div>
          <p className="text-ink-700 text-xs leading-relaxed">{step.body}</p>
        </div>
        <div className="flex items-center justify-end gap-2 px-3 py-2 border-t border-ink-200">
          {step.cta && (
            <button
              type="button"
              onClick={() => {
                skip();
                navigate(step.cta!.href);
              }}
              className="text-xs text-ink-700 hover:text-ink-900 hover:underline"
            >
              {step.cta.label}
            </button>
          )}
          <button
            type="button"
            onClick={advance}
            className="text-xs bg-ink-900 text-white px-2.5 py-1 rounded-sm flex items-center gap-1 hover:bg-ink-700"
            data-testid="tutorial-next"
          >
            next <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </div>
    </>
  );
}
