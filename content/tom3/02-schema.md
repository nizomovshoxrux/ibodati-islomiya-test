---
num: 2
title: Sxema dizayni: kalitlar, cheklovlar va normalizatsiya
short: Sxema dizayni
en: Designing a schema that protects its data
zone: amber
zonename: Ma’lumotlar
roadmap: 9-hafta
time: 10–12 soat
versions: PostgreSQL 19 (18 ham) · uuidv7 · btree_gist
lead: Kod har oy qayta yoziladi, sxema esa yillar yashaydi — va unga har servis, har skript, har hisobot tayanadi. Yaxshi sxema noto‘g‘ri ma’lumotni bazaga **kiritib bo‘lmaydigan** qiladi: dublikat email, yo‘q loyihaga vazifa, manfiy narx, boshqa tashkilot loyihasidagi vazifa. Bu bob TaskFlow sxemasini noldan quradi: kalit tanlash, foreign key siyosatlari, cheklovlar, normalizatsiya va qachon undan chekinish, ko‘pga-ko‘p bog‘lanish, soft delete, multi-tenancy, trigger’lar, rollar va jadvalni ishlab turgan tizimda o‘zgartirish.
---

## Nega qoidalar bazada turishi kerak

**Vazifasi.** Sxema — ma’lumot haqidagi qoidalarning eng ishonchli joyi. Ilova kodida yozilgan tekshiruv faqat o‘sha kod orqali kelgan yozuvni himoya qiladi; bazadagi cheklov esa **hamma** yo‘lni: ikkinchi servis, migratsiya skripti, admin panel, psql’da qo‘lda yozilgan `UPDATE`, ikki parallel so‘rov.

| Qoida | Kodda (Zod, servis) | Bazada (cheklov) |
|---|---|---|
| Format, foydalanuvchiga tushunarli xabar | ✓ birinchi qator | — |
| Majburiy maydon, qiymat oralig‘i | ✓ | ✓ `NOT NULL`, `CHECK` |
| Noyoblik (email band) | Faqat taxminiy — ikki parallel so‘rov ikkalasi “bo‘sh” deb ko‘radi | ✓ `UNIQUE` — yagona ishonchli usul |
| Bog‘langan yozuv mavjudligi | Taxminiy (orada o‘chirilishi mumkin) | ✓ `FOREIGN KEY` |
| Murakkab biznes qoidasi (“loyihada 50 tadan ortiq vazifa emas”) | ✓ | Mumkin, lekin odatda kodda + tranzaksiya (5-bob) |

Qoida: **validatsiya — kodda (yaxshi xabar uchun), invariant — bazada (kafolat uchun).** API’ga `23505` kabi xato kelsa, uni `409 Conflict` ga aylantirish — 2-tomdagi xatolar formatining davomi.

## Domendan jadvalga

Sxema loyihalashning birinchi qadami — **obyektlar** (entity) va ular orasidagi **bog‘lanishlar**ni ajratish:

| Bog‘lanish | Misol | Jadvalda qanday |
|---|---|---|
| Birga-ko‘p (1:N) | Loyihaning ko‘p vazifasi bor | “Ko‘p” tomonda foreign key: `tasks.project_id` |
| Ko‘pga-ko‘p (N:M) | Vazifada ko‘p teg, tegda ko‘p vazifa | Oraliq jadval: `task_labels (task_id, label_id)` |
| Birga-bir (1:1) | Foydalanuvchi va uning sozlamalari | Ikkinchi jadvalda `user_id` ham PK, ham FK; ko‘pincha bitta jadval yetadi |
| Bog‘lanishning o‘z ma’lumoti | A’zolik: foydalanuvchi + tashkilot + **rol** | Oraliq jadval ustunlari: `memberships.role` |

::: fig TaskFlow sxemasi: jadvallar, kalitlar va bog‘lanishlar
<!--dg:taskflow_er-->
:::

```sql
CREATE TABLE organizations (
  id         uuid PRIMARY KEY DEFAULT uuidv7(),
  name       text NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  slug       text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{3,40}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT uuidv7(),
  email         text NOT NULL CHECK (email ~ '^[^@\s]+@[^@\s]+$'),
  name          text NOT NULL,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_key ON users (lower(email));      -- Ali@X.uz = ali@x.uz

CREATE TABLE memberships (
  org_id  uuid NOT NULL REFERENCES organizations ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  role    text NOT NULL CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  PRIMARY KEY (org_id, user_id)
);

CREATE TABLE projects (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id      uuid NOT NULL REFERENCES organizations ON DELETE CASCADE,
  name        text NOT NULL,
  archived_at timestamptz,
  UNIQUE (org_id, id)                                             -- tasks’ning tarkibiy FK’si uchun
);
CREATE UNIQUE INDEX projects_active_name ON projects (org_id, lower(name)) WHERE archived_at IS NULL;

CREATE TABLE tasks (
  id          uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id      uuid NOT NULL,
  project_id  uuid NOT NULL,
  title       text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  status      text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
  priority    smallint NOT NULL DEFAULT 2 CHECK (priority BETWEEN 1 AND 3),
  assignee_id uuid REFERENCES users ON DELETE SET NULL,
  due_date    date,
  version     integer NOT NULL DEFAULT 1,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (org_id, project_id) REFERENCES projects (org_id, id) ON DELETE CASCADE
);
```

Bob davomida har qarorning sababi ochib beriladi.

## Asosiy kalit

Har jadvalda **asosiy kalit** (`PRIMARY KEY`) bo‘ladi: noyob, `NULL` emas, o‘zgarmaydi. Ikki yo‘l bor:

- **Tabiiy kalit** — domendagi haqiqiy qiymat (email, INN, mamlakat kodi `UZ`). Muammo: “o‘zgarmaydi” deyilgan narsa o‘zgaradi (email almashtiriladi), shaxsiy ma’lumot URL va loglarga tarqaladi.
- **Surrogat kalit** — ma’nosiz identifikator (`bigint` yoki `uuid`). Deyarli har doim shu tanlanadi; tabiiy kalit esa `UNIQUE` cheklov bo‘lib qoladi.

Surrogat kalit uchun uchta asosiy variant:

| Tur | Hajm | Afzalligi | Kamchiligi | Qachon |
|---|---|---|---|---|
| `bigint GENERATED ALWAYS AS IDENTITY` | 8 bayt | Kichik, tez, o‘qishga oson | Ketma-ket: API’da ochiq bo‘lsa — sonini va o‘sishini oshkor qiladi, ID’ni “taxmin qilish” oson | Ichki jadvallar, ID tashqariga chiqmasa |
| `uuid` v4 (`gen_random_uuid()`) | 16 bayt | Taxmin qilib bo‘lmaydi, klientda yaratish mumkin | **Tasodifiy** — B-tree indeksga har joyga yoziladi, kesh samarasi past, katta jadvalda sekinlashadi | Eskirgan tanlov, mavjud tizimlar |
| **`uuid` v7 (`uuidv7()`, PG 18+)** | 16 bayt | Boshi — vaqt (ms), oxiri — tasodif: indeksga oxiridan qo‘shiladi, taxmin qilib bo‘lmaydi | Yaratilgan vaqtni oshkor qiladi | **Yangi loyihalar uchun standart** — TaskFlow tanlovi |

::: api uuidv7() · uuid_extract_timestamp(uuid) ¦ PostgreSQL 18+
`uuidv7()` — RFC 9562 bo‘yicha 7-versiyali UUID: birinchi 48 bit — Unix vaqti (millisekund), qolgani — tasodifiy. Shu sababli bir sessiyada keyin yaratilgan qiymat oldingisidan katta bo‘ladi. `uuid_extract_timestamp()` ichidagi vaqtni qaytaradi; `uuidv4()` — `gen_random_uuid()` ning yangi nomi.

```sql
CREATE TABLE tasks (id uuid PRIMARY KEY DEFAULT uuidv7(), …);
SELECT uuidv7();                                   -- 019a8f3e-6c2b-7d41-9c0e-3b5a1f2e7d90
SELECT uuid_extract_timestamp('019a8f3e-6c2b-7d41-9c0e-3b5a1f2e7d90');
```

**Qachon:** ID API’da, URL’da ko‘rinadigan jadvallar; ID’ni klient yoki boshqa servis oldindan yaratishi kerak bo‘lganda. **Qachon emas:** yaratilish vaqti sir bo‘lishi kerak bo‘lsa (masalan, foydalanuvchi qachon ro‘yxatdan o‘tganini yashirish) — v4.

**Tipik xato:** UUID’ni `text` ustunda saqlash — ikki baravar ko‘p joy va sekin solishtirish. Tur — `uuid`. PG 17 va undan oldingi versiyalarda `uuidv7()` yo‘q: ilovada yarating (Node’da `uuid` paketining `v7()`).
:::

::: warn Diqqat
**Ketma-ket ID ≠ xavfsizlik muammosi o‘z-o‘zidan.** `/api/tasks/41` ni `/api/tasks/42` ga almashtirib boshqa tashkilot vazifasini ko‘rish mumkin bo‘lsa — bu **avtorizatsiya** xatosi (BOLA, 2-tom 9–10-boblar), ID turi emas. UUID uni faqat qiyinlashtiradi; ruxsat tekshiruvi baribir har so‘rovda kerak.
:::

## Foreign key va o‘chirish siyosatlari

::: api REFERENCES jadval (ustun) ON DELETE … ON UPDATE … ¦ PostgreSQL
Ustun qiymati boshqa jadvaldagi mavjud qatorga ishora qilishini kafolatlaydi: yo‘q `id` ni yozib bo‘lmaydi (`23503`), havola qilingan qatorni esa siyosatga ko‘ra o‘chirish mumkin yoki mumkin emas. Havola qilinadigan ustun(lar) `PRIMARY KEY` yoki `UNIQUE` bo‘lishi shart.

| `ON DELETE` | Ota qator o‘chirilsa | TaskFlow’da |
|---|---|---|
| `NO ACTION` (standart) / `RESTRICT` | O‘chirish rad etiladi | Loyiha egasi — avval egalikni o‘tkazish kerak |
| `CASCADE` | Bog‘langan qatorlar ham o‘chadi | Loyiha → vazifalar, vazifa → izohlar |
| `SET NULL` | Havola `NULL` bo‘ladi | Foydalanuvchi o‘chsa — vazifa ijrochisiz qoladi |
| `SET DEFAULT` | Standart qiymat | Kam ishlatiladi |

```sql
assignee_id uuid REFERENCES users ON DELETE SET NULL,
FOREIGN KEY (org_id, project_id) REFERENCES projects (org_id, id) ON DELETE CASCADE
```

**Qachon:** har bog‘lanishda. `NO ACTION` va `RESTRICT` farqi: `NO ACTION` tekshiruvni buyruq (yoki deferred bo‘lsa — tranzaksiya) oxirigacha kechiktirishi mumkin, `RESTRICT` — darhol.

**Tipik xato:** FK ustuniga indeks qo‘ymaslik. PostgreSQL **havola qiluvchi** ustunga indeksni avtomatik yaratmaydi: `DELETE FROM projects` har vazifa jadvalini to‘liq ko‘rib chiqadi, `JOIN` lar sekinlashadi. Deyarli har FK ustuniga indeks kerak (4-bob).
:::

`CASCADE` qulay, lekin xavfli: bitta `DELETE FROM organizations` minglab qatorni jim o‘chiradi. Shuning uchun “ota” jadvallarda ko‘pincha **soft delete** ishlatiladi, haqiqiy o‘chirish esa — alohida, nazoratli jarayon (masalan, 30 kundan keyin fon vazifasi).

## Cheklovlar

::: api UNIQUE (ustunlar) [NULLS NOT DISTINCT] ¦ PostgreSQL
Ustun yoki ustunlar kombinatsiyasi takrorlanmasligini kafolatlaydi; buning uchun avtomatik noyob indeks yaratiladi. Standart holatda `NULL` lar bir-biriga teng emas — ikki `NULL` ruxsat. PG 15+ dagi `NULLS NOT DISTINCT` ularni ham teng deb hisoblaydi.

```sql
CREATE TABLE memberships (…, PRIMARY KEY (org_id, user_id));            -- juftlik noyob
CREATE TABLE invites (
  org_id uuid NOT NULL, email text NOT NULL, team text,
  UNIQUE NULLS NOT DISTINCT (org_id, email, team)                       -- team NULL bo‘lsa ham bitta
);
```

**Qachon:** “ikkita bo‘lishi mumkin emas” qoidasi — email, slug, (tashkilot, nom) juftligi. **Tipik xato:** avval `SELECT` bilan tekshirib keyin `INSERT` qilish (“check-then-insert”) — ikki parallel so‘rov ikkalasi “bo‘sh” deb ko‘radi. To‘g‘risi — cheklov + `INSERT` + `23505` ni ushlash yoki `ON CONFLICT` (3-bob).
:::

::: api CREATE UNIQUE INDEX nom ON jadval (ifoda) [WHERE shart] ¦ PostgreSQL
Ifoda (`lower(email)`) yoki shartli (**partial**) noyoblik — oddiy `UNIQUE` cheklov buni qila olmaydi.

```sql
-- Katta-kichik harfsiz email
CREATE UNIQUE INDEX users_email_key ON users (lower(email));
-- Faqat faol (arxivlanmagan) loyihalar nomi tashkilot ichida noyob
CREATE UNIQUE INDEX projects_active_name ON projects (org_id, lower(name)) WHERE archived_at IS NULL;
```

**Qachon:** registrsiz solishtirish, soft delete bilan noyoblik, “har foydalanuvchida bittadan asosiy manzil” (`WHERE is_primary`). **Tipik xato:** ifoda indeksi bor, lekin so‘rov boshqacha yozilgan: indeks `lower(email)` bo‘yicha, so‘rov esa `WHERE email = $1` — indeks ishlamaydi va topilmaydi ham. So‘rovda ham `lower(email) = lower($1)`. Muqobil — `citext` turi (registrsiz matn).
:::

::: api CHECK (shart) ¦ PostgreSQL
Har qator uchun shart `false` bo‘lsa, yozish rad etiladi (`23514`). Shart `NULL` bo‘lsa — **o‘tadi** (shuning uchun majburiylik uchun `NOT NULL` alohida). Bitta qator doirasida ishlaydi — boshqa qatorlar yoki jadvallarga qaray olmaydi.

```sql
priority smallint NOT NULL DEFAULT 2 CHECK (priority BETWEEN 1 AND 3),
CONSTRAINT due_after_start CHECK (due_date IS NULL OR due_date >= start_date),
CONSTRAINT price_positive CHECK (price > 0)
```

**Qachon:** qiymat oralig‘i, ro‘yxatdan qiymat, ustunlar orasidagi munosabat. Cheklovga **nom** bering (`CONSTRAINT due_after_start`) — xato xabarida va migratsiyalarda shu nom ko‘rinadi. **Qachon emas:** “boshqa jadvalda shunday qator bormi” — buning uchun FK yoki trigger/tranzaksiya.

**Tipik xato:** `CHECK` ichida `now()` ishlatish (`due_date > now()`) — eski qatorlar ertaga “noto‘g‘ri” bo‘lib qoladi, `pg_dump`/tiklash ham buzilishi mumkin. Vaqtga bog‘liq qoida — ilovada.
:::

Yana ikki cheklov turi: **`EXCLUDE`** — “ikki qator shu shart bo‘yicha to‘qnashmasin” (bron qilingan vaqtlar kesishmasin, pastdagi mashq), va **`DEFERRABLE`** — tekshiruvni tranzaksiya oxiriga qoldirish (o‘zaro havolali qatorlarni bir tranzaksiyada yaratish).

## Normalizatsiya: har fakt bir joyda

Normalizatsiyaning amaliy ma’nosi bitta: **har fakt bitta joyda saqlanadi.** Aks holda u ikki joyda turli qiymat oladi.

```text
tasks_flat (normallashmagan)
 id | title         | project_name | project_owner_email | assignee_email
  1 | Login ekrani  | Mobil ilova  | ali@taskflow.uz     | ali@taskflow.uz
  2 | Push xabarlar | Mobil ilova  | ali@taskflow.uz     | malika@taskflow.uz
```

Muammolar (**anomaliyalar**): loyiha nomini o‘zgartirish uchun ko‘p qatorni yangilash kerak, birontasi unutilsa — ikki xil nom (**yangilash anomaliyasi**); vazifasiz loyihani saqlab bo‘lmaydi (**qo‘shish**); oxirgi vazifa o‘chsa — loyiha haqidagi ma’lumot ham yo‘qoladi (**o‘chirish**).

| Normal forma | Qoida (soddalashtirilgan) | Buzilish misoli |
|---|---|---|
| 1NF | Har katakda bitta qiymat; takrorlanuvchi ustunlar yo‘q | `labels = 'ui,api'`, `phone1, phone2, phone3` |
| 2NF | Kalit qismiga emas, butun kalitga bog‘liq | `task_labels(task_id, label_id, label_name)` — nom faqat `label_id` ga bog‘liq |
| 3NF | Kalit bo‘lmagan ustun boshqa kalit bo‘lmagan ustunga bog‘liq emas | `tasks.project_name` — `project_id` orqali bog‘liq |

**Qachon chekinish (denormalizatsiya) to‘g‘ri:**

- **Tarixiy surat** — buyurtma vaqtidagi narx va manzil: `order_items.unit_price` mahsulot narxining nusxasi emas, **o‘sha paytdagi fakt**.
- **O‘qish tezligi** uchun hisoblagich (`projects.task_count`) yoki materialized view — lekin yangilash mexanizmi (trigger, navbat) va tekshiruv bilan.
- **Hisoblanadigan ustun** — `GENERATED ALWAYS AS` bilan baza o‘zi izchil saqlaydi.

::: api ustun tur GENERATED ALWAYS AS (ifoda) [STORED | VIRTUAL] ¦ PostgreSQL 12+ / 18+
Qiymati boshqa ustunlardan hisoblanadigan ustun; unga qo‘lda yozib bo‘lmaydi (`428C9`). `STORED` — yozishda hisoblanib diskda saqlanadi (indeks qo‘yish mumkin); `VIRTUAL` (PG 18+, standart) — o‘qishda hisoblanadi, joy egallamaydi.

```sql
CREATE TABLE order_items (
  order_id   bigint  NOT NULL,
  qty        integer NOT NULL CHECK (qty > 0),
  unit_price numeric(12,2) NOT NULL,
  total      numeric(14,2) GENERATED ALWAYS AS (qty * unit_price) STORED
);
INSERT INTO order_items (order_id, qty, unit_price) VALUES (1, 3, 12.50) RETURNING total;   -- 37.50
```

**Qachon:** bir xil ifoda ko‘p so‘rovda takrorlansa, ifoda bo‘yicha saralash yoki qidiruv kerak bo‘lsa (`search tsvector GENERATED ALWAYS AS (to_tsvector(…)) STORED`, 3-bob). **Qachon emas:** ifoda boshqa jadvallarga yoki `now()` ga bog‘liq bo‘lsa — faqat immutable funksiyalar ruxsat.

**Tipik xato:** ORM generated ustunga qiymat yuborishga urinadi — ORM sxemasida ustunni “faqat o‘qish” deb belgilang.
:::

## Ko‘pga-ko‘p: oraliq jadval

```sql
CREATE TABLE labels (
  id     uuid PRIMARY KEY DEFAULT uuidv7(),
  org_id uuid NOT NULL REFERENCES organizations ON DELETE CASCADE,
  name   text NOT NULL,
  UNIQUE (org_id, name)
);
CREATE TABLE task_labels (
  task_id  uuid NOT NULL REFERENCES tasks  ON DELETE CASCADE,
  label_id uuid NOT NULL REFERENCES labels ON DELETE CASCADE,
  PRIMARY KEY (task_id, label_id)                 -- bir teg bir vazifaga bir marta
);
CREATE INDEX ON task_labels (label_id);           -- “shu tegdagi vazifalar” uchun
```

Tarkibiy asosiy kalit `(task_id, label_id)` ikki ishni qiladi: dublikatni taqiqlaydi va `task_id` bo‘yicha qidiruv uchun indeks bo‘ladi. Teskari yo‘nalish (`label_id` bo‘yicha) uchun alohida indeks kerak — tarkibiy indeks faqat **birinchi ustun**idan boshlab ishlaydi (4-bob).

`text[]` massiv (`tasks.labels = '{ui,api}'`) ham ishlaydi va oddiy teglar uchun qulay (GIN indeks bilan qidiriladi), lekin teg nomini o‘zgartirish, tegga rang qo‘shish yoki “tashkilotda qanday teglar bor” degan savol — oraliq jadvalni talab qiladi.

## Holatlar ro‘yxati: `CHECK`, `ENUM` yoki jadval

| Usul | Qo‘shish | O‘chirish/qayta nomlash | Qachon |
|---|---|---|---|
| `text` + `CHECK (status IN (…))` | `ALTER TABLE … DROP/ADD CONSTRAINT` — oson | Oson (avval ma’lumotni yangilash) | **Ko‘p hollarda eng amaliy** — TaskFlow tanlovi |
| `CREATE TYPE … AS ENUM` | `ALTER TYPE … ADD VALUE` — oson | Qiyin: qiymatni o‘chirib bo‘lmaydi (yangi tur yaratib ko‘chirish kerak) | Ro‘yxat juda barqaror, joy tejash kerak (4 bayt) |
| Alohida jadval (`task_statuses`) + FK | `INSERT` | `UPDATE`, FK bilan himoyalangan | Ro‘yxatni foydalanuvchi/admin boshqaradi, qo‘shimcha atributlar (rang, tartib) bor |

## Vaqt ustunlari, soft delete va trigger’lar

Deyarli har jadvalda `created_at` va `updated_at` (`timestamptz NOT NULL DEFAULT now()`) bo‘ladi. `updated_at` ni har `UPDATE` da ilova yangilashni unutadi — buni **trigger** ishonchli qiladi.

::: api CREATE FUNCTION … RETURNS trigger · CREATE TRIGGER … BEFORE UPDATE ¦ PostgreSQL
Trigger — jadvaldagi hodisada (`INSERT`/`UPDATE`/`DELETE`) avtomatik chaqiriladigan funksiya. `BEFORE … FOR EACH ROW` triggerida `NEW` — yoziladigan qator: uni o‘zgartirib qaytarsangiz, aynan o‘zgartirilgani yoziladi; `OLD` — eski qiymat.

```sql
CREATE FUNCTION touch_row() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  NEW.version    := OLD.version + 1;
  RETURN NEW;
END $$;

CREATE TRIGGER tasks_touch
BEFORE UPDATE ON tasks
FOR EACH ROW EXECUTE FUNCTION touch_row();
```

**Qachon:** texnik invariantlar — `updated_at`, versiya, audit jurnali (`AFTER` trigger o‘zgarishni `audit_log` ga yozadi). **Qachon emas:** biznes mantiqi (email yuborish, boshqa servisga so‘rov) — trigger’dagi mantiq ko‘rinmaydi, test qilish qiyin va tranzaksiyani sekinlashtiradi. Bunday ishlar — ilovada yoki outbox + navbat orqali (5-, 8-boblar).

**Tipik xato:** `BEFORE` trigger’da `RETURN NEW` ni unutish (`RETURN NULL` — qator jim o‘tkazib yuboriladi) yoki `AFTER` trigger’da `NEW` ni o‘zgartirishga urinish (ta’siri yo‘q).
:::

**Soft delete** — qatorni o‘chirish o‘rniga belgilash: `archived_at timestamptz` (yoki `deleted_at`). Afzalligi — qaytarish mumkin, tarix saqlanadi, FK’lar buzilmaydi. Narxi — **har so‘rovda** `WHERE archived_at IS NULL` ni unutmaslik (view yoki ORM filtri yordam beradi), noyoblik faqat faol qatorlar orasida bo‘lishi uchun partial indeks, va shaxsiy ma’lumotni haqiqatan o‘chirish majburiyati (GDPR’dagi kabi “o‘chirish huquqi”) uchun alohida jarayon.

## Multi-tenancy: tashkilotlar ajralib tursin

TaskFlow’da har tashkilot ma’lumoti boshqalardan ajralgan bo‘lishi kerak. Eng keng tarqalgan model — **umumiy jadvallar + `org_id` ustuni** (shared schema). Uni uch qatlamda himoyalash mumkin:

1. **Ilova** — har so‘rovda `WHERE org_id = $currentOrg` (2-tom 9-bob; repository/ORM filtri).
2. **Sxema** — tarkibiy FK: `tasks (org_id, project_id) → projects (org_id, id)`. Shunda vazifaning `org_id` si loyihasinikidan farq qilishi **mumkin emas** — kod xatosi bilan boshqa tashkilot loyihasiga vazifa yozib bo‘lmaydi.
3. **Baza siyosati** — Row-Level Security: sessiyadagi `app.org_id` dan boshqa qatorlar ko‘rinmaydi (5-bob).

| Model | Izolyatsiya | Narxi | Qachon |
|---|---|---|---|
| Umumiy jadvallar + `org_id` | Mantiqiy (kod + FK + RLS) | Eng arzon, oddiy migratsiyalar | SaaS’larning ko‘pchiligi — TaskFlow |
| Har tashkilotga sxema | Kuchliroq | Minglab sxema — migratsiya va ulanishlar murakkab | Kam sonli katta mijoz |
| Har tashkilotga baza | To‘liq | Eng qimmat | Qat’iy talablar (bank, davlat), maxsus shartnoma |

## Rollar va huquqlar

Ilova `postgres` superuser bilan ulanmasligi kerak. Odatiy bo‘linish:

::: api CREATE ROLE · GRANT … ON … TO … · ALTER DEFAULT PRIVILEGES ¦ PostgreSQL
Rol — foydalanuvchi yoki guruh. `GRANT` obyektlarga huquq beradi, `REVOKE` — oladi. `ALTER DEFAULT PRIVILEGES` kelajakda yaratiladigan jadvallar uchun huquqlarni oldindan belgilaydi.

```sql
CREATE ROLE taskflow_migrator LOGIN PASSWORD '…';   -- sxemani o‘zgartiradi (CI/CD’da)
CREATE ROLE taskflow_app      LOGIN PASSWORD '…';   -- ilova: faqat ma’lumot bilan ishlaydi
CREATE ROLE taskflow_readonly LOGIN PASSWORD '…';   -- hisobot, GUI, analitika

GRANT USAGE ON SCHEMA public TO taskflow_app, taskflow_readonly;
ALTER DEFAULT PRIVILEGES FOR ROLE taskflow_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO taskflow_app;
ALTER DEFAULT PRIVILEGES FOR ROLE taskflow_migrator IN SCHEMA public
  GRANT SELECT ON TABLES TO taskflow_readonly;
```

**Qachon:** har production bazada. Ilova roli jadval yarata, o‘chira, `TRUNCATE` qila olmaydi — SQL injection bo‘lsa ham zarar cheklanadi. **Tipik xato:** `GRANT ALL ON ALL TABLES` faqat **hozir mavjud** jadvallarga ta’sir qiladi; ertaga migratsiya yaratgan jadvalga ilovaning huquqi bo‘lmaydi — `ALTER DEFAULT PRIVILEGES` shu uchun.
:::

## Ishlab turgan jadvalni o‘zgartirish

Production’dagi jadval o‘zgarishi — ehtiyotkor ish: ba’zi `ALTER TABLE` lar jadvalni **to‘liq qulflaydi** va qayta yozadi.

| O‘zgarish | Xavfi | Xavfsiz yo‘li |
|---|---|---|
| `ADD COLUMN … DEFAULT 'x'` (o‘zgarmas qiymat) | PG 11+ da tez, qayta yozmaydi | — |
| `ADD COLUMN … DEFAULT now()` yoki `uuidv7()` (volatile) | Jadval qayta yoziladi | Defaultsiz qo‘shish → bo‘laklab to‘ldirish → keyin `DEFAULT` |
| `SET NOT NULL` | Butun jadval tekshiriladi, qulf ostida | `ADD CONSTRAINT … CHECK (x IS NOT NULL) NOT VALID` → `VALIDATE CONSTRAINT` → `SET NOT NULL` (PG 18+: `ADD CONSTRAINT … NOT NULL x NOT VALID`) |
| `ADD FOREIGN KEY` | Tekshiruv uzoq qulf ostida | `… NOT VALID` → `VALIDATE CONSTRAINT` (yengilroq qulf) |
| `ALTER COLUMN TYPE` | Ko‘pincha qayta yozadi | Yangi ustun → ikki tomonlama yozish → ko‘chirish → almashtirish (6-bob) |
| `CREATE INDEX` | Yozishni bloklaydi | `CREATE INDEX CONCURRENTLY` (4-bob) |

::: api ALTER TABLE … ADD CONSTRAINT … NOT VALID · VALIDATE CONSTRAINT ¦ PostgreSQL
Cheklovni ikki bosqichda qo‘shish: `NOT VALID` — faqat **yangi** yozuvlar tekshiriladi, buyruq bir zumda tugaydi; `VALIDATE CONSTRAINT` — eski qatorlarni tekshiradi, lekin yozishlarni bloklamaydigan qulf bilan.

```sql
ALTER TABLE tasks ADD CONSTRAINT tasks_priority_range CHECK (priority BETWEEN 1 AND 3) NOT VALID;
-- … eski noto‘g‘ri qatorlarni tuzatish …
ALTER TABLE tasks VALIDATE CONSTRAINT tasks_priority_range;
```

**Qachon:** katta jadvalga `CHECK` yoki `FOREIGN KEY` qo‘shishda. **Tipik xato:** migratsiyani bitta tranzaksiyada `ADD … NOT VALID` + `VALIDATE` qilib yozish — qulf baribir tranzaksiya oxirigacha ushlab turiladi; ularni alohida migratsiyalarga ajrating. Har migratsiyada `SET lock_timeout = '3s'` — qulfni kutib butun ilovani to‘xtatib qo‘ymaslik uchun.
:::

::: rare
- **`CREATE DOMAIN`** — cheklovli qayta ishlatiladigan tur: `CREATE DOMAIN email AS text CHECK (VALUE ~ '^[^@]+@[^@]+$')`. [Hujjat](https://www.postgresql.org/docs/current/sql-createdomain.html)
- **Jadval bo‘laklash (partitioning)** — juda katta jadvallarni (log, hodisalar) vaqt bo‘yicha bo‘laklarga ajratish; eski bo‘lakni bir zumda o‘chirish. [Hujjat](https://www.postgresql.org/docs/current/ddl-partitioning.html)
- **`DEFERRABLE INITIALLY DEFERRED`** — FK tekshiruvini `COMMIT` gacha kechiktirish. [Hujjat](https://www.postgresql.org/docs/current/sql-set-constraints.html)
- **Temporal cheklovlar (PG 18+)** — `PRIMARY KEY (room_id, during WITHOUT OVERLAPS)`, `FOREIGN KEY (…, PERIOD valid_at)`. [Hujjat](https://www.postgresql.org/docs/current/ddl-constraints.html)
- **`COMMENT ON TABLE/COLUMN`** — sxema ichidagi hujjat; GUI’lar va hujjat generatorlari ko‘rsatadi.
- **`citext`** kengaytmasi — registrsiz matn turi (email uchun `lower()` indeksining muqobili).
:::

## Muqobillar

| Yondashuv | Kuchli tomoni | Zaif tomoni | Qachon |
|---|---|---|---|
| **SQL-first** (migratsiyalar SQL’da, ORM sxemani o‘qiydi) | Bazaning hamma imkoniyati: partial indeks, `EXCLUDE`, trigger’lar | Tiplarni generatsiya qilish qadami | Murakkab sxema, DBA bilan ishlash |
| **ORM-first** (Prisma schema, Drizzle TS) | Bitta manba, avtomatik tiplar va migratsiyalar | Ba’zi imkoniyatlar faqat “raw SQL” migratsiya bilan | Ko‘p ilovalar — 6-bob |
| **JSONB hamma narsa uchun** | Sxema o‘zgarishisiz yangi maydon | Cheklovlar, FK, statistika yo‘q; sifat kodga tushadi | Faqat haqiqatan o‘zgaruvchan qism (sozlamalar, integratsiya ma’lumoti) |
| **EAV** (`entity, attribute, value` jadvali) | “Istalgan maydon” | So‘rovlar dahshatli, turlar yo‘q — **anti-pattern** | Deyarli hech qachon; o‘rniga JSONB |
| **ID: ULID, Snowflake, NanoID** | Vaqt bo‘yicha tartib (ULID), qisqa (NanoID) | Bazaning o‘z turi emas | Mavjud tizimlar; yangi loyihada — `uuidv7` |

## Tipik xatolar

1. **Cheklovsiz sxema** — “validatsiya kodda bor” deb `NOT NULL`, `UNIQUE`, `CHECK`, FK qo‘ymaslik.
2. **Noyoblikni `SELECT` bilan tekshirish** — poyga holati; `UNIQUE` + `23505`.
3. **FK ustunlariga indeks yo‘q** — sekin `JOIN` va `DELETE`.
4. **Hamma joyda `CASCADE`** — bitta xato `DELETE` katta ma’lumotni o‘chiradi.
5. **Registrli email noyobligi** — `Ali@x.uz` va `ali@x.uz` ikki hisob.
6. **Tenant ustuni bor, lekin tarkibiy FK yoki RLS yo‘q** — bitta unutilgan `WHERE` ma’lumot sizishi.
7. **`ENUM` ni tez-tez o‘zgaradigan ro‘yxat uchun** — qiymatni olib tashlash og‘riqli.
8. **Hisoblagich yoki nusxa ustunlar yangilash mexanizmisiz** — vaqt o‘tib haqiqatdan uzoqlashadi.
9. **Katta jadvalda bir martada `SET NOT NULL` yoki `ALTER TYPE`** — uzoq qulf, ilova to‘xtaydi.
10. **Ilova superuser bilan ulanadi** — injection bo‘lsa butun server xavf ostida.

## Xavfsizlik

- **Eng kam huquq:** alohida migrator, ilova va faqat o‘qish rollari; ilova roli DDL qila olmaydi.
- **Sirlar** (`password_hash`, token xeshlari, API kalitlari) alohida ustunlarda va hech qachon `SELECT *` bilan API’ga chiqmaydi; ularni umuman alohida jadvalga ajratish ham mumkin.
- **Tenant izolyatsiyasi** uch qatlamda: kod, tarkibiy FK, RLS (5-bob).
- **Shaxsiy ma’lumot** — qaysi ustunlarda turgani hujjatlangan (`COMMENT ON COLUMN`), saqlash muddati va o‘chirish jarayoni bor.
- **ID’lar avtorizatsiya o‘rnini bosmaydi** — UUID bo‘lsa ham har so‘rovda ruxsat tekshiriladi.
- **Cheklov xatolari** foydalanuvchiga ichki nomlar bilan emas, tarjima qilingan holda (`users_email_key` → “Bu email band”).

::: new PostgreSQL 18–19
- **PG 18:** `uuidv7()`; virtual generated ustunlar (standart); temporal `PRIMARY KEY/UNIQUE … WITHOUT OVERLAPS` va `FOREIGN KEY … PERIOD`; `NOT NULL` cheklovlarini `NOT VALID` bilan qo‘shish va nomlash; `ALTER TABLE … ALTER CONSTRAINT … NOT ENFORCED` (FK va CHECK uchun).
- **PG 19:** foreign key tekshiruvlari tezlashdi (ommaviy `INSERT` ~2× tezroq); `REPACK (CONCURRENTLY)` — jadvalni bloklamasdan qayta joylash (5-bob).
:::

## Mashqlar

SQL mashqlarida tayyor jadvallar (masalan, `projects`, `users`) “Tayyor jadvallar” bo‘limida. Siz yozgan buyruqlardan keyin testlar bazaga to‘g‘ri va noto‘g‘ri qatorlar yozib ko‘radi va qaysi biri, qaysi **xato kodi** bilan rad etilishini tekshiradi.

:::: ex oson | Cheklovli tasks jadvali
`projects` jadvali tayyor. `tasks` jadvalini yarating: `id int` asosiy kalit; `project_id int` majburiy, `projects(id)` ga FK; `title text` majburiy, uzunligi 1–200; `status text` majburiy, standart `'todo'`, faqat `todo`, `in_progress`, `done`; `priority int` majburiy, standart `2`, 1–3 oralig‘ida.
::: ans
```sql
CREATE TABLE tasks (
  id         int  PRIMARY KEY,
  project_id int  NOT NULL REFERENCES projects (id),
  title      text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  status     text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
  priority   int  NOT NULL DEFAULT 2 CHECK (priority BETWEEN 1 AND 3)
);
```
:::
::::

:::: ex oson | Registrsiz email
`users (id, email, name)` jadvali tayyor. Shunday qiling-ki, `Ali@TaskFlow.uz` va `ali@taskflow.uz` bir vaqtda bo‘la olmasin, lekin email kiritilgan ko‘rinishda saqlansin.
::: ans
```sql
CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email));
```
Muqobil: `ALTER TABLE users ALTER COLUMN email TYPE citext` + `UNIQUE (email)` (`citext` kengaytmasi bilan). Qidiruvda ham `WHERE lower(email) = lower($1)` yozing — shunda indeks ishlaydi.
:::
::::

:::: ex o‘rta | O‘chirish siyosatlari
`users` va `projects` (`owner_id` — `users` ga FK, standart siyosat) tayyor. `tasks (id, project_id, title, assignee_id)` jadvalini yarating: loyiha o‘chirilsa — uning vazifalari ham o‘chsin; foydalanuvchi o‘chirilsa — vazifalar qolsin, ijrochisiz bo‘lib.
::: ans
```sql
CREATE TABLE tasks (
  id          int  PRIMARY KEY,
  project_id  int  NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  title       text NOT NULL,
  assignee_id int  REFERENCES users (id) ON DELETE SET NULL
);
```
Loyiha egasini o‘chirish esa baribir rad etiladi (`23503`): `projects.owner_id` standart `NO ACTION` siyosatida — avval egalikni boshqasiga o‘tkazish kerak.
:::
::::

:::: ex o‘rta | Teglar: ko‘pga-ko‘p
`tasks` tayyor. `labels (id int, name text)` — nom noyob va majburiy, va `task_labels` oraliq jadvalini yarating: bir teg bir vazifaga faqat bir marta biriktirilsin, vazifa yoki teg o‘chirilsa — bog‘lanish ham o‘chsin. Teg bo‘yicha qidiruv uchun indeks qo‘ying.
::: ans
```sql
CREATE TABLE labels (
  id   int  PRIMARY KEY,
  name text NOT NULL UNIQUE
);
CREATE TABLE task_labels (
  task_id  int NOT NULL REFERENCES tasks (id)  ON DELETE CASCADE,
  label_id int NOT NULL REFERENCES labels (id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, label_id)
);
CREATE INDEX task_labels_label_idx ON task_labels (label_id);
```
:::
::::

:::: ex o‘rta | Normallashtirish
Eski tizimdan `orders_flat (order_id, customer_email, customer_name, product, qty, price)` jadvali keldi — mijoz ma’lumoti har buyurtmada takrorlanadi. `customers (id identity, email noyob, name)` va `orders (id, customer_id → customers, product, qty, price)` jadvallarini yarating va ma’lumotni ko‘chiring (`orders.id` = eski `order_id`).
::: ans
```sql
CREATE TABLE customers (
  id    int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name  text NOT NULL
);
CREATE TABLE orders (
  id          int PRIMARY KEY,
  customer_id int NOT NULL REFERENCES customers (id),
  product     text NOT NULL,
  qty         int  NOT NULL CHECK (qty > 0),
  price       numeric(12,2) NOT NULL
);
INSERT INTO customers (email, name)
SELECT DISTINCT ON (customer_email) customer_email, customer_name
FROM orders_flat
ORDER BY customer_email, order_id DESC;          -- eng so‘nggi buyurtmadagi ism

INSERT INTO orders (id, customer_id, product, qty, price)
SELECT f.order_id, c.id, f.product, f.qty, f.price
FROM orders_flat f JOIN customers c ON c.email = f.customer_email;
```
Bir mijozning ismi turli buyurtmalarda farq qilishi mumkin — bu aynan **yangilash anomaliyasi**. Qaysi birini olishni hal qilish kerak (`DISTINCT ON` + tartib — 3-bob).
:::
::::

:::: ex o‘rta | Arxivlangan loyiha nomlari
`projects (id, org_id, name, archived_at)` tayyor. Bir tashkilotda **faol** loyihalar nomi (registrsiz) takrorlanmasin; arxivlangan loyiha nomi esa qayta ishlatilishi mumkin bo‘lsin, boshqa tashkilotlarda — ham.
::: ans
```sql
CREATE UNIQUE INDEX projects_active_name ON projects (org_id, lower(name))
WHERE archived_at IS NULL;
```
:::
::::

:::: ex o‘rta | Hisoblanadigan summa
`order_items (order_id, qty, unit_price)` jadvalini `total` ustuni bilan yarating: `qty × unit_price`, baza o‘zi hisoblab saqlasin (`STORED`), qo‘lda yozib bo‘lmasin. `qty` musbat, `unit_price` manfiy emas.
::: ans
```sql
CREATE TABLE order_items (
  order_id   int NOT NULL,
  qty        int NOT NULL CHECK (qty > 0),
  unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0),
  total      numeric(14,2) GENERATED ALWAYS AS (qty * unit_price) STORED
);
```
:::
::::

:::: ex qiyin | updated_at va version trigger’i
`tasks (id, title, version, created_at, updated_at)` tayyor. Har `UPDATE` da `updated_at` hozirgi vaqtga, `version` esa eski qiymatdan bittaga ko‘p bo‘lsin — so‘rov `version` ga nima yozishidan qat’i nazar.
::: ans
```sql
CREATE FUNCTION touch_row() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  NEW.version    := OLD.version + 1;
  RETURN NEW;
END $$;

CREATE TRIGGER tasks_touch
BEFORE UPDATE ON tasks
FOR EACH ROW EXECUTE FUNCTION touch_row();
```
`BEFORE` — chunki `NEW` ni yozishdan oldin o‘zgartiramiz. `version` ni trigger hisoblagani uchun klient uni “orqaga” qaytara olmaydi; optimistic locking’da ilova `WHERE version = $eski` bilan tekshiradi (5-bob).
:::
::::

:::: ex qiyin | Tashkilotlar aralashmasin
`projects (id, org_id, name)` tayyor. `tasks (id, org_id, project_id, title)` ni shunday yarating-ki, vazifaning `org_id` si uning loyihasining `org_id` siga teng bo‘lmasa, yozish **bazaning o‘zida** rad etilsin.
::: ans
```sql
ALTER TABLE projects ADD CONSTRAINT projects_org_id_id_key UNIQUE (org_id, id);

CREATE TABLE tasks (
  id         int PRIMARY KEY,
  org_id     int NOT NULL,
  project_id int NOT NULL,
  title      text NOT NULL,
  FOREIGN KEY (org_id, project_id) REFERENCES projects (org_id, id)
);
```
Tarkibiy FK uchun havola qilinadigan juftlik noyob bo‘lishi kerak — `id` allaqachon noyob bo‘lsa ham `(org_id, id)` ga alohida `UNIQUE` kerak.
:::
::::

:::: ex qiyin | Xonani ikki marta bron qilib bo‘lmasin
`rooms (id)` tayyor. `bookings (id, room_id, during daterange)` jadvalini yarating: bitta xonaga vaqtlari kesishadigan ikki bron yozib bo‘lmasin; ketma-ket bronlar (`[1-dek, 3-dek)` va `[3-dek, 5-dek)`) — mumkin; boshqa xonalar bir-biriga xalal bermaydi.
::: ans
```sql
CREATE EXTENSION btree_gist;                 -- GiST’da oddiy turlar uchun "=" operatori

CREATE TABLE bookings (
  id      int PRIMARY KEY,
  room_id int NOT NULL REFERENCES rooms (id),
  during  daterange NOT NULL,
  EXCLUDE USING gist (room_id WITH =, during WITH &&)
);
-- PG 18+ muqobili: UNIQUE (room_id, during WITHOUT OVERLAPS)
```
`[)` oraliq — boshi kiradi, oxiri kirmaydi, shuning uchun ketma-ket bronlar kesishmaydi. Ilovada “bo‘sh vaqtmi?” deb `SELECT` qilish poyga holatini yopmaydi — faqat cheklov yopadi (xato kodi `23P01`).
:::
::::

:::: ex o‘rta | Cheklov xatolari → HTTP javoblari
JavaScript’da `createUser({ email, name })` yozing: `users` ga qo‘shib, `{ status: 201, body: qator }` qaytarsin. Email band bo‘lsa (`23505`) — `{ status: 409, body: { title: 'Bu email band' } }`; cheklov yoki majburiy maydon buzilsa (`23514`, `23502`) — `{ status: 422, body: { title: 'Ma’lumot noto‘g‘ri' } }`; boshqa xatolar — qayta tashlansin.
::: ans
```js
async function createUser({ email, name }) {
  try {
    const { rows } = await db.query(
      'INSERT INTO users (email, name) VALUES ($1, $2) RETURNING id, email, name', [email, name])
    return { status: 201, body: rows[0] }
  } catch (e) {
    if (e.code === '23505') return { status: 409, body: { title: 'Bu email band' } }
    if (e.code === '23514' || e.code === '23502') return { status: 422, body: { title: 'Ma’lumot noto‘g‘ri' } }
    throw e
  }
}
```
Haqiqiy API’da bu xaritalash bitta joyda — xatolar filtrida (2-tom 6-bob) va `e.constraint` bo‘yicha aniqroq xabar beriladi.
:::
::::

:::: ex o‘rta | ID strategiyasi
TaskFlow’ning ommaviy API’sida vazifa ID’lari URL’da ko‘rinadi (`/api/tasks/:id`), mobil ilova esa oflayn rejimda vazifa yaratib keyin sinxronlaydi. `bigint identity`, `uuid v4` va `uuid v7` dan qaysi birini tanlaysiz? Har birining bu loyihadagi aniq oqibatini yozing.
::: ans
**`uuid v7`.** Oflayn yaratish uchun ID klientda yaratilishi kerak — `bigint identity` buni qila olmaydi (server bergan raqam). v4 ham klientda yaratiladi, lekin tasodifiy qiymatlar B-tree indeksning har joyiga yoziladi: jadval o‘sgan sari indeks keshga sig‘maydi, yozish sekinlashadi. v7 ning boshi vaqt bo‘lgani uchun yangi qatorlar indeks oxiriga qo‘shiladi. Qo‘shimcha: ketma-ket raqamlar vazifalar sonini va o‘sish sur’atini oshkor qiladi (raqobatchi uchun foydali ma’lumot). v7 ning kamchiligi — yaratilgan vaqtni oshkor qiladi; vazifa uchun bu muammo emas. Har holda ruxsat tekshiruvi ID turidan qat’i nazar majburiy.
:::
::::

:::: ex o‘rta | Ishlab turgan jadvalga majburiy ustun
`tasks` jadvalida 40 million qator, tizim kechayu kunduz ishlaydi. Yangi majburiy `org_id uuid` ustuni qo‘shilishi kerak (qiymati `projects.org_id` dan). `ALTER TABLE tasks ADD COLUMN org_id uuid NOT NULL` nega ishlamaydi va nega xavfli? Qadamlarni yozing.
::: ans
Mavjud qatorlarda qiymat yo‘q — `NOT NULL` darhol buziladi; `DEFAULT` ham yo‘q (har tashkilot uchun boshqa qiymat). Bitta katta `UPDATE` esa 40 mln qatorni bitta tranzaksiyada qayta yozadi: uzoq qulf, katta WAL, replikalar orqada qoladi.

Qadamlar (har biri alohida migratsiya/deploy):
1) `ALTER TABLE tasks ADD COLUMN org_id uuid;` — `NULL` li, bir zumda.
2) Ilova yangi qatorlarga `org_id` ni yoza boshlaydi (deploy).
3) Eski qatorlarni bo‘laklab to‘ldirish: `UPDATE tasks t SET org_id = p.org_id FROM projects p WHERE p.id = t.project_id AND t.org_id IS NULL AND t.id IN (SELECT id FROM tasks WHERE org_id IS NULL LIMIT 10000)` — tsiklda, pauzalar bilan.
4) `ALTER TABLE tasks ADD CONSTRAINT tasks_org_id_nn CHECK (org_id IS NOT NULL) NOT VALID;` → `VALIDATE CONSTRAINT` (yozishlarni bloklamaydi).
5) `ALTER TABLE tasks ALTER COLUMN org_id SET NOT NULL;` — validatsiya qilingan `CHECK` bor, shuning uchun to‘liq skanersiz; keyin `CHECK` ni o‘chirish.
6) Indeks — `CREATE INDEX CONCURRENTLY`, FK — `NOT VALID` + `VALIDATE`. Har qadamda `SET lock_timeout = '3s'`.
:::
::::

::: q
1. Qaysi qoidalar bazada, qaysilari kodda bo‘lishi kerak? Noyoblikni nega faqat baza kafolatlay oladi?
2. Tabiiy va surrogat kalit farqi; `bigint`, `uuid v4`, `uuid v7` ni qachon tanlaysiz?
3. `ON DELETE` siyosatlari va har birining TaskFlow’dagi o‘rni.
4. Nega FK ustunlariga indeks kerak va PostgreSQL uni nega avtomatik qo‘ymaydi?
5. Partial va ifoda bo‘yicha noyob indeks qanday muammolarni hal qiladi?
6. 1NF–3NF ni misol bilan tushuntiring; qachon denormalizatsiya to‘g‘ri?
7. Tarkibiy FK multi-tenancy’da qanday himoya beradi?
8. Katta jadvalga `NOT NULL` ustunni to‘xtovsiz qanday qo‘shasiz?
:::

::: src
- [PostgreSQL: Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)
- [PostgreSQL: UUID Functions (uuidv7)](https://www.postgresql.org/docs/current/functions-uuid.html)
- [PostgreSQL: Generated Columns](https://www.postgresql.org/docs/current/ddl-generated-columns.html)
- [PostgreSQL: Trigger Functions (PL/pgSQL)](https://www.postgresql.org/docs/current/plpgsql-trigger.html)
- [PostgreSQL: ALTER TABLE](https://www.postgresql.org/docs/current/sql-altertable.html)
- [RFC 9562 — UUID versions 6–8](https://www.rfc-editor.org/rfc/rfc9562)
- [PostgreSQL Wiki: Don’t Do This](https://wiki.postgresql.org/wiki/Don%27t_Do_This)
:::
