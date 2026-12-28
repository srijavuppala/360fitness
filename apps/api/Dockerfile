# syntax=docker/dockerfile:1
# 360 Fitness API image. Build from apps/api:
#   docker build -t fitness360-api .
# or from the repo root with `docker compose up --build`.

# Base image; override with --build-arg NODE_IMAGE=... to use a registry mirror.
ARG NODE_IMAGE=node:22-bookworm-slim

# ---- Dependencies: production packages only (tsx runs the TypeScript) ----
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# ---- Runtime ----
FROM ${NODE_IMAGE}
ENV NODE_ENV=production \
    PORT=4000 \
    HOST=0.0.0.0 \
    DATABASE_FILE=/data/360fitness.db
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY src ./src
COPY scripts ./scripts
# The SQLite file lives on a volume, owned by the unprivileged node user.
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME ["/data"]
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]
CMD ["node", "--disable-warning=ExperimentalWarning", "--import", "tsx", "src/server.ts"]
