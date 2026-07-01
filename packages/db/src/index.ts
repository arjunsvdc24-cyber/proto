// packages/db/src/index.ts
// Re-export Prisma client and types

export * from '@prisma/client';
export {
  XP_DELTAS,
  type AwardXPOpts,
  awardXP,
  hasXPFor,
  totalXPForUser,
} from './xp.js';
import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var prismaGlobal: PrismaClient | undefined;
}

export const prisma =
  global.prismaGlobal ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  global.prismaGlobal = prisma;
}
