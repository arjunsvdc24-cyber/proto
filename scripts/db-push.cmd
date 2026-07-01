@echo off
docker exec dreamclerk-api pnpm --filter db exec prisma db push --accept-data-loss 2>&1