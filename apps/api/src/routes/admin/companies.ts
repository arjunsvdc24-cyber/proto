// apps/api/src/routes/admin/companies.ts
// Admin: list ALL companies (including unpublished) and toggle the
// `isPublished` flag. Used by 10.5.1 (VaultX drop-in) — flipping
// VaultX's `isPublished` to true once it clears the QUARANTINE gates.

import type { FastifyPluginAsync } from 'fastify';
import { prisma } from 'db';

const adminCompaniesRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', app.adminOnly);

  /** GET /admin/companies — list every company, published or not. */
  app.get('/', async () => {
    const companies = await prisma.company.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        slug: true,
        name: true,
        domain: true,
        isPublished: true,
        _count: { select: { tracks: true } },
      },
    });
    return { companies, count: companies.length };
  });

  /** PATCH /admin/companies/:slug — toggle isPublished. */
  app.patch<{
    Params: { slug: string };
    Body: { isPublished?: boolean };
  }>('/:slug', async (request, reply) => {
    if (typeof request.body?.isPublished !== 'boolean') {
      return reply.code(400).send({ error: 'isPublished_required' });
    }
    const existing = await prisma.company.findUnique({ where: { slug: request.params.slug } });
    if (!existing) return reply.code(404).send({ error: 'company_not_found' });
    const company = await prisma.company.update({
      where: { id: existing.id },
      data: { isPublished: request.body.isPublished },
      select: { id: true, slug: true, name: true, isPublished: true },
    });
    return { ok: true, company };
  });
};

export default adminCompaniesRoutes;