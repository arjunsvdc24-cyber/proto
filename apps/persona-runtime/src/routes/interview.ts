// apps/persona-runtime/src/routes/interview.ts
// POST /persona/interview/:personaId/turn — multi-turn recruiter interview.
//
// The recruiter interview is structured:
//   1. The persona asks ONE question per turn (technical / behavioural / situational).
//   2. The student replies.
//   3. The persona scores the reply against a rubric (0-5 per axis).
//   4. After N turns (default 5), the persona gives a hire/no-hire decision
//      with a feedback summary.
//
// State lives in the RecruiterInterview row (transcript + score + decision).
//
// The route is idempotent: re-sending the same transcriptId lets the SPA
// resume an in-flight interview (e.g. after a refresh).

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from 'db';
import { getLLMClient } from '../llm/vendor.js';
import { assemblePersonaPrompt } from '../prompts/assemble.js';

const TurnBody = z.object({
  userId: z.string().min(1),
  // The application whose RecruiterInterview we own.
  applicationId: z.string().min(1),
  // The student's reply to the previous question. Omit for the very first
  // turn (in which case the persona will open with the first question).
  studentReply: z.string().min(1).max(2_000).optional(),
});

interface InterviewTurnResponse {
  transcriptId: string;
  question: string;       // the next question the persona is asking
  turnIndex: number;      // 0-based turn counter
  totalTurns: number;     // planned total turns
  finished: boolean;      // true if this was the final turn
  decision?: 'hired' | 'rejected';
  score?: number;         // 0-100 final score (only when finished=true)
  feedback?: string;      // short feedback (only when finished=true)
  perAxisScores?: Record<string, number>; // last turn rubric
  tokensIn: number;
  tokensOut: number;
}

const TOTAL_TURNS = 5;

const interviewRoutes: FastifyPluginAsync = async (app) => {
  app.post('/interview/:personaId/turn', async (request, reply) => {
    const { personaId } = request.params as { personaId: string };
    const parsed = TurnBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_body', detail: parsed.error.format() });
    }
    const { userId, applicationId, studentReply } = parsed.data;

    const persona = await prisma.persona.findUnique({
      where: { id: personaId },
      include: { company: true },
    });
    if (!persona) return reply.code(404).send({ error: 'persona_not_found' });
    if (persona.kind !== 'recruiter' && persona.kind !== 'interviewer') {
      return reply.code(400).send({ error: 'persona_not_recruiter' });
    }

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: { track: true, level: true },
    });
    if (!application) return reply.code(404).send({ error: 'application_not_found' });
    if (application.userId !== userId) return reply.code(403).send({ error: 'not_your_application' });

    // Resume or create the RecruiterInterview row.
    let transcript = await prisma.recruiterInterview.findUnique({
      where: { applicationId },
    });
    if (!transcript) {
      transcript = await prisma.recruiterInterview.create({
        data: {
          applicationId,
          transcript: [],
          score: 0,
          decision: 'applied',
        },
      });
    }
    const turnLog = (transcript.transcript as Array<{
      role: 'persona' | 'student';
      content: string;
      rubric?: Record<string, number>;
      timestamp: string;
    }>) ?? [];

    const turnIndex = turnLog.filter((t) => t.role === 'persona').length;

    // If the student already provided a reply, score it; otherwise, this is
    // the first turn (no reply to score, just open with the first question).
    let perAxisScores: Record<string, number> | undefined;
    let scoreUsage = { tokensIn: 0, tokensOut: 0 };
    if (studentReply) {
      const lastQuestion = [...turnLog].reverse().find((t) => t.role === 'persona')?.content;
      if (!lastQuestion) {
        return reply.code(400).send({ error: 'no_prior_question' });
      }
      const scored = await scoreReplyWithPersona({
        persona,
        lastQuestion,
        studentReply,
        trackName: application.track.name,
        levelName: application.level.name,
      });
      perAxisScores = scored.scores;
      scoreUsage = scored.usage;
      turnLog.push({
        role: 'student',
        content: studentReply,
        rubric: perAxisScores,
        timestamp: new Date().toISOString(),
      });
    }

    // Generate the next question (or the final decision if we've had TOTAL_TURNS).
    // Both branches return their own LLM `usage`; we also count the score call
    // above (perAxisScores) so callers can attribute cost end-to-end.
    const { content: nextContent, finished, decision, aggregateScore, feedback, usage: genUsage } =
      turnIndex >= TOTAL_TURNS
        ? await generateFinalDecision({ persona, turnLog, trackName: application.track.name })
        : await generateNextQuestion({ persona, turnLog, turnIndex, totalTurns: TOTAL_TURNS, trackName: application.track.name, levelName: application.level.name });

    turnLog.push({
      role: 'persona',
      content: nextContent,
      timestamp: new Date().toISOString(),
    });

    // Persist updated transcript.
    await prisma.recruiterInterview.update({
      where: { id: transcript.id },
      data: {
        transcript: turnLog,
        score: aggregateScore ?? transcript.score,
        decision: decision ?? transcript.decision,
        feedback: feedback ?? transcript.feedback,
      },
    });

    // If finished and hired, advance the application.
    if (finished && decision === 'hired') {
      await prisma.application.update({
        where: { id: applicationId },
        data: { status: 'hired' },
      });
    } else if (finished && decision === 'rejected') {
      await prisma.application.update({
        where: { id: applicationId },
        data: { status: 'rejected' },
      });
    }

    // Aggregate the token usage for this turn (score + generate).
    const tokensIn = scoreUsage.tokensIn + genUsage.tokensIn;
    const tokensOut = scoreUsage.tokensOut + genUsage.tokensOut;

    const response: InterviewTurnResponse = {
      transcriptId: transcript.id,
      question: nextContent,
      turnIndex: turnIndex + (studentReply ? 1 : 0),
      totalTurns: TOTAL_TURNS,
      finished,
      decision,
      score: aggregateScore,
      feedback,
      perAxisScores,
      tokensIn,
      tokensOut,
    };
    return reply.send(response);
  });
};

interface ScoreArgs {
  persona: NonNullable<Awaited<ReturnType<typeof prisma.persona.findUnique>>> & {
    company: { name: string; voice: string } | null;
  };
  lastQuestion: string;
  studentReply: string;
  trackName: string;
  levelName: string;
}

async function scoreReplyWithPersona(args: ScoreArgs): Promise<{
  scores: Record<string, number>;
  usage: { tokensIn: number; tokensOut: number };
}> {
  const { persona, lastQuestion, studentReply, trackName, levelName } = args;
  const { system, messages } = await assemblePersonaPrompt({
    userId: 'system',
    personaId: persona.id,
    history: [
      {
        role: 'user',
        content: `Last question you asked: "${lastQuestion}"\n\nStudent replied: "${studentReply}"\n\nScore the reply on these axes (each 0-5, integers only):\n- relevance (does it answer the question?)\n- depth (does it show real understanding vs surface-level?)\n- clarity (is it well-articulated?)\n- roleFit (does the answer suggest they could do the ${trackName} ${levelName} role?)\n\nReturn ONLY a JSON object like {"relevance": 4, "depth": 3, "clarity": 5, "roleFit": 4}. No prose.`,
      },
    ],
  });
  const llm = await getLLMClient();
  const res = await llm.chat(
    [{ role: 'system', content: system }, ...messages],
    { temperature: 0.2, maxTokens: 80, model: persona.llmModel }
  );
  const usage = res.usage ?? { tokensIn: 0, tokensOut: 0 };
  try {
    const parsed = JSON.parse(res.content) as Record<string, unknown>;
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && v >= 0 && v <= 5) out[k] = Math.round(v);
    }
    return { scores: out, usage };
  } catch {
    return {
      scores: { relevance: 3, depth: 3, clarity: 3, roleFit: 3 },
      usage,
    };
  }
}

interface NextQArgs {
  persona: ScoreArgs['persona'];
  turnLog: ScoreArgs extends never ? never : Array<{ role: 'persona' | 'student'; content: string; rubric?: Record<string, number>; timestamp: string }>;
  turnIndex: number;
  totalTurns: number;
  trackName: string;
  levelName: string;
}

async function generateNextQuestion(args: NextQArgs): Promise<{
  content: string;
  finished: boolean;
  decision?: 'hired' | 'rejected';
  aggregateScore?: number;
  feedback?: string;
  usage: { tokensIn: number; tokensOut: number };
}> {
  const { persona, turnLog, turnIndex, totalTurns, trackName, levelName } = args;
  const { system, messages } = await assemblePersonaPrompt({
    userId: 'system',
    personaId: persona.id,
    history: [
      {
        role: 'user',
        content:
          `You are interviewing a candidate for the ${trackName} ${levelName} role. ` +
          `This is turn ${turnIndex + 1} of ${totalTurns}. ` +
          `Ask ONE question. Make it ${turnIndex === 0 ? 'an opening, warm-but-sharp question' : 'focused, role-specific'}. ` +
          `Keep it under 40 words. No preamble, no "Sure!", just the question.`,
      },
    ],
  });
  const llm = await getLLMClient();
  const res = await llm.chat(
    [{ role: 'system', content: system }, ...messages],
    { temperature: persona.temperature, maxTokens: 120, model: persona.llmModel }
  );
  return {
    content: res.content.trim(),
    finished: false,
    usage: res.usage ?? { tokensIn: 0, tokensOut: 0 },
  };
}

async function generateFinalDecision(args: {
  persona: ScoreArgs['persona'];
  turnLog: Array<{ role: 'persona' | 'student'; content: string; rubric?: Record<string, number>; timestamp: string }>;
  trackName: string;
}): Promise<{
  content: string;
  finished: true;
  decision: 'hired' | 'rejected';
  aggregateScore: number;
  feedback: string;
  usage: { tokensIn: number; tokensOut: number };
}> {
  const { persona, turnLog, trackName } = args;
  // Aggregate the rubric across all student turns.
  const rubrics = turnLog.filter((t) => t.role === 'student' && t.rubric).map((t) => t.rubric!);
  const axes = ['relevance', 'depth', 'clarity', 'roleFit'] as const;
  const avg: Record<string, number> = {};
  for (const axis of axes) {
    const vals = rubrics.map((r) => r[axis]).filter((v): v is number => typeof v === 'number');
    avg[axis] = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 3;
  }
  // Aggregate: 0-25 per axis -> 0-100 total
  const total = Math.round((Object.values(avg).reduce((a, b) => a + b, 0) / axes.length) * 20);
  const decision: 'hired' | 'rejected' = total >= 60 ? 'hired' : 'rejected';

  // Have the persona give a one-paragraph verdict in their voice.
  const { system, messages } = await assemblePersonaPrompt({
    userId: 'system',
    personaId: persona.id,
    history: [
      {
        role: 'user',
        content:
          `You've finished the interview for the ${trackName} role. ` +
          `Decision: ${decision.toUpperCase()}. Aggregate score: ${total}/100. ` +
          `Per-axis: ${axes.map((a) => `${a}=${(avg[a] ?? 0).toFixed(1)}`).join(', ')}. ` +
          `Tell the candidate the decision in 2-3 sentences. Be specific about what stood out and what to work on. ` +
          `Stay in voice. No preamble.`,
      },
    ],
  });
  const llm = await getLLMClient();
  const res = await llm.chat(
    [{ role: 'system', content: system }, ...messages],
    { temperature: persona.temperature, maxTokens: 250, model: persona.llmModel }
  );
  return {
    content: res.content.trim(),
    finished: true,
    decision,
    aggregateScore: total,
    feedback: res.content.trim(),
    usage: res.usage ?? { tokensIn: 0, tokensOut: 0 },
  };
}

export default interviewRoutes;
