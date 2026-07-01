// apps/api/src/services/persona-client.ts
// Thin fetch client for the PersonaRuntime microservice.
// All LLM calls go through this — the API never talks to Anthropic directly.

const BASE = process.env.PERSONA_RUNTIME_URL ?? 'http://localhost:3001';

export interface PersonaMessageRequest {
  userId: string;
  personaId: string;
  text: string;
  threadId?: string;
  perCallContext?: Record<string, unknown>;
}

export interface PersonaMessageResponse {
  messageId: string;
  content: string;
  tokensIn: number;
  tokensOut: number;
}

export interface InterviewTurnRequest {
  userId: string;
  applicationId: string;
  studentReply?: string;
}

export interface InterviewTurnResponse {
  transcriptId: string;
  question: string;
  turnIndex: number;
  totalTurns: number;
  finished: boolean;
  decision?: 'hired' | 'rejected';
  score?: number;
  feedback?: string;
  perAxisScores?: Record<string, number>;
}

export interface ReviewRequest {
  submissionId: string;
}

export interface ReviewResponse {
  reviewId: string;
  score: number;
  verdict: 'approve' | 'request_changes' | 'reject';
  comments: string;
  rubric: Record<string, number>;
}

async function call<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`persona-runtime ${path} failed ${res.status}: ${text}`);
  }
  return (await res.json()) as T;
}

export const persona = {
  sendMessage: (personaId: string, body: PersonaMessageRequest) =>
    call<PersonaMessageResponse>(`/persona/message`, { ...body, personaId: personaId ?? body.personaId }),

  // The interview route is keyed by personaId in the URL path.
  interviewTurn: (personaId: string, body: InterviewTurnRequest) =>
    call<InterviewTurnResponse>(`/persona/interview/${personaId}/turn`, body),

  review: (personaId: string, body: ReviewRequest) =>
    call<ReviewResponse>(`/persona/review/${personaId}`, body),

  health: async () => {
    const res = await fetch(`${BASE}/health`);
    if (!res.ok) throw new Error(`persona-runtime health ${res.status}`);
    return (await res.json()) as { status: string; service: string };
  },
};
