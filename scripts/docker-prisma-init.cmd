@echo off
cd /d C:\Users\arjunbavan\Desktop\DREANCLERKV2-main\DREANCLERKV2-main
docker run --rm --name dreamclerk-persona-init -v "%CD%:/app" -w /app -e CI=true node:20-alpine sh -c "corepack enable && pnpm install --frozen-lockfile && cd packages/db && pnpm exec prisma generate"
