---
num: 1
title: SQL asoslari: jadvallar, so‘rovlar va agregatlar
short: SQL asoslari
en: Relational model and everyday SQL
zone: amber
zonename: Ma’lumotlar
roadmap: 9-hafta
time: 10–12 soat
versions: PostgreSQL 19 (18 ham) · psql · node-postgres 8
lead: SQL — ma’lumot bilan gaplashish tili, va u 50 yildan beri deyarli o‘zgarmagan, chunki juda yaxshi ishlaydi. Siz “nima kerak”ligini yozasiz, baza esa “qanday topish”ni o‘zi hal qiladi. Bu bob PostgreSQL’da kundalik ishning hammasini beradi: jadval yaratish, qo‘shish, o‘qish, o‘zgartirish, o‘chirish, `NULL` ning g‘alati mantiqi, agregatlar va `GROUP BY`, `JOIN` asoslari va Node.js’dan xavfsiz so‘rov yuborish. Hamma misollar TaskFlow jadvallarida, mashqlar esa brauzerdagi haqiqiy PostgreSQL 19 da.
---

## Relyatsion model: jadval, qator, kalit

**Vazifasi.** Relyatsion baza ma’lumotni **jadvallarda** saqlaydi: har **qator** — bitta narsa (bitta vazifa, bitta foydalanuvchi), har **ustun** — uning bitta xususiyati, aniq **tur** bilan. Jadvallar bir-biri bilan **kalitlar** orqali bog‘lanadi: `tasks.project_id` qiymati `projects.id` dagi qaysidir qatorga ishora qiladi.

```text
projects                         tasks
┌────┬──────────────┐            ┌────┬────────────┬───────────────┬─────────────┐
│ id │ name         │            │ id │ project_id │ title         │ status      │
├────┼──────────────┤            ├────┼────────────┼───────────────┼─────────────┤
│  1 │ Mobil ilova  │◀───────────│  1 │          1 │ Login ekrani  │ done        │
│  2 │ Veb sayt     │◀──┐        │  2 │          1 │ Push xabarlar │ in_progress │
└────┴──────────────┘   └────────│  4 │          2 │ Bosh sahifa   │ done        │
  PRIMARY KEY: id                 └────┴────────────┴───────────────┴─────────────┘
                                    FOREIGN KEY: project_id → projects(id)
```

Uchta asosiy g‘oya:

- **Har qator kalit bilan aniqlanadi** (`PRIMARY KEY`) — bir xil ikki qator bo‘lmaydi, har qatorga aniq murojaat qilish mumkin.
- **Bog‘lanish — qiymat orqali**, ko‘rsatkich (pointer) orqali emas. Shuning uchun ma’lumotni istalgan tomondan so‘rash mumkin: “loyihaning vazifalari” ham, “vazifaning loyihasi” ham.
- **So‘rov deklarativ**: “`status = 'todo'` bo‘lgan vazifalarni ber” deysiz, baza qaysi indeks va qaysi tartibda o‘qishni o‘zi tanlaydi (4-bob).

**Qachon relyatsion baza.** Ma’lumotlar orasida bog‘lanish bor, to‘g‘rilik muhim (pul, buyurtma, ruxsat), turli so‘rovlar kerak bo‘ladi — ya’ni deyarli har biznes ilovada. PostgreSQL bundan tashqari JSONB (hujjatlar), to‘liq matnli qidiruv, geoma’lumot (PostGIS) va vektorlarni (pgvector, 4-tom) ham biladi — ko‘p loyihada ikkinchi baza kerak bo‘lmaydi.

## PostgreSQL bilan tanishuv

Eng tez yo‘l — Docker:

```sh
docker run --name pg -e POSTGRES_PASSWORD=dev -p 127.0.0.1:5432:5432 -d postgres:19
docker exec -it pg psql -U postgres          # konteyner ichidagi psql
psql "postgres://postgres:dev@localhost:5432/postgres"   # yoki kompyuterdagi psql bilan
```

PostgreSQL serverida bir nechta **baza** (database) bo‘ladi, bazada — **sxemalar** (standart: `public`), sxemada — jadvallar, view’lar, funksiyalar. Ilova odatda bitta bazaga, o‘zining foydalanuvchisi (roli) bilan ulanadi.

::: api psql — meta-buyruqlar ¦ terminal klienti
`psql` SQL’dan tashqari teskari chiziq (`\`) bilan boshlanadigan o‘z buyruqlarini tushunadi. Ular serverga yuborilmaydi — klientning o‘zi bajaradi.

| Buyruq | Nima qiladi |
|---|---|
| `\l` · `\c baza` | bazalar ro‘yxati · boshqa bazaga ulanish |
| `\dt` · `\d tasks` | jadvallar · jadval tuzilmasi (ustunlar, indekslar, cheklovlar) |
| `\x auto` | keng natijani “ustun: qiymat” ko‘rinishida chiqarish |
| `\timing on` | har so‘rov vaqtini ko‘rsatish |
| `\i fayl.sql` · `\e` | fayldan bajarish · so‘rovni muharrirda tahrirlash |
| `\copy tasks TO 'tasks.csv' CSV HEADER` | klient kompyuteriga eksport |
| `\q` | chiqish |

```text
qollanma=# \d tasks
                         Table "public.tasks"
   Column    |  Type   | Nullable |      Default
-------------+---------+----------+-------------------
 id          | integer | not null |
 status      | text    | not null | 'todo'::text
 ...
Indexes:
    "tasks_pkey" PRIMARY KEY, btree (id)
```

**Qachon:** har kuni — sxemani tez ko‘rish, so‘rovni sinash, production’da muammoni tekshirish. **Tipik xato:** psql’da `;` ni unutish — so‘rov yuborilmaydi, satr boshidagi taklif `=#` dan `-#` ga o‘zgaradi (davom kutilmoqda).
:::

GUI klientlar (DBeaver, pgAdmin, DataGrip, TablePlus) ham bir xil ishni qiladi — sxemani daraxt ko‘rinishida ko‘rish va natijani jadvalda tahrirlash uchun qulay. Production bazasiga GUI bilan ulanganda **faqat o‘qish huquqli rol** ishlating.

## Ma’lumot turlari

To‘g‘ri tur — bepul validatsiya va to‘g‘ri saralash. PostgreSQL turlari ko‘p; ishda kerak bo‘ladiganlari:

| Ma’lumot | Tur | Izoh |
|---|---|---|
| Matn | `text` | Uzunlik chegarasi kerak bo‘lsa — `CHECK (length(x) <= 200)`; `varchar(n)` ham bor, tezlik farqi yo‘q |
| Butun son | `integer` (4 bayt), `bigint` (8 bayt) | ID va hisoblagichlar uchun — `bigint` (2 mlrd chegarasi tez keladi) |
| Pul, aniq kasr | `numeric(12,2)` | **Hech qachon `real`/`double precision` emas** — `0.1 + 0.2 ≠ 0.3` |
| Taxminiy kasr | `double precision` | O‘lchovlar, ilmiy hisob |
| Ha/yo‘q | `boolean` | `true`, `false` va `NULL` |
| Sana | `date` | Tug‘ilgan kun, muddat — vaqtsiz |
| Vaqt nuqtasi | **`timestamptz`** | UTC’da saqlanadi, sessiya zonasida ko‘rsatiladi; `timestamp` (zonasiz) deyarli har doim xato tanlov |
| Davomiylik | `interval` | `now() - created_at`, `'3 days'` |
| Identifikator | `uuid` | `uuidv7()` (PG 18+) — vaqt bo‘yicha tartiblangan, indeksga qulay (2-bob) |
| Hujjat | `jsonb` | Tuzilmasi o‘zgaruvchan qism; asosiy maydonlar — oddiy ustun (3-bob) |
| Ro‘yxat | `text[]`, `int[]` | Kichik ro‘yxatlar (teglar); bog‘lanishli ma’lumot uchun — alohida jadval |

::: warn Diqqat
**`timestamp` va `timestamptz` farqi.** `timestamp` — “devordagi soat” raqamlari, zona ma’lumotisiz: Toshkentdagi server `10:00` deb yozadi, Londondagi o‘qisa ham `10:00`. `timestamptz` esa vaqt **nuqtasini** saqlaydi: kiritilgan vaqt UTC’ga o‘giriladi, o‘qilganda sessiya zonasiga (`SET TIME ZONE 'Asia/Tashkent'`) aylantiriladi. Hodisa vaqti (yaratilgan, yangilangan, kirgan) — doim `timestamptz`.
:::

## Jadval yaratish

::: api CREATE TABLE nom (ustun tur [cheklovlar], …) ¦ PostgreSQL
Yangi jadvalni ustunlari, turlari va cheklovlari bilan yaratadi. Cheklovlar (`NOT NULL`, `DEFAULT`, `PRIMARY KEY`, `REFERENCES`, `UNIQUE`, `CHECK`) — bazaning o‘zi kafolatlaydigan qoidalar; 2-bobda batafsil.

```sql
CREATE TABLE tasks (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,   -- baza o‘zi raqam beradi
  project_id  bigint NOT NULL REFERENCES projects (id),
  title       text   NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  status      text   NOT NULL DEFAULT 'todo',
  priority    smallint NOT NULL DEFAULT 2,
  assignee_id bigint REFERENCES users (id),                       -- NULL = hech kimga biriktirilmagan
  due_date    date,
  created_at  timestamptz NOT NULL DEFAULT now()
);
```

**Qaytaradi:** `CREATE TABLE`. Jadval bor bo‘lsa — xato; skriptlarda `CREATE TABLE IF NOT EXISTS`, lekin production’da sxema **migratsiyalar** bilan o‘zgaradi (6-bob).

**Qachon:** sxema loyihasi tayyor bo‘lganda, migratsiya faylida. **Tipik xato:** majburiy ustunga `NOT NULL` qo‘ymaslik — keyin ilovaning har joyida `null` tekshiruvi paydo bo‘ladi va baribir biror joyda unutiladi.
:::

`GENERATED ALWAYS AS IDENTITY` — eski `serial` ning standart va xavfsizroq o‘rinbosari: qo‘lda `id` yozib bo‘lmaydi (`OVERRIDING SYSTEM VALUE` siz), shuning uchun ketma-ketlik bilan to‘qnashuv bo‘lmaydi.

## Qo‘shish: `INSERT`

::: api INSERT INTO jadval (ustunlar) VALUES (…), (…) [RETURNING …] ¦ PostgreSQL
Bir yoki bir nechta qator qo‘shadi. Ro‘yxatda yo‘q ustunlar `DEFAULT` qiymatini oladi (default yo‘q bo‘lsa — `NULL`, `NOT NULL` bo‘lsa — xato). `RETURNING` qo‘shilgan qatorlarni qaytaradi.

```sql
INSERT INTO tasks (project_id, title, priority)
VALUES (1, 'Hisobot', 1),
       (1, 'Testlar', DEFAULT)          -- DEFAULT kalit so‘zi — standart qiymat
RETURNING id, title, status, priority;
--  id | title   | status | priority
--  10 | Hisobot | todo   |        1
--  11 | Testlar | todo   |        2
```

**Qachon:** har “yaratish”da; bir nechta qator — bitta so‘rovda (100 ta alohida `INSERT` dan ancha tez). **Qachon emas:** juda katta import — `COPY`. Mavjud bo‘lsa yangilash (“upsert”) — `ON CONFLICT` (3-bob).

**Tipik xato:** `INSERT … SELECT` da ustunlar tartibini adashtirish — nomlar emas, **o‘rinlar** mos keladi.
:::

## O‘qish: `SELECT`

::: api SELECT ustunlar FROM jadval WHERE shart ORDER BY … LIMIT n ¦ PostgreSQL
Jadvaldan shartga mos qatorlarni o‘qiydi. `SELECT` ro‘yxatida ustunlar, ifodalar va taxalluslar (`AS`) bo‘ladi; `WHERE` qatorlarni filtrlaydi; `ORDER BY` tartiblaydi; `LIMIT` sonini cheklaydi.

```sql
SELECT id, title, priority, due_date AS muddat
FROM tasks
WHERE status <> 'done' AND priority = 1
ORDER BY due_date NULLS LAST, id
LIMIT 20;
```

**Qaytaradi:** qatorlar to‘plami. **`ORDER BY` siz tartib kafolatlanmaydi** — bugun id bo‘yicha kelgan qatorlar ertaga boshqacha kelishi mumkin.

**Qachon:** doim. **Qachon emas:** `SELECT *` — ilova kodida: kerakmas ustunlar (katta matn, parol xeshi) tarmoqdan o‘tadi va jadvalga ustun qo‘shilsa javob shakli o‘zgaradi. `*` — faqat qo‘lda ko‘rish uchun.

**Tipik xato:** sahifalashda tartibni noyob qilmaslik: `ORDER BY due_date LIMIT 20 OFFSET 20` — muddati bir xil qatorlar sahifalar orasida takrorlanadi yoki yo‘qoladi. Oxiriga noyob ustun qo‘shing: `ORDER BY due_date, id`.
:::

`WHERE` da ishlatiladigan operatorlar:

| Operator | Misol | Izoh |
|---|---|---|
| `=`, `<>`, `<`, `>=` | `priority <= 2` | `!=` ham ishlaydi (`<>` standart) |
| `AND`, `OR`, `NOT` | `a AND (b OR c)` | `AND` kuchliroq — qavs qo‘ying |
| `IN (…)` | `status IN ('todo', 'in_progress')` | Ro‘yxatda `NULL` bo‘lsa — ehtiyot bo‘ling (pastda) |
| `BETWEEN a AND b` | `due_date BETWEEN '2026-12-01' AND '2026-12-31'` | Ikkala chegara ham kiradi; vaqt uchun `>= a AND < b` xavfsizroq |
| `LIKE`, `ILIKE` | `title ILIKE '%hisobot%'` | `%` — istalgan matn, `_` — bitta belgi; `ILIKE` — katta-kichik harfsiz |
| `IS NULL`, `IS NOT NULL` | `assignee_id IS NULL` | `= NULL` **hech qachon** ishlamaydi |
| `IS DISTINCT FROM` | `city IS DISTINCT FROM 'Toshkent'` | `NULL` ni oddiy qiymatdek solishtiradi |

`ORDER BY` da har ustun uchun yo‘nalish (`ASC`/`DESC`) va `NULL` lar joyi (`NULLS FIRST`/`NULLS LAST`) beriladi. PostgreSQL’da `ASC` da `NULL` lar **oxirida**, `DESC` da **boshida** — “eng yaqin muddat” ro‘yxatida muddatsizlar tepaga chiqmasin desangiz, `DESC NULLS LAST` yozing.

`LIMIT n OFFSET m` — sahifalashning oddiy usuli; katta `OFFSET` sekin (baza o‘tkazib yuboriladigan qatorlarni ham o‘qiydi), shuning uchun cheksiz ro‘yxatlarda **keyset** sahifalash ishlatiladi (3- va 4-boblar). `SELECT DISTINCT` takroriy qatorlarni olib tashlaydi; `DISTINCT ON (ustun)` — har guruhdan bitta qator (3-bob).

## `NULL` va uch qiymatli mantiq

`NULL` — “qiymat yo‘q” yoki “noma’lum”. U **qiymat emas**, shuning uchun u bilan har qanday solishtirish natijasi `true` ham, `false` ham emas — **`NULL`** (noma’lum). SQL’da mantiq uch qiymatli:

| `a` | `b` | `a AND b` | `a OR b` | `NOT a` |
|---|---|---|---|---|
| true | NULL | NULL | true | false |
| false | NULL | false | NULL | true |
| NULL | NULL | NULL | NULL | NULL |

`WHERE` faqat `true` bo‘lgan qatorlarni o‘tkazadi — `NULL` ham `false` kabi tashlab yuboriladi. Shundan uchta klassik tuzoq:

```sql
SELECT * FROM users WHERE city = NULL;            -- 0 qator: NULL = NULL → NULL
SELECT * FROM users WHERE city <> 'Toshkent';      -- shahri NULL bo‘lganlar ham chiqmaydi!
SELECT * FROM tasks WHERE assignee_id NOT IN (SELECT id FROM users WHERE city = 'Toshkent' UNION SELECT NULL);
-- 0 qator: x NOT IN (1, NULL) → x <> 1 AND x <> NULL → … AND NULL → hech qachon true emas
```

To‘g‘ri yozilishi: `city IS NULL`, `city IS DISTINCT FROM 'Toshkent'`, `NOT IN` o‘rniga `NOT EXISTS` (3-bob).

::: api COALESCE(a, b, …) · NULLIF(a, b) ¦ PostgreSQL
`COALESCE` — birinchi `NULL` bo‘lmagan argumentni qaytaradi; `NULLIF(a, b)` — `a = b` bo‘lsa `NULL`, aks holda `a`.

```sql
SELECT title,
       COALESCE(estimate, 0)                AS soat,          -- NULL → 0
       COALESCE(u.name, 'Biriktirilmagan')  AS ijrochi,
       done_count / NULLIF(total_count, 0)  AS ulush          -- nolga bo‘lish o‘rniga NULL
FROM …
```

**Qachon:** hisobotlarda `NULL` ni ko‘rinadigan qiymatga aylantirish; `SUM` bo‘sh to‘plamda `NULL` qaytarganda `COALESCE(SUM(x), 0)`. **Qachon emas:** `WHERE COALESCE(city, '') <> 'Toshkent'` — ishlaydi, lekin indeksni ishlatolmaydi; `IS DISTINCT FROM` aniqroq.

**Tipik xato:** `COALESCE` ni “xatoni yashirish” uchun ishlatish — ustun aslida `NOT NULL` bo‘lishi kerak bo‘lsa, buni sxemada tuzating.
:::

## O‘zgartirish va o‘chirish

::: api UPDATE jadval SET ustun = ifoda, … WHERE shart [RETURNING …] ¦ PostgreSQL
Shartga mos qatorlarni o‘zgartiradi. `SET` da boshqa ustunlar va eski qiymatdan foydalanish mumkin (`version = version + 1`). PG 18+ da `RETURNING` eski va yangi qiymatlarni birga qaytaradi: `old.status`, `new.status`.

```sql
UPDATE tasks
SET status = 'done', version = version + 1
WHERE id = 2 AND version = 3          -- optimistic locking (5-bob)
RETURNING id, old.status AS edi, new.status AS boldi, version;
--  id | edi         | boldi | version
--   2 | in_progress | done  |       4
```

**Qaytaradi:** o‘zgargan qatorlar soni (`UPDATE 1`) yoki `RETURNING` qatorlari. **0 qator** — xato emas: shartga mos qator yo‘q (masalan, versiya eskirgan → API `409` qaytaradi).

**Qachon:** har “tahrirlash”da. **Tipik xato:** `WHERE` siz `UPDATE` — **butun jadval** o‘zgaradi. Qo‘lda ishlaganda avval `BEGIN;`, keyin `UPDATE … RETURNING`, natijani ko‘rib — `COMMIT` yoki `ROLLBACK`.
:::

::: api DELETE FROM jadval WHERE shart [RETURNING …] ¦ PostgreSQL
Shartga mos qatorlarni o‘chiradi. Boshqa jadval havola qilib turgan qatorni o‘chirishga foreign key yo‘l qo‘ymaydi (yoki `ON DELETE CASCADE` bo‘lsa — bog‘langanlarini ham o‘chiradi, 2-bob).

```sql
DELETE FROM tasks
WHERE project_id = 2 AND status = 'done'
RETURNING id, title;
```

**Qachon:** haqiqiy o‘chirish kerak bo‘lganda (shaxsiy ma’lumotni o‘chirish talabi, keraksiz qoralamalar). Ko‘p ilovada o‘rniga **soft delete** — `archived_at timestamptz` (2-bob). Butun jadvalni tozalash — `TRUNCATE` (tez, lekin trigger’larsiz va qulf bilan).

**Tipik xato:** `WHERE` siz `DELETE` yoki xato shart. Production’da xavfli o‘chirishlar oldidan — `SELECT count(*)` bilan aynan o‘sha shartni tekshiring.
:::

## Agregatlar va `GROUP BY`

Agregat funksiya ko‘p qatordan bitta qiymat hisoblaydi. `GROUP BY` qatorlarni guruhlarga ajratadi va agregat **har guruh uchun** hisoblanadi.

::: api count() · sum() · avg() · min() · max() [FILTER (WHERE …)] ¦ PostgreSQL
Asosiy agregatlar. `count(*)` — qatorlar soni; `count(ustun)` — shu ustuni `NULL` bo‘lmagan qatorlar; `count(DISTINCT ustun)` — turli qiymatlar soni. `sum`/`avg`/`min`/`max` `NULL` larni e’tiborsiz qoldiradi; bo‘sh to‘plamda `NULL` qaytaradi (`count` esa `0`). `FILTER` — agregatni faqat shartga mos qatorlarda hisoblash.

```sql
SELECT count(*)                                   AS jami,
       count(assignee_id)                         AS biriktirilgan,
       count(*) FILTER (WHERE status = 'done')    AS bajarilgan,
       round(avg(estimate), 1)                    AS ortacha_soat,
       COALESCE(sum(estimate), 0)                 AS jami_soat
FROM tasks;
--  jami | biriktirilgan | bajarilgan | ortacha_soat | jami_soat
--     9 |             6 |          3 |          3.6 |      29.0
```

**Qachon:** hisobot, statistika, dashboard. **Tipik xato:** `avg(estimate)` ni “o‘rtacha” deb ko‘rsatish — `NULL` baholi vazifalar hisobga kirmagan; bu ataylabmi, ma’nosini yozib qo‘ying.
:::

::: api GROUP BY ustunlar · HAVING shart ¦ PostgreSQL
`GROUP BY` bir xil qiymatli qatorlarni bitta guruhga yig‘adi; `SELECT` da faqat guruh ustunlari va agregatlar bo‘lishi mumkin. `HAVING` — **guruhlarni** filtrlash (agregat natijasi bo‘yicha); `WHERE` esa guruhlashdan **oldin** qatorlarni filtrlaydi.

```sql
SELECT assignee_id, count(*) AS ochiq
FROM tasks
WHERE status <> 'done'            -- 1) qatorlar: faqat ochiqlari
GROUP BY assignee_id              -- 2) ijrochi bo‘yicha guruhlar
HAVING count(*) >= 2              -- 3) guruhlar: 2 tadan ko‘p ochiq ishi borlar
ORDER BY ochiq DESC;
```

**Qachon:** “har … bo‘yicha nechta/qancha” savollari. **Tipik xato:** `column "tasks.title" must appear in the GROUP BY clause or be used in an aggregate function` — guruhda bir nechta `title` bor, qaysi birini ko‘rsatish noaniq. Yo `GROUP BY` ga qo‘shing, yo agregat bilan oling (`max(title)`, `string_agg(title, ', ')`).
:::

`GROUP BY` da asosiy kalit bo‘yicha guruhlasangiz, o‘sha jadvalning boshqa ustunlarini ham `SELECT` ga qo‘shish mumkin: `GROUP BY p.id` → `p.name` ham ruxsat (baza `id` bo‘yicha `name` aniqligini biladi).

## So‘rov qaysi tartibda bajariladi

SQL yozilish tartibi va mantiqiy bajarilish tartibi farq qiladi. Buni bilsangiz, ko‘p xato o‘z-o‘zidan tushunarli bo‘ladi: nega `WHERE` da agregat yozib bo‘lmaydi, nega `SELECT` dagi taxallus `WHERE` da ko‘rinmaydi, lekin `ORDER BY` da ko‘rinadi.

::: fig SELECT’ning mantiqiy bajarilish tartibi
<!--dg:sql_order-->
:::

```sql
SELECT assignee_id, count(*) AS n FROM tasks WHERE n > 1 GROUP BY assignee_id;
-- ERROR: column "n" does not exist — WHERE (2-qadam) SELECT’dan (5-qadam) oldin
SELECT assignee_id, count(*) AS n FROM tasks GROUP BY assignee_id HAVING count(*) > 1 ORDER BY n DESC;
-- ✓ HAVING agregatni qayta yozadi, ORDER BY esa taxallusni ko‘radi
```

Bu — **mantiqiy** tartib. Baza amalda boshqacha bajarishi mumkin (masalan, filtrni indeks orqali oldinroq qo‘llash) — lekin natija shu tartibdagidek bo‘lishi kafolatlanadi.

## `JOIN`: jadvallarni bog‘lash

`JOIN` ikki jadval qatorlarini shart bo‘yicha juftlaydi. Asosiylari ikkita:

- **`INNER JOIN`** (yoki shunchaki `JOIN`) — faqat juftini topgan qatorlar.
- **`LEFT JOIN`** — chap jadvalning **hamma** qatorlari; jufti yo‘qlarida o‘ng tomon ustunlari `NULL`.

::: fig INNER va LEFT JOIN: biriktirilmagan vazifa qayerda yo‘qoladi
<!--dg:join_basic-->
:::

```sql
-- Har vazifa va ijrochisi; ijrochisizlar ham ko‘rinsin
SELECT t.id, t.title, u.name AS ijrochi
FROM tasks t
LEFT JOIN users u ON u.id = t.assignee_id
ORDER BY t.id;
```

Taxalluslar (`tasks t`) bilan yozing — ikki jadvalda bir xil nomli ustun (`id`, `name`) bo‘lsa, taxallussiz so‘rov `column reference "id" is ambiguous` xatosini beradi.

::: warn Diqqat
**`LEFT JOIN` + `WHERE` tuzog‘i.** `LEFT JOIN users u … WHERE u.city = 'Toshkent'` — `WHERE` jufti yo‘q qatorlarni (u yerda `u.city` — `NULL`) tashlab yuboradi va `LEFT JOIN` amalda `INNER JOIN` ga aylanadi. O‘ng jadval bo‘yicha shart `ON` ichida bo‘lishi kerak: `LEFT JOIN users u ON u.id = t.assignee_id AND u.city = 'Toshkent'`. Xuddi shu sabab bilan “har foydalanuvchining vazifalari soni” da `count(*)` emas, `count(t.id)` — aks holda vazifasizlar `1` ko‘rsatadi.
:::

`RIGHT`, `FULL`, `CROSS` va `LATERAL` join’lar, ko‘pga-ko‘p bog‘lanishlar va ichki so‘rovlar — 3-bobda.

## Ifodalar: `CASE`, matn va sana

::: api CASE WHEN shart THEN qiymat … ELSE qiymat END ¦ PostgreSQL
SQL’dagi `if/else`: birinchi `true` bo‘lgan shartning qiymatini qaytaradi; hech biri mos kelmasa — `ELSE` (yo‘q bo‘lsa — `NULL`). Ifoda bo‘lgani uchun `SELECT`, `ORDER BY`, `GROUP BY`, agregat ichida ishlatiladi.

```sql
SELECT title,
       CASE
         WHEN due_date IS NULL           THEN 'muddatsiz'
         WHEN due_date < current_date    THEN 'kechikkan'
         WHEN due_date < current_date + 7 THEN 'shu hafta'
         ELSE 'keyinroq'
       END AS holat
FROM tasks
WHERE status <> 'done'
ORDER BY CASE priority WHEN 1 THEN 0 ELSE 1 END, due_date;   -- avval shoshilinchlar
```

**Qachon:** toifalash, maxsus tartib, shartli hisob (`sum(CASE WHEN … THEN 1 ELSE 0 END)` — lekin `count(*) FILTER (…)` o‘qishga osonroq). **Tipik xato:** shartlar tartibi — `WHEN due_date < current_date + 7` birinchi tursa, kechikkanlar ham “shu hafta”ga tushadi.
:::

Kundalik funksiyalar:

| Vazifa | Funksiya | Natija |
|---|---|---|
| Matnni birlashtirish | `first_name \|\| ' ' \|\| last_name`, `concat_ws(' ', a, b)` | `\|\|` da `NULL` hammasini `NULL` qiladi, `concat_ws` — yo‘q |
| Registr | `lower(email)`, `upper(code)` | Solishtirish uchun `lower(email) = lower($1)` |
| Uzunlik, kesish | `length(title)`, `left(title, 20)`, `trim(x)` | |
| Hozirgi vaqt | `now()` (tranzaksiya boshi), `clock_timestamp()` (aynan hozir) | Bitta tranzaksiyada `now()` o‘zgarmaydi |
| Sana arifmetikasi | `due_date + 7`, `now() - interval '30 days'`, `age(a, b)` | `date + integer` — kunlar |
| Qismi | `extract(isodow FROM d)`, `date_part('month', d)` | Hafta kuni: 1 — dushanba |
| Yaxlitlash | `date_trunc('week', created_at)` | Hafta/oy bo‘yicha guruhlash uchun |
| Formatlash | `to_char(d, 'DD.MM.YYYY')` | Ko‘rsatish — odatda frontend’da |

::: api date_trunc(birlik, vaqt) ¦ PostgreSQL
Vaqtni berilgan birlik boshigacha “kesadi”: `'day'`, `'week'` (dushanba), `'month'`, `'year'`, `'hour'`. Vaqt bo‘yicha guruhlashning standart usuli.

```sql
SELECT date_trunc('week', created_at)::date AS hafta, count(*) AS yangi
FROM tasks
GROUP BY 1                      -- 1 — SELECT’dagi birinchi ifoda
ORDER BY 1;
```

**Qachon:** “kunlik/haftalik/oylik nechta” grafiklari. **Qachon emas:** `WHERE date_trunc('day', created_at) = '2026-12-01'` — indeksni ishlatolmaydi; oraliq bilan yozing: `created_at >= '2026-12-01' AND created_at < '2026-12-02'`.

**Tipik xato:** `timestamptz` ni guruhlashda zona: kun chegarasi sessiya zonasida hisoblanadi — server UTC’da bo‘lsa, Toshkent bo‘yicha “kun” 5 soat siljiydi. Kerakli zonani aniq bering: `date_trunc('day', created_at, 'Asia/Tashkent')`.
:::

## Node.js’dan SQL: node-postgres

Ilova bazaga drayver orqali gapiradi. Node.js’da eng ko‘p ishlatiladigani — **node-postgres** (`pg`); Prisma, Drizzle va Kysely ham uning ustida yoki yonida ishlaydi (6-bob).

::: api pool.query(text, values) ¦ pg (node-postgres)
Ulanishlar havzasidan (pool) bo‘sh ulanishni olib, so‘rovni yuboradi va qaytaradi. `text` dagi `$1`, `$2`, … — **parametrlar**: qiymatlar SQL matnidan alohida yuboriladi va hech qachon kod sifatida bajarilmaydi.

```js
import pg from 'pg'
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 })

export async function findTasks(projectId, status) {
  const { rows } = await pool.query(
    'SELECT id, title, status FROM tasks WHERE project_id = $1 AND status = $2 ORDER BY id',
    [projectId, status],
  )
  return rows                      // [{ id: 1, title: 'Login ekrani', status: 'done' }, …]
}
```

**Qaytaradi:** `Promise<{ rows, rowCount, fields, command }>`; xatoda — `DatabaseError` (`err.code` — SQLSTATE, masalan `23505`; `err.constraint`, `err.detail`).

**Qachon:** har so‘rov — havza orqali; bitta tranzaksiya uchun esa `const c = await pool.connect()` → `c.query('BEGIN')` … → `c.release()` (5-bob). **Qachon emas:** har so‘rovga `new pg.Client()` — ulanish ochish qimmat (TLS, autentifikatsiya), havza shu uchun bor.

**Tipik xato:** qiymatni SQL matniga qo‘shish: `` `… WHERE status = '${status}'` `` — SQL injection. Shuningdek: `bigint` va `numeric` ustunlar JavaScript’ga **satr** bo‘lib keladi (`'42'`, `'3.50'`) — aniqlik yo‘qolmasin deb; kerak bo‘lsa SQL’da `::int` qiling yoki `pg.types.setTypeParser` bilan sozlang.
:::

Ulanish manzili bitta satrda: `postgres://foydalanuvchi:parol@host:5432/baza?sslmode=require`. U **maxfiy** — `.env` va sir saqlagichda turadi, logga yozilmaydi (2-tom, 10-bob).

::: rare
- **`COPY … FROM/TO`** — katta hajmni tez yuklash va eksport (CSV, binary; PG 19 da JSON). Klient tomonda — psql’dagi `\copy`. [Hujjat](https://www.postgresql.org/docs/current/sql-copy.html)
- **`generate_series(1, 100000)`** — test ma’lumoti yaratish: `INSERT INTO t SELECT g, 'x' || g FROM generate_series(1, 100000) g`. [Hujjat](https://www.postgresql.org/docs/current/functions-srf.html)
- **`VALUES (…), (…)`** jadval sifatida — `SELECT * FROM (VALUES (1, 'a'), (2, 'b')) AS v(id, name)`.
- **`UNION`, `INTERSECT`, `EXCEPT`** — natijalarni to‘plam sifatida birlashtirish (3-bob). [Hujjat](https://www.postgresql.org/docs/current/queries-union.html)
- **psql `\watch 2`** — so‘rovni har 2 soniyada takrorlash (masalan, navbat uzunligini kuzatish); **`\gset`** — natijani psql o‘zgaruvchisiga.
- **`TABLE tasks;`** — `SELECT * FROM tasks` ning qisqa yozuvi.
:::

## Muqobillar

| Baza | Kuchli tomoni | Zaif tomoni | Qachon |
|---|---|---|---|
| **PostgreSQL** | Standartlarga yaqin SQL, kuchli turlar, JSONB, kengaytmalar (PostGIS, pgvector), ishonchlilik | Juda ko‘p ulanishda pooler kerak (PgBouncer); gorizontal sharding — tashqi yechimlar | Ko‘p ilovalar uchun standart tanlov — roadmap tanlovi |
| **MySQL / MariaDB** | Keng tarqalgan, oddiy replikatsiya, katta hosting ekotizimi | SQL imkoniyatlari va turlar biroz kambag‘alroq | Mavjud MySQL infratuzilmasi, WordPress/PHP ekotizimi |
| **SQLite** | Bitta fayl, server yo‘q, juda tez o‘qish | Bir vaqtda bitta yozuvchi; tarmoq orqali emas | Mobil/desktop ilova, test, kichik sayt, edge (Turso, D1) |
| **MongoDB** | Hujjat modeli, moslashuvchan sxema | Bog‘lanishlar va tranzaksiyalar murakkabroq; sxema baribir kodda paydo bo‘ladi | Ma’lumot haqiqatan hujjat shaklida va bog‘lanish kam bo‘lsa |
| **Boshqariladigan Postgres** (Neon, Supabase, AWS RDS/Aurora, Cloud SQL) | Zaxira, yangilash, replikalar tayyor | Narx, provayderga bog‘liqlik | Production’da ko‘pincha eng oqilona yo‘l |

## Tipik xatolar

1. **`= NULL`** o‘rniga `IS NULL`; `<>` `NULL` larni ham tashlab yuborishini unutish.
2. **`ORDER BY` siz natija tartibiga tayanish**, sahifalashda noyob bo‘lmagan tartib.
3. **`WHERE` siz `UPDATE`/`DELETE`.**
4. **Pul uchun `float`** — yaxlitlash xatolari; `numeric` ishlating.
5. **`timestamp` (zonasiz)** hodisa vaqti uchun; serverlar turli zonada bo‘lsa — chalkashlik.
6. **`count(*)` LEFT JOIN da** — jufti yo‘q qatorlar ham `1` sanaladi; `count(o‘ng_jadval.id)`.
7. **`LEFT JOIN` dan keyin o‘ng jadval bo‘yicha `WHERE`** — LEFT INNER’ga aylanadi.
8. **`WHERE` da agregat yoki `SELECT` taxallusi** — mantiqiy tartibni eslang (`HAVING`, ichki so‘rov).
9. **Ilovada `SELECT *`** — ortiqcha ma’lumot, sirlar (parol xeshi) API javobiga tushishi.
10. **Qiymatni SQL satriga qo‘shish** — injection; doim `$1` parametrlari.

## Xavfsizlik

- **Faqat parametrlangan so‘rovlar.** Jadval/ustun nomi kabi parametr bo‘lolmaydigan qismlar — oq ro‘yxatdan (`const SORT = { due: 'due_date', created: 'created_at' }`), foydalanuvchi matnidan hech qachon.
- **Eng kam huquqli rol.** Ilova `postgres` superuser bilan ulanmaydi: o‘z roli, faqat o‘z jadvallariga `SELECT/INSERT/UPDATE/DELETE`; migratsiya — alohida rol (2-bob).
- **Bazani internetga ochmang.** `5432` port — faqat ichki tarmoqda yoki `127.0.0.1` da; ulanish `sslmode=require` bilan.
- **Xato matnini foydalanuvchiga ko‘rsatmang** — unda jadval, ustun, cheklov nomlari bor. API — umumiy xabar va `requestId`, tafsilot — logda.
- **Shaxsiy ma’lumot** (email, telefon) — kerak bo‘lmasa so‘ralmaydi, loglarga yozilmaydi.

::: new PostgreSQL 18–19
- **PG 19 (2026-noyabr):** `INSERT … ON CONFLICT DO SELECT` — “bor bo‘lsa — olib ber, yo‘q bo‘lsa — yarat” bitta so‘rovda (3-bob); window funksiyalarda `IGNORE NULLS`; `COPY … (FORMAT json)`; `random(min, max)` sanalar uchun; `NOT IN` ni (NULL bo‘lmasa) anti-join’ga aylantirish; `REPACK` (`VACUUM FULL` o‘rniga, 5-bob).
- **PG 18 (2025-sentabr):** `uuidv7()`; `RETURNING old.*, new.*`; virtual generated ustunlar standart holatga aylandi; asinxron I/O (o‘qish tezlashdi); `md5` parollar eskirgan deb belgilandi — SCRAM ishlating.
:::

## Mashqlar

Mashqlardagi jadvallar (har mashq o‘z nusxasida): `users` (4 ta), `projects` (4 ta, bittasi vazifasiz), `tasks` (9 ta). O‘qish oson bo‘lsin deb `id` lar kichik butun sonlar; haqiqiy sxemada — `bigint identity` yoki `uuidv7` (2-bob). “Bugun” — **2026-12-01** deb olinadi (natija har kuni o‘zgarmasin).

:::: ex oson | Ochiq vazifalar
Bajarilmagan (`status` `done` emas) vazifalarning `id`, `title`, `priority` ustunlarini chiqaring: avval eng shoshilinchlari (`priority` kichikroq), bir xil bo‘lsa — `id` bo‘yicha.
::: ans
```sql
SELECT id, title, priority
FROM tasks
WHERE status <> 'done'
ORDER BY priority, id;
```
Ikkinchi tartib ustuni (`id`) natijani **barqaror** qiladi — usiz bir xil `priority` dagilar har safar boshqa tartibda kelishi mumkin.
:::
::::

:::: ex oson | Toshkentdan bo‘lmaganlar
Shahri `Toshkent` bo‘lmagan foydalanuvchilarning ismlarini (`name`) alifbo tartibida chiqaring. Shahri noma’lum (`NULL`) foydalanuvchi ham ro‘yxatda bo‘lishi kerak — u Toshkentdan ekani ma’lum emas.
::: ans
```sql
SELECT name FROM users
WHERE city IS DISTINCT FROM 'Toshkent'
ORDER BY name;
```
`city <> 'Toshkent'` Bobur’ni (shahri `NULL`) tashlab yuboradi: `NULL <> 'Toshkent'` → `NULL` → `WHERE` o‘tkazmaydi. Muqobil: `WHERE city <> 'Toshkent' OR city IS NULL`.
:::
::::

:::: ex oson | Yangi vazifa va standart qiymatlar
2-loyihaga (`project_id = 2`) `id = 10`, sarlavhasi `Analitika ulash` bo‘lgan vazifa qo‘shing — `status` va `priority` ni yozmang, ular standart qiymatni olsin. Bitta so‘rovda qo‘shilgan qatorning `id`, `title`, `status`, `priority` ustunlarini qaytaring.
::: ans
```sql
INSERT INTO tasks (id, project_id, title)
VALUES (10, 2, 'Analitika ulash')
RETURNING id, title, status, priority;
-- 10 | Analitika ulash | todo | 2
```
:::
::::

:::: ex o‘rta | Loyihalar bo‘yicha hisobot
Har loyiha uchun: `name`, jami vazifalar (`jami`), bajarilganlar (`bajarilgan`) va baholangan soatlar yig‘indisi (`soat`, bahosi yo‘q vazifalar hisobga kirmaydi; yig‘indi bo‘lmasa — `0`). Loyiha nomi bo‘yicha tartiblang.
::: ans
```sql
SELECT p.name,
       count(t.id)                                 AS jami,
       count(t.id) FILTER (WHERE t.status = 'done') AS bajarilgan,
       COALESCE(sum(t.estimate), 0)                AS soat
FROM projects p
LEFT JOIN tasks t ON t.project_id = p.id
GROUP BY p.id, p.name
ORDER BY p.name;
```
`LEFT JOIN` — vazifasi yo‘q loyiha ham `0` bilan chiqsin; `count(t.id)` — `count(*)` bo‘lsa vazifasiz loyiha `1` ko‘rsatardi.
:::
::::

:::: ex o‘rta | Band ijrochilar
Kamida 2 ta ochiq (`done` bo‘lmagan) vazifasi bor foydalanuvchilarni toping: `name` va ochiq vazifalar soni (`ochiq`), soni bo‘yicha kamayish, keyin ism bo‘yicha.
::: ans
```sql
SELECT u.name, count(*) AS ochiq
FROM tasks t
JOIN users u ON u.id = t.assignee_id
WHERE t.status <> 'done'
GROUP BY u.id, u.name
HAVING count(*) >= 2
ORDER BY ochiq DESC, u.name;
```
Qatorlar `WHERE` da (ochiqlari), guruhlar `HAVING` da (2 tadan ko‘p) filtrlanadi.
:::
::::

:::: ex o‘rta | Hamma foydalanuvchi va ish yuki
Har foydalanuvchi uchun `name` va unga biriktirilgan ochiq vazifalar soni (`ochiq`). Ochiq vazifasi **yo‘q** foydalanuvchi ham `0` bilan chiqsin. Ism bo‘yicha tartiblang.
::: ans
```sql
SELECT u.name, count(t.id) AS ochiq
FROM users u
LEFT JOIN tasks t ON t.assignee_id = u.id AND t.status <> 'done'
GROUP BY u.id, u.name
ORDER BY u.name;
```
Status sharti `ON` ichida: `WHERE t.status <> 'done'` yozilsa, vazifasiz foydalanuvchilar (`t.status` — `NULL`) yo‘qolardi. `count(t.id)` — jufti yo‘qlar uchun `0`.
:::
::::

:::: ex o‘rta | Kechikkanlarni ko‘tarish
Muddati o‘tgan (`due_date` 2026-12-01 dan oldin) va hali bajarilmagan vazifalarning `priority` sini `1` ga o‘zgartiring. Bitta so‘rovda o‘zgargan qatorlarning `id`, eski ustuvorligi (`edi`) va yangisini (`boldi`) qaytaring, `id` bo‘yicha. (PG 18+ dagi `old`/`new` dan foydalaning.)
::: ans
```sql
UPDATE tasks
SET priority = 1
WHERE due_date < date '2026-12-01' AND status <> 'done'
RETURNING id, old.priority AS edi, new.priority AS boldi;
```
`RETURNING` tartibni kafolatlamaydi; tartib kerak bo‘lsa — CTE: `WITH u AS (UPDATE … RETURNING …) SELECT * FROM u ORDER BY id` (3-bob). Bu mashqda ham shunday yozish mumkin.
:::
::::

:::: ex o‘rta | Ikkinchi sahifa
Vazifalar ro‘yxati muddati bo‘yicha (eng yaqini birinchi, muddatsizlar oxirida), muddat bir xil bo‘lsa `id` bo‘yicha. Sahifada 3 ta. **2-sahifani** chiqaring: `id`, `title`, `due_date`.
::: ans
```sql
SELECT id, title, due_date
FROM tasks
ORDER BY due_date NULLS LAST, id
LIMIT 3 OFFSET 3;
```
`OFFSET = (sahifa − 1) × hajm`. `NULLS LAST` `ASC` da standart, lekin aniq yozilsa niyat ko‘rinadi.
:::
::::

:::: ex o‘rta | Bajarilganlarni tozalash
2-loyihaning bajarilgan vazifalarini o‘chiring va o‘chirilganlarning `id` va `title` ini qaytaring. Boshqa loyihalardagi bajarilganlar qolishi kerak.
::: ans
```sql
DELETE FROM tasks
WHERE project_id = 2 AND status = 'done'
RETURNING id, title;
```
:::
::::

:::: ex qiyin | Muddatlar bo‘yicha toifalar
Bajarilmagan vazifalarni 2026-12-01 holatiga ko‘ra toifalang: `kechikkan` (muddati undan oldin), `shu hafta` (shu kundan 7 kun ichida, ya’ni `< 2026-12-08`), `keyinroq`, `muddatsiz`. Har toifa nomi (`toifa`) va vazifalar soni (`soni`) ni chiqaring, soni bo‘yicha kamayish, keyin toifa nomi bo‘yicha.
::: ans
```sql
SELECT CASE
         WHEN due_date IS NULL                   THEN 'muddatsiz'
         WHEN due_date < date '2026-12-01'       THEN 'kechikkan'
         WHEN due_date < date '2026-12-01' + 7   THEN 'shu hafta'
         ELSE 'keyinroq'
       END AS toifa,
       count(*) AS soni
FROM tasks
WHERE status <> 'done'
GROUP BY toifa
ORDER BY soni DESC, toifa;
```
PostgreSQL `GROUP BY` da `SELECT` taxallusiga ruxsat beradi (standart SQL’da — `GROUP BY 1` yoki ifodani qayta yozish). `CASE` dagi shartlar tartibi muhim: `IS NULL` birinchi.
:::
::::

:::: ex qiyin | Xavfsiz repository: findTasks
JavaScript’da `findTasks({ status, assigneeId, limit = 20 })` yozing: berilgan filtrlar bo‘yicha vazifalarni `id`, `title`, `status`, `assignee_id` bilan `id` tartibida qaytarsin. Filtr berilmasa — shart qo‘shilmaydi. Qiymatlar faqat `$1, $2, …` parametrlari orqali; `limit` 1–100 oralig‘iga keltirilsin. Sandbox’dagi `db.query(text, values)` node-postgres kabi ishlaydi.
::: ans
```js
async function findTasks({ status, assigneeId, limit = 20 } = {}) {
  const where = []
  const values = []
  if (status !== undefined) { values.push(status); where.push(`status = $${values.length}`) }
  if (assigneeId !== undefined) { values.push(assigneeId); where.push(`assignee_id = $${values.length}`) }
  values.push(Math.min(100, Math.max(1, Number(limit) || 1)))   // 0, NaN → 1
  const sql = `SELECT id, title, status, assignee_id FROM tasks
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY id LIMIT $${values.length}`
  const { rows } = await db.query(sql, values)
  return rows
}
```
SQL matniga faqat **bizning** bo‘laklarimiz (`status = $1`) qo‘shiladi, foydalanuvchi qiymati — `values` da. `"todo' OR 1=1 --"` kabi kiritma oddiy satr sifatida solishtiriladi va hech narsa topmaydi.
:::
::::

:::: ex o‘rta | Nega xato?
Quyidagi so‘rov `ERROR: column "n" does not exist` beradi. Sababini mantiqiy bajarilish tartibi bilan tushuntiring va ikki xil to‘g‘ri variant yozing.

```sql
SELECT assignee_id, count(*) AS n FROM tasks WHERE n > 1 GROUP BY assignee_id;
```
::: ans
`WHERE` (2-qadam) `GROUP BY` va `SELECT` dan (3- va 5-qadamlar) oldin bajariladi: bu paytda na guruhlar, na `n` taxallusi bor. Bundan tashqari, `WHERE` qatorlarni filtrlaydi, agregat esa guruhga tegishli.

1) `HAVING`: `SELECT assignee_id, count(*) AS n FROM tasks GROUP BY assignee_id HAVING count(*) > 1;`
2) Ichki so‘rov: `SELECT * FROM (SELECT assignee_id, count(*) AS n FROM tasks GROUP BY assignee_id) s WHERE n > 1;`
:::
::::

:::: ex qiyin | Pul, float va numeric
Onlayn do‘kon narxlarni `double precision` ustunda saqlaydi. Savatda 0.10 va 0.20 so‘mlik ikki mahsulot; kod `SELECT sum(price) = 0.30 FROM cart` bilan “chegirma kerakmi” deb tekshiradi. Natija nima bo‘ladi va nega? Sxemani qanday tuzatasiz va mavjud ma’lumotni qanday ko‘chirasiz?
::: ans
`0.1 + 0.2` ikkilik kasrda aniq ifodalanmaydi: yig‘indi `0.30000000000000004`, solishtirish **`false`**. Bunday xatolar hisobot yig‘indilarida tiyin farqlariga olib keladi.

Tuzatish: `ALTER TABLE cart ALTER COLUMN price TYPE numeric(12,2) USING round(price::numeric, 2);` — `numeric` o‘nlik kasrni aniq saqlaydi (`0.1 + 0.2 = 0.3` → `true`). Katta jadvalda bu buyruq jadvalni qayta yozadi va qulflaydi — 6-bobdagi bosqichma-bosqich migratsiya bilan (yangi ustun, to‘ldirish, almashtirish). Muqobil — summani eng kichik birlikda butun son sifatida saqlash (`bigint` tiyinlar).
:::
::::

::: q
1. Relyatsion modelda qator qanday aniqlanadi va jadvallar qanday bog‘lanadi?
2. `timestamp` va `timestamptz` farqi nima; hodisa vaqti uchun qaysi biri va nega?
3. Uch qiymatli mantiq nima; `WHERE` `NULL` natijali qatorni nima qiladi? `NOT IN` tuzog‘ini tushuntiring.
4. `count(*)`, `count(ustun)` va `count(DISTINCT ustun)` farqi.
5. `WHERE` va `HAVING` farqi; nega `WHERE` da agregat yozib bo‘lmaydi?
6. `SELECT` ning mantiqiy bajarilish tartibini ayting.
7. `LEFT JOIN` da o‘ng jadval sharti qayerda turishi kerak va nega?
8. Parametrlangan so‘rov SQL injection’dan qanday himoya qiladi; nima parametr bo‘la olmaydi?
:::

::: src
- [PostgreSQL: SQL Language — Queries](https://www.postgresql.org/docs/current/queries.html)
- [PostgreSQL: Data Types](https://www.postgresql.org/docs/current/datatype.html)
- [PostgreSQL: Aggregate Functions](https://www.postgresql.org/docs/current/functions-aggregate.html)
- [PostgreSQL Wiki: Don’t Do This](https://wiki.postgresql.org/wiki/Don%27t_Do_This)
- [node-postgres: Queries](https://node-postgres.com/features/queries)
- [PostgreSQL 19 Release Notes](https://www.postgresql.org/docs/19/release-19.html)
- [Use The Index, Luke — SQL indexing and tuning](https://use-the-index-luke.com/)
:::
