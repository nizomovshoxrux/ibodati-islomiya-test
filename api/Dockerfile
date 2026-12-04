# Qo‘llanma API — NestJS 12 + Drizzle (PostgreSQL)
# Build:  docker build -t qollanma-api ./api
# Ishga tushirish va migratsiya — compose.yaml (api, migrate servislari).

ARG NODE_VERSION=26

# 1) Kompilyatsiya: barcha bog‘liqliklar bilan TypeScript → dist/
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

# 2) Faqat production bog‘liqliklari (install skriptlarisiz — ta’minot zanjiri xavfini kamaytiradi)
FROM node:${NODE_VERSION}-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --ignore-scripts --no-audit --no-fund

# 3) Ishchi image: kichik, root emas, kod faqat o‘qish uchun
FROM node:${NODE_VERSION}-alpine AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    NODE_OPTIONS=--enable-source-maps
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY drizzle ./drizzle
COPY package.json ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health/ready').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
# Migratsiya alohida: docker compose run --rm migrate  (yoki: node dist/db/migrate.js)
CMD ["node", "dist/main.js"]
