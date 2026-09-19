# =============================================================================
# diagram-io — single-container image (Vite SPA + Hono API)
# =============================================================================
# Locally we run Vite (UI) + Hono (API). In Docker there is only the API:
# the frontend is built with Vite during the image build, copied into api
# `public/`, and Hono serves those static files + /api.
#
# Joins myrepose_net via docker-compose.yml. Postgres is postgres18:5432 there
# (not localhost:5433). See .env.docker.example for DOCKER_DATABASE_URL.
#
#   pnpm docker:compose
#   pnpm docker:compose:down
#   docker compose logs -f diagram-io
# =============================================================================

FROM node:22-bookworm-slim AS build

WORKDIR /app

RUN apt-get update -y \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable \
  && corepack prepare pnpm@9.14.2 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

RUN pnpm install --frozen-lockfile

COPY packages/shared packages/shared
COPY apps/api apps/api
COPY apps/web apps/web

RUN pnpm --filter @diagram-io/shared build \
  && pnpm --filter @diagram-io/api build \
  && pnpm --filter @diagram-io/web build \
  && mkdir -p apps/api/public \
  && cp -r apps/web/dist/. apps/api/public/

RUN pnpm --filter @diagram-io/api deploy --prod /deploy \
  && mkdir -p /deploy/public /deploy/drizzle \
  && cp -r apps/api/dist/. /deploy/dist/ \
  && cp -r apps/api/public/. /deploy/public/ \
  && cp -r apps/api/drizzle/. /deploy/drizzle/ \
  && cp apps/api/docker-entrypoint.sh /deploy/docker-entrypoint.sh \
  && chmod +x /deploy/docker-entrypoint.sh

# -----------------------------------------------------------------------------
FROM node:22-bookworm-slim AS runtime

WORKDIR /app

RUN apt-get update -y \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_URL=postgresql://postgres:postgres@postgres18:5432/diagram-io

COPY --from=build --chown=node:node /deploy ./

USER node

EXPOSE 3000

CMD ["./docker-entrypoint.sh"]
