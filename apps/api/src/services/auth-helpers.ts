// apps/api/src/services/auth-helpers.ts
// Resolve the DB-side user row for the currently-authenticated request.
// Caches within a single request to avoid re-querying.

import type { FastifyRequest } from 'fastify';
import { prisma } from 'db';

let cached: { keycloakSub: string; userId: string } | null = null;

export async function getUserIdFromAuth(request: FastifyRequest): Promise<string> {
  const sub = request.authUser?.keycloakSub;
  if (!sub) throw new Error('no_auth_user');
  if (cached?.keycloakSub === sub) return cached.userId;
  const user = await prisma.user.findUnique({ where: { keycloakSub: sub } });
  if (!user) throw new Error('user_not_found_in_db');
  cached = { keycloakSub: sub, userId: user.id };
  return user.id;
}
