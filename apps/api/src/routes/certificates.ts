// apps/api/src/routes/certificates.ts
// W6 — Certificate issuance + public verification
//
// Routes:
//   GET    /certificates/mine                 — list the caller's certificates
//   GET    /certificates/:id                  — single certificate (public for recruiters)
//   GET    /certificates/:id/verify           — public verify page data; logs a CertificateVerification row
//   POST   /certificates/issue/:capstoneId    — issue a certificate for a passed capstone
//
// Hash integrity: SHA-256 of canonical JSON over the certificate payload.
// The verify endpoint re-computes the hash and rejects on mismatch.

import type { FastifyPluginAsync } from 'fastify';
import crypto from 'crypto';
import { prisma } from 'db';
import {
  buildCanonicalPayload,
  computeCertificateHash,
  computeIWR,
  type IWRResult,
} from '../lib/cert-hash';
import { commitAnchor } from '../lib/cert-anchor';

const CERT_BASE_URL =
  process.env.CERT_BASE_URL ?? 'https://dreamclerk.io/verify';

function hashIp(ip: string | undefined | null): string {
  const raw = (ip ?? 'unknown').toString();
  return crypto.createHash('sha256').update(raw).digest('hex');
}

// Derive the IWR score from the stored metrics object. The metrics
// shape is the same on insert and on read (computeUserMetrics writes
// the same fields), so the IWR is reproducible.
function iwrFromMetrics(metrics: unknown): IWRResult | null {
  if (!metrics || typeof metrics !== 'object') return null;
  const m = metrics as Record<string, unknown>;
  const num = (k: string) => (typeof m[k] === 'number' ? (m[k] as number) : 0);
  return computeIWR({
    onTimeDeliveryRate: num('onTimeDeliveryRate'),
    firstPassApprovalRate: num('firstPassApprovalRate'),
    reviewScoreAvg: num('reviewScoreAvg'),
    sprintsCompleted: num('sprintsCompleted'),
    totalXP: num('totalXP'),
  });
}

// Hash + payload helpers are now in ../lib/cert-hash so that the
// capstones.ts issue-certificate route and this one stay in lockstep.

/**
 * Compute performance metrics for a user's overall body of work.
 *
 * Walks all submissions tied to the user's assignments (not just this one
 * capstone) so the certificate reflects the full arc, not a single task.
 */
async function computeUserMetrics(userId: string) {
  const submissions = await prisma.submission.findMany({
    where: { userId },
    include: {
      task: {
        select: { dueAt: true, sprint: { select: { assignmentId: true, status: true } } },
      },
      review: { select: { score: true, verdict: true } },
    },
  });

  const total = submissions.length;

  let onTimeCount = 0;
  let firstPassCount = 0;
  let scoreSum = 0;
  let scoredCount = 0;

  for (const s of submissions) {
    if (s.task?.dueAt && s.submittedAt && s.submittedAt <= s.task.dueAt) {
      onTimeCount++;
    }
    if (s.review) {
      scoreSum += s.review.score;
      scoredCount++;
      if (s.review.verdict === 'Approved') firstPassCount++;
    }
  }

  // Sprints completed across the user's assignments.
  const sprintsCompleted = await prisma.sprint.count({
    where: {
      assignment: { userId },
      status: 'completed',
    },
  });

  // Total XP from the user's ledger.
  const xpAgg = await prisma.xPLedger.aggregate({
    where: { userId },
    _sum: { delta: true },
  });
  const totalXP = xpAgg._sum.delta ?? 0;

  return {
    onTimeDeliveryRate:
      total > 0 ? Math.round((onTimeCount / total) * 100) / 100 : 0,
    firstPassApprovalRate:
      total > 0 ? Math.round((firstPassCount / total) * 100) / 100 : 0,
    reviewScoreAvg:
      scoredCount > 0 ? Math.round((scoreSum / scoredCount) * 10) / 10 : 0,
    sprintsCompleted,
    totalSubmissions: total,
    totalXP,
  };
}

const certificatesRoutes: FastifyPluginAsync = async (app) => {
  // ==========================================================
  // GET /certificates/mine
  // ==========================================================
  app.get('/mine', { preHandler: app.authenticate }, async (request, reply) => {
    if (!request.authUser?.keycloakSub) {
      return reply.code(401).send({ error: 'unauthenticated' });
    }
    const user = await prisma.user.findUnique({
      where: { keycloakSub: request.authUser.keycloakSub },
      select: { id: true },
    });
    if (!user) return reply.code(401).send({ error: 'user_not_provisioned' });

    const certs = await prisma.certificate.findMany({
      where: { userId: user.id },
      include: {
        capstone: {
          select: { id: true, title: true, tier: true, passed: true },
        },
        track: { select: { id: true, name: true } },
        level: { select: { id: true, name: true, ordinal: true } },
        company: { select: { id: true, name: true } },
      },
      orderBy: { issuedAt: 'desc' },
    });

    return reply.send({
      certificates: certs.map((c) => ({
        ...c,
        iwr: iwrFromMetrics(c.metrics),
        anchor: c.txHash
          ? {
              chainId: c.chainId,
              network: c.network,
              txHash: c.txHash,
              anchoredAt: c.anchoredAt,
              polygonscanUrl:
                c.network === 'polygon-mainnet'
                  ? `https://polygonscan.com/tx/${c.txHash}`
                  : `https://amoy.polygonscan.com/tx/${c.txHash}`,
              isPlaceholder: !c.txHash, // W4.9.1: derived from stored txHash
            }
          : null,
      })),
    });
  });

  // ==========================================================
  // GET /certificates/:id/pdf
  // W6.2C: download a real PDF of this certificate.
  // Public — recruiters can download without auth. Streams application/pdf.
  // ==========================================================
  app.get<{ Params: { id: string } }>('/:id/pdf', async (request, reply) => {
    const { id } = request.params;

    const cert = await prisma.certificate.findUnique({
      where: { id },
      include: {
        user: { select: { name: true, email: true } },
        track: { select: { name: true } },
        level: { select: { name: true, ordinal: true } },
        company: { select: { name: true } },
      },
    });
    if (!cert) return reply.code(404).send({ error: 'Certificate not found' });

    const metrics = (cert.metrics as Record<string, unknown>) ?? {};
    const num = (k: string, def = 0) =>
      typeof metrics[k] === 'number' ? (metrics[k] as number) : def;

    const { generateCertificatePdf } = await import(
      '../services/cert-pdf.js'
    );
    const pdfBytes = await generateCertificatePdf({
      hash: cert.hash,
      recipientName: cert.user.name,
      companyName: cert.company.name,
      trackName: cert.track.name,
      levelName: cert.level.name,
      tier: cert.tier,
      issuedAt: cert.issuedAt,
      txHash: cert.txHash ?? `mock-anchor:${cert.hash.slice(0, 16)}`,
      isPlaceholder: cert.txHash == null,
      verifyUrl: `${CERT_BASE_URL}/${cert.id}`,
      metrics: {
        sprintsCompleted: num('sprintsCompleted'),
        totalSubmissions: num('totalSubmissions'),
        reviewScoreAvg: num('reviewScoreAvg'),
        onTimeDeliveryRate: num('onTimeDeliveryRate'),
        totalXP: num('totalXP'),
      },
    });

    reply.header('Content-Type', 'application/pdf');
    reply.header(
      'Content-Disposition',
      `inline; filename="dreamclerk-cert-${cert.id}.pdf"`,
    );
    reply.header('Cache-Control', 'public, max-age=86400');
    return reply.send(Buffer.from(pdfBytes));
  });

  // ==========================================================
  // GET /certificates/:id
  // Public — recruiters can view without auth.
  // ==========================================================
  app.get<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const { id } = request.params;

    const cert = await prisma.certificate.findUnique({
      where: { id },
      include: {
        capstone: { select: { id: true, title: true, tier: true } },
        track: { select: { id: true, name: true } },
        level: { select: { id: true, name: true, ordinal: true } },
        company: { select: { id: true, name: true } },
        user: { select: { id: true, name: true } },
      },
    });
    if (!cert) return reply.code(404).send({ error: 'not_found' });

    return reply.send({
      id: cert.id,
      capstoneId: cert.capstoneId,
      capstoneTitle: cert.capstone.title,
      tier: cert.tier,
      metrics: cert.metrics,
      issuedAt: cert.issuedAt,
      track: cert.track,
      level: cert.level,
      company: cert.company,
      user: cert.user,
      hash: cert.hash,
      qrPayload: cert.qrPayload,
      verificationUrl: `${CERT_BASE_URL}/${cert.id}`,
      iwr: iwrFromMetrics(cert.metrics),
      anchor: cert.txHash
        ? {
            chainId: cert.chainId,
            network: cert.network,
            txHash: cert.txHash,
            anchoredAt: cert.anchoredAt,
            polygonscanUrl:
              cert.network === 'polygon-mainnet'
                ? `https://polygonscan.com/tx/${cert.txHash}`
                : `https://amoy.polygonscan.com/tx/${cert.txHash}`,
            isPlaceholder: !cert.txHash, // W4.9.1: derived from stored txHash
          }
        : null,
    });
  });

  // ==========================================================
  // GET /certificates/:id/verify
  // Public. Logs the verification + re-checks the hash.
  // ==========================================================
  app.get<{ Params: { id: string } }>('/:id/verify', async (request, reply) => {
    const { id } = request.params;

    const cert = await prisma.certificate.findUnique({
      where: { id },
      include: {
        capstone: { select: { id: true, title: true, brief: true, tier: true } },
        track: { select: { id: true, name: true } },
        level: { select: { id: true, name: true, ordinal: true } },
        company: { select: { id: true, name: true } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!cert) {
      return reply.code(404).send({ valid: false, reason: 'not_found' });
    }

    // Log the verification attempt. We don't fail the request if logging fails.
    try {
      const ip =
        (request.ip as string | undefined) ??
        (request.headers['x-forwarded-for'] as string | undefined) ??
        null;
      const ua = (request.headers['user-agent'] as string | undefined) ?? null;
      await prisma.certificateVerification.create({
        data: {
          certificateId: cert.id,
          ipHash: hashIp(ip),
          userAgent: ua,
        },
      });
    } catch (err) {
      request.log.warn({ err }, 'failed to log certificate verification');
    }

    // Re-compute the hash from the immutable fields and compare.
    const reconstructed = buildCanonicalPayload({
      userId: cert.userId,
      assignmentId: cert.assignmentId,
      trackId: cert.trackId,
      levelId: cert.levelId,
      companyId: cert.companyId,
      capstoneId: cert.capstoneId,
      tier: cert.tier,
      metrics: cert.metrics,
      issuedAt: cert.issuedAt,
    });
    const expectedHash = computeCertificateHash(reconstructed);

    const hashOk = expectedHash === cert.hash;
    if (!hashOk) {
      return reply.send({
        valid: false,
        reason: 'hash_mismatch',
        certificate: { id: cert.id },
      });
    }

    return reply.send({
      valid: true,
      verifiedAt: new Date().toISOString(),
      certificate: {
        id: cert.id,
        hash: cert.hash,
        qrPayload: cert.qrPayload,
        issuedAt: cert.issuedAt,
        tier: cert.tier,
        metrics: cert.metrics,
        user: cert.user,
        track: cert.track,
        level: cert.level,
        company: cert.company,
        capstone: {
          id: cert.capstone.id,
          title: cert.capstone.title,
          brief: cert.capstone.brief,
          tier: cert.capstone.tier,
        },
        verificationUrl: `${CERT_BASE_URL}/${cert.id}`,
        iwr: iwrFromMetrics(cert.metrics),
        anchor: cert.txHash
          ? {
              chainId: cert.chainId,
              network: cert.network,
              txHash: cert.txHash,
              anchoredAt: cert.anchoredAt,
              polygonscanUrl:
                cert.network === 'polygon-mainnet'
                  ? `https://polygonscan.com/tx/${cert.txHash}`
                  : `https://amoy.polygonscan.com/tx/${cert.txHash}`,
              isPlaceholder: !cert.txHash, // W4.9.1: derived from stored txHash
            }
          : null,
      },
    });
  });

  // ==========================================================
  // POST /certificates/issue/:capstoneId
  // Auth required. Idempotent: returns the existing cert if one exists.
  // ==========================================================
  app.post<{ Params: { capstoneId: string } }>(
    '/issue/:capstoneId',
    { preHandler: app.authenticate },
    async (request, reply) => {
      if (!request.authUser?.keycloakSub) {
        return reply.code(401).send({ error: 'unauthenticated' });
      }
      const user = await prisma.user.findUnique({
        where: { keycloakSub: request.authUser.keycloakSub },
        select: { id: true, name: true, email: true },
      });
      if (!user) return reply.code(401).send({ error: 'user_not_provisioned' });

      const { capstoneId } = request.params;

      const capstone = await prisma.capstone.findUnique({
        where: { id: capstoneId },
        include: {
          assignment: {
            include: {
              track: { select: { id: true, name: true, companyId: true } },
              level: { select: { id: true, name: true } },
            },
          },
        },
      });
      if (!capstone) return reply.code(404).send({ error: 'capstone_not_found' });
      if (capstone.assignment.userId !== user.id) {
        return reply.code(403).send({ error: 'not_yours' });
      }
      if (!capstone.passed || !capstone.tier) {
        return reply
          .code(400)
          .send({ error: 'capstone_not_passed', tier: capstone.tier });
      }

      // Idempotent: return existing certificate if it was already issued.
      const existing = await prisma.certificate.findUnique({
        where: { capstoneId },
      });
      if (existing) {
        return reply.send({ certificate: existing, created: false });
      }

      // Compute metrics over the user's full body of work.
      const metrics = await computeUserMetrics(user.id);

      const issuedAt = new Date();
      const qrPayload = `${CERT_BASE_URL}/${capstone.id}`;

      // Insert first with a placeholder hash, then compute the hash from the
      // *persisted* row so the verify-time reconstruction (which reads from DB)
      // matches exactly. JS Date → PostgreSQL → JS Date round-trip can shift
      // millisecond precision otherwise.
      const certificate = await prisma.certificate.create({
        data: {
          userId: user.id,
          assignmentId: capstone.assignmentId,
          trackId: capstone.assignment.trackId,
          levelId: capstone.levelId,
          companyId: capstone.assignment.track.companyId,
          capstoneId: capstone.id,
          tier: capstone.tier,
          metrics: metrics as object,
          hash: 'pending', // will be updated after the row exists
          qrPayload,
          durationWeeks: 12,
          issuedAt,
        },
      });

      // Now compute the canonical payload from the persisted row.
      const payload = buildCanonicalPayload({
        userId: certificate.userId,
        assignmentId: certificate.assignmentId,
        trackId: certificate.trackId,
        levelId: certificate.levelId,
        companyId: certificate.companyId,
        capstoneId: certificate.capstoneId,
        tier: certificate.tier,
        metrics: certificate.metrics,
        issuedAt: certificate.issuedAt,
      });
      const hash = computeCertificateHash(payload);
      request.log.info({ hash, tier: capstone.tier, userId: user.id }, 'ISSUE-TIME cert hash');

      const finalCert = await prisma.certificate.update({
        where: { id: certificate.id },
        data: { hash },
      });

      // W6.5.7 — Anchor the certificate on Polygon (testnet by default).
      // Best-effort: a failure to anchor does not roll back the cert, but
      // is logged so the on-call rotation can re-run commitAnchor() for
      // any unanchored certs. In v0.1.1 this is a deterministic placeholder;
      // the upgrade path to a real tx write is a one-PR change in
      // apps/api/src/lib/cert-anchor.ts.
      try {
        const anchor = await commitAnchor(finalCert.hash);
        const anchored = await prisma.certificate.update({
          where: { id: finalCert.id },
          data: {
            chainId: anchor.chainId,
            network: anchor.network,
            txHash: anchor.txHash,
            anchoredAt: anchor.anchoredAt,
          },
        });
        request.log.info(
          { txHash: anchor.txHash, network: anchor.network, certId: anchored.id },
          'ISSUE-TIME anchor committed',
        );
        return reply.code(201).send({ certificate: anchored, created: true, anchor });
      } catch (err) {
        request.log.warn(
          { err, certId: finalCert.id },
          'anchor commit failed — cert issued but not anchored; re-run commitAnchor() to backfill',
        );
        return reply.code(201).send({ certificate: finalCert, created: true, anchor: null });
      }
    },
  );
};

export default certificatesRoutes;
