FROM node:20-alpine
RUN apk add --no-cache wget curl
WORKDIR /app
RUN corepack enable
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/db/package.json packages/db/
COPY packages/shared/package.json packages/shared/
COPY packages/prompts/package.json packages/prompts/
COPY packages/content-validate/package.json packages/content-validate/
COPY apps/persona-runtime/package.json apps/persona-runtime/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN CI=true pnpm install --frozen-lockfile
COPY . .
WORKDIR /app/apps/web
ENV NODE_ENV=development
EXPOSE 5173
CMD ["pnpm", "dev", "--host", "0.0.0.0", "--port", "5173"]