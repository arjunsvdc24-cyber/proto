// apps/api/src/routes/capstones.ts
// Week 6 Capstone API — create, submit, review, and certify capstone projects
//
// Routes:
//   GET  /capstones/mine           — list user's capstones across assignments
//   GET  /capstones/assignment/:assignmentId — get/create capstone for this assignment
//   POST /capstones/:id/submit      — submit capstone work
//   POST /capstones/:id/issue-certificate — generate certificate (passed only)

import type { FastifyPluginAsync } from 'fastify';
import { prisma, awardXP, XP_DELTAS } from 'db';
import {
  type CapstoneTierType,
  CertificateMetricsSchema,
} from 'shared';
import {
  buildCanonicalPayload,
  computeCertificateHash,
} from '../lib/cert-hash';
import { commitAnchor } from '../lib/cert-anchor';

const CAPSTONE_RUBRIC = {
  correctness: 30,
  codeQuality: 25,
  tests: 20,
  docs: 15,
  polish: 10,
};

const PERSONA_RUNTIME_URL =
  process.env.PERSONA_RUNTIME_URL ?? 'http://localhost:3001';

interface CapstoneSubmissionPayload {
  files: Array<{
    path: string;
    content: string;
  }>;
  notes?: string;
}

async function getInternalUser(request: { authUser?: { keycloakSub: string } }) {
  if (!request.authUser) return null;
  const sub = request.authUser.keycloakSub;
  const user = await prisma.user.findUnique({
    where: { keycloakSub: sub },
    select: { id: true, role: true, name: true },
  });
  return user;
}

async function createCapstoneSprintTask(assignmentId: string): Promise<{ id: string; title: string }> {
  const sprint = await prisma.sprint.findFirst({
    where: {
      assignmentId,
      ordinal: 99 // Capstone sprint is always ordinal 99
    },
  });

  if (!sprint) {
    // Create a special "Capstone Sprint" for this assignment
    const newSprint = await prisma.sprint.create({
      data: {
        assignmentId,
        ordinal: 99,
        endsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days for capstone
      },
    });

    const capstoneTask = await prisma.sprintTask.create({
      data: {
        sprintId: newSprint.id,
        trackId: (await prisma.roleAssignment.findUnique({
          where: { id: assignmentId },
          select: { trackId: true }
        }))?.trackId!,
        externalId: 'CAPSTONE',
        title: 'Capstone Project',
        brief: 'Capstone project submission and review',
        type: 'Research' as any,
        priority: 'P0' as any,
      },
    });

    return { id: capstoneTask.id, title: capstoneTask.title };
  }

  const task = await prisma.sprintTask.findFirst({
    where: { sprintId: sprint.id }
  });

  if (!task) {
    const newTask = await prisma.sprintTask.create({
      data: {
        sprintId: sprint.id,
        trackId: (await prisma.roleAssignment.findUnique({
          where: { id: assignmentId },
          select: { trackId: true }
        }))?.trackId!,
        externalId: 'CAPSTONE',
        title: 'Capstone Project',
        brief: 'Capstone project submission and review',
        type: 'Research' as any,
        priority: 'P0' as any,
      },
    });
    return { id: newTask.id, title: newTask.title };
  }

  return { id: task.id, title: task.title };
}

async function generateCapstoneBrief(level: { name: string; track: { name: string } }): Promise<string> {
  const { name: levelName, track: { name: trackName } } = level;

  if (levelName.toLowerCase().includes('intern')) {
    if (trackName.toLowerCase().includes('backend')) {
      return `## Capstone: ${trackName} Intern

### Problem Statement
As a ${trackName} intern at DreamClerk, you've been tasked with building a rate-limiting middleware for our Node.js API service. The current system has faced issues with API abuse and we need a robust solution that can handle high traffic while protecting our infrastructure.

### Acceptance Criteria
1. Implement a sliding window rate-limiting algorithm using Redis counters
2. Support per-user rate limiting with configurable limits
3. Integrate with existing /api/auth endpoints as a middleware
4. Include comprehensive test coverage (minimum 80% line coverage)
5. Write a detailed README with setup instructions and API documentation
6. Error handling for Redis connection failures and rate limit edge cases

### Constraints
- Use Express.js/Next.js Node.js runtime
- Redis must be configurable (host, port, password)
- Default rate limit: 100 requests per minute per user
- Include proper error responses with HTTP 429 status
- Middleware should be reusable across different routes

### Stretch Goals
- Implement a hybrid rate-limiting strategy (sliding window + token bucket)
- Add administrative dashboard for rate limit configuration and monitoring
- Support different rate limits for different API endpoints
- Implement automatic scaling of Redis instances for high traffic
- Include rate limiting analytics and reporting

Good luck with your capstone project!`;
    } else {
      return `## Capstone: ${trackName} Frontend Intern

### Problem Statement
As a ${trackName} intern at DreamClerk, you've been selected to build an accessible, responsive Checkout component library for our e-commerce platform. This library will be used across multiple product pages and must meet WCAG 2.1 AA standards.

### Acceptance Criteria
1. Build a comprehensive Checkout component library in React + TypeScript
2. Include Form Validation with real-time error messages
3. Implement ARIA support for screen readers and keyboard navigation
4. Create dark mode/light mode toggle with system preference detection
5. Achieve 80%+ test coverage using Jest/React Testing Library
6. Storybook documentation for all components with examples
7. Responsive design that works on mobile, tablet, and desktop

### Constraints
- Use React 18+ with TypeScript
- Must be compatible with our existing Next.js setup
- Form validation must include client-side and server-side patterns
- Component library must be tree-shakeable
- Support both controlled and uncontrolled component variants

### Stretch Goals
- Implement form persistence using localStorage for recovery
- Add micro-interactions and animations for better UX
- Support multiple payment gateways (Stripe, Razorpay, etc.)
- Implement form auto-save with local state management
- Create unit and integration tests for complex validation scenarios

This is a challenging capstone that will test your frontend skills and attention to detail. We're excited to see what you build!`;
    }
  } else if (levelName.toLowerCase().includes('junior')) {
    if (trackName.toLowerCase().includes('backend')) {
      return `## Capstone: ${trackName} Junior Engineer

### Problem Statement
As a junior ${trackName} engineer at DreamClerk, you'll design and implement a production-grade webhook delivery system. This system will be used by external partners and internal services to receive real-time notifications, requiring high reliability and proper handling of edge cases.

### Acceptance Criteria
1. Implement at-least-once webhook delivery guarantee
2. Support signed payloads using HMAC-SHA256 verification
3. Build a /admin/webhooks dashboard with delivery monitoring
4. Include Dead Letter Queue (DLQ) for failed deliveries
3. Add retry mechanisms with exponential backoff
4. Implement webhook event logging and audit trail
5. Include comprehensive API documentation with examples

### Constraints
- Use Node.js with Express.js framework
- Retries: max 5 attempts with 10s, 20s, 40s, 80s, 160s delays
- DLQ should store failed events for manual intervention
- Webhooks must be idempotent
- Support up to 10,000 concurrent webhook deliveries

### Stretch Goals
- Implement webhook signature verification for security
- Add webhook scheduling and throttling features
- Create real-time WebSocket notifications for delivery status
- Implement automatic webhook health checks and monitoring
- Support batch webhook deliveries for efficiency

This capstone demonstrates your ability to build robust backend systems. Focus on reliability, security, and observability in your implementation!`;
    } else {
      return `## Capstone: ${trackName} Junior Frontend Engineer

### Problem Statement
As a junior ${trackName} engineer at DreamClerk, you'll build a real-time notification system that supports in-app notifications, email digests, and push notifications. The system must handle high volumes and provide a seamless user experience with offline support.

### Acceptance Criteria
1. Create a notification center component with mark-as-read functionality
2. Implement real-time updates using WebSocket or Server-Sent Events
3. Build a /notifications API for retrieving notifications
4. Add optimistic updates for instant UI feedback
5. Implement offline support with service worker caching
6. Include proper state management for notification counts
7. Create notification preferences and settings UI

### Constraints
- Use React + TypeScript with modern patterns
- Notifications must be persisted in localStorage for offline access
- Support bulk actions (mark all as read, clear all)
- Implement proper error handling for network failures
- Performance: handle 1000+ notifications in UI without degradation

### Stretch Goals
- Add rich media support (images, GIFs) in notifications
- Implement notification grouping and threading
- Create push notification integration with service worker
- Add notification analytics dashboard
- Implement smart notification prioritization based on user behavior

This capstone tests your ability to build complex, real-time frontend applications. Focus on performance, UX, and robust error handling!`;
    }
  } else {
    return `## Capstone: ${trackName} ${levelName}

### Problem Statement
As a ${levelName} ${trackName} engineer at DreamClerk, you'll lead the development of a critical system that bridges technology and business objectives. This capstone will showcase your ability to architect, implement, and deliver production-ready solutions.

### Acceptance Criteria
1. Design and implement a scalable system that addresses a real business need
2. Create comprehensive documentation including architecture diagrams
3. Implement proper testing strategy (unit, integration, end-to-end)
4. Include performance optimization and monitoring
5. Write production deployment guides and runbooks
6. Present your solution with technical justification and trade-offs

### Constraints
- Focus on system design, scalability, and maintainability
- Include proper error handling and observability
- Adhere to coding standards and best practices
- Demonstrate understanding of security considerations
- Show proper CI/CD pipeline integration

### Stretch Goals
- Implement advanced features that demonstrate leadership
- Create reusable components or libraries for the organization
- Mentor junior engineers through the implementation
- Present at team/company showcase

This capstone represents your growth as an engineer. Show us what you've learned and how you can contribute to our team!`;
  }
}

async function runCapstoneReview(args: {
  userId: string;
  companyId: string;
  files: Array<{ path: string; content: string }>;
  notes?: string;
  brief: string;
  rubric: Record<string, number>;
}): Promise<{
  personaId: string;
  score: number;
  rubric: Record<string, number>;
  comments: string;
  verdict: 'Approved' | 'NeedsChanges' | 'Rejected';
  viaFallback: boolean;
}> {
  const personaRow = await prisma.persona.findFirst({
    where: { kind: 'tech_lead', companyId: args.companyId },
  });

  if (!personaRow) {
    const anyPersona = await prisma.persona.findFirst({
      where: { companyId: args.companyId },
    });
    if (!anyPersona) {
      return {
        personaId: 'unassigned',
        score: 50,
        rubric: args.rubric,
        comments: '[fallback review] No personas configured for this company',
        verdict: 'NeedsChanges',
        viaFallback: true,
      };
    }
    return {
      personaId: anyPersona.id,
      score: 50,
      rubric: args.rubric,
      comments: `[fallback review] No tech_lead persona for this company — used generic fallback`,
      verdict: 'NeedsChanges',
      viaFallback: true,
    };
  }

  try {
    const res = await fetch(
      `${PERSONA_RUNTIME_URL}/persona/tech_lead/${personaRow.id}/review`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: args.userId,
          artifact: {
            files: args.files,
            notes: args.notes,
            type: 'capstone',
            brief: args.brief,
          },
          rubric: args.rubric,
        }),
      },
    );

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`persona-runtime ${res.status}: ${text.slice(0, 500)}`);
    }

    const body = (await res.json()) as {
      score: number;
      rubric?: Record<string, number>;
      comments: string;
      verdict?: 'Approved' | 'NeedsChanges' | 'Rejected';
    };

    const score = Math.max(0, Math.min(100, body.score || 0));
    const verdict: 'Approved' | 'NeedsChanges' | 'Rejected' =
      score >= 70 ? 'Approved' :
      score >= 40 ? 'NeedsChanges' : 'Rejected';

    return {
      personaId: personaRow.id,
      score,
      rubric: body.rubric || args.rubric,
      comments: body.comments || '',
      verdict,
      viaFallback: false,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    console.warn(`capstone review failed, using fallback: ${reason}`);
    return {
      personaId: personaRow.id,
      score: 50,
      rubric: args.rubric,
      comments: `[fallback review] Tech Lead review failed: ${reason}`,
      verdict: 'NeedsChanges',
      viaFallback: true,
    };
  }
}

async function computeCertificateMetrics(userId: string, capstone: { assignmentId: string }): Promise<any> {
  const assignment = await prisma.roleAssignment.findUnique({
    where: { id: capstone.assignmentId },
    include: {
      track: {
        include: {
          company: true,
          seniorityLevels: true,
        },
      },
    },
  });

  if (!assignment) {
    return {
      onTimeDeliveryRate: 0,
      firstPassApprovalRate: 0,
      reviewScoreAverage: 0,
      sprintVelocityAvg: 0,
      totalSubmissions: 0,
      sprintsCompleted: 0,
      crisisResponseScore: null,
    };
  }

  // Get all submissions for this assignment with reviews
  const reviewedSubmissions = await prisma.submission.findMany({
    where: {
      userId,
      task: {
        sprint: { assignmentId: capstone.assignmentId },
      },
      review: { isNot: null },
    },
    include: {
      task: {
        select: {
          sprintId: true,
          dueAt: true,
        },
      },
      review: {
        select: {
          score: true,
          verdict: true,
          createdAt: true,
        },
      },
    },
    orderBy: { submittedAt: 'desc' },
  });

  const total = reviewedSubmissions.length;
  if (total === 0) {
    return {
      onTimeDeliveryRate: 0,
      firstPassApprovalRate: 0,
      reviewScoreAverage: 0,
      sprintVelocityAvg: 0,
      totalSubmissions: 0,
      sprintsCompleted: 0,
      crisisResponseScore: null,
    };
  }

  // On-time delivery calculation
  let onTimeCount = 0;
  let firstPassCount = 0;
  let scoreSum = 0;
  let scoredCount = 0;

  for (const s of reviewedSubmissions) {
    if (s.task?.dueAt && s.submittedAt) {
      if (s.submittedAt <= s.task.dueAt) onTimeCount++;
    }
    if (s.review) {
      scoreSum += s.review.score;
      scoredCount++;
      if (s.review.verdict === 'Approved') firstPassCount++;
    }
  }

  // Count completed sprints
  const completedSprints = await prisma.sprint.count({
    where: { assignmentId: capstone.assignmentId, status: 'completed' },
  });

  // Calculate average velocity from completed sprints
  const sprintsWithVelocity = await prisma.sprint.findMany({
    where: { assignmentId: capstone.assignmentId, status: 'completed', velocity: { not: null } },
  });

  const velocityAvg = sprintsWithVelocity.length > 0
    ? sprintsWithVelocity.reduce((sum, s) => sum + (s.velocity || 0), 0) / sprintsWithVelocity.length
    : 0;

  return {
    onTimeDeliveryRate: Math.round((onTimeCount / total) * 100) / 100,
    firstPassApprovalRate: Math.round((firstPassCount / total) * 100) / 100,
    reviewScoreAverage: scoredCount > 0 ? Math.round((scoreSum / scoredCount) * 10) / 10 : 0,
    sprintVelocityAvg: Math.round(velocityAvg),
    totalSubmissions: total,
    sprintsCompleted: completedSprints,
    crisisResponseScore: null,
  };
}

const capstonesRoutes: FastifyPluginAsync = async (app) => {
  // ==========================================================
  // GET /capstones/mine
  // ==========================================================
  app.get('/mine', { preHandler: app.authenticate }, async (request, reply) => {
    try {
      const user = await getInternalUser(request);
      if (!user) {
        return reply.code(401).send({ error: 'User not provisioned' });
      }

      const capstones = await prisma.capstone.findMany({
        where: { assignment: { userId: user.id } },
        include: {
          level: {
            select: { id: true, name: true },
          },
          assignment: {
            select: { id: true, track: { select: { id: true, name: true } } },
          },
          certificate: {
            select: {
              id: true,
              issuedAt: true,
              tier: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      // Fetch submissions and reviews separately for each capstone
      const submissionIds = capstones.map((c) => c.submissionId).filter((id): id is string => !!id);
      const submissions = submissionIds.length > 0
        ? await prisma.submission.findMany({
            where: { id: { in: submissionIds } },
            select: {
              id: true,
              submittedAt: true,
              review: {
                select: {
                  id: true,
                  score: true,
                  verdict: true,
                  comments: true,
                  createdAt: true,
                },
              },
            },
          })
        : [];
      const submissionMap = new Map(submissions.map((s) => [s.id, s]));

      // Add status summary for each capstone
      const capstonesWithStatus = capstones.map((c) => {
        const submission = c.submissionId ? submissionMap.get(c.submissionId) : null;
        const status = submission?.review
          ? (submission.review.verdict === 'Approved' && c.reviewId ? 'approved' :
            c.reviewId ? 'reviewed' : 'reviewing')
          : (c.submissionId ? 'submitted' : 'draft');

        return {
          id: c.id,
          title: c.title,
          level: c.level.name,
          track: c.assignment.track.name,
          status,
          tier: c.tier,
          passed: c.passed,
          submittedAt: c.submittedAt,
          reviewedAt: c.reviewedAt,
          reviewScore: submission?.review?.score,
          certificateIssued: !!c.certificate,
          createdAt: c.createdAt,
        };
      });

      return reply.send({ capstones: capstonesWithStatus });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      request.log.error({ err }, 'GET /capstones/mine failed');
      return reply.code(500).send({ error: 'Failed to load capstones', message });
    }
  });

  // ==========================================================
  // GET /capstones/assignment/:assignmentId
  // ==========================================================
  app.get<{ Params: { assignmentId: string } }>(
    '/assignment/:assignmentId',
    { preHandler: app.authenticate },
    async (request, reply) => {
      try {
        const user = await getInternalUser(request);
        if (!user) {
          return reply.code(401).send({ error: 'User not provisioned' });
        }

        const { assignmentId } = request.params;
        if (!assignmentId) {
          return reply.code(400).send({ error: 'Missing assignmentId' });
        }

        // Verify assignment exists and belongs to the user
        const assignment = await prisma.roleAssignment.findFirst({
          where: {
            id: assignmentId,
            userId: user.id,
            status: 'active',
          },
          include: {
            track: { select: { id: true, name: true, companyId: true } },
            level: { select: { id: true, name: true } },
          },
        });

        if (!assignment) {
          return reply.code(404).send({ error: 'Assignment not found' });
        }

        // Check if capstone exists for this assignment
        let capstone = await prisma.capstone.findFirst({
          where: { assignmentId },
          include: {
            level: true,
            assignment: {
              include: {
                user: true,
                track: true,
                level: true,
              },
            },
            certificate: {
              select: {
                id: true,
                issuedAt: true,
                tier: true,
                qrPayload: true,
                hash: true,
              },
            },
          },
        });

        if (!capstone) {
          // Auto-generate capstone
          const level = await prisma.seniorityLevel.findUnique({
            where: { id: assignment.levelId },
            include: {
              track: { select: { name: true } },
            },
          });

          if (!level) {
            return reply.code(404).send({ error: 'Level not found' });
          }

          const brief = await generateCapstoneBrief(level);

          capstone = await prisma.capstone.create({
            data: {
              assignmentId,
              levelId: assignment.levelId,
              title: `Capstone: ${level.track.name} ${level.name}`,
              brief,
              rubric: CAPSTONE_RUBRIC,
              passed: false,
              tier: null,
            },
            include: {
              level: true,
              assignment: {
                include: {
                  user: true,
                  track: true,
                  level: true,
                },
              },
              certificate: {
                select: {
                  id: true,
                  issuedAt: true,
                  tier: true,
                  qrPayload: true,
                  hash: true,
                },
              },
            },
          });
        }

        // Format response
        const submission = capstone.submissionId
          ? await prisma.submission.findUnique({
              where: { id: capstone.submissionId },
              include: {
                review: {
                  select: {
                    id: true,
                    score: true,
                    verdict: true,
                    comments: true,
                    createdAt: true,
                  },
                },
              },
            })
          : null;
        const response = {
          id: capstone.id,
          assignmentId: capstone.assignmentId,
          title: capstone.title,
          brief: capstone.brief,
          rubric: capstone.rubric,
          tier: capstone.tier,
          passed: capstone.passed,
          submittedAt: capstone.submittedAt,
          reviewedAt: capstone.reviewedAt,
          submission: submission ? {
            id: submission.id,
            files: submission.files,
            notes: submission.notes,
            submittedAt: submission.submittedAt,
            review: submission.review,
          } : null,
          certificate: capstone.certificate,
        };

        return reply.send(response);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        request.log.error({ err }, 'GET /capstones/assignment failed');
        return reply.code(500).send({ error: 'Failed to load capstone', message });
      }
    },
  );

  // ==========================================================
  // POST /capstones/:id/submit
  // ==========================================================
  app.post<{ Params: { id: string } }>(
    '/:id/submit',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { id } = request.params;
      const payload = request.body as CapstoneSubmissionPayload;

      // Validate payload
      if (!payload.files || payload.files.length === 0) {
        return reply.code(400).send({ error: 'At least one file is required' });
      }

      try {
        const user = await getInternalUser(request);
        if (!user) {
          return reply.code(401).send({ error: 'User not provisioned' });
        }

        // Verify capstone exists and belongs to user's assignment
        const capstone = await prisma.capstone.findFirst({
          where: { id },
          include: {
            assignment: {
              include: {
                track: { select: { companyId: true } },
              },
            },
            level: true,
          },
        });

        if (!capstone) {
          return reply.code(404).send({ error: 'Capstone not found' });
        }

        if (capstone.assignment.userId !== user.id) {
          return reply.code(403).send({ error: 'Forbidden' });
        }

        if (capstone.submissionId) {
          return reply.code(400).send({ error: 'Capstone already submitted' });
        }

        // Create submission files map
        const fileMap: Record<string, string> = {};
        for (const f of payload.files) {
          fileMap[f.path] = f.content;
        }

        // Create or get capstone sprint task
        const { id: taskId } = await createCapstoneSprintTask(capstone.assignmentId);

        // Create submission
        const submission = await prisma.submission.create({
          data: {
            taskId,
            userId: user.id,
            files: fileMap,
            notes: payload.notes,
          },
        });

        // Update capstone with submission
        await prisma.capstone.update({
          where: { id },
          data: {
            submissionId: submission.id,
            submittedAt: new Date(),
          },
        });

        // Run Tech Lead review
        const reviewOutcome = await runCapstoneReview({
          userId: user.id,
          companyId: capstone.assignment.track.companyId,
          files: payload.files,
          notes: payload.notes,
          brief: capstone.brief,
          rubric: capstone.rubric as Record<string, number>,
        });

        // Create AI review
        const review = await prisma.aIReview.create({
          data: {
            submissionId: submission.id,
            personaId: reviewOutcome.personaId,
            rubric: reviewOutcome.rubric as object,
            score: reviewOutcome.score,
            verdict: reviewOutcome.verdict,
            comments: reviewOutcome.comments,
          },
        });

        // Update capstone with review
        await prisma.capstone.update({
          where: { id },
          data: {
            reviewId: review.id,
            reviewedAt: new Date(),
          },
        });

        // Determine tier
        let tier: CapstoneTierType = 'pass';
        let passed = false;
        if (reviewOutcome.score >= 90) {
          tier = 'distinction';
          passed = true;
        } else if (reviewOutcome.score >= 75) {
          tier = 'merit';
          passed = true;
        } else if (reviewOutcome.score >= 60) {
          tier = 'pass';
          passed = true;
        } else {
          tier = 'pass';
          passed = false;
        }

        // Update capstone with tier and pass status
        const updatedCapstone = await prisma.capstone.update({
          where: { id },
          data: {
            tier,
            passed,
          },
        });

        // Award XP via shared helper. Distinction supersedes pass.
        // W4: gated behind a hasXPFor check is unnecessary here because the
        // earlier `if (existing)` block guards against re-finalising.
        const xpReason = tier === 'distinction' ? 'capstone_distinction' : 'capstone_passed';
        try {
          await awardXP({
            userId: user.id,
            reason: xpReason,
            refType: 'capstone',
            refId: capstone.id,
          });
        } catch (xpErr) {
          request.log.warn({ err: xpErr, capstoneId: capstone.id }, 'capstone_xp_award_failed');
        }

        return reply.code(201).send({
          capstone: updatedCapstone,
          review: {
            id: review.id,
            score: review.score,
            verdict: review.verdict,
            comments: review.comments,
            rubric: reviewOutcome.rubric,
            viaFallback: reviewOutcome.viaFallback,
          },
          xp: { delta: XP_DELTAS[xpReason] },
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        request.log.error({ err }, 'POST /capstones/:id/submit failed');
        return reply.code(500).send({ error: 'Submission failed', message });
      }
    },
  );

  // ==========================================================
  // POST /capstones/:id/issue-certificate
  // ==========================================================
  app.post<{ Params: { id: string } }>(
    '/:id/issue-certificate',
    { preHandler: app.authenticate },
    async (request, reply) => {
      const { id } = request.params;

      try {
        const user = await getInternalUser(request);
        if (!user) {
          return reply.code(401).send({ error: 'User not provisioned' });
        }

        // Verify capstone exists and belongs to user
        const capstone = await prisma.capstone.findFirst({
          where: { id },
          include: {
            assignment: {
              include: {
                user: true,
                track: { include: { company: true } },
                level: true,
              },
            },
            level: true,
            certificate: true,
          },
        });

        if (!capstone) {
          return reply.code(404).send({ error: 'Capstone not found' });
        }

        if (capstone.assignment.userId !== user.id) {
          return reply.code(403).send({ error: 'Forbidden' });
        }

        if (!capstone.passed) {
          return reply.code(400).send({ error: 'Capstone not passed - cannot issue certificate' });
        }

        if (capstone.certificate) {
          return reply.code(400).send({ error: 'Certificate already issued' });
        }

        // Compute metrics
        const metrics = await computeCertificateMetrics(user.id, capstone);

        // Validate metrics
        const validatedMetrics = CertificateMetricsSchema.parse(metrics);

        // Use a single, shared canonical payload + hash so the
        // capstones.ts and certificates.ts issuance paths produce
        // identical hashes. The `issuedAt` we hash with must match
        // the issuedAt we persist (Prisma `@default(now())` is
        // server-clock; we pass it explicitly to lock them together).
        const issuedAt = new Date();
        const payload = buildCanonicalPayload({
          userId: user.id,
          assignmentId: capstone.assignmentId,
          trackId: capstone.assignment.trackId,
          levelId: capstone.levelId,
          companyId: capstone.assignment.track.companyId,
          capstoneId: capstone.id,
          tier: capstone.tier!,
          metrics: validatedMetrics,
          issuedAt,
        });
        const hash = computeCertificateHash(payload);

        // Generate QR payload (URL where certificate can be verified)
        const CERT_BASE_URL = process.env.CERT_BASE_URL || 'https://dreamclerk.com/cert';
        const qrPayload = `${CERT_BASE_URL}/${hash}`;

        // Create certificate
        const certificate = await prisma.certificate.create({
          data: {
            userId: user.id,
            assignmentId: capstone.assignmentId,
            trackId: capstone.assignment.trackId,
            levelId: capstone.levelId,
            companyId: capstone.assignment.track.companyId,
            capstoneId: capstone.id,
            tier: capstone.tier!,
            metrics: validatedMetrics,
            hash,
            qrPayload,
            issuedAt,
            durationWeeks: 12,
          },
        });

        // Update capstone with certificate reference
        await prisma.capstone.update({
          where: { id },
          data: {
            certificate: {
              connect: { id: certificate.id },
            },
          },
        });

        // W4.8 — Anchor the cert on Polygon (testnet by default).
        // Best-effort: a failure to anchor does not roll back the cert, but
        // is logged so the on-call rotation can re-run commitAnchor() for
        // any unanchored certs. Mirrors the path in certificates.ts:395.
        let anchor: Awaited<ReturnType<typeof commitAnchor>> | null = null;
        try {
          anchor = await commitAnchor(certificate.hash);
          await prisma.certificate.update({
            where: { id: certificate.id },
            data: {
              chainId: anchor.chainId,
              network: anchor.network,
              txHash: anchor.txHash,
              anchoredAt: anchor.anchoredAt,
            },
          });
          request.log.info(
            { txHash: anchor.txHash, network: anchor.network, certId: certificate.id, isPlaceholder: anchor.isPlaceholder },
            'ISSUE-TIME anchor committed (capstones path)',
          );
        } catch (anchorErr) {
          request.log.warn(
            { err: anchorErr, certId: certificate.id },
            'anchor commit failed — cert issued but not anchored; re-run commitAnchor() to backfill',
          );
          anchor = null;
        }

        return reply.code(201).send({
          id: certificate.id,
          hash,
          qrPayload,
          issuedAt: certificate.issuedAt,
          tier: capstone.tier,
          metrics: validatedMetrics,
          anchor,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        request.log.error({ err }, 'POST /capstones/:id/issue-certificate failed');
        return reply.code(500).send({ error: 'Certificate issuance failed', message });
      }
    },
  );
};

export default capstonesRoutes;