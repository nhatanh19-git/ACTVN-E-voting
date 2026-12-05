# Stage 1: Build TypeScript & Prisma Client
FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache openssl

COPY apps/api/package*.json ./apps/api/
COPY prisma ./prisma/
RUN cd apps/api && if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY apps/api ./apps/api/
RUN cd apps/api && npm run db:generate && npm run build

# Stage 2: Runtime (Non-root user)
FROM node:22-alpine AS runner
WORKDIR /app/apps/api
ENV NODE_ENV=production
RUN apk add --no-cache openssl postgresql-client && mkdir /app/backups && chown node:node /app/backups

COPY --from=builder /app/apps/api/package*.json ./
COPY --from=builder /app/apps/api/node_modules ./node_modules
COPY --from=builder /app/apps/api/dist ./dist
COPY --from=builder /app/prisma /app/prisma
COPY scripts/seed-demo.mjs /app/scripts/seed-demo.mjs

USER node
EXPOSE 4000
CMD ["node", "dist/server.js"]
