// apps/persona-runtime/src/routes/assistant.ts
// POST /persona/assistant — the AI Co-Pilot endpoint.
//
// This is the user-facing AI Assistant. It teaches, not does.
// The model never produces full solutions to active tickets.
//
// Wiring:
//   1. Kill-switch check (no help during promotion interviews or capstones)
//   2. Per-company policy block (loaded from content/personas/<co>/assistant-policy.md)
//   3. LLM call with the policy + safety prefix + conversation history
//   4. Log the call for IWR computation (B3)
//
// This is the B1+B2+B3 feature rolled into a single endpoint.

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from 'db';
import { getLLMClient } from '../llm/vendor.js';
import { BASE_SAFETY_PREFIX } from 'prompts';
import type { LLMMessage } from '../llm/vendor.js';
import {
  loadAssistantPolicy,
  buildAssistantSystemPrompt,
  isAssistantBlocked,
  logAssistCall,
  injectSeededWrong,
} from '../assistant/index.js';

const AssistantBody = z.object({
  userId: z.string().min(1),
  personaId: z.string().min(1),
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(8_000),
      })
    )
    .min(1),
  perCallContext: z
    .object({
      sprintOrdinal: z.number().int().optional(),
      ticketId: z.string().optional(),
      companySlug: z.string().optional(),
    })
    .optional(),
});

interface AssistantResponse {
  content: string;
  iwrImpact: number;
  blockedReason?: 'promotion_interview' | 'capstone';
  message?: string;
}

const assistantRoutes: FastifyPluginAsync = async (app) => {
  app.post('/assistant', async (request, reply) => {
    const parsed = AssistantBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_body', detail: parsed.error.format() });
    }
    const { userId, personaId, messages, perCallContext } = parsed.data;

    // 1. Kill-switch — refuse help during high-stakes moments.
    const kill = await isAssistantBlocked(userId);
    if (kill.blocked) {
      const response: AssistantResponse = {
        content: '',
        iwrImpact: 0,
        blockedReason: kill.reason,
        message: kill.message,
      };
      return reply.send(response);
    }

    // 2. Look up persona + company for the policy.
    const persona = await prisma.persona.findUnique({
      where: { id: personaId },
      include: { company: true },
    });
    if (!persona) return reply.code(404).send({ error: 'persona_not_found' });

    const companySlug = perCallContext?.companySlug ?? persona.company?.slug ?? null;
    const policy = loadAssistantPolicy(companySlug);
    const policyBlock = buildAssistantSystemPrompt(policy);

    // 3. Build the system prompt and call the LLM.
    const system = [
      BASE_SAFETY_PREFIX,
      policyBlock,
      `You are helping ${persona.name}'s teammate (a DreamClerk intern/junior). Use ${persona.company?.name ?? 'the company'}'s voice.`,
    ]
      .filter(Boolean)
      .join('\n\n---\n\n');

    const llm = await getLLMClient();
    const llmMessages: LLMMessage[] = [
      { role: 'system', content: system },
      ...messages,
    ];

    const completion = await llm.chat(llmMessages, {
      temperature: 0.5, // Co-Pilot is calmer than a persona
      maxTokens: 1500, // Cap to keep Co-Pilot from writing novels
      model: persona.llmModel,
    });

    // 4. Seeded-wrong injector (Phase 2C / Feature 18).
    // After the LLM responds, we MAY swap one snippet for a subtle bug
    // (off-by-one, wrong unit, wrong status code). The student has a
    // "looks wrong to me" button to flag it. If they catch it → XP.
    // If they don't, the wrongness is recorded in the IWR log so the
    // manager dashboard can surface the pattern at performance review.
    const { content: finalContent, seeded } = injectSeededWrong(
      completion.content,
      perCallContext?.sprintOrdinal ?? 1,
      companySlug,
    );

    // 5. Log the call for IWR. We embed the seed id in the prompt text
    // (as a sentinel prefix) so we don't need a schema migration — the
    // catch-rate aggregation parses the sentinel. When the SeededWrongEvent
    // table migration lands, this will move to a structured field.
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUserMsg) {
      const annotatedPrompt = seeded
        ? `[seeded:${seeded.patternId}] ${lastUserMsg.content}`
        : lastUserMsg.content;
      await logAssistCall(userId, annotatedPrompt, finalContent, {
        sprintOrdinal: perCallContext?.sprintOrdinal,
      });
    }

    const response: AssistantResponse & { seededWrong?: string | null } = {
      content: finalContent,
      iwrImpact: 0.05, // each Co-Pilot call nudges the user's IWR down slightly
      seededWrong: seeded?.patternId ?? null,
    };
    return reply.send(response);
  });
};

export default assistantRoutes;