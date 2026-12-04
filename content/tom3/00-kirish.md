---
num: 0
title: 3-tom haqida: ma’lumotlar va infratuzilma
short: Kirish
en: How this volume works
zone: blue
zonename: Kirish
roadmap: 9–11-haftalar · capstone
time: 30 daqiqa
versions: PostgreSQL 19 · Prisma 7 · Redis 8 / Valkey 9 · Docker · GitHub Actions
lead: 2-tomda TaskFlow API’si ma’lumotlarni xotiradagi repository’da saqladi — server qayta ishga tushsa, hammasi yo‘qolardi. Bu tomda ma’lumot doimiy bo‘ladi va ilova haqiqiy serverga chiqadi: PostgreSQL’da sxema loyihalash, SQL, indekslar va tranzaksiyalar, Prisma bilan ishlash, Redis’da kesh va navbatlar, keyin Docker, Nginx, CI/CD va kuzatuv. SQL mashqlari shu yerning o‘zida — brauzerda ishlaydigan haqiqiy PostgreSQL 19 da tekshiriladi.
---

## Bu tom nimani beradi

Roadmapning **3-bosqichi (9–11-haftalar)** — PostgreSQL, Prisma, Redis, Docker va CI/CD — shu tomda. Tomning ikkinchi yarmi capstone (26–32-haftalar) uchun infratuzilma poydevori: ilovani konteynerga solish, reverse proxy ortiga qo‘yish, avtomatik test va deploy, production’da nima bo‘layotganini ko‘rish.

Tom oxirida quyidagilarni qila olishingiz kerak:

- Domenni jadvallar, kalitlar va cheklovlarga aylantirish; qaysi qoida bazada, qaysi biri kodda turishini asoslash.
- SQL’da yozish va o‘qish: `JOIN`, agregatlar, `CTE`, window funksiyalar, `UPSERT`, JSONB va matn qidiruvi.
- `EXPLAIN ANALYZE` ni o‘qish, to‘g‘ri indeks tanlash, N+1 va sekin so‘rovlarni topish.
- Tranzaksiyalar, izolyatsiya darajalari, qulflar va optimistic locking bilan poyga holatlarini (race condition) yopish.
- Prisma 7 bilan sxema, migratsiya va tipli so‘rovlar; migratsiyani to‘xtovsiz (zero-downtime) o‘tkazish.
- Redis’ni kesh, rate limit, sessiya va taqsimlangan qulf uchun; navbatlar bilan og‘ir ishni so‘rovdan ajratish.
- Node.js ilovasi uchun kichik va xavfsiz Docker image, Compose bilan butun stek, Nginx reverse proxy.
- GitHub Actions’da test → image → deploy zanjiri; log, metrika va trace’lar bilan kuzatuv.

## Loyiha: TaskFlow ma’lumotlar bazasi

2-tomdagi TaskFlow API o‘zgarmaydi — controller’lar, servislar, auth va ruxsatlar joyida qoladi. Almashadigan narsa — **repository qatlami**: `MemoryTasksRepository` o‘rniga PostgreSQL bilan ishlaydigan implementatsiya keladi. 2-tomda arxitektura aynan shunga tayyorlangan edi.

| Jadval | Asosiy ustunlar | Qaysi bobda chuqurlashadi |
|---|---|---|
| `organizations` | `id`, `name`, `slug` | 2 — kalitlar va cheklovlar |
| `users` | `id`, `email`, `name`, `password_hash` | 2 — noyoblik (katta-kichik harfsiz email) |
| `memberships` | `org_id`, `user_id`, `role` | 2 — ko‘pga-ko‘p bog‘lanish, 5 — RLS |
| `projects` | `id`, `org_id`, `name`, `archived_at` | 2 — tenant ustuni, 4 — indekslar |
| `tasks` | `id`, `project_id`, `title`, `status`, `priority`, `assignee_id`, `due_date`, `version` | 1–5 — deyarli hamma narsa shu jadvalda |
| `comments` | `id`, `task_id`, `author_id`, `body` | 3 — agregatlar, matn qidiruvi |
| `labels`, `task_labels` | `id`, `org_id`, `name` · `task_id`, `label_id` | 3 — ko‘pga-ko‘p so‘rovlar |
| `outbox`, `jobs` | hodisalar va fon vazifalari | 5, 8 — tranzaksion outbox va navbat |

Ikkinchi, haqiqiy misol — **shu qo‘llanma ilovasining o‘zi**. Uning backend’i (`api/`) NestJS 12 + PostgreSQL’da ishlaydi: foydalanuvchilar, refresh token’lar, progress va reyting jadvallari, Drizzle migratsiyalari, Docker Compose, Nginx va GitHub Actions. DevOps boblarida (9–12) har mavzu shu repodan olingan konfiguratsiya bilan ko‘rsatiladi — “o‘quv misoli” emas, haqiqatan ishlab turgan tizim.

## Har mavzu bitta shablon bo‘yicha

1–2-tomlardagi shablon saqlangan: **vazifasi**, **qachon va qayerda**, **qanday ishlaydi** (diagramma bilan), **API kartalari**, **kamroq kerak bo‘ladi**, **muqobillar**, **tipik xatolar**, **xavfsizlik**, **yangi**, **mashqlar** va **manbalar**. Bu tomda API kartasi ko‘pincha SQL buyrug‘i yoki konfiguratsiya direktivasi bo‘ladi: sintaksisi, nima qaytaradi, misol va natijasi, qachon kerak va qachon emas, tipik xato.

::: api INSERT INTO jadval (ustunlar) VALUES (…) RETURNING … ¦ PostgreSQL
Jadvalga bir yoki bir nechta qator qo‘shadi. `RETURNING` qo‘shilgan qatorlarni (baza bergan `id`, standart qiymatlar bilan) shu so‘rovning o‘zida qaytaradi — alohida `SELECT` kerak emas.

**Qaytaradi:** `RETURNING` bo‘lmasa — faqat qo‘shilgan qatorlar soni (`INSERT 0 2`); bo‘lsa — ko‘rsatilgan ustunlar bilan qatorlar.

```sql
INSERT INTO tasks (project_id, title, priority)
VALUES (1, 'Hisobot', 1), (1, 'Testlar', 3)
RETURNING id, title, status;
-- id | title    | status
--  7 | Hisobot  | todo      ← status — standart qiymat (DEFAULT 'todo')
--  8 | Testlar  | todo
```

**Qachon:** deyarli har “yaratish” endpoint’ida — API javobiga yangi resursni qaytarish uchun. **Qachon emas:** millionlab qatorni yuklashda — `COPY` tezroq.

**Tipik xato:** ustunlar ro‘yxatini yozmaslik (`INSERT INTO tasks VALUES (…)`) — jadvalga ustun qo‘shilgan kuni so‘rov buziladi yoki qiymatlar boshqa ustunlarga tushadi.
:::

## Mashqlar bu tomda qanday ishlaydi

Bu tomning eng katta yangiligi: **SQL mashqlari brauzerdagi haqiqiy PostgreSQL 19 da bajariladi.** Bu — [PGlite](https://pglite.dev/): PostgreSQL’ning WebAssembly’ga kompilyatsiya qilingan to‘liq nusxasi. Birinchi SQL mashqini ochganingizda u bir marta yuklanadi (~5 MB), keyin har so‘rov millisekundlarda bajariladi.

- **SQL mashqlari.** Har mashqda tayyor jadvallar va ma’lumotlar bor (“Tayyor jadvallar” bo‘limida ko‘rinadi). Siz so‘rov yozasiz → baza har safar toza holatdan qayta yaratiladi → buyruqlaringiz psql’dagi kabi bittalab bajariladi → natija jadval ko‘rinishida chiqadi → testlar natijani va bazaning yakuniy holatini tekshiradi. Xato bo‘lsa — PostgreSQL’ning asl xabari, qator raqami va o‘zbekcha izoh.
- **Nima ishlaydi:** jadvallar va cheklovlar, `JOIN`, CTE, window funksiyalar, JSONB, indekslar va `EXPLAIN ANALYZE`, tranzaksiyalar (`BEGIN`/`COMMIT`/`ROLLBACK`, `SAVEPOINT`), PL/pgSQL funksiyalar va trigger’lar, rollar va Row-Level Security, `uuidv7()`.
- **Nima ishlamaydi:** baza **bitta ulanish** bilan ishlaydi — ikki parallel sessiya kerak bo‘lgan holatlar (qulf kutish, deadlock, izolyatsiya anomaliyalari) “natijani toping” yoki nazariy mashq ko‘rinishida beriladi. Tezlik raqamlari serverdagidan farq qiladi: `EXPLAIN` da **reja shakli** muhim, millisekundlar emas.
- **JavaScript + baza mashqlari.** Repository yoki servis yozadigan mashqlarda sandbox’da `db` obyekti bor — node-postgres (`pg`) ga o‘xshash: `await db.query('SELECT … WHERE id = $1', [id])` → `{ rows, rowCount, fields }`; xatoda `err.code` (masalan, `23505` — noyoblik buzildi) va `err.constraint`.
- **Redis, navbat, Docker, Nginx, CI** brauzerda haqiqiy holda ishlamaydi. Redis mashqlari uchun sandbox’da o‘quv `redis` klienti (asosiy buyruqlar, TTL, soxta soat bilan), qolganlari — konfiguratsiyani o‘qish, xatoni topish va “natijani toping” turida.

::: tip Maslahat
Sandbox — g‘oyani tez sinash uchun. Shu bilan birga kompyuteringizda haqiqiy PostgreSQL ham bo‘lsin: `docker run --name pg -e POSTGRES_PASSWORD=dev -p 127.0.0.1:5432:5432 -d postgres:19` va `psql` yoki DBeaver bilan ulaning. Ko‘p narsani — ayniqsa ikki sessiyali qulflarni — faqat ikki terminal oynasida ko‘rasiz.
:::

## Ish muhiti

| Vosita | Versiya | Nima uchun |
|---|---|---|
| PostgreSQL | 19 (2026-noyabr) yoki 18 | Asosiy baza; yangi loyiha — 19, mavjudlari 18/17 da ham to‘liq qo‘llab-quvvatlanadi |
| `psql` | bazaga mos versiya | Terminal klienti: `\d`, `\x`, `\timing`, `EXPLAIN` |
| GUI klient | DBeaver, pgAdmin 4, DataGrip yoki TablePlus | Sxemani ko‘rish, so‘rovlar, ma’lumot tahriri |
| Docker Engine + Compose | 29.10 / Compose 5.8 | Bazani, Redis’ni va butun stekni lokal ko‘tarish |
| Node.js | 26 LTS | 2-tomdagi kabi |
| Prisma ORM | 7.x (8 — RC) | ORM va migratsiyalar (6-bob) |
| Redis yoki Valkey | 8.x / 9.x | Kesh, rate limit, navbatlar (7–8-boblar) |

::: warn Diqqat
**Production bazasini hech qachon `docker run` bilan qo‘lda yuritmang.** Zaxira nusxa, yangilash, monitoring va disk — bularning hammasi kerak. Boshlash uchun eng soddasi — boshqariladigan PostgreSQL (bulut provayderlari), o‘z serveringizda esa — 9-bobdagi Compose sozlamasi va zaxira skripti bilan.
:::

## Bob va hafta xaritasi

| Bob | Roadmap haftasi | Capstone’dagi o‘rni |
|---|---|---|
| 1 · SQL asoslari | 9-hafta | so‘rovlar, agregatlar, `JOIN` |
| 2 · Sxema dizayni | 9-hafta | TaskFlow sxemasi, cheklovlar, kalitlar |
| 3 · Murakkab so‘rovlar | 9–10-haftalar | hisobotlar, reyting, qidiruv |
| 4 · Indekslar | 10-hafta | tez ro‘yxatlar va filtrlar |
| 5 · Tranzaksiyalar | 10-hafta | optimistic locking, outbox, RLS |
| 6 · Prisma | 10-hafta | repository qatlami, migratsiyalar |
| 7 · Redis va kesh | 11-hafta | kesh, rate limit, sessiyalar |
| 8 · Navbatlar | 11-hafta | email, eksport, webhook’lar |
| 9–10 · Docker va Nginx | 11- va 29-haftalar | konteyner, reverse proxy, TLS |
| 11 · CI/CD | 30-hafta | test → image → deploy |
| 12 · Kuzatuv | 31-hafta | log, metrika, trace, alert |

::: note Eslatma
Bu tom yozilish jarayonida: tayyor boblar sidebar’da ochiq, qolganlari “yozilmoqda” belgisi bilan ko‘rinadi. Har bob tayyor bo‘lishi bilan shu yerga qo‘shiladi.
:::

::: src
- [PostgreSQL 19 Released (2026-11-19)](https://www.postgresql.org/about/news/postgresql-19-released-3449/)
- [PostgreSQL: Documentation](https://www.postgresql.org/docs/current/)
- [PGlite — PostgreSQL in WebAssembly](https://pglite.dev/)
- [Prisma ORM: Release status](https://www.prisma.io/docs/prisma-orm/release-status)
- [Docker: Get started](https://docs.docker.com/get-started/)
:::
