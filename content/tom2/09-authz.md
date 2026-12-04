---
num: 9
title: Avtorizatsiya: rollar, obyekt ruxsatlari va tashkilotlar (multi-tenancy)
short: Avtorizatsiya
en: Authorization and multi-tenancy
zone: coral
zonename: Xavfsizlik
roadmap: 13-hafta
time: 10–12 soat
versions: OWASP API Top 10 (2023) · CASL 6 · nestjs-cls 6 · OpenFGA
lead: Autentifikatsiya “kim?” degan savolga javob berdi; avtorizatsiya “bunga ruxsati bormi?” deb so‘raydi. OWASP API Top 10 ning uchta bandi — 1-o‘rindagi BOLA, 3-o‘rindagi BOPLA va 5-o‘rindagi BFLA — aynan avtorizatsiya xatolari. Bu bobda TaskFlow’ga tashkilotlar, rollar, obyekt va maydon darajasidagi ruxsatlar qo‘shiladi, tenant ajratish esa tasodifga emas, arxitekturaga tayanadigan qilib quriladi.
---

## Uch daraja

::: fig Avtorizatsiya uch savolga javob beradi — har biri OWASP’dagi alohida zaiflik
<!--dg:authz_layers-->
:::

**BOLA (API1)** — eng keng tarqalgan va eng qimmat zaiflik. Klassik ko‘rinish:

```ts
@Get(':id')
get(@Param('id') id: string) {
  return this.tasks.findById(id)           // ✗ autentifikatsiya bor, lekin t_9 kimniki — tekshirilmagan
}
```

Hujumchi o‘z hisobida kiradi va ID’larni almashtirib chiqadi (`t_1`, `t_2`, …). UUID ishlatish **himoya emas** — ID’lar loglarda, URL’larda, eksportlarda sizadi; tekshiruv har doim server tomonda.

## TaskFlow ruxsat modeli

| Daraja | Kim | Nima qila oladi |
|---|---|---|
| Tashkilot **owner** | Yaratuvchi | Hammasi + billing, tashkilotni o‘chirish, owner’ni almashtirish |
| Tashkilot **admin** | Tayinlangan | A’zolarni taklif/chiqarish, barcha loyihalar, vazifalarni o‘chirish |
| Tashkilot **member** | A’zo | O‘zi a’zo loyihalarni ko‘rish, vazifa yaratish, o‘ziga biriktirilgan yoki o‘zi yaratgan vazifani tahrirlash |
| **viewer** | Mehmon | Faqat o‘qish |
| Har qanday rol | — | Faqat **o‘z tashkiloti** ichida; arxivlangan loyihada faqat owner o‘zgartiradi |

::: fig Uch model: rollar, atributlar, munosabatlar
<!--dg:authz_models-->
:::

| Model | Qanday | Kuchli tomoni | Zaif tomoni | Qachon |
|---|---|---|---|---|
| **RBAC** | Rol → ruxsatlar ro‘yxati | Sodda, audit oson | “O‘z vazifasi” kabi shartlarni ifodalay olmaydi | Funksiya darajasi |
| **ABAC** | Foydalanuvchi, resurs, muhit atributlari bo‘yicha qoida | Har qanday shart | Qoidalar tarqoq bo‘lsa — tushunish qiyin | Obyekt va maydon darajasi |
| **ReBAC** | Munosabatlar grafi (Google Zanzibar) | Ierarxiya, ulashish (“papka a’zosi — ichidagi fayllarni ko‘radi”) | Alohida servis, model o‘rganish | Google Docs uslubidagi ulashish, ko‘p darajali ierarxiya |

TaskFlow — **RBAC + ABAC**: tashkilot ichida rol, ustiga obyekt shartlari. Agar keyinchalik “vazifani tashqi odam bilan ulashish” kerak bo‘lsa — ReBAC’ga o‘tish (OpenFGA) asoslanadi.

## Funksiya darajasi: rollar va ruxsatlar

Rollarni kodga to‘g‘ridan-to‘g‘ri yozish (`if (user.role === 'admin')`) tez boshlanadi, lekin har yangi rol butun kodni o‘zgartiradi. Yaxshiroq: kod **ruxsatlar**ni so‘raydi (`tasks:delete`), rollar esa ruxsatlar to‘plami.

```ts
export const ROLES = {
  viewer: { permissions: ['tasks:read', 'projects:read'] },
  member: { inherits: ['viewer'], permissions: ['tasks:create', 'tasks:update', 'comments:*'] },
  admin:  { inherits: ['member'], permissions: ['tasks:*', 'projects:*', 'members:invite', 'members:remove'] },
  owner:  { inherits: ['admin'],  permissions: ['billing:*', 'org:delete', 'org:transfer'] },
} as const

export const RequirePermissions = Reflector.createDecorator<Permission[]>()

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext) {
    const need = this.reflector.getAllAndOverride(RequirePermissions, [ctx.getHandler(), ctx.getClass()]) ?? []
    const user = ctx.switchToHttp().getRequest().user
    return need.every(p => can(user, p))           // false → 403
  }
}

@RequirePermissions(['members:invite'])
@Post('orgs/:orgId/invitations') invite() {}
```

**Muhim:** foydalanuvchining roli **tashkilotga bog‘liq** (Ali bir tashkilotda admin, boshqasida member). Rol `memberships(userId, orgId, role)` jadvalida; token’da faqat joriy tashkilot va rol, yoki har so‘rovda (keshlangan) o‘qiladi. Rol o‘zgarsa — keyingi so‘rovdan kuchga kirishi uchun kesh qisqa yoki token versiyasi oshiriladi (8-bob).

## Obyekt darajasi: BOLA’ga qarshi

Qoidasi oddiy: **resursni ID bo‘yicha emas, “ID + kontekst” bo‘yicha oling.**

```ts
// ✗ avval olish, keyin tekshirish — unutish oson, vaqt orqali sizadi
const task = await this.repo.findById(id)
if (task.orgId !== user.orgId) throw new ForbiddenException()

// ✓ so‘rovning o‘zi cheklangan — begona obyekt umuman topilmaydi
const task = await this.repo.findOne({ id, orgId: user.orgId })
if (!task) throw new NotFoundException()
```

::: note 404 yoki 403?
Foydalanuvchi **ko‘ra olmaydigan** obyekt uchun — `404` (mavjudligini ham oshkor qilmaymiz: “bunday ID bor, lekin sizniki emas” ham ma’lumot). Obyektni **ko‘ra oladi, lekin amal taqiqlangan** bo‘lsa — `403` (masalan, member vazifani ko‘radi, lekin o‘chira olmaydi). Bir xil qaror butun API’da izchil bo‘lsin.
:::

### Shartli qoidalar: ABAC

Obyekt darajasidagi qoidalar ko‘pincha atributlarga bog‘liq: kim yaratdi, kimga biriktirilgan, loyiha arxivdami. Ularni **bitta joyda** — siyosat (policy) funksiyasi yoki kutubxonada saqlang, controller va servislarga sochmang.

```ts
export function canEditTask(user: AuthUser, task: Task, project: Project): Decision {
  if (task.orgId !== user.orgId) return deny('tenant')
  if (project.archived) return user.role === 'owner' ? allow('owner') : deny('archived')
  if (user.role === 'admin' || user.role === 'owner') return allow('role')
  if (task.assigneeId === user.id) return allow('assignee')
  if (task.createdBy === user.id) return allow('creator')
  return deny('default')                         // standart — rad
}
```

Qaror **sababi** bilan qaytsa, uni audit logga yozish va “nega ruxsat yo‘q?” savoliga javob berish oson bo‘ladi.

::: api AbilityBuilder / createMongoAbility / ForbiddenError ¦ @casl/ability
CASL — izomorf (backend va frontendda bir xil) ruxsat kutubxonasi: qoidalar `can(action, subject, fields?, conditions?)` va `cannot(...)` bilan yoziladi, **keyin yozilgan qoida ustun**.

```ts
import { AbilityBuilder, createMongoAbility, ForbiddenError, subject } from '@casl/ability'

export function defineAbilityFor(user: AuthUser) {
  const { can, cannot, build } = new AbilityBuilder(createMongoAbility)
  can('read', 'Task', { orgId: user.orgId })
  can('create', 'Task', { orgId: user.orgId })
  can('update', 'Task', ['title', 'description', 'status'], { orgId: user.orgId, assigneeId: user.id })
  if (user.role === 'admin' || user.role === 'owner') {
    can('manage', 'Task', { orgId: user.orgId })                 // manage = har qanday amal
  }
  cannot('delete', 'Task', { status: 'done' })                    // bajarilganlarni hech kim o‘chirmaydi
  return build()
}

const ability = defineAbilityFor(user)
ability.can('update', subject('Task', task), 'priority')           // maydon darajasida ham
ForbiddenError.from(ability).throwUnlessCan('delete', subject('Task', task))
```

**Kuchli tomonlari:** shartlar MongoDB so‘rov sintaksisida (`$in`, `$ne`), `@casl/prisma` ning `accessibleBy(ability).Task` qoidalardan Prisma `where` filtrini yasaydi (ro‘yxatlar uchun — 3-tom), qoidalarni JSON qilib frontendga yuborish mumkin (Vue’da tugmalarni yashirish uchun — lekin tekshiruv baribir serverda). **Qachon:** ABAC qoidalari ko‘p va ular ham backendda, ham frontendda kerak bo‘lsa.
:::

## Xususiyat darajasi: BOPLA

API3 ikki yo‘nalishda:

- **Yozish (mass assignment):** `PATCH /api/users/me { "role": "admin" }` yoki `PATCH /api/tasks/t_1 { "orgId": "o_2" }`. Himoya: sxemada faqat ruxsatli maydonlar (`strictObject`, 7-bob) **va** rolga qarab qo‘shimcha cheklov (member `assigneeId` ni o‘zgartira olmaydi).
- **O‘qish (ortiqcha oshkor qilish):** javobda boshqa a’zolarning e-pochtasi, `internalNotes`, `costEstimate`. Himoya: javob sxemasi va rolga qarab maydon filtri.

```ts
const WRITABLE: Record<Role, readonly (keyof Task)[]> = {
  viewer: [],
  member: ['title', 'description', 'status'],
  admin:  ['title', 'description', 'status', 'priority', 'assigneeId', 'dueDate'],
  owner:  ['title', 'description', 'status', 'priority', 'assigneeId', 'dueDate'],
}
const forbidden = Object.keys(dto).filter(k => !WRITABLE[user.role].includes(k as keyof Task))
if (forbidden.length) throw new ForbiddenException({ message: 'Bu maydonlarni o‘zgartirib bo‘lmaydi', fields: forbidden })
```

Jim tashlab yuborish (strip) o‘rniga **rad etish** — mijoz o‘zgarish saqlanmaganini biladi va xatolar tezroq topiladi.

## Multi-tenancy: tashkilotlarni ajratish

TaskFlow’da har ma’lumot qatori qaysidir tashkilotga (tenant) tegishli. Eng og‘ir xato — bir mijozning ma’lumoti boshqasiga ko‘rinishi. Uch arxitektura:

| Yondashuv | Qanday | Ajratish | Narx | Qachon |
|---|---|---|---|---|
| **Umumiy jadvallar + `org_id`** | Har jadvalda ustun, har so‘rovda filtr | Mantiqiy | Arzon | SaaS’larning ko‘pchiligi — TaskFlow |
| **Tenant uchun alohida sxema** | `org_7.tasks` | Kuchliroq | O‘rtacha, migratsiyalar ko‘payadi | O‘nlab–yuzlab mijoz |
| **Tenant uchun alohida baza** | Har mijozga o‘z bazasi | Eng kuchli | Qimmat | Bank, davlat, talab qat’iy bo‘lsa |

`org_id` yondashuvida filtrni **qo‘lda yozishga tayanmang** — bitta unutilgan `WHERE` yetarli. Filtr qatlamda bo‘lsin:

::: fig Tenant konteksti guard’da o‘rnatiladi va repository har so‘rovga avtomatik qo‘shadi
<!--dg:tenant_scope-->
:::

::: api ClsModule / ClsService ¦ nestjs-cls
`AsyncLocalStorage` ustidagi so‘rov konteksti: guard’da bir marta yoziladi, istalgan singleton servis yoki repository’da o‘qiladi — parametr sifatida uzatish ham, request scope ham kerak emas.

```ts
// app.module.ts
ClsModule.forRoot({ global: true, middleware: { mount: true, generateId: true } })

// JwtAuthGuard ichida, token tekshirilgandan keyin
this.cls.set('auth', { userId: payload.sub, orgId: payload.org, role: payload.role })

// tasks.repository.ts
@Injectable()
export class TasksRepository {
  constructor(private readonly db: Db, private readonly cls: ClsService) {}
  private get orgId(): string {
    const id = this.cls.get('auth')?.orgId
    if (!id) throw new Error('Tenant konteksti yo‘q')      // fail closed: kontekstsiz so‘rov — xato, “hammasi” emas
    return id
  }
  findMany(filter: TaskFilter) { return this.db.tasks.findMany({ where: { ...filter, orgId: this.orgId } }) }
  findOne(id: string) { return this.db.tasks.findFirst({ where: { id, orgId: this.orgId } }) }
}
```

**Qachon:** har multi-tenant ilovada. **Tipik xato:** fon vazifalarida (navbat, cron) kontekst yo‘q — ular tenant’ni aniq parametr sifatida oladi va `cls.run()` ichida ishlaydi; kontekstsiz holatda “filtrsiz” davom etish eng xavfli natija.
:::

**Ikkinchi qator — baza darajasi:** PostgreSQL **Row-Level Security** (`CREATE POLICY tenant_isolation ON tasks USING (org_id = current_setting('app.org_id')::uuid)`) — ilova kodida xato bo‘lsa ham baza begona qatorlarni qaytarmaydi. 3-tomda Prisma bilan quriladi.

## ReBAC va tashqi avtorizatsiya servislari

Ruxsatlar munosabatlardan kelib chiqsa (“loyiha a’zosi — loyihadagi vazifalarni ko‘radi”, “papkani ulashsam, ichidagilar ham ulashiladi”), Google Zanzibar uslubidagi tizimlar qulay: munosabatlar **tuple**lar sifatida saqlanadi (`task:t9#project@project:p1`), model esa ruxsatlar qanday kelib chiqishini aytadi.

::: api OpenFGA modeli va check() ¦ @openfga/sdk
CNCF loyihasi; model DSL’da yoziladi, ilova munosabatlarni yozadi va `check` qiladi.

```text
model
  schema 1.1
type user
type organization
  relations
    define admin: [user]
    define member: [user] or admin
type project
  relations
    define org: [organization]
    define admin: [user] or admin from org
    define member: [user] or admin or member from org
type task
  relations
    define project: [project]
    define assignee: [user]
    define editor: assignee or admin from project
    define viewer: editor or member from project
```

```ts
await fga.write({ writes: [{ user: 'project:p1', relation: 'project', object: 'task:t9' }] })
const { allowed } = await fga.check({ user: 'user:ali', relation: 'editor', object: 'task:t9' })
const { objects } = await fga.listObjects({ user: 'user:ali', relation: 'viewer', type: 'task' })   // ro‘yxatlar uchun
```

**Qachon:** murakkab ulashish va ierarxiyalar, bir nechta servis bitta ruxsat manbasidan foydalanadi. **Narxi:** alohida servis, munosabatlarni ilova bazasi bilan sinxron saqlash (consistency), ro‘yxatlarni filtrlash qiyinroq.
:::

## NestJS’da hammasini ulash

```ts
@Controller('tasks')
export class TasksController {
  @Patch(':id')
  @RequirePermissions(['tasks:update'])                         // 1. funksiya darajasi — guard
  async update(@Param('id') id: string, @Body({ schema: UpdateTaskSchema }) dto: UpdateTask, @CurrentUser() user: AuthUser) {
    return this.tasks.update(user, id, dto)
  }
}

// tasks.service.ts
async update(user: AuthUser, id: string, dto: UpdateTask) {
  const task = await this.repo.findOne(id)                      // 2. tenant — repository avtomatik
  if (!task) throw new NotFoundException()
  const project = await this.projects.findOne(task.projectId)
  const decision = canEditTask(user, task, project)             // 3. obyekt darajasi — siyosat
  this.audit.authz(user, 'task.update', id, decision)
  if (!decision.allow) throw new ForbiddenException()
  assertWritable(user, dto)                                     // 4. xususiyat darajasi
  return this.repo.update(id, dto, task.version)
}
```

Har qatlam o‘z ishini qiladi; bittasi unutilsa, keyingisi zararni cheklaydi (defense in depth).

::: rare
- **Cerbos** — siyosatlar YAML’da, alohida PDP servisi, ABAC uchun. [cerbos.dev](https://www.cerbos.dev/)
- **Cedar** — AWS’ning ochiq siyosat tili (Amazon Verified Permissions). [cedarpolicy.com](https://www.cedarpolicy.com/)
- **SpiceDB** — Zanzibar’ning boshqa ochiq implementatsiyasi. [authzed.com](https://authzed.com/spicedb)
- **Oso** — siyosatlar Polar tilida, ilova ichida yoki bulutda. [osohq.com](https://www.osohq.com/)
- **Impersonation (“foydalanuvchi sifatida kirish”)** — support uchun; alohida audit va vaqt cheklovi bilan. [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- **Prisma Client extensions** — tenant filtrini ORM darajasida avtomatik qo‘shish; 3-tomda. [Prisma](https://www.prisma.io/docs/orm/prisma-client/client-extensions)
:::

## Muqobillar

| Yondashuv | Qachon |
|---|---|
| Qo‘lda: siyosat funksiyalari + guard (shu bob) | Kichik/o‘rta API, qoidalar soni o‘nlab |
| CASL | ABAC qoidalari ko‘p, frontend bilan bo‘lishish |
| Postgres RLS | Tenant ajratishning ikkinchi qatori, analitik so‘rovlar |
| OpenFGA / SpiceDB | ReBAC, ulashish, ko‘p servis |
| Cerbos / Cedar / OPA | Siyosatlar koddan alohida, xavfsizlik jamoasi boshqaradi |

## Tipik xatolar

1. **ID bo‘yicha olib, tenant’ni tekshirmaslik** (BOLA) — yoki faqat GET’da tekshirib, PATCH/DELETE’da unutish.
2. **Faqat frontendda yashirish** — tugma ko‘rinmasa ham endpoint ochiq (BFLA).
3. **`if (user.role === 'admin')` kod bo‘ylab sochilgan** — yangi rol qo‘shish xavfli.
4. **Rolni token’dan abadiy ishonish** — roldan chiqarilgan admin token muddati tugaguncha admin.
5. **Mass assignment:** `orgId`, `role`, `createdBy` ni body’dan qabul qilish.
6. **Ro‘yxat endpoint’larida filtr yo‘q** — bitta obyekt himoyalangan, `GET /tasks?assigneeId=…` esa hammasini qaytaradi.
7. **Kontekstsiz fon vazifasi** filtrsiz ishlaydi.
8. **Standart “ruxsat”** — hech bir qoida mos kelmasa ruxsat berish; to‘g‘risi — standart **rad**.
9. **403 va 404 aralash** — begona obyekt mavjudligi oshkor bo‘ladi.

## Xavfsizlik: tekshiruv ro‘yxati

- [ ] Har endpoint uchun: funksiya ruxsati (guard), obyekt ruxsati (servis/siyosat), maydon ruxsati (sxema + rol).
- [ ] Tenant filtri repository/ORM qatlamida, kontekst yo‘q bo‘lsa — xato (fail closed); RLS ikkinchi qator.
- [ ] Standart rad; qaror sababi audit logda.
- [ ] Rol o‘zgarishi tez kuchga kiradi (qisqa kesh, token versiyasi).
- [ ] Testlarda “boshqa tenant” va “past rol” holatlari har endpoint uchun (12-bob — avtomatlashtirilgan BOLA testlari).
- [ ] Admin endpoint’lari alohida prefiks va qo‘shimcha himoya (MFA, IP ro‘yxati).

::: new 2025–2026
- **OWASP API Top 10 (2023)** hozirgi nashr: API1 BOLA, API3 BOPLA, API5 BFLA — avtorizatsiya uchta o‘rinni egallaydi.
- **OpenFGA** — 2025-11 da CNCF inkubatsiya loyihasi bo‘ldi; `listObjects` va `BatchCheck` bilan ro‘yxatlarni filtrlash yaxshilandi.
- **nestjs-cls 6** — Nest 11/12 bilan, proxy provider’lar va plugin’lar (Prisma tranzaksiyalari) bilan.
- **AI agentlar** API’ni foydalanuvchi nomidan chaqirmoqda — ularga **minimal** ruxsat (scope) va alohida audit; 4-tomda.
:::

## Mashqlar

:::: ex oson | Qaysi zaiflik?
BOLA (API1), BOPLA (API3) yoki BFLA (API5)? 1) `GET /api/invoices/1043` — boshqa tashkilotning hisobi qaytdi; 2) oddiy foydalanuvchi `POST /api/admin/users/u_5/ban` ni chaqira oldi; 3) `PATCH /api/me { "emailVerified": true }` ishladi; 4) `GET /api/projects/p1/members` boshqa a’zolarning telefon raqamlarini ham qaytaradi; 5) `DELETE /api/tasks/t_9` — t_9 boshqa loyihaniki, lekin o‘chdi.
::: ans
1) BOLA. 2) BFLA. 3) BOPLA (mass assignment). 4) BOPLA (ortiqcha ma’lumot oshkor qilish). 5) BOLA (yoki kontekstga qarab: loyiha a’zosi emas — obyekt darajasi).
:::
::::

:::: ex o‘rta | Rollar va ruxsatlar
`permissionsOf(role, roles)` (merosni hisobga olgan holda, aylanaga chidamli) va `can(user, permission, roles)` yozing: `tasks:*` — `tasks:` bilan boshlanuvchi har qanday ruxsat; noma’lum rol — hech narsa.
::: ans
```js
function permissionsOf(role, roles = ROLES, seen = new Set()) {
  if (seen.has(role) || !roles[role]) return new Set()
  seen.add(role)
  const out = new Set(roles[role].permissions ?? [])
  for (const parent of roles[role].inherits ?? []) for (const p of permissionsOf(parent, roles, seen)) out.add(p)
  return out
}
function can(user, permission, roles = ROLES) {
  const perms = permissionsOf(user?.role, roles)
  const [resource] = permission.split(':')
  return perms.has(permission) || perms.has(resource + ':*')
}
```
:::
::::

:::: ex o‘rta | BOLA’ni tuzating
Express router’dagi `GET /api/tasks/:id` va `DELETE /api/tasks/:id` ni tuzating: begona tashkilot vazifasi — `404`; o‘chirish faqat `admin` (o‘z tashkilotida, aks holda `403`).
::: ans
```js
const router = express.Router()
router.get('/:id', async (req, res) => {
  const task = await repo.findByIdInOrg(req.params.id, req.user.orgId)
  if (!task) return res.status(404).json({ title: 'Topilmadi' })
  res.json(task)
})
router.delete('/:id', async (req, res) => {
  const task = await repo.findByIdInOrg(req.params.id, req.user.orgId)
  if (!task) return res.status(404).json({ title: 'Topilmadi' })
  if (req.user.role !== 'admin') return res.status(403).json({ title: 'Ruxsat yo‘q' })
  await repo.deleteById(task.id)
  res.status(204).end()
})
```
Tartib muhim: avval tenant (404), keyin rol (403) — aks holda begona obyekt uchun 403 qaytib, uning mavjudligi oshkor bo‘ladi.
:::
::::

:::: ex o‘rta | Siyosat sabab bilan
`canEditTask(user, task, project)` ni yozing: natija `{ allow, reason }`. Tartib: boshqa tashkilot — `tenant`; arxivlangan loyiha — faqat owner (`owner`), boshqalar `archived`; admin/owner — `role`; biriktirilgan — `assignee`; yaratuvchi — `creator`; aks holda `default` (rad).
::: ans
```js
const allow = reason => ({ allow: true, reason }), deny = reason => ({ allow: false, reason })
function canEditTask(user, task, project) {
  if (!user || task.orgId !== user.orgId) return deny('tenant')
  if (project.archived) return user.role === 'owner' ? allow('owner') : deny('archived')
  if (user.role === 'admin' || user.role === 'owner') return allow('role')
  if (task.assigneeId === user.id) return allow('assignee')
  if (task.createdBy === user.id) return allow('creator')
  return deny('default')
}
```
:::
::::

:::: ex o‘rta | Maydon ruxsatlari
`assertWritable(user, body)` — rol uchun ruxsat etilmagan maydon bo‘lsa `403` va `fields` ro‘yxati (aks holda body’ni qaytaradi); `toReadable(user, task)` — rol uchun yashirin maydonlarni olib tashlaydi (asl obyekt o‘zgarmaydi). `WRITABLE` va `HIDDEN` jadvallari tayyor.
::: ans
```js
function assertWritable(user, body) {
  const allowed = WRITABLE[user?.role] ?? []
  const fields = Object.keys(body).filter(k => !allowed.includes(k))
  if (fields.length) throw Object.assign(new Error('Bu maydonlarni o‘zgartirib bo‘lmaydi'), { status: 403, fields })
  return body
}
function toReadable(user, task) {
  const hidden = HIDDEN[user?.role] ?? Object.keys(task)
  return Object.fromEntries(Object.entries(task).filter(([k]) => !hidden.includes(k)))
}
```
Noma’lum rol uchun `toReadable` hamma maydonni yashiradi — standart rad.
:::
::::

:::: ex qiyin | Mini CASL
`createAbility(rules)` yozing: qoida `{ action, subject, conditions?, fields?, inverted? }`; `action` — satr, massiv yoki `'manage'` (hammasi); `subject` — tur nomi yoki `'all'`. `can(action, subj, field?)`: `subj` — tur satri yoki `subject('Task', obj)`. Qoidalar **oxiridan** ko‘riladi, birinchi mos kelgani hal qiladi (`!inverted`); obyekt berilsa shartlar tekshiriladi (tenglik va `{ $in: [...] }`), tur satri berilsa shartlar e’tiborsiz; `field` berilsa va qoidada `fields` bo‘lsa — maydon ro‘yxatda bo‘lishi kerak. Mos qoida yo‘q — `false`.
::: ans
```js
function createAbility(rules) {
  const typeOf = s => (typeof s === 'string' ? s : s?.__type)
  const matchAction = (r, a) => r.action === 'manage' || [].concat(r.action).includes(a)
  const matchSubject = (r, t) => r.subject === 'all' || r.subject === t
  const matchCond = (cond, obj) => Object.entries(cond).every(([k, v]) =>
    v && typeof v === 'object' && '$in' in v ? v.$in.includes(obj[k]) : obj[k] === v)
  return {
    can(action, subj, field) {
      const type = typeOf(subj)
      for (let i = rules.length - 1; i >= 0; i--) {
        const r = rules[i]
        if (!matchAction(r, action) || !matchSubject(r, type)) continue
        if (field && r.fields && !r.fields.includes(field)) continue
        if (r.conditions && typeof subj === 'object' && !matchCond(r.conditions, subj)) continue
        return !r.inverted
      }
      return false
    },
    cannot(...args) { return !this.can(...args) },
  }
}
```
Haqiqiy CASL’da yana: `$ne`, `$gt`, ichma-ich maydonlar, `ForbiddenError`, qoidalarni JSON’ga va Prisma filtriga aylantirish.
:::
::::

:::: ex o‘rta | Tenant repository
`createTenantRepo(rows, cls)` yozing: `findMany(filter)`, `findById(id)`, `create(data)`, `update(id, patch)`. Hammasi `cls.get('orgId')` bo‘yicha cheklangan: kontekst yo‘q — xato; filtrdagi `orgId` e’tiborsiz; `create` tashkilotni kontekstdan oladi; `update` begona qatorga `null` qaytaradi va `id`/`orgId` ni o‘zgartirmaydi.
::: ans
```js
function createTenantRepo(rows, cls) {
  const org = () => {
    const id = cls.get('orgId')
    if (!id) throw new Error('Tenant konteksti yo‘q')
    return id
  }
  const strip = ({ id, orgId, ...rest }) => rest
  return {
    findMany(filter = {}) {
      const o = org()
      const { orgId, ...f } = filter
      return rows.filter(r => r.orgId === o && Object.entries(f).every(([k, v]) => r[k] === v))
    },
    findById(id) { const o = org(); return rows.find(r => r.id === id && r.orgId === o) ?? null },
    create(data) { const row = { ...strip(data), id: 't' + (rows.length + 1), orgId: org() }; rows.push(row); return row },
    update(id, patch) {
      const row = this.findById(id)
      if (!row) return null
      Object.assign(row, strip(patch))
      return row
    },
  }
}
```
:::
::::

:::: ex qiyin | ReBAC tekshiruvi
OpenFGA uslubidagi `check(model, tuples, user, relation, object)` yozing. Model: `model[tur][relation] = { direct?, union?: [relation…], from?: [[tupleRelation, targetRelation]…] }`. `direct` — `(object, relation, user)` tuple bor; `union` — shu obyektning boshqa relation’i; `from` — `(object, tupleRelation, X)` tuple’lari bo‘yicha `X` ning `targetRelation` i. Aylanalarga chidamli bo‘lsin.
::: ans
```js
function check(model, tuples, user, relation, object, seen = new Set()) {
  const key = object + '#' + relation
  if (seen.has(key)) return false
  seen.add(key)
  const def = model[object.split(':')[0]]?.[relation]
  if (!def) return false
  if (def.direct && tuples.some(t => t.object === object && t.relation === relation && t.user === user)) return true
  for (const r of def.union ?? []) if (check(model, tuples, user, r, object, seen)) return true
  for (const [via, target] of def.from ?? []) {
    for (const t of tuples) {
      if (t.object === object && t.relation === via && check(model, tuples, user, target, t.user, seen)) return true
    }
  }
  return false
}
```
`seen` bitta tekshiruv daraxti uchun umumiy — bu aylanani to‘xtatadi; haqiqiy tizimlarda chuqurlik chegarasi va kesh ham bor.
:::
::::

:::: ex o‘rta | PoliciesGuard
Nest uchun `@CheckPolicies((ability) => ability.can('read', 'Report'))` dekoratori va `PoliciesGuard` ni yozing (CASL bilan). Nega obyektga bog‘liq tekshiruvlar (aniq vazifani tahrirlash) guard’da emas, servisda qilinadi?
::: ans
```ts
export type PolicyHandler = (ability: AppAbility) => boolean
export const CheckPolicies = Reflector.createDecorator<PolicyHandler[]>()

@Injectable()
export class PoliciesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly abilities: AbilityFactory) {}
  canActivate(ctx: ExecutionContext) {
    const handlers = this.reflector.get(CheckPolicies, ctx.getHandler()) ?? []
    const ability = this.abilities.createFor(ctx.switchToHttp().getRequest().user)
    return handlers.every(h => h(ability))
  }
}

@CheckPolicies([a => a.can('read', 'Report')])
@Get('reports') reports() {}
```
Guard handler’dan **oldin** ishlaydi va obyektni hali bazadan o‘qimagan — u faqat tur darajasida (“hisobot o‘qiy oladimi?”) qaror qila oladi. Aniq obyekt (`task.assigneeId === user.id`) bazadan olingach, servisda `ForbiddenError.from(ability).throwUnlessCan('update', subject('Task', task))` bilan tekshiriladi.
:::
::::

:::: ex oson | 404 yoki 403?
Qaysi status: 1) member boshqa tashkilotning vazifasini so‘radi; 2) member o‘z tashkilotidagi vazifani o‘chirmoqchi (faqat admin mumkin); 3) viewer vazifa yaratmoqchi; 4) mavjud bo‘lmagan vazifa; 5) member o‘zi a’zo bo‘lmagan (lekin o‘z tashkilotidagi) maxfiy loyihani so‘radi.
::: ans
1) `404`. 2) `403` (vazifani ko‘ra oladi, amal taqiqlangan). 3) `403` (funksiya darajasi; `POST /tasks` mavjudligi sir emas). 4) `404`. 5) `404` — maxfiy loyihaning mavjudligi ham ma’lumot; agar loyihalar ro‘yxati tashkilotda hammaga ochiq bo‘lsa — `403`. Qoidani hujjatlashtiring va izchil qo‘llang.
:::
::::

:::: ex o‘rta | Modelni tanlang
Qaysi yondashuv: 1) ichki CRM, 4 ta rol, 20 ta endpoint; 2) TaskFlow’ga “vazifani tashkilotdan tashqaridagi mijoz bilan faqat ko‘rish uchun ulashish” qo‘shilmoqda; 3) bank: siyosatlarni xavfsizlik bo‘limi koddan alohida tasdiqlashi va versiyalashi kerak; 4) 300 ta tenant, ba’zi korporativ mijozlar “ma’lumotimiz alohida bazada bo‘lsin” deydi.
::: ans
1) RBAC + oddiy siyosat funksiyalari (guard’lar). 2) ReBAC’ga yaqin: ulashish yozuvlari (`task_shares(taskId, email, role)`) yoki OpenFGA; obyekt darajasidagi tekshiruv ulashishni ham hisobga oladi, tenant filtri “ulashilgan” istisnoni aniq qo‘llaydi. 3) Tashqi siyosat dvigateli (Cerbos, Cedar, OPA) — siyosatlar alohida repoda, review va testlar bilan. 4) Gibrid: ko‘pchilik umumiy bazada `org_id` + RLS, talab qilgan mijozlar uchun alohida baza (routing tenant bo‘yicha) — narxi shartnomada.
:::
::::

::: q
1. BOLA, BOPLA va BFLA farqi; har biri qaysi qatlamda oldi olinadi?
2. Nega “avval olib, keyin tekshirish” o‘rniga “kontekst bilan olish” yaxshiroq?
3. 404 va 403 qachon qaytariladi?
4. RBAC, ABAC va ReBAC farqlari; TaskFlow nega aralash modelni tanladi?
5. Mass assignment va ortiqcha ma’lumot oshkor qilishga qarshi qanday himoya qilasiz?
6. Multi-tenancy’ning uch arxitekturasi; `org_id` yondashuvida filtr qayerda bo‘lishi kerak?
7. `AsyncLocalStorage` (nestjs-cls) qanday muammoni hal qiladi; fon vazifalarida nima qilinadi?
8. Nega standart qaror “rad” bo‘lishi kerak?
:::

::: src
- [OWASP API1:2023 Broken Object Level Authorization](https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/)
- [OWASP API3:2023 Broken Object Property Level Authorization](https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/)
- [OWASP API5:2023 Broken Function Level Authorization](https://owasp.org/API-Security/editions/2023/en/0xa5-broken-function-level-authorization/)
- [OWASP: Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- [NestJS: Authorization (RBAC, CASL)](https://docs.nestjs.com/security/authorization)
- [CASL](https://casl.js.org/v6/en/)
- [nestjs-cls](https://papooch.github.io/nestjs-cls/)
- [OpenFGA](https://openfga.dev/docs)
- [Google Zanzibar (USENIX ATC 2019)](https://research.google/pubs/zanzibar-googles-consistent-global-authorization-system/)
- [PostgreSQL: Row Security Policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
:::
