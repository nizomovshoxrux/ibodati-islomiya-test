---
num: 3
title: Murakkab so‘rovlar: CTE, window funksiyalar, UPSERT, JSONB va qidiruv
short: Murakkab so‘rovlar
en: Queries that replace pages of application code
zone: amber
zonename: Ma’lumotlar
roadmap: 9–10-haftalar
time: 12–14 soat
versions: PostgreSQL 19 · pg_trgm · SQL/JSON
lead: Ko‘p backend’chilar SQL’dan faqat `SELECT … WHERE id = $1` ni ishlatadi, qolganini JavaScript’da sikl bilan qiladi — bazadan minglab qator olib, xotirada guruhlab, saralab, kesib. Bu bob o‘sha sikllarning o‘rnini bosadigan vositalarni beradi: `EXISTS` va ichki so‘rovlar, CTE va rekursiya, window funksiyalar (reyting, yig‘ma summa, “har guruhdan eng yaxshisi”), `LATERAL`, `UPSERT` va PG 19 ning “get or create”i, JSONB va API javobini SQL’da yig‘ish, to‘liq matnli va xatoga chidamli qidiruv, keyset sahifalash.
---

## Nega murakkab so‘rov bazada yoziladi

**Vazifasi.** Ma’lumot bazada turibdi; uni ilovaga tashib, keyin qayta ishlash — tarmoq, xotira va vaqt isrofi. 10 000 vazifadan “har loyihaning eng shoshilinch 3 tasi”ni topish uchun JS’da hammasini olib kelish kerak; SQL’da esa javob — 30 qator.

| Vazifa | JavaScript’da | SQL’da |
|---|---|---|
| Guruh bo‘yicha son | Hammasini olib `reduce` | `GROUP BY` (1-bob) |
| “Bormi?” | Ro‘yxatni olib `some` | `EXISTS` |
| Har guruhdan top-N | Hammasini olib sort + slice | Window funksiya yoki `LATERAL` |
| Daraxt (izoh javoblari) | N+1 so‘rov yoki rekursiv funksiya | `WITH RECURSIVE` |
| “Bor bo‘lsa yangila, bo‘lmasa qo‘sh” | `SELECT` + `if` + `INSERT` (poyga holati!) | `ON CONFLICT` |
| Ichma-ich JSON javob | Ko‘p so‘rov + yig‘ish | `json_agg` + `jsonb_build_object` |

Chegara ham bor: biznes qoidalari, tashqi servislar bilan ishlash va murakkab tarmoqlanish — ilovada. SQL — **ma’lumotni tanlash va shakllantirish** uchun.

## `JOIN` lar chuqurroq

1-bobdagi `INNER` va `LEFT` dan tashqari:

| Tur | Natija | Misol |
|---|---|---|
| `RIGHT JOIN` | O‘ng jadvalning hamma qatori | Kam ishlatiladi — jadvallar o‘rnini almashtirib `LEFT` yozish o‘qishga oson |
| `FULL JOIN` | Ikkala tomonning hamma qatori | Ikki ro‘yxatni solishtirish (eski va yangi narxlar) |
| `CROSS JOIN` | Har juftlik (dekart ko‘paytma) | Kunlar × loyihalar jadvali (bo‘sh kunlarni ham ko‘rsatish) |
| Self-join | Jadval o‘zi bilan | `comments c JOIN comments p ON p.id = c.parent_id` |

::: warn Diqqat
**Ko‘payish (fan-out) tuzog‘i.** Vazifani ham izohlari, ham teglari bilan bir so‘rovda `JOIN` qilsangiz, har vazifa `izohlar × teglar` marta takrorlanadi: 3 izoh va 2 tegli vazifa 6 qator bo‘ladi, `sum(estimate)` esa 6 baravar oshadi. Bir nechta “ko‘p” tomonni birlashtirganda har birini **alohida agregatlang** (ichki so‘rov yoki `LATERAL`), keyin birlashtiring.
:::

## Ichki so‘rovlar va `EXISTS`

Ichki so‘rov (subquery) — boshqa so‘rov ichidagi `SELECT`. Uch ko‘rinishi bor:

- **Skalyar** — bitta qiymat: `SELECT title, (SELECT count(*) FROM comments c WHERE c.task_id = t.id) AS izohlar FROM tasks t`.
- **Ro‘yxat** — `IN (SELECT …)`, `= ANY(…)`.
- **Mavjudlik** — `EXISTS (SELECT 1 …)`.

Tashqi qatorga murojaat qiluvchi ichki so‘rov — **korrelyatsiyalangan**: mantiqan har tashqi qator uchun bajariladi (planner ko‘pincha uni join’ga aylantiradi).

::: api EXISTS (SELECT 1 FROM … WHERE …) · NOT EXISTS ¦ PostgreSQL
Ichki so‘rov kamida bitta qator qaytarsa `true`. Qiymatlarga qaramaydi — `SELECT 1` odatiy yozuv. Birinchi mos qatorni topishi bilan to‘xtaydi.

```sql
-- Kamida bitta ochiq vazifasi bor loyihalar
SELECT p.name FROM projects p
WHERE EXISTS (SELECT 1 FROM tasks t WHERE t.project_id = p.id AND t.status <> 'done');

-- Hech qachon izoh yozmagan foydalanuvchilar
SELECT u.name FROM users u
WHERE NOT EXISTS (SELECT 1 FROM comments c WHERE c.author_id = u.id);
```

**Qachon:** “bormi/yo‘qmi” savollari, ayniqsa “yo‘q”i. **Qachon emas:** ichki jadvaldan ustunlar ham kerak bo‘lsa — `JOIN`.

**Tipik xato:** `NOT EXISTS` o‘rniga `NOT IN (SELECT author_id FROM comments)` — ichki natijada bitta `NULL` bo‘lsa, so‘rov **hech narsa** qaytarmaydi (1-bobdagi uch qiymatli mantiq). `NOT EXISTS` `NULL` lardan ta’sirlanmaydi. Yana bir xato — “bormi” uchun `count(*) > 0`: hammasini sanaydi, `EXISTS` esa birinchisida to‘xtaydi.
:::

## CTE: `WITH` bilan so‘rovni qismlarga bo‘lish

**CTE** (Common Table Expression) — so‘rov ichida nomlangan vaqtinchalik natija. Murakkab so‘rovni o‘qiladigan qadamlarga bo‘ladi:

::: api WITH nom AS (SELECT …) SELECT … FROM nom ¦ PostgreSQL
Bir yoki bir nechta nomlangan ichki so‘rovni e’lon qiladi; keyingi CTE’lar va asosiy so‘rov ularga jadval kabi murojaat qiladi. PG 12+ da oddiy CTE asosiy so‘rovga “ichiga joylashtiriladi” (inline) — tezlikda ichki so‘rovdan farqi yo‘q; `AS MATERIALIZED` — bir marta hisoblab saqlashni majburlaydi.

```sql
WITH open_tasks AS (
  SELECT * FROM tasks WHERE status <> 'done'
),
per_user AS (
  SELECT assignee_id, count(*) AS n, sum(estimate) AS hours
  FROM open_tasks
  GROUP BY assignee_id
)
SELECT u.name, p.n, p.hours
FROM per_user p JOIN users u ON u.id = p.assignee_id
ORDER BY p.hours DESC NULLS LAST;
```

**Qachon:** 3+ qadamli hisobotlar, bir natijadan ikki marta foydalanish, data-modifying so‘rovlar (pastda). **Qachon emas:** bitta oddiy filtr uchun — ortiqcha.

**Tipik xato:** PG 11 va undan oldingi versiyalardagi “CTE — optimallashtirish to‘sig‘i” maslahatiga hozir ham amal qilish. PG 12+ da bu faqat `MATERIALIZED`, rekursiv yoki ma’lumot o‘zgartiruvchi CTE uchun to‘g‘ri.
:::

**Ma’lumot o‘zgartiruvchi CTE** — bitta so‘rovda bir nechta yozish amali, hammasi bitta tranzaksiyada va bitta “surat”da:

```sql
-- Bajarilgan eski vazifalarni arxiv jadvaliga ko‘chirish — bitta buyruq
WITH moved AS (
  DELETE FROM tasks
  WHERE status = 'done' AND due_date < date '2026-01-01'
  RETURNING *
)
INSERT INTO tasks_archive SELECT * FROM moved;
```

## Rekursiv CTE: daraxtlar va graflar

::: api WITH RECURSIVE nom AS (boshlang‘ich UNION ALL rekursiv qism) ¦ PostgreSQL
Boshlang‘ich so‘rov natijasidan boshlab, rekursiv qism yangi qator qaytarmaguncha o‘zini qayta chaqiradi. Daraxtlar (izoh javoblari, kategoriyalar, tashkiliy tuzilma), graflar (vazifalar bog‘liqligi) va ketma-ketliklar uchun.

```sql
WITH RECURSIVE thread AS (
  SELECT id, parent_id, body, 0 AS depth, ARRAY[id] AS path
  FROM comments WHERE task_id = 2 AND parent_id IS NULL      -- ildiz izohlar
  UNION ALL
  SELECT c.id, c.parent_id, c.body, t.depth + 1, t.path || c.id
  FROM comments c JOIN thread t ON c.parent_id = t.id         -- ularning javoblari
)
SELECT repeat('  ', depth) || body AS izoh
FROM thread
ORDER BY path;                                                 -- daraxt tartibi
```

**Qachon:** chuqurligi oldindan noma’lum ierarxiyalar. **Qachon emas:** chuqurlik doim 1–2 bo‘lsa — oddiy join tushunarliroq.

**Tipik xato:** graf aylanma bo‘lsa (A → B → A) — cheksiz rekursiya. Himoya: `path` da id borligini tekshirish (`WHERE NOT c.id = ANY(t.path)`), chuqurlik chegarasi (`WHERE depth < 20`) yoki PG 14+ dagi `CYCLE id SET is_cycle USING path`.
:::

## Window funksiyalar

Agregat (`GROUP BY`) qatorlarni bitta qatorga **yig‘adi**. Window funksiya esa har qatorni **saqlab qoladi** va unga “oyna” — qo‘shni qatorlar guruhi bo‘yicha hisoblangan qiymatni qo‘shadi: tartib raqami, guruhdagi o‘rni, oldingi qator qiymati, yig‘ma summa.

::: fig GROUP BY va window funksiya: qatorlar yig‘iladimi yoki saqlanadimi
<!--dg:window_vs_group-->
:::

::: api funksiya() OVER (PARTITION BY … ORDER BY …) ¦ PostgreSQL
`PARTITION BY` — oynani guruhlarga bo‘ladi (yo‘q bo‘lsa — butun natija bitta oyna); `ORDER BY` — oyna ichidagi tartib. Asosiy funksiyalar:

| Funksiya | Nima qaytaradi |
|---|---|
| `row_number()` | 1, 2, 3, … (tenglarga ham turli raqam) |
| `rank()` · `dense_rank()` | Tenglar bir xil o‘rin; `rank` keyin bo‘sh joy qoldiradi (1, 1, 3), `dense_rank` — yo‘q (1, 1, 2) |
| `lag(x)` · `lead(x)` | Oldingi / keyingi qatordagi qiymat (PG 19: `IGNORE NULLS`) |
| `first_value(x)` · `last_value(x)` | Oynadagi birinchi / oxirgi |
| `sum(x)`, `count(*)`, `avg(x)` `OVER (…)` | Agregat — lekin har qatorda |

```sql
SELECT p.name AS loyiha, t.title, t.priority, t.due_date,
       row_number() OVER (PARTITION BY t.project_id ORDER BY t.priority, t.due_date) AS orin
FROM tasks t JOIN projects p ON p.id = t.project_id
WHERE t.status <> 'done';
```

**Qachon:** reyting va o‘rinlar, har guruhdan top-N, oldingi davr bilan solishtirish, yig‘ma summa, ulush (`x / sum(x) OVER ()`). **Qachon emas:** faqat guruh natijasi kerak bo‘lsa — `GROUP BY` sodda.

**Tipik xato:** window funksiyani `WHERE` da ishlatish — u `SELECT` bosqichida hisoblanadi (1-bobdagi tartib). “Top-3” uchun ichki so‘rov yoki CTE: `SELECT * FROM (… row_number() … AS rn) s WHERE rn <= 3`.
:::

**Yig‘ma summa va freym.** `ORDER BY` bor oynada agregat standart holatda “boshidan joriy qatorgacha” hisoblanadi — shuning uchun `sum(x) OVER (ORDER BY day)` yig‘ma summa beradi. Oynani aniq ko‘rsatish — **freym**: `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW` (7 kunlik siljuvchi o‘rtacha).

```sql
SELECT day, done,
       sum(done) OVER (ORDER BY day)                                          AS jami,
       round(avg(done) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), 1) AS ortacha_7
FROM daily_done;
```

::: tip Maslahat
**Bo‘sh kunlar.** Hisobotda hodisa bo‘lmagan kunlar ham ko‘rinishi kerak (grafikda chiziq uzilmasin). Kunlar ro‘yxatini `generate_series(date '2026-11-23', date '2026-11-29', interval '1 day')` bilan yarating va hodisalarni unga `LEFT JOIN` qiling — `COALESCE(count, 0)`.
:::

## `DISTINCT ON` va `LATERAL`: har guruhdan eng yaxshisi

“Har loyihaning eng yaqin muddatli vazifasi”, “har foydalanuvchining oxirgi kirishi” — eng ko‘p uchraydigan hisobot savollaridan. PostgreSQL’da uchta yo‘l bor: window funksiya (yuqorida), `DISTINCT ON` va `LATERAL`.

::: api SELECT DISTINCT ON (guruh) … ORDER BY guruh, tartib ¦ PostgreSQL
Har guruhdan **birinchi** qatorni qoldiradi; “birinchi” — `ORDER BY` dagi guruh ustunlaridan keyingi tartib bo‘yicha. PostgreSQL’ga xos, juda ixcham.

```sql
SELECT DISTINCT ON (project_id) project_id, id, title, due_date
FROM tasks
WHERE status <> 'done' AND due_date IS NOT NULL
ORDER BY project_id, due_date, id;          -- har loyihada eng yaqin muddat
```

**Qachon:** har guruhdan aynan bitta qator. **Qachon emas:** har guruhdan N ta — window yoki `LATERAL`.

**Tipik xato:** `ORDER BY` `DISTINCT ON` ifodalari bilan boshlanmasa — xato; ikkinchi tartib ustunini yozmaslik — qaysi qator qolishi tasodifiy.
:::

::: api FROM a CROSS JOIN LATERAL (SELECT … WHERE … = a.id LIMIT n) b ¦ PostgreSQL
`LATERAL` ichki so‘rovga chap tomondagi qatorlarni ko‘rish imkonini beradi — “har tashqi qator uchun shu so‘rovni bajar”. Har guruhdan top-N va har qator uchun murakkab hisob uchun.

```sql
SELECT p.name, t.title, t.priority
FROM projects p
CROSS JOIN LATERAL (
  SELECT title, priority FROM tasks
  WHERE project_id = p.id AND status <> 'done'
  ORDER BY priority, id
  LIMIT 2
) t;
-- vazifasiz loyihalar ham kerak bo‘lsa: LEFT JOIN LATERAL (…) t ON true
```

**Qachon:** top-N per group, ayniqsa `(project_id, priority)` indeksi bo‘lsa — har loyiha uchun indeksdan aynan N qator o‘qiladi (4-bob). **Tipik xato:** `CROSS JOIN LATERAL` ichki natija bo‘sh bo‘lgan tashqi qatorlarni tashlab yuboradi — kerak bo‘lsa `LEFT JOIN LATERAL … ON true`.
:::

## UPSERT: `ON CONFLICT`

“Bor bo‘lsa yangila, bo‘lmasa qo‘sh” ni ilovada `SELECT` → `if` → `INSERT/UPDATE` bilan yozish — klassik poyga holati: ikki parallel so‘rov ikkalasi “yo‘q” deb ko‘radi, biri `23505` oladi. Bazada buni **atomar** qiladigan buyruq bor.

::: api INSERT … ON CONFLICT (ustunlar) DO UPDATE SET … | DO NOTHING | DO SELECT ¦ PostgreSQL 9.5+ / 19
Noyoblik to‘qnashuvi bo‘lsa, xato o‘rniga belgilangan amal bajariladi. `EXCLUDED` — qo‘shilmoqchi bo‘lgan qator. `DO UPDATE … WHERE` — shartli yangilash. **PG 19:** `DO SELECT` — to‘qnashgan mavjud qatorni `RETURNING` da qaytaradi (“get or create” bitta so‘rovda).

```sql
-- Foydalanuvchi sozlamasi: bor bo‘lsa — yangilash
INSERT INTO user_settings (user_id, key, value)
VALUES ($1, 'theme', 'dark')
ON CONFLICT (user_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();

-- Teg: bor bo‘lsa — o‘shaning id’si, bo‘lmasa — yangisi (PG 19)
INSERT INTO labels (org_id, name) VALUES ($1, $2)
ON CONFLICT (org_id, name) DO SELECT
RETURNING id;
```

**Qachon:** sinxronlash, hisoblagichlar (`SET n = t.n + EXCLUDED.n`), idempotent import, “get or create”. Konflikt maqsadi (`(user_id, key)`) aniq noyob indeksga mos kelishi kerak.

**Tipik xato:** `DO NOTHING … RETURNING id` — to‘qnashuvda **hech narsa** qaytarmaydi (qator qo‘shilmadi). PG 18 va undan oldin “get or create” uchun: `DO UPDATE SET name = EXCLUDED.name RETURNING id` (soxta yangilash — qatorni qayta yozadi va trigger’larni chaqiradi) yoki CTE + qayta `SELECT`. PG 19 da — `DO SELECT`.
:::

`MERGE` (PG 15+, PG 17 da `RETURNING` bilan) — standart SQL’dagi kengroq variant: bir manbadan qatorlarni solishtirib, `WHEN MATCHED THEN UPDATE/DELETE`, `WHEN NOT MATCHED THEN INSERT`. Import va sinxronlash skriptlari uchun qulay; oddiy upsert uchun `ON CONFLICT` sodda va parallel yozishlarda ishonchliroq.

## To‘plam amallari

`UNION` — ikki natijani birlashtiradi va **takrorlarni olib tashlaydi** (saralash yoki xesh — qimmat); `UNION ALL` — olib tashlamaydi (tez; takror bo‘lmasligi ma’lum bo‘lsa doim shuni yozing). `INTERSECT` — ikkalasida bor; `EXCEPT` — birinchisida bor, ikkinchisida yo‘q. Ustunlar soni va turlari mos bo‘lishi kerak.

```sql
-- Faoliyat lentasi: izohlar va bajarilgan vazifalar bitta ro‘yxatda
SELECT 'izoh' AS tur, created_at AS vaqt, body AS matn FROM comments
UNION ALL
SELECT 'bajarildi', updated_at, title FROM tasks WHERE status = 'done'
ORDER BY vaqt DESC
LIMIT 20;
```

## JSONB: hujjat bazaning ichida

`jsonb` — ikkilik formatda saqlanadigan JSON: kalitlar tartiblangan, takrorlar yo‘q, tez qidiriladi va indekslanadi (GIN, 4-bob). `json` — matnni aynan saqlaydi (kam kerak).

| Operator / funksiya | Ma’nosi | Misol → natija |
|---|---|---|
| `->` · `->>` | Maydon (JSON sifatida) · maydon (matn sifatida) | `settings->>'theme'` → `dark` |
| `#>>` | Ichma-ich yo‘l | `payload #>> '{user,email}'` |
| `@>` | O‘z ichiga oladimi (indekslanadi) | `meta @> '{"source":"import"}'` |
| `?` | Kalit bormi | `meta ? 'external_id'` |
| `jsonb_build_object(k, v, …)` | Obyekt yasash | |
| `jsonb_agg(x)` · `json_agg(x)` | Qatorlarni massivga yig‘ish | |
| `jsonb_set(doc, path, value)` · `doc \|\| '{"a":1}'` | O‘zgartirish · birlashtirish | |
| `JSON_TABLE(…)` (PG 17+) | JSON’ni jadvalga aylantirish | Import uchun |

**Qachon JSONB:** sxemasi o‘zgaruvchan yoki tashqi manbadan kelgan ma’lumot (webhook payload, integratsiya sozlamalari, foydalanuvchi sozlamalari). **Qachon oddiy ustun:** filtrlanadigan, saralanadigan, bog‘lanadigan, majburiy maydonlar — ularga tur, cheklov, FK va statistikalar kerak.

::: api jsonb_build_object(…) · json_agg(…) — javobni SQL’da yig‘ish ¦ PostgreSQL
Ichma-ich JSON javobni bitta so‘rovda tayyorlaydi — “loyiha va uning vazifalari” uchun N+1 so‘rov o‘rniga bittasi.

```sql
SELECT jsonb_build_object(
  'id', p.id,
  'name', p.name,
  'tasks', COALESCE(
    (SELECT json_agg(json_build_object('id', t.id, 'title', t.title, 'status', t.status) ORDER BY t.id)
     FROM tasks t WHERE t.project_id = p.id),
    '[]')
) AS project
FROM projects p
WHERE p.id = $1;
```

**Qachon:** o‘qish uchun “og‘ir” endpoint’lar, eksport, BFF. **Qachon emas:** javob shakli ilovada ko‘p o‘zgarsa yoki ORM bu ishni yaxshi qilsa — SQL’dagi JSON qurilishi o‘qish va testlashga qiyinroq.

**Tipik xato:** `json_agg` bo‘sh to‘plamda `NULL` qaytaradi, `[]` emas — `COALESCE(…, '[]')`. `jsonb_agg` esa kalit tartibini o‘zgartiradi; tartib muhim bo‘lsa — `json_agg`.
:::

## Matn qidiruvi

`ILIKE '%so‘z%'` kichik jadvallarda yetadi, lekin oddiy indeksni ishlata olmaydi va “hisobotlar” so‘roviga “hisobot” topmaydi. PostgreSQL’da ikki kuchli vosita bor:

**1. To‘liq matnli qidiruv (FTS).** Matn **leksemalar** vektoriga (`tsvector`) aylantiriladi, so‘rov — `tsquery` ga; mos kelishi `@@` operatori bilan tekshiriladi, natija `ts_rank` bilan tartiblanadi.

::: api to_tsvector(konfig, matn) @@ websearch_to_tsquery(konfig, so‘rov) ¦ PostgreSQL
`to_tsvector` matnni so‘zlarga bo‘lib normallashtiradi; `websearch_to_tsquery` foydalanuvchi yozgan qatorni (qo‘shtirnoq, `-so‘z`, `or`) xavfsiz so‘rovga aylantiradi. `setweight` — sarlavhaga tavsifdan ko‘ra ko‘proq og‘irlik.

```sql
ALTER TABLE tasks ADD COLUMN search tsvector GENERATED ALWAYS AS (
  setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
  setweight(to_tsvector('simple', coalesce(description, '')), 'B')
) STORED;
CREATE INDEX tasks_search_idx ON tasks USING gin (search);

SELECT id, title, ts_rank(search, q) AS rank
FROM tasks, websearch_to_tsquery('simple', $1) q
WHERE search @@ q
ORDER BY rank DESC, id
LIMIT 20;
```

**Qachon:** ko‘p so‘zli qidiruv, natijani moslik bo‘yicha tartiblash. **Konfiguratsiya:** PostgreSQL’da o‘zbek tili lug‘ati yo‘q — `simple` (faqat kichik harfga o‘tkazadi) ishlatiladi; qo‘shimchalarni (`-lar`, `-ni`) hisobga olish uchun prefiks qidiruvi (`to_tsquery('simple', 'hisobot:*')`) yoki trigram.

**Tipik xato:** foydalanuvchi matnini `to_tsquery` ga to‘g‘ridan-to‘g‘ri berish — `&`, `|`, `(` belgilari sintaksis xatosi beradi. Foydalanuvchi kiritmasi uchun — `websearch_to_tsquery` yoki `plainto_tsquery`.
:::

**2. Trigram (`pg_trgm`).** Matnni uch harfli bo‘laklarga ajratib o‘xshashlikni o‘lchaydi: xatoli yozuvlar (`hisbot` → `hisobot`), `ILIKE '%…%'` ni indeks bilan tezlashtirish (GIN `gin_trgm_ops`), avtoto‘ldirish.

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX tasks_title_trgm ON tasks USING gin (title gin_trgm_ops);

SELECT title, similarity(title, $1) AS sim
FROM tasks
WHERE title % $1                     -- o‘xshashlik chegarasidan (0.3) yuqori
ORDER BY sim DESC
LIMIT 10;
```

## Keyset sahifalash

`OFFSET 100000` — baza 100 000 qatorni o‘qib tashlab yuboradi, sahifalar orasida qo‘shilgan/o‘chirilgan qatorlar esa takror yoki tushib qolishga olib keladi. **Keyset** (cursor) sahifalash oxirgi ko‘rilgan qatorning kalitidan davom etadi.

::: api WHERE (ustun, id) < ($1, $2) ORDER BY ustun DESC, id DESC LIMIT n ¦ PostgreSQL
Qator konstruktori bilan solishtirish: `(a, b) < (x, y)` — avval `a`, teng bo‘lsa `b` bo‘yicha. Tartib noyob bo‘lishi uchun oxirida `id`. `(created_at, id)` bo‘yicha indeks bo‘lsa, har sahifa — indeksdan aynan `n` qator.

```sql
-- 1-sahifa
SELECT id, title, created_at FROM tasks ORDER BY created_at DESC, id DESC LIMIT 20;
-- keyingi sahifa: oxirgi qatorning (created_at, id) qiymatlari bilan
SELECT id, title, created_at FROM tasks
WHERE (created_at, id) < ($1, $2)
ORDER BY created_at DESC, id DESC
LIMIT 20;
```

**Qachon:** cheksiz lenta, API ro‘yxatlari, eksport (2-tom 3-bobdagi cursor pagination’ning SQL tomoni). **Qachon emas:** “7-sahifaga o‘tish” kerak bo‘lsa — offset (kichik jadvallarda).

**Tipik xato:** tartib yo‘nalishi va solishtirish belgisi mos emas (`DESC` + `>`), yoki aralash yo‘nalish (`created_at DESC, id ASC`) — qator konstruktori bilan yozib bo‘lmaydi. Ilovada keyingi sahifa borligini bilish uchun `LIMIT n + 1`.
:::

## View va materialized view

**View** — saqlangan so‘rov: har murojaatda qayta bajariladi, ma’lumot saqlamaydi. Murakkab join’larni yashirish, huquqlarni cheklash (faqat ba’zi ustunlar) va soft delete filtri (`active_projects`) uchun.

**Materialized view** — natija diskda saqlanadi va `REFRESH` bilan yangilanadi. Og‘ir hisobotlar (dashboard statistikasi) uchun: o‘qish bir zumda, ma’lumot biroz eskiradi.

```sql
CREATE MATERIALIZED VIEW project_stats AS
SELECT project_id, count(*) AS total, count(*) FILTER (WHERE status = 'done') AS done
FROM tasks GROUP BY project_id;
CREATE UNIQUE INDEX ON project_stats (project_id);        -- CONCURRENTLY uchun shart
REFRESH MATERIALIZED VIEW CONCURRENTLY project_stats;      -- o‘qishlarni bloklamaydi (navbatdan, har 5 daqiqada)
```

::: rare
- **`GROUPING SETS`, `ROLLUP`, `CUBE`** — bitta so‘rovda bir nechta darajadagi jamlar (loyiha bo‘yicha + umumiy). [Hujjat](https://www.postgresql.org/docs/current/queries-table-expressions.html#QUERIES-GROUPING-SETS)
- **`MERGE … RETURNING merge_action()`** (PG 17+) — import/sinxron skriptlari. [Hujjat](https://www.postgresql.org/docs/current/sql-merge.html)
- **`JSON_TABLE`** (PG 17+) — JSON hujjatni jadvalga aylantirish. [Hujjat](https://www.postgresql.org/docs/current/functions-json.html#FUNCTIONS-SQLJSON-TABLE)
- **`SEARCH DEPTH/BREADTH FIRST`, `CYCLE`** (PG 14+) — rekursiv CTE’da tartib va aylanmani aniqlash.
- **`TABLESAMPLE`** — katta jadvaldan tasodifiy namuna (taxminiy statistika).
- **`crosstab`** (`tablefunc`) — pivot jadval; ko‘pincha `count(*) FILTER (…)` bilan ham bo‘ladi.
- **`string_agg(x, ', ' ORDER BY x)`**, **`array_agg`** — qatorlarni matn yoki massivga yig‘ish.
:::

## Muqobillar

| Vosita | Kuchli tomoni | Zaif tomoni | Qachon |
|---|---|---|---|
| **SQL (shu bob)** | Ma’lumot yonida, bitta so‘rov, tranzaksiyaviy | Murakkab SQL’ni o‘qish va o‘zgartirish qiyinroq | Hisobotlar, top-N, upsert, qidiruv |
| **ORM/query builder** (Prisma, Drizzle, Kysely) | Tiplar, kompozitsiya | Window, rekursiya, `LATERAL` — ko‘pincha raw SQL | Oddiy CRUD; murakkabi — TypedSQL yoki `sql` tegi (6-bob) |
| **Ilovada qayta ishlash** | Har qanday mantiq | Tarmoq va xotira, N+1 | Kichik ma’lumot, murakkab biznes qoida |
| **Qidiruv dvigateli** (Meilisearch, Typesense, OpenSearch) | Xatoga chidamlilik, facet’lar, tillar, tez | Alohida tizim, sinxronlash | Qidiruv — mahsulotning markaziy qismi |
| **Analitik baza** (ClickHouse, DuckDB) | Milliardlab qatorda agregatlar | Tranzaksiyaviy emas, ETL kerak | Katta hisobot va analitika |

## Tipik xatolar

1. **Fan-out** — bir nechta “ko‘p” jadvalni birga `JOIN` qilib `sum`/`count` — natija ko‘payadi.
2. **`NOT IN` + `NULL`** — `NOT EXISTS` yozing.
3. **Window funksiyani `WHERE` da** — ichki so‘rov kerak.
4. **`DISTINCT ON` da to‘liq bo‘lmagan `ORDER BY`** — qaysi qator qolishi tasodifiy.
5. **Check-then-insert** — `ON CONFLICT` o‘rniga `SELECT` + `INSERT`.
6. **`DO NOTHING RETURNING`** to‘qnashuvda bo‘sh natija berishini unutish.
7. **`json_agg` bo‘sh to‘plamda `NULL`** — `COALESCE(…, '[]')`.
8. **Foydalanuvchi matni `to_tsquery` ga** — sintaksis xatolari; `websearch_to_tsquery`.
9. **`UNION` o‘rniga `UNION ALL` kerak bo‘lgan joyda** — ortiqcha saralash.
10. **Katta `OFFSET`** — keyset sahifalash.

## Xavfsizlik

- **Dinamik `ORDER BY` va ustun nomlari** — faqat oq ro‘yxatdan; qiymat — `$n` parametr.
- **`LIKE` ga foydalanuvchi matni** — `%` va `_` belgilari wildcard: `foo%` hamma narsani topadi. Ekranlang (`replace` yoki `LIKE $1 ESCAPE '\'`) yoki FTS/trigram ishlating.
- **Regex (`~`) foydalanuvchidan** — og‘ir naqsh CPU’ni band qiladi (ReDoS); `statement_timeout` bilan cheklang.
- **SQL’da qurilgan JSON** ham API javobi — unga parol xeshi kabi maydonlar tushmasin; ustunlarni aniq sanang.
- **Hisobot so‘rovlari** — alohida faqat o‘qish roli va replikada; `statement_timeout` (masalan, 5 s) og‘ir so‘rov bazani bosib qolmasligi uchun.
- **Materialized view** huquqlari ham alohida: unga kirish asosiy jadvallardagi RLS’ni chetlab o‘tishi mumkin (5-bob).

::: new PostgreSQL 17–19
- **PG 19:** `INSERT … ON CONFLICT DO SELECT`; `lead/lag/first_value/last_value/nth_value … IGNORE NULLS`; SQL/JSON path’da matn metodlari (`lower()`, `replace()`, `split_part()`); `NOT IN` → anti-join (NULL bo‘lmasa); join’dan oldin agregatsiya (`enable_eager_aggregate`).
- **PG 18:** `RETURNING old.*, new.*`; B-tree “skip scan” (tarkibiy indeksning birinchi ustuni shartsiz ham ishlatiladi — 4-bob).
- **PG 17:** `JSON_TABLE`, `JSON_QUERY/JSON_VALUE/JSON_EXISTS`; `MERGE … RETURNING`.
:::

## Mashqlar

Jadvallar: 1-bobdagi `users`, `projects`, `tasks`, qo‘shimcha ravishda `comments (id, task_id, author_id, parent_id, body, created_at)` — `parent_id` javob berilgan izoh, `labels (id, name)` va `task_labels (task_id, label_id)`.

:::: ex oson | Jim a’zolar
Hech qachon izoh yozmagan foydalanuvchilarning `name` ustunini alifbo tartibida chiqaring. `NOT EXISTS` bilan yozing.
::: ans
```sql
SELECT u.name
FROM users u
WHERE NOT EXISTS (SELECT 1 FROM comments c WHERE c.author_id = u.id)
ORDER BY u.name;
```
:::
::::

:::: ex o‘rta | Har loyihaning eng yaqin muddati
Har loyiha uchun muddati bor ochiq vazifalardan eng yaqin muddatlisini toping: `loyiha` (nomi), `title`, `due_date`. Muddat teng bo‘lsa — kichik `id`. Loyiha nomi bo‘yicha tartiblang. `DISTINCT ON` dan foydalaning.
::: ans
```sql
SELECT * FROM (
  SELECT DISTINCT ON (p.id) p.name AS loyiha, t.title, t.due_date
  FROM tasks t
  JOIN projects p ON p.id = t.project_id
  WHERE t.status <> 'done' AND t.due_date IS NOT NULL
  ORDER BY p.id, t.due_date, t.id
) s
ORDER BY loyiha;
```
`DISTINCT ON` ning o‘z `ORDER BY` si guruh ustunidan boshlanishi shart — boshqa tartib kerak bo‘lsa, natijani ichki so‘rovga o‘rab qayta tartiblanadi.
:::
::::

:::: ex o‘rta | Ijrochilar reytingi
Bajarilgan vazifalar soni bo‘yicha ijrochilar reytingi: `orin` (`dense_rank`), `name`, `bajarilgan`. Bajarilgan vazifasi yo‘qlar chiqmasin. Tartib: `orin`, keyin `name`.
::: ans
```sql
SELECT dense_rank() OVER (ORDER BY count(*) DESC) AS orin,
       u.name,
       count(*) AS bajarilgan
FROM tasks t
JOIN users u ON u.id = t.assignee_id
WHERE t.status = 'done'
GROUP BY u.id, u.name
ORDER BY orin, u.name;
```
Window funksiya `GROUP BY` dan keyin hisoblanadi, shuning uchun `count(*)` ni uning ichida ishlatish mumkin.
:::
::::

:::: ex o‘rta | Kunlik bajarilganlar va yig‘ma jami
`task_events (task_id, kind, at timestamptz)` jadvalida `kind = 'done'` hodisalari bor. 2026-11-23 dan 2026-11-29 gacha **har kun** uchun (hodisa bo‘lmagan kunlar ham): `kun` (`date`), `bajarildi` (soni) va `jami` (shu kungacha yig‘ma). Kun — Toshkent vaqti bo‘yicha.
::: ans
```sql
WITH days AS (
  SELECT d::date AS kun
  FROM generate_series(date '2026-11-23', date '2026-11-29', interval '1 day') d
), done AS (
  SELECT (at AT TIME ZONE 'Asia/Tashkent')::date AS kun, count(*) AS n
  FROM task_events
  WHERE kind = 'done'
  GROUP BY 1
)
SELECT d.kun,
       COALESCE(x.n, 0) AS bajarildi,
       sum(COALESCE(x.n, 0)) OVER (ORDER BY d.kun) AS jami
FROM days d
LEFT JOIN done x ON x.kun = d.kun
ORDER BY d.kun;
```
`at AT TIME ZONE 'Asia/Tashkent'` — vaqt nuqtasini Toshkent devor soatiga aylantiradi; usiz kun chegarasi sessiya zonasiga bog‘liq bo‘lib qoladi.
:::
::::

:::: ex o‘rta | Sozlamalar: upsert
`user_settings (user_id, key, value, updated_at)` da `(user_id, key)` noyob. Uchta buyruq yozing: 1-foydalanuvchi uchun `theme = 'dark'` va `lang = 'uz'`, keyin `theme = 'light'` — oxirgisi mavjud qatorni yangilasin (`updated_at` ham). Har biri `ON CONFLICT` bilan.
::: ans
```sql
INSERT INTO user_settings (user_id, key, value) VALUES (1, 'theme', 'dark')
ON CONFLICT (user_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
INSERT INTO user_settings (user_id, key, value) VALUES (1, 'lang', 'uz')
ON CONFLICT (user_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
INSERT INTO user_settings (user_id, key, value) VALUES (1, 'theme', 'light')
ON CONFLICT (user_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
```
:::
::::

:::: ex o‘rta | Get or create (PG 19)
`labels (id identity, name noyob)` da `backend` tegi bor. Bitta `INSERT` bilan `backend` tegining `id` sini oling: bor bo‘lsa — mavjudini, yo‘q bo‘lsa — yangisini. Keyin xuddi shunday `devops` uchun. Ikkalasi ham `id` ni qaytarsin.
::: ans
```sql
INSERT INTO labels (name) VALUES ('backend')
ON CONFLICT (name) DO SELECT
RETURNING id, name;

INSERT INTO labels (name) VALUES ('devops')
ON CONFLICT (name) DO SELECT
RETURNING id, name;
```
`DO NOTHING RETURNING` birinchi holatda bo‘sh natija berardi. Identity ketma-ketligi to‘qnashuvda ham bitta raqamni “yeydi” — `id` larda bo‘shliq paydo bo‘lishi normal.
:::
::::

:::: ex qiyin | Izohlar daraxti
2-vazifaning izohlarini daraxt tartibida chiqaring: `id`, `chuqurlik` (ildiz — 0) va `body`. Tartib: har izohdan keyin uning javoblari (chuqurlik bo‘yicha birinchi), bir darajadagilar `id` bo‘yicha.
::: ans
```sql
WITH RECURSIVE thread AS (
  SELECT id, body, 0 AS chuqurlik, ARRAY[id] AS path
  FROM comments
  WHERE task_id = 2 AND parent_id IS NULL
  UNION ALL
  SELECT c.id, c.body, t.chuqurlik + 1, t.path || c.id
  FROM comments c
  JOIN thread t ON c.parent_id = t.id
)
SELECT id, chuqurlik, body
FROM thread
ORDER BY path;
```
`path` massivini solishtirish elementma-element bo‘ladi — `{1,2,3}` `{1,4}` dan oldin keladi, ya’ni daraxtning “chuqurlik bo‘yicha” tartibi.
:::
::::

:::: ex qiyin | Har loyihadan 2 ta
Har loyihadan eng shoshilinch 2 ta ochiq vazifa (`priority`, keyin `id` bo‘yicha): `loyiha`, `title`, `priority`. Ochiq vazifasi yo‘q loyiha chiqmasin. Tartib: loyiha nomi, keyin `priority`, `title`.
::: ans
```sql
SELECT p.name AS loyiha, t.title, t.priority
FROM projects p
CROSS JOIN LATERAL (
  SELECT title, priority FROM tasks
  WHERE project_id = p.id AND status <> 'done'
  ORDER BY priority, id
  LIMIT 2
) t
ORDER BY loyiha, t.priority, t.title;
```
Muqobil — `row_number() OVER (PARTITION BY project_id ORDER BY priority, id) AS rn` va tashqi `WHERE rn <= 2`.
:::
::::

:::: ex o‘rta | Javob SQL’da yig‘iladi
1-loyiha uchun bitta qator, bitta ustun — `project`: `{"id": 1, "name": "…", "tasks": [{"id": …, "title": …, "status": …}, …]}`, vazifalar `id` tartibida. Vazifasiz loyiha uchun `tasks` — bo‘sh massiv bo‘lishi kerak (4-loyihada tekshiring: alohida ikkinchi so‘rov ham yozing).
::: ans
```sql
SELECT jsonb_build_object(
  'id', p.id,
  'name', p.name,
  'tasks', COALESCE(
    (SELECT json_agg(json_build_object('id', t.id, 'title', t.title, 'status', t.status) ORDER BY t.id)
     FROM tasks t WHERE t.project_id = p.id),
    '[]')
) AS project
FROM projects p
WHERE p.id = 1;
-- xuddi shu so‘rov WHERE p.id = 4 bilan
```
:::
::::

:::: ex o‘rta | Vazifalardan qidirish
Bu mashqdagi `tasks (id, title, description)` jadvaliga `search tsvector` generated ustun qo‘shing (`simple` konfiguratsiyasi, `title` — `A` og‘irlik, `description` — `B`) va GIN indeks. Keyin foydalanuvchi yozgan **`hisobot eksport`** so‘rovi bo‘yicha qidiring (`websearch_to_tsquery`, ikkala so‘z ham bo‘lishi shart): `id`, `title`, moslik bo‘yicha kamayish, keyin `id`.
::: ans
```sql
ALTER TABLE tasks ADD COLUMN search tsvector GENERATED ALWAYS AS (
  setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
  setweight(to_tsvector('simple', coalesce(description, '')), 'B')
) STORED;
CREATE INDEX tasks_search_idx ON tasks USING gin (search);

SELECT id, title
FROM tasks, websearch_to_tsquery('simple', 'hisobot eksport') q
WHERE search @@ q
ORDER BY ts_rank(search, q) DESC, id;
```
:::
::::

:::: ex qiyin | Keyset: keyingi sahifa
JavaScript’da `listTasks({ limit = 3, after })` yozing: vazifalar `due_date` bo‘yicha (muddatsizlar chiqmaydi), teng bo‘lsa `id` bo‘yicha, o‘sish tartibida. `after` — oldingi javobdagi `nextCursor` (`{ due, id }` obyekti yoki `undefined`). Javob: `{ items: [{ id, title, due }], nextCursor }`; oxirgi sahifada `nextCursor` — `null`. `OFFSET` ishlatmang; `due` — `'YYYY-MM-DD'` satri.
::: ans
```js
async function listTasks({ limit = 3, after } = {}) {
  const values = [limit + 1]
  let where = 'due_date IS NOT NULL'
  if (after) {
    values.push(after.due, after.id)
    where += ' AND (due_date, id) > ($2::date, $3)'
  }
  const { rows } = await db.query(
    `SELECT id, title, to_char(due_date, 'YYYY-MM-DD') AS due
     FROM tasks WHERE ${where}
     ORDER BY due_date, id
     LIMIT $1`, values)
  const items = rows.slice(0, limit)
  const last = items[items.length - 1]
  return { items, nextCursor: rows.length > limit ? { due: last.due, id: last.id } : null }
}
```
`limit + 1` ta olib, ortiqchasi bormi — keyingi sahifa borligini bildiradi (alohida `COUNT` siz). API’da cursor odatda base64url matn bo‘lib boradi (2-tom 3-bob).
:::
::::

:::: ex o‘rta | Ko‘payish xatosini tuzating
Hisobot har loyiha uchun izohlar soni va vazifalar baholari yig‘indisini ko‘rsatishi kerak edi, lekin raqamlar noto‘g‘ri. Xatoni toping va to‘g‘ri so‘rov yozing (`loyiha`, `soat`, `izohlar`; loyiha nomi bo‘yicha; vazifasiz loyiha — `0` va `0`).

```sql
SELECT p.name AS loyiha, COALESCE(sum(t.estimate), 0) AS soat, count(c.id) AS izohlar
FROM projects p
LEFT JOIN tasks t ON t.project_id = p.id
LEFT JOIN comments c ON c.task_id = t.id
GROUP BY p.id, p.name
ORDER BY p.name;
```
::: ans
Har vazifa izohlari soniga ko‘payadi: 3 izohli vazifaning bahosi `sum` ga 3 marta kiradi. Har “ko‘p” tomonni alohida agregatlang:

```sql
SELECT p.name AS loyiha,
       COALESCE((SELECT sum(estimate) FROM tasks t WHERE t.project_id = p.id), 0) AS soat,
       (SELECT count(*) FROM comments c JOIN tasks t ON t.id = c.task_id WHERE t.project_id = p.id) AS izohlar
FROM projects p
ORDER BY p.name;
```
:::
::::

:::: ex qiyin | Bir buyruqda arxivlash
`tasks_archive` jadvali `tasks` bilan bir xil tuzilmada (`archived_at` ustuni qo‘shimcha, standart `now()`). Bajarilgan va muddati 2026-11-26 dan oldin bo‘lgan vazifalarni bitta SQL buyrug‘ida `tasks` dan o‘chirib `tasks_archive` ga ko‘chiring va ko‘chirilganlar `id` larini qaytaring.
::: ans
```sql
WITH moved AS (
  DELETE FROM tasks
  WHERE status = 'done' AND due_date < date '2026-11-26'
  RETURNING id, project_id, title, status, priority, assignee_id, due_date, estimate, created_at
), ins AS (
  INSERT INTO tasks_archive (id, project_id, title, status, priority, assignee_id, due_date, estimate, created_at)
  SELECT * FROM moved
  RETURNING id
)
SELECT id FROM ins ORDER BY id;
```
O‘chirish va qo‘shish bitta buyruq — bitta tranzaksiya: oraliqda xato bo‘lsa, hech narsa o‘zgarmaydi. Ustunlarni aniq sanash — jadvallarga ustun qo‘shilganda ham ishlaydi.
:::
::::

::: q
1. `EXISTS` va `IN` farqi; nega `NOT IN` xavfli?
2. CTE qachon “inline” qilinadi, `MATERIALIZED` nimani o‘zgartiradi? Ma’lumot o‘zgartiruvchi CTE nima beradi?
3. Rekursiv CTE qanday ishlaydi va aylanmadan qanday himoyalanasiz?
4. Window funksiya va `GROUP BY` farqi; `rank` va `dense_rank` farqi; freym nima?
5. “Har guruhdan top-N” ning uch usuli va har birining afzalligi.
6. `ON CONFLICT DO UPDATE/DO NOTHING/DO SELECT` — har biri qachon; `EXCLUDED` nima?
7. JSONB qachon to‘g‘ri tanlov va qachon oddiy ustun kerak?
8. FTS va trigram farqi; o‘zbek matni uchun qaysi konfiguratsiya va nega?
9. Keyset sahifalash qanday ishlaydi va offset’dan nimasi bilan yaxshi?
:::

::: src
- [PostgreSQL: Subquery Expressions](https://www.postgresql.org/docs/current/functions-subquery.html)
- [PostgreSQL: WITH Queries (CTE)](https://www.postgresql.org/docs/current/queries-with.html)
- [PostgreSQL: Window Functions](https://www.postgresql.org/docs/current/tutorial-window.html)
- [PostgreSQL: INSERT … ON CONFLICT](https://www.postgresql.org/docs/19/sql-insert.html#SQL-ON-CONFLICT)
- [PostgreSQL: JSON Functions and Operators](https://www.postgresql.org/docs/current/functions-json.html)
- [PostgreSQL: Full Text Search](https://www.postgresql.org/docs/current/textsearch.html)
- [PostgreSQL: pg_trgm](https://www.postgresql.org/docs/current/pgtrgm.html)
- [Use The Index, Luke: Paging Through Results](https://use-the-index-luke.com/no-offset)
:::
