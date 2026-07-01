// apps/api/src/services/ticket-history.ts
//
// W6.2A: append-only audit log of every state change to a SprintTask.
// Powers the portfolio "what did I work on" view + capstone "evidence of work"
// + the cert PDF "tickets shipped" summary.

import type { Prisma, PrismaClient, TicketEventKind } from 'db';
import { prisma } from 'db';

type Tx = PrismaClient | Prisma.TransactionClient;

export interface RecordTicketEventInput {
  taskId: string;
  userId: string;
  kind: TicketEventKind;
  actorId?: string | null;
  note?: string | null;
  meta?: Record<string, unknown>;
  tx?: Tx;
}

export async function recordTicketEvent(input: RecordTicketEventInput): Promise<void> {
  const client = input.tx ?? prisma;
  await client.ticketHistory.create({
    data: {
      taskId: input.taskId,
      userId: input.userId,
      kind: input.kind,
      actorId: input.actorId ?? null,
      note: input.note ?? null,
      metaJson: (input.meta as object) ?? undefined,
    },
  });
}

/** Fetch a user's full ticket-history timeline (newest first). */
export async function listTicketHistory(
  userId: string,
  opts: { taskId?: string; limit?: number } = {},
): Promise<Array<{
  id: string;
  taskId: string;
  kind: TicketEventKind;
  actorId: string | null;
  note: string | null;
  createdAt: Date;
  task: { title: string; externalId: string };
}>> {
  const rows = await prisma.ticketHistory.findMany({
    where: { userId, ...(opts.taskId ? { taskId: opts.taskId } : {}) },
    orderBy: { createdAt: 'desc' },
    take: opts.limit ?? 100,
    include: {
      task: { select: { title: true, externalId: true } },
    },
  });
  return rows;
}

/** Count shipped (merged) tickets for a user — the cert "X tickets shipped" stat. */
export async function countShippedTickets(userId: string): Promise<number> {
  return prisma.ticketHistory.count({
    where: { userId, kind: 'merged' },
  });
}
