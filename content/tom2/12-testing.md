---
num: 12
title: Backend’ni testlash: unit, integratsiya, e2e va xavfsizlik testlari
short: Testlash
en: Testing the backend
zone: navy
zonename: Muhandislik
roadmap: 8- va 31-haftalar
time: 10–12 soat
versions: Vitest 5 · @nestjs/testing 12 · supertest 7 · Testcontainers · MSW 3 · fast-check 4 · k6 1.x
lead: Test — o‘zgartirishga ishonch beradigan xavfsizlik to‘ri. Backend’da u yana uch narsani kafolatlaydi — kontrakt buzilmaydi (frontend va mobil ilova sinmaydi), ruxsatlar har endpoint’da ishlaydi (BOLA testlari) va tashqi servis yiqilganda tizim kutilgandek o‘zini tutadi. Bu bob test turlarini, Nest’ning test modulini, haqiqiy baza bilan integratsiya testlarini, tashqi HTTP’ni soxtalashtirishni, avtorizatsiya matritsasini va test sifatini o‘lchashni ko‘rsatadi.
---

## Qaysi test nimani tekshiradi

::: fig Test portfeli: pastda ko‘p tez testlar, tepada kam sekinlari
<!--dg:test_shape-->
:::

| Tur | Nima | Tezlik | TaskFlow’da misol |
|---|---|---|---|
| **Unit** | Bitta funksiya/klass, bog‘liqliklar soxta | ms | `transition()`, `canEditTask()`, `TasksService` soxta repo bilan |
| **Integratsiya** | Kod + haqiqiy infratuzilma (baza, Redis) | 10–100 ms | `PrismaTasksRepository` optimistic locking bilan |
| **E2E / API** | Butun Nest ilova HTTP orqali | 10–200 ms | `PATCH /api/v1/tasks/:id` → 412, 422, 200 |
| **Kontrakt** | Javoblar OpenAPI/sxemaga mosmi | tez | Har e2e javobi `TaskResponseSchema` dan o‘tadi |
| **Xavfsizlik** | Ruxsatlar, injeksiya, rate limit | tez | Avtorizatsiya matritsasi |
| **Xossa** (property-based) | Tasodifiy kiritmalarda invariantlar | o‘rta | Pagination hech qachon element yo‘qotmaydi |
| **Yuklama** | Kechikish va throughput chegarada | daqiqalar | k6: p95 < 300 ms, 200 so‘rov/s |

**Qoida:** biznes qoidalar — unit (tez, ko‘p); ma’lumotlar bazasi bilan ishlash — integratsiya (soxta bazada SQL xatolari, migratsiyalar, tranzaksiyalar tekshirilmaydi); HTTP kontrakti va ruxsatlar — e2e. Hammasini e2e bilan tekshirish — sekin va xato joyini topish qiyin; hammasini mock bilan — tez, lekin haqiqiy xatolarni o‘tkazib yuboradi.

## Vitest backend’da

NestJS 12 da yangi loyihalar Vitest bilan yaratiladi (1-tomdagi bilan bir xil vosita). Backend uchun farqlar:

```ts
// vitest.config.ts
import { defineConfig } from 'vitest/config'
import swc from 'unplugin-swc'                    // Nest DI uchun dekorator metadata’si kerak (esbuild bermaydi)

export default defineConfig({
  plugins: [swc.vite()],
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
    globalSetup: ['test/global-setup.ts'],        // masalan, Testcontainers bilan Postgres
    pool: 'forks',                                // har ishchi — alohida jarayon (baza ulanishlari uchun xavfsiz)
    coverage: { provider: 'v8', thresholds: { lines: 80, branches: 75 } },
  },
})
```

### Test dublyorlari

| Turi | Nima | Qachon |
|---|---|---|
| **Fake** | Ishlaydigan soddalashtirilgan implementatsiya (xotiradagi repository) | Port’lar uchun eng yaxshi tanlov — testlar xulqni tekshiradi |
| **Stub** | Tayyor javob qaytaradi | “Hamkor 503 qaytarsa nima bo‘ladi?” |
| **Spy** | Haqiqiyni o‘raydi, chaqiruvlarni yozadi | “E-pochta yuborildimi?” |
| **Mock** | Kutilgan chaqiruvlar oldindan belgilanadi | Kam: testlar implementatsiyaga bog‘lanib qoladi |

`vi.mock('../tasks.repository')` (modulni almashtirish) o‘rniga **DI orqali soxta implementatsiya** bering — 5-bobdagi provider token’lari aynan shu uchun.

## Nest test moduli

::: api Test.createTestingModule() / overrideProvider() / useMocker() / compile() ¦ @nestjs/testing
Haqiqiy Nest DI konteynerini test uchun quradi — modul yoki uning bir qismi, istalgan provider almashtiriladi.

```ts
describe('TasksService', () => {
  let service: TasksService
  let repo: MemoryTasksRepository

  beforeEach(async () => {
    repo = new MemoryTasksRepository()
    const moduleRef = await Test.createTestingModule({
      providers: [TasksService, { provide: TASKS_REPO, useValue: repo }, { provide: CLOCK, useValue: fixedClock('2026-12-01T09:00:00Z') }],
    })
      .useMocker(token => (token === EventEmitter2 ? { emitAsync: vi.fn() } : undefined))   // qolganlari — avtomatik
      .compile()
    service = moduleRef.get(TasksService)
  })

  it('bajarilgan vazifani member qayta ocha olmaydi', async () => {
    await repo.insert(aTask().withStatus('done').build())
    await expect(service.reopen(member, 't1')).rejects.toBeInstanceOf(ForbiddenException)
  })
})
```

| Metod | Nima |
|---|---|
| `.overrideProvider(X).useValue/useClass/useFactory` | Modul ichidagi provider’ni almashtirish |
| `.overrideGuard(G)`, `.overrideInterceptor`, `.overridePipe`, `.overrideFilter` | Global yoki dekoratordagilarni almashtirish |
| `.overrideModule(M).useModule(N)` | Butun modulni almashtirish |
| `.useMocker(factory)` | Topilmagan bog‘liqliklar uchun avtomatik soxta |
| `moduleRef.get(X)` / `resolve(X)` | Singleton / request-scoped nusxani olish |
| `moduleRef.createNestApplication()` | E2E uchun to‘liq ilova |

**Tipik xato:** auth guard’ni hamma testlarda `overrideGuard(...).useValue({ canActivate: () => true })` bilan o‘chirib qo‘yish — keyin ruxsatlar hech qayerda tekshirilmaydi. Buning o‘rniga test token’lari bilan haqiqiy guard ishlasin.
:::

## E2E testlar

::: api request(app.getHttpServer()) ¦ supertest
Nest ilovasini portsiz HTTP orqali chaqiradi (4-bobdagi `request(app)` ning o‘zi).

```ts
// test/tasks.e2e-spec.ts
let app: INestApplication
beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MAILER).useValue(new FakeMailer())
    .compile()
  app = moduleRef.createNestApplication()
  configureApp(app)                    // main.ts bilan BIR XIL: prefiks, versiya, pipe, filter, header’lar
  await app.init()
})
afterAll(() => app.close())

it('PATCH eski versiya bilan — 412 problem', async () => {
  const { body: task } = await api(app, ali).post('/api/v1/projects/p1/tasks').send({ title: 'Hisobot' }).expect(201)
  await api(app, ali).patch(`/api/v1/tasks/${task.id}`).set('If-Match', '"v0"').send({ title: 'X' })
    .expect(412)
    .expect('content-type', /application\/problem\+json/)
})
```

**Eng muhim qoida:** `main.ts` dagi sozlamalar (`setGlobalPrefix`, `enableVersioning`, global pipe/filter, `useSecurityHeaders`) **bitta funksiyaga** (`configureApp(app)`) chiqariladi va testda ham chaqiriladi — aks holda testlar production’dan boshqa ilovani tekshiradi (validatsiya yo‘q, xato formati boshqa).
:::

## Haqiqiy baza bilan integratsiya

Repository testlarini soxta bazada yozish — SQL xatolari, indekslar, `UNIQUE` cheklovlari, tranzaksiya izolyatsiyasi tekshirilmaydi degani. **Testcontainers** testlar uchun Docker’da haqiqiy Postgres ko‘taradi:

```ts
// test/global-setup.ts
import { PostgreSqlContainer } from '@testcontainers/postgresql'
export default async function setup() {
  const pg = await new PostgreSqlContainer('postgres:18-alpine').start()
  process.env.DATABASE_URL = pg.getConnectionUri()
  await runMigrations(process.env.DATABASE_URL)          // bir marta
  return async () => { await pg.stop() }
}
```

Testlar orasida izolyatsiya: har test tranzaksiyada va oxirida `ROLLBACK`, yoki jadvallarni `TRUNCATE`, yoki har Vitest ishchisi uchun alohida sxema. To‘liq tafsilot — 3-tomda (Prisma bilan).

## Tashqi HTTP’ni soxtalashtirish

Testlar **hech qachon** haqiqiy tashqi API’ga bormaydi (sekin, beqaror, pulli, ma’lumot sizishi). Ikki yo‘l: adapter’ni DI orqali almashtirish (unit) yoki tarmoq darajasida ushlash (integratsiya/e2e).

::: api setupServer() / http / HttpResponse ¦ msw/node (MSW 3)
Mock Service Worker — `fetch`/Undici so‘rovlarini tarmoq darajasida ushlaydi; kod o‘zgarmaydi.

```ts
import { setupServer } from 'msw/node'
import { http, HttpResponse } from 'msw'

const server = setupServer(
  http.get('https://api.partner.uz/rates', () => HttpResponse.json({ usd: 12650 })),
)
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))     // kutilmagan so‘rov — test xatosi (MSW 2 da: onUnhandledRequest)
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

it('hamkor 503 — keshdagi kursni qaytaradi', async () => {
  server.use(http.get('https://api.partner.uz/rates', () => new HttpResponse(null, { status: 503 })))
  expect(await rates.getUsd()).toEqual({ value: 12600, stale: true })
})
```

**Muqobil:** Undici’ning `MockAgent` (`setGlobalDispatcher`) — qo‘shimcha paketsiz.
:::

## Vaqt, tasodif va test ma’lumotlari

- **Vaqt** — `Clock` porti (5-bob mashqi) yoki `vi.useFakeTimers()` + `vi.setSystemTime()`; token muddati, rate limit oynasi, eskirgan sessiyalar shunday tekshiriladi.
- **Tasodif** — UUID va token generatorlari ham DI orqali; xossa testlari esa **seed** bilan takrorlanadigan bo‘ladi.
- **Test ma’lumotlari** — builder/factory: `aTask().withStatus('done').assignedTo(ali).build()`. Faqat test uchun muhim maydonlar ko‘rsatiladi, qolganlari — mantiqiy standartlar. Testlar umumiy o‘zgaruvchan fixture’larni bo‘lishmaydi.
- **Barqaror snapshot’lar** — o‘zgaruvchan maydonlar (`id`, `createdAt`, `requestId`) placeholder bilan almashtiriladi.

## Avtorizatsiya matritsasi

9-bobdagi BOLA/BFLA xatolarini qo‘lda yozilgan bir-ikkita test ushlamaydi — kimdir yangi endpoint qo‘shadi va testni unutadi. Yechim: **matritsa ma’lumot sifatida**, testlar undan yaratiladi.

::: fig Har endpoint × har aktor uchun kutilgan status — jadvaldan avtomatik testlar
<!--dg:authz_matrix-->
:::

```ts
const MATRIX = [
  { method: 'get', path: '/api/v1/tasks/:task', expect: { anon: 401, viewer: 200, member: 200, admin: 200, otherOrg: 404 } },
  { method: 'delete', path: '/api/v1/tasks/:task', expect: { anon: 401, viewer: 403, member: 403, admin: 204, otherOrg: 404 } },
  // …
]
describe.each(MATRIX)('$method $path', ({ method, path, expect: want }) => {
  it.each(Object.entries(want))('%s → %i', async (actor, status) => {
    const res = await as(actor)[method](fill(path))
    expect(res.status).toBe(status)
  })
})

// qo‘shimcha: Nest marshrutlari ro‘yxatidan matritsada yo‘q endpoint’ni topish
it('har endpoint matritsada', () => expect(listRoutes(app).filter(r => !inMatrix(r))).toEqual([]))
```

## Kontrakt va xossa testlari

**Kontrakt:** e2e javoblari javob sxemasidan (`TaskResponseSchema.parse(res.body)`) yoki OpenAPI’dan o‘tkaziladi — hujjat va haqiqat ajralmaydi. Ko‘p jamoali tizimlarda — consumer-driven kontraktlar (Pact): iste’molchi kutganini yozadi, provayder CI’da tekshiradi.

::: api fc.assert / fc.property / arbitraries ¦ fast-check
Xossaga asoslangan test: “har qanday kiritma uchun bu xossa to‘g‘ri” — kutubxona yuzlab tasodifiy kiritma yaratadi, xato topsa — uni eng kichik misolgacha **qisqartiradi** (shrinking).

```ts
import fc from 'fast-check'

it('cursor pagination hech narsani yo‘qotmaydi va takrorlamaydi', () => {
  fc.assert(fc.property(
    fc.uniqueArray(fc.integer({ min: 1, max: 10_000 }), { maxLength: 200 }),
    fc.integer({ min: 1, max: 50 }),
    (ids, limit) => {
      const all = collectAllPages(ids.map(id => ({ id })), limit)       // 3-bobdagi paginate
      expect(all.map(x => x.id)).toEqual([...ids].sort((a, b) => a - b))
    },
  ))
})
```

**Qachon:** parser’lar, pagination, ruxsat qoidalari, serializatsiya, pul hisob-kitoblari — chegaraviy holatlar ko‘p joylar.
:::

## Test sifatini o‘lchash

- **Qamrov (coverage)** — qaysi qatorlar ishladi; past qamrov — signal, yuqori qamrov — kafolat emas (tekshiruvsiz test ham qatorni “qamraydi”).
- **Mutatsion test** (Stryker) — kodga ataylab xato kiritadi (`>` → `>=`, `&&` → `||`) va testlar uni ushlaydimi tekshiradi; “tirik qolgan mutant” — tekshirilmagan xulq. Har PR’da emas, muhim modullar uchun davriy.
- **Beqaror (flaky) testlar** — vaqt, tartib, umumiy holat, tarmoq, parallellik sabab bo‘ladi. Qoida: beqaror test darhol karantinga va tuzatishga; “qayta ishga tushirish” — yechim emas.

## Yuklama testi

```js
// load/tasks.js — k6
import http from 'k6/http'
import { check, sleep } from 'k6'

export const options = {
  stages: [{ duration: '1m', target: 50 }, { duration: '3m', target: 200 }, { duration: '1m', target: 0 }],
  thresholds: { http_req_duration: ['p(95)<300'], http_req_failed: ['rate<0.01'] },
}
export default function () {
  const r = http.get(`${__ENV.BASE}/api/v1/projects/p1/tasks?limit=20`, { headers: { Authorization: `Bearer ${__ENV.TOKEN}` } })
  check(r, { 'status 200': res => res.status === 200 })
  sleep(1)
}
```

Yuklama testi production’ga o‘xshash muhitda (staging), haqiqatga yaqin ma’lumot hajmi bilan; natija — qayerda tiqilinch (baza indekslari, N+1, pool hajmi). 3-tomda kuzatuv vositalari bilan birga.

::: rare
- **`node:test`** — Node’ning o‘rnatilgan test runner’i: `node --test`, `mock.fn()`, `mock.timers`, snapshot; bog‘liqliksiz kichik paketlar uchun. [Hujjat](https://nodejs.org/api/test.html)
- **Pact** — consumer-driven kontrakt testlari. [pact.io](https://docs.pact.io/)
- **Schemathesis** — OpenAPI’dan avtomatik fuzz-testlar (kutilmagan kiritmalar bilan 500 qidirish). [schemathesis.io](https://schemathesis.io/)
- **Stryker** — mutatsion test, Vitest runner bilan. [stryker-mutator.io](https://stryker-mutator.io/)
- **Testcontainers modullari** — Postgres, Redis, Kafka, LocalStack (S3). [node.testcontainers.org](https://node.testcontainers.org/)
- **`app.inject()`** — Fastify adapterida supertest o‘rniga. [NestJS](https://docs.nestjs.com/fundamentals/testing)
:::

## Muqobillar

| Vosita | Qachon |
|---|---|
| **Vitest** | Nest 12 standarti, tez, ESM, 1-tom bilan bir xil |
| **Jest** | Mavjud Nest (≤ 11) loyihalarining ko‘pchiligi; ESM bilan qiyinroq |
| **node:test** | Bog‘liqliksiz kutubxonalar, oddiy skriptlar |
| **Playwright API testing** | Frontend e2e bilan bitta vositada API ham |
| **Bruno / Postman to‘plamlari** | Qo‘lda tekshiruv, hujjat; avtomatik testlarni almashtirmaydi |

## Tipik xatolar

1. **E2E’da `main.ts` sozlamalari yo‘q** — testlar boshqa ilovani tekshiradi.
2. **Guard’larni testlarda o‘chirish** — ruxsat xatolari CI’dan o‘tib ketadi.
3. **Hamma narsani mock qilish** — testlar implementatsiyani takrorlaydi, refaktoring testlarni sindiradi.
4. **Repository’ni soxta bazada test qilish** — SQL xatolari production’da chiqadi.
5. **Haqiqiy tashqi API’ga so‘rov** testlardan.
6. **Umumiy o‘zgaruvchan fixture** — testlar tartibga bog‘liq, parallelda yiqiladi.
7. **`Date.now()` va `Math.random()` to‘g‘ridan-to‘g‘ri** — beqaror testlar.
8. **Faqat “happy path”** — 400/401/403/404/409/412/422 holatlari tekshirilmaydi.
9. **Qamrov foiziga sig‘inish** — tekshiruvsiz testlar.

## Xavfsizlik testlari

- [ ] Avtorizatsiya matritsasi har endpoint uchun (anonim, rollar, boshqa tenant) va “matritsada yo‘q endpoint” tekshiruvi.
- [ ] Mass assignment: har PATCH/POST’da taqiqlangan maydonlar bilan so‘rov → 400/403.
- [ ] Injeksiya: qidiruv va saralash parametrlarida SQL/operator payload’lari → 400, 500 emas.
- [ ] Rate limit: login’ga N+1 so‘rov → 429 va `Retry-After`.
- [ ] Xato javoblarida stack trace va ichki xabar yo‘qligi.
- [ ] Token: muddati o‘tgan, boshqa `aud`, `alg: none`, o‘zgartirilgan imzo → 401.
- [ ] CI’da SAST, bog‘liqliklar va sirlar skaneri (10-bob).

::: new 2025–2026
- **Vitest 5** (2026-09) — tezlik, `vi.when`, `clearMocks` standart holatda yoqilgan, Temporal’ni soxtalashtirish; 4.0 (2025-10) da Browser Mode barqaror bo‘lgan edi.
- **MSW 3** (2026-09) — faqat ESM, Node 22+, `onUnhandledRequest` → `onUnhandledFrame`.
- **NestJS 12** — yangi loyihalar Vitest bilan (ESM rejimida), hujjatlardagi misollar `vi.fn()` bilan.
- **k6 1.0** (2025) — barqaror API, TypeScript skriptlari to‘g‘ridan-to‘g‘ri.
- **Node test runner** — snapshot testlari va `mock.timers` barqarorlashdi.
- **AI yordamchilar** testlar yozishni tezlashtirdi — lekin ular ko‘pincha implementatsiyani takrorlaydi; testning **nimani** tekshirishini inson belgilaydi (4-tom).
:::

## Mashqlar

:::: ex oson | Qaysi test?
Qaysi tur bilan tekshirasiz (unit, integratsiya, e2e, kontrakt, xossa, yuklama): 1) `transition()` status mashinasi; 2) `UNIQUE(org_id, slug)` cheklovi 409 ga aylanadi; 3) `GET /tasks` javobi OpenAPI’dagi sxemaga mos; 4) 200 so‘rov/s da p95 < 300 ms; 5) `parseSort()` har qanday satrda yiqilmaydi va faqat ruxsatli maydonlarni qaytaradi; 6) member boshqa tashkilot vazifasini o‘chira olmaydi.
::: ans
1) Unit. 2) Integratsiya (haqiqiy Postgres — Testcontainers) + filter uchun e2e. 3) Kontrakt (e2e javobini sxema bilan). 4) Yuklama (k6). 5) Xossa (fast-check). 6) E2E (avtorizatsiya matritsasi).
:::
::::

:::: ex o‘rta | Test ma’lumotlari builder’i
`aTask()` builder’ini yozing: standart qiymatlar (`id` — har safar yangi `t1`, `t2`…, `title: 'Vazifa'`, `status: 'todo'`, `orgId: 'o1'`, `assigneeId: null`, `version: 1`); zanjirli metodlar `withStatus(s)`, `assignedTo(userId)`, `inOrg(orgId)`, `with(patch)`; `build()` har safar **yangi** obyekt; `resetIds()` hisoblagichni nolga.
::: ans
```js
let seq = 0
function resetIds() { seq = 0 }
function aTask() {
  const props = { id: 't' + ++seq, title: 'Vazifa', status: 'todo', orgId: 'o1', assigneeId: null, version: 1 }
  const b = {
    withStatus(s) { props.status = s; return b },
    assignedTo(u) { props.assigneeId = u; return b },
    inOrg(o) { props.orgId = o; return b },
    with(patch) { Object.assign(props, patch); return b },
    build() { return { ...props } },
  }
  return b
}
```
:::
::::

:::: ex o‘rta | Soxta repository va kontrakt testi
`createMemoryTasksRepo()` yozing — haqiqiy repository bilan **bir xil xulq**: `insert(task)` (`version: 1`), `findById(id)` (yo‘q — `null`), `update(id, patch, expectedVersion)` (versiya mos kelmasa — `code: 'conflict'`, yo‘q — `code: 'not_found'`, muvaffaqiyatda `version + 1`), `list({ orgId, status })` (`id` bo‘yicha tartib). Qaytarilgan obyektlar **nusxa** — ularni o‘zgartirish omborga ta’sir qilmaydi. Testlar — umumiy “kontrakt to‘plami” (xuddi shu testlar Prisma repository’ga ham qo‘llanadi).
::: ans
```js
function createMemoryTasksRepo() {
  const rows = new Map()
  const err = code => Object.assign(new Error(code), { code })
  return {
    async insert(task) { const row = { ...task, version: 1 }; rows.set(row.id, row); return { ...row } },
    async findById(id) { const r = rows.get(id); return r ? { ...r } : null },
    async update(id, patch, expectedVersion) {
      const r = rows.get(id)
      if (!r) throw err('not_found')
      if (r.version !== expectedVersion) throw err('conflict')
      const next = { ...r, ...patch, id: r.id, version: r.version + 1 }
      rows.set(id, next)
      return { ...next }
    },
    async list({ orgId, status } = {}) {
      return [...rows.values()]
        .filter(r => (!orgId || r.orgId === orgId) && (!status || r.status === status))
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
        .map(r => ({ ...r }))
    },
  }
}
```
:::
::::

:::: ex qiyin | Avtorizatsiya matritsasini ishga tushiring
`runMatrix(app, matrix, tokens)` yozing: `matrix` — `[{ method, path, expect: { anon, member, admin, otherOrg } }]`; har aktor uchun so‘rov (`anon` — token’siz, boshqalari `Authorization: Bearer <tokens[actor]>`) yuboring va kutilgan status bilan solishtiring. Natija: `{ total, failures: [{ method, path, actor, expected, actual }] }`. Prelude’dagi ilovada ataylab BOLA xatosi bor — testlar uni topishingizni kutadi.
::: ans
```js
async function runMatrix(app, matrix, tokens) {
  const failures = []
  let total = 0
  for (const { method, path, expect: want } of matrix) {
    for (const [actor, expected] of Object.entries(want)) {
      let req = request(app)[method](path)
      if (actor !== 'anon') req = req.set('Authorization', 'Bearer ' + tokens[actor])
      const res = await req
      total++
      if (res.status !== expected) failures.push({ method, path, actor, expected, actual: res.status })
    }
  }
  return { total, failures }
}
```
:::
::::

:::: ex o‘rta | Barqaror snapshot
`sanitize(value)` yozing: chuqur nusxa, unda UUID’lar → `'<uuid>'`, ISO sana-vaqt satrlari (`2026-12-01T10:00:00.000Z` kabi) → `'<date>'`, `requestId`, `traceId` kalitlari qiymati → `'<id>'`; massivlar va ichma-ich obyektlar ham; asl qiymat o‘zgarmaydi.
::: ans
```js
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/
const VOLATILE_KEYS = new Set(['requestId', 'traceId'])
function sanitize(value, key) {
  if (key && VOLATILE_KEYS.has(key)) return '<id>'
  if (Array.isArray(value)) return value.map(v => sanitize(v))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, sanitize(v, k)]))
  if (typeof value === 'string') return UUID.test(value) ? '<uuid>' : ISO.test(value) ? '<date>' : value
  return value
}
```
:::
::::

:::: ex qiyin | Mini property-based testing
`check(property, gens, { runs = 100, seed = 1 })` yozing: `gens` — generatorlar massivi (har biri `(rng) => qiymat`), `rng` — prelude’dagi `mulberry32(seed)`; xossa `false` qaytarsa yoki xato tashlasa — `{ ok: false, counterexample, run }`; hammasi o‘tsa — `{ ok: true, runs }`. **Qisqartirish:** butun son argumentlarni nolga qarab (`Math.trunc(x / 2)`, keyin `x - sign(x)`) kichraytiring, xossa hamon yiqilsa — kichigini oling. So‘ng berilgan `pageCount` funksiyasidagi xatoni toping.
::: ans
```js
function check(property, gens, { runs = 100, seed = 1 } = {}) {
  const rng = mulberry32(seed)
  const fails = args => { try { return property(...args) === false } catch { return true } }
  for (let run = 1; run <= runs; run++) {
    let args = gens.map(g => g(rng))
    if (!fails(args)) continue
    let improved = true
    while (improved) {
      improved = false
      for (let i = 0; i < args.length; i++) {
        if (!Number.isInteger(args[i]) || args[i] === 0) continue
        for (const cand of [Math.trunc(args[i] / 2), args[i] - Math.sign(args[i])]) {
          const next = args.with(i, cand)
          if (fails(next)) { args = next; improved = true; break }
        }
      }
    }
    return { ok: false, counterexample: args, run }
  }
  return { ok: true, runs }
}
```
`pageCount(total, size)` `Math.floor` ishlatgan — masalan, `total = 9, size = 2` da 4 sahifa (9-element yo‘qoladi); to‘g‘risi `Math.ceil`. Qisqartirish tasodifiy katta misolni (`[537, 23]`) kichik va tushunarli misolga olib keladi. Bu ochko‘z (greedy) qisqartirish — u mahalliy minimumda to‘xtashi mumkin (`[1, 2]` gacha emas); fast-check murakkabroq strategiyalarni ishlatadi.
:::
::::

:::: ex o‘rta | Soxta soat
`createFakeClock(start = 0)` yozing: `now()`, `setTimeout(fn, ms)` (id qaytaradi), `clearTimeout(id)`, `advance(ms)` — vaqtni oldinga suradi va muddati kelgan taymerlarni **vaqt tartibida** (teng bo‘lsa — qo‘shilish tartibida) ishga tushiradi; taymer ichida qo‘shilgan yangi taymer ham, agar muddati shu `advance` oralig‘ida bo‘lsa, ishlaydi; `fn` ishlaganda `now()` uning muddatiga teng.
::: ans
```js
function createFakeClock(start = 0) {
  let t = start, seq = 0
  const timers = new Map()
  return {
    now: () => t,
    setTimeout(fn, ms = 0) { const id = ++seq; timers.set(id, { at: t + ms, fn, id }); return id },
    clearTimeout(id) { timers.delete(id) },
    advance(ms) {
      const end = t + ms
      for (;;) {
        const due = [...timers.values()].filter(x => x.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0]
        if (!due) break
        timers.delete(due.id)
        t = due.at
        due.fn()
      }
      t = end
    },
  }
}
```
:::
::::

:::: ex o‘rta | Soxta fetch
`createMockFetch(handlers)` yozing (MSW’ning kichik nusxasi): handler `{ method, path, reply }` — `path` da `:param` bo‘lishi mumkin; `reply({ params, url, body })` → `{ status = 200, json }`; qaytgan funksiya `fetch(url, init)` kabi ishlaydi va `{ ok, status, json() }` qaytaradi; mos handler yo‘q — `Error('Unhandled request: GET https://…')`; `calls` massivi — `{ method, url, body }`.
::: ans
```js
function createMockFetch(handlers) {
  const calls = []
  const match = (pattern, pathname) => {
    const a = pattern.split('/'), b = pathname.split('/')
    if (a.length !== b.length) return null
    const params = {}
    for (let i = 0; i < a.length; i++) {
      if (a[i].startsWith(':')) params[a[i].slice(1)] = decodeURIComponent(b[i])
      else if (a[i] !== b[i]) return null
    }
    return params
  }
  const fetch = async (input, init = {}) => {
    const url = new URL(input)
    const method = (init.method ?? 'GET').toUpperCase()
    const body = init.body ? JSON.parse(init.body) : undefined
    calls.push({ method, url: url.href, body })
    for (const h of handlers) {
      if (h.method.toUpperCase() !== method) continue
      const params = match(h.path, url.origin + url.pathname)
      if (!params) continue
      const { status = 200, json } = await h.reply({ params, url, body })
      return { ok: status >= 200 && status < 300, status, json: async () => json }
    }
    throw new Error(`Unhandled request: ${method} ${url.href}`)
  }
  fetch.calls = calls
  return fetch
}
```
:::
::::

:::: ex o‘rta | Beqaror test
CI’da ba’zan yiqiladigan test: `it('eskirgan sessiyani tozalaydi', async () => { await sessions.create({ expiresAt: new Date(Date.now() + 1000) }); await sleep(1100); await job.purge(); expect(await sessions.count()).toBe(0) })`. Yana bir test boshqa faylda shu jadvalga yozadi, testlar parallel ishlaydi. Beqarorlik sabablari va tuzatish yo‘llari.
::: ans
Sabablar: 1) haqiqiy vaqt va `sleep` — sekin CI’da `purge` va `Date.now()` oralig‘i farq qiladi, test ham 1 s sekinlashadi; 2) umumiy jadval — parallel test o‘z sessiyasini qo‘shadi, `count()` 0 bo‘lmaydi; 3) `purge` ichidagi vaqt (baza `now()` yoki ilova `Date.now()`) farqi. Tuzatish: soatni DI orqali berish (`clock.advance(1001)`) yoki `vi.setSystemTime`; `sleep` yo‘q; har test o‘z ma’lumotini yaratadi va faqat o‘zinikini tekshiradi (`count({ userId })`) yoki tranzaksiya/sxema bo‘yicha izolyatsiya; vaqt manbai bitta (ilova soati yoki baza `now()`, aralash emas).
:::
::::

:::: ex o‘rta | E2E sozlamasi
Jamoada e2e testlar yashil, lekin production’da: noto‘g‘ri body 500 qaytaryapti (testda 400 edi), yo‘llar `/api/v1/...` (testlarda `/tasks`). Nima sabab va qanday tuzilma bilan oldini olasiz?
::: ans
Testda `createNestApplication()` dan keyin `main.ts` dagi sozlamalar takrorlanmagan yoki boshqacha takrorlangan: production’da global pipe yo‘q (yoki testda qo‘shimcha), prefiks va versiyalash faqat `main.ts` da. Yechim: `export function configureApp(app: INestApplication) { app.setGlobalPrefix('api'); app.enableVersioning(...); app.useGlobalPipes(...); app.useGlobalFilters(...); app.useSecurityHeaders(...); app.enableCsrfProtection(...) }` — `main.ts` ham, testlar ham faqat shuni chaqiradi; yoki global qurilmalarni `APP_PIPE`/`APP_FILTER` bilan modulga ko‘chirish (ular `AppModule` bilan avtomatik keladi). Qo‘shimcha: staging’ga deploy qilingandan keyin qisqa “smoke” testlar.
:::
::::

::: q
1. Test turlari va har biri qanday xatolarni ushlaydi? Nega hammasini e2e yoki hammasini mock bilan yozmaslik kerak?
2. Fake, stub, spy va mock farqi; nega port’lar uchun fake afzal?
3. `Test.createTestingModule` bilan provider, guard va modullarni qanday almashtirasiz?
4. E2E testlarda `main.ts` sozlamalari qanday takrorlanadi?
5. Repository’ni nega haqiqiy bazada test qilish kerak; Testcontainers qanday ishlaydi?
6. Tashqi HTTP’ni testlarda qanday soxtalashtirasiz?
7. Avtorizatsiya matritsasi nima va u qanday xatolarni oldini oladi?
8. Property-based va mutatsion testlar nimani o‘lchaydi?
:::

::: src
- [NestJS: Testing](https://docs.nestjs.com/fundamentals/testing)
- [Vitest](https://vitest.dev/)
- [Vitest 5 e’loni (2026-09)](https://v5.cn.vitest.dev/blog/vitest-5)
- [MSW v3.0.0 release notes](https://newreleases.io/project/github/mswjs/msw/release/v3.0.0)
- [supertest](https://github.com/forwardemail/supertest)
- [Testcontainers for Node.js](https://node.testcontainers.org/)
- [MSW: Node.js integratsiyasi](https://mswjs.io/docs/integrations/node)
- [fast-check](https://fast-check.dev/)
- [Stryker Mutator](https://stryker-mutator.io/)
- [Grafana k6](https://grafana.com/docs/k6/latest/)
- [Martin Fowler: Test Double](https://martinfowler.com/bliki/TestDouble.html)
- [Kent C. Dodds: The Testing Trophy](https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications)
- [Node.js test runner](https://nodejs.org/api/test.html)
:::
