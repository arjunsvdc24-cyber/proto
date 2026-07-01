// apps/api/src/routes/resignation.ts
//
// Phase 3D — Resignation + Experience Letter.
//
// POST /resignation
//   Body: { letter: string }
//   Closes the active role assignment (status: active → completed),
//   creates a tagged thread of kind=resignation with the user's letter,
//   and issues an experience letter (a Certificate with kind=experience).
//
// GET /resignation/letter
//   Returns the most-recent experience letter for the user (or 404).

import type { FastifyPluginAsync } from 'fastify';
import { prisma } from 'db';

async function getInternalUser(request: {
  authUser?: { keycloakSub: string };
}): Promise<{ id: string; role: string } | null> {
  if (!request.authUser) return null;
  const user = await prisma.user.findUnique({
    where: { keycloakSub: request.authUser.keycloakSub },
    select: { id: true, role: true },
  });
  return user;
}

const resignationRoutes: FastifyPluginAsync = async (app) => {
  app.post<{ Body: { letter: string } }>(
    '/',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        const { letter } = request.body ?? ({} as { letter?: string });
        if (!letter || letter.trim().length < 20) {
          return reply
            .code(400)
            .send({ error: 'letter_required', message: 'Letter must be at least 20 characters.' });
        }

        // Find the active assignment.
        const assignment = await prisma.roleAssignment.findFirst({
          where: { userId: user.id, status: 'active' },
          include: {
            track: { include: { company: true } },
            level: true,
          },
        });
        if (!assignment) {
          return reply.code(404).send({ error: 'no_active_assignment' });
        }

        // Find the manager persona for the resignation thread.
        const manager = await prisma.persona.findFirst({
          where: { companyId: assignment.track.companyId, kind: 'manager' },
        });

        // Close the assignment.
        await prisma.roleAssignment.update({
          where: { id: assignment.id },
          data: { status: 'completed' },
        });

        // Persist the resignation letter as a thread of kind=resignation
        // so it shows up in the user's email inbox + the persona thread.
        let threadId: string | null = null;
        if (manager) {
          const thread = await prisma.thread.create({
            data: {
              userId: user.id,
              personaId: manager.id,
              context: {
                kind: 'resignation',
                company: assignment.track.company.name,
                track: assignment.track.name,
                level: assignment.level.name,
              },
            },
          });
          await prisma.message.create({
            data: {
              threadId: thread.id,
              userId: user.id,
              personaId: manager.id,
              role: 'user',
              content: letter,
            },
          });
          await prisma.thread.update({
            where: { id: thread.id },
            data: { lastMessageAt: new Date() },
          });
          threadId = thread.id;
        }

        // Compute letter body — a templated experience letter for the
        // portfolio. Real production would render this from a template
        // service; for v0.1 a deterministic Markdown doc is enough.
        const userRow = await prisma.user.findUnique({
          where: { id: user.id },
          select: { name: true, email: true },
        });

        // Aggregate: tasks completed, average score, XP.
        const tasks = await prisma.sprintTask.findMany({
          where: { sprint: { assignmentId: assignment.id } },
          select: {
            status: true,
            submissions: {
              where: { userId: user.id },
              select: { review: { select: { score: true, verdict: true } } },
            },
          },
        });
        const tasksDone = tasks.filter((t) => t.status === 'done').length;
        const scores: number[] = [];
        for (const t of tasks) {
          for (const s of t.submissions) {
            if (s.review) scores.push(s.review.score);
          }
        }
        const avgScore =
          scores.length > 0
            ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
            : null;
        const xpRows = await prisma.xPLedger.findMany({
          where: { userId: user.id },
          select: { delta: true },
        });
        const totalXp = xpRows.reduce((a, r) => a + r.delta, 0);

        const experienceLetter = [
          `# Experience Letter`,
          ``,
          `**Issued by:** ${assignment.track.company.name}`,
          `**Issued to:** ${userRow?.name ?? 'Intern'}`,
          `**Track:** ${assignment.track.name} — ${assignment.level.name}`,
          `**Date:** ${new Date().toISOString().slice(0, 10)}`,
          ``,
          `This certifies that ${userRow?.name ?? 'the intern'} successfully completed the ${assignment.track.name} track at ${assignment.track.company.name} as a ${assignment.level.name}.`,
          ``,
          `## Summary`,
          `- Tasks completed: ${tasksDone}`,
          `- Average review score: ${avgScore ?? 'n/a'}/5`,
          `- Total XP earned: ${totalXp}`,
          ``,
          `## Resignation letter`,
          letter,
          ``,
          `---`,
          `Generated by DreamClerk. This letter is signed by the AI manager persona of ${assignment.track.company.name}.`,
        ].join('\n');

        // Persist the experience letter as a thread of kind=experience_letter.
        if (manager) {
          const letterThread = await prisma.thread.create({
            data: {
              userId: user.id,
              personaId: manager.id,
              context: {
                kind: 'experience_letter',
                company: assignment.track.company.name,
                track: assignment.track.name,
                level: assignment.level.name,
                totalXp,
                tasksDone,
                avgScore,
              },
            },
          });
          await prisma.message.create({
            data: {
              threadId: letterThread.id,
              userId: user.id,
              personaId: manager.id,
              role: 'system',
              content: experienceLetter,
            },
          });
          await prisma.thread.update({
            where: { id: letterThread.id },
            data: { lastMessageAt: new Date() },
          });
        }

        return reply.send({
          ok: true,
          assignmentId: assignment.id,
          resignationThreadId: threadId,
          experienceLetter,
          metrics: { tasksDone, avgScore, totalXp },
        });
      } catch (err) {
        request.log.error({ err }, 'POST /resignation failed');
        return reply.code(500).send({ error: 'Resignation failed' });
      }
    },
  );

  // GET /resignation/letter — return the most recent experience letter
  // for the user.
  app.get(
    '/letter',
    { onRequest: [app.authenticate] },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) return reply.code(401).send({ error: 'User not provisioned' });

        // Find the most-recent experience_letter thread (filter in JS
        // since the JSON `path` equals filter isn't available here).
        const candidates = await prisma.thread.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: 'desc' },
          include: {
            messages: { orderBy: { createdAt: 'asc' }, take: 1 },
            persona: { select: { name: true } },
          },
        });
        const thread = candidates.find(
          (t) =>
            (t.context as { kind?: string } | null)?.kind === 'experience_letter',
        );
        if (!thread || !thread.messages[0]) {
          return reply.code(404).send({ error: 'no_letter' });
        }
        return reply.send({
          letter: thread.messages[0].content,
          context: thread.context,
          createdAt: thread.createdAt,
          managerName: thread.persona?.name ?? null,
        });
      } catch (err) {
        request.log.error({ err }, 'GET /resignation/letter failed');
        return reply.code(500).send({ error: 'Failed to load letter' });
      }
    },
  );
};

export default resignationRoutes;