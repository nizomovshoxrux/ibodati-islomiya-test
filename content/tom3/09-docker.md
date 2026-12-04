---
num: 9
title: Docker va Compose: image’lar, konteynerlar va butun tizim bitta buyruqda
short: Docker
en: Containers, images, multi-stage builds and Compose
zone: amber
zonename: DevOps
roadmap: 11- va 29-haftalar
time: 10–12 soat
versions: Docker Engine 29.10 · Compose 5.8 · BuildKit 0.35 · Dockerfile 1.29
lead: TaskFlow endi to‘rt qismdan iborat — API, worker, PostgreSQL, Redis — va frontend. Yangi dasturchi loyihani ishga tushirishi uchun Node’ning to‘g‘ri versiyasi, PostgreSQL 18, Redis 8, o‘nta muhit o‘zgaruvchisi va “mening kompyuterimda ishlaydi” degan sehr kerak. Server’da ham xuddi shunday. **Docker** ilovani va uning muhitini bitta **image**’ga qadoqlaydi — u noutbukda, CI’da va server’da bir xil ishlaydi; **Docker Compose** esa butun tizimni bitta faylda tasvirlaydi va `docker compose up` bilan ko‘taradi. Bob image qatlamlari va keshni, Dockerfile’ni to‘g‘ri yozishni (multi-stage, root’siz, sirlar build’ga tushmasin), Compose’ni (sog‘liq tekshiruvlari, migratsiya konteyneri, tarmoqlar, volume’lar, dev rejimi) va konteyner xavfsizligini beradi. Misol — shu qo‘llanmaning o‘z repozitoriyasi (`compose.yaml`, `api/Dockerfile`). Mashqlarda Dockerfile va `compose.yaml` yozasiz — testlar ularni tahlil qilib tekshiradi.
---

## Konteyner nima

**Vazifasi.** Konteyner — host’ning yadrosida ishlaydigan, lekin o‘z fayl tizimi, jarayonlari, tarmog‘i va resurs chegaralari bilan **izolyatsiya qilingan jarayon** (Linux namespaces + cgroups). Virtual mashinadan farqi — o‘z operatsion tizimi yo‘q: millisekundlarda ishga tushadi, megabaytlar o‘lchamda.

| Tushuncha | Nima | O‘xshatish |
|---|---|---|
| **Image** | O‘zgarmas shablon: fayl tizimi qatlamlari + metama’lumot (CMD, ENV, USER) | Sinf |
| **Container** | Image’dan ishga tushirilgan jarayon + yoziladigan yupqa qatlam | Obyekt |
| **Dockerfile** | Image qurish retsepti | Manba kod |
| **Registry** | Image’lar ombori: Docker Hub, GHCR (`ghcr.io`), ECR | npm registry |
| **Volume** | Konteynerdan tashqarida yashaydigan ma’lumot (baza fayllari) | Tashqi disk |
| **Tag / digest** | `node:26-alpine` — o‘zgaruvchan nom; `@sha256:…` — aniq, o‘zgarmas | Branch / commit |

**Asosiy qoida:** konteyner — **bir martalik**. Uni istalgan payt o‘chirib, yangisini ishga tushirish mumkin bo‘lishi kerak: holat (baza, yuklangan fayllar) volume’da yoki tashqi servisda, sozlamalar — muhit o‘zgaruvchilarida, loglar — `stdout`’da (12-factor).

## Image qatlamlari va kesh

::: fig Dockerfile qatlamlari va build keshi: o‘zgargan qatlamdan keyingilari qayta quriladi
<!--dg:docker_layers-->
:::

Har `RUN`, `COPY`, `ADD` — yangi **qatlam**. BuildKit qatlamni keshdan oladi, agar ko‘rsatma va unga kirgan fayllar o‘zgarmagan bo‘lsa. **Bitta qatlam o‘zgarsa — undan keyingi hammasi qayta quriladi.** Shuning uchun tartib muhim: kamdan-kam o‘zgaradigan narsa (bog‘liqliklar) — yuqorida, tez-tez o‘zgaradigan (kod) — pastda.

```dockerfile
# ✗ har kod o‘zgarishida npm ci qaytadan (2–3 daqiqa)
COPY . .
RUN npm ci

# ✓ npm ci faqat package*.json o‘zgarganda
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
```

**Build context** — `docker build` ga yuboriladigan papka. `.dockerignore` siz `node_modules`, `.git`, `.env` ham yuboriladi: build sekinlashadi, kesh buziladi va **sir image’ga tushishi** mumkin.

```gitignore
# .dockerignore
node_modules
dist
.git
.env*
!.env.example
coverage
*.log
```

## Dockerfile ko‘rsatmalari

::: api FROM image[:tag][@digest] [AS nom] ¦ Dockerfile
Asos image va (multi-stage’da) bosqich nomi. Tag’ni aniq bering — `node:latest` bugun 26, ertaga 28 bo‘lishi mumkin. Variantlar: `-alpine` (kichik, musl), `-slim` (Debian, glibc — ba’zi native modullar uchun ishonchliroq), **distroless/hardened** (shell va paket menejeri yo‘q — hujum yuzasi minimal; masalan Docker Hardened Images `dhi.io/node`).

```dockerfile
# syntax=docker/dockerfile:1
ARG NODE_VERSION=26
FROM node:${NODE_VERSION}-alpine AS build
```

**Qachon digest:** production’da takrorlanuvchanlik uchun `node:26-alpine@sha256:…` + Dependabot/Renovate yangilaydi. **Tipik xato:** `latest`; turli bosqichlarda turli Node versiyalari.
:::

::: api COPY [--from=bosqich] [--chown=u:g] manba… manzil · RUN [--mount=…] buyruq ¦ Dockerfile
`COPY` — context’dan (yoki boshqa bosqichdan `--from`) fayl ko‘chiradi; `ADD` faqat arxiv/URL kerak bo‘lsa. `RUN` — build paytida buyruq bajaradi va natijani qatlamga yozadi. BuildKit `--mount`’lari qatlamga **tushmaydi**: `type=cache` (npm keshi build’lar orasida saqlanadi), `type=secret` (token faqat shu `RUN` paytida fayl sifatida ko‘rinadi), `type=bind`.

```dockerfile
RUN --mount=type=cache,target=/root/.npm \
    --mount=type=secret,id=npmrc,target=/root/.npmrc \
    npm ci --no-audit --no-fund
```

**Tipik xato:** `npm install` (lock faylni o‘zgartirishi mumkin) — `npm ci`; `RUN apt-get update` va `install` alohida qatlamlarda (eski kesh); vaqtinchalik faylni keyingi `RUN` da o‘chirish — u oldingi qatlamda baribir qoladi.
:::

::: api CMD ["exe", "arg"] · ENTRYPOINT · HEALTHCHECK · USER · EXPOSE ¦ Dockerfile
`CMD` — konteyner ishga tushganda bajariladigan buyruq. **Exec shakli** (`["node", "dist/main.js"]`) — jarayon PID 1 bo‘ladi va `SIGTERM` ni oladi; shell shakli (`CMD node dist/main.js`) `sh -c` orqali ishlaydi va signal ilovaga yetmaydi — graceful shutdown buziladi. `USER` — jarayon egasi (`node` — rasmiy image’dagi root bo‘lmagan foydalanuvchi). `HEALTHCHECK` — Docker konteyner “sog‘lom”ligini tekshiradi (Compose `depends_on: condition: service_healthy` shunga tayanadi). `EXPOSE` — faqat hujjat, portni ochmaydi.

```dockerfile
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health/ready').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/main.js"]
```

**PID 1 muammosi:** PID 1 dagi jarayon signallarni standart ishlov bermaydi va “zombi” bola jarayonlarni yig‘maydi — Compose’da `init: true` (yoki `tini`) kichik init’ni oldiga qo‘yadi.
:::

::: api ENV · ARG ¦ Dockerfile
`ARG` — faqat build paytidagi parametr (`--build-arg`), `ENV` — image’ga yoziladigan muhit o‘zgaruvchisi. **Ikkalasi ham sir uchun emas:** `docker history` va image metama’lumotida ko‘rinadi. Sirlar — build’da `--mount=type=secret`, ishga tushirishda — muhit o‘zgaruvchisi yoki Docker/Compose secrets.

```dockerfile
ENV NODE_ENV=production NODE_OPTIONS=--enable-source-maps
# ✗ ENV DATABASE_URL=postgres://taskflow:parol@db/taskflow
# ✗ ARG NPM_TOKEN
```
:::

## TaskFlow API uchun multi-stage Dockerfile

**Multi-stage** — bir Dockerfile’da bir nechta `FROM`: build bosqichida kompilyator, devDependencies, manba kod; yakuniy bosqichga faqat natija (`dist`, production `node_modules`) ko‘chiriladi. Image 1 GB dan ~150 MB ga tushadi, hujum yuzasi kichrayadi.

```dockerfile
# syntax=docker/dockerfile:1
ARG NODE_VERSION=26

# 1) build: barcha bog‘liqliklar, Prisma client, TypeScript → dist
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY prisma ./prisma
COPY prisma.config.ts tsconfig*.json ./
# generate bazaga ulanmaydi, lekin prisma.config.ts dagi env() o‘zgaruvchini talab qiladi
RUN DATABASE_URL=postgresql://build@localhost/build npx prisma generate
COPY src ./src
RUN npm run build

# 2) faqat production bog‘liqliklari (install skriptlarisiz)
FROM node:${NODE_VERSION}-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --ignore-scripts --no-audit --no-fund

# 3) migratsiya: Prisma CLI kerak — alohida target (docker compose run --rm migrate)
FROM build AS migrate
CMD ["npx", "prisma", "migrate", "deploy"]

# 4) runtime: kichik, root emas
FROM node:${NODE_VERSION}-alpine AS runtime
ENV NODE_ENV=production NODE_OPTIONS=--enable-source-maps
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health/ready').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/main.js"]
```

Worker (8-bob) uchun alohida image kerak emas — o‘sha image, boshqa buyruq: `command: ["node", "dist/main.worker.js"]`. Oxirgi bosqich standart target; `docker build --target migrate` — migratsiya image’i. Shu qo‘llanmaning `api/Dockerfile` i xuddi shu tuzilishda (Drizzle bilan).

| Bosqich | O‘lcham (taxminan) | Ichida |
|---|---|---|
| `node:26` (Debian, to‘liq) | ~1,1 GB | Kompilyatorlar, git, python |
| `build` | ~600 MB | + devDependencies, manba kod |
| `runtime` (`-alpine`) | ~150–200 MB | Node, `dist`, production `node_modules` |
| distroless/hardened | ~100 MB | Shell ham yo‘q |

**Frontend image** — Vite build’ini nginx beradi (10-bob): `FROM node AS build` → `npm run build` → `FROM nginx:stable-alpine` + `COPY --from=build /app/dist /usr/share/nginx/html` (qo‘llanmaning `deploy/web.Dockerfile` i).

## Docker Compose

::: fig TaskFlow’ning Compose tizimi: tarmoqlar, bog‘liqliklar va volume’lar
<!--dg:compose_stack-->
:::

**Vazifasi.** `compose.yaml` — bir nechta konteynerdan iborat tizimning tavsifi: servislar, image yoki build, muhit, portlar, tarmoqlar, volume’lar, bog‘liqliklar. `docker compose up -d` hammasini to‘g‘ri tartibda ko‘taradi, `down` — o‘chiradi (volume’lar `-v` bilan).

```yaml
name: taskflow

x-app: &app                              # YAML anchor — api, worker, migrate uchun umumiy qism
  image: ${API_IMAGE:-taskflow-api:local}
  build: { context: ./api, target: runtime }
  environment: &app-env
    NODE_ENV: production
    DATABASE_URL: postgresql://taskflow:${POSTGRES_PASSWORD:?.env da bering}@db:5432/taskflow
    REDIS_URL: redis://redis:6379
  networks: [backend]

services:
  db:
    image: postgres:18-alpine
    environment:
      POSTGRES_DB: taskflow
      POSTGRES_USER: taskflow
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?.env da bering}
    volumes: [pgdata:/var/lib/postgresql]          # PostgreSQL 18+ image’larida yo‘l shu
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U taskflow -d taskflow"]
      interval: 5s
      retries: 20
    networks: [backend]                            # port tashqariga ochilmaydi

  redis:
    image: redis:8-alpine
    command: ["redis-server", "--appendonly", "yes", "--maxmemory-policy", "noeviction"]
    volumes: [redisdata:/data]
    healthcheck: { test: ["CMD", "redis-cli", "ping"], interval: 5s }
    networks: [backend]

  migrate:
    <<: *app
    build: { context: ./api, target: migrate }
    image: taskflow-migrate:local
    restart: "no"
    depends_on: { db: { condition: service_healthy } }

  api:
    <<: *app
    restart: unless-stopped
    init: true
    environment:
      <<: *app-env
      JWT_SECRET: ${JWT_SECRET:?.env da bering}
    depends_on:
      migrate: { condition: service_completed_successfully }
      redis: { condition: service_healthy }
    networks: [backend, frontend]

  worker:
    <<: *app
    command: ["node", "dist/main.worker.js"]
    restart: unless-stopped
    init: true
    stop_grace_period: 60s                         # faol vazifalar tugasin (8-bob)
    depends_on:
      migrate: { condition: service_completed_successfully }
      redis: { condition: service_healthy }

  web:
    build: { context: ., dockerfile: web/Dockerfile }
    ports: ["127.0.0.1:8080:80"]
    depends_on: { api: { condition: service_healthy } }
    networks: [frontend]

volumes:
  pgdata:
  redisdata:

networks:
  backend: { internal: true }                      # baza va Redis internetga chiqmaydi
  frontend:
```

Muhim jihatlar:

- **Servis nomi — DNS nomi:** konteyner ichidan baza `db:5432`, `localhost:5432` emas (`localhost` — konteynerning o‘zi).
- **`depends_on` + `condition`:** `service_healthy` — healthcheck o‘tguncha kutadi; `service_completed_successfully` — bir martalik konteyner (migratsiya) muvaffaqiyatli tugaguncha. Shartsiz `depends_on` faqat **ishga tushish tartibi**, tayyorlik emas.
- **`${VAR:?xabar}`** — `.env` da yo‘q bo‘lsa Compose xato bilan to‘xtaydi; `${VAR:-standart}` — standart qiymat. `.env` repoga tushmaydi, `.env.example` — tushadi.
- **`x-` maydonlar va anchor’lar** (`&app`, `<<: *app`) — takrorlanishni kamaytiradi. **`profiles`** — ixtiyoriy servislar (`docker compose --profile tls up`).
- **Ma’lumot:** named volume (`pgdata`) — Docker boshqaradi, `down` da qoladi; bind mount (`./src:/app/src`) — dev uchun. Zaxira — `docker compose exec db pg_dump …` (yoki 12-bobdagi avtomatik nusxa).

### Dev rejimi: `compose watch`

Lokal ishlashda image’ni har o‘zgarishda qayta qurish shart emas — `develop.watch` fayllarni konteynerga sinxronlaydi yoki kerak bo‘lsa qayta quradi:

```yaml
# compose.override.yaml — faqat lokal (docker compose avtomatik qo‘shadi)
services:
  api:
    build: { target: build }
    command: ["npm", "run", "start:dev"]
    ports: ["3000:3000", "9229:9229"]
    develop:
      watch:
        - { action: sync, path: ./api/src, target: /app/src }
        - { action: rebuild, path: ./api/package-lock.json }
  db:
    ports: ["127.0.0.1:5432:5432"]                 # lokal IDE/psql uchun, faqat shu kompyuterdan
```

`docker compose up --watch` — kod saqlanishi bilan konteyner ichida yangilanadi, `package-lock.json` o‘zgarsa image qayta quriladi.

## Production’dagi konteyner

- **Bitta jarayon — bitta konteyner:** API, worker, migratsiya — alohida servislar (bir image).
- **Loglar `stdout`/`stderr` ga** (JSON, 12-bob) — fayllarga emas; Docker ularni yig‘adi (`docker compose logs -f api`).
- **Graceful shutdown:** exec-form `CMD`, `init: true`, ilovada `SIGTERM` → `app.close()` / `worker.close()`, `stop_grace_period`.
- **Resurs chegaralari:** `deploy.resources.limits` (`memory: 512M`, `cpus: "1.0"`); Node heap’i limitga sig‘sin — zamonaviy Node cgroup limitini hisobga oladi, kerak bo‘lsa `--max-old-space-size` ni limitdan ~25% kichik bering.
- **Restart siyosati:** `unless-stopped`; healthcheck’siz “ishlab turibdi, lekin javob bermaydi” holati ko‘rinmaydi.
- **Image’lar CI’da quriladi** va registry’ga (GHCR) tag bilan push qilinadi; server faqat `pull` qiladi (11-bob).

::: rare
- **`docker buildx bake`** — bir nechta image’ni bitta faylda (HCL/JSON/Compose) tasvirlab, parallel qurish; Compose v5 build’ni Bake’ga topshiradi.
- **Multi-platform build** — `--platform linux/amd64,linux/arm64` (Apple Silicon noutbuk, ARM serverlar).
- **Kesh eksporti** — `--cache-to type=gha` / `type=registry`: CI’da build keshini saqlash (11-bob).
- **SBOM va provenance** — `--sbom=true --provenance=mode=max`: image tarkibi va qayerda qurilgani haqida imzolangan ma’lumot.
- **Rootless Docker / Podman** — daemon’ning o‘zi ham root’siz.
- **`docker init`** — loyiha uchun Dockerfile, `.dockerignore`, `compose.yaml` shablonlari.
- **Testcontainers** — testlarda haqiqiy PostgreSQL/Redis konteynerini koddan ko‘tarish.
- **Compose `models:`** — Docker Model Runner orqali lokal LLM’ni servis kabi ulash (4-tom).
:::

## Muqobillar

| Vosita | Qachon |
|---|---|
| **Podman** (+ `podman compose`) | Daemon’siz, root’siz; RHEL/Fedora muhiti |
| **containerd + nerdctl** | Docker’siz minimal runtime; Kubernetes tugunlari |
| **Kubernetes** | Ko‘p server, avtomasshtab, rolling update — katta jamoalar (Compose’dan keyingi qadam) |
| **PaaS** (Railway, Render, Fly.io) | Dockerfile’ni berasiz, server’ni ular boshqaradi |
| **Nix / Devbox** | Lokal muhitni konteynersiz takrorlanuvchan qilish |
| **Buildpacks** (`pack`) | Dockerfile’siz, avtomatik image |

## Tipik xatolar

1. **`COPY . .` keyin `npm ci`** — har o‘zgarishda bog‘liqliklar qayta o‘rnatiladi.
2. **`.dockerignore` yo‘q** — `node_modules`, `.git`, `.env` image’ga tushadi.
3. **Sir `ENV`/`ARG` da** — `docker history` da hamma ko‘radi.
4. **Root foydalanuvchi** bilan ishlash.
5. **`latest` tag** va turli bosqichlarda turli versiyalar.
6. **Shell shaklidagi `CMD`** — `SIGTERM` ilovaga yetmaydi, deploy’da vazifalar uziladi.
7. **Konteyner ichida `localhost`** orqali boshqa servisga murojaat — servis nomi kerak.
8. **Shartsiz `depends_on`** — baza tayyor bo‘lmasdan API yiqiladi; healthcheck + `condition`.
9. **Baza portini internetga ochish** (`ports: ["5432:5432"]` serverda).
10. **Ma’lumot konteyner qatlamida** (volume’siz) — konteyner yangilanganda yo‘qoladi.

## Xavfsizlik

- **Minimal va yangilangan asos:** alpine/slim/hardened image, Dependabot/Renovate bilan tag yoki digest yangilash; CI’da skaner (Docker Scout, Trivy, Grype) — kritik CVE bo‘lsa build to‘xtaydi.
- **Root’siz:** `USER node`; Compose’da `read_only: true` + `tmpfs: [/tmp]`, `cap_drop: [ALL]`, `security_opt: [no-new-privileges:true]` — shu qo‘llanmaning `compose.yaml` idagi `api` servisi aynan shunday.
- **Sirlar:** build’da `--mount=type=secret`, ishga tushishda env yoki `secrets:`; `.env` — `chmod 600`, repoda emas.
- **Tarmoq:** baza va Redis `internal: true` tarmoqda; tashqariga faqat reverse proxy (80/443); lokal portlar `127.0.0.1:` bilan.
- **`/var/run/docker.sock` ni konteynerga ulamang** — bu host’ga to‘liq root huquqi.
- **Ta’minot zanjiri:** `npm ci --ignore-scripts` (production bosqichida), lock fayl, rasmiy image’lar, SBOM/provenance, imzolangan image’lar (cosign).

::: new Docker 2025–2026
- **Docker Engine 29** (2025-noyabr): yangi o‘rnatishlarda **containerd image store** standart; nftables firewall backend’i (eksperimental); daemon kamida API v1.44 talab qiladi; cgroup v1 eskirgan (2029-maygacha qo‘llab-quvvatlanadi).
- **Engine 29.10** (2026-noyabr): `insecure-registries` berilgan bo‘lsa loopback registry’lar avtomatik “insecure” emas; daemon boshqaradigan **jobs** (bir martalik va cron, eksperimental); Engine API spetsifikatsiyasi OpenAPI 3.2 ga o‘tdi (API 1.57). Hozirgi versiya — **29.10.1**.
- **Docker Compose v5** (2025-dekabr): 2.40 dan keyin to‘g‘ridan-to‘g‘ri 5 — fayl formati “version 3” bilan chalkashmasin; Go SDK; ichki builder olib tashlandi — build Bake orqali. 5.x: `up --wait` paytida loglar, `umask` atributi, rejaga (plan) asoslangan `up`/`start`. Hozirgi versiya — **5.8.1**.
- **BuildKit 0.35**, Dockerfile frontend **1.29** (`# syntax=docker/dockerfile:1` doim oxirgisini oladi).
- **Docker Hardened Images** — minimal, root’siz, doimiy yamaladigan image’lar katalogi (`dhi.io/…`) Apache 2.0 ostida bepul.
- **Docker Desktop 4.101** (2026-noyabr): Docker VMM umumiy foydalanishga chiqdi.
:::

## Mashqlar

Mashqlarda yozgan **Dockerfile** yoki **compose.yaml** bajarilmaydi — sandbox uni tahlil qiladi (`dockerfile.stages`, `dockerfile.get('RUN')`, `dockerfile.user()`; YAML uchun — `config` obyekti, anchor va `<<` merge bilan) va testlar qoidalarni tekshiradi. “Ishga tushirish” tugmasi tahlil natijasini konsolga chiqaradi.

:::: ex oson | Dockerfile’ni tuzatish
Starter’dagi Dockerfile ishlaydi, lekin yomon: `node:latest`, avval hamma kod keyin `npm install`, root, shell shaklidagi `CMD`. Tuzating: `node:26-alpine`, avval faqat `package.json` va `package-lock.json` → `npm ci` → keyin kod, `npm run build`, `USER node`, exec shaklidagi `CMD ["node", "dist/main.js"]`.
::: ans
```dockerfile
FROM node:26-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
```
:::
::::

:::: ex o‘rta | Multi-stage
Bitta bosqichli Dockerfile’ni uch bosqichga ajrating: `build` (`npm ci` kesh bilan, kod, `npm run build`), `prod-deps` (`npm ci --omit=dev`), `runtime` — faqat `COPY --from=` bilan `dist` va `node_modules`, `NODE_ENV=production`, `USER node`, `HEALTHCHECK` va exec shaklidagi `CMD`. Yakuniy bosqichda manba kod (`COPY . .` yoki `COPY src`) bo‘lmasin.
::: ans
```dockerfile
# syntax=docker/dockerfile:1
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
RUN npm run build

FROM node:26-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --ignore-scripts

FROM node:26-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/main.js"]
```
:::
::::

:::: ex o‘rta | Sirlar image’da
Starter’da xususiy npm paketi uchun `ARG NPM_TOKEN` va `.npmrc` yaratish, hamda `ENV DATABASE_URL=postgresql://…parol…` bor. Tuzating: token — `RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci` (build: `docker build --secret id=npmrc,src=$HOME/.npmrc .`), `DATABASE_URL` — image’dan olib tashlang (Compose beradi). Hech bir `ENV`/`ARG` da token, parol yoki URL ichida parol qolmasin.
::: ans
```dockerfile
# syntax=docker/dockerfile:1
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc \
    --mount=type=cache,target=/root/.npm \
    npm ci
COPY . .
RUN npm run build

FROM node:26-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
CMD ["node", "dist/main.js"]
```
`--mount=type=secret` fayli faqat shu `RUN` vaqtida mavjud va hech bir qatlamga yozilmaydi. `docker history --no-trunc` bilan tekshirib ko‘ring.
:::
::::

:::: ex o‘rta | TaskFlow uchun compose.yaml
`compose.yaml` yozing: `db` — `postgres:18-alpine`, parol `${POSTGRES_PASSWORD:?…}`, named volume `pgdata` → `/var/lib/postgresql`, `pg_isready` healthcheck, **port ochilmagan**; `redis` — `redis:8-alpine`, `redis-cli ping` healthcheck; `migrate` — `./api` build, `npx prisma migrate deploy`, `restart: "no"`, `db` sog‘lom bo‘lishini kutadi; `api` — `./api` build, `DATABASE_URL` da host `db`, `REDIS_URL` da host `redis`, migratsiya muvaffaqiyatli tugashini va Redis sog‘lomligini kutadi, `127.0.0.1:3000:3000`.
::: ans
```yaml
services:
  db:
    image: postgres:18-alpine
    environment:
      POSTGRES_DB: taskflow
      POSTGRES_USER: taskflow
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?POSTGRES_PASSWORD kerak}
    volumes:
      - pgdata:/var/lib/postgresql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U taskflow -d taskflow"]
      interval: 5s
      retries: 20

  redis:
    image: redis:8-alpine
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s

  migrate:
    build: ./api
    command: ["npx", "prisma", "migrate", "deploy"]
    restart: "no"
    environment:
      DATABASE_URL: postgresql://taskflow:${POSTGRES_PASSWORD}@db:5432/taskflow
    depends_on:
      db: { condition: service_healthy }

  api:
    build: ./api
    environment:
      DATABASE_URL: postgresql://taskflow:${POSTGRES_PASSWORD}@db:5432/taskflow
      REDIS_URL: redis://redis:6379
    ports:
      - "127.0.0.1:3000:3000"
    depends_on:
      migrate: { condition: service_completed_successfully }
      redis: { condition: service_healthy }

volumes:
  pgdata:
```
:::
::::

:::: ex qiyin | Konteynerni qattiqlashtirish
Starter’dagi `api` va `db` servislarini xavfsiz qiling: `api` — `read_only: true`, `tmpfs` da `/tmp`, `cap_drop: [ALL]`, `security_opt` da `no-new-privileges:true`, `init: true`, `stop_grace_period` kamida 20 s, xotira limiti (`deploy.resources.limits.memory`); `db` faqat `internal: true` bo‘lgan `backend` tarmog‘ida va porti ochilmagan; `api` ikkala tarmoqda (`backend`, `frontend`).
::: ans
```yaml
services:
  db:
    image: postgres:18-alpine
    environment:
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?kerak}
    volumes: [pgdata:/var/lib/postgresql]
    networks: [backend]

  api:
    image: taskflow-api:local
    read_only: true
    tmpfs: [/tmp]
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    init: true
    stop_grace_period: 30s
    deploy:
      resources:
        limits: { memory: 512M, cpus: "1.0" }
    ports: ["127.0.0.1:3000:3000"]
    networks: [backend, frontend]

volumes:
  pgdata:

networks:
  backend: { internal: true }
  frontend:
```
:::
::::

:::: ex o‘rta | Konteynerda ishlamayapti
To‘rt holat: 1) API konteyneri `connect ECONNREFUSED 127.0.0.1:5432`; 2) `docker compose up` dan keyin API bir necha marta qayta ishga tushadi, keyin ishlaydi; 3) Apple Silicon noutbukda qurilgan image server’da `exec format error` beradi; 4) yuklangan rasmlar deploy’dan keyin yo‘qoladi, `EACCES: permission denied, mkdir '/app/uploads'`. Har biriga sabab va tuzatish.
::: ans
1) Konteyner ichida `localhost` — API’ning o‘zi; `DATABASE_URL` da host `db` (servis nomi) bo‘lishi kerak. 2) Baza hali tayyor emas — shartsiz `depends_on`; `db` ga healthcheck va `depends_on: db: condition: service_healthy` (yoki migratsiya orqali `service_completed_successfully`). 3) Image `linux/arm64` uchun qurilgan, server `amd64` — `docker buildx build --platform linux/amd64` (yoki ikkalasi uchun multi-platform), aslida image’larni CI’da qurish. 4) Fayllar konteynerning yoziladigan qatlamida edi (yangi konteyner — bo‘sh) va `USER node` papkaga yoza olmaydi: named volume `uploads:/app/uploads` (Dockerfile’da `RUN mkdir -p /app/uploads && chown node:node /app/uploads`), yaxshisi — obyekt ombori (S3/MinIO), chunki bir nechta API nusxasi bitta diskni bo‘lisha olmaydi.
:::
::::

:::: ex qiyin | Image’ni kichraytirish
`docker images` TaskFlow API image’ini 1,4 GB ko‘rsatadi, CI’da build 6 daqiqa. `docker history` da: `node:26` (Debian), `COPY . .` 380 MB, `RUN npm install` 650 MB, `RUN npm run build`, `RUN rm -rf node_modules/.cache` . Nima qilasiz va har qadam qancha yutuq beradi?
::: ans
1) `.dockerignore` (`node_modules`, `.git`, `dist`, `coverage`) — `COPY . .` 380 MB dan bir necha MB ga; build context tezroq. 2) Bog‘liqliklarni koddan oldin (`COPY package*.json` → `npm ci`) — kod o‘zgarganda kesh ishlaydi: CI build daqiqalardan soniyalarga (11-bobda GHA keshi bilan). 3) Multi-stage: yakuniy bosqichda faqat `dist` + `npm ci --omit=dev` — devDependencies (TypeScript, testlar, ESLint) yo‘qoladi, odatda 50–70% kamayadi. 4) `node:26-alpine` yoki `-slim` (yoki hardened) — asos ~1 GB dan ~50–150 MB ga. 5) `rm -rf` alohida `RUN` da hech narsani kamaytirmaydi — fayl oldingi qatlamda qoladi; tozalash o‘sha `RUN` ichida yoki multi-stage bilan. Natija: ~150–200 MB, build kesh bilan 30–60 soniya.
:::
::::

::: q
1. Image, konteyner, volume va registry farqi.
2. Qatlamlar va build keshi qanday ishlaydi; nega `package*.json` avval ko‘chiriladi?
3. Multi-stage build nima beradi?
4. `CMD` ning exec va shell shakllari farqi; PID 1 muammosi.
5. Nega sirlar `ENV`/`ARG` da bo‘lmasligi kerak va ularning o‘rniga nima?
6. Compose’da `depends_on` shartlari va healthcheck.
7. Konteyner ichida `localhost` nimani anglatadi?
8. Named volume va bind mount farqi; ma’lumot qayerda yashashi kerak?
9. Konteynerni qattiqlashtirishning beshta usuli.
:::

::: src
- [Docker: Dockerfile reference](https://docs.docker.com/reference/dockerfile/)
- [Docker: Building best practices](https://docs.docker.com/build/building/best-practices/)
- [Docker: Build secrets](https://docs.docker.com/build/building/secrets/)
- [Docker Compose: file reference](https://docs.docker.com/reference/compose-file/)
- [Docker Compose: Use Compose Watch](https://docs.docker.com/compose/how-tos/file-watch/)
- [Docker Engine 29 release notes](https://docs.docker.com/engine/release-notes/29/)
- [Docker Compose releases](https://github.com/docker/compose/releases)
- [Docker Hardened Images](https://docs.docker.com/dhi/)
- [Node.js Docker best practices](https://github.com/nodejs/docker-node/blob/main/docs/BestPractices.md)
:::
