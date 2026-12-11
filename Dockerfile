# syntax=docker/dockerfile:1
#
# KathApp production image (ADR 0010): the NestJS API serves the built web app
# from the same origin. One container plus Postgres is the whole application.
#
#   docker build -t kathapp .
#
# Start-up (apps/api/scripts/docker-start.sh): apply migrations, import the
# curated content, then start the API. Configuration: docs/deployment.md.

FROM node:20-bookworm-slim AS base
# Prisma's query engine links against OpenSSL.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# ---------------------------------------------------------------- build ----
FROM base AS build
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci --no-audit --no-fund

COPY . .

# Web settings are compiled into the bundle, so they are build arguments.
# VITE_API_URL=/ makes the web app call the API on its own origin.
ARG VITE_MAP_TILE_URL=""
ARG VITE_MAP_TILE_ATTRIBUTION=""
ARG VITE_CONTRIBUTIONS=""
ENV VITE_API_URL=/ \
    VITE_MAP_TILE_URL=${VITE_MAP_TILE_URL} \
    VITE_MAP_TILE_ATTRIBUTION=${VITE_MAP_TILE_ATTRIBUTION} \
    VITE_CONTRIBUTIONS=${VITE_CONTRIBUTIONS}

RUN npm run build -w @kathapp/shared \
 && npx prisma generate --schema apps/api/prisma/schema.prisma \
 && npx -w @kathapp/api nest build \
 && npm run build -w @kathapp/web \
 && node apps/api/dist/curated/cli.js --check

# -------------------------------------------------------------- runtime ----
FROM base AS runtime
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
# Runtime dependencies of the API only (prisma CLI included, for migrations).
RUN npm ci --omit=dev --no-audit --no-fund -w @kathapp/api -w @kathapp/shared \
 && npm cache clean --force

COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/web/dist ./web
COPY apps/api/prisma ./apps/api/prisma
COPY apps/api/curated ./apps/api/curated
COPY apps/api/scripts/docker-start.sh ./apps/api/scripts/docker-start.sh
COPY LICENSE ./LICENSE

ENV PORT=3000 \
    WEB_DIST_DIR=/app/web
EXPOSE 3000

USER node
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["sh", "apps/api/scripts/docker-start.sh"]
