// apps/api/src/plugins/admin.ts
// Admin-only route guard.
//
// Decorates the Fastify app with an `adminOnly` preHandler that:
//   1. Requires the request to be authenticated (`app.authenticate` already ran).
//   2. Looks up the DB-side User row for the Keycloak sub on the request.
//   3. Throws 403 unless `user.role === 'admin'`.
//
// Usage in a route file:
//
//   app.get('/users', {
//     preHandler: [app.authenticate, app.adminOnly],
//   }, handler);
//
// This is intentionally a separate plugin (not a route-level check) so every
// /admin/* route in the app can opt in by adding `app.adminOnly` to its
// preHandler list. See `apps/api/src/routes/admin/users.ts` for the first use.

import type { FastifyInstance, FastifyPluginAsync, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { prisma } from 'db';

declare module 'fastify' {
  interface FastifyInstance {
    /**
     * PreHandler that allows the request to proceed only if the authenticated
     * user has `role === 'admin'` in the DB. Must be listed AFTER `app.authenticate`.
     */
    adminOnly: (req: FastifyRequest, reply: any) => Promise<void>;
  }
}

const adminPlugin: FastifyPluginAsync = async (app: FastifyInstance) => {
  app.decorate('adminOnly', async (request: FastifyRequest, reply: any) => {
    const sub = request.authUser?.keycloakSub;
    if (!sub) {
      // Should be impossible because app.authenticate runs first, but be
      // defensive: 401 here, not 403, so a misordered preHandler chain is
      // easier to debug.
      return reply.code(401).send({ error: 'missing_auth' });
    }
    const user = await prisma.user.findUnique({
      where: { keycloakSub: sub },
      select: { id: true, role: true },
    });
    if (!user) {
      return reply.code(401).send({ error: 'user_not_provisioned' });
    }
    if (user.role !== 'admin') {
      return reply.code(403).send({ error: 'admin_required' });
    }
  });
};

export default fp(adminPlugin, {
  name: 'admin',
  // Must register AFTER the auth plugin so `app.authenticate` is already
  // decorated when the route-level preHandler list runs.
  dependencies: ['auth'],
});
