// apps/persona-runtime/src/routes/message.ts
// POST /persona/message — single-turn persona chat.
//
// Used for:
//   - Day 1 onboarding greeting from the manager
//   - Manager check-in messages mid-sprint
//   - Tech-lead clarifying questions on a PR
//   - Colleague chat on the team channel
//
// Multi-turn conversations go through the persona-session memory
// stored in DB (PersonaSession) and the thread of Message rows.

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma, Prisma } from 'db';
import { getLLMClient } from '../llm/vendor.js';
import { assemblePersonaPrompt } from '../prompts/assemble.js';
import type { LLMMessage } from '../llm/vendor.js';

const MessageBody = z.object({
  userId: z.string().min(1),
  personaId: z.string().min(1),
  text: z.string().min(1).max(4_000),
  // Optional thread context (for an in-progress conversation).
  threadId: z.string().optional(),
  // Per-call context that gets injected into the system prompt.
  // e.g. { ticketTitle: "Fix auth bug", taskKind: "Bug" }
  perCallContext: z.record(z.unknown()).optional(),
});

interface MessageResponse {
  messageId: string;
  content: string;
  tokensIn: number;
  tokensOut: number;
}

const messageRoutes: FastifyPluginAsync = async (app) => {
  app.post('/message', async (request, reply) => {
    const parsed = MessageBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_body', detail: parsed.error.format() });
    }
    const { userId, personaId, text, threadId, perCallContext } = parsed.data;

    const persona = await prisma.persona.findUnique({ where: { id: personaId } });
    if (!persona) return reply.code(404).send({ error: 'persona_not_found' });

    // Load conversation history — either from the named thread (preferred) or
    // from the most-recent persona-session window.
    const history: LLMMessage[] = [];
    if (threadId) {
      const prior = await prisma.message.findMany({
        where: { threadId },
        orderBy: { createdAt: 'asc' },
        take: persona.memoryWindow,
      });
      for (const m of prior) {
        history.push({
          role: (m.role === 'user' ? 'user' : 'assistant') as LLMMessage['role'],
          content: m.content,
        });
      }
    } else {
      const session = await prisma.personaSession.findUnique({
        where: { userId_personaId: { userId, personaId } },
      });
      const sessionHistory = (session?.history as LLMMessage[] | null) ?? [];
      history.push(...sessionHistory.slice(-persona.memoryWindow));
    }

    // Assemble the prompt with context.
    const { system, messages: promptMessages } = await assemblePersonaPrompt({
      userId,
      personaId,
      history,
      perCallContext: { ...(perCallContext ?? {}), latestUserMessage: text },
    });

    // Run the LLM.
    const llm = await getLLMClient();
    const completion = await llm.chat(
      [{ role: 'system', content: system }, ...promptMessages, { role: 'user', content: text }],
      {
        temperature: persona.temperature,
        maxTokens: persona.maxTokens,
        model: persona.llmModel,
      }
    );

    // Persist the exchange.
    let thread = threadId
      ? await prisma.thread.findUnique({ where: { id: threadId } })
      : null;
    if (!thread) {
      // Find-or-create by (userId, personaId) — the schema has no
      // unique constraint on this pair, so we do it manually.
      const existing = await prisma.thread.findFirst({
        where: { userId, personaId },
        orderBy: { lastMessageAt: 'desc' },
      });
      thread = existing
        ? await prisma.thread.update({
            where: { id: existing.id },
            data: { lastMessageAt: new Date() },
          })
        : await prisma.thread.create({ data: { userId, personaId } });
    }

    if (!thread) return reply.code(500).send({ error: 'thread_unavailable' });

    // Persist both halves of the exchange (user + persona reply).
    await prisma.message.create({
      data: {
        threadId: thread.id,
        userId,
        personaId,
        role: 'user',
        content: text,
      },
    });
    const aiMsg = await prisma.message.create({
      data: {
        threadId: thread.id,
        userId,
        personaId,
        role: 'persona',
        content: completion.content,
        tokensIn: completion.usage.tokensIn,
        tokensOut: completion.usage.tokensOut,
      },
    });

    // Update persona session (sliding history window).
    const newHistory: LLMMessage[] = (
      [
        ...history,
        { role: 'user' as const, content: text },
        { role: 'assistant' as const, content: completion.content },
      ] as LLMMessage[]
    ).slice(-persona.memoryWindow);
    const historyJson = newHistory as unknown as Prisma.InputJsonValue;
    await prisma.personaSession.upsert({
      where: { userId_personaId: { userId, personaId } },
      create: { userId, personaId, history: historyJson },
      update: { history: historyJson, lastActiveAt: new Date() },
    });

    // Touch the thread's lastMessageAt.
    await prisma.thread.update({
      where: { id: thread.id },
      data: { lastMessageAt: new Date() },
    });

    const response: MessageResponse = {
      messageId: aiMsg.id,
      content: completion.content,
      tokensIn: completion.usage.tokensIn,
      tokensOut: completion.usage.tokensOut,
    };
    return reply.send(response);
  });
};

export default messageRoutes;
