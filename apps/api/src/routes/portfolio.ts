// apps/api/src/routes/portfolio.ts
// Public portfolio (week 6)
//
// GET /portfolio/:userId — public read-only portfolio of a user's work.
// Aggregates:
//   - All SprintTasks completed (status: 'done') across the user's assignments
//   - Capstone info (title, brief, tier, passed)
//   - Issued certificates
//   - Total XP from XPLedger
//
// This is what a recruiter sees when they scan a candidate's verify URL.

import type { FastifyPluginAsync } from 'fastify';
import { prisma } from 'db';
import { assertPublicOrOwner } from '../lib/portfolio-visibility.js';
import { getUserIdFromAuth } from '../services/auth-helpers.js';

const portfolioRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Params: { userId: string } }>(
    '/:userId',
    { preHandler: app.optionalAuth },
    async (request, reply) => {
    const { userId } = request.params;

    // Look up the owner first so we can gate on visibility BEFORE running the
    // expensive aggregation queries. We only need the user id + isPublic here.
    const ownerRow = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, profile: { select: { isPublic: true } } },
    });
    if (!ownerRow) {
      return reply.code(404).send({ error: 'user_not_found' });
    }

    // Optional auth: the viewer might be unauthenticated. We do NOT add a
    // global preHandler because the public-portfolio route is supposed to be
    // public when the owner has flipped isPublic=true.
    let viewerId: string | null = null;
    if (request.authUser?.keycloakSub) {
      try {
        viewerId = await getUserIdFromAuth(request);
      } catch {
        // User is authenticated via Keycloak but the DB row doesn't exist yet
        // (first request after the callback). Treat as a non-owner viewer.
        viewerId = null;
      }
    }

    const visibility = assertPublicOrOwner({
      profile: ownerRow.profile,
      viewerId,
      ownerId: ownerRow.id,
    });
    console.log(`[portfolio] userId=${userId} viewerId=${viewerId} ownerId=${ownerRow.id} isPublic=${ownerRow.profile?.isPublic} allowed=${visibility.allowed} isOwner=${visibility.isOwner} authUser=${JSON.stringify(request.authUser)}`);
    if (!visibility.allowed) {
      // 404 (not 403) on purpose — we don't want to leak the existence of a
      // private profile to non-owners / unauthenticated viewers.
      return reply.code(404).send({ error: 'portfolio_not_found' });
    }
    const isOwner = visibility.isOwner;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        profile: {
          select: {
            education: true,
            skills: true,
            domains: true,
            trackPreferences: true,
            bio: true,
            isPublic: true,
          },
        },
        roleAssignments: {
          select: {
            id: true,
            track: { select: { slug: true, name: true, company: { select: { slug: true, name: true } } } },
            level: { select: { name: true, ordinal: true } },
            status: true,
            startDate: true,
          },
        },
        certificates: {
          orderBy: { issuedAt: 'desc' },
          select: {
            id: true,
            hash: true,
            qrPayload: true,
            tier: true,
            durationWeeks: true,
            issuedAt: true,
            track: { select: { name: true } },
            level: { select: { name: true } },
            company: { select: { name: true } },
            capstone: {
              select: {
                id: true,
                title: true,
                brief: true,
                tier: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      return reply.code(404).send({ error: 'user_not_found' });
    }

    // Aggregate completed tasks across all the user's role assignments.
    const completedTasks = await prisma.sprintTask.findMany({
      where: {
        status: 'done',
        sprint: { assignment: { userId } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 50, // most recent 50
      select: {
        id: true,
        externalId: true,
        title: true,
        priority: true,
        acceptanceCriteria: true,
        resources: true,
        updatedAt: true,
        // SprintTask.track is the direct relation; Sprint → assignment → track
        // is the deeper path used elsewhere. Here we use track (the easier one).
        track: { select: { name: true } },
        sprint: {
          select: { ordinal: true },
        },
        submissions: {
          where: { userId },
          orderBy: { submittedAt: 'desc' },
          take: 1,
          select: {
            id: true,
            submittedAt: true,
            execExitCode: true,
            review: {
              select: {
                score: true,
                verdict: true,
                comments: true,
              },
            },
          },
        },
      },
    });

    // Total XP from the user's ledger.
    const xpAgg = await prisma.xPLedger.aggregate({
      where: { userId },
      _sum: { delta: true },
    });
    const totalXP = xpAgg._sum.delta ?? 0;

    // Submission stats.
    const submissionStats = await prisma.submission.groupBy({
      by: ['userId'],
      where: { userId },
      _count: { _all: true },
    });
    const totalSubmissions = submissionStats[0]?._count._all ?? 0;

    // Capstones belong to role assignments, not directly to User.
    const assignmentIds = user.roleAssignments.map((a) => a.id);
    const capstones = await prisma.capstone.findMany({
      where: { assignmentId: { in: assignmentIds }, passed: true },
      orderBy: { submittedAt: 'desc' },
      select: {
        id: true,
        title: true,
        brief: true,
        tier: true,
        submittedAt: true,
        level: { select: { name: true } },
      },
    });

    return reply.send({
      user: {
        id: user.id,
        name: user.name,
        // Email is owner-only PII. Public viewers get null so a candidate
        // doesn't leak their work email to anyone who scans a /portfolio URL.
        email: isOwner ? user.email : null,
        bio: user.profile?.bio ?? null,
        education: user.profile?.education ?? null,
        skills: user.profile?.skills ?? [],
        domains: user.profile?.domains ?? [],
        trackPreferences: user.profile?.trackPreferences ?? [],
        joinedAt: user.createdAt,
      },
      // Role assignment status is also owner-only — competitors shouldn't see
      // whether you're currently active elsewhere.
      assignments: isOwner
        ? user.roleAssignments
        : user.roleAssignments.filter((a) => a.status === 'completed'),
      certificates: user.certificates,
      capstones,
      completedTasks: completedTasks.map((t) => ({
        id: t.id,
        externalId: t.externalId,
        title: t.title,
        priority: t.priority,
        acceptanceCriteria: t.acceptanceCriteria,
        resources: t.resources,
        track: t.track.name,
        sprintOrdinal: t.sprint.ordinal,
        shippedAt: t.updatedAt,
        latestSubmission: t.submissions[0]
          ? {
              id: t.submissions[0].id,
              submittedAt: t.submissions[0].submittedAt,
              execExitCode: t.submissions[0].execExitCode,
              review: t.submissions[0].review,
            }
          : null,
      })),
      stats: {
        totalXP,
        totalSubmissions,
        completedTaskCount: completedTasks.length,
        certificateCount: user.certificates.length,
        capstoneCount: capstones.length,
      },
    });
  });
};

export default portfolioRoutes;
