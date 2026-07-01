// apps/api/src/routes/companies.ts
// Browse companies. Reads from DB. Public (no auth) so the home page can also
// show a teaser. Detailed role listings (under /companies/:slug/roles) require
// auth and only show roles matching the user's track preferences.

import type { FastifyPluginAsync } from 'fastify';
import { prisma } from 'db';

const companiesRoutes: FastifyPluginAsync = async (app) => {
  app.get('/', async () => {
    const companies = await prisma.company.findMany({
      where: { isPublished: true },
      include: {
        _count: { select: { tracks: true } },
        mirrors: true,
      },
      orderBy: { name: 'asc' },
    });
    return {
      companies: companies.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        domain: c.domain,
        tagline: c.tagline ?? '',
        description: c.description ?? '',
        culture: c.culture ?? '',
        voice: c.voice,
        openRoles: c._count.tracks,
        mnemonicMirrors: c.mirrors.map((m) => m.realMnc),
      })),
    };
  });

  app.get('/tracks', async () => {
    // Public list of all role tracks. Distinct slug set across all companies
    // so the landing page can show "14 tracks" without hardcoding the list.
    const tracks = await prisma.roleTrack.findMany({
      where: { company: { isPublished: true } },
      select: {
        slug: true,
        name: true,
        company: { select: { slug: true, name: true } },
      },
      orderBy: [{ name: 'asc' }],
    });

    // Dedupe by slug (same track slug can exist under different companies).
    const seen = new Set<string>();
    const uniq = tracks.filter((t) => {
      if (seen.has(t.slug)) return false;
      seen.add(t.slug);
      return true;
    });

    return { tracks: uniq };
  });

  app.get<{ Params: { slug: string } }>('/:slug', async (request, reply) => {
    const include = (request.query as { include?: string }).include;
    const company = await prisma.company.findUnique({
      where: { slug: request.params.slug },
      include: {
        tracks: {
          orderBy: { name: 'asc' },
          include: { seniorityLevels: { orderBy: { ordinal: 'asc' } } },
        },
        wikiPages: { orderBy: { order: 'asc' } },
        mirrors: true,
        // ?include=personas adds the personas list (used by the Co-Pilot
        // launcher to find the manager persona for this company).
        ...(include === 'personas' ? { personas: { orderBy: { kind: 'asc' } } } : {}),
      },
    });
    if (!company) return reply.code(404).send({ error: 'company_not_found' });
    return { company };
  });

  // /companies/:slug/personas — list every persona for one company.
  // Public (read-only) so the Browse → Team Members flow can show the
  // team without a login wall. Fields are deliberately the marketing-
  // safe subset (no systemPrompt, no llmModel, no temperature) — those
  // are gated by the /persona-runtime internal routes.
  app.get<{ Params: { slug: string } }>('/:slug/personas', async (request, reply) => {
    const company = await prisma.company.findUnique({
      where: { slug: request.params.slug },
      select: {
        id: true,
        slug: true,
        name: true,
        personas: {
          orderBy: [{ kind: 'asc' }, { name: 'asc' }],
          select: {
            id: true,
            kind: true,
            name: true,
            displayTraits: true,
            voicePresetKey: true,
          },
        },
      },
    });
    if (!company) return reply.code(404).send({ error: 'company_not_found' });
    return { company };
  });
};

export default companiesRoutes;
