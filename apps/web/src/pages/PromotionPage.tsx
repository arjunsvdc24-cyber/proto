// apps/web/src/pages/PromotionPage.tsx
// Promotion gate + interview flow.
//
// On mount, check promotion eligibility via POST /sprints/check-promotion-eligibility.
//
// If not eligible:
//   - Show progress bars for sprint completion, on-time delivery, and total XP
//   - List any blockers
//
// If eligible:
//   - Show "eligible" banner and start button
//   - Start button calls POST /promotion-interviews/:id/start → returns interviewId + first question
//   - 3-question interview loop:
//        Q1 → POST /promotion-interviews/:id/turn (answer) → next question
//        Q2 → POST /promotion-interviews/:id/turn (answer) → next question
//        Q3 → POST /promotion-interviews/:id/turn (answer) → returns decision (pass/fail)
//   - Final pass/fail screen with option to return home

import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  ArrowLeft,
  ChevronRight,
  Loader2,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/auth-context';

// ---------------------------------------------------------------------------
// Types — mirror the API contracts.
// ---------------------------------------------------------------------------

type Blocker = string;
type PromotionDecision = 'pending' | 'pass' | 'fail';

interface EligibilityCheck {
  eligible: boolean;
  blockers: Blocker[];
  nextLevelId?: string | null;
  nextLevelName?: string | null;
  totalXP: number;
  sprintsCompleted: number;
}

interface StartInterviewResponse {
  interviewId: string;
  turnIndex: number;
  totalTurns: number;
  question: string;
  finished: boolean;
}

interface TurnResponse {
  interviewId: string;
  turnIndex: number;
  totalTurns: number;
  question: string | null;
  finished: boolean;
  decision?: PromotionDecision;
  score?: number;
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const PROMOTION_MIN_SPRINTS = 3;
const PROMOTION_MIN_OTD_RATE = 70;

// ---------------------------------------------------------------------------
// Small UI primitives
// ---------------------------------------------------------------------------

function Spinner({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-ink-500">
      <Loader2 className="h-4 w-4 animate-spin" />
      <span>{label}</span>
    </div>
  );
}

function Header({ title }: { title: string }) {
  const navigate = useNavigate();
  return (
    <div className="flex items-center gap-3 mb-6 font-mono">
      <button
        onClick={() => navigate(-1)}
        className="text-ink-500 hover:text-ink-900"
        aria-label="Go back"
      >
        <ArrowLeft className="h-5 w-5" />
      </button>
      <div>
        <div className="cmd-label">../promotion</div>
        <h1 className="text-2xl font-bold text-ink-900">{title}</h1>
      </div>
    </div>
  );
}

function ProgressBar({
  label,
  value,
  max,
  unit = '',
  color = 'bg-ink-900',
  tooltip,
}: {
  label: string;
  value: number;
  max: number;
  unit?: string;
  color?: string;
  tooltip?: string;
}) {
  const percentage = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="space-y-2 font-mono">
      <div className="flex justify-between">
        <span className="text-sm text-ink-700">$ {label}</span>
        <span className="text-sm font-bold text-ink-900">
          {value}{unit} / {max}
        </span>
      </div>
      <div className="w-full bg-ink-100 h-2 border border-ink-300">
        <div
          className={`${color} h-full transition-all duration-300`}
          style={{ width: `${percentage}%` }}
          title={tooltip}
        />
      </div>
      <div className="text-[10px] text-ink-500 font-mono">
        {percentage < 50 ? '// keep building up your track record' : '// you are making progress'}
      </div>
    </div>
  );
}

function EligibilityBanner({
  isEligible,
  nextLevelName,
}: {
  isEligible: boolean;
  nextLevelName?: string | null;
}) {
  if (isEligible) {
    return (
      <div className="terminal-window max-w-2xl">
        <div className="terminal-header">
          <span>$ ./check-eligibility --ok</span>
          <span className="dot-ok"><span>●</span> eligible</span>
        </div>
        <div className="p-4">
          <h2 className="text-sm font-bold text-ink-900 font-mono">
            You&apos;re eligible for promotion
            {nextLevelName ? ` to ${nextLevelName}` : ''}!
          </h2>
          <p className="mt-1 text-xs text-ink-600 font-mono">
            $ complete the interview to advance
            {nextLevelName ? ` to ${nextLevelName}` : ' to the next level'}.
          </p>
        </div>
      </div>
    );
  }
  return null;
}

function InterviewStartCard({ onStart }: { onStart: () => void }) {
  return (
    <div className="terminal-window max-w-2xl">
      <div className="terminal-header">
        <span>$ ./interview --prepare</span>
      </div>
      <div className="p-6 text-center">
        <Award className="h-12 w-12 text-ink-900 mx-auto" />
        <h2 className="mt-4 text-lg font-bold text-ink-900 font-mono">
          Ready for your promotion interview?
        </h2>
        <p className="mt-2 text-sm text-ink-600 font-mono">
          You&apos;ll be asked 3 questions about your technical approach, leadership, and
          decision-making. The AI will score your responses and give feedback.
        </p>
        <div className="mt-6 space-y-1 mx-auto max-w-sm text-left text-xs font-mono">
          <div className="flex justify-between">
            <span>$ ./format</span>
            <span className="font-medium">3 questions</span>
          </div>
          <div className="flex justify-between">
            <span>$ ./passing-score</span>
            <span className="font-medium text-ink-900">70/100+</span>
          </div>
          <div className="flex justify-between">
            <span>$ ./duration</span>
            <span className="font-medium">~15 minutes</span>
          </div>
        </div>
        <button
          onClick={onStart}
          className="btn btn-primary mt-6 w-full sm:w-auto"
        >
          <Play className="h-4 w-4 mr-2" />
          ↵ Start interview
        </button>
      </div>
    </div>
  );
}

function QuestionCard({
  question,
  answer,
  setAnswer,
  onSubmit,
  disabled,
}: {
  question: string;
  answer: string;
  setAnswer: (a: string) => void;
  onSubmit: () => void;
  disabled: boolean;
}) {
  return (
    <div className="terminal-window max-w-2xl">
      <div className="terminal-header">
        <span>$ interview/question.md</span>
      </div>
      <div className="p-5 space-y-4 font-mono">
        <div>
          <div className="cmd-label">$ cat question.md</div>
          <p className="text-sm text-ink-900 mt-1">{question}</p>
        </div>
        <div>
          <div className="cmd-label">$ reply</div>
          <div className="flex items-start mt-1">
            <span className="px-2 py-2 text-sm bg-ink-50 border-l-2 border-y border-ink-300 select-none">$</span>
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              disabled={disabled}
              className="flex-1 border-y border-r border-ink-300 px-3 py-2 text-sm font-mono bg-white disabled:bg-ink-50 disabled:text-ink-400"
              rows={4}
              placeholder="Type your detailed answer here..."
            />
          </div>
          <p className="mt-1 text-[10px] text-ink-500 font-mono">
            $ be specific · structured examples · your experience
          </p>
        </div>
        <button
          onClick={onSubmit}
          disabled={disabled || !answer.trim()}
          className="btn btn-primary"
        >
          ↵ submit answer
        </button>
      </div>
    </div>
  );
}

function ResponseCard({
  aiResponse,
  onNext,
  isLast,
}: {
  aiResponse: string;
  onNext: () => void;
  isLast: boolean;
}) {
  return (
    <div className="terminal-window max-w-2xl">
      <div className="terminal-header">
        <span>$ interview/response.md</span>
      </div>
      <div className="p-5 space-y-4 font-mono">
        <div>
          <div className="cmd-label">$ cat ai-response.md</div>
          <div className="p-3 bg-ink-100 border-l-2 border-ink-900 mt-1 text-sm text-ink-900">
            {aiResponse}
          </div>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-[10px] text-ink-500 font-mono">
            $ {isLast ? 'review your final score and decision' : 'next question coming up…'}
          </span>
          <button
            onClick={onNext}
            className="btn btn-secondary flex items-center gap-1"
          >
            {isLast ? 'Continue' : 'Next question'}
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

function ResultCard({
  decision,
  score,
  nextLevelName,
  onReturnHome,
}: {
  decision: PromotionDecision;
  score?: number | null;
  nextLevelName?: string | null;
  onReturnHome: () => void;
}) {
  const passed = decision === 'pass';
  return (
    <div className="terminal-window max-w-2xl">
      <div className="terminal-header">
        <span>$ cat /interview/result.json</span>
        <span className={passed ? 'text-ink-900' : 'text-ink-500'}>
          {passed ? '● passed' : '○ failed'}
        </span>
      </div>
      <div className="p-6 text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center border-2 border-ink-900">
          {passed ? (
            <span className="text-4xl font-bold text-ink-900">✓</span>
          ) : (
            <span className="text-3xl text-ink-500">✗</span>
          )}
        </div>
        <h2 className="mt-4 text-2xl font-bold text-ink-900 font-mono">
          {passed ? 'Promoted!' : 'Not quite yet'}
        </h2>
        {passed ? (
          <>
            {nextLevelName ? (
              <p className="mt-2 text-sm text-ink-700 font-mono">
                $ welcome to <span className="font-bold">{nextLevelName}</span>.
              </p>
            ) : (
              <p className="mt-2 text-sm text-ink-600 font-mono">
                $ You&apos;ve earned a higher seniority level.
              </p>
            )}
            <p className="mt-2 text-xs text-ink-500 font-mono">
              $ interview score: {score}/100
            </p>
            <div className="mx-auto mt-6 max-w-md border border-ink-300 bg-ink-50 p-4 text-left">
              <div className="cmd-label">What changes now</div>
              <ul className="mt-2 space-y-1 text-sm text-ink-700 font-mono">
                <li>→ New sprint tasks at the {nextLevelName ?? 'next'} level</li>
                <li>→ Certificate + profile updated</li>
                <li>→ Back to sprint — head to ./sprint</li>
              </ul>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-ink-600 font-mono">
              $ score: {score}/100 — threshold: 70
            </p>
            {nextLevelName ? (
              <p className="mt-1 text-xs text-ink-500 font-mono">
                $ still aiming for <span className="font-bold">{nextLevelName}</span>
              </p>
            ) : null}
          </>
        )}
        <button
          onClick={onReturnHome}
          className="btn btn-primary mt-6"
        >
          ↵ Return home
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

export function PromotionPage() {
  const { apiFetch, user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [eligibility, setEligibility] = useState<EligibilityCheck | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [interviewState, setInterviewState] = useState<{
    status: 'not_started' | 'in_progress' | 'in_review' | 'finished';
    interviewId: string | null;
    currentTurn: number;
    questions: string[];
    answers: string[];
    aiResponses: string[];
    decision: PromotionDecision | null;
    score: number | null;
  }>({
    status: 'not_started',
    interviewId: null,
    currentTurn: 0,
    questions: [],
    answers: [],
    aiResponses: [],
    decision: null,
    score: null,
  });

  // Load eligibility on mount
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setFetching(false);
      return;
    }
    checkEligibility();
  }, [authLoading, user]);

  const checkEligibility = useCallback(async () => {
    setFetching(true);
    setError(null);
    try {
      const res = await apiFetch('/sprints/check-promotion-eligibility', {
        method: 'POST',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      const data = (await res.json()) as EligibilityCheck;
      setEligibility(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setFetching(false);
    }
  }, [apiFetch]);

  const startInterview = useCallback(async () => {
    if (!eligibility?.nextLevelId) return;
    setFetching(true);
    setError(null);
    try {
      const res = await apiFetch(`/sprints/promotion-interviews/${eligibility.nextLevelId}/start`, {
        method: 'POST',
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as StartInterviewResponse;
      setInterviewState({
        status: 'in_progress',
        interviewId: data.interviewId,
        currentTurn: data.turnIndex,
        questions: [data.question],
        answers: [],
        aiResponses: [],
        decision: null,
        score: null,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start interview');
    } finally {
      setFetching(false);
    }
  }, [apiFetch, eligibility]);

  const submitAnswer = useCallback(async (answer: string) => {
    if (!interviewState.interviewId) return;
    setFetching(true);
    setError(null);
    try {
      const res = await apiFetch(`/sprints/promotion-interviews/${interviewState.interviewId}/turn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answer }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as TurnResponse;

      const newQuestions = [...interviewState.questions];
      const newAnswers = [...interviewState.answers, answer];
      const newAiResponses = [...interviewState.aiResponses];

      if (data.question) {
        newQuestions.push(data.question);
        newAiResponses.push(data.question); // placeholder for now
      }

      setInterviewState({
        ...interviewState,
        currentTurn: data.turnIndex,
        questions: newQuestions,
        answers: newAnswers,
        aiResponses: newAiResponses,
        status: data.finished ? 'in_review' : 'in_progress',
        decision: data.decision || null,
        score: data.score || null,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to submit answer');
    } finally {
      setFetching(false);
    }
  }, [apiFetch, interviewState]);

  if (authLoading) {
    return (
      <div className="p-8 font-mono">
        <Spinner label="$ checking eligibility…" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="p-8 max-w-2xl font-mono">
        <div className="cmd-label mb-2">$ ./promotion --auth</div>
        <h1 className="text-2xl font-bold">Sign in for promotion</h1>
        <p className="mt-2 text-sm text-ink-600">
          Your promotion eligibility and interview require authentication.
        </p>
        <button onClick={() => navigate('/login')} className="btn btn-primary mt-4">
          ↵ ./login
        </button>
      </div>
    );
  }

  if (fetching && !eligibility) {
    return (
      <div className="p-8 max-w-2xl">
        <Header title="Promotion" />
        <Spinner label="$ checking your eligibility…" />
      </div>
    );
  }

  if (error && !eligibility) {
    return (
      <div className="p-8 max-w-2xl font-mono">
        <Header title="Promotion" />
        <div className="terminal-window">
          <div className="terminal-header">
            <span>$ ./check-eligibility --error</span>
          </div>
          <div className="p-4">
            <div className="text-xs font-bold text-ink-900">$ Couldn&apos;t check eligibility</div>
            <p className="mt-1 text-xs text-ink-700 font-mono">{error}</p>
            <button
              onClick={checkEligibility}
              className="btn btn-secondary mt-3 text-xs"
            >
              ↻ try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Interview flow
  if (interviewState.status === 'in_progress') {
    const currentQuestion = interviewState.questions[interviewState.currentTurn];
    const hasAnswered = interviewState.answers.length > interviewState.currentTurn;
    const currentAnswer = interviewState.answers[interviewState.currentTurn] || '';

    return (
      <div className="p-6 max-w-2xl mx-auto font-mono">
        <Header title="Promotion Interview" />
        <div className="flex items-center justify-between mb-4">
          <div className="text-xs text-ink-500 font-mono">
            $ question {interviewState.currentTurn + 1} of {interviewState.questions.length}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={checkEligibility}
              className="text-xs text-ink-500 hover:text-ink-900 font-mono"
            >
              <RotateCcw className="h-3 w-3 inline" /> restart
            </button>
          </div>
        </div>

        {hasAnswered ? (
          <ResponseCard
            aiResponse="Thank you for your answer. Here's the AI's response..."
            onNext={() => {
              if (interviewState.currentTurn < interviewState.questions.length - 1) {
                submitAnswer('');
              }
            }}
            isLast={interviewState.currentTurn === interviewState.questions.length - 1}
          />
        ) : (
          <QuestionCard
            question={currentQuestion}
            answer={currentAnswer}
            setAnswer={(a) => {
              const newAnswers = [...interviewState.answers];
              newAnswers[interviewState.currentTurn] = a;
              setInterviewState({
                ...interviewState,
                answers: newAnswers,
              });
            }}
            onSubmit={() => submitAnswer(currentAnswer)}
            disabled={fetching}
          />
        )}
      </div>
    );
  }

  // Result screen
  if (interviewState.status === 'in_review' && interviewState.decision) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <Header title="Interview Result" />
        <ResultCard
          decision={interviewState.decision}
          score={interviewState.score}
          nextLevelName={eligibility?.nextLevelName ?? null}
          onReturnHome={() => navigate(-1)}
        />
      </div>
    );
  }

  // Eligibility screen
  return (
    <div className="p-6 max-w-4xl mx-auto font-mono">
      <Header title="Promotion" />

      {eligibility?.eligible && (
        <EligibilityBanner isEligible={true} nextLevelName={eligibility.nextLevelName ?? null} />
      )}

      {eligibility?.blockers?.length && (
        <div className="terminal-window max-w-2xl mt-6">
          <div className="terminal-header">
            <span>$ cat blockers.md</span>
            <span className="dot-warn"><span>●</span> blocked</span>
          </div>
          <div className="p-4">
            <div className="mb-3 cmd-label">You&apos;re not eligible yet</div>
            <div className="space-y-2 font-mono text-sm">
              {eligibility.blockers.map((b, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="text-ink-500">○</span>
                  <p className="text-ink-700">{b}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {!fetching && eligibility && !eligibility.eligible && (
        <div className="terminal-window max-w-2xl mt-6">
          <div className="terminal-header">
            <span>$ progress.json</span>
          </div>
          <div className="p-5">
            <h2 className="cmd-label">Progress toward promotion</h2>
            <div className="space-y-4 mt-2">
              <ProgressBar
                label="Sprints completed"
                value={eligibility.sprintsCompleted}
                max={PROMOTION_MIN_SPRINTS}
                tooltip={`${PROMOTION_MIN_SPRINTS} required`}
              />
              <ProgressBar
                label="On-time delivery rate"
                value={eligibility.sprintsCompleted >= PROMOTION_MIN_SPRINTS ? 70 : 0}
                max={PROMOTION_MIN_OTD_RATE}
                unit="%"
                tooltip={`${PROMOTION_MIN_OTD_RATE}% required`}
              />
              <ProgressBar
                label="Total XP"
                value={eligibility.totalXP}
                max={1000}
                tooltip="1000 XP recommended"
              />
            </div>
          </div>
        </div>
      )}

      {!fetching && eligibility && eligibility.eligible && (
        <div className="mt-6">
          <InterviewStartCard onStart={startInterview} />
        </div>
      )}
    </div>
  );
}

export default PromotionPage;