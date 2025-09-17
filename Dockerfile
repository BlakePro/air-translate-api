# --------------------- Build stage --------------------- 22.16.0-alpine3.21
FROM node:22.17.0-alpine3.22 AS builder
WORKDIR /app
COPY package.json ./
RUN apk add libc6-compat && npm install -g pnpm && pnpm install
COPY . .
RUN pnpm build

# --------------------- Production stage -----------------
FROM node:22.17.0-alpine3.22 AS production
WORKDIR /app
RUN apk add libc6-compat && \
    addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nestjs

COPY --from=builder --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nestjs:nodejs /app/dist ./dist
COPY --from=builder --chown=nestjs:nodejs /app/.env ./.env
USER nestjs

EXPOSE $APP_PORT
CMD [ "node", "dist/main.js" ]