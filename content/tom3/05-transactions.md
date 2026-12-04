---
num: 5
title: Tranzaksiyalar, qulflar va Row-Level Security
short: Tranzaksiyalar
en: Transactions, concurrency and isolation
zone: amber
zonename: Ma’lumotlar
roadmap: 10-hafta
time: 12–14 soat
versions: PostgreSQL 19 · node-postgres 8 · PgBouncer 1.2x
lead: Bitta foydalanuvchi bilan hamma narsa ishlaydi. Muammolar ikki so‘rov bir vaqtda kelganda boshlanadi: ikki xaridor oxirgi mahsulotni oladi, ikki tahrir bir-birini o‘chiradi, pul bir hisobdan chiqib ikkinchisiga tushmay qoladi, cron ikki serverda ikki marta ishlaydi. Bu bob ularni yopadigan vositalarni beradi: tranzaksiyalar va `SAVEPOINT`, PostgreSQL’ning MVCC modeli, izolyatsiya darajalari, poyga holatlarining to‘rt xil yechimi, qator qulflari va `SKIP LOCKED` bilan navbat, advisory qulflar, tranzaksion outbox, Row-Level Security bilan tenant izolyatsiyasi va ulanishlar havzasi.
---

## Tranzaksiya: hammasi yoki hech narsa

**Vazifasi.** Tranzaksiya bir nechta amalni **bitta bo‘linmas birlik** qiladi: yo hammasi qo‘llanadi (`COMMIT`), yo hech biri (`ROLLBACK` yoki xato). Pul o‘tkazish — klassik misol: bir hisobdan ayirish va boshqasiga qo‘shish alohida bajarilsa, orada server o‘chsa pul “yo‘qoladi”.

| ACID | Ma’nosi | PostgreSQL’da qanday |
|---|---|---|
| **A**tomicity | Hammasi yoki hech narsa | `ROLLBACK`, xatoda avtomatik bekor |
| **C**onsistency | Cheklovlar doim bajarilgan | `NOT NULL`, `CHECK`, FK, `UNIQUE` tranzaksiya oxirida ham to‘g‘ri |
| **I**solation | Parallel tranzaksiyalar bir-biriga xalal bermaydi (darajasiga qarab) | MVCC + izolyatsiya darajalari |
| **D**urability | `COMMIT` dan keyin ma’lumot yo‘qolmaydi | WAL (write-ahead log) diskka yoziladi |

::: api BEGIN … COMMIT | ROLLBACK ¦ PostgreSQL
`BEGIN` tranzaksiyani ochadi, `COMMIT` saqlaydi, `ROLLBACK` bekor qiladi. Tranzaksiya ichidagi biror buyruq xato bersa, tranzaksiya **bekor holatga** o‘tadi: keyingi buyruqlar `25P02` bilan rad etiladi, `COMMIT` esa aslida `ROLLBACK` qiladi.

```sql
BEGIN;
UPDATE accounts SET balance = balance - 300 WHERE id = 1;
UPDATE accounts SET balance = balance + 300 WHERE id = 2;
INSERT INTO transfers (from_id, to_id, amount) VALUES (1, 2, 300);
COMMIT;
```

**Qachon:** bir biznes amali bir nechta yozishdan iborat bo‘lsa (buyurtma + qatorlari + ombor qoldig‘i). `BEGIN` siz har buyruq o‘zi alohida tranzaksiya (**autocommit**).

**Tipik xato:** tranzaksiya ichida tashqi HTTP so‘rov, email yuborish yoki foydalanuvchini kutish — tranzaksiya (va qulflar) soniyalab ochiq qoladi. Tranzaksiya — qisqa, faqat baza ishi; tashqi effektlar — `COMMIT` dan keyin yoki outbox orqali (pastda).
:::

::: api SAVEPOINT nom · ROLLBACK TO SAVEPOINT nom · RELEASE SAVEPOINT nom ¦ PostgreSQL
Tranzaksiya ichidagi “nazorat nuqtasi”: undan keyingi o‘zgarishlarni bekor qilib, tranzaksiyani davom ettirish mumkin. Xato bilan bekor holatga tushgan tranzaksiyani ham `ROLLBACK TO SAVEPOINT` “tiklaydi”.

```sql
BEGIN;
INSERT INTO orders (id, customer_id) VALUES (10, 1);
SAVEPOINT gift;
INSERT INTO order_items (order_id, product_id, qty) VALUES (10, 99, 1);   -- sovg‘a: ombor yo‘q → xato
ROLLBACK TO SAVEPOINT gift;                                                 -- faqat sovg‘a bekor
INSERT INTO order_items (order_id, product_id, qty) VALUES (10, 1, 2);
COMMIT;
```

**Qachon:** ixtiyoriy qism muvaffaqiyatsiz bo‘lsa ham asosiy ish saqlanishi kerak; ORM’larda ichma-ich tranzaksiyalar savepoint bilan amalga oshiriladi. **Tipik xato:** har bir qator uchun savepoint (ommaviy importda) — har biri qo‘shimcha xarajat; xatoli qatorlarni oldindan filtrlang yoki `ON CONFLICT` ishlating.
:::

## Node.js’da tranzaksiya

Havza (pool) har `query` ni **istalgan bo‘sh ulanishga** yuboradi. Tranzaksiyaning hamma buyruqlari esa **bitta ulanishda** bo‘lishi shart — shuning uchun ulanish olinadi va oxirida qaytariladi:

::: api pool.connect() → client.query('BEGIN') … client.release() ¦ pg (node-postgres)
`pool.connect()` havzadan alohida ulanish beradi; tranzaksiya shu `client` orqali bajariladi; `release()` — havzaga qaytarish (**`finally` da**, aks holda havza “oqadi” va bir kuni ilova osilib qoladi).

```js
export async function withTransaction(pool, fn) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }
}

await withTransaction(pool, async tx => {
  await tx.query('UPDATE accounts SET balance = balance - $1 WHERE id = $2', [300, 1])
  await tx.query('UPDATE accounts SET balance = balance + $1 WHERE id = $2', [300, 2])
})
```

**Qachon:** har bir ko‘p qadamli yozish. Prisma’da — `prisma.$transaction(async tx => …)`, Drizzle’da — `db.transaction(async tx => …)` (6-bob); ichida doim `tx` ishlatiladi.

**Tipik xato:** tranzaksiya ichida `pool.query(…)` chaqirish — u **boshqa ulanishga** ketadi va tranzaksiyadan tashqarida bajariladi (va hali `COMMIT` qilinmagan qatorlarni ko‘rmaydi).
:::

## MVCC: o‘quvchilar yozuvchilarni kutmaydi

PostgreSQL **MVCC** (Multi-Version Concurrency Control) bilan ishlaydi: `UPDATE` qatorni joyida o‘zgartirmaydi — eski versiyani “o‘chirilgan” deb belgilab, **yangi versiya** yozadi. Har qator versiyasida uni yaratgan (`xmin`) va o‘chirgan (`xmax`) tranzaksiya raqami bor. Har so‘rov o‘z **snapshot**’i bo‘yicha qaysi versiya ko‘rinishini hal qiladi.

::: fig MVCC: UPDATE yangi versiya yozadi, har tranzaksiya o‘z snapshot’ini ko‘radi
<!--dg:mvcc_versions-->
:::

Oqibatlari:

- **O‘qish yozishni, yozish o‘qishni bloklamaydi.** Uzun hisobot so‘rovi `UPDATE` larni to‘xtatmaydi.
- **Ikki yozuvchi** bir qatorni o‘zgartirsa, ikkinchisi birinchisining `COMMIT`/`ROLLBACK` ini **kutadi** (qator qulfi).
- **O‘lik versiyalar** (dead tuples) jadvalda qoladi — ularni **VACUUM** (avtomatik: autovacuum) tozalab joyni qayta ishlatadi. `UPDATE` ko‘p jadvallar shishadi (bloat).
- **Uzoq ochiq tranzaksiya** — eng xavflisi: undan keyingi hamma o‘lik versiyalarni VACUUM tozalay olmaydi, jadvallar va indekslar shishadi. `idle in transaction` holatidagi ulanishlar — tipik sabab.

```sql
-- Uzoq ochiq tranzaksiyalar va "idle in transaction" ulanishlar
SELECT pid, state, now() - xact_start AS davomiylik, left(query, 60) AS sorov
FROM pg_stat_activity
WHERE xact_start IS NOT NULL
ORDER BY xact_start
LIMIT 10;
```

Himoya: `idle_in_transaction_session_timeout = '30s'`, `statement_timeout`, ilovada tranzaksiyalarni qisqa tutish. PG 19 dagi `REPACK (CONCURRENTLY)` shishgan jadvalni **bloklamasdan** qayta joylaydi (`VACUUM FULL` jadvalni to‘liq qulflardi).

## Izolyatsiya darajalari

Izolyatsiya darajasi tranzaksiya boshqa tranzaksiyalarning o‘zgarishlarini **qachon** ko‘rishini belgilaydi:

| Daraja | Snapshot | Mumkin bo‘lgan anomaliyalar | Qachon |
|---|---|---|---|
| **Read Committed** (standart) | Har **buyruq** boshida yangi | Takrorlanmaydigan o‘qish, “yo‘qolgan yangilanish” (o‘qib-yozishda), phantom | Ko‘p ilovalar; atomar `UPDATE` va qulflar bilan |
| **Repeatable Read** | Tranzaksiya boshida bitta | Write skew; parallel o‘zgartirilgan qatorni yangilasa — `40001` xato | Izchil hisobot, bir nechta o‘qishli mantiq |
| **Serializable** | Bitta + konfliktlar kuzatuvi | Yo‘q — natija qandaydir ketma-ket tartibdagidek; o‘rniga `40001` xatolar | Murakkab invariantlar (ikki qatorga bog‘liq qoida) |

PostgreSQL’da “Read Uncommitted” ham Read Committed kabi ishlaydi — **iflos o‘qish** (commit qilinmagan ma’lumotni ko‘rish) umuman yo‘q.

::: api SET TRANSACTION ISOLATION LEVEL … · BEGIN ISOLATION LEVEL SERIALIZABLE ¦ PostgreSQL
Joriy tranzaksiya izolyatsiyasini belgilaydi (birinchi so‘rovdan oldin). `REPEATABLE READ` va `SERIALIZABLE` da parallel konflikt bo‘lsa, baza tranzaksiyani `40001` (`could not serialize access…`) bilan rad etadi — **ilova uni qayta urinishi kerak**.

```js
async function serializable(pool, fn, attempts = 3) {
  for (let i = 1; ; i++) {
    try {
      return await withTransaction(pool, async tx => {
        await tx.query('SET TRANSACTION ISOLATION LEVEL SERIALIZABLE')
        return fn(tx)
      })
    } catch (e) {
      if (e.code !== '40001' || i >= attempts) throw e
      await new Promise(r => setTimeout(r, 20 * 2 ** i + Math.random() * 20))   // backoff + jitter
    }
  }
}
```

**Qachon:** qoida bir nechta qatorga bog‘liq va uni cheklov bilan ifodalab bo‘lmasa (“navbatchi shifokorlar soni 1 dan kam bo‘lmasin”). **Qachon emas:** oddiy hisoblagich — atomar `UPDATE` sodda va tez.

**Tipik xato:** `SERIALIZABLE` qo‘yib, qayta urinish yozmaslik — foydalanuvchi tasodifiy 500 xatolarni ko‘radi.
:::

## Poyga holatlari va ularning yechimlari

Eng ko‘p uchraydigan xato — ilovada **o‘qib, hisoblab, yozish** (read-modify-write):

::: fig Yo‘qolgan yangilanish: ikki so‘rov bir qatorni o‘qib, o‘z hisobini yozadi
<!--dg:lost_update-->
:::

```js
// ✗ Poyga holati: ikki parallel so‘rov ikkalasi stock = 1 ni o‘qiydi, ikkalasi sotadi
const { rows } = await db.query('SELECT stock FROM products WHERE id = $1', [id])
if (rows[0].stock < 1) throw new Error('Tugagan')
await db.query('UPDATE products SET stock = $1 WHERE id = $2', [rows[0].stock - 1, id])
```

To‘rt yechim — birinchisidan boshlang:

| Yechim | Qanday | Qachon |
|---|---|---|
| **1. Atomar `UPDATE`** | `UPDATE products SET stock = stock - 1 WHERE id = $1 AND stock > 0 RETURNING stock` — 0 qator = tugagan | Hisoblagich, qoldiq, limit — eng sodda va tez |
| **2. Cheklov** | `CHECK (stock >= 0)`, `UNIQUE` | Invariantni baza kafolatlaydi; xatoni 409 ga aylantirish |
| **3. Pessimistik qulf** | `SELECT … FOR UPDATE` → hisob → `UPDATE` (bitta tranzaksiyada) | Mantiq murakkab, SQL’ga sig‘maydi; konflikt tez-tez |
| **4. Optimistik qulf** | `version` ustuni: `UPDATE … WHERE id = $1 AND version = $2`; 0 qator → `409 Conflict` | Foydalanuvchi tahrirlari (formalar), konflikt kam; uzoq “o‘qish → yozish” oralig‘i |

::: api UPDATE … SET …, version = version + 1 WHERE id = $1 AND version = $2 ¦ optimistic locking
Klient o‘qigan `version` ni qaytarib yuboradi; yozish faqat versiya o‘zgarmagan bo‘lsa amalga oshadi. 0 qator — kimdir oraliqda o‘zgartirgan: API `409 Conflict` (yoki `If-Match`/`ETag` bilan `412`) qaytaradi, frontend yangilangan holatni ko‘rsatadi (1-tom, 2-tom 3-bob).

```js
const { rows } = await db.query(
  `UPDATE tasks SET title = $3, version = version + 1, updated_at = now()
   WHERE id = $1 AND version = $2
   RETURNING id, title, version`, [id, version, title])
if (!rows.length) {
  const exists = await db.query('SELECT 1 FROM tasks WHERE id = $1', [id])
  return exists.rowCount ? { status: 409 } : { status: 404 }
}
return { status: 200, task: rows[0] }
```

**Qachon:** tahrirlash formalari, ko‘p qurilmali ilovalar, uzun “o‘qish → foydalanuvchi o‘ylaydi → yozish”. **Tipik xato:** versiyani **klientdan** olmasdan, o‘sha so‘rov ichida o‘qib tekshirish — bu poyga holatini yopmaydi.
:::

## Qulflar

**Qator qulflari** `UPDATE`/`DELETE` da avtomatik olinadi; `SELECT … FOR UPDATE` bilan oldindan:

| Rejim | Kimni bloklaydi | Qachon |
|---|---|---|
| `FOR UPDATE` | Boshqa `UPDATE/DELETE` va `FOR …` qulflar | Qatorni o‘qib, keyin o‘zgartirish |
| `FOR NO KEY UPDATE` | Kamroq (FK tekshiruvlarini bloklamaydi) | Kalit ustunlari o‘zgarmasa — `UPDATE` o‘zi shuni oladi |
| `FOR SHARE` | Yozishlarni | “Bu qator o‘chmasin” (bog‘langan qatorni yaratishda) |
| `NOWAIT` · `SKIP LOCKED` | Kutish o‘rniga darhol xato · qulflanganlarni tashlab o‘tish | Foydalanuvchiga tez javob · **navbatlar** |

::: api SELECT … FOR UPDATE SKIP LOCKED LIMIT n ¦ PostgreSQL
Boshqa tranzaksiya qulflagan qatorlarni **tashlab o‘tib**, bo‘shlarini qulflaydi. Bir nechta worker bitta jadvaldan vazifalarni bir-birini kutmasdan va ikki marta olmasdan oladi — PostgreSQL’da navbatning asosi (pg-boss, Graphile Worker shunday ishlaydi, 8-bob).

```sql
UPDATE jobs SET status = 'running', locked_by = $1, started_at = now()
WHERE id = (
  SELECT id FROM jobs
  WHERE status = 'queued' AND run_at <= now()
  ORDER BY priority, id
  FOR UPDATE SKIP LOCKED
  LIMIT 1
)
RETURNING id, kind, payload;
```

**Qachon:** fon vazifalari, outbox relay, “bitta workerga bitta vazifa”. **Qachon emas:** hisobot — `SKIP LOCKED` ataylab **to‘liq bo‘lmagan** natija beradi.

**Tipik xato:** `(status, run_at)` bo‘yicha indeks yo‘q — har worker butun jadvalni skanerlaydi; bajarilgan vazifalarni jadvalda abadiy saqlash — navbat sekinlashadi (arxivlash yoki partial indeks `WHERE status = 'queued'`).
:::

**Jadval qulflari.** `ALTER TABLE`, `DROP`, `TRUNCATE`, oddiy `CREATE INDEX` jadvalni og‘ir qulf bilan oladi. Eng xavfli holat — **qulf navbati**: migratsiyadagi `ALTER TABLE` uzoq so‘rov tugashini kutadi, uning orqasida esa **hamma** oddiy `SELECT` lar ham navbatga turadi — ilova bir zumda to‘xtaydi. Himoya: migratsiyalarda `SET lock_timeout = '3s'` va qayta urinish (2-bob).

**Deadlock** — ikki tranzaksiya bir-birining qulfini kutadi (A: 1-qator, keyin 2-qator; B: 2-qator, keyin 1-qator). PostgreSQL buni ~1 soniyada (`deadlock_timeout`) aniqlab, birini `40P01` bilan bekor qiladi. Oldini olish: qulflarni **doim bir xil tartibda** olish (masalan, `ORDER BY id` bilan `FOR UPDATE`), tranzaksiyalarni qisqa tutish; ilovada `40P01` ni ham qayta urinish.

```sql
-- Kim kimni kutyapti
SELECT a.pid, a.wait_event_type, a.state, pg_blocking_pids(a.pid) AS kutadi, left(a.query, 60) AS sorov
FROM pg_stat_activity a
WHERE cardinality(pg_blocking_pids(a.pid)) > 0;
```

## Advisory qulflar

::: api pg_advisory_xact_lock(kalit) · pg_try_advisory_lock(kalit) · pg_advisory_unlock(kalit) ¦ PostgreSQL
Hech qanday qatorga bog‘lanmagan, ilova o‘zi ma’no beradigan qulf (butun son kaliti). `_xact_` — tranzaksiya oxirida avtomatik bo‘shaydi; sessiya qulfi — `unlock` gacha yoki ulanish yopilguncha. `try` — kutmasdan `true/false`.

```sql
-- Cron vazifasi: 3 ta ilova nusxasidan faqat bittasi bajarsin
BEGIN;
SELECT pg_try_advisory_xact_lock(hashtext('daily-report')) AS olindi;   -- false → boshqasi bajaryapti
-- … hisobot …
COMMIT;
```

**Qachon:** migratsiyalarni bir vaqtda bitta jarayon bajarishi (shu qo‘llanma ilovasining `api/src/db/migrate.ts` i `pg_advisory_lock(72177)` ishlatadi), cron/scheduled vazifalar, “bitta foydalanuvchi uchun bitta eksport”. **Tipik xato:** sessiya qulfini PgBouncer’ning transaction rejimida ishlatish — keyingi so‘rov boshqa ulanishga tushadi va qulf “osilib” qoladi; tranzaksiya qulfi (`_xact_`) xavfsiz.
:::

## Tranzaksion outbox

“Bazaga yozish” va “navbatga/brokerga hodisa yuborish” — ikki xil tizim; ularni bitta tranzaksiyada bajarib bo‘lmaydi (2-tom 11-bob). Yechim — hodisani **o‘sha tranzaksiyada** bazadagi `outbox` jadvaliga yozish, alohida jarayon (relay) esa uni o‘qib yuboradi:

```sql
BEGIN;
INSERT INTO tasks (id, project_id, title) VALUES ($1, $2, $3);
INSERT INTO outbox (aggregate, aggregate_id, type, payload)
VALUES ('task', $1, 'task.created', jsonb_build_object('id', $1, 'title', $3));
COMMIT;

-- relay (har soniyada yoki LISTEN/NOTIFY bilan uyg‘onib):
WITH batch AS (
  SELECT id FROM outbox WHERE published_at IS NULL ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 100
)
UPDATE outbox o SET published_at = now() FROM batch WHERE o.id = batch.id
RETURNING o.id, o.type, o.payload;
-- … navbatga yuborish; muvaffaqiyatsiz bo‘lsa — tranzaksiya ROLLBACK, keyinroq qayta
```

Kafolat — **kamida bir marta** (at-least-once): relay yuborib, `COMMIT` dan oldin yiqilsa, hodisa qayta yuboriladi. Shuning uchun iste’molchilar **idempotent** bo‘lishi kerak (hodisa `id` si bo‘yicha takrorni tashlab yuborish, 8-bob).

## Row-Level Security

2-bobda tenant izolyatsiyasining ikki qatlami bor edi — kod va tarkibiy FK. Uchinchisi — **baza siyosati**: ilova `WHERE org_id = …` ni unutsa ham, boshqa tashkilot qatorlari ko‘rinmaydi.

::: api ALTER TABLE … ENABLE ROW LEVEL SECURITY · CREATE POLICY … USING (…) WITH CHECK (…) ¦ PostgreSQL
RLS yoqilgan jadvalda har so‘rov avtomatik ravishda siyosat sharti bilan filtrlanadi: `USING` — qaysi qatorlar ko‘rinadi/o‘zgartiriladi, `WITH CHECK` — qanday qatorlarni yozish mumkin. Joriy tenant odatda sessiya sozlamasida: `set_config('app.org_id', $1, true)` (`true` — faqat shu tranzaksiya uchun).

```sql
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON tasks
  USING (org_id = current_setting('app.org_id')::uuid)
  WITH CHECK (org_id = current_setting('app.org_id')::uuid);

-- ilovada, har so‘rov tranzaksiyasi boshida:
SELECT set_config('app.org_id', $1, true);
SELECT * FROM tasks;          -- faqat shu tashkilot vazifalari
```

**Qachon:** multi-tenant SaaS — “ikkinchi himoya qatori”. **Muhim:** jadval egasi va `BYPASSRLS` rollar (superuser) siyosatni chetlab o‘tadi — ilova **alohida, egasi bo‘lmagan** rol bilan ulanishi kerak (yoki `ALTER TABLE … FORCE ROW LEVEL SECURITY`).

**Tipik xato:** `SET app.org_id = …` (sessiya darajasida) havza bilan — ulanish keyingi so‘rovga boshqa tashkilot nomidan qaytadi. Doim tranzaksiya ichida `set_config(…, true)` yoki `SET LOCAL`. Yana: sozlama berilmasa `current_setting('app.org_id')` xato beradi — bu yaxshi (“tenant yo‘q — hech narsa yo‘q”); `current_setting('app.org_id', true)` esa `NULL` qaytaradi va siyosat hech narsani ko‘rsatmaydi.
:::

## Ulanishlar va havza

Har PostgreSQL ulanishi — alohida **jarayon** (bir necha MB xotira). `max_connections` odatda 100–200; 10 ta ilova nusxasi × 20 ulanishli havza = 200 — chegaraga yetdi. Qoidalar:

- **Havza hajmi kichik bo‘lsin**: ko‘p hollarda 5–20 yetadi; ko‘proq ulanish ≠ ko‘proq tezlik (baza CPU yadrolari cheklangan). Boshlang‘ich formula: `yadrolar × 2 + disklar`.
- **PgBouncer** (transaction rejimi) — minglab klient ulanishini o‘nlab server ulanishiga aylantiradi. Cheklovi: sessiya holati (sessiya `SET`, advisory sessiya qulflari, `LISTEN`) ishlamaydi; prepared statement’lar PgBouncer 1.21+ da qo‘llab-quvvatlanadi.
- **Serverless** (Lambda, edge) — har chaqiruvda yangi ulanish; HTTP-asosli drayverlar yoki provayderning pooler’i kerak.
- **Vaqt chegaralari**: `statement_timeout`, `idle_in_transaction_session_timeout`, `lock_timeout` — rol darajasida (`ALTER ROLE taskflow_app SET …`).

::: rare
- **`LISTEN` / `NOTIFY`** — bazadan ilovaga xabar (outbox relay’ni uyg‘otish, kesh tozalash). PG 19 da ko‘p kanalli yuklamada tezlashdi. [Hujjat](https://www.postgresql.org/docs/current/sql-notify.html)
- **`SET TRANSACTION READ ONLY, DEFERRABLE`** + `SERIALIZABLE` — uzun hisobot konflikt xatolarisiz.
- **Ikki fazali commit** (`PREPARE TRANSACTION`) — taqsimlangan tranzaksiyalar; deyarli kerak emas, xavfli.
- **`pg_stat_lock`** (PG 19) — qulf turlari bo‘yicha statistika; **`WAIT FOR LSN`** (PG 19) — replikada “o‘z yozganingni o‘qish”.
- **Transaction ID wraparound** — autovacuum’ni o‘chirib qo‘ygan bazalarda xavf; monitoringda `age(datfrozenxid)`.
- **`SECURITY DEFINER` funksiyalar** — chaqiruvchi emas, egasi huquqi bilan; doim `SET search_path` bilan.
:::

## Muqobillar

| Vosita | Qachon | Ehtiyot bo‘ling |
|---|---|---|
| **Baza tranzaksiyasi** | Bitta baza ichidagi hamma narsa | Qisqa tuting |
| **Saga** (kompensatsiyalovchi qadamlar) | Bir nechta servis/tizim (to‘lov provayderi + ombor) | Har qadamning “bekor qilish” amali, idempotentlik |
| **Outbox + navbat** | Baza o‘zgarishi + tashqi effekt | At-least-once — iste’molchi idempotent |
| **Redis qulfi** (`SET NX PX`) | Bazadan tashqari resurslar, juda tez qulflar | Redlock munozarali; to‘g‘rilik kerak bo‘lsa — baza qulfi + fencing token (7-bob) |
| **Optimistik va pessimistik** | Konflikt kam — optimistik; ko‘p va qisqa — pessimistik | Optimistikda foydalanuvchiga 409 ni tushunarli ko‘rsatish |

## Tipik xatolar

1. **Read-modify-write ilovada** — atomar `UPDATE`, cheklov yoki qulf o‘rniga.
2. **Tranzaksiya ichida `pool.query`** — boshqa ulanish.
3. **`client.release()` `finally` da emas** — havza oqishi.
4. **Tranzaksiya ichida tashqi HTTP/email** — uzoq qulflar; outbox ishlating.
5. **`SERIALIZABLE` qayta urinishsiz.**
6. **Qulflarni har xil tartibda olish** — deadlock.
7. **Migratsiyada `lock_timeout` yo‘q** — qulf navbati ilovani to‘xtatadi.
8. **`idle in transaction`** — VACUUM to‘xtaydi, jadval shishadi.
9. **RLS bilan sessiya darajasidagi `SET`** havza ortida — tenant sizishi.
10. **Juda katta havza** — baza ulanishlari tugaydi, sekinlashadi.

## Xavfsizlik

- **RLS** — multi-tenant ma’lumot uchun ikkinchi himoya qatori; ilova roli jadval egasi emas, `BYPASSRLS` yo‘q.
- **Tenant konteksti** faqat tranzaksiya doirasida (`set_config(…, true)` / `SET LOCAL`).
- **Moliyaviy amallar** — tranzaksiya + cheklovlar (`CHECK (balance >= 0)`) + idempotency kaliti (2-tom 3-bob) — takroriy so‘rov ikki marta pul o‘tkazmaydi.
- **Vaqt chegaralari** — sekin yoki osilgan tranzaksiyalar DoS’ga aylanmasin.
- **Advisory qulf kalitlari** — foydalanuvchi bergan qiymatdan bevosita emas (boshqa resurs qulfini egallab olmasin); `hashtext('nom-fazosi:' || id)`.
- **Qulf kutish va xato tafsilotlari** foydalanuvchiga ko‘rsatilmaydi — `409`/`503` va qayta urinish maslahati.

::: new PostgreSQL 18–19
- **PG 19:** `REPACK (CONCURRENTLY)` — jadvalni bloklamasdan siqish (`VACUUM FULL`/`CLUSTER` o‘rniga); `pg_stat_lock` va `pg_stat_autovacuum_scores` ko‘rinishlari; avtovakuum indekslarni parallel tozalaydi va jadvallarni “ball” bo‘yicha tanlaydi; o‘qiyotgan so‘rovlar sahifalarni visibility map’da belgilay oladi; `WAIT FOR LSN`; `LISTEN/NOTIFY` tezlashdi.
- **PG 18:** asinxron I/O; OAuth autentifikatsiyasi; `md5` parollar eskirgan.
:::

## Mashqlar

Brauzerdagi baza **bitta ulanish** bilan ishlaydi — shuning uchun ikki sessiyali vaziyatlar (qulf kutish, deadlock, izolyatsiya anomaliyalari) nazariy mashqlarda; ularni kompyuteringizda ikki `psql` oynasida takrorlab ko‘ring. SQL mashqlarida buyruqlar psql kabi bajariladi: xatodan keyin ham keyingi buyruqlar davom etadi (tranzaksiya ichida esa `ROLLBACK` gacha rad etiladi).

:::: ex oson | Pul o‘tkazish
`accounts (id, owner, balance)` da `balance >= 0` cheklovi bor. 1-hisobdan 2-hisobga 300 o‘tkazing va `transfers (from_id, to_id, amount)` ga yozuv qo‘shing — uchala amal bitta tranzaksiyada.
::: ans
```sql
BEGIN;
UPDATE accounts SET balance = balance - 300 WHERE id = 1;
UPDATE accounts SET balance = balance + 300 WHERE id = 2;
INSERT INTO transfers (from_id, to_id, amount) VALUES (1, 2, 300);
COMMIT;
```
Agar 1-hisobda mablag‘ yetmasa, birinchi `UPDATE` `CHECK` ni buzadi, tranzaksiya bekor holatga o‘tadi va `COMMIT` hech narsani saqlamaydi — pul “yarim yo‘lda” qolmaydi.
:::
::::

:::: ex o‘rta | Sovg‘asiz bo‘lsa ham buyurtma
Bitta tranzaksiyada: 10-buyurtmani qo‘shing (`orders (id, customer_id)`, mijoz 1), so‘ng sovg‘a qatorini (`order_items`: mahsulot 99, 1 dona) qo‘shishga urining — bunday mahsulot yo‘q, xato **kutiladi** — sovg‘ani bekor qilib, asosiy qatorni (mahsulot 1, 2 dona) qo‘shing va saqlang. Natijada buyurtma va bitta qator bo‘lishi kerak.
::: ans
```sql
BEGIN;
INSERT INTO orders (id, customer_id) VALUES (10, 1);
SAVEPOINT gift;
INSERT INTO order_items (order_id, product_id, qty) VALUES (10, 99, 1);
ROLLBACK TO SAVEPOINT gift;
INSERT INTO order_items (order_id, product_id, qty) VALUES (10, 1, 2);
COMMIT;
```
Savepoint’siz `ROLLBACK` butun buyurtmani bekor qilardi, `ROLLBACK` siz esa tranzaksiya bekor holatda qolib, keyingi `INSERT` `25P02` bilan rad etilardi.
:::
::::

:::: ex o‘rta | transfer() — JavaScript’da
`transfer(fromId, toId, amount)` yozing: `db.transaction(async tx => …)` ichida ikki `UPDATE` va `transfers` ga yozuv. Mablag‘ yetmasa (`CHECK` buzilsa) yoki hisob topilmasa — `Error('Mablag‘ yetarli emas')` yoki `Error('Hisob topilmadi')` tashlansin va **hech narsa o‘zgarmasin**. Muvaffaqiyatda yangi balanslarni `{ from, to }` ko‘rinishida qaytaring.
::: ans
```js
async function transfer(fromId, toId, amount) {
  return db.transaction(async tx => {
    let from, to
    try {
      from = await tx.query('UPDATE accounts SET balance = balance - $2 WHERE id = $1 RETURNING balance', [fromId, amount])
    } catch (e) {
      if (e.code === '23514') throw new Error('Mablag‘ yetarli emas')
      throw e
    }
    to = await tx.query('UPDATE accounts SET balance = balance + $2 WHERE id = $1 RETURNING balance', [toId, amount])
    if (!from.rowCount || !to.rowCount) throw new Error('Hisob topilmadi')
    await tx.query('INSERT INTO transfers (from_id, to_id, amount) VALUES ($1, $2, $3)', [fromId, toId, amount])
    return { from: Number(from.rows[0].balance), to: Number(to.rows[0].balance) }
  })
}
```
`throw` `db.transaction` ichida `ROLLBACK` ga olib keladi — birinchi `UPDATE` bajarilgan bo‘lsa ham bekor bo‘ladi.
:::
::::

:::: ex o‘rta | Oxirgi mahsulot
`products (id, name, stock)` da 1-mahsulot qoldig‘i 2. Uch marta ketma-ket “bitta sotish” buyrug‘ini yozing — har biri **bitta atomar** `UPDATE`, qoldiq manfiy bo‘lmasin va yangi qoldiqni qaytarsin. Uchinchisi hech narsa o‘zgartirmasligi (0 qator) kerak.
::: ans
```sql
UPDATE products SET stock = stock - 1 WHERE id = 1 AND stock > 0 RETURNING stock;
UPDATE products SET stock = stock - 1 WHERE id = 1 AND stock > 0 RETURNING stock;
UPDATE products SET stock = stock - 1 WHERE id = 1 AND stock > 0 RETURNING stock;
```
Shart va o‘zgarish bitta buyruqda: ikki parallel so‘rov kelsa, ikkinchisi birinchisining qator qulfini kutadi va **yangi** qiymatni qayta tekshiradi (Read Committed’dagi “qayta tekshirish”). Ilova 0 qatorni “tugagan” deb ko‘rsatadi.
:::
::::

:::: ex qiyin | Optimistik tahrir
`updateTask(id, version, title)` yozing: versiya mos kelsa sarlavhani yangilab `version` ni bittaga oshirsin va `{ status: 200, task: { id, title, version } }` qaytarsin; vazifa bor-u versiya eskirgan bo‘lsa — `{ status: 409 }`; vazifa yo‘q bo‘lsa — `{ status: 404 }`. Bitta `UPDATE` bilan tekshirish va yozish.
::: ans
```js
async function updateTask(id, version, title) {
  const { rows } = await db.query(
    `UPDATE tasks SET title = $3, version = version + 1
     WHERE id = $1 AND version = $2
     RETURNING id, title, version`, [id, version, title])
  if (rows.length) return { status: 200, task: rows[0] }
  const exists = await db.query('SELECT 1 FROM tasks WHERE id = $1', [id])
  return { status: exists.rowCount ? 409 : 404 }
}
```
:::
::::

:::: ex qiyin | Navbatdan vazifa olish
`jobs (id, kind, status, priority, run_at, locked_by)` jadvalidan `claimJob(worker)` yozing: vaqti kelgan (`run_at <= now()`) `queued` vazifalardan eng ustuvorini (`priority` kichik, keyin `id`) bitta so‘rovda `running` qilib, `locked_by = worker` yozsin va `{ id, kind }` qaytarsin; bo‘lmasa — `null`. Parallel workerlar bir-birini kutmasligi uchun `FOR UPDATE SKIP LOCKED`.
::: ans
```js
async function claimJob(worker) {
  const { rows } = await db.query(
    `UPDATE jobs SET status = 'running', locked_by = $1
     WHERE id = (
       SELECT id FROM jobs
       WHERE status = 'queued' AND run_at <= now()
       ORDER BY priority, id
       FOR UPDATE SKIP LOCKED
       LIMIT 1
     )
     RETURNING id, kind`, [worker])
  return rows[0] ?? null
}
```
:::
::::

:::: ex qiyin | Tashkilotlar ko‘rinmasin (RLS)
`tasks (id, org_id, title)` tayyor, unda ikki tashkilot vazifalari bor. `taskflow_app` rolini yarating, unga `tasks` da `SELECT, INSERT, UPDATE, DELETE` huquqini bering, RLS’ni yoqing va siyosat yozing: rol faqat `current_setting('app.org_id')::int` ga teng `org_id` li qatorlarni ko‘rsin va faqat shundaylarini yoza olsin.
::: ans
```sql
CREATE ROLE taskflow_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON tasks TO taskflow_app;

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON tasks
  USING (org_id = current_setting('app.org_id')::int)
  WITH CHECK (org_id = current_setting('app.org_id')::int);
```
Tekshirish: `SET ROLE taskflow_app; SELECT set_config('app.org_id', '1', false); SELECT * FROM tasks;` — faqat 1-tashkilot. Boshqa tashkilot qatorini qo‘shish — `42501` (`new row violates row-level security policy`). Superuser (siz) siyosatni chetlab o‘tadi — shuning uchun ilova alohida rol bilan ishlaydi.
:::
::::

:::: ex o‘rta | Outbox bilan vazifa yaratish
Bitta tranzaksiyada `tasks` ga `id = 100`, `project_id = 1`, `title = 'Hisobot'` vazifasini va `outbox (aggregate, aggregate_id, type, payload)` ga `('task', 100, 'task.created', {"id": 100, "title": "Hisobot"})` hodisasini yozing. `payload` ni `jsonb_build_object` bilan yasang.
::: ans
```sql
BEGIN;
INSERT INTO tasks (id, project_id, title) VALUES (100, 1, 'Hisobot');
INSERT INTO outbox (aggregate, aggregate_id, type, payload)
VALUES ('task', 100, 'task.created', jsonb_build_object('id', 100, 'title', 'Hisobot'));
COMMIT;
```
Ilova kodida qiymatlar `$1…` parametrlar bilan beriladi va ikkala `INSERT` bitta `tx` orqali bajariladi.
:::
::::

:::: ex o‘rta | Yo‘qolgan yangilanish
Read Committed’da ikki so‘rov parallel ishlaydi. Qoldiq boshida `stock = 5`. A: `SELECT stock` → 5; B: `SELECT stock` → 5; A: `UPDATE products SET stock = 4` (5 − 1); B: `UPDATE products SET stock = 3` (5 − 2), ikkalasi `COMMIT`. Yakuniy qiymat qancha bo‘ladi, qancha bo‘lishi kerak edi? Uch xil tuzatishni yozing.
::: ans
Yakuniy `stock = 3` (B, A’ning yozganini ustidan yozdi), to‘g‘risi `2`. B’ning `UPDATE` i A’ning qulfini kutadi, lekin `SET stock = 3` — **doimiy qiymat**, eski o‘qishdan hisoblangan, shuning uchun qayta tekshirish yordam bermaydi.

1) Atomar: `UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1` — hisob bazada, yangi qiymat ustida.
2) Pessimistik: tranzaksiyada `SELECT stock FROM products WHERE id = $1 FOR UPDATE` — B A tugashini kutadi va 4 ni o‘qiydi.
3) Optimistik: `version` ustuni bilan `UPDATE … WHERE id = $1 AND version = $2` — B 0 qator oladi va qayta o‘qib urinadi (yoki `REPEATABLE READ` — B `40001` oladi va qayta uradi).
:::
::::

:::: ex qiyin | Deadlock
Ikki pul o‘tkazish parallel ishlaydi: T1 — 1-hisobdan 2-ga, T2 — 2-hisobdan 1-ga. Har biri avval “jo‘natuvchi”ni, keyin “qabul qiluvchi”ni `UPDATE` qiladi. Nima bo‘ladi, PostgreSQL buni qanday hal qiladi va kodni qanday o‘zgartirasiz?
::: ans
T1 1-qatorni qulflaydi, T2 — 2-qatorni; keyin T1 2-qatorni, T2 1-qatorni kutadi — **deadlock**. PostgreSQL `deadlock_timeout` (1 s) dan keyin aylanmani topib, tranzaksiyalardan birini `40P01` bilan bekor qiladi; ikkinchisi davom etadi.

Tuzatish: qulflarni **bir xil tartibda** olish — kichik `id` doim birinchi: tranzaksiya boshida `SELECT id FROM accounts WHERE id IN ($1, $2) ORDER BY id FOR UPDATE`, keyin ikkala `UPDATE`. Shunda T2 T1 tugashini kutadi, aylana bo‘lmaydi. Qo‘shimcha: `40P01` va `40001` ni ilovada qayta urinish.
:::
::::

:::: ex o‘rta | Shishayotgan jadval
Monitoring `tasks` jadvali 3 kunda 2 GB dan 14 GB ga o‘sganini, autovacuum esa ishlab turgan bo‘lsa-da hech narsani tozalamayotganini ko‘rsatdi. `pg_stat_activity` da bitta ulanish `idle in transaction` holatida 3 kundan beri turibdi. Bog‘liqlikni tushuntiring va qisqa hamda uzoq muddatli choralarni yozing.
::: ans
Ochiq tranzaksiyaning snapshot’i hali “tirik”: undan keyin o‘chirilgan/yangilangan qator versiyalarini u ko‘rishi mumkin, shuning uchun VACUUM ularni tozalay olmaydi — har `UPDATE` yangi versiya qo‘shadi, eskisi qoladi, jadval va indekslar shishadi.

Darhol: `SELECT pg_terminate_backend(pid)` bilan ulanishni uzish (ilova xatolarini tekshirib); keyin VACUUM o‘lik versiyalarni tozalaydi (joy qayta ishlatiladi, fayl kichraymaydi). Hajmni qaytarish — `REPACK (CONCURRENTLY)` (PG 19) yoki `pg_repack`.

Uzoq muddat: `idle_in_transaction_session_timeout = '60s'` (rol yoki baza darajasida); ilovada tranzaksiya ichida tashqi kutishlar yo‘qligi va `release()` `finally` da ekanini tekshirish; monitoringda `now() - xact_start` va `n_dead_tup` uchun ogohlantirish (12-bob).
:::
::::

::: q
1. ACID ning har bir harfi PostgreSQL’da qanday ta’minlanadi?
2. Node.js’da tranzaksiya nega `pool.connect()` bilan yoziladi; `release()` qayerda bo‘ladi?
3. MVCC qanday ishlaydi; VACUUM nima uchun kerak va uzoq tranzaksiya unga qanday xalal beradi?
4. Uch izolyatsiya darajasi va har birida qanday anomaliyalar mumkin? `40001` bilan nima qilinadi?
5. Read-modify-write poyga holatining to‘rt yechimi va har biri qachon?
6. `FOR UPDATE SKIP LOCKED` qanday ishlaydi va nima uchun navbatga mos?
7. Deadlock qanday paydo bo‘ladi va oldini qanday olasiz?
8. Tranzaksion outbox qaysi muammoni hal qiladi; nega iste’molchi idempotent bo‘lishi kerak?
9. RLS siyosatini havza bilan xavfsiz ishlatish uchun nimalarga e’tibor berasiz?
:::

::: src
- [PostgreSQL: Transactions (tutorial)](https://www.postgresql.org/docs/current/tutorial-transactions.html)
- [PostgreSQL: Concurrency Control (MVCC, izolyatsiya, qulflar)](https://www.postgresql.org/docs/current/mvcc.html)
- [PostgreSQL: Explicit Locking](https://www.postgresql.org/docs/current/explicit-locking.html)
- [PostgreSQL: Row Security Policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- [PostgreSQL: Routine Vacuuming](https://www.postgresql.org/docs/current/routine-vacuuming.html)
- [node-postgres: Transactions](https://node-postgres.com/features/transactions)
- [microservices.io: Transactional outbox](https://microservices.io/patterns/data/transactional-outbox.html)
:::
