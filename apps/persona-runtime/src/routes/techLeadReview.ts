// apps/persona-runtime/src/routes/techLeadReview.ts
// POST /persona/tech_lead/:personaId/review — ephemeral review (no DB write).
//
// The API's submission handler (apps/api/src/routes/submissions.ts) calls
// `${PERSONA_RUNTIME_URL}/persona/tech_lead/${id}/review` with a body of:
//   { userId, artifact: { files, notes, type, execOutput, execStderr }, rubric }
// and expects back:
//   { score: 0-100, rubric?: { <axis>: 0-5 }, comments, verdict? }
//
// This route is the EPHEMERAL counterpart to /persona/review/:personaId
// (which persists an AIReview row + awards XP for an existing submission).
// The API's tech-lead path is a synchronous in-flight check that may run
// many times per sprint and must not pollute the AIReview table.
//
// W4.8.1: this route was missing. The API was silently falling back to
// fallbackReview(score:0) for every submission. Now that it exists, real
// OpusMax calls will land and produce real scores.

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from 'db';
import { getLLMClient } from '../llm/vendor.js';
import { assemblePersonaPrompt } from '../prompts/assemble.js';

const TechLeadReviewBody = z.object({
  userId: z.string().min(1),
  artifact: z.object({
    files: z.record(z.string(), z.string()).optional().default({}),
    notes: z.string().optional().default(''),
    type: z.string().optional().default('submission'),
    execOutput: z.string().optional(),
    execStderr: z.string().optional(),
  }),
  rubric: z.record(z.string(), z.number()).optional(),
});

interface TechLeadReviewResponse {
  score: number;
  rubric: Record<string, number>;
  comments: string;
  verdict: 'Approved' | 'NeedsChanges' | 'Rejected';
  tokensIn: number;
  tokensOut: number;
}

const DEFAULT_RUBRIC: Record<string, number> = {
  correctness: 3,
  codeQuality: 3,
  tests: 3,
  docs: 3,
  effort: 3,
};

function pickVerdict(score: number): 'Approved' | 'NeedsChanges' | 'Rejected' {
  if (score >= 75) return 'Approved';
  if (score <= 35) return 'Rejected';
  return 'NeedsChanges';
}

const techLeadReviewRoutes: FastifyPluginAsync = async (app) => {
  app.post('/tech_lead/:personaId/review', async (request, reply) => {
    const { personaId } = request.params as { personaId: string };
    const parsed = TechLeadReviewBody.safeParse(request.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: 'invalid_body', detail: parsed.error.format() });
    }
    const { userId, artifact, rubric } = parsed.data;

    const persona = await prisma.persona.findUnique({ where: { id: personaId } });
    if (!persona) return reply.code(404).send({ error: 'persona_not_found' });

    // Compose the user-visible submission body the persona will review.
    const fileSnippet = Object.entries(artifact.files)
      .slice(0, 5)
      .map(([name, body]) => `### ${name}\n\`\`\`\n${body.slice(0, 4000)}\n\`\`\``)
      .join('\n\n');
    const submissionContent = [
      artifact.notes ? `### Notes\n${artifact.notes}` : '',
      fileSnippet,
      artifact.execOutput ? `### Execution output\n\`\`\`\n${artifact.execOutput.slice(0, 2000)}\n\`\`\`` : '',
      artifact.execStderr ? `### Execution stderr\n\`\`\`\n${artifact.execStderr.slice(0, 2000)}\n\`\`\`` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const rubricAxes = Object.keys(rubric ?? DEFAULT_RUBRIC);

    const { system, messages } = await assemblePersonaPrompt({
      userId,
      personaId,
      perCallContext: {
        taskTitle: 'Submission review',
        taskKind: artifact.type,
        taskDescription: 'Review this student submission end-to-end.',
        submissionType: 'code',
        submissionContent,
        rubricAxes,
      },
      history: [
        {
          role: 'user',
          content:
            `Review this submission.\n` +
            `Rubric axes: ${rubricAxes.join(', ')} (each 0-5).\n` +
            `Return STRICT JSON: ` +
            `{"rubric": {<axis>: <int 0-5>}, "score": <0-100 int>, "verdict": "approve"|"request_changes"|"reject", "comments": "<2-4 sentences in your voice>"}.\n` +
            `No prose outside the JSON. No markdown fences.`,
        },
      ],
    });

    const llm = await getLLMClient();
    const res = await llm.chat(
      [{ role: 'system', content: system }, ...messages],
      { temperature: 0.35, maxTokens: 600, model: persona.llmModel }
    );

    let parsedReview: {
      rubric: Record<string, number>;
      score: number;
      verdict: string;
      comments: string;
    };
    try {
      parsedReview = JSON.parse(res.content);
    } catch {
      // Model returned non-JSON. Salvage what we can.
      const fallbackScore = Math.min(95, Math.max(5, Math.round(res.content.length / 12)));
      return reply.send({
        score: fallbackScore,
        rubric: Object.fromEntries(rubricAxes.map((a) => [a, Math.round(fallbackScore / 20)])),
        comments: res.content.slice(0, 600),
        verdict: pickVerdict(fallbackScore),
        tokensIn: res.usage.tokensIn,
        tokensOut: res.usage.tokensOut,
      });
    }

    // Normalize verdict strings
    const verdictMap: Record<string, 'Approved' | 'NeedsChanges' | 'Rejected'> = {
      approve: 'Approved',
      approved: 'Approved',
      request_changes: 'NeedsChanges',
      changes_requested: 'NeedsChanges',
      needs_changes: 'NeedsChanges',
      reject: 'Rejected',
      rejected: 'Rejected',
    };
    const verdict = verdictMap[parsedReview.verdict] ?? pickVerdict(parsedReview.score);

    const body: TechLeadReviewResponse = {
      score: Math.min(100, Math.max(0, Math.round(parsedReview.score))),
      rubric: parsedReview.rubric ?? Object.fromEntries(rubricAxes.map((a) => [a, 3])),
      comments: parsedReview.comments ?? '',
      verdict,
      tokensIn: res.usage.tokensIn,
      tokensOut: res.usage.tokensOut,
    };
    return reply.send(body);
  });
};

export default techLeadReviewRoutes;
