---
num: 4
title: Express 5: routing, middleware va xatolar
short: Express
en: The minimal framework under half of Node.js
zone: teal
zonename: Framework
roadmap: 5-hafta
time: 8–10 soat
versions: Express 5.x · helmet 8 · Zod 4 · supertest
lead: Express — Node.js’dagi eng ko‘p ishlatiladigan framework va NestJS’ning standart HTTP qatlami. U juda kichik: routing, middleware zanjiri va `req`/`res` yordamchilari. Qolgan hamma narsa — validatsiya, xatolar formati, xavfsizlik header’lari, logging — siz tanlagan middleware’lar bilan yig‘iladi. Bu bob Express 5’ni to‘liq ko‘rsatadi va TaskFlow’ning `/api/tasks` qismini validatsiya, xatolarni boshqarish va testlar bilan quradi. NestJS’ga (5-bob) o‘tganda aynan shu tushunchalar boshqa shaklda qaytadi.
---

## Express nima va qachon tanlanadi

**Vazifasi.** Express `node:http` ustiga uchta narsa qo‘shadi: **routing** (metod + yo‘l → handler), **middleware zanjiri** (so‘rovni bosqichma-bosqich qayta ishlash) va **qulay `req`/`res`** (`req.params`, `res.json()`, cookie, redirect). U qaysi papka tuzilmasi, qaysi validator yoki ORM ishlatishingizni hal qilmaydi — bu uning kuchi ham, zaifligi ham.

| Holat | Express | Muqobil |
|---|---|---|
| Kichik servis, webhook, BFF, prototip | Juda mos | — |
| O‘rta/katta API, bir necha jamoa | Mumkin, lekin tuzilmani o‘zingiz o‘ylab chiqasiz | **NestJS** (5–7-boblar) — modullar, DI, qat’iy naqshlar |
| Yuqori unumdorlik va o‘rnatilgan sxemalar | Sekinroq | **Fastify** |
| Edge runtime, Bun/Deno, Web standartlari | Node’ga bog‘langan | **Hono** |

NestJS standart holatda Express ustida ishlaydi — shu bobdagi middleware, `req`, `res`, xatolar haqidagi bilimlar u yerda ham kerak.

## Minimal ilova va tuzilma

```js
// src/app.js — ilovani yig‘adi, lekin portni ochmaydi (testlar uchun)
import express from 'express'
import helmet from 'helmet'
import { tasksRouter } from './tasks/tasks.router.js'
import { notFound, errorHandler } from './http/errors.js'

export function createApp({ repo, logger }) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1)                        // LB orqasida: req.ip haqiqiy mijoz IP’si
  app.use(helmet())
  app.use(express.json({ limit: '100kb' }))
  app.get('/health', (req, res) => res.json({ status: 'ok' }))
  app.use('/api/tasks', tasksRouter({ repo }))
  app.use(notFound)                                // hech bir route mos kelmasa
  app.use(errorHandler(logger))                    // oxirida
  return app
}

// src/server.js — faqat ishga tushirish
import { createApp } from './app.js'
const app = createApp({ repo: createRepo(), logger })
const server = app.listen(config.port, () => logger.info(`:${config.port} da tinglayapti`))
```

**`app` va `server` ni ajratish** — testlarda `request(createApp(...))` portsiz ishlaydi va har test o‘z bog‘liqliklarini (soxta repo) beradi. Bog‘liqliklarni funksiya argumenti sifatida berish — DI’ning oddiy shakli; NestJS buni avtomatlashtiradi.

```text
src/
  app.js, server.js, config.js
  http/        errors.js, validate.js, request-id.js
  tasks/       tasks.router.js, tasks.service.js, tasks.repo.js, tasks.schema.js
  projects/    ...
```

Papkalar **domen bo‘yicha** (feature-based) — 1-tomdagi frontend arxitekturasi bilan bir xil g‘oya.

## Routing

::: api app.get / post / put / patch / delete(path, ...handlers) ¦ Express
Berilgan metod va yo‘lga mos so‘rov uchun handler’larni ro‘yxatga oladi. Bir nechta handler berilsa — ketma-ket, `next()` orqali.

**Qaytaradi:** `app` (zanjir uchun).

```js
app.get('/api/tasks/:id', async (req, res) => {
  const task = await repo.find(req.params.id)
  if (!task) return res.status(404).json({ title: 'Vazifa topilmadi', status: 404 })
  res.json(task)
})
app.post('/api/tasks', requireAuth, validate({ body: CreateTask }), createTaskHandler)
```

**Qachon:** har endpoint. **Tipik xato:** route tartibi — `/api/tasks/:id` `/api/tasks/stats` dan **oldin** ro‘yxatga olinsa, `stats` ID sifatida ushlanadi. Aniq yo‘llarni parametrli yo‘llardan oldin yozing.
:::

::: api express.Router() ¦ Express
Mustaqil “mini-ilova”: o‘z route’lari va middleware’lari bor, `app.use(prefix, router)` bilan ulanadi. Domen bo‘yicha bo‘lish uchun asosiy vosita.

**Qaytaradi:** `Router` (`get`, `post`, `use`, `route` metodlari bilan).

```js
export function tasksRouter({ repo }) {
  const r = express.Router()
  r.get('/', async (req, res) => res.json({ data: await repo.list(req.query) }))
  r.get('/:id', async (req, res) => { /* ... */ })
  r.post('/', validate({ body: CreateTask }), async (req, res) => { /* ... */ })
  return r
}
app.use('/api/tasks', tasksRouter({ repo }))     // ichida yo‘llar '/' va '/:id'
```

**Tipik xato:** ichki router’da ota yo‘l parametriga murojaat (`/api/projects/:pid/tasks` → `req.params.pid` `undefined`). `express.Router({ mergeParams: true })` kerak.
:::

### Yo‘l sintaksisi (Express 5)

Express 5 `path-to-regexp` 8 dan foydalanadi — sintaksis soddalashgan va qat’iylashgan:

| Shablon | Mos keladi | Izoh |
|---|---|---|
| `/api/tasks/:id` | `/api/tasks/t42` → `req.params.id = 't42'` | Nomlangan parametr |
| `/files/*path` | `/files/a/b.pdf` → `req.params.path = ['a', 'b.pdf']` | Wildcard **nomlanishi shart** va massiv qaytaradi |
| `/api/tasks{/:id}` | `/api/tasks` va `/api/tasks/t42` | Ixtiyoriy qism — `{ }` ichida |
| `/api/:a-:b` | `/api/x-y` | Bir segmentda ikki parametr |

Express 4’dagi `*`, `:id?`, `:id(\\d+)` va `+` endi ishlamaydi — migratsiyada birinchi sinadigan joy.

## `req` va `res`

::: api req.params / req.query / req.body ¦ Express
`params` — yo‘l parametrlari (`/:id`), `query` — query satri (`?status=todo`), `body` — **body parser** (`express.json()`) o‘qigan tana. Hammasi **ishonchsiz kiritma** va hammasi satr (yoki satrlar massivi) — tipga aylantirish va tekshirish sizning vazifangiz.

```js
// GET /api/tasks?status=todo&status=done&limit=20
req.query   // { status: ['todo', 'done'], limit: '20' }   ← limit satr!
// POST /api/tasks  { "title": "Hisobot" }
req.body    // { title: 'Hisobot' }   (express.json() bo‘lmasa — undefined)
```

**Tipik xato:** `req.query.limit + 10` → `'2010'`. Yana: bir xil kalit takrorlansa qiymat massivga aylanadi — `req.query.status.toUpperCase()` yiqiladi. Har kiritmani sxema bilan tekshiring (pastda Zod).
:::

::: api req.get(header) / req.ip ¦ Express
`req.get` — so‘rov header’i (katta-kichik harf farqsiz). `req.ip` — mijoz IP manzili; proxy/LB orqasida to‘g‘ri bo‘lishi uchun `app.set('trust proxy', ...)` kerak.

```js
const auth = req.get('Authorization')        // 'Bearer eyJ…'
const key = req.get('Idempotency-Key')
logger.info({ ip: req.ip }, 'login urinishi')
```

**Tipik xato:** `trust proxy` ni `true` qilib qo‘yish — har kim `X-Forwarded-For` ni soxtalashtirib rate limit’ni aylanib o‘tadi. Aniq hop soni (`1`) yoki ishonchli manzillar ro‘yxatini bering.
:::

::: api res.status(code) / res.json(body) / res.send(body) / res.sendStatus(code) ¦ Express
`status` kodni o‘rnatadi (zanjir); `json` — JSON javob; `send` — satr (HTML), Buffer yoki obyekt; `sendStatus` — kod va uning standart matni.

```js
res.status(201).location(`/api/tasks/${task.id}`).json(task)
res.status(204).end()            // tanasiz
res.sendStatus(404)              // 'Not Found'
```

**Tipik xato:** javobdan keyin `return` unutilishi — kod davom etib, ikkinchi marta javob berishga urinadi: `Error [ERR_HTTP_HEADERS_SENT]: Cannot set headers after they are sent`. Qoida: `return res.status(...).json(...)`.
:::

::: api res.set(name, value) / res.cookie(name, value, options) ¦ Express
`set` — javob header’i; `cookie` — `Set-Cookie` header’ini parametrlari bilan yaratadi.

```js
res.set('Cache-Control', 'no-store')
res.cookie('refresh', token, { httpOnly: true, secure: true, sameSite: 'strict', path: '/api/auth', maxAge: 30 * 864e5 })
res.clearCookie('refresh', { path: '/api/auth' })
```

**Qachon:** kesh, xavfsizlik header’lari, sessiya va refresh token cookie’lari (8-bob). **Tipik xato:** `clearCookie` da `path`/`domain` o‘rnatilgandagidan farqli — cookie o‘chmaydi.
:::

::: api res.redirect([status,] url) ¦ Express
Yo‘naltirish: standart `302`, `Location` header’i bilan.

```js
res.redirect(303, `/projects/${project.id}`)     // forma POST’idan keyin GET’ga
```

**Tipik xato:** foydalanuvchi bergan `next` parametriga tekshiruvsiz yo‘naltirish — open redirect (1-tom, 9-bob). Express 5 da `res.redirect('back')` olib tashlangan.
:::

## Middleware

Middleware — `(req, res, next)` imzoli funksiya. U so‘rovni o‘qiydi yoki boyitadi (`req.user`, `req.id`), javob beradi yoki `next()` bilan keyingisiga uzatadi. Ilova — middleware’lar ro‘yxati, **ro‘yxatga olingan tartibda** bajariladi.

::: fig Middleware zanjiri: har biri keyingisiga uzatadi yoki javob beradi; xato maxsus yo‘ldan ketadi
<!--dg:express_mw-->
:::

::: api app.use([path,] ...middleware) ¦ Express
Middleware’ni barcha metodlar uchun ulaydi; `path` berilsa — shu prefiks bilan boshlanadigan yo‘llarga (prefiks `req.url` dan olib tashlanadi, `req.baseUrl` da saqlanadi).

```js
app.use(requestId())                           // hamma so‘rovlarga
app.use('/api', apiRateLimit)                  // faqat /api/... ga
app.use('/api/admin', requireRole('admin'))   // admin bo‘limiga
```

**Tipik xato:** auth middleware’ni router’dan **keyin** ulash — himoyalangan route’lar ochiq qoladi. Tartib = xavfsizlik.
:::

::: api next() / next(err) / next('route') ¦ Express
`next()` — boshqaruvni keyingi mos middleware’ga beradi. `next(err)` — oddiy middleware’larni o‘tkazib, **xato middleware’iga** o‘tadi. `next('route')` — joriy route’ning qolgan handler’larini o‘tkazib yuboradi.

```js
function requireAuth(req, res, next) {
  const user = verify(req.get('Authorization'))
  if (!user) return res.status(401).set('WWW-Authenticate', 'Bearer').json({ title: 'Login kerak', status: 401 })
  req.user = user
  next()
}
```

**Tipik xato:** na `next()`, na javob — so‘rov osilib qoladi va mijoz timeout oladi. Har yo‘l (shu jumladan `catch`) yoki javob beradi, yoki `next` chaqiradi.
:::

### Async handler’lar va xatolar (Express 5)

Express 5’dagi eng muhim o‘zgarish: handler **rad etilgan Promise** qaytarsa (ya’ni `async` funksiyada xato tashlansa), Express uni avtomatik `next(err)` ga uzatadi. Express 4 da bu xato ushlanmay qolardi va so‘rov osilardi — shuning uchun har joyda `express-async-errors` yoki `try/catch` + `next(e)` yozilardi.

```js
// Express 5 — yetarli
app.get('/api/tasks/:id', async (req, res) => {
  const task = await repo.find(req.params.id)       // reject bo‘lsa → xato middleware’i
  if (!task) throw new HttpError(404, 'Vazifa topilmadi')
  res.json(task)
})
```

::: api (err, req, res, next) => {} — xato middleware’i ¦ Express
**To‘rtta** parametrli middleware — faqat xato bo‘lganda chaqiriladi. Barcha route’lardan **keyin** ulanadi va xatoni bir xil formatdagi javobga aylantiradi (3-bobdagi Problem Details).

```js
export class HttpError extends Error {
  constructor(status, message, extras = {}) { super(message); this.status = status; Object.assign(this, extras) }
}
export const notFound = (req, res) =>
  res.status(404).type('application/problem+json').json({ title: 'Topilmadi', status: 404, instance: req.path })

export const errorHandler = logger => (err, req, res, next) => {
  if (res.headersSent) return next(err)                       // javob boshlangan — Express’ga qoldiramiz
  const status = err.type === 'entity.parse.failed' ? 400 : err.type === 'entity.too.large' ? 413
    : Number.isInteger(err.status) ? err.status : 500
  if (status >= 500) logger.error({ err, reqId: req.id }, 'Kutilmagan xato')
  res.status(status).type('application/problem+json').json({
    title: status >= 500 ? 'Ichki xato' : err.message,
    status,
    instance: req.path,
    ...(status < 500 && err.errors ? { errors: err.errors } : {}),
    requestId: req.id,
  })
}
```

**Tipik xato:** parametrlardan birini tashlab yuborish (`(err, req, res) => …`) — Express uni oddiy middleware deb hisoblaydi va xatoda chaqirmaydi. Linter “ishlatilmagan `next`” desa ham, to‘rttasini qoldiring.
:::

## Body parser’lar

::: api express.json({ limit, strict, type }) ¦ Express
`Content-Type: application/json` bo‘lgan so‘rov tanasini o‘qib, `req.body` ga yozadi. Buzilgan JSON — `400` (`err.type === 'entity.parse.failed'`), hajm oshsa — `413`.

```js
app.use(express.json({ limit: '100kb' }))       // standart ham 100kb — aniq yozing
app.post('/api/webhooks/payme', express.raw({ type: 'application/json' }), verifyAndHandle)  // imzo uchun xom tana
```

**Qachon:** JSON API. **Qachon emas:** webhook imzosi tekshiriladigan route — u yerda `express.raw()` (Buffer), chunki imzo xom baytlar bo‘yicha hisoblanadi (2-bob).

**Tipik xato:** limitni katta qilib qo‘yish (`'50mb'`) — bitta so‘rov xotirani to‘ldiradi. Fayllar JSON orqali emas, `multipart` yoki to‘g‘ridan-to‘g‘ri obyekt xotirasiga (pre-signed URL) yuklanadi.
:::

| Parser | `req.body` | Qachon |
|---|---|---|
| `express.json()` | obyekt | JSON API |
| `express.urlencoded({ extended: false })` | obyekt | HTML forma |
| `express.raw()` | `Buffer` | Webhook imzosi, ikkilik ma’lumot |
| `express.text()` | satr | Oddiy matn |
| `multer`, `busboy` (paket) | fayllar + maydonlar | `multipart/form-data` — fayl yuklash |

## Validatsiya: Zod bilan middleware

Express’da o‘rnatilgan validatsiya yo‘q. Eng qulay usul — 1-tomdan tanish **Zod**: bitta sxema ham tekshiradi, ham tipni beradi, ham tozalaydi (noma’lum maydonlarni olib tashlaydi).

```js
// tasks/tasks.schema.js
import { z } from 'zod'
export const TaskStatus = z.enum(['todo', 'in_progress', 'done'])
export const CreateTask = z.object({
  title: z.string().trim().min(1, 'Sarlavha bo‘sh').max(200),
  priority: z.coerce.number().int().min(1).max(3).default(2),
  dueDate: z.iso.date().optional(),
  assigneeId: z.string().nullable().optional(),
})
export const ListQuery = z.object({
  status: z.string().transform(s => s.split(',')).pipe(z.array(TaskStatus)).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})
```

```js
// http/validate.js
export const validate = shapes => (req, res, next) => {
  const errors = []
  req.valid = {}
  for (const part of ['params', 'query', 'body']) {
    if (!shapes[part]) continue
    const r = shapes[part].safeParse(req[part] ?? {})
    if (r.success) req.valid[part] = r.data
    else errors.push(...r.error.issues.map(i => ({ pointer: `/${part}/${i.path.join('/')}`, detail: i.message })))
  }
  if (errors.length) return next(new HttpError(422, 'Validatsiya xatosi', { errors }))
  next()
}

// ishlatish
r.post('/', validate({ body: CreateTask }), async (req, res) => {
  const task = await service.create(req.user, req.valid.body)     // faqat tekshirilgan, tozalangan ma’lumot
  res.status(201).location(`/api/tasks/${task.id}`).json(task)
})
```

Tekshirilgan qiymatlar alohida joyga (`req.valid`) yoziladi: Express 5 da `req.query` getter va uni qayta yozib bo‘lmaydi, bundan tashqari xom va toza ma’lumotni aralashtirmaslik yaxshi odat. `z.object` standart holatda **noma’lum kalitlarni olib tashlaydi** — `{ "title": "x", "role": "admin" }` dan `role` handler’ga yetib bormaydi (mass assignment’dan himoya).

## Xavfsizlik va infratuzilma middleware’lari

| Paket | Vazifasi | Sozlash |
|---|---|---|
| `helmet` | Xavfsizlik header’lari: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy` va boshqalar | `app.use(helmet())`; JSON API’da CSP ahamiyati kam, lekin zarari yo‘q |
| `cors` | `Access-Control-Allow-*` header’lari va preflight | Aniq origin’lar ro‘yxati, `credentials: true` faqat kerak bo‘lsa |
| `express-rate-limit` | IP yoki kalit bo‘yicha so‘rovlar chegarasi → `429` | Login va parol tiklashga qattiq, umumiy API’ga yumshoq; bir nechta nusxada — Redis store |
| `pino-http` | Har so‘rov uchun tuzilmali log (vaqt, status, davomiylik) | `req.id` bilan; `authorization` va cookie header’larini `redact` |
| `compression` | Javobni gzip/brotli qilish | Ko‘pincha reverse proxy (Nginx) bajaradi |
| `cookie-parser` | `req.cookies` | Refresh token cookie bilan ishlashda |

```js
import cors from 'cors'
const allowed = new Set(config.corsOrigins)        // ['https://app.taskflow.uz']
app.use(cors({
  origin: (origin, cb) => cb(null, !origin || allowed.has(origin)),   // origin yo‘q — server-server, curl
  credentials: true,
  maxAge: 600,
}))
```

::: warn Diqqat
`cors({ origin: true, credentials: true })` — har qanday sayt foydalanuvchi cookie’lari bilan API’ngizga so‘rov yuborib, **javobni o‘qiy oladi**. Origin’ni so‘rovdan aks ettirish (`origin: true`) faqat ommaviy, cookie’siz API uchun mumkin.
:::

## Testlash: `supertest`

`supertest` ilovani portsiz chaqiradi va javobni tekshiradi — Express API testlarining standarti (12-bobda batafsil).

```js
import request from 'supertest'
import { createApp } from '../src/app.js'

test('POST /api/tasks — 422 bo‘sh sarlavhada', async () => {
  const app = createApp({ repo: memoryRepo(), logger: silentLogger })
  const res = await request(app).post('/api/tasks').send({ title: '' })
  expect(res.status).toBe(422)
  expect(res.body.errors[0].pointer).toBe('/body/title')
})
```

Bu bobning mashqlarida sandbox’dagi `request(app)` ayni shu API’ni beradi.

## Express 4 → 5: nima o‘zgardi

| O‘zgarish | Express 4 | Express 5 |
|---|---|---|
| Async xatolar | Ushlanmaydi, so‘rov osiladi | Avtomatik `next(err)` |
| Wildcard | `/files/*` | `/files/*path` (nomlangan, massiv) |
| Ixtiyoriy parametr | `/:id?` | `{/:id}` |
| Regex parametr | `/:id(\\d+)` | Yo‘q — validatsiya bilan tekshiring |
| `req.query` | O‘zgartirsa bo‘ladi, “extended” parser | Faqat o‘qish uchun, oddiy parser |
| `req.body` (parser’siz) | `{}` | `undefined` |
| Olib tashlangan | `app.del`, `req.param()`, `res.sendfile`, `res.json(obj, status)`, `res.redirect('back')` | `app.delete`, `req.params/body/query`, `res.sendFile`, `res.status().json()`, `req.get('Referrer')` |
| `res.status()` | Har qanday qiymat | Faqat 100–999 butun son, aks holda xato |
| Node.js | 0.10+ | **18+** |

Migratsiya uchun rasmiy qo‘llanma va avtomatik codemod’lar bor (`npx codemod@latest @expressjs/v5-migration-recipe`).

::: rare
- **`app.param(name, fn)`** — parametr bo‘yicha umumiy ishlov (masalan, `:taskId` ni oldindan yuklash); middleware bilan almashtirsa bo‘ladi. [Hujjat](https://expressjs.com/en/5x/api.html#app.param)
- **Template engine’lar** (`res.render`, Pug, EJS) — server tomonda HTML; API’da kerak emas. [Hujjat](https://expressjs.com/en/guide/using-template-engines.html)
- **`express.static`** — statik fayllar; production’da odatda CDN yoki Nginx. [Hujjat](https://expressjs.com/en/starter/static-files.html)
- **`res.format()`** — `Accept` bo‘yicha turli formatlar. [Hujjat](https://expressjs.com/en/5x/api.html#res.format)
- **`app.locals` / `res.locals`** — so‘rov davomidagi ma’lumot; TypeScript’da tipsiz, `req` ga maydon qo‘shish ko‘proq ishlatiladi. [Hujjat](https://expressjs.com/en/5x/api.html#res.locals)
:::

## Muqobillar

| Framework | Kuchli tomoni | Zaif tomoni | Qachon |
|---|---|---|---|
| **Express 5** | Eng katta ekotizim, oddiy, hamma biladi | Tuzilma yo‘q, sekinroq, TS tiplari tashqi | Kichik/o‘rta servis, NestJS ostida |
| **Fastify 5** | Tez, JSON Schema validatsiya va serializatsiya, plaginlar, pino ichida | Plagin modeli o‘rganishni talab qiladi | Yuqori yuklamali API; NestJS adapteri sifatida ham |
| **Hono** | Web standartlari (Request/Response), har runtime’da (Node, Bun, Deno, edge), kichik | Ekotizim yoshroq | Edge, multi-runtime, kichik API |
| **Koa** | Minimal, `async` middleware | Kam rivojlanmoqda | Kam tanlanadi |
| **NestJS** | Modullar, DI, dekoratorlar, ko‘p o‘rnatilgan imkoniyat | Ko‘proq kod va konsepsiya | Katta, uzoq yashaydigan API — roadmap tanlovi |

## Tipik xatolar

1. **`return` siz javob** — `ERR_HTTP_HEADERS_SENT`.
2. **Na javob, na `next()`** — so‘rov osiladi.
3. **Route tartibi** — parametrli yo‘l aniq yo‘lni “yutadi”; auth middleware router’dan keyin.
4. **Xato middleware’ida 3 ta parametr** — xatolar unga yetmaydi.
5. **`req.query` qiymatlarini tekshirmasdan ishlatish** (satr, massiv bo‘lishi mumkin).
6. **`req.body` ni to‘g‘ridan-to‘g‘ri bazaga** — mass assignment (`role: 'admin'`).
7. **Ochiq CORS + credentials**, `trust proxy: true`.
8. **Xato javobida stack trace** yoki ichki xabar.
9. **`app.listen` va ilova bitta faylda** — testlab bo‘lmaydi.
10. **Express 5 ga o‘tib, eski yo‘l sintaksisi** (`*`, `:id?`) — ilova ishga tushganda xato.

## Xavfsizlik

- **Kiritma** — `params`, `query`, `body`, header’lar, cookie — hammasi sxema bilan tekshiriladi; noma’lum maydonlar olib tashlanadi.
- **Tana hajmi** cheklangan; fayl yuklash alohida, hajm va tur tekshiruvi bilan.
- **`helmet()`** va `x-powered-by` o‘chirilgan; xato javoblari bir xil formatda va ichki tafsilotsiz.
- **CORS** — aniq ro‘yxat; cookie bilan ishlasangiz — CSRF himoyasi (`SameSite`, Origin tekshiruvi; 1-tom, 9-bob va 2-tom, 8-bob).
- **Rate limit** — login, ro‘yxatdan o‘tish, parol tiklash, qimmat endpoint’lar.
- **`trust proxy`** aniq sozlangan — aks holda IP bo‘yicha himoyalar aylanib o‘tiladi.
- **ReDoS** — route yoki validatsiyadagi og‘ir regex’lar; Express 5’ning yo‘l sintaksisi regex’siz bo‘lgani qisman shu sababdan.
- **Bog‘liqliklar** — Express ekotizimidagi eskirgan paketlar (`csurf` arxivlangan, `body-parser` 1.x) ni almashtiring.

::: new Express 2024–2026
- **Express 5.0** (2024-oktabr) — 10 yildan keyingi birinchi major: async xatolar, `path-to-regexp` 8, Node 18+.
- **Express 5.1** (2025-mart) — npm’da `latest` teg’i 5.x ga o‘tdi; 4.x faqat yamoqlar oladi. Hozirgi versiya — 5.3.
- **5.2.0 dagi query parser o‘zgarishi 5.2.1 da qaytarildi** — `req.query` xatti-harakatini yangilashda testlar bilan tekshiring.
- **Rasmiy migratsiya codemod’lari** (`@expressjs/v5-migration-recipe`).
:::

## Mashqlar

:::: ex oson | Middleware tartibi
Kodni ishga tushirmasdan, konsolda nima chiqishini ayting, keyin tekshiring.

```js
import express from 'express'
const app = express()
app.use((req, res, next) => { console.log('A'); next() })
app.use('/api', (req, res, next) => { console.log('B', req.url); next() })
app.get('/api/tasks', (req, res, next) => { console.log('C'); next() }, (req, res) => { console.log('D'); res.json([]) })
app.use((req, res) => { console.log('404'); res.sendStatus(404) })
await request(app).get('/api/tasks')
await request(app).get('/health')
```
::: ans
Birinchi so‘rov: `A`, `B /tasks` (prefiks `/api` olib tashlangan), `C`, `D`. Ikkinchi: `A`, `404` (`/api` ga mos emas, route yo‘q).
:::
::::

:::: ex oson | Ikki marta javob
Handler ba’zan `ERR_HTTP_HEADERS_SENT` beradi. Topib tuzating.
```js
app.get('/api/tasks/:id', (req, res) => {
  const task = db.find(t => t.id === req.params.id)
  if (!task) res.status(404).json({ title: 'Topilmadi' })
  res.json(task)
})
```
::: ans
404 javobidan keyin `return` yo‘q — kod davom etib `res.json(task)` ni ham chaqiradi. Tuzatish: `if (!task) return res.status(404).json({ title: 'Topilmadi', status: 404 })`.
:::
::::

:::: ex o‘rta | validate() middleware
Zod sxemalari bilan `validate({ params, query, body })` middleware’ini yozing: muvaffaqiyatli bo‘lsa natijalar `req.valid.params/query/body` ga yozilsin; xatoda `422` va `errors: [{ pointer, detail }]` (pointer — `/body/title` ko‘rinishida), barcha qismlarning xatolari birga.
::: ans
```js
export const validate = shapes => (req, res, next) => {
  const errors = []
  req.valid = {}
  for (const part of ['params', 'query', 'body']) {
    if (!shapes[part]) continue
    const r = shapes[part].safeParse(req[part] ?? {})
    if (r.success) req.valid[part] = r.data
    else errors.push(...r.error.issues.map(i => ({ pointer: `/${part}/${i.path.join('/')}`, detail: i.message })))
  }
  if (errors.length) return res.status(422).json({ title: 'Validatsiya xatosi', status: 422, errors })
  next()
}
```
:::
::::

:::: ex o‘rta | Request ID va vaqt
`requestId()` middleware’ini yozing: kiruvchi `X-Request-Id` bo‘lsa (va 64 belgidan oshmasa) shuni, bo‘lmasa yangi UUID’ni `req.id` ga yozsin va javobga `X-Request-Id` header’ini qo‘shsin; javob tugaganda `method path status ms` ko‘rinishida log yozsin.
::: ans
```js
export const requestId = () => (req, res, next) => {
  const incoming = req.get('X-Request-Id')
  req.id = incoming && incoming.length <= 64 ? incoming : crypto.randomUUID()
  res.set('X-Request-Id', req.id)
  const start = performance.now()
  res.on('finish', () => console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Math.round(performance.now() - start)}ms`))
  next()
}
```
Uzunlik cheklovi — log injeksiyasi va katta header’lardan himoya; production’da format tekshiruvi ham qo‘shiladi.
:::
::::

:::: ex qiyin | Tasks router
`tasksRouter(repo)` yozing: `GET /` — `?status=` filtri bilan `{ data }`; `GET /:id` — topilmasa 404; `POST /` — `title` bo‘sh bo‘lsa 422, aks holda 201 + `Location` + yaratilgan vazifa (`status: 'todo'`); `DELETE /:id` — 204 yoki 404. `repo` — `list()`, `find(id)`, `create(data)`, `remove(id)` metodli xotiradagi ombor (tayyor).
::: ans
```js
export function tasksRouter(repo) {
  const r = express.Router()
  r.get('/', (req, res) => {
    const { status } = req.query
    res.json({ data: repo.list().filter(t => !status || t.status === status) })
  })
  r.get('/:id', (req, res) => {
    const t = repo.find(req.params.id)
    if (!t) return res.status(404).json({ title: 'Topilmadi', status: 404 })
    res.json(t)
  })
  r.post('/', (req, res) => {
    const title = String(req.body?.title ?? '').trim()
    if (!title) return res.status(422).json({ title: 'Validatsiya xatosi', status: 422, errors: [{ pointer: '/body/title', detail: 'Bo‘sh' }] })
    const t = repo.create({ title, status: 'todo' })
    res.status(201).location(`/api/tasks/${t.id}`).json(t)
  })
  r.delete('/:id', (req, res) => (repo.remove(req.params.id) ? res.status(204).end() : res.status(404).json({ title: 'Topilmadi', status: 404 })))
  return r
}
```
:::
::::

:::: ex o‘rta | Route tartibi
`GET /api/tasks/stats` har doim `404 Topilmadi` qaytaryapti, `GET /api/tasks/t1` esa ishlaydi. Kodni tuzating.
```js
app.get('/api/tasks/:id', (req, res) => { /* id bo‘yicha qidiradi */ })
app.get('/api/tasks/stats', (req, res) => res.json({ total: db.length }))
```
::: ans
`/api/tasks/:id` birinchi ro‘yxatga olingan va `stats` ni `id` sifatida ushlaydi. Aniq yo‘lni parametrli yo‘ldan **oldin** yozing (yoki `stats` ni `/api/task-stats` kabi alohida resursga chiqaring).
:::
::::

:::: ex o‘rta | requireAuth
`requireAuth(tokens)` middleware’ini yozing: `Authorization: Bearer <token>` bo‘lmasa yoki token `tokens` (Map: token → user) da topilmasa — `401`, `WWW-Authenticate: Bearer` header’i va problem javobi; topilsa `req.user` ni o‘rnatib davom etsin. `Bearer` so‘zi katta-kichik harfga sezgir bo‘lmasin.
::: ans
```js
export const requireAuth = tokens => (req, res, next) => {
  const m = /^Bearer\s+(\S+)$/i.exec(req.get('Authorization') ?? '')
  const user = m && tokens.get(m[1])
  if (!user) return res.status(401).set('WWW-Authenticate', 'Bearer').json({ title: 'Login kerak', status: 401 })
  req.user = user
  next()
}
```
Haqiqiy loyihada token JWT yoki sessiya bo‘ladi (8-bob), lekin middleware shakli o‘zgarmaydi.
:::
::::

:::: ex qiyin | CORS’ni qo‘lda
`cors(allowlist)` middleware’ini kutubxonasiz yozing: `Origin` ro‘yxatda bo‘lsa — `Access-Control-Allow-Origin: <origin>`, `Access-Control-Allow-Credentials: true`, `Vary: Origin`; preflight (`OPTIONS` + `Access-Control-Request-Method`) uchun `Access-Control-Allow-Methods`, `Access-Control-Allow-Headers` (so‘ralganlarini aks ettirib), `Access-Control-Max-Age: 600` va `204`. Ro‘yxatda bo‘lmasa — CORS header’larisiz davom etsin (preflight — 204, lekin ruxsatsiz).
::: ans
```js
export const cors = allowlist => (req, res, next) => {
  const origin = req.get('Origin')
  res.append('Vary', 'Origin')
  const ok = origin && allowlist.includes(origin)
  if (ok) res.set({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true' })
  if (req.method === 'OPTIONS' && req.get('Access-Control-Request-Method')) {
    if (ok) res.set({
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE',
      'Access-Control-Allow-Headers': req.get('Access-Control-Request-Headers') ?? '',
      'Access-Control-Max-Age': '600',
    })
    return res.status(204).end()
  }
  next()
}
```
`Vary: Origin` — CDN/kesh turli origin’lar uchun javoblarni aralashtirmasligi uchun. Ruxsatsiz origin’ga header qo‘yilmasa, brauzerning o‘zi javobni bloklaydi.
:::
::::

:::: ex qiyin | Rate limiter
`rateLimit({ windowMs, max, key })` middleware’ini yozing (fixed window): `key(req)` bo‘yicha (standart — `req.ip`) oyna ichida `max` dan ortiq so‘rov bo‘lsa — `429`, `Retry-After` (soniyalarda, yuqoriga yaxlitlangan) va problem javobi. Har javobga `RateLimit-Remaining` header’i qo‘shilsin. Vaqt — `Date.now()`.
::: ans
```js
export function rateLimit({ windowMs, max, key = req => req.ip }) {
  const hits = new Map()     // key → { count, resetAt }
  return (req, res, next) => {
    const now = Date.now(), k = key(req)
    let h = hits.get(k)
    if (!h || now >= h.resetAt) { h = { count: 0, resetAt: now + windowMs }; hits.set(k, h) }
    h.count++
    res.set('RateLimit-Remaining', String(Math.max(0, max - h.count)))
    if (h.count > max) {
      res.set('Retry-After', String(Math.ceil((h.resetAt - now) / 1000)))
      return res.status(429).json({ title: 'Juda ko‘p so‘rov', status: 429 })
    }
    next()
  }
}
```
Bitta jarayon xotirasida ishlaydi; bir nechta nusxada umumiy hisoblagich kerak (Redis, 3-tom). Fixed window chegara atrofida 2× portlashga yo‘l qo‘yadi — sliding window yoki token bucket aniqroq (10-bob).
:::
::::

:::: ex o‘rta | Express 5 ga ko‘chirish
Express 4 kodini Express 5 ga moslang va nima uchun o‘zgarganini ayting:
```js
app.get('/files/*', serveFile)
app.get('/api/tasks/:id?', listOrGet)
app.del('/api/tasks/:id', remove)
app.get('/api/report', async (req, res) => { res.json(await buildReport()) })   // xato bo‘lsa osilib qoladi
res.json({ ok: true }, 201)
```
::: ans
```js
app.get('/files/*path', serveFile)                 // wildcard nomlanadi; req.params.path — massiv
app.get('/api/tasks{/:id}', listOrGet)             // ixtiyoriy qism { } ichida
app.delete('/api/tasks/:id', remove)               // app.del olib tashlangan
app.get('/api/report', async (req, res) => { res.json(await buildReport()) })   // Express 5 rad etishni o‘zi ushlaydi
res.status(201).json({ ok: true })                 // res.json(obj, status) olib tashlangan
```
:::
::::

:::: ex oson | app va server
Jamoadoshingiz `app.js` da `app.listen(3000)` ni ham yozgan. Testlar “port band” xatosi bilan tushmoqda. Nima taklif qilasiz?
::: ans
Ilovani yig‘ish (`createApp(deps)`) va ishga tushirishni (`server.js` da `listen`) ajratish. Testlar `request(createApp({ repo: fakeRepo }))` bilan portsiz ishlaydi, har test o‘z bog‘liqliklarini oladi va parallel yuritiladi.
:::
::::

::: q
1. Express `node:http` ustiga nimalarni qo‘shadi va nimalarni qo‘shmaydi?
2. Middleware zanjiri qanday ishlaydi; `next()`, `next(err)`, `next('route')` farqi?
3. Express 5 da async xatolar qanday boshqariladi va Express 4 da nima muammo edi?
4. Xato middleware’i qayerda ulanadi va qanday tanib olinadi?
5. Nega `req.query` va `req.body` ni sxema bilan tekshirish shart?
6. `trust proxy` va CORS’ning noto‘g‘ri sozlamalari qanday hujumlarga yo‘l ochadi?
7. `app` va `server` ni ajratish nima beradi?
8. Express 4 → 5 migratsiyasidagi asosiy o‘zgarishlar.
:::

::: src
- [Express 5.x API reference](https://expressjs.com/en/5x/api.html)
- [Express: Routing](https://expressjs.com/en/guide/routing.html)
- [Express: Writing middleware](https://expressjs.com/en/guide/writing-middleware.html)
- [Express: Error handling](https://expressjs.com/en/guide/error-handling.html)
- [Express: Migrating to Express 5](https://expressjs.com/en/guide/migrating-5.html)
- [Express: Production best practices — security](https://expressjs.com/en/advanced/best-practice-security.html)
- [Express: v5.1.0 is latest (2025-03-31)](https://expressjs.com/2025/03/31/v5-1-latest-release)
- [Helmet](https://helmetjs.github.io/)
- [cors (npm)](https://github.com/expressjs/cors)
- [express-rate-limit](https://express-rate-limit.mintlify.app/)
- [Zod 4](https://zod.dev/)
- [supertest](https://github.com/ladjs/supertest)
:::
