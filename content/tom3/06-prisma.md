---
num: 6
title: Prisma 7: sxema, tipli so‘rovlar va migratsiyalar
short: Prisma
en: Type-safe data access and safe migrations
zone: teal
zonename: ORM va migratsiya
roadmap: 10-hafta
time: 10–12 soat
versions: Prisma ORM 7.10 · @prisma/adapter-pg · NestJS 12 · Prisma 8 (RC)
lead: 1–5-boblarda SQL’ni qo‘lda yozdik. Haqiqiy ilovada yuzlab so‘rov bo‘ladi va ularning har biri ustun nomi, turi va `NULL` bo‘lishi bilan kodga mos kelishi kerak. ORM bu ko‘prikni avtomatlashtiradi: sxemadan TypeScript tiplari, tipli so‘rovlar, migratsiyalar. Bu bob roadmap tanlovi — Prisma ORM 7 ni to‘liq ko‘rsatadi: Rust’siz ESM client va driver adapterlar, sxema va bog‘lanishlar, CRUD va sahifalash, tranzaksiyalar, xom SQL va TypedSQL, xatolar, Client Extensions, migratsiyalar va ularni to‘xtovsiz o‘tkazish. Oxirida TaskFlow’ning `PrismaTasksRepository` si va muqobillar — Drizzle (shu qo‘llanma backend’i undan foydalanadi), Kysely va Prisma 8.
---

## ORM nima va qachon kerak

**Vazifasi.** ORM (Object-Relational Mapper) jadvallar va kod obyektlari orasidagi tarjimani o‘z zimmasiga oladi: so‘rov tiplari, natija shakli, bog‘langan yozuvlarni yuklash, migratsiyalar. Uch daraja bor:

| Daraja | Misol | Kuchli tomoni | Zaif tomoni |
|---|---|---|---|
| **Xom SQL** | `pg` (1-bob) | To‘liq nazorat, hamma imkoniyat | Tiplar qo‘lda, natija shakli tekshirilmaydi |
| **Query builder** | Kysely, Drizzle (SQL uslubi) | SQL’ga yaqin, tipli, oldindan aytib bo‘ladigan SQL | Sxema/migratsiya — alohida yoki qo‘lda |
| **ORM** | Prisma, TypeORM, MikroORM | Yuqori darajali API, bog‘lanishlar, migratsiyalar, generator | Murakkab SQL (window, `LATERAL`) — xom SQL orqali; abstraksiya “sizadi” |

**Prisma’ning modeli:** bitta **sxema fayli** (`schema.prisma`) — jadvallar va bog‘lanishlarning manbasi. Undan `prisma generate` tipli **client** yaratadi, `prisma migrate` esa SQL **migratsiyalar** yozadi. Shuning uchun tiplar va baza doim bir xil manbadan kelib chiqadi.

## O‘rnatish va sozlash (Prisma 7)

Prisma 7 (2025-noyabr) — katta qayta qurilish: Rust’dagi query engine olib tashlandi, client TypeScript’da yozilgan ES modul, baza bilan **driver adapter** (PostgreSQL uchun — `pg`) orqali gaplashadi. Natija: kichikroq bundle, tezroq so‘rovlar, edge muhitlarda ishlaydi.

```sh
npm install @prisma/client@7 @prisma/adapter-pg@7 dotenv
npm install -D prisma@7
npx prisma init --datasource-provider postgresql
```

```prisma
// prisma/schema.prisma
generator client {
  provider = "prisma-client"           // yangi generator (eski: prisma-client-js)
  output   = "../src/generated/prisma" // majburiy: client endi node_modules’da emas
}

datasource db {
  provider = "postgresql"              // url — prisma.config.ts da
}
```

```ts
// prisma.config.ts — loyiha ildizida
import 'dotenv/config'                 // Prisma 7 .env ni o‘zi o‘qimaydi
import { defineConfig, env } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx prisma/seed.ts' },
  datasource: { url: env('DATABASE_URL') },
})
```

Talablar: Node.js 20.19+ (22+ tavsiya), TypeScript 5.4+, loyiha ESM (`"type": "module"`). Prisma 6 dan o‘tishda: `$use` middleware yo‘q (o‘rniga Client Extensions), `migrate dev` endi seed’ni o‘zi ishga tushirmaydi (`prisma db seed`), `generate` ni ham alohida chaqirish kerak.

::: api new PrismaClient({ adapter: new PrismaPg({ connectionString }) }) ¦ Prisma 7
Client yaratish: driver adapter majburiy. Adapter `pg` havzasini boshqaradi — havza sozlamalari (`max`, `connectionTimeoutMillis`, `ssl`) adapterga beriladi.

```ts
// src/db/prisma.service.ts — NestJS
import { Injectable, OnModuleDestroy } from '@nestjs/common'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client.js'

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 10 }),
      omit: { user: { passwordHash: true } },        // global: parol xeshi hech qachon tasodifan chiqmasin
    })
  }
  async onModuleDestroy() { await this.$disconnect() }
}
```

**Qachon:** ilova bo‘ylab **bitta** nusxa (Nest’da — provider). **Qachon emas:** har so‘rovda `new PrismaClient()` — har biri o‘z havzasi bilan, ulanishlar tez tugaydi.

**Tipik xato:** Prisma 7 ga o‘tib SSL xatosi (`P1010`): Rust engine noto‘g‘ri sertifikatlarni jim o‘tkazardi, `pg` esa tekshiradi. To‘g‘ri yechim — CA sertifikatini ishonchli qilish (`NODE_EXTRA_CA_CERTS`), `rejectUnauthorized: false` emas.
:::

## Sxema: modellar va bog‘lanishlar

TaskFlow sxemasi (2-bobdagi SQL’ning Prisma ko‘rinishi):

```prisma
model Organization {
  id        String    @id @default(dbgenerated("uuidv7()")) @db.Uuid
  name      String
  slug      String    @unique
  createdAt DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)
  projects  Project[]
  members   Membership[]

  @@map("organizations")
}

model Project {
  id         String    @id @default(dbgenerated("uuidv7()")) @db.Uuid
  orgId      String    @map("org_id") @db.Uuid
  org        Organization @relation(fields: [orgId], references: [id], onDelete: Cascade)
  name       String
  archivedAt DateTime? @map("archived_at") @db.Timestamptz(6)
  tasks      Task[]

  @@unique([orgId, id])
  @@index([orgId])
  @@map("projects")
}

enum TaskStatus {
  todo
  in_progress
  done
}

model Task {
  id         String     @id @default(dbgenerated("uuidv7()")) @db.Uuid
  projectId  String     @map("project_id") @db.Uuid
  project    Project    @relation(fields: [projectId], references: [id], onDelete: Cascade)
  title      String     @db.VarChar(200)
  status     TaskStatus @default(todo)
  priority   Int        @default(2) @db.SmallInt
  assigneeId String?    @map("assignee_id") @db.Uuid
  assignee   User?      @relation(fields: [assigneeId], references: [id], onDelete: SetNull)
  dueDate    DateTime?  @map("due_date") @db.Date
  version    Int        @default(1)
  createdAt  DateTime   @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt  DateTime   @updatedAt @map("updated_at") @db.Timestamptz(6)
  labels     TaskLabel[]

  @@index([projectId, status, createdAt(sort: Desc)])
  @@index([assigneeId])
  @@map("tasks")
}

model TaskLabel {                    // aniq (explicit) oraliq model
  taskId  String @map("task_id") @db.Uuid
  labelId String @map("label_id") @db.Uuid
  task    Task   @relation(fields: [taskId], references: [id], onDelete: Cascade)
  label   Label  @relation(fields: [labelId], references: [id], onDelete: Cascade)

  @@id([taskId, labelId])
  @@index([labelId])
  @@map("task_labels")
}
```

| Atribut | Vazifasi |
|---|---|
| `@id`, `@@id([a, b])` | Asosiy kalit (tarkibiy ham) |
| `@default(…)` | `now()`, `autoincrement()`, `uuid(7)` (client yaratadi), `dbgenerated("uuidv7()")` (baza yaratadi) |
| `@unique`, `@@unique` | Noyoblik |
| `@relation(fields, references, onDelete)` | FK va o‘chirish siyosati (`Cascade`, `SetNull`, `Restrict`) |
| `@map` / `@@map` | Kodda `camelCase`, bazada `snake_case` |
| `@db.Uuid`, `@db.Timestamptz(6)`, `@db.Date` | Aniq PostgreSQL turi (standart `DateTime` — `timestamp(3)`, zonasiz!) |
| `@updatedAt` | Har yangilashda Prisma o‘zi vaqt qo‘yadi (baza trigger’i emas) |
| `@@index` | Indeks (Prisma 7 da partial indeks yo‘q — migratsiyada qo‘lda) |

Ko‘pga-ko‘p bog‘lanish uchun Prisma **yashirin** (implicit) oraliq jadval (`_LabelToTask`) ham yarata oladi, lekin unga ustun (kim qo‘shdi, qachon) qo‘shib bo‘lmaydi va nomi sxemaga mos emas. TaskFlow’da — **aniq** `TaskLabel` modeli.

::: warn Diqqat
**`DateTime` standart holatda `timestamp(3)` — zonasiz.** 1-bobdagi qoidaga ko‘ra hodisa vaqti `timestamptz` bo‘lishi kerak: har `DateTime` ustuniga `@db.Timestamptz(6)` yozing. Mavjud sxemani o‘zgartirish — migratsiya (`ALTER COLUMN … TYPE timestamptz USING … AT TIME ZONE 'UTC'`).
:::

## So‘rovlar: CRUD va sahifalash

::: api prisma.task.findMany({ where, orderBy, take, cursor, skip, select | include | omit }) ¦ Prisma Client
Shartga mos yozuvlar ro‘yxati. `where` — filtrlar (`equals`, `in`, `contains`, `gte`, `AND/OR/NOT`, bog‘lanish bo‘yicha `some/every/none`), `select` — aniq maydonlar, `include` — bog‘langan yozuvlar, `omit` — chiqarib tashlash.

```ts
const tasks = await prisma.task.findMany({
  where: {
    projectId,
    status: { in: ['todo', 'in_progress'] },
    title: { contains: q, mode: 'insensitive' },       // ILIKE
    labels: { some: { label: { name: 'backend' } } },  // EXISTS
  },
  orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  take: 21,                                            // limit + 1 (keyingi sahifa bormi)
  ...(cursor && { cursor: { id: cursor }, skip: 1 }),  // keyset sahifalash
  select: { id: true, title: true, status: true, assignee: { select: { id: true, name: true } } },
})
```

**Qaytaradi:** `select` ga mos **aniq tiplangan** obyektlar massivi — `tasks[0].assignee?.name` tip darajasida tekshiriladi.

**Qachon:** ro‘yxat endpoint’lari. `findUnique` — `@id`/`@unique` bo‘yicha bitta; `findFirst` — birinchi mos; `count`, `aggregate`, `groupBy` — statistikalar.

**Tipik xato:** `include` ni chuqur va keng ishlatish (`include: { tasks: { include: { comments: true } } }`) — ko‘p ma’lumot va ko‘p so‘rov; faqat kerakli maydonlarni `select` qiling. Sikl ichida `findUnique` — N+1 (4-bob); o‘rniga bitta `findMany({ where: { id: { in: ids } } })`.
:::

::: api prisma.task.create · update · upsert · delete (… Many) ¦ Prisma Client
Yozish amallari. `create` ichma-ich (nested) yozishni qo‘llaydi — bog‘langan yozuvlar ham bitta tranzaksiyada; `update` — `id` bo‘yicha bitta (topilmasa `P2025` xato); `updateMany` — shart bo‘yicha ko‘p, `{ count }` qaytaradi; `upsert` — bor bo‘lsa yangilash, yo‘q bo‘lsa yaratish.

```ts
const task = await prisma.task.create({
  data: {
    title: dto.title,
    project: { connect: { id: projectId } },
    labels: { create: dto.labelIds.map(labelId => ({ label: { connect: { id: labelId } } })) },
  },
  select: { id: true, title: true, status: true },
})

// Optimistic locking: version mos kelsa yangilanadi
const { count } = await prisma.task.updateMany({
  where: { id, version },
  data: { title, version: { increment: 1 } },
})
if (count === 0) throw new ConflictException('Vazifa boshqa foydalanuvchi tomonidan o‘zgartirilgan')
```

**Qachon:** har “yaratish/tahrir” endpoint’i. `createMany`/`createManyAndReturn` — ommaviy qo‘shish.

**Tipik xato:** `data: req.body` — mass assignment: klient `version`, `orgId` yoki `role` ni yuboradi. Doim DTO’dan aniq maydonlarni oling (2-tom 10-bob).
:::

Prisma `upsert` ko‘pincha `INSERT … ON CONFLICT` ga aylanadi, lekin shart murakkab bo‘lsa “avval o‘qish, keyin yozish” sifatida bajarilishi va parallel so‘rovlarda `P2002` berishi mumkin — kritik joylarda qayta urinish yoki xom SQL (3-bob).

## Tranzaksiyalar

::: api prisma.$transaction(async tx => { … }, { isolationLevel, timeout }) ¦ Prisma Client
**Interaktiv** tranzaksiya: callback ichidagi hamma so‘rov `tx` orqali bitta ulanishda; xato tashlansa — `ROLLBACK`. **Batch** shakli — `prisma.$transaction([q1, q2])` — oldindan tayyorlangan so‘rovlar ro‘yxati.

```ts
await prisma.$transaction(async tx => {
  const from = await tx.account.update({ where: { id: fromId }, data: { balance: { decrement: amount } } })
  if (from.balance.lt(0)) throw new BadRequestException('Mablag‘ yetarli emas')   // Decimal
  await tx.account.update({ where: { id: toId }, data: { balance: { increment: amount } } })
  await tx.outbox.create({ data: { type: 'transfer.done', payload: { fromId, toId, amount } } })
}, { isolationLevel: 'Serializable', timeout: 5_000 })
```

**Qachon:** 5-bobdagi hamma holatlar. **Tipik xato:** callback ichida `prisma.…` (tashqi client) chaqirish — u tranzaksiyadan tashqarida bajariladi; ichida tashqi HTTP — `timeout` (standart 5 s) tugaydi va tranzaksiya bekor bo‘ladi.
:::

## Xom SQL va TypedSQL

ORM hamma narsani qila olmaydi: window funksiyalar, `LATERAL`, rekursiv CTE, `FOR UPDATE SKIP LOCKED`. Buning uchun:

::: api prisma.$queryRaw`…${qiymat}…` · $executeRaw · Prisma.sql / Prisma.join ¦ Prisma Client
Tagged template: `${}` ichidagi qiymatlar **parametr** sifatida yuboriladi (SQL’ga qo‘shilmaydi) — injection’dan himoyalangan. `Prisma.join([…])` — ro‘yxat, `Prisma.sql` — bo‘laklarni xavfsiz yig‘ish. `$queryRawUnsafe(text, …params)` — matnni o‘zingiz yig‘asiz: **xavfli**.

```ts
const top = await prisma.$queryRaw<{ name: string; title: string }[]>`
  SELECT p.name, t.title
  FROM projects p
  CROSS JOIN LATERAL (
    SELECT title FROM tasks WHERE project_id = p.id AND status <> 'done'
    ORDER BY priority, id LIMIT ${perProject}
  ) t
  WHERE p.org_id = ${orgId}::uuid`
```

**Qachon:** ORM API’sida ifodalab bo‘lmaydigan so‘rovlar. **Tipik xato:** ustun yoki tartib nomini `${}` bilan berish — u qiymat sifatida yuboriladi va ishlamaydi; `$queryRawUnsafe` ga foydalanuvchi matnini qo‘shish — injection. Nomlar — faqat oq ro‘yxatdan `Prisma.raw`.
:::

**TypedSQL** — SQL’ni alohida `.sql` faylda yozasiz (`prisma/sql/topTasks.sql`, parametrlar `$1`, `$2`), `prisma generate --sql` bazaga ulanib natija va parametr **tiplarini** chiqaradi, kodda esa `prisma.$queryRawTyped(topTasks(orgId, 3))` — to‘liq tipli xom SQL.

## Xatolar

Prisma bazadagi xatolarni `PrismaClientKnownRequestError` ga o‘raydi (`code` — `P` bilan boshlanadi, `meta` — tafsilot):

| Kod | Ma’nosi | SQLSTATE | API javobi |
|---|---|---|---|
| `P2002` | Noyoblik buzildi (`meta.target` — maydonlar) | `23505` | `409 Conflict` |
| `P2003` | Foreign key buzildi | `23503` | `422` yoki `409` |
| `P2025` | Yozuv topilmadi (`update`, `delete`, `findUniqueOrThrow`) | — | `404` |
| `P2034` | Tranzaksiya konflikti / deadlock — qayta urinish kerak | `40001`, `40P01` | qayta urinish, so‘ng `409`/`503` |
| `P1001`, `P1017` | Bazaga ulanib bo‘lmadi / ulanish uzildi | — | `503` |

NestJS’da bularni bitta global filtrda HTTP’ga aylantiring (2-tom 6-bob) — servislar `try/catch` bilan to‘lib ketmaydi.

## Client Extensions

Prisma 7 da `$use` middleware yo‘q; o‘rniga **Client Extensions** — client’ni kengaytirilgan nusxasi:

::: api prisma.$extends({ query | result | model | client }) ¦ Prisma Client
`query` — so‘rovlarni ushlab o‘zgartirish (filtr qo‘shish, log); `result` — hisoblanadigan maydonlar; `model` — modelga o‘z metodlaringiz; `client` — client darajasidagi metodlar. Natija — **yangi** client (asl o‘zgarmaydi).

```ts
// Soft delete: o‘chirilganlar standart holatda ko‘rinmasin
export const db = prisma.$extends({
  query: {
    project: {
      async findMany({ args, query }) {
        args.where = { ...args.where, archivedAt: null }
        return query(args)
      },
    },
  },
  result: {
    task: {
      isOverdue: {
        needs: { dueDate: true, status: true },
        compute: t => t.status !== 'done' && !!t.dueDate && t.dueDate < new Date(),
      },
    },
  },
})
```

**Qachon:** kesishuvchi qoidalar — soft delete, tenant filtri (`orgId`), audit, so‘rov vaqtini o‘lchash. **Tipik xato:** tenant filtrini faqat extension’ga ishonib qoldirish — `findUnique`, `update`, `$queryRaw` ham bor; filtr hamma operatsiyalarga qo‘llanganini testlang va bazada RLS bilan mustahkamlang (5-bob).
:::

## Migratsiyalar

Sxema o‘zgaradi → Prisma farqni SQL migratsiyaga aylantiradi → migratsiya repoda saqlanadi va har muhitda bir xil tartibda qo‘llanadi.

::: api prisma migrate dev · migrate deploy · migrate status · db push ¦ Prisma CLI
- `migrate dev --name add_labels` — **lokal**: sxema va oxirgi holat farqidan yangi `prisma/migrations/<vaqt>_add_labels/migration.sql` yozadi va qo‘llaydi. **Shadow database** (vaqtinchalik baza) bilan tekshiradi. `--create-only` — yozadi, lekin qo‘llamaydi (SQL’ni qo‘lda tahrirlash uchun).
- `migrate deploy` — **CI/production**: faqat qo‘llanmagan migratsiyalarni ketma-ket bajaradi; hech narsa generatsiya qilmaydi, ma’lumotni o‘chirmaydi.
- `migrate status` — qaysi migratsiyalar qo‘llangan; `migrate resolve --applied <nom>` — qo‘lda qo‘llanganini belgilash; `migrate diff` — ikki holat orasidagi SQL.
- `db push` — migratsiyasiz sxemani bazaga “itarish”: faqat prototip va testlar uchun.

```sh
npx prisma migrate dev --name add_task_labels --create-only   # SQL’ni ko‘rib chiqish/tahrirlash
npx prisma migrate dev                                         # qo‘llash
npx prisma generate                                            # client tiplari (Prisma 7 da alohida)
# CI → production:
npx prisma migrate deploy
```

**Qachon:** har sxema o‘zgarishi — PR’da migratsiya SQL’i ko‘rib chiqiladi. **Qachon emas:** production’da `migrate dev` yoki `db push` — ular ma’lumotni o‘chirishni taklif qilishi mumkin.

**Tipik xato:** qo‘llangan migratsiya faylini tahrirlash — checksum o‘zgaradi, boshqa muhitlarda “drift”. Xato bo‘lsa — **yangi** migratsiya.
:::

Prisma sxemasida ifodalab bo‘lmaydigan narsalar — `--create-only` bilan yaratilgan migratsiyaga qo‘lda: partial va ifoda indekslari, `CHECK` cheklovlari, `EXCLUDE`, trigger’lar, RLS siyosatlari, `GENERATED` ustunlar. `CREATE INDEX CONCURRENTLY` tranzaksiya ichida ishlamaydi — uni **alohida migratsiyada yolg‘iz** buyruq sifatida yozing yoki migratsiyadan tashqari skript bilan qo‘llang va keyin `migrate resolve` bilan belgilang.

## To‘xtovsiz migratsiyalar: expand → contract

Deploy paytida eski va yangi kod **bir vaqtda** ishlaydi (rolling update, 11-bob). Shuning uchun har migratsiya eski kodni ham buzmasligi kerak. Buzadigan o‘zgarishlar (ustun nomini o‘zgartirish, turini almashtirish, o‘chirish) bir necha deploy’ga bo‘linadi:

::: fig Expand → migrate → contract: ustun nomini to‘xtovsiz o‘zgartirish
<!--dg:expand_contract-->
:::

| Bosqich | Baza | Kod |
|---|---|---|
| **1. Expand** | Yangi ustun `estimate_hours` qo‘shiladi (`NULL`li), eski bilan sinxronlovchi trigger | Eski kod ishlayveradi |
| **2. Backfill** | Eski qatorlar bo‘laklab to‘ldiriladi (5-bobdagi kabi, tranzaksiya — har bo‘lak) | — |
| **3. Kod almashadi** | — | Yangi kod yangi ustunni o‘qiydi va **ikkalasiga** yozadi |
| **4. Contract** | Trigger va eski ustun o‘chiriladi (bir necha kundan keyin) | Eski ustun haqida hech narsa bilmaydi |

Qo‘shimcha qoidalar: har migratsiyada `SET lock_timeout`; katta jadvalga indeks — `CONCURRENTLY`; `NOT NULL` va FK — `NOT VALID` + `VALIDATE` (2-bob); ustunni o‘chirishdan oldin ORM sxemasidan olib tashlab deploy qilish (aks holda eski kod `SELECT` da yo‘q ustunni so‘raydi).

## TaskFlow: `PrismaTasksRepository`

2-tomda servis `TasksRepository` port’iga tayangan edi (`MemoryTasksRepository`). Endi — Prisma implementatsiyasi; servis va controller o‘zgarmaydi:

```ts
@Injectable()
export class PrismaTasksRepository implements TasksRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(orgId: string, q: ListTasksQuery): Promise<Page<TaskDto>> {
    const rows = await this.prisma.task.findMany({
      where: { project: { orgId }, status: q.status, assigneeId: q.assigneeId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: q.limit + 1,
      ...(q.cursor && { cursor: { id: q.cursor }, skip: 1 }),
      select: TASK_SELECT,
    })
    const items = rows.slice(0, q.limit)
    return { items, nextCursor: rows.length > q.limit ? items.at(-1)!.id : null }
  }

  async update(orgId: string, id: string, version: number, patch: UpdateTask): Promise<TaskDto> {
    const { count } = await this.prisma.task.updateMany({
      where: { id, version, project: { orgId } },
      data: { ...pick(patch, ['title', 'status', 'priority', 'dueDate', 'assigneeId']), version: { increment: 1 } },
    })
    if (count === 0) {
      const exists = await this.prisma.task.count({ where: { id, project: { orgId } } })
      throw exists ? new VersionConflictError(id) : new TaskNotFoundError(id)
    }
    return this.prisma.task.findUniqueOrThrow({ where: { id }, select: TASK_SELECT })
  }
}
// tasks.module.ts: { provide: TASKS_REPO, useClass: PrismaTasksRepository }
```

Testlar — haqiqiy PostgreSQL’da (Testcontainers yoki CI servisi): `globalSetup` da `prisma migrate deploy`, har test faylidan oldin `TRUNCATE … RESTART IDENTITY CASCADE`. Shu qo‘llanma backend’ining `api/test/global-setup.ts` i aynan shunday (Drizzle bilan).

::: rare
- **Prisma Studio** (`npx prisma studio`) — ma’lumotni brauzerda ko‘rish/tahrirlash (Prisma 7 da yangilangan).
- **`prisma format`, `prisma validate`** — sxemani formatlash va tekshirish (CI’da).
- **Views** (`view` bloki, preview) va **multiSchema** — bir nechta PostgreSQL sxemasi.
- **JSON maydonlar** — `Json` turi, `path` filtrlari; tipini `prisma-json-types-generator` bilan berish.
- **`relationLoadStrategy: 'join' | 'query'`** — bog‘lanishlarni bitta JOIN’li so‘rovda yoki alohida so‘rovlarda yuklash.
- **Prisma Postgres** — Prisma’ning boshqariladigan bazasi; standart Postgres protokoli bilan.
:::

## Muqobillar

| Vosita | Kuchli tomoni | Zaif tomoni | Qachon |
|---|---|---|---|
| **Prisma 7** | Eng yaxshi DX, aniq sxema, migratsiyalar, keng hujjat | Murakkab SQL — xom; partial indeks va boshqalar qo‘lda | Ko‘p jamoalar, roadmap tanlovi |
| **Drizzle ORM** | SQL’ga yaqin, TS sxema, generatsiyasiz tiplar, yengil | Bog‘lanish API’si Prisma’dan kamroq qulay; 1.0 hali kelmagan | SQL biladigan jamoa, edge — **shu qo‘llanma `api/` i** (ADR 0002) |
| **Kysely** | Tipli query builder, aniq SQL | Migratsiya va sxema — o‘zingiz | Murakkab so‘rovlar, mavjud baza |
| **TypeORM 1.x / MikroORM 7** | Klassik ORM (decorator’lar, Unit of Work, identity map) | Ko‘proq “sehr”, yashirin xatti-harakat | Java/C# ORM tajribasi bor jamoa |
| **Prisma 8** (RC) | Kengaytiriladigan arxitektura, ko‘rib chiqiladigan `ops.json` migratsiyalar, partial/ifoda indekslari | Hali RC — API o‘zgarishi mumkin | Yangi loyihada sinab ko‘rish; 7 → 8 bosqichma-bosqich |

## Tipik xatolar

1. **Har so‘rovda yangi `PrismaClient`** — ulanishlar tugaydi.
2. **`DateTime` ni `timestamptz` qilmaslik** — zonasiz vaqt.
3. **`data: req.body`** — mass assignment.
4. **`include` ni ko‘r-ko‘rona** — ortiqcha ma’lumot, parol xeshi API’ga.
5. **Sikl ichida so‘rov** — N+1.
6. **Tranzaksiya callback’ida tashqi `prisma`** — tranzaksiyadan tashqarida.
7. **`$queryRawUnsafe` + foydalanuvchi matni** — injection.
8. **Production’da `migrate dev` / `db push`.**
9. **Qo‘llangan migratsiyani tahrirlash** — drift.
10. **Buzuvchi migratsiyani bitta deploy’da** (ustunni qayta nomlash) — eski kod yiqiladi.

## Xavfsizlik

- **Global `omit`** — `passwordHash`, token xeshlari hech qachon tasodifan javobga tushmaydi; API javoblari — aniq `select`.
- **Xom SQL** — faqat tagged template yoki `Prisma.sql`; `Unsafe` variantlarni lint qoidasi bilan taqiqlash.
- **Tenant filtri** — extension + RLS; `$queryRaw` larda ham `org_id` sharti.
- **Migratsiya roli** alohida (DDL huquqi), ilova roli — faqat DML (2-bob); CI’da `migrate deploy` migrator roli bilan.
- **`DATABASE_URL`** — sir saqlagichda; loglarda va xato xabarlarida ko‘rinmasin.
- **Prisma xato xabarlari** (`meta` bilan) foydalanuvchiga emas — logga; foydalanuvchiga — tarjima qilingan matn.

::: new Prisma 2025–2026
- **Prisma 7** (2025-noyabr): Rust’siz TypeScript client, ESM, `prisma-client` generatori (kod loyihangizda), `prisma.config.ts`, driver adapterlar majburiy; ~3× tezroq so‘rovlar, ~90% kichikroq bundle, tip tekshiruvi tezroq. Hozirgi barqaror versiya — **7.10**.
- **Prisma 6** — 2026-yil 19-noyabrdan **EOL**; **Prisma 8** — RC (PostgreSQL va MongoDB kengaytma sifatida, migratsiyalarda ko‘rib chiqiladigan `ops.json`, partial va ifoda indekslari; 7 bilan bir bazada parallel ishlay oladi). Prisma 7 — 8.0 chiqqandan keyin 18 oy davomida tuzatishlar oladi.
- **Prisma Accelerate** alohida xizmat sifatida rasmiy jadval bo‘yicha 2026-yil 1-dekabrda to‘xtatildi (Prisma Postgres ichidagisi ishlaydi).
:::

## Mashqlar

Prisma Node.js’da ishlaydi, brauzerdagi sandbox’da emas — shuning uchun bu bobdagi mashqlarning bir qismi sxema va kod yozish (javob bilan solishtiring), bir qismi esa brauzerda tekshiriladi: Prisma xatolarini HTTP’ga aylantirish, `findMany` argumentlarini yasash va migratsiya SQL’lari (haqiqiy PostgreSQL 19 da).

:::: ex o‘rta | Sxemani yozing
`Comment` modelini yozing: `id` (uuid, bazada `uuidv7()`), `taskId` → `Task` (vazifa o‘chsa — izohlar ham), `authorId` → `User` (foydalanuvchi o‘chsa — izoh qolsin, muallifsiz), `parentId` → `Comment` (javob; ota izoh o‘chsa — javoblar ham), `body` (matn, 5000 belgigacha), `createdAt` (`timestamptz`). Jadval nomi `comments`, ustunlar `snake_case`; vazifa bo‘yicha va ota izoh bo‘yicha indekslar.
::: ans
```prisma
model Comment {
  id        String    @id @default(dbgenerated("uuidv7()")) @db.Uuid
  taskId    String    @map("task_id") @db.Uuid
  task      Task      @relation(fields: [taskId], references: [id], onDelete: Cascade)
  authorId  String?   @map("author_id") @db.Uuid
  author    User?     @relation(fields: [authorId], references: [id], onDelete: SetNull)
  parentId  String?   @map("parent_id") @db.Uuid
  parent    Comment?  @relation("Replies", fields: [parentId], references: [id], onDelete: Cascade)
  replies   Comment[] @relation("Replies")
  body      String    @db.VarChar(5000)
  createdAt DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)

  @@index([taskId, createdAt])
  @@index([parentId])
  @@map("comments")
}
```
`SetNull` uchun maydon ixtiyoriy (`String?`) bo‘lishi shart. O‘zi-o‘ziga bog‘lanishda ikki tomonni bog‘lash uchun bog‘lanish nomi (`"Replies"`) kerak. `Task` va `User` modellariga ham `comments Comment[]` maydoni qo‘shiladi.
:::
::::

:::: ex oson | Qaysi SQL?
Quyidagi ikki so‘rov qanday natija shaklini qaytaradi va bazaga taxminan qanday SQL yuboradi? Qaysi biri API javobi uchun xavfsizroq?

```ts
const a = await prisma.user.findUnique({ where: { id }, include: { memberships: true } })
const b = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, memberships: { select: { orgId: true, role: true } } } })
```
::: ans
`a` — foydalanuvchining **hamma** ustunlari (global `omit` bo‘lmasa — `passwordHash` ham!) va hamma a’zolik ustunlari. `b` — faqat `id`, `name` va har a’zolikdan `orgId`, `role`. SQL: `users` dan `WHERE id = $1 LIMIT 1` va `memberships` dan `WHERE user_id IN (…)` (yoki `relationLoadStrategy: 'join'` da bitta `LATERAL`/JSON so‘rov); `a` da `SELECT` ro‘yxati to‘liq, `b` da — faqat tanlangan ustunlar. API uchun `b` — javob shakli aniq va sirlar chiqmaydi.
:::
::::

:::: ex o‘rta | Prisma xatolari → HTTP
`mapPrismaError(e)` yozing: `e.code` bo‘yicha `{ status, title }` qaytarsin: `P2002` → `409`, `'Bunday qiymat allaqachon bor'` — agar `e.meta.target` massivida `email` bo‘lsa `'Bu email band'`; `P2003` → `422`, `'Bog‘langan yozuv topilmadi'`; `P2025` → `404`, `'Topilmadi'`; `P2034` → `409`, `'Konflikt, qayta urinib ko‘ring'`; `P1001` yoki `P1017` → `503`, `'Baza vaqtincha ishlamayapti'`; boshqasi — `null` (umumiy 500 ishlovchiga qoldiriladi).
::: ans
```js
function mapPrismaError(e) {
  switch (e && e.code) {
    case 'P2002': {
      const target = (e.meta && e.meta.target) || []
      return { status: 409, title: target.includes('email') ? 'Bu email band' : 'Bunday qiymat allaqachon bor' }
    }
    case 'P2003': return { status: 422, title: 'Bog‘langan yozuv topilmadi' }
    case 'P2025': return { status: 404, title: 'Topilmadi' }
    case 'P2034': return { status: 409, title: 'Konflikt, qayta urinib ko‘ring' }
    case 'P1001':
    case 'P1017': return { status: 503, title: 'Baza vaqtincha ishlamayapti' }
    default: return null
  }
}
```
:::
::::

:::: ex o‘rta | findMany argumentlari
`buildListArgs({ projectId, status, assigneeId, cursor, limit })` yozing — Prisma `findMany` uchun obyekt: `where` da faqat berilgan filtrlar (`projectId` doim), `orderBy: [{ createdAt: 'desc' }, { id: 'desc' }]`, `take: limit + 1` (`limit` 1–100, standart 20), `cursor` berilsa — `cursor: { id }` va `skip: 1`. `select: { id: true, title: true, status: true }`.
::: ans
```js
function buildListArgs({ projectId, status, assigneeId, cursor, limit = 20 }) {
  const n = Math.min(100, Math.max(1, Number(limit) || 20))
  const where = { projectId }
  if (status !== undefined) where.status = status
  if (assigneeId !== undefined) where.assigneeId = assigneeId
  return {
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: n + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: { id: true, title: true, status: true },
  }
}
```
Prisma’ning `cursor` i aynan shu qatordan boshlaydi — `skip: 1` uni o‘tkazib yuboradi. `createdAt` bir xil bo‘lsa tartib `id` bilan barqaror.
:::
::::

:::: ex qiyin | Injection’ni toping
Kod qidiruv endpoint’ida ishlatiladi. Muammoni toping va ikki xil to‘g‘ri variantni yozing.

```ts
const sort = req.query.sort ?? 'created_at'
const rows = await prisma.$queryRawUnsafe(
  `SELECT id, title FROM tasks WHERE title ILIKE '%${req.query.q}%' ORDER BY ${sort} LIMIT 20`)
```
::: ans
Ikkala `${}` ham foydalanuvchi matnini SQL’ga **to‘g‘ridan-to‘g‘ri** qo‘shadi: `q = "' OR 1=1 --"` yoki `sort = "(SELECT password_hash FROM users LIMIT 1)"` — injection. Qo‘shimcha: `%` va `_` wildcard’lari ekranlanmagan.

1) Tagged template + oq ro‘yxat:
```ts
const SORT = { created: Prisma.raw('created_at DESC'), due: Prisma.raw('due_date ASC NULLS LAST') }
const order = SORT[req.query.sort] ?? SORT.created
const pattern = '%' + String(req.query.q ?? '').replace(/[\\%_]/g, m => '\\' + m) + '%'
const rows = await prisma.$queryRaw`SELECT id, title FROM tasks WHERE title ILIKE ${pattern} ORDER BY ${order} LIMIT 20`
```
2) ORM API: `prisma.task.findMany({ where: { title: { contains: q, mode: 'insensitive' } }, orderBy: sort === 'due' ? { dueDate: 'asc' } : { createdAt: 'desc' }, take: 20, select: { id: true, title: true } })` — `contains` maxsus belgilarni o‘zi ekranlaydi.
:::
::::

:::: ex qiyin | Soft delete extension
`projects.archivedAt` bilan soft delete: `findMany`, `findFirst` va `count` arxivlanganlarni standart holatda **ko‘rsatmasin**, lekin chaqiruvchi `where.archivedAt` ni aniq bersa (masalan, arxiv sahifasi) — unga tegilmasin. `delete` esa o‘chirish o‘rniga `archivedAt = now` qo‘ysin. Client Extension yozing.
::: ans
```ts
export const db = prisma.$extends({
  query: {
    project: {
      async $allOperations({ operation, args, query }) {
        if (['findMany', 'findFirst', 'count'].includes(operation)) {
          const a = args as { where?: Prisma.ProjectWhereInput }
          if (!a.where || !('archivedAt' in a.where)) a.where = { ...a.where, archivedAt: null }
          return query(a)
        }
        if (operation === 'delete') {
          return prisma.project.update({ where: (args as Prisma.ProjectDeleteArgs).where, data: { archivedAt: new Date() } })
        }
        return query(args)
      },
    },
  },
})
```
`findUnique` ham bor — uni ham qamrash kerakmi, hal qiling (id bo‘yicha arxivlanganini ochish ba’zan kerak). `deleteMany`, `$queryRaw` va bog‘lanishlar orqali o‘qish (`org.projects`) extension’dan o‘tmasligi mumkin — testlar bilan tekshiring.
:::
::::

:::: ex qiyin | Expand: ustunni to‘xtovsiz qayta nomlash
`tasks.estimate` (soatlar) ustunini `estimate_hours` ga o‘zgartirish kerak, ilova to‘xtamasligi shart. **1-bosqich (expand)** migratsiya SQL’ini yozing: yangi ustunni qo‘shing, mavjud qiymatlarni ko‘chiring va trigger qo‘shing: eski kod `estimate` ga yozsa — `estimate_hours` ham yangilansin, yangi kod `estimate_hours` ga yozsa — `estimate` ham. Eski ustun hali o‘chirilmaydi.
::: ans
```sql
ALTER TABLE tasks ADD COLUMN estimate_hours numeric(4,1);
UPDATE tasks SET estimate_hours = estimate;          -- katta jadvalda — bo‘laklab

CREATE FUNCTION tasks_sync_estimate() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.estimate_hours := COALESCE(NEW.estimate_hours, NEW.estimate);
    NEW.estimate       := COALESCE(NEW.estimate, NEW.estimate_hours);
  ELSIF NEW.estimate IS DISTINCT FROM OLD.estimate THEN
    NEW.estimate_hours := NEW.estimate;
  ELSIF NEW.estimate_hours IS DISTINCT FROM OLD.estimate_hours THEN
    NEW.estimate := NEW.estimate_hours;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER tasks_sync_estimate
BEFORE INSERT OR UPDATE ON tasks
FOR EACH ROW EXECUTE FUNCTION tasks_sync_estimate();
```
Keyingi deploy’larda: kod `estimate_hours` ga o‘tadi → bir necha kundan keyin **contract**: `DROP TRIGGER`, `DROP FUNCTION`, `ALTER TABLE tasks DROP COLUMN estimate`.
:::
::::

:::: ex o‘rta | Prisma bilan bo‘lmaydigan migratsiya
`prisma migrate dev --create-only` bilan bo‘sh migratsiya yaratildi. Uning SQL’ini yozing: `tasks` ga `priority` oralig‘i uchun `CHECK (priority BETWEEN 1 AND 3)` cheklovini (`tasks_priority_range`) katta jadvalni uzoq qulflamasdan (ikki bosqichda) qo‘shing va ochiq vazifalar uchun partial indeks `tasks_open_due (due_date) WHERE status <> 'done'` yarating.
::: ans
```sql
ALTER TABLE tasks ADD CONSTRAINT tasks_priority_range CHECK (priority BETWEEN 1 AND 3) NOT VALID;
ALTER TABLE tasks VALIDATE CONSTRAINT tasks_priority_range;
CREATE INDEX tasks_open_due ON tasks (due_date) WHERE status <> 'done';
```
Production’da katta jadval uchun indeks — `CREATE INDEX CONCURRENTLY`, alohida migratsiyada yolg‘iz (tranzaksiyada ishlamaydi), `VALIDATE` ham alohida migratsiyada bo‘lsa, qulf qisqaroq bo‘ladi.
:::
::::

:::: ex qiyin | Bo‘laklab to‘ldirish
`tasks.org_id` yangi qo‘shilgan va hamma qatorda `NULL` (5 000 qator). `backfill_org(batch int)` **protsedurasini** yozing: har bo‘lakda `batch` tadan qatorni loyihaning `org_id` si bilan to‘ldirib `COMMIT` qilsin va `NULL` qolmaguncha davom etsin. Keyin uni 700 lik bo‘laklar bilan chaqiring.
::: ans
```sql
CREATE PROCEDURE backfill_org(batch int DEFAULT 1000) LANGUAGE plpgsql AS $$
DECLARE n int;
BEGIN
  LOOP
    UPDATE tasks t SET org_id = p.org_id
    FROM projects p
    WHERE p.id = t.project_id
      AND t.id IN (SELECT id FROM tasks WHERE org_id IS NULL LIMIT batch);
    GET DIAGNOSTICS n = ROW_COUNT;
    EXIT WHEN n = 0;
    COMMIT;                       -- har bo‘lak alohida tranzaksiya: qulflar qisqa, WAL bo‘lak-bo‘lak
  END LOOP;
END $$;

CALL backfill_org(700);
```
`DO` blokida `COMMIT` qilib bo‘lmaydi — protsedura kerak (va `CALL` tranzaksiya blokidan tashqarida). Production’da bo‘laklar orasiga pauza (`pg_sleep(0.1)`) qo‘yiladi — replikalar ulgursin.
:::
::::

:::: ex o‘rta | dev, deploy yoki push?
Uch vaziyat: 1) lokal kompyuterda sxemaga yangi model qo‘shdingiz; 2) GitHub Actions production’ga deploy qilyapti; 3) e2e testlar har ishga tushganda bo‘sh test bazasini tayyorlaydi. Har birida qaysi Prisma buyrug‘i va nega? CI’da migratsiya deploy jarayonining qaysi qismida bajariladi?
::: ans
1) `prisma migrate dev --name …` (kerak bo‘lsa avval `--create-only` va SQL’ni ko‘rib chiqish) + `prisma generate` — migratsiya faylini yozadi va PR’ga kiradi.
2) `prisma migrate deploy` — faqat mavjud migratsiyalarni qo‘llaydi, hech narsa yaratmaydi va so‘ramaydi. Yangi kod ishga tushishidan **oldin** alohida qadam/konteyner sifatida (shu qo‘llanmaning `compose.yaml` idagi `migrate` servisi kabi), migratsiyalar esa expand→contract qoidasi bilan eski kodga ham mos.
3) `prisma migrate deploy` (production bilan bir xil yo‘l — migratsiyalarning o‘zi ham test qilinadi) yoki tezlik uchun `prisma db push` — lekin u migratsiya fayllarini tekshirmaydi.
:::
::::

::: q
1. Xom SQL, query builder va ORM farqi; Prisma qaysi biri va uning modeli qanday?
2. Prisma 7 da nima o‘zgardi: generator, `prisma.config.ts`, driver adapter, ESM?
3. `select`, `include`, `omit` farqi; qaysi biri API uchun xavfsizroq va nega?
4. Prisma’da keyset sahifalash va optimistic locking qanday yoziladi?
5. Interaktiv `$transaction` va batch shakli farqi; callback ichida nimaga e’tibor berasiz?
6. `$queryRaw` va `$queryRawUnsafe` farqi; TypedSQL nima beradi?
7. Client Extensions bilan nimalarni qilasiz va ularning chegarasi qayerda?
8. `migrate dev`, `migrate deploy`, `db push` qachon? Prisma sxemasida bo‘lmaydigan narsalar qanday migratsiya qilinadi?
9. Expand → contract naqshini ustunni qayta nomlash misolida tushuntiring.
:::

::: src
- [Prisma: Upgrade to Prisma ORM 7](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7)
- [Prisma: Announcing Prisma ORM 7](https://www.prisma.io/blog/announcing-prisma-orm-7-0-0)
- [Prisma: Release status (7, 8 RC)](https://www.prisma.io/docs/prisma-orm/release-status)
- [Prisma: Schema reference (v7)](https://www.prisma.io/docs/orm/v7/reference/prisma-schema-reference)
- [Prisma: Client Extensions](https://www.prisma.io/docs/orm/prisma-client/client-extensions)
- [Prisma: TypedSQL](https://www.prisma.io/docs/orm/prisma-client/using-raw-sql/typedsql)
- [Prisma: Is Prisma 8 ready for long-lived production apps?](https://www.prisma.io/blog/is-prisma-8-ready-for-long-lived-production-apps)
- [Drizzle ORM](https://orm.drizzle.team/)
:::
