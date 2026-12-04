# Qo‘llanma veb-ilovasi (Vue, backend’li rejim) + nginx: statik fayllar va /api → api:3000
# Build (repo ildizidan):  docker build -f deploy/web.Dockerfile -t qollanma-web .
# Kontent JSON’lari (app/public/content*.json) repoda saqlanadi — Python bosqichi kerak emas;
# ular manbaga mosligini CI tekshiradi (content job).

ARG NODE_VERSION=26

FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY app/package.json app/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY app/ ./
RUN npm run build:web \
 && find dist-web -type f \( -name '*.js' -o -name '*.css' -o -name '*.json' -o -name '*.wasm' -o -name '*.data' -o -name '*.svg' \) -size +1k -exec gzip -9 -k {} \;

FROM nginx:stable-alpine AS runtime
# standart konfiguratsiya o‘rniga o‘zimizniki
RUN rm -f /etc/nginx/conf.d/default.conf
COPY deploy/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY deploy/nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist-web /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=3s --retries=3 CMD wget -qO /dev/null http://127.0.0.1/healthz || exit 1
