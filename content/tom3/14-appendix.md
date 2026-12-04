---
num: 14
title: Ilovalar: lug‘at, cheat sheet’lar va capstone ro‘yxati
short: Ilovalar
en: Appendix
zone: blue
zonename: Ma’lumotnoma
roadmap: doimiy foydalanish uchun
time: ma’lumotnoma
versions: holat — 2026-yil dekabr
lead: Bu bob o‘qish uchun emas, qaytib kelish uchun: ma’lumotlar va DevOps atamalari lug‘ati; SQL, psql, EXPLAIN, Prisma, Redis, Docker, nginx, GitHub Actions va PromQL bo‘yicha qisqa jadvallar; capstone loyihaning ma’lumotlar va infratuzilma qismi uchun tekshiruv ro‘yxati va production’ga chiqishdan oldingi ro‘yxat. Har qatorda batafsil tushuntirilgan bobga havola bor.
---

## A. Atamalar lug‘ati

| Atama | Inglizcha | Ma’nosi | Bob |
|---|---|---|---|
| ACID | Atomicity, Consistency, Isolation, Durability | Tranzaksiyaning to‘rt kafolati | 5 |
| Advisory lock | Advisory lock | Ilova o‘zi ma’no beradigan PostgreSQL qulfi (`pg_advisory_xact_lock`) | 5 |
| Anti-join | Anti-join | “Mos qatori yo‘qlar”: `NOT EXISTS` / `LEFT JOIN … IS NULL` | 3 |
| At-least-once | At-least-once delivery | Xabar kamida bir marta yetkaziladi — takror bo‘lishi mumkin | 8 |
| Backoff | Backoff | Qayta urinishlar orasidagi kutish (exponential + jitter) | 8 |
| B-tree | B-tree | PostgreSQL’ning standart indeksi: tenglik, oraliq, tartib | 4 |
| Build context | Build context | `docker build` ga yuboriladigan papka (`.dockerignore` bilan) | 9 |
| Burn rate | Burn rate | Xato byudjetining sarflanish tezligi | 12 |
| Cache-aside | Cache-aside | Avval kesh, yo‘q bo‘lsa baza va keshga yozish; yozishda `DEL` | 7 |
| Cardinality | Cardinality | Ustundagi noyob qiymatlar soni; metrikada — vaqt qatorlari soni | 4, 12 |
| CTE | Common Table Expression | `WITH` bilan nomlangan so‘rov qismi; `RECURSIVE` — daraxtlar | 3 |
| Covering index | Covering index | `INCLUDE` bilan — so‘rov jadvalga qaytmasdan indeksdan javob oladi | 4 |
| Deadlock | Deadlock | Ikki tranzaksiya bir-birining qulfini kutadi (`40P01`) | 5 |
| DLQ | Dead letter queue | Barcha urinishlari tugagan xabarlar joyi | 8 |
| Drift | Schema drift | Baza sxemasi va migratsiyalar/schema fayli mos emas | 6, 11 |
| Dual write | Dual write | Ikki tizimga alohida yozish — biri muvaffaqiyatsiz bo‘lishi mumkin | 8 |
| Error budget | Error budget | `1 − SLO`: ruxsat etilgan “yomon” so‘rovlar ulushi | 12 |
| Eviction | Eviction | Xotira to‘lganda Redis kalitlarni o‘chirish siyosati | 7 |
| Expand–contract | Expand–contract | Orqaga mos migratsiya: qo‘shish → ko‘chirish → o‘chirish | 6, 11 |
| GIN | Generalized Inverted Index | `jsonb`, massiv, to‘liq matn, trigram uchun indeks | 4 |
| Healthcheck | Healthcheck | Konteyner/servis sog‘lomligini tekshirish buyrug‘i yoki endpoint’i | 9, 12 |
| Histogram | Histogram | Qiymatlarni savatlarga bo‘lib sanash — persentillar uchun | 12 |
| Idempotency | Idempotency | Takroriy bajarish natijani o‘zgartirmaydi | 8 |
| Image / layer | Image / layer | O‘zgarmas konteyner shabloni va uning qatlamlari | 9 |
| Isolation level | Isolation level | `READ COMMITTED`, `REPEATABLE READ`, `SERIALIZABLE` | 5 |
| Keyset pagination | Keyset (cursor) pagination | `WHERE (sort, id) > (…)` — `OFFSET` siz sahifalash | 4 |
| Liveness / readiness | Liveness / readiness | “Tirikmi” (qayta ishga tushirish) / “so‘rov qabul qila oladimi” (trafik) | 12 |
| Lost update | Lost update | Parallel yozishda bir o‘zgarishning yo‘qolishi | 5 |
| Multi-stage build | Multi-stage build | Bir Dockerfile’da bir nechta `FROM`; yakuniyga faqat natija | 9 |
| MVCC | Multi-Version Concurrency Control | Har yozish yangi qator versiyasi; o‘quvchilar yozuvchilarni bloklamaydi | 5 |
| N+1 | N+1 query problem | Ro‘yxat uchun 1 + har element uchun N ta so‘rov | 3, 6 |
| Normalization | Normalization | Takrorlanishni kamaytirish (1NF–3NF) | 2 |
| OIDC (CI) | OpenID Connect | CI’dan bulutga uzoq muddatli kalitsiz kirish | 11 |
| Optimistic locking | Optimistic locking | `version` ustuni bilan to‘qnashuvni yozishda aniqlash | 5 |
| Outbox | Transactional outbox | Hodisa biznes o‘zgarish bilan bitta tranzaksiyada jadvalga, keyin relay | 8 |
| Partial index | Partial index | `WHERE` shartli indeks (`WHERE deleted_at IS NULL`) | 4 |
| Reverse proxy | Reverse proxy | Mijoz va ilova orasidagi server: TLS, statik, marshrutlash | 10 |
| RLS | Row-Level Security | Qator darajasidagi ruxsat siyosatlari (tenant izolyatsiyasi) | 5 |
| SARGable | Search ARGument-able | Indeks ishlata oladigan shart (ustun funksiyaga o‘ralmagan) | 4 |
| Shadow database | Shadow database | Migratsiyalarni solishtirish uchun vaqtinchalik baza (Prisma) | 6, 11 |
| SKIP LOCKED | SKIP LOCKED | Band qatorlarni o‘tkazib olish — navbat ishchilari uchun | 5, 8 |
| SLI / SLO | Service Level Indicator / Objective | O‘lchov va uning maqsadi (99,5% so‘rov < 500 ms) | 12 |
| Span / trace | Span / trace | Treys — so‘rov yo‘li; span — uning bitta qadami | 12 |
| Stampede | Cache stampede | Kesh tugaganda ko‘p so‘rov bir vaqtda bazaga | 7 |
| Stalled job | Stalled job | Worker qulfni yangilamagan vazifa — qayta beriladi | 8 |
| TTL | Time to live | Kalitning yashash vaqti | 7 |
| Upsert | Upsert | `INSERT … ON CONFLICT DO UPDATE/NOTHING/SELECT` | 3 |
| VACUUM | VACUUM | O‘lik qator versiyalarini tozalash; `ANALYZE` — statistika | 4, 5 |
| Volume | Volume | Konteynerdan tashqarida yashaydigan ma’lumot | 9 |
| Window function | Window function | Qatorlarni guruhlamasdan agregatsiya: `OVER (PARTITION BY …)` | 3 |
| WAL | Write-Ahead Log | O‘zgarishlar jurnali: tiklash va replikatsiya asosi | 5 |

## B. Cheat sheet’lar

### SQL (PostgreSQL)

| Vazifa | Sintaksis | Bob |
|---|---|---|
| Filtr, tartib, sahifa | `SELECT … WHERE … ORDER BY created_at DESC, id DESC LIMIT 20` | 1, 4 |
| Guruhlash | `SELECT status, count(*) FROM tasks GROUP BY status HAVING count(*) > 5` | 1 |
| Shartli agregat | `count(*) FILTER (WHERE status = 'done')` | 1, 3 |
| JOIN | `FROM tasks t JOIN projects p ON p.id = t.project_id LEFT JOIN users u ON …` | 1 |
| Upsert | `INSERT … ON CONFLICT (key) DO UPDATE SET v = EXCLUDED.v` / `DO SELECT RETURNING *` (19) | 3 |
| Eski/yangi qiymat | `UPDATE … RETURNING old.status, new.status` (18) | 3, 13 |
| Window | `row_number() OVER (PARTITION BY project_id ORDER BY created_at DESC)` | 3 |
| Rekursiya | `WITH RECURSIVE tree AS (… UNION ALL …) SELECT …` | 3 |
| JSON | `data->>'key'`, `jsonb_build_object(…)`, `jsonb_agg(…)`, `@>` | 2, 3 |
| Navbat ishchisi | `SELECT … FOR UPDATE SKIP LOCKED LIMIT 10` | 5, 8 |
| Tenant konteksti | `SELECT set_config('app.org_id', $1, true)` + RLS siyosati | 5 |

### psql

| Buyruq | Nima |
|---|---|
| `\l`, `\c baza`, `\dn` | Bazalar, ulanish, sxemalar |
| `\dt`, `\d jadval`, `\di`, `\df` | Jadvallar, tuzilish, indekslar, funksiyalar |
| `\x auto`, `\timing on` | Keng natijalar vertikal, vaqtni ko‘rsatish |
| `\e`, `\i fayl.sql` | Tahrirlovchida yozish, fayldan bajarish |
| `\copy tasks TO 'tasks.csv' CSV HEADER` | Klient tomonda eksport |
| `SELECT * FROM pg_stat_activity WHERE state <> 'idle'` | Hozir nima bajarilmoqda |

### EXPLAIN o‘qish

| Belgi | Ma’nosi | Nima qilish |
|---|---|---|
| `Seq Scan` + `rows removed by filter` katta | Butun jadval o‘qilgan | Mos indeks, shartni SARGable qilish |
| `Index Scan` / `Index Only Scan` | Indeks ishlatilgan (Only — jadvalga qaytmagan) | `INCLUDE`, visibility map (`VACUUM`) |
| `Bitmap Heap Scan` | Ko‘p qator, indeks + sahifalar | Odatda normal |
| `Sort` + `external merge` | Saralash diskka tushgan | `ORDER BY` ga mos indeks yoki `work_mem` |
| `Nested Loop` + katta `loops` | Ichki qism ko‘p marta | Join ustunida indeks |
| `rows=` taxmin ≠ haqiqiy | Statistika eskirgan yoki korrelyatsiya | `ANALYZE`, kengaytirilgan statistika |
| `Buffers: shared read` ko‘p | Diskdan o‘qish | Indeks, kesh, `EXPLAIN (ANALYZE, BUFFERS, IO)` |

### Prisma 7

| Buyruq / API | Nima | Bob |
|---|---|---|
| `prisma migrate dev --name x` | Lokal: migratsiya yaratish va qo‘llash | 6 |
| `prisma migrate deploy` | CI/production: qo‘llanmaganlarini qo‘llash | 6, 11 |
| `prisma migrate diff --from-migrations … --to-schema … --exit-code` | Drift tekshiruvi | 11 |
| `prisma generate` | Client’ni `output` ga generatsiya | 6, 9 |
| `findMany({ where, select, orderBy, take, cursor })` | Ro‘yxat, keyset | 6 |
| `$transaction(async tx => …, { isolationLevel })` | Interaktiv tranzaksiya | 6 |
| `$queryRaw` va `TypedSQL` | Xom SQL, tiplangan | 6 |
| `$extends({ query: … })` | Middleware o‘rniga (`$use` yo‘q) | 6 |

### Redis

| Buyruq | Nima | Bob |
|---|---|---|
| `SET k v EX 300 NX` | TTL bilan, faqat yo‘q bo‘lsa | 7 |
| `INCR k` + `EXPIRE k 60 NX` | Hisoblagich / belgilangan oyna | 7 |
| `ZADD`, `ZRANGE … REV WITHSCORES`, `ZREMRANGEBYSCORE` | Reyting, siljuvchi oyna | 7 |
| `DELEX k IFEQ token` (8.4+) | Xavfsiz qulf bo‘shatish | 7 |
| `SCAN 0 MATCH taskflow:* COUNT 100` | `KEYS` o‘rniga | 7 |
| `INFO memory`, `SLOWLOG GET 10`, `--bigkeys` | Diagnostika | 7 |

### Docker va Compose

| Buyruq | Nima | Bob |
|---|---|---|
| `docker build --target runtime -t api:dev .` | Bosqich bo‘yicha build | 9 |
| `docker history --no-trunc image` | Qatlamlar (sir qolmaganini tekshirish) | 9 |
| `docker compose up -d --watch` / `down` / `down -v` | Ko‘tarish (dev sinxron) / o‘chirish / volume’lar bilan | 9 |
| `docker compose logs -f api`, `ps`, `exec db psql -U taskflow` | Loglar, holat, konteyner ichida | 9 |
| `docker compose run --rm migrate` | Bir martalik servis | 9, 11 |
| `docker compose config` | Interpolyatsiyadan keyingi yakuniy fayl | 9 |
| `docker system df`, `docker image prune` | Disk joyi | 9 |

### nginx

| Direktiva | Nima | Bob |
|---|---|---|
| `try_files $uri $uri/ /index.html;` | SPA marshrutlari | 10 |
| `proxy_pass http://upstream;` (yo‘lsiz) | URI o‘zgarmaydi | 10 |
| `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` | Mijoz IP’si | 10 |
| `add_header … always;` + `add_header_inherit merge;` (1.29.3+) | Xavfsizlik header’lari merosi | 10 |
| `limit_req_zone` / `limit_req zone=… burst=… nodelay;` | Chekkada rate limit | 10 |
| `nginx -t && nginx -s reload` | Tekshirish va uzilishsiz yuklash | 10 |

### GitHub Actions

| Kalit | Nima | Bob |
|---|---|---|
| `permissions: { contents: read }` | Minimal token huquqlari | 11 |
| `concurrency: { group, cancel-in-progress }` | Takroriy ishga tushishlarni boshqarish | 11 |
| `services:` | Job yonida PostgreSQL/Redis | 11 |
| `uses: owner/action@<40 belgili SHA> # vX.Y.Z` | Mahkamlangan action | 11 |
| `env: { TITLE: ${{ github.event.pull_request.title }} }` | Ishonchsiz kirish — faqat env orqali | 11 |
| `environment: { name: production, url }` | Himoyalangan deploy muhiti | 11 |

### PromQL

| So‘rov | Nima | Bob |
|---|---|---|
| `sum(rate(http_requests_total[5m]))` | Sekundiga so‘rovlar | 12 |
| `sum(rate(http_requests_total{status_class="5xx"}[5m])) / sum(rate(http_requests_total[5m]))` | Xatolar ulushi | 12 |
| `histogram_quantile(0.95, sum by (le, route) (rate(http_request_duration_seconds_bucket[5m])))` | p95 kechikish | 12 |
| `max(bullmq_queue_oldest_waiting_seconds) by (queue)` | Navbat yoshi | 8, 12 |
| `increase(x_total[1h])` | Soatdagi o‘sish | 12 |

## C. Capstone: ma’lumotlar va infratuzilma tekshiruv ro‘yxati

| Talab | Bob | ✓ |
|---|---|---|
| Sxema: `uuidv7` yoki identity kalitlar, `NOT NULL`, `CHECK`, `UNIQUE`, FK `ON DELETE` qarori, `timestamptz` | 2 | ☐ |
| Tenant izolyatsiyasi: har jadvalda `org_id`, tarkibiy FK’lar, RLS siyosatlari (`FORCE`) | 2, 5 | ☐ |
| Indekslar asosiy so‘rovlar uchun `EXPLAIN (ANALYZE, BUFFERS)` bilan tekshirilgan; keyset pagination | 4 | ☐ |
| Parallel yozish: optimistic locking (`version`) yoki `FOR UPDATE`; idempotent upsert’lar | 5 | ☐ |
| Prisma 7: `prisma.config.ts`, driver adapter, repository qatlami, migratsiyalar repoda | 6 | ☐ |
| Migratsiyalar orqaga mos (expand–contract), CI’da drift tekshiruvi | 6, 11 | ☐ |
| Redis: kalit nomlari va TTL’lar, cache-aside + invalidatsiya, rate limit, qulflar `DELEX` bilan | 7 | ☐ |
| Navbatlar: idempotent handler’lar, backoff + jitter, `UnrecoverableError`, DLQ kuzatuvi, outbox | 8 | ☐ |
| Docker: multi-stage, `USER node`, exec `CMD`, `HEALTHCHECK`, `.dockerignore`, sirlarsiz image | 9 | ☐ |
| Compose: healthcheck + `depends_on` shartlari, migratsiya servisi, ichki tarmoq, volume’lar | 9 | ☐ |
| nginx/Caddy: HTTPS (avtomatik yangilash), SPA, `/api` proxy, xavfsizlik header’lari, chekkada limit | 10 | ☐ |
| CI: lint, typecheck, testlar haqiqiy PostgreSQL/Redis bilan, build, action’lar SHA bilan, minimal huquqlar | 11 | ☐ |
| CD: SHA tag’li image’lar, migratsiya → deploy → health check, orqaga qaytish (`workflow_dispatch`) | 11 | ☐ |
| Kuzatuv: JSON loglar (redaksiya), RED metrikalari, treyslar, Sentry, liveness/readiness | 12 | ☐ |
| Alertlar: xatolar, kechikish (SLO), navbat yoshi, disk, sertifikat; har biriga runbook | 12 | ☐ |
| Zaxira: kunlik `pg_dump` (yoki WAL arxivi), boshqa joyda saqlash, **oylik tiklash sinovi** | 5, 12 | ☐ |

## D. Production’ga chiqishdan oldin

| # | Tekshiruv |
|---|---|
| 1 | `.env` faqat serverda, `chmod 600`; sirlar repoda, image’da va loglarda yo‘q |
| 2 | Faqat 80/443 ochiq; baza, Redis, `/metrics` — ichki tarmoqda |
| 3 | Zaxira avtomatik va **tiklab ko‘rilgan**; RPO/RTO yozib qo‘yilgan |
| 4 | Deploy va orqaga qaytish bir marta staging’da sinab ko‘rilgan |
| 5 | Tashqi uptime tekshiruvi va kamida bitta “page” alert telefonga keladi |
| 6 | Runbook’lar: “baza to‘ldi”, “navbat tiqildi”, “sertifikat muddati”, “orqaga qaytish” |
| 7 | Image’lar, PostgreSQL minor, nginx — yangilash jadvali (Dependabot + chorak) |

## E. Keyingi tom

| Tom | Mavzular | Bu tomdan nimaga tayanadi |
|---|---|---|
| **4-tom — AI Engineering** | LLM API’lar, prompt engineering, tool calling, RAG, embedding’lar va **pgvector**, agentlar va MCP serverlar, AI xavfsizligi (prompt injection), baholash, xarajat va kuzatuv | PostgreSQL va indekslar (1–4-boblar → vektor indekslari), navbatlar (8 → uzoq AI vazifalari), Redis (7 → kesh va limitlar), kuzatuv (12 → token, kechikish va narx metrikalari), CI/CD (11 → baholash pipeline’lari) |

::: src
- [PostgreSQL 19 hujjatlari](https://www.postgresql.org/docs/19/)
- [Use The Index, Luke](https://use-the-index-luke.com/)
- [Prisma hujjatlari](https://www.prisma.io/docs)
- [Redis commands](https://redis.io/docs/latest/commands/)
- [Docker hujjatlari](https://docs.docker.com/)
- [nginx hujjatlari](https://nginx.org/en/docs/)
- [GitHub Actions hujjatlari](https://docs.github.com/actions)
- [Prometheus: Querying basics](https://prometheus.io/docs/prometheus/latest/querying/basics/)
- [Google SRE kitoblari](https://sre.google/books/)
:::
