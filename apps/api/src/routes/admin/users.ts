// apps/api/src/routes/admin/users.ts
// Admin: list, search, and update users. Gated by `adminOnly`.

import type { FastifyPluginAsync } from 'fastify';
import { prisma } from 'db';

const adminUsersRoutes: FastifyPluginAsync = async (app) => {
  // Apply admin gate to every route in this plugin. The `authenticate`
  // preHandler is the FIRST one so `app.adminOnly` can rely on `authUser`.
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', app.adminOnly);

  /** GET /admin/users — paginated list, filterable by email substring and role. */
  app.get<{ Querystring: { email?: string; role?: string; limit?: string } }>(
    '/',
    async (request) => {
      const limit = Math.min(Number(request.query.limit ?? 50) || 50, 200);
      const where: any = {};
      if (request.query.email) {
        where.email = { contains: request.query.email, mode: 'insensitive' };
      }
      if (request.query.role === 'admin' || request.query.role === 'student') {
        where.role = request.query.role;
      }
      const users = await prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: {
          id: true,
          keycloakSub: true,
          email: true,
          name: true,
          role: true,
          roles: true,
          createdAt: true,
          profile: {
            select: { isPublic: true, skills: true, trackPreferences: true },
          },
        },
      });
      return { users, count: users.length };
    },
  );

  /** PATCH /admin/users/:id — update role and/or profile.isPublic. */
  app.patch<{
    Params: { id: string };
    Body: { role?: 'admin' | 'student'; isPublic?: boolean };
  }>('/:id', async (request, reply) => {
    const body = request.body ?? {};
    if (body.role && body.role !== 'admin' && body.role !== 'student') {
      return reply.code(400).send({ error: 'invalid_role' });
    }
    const user = await prisma.user.update({
      where: { id: request.params.id },
      data: { role: body.role ?? undefined },
      select: { id: true, role: true },
    });

    if (typeof body.isPublic === 'boolean') {
      // Upsert the profile row so admins can flip visibility even when the
      // user never opened their profile page.
      await prisma.profile.upsert({
        where: { userId: user.id },
        create: { userId: user.id, isPublic: body.isPublic, skills: [], trackPreferences: [] },
        update: { isPublic: body.isPublic },
      });
    }

    const updated = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        role: true,
        profile: { select: { isPublic: true } },
      },
    });
    return { ok: true, user: updated };
  });

  /**
   * POST /admin/users/:id/recompute-metrics — placeholder.
   * The full implementation lives in `computeUserMetrics` inside
   * `routes/certificates.ts` and is invoked automatically on certificate issue.
   * This endpoint exists so admins have a manual "force recompute" button
   * in the UI; for v0.2 Slice A we accept the request and return 202 so the
   * dashboard wiring is complete, and we'll wire the actual recompute call
   * in Slice C (10.5.7 anchor / 10.5.5 crisis).
   */
  app.post<{ Params: { id: string } }>('/:id/recompute-metrics', async (request, reply) => {
    const user = await prisma.user.findUnique({ where: { id: request.params.id } });
    if (!user) return reply.code(404).send({ error: 'user_not_found' });
    // TODO(Slice C): wire computeUserMetrics(userId).
    return reply.code(202).send({ ok: true, queued: true, userId: user.id });
  });
};

export default adminUsersRoutes;