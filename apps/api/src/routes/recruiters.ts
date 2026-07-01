// apps/api/src/routes/recruiters.ts
// Public recruiter dashboard endpoints (no auth required).
//
// GET /recruiters/search?skill=&track=&tier=&minScore=&limit=
//   Returns only users with profile.isPublic = true. Sorted by scoreCandidate.
// GET /recruiters/candidates/:userId
//   Public alias of /portfolio/:userId. 404s when the target profile is
//   private (re-uses assertPublicOrOwner).

import type { FastifyPluginAsync } from 'fastify';
import { prisma } from 'db';
import { assertPublicOrOwner } from '../lib/portfolio-visibility.js';
import { getUserIdFromAuth } from '../services/auth-helpers.js';
import { rankCandidates } from '../lib/recruiter-ranking.js';

const recruitersRoutes: FastifyPluginAsync = async (app) => {
  // The candidates/:userId route must recognize the OWNER of a private profile,
  // so it needs `request.authUser` populated when a token is present — but the
  // recruiter endpoint is public, so we use an OPTIONAL authenticate that only
  // populates authUser when an Authorization header is present and doesn't 401
  // when it's missing. /recruiters/search doesn't need this — it filters at the
  // query layer on profile.isPublic = true and never asks "is the viewer the
  // owner?". Hook is scoped to /candidates/* via the per-route config below.
  const optionalAuthenticate = async (request: any, _reply: any) => {
    const auth = request.headers.authorization;
    if (!auth || !auth.startsWith('Bearer ')) return; // anonymous is fine
    const token = auth.slice('Bearer '.length);
    const parts = token.split(':');
    if (parts[0] !== 'dev' || parts.length < 3) return; // real JWTs not handled here
    const [, sub, email] = parts;
    request.authUser = {
      keycloakSub: sub,
      email: email || null,
      preferredUsername: null,
      givenName: null,
      familyName: null,
      realmRoles: ['student'],
    };
  };

  /** GET /recruiters/search */
  app.get<{
    Querystring: { skill?: string; track?: string; tier?: string; minScore?: string; limit?: string };
  }>('/search', async (request) => {
    const limit = Math.min(Number(request.query.limit ?? 50) || 50, 200);
    const tierFilter = (['pass', 'merit', 'distinction'] as const).find(
      (t) => t === request.query.tier,
    );

    // Pull every public profile, then filter+rank in-process. This is fine
    // for v0.2 (hundreds of candidates at most); promote to a proper index
    // when traffic warrants.
    const rows = await prisma.user.findMany({
      where: { profile: { isPublic: true } },
      take: limit * 3, // overshoot so the min-score filter doesn't starve the page
      select: {
        id: true,
        name: true,
        profile: {
          select: {
            education: true,
            skills: true,
            domains: true,
            trackPreferences: true,
            isPublic: true,
          },
        },
        certificates: {
          orderBy: { issuedAt: 'desc' },
          take: 1,
          select: {
            tier: true,
            hash: true,
            issuedAt: true,
            track: { select: { name: true, slug: true } },
            level: { select: { name: true } },
            company: { select: { name: true, slug: true } },
          },
        },
      },
    });

    const candidates = rows.map((r) => ({
      id: r.id,
      name: r.name,
      education: r.profile?.education ?? null,
      skills: r.profile?.skills ?? [],
      domains: r.profile?.domains ?? [],
      trackPreferences: r.profile?.trackPreferences ?? [],
      latestCert: r.certificates[0]
        ? {
            tier: r.certificates[0].tier,
            hash: r.certificates[0].hash,
            issuedAt: r.certificates[0].issuedAt,
            track: r.certificates[0].track.name,
            level: r.certificates[0].level.name,
            company: r.certificates[0].company.name,
          }
        : null,
    }));

    // Track filter is a hard filter; the score doesn't depend on it being
    // present, but recruiters typing in a specific track want that, not
    // adjacent tracks. Apply here before scoring.
    const trackFiltered = request.query.track
      ? candidates.filter((c) => c.trackPreferences.includes(request.query.track!))
      : candidates;

    const { result, scoreFor } = rankCandidates(trackFiltered, {
      skill: request.query.skill,
      track: request.query.track,
      tier: tierFilter,
      minScore: request.query.minScore ? Number(request.query.minScore) : undefined,
    });

    return {
      results: result.slice(0, limit).map((c) => ({ ...c, score: scoreFor(c) })),
      count: result.length,
      query: {
        skill: request.query.skill ?? null,
        track: request.query.track ?? null,
        tier: tierFilter ?? null,
        minScore: request.query.minScore ? Number(request.query.minScore) : null,
      },
    };
  });

  /** GET /recruiters/candidates/:userId */
  app.get<{ Params: { userId: string } }>(
    '/candidates/:userId',
    { preHandler: optionalAuthenticate },
    async (request, reply) => {
    const ownerRow = await prisma.user.findUnique({
      where: { id: request.params.userId },
      select: { id: true, profile: { select: { isPublic: true } } },
    });
    if (!ownerRow) {
      return reply.code(404).send({ error: 'candidate_not_found' });
    }
    let viewerId: string | null = null;
    if (request.authUser?.keycloakSub) {
      try {
        viewerId = await getUserIdFromAuth(request);
      } catch {
        viewerId = null;
      }
    }
    const visibility = assertPublicOrOwner({
      profile: ownerRow.profile,
      viewerId,
      ownerId: ownerRow.id,
    });
    if (!visibility.allowed) {
      return reply.code(404).send({ error: 'candidate_not_found' });
    }
    // Forward to the existing portfolio handler in-place. We can't import
    // the whole route plugin (would double-register), so we re-fetch the
    // payload shape. The portfolio handler is the source of truth for the
    // payload — when it changes, mirror that here.
    return reply.redirect(302, `/portfolio/${ownerRow.id}`);
  },
  );
};

export default recruitersRoutes;