FROM node:26-alpine AS base
WORKDIR /app
RUN npm install --global pnpm@12.29.0

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile --filter @sabi/pwa...
RUN pnpm --filter @sabi/pwa build

FROM base AS dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json apps/server/
COPY packages/core/package.json packages/core/
RUN pnpm install --frozen-lockfile --prod --filter @sabi/server...

FROM node:26-alpine
WORKDIR /app
ENV SABI_WEB_ROOT=/app/web
COPY --from=dependencies /app ./
COPY packages/core/src packages/core/src
COPY apps/server/src apps/server/src
COPY --from=build /app/apps/pwa/dist web
USER node
EXPOSE 8787
CMD ["node", "apps/server/src/index.ts"]
