// apps/api/src/routes/embeds.ts
//
// Phase 4B — embed config endpoint. Returns the per-company Penpot /
// HedgeDoc / Metabase / Chatwoot URLs stored on the Company row.

import type { FastifyPluginAsync } from 'fastify';
import { prisma } from 'db';

interface EmbedConfig {
  url: string;
  title: string;
  description: string;
}

interface EmbedSet {
  penpot?: EmbedConfig;
  hedgedoc?: EmbedConfig;
  metabase?: EmbedConfig;
  chatwoot?: EmbedConfig;
}

function pickEmbed(raw: unknown): EmbedSet {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, { url?: string; title?: string; description?: string }>;
  const out: EmbedSet = {};
  for (const k of ['penpot', 'hedgedoc', 'metabase', 'chatwoot'] as const) {
    const e = obj[k];
    if (e && typeof e.url === 'string' && e.url) {
      out[k] = { url: e.url, title: e.title ?? '', description: e.description ?? '' };
    }
  }
  return out;
}

export const embedRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Params: { slug: string } }>(
    '/companies/:slug',
    async (req, reply) => {
      const slug = req.params.slug;
      const company = await prisma.company.findUnique({
        where: { slug },
        select: { embeds: true },
      });
      if (!company) {
        reply.code(404);
        return { error: 'company_not_found' };
      }
      return pickEmbed(company.embeds);
    },
  );
};

export default embedRoutes;