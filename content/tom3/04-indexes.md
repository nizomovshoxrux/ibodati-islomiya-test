---
num: 4
title: Indekslar va EXPLAIN: so‘rovni tezlashtirish
short: Indekslar
en: Indexes, query plans and finding slow queries
zone: amber
zonename: Ma’lumotlar
roadmap: 10-hafta
time: 10–12 soat
versions: PostgreSQL 19 · EXPLAIN · pg_stat_statements · pg_trgm
lead: Sekin API’ning sababi ko‘pincha kodda emas — bitta so‘rovda: 50 000 qatorli jadvalni har safar boshidan oxirigacha o‘qish, yoki ORM yashirincha yuborgan 200 ta mayda so‘rov. Bu bob ikki ko‘nikmani beradi: PostgreSQL so‘rovni **qanday bajarishini** `EXPLAIN` orqali o‘qish va unga to‘g‘ri **indeks** berish — B-tree, tarkibiy, partial, ifoda, covering, GIN, GiST, BRIN. So‘ng — planner nega indeksni “e’tiborsiz qoldiradi”, N+1 ni qanday topish va production’da sekin so‘rovlarni qanday kuzatish. Mashqlardagi rejalar brauzerdagi haqiqiy PostgreSQL 19 planneri tomonidan quriladi.
---

## Indeks nima

**Vazifasi.** Jadval (**heap**) — qatorlar tartibsiz yozilgan sahifalar (har biri 8 KB). Indeks bo‘lmasa, `WHERE assignee_id = 42` uchun baza **hamma** sahifani o‘qiydi (*Seq Scan*). Indeks — alohida tuzilma: kalit qiymatlari **tartiblangan** holda va har biri yonida qatorning manzili (`ctid`). Kitob oxiridagi atamalar ko‘rsatkichi kabi: “indeks — 214-bet”.

::: fig B-tree indeks: ildizdan bargga, bargdan jadval sahifasiga
<!--dg:btree_lookup-->
:::

Indeks bepul emas:

| Foyda | Narx |
|---|---|
| Kam qator qaytaradigan filtrlar va join’lar tezlashadi | Har `INSERT/UPDATE/DELETE` hamma indekslarni yangilaydi — yozish sekinlashadi |
| `ORDER BY … LIMIT` saralashsiz | Disk va xotira (indeks ham keshda joy egallaydi) |
| Noyoblik kafolati (`UNIQUE`) | Indekslangan ustun o‘zgarsa “HOT update” bo‘lmaydi — jadval tezroq shishadi |

Qoida: **indeks — aniq so‘rov uchun.** “Har ustunga indeks” — yozishni sekinlashtiradi va baribir murakkab so‘rovlarga yordam bermaydi.

## `EXPLAIN`: baza qanday bajaradi

::: api EXPLAIN [(ANALYZE, BUFFERS, FORMAT …)] so‘rov ¦ PostgreSQL
`EXPLAIN` — planner tanlagan **rejani** ko‘rsatadi (so‘rov bajarilmaydi): tugunlar daraxti, har birida taxminiy narx va qatorlar soni. `ANALYZE` — so‘rovni **haqiqatan bajaradi** va haqiqiy vaqt va qatorlarni qo‘shadi; PG 18+ da `ANALYZE` bilan `BUFFERS` standart (sahifalar: keshdan `hit`, diskdan `read`).

```text
EXPLAIN ANALYZE SELECT id, title FROM tasks WHERE project_id = 7 AND status = 'todo' ORDER BY due_date LIMIT 20;

Limit  (cost=0.29..45.10 rows=20 width=27) (actual time=0.031..0.088 rows=20.00 loops=1)
  Buffers: shared hit=23
  ->  Index Scan using tasks_project_status_due_idx on tasks  (cost=0.29..112.4 rows=50 width=27) (actual … rows=20.00 loops=1)
        Index Cond: ((project_id = 7) AND (status = 'todo'))
Planning Time: 0.140 ms
Execution Time: 0.112 ms
```

| Maydon | Ma’nosi |
|---|---|
| `cost=0.29..45.10` | Taxminiy narx: birinchi qatorgacha .. hammasigacha (shartli birliklar, 1 = bitta sahifani ketma-ket o‘qish) |
| `rows=20` | Planner **taxmini**; `actual … rows=` — haqiqatda |
| `loops=1` | Tugun necha marta bajarildi (nested loop ichida — ko‘p); haqiqiy jami = `rows × loops` |
| `Buffers: shared hit/read` | Keshdan / diskdan o‘qilgan sahifalar — vaqtdan ko‘ra barqarorroq o‘lchov |

**Qachon:** har sekin so‘rovda — taxmin qilmasdan avval reja. **Qanday o‘qish:** daraxt **ichidan tashqariga** bajariladi; eng ko‘p vaqt va buffer olgan tugunni toping; `rows` taxmini haqiqatdan 10×+ farq qilsa — statistika eskirgan yoki ustunlar korrelyatsiyasi (pastda).

**Tipik xato:** production’da `EXPLAIN ANALYZE DELETE …` — so‘rov **haqiqatan bajariladi**. O‘zgartiruvchi so‘rovlarni `BEGIN; EXPLAIN ANALYZE …; ROLLBACK;` ichida tekshiring.
:::

Ko‘p uchraydigan tugunlar:

| Tugun | Nima qiladi | Qachon yaxshi |
|---|---|---|
| **Seq Scan** | Butun jadvalni o‘qiydi | Kichik jadval yoki qatorlarning katta qismi kerak |
| **Index Scan** | Indeksdan manzil → jadvaldan qator | Kam qator, yoki indeks tartibi `ORDER BY` ga mos |
| **Index Only Scan** | Faqat indeksning o‘zidan (jadvalga bormaydi) | Kerakli hamma ustun indeksda va sahifalar “all-visible” |
| **Bitmap Index/Heap Scan** | Avval mos sahifalar xaritasi, keyin sahifalarni tartib bilan o‘qish | O‘rtacha selektivlik, bir nechta indeksni `AND/OR` bilan birlashtirish |
| **Nested Loop** | Tashqi har qator uchun ichkini qidirish | Tashqi tomon kichik va ichkida indeks bor |
| **Hash Join** | Kichik tomondan xesh jadval, kattasini o‘tish | Katta, saralanmagan to‘plamlar |
| **Merge Join** | Ikkala tomon tartiblangan bo‘lsa birlashtirish | Ikkalasi indeks tartibida |
| **Sort** · **Limit** · **Aggregate** | Saralash · kesish · agregat | `Sort` katta bo‘lsa — indeks bilan yo‘qotish mumkin |

## B-tree: standart indeks

::: api CREATE INDEX [CONCURRENTLY] nom ON jadval [USING usul] (ustunlar) [INCLUDE (…)] [WHERE …] ¦ PostgreSQL
Indeks yaratadi; standart usul — **B-tree**: `=`, `<`, `>`, `BETWEEN`, `IN`, `IS NULL`, `ORDER BY` va prefiksli `LIKE 'abc%'` (C collation yoki `text_pattern_ops` bilan) uchun.

```sql
CREATE INDEX tasks_assignee_idx ON tasks (assignee_id);                    -- FK ustuni
CREATE INDEX tasks_project_status_due_idx ON tasks (project_id, status, due_date);
CREATE INDEX CONCURRENTLY tasks_created_idx ON tasks (created_at);         -- production’da
```

**Qachon:** `WHERE`, `JOIN … ON`, `ORDER BY … LIMIT` da tez-tez ishlatiladigan va **selektiv** (natija — jadvalning kichik qismi) ustunlar. **Qachon emas:** kichik jadvallar (bir necha ming qator — seq scan tezroq), qiymatlari kam xil ustunlar yolg‘iz o‘zi (`status` 3 xil qiymat — butun jadvalning uchdan biri).

**Tipik xato:** indeks nomini bermaslik — avtomatik nom (`tasks_project_id_status_due_date_idx`) uzun va migratsiyalarda noqulay; o‘zingiz qisqa, mazmunli nom bering.
:::

### Tarkibiy indeks: ustunlar tartibi

`(project_id, status, due_date)` indeksi — avval `project_id`, uning ichida `status`, uning ichida `due_date` bo‘yicha tartiblangan ro‘yxat. Telefon kitobi kabi: familiya → ism. Shundan qoidalar:

::: fig Tarkibiy indeks (project_id, status, due_date): qaysi so‘rovga yordam beradi
<!--dg:composite_index-->
:::

1. **Chapdan boshlab** ishlatiladi: `WHERE project_id = 7` ✓, `WHERE project_id = 7 AND status = 'todo'` ✓, `WHERE status = 'todo'` — odatda ✗ (PG 18+ da birinchi ustunning qiymatlari kam bo‘lsa, **skip scan** bilan qisman ✓).
2. **Tenglik ustunlari avval, oraliq va saralash — keyin**: `project_id = ? AND status = ? ORDER BY due_date` — indeks tartibi aynan `ORDER BY` ga mos, `Sort` tuguni yo‘qoladi, `LIMIT 20` indeksdan 20 qator o‘qib to‘xtaydi.
3. Oraliqdan (`due_date > …`) keyingi ustunlar faqat filtr sifatida ishlaydi, tartib uchun emas.
4. `(a, b)` indeksi `(a)` indeksini **ortiqcha qiladi** — ikkalasini saqlamang.

## Index Only Scan va `INCLUDE`

So‘rovga kerakli **hamma** ustun indeksda bo‘lsa, baza jadvalga umuman bormaydi — eng tez o‘qish. `INCLUDE` — qidiruvda ishtirok etmaydigan, faqat “olib ketish” uchun ustunlar (B-tree tartibiga ta’sir qilmaydi, noyoblikda hisobga olinmaydi):

```sql
CREATE INDEX tasks_project_cover ON tasks (project_id) INCLUDE (id, title);
SELECT id, title FROM tasks WHERE project_id = 7;      -- Index Only Scan
```

Shart: sahifalar **visibility map** da “hamma qator ko‘rinadi” deb belgilangan bo‘lishi kerak (buni `VACUUM` qiladi, 5-bob). Tez-tez yangilanadigan jadvalda `Heap Fetches` ko‘p bo‘ladi — reja “Index Only” bo‘lsa ham jadvalga boradi.

## Partial va ifoda indekslari

::: api CREATE INDEX … WHERE shart · CREATE INDEX … ON jadval (ifoda) ¦ PostgreSQL
**Partial** indeks faqat shartga mos qatorlarni saqlaydi — kichikroq, tezroq yangilanadi. **Ifoda** indeksi ustunning o‘zi emas, ifoda natijasini indekslaydi.

```sql
-- Ochiq vazifalar — jadvalning 30%; “mening ochiq vazifalarim” ro‘yxati uchun
CREATE INDEX tasks_open_assignee ON tasks (assignee_id, due_date) WHERE status <> 'done';
-- Registrsiz email qidiruvi
CREATE INDEX users_email_lower ON users (lower(email));
```

**Qachon:** so‘rovlar doim bir xil filtr bilan keladi (faol, o‘chirilmagan, navbatdagi `pending`); ustun funksiya ichida solishtiriladi. **Shart:** so‘rovdagi ifoda indeksdagisi bilan **aynan bir xil** bo‘lishi kerak — `WHERE lower(email) = $1` ✓, `WHERE email ILIKE $1` ✗; partial indeks uchun so‘rov sharti indeks shartini mantiqan qamrab olishi kerak (`status <> 'done'` → `status = 'todo'` ✓).

**Tipik xato:** parametrlangan so‘rovda partial shart: `WHERE status <> $1` — planner `$1` qiymatini oldindan bilmasa (generic plan) indeksni ishlata olmaydi. Doimiy shartlarni SQL matnida qoldiring.
:::

## Planner nega indeksni ishlatmaydi

Indeks bor-u, rejada `Seq Scan` — eng ko‘p beriladigan savol. Sabablar:

| Sabab | Misol | Yechim |
|---|---|---|
| Ustun ifoda ichida | `WHERE date_trunc('day', created_at) = …`, `WHERE created_at::date = …` | Oraliq: `created_at >= $1 AND created_at < $1 + 1 kun`, yoki ifoda indeksi |
| Tur mos emas | `text` ustun `= 42` bilan; `uuid` ni `text` sifatida solishtirish | Turlarni moslang |
| Boshida wildcard | `ILIKE '%hisob%'` | Trigram GIN indeksi yoki FTS |
| Selektivlik past | `WHERE status = 'done'` (70% qatorlar) | Bu holatda seq scan **to‘g‘ri** |
| Kichik jadval | 500 qator | To‘g‘ri — muammo emas |
| Statistika eskirgan | Katta import’dan keyin `rows=1` taxmini | `ANALYZE jadval` (autovacuum ham qiladi) |
| `OR` turli ustunlar bo‘yicha | `WHERE assignee_id = 1 OR author_id = 1` | Ikkala indeks + BitmapOr, yoki `UNION` |
| Korrelyatsiyalangan ustunlar | `city = 'Toshkent' AND region = 'Toshkent'` — planner ehtimollarni ko‘paytiradi | `CREATE STATISTICS … (dependencies) ON city, region` |

Tajriba uchun: `SET enable_seqscan = off;` — planner indeksni majburan tanlaydi; agar shunda ham sekinroq bo‘lsa, planner haq edi. Production’da bunday sozlamalarni yoqmang.

## Boshqa indeks turlari

| Usul | Nima uchun | Misol |
|---|---|---|
| **GIN** | “Ichida bormi”: JSONB (`@>`, `?`), massivlar (`&&`, `@>`), FTS (`@@`), trigram (`ILIKE '%…%'`) | `CREATE INDEX ON tasks USING gin (meta jsonb_path_ops)` |
| **GiST** | Oraliqlar, geometriya, `EXCLUDE` cheklovlari, yaqinlik (`<->`) | `USING gist (during)` — bron kesishuvi |
| **BRIN** | Juda katta, tabiiy tartiblangan jadvallar (log, metrika — vaqt bo‘yicha qo‘shiladi) — kichkina indeks | `USING brin (created_at)` |
| **Hash** | Faqat `=`; B-tree’dan kamdan-kam ustun | Juda uzun kalitlar |
| **SP-GiST, Bloom** | Maxsus tuzilmalar (IP prefikslari, ko‘p ustunli tenglik) | [Hujjat](https://www.postgresql.org/docs/current/indexes-types.html) |

::: api CREATE INDEX … USING gin (ustun [opclass]) ¦ PostgreSQL
GIN (Generalized Inverted Index) — har element (JSON kaliti, massiv elementi, so‘z, trigram) uchun uni o‘z ichiga olgan qatorlar ro‘yxati. “Shu narsani o‘z ichiga olganlar” savollari uchun.

```sql
CREATE INDEX tasks_meta_gin ON tasks USING gin (meta jsonb_path_ops);      -- faqat @>, kichikroq
SELECT id FROM tasks WHERE meta @> '{"source": "import"}';

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX tasks_title_trgm ON tasks USING gin (title gin_trgm_ops);
SELECT id FROM tasks WHERE title ILIKE '%hisobot%';
```

**Qachon:** JSONB filtrlari, teglar massivi, matn qidiruvi. **Narx:** yozish sekinroq (GIN `fastupdate` ro‘yxati bilan yumshatiladi), indeks katta. **Tipik xato:** `meta->>'source' = 'import'` yozib GIN’dan foyda kutish — GIN `@>` ni tushunadi; `->>` uchun ifoda B-tree indeksi kerak: `CREATE INDEX ON tasks ((meta->>'source'))`.
:::

## N+1: ko‘rinmas sekinlik

```js
// N+1: 1 ta so‘rov loyihalar uchun + har loyiha uchun yana bitta
const projects = await db.query('SELECT id, name FROM projects WHERE org_id = $1', [orgId])
for (const p of projects.rows) {
  p.tasks = (await db.query('SELECT id, title FROM tasks WHERE project_id = $1', [p.id])).rows
}
```

Har so‘rov tez (1 ms), lekin 200 ta loyihada — 201 so‘rov, har biri tarmoq aylanishi bilan: sahifa 300 ms yuklanadi. ORM’larda bu yashirin bo‘ladi (“lazy loading”, sikl ichida `project.tasks`). Yechimlar:

1. **Bitta qo‘shimcha so‘rov** — hamma id’lar bilan: `WHERE project_id = ANY($1)` va xotirada guruhlash (2 so‘rov, N’dan qat’i nazar).
2. **`JOIN`** yoki JSON yig‘ish (3-bob) — 1 so‘rov.
3. **ORM’da** “eager loading”: Prisma `include`, Drizzle `with` (6-bob); GraphQL’da — DataLoader.

Aniqlash: har so‘rov uchun bazaga ketgan so‘rovlar sonini log/metrikaga yozing (12-bob), testda chegaralang (“bu endpoint 5 tadan ko‘p so‘rov yubormasin”).

## Indekslarni boshqarish

::: api CREATE INDEX CONCURRENTLY · DROP INDEX CONCURRENTLY · REINDEX … CONCURRENTLY ¦ PostgreSQL
Oddiy `CREATE INDEX` jadvalga yozishni indeks tugaguncha **bloklaydi** (katta jadvalda — daqiqalar). `CONCURRENTLY` — yozishlarni bloklamasdan, ikki marta o‘tib yaratadi: sekinroq, lekin ilova ishlayveradi.

```sql
SET lock_timeout = '5s';
CREATE INDEX CONCURRENTLY tasks_open_assignee ON tasks (assignee_id, due_date) WHERE status <> 'done';
-- muvaffaqiyatsiz bo‘lsa — INVALID indeks qoladi:
SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid;
DROP INDEX CONCURRENTLY tasks_open_assignee;   -- keyin qayta urinish
```

**Qachon:** production’dagi har qanday jadvalda. **Cheklov:** tranzaksiya ichida ishlamaydi — migratsiya vositasida bu migratsiya tranzaksiyasiz bajarilishi kerak (Prisma, Drizzle, Flyway’da alohida sozlanadi, 6-bob).

**Tipik xato:** noyob indeksni `CONCURRENTLY` bilan yaratish dublikatlar tufayli yiqiladi va `INVALID` indeks qoladi — u baribir har yozishda yangilanadi. Tekshirib, o‘chiring.
:::

Muntazam tekshiruvlar:

```sql
-- Hech ishlatilmagan indekslar (statistika yig‘ilgandan beri)
SELECT relname AS jadval, indexrelname AS indeks, idx_scan,
       pg_size_pretty(pg_relation_size(indexrelid)) AS hajm
FROM pg_stat_user_indexes
WHERE idx_scan = 0
ORDER BY pg_relation_size(indexrelid) DESC;
```

Natijadagi indeksni o‘chirishdan oldin: replikalarda ham ishlatilmayaptimi, `UNIQUE`/PK emasmi, oylik hisobot uchun kerak emasmi — tekshiring.

## Sekin so‘rovlarni topish

::: api pg_stat_statements ¦ PostgreSQL kengaytmasi
Serverdagi har **so‘rov shakli** (parametrlarsiz) bo‘yicha statistika: necha marta, jami va o‘rtacha vaqt, qatorlar, buffer’lar. “Qaysi so‘rov bazaning vaqtini yeyapti” savoliga eng aniq javob.

```sql
-- postgresql.conf: shared_preload_libraries = 'pg_stat_statements'
CREATE EXTENSION pg_stat_statements;

SELECT calls, round(total_exec_time) AS jami_ms, round(mean_exec_time, 2) AS ortacha_ms,
       rows, left(query, 80) AS sorov
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 10;
```

**Qachon:** har production bazada yoqilgan bo‘lsin (boshqariladigan Postgres’larda odatda tayyor). Eng ko‘p **jami** vaqt olgan so‘rovlardan boshlang — 1 ms lik, lekin sekundiga 5000 marta chaqiriladigan so‘rov 2 s lik kamyob hisobotdan muhimroq.

**Tipik xato:** faqat `mean_exec_time` ga qarash. Shuningdek, statistikani optimallashtirishdan oldin va keyin solishtirish uchun `pg_stat_statements_reset()` vaqtini yozib qo‘ying.
:::

Qo‘shimcha vositalar: `log_min_duration_statement = '500ms'` — sekin so‘rovlarni logga yozish; `auto_explain` — sekin so‘rovlarning rejasini ham; APM/trace’lar (12-bob) — qaysi endpoint qaysi so‘rovni chaqirganini ko‘rsatadi.

**Ish tartibi:** 1) `pg_stat_statements` dan nomzodni olish → 2) haqiqiy parametrlar bilan `EXPLAIN (ANALYZE, BUFFERS)` → 3) eng qimmat tugun va taxmin xatolarini topish → 4) indeks, so‘rovni qayta yozish yoki `ANALYZE` → 5) qayta o‘lchash.

::: rare
- **`CREATE STATISTICS`** — bog‘liq ustunlar uchun kengaytirilgan statistika (`dependencies`, `ndistinct`, `mcv`). [Hujjat](https://www.postgresql.org/docs/current/planner-stats.html#PLANNER-STATS-EXTENDED)
- **`pg_plan_advice` / `pg_stash_advice`** (PG 19) — reja tanlovini barqarorlashtirish va kod o‘zgartirmasdan sekin rejani tuzatish. [Hujjat](https://www.postgresql.org/docs/19/pgplanadvice.html)
- **`EXPLAIN (ANALYZE, IO)`** (PG 19) — asinxron I/O faoliyati; **`EXPLAIN (ANALYZE, WAL)`** — yozilgan WAL hajmi.
- **Parallel so‘rovlar** — katta skan va agregatlar bir nechta worker’da (`max_parallel_workers_per_gather`).
- **`REPACK … USING INDEX`** (PG 19; avval `CLUSTER`) — jadvalni indeks tartibida qayta yozish; oraliq so‘rovlarida kamroq sahifa.
- **HypoPG** — “gipotetik” indeks: yaratmasdan rejaga ta’sirini ko‘rish.
:::

## Muqobillar

| Yondashuv | Qachon |
|---|---|
| **Indeks** | Birinchi qadam — selektiv filtrlar, join, sort |
| **So‘rovni qayta yozish** | Ifoda ichidagi ustun, `OR`, `NOT IN`, fan-out, keraksiz `DISTINCT` |
| **Kesh** (Redis, 7-bob) | Bir xil natija ko‘p marta o‘qiladi, biroz eskirishi mumkin |
| **Materialized view / jamlovchi jadval** | Og‘ir hisobotlar, dashboard |
| **O‘qish replikasi** | O‘qish yuklamasi bitta serverga sig‘maydi |
| **Bo‘laklash (partitioning)** | Yuz millionlab qator, vaqt bo‘yicha eski ma’lumotni o‘chirish |
| **Analitik baza** (ClickHouse, DuckDB) | Katta agregatlar, OLAP |

## Tipik xatolar

1. **FK ustunlariga indeks yo‘q** — sekin join va `ON DELETE` tekshiruvlari.
2. **Har ustunga alohida indeks** o‘rniga so‘rovga mos tarkibiy indeks.
3. **Tarkibiy indeksda noto‘g‘ri tartib** — oraliq yoki saralash ustuni birinchi.
4. **Ustun funksiya ichida** (`date(created_at)`, `lower(email)`) — mos ifoda indeksisiz.
5. **`LIKE '%…%'`** oddiy B-tree bilan — trigram kerak.
6. **`EXPLAIN` taxminini haqiqat deb o‘qish** — `ANALYZE` bilan solishtiring.
7. **Production’da `CREATE INDEX` `CONCURRENTLY` siz** — yozishlar to‘xtaydi.
8. **Ishlatilmaydigan va takroriy indekslar** — yozish narxi, foydasi yo‘q.
9. **N+1** — ORM sikllari; so‘rovlar sonini o‘lchamaslik.
10. **Katta import’dan keyin `ANALYZE` siz** — planner noto‘g‘ri rejalar tuzadi.

## Xavfsizlik

- **Indekssiz filtrlar — DoS eshigi:** API foydalanuvchiga istalgan ustun bo‘yicha filtr/saralash bersa, bitta so‘rov butun jadvalni skanerlaydi. Ruxsat etilgan filtrlar ro‘yxati va ularga indekslar.
- **`statement_timeout`** ilova roli uchun (masalan, `ALTER ROLE taskflow_app SET statement_timeout = '5s'`) — og‘ir so‘rov bazani bosib qolmaydi.
- **`EXPLAIN ANALYZE` — so‘rovni bajaradi**: o‘zgartiruvchi so‘rovlarni `ROLLBACK` bilan tekshiring; faqat o‘qish roli bilan ishlang.
- **`pg_stat_statements` da so‘rov matnlari** — konstantalar o‘rnida `$1`, lekin ba’zan matnli ma’lumot qolishi mumkin; unga kirish cheklangan rol bilan.
- **Qidiruvga uzun kiritma** — trigram va regex og‘irlashadi; uzunlikni cheklang.

::: new PostgreSQL 18–19
- **PG 18:** B-tree **skip scan** — tarkibiy indeksning birinchi ustuni shartsiz bo‘lsa ham (qiymatlari kam bo‘lsa) ishlatiladi; `EXPLAIN ANALYZE` da `BUFFERS` standart, “Index Searches” ko‘rsatkichi; GIN indekslarini parallel yaratish; asinxron I/O.
- **PG 19:** `EXPLAIN (ANALYZE, IO)`; `pg_plan_advice` va `pg_stash_advice`; join’dan oldin agregatsiya (`enable_eager_aggregate`); `NOT IN` → anti-join; avtovakuum indekslarni parallel tozalaydi; JIT standart holatda o‘chirilgan.
:::

## Mashqlar

Bu bobning mashqlarida `tasks` jadvali katta: **50 000 qator** (200 loyiha, 2 000 foydalanuvchi, statuslar: 70% `done`, 20% `todo`, 10% `in_progress`), statistika yig‘ilgan (`ANALYZE`). Testlar so‘rov rejasini (`EXPLAIN`) tekshiradi: qaysi tugun va qaysi indeks ishlatilgani. Reja shakli serverdagi PostgreSQL 19 bilan bir xil; millisekundlar — yo‘q.

:::: ex oson | Ijrochi bo‘yicha qidiruv
`SELECT * FROM tasks WHERE assignee_id = 42` hozir butun jadvalni o‘qiydi. Unga indeks yarating (nomi `tasks_assignee_idx`) va so‘rovning rejasini `EXPLAIN` bilan ko‘ring.
::: ans
```sql
CREATE INDEX tasks_assignee_idx ON tasks (assignee_id);
EXPLAIN SELECT * FROM tasks WHERE assignee_id = 42;
-- Bitmap Heap Scan on tasks → Bitmap Index Scan on tasks_assignee_idx
```
42-foydalanuvchining ~20 ta vazifasi har xil sahifalarda — planner bitmap skanni tanlaydi: avval mos sahifalarni belgilab, keyin ularni tartib bilan o‘qiydi.
:::
::::

:::: ex o‘rta | Saralashsiz ro‘yxat
Loyiha sahifasidagi ro‘yxat: `SELECT id, title, due_date FROM tasks WHERE project_id = 7 AND status = 'todo' ORDER BY due_date LIMIT 20`. Shunday indeks yarating-ki, rejada `Sort` tuguni bo‘lmasin va jadval to‘liq o‘qilmasin.
::: ans
```sql
CREATE INDEX tasks_project_status_due_idx ON tasks (project_id, status, due_date);
```
Tenglik ustunlari (`project_id`, `status`) avval, saralash ustuni (`due_date`) — oxirida: indeks ichida bu ikki shartga mos qatorlar allaqachon `due_date` bo‘yicha tartiblangan, `LIMIT 20` 20 ta qator o‘qib to‘xtaydi.
:::
::::

:::: ex o‘rta | Faqat ochiq vazifalar
“Mening ochiq vazifalarim” so‘rovi: `SELECT id, title FROM tasks WHERE assignee_id = $1 AND status <> 'done' ORDER BY due_date`. Bajarilgan vazifalar (70%) indeksga kirmasin — partial indeks yarating (`tasks_open_assignee`).
::: ans
```sql
CREATE INDEX tasks_open_assignee ON tasks (assignee_id, due_date) WHERE status <> 'done';
```
Indeks faqat ~15 000 qatorni saqlaydi — to‘liq indeksdan 3 baravar kichik, bajarilgan vazifalar yangilanganda u umuman o‘zgarmaydi.
:::
::::

:::: ex o‘rta | Registrsiz login
Login so‘rovi `SELECT id FROM users WHERE lower(email) = lower($1)`. Rejada `users` jadvali to‘liq o‘qilmasligi uchun indeks yarating.
::: ans
```sql
CREATE INDEX users_email_lower ON users (lower(email));
```
Indeksdagi ifoda so‘rovdagi bilan aynan bir xil bo‘lishi kerak. Haqiqiy loyihada bu indeks `UNIQUE` bo‘ladi (2-bob).
:::
::::

:::: ex o‘rta | Kunlik so‘rov indeksni ishlatsin
`created_at` ga indeks bor (`tasks_created_idx`). Quyidagi so‘rov uni ishlatmaydi. Shunday qayta yozing-ki, natija bir xil bo‘lsin (o‘sha kun, Toshkent vaqti bilan — sessiya zonasi `Asia/Tashkent`), lekin reja indeksdan foydalansin. `id` va `title`, `id` bo‘yicha.

```sql
SELECT id, title FROM tasks WHERE created_at::date = date '2026-03-01' ORDER BY id;
```
::: ans
```sql
SELECT id, title FROM tasks
WHERE created_at >= timestamptz '2026-03-01 00:00+05'
  AND created_at <  timestamptz '2026-03-02 00:00+05'
ORDER BY id;
```
Ustun ifoda ichida (`created_at::date`) — indeks ustunning o‘zi bo‘yicha qurilgan, ifoda bo‘yicha emas. Oraliq `[kun boshi, keyingi kun boshi)` — ustun “toza” qoladi. Muqobil — ifoda indeksi, lekin `timestamptz::date` sessiya zonasiga bog‘liq bo‘lgani uchun indeksda ishlatib bo‘lmaydi (immutable emas).
:::
::::

:::: ex qiyin | Jadvalga tegmasdan
`SELECT id, title FROM tasks WHERE project_id = 7` uchun shunday indeks yarating-ki, reja **Index Only Scan** bo‘lsin.
::: ans
```sql
CREATE INDEX tasks_project_cover ON tasks (project_id) INCLUDE (id, title);
```
Kerakli hamma ustun (`project_id` — shartda, `id` va `title` — natijada) indeksda. Jadval yaqinda `VACUUM` qilingani uchun sahifalar “all-visible” — baza jadvalga umuman murojaat qilmaydi (`Heap Fetches: 0`).
:::
::::

:::: ex o‘rta | JSONB filtri
Import qilingan vazifalarni topish: `SELECT id FROM tasks WHERE meta @> '{"source": "import"}'`. GIN indeks yarating (faqat `@>` kerak — kichikroq operator klassini tanlang).
::: ans
```sql
CREATE INDEX tasks_meta_gin ON tasks USING gin (meta jsonb_path_ops);
```
`jsonb_path_ops` faqat `@>` (va JSONPath `@?`, `@@`) ni qo‘llaydi, lekin standart `jsonb_ops` dan ancha kichik va tez.
:::
::::

:::: ex o‘rta | Matn ichidan qidirish
`SELECT id, title FROM tasks WHERE title ILIKE '%hisobot%'` — boshida `%` bo‘lgani uchun B-tree yordam bermaydi. `pg_trgm` bilan indeks yarating.
::: ans
```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX tasks_title_trgm ON tasks USING gin (title gin_trgm_ops);
```
Trigram indeksi kamida 3 harfli qidiruvlarda ishlaydi; juda qisqa so‘rovlar (`%ab%`) baribir ko‘p qator beradi.
:::
::::

:::: ex qiyin | N+1 ni yo‘qotish
`loadProjects(ids)` loyihalarni ularning vazifalari bilan qaytaradi: `[{ id, name, tasks: [{ id, title }] }]` (loyihalar va vazifalar `id` tartibida). Hozirgi versiya har loyiha uchun alohida so‘rov yuboradi. Natijani o‘zgartirmasdan, so‘rovlar sonini loyihalar sonidan qat’i nazar **ko‘pi bilan 2 ta** qiling.
::: ans
```js
async function loadProjects(ids) {
  const { rows: projects } = await db.query(
    'SELECT id, name FROM projects WHERE id = ANY($1) ORDER BY id', [ids])
  const { rows: tasks } = await db.query(
    'SELECT id, title, project_id FROM tasks WHERE project_id = ANY($1) ORDER BY id', [ids])
  const byProject = new Map(projects.map(p => [p.id, { ...p, tasks: [] }]))
  for (const t of tasks) byProject.get(t.project_id).tasks.push({ id: t.id, title: t.title })
  return [...byProject.values()]
}
```
`= ANY($1)` — massiv parametr (`IN ($1, $2, …)` ni dinamik yasash shart emas). Muqobil — bitta so‘rov `json_agg` bilan (3-bob).
:::
::::

:::: ex o‘rta | Rejani o‘qing
Quyidagi `EXPLAIN ANALYZE` natijasida nima muammo bor va birinchi navbatda nima qilasiz?

```text
Nested Loop  (cost=0.71..16.75 rows=1 width=40) (actual time=0.05..2812.4 rows=48210 loops=1)
  ->  Index Scan using tasks_status_idx on tasks t  (cost=0.29..8.31 rows=1 width=36)
                                                    (actual time=0.03..95.2 rows=48210 loops=1)
        Index Cond: (status = 'imported')
  ->  Index Scan using projects_pkey on projects p  (… rows=1 …) (actual … rows=1 loops=48210)
```
::: ans
Planner `status = 'imported'` qatorlarini **1 ta** deb taxmin qilgan, haqiqatda 48 210 ta — 48 000 baravar xato. Shu taxmin asosida u nested loop tanlagan: `projects` ga 48 210 marta alohida murojaat (`loops=48210`). Sabab — statistika eskirgan (katta import’dan keyin autovacuum hali `ANALYZE` qilmagan). Birinchi qadam: `ANALYZE tasks;` va rejani qayta ko‘rish — to‘g‘ri taxmin bilan planner hash join tanlaydi. Doimiy yechim: import skripti oxirida `ANALYZE`; agar ustun qiymatlari juda notekis bo‘lsa — `ALTER TABLE tasks ALTER COLUMN status SET STATISTICS 1000`.
:::
::::

:::: ex o‘rta | Minimal indekslar to‘plami
`tasks` jadvali uchun API’da to‘rtta so‘rov bor. Eng kam indeks bilan hammasini tezlashtiring va har biri uchun izoh yozing:
1) `WHERE project_id = $1 ORDER BY created_at DESC LIMIT 50`;
2) `WHERE project_id = $1 AND status = $2 ORDER BY created_at DESC LIMIT 50`;
3) `WHERE assignee_id = $1 AND status <> 'done' ORDER BY due_date`;
4) `DELETE FROM users WHERE id = $1` (`tasks.assignee_id` — FK, `ON DELETE SET NULL`).
::: ans
- `(project_id, created_at DESC)` — 1-so‘rov uchun aniq. 2-so‘rov uchun ham ishlaydi (status — filtr), lekin statuslar ko‘p bo‘lsa — alohida `(project_id, status, created_at DESC)`; u 1-so‘rovni ham qamraydi (PG 18 skip scan bilan — `status` qiymatlari kam). Odatda bitta `(project_id, status, created_at)` + kerak bo‘lsa birinchisi; o‘lchab qaror qiling.
- `(assignee_id, due_date) WHERE status <> 'done'` — 3-so‘rov uchun partial indeks.
- 4-so‘rov: `ON DELETE SET NULL` har o‘chirishda `tasks` dan `assignee_id = $1` ni qidiradi — 3-banddagi partial indeks **yordam bermaydi** (bajarilgan vazifalar unda yo‘q). FK uchun to‘liq `(assignee_id)` indeksi kerak — u 3-so‘rovga ham yordam beradi, shuning uchun ba’zan partial’siz bitta `(assignee_id, due_date)` yetarli.
:::
::::

::: q
1. Indeks qanday ishlaydi va uning narxi nima? Qachon indeks qo‘shmaslik kerak?
2. `EXPLAIN` va `EXPLAIN ANALYZE` farqi; `cost`, `rows`, `loops`, `Buffers` nimani bildiradi?
3. Seq, Index, Index Only va Bitmap skanlar qachon tanlanadi?
4. Tarkibiy indeksda ustunlar tartibini qanday tanlaysiz? Skip scan nima?
5. Partial, ifoda va covering (`INCLUDE`) indekslar qanday muammolarni hal qiladi?
6. Indeks bor-u ishlatilmasligining 5 sababini ayting.
7. GIN, GiST va BRIN qachon kerak?
8. N+1 ni qanday aniqlaysiz va tuzatasiz?
9. Production’da indeksni qanday xavfsiz yaratasiz va sekin so‘rovlarni qanday topasiz?
:::

::: src
- [PostgreSQL: Indexes](https://www.postgresql.org/docs/current/indexes.html)
- [PostgreSQL: Using EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html)
- [PostgreSQL: Statistics Used by the Planner](https://www.postgresql.org/docs/current/planner-stats.html)
- [PostgreSQL: pg_stat_statements](https://www.postgresql.org/docs/current/pgstatstatements.html)
- [Use The Index, Luke!](https://use-the-index-luke.com/)
- [explain.dalibo.com — rejani vizual o‘qish](https://explain.dalibo.com/)
- [PostgreSQL 18 Release Notes (skip scan)](https://www.postgresql.org/docs/18/release-18.html)
:::
