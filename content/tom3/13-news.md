---
num: 13
title: Yangiliklar: ma’lumotlar va DevOps ekotizimi 2026-yil dekabr holatida
short: Yangiliklar
en: What changed in data and DevOps, 2025–2026
zone: blue
zonename: Ma’lumotnoma
roadmap: har oy qayta ko‘rib chiqish
time: 2 soat
versions: holat — 2026-yil 3-dekabr
lead: Ma’lumotlar va infratuzilma qatlami frontend’dan sekinroq o‘zgaradi, lekin uning o‘zgarishlari qimmatroq: baza versiyasini yangilash — reja, zaxira va sinov, CI’dagi xavfsizlik siyosati esa bir kunda butun jamoa ishini to‘xtatishi mumkin. So‘nggi 15 oyda PostgreSQL ikki major chiqardi (18 va 19), Prisma Rust dvigatelidan voz kechdi va 6-versiya qo‘llab-quvvatlanishini to‘xtatdi, BullMQ PostgreSQL’da ham ishlay boshladi, Docker Compose 2 dan 5 ga sakradi, nginx sarlavhalar merosi muammosini hal qildi, GitHub Actions esa `pull_request_target` ni ochiq repolarda o‘chirdi. Bu bob o‘zgarishlarni bir joyga yig‘adi, TaskFlow’ga ta’sirini ko‘rsatadi va ularni qanday kuzatish hamda xavfsiz yangilashni beradi.
---

## 15 oylik xronologiya

::: fig 2025-sentabr — 2026-dekabr: ma’lumotlar va DevOps uchun muhim voqealar
<!--dg:data_news_timeline-->
:::

## Joriy versiyalar

| Texnologiya | Holat (2026-12-03) | Eslatma | Bob |
|---|---|---|---|
| PostgreSQL | **19.0** (2026-11-19); 18.7, 17.12 | 14 — 2026-11-12 da EOL; 15 — 2027-11 gacha | 1–5 |
| Prisma ORM | **7.10** | 8 — RC; 6 — 2026-11-19 da EOL; Accelerate (alohida) — 2026-12-01 da yopildi | 6 |
| Drizzle / Kysely / TypeORM | 0.45 / 0.29 / 1.1 | Muqobil ORM va query builder’lar | 6 |
| Redis | **8.12** (2026-11) | AGPLv3 varianti; 8.4 `DELEX`, 8.6 `XADD IDMP`, 8.8 `INCREX` | 7 |
| Valkey | **9.1** (2026-05) | BSD; bulut provayderlarida standart | 7 |
| node-redis / ioredis | 6.4 / 6.1 | BullMQ — ioredis (ixtiyoriy peer) | 7–8 |
| BullMQ / pg-boss | **6.7** / 12.40 | BullMQ 6 — PostgreSQL backend; pg-boss — tranzaksiya adapterlari | 8 |
| Docker Engine / Compose | **29.10** / **5.8** | containerd image store standart; Compose v5 — Bake orqali build | 9 |
| nginx | **1.30.8** stable / 1.31.10 mainline | `add_header_inherit`, upstream keepalive standart; noyabr CVE’lari | 10 |
| Caddy / Traefik | 2.11 / 3.8 | Avtomatik HTTPS | 10 |
| GitHub Actions | checkout v7, setup-node v7, build-push v7 | node24 runtime; `ubuntu-latest` = 26.04 | 11 |
| OpenTelemetry JS | **3.x** (API 1.10) | Node 22.15+, `@opentelemetry/sdk-trace` | 12 |
| Prometheus / Grafana | 3.16 / 13.3 | Native histogram’lar, OTLP qabul | 12 |
| pino / Sentry JS | 10 / 11 | | 12 |

## PostgreSQL 18 va 19

::: new PostgreSQL 18 (2025-sentabr) va 19 (2026-noyabr)
- **18:** asinxron I/O (o‘qish 2–3× gacha tezroq), `uuidv7()`, **virtual** generated ustunlar standart, `RETURNING old.*, new.*`, temporal `PRIMARY KEY/UNIQUE … WITHOUT OVERLAPS`, B-tree skip scan, `EXPLAIN ANALYZE` da `BUFFERS` standart, OAuth autentifikatsiyasi, `md5` parollar eskirgan, `pg_upgrade` statistikani saqlaydi (yangilangandan keyin `ANALYZE` kutmasdan tez ishlaydi).
- **19:** `INSERT … ON CONFLICT DO SELECT`, window funksiyalarda `IGNORE NULLS`, `REPACK (CONCURRENTLY)` (`VACUUM FULL`/`CLUSTER` o‘rniga, bloklamasdan), `EXPLAIN (IO)`, `pg_plan_advice`, `pg_stat_lock`, `WAIT FOR LSN` (replikadan “o‘z yozganini o‘qish”), JIT standart o‘chirilgan, `COPY … FORMAT json`, FK tekshiruvlari tezroq, `casefold()`, `array_sort()`.
- **Docker image’lari** (18+): ma’lumot papkasi `/var/lib/postgresql/18/docker`, volume `/var/lib/postgresql` ga ulanadi — eski `…/data` mount bilan yangi versiya bo‘sh baza bilan ishga tushadi (9-bob).
:::

**TaskFlow’ga ta’siri:** yangi loyiha — PG 19 (yoki 18); identifikatorlar uchun `uuidv7()` (tartiblangan — B-tree uchun qulay, 2-bob); hisob-kitob ustunlari — virtual generated; bronlash/jadval kesishmalari — `WITHOUT OVERLAPS`; “bor bo‘lsa ol, yo‘q bo‘lsa yarat” — `DO SELECT`. Mavjud baza 14 da bo‘lsa — u **qo‘llab-quvvatlanmaydi**, yangilash rejasi zarur (mashqlarda).

## ORM va ma’lumotlarga kirish

- **Prisma 7** (2025-noyabr) — Rust’siz TypeScript client, ESM, `prisma.config.ts`, driver adapterlar; **Prisma 6 — EOL** (2026-11-19): xavfsizlik tuzatishlari yo‘q. **Prisma 8 RC** — kengaytmalar (PostgreSQL/MongoDB alohida), `ops.json` migratsiyalari, partial va ifoda indekslari.
- **Prisma Accelerate** alohida xizmat sifatida 2026-12-01 da yopildi — undan foydalangan loyihalar ulanishlar pulini PgBouncer/Supavisor’ga yoki Prisma Postgres’ga ko‘chiradi.
- **Drizzle** 1.0 sari (relational queries v2), **Kysely 0.29**, **TypeORM 1.x** — loyiha yangi tirilgan va faol.

## Kesh va navbatlar

- **Redis 8.x** — har ~3 oyda minor: 8.2 (2025-08), 8.4 (2025-11: `DELEX`, `SET IFEQ`, `MSETEX`, gibrid qidiruv), 8.6 (2026-02: `XADD IDMP`, LRM eviction, `HOTKEYS`), 8.8 (2026-05: `INCREX`, Array turi, `XNACK`), 8.10 (2026-07), 8.12 (2026-11).
- **Valkey 9.0** (2025-10) va **9.1** (2026-05): kam xotira, baza darajasidagi ACL, TLS sertifikatlarini avtomatik qayta yuklash.
- **BullMQ 6** (2026-iyul): almashtiriladigan backend’lar — **PostgreSQL** ham; `repeat` olib tashlandi (job scheduler’lar); 6.4 — Relay. **pg-boss 12**: `fromPrisma(tx)` bilan biznes tranzaksiyasida vazifa qo‘shish — outbox’siz.

## Konteynerlar, proxy va TLS

- **Docker Engine 29** (2025-11): containerd image store standart, nftables (eksperimental), cgroup v1 eskirgan; **29.10** (2026-11): daemon jobs (eksperimental), API 1.57.
- **Compose v5** (2025-12): 2.40 → 5, Go SDK, build — Bake orqali; 5.8 — hozirgi.
- **nginx 1.30** stable (2026-04): backend’larga HTTP/2, upstream keepalive va HTTP/1.1 standart, `add_header_inherit`, ECH, ochiq versiyada sticky sessiyalar; **1.31**: control API, predicate location’lar, JSON moduli. **nginx ACME moduli** (2025-08) — sertifikatlarni nginx o‘zi oladi.
- **TLS:** Let’s Encrypt OCSP’ni to‘xtatdi (2025-08), 45 kunlik sertifikatlarga o‘tish rejasi (2026-05 — ixtiyoriy profil, 2027-02 — 64 kun, 2028-02 — 45 kun); CA/B Forum: 2029-yilda maksimal 47 kun.

## CI/CD

- **GitHub Actions:** narxlar 39% gacha arzonlashdi (2026-01), YAML anchor’lar (2025-09), `case()` (2026-01), cron `timezone` va `deployment: false` (2026-03), parallel qadamlar (2026-06), **workflow execution protections** GA (2026-09) — ochiq repolarda `pull_request_target` 2026-12-02 dan standart o‘chirilgan; `ubuntu-latest` → Ubuntu 26.04 (2026-10/11).
- **Action’lar:** `checkout@v7` (fork PR’larini `pull_request_target`/`workflow_run` da rad etadi), `setup-node@v7`, Docker action’lari yangi major’larda — hammasi node24’da; eski runner’lar (< 2.327.1) ularni ishga tushira olmaydi.

## Kuzatuv

- **OpenTelemetry JS 3.0** (2026-11): Node 22.15+, trace SDK paketlari birlashtirildi, `api-logs` API ichida, to‘liq ESM; `startNodeSdk()` va declarative config.
- **Grafana 13** (2026-04), **Loki** — Kafka asosida qabul, **Alloy** — Collector YAML’ini qabul qiladi; **Prometheus 3.x** — OTLP qabul, native histogram’lar.
- **Sentry JS 11** (2026-09), **pino 10** (2025-10).

## Xavfsizlik voqealari

| Voqea | Nima bo‘ldi | Saboq | Bob |
|---|---|---|---|
| **RediShell** (CVE-2025-49844, 2025-10) | Redis Lua dvigatelida 13 yillik use-after-free — autentifikatsiyadan o‘tgan foydalanuvchi uchun kod bajarish (CVSS 10) | Redis internetga ochiq bo‘lmasin, parol/ACL, `EVAL` ga ruxsatni cheklash, tez yangilash | 7 |
| **PostgreSQL 2026 CVE’lari** | Yil davomida ~90 ta; noyabr to‘plami (18.7, 17.12, 16.16, 15.20): PL/pgSQL va FDW orqali kod bajarish, `pg_restore`/`pg_dump` arxivlari orqali buyruq bajarish | Minor relizlarni har chorak o‘rnatish; ishonchsiz dump’ni tiklamaslik | 5 |
| **nginx** (2026-10/11) | HTTP/2, HTTP/3, `try_files` + `alias`, `rewrite` bo‘yicha bir qator CVE (1.30.8 / 1.31.9) | `nginx:stable-alpine` image’ini muntazam yangilash | 10 |
| **tj-actions/changed-files** (2025-03) va keyingi “pwn request”lar | Mashhur action’ning tag’lari zararli commit’ga ko‘chirildi — CI loglarida sirlar | Action’larni SHA bilan mahkamlash, minimal `permissions` | 11 |
| **Shai-Hulud** npm qurti (2025-09, 2025-11) | Zararlangan paketlar o‘rnatilganda token’larni o‘g‘irlab, o‘zini tarqatdi | `npm ci --ignore-scripts`, cooldown, CI sirlari minimal (2-tom) | 9, 11 |

## Yangiliklarni qanday kuzatish

| Manba | Nima uchun | Qanchalik tez-tez |
|---|---|---|
| **postgresql.org/about/news** va `pgsql-announce` | Minor/xavfsizlik relizlari (har chorak, oldindan rejalashtirilgan) | Har relizda |
| **postgresql.org/support/versioning** va **endoflife.date** (`/postgresql`, `/redis`, `/nginx`, `/nodejs`) | Qo‘llab-quvvatlash muddatlari | Chorakda |
| GitHub → Watch → **Releases**: `prisma/prisma`, `taskforcesh/bullmq`, `docker/compose`, `nginx/nginx`, `open-telemetry/opentelemetry-js` | Relizlar va o‘zgarishlar birinchi qo‘ldan | Avtomatik |
| **GitHub Changelog** (Actions bo‘limi) | CI xatti-harakatidagi o‘zgarishlar va muddatlar | Haftalik |
| **Dependabot / Renovate** (npm, docker, github-actions ekotizimlari) | Eskirgan image’lar, action’lar va paketlar | Haftalik |
| Postgres Weekly, DB Weekly, SRE Weekly | Umumiy obzor, amaliy maqolalar | Haftalik |

::: rule Ma’lumotlar va infratuzilmani yangilash strategiyasi
1) **PostgreSQL minor** (18.6 → 18.7) — har chorak, xavfsizlik relizlarida 1–2 hafta ichida: faqat image tag’i va qayta ishga tushirish. 2) **PostgreSQL major** — har 1–2 yilda, EOL’dan kamida 6 oy oldin: staging’da `pg_upgrade --check`, zaxiradan tiklash sinovi, kengaytmalar mosligi, ilova testlari yangi versiyada; production’da `pg_upgrade --link` (qisqa to‘xtash) yoki logical replication (deyarli to‘xtashsiz). 3) **ORM major** (Prisma 6 → 7) — alohida branch, migratsiya qo‘llanmasi, generatsiya qilingan SQL’ni solishtirish. 4) **Image’lar** — Dependabot `docker` ekotizimi, digest bilan mahkamlash, CI’da skaner. 5) **CI action’lari** — SHA + Dependabot `cooldown`. 6) Har major — **ADR** va qaytish rejasi.
:::

## Mashqlar

:::: ex oson | PG 18: uuidv7 va virtual ustunlar
`invoices` jadvali: `id uuid` — standart qiymati `uuidv7()`, `net int NOT NULL` (so‘m), `vat` — **virtual** generated ustun `net * 12 / 100`, `gross` — **stored** generated ustun `net + net * 12 / 100`. Keyin ikkita qator qo‘shing: `net` 1000 va 2500.
::: ans
```sql
CREATE TABLE invoices (
  id    uuid PRIMARY KEY DEFAULT uuidv7(),
  net   int  NOT NULL,
  vat   int  GENERATED ALWAYS AS (net * 12 / 100) VIRTUAL,
  gross int  GENERATED ALWAYS AS (net + net * 12 / 100) STORED
);
INSERT INTO invoices (net) VALUES (1000);
INSERT INTO invoices (net) VALUES (2500);
```
Virtual ustun diskda saqlanmaydi — o‘qilganda hisoblanadi (yozish arzon, o‘qish biroz qimmat); stored — yozishda hisoblanib saqlanadi va indekslanadi. `uuidv7` vaqt bo‘yicha o‘sadi — `ORDER BY id` qo‘shilish tartibini beradi.
:::
::::

:::: ex o‘rta | RETURNING old/new bilan audit
Bitta so‘rovda: 1-loyihadagi `done` bo‘lmagan barcha vazifalarni `done` qiling va har o‘zgargan vazifa uchun `task_audit (task_id, old_status, new_status)` ga yozuv qo‘shing (PG 18: `RETURNING old.status, new.status` + CTE).
::: ans
```sql
WITH changed AS (
  UPDATE tasks SET status = 'done'
  WHERE project_id = 1 AND status <> 'done'
  RETURNING id, old.status AS old_status, new.status AS new_status
)
INSERT INTO task_audit (task_id, old_status, new_status)
SELECT id, old_status, new_status FROM changed;
```
PG 18 gacha eski qiymatni olish uchun trigger yoki `UPDATE … FROM (SELECT … FOR UPDATE)` kerak edi.
:::
::::

:::: ex o‘rta | Qo‘llab-quvvatlash muddatlari
`eolReport(stack, today, horizonDays = 180)` — `stack` — `[{ name, version }]`, starter’dagi `EOL` jadvalidan muddatni topib, har biri uchun `{ name, version, eol, daysLeft, status }` qaytarsin: `eol` o‘tgan — `'eol'`, `horizonDays` ichida — `'soon'`, aks holda `'ok'`; jadvalda yo‘q yoki muddati noma’lum (`null`) — `'unknown'` (`daysLeft: null`). Natija `eol` sanasi bo‘yicha o‘sish tartibida, noma’lumlar oxirida.
::: ans
```js
function eolReport(stack, today, horizonDays = 180) {
  const DAY = 86_400_000
  const t = Date.parse(today)
  const rows = stack.map(({ name, version }) => {
    const eol = (EOL[name] || {})[version] ?? null
    if (!eol) return { name, version, eol: null, daysLeft: null, status: 'unknown' }
    const daysLeft = Math.round((Date.parse(eol) - t) / DAY)
    const status = daysLeft < 0 ? 'eol' : daysLeft <= horizonDays ? 'soon' : 'ok'
    return { name, version, eol, daysLeft, status }
  })
  return rows.sort((a, b) => (a.eol === null) - (b.eol === null) || (a.eol || '').localeCompare(b.eol || ''))
}
```
:::
::::

:::: ex o‘rta | Eski compose faylini yangilash
Starter’dagi 2023-yilgi `docker-compose.yml`: `version: "3.8"`, `postgres:16` va volume `/var/lib/postgresql/data`, `redis:latest`, `links`, shartsiz `depends_on`. Yangilang: `version` yo‘q (Compose v5 uni e’tiborsiz qoldiradi va ogohlantiradi); `postgres:18-alpine`, volume — `pgdata:/var/lib/postgresql` (PG 18+ image’lari tuzilishi); `redis:8-alpine` (tag aniq); `links` yo‘q (servis nomi — DNS); `api` — `db: service_healthy` (db’ga `pg_isready` healthcheck) va `redis: service_started`.
::: ans
```yaml
services:
  db:
    image: postgres:18-alpine
    environment:
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?kerak}
    volumes:
      - pgdata:/var/lib/postgresql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      retries: 20

  redis:
    image: redis:8-alpine

  api:
    build: ./api
    environment:
      DATABASE_URL: postgresql://postgres:${POSTGRES_PASSWORD}@db:5432/postgres
      REDIS_URL: redis://redis:6379
    depends_on:
      db: { condition: service_healthy }
      redis: { condition: service_started }

volumes:
  pgdata:
```
**Diqqat:** image tag’ini 16 → 18 ga o‘zgartirish ma’lumotni yangilamaydi — PostgreSQL major’lar orasida ma’lumot papkasi formati mos emas. Avval `pg_dump`/`pg_restore` yoki `pg_upgrade` (alohida konteynerda), keyin yangi volume.
:::
::::

:::: ex o‘rta | PostgreSQL 14 dan chiqish
Mijozning TaskFlow nusxasi PostgreSQL 14 da (2026-11-12 dan EOL), baza 120 GB, kechasi 30 daqiqa to‘xtashga ruxsat bor, `pg_trgm` va `btree_gist` kengaytmalari ishlatiladi. 19 ga o‘tish rejasini tuzing: qaysi usul, qanday tekshiruvlar, ilova tomonida nimalar, qaytish rejasi.
::: ans
**Usul:** 120 GB va 30 daqiqa — `pg_upgrade --link` (hard link, ma’lumot ko‘chirilmaydi, daqiqalar) mos; to‘xtashsiz kerak bo‘lsa — logical replication (14 → 19 obuna, sinxronlangach ilovani almashtirish). **Tayyorgarlik:** 1) zaxira va **tiklash sinovi** (zaxira bor deb emas, tiklandi deb ishonish); 2) staging’da production nusxasida `pg_upgrade --check`, kengaytmalar 19 uchun mavjudligi (`pg_trgm`, `btree_gist` — contrib, bor); 3) ilova testlari 19 da (CI matrix: `postgres:19-alpine`), eskirgan narsalar: `md5` parollar → SCRAM, 19 da JIT o‘chiq (tezlik o‘zgarishini tekshirish), `EXPLAIN` bilan asosiy so‘rovlar rejasi; 4) Prisma/driver versiyalari 19 ni qo‘llab-quvvatlashi. **Kecha:** ilovani to‘xtatish (maintenance sahifa) → oxirgi zaxira → `pg_upgrade --link` → ishga tushirish → `vacuumdb --analyze-in-stages` (18+ statistikani saqlaydi, lekin kengaytma statistikasi uchun foydali) → smoke testlar → ilovani yoqish. **Qaytish:** `--link` dan keyin eski klaster ishga tushirilsa, yangi klaster buziladi — shuning uchun qaytish yo‘li **zaxiradan tiklash** yoki `--link` siz (`--copy`/`--clone`) rejim; buni oldindan tanlang. Keyin: 19.x minor’larni har chorak, keyingi major — 2–3 yildan keyin, EOL’dan oldin.
:::
::::

:::: ex oson | Prisma 6 qoldi
Loyihangiz Prisma 6.19 da, `prisma-client-js` generatori, `.env` dagi `DATABASE_URL` va CommonJS. Prisma 6 — 2026-11-19 dan EOL. Prisma 7 ga o‘tish uchun nimalar o‘zgaradi (6-bob) va qaysi tartibda qilasiz?
::: ans
1) **Node va TypeScript:** Prisma 7 talab qilgan Node (20.19+/22.12+) va TS versiyasi. 2) **ESM:** loyiha yoki hech bo‘lmaganda Prisma client import qilinadigan joy ESM bilan ishlashi; NestJS 12 allaqachon ESM. 3) **Generator:** `prisma-client-js` → `prisma-client` va majburiy `output` (client endi `node_modules` da emas, loyiha ichida); import yo‘llari o‘zgaradi. 4) **`prisma.config.ts`:** schema yo‘li, migratsiyalar, `datasource.url` (`.env` avtomatik yuklanmaydi — `dotenv` yoki `--env-file`). 5) **Driver adapter:** `@prisma/adapter-pg` bilan `new PrismaClient({ adapter })`. 6) **Olib tashlanganlar:** `$use` middleware → client extensions; `migrate dev` endi seed va generate qilmaydi — skriptlarni yangilash. 7) Testlar va CI (`prisma generate` qadami, shadow baza), staging, keyin production. Generatsiya qilingan SQL o‘zgarmaganini `migrate diff` bilan tekshirish.
:::
::::

:::: ex o‘rta | BullMQ’ni PostgreSQL’ga ko‘chiramizmi?
Jamoada taklif: “BullMQ 6 PostgreSQL’da ishlaydi — Redis’dan butunlay voz kechamiz”. TaskFlow’da Redis kesh, rate limit, sessiyalar qora ro‘yxati va BullMQ uchun ishlatiladi; navbatda kuniga ~200 ming vazifa. Qaror uchun qanday savollarni berasiz va qanday tavsiya berasiz?
::: ans
**Savollar:** 1) Redis faqat navbat uchunmi? Yo‘q — kesh, rate limit va qora ro‘yxat ham unga bog‘liq; ularni PostgreSQL’ga ko‘chirish (UNLOGGED jadvallar, advisory qulflar) mumkin, lekin kechikish va yuklama oshadi. Redis baribir qolsa, navbatni ko‘chirishdan foyda kam. 2) Yuklama: kuniga 200 ming ≈ sekundiga ~2–3 (cho‘qqida 20–50) — PG backend’i uchun yetarli, lekin baza allaqachon asosiy yuklamani ko‘taradi; vazifa jadvallari autovacuum va WAL’ga ta’sir qiladi. 3) Kafolatlar: PG backend bizning biznes tranzaksiyamizga qo‘shilmaydi (alohida ulanish) — outbox muammosini hal qilmaydi; buni pg-boss (`fromPrisma(tx)`) qiladi. 4) Eksperimentallik: PG backend 2026-yil o‘rtasida chiqqan, ba’zi imkoniyatlar (masalan, Relay) farq qiladi. 5) Operatsion narx: bitta servis kam (zaxira, monitoring, yangilash). **Tavsiya:** hozir Redis’da qolish; yangi, kichik servis yoki Redis’siz muhit (on-prem mijoz) uchun — PG backend; outbox’ni soddalashtirish kerak bo‘lsa — pg-boss. Qaror — ADR’da, yuklama sinovi (k6) natijalari bilan.
:::
::::

::: q
1. PostgreSQL 18 va 19 dagi uchta eng foydali yangilik TaskFlow uchun qaysilar va nega?
2. PostgreSQL minor va major yangilash farqi; `pg_upgrade` va logical replication qachon?
3. Prisma 6 EOL nimani anglatadi va 7 ga o‘tishning asosiy qadamlari?
4. BullMQ 6 PostgreSQL backend’i va pg-boss tranzaksiya adapterlari qaysi muammolarni hal qiladi?
5. Compose v5 va PostgreSQL 18 Docker image’idagi qaysi o‘zgarishlar mavjud konfiguratsiyalarga ta’sir qiladi?
6. `add_header_inherit` qaysi eski muammoni hal qiladi?
7. Sertifikat muddatlarining qisqarishi operatsion jihatdan nimani talab qiladi?
8. GitHub Actions’dagi xavfsizlik o‘zgarishlari (checkout v7, execution protections) qaysi hujumlarga qarshi?
9. Yangiliklarni kuzatish uchun qaysi manbalar va avtomatika kerak?
:::

::: src
- [PostgreSQL 19 Released](https://www.postgresql.org/about/news/postgresql-19-released-3449/)
- [PostgreSQL: Versioning Policy](https://www.postgresql.org/support/versioning/)
- [PostgreSQL: Security Information](https://www.postgresql.org/support/security/)
- [Prisma: Releases](https://github.com/prisma/prisma/releases)
- [BullMQ changelog](https://docs.bullmq.io/changelog)
- [Docker Engine 29 release notes](https://docs.docker.com/engine/release-notes/29/)
- [nginx CHANGES](https://nginx.org/en/CHANGES)
- [Let’s Encrypt: From 90 to 45 days](https://letsencrypt.org/2025/12/02/from-90-to-45)
- [GitHub Changelog: Actions](https://github.blog/changelog/label/actions/)
- [Redis CVE-2025-49844 (NVD)](https://nvd.nist.gov/vuln/detail/CVE-2025-49844)
- [endoflife.date](https://endoflife.date/)
:::
