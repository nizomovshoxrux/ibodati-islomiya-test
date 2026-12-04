---
num: 14
title: Ilovalar: lug‘at, cheat sheet’lar va capstone ro‘yxati
short: Ilovalar
en: Appendix
zone: blue
zonename: Ma’lumotnoma
roadmap: doimiy foydalanish uchun
time: ma’lumotnoma
versions: holat — 2026-yil dekabr
lead: Bu bob o‘qish uchun emas, qaytib kelish uchun: backend atamalari lug‘ati, HTTP, Node.js, Express, NestJS, Zod, autentifikatsiya va xavfsizlik bo‘yicha qisqa jadvallar hamda capstone loyihaning backend qismi uchun tekshiruv ro‘yxati. Har qatorda batafsil tushuntirilgan bobga havola bor.
---

## A. Atamalar lug‘ati

| Atama | Inglizcha | Ma’nosi | Bob |
|---|---|---|---|
| ABAC | Attribute-Based Access Control | Foydalanuvchi, resurs va muhit atributlari bo‘yicha ruxsat qoidalari | 9 |
| Access token | Access token | Qisqa umrli (5–15 daqiqa) kirish token’i, odatda JWT | 8 |
| ADR | Architecture Decision Record | Arxitektura qarori, sababi va oqibatlari yozilgan qisqa hujjat | 11 |
| Adapter | Adapter | Port (interfeys)ni aniq texnologiya bilan amalga oshiruvchi klass | 11 |
| AsyncLocalStorage | AsyncLocalStorage | Asinxron zanjir bo‘ylab so‘rov kontekstini saqlash (`nestjs-cls`) | 1, 9 |
| Backpressure | Backpressure | Oqimda iste’molchi ulgurmasa, ishlab chiqaruvchini sekinlatish | 2 |
| BFLA | Broken Function Level Authorization | Funksiya darajasidagi ruxsat xatosi (API5) | 9 |
| BOLA | Broken Object Level Authorization | Obyekt darajasidagi ruxsat xatosi — begona ID orqali kirish (API1) | 9 |
| BOPLA | Broken Object Property Level Authorization | Maydon darajasi: mass assignment va ortiqcha ma’lumot (API3) | 7, 9 |
| Bulkhead | Bulkhead | Parallel chaqiruvlarni cheklash orqali nosozlikni ajratish | 11 |
| Circuit breaker | Circuit breaker | Yiqilgan bog‘liqlikka chaqiruvlarni vaqtincha to‘xtatish | 11 |
| Controller | Controller | HTTP yo‘llar va handler’lar klassi (Nest) | 5 |
| CSRF | Cross-Site Request Forgery | Boshqa sayt orqali foydalanuvchi nomidan so‘rov yuborish | 8 |
| Cursor pagination | Cursor pagination | Oxirgi element kaliti bo‘yicha keyingi sahifa | 3 |
| DI | Dependency Injection | Bog‘liqliklarni konstruktor orqali tashqaridan berish | 5 |
| DTO | Data Transfer Object | API kiritmasi yoki chiqishi shakli | 7 |
| Dynamic module | Dynamic module | Sozlama bilan ulanadigan Nest moduli (`forRoot`) | 5 |
| ETag | Entity Tag | Resurs versiyasi identifikatori: kesh (304) va optimistic locking (412) | 3 |
| Event loop | Event loop | Node.js’ning asinxron vazifalarni navbat bilan bajarish mexanizmi | 1 |
| Exception filter | Exception filter | Xatoni HTTP javobga aylantiruvchi Nest qurilmasi | 6 |
| Fetch Metadata | Fetch Metadata | `Sec-Fetch-Site` kabi header’lar — CSRF himoyasi uchun | 8 |
| Guard | Guard | So‘rov handler’ga o‘tishi mumkinmi — hal qiluvchi Nest qurilmasi | 6 |
| Hexagonal | Ports & Adapters | Domen markazda, infratuzilma tashqarida bo‘lgan arxitektura | 11 |
| Idempotency | Idempotency | Takroriy so‘rov bir xil natija beradi (`Idempotency-Key`) | 3, 11 |
| Interceptor | Interceptor | Handler atrofida ishlovchi Nest qurilmasi (RxJS) | 6 |
| Invariant | Invariant | Domenda doim to‘g‘ri bo‘lishi shart qoida | 11 |
| JWKS | JSON Web Key Set | Token imzosini tekshirish uchun ochiq kalitlar to‘plami | 8 |
| JWT | JSON Web Token | Imzolangan, o‘z-o‘zini tasvirlovchi token | 8 |
| libuv | libuv | Node’ning event loop va thread pool kutubxonasi | 1 |
| Liveness / readiness | Liveness / readiness | “Tirikmi?” va “trafik qabul qila oladimi?” tekshiruvlari | 7 |
| Mass assignment | Mass assignment | Mijozdan kelgan ortiqcha maydonlarning saqlanishi | 7, 9 |
| Middleware | Middleware | `(req, res, next)` — so‘rov zanjiridagi bo‘g‘in | 4, 6 |
| Modular monolith | Modular monolith | Bitta deploy, aniq modul chegaralari | 11 |
| Multi-tenancy | Multi-tenancy | Bitta tizimda ko‘p mijoz (tashkilot) ma’lumotlarini ajratish | 9 |
| OpenAPI | OpenAPI | HTTP API’ni mashina o‘qiydigan formatda tasvirlash standarti | 7 |
| OIDC | OpenID Connect | OAuth 2 ustidagi autentifikatsiya qatlami (`id_token`) | 8 |
| Outbox | Transactional outbox | Hodisani o‘zgarish bilan bitta tranzaksiyada saqlash | 11 |
| Passkey | Passkey (WebAuthn) | Parolsiz, fishingga chidamli kirish kaliti | 8 |
| PKCE | Proof Key for Code Exchange | OAuth `code` ni o‘g‘irlashdan himoya | 8 |
| Pipe | Pipe | Parametrni o‘giruvchi/validatsiya qiluvchi Nest qurilmasi | 6 |
| Problem Details | RFC 9457 | `application/problem+json` — standart xato formati | 3, 6 |
| Provider | Provider | Nest DI konteyneri yaratadigan qiymat (servis, repository) | 5 |
| Rate limit | Rate limit | Vaqt birligida so‘rovlar sonini cheklash | 4, 10 |
| RBAC | Role-Based Access Control | Rollar orqali ruxsatlar | 9 |
| ReBAC | Relationship-Based Access Control | Munosabatlar grafi orqali ruxsat (Zanzibar, OpenFGA) | 9 |
| Refresh token | Refresh token | Yangi access token olish uchun uzoq umrli, rotatsiya qilinadigan token | 8 |
| RLS | Row-Level Security | Baza darajasida qatorlarni filtrlash (PostgreSQL) | 9 |
| Retry + jitter | Retry with jitter | Tasodifiy kechikish bilan qayta urinish | 11 |
| SSRF | Server-Side Request Forgery | Server foydalanuvchi bergan URL orqali ichki tarmoqqa so‘rov yuboradi | 10 |
| Standard Schema | Standard Schema | Zod, Valibot, ArkType uchun umumiy validatsiya interfeysi | 6 |
| Stream | Stream | Ma’lumotni bo‘laklab qayta ishlash (Readable, Writable, Transform) | 2 |
| STRIDE | STRIDE | Tahdid modeli toifalari | 10 |
| Tenant | Tenant | Tizimdagi alohida mijoz (TaskFlow’da — tashkilot) | 9 |
| Testcontainers | Testcontainers | Testlar uchun Docker’da haqiqiy servislar | 12 |
| Thread pool | Thread pool | libuv’ning fon oqimlari (fs, crypto, dns) | 1 |
| TOTP | Time-based One-Time Password | 30 soniyalik bir martalik kod (RFC 6238) | 8 |
| Value object | Value object | Identifikatorsiz, o‘zgarmas domen qiymati | 11 |

## B. Cheat sheet’lar

### HTTP status kodlari (API uchun)

| Kod | Qachon | Bob |
|---|---|---|
| `200 OK` / `201 Created` + `Location` / `204 No Content` | Muvaffaqiyat: o‘qish, yaratish, tanasiz | 3 |
| `202 Accepted` | Qabul qilindi, keyin bajariladi (navbat) | 3, 11 |
| `304 Not Modified` | `If-None-Match` mos — kesh | 3 |
| `400 Bad Request` | Format yoki validatsiya xatosi | 3, 6 |
| `401 Unauthorized` + `WWW-Authenticate` | Kim ekani noma’lum (token yo‘q/yaroqsiz) | 8 |
| `403 Forbidden` | Kim ekani ma’lum, ruxsat yo‘q | 9 |
| `404 Not Found` | Yo‘q yoki ko‘rish huquqi yo‘q (BOLA) | 9 |
| `409 Conflict` | Holat to‘qnashuvi (noyoblik, noto‘g‘ri o‘tish) | 3, 11 |
| `410 Gone` | Versiya o‘chirilgan (Sunset’dan keyin) | 7 |
| `412 Precondition Failed` / `428` | `If-Match` mos emas / talab qilinadi | 3 |
| `413` / `415` / `422` | Juda katta / format qo‘llanmaydi / mazmun noto‘g‘ri | 3, 7 |
| `429 Too Many Requests` + `Retry-After` | Rate limit | 4, 10 |
| `500` / `502` / `503` + `Retry-After` / `504` | Server xatosi / upstream xato / vaqtincha band / upstream timeout | 6, 11 |

### Node.js

| Vazifa | Kod | Bob |
|---|---|---|
| Fayl o‘qish/yozish | `await readFile(p, 'utf8')`, `await writeFile(p, data)` (`node:fs/promises`) | 2 |
| Xavfsiz yo‘l | `const full = path.resolve(root, input); if (!full.startsWith(root + path.sep)) throw …` | 2 |
| Oqim zanjiri | `await pipeline(createReadStream(a), createGzip(), createWriteStream(b))` | 2 |
| Kutish | `await setTimeout(ms, undefined, { signal })` (`node:timers/promises`) | 1 |
| Timeout | `fetch(url, { signal: AbortSignal.timeout(3000) })` | 2 |
| Hodisa bir marta | `const [value] = await once(emitter, 'ready')` | 2 |
| Tasodifiy | `crypto.randomUUID()`, `crypto.randomBytes(32).toString('base64url')` | 2, 8 |
| Doimiy vaqtli solishtirish | `crypto.timingSafeEqual(a, b)` | 2, 10 |
| Muhit | `node --env-file=.env app.js`, `process.loadEnvFile()` | 1 |
| Graceful shutdown | `process.on('SIGTERM', async () => { await server.close(); await db.end() })` | 1 |
| Kontekst | `const als = new AsyncLocalStorage(); als.run(ctx, fn); als.getStore()` | 1 |
| TypeScript to‘g‘ridan-to‘g‘ri | `node app.ts` (type stripping, Node 23.6+/22.18+) | 1 |

### Express 5

| Vazifa | Kod | Bob |
|---|---|---|
| Ilova | `const app = express(); app.use(express.json({ limit: '100kb' }))` | 4 |
| Router | `const r = express.Router({ mergeParams: true }); app.use('/api/projects/:pid/tasks', r)` | 4 |
| Yo‘l sintaksisi | `/:id`, `/{:lang}/docs` (ixtiyoriy), `/*splat` | 4 |
| Javob | `res.status(201).location(url).json(task)`; `res.sendStatus(204)` | 4 |
| Xato middleware | `app.use((err, req, res, next) => …)` — 4 argument, oxirida | 4 |
| Async xatolar | Express 5 avtomatik `next(err)` ga uzatadi | 4 |
| Proxy ortida | `app.set('trust proxy', 'loopback')` | 4, 10 |

### NestJS

| Qurilma | Asosiy API | Bob |
|---|---|---|
| Modul | `@Module({ imports, controllers, providers, exports })`, `@Global()`, `forRoot/forRootAsync` | 5 |
| Controller | `@Controller('tasks')`, `@Get/@Post/@Patch/@Delete(':id')`, `@HttpCode`, `@Header` | 5 |
| Parametrlar | `@Param('id', ParseUUIDPipe)`, `@Query({ schema })`, `@Body({ schema })`, `@Headers()` | 5, 6 |
| Provider | `@Injectable()`, `{ provide, useClass/useValue/useFactory/useExisting, inject }`, `@Inject(TOKEN)` | 5 |
| Guard | `implements CanActivate`, `@UseGuards()`, `{ provide: APP_GUARD, useClass }` | 6 |
| Metadata | `Reflector.createDecorator<T>()`, `reflector.getAllAndOverride(key, [handler, class])` | 6 |
| Pipe | `implements PipeTransform`, `StandardSchemaValidationPipe`, `ValidationPipe({ whitelist, forbidNonWhitelisted, transform })` | 6 |
| Interceptor | `intercept(ctx, next) { return next.handle().pipe(map(…), timeout(…)) }` | 6 |
| Filter | `@Catch()`, `catch(exception, host)`, `HttpException` klasslari | 6 |
| Dekoratorlar | `createParamDecorator`, `applyDecorators` | 6 |
| Lifecycle | `onModuleInit`, `onApplicationBootstrap`, `onApplicationShutdown`, `app.enableShutdownHooks()` | 5 |
| Xavfsizlik (12.1+) | `app.useSecurityHeaders()`, `app.enableCsrfProtection({ trustedOrigins })` | 8, 10 |
| Test | `Test.createTestingModule({...}).overrideProvider(X).useValue(fake).compile()` | 12 |
| CLI | `nest new`, `nest g resource tasks`, `nest upgrade`, `nest info` | 5, 13 |

### Zod 4 (backend uchun)

| Vazifa | Kod | Bob |
|---|---|---|
| Qat’iy kiritma | `z.strictObject({ title: z.string().trim().min(1).max(200) })` | 6, 7 |
| Query’dan son | `z.coerce.number().int().min(1).max(100).default(20)` | 3, 7 |
| Enum va sana | `z.enum(['todo', 'doing', 'done'])`, `z.iso.date()`, `z.iso.datetime()` | 7 |
| Kompozitsiya | `.pick()`, `.omit()`, `.extend()`, `.partial()` (default’lar bilan ehtiyot) | 7 |
| Xatosiz tekshirish | `const r = S.safeParse(x); if (!r.success) r.error.issues` | 5, 7 |
| Javob sxemasi | `z.date().transform(d => d.toISOString())` | 7 |
| JSON Schema | `z.toJSONSchema(S, { io: 'input' })` | 7 |
| Muhit | `ConfigModule.forRoot({ validate: env => EnvSchema.parse(env) })` | 5 |

### Autentifikatsiya va token’lar

| Narsa | Qoida | Bob |
|---|---|---|
| Parol | Argon2id (`m=19 MiB, t=2, p=1`), NFC, 15+ belgi (MFA bilan 8+), qora ro‘yxat | 8 |
| Login | Bir xil xabar, soxta xesh bilan vaqt tenglash, rate limit | 8 |
| Access JWT | 15 daqiqa, `algorithms` ro‘yxati (`HS256` yoki `EdDSA`), `iss`, `aud`, `exp`, kuchli kalit | 8 |
| Refresh | Tasodifiy 32 bayt, bazada SHA-256, rotatsiya + qayta ishlatishni aniqlash | 8 |
| Cookie | `HttpOnly; Secure; SameSite=Strict; Path=/api/auth`, `__Host-`/`__Secure-` prefiksi | 8 |
| CSRF | `SameSite` + Fetch Metadata (`enableCsrfProtection()`) | 8 |
| MFA | TOTP (±1 qadam, takror yo‘q) yoki passkey | 8 |
| OAuth/OIDC | Authorization Code + PKCE, `state`, `nonce`, `openid-client` | 8 |

### OWASP API Security Top 10 (2023) — bir qatorda

| Band | Asosiy himoya | Bob |
|---|---|---|
| API1 BOLA | Resursni “ID + tenant” bo‘yicha olish; begona — 404 | 9 |
| API2 Broken Authentication | Argon2id, rate limit, qisqa JWT, refresh rotatsiyasi | 8 |
| API3 BOPLA | Strict kiritma sxemasi + javob sxemasi + maydon ruxsatlari | 7, 9 |
| API4 Resource Consumption | Body/sahifa/fayl/timeout chegaralari, rate limit, byudjetlar | 10 |
| API5 BFLA | Global guard + `@Public()`, ruxsatlar (permissions) | 6, 9 |
| API6 Business Flows | Obyekt bo‘yicha limitlar, Turnstile, anomaliya kuzatuvi | 10 |
| API7 SSRF | Ruxsat ro‘yxati, IP diapazonlari, DNS pinning, redirect’siz | 10 |
| API8 Misconfiguration | Header’lar, CORS ro‘yxati, problem filter, `trust proxy` | 4, 6, 10 |
| API9 Inventory | OpenAPI CI’da, eski versiyalar Sunset bilan | 7 |
| API10 Unsafe Consumption | Tashqi javoblarni sxema bilan, timeout, webhook imzosi | 10, 11 |

### Terminalda API bilan ishlash

| Vazifa | Buyruq |
|---|---|
| GET + token | `curl -sS -H "Authorization: Bearer $TOKEN" https://api.taskflow.uz/api/v1/tasks?limit=5` |
| POST JSON | `curl -sS -X POST -H 'content-type: application/json' -d '{"title":"Hisobot"}' …/tasks` |
| Header’larni ko‘rish | `curl -sS -D - -o /dev/null …` |
| Shartli so‘rov | `curl -H 'If-None-Match: "v3"' …` → `304` |
| Vaqtni o‘lchash | `curl -w '%{time_total}\n' -o /dev/null -s …` |
| Yuklama (tez) | `npx autocannon -c 50 -d 20 http://localhost:3000/api/v1/health` |

## C. Capstone: backend qismi uchun tekshiruv ro‘yxati

| Talab | Bob | ✓ |
|---|---|---|
| Node 26 LTS, NestJS 12, TypeScript `strict`, ESM yoki CJS qarori ADR’da | 1, 5, 11 | ☐ |
| Modulli monolit: `identity`, `organizations`, `work`, `notifications`; chegaralar CI’da tekshiriladi | 11 | ☐ |
| Konfiguratsiya Zod bilan tekshiriladi; sirlar faqat muhitda/sir menejerida | 5, 10 | ☐ |
| REST dizayni: resurslar, status kodlar, cursor pagination, `ETag`/`If-Match`, `Idempotency-Key` | 3 | ☐ |
| Xatolar — RFC 9457 problem formatida, 5xx da ichki tafsilotsiz, `requestId` bilan | 3, 6 | ☐ |
| Kiritma: Standard Schema (Zod) `strictObject`; javob sxemalari; maydon ruxsatlari | 6, 7, 9 | ☐ |
| OpenAPI 3.1 hujjat, Scalar sahifasi, CI’da `oasdiff` | 7 | ☐ |
| Versiyalash `/api/v1`, eskirish siyosati (`Deprecation`, `Sunset`) | 7 | ☐ |
| Auth: Argon2id, access JWT 15 daqiqa, refresh rotatsiyasi, cookie atributlari, CSRF himoyasi | 8 | ☐ |
| MFA (TOTP yoki passkey) — admin’lar uchun majburiy | 8 | ☐ |
| Avtorizatsiya: global guard + `@Public()`, rollar, obyekt siyosatlari, tenant filtri repository’da | 9 | ☐ |
| Rate limit (login va umumiy), body/fayl chegaralari, SSRF filtri tashqi URL’lar uchun | 10 | ☐ |
| `useSecurityHeaders()`, CORS ruxsat ro‘yxati, `trust proxy` | 4, 10 | ☐ |
| Tashqi chaqiruvlar: timeout, retry (idempotent), circuit breaker; webhook imzolari | 10, 11 | ☐ |
| Hodisalar: domen hodisalari, outbox (3-tomda navbat bilan) | 11 | ☐ |
| Loglar: pino JSON, `requestId`, redaksiya; health: liveness va readiness | 7 | ☐ |
| Testlar: domen unit, servislar fake’lar bilan, e2e (`configureApp`), avtorizatsiya matritsasi | 12 | ☐ |
| CI: lint, typecheck, test, SAST, bog‘liqliklar va sirlar skaneri | 10, 12 | ☐ |

## D. Keyingi tomlar

| Tom | Mavzular | Bu tomdan nimaga tayanadi |
|---|---|---|
| **3-tom — Ma’lumotlar va DevOps** | PostgreSQL (sxema, indekslar, tranzaksiyalar, RLS), Prisma 7, migratsiyalar, Redis (kesh, rate limit, sessiyalar), navbatlar (BullMQ, outbox relay), Docker va Docker Compose, Nginx, CI/CD, monitoring (OpenTelemetry, Prometheus, Grafana), backup | Repository port’lari (11-bob), tenant ajratish (9-bob), rate limit (10-bob), health check va loglar (7-bob), Testcontainers (12-bob) |
| **4-tom — AI Engineering** | LLM API’lar, prompt engineering, RAG, embedding va vektor bazalar, agentlar va MCP serverlar, AI xavfsizligi (prompt injection), baholash | API dizayni (3, 7-boblar), autentifikatsiya va minimal ruxsatlar (8–9), rate limit va xarajat byudjetlari (10), timeout va retry (11) |

::: src
- [OWASP API Security Top 10 (2023)](https://owasp.org/API-Security/editions/2023/en/0x11-t10/)
- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/)
- [NestJS hujjatlari](https://docs.nestjs.com/)
- [Node.js API hujjatlari](https://nodejs.org/api/)
- [Express 5 hujjatlari](https://expressjs.com/en/5x/api.html)
- [MDN: HTTP status kodlari](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
- [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110)
- [RFC 9457: Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457)
:::
