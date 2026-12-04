---
num: 13
title: Yangiliklar: backend ekotizimi 2026-yil dekabr holatida
short: Yangiliklar
en: What changed in 2025–2026
zone: blue
zonename: Ma’lumotnoma
roadmap: har oy qayta ko‘rib chiqish
time: 2 soat
versions: holat — 2026-yil 1-dekabr
lead: Backend ekotizimi ham tez o‘zgaradi: so‘nggi 15 oyda Node.js reliz jadvalini butunlay qayta qurdi, NestJS ES modullarga va Standard Schema’ga o‘tdi, Prisma Rust dvigatelidan voz kechdi, npm ta’minot zanjiri hujumlariga qarshi qoidalarni qattiqlashtirdi, OWASP esa veb xavflari ro‘yxatini yangiladi. Bu bob o‘zgarishlarni bir joyga yig‘adi, ularning TaskFlow’ga ta’sirini ko‘rsatadi va yangiliklarni qanday kuzatishni o‘rgatadi.
---

## 15 oylik xronologiya

::: fig 2025-sentyabr — 2026-oktabr: backend uchun muhim voqealar
<!--dg:be_news_timeline-->
:::

## Joriy versiyalar

| Texnologiya | Holat (2026-12-01) | Eslatma | Bob |
|---|---|---|---|
| Node.js | **26** — Active LTS; 24 — Maintenance LTS (2028-04 gacha); 22 — Maintenance (2027-04-30 da EOL) | 20 — EOL (2026-04-30); 27 — Alpha | 1–2 |
| NestJS | **12.6** | ESM core, Node 20.19+/22.12+, TypeScript 6 | 5–6 |
| Express | **5.x** (5.3) | 4.x — Maintenance, EOL “2026-10-01 dan oldin emas” | 4 |
| Fastify / Hono | 5.x / 4.x | Muqobil HTTP qatlamlari | 4–5 |
| TypeScript | 7.0 (Go kompilyatori); Nest loyihalarida — 6.0 | Dekorator metadata’si va tooling 6.0 da | 1-tom 3-bob |
| Zod | 4.6 | `z.compile()` (4.5 dan), `z.toJSONSchema()` | 6–7 |
| @nestjs/swagger | 12 | `standardSchemaConverter` | 7 |
| OpenAPI | 3.2 (3.1 — eng keng qo‘llab-quvvatlangan) | Ierarxik teglar, oqimli javoblar | 7 |
| jose / @nestjs/jwt | 6.x / 12 | — | 8 |
| Vitest / MSW | 5.1 / 3.0 | Nest 12 ESM loyihalarida standart | 12 |
| OpenTelemetry JS | SDK 2.x | `@nestjs/observe` — Nest’ga xos muqobil | 11 |
| Prisma | 7.x | Rust’siz client, `prisma.config.ts` | 3-tom |
| PostgreSQL | 18 | Asinxron I/O, `uuidv7()` | 3-tom |
| npm / pnpm | 12 / 12 | Install skriptlari standart holatda o‘chiq | 10 |

## Runtime

::: new Node.js 26 va yangi reliz jadvali
**Node 26** (2026-may, LTS — 2026-oktabr): `Temporal` standart holatda yoqilgan, V8 14.6, Undici 8; eski `_stream_*` modullari va `--experimental-transform-types` olib tashlandi; TypeScript type stripping barqaror (`node app.ts` — faqat tiplarni o‘chiradi, enum/namespace’siz).

**Yangi jadval** (Node 27 dan): yiliga **bitta** major reliz (aprel), **har biri LTS** bo‘ladi (oktabr), toq/juft farqi yo‘qoladi. Toq versiyalar o‘rnini oktabr–mart **Alpha** kanali egallaydi (kutubxona mualliflari va CI uchun, production uchun emas). Versiya raqami — yil: 27.0.0 — 2027-yil. Har versiyaning umumiy umri — 36 oy (6 oy Current + 30 oy LTS). Node 26 — eski jadvaldagi oxirgi versiya.
:::

| Versiya | Chiqqan | LTS | EOL | Holat (2026-12) |
|---|---|---|---|---|
| 20 | 2023-04 | 2023-10 | **2026-04-30** | EOL — yangilash shart |
| 22 | 2024-04 | 2024-10 | 2027-04-30 | Maintenance |
| 24 | 2025-05 | 2025-10 | 2028-04-30 | Maintenance LTS |
| 25 | 2025-10 | — | 2026-06-01 | EOL |
| **26** | 2026-05 | 2026-10 | 2029-04-30 | **Active LTS** — yangi loyihalar uchun |
| 27 | Alpha: 2026-10; reliz: 2027-04 | 2027-10 | 2030-04 | Alpha |

**Bun va Deno:** 2025-yil dekabrida **Anthropic Bun’ni sotib oldi** — Bun ochiq kodli (MIT) bo‘lib qoladi va Claude Code kabi vositalar asosida ishlaydi. Bun (o‘rnatilgan SQL/Redis klientlari, tez test runner) va Deno 2 (Node/npm mosligi) skriptlar, CLI va kichik servislar uchun jiddiy muqobil; NestJS va keng ekotizimga tayangan production API’lar uchun TaskFlow’da Node LTS qoladi.

## Framework’lar

::: new NestJS 12 (2026-avgust) va 12.x yangilanishlari
- **ESM core**, CommonJS ilovalar `require(esm)` orqali ishlaydi; Node 20.19+ yoki 22.12+.
- **Standard Schema** — `@Body({ schema })`, `@Query`, `@Param`, `StandardSchemaValidationPipe`, javob serializatsiyasi uchun interceptor, `@nestjs/config` validatsiyasi (6–7-boblar).
- **`@nestjs/observe`** — Nest hayot sikliga ulangan trace’lar (11-bob).
- **CLI** — `nest upgrade`, `nest deploy`; ESM loyihalarda Vitest va oxlint, monorepo’da Rspack.
- **Diagnostika** — takroriy va bir-birini yashiradigan route’larni topish; `HttpExceptionOptions.errorCode`; `ConsoleLogger` tuzilmali parametrlari.
- **Breaking:** NATS klienti almashtirildi, GraphQL’da `subscriptions-transport-ws` olib tashlandi (`graphql-ws`), GraphiQL standart IDE.
- **12.1** — `app.enableCsrfProtection()` (Fetch Metadata) va `app.useSecurityHeaders()` (Helmet 8 standartlari) — 8, 10-boblar.
:::

| Yangilik | Nima o‘zgardi | Ta’siri |
|---|---|---|
| **Express 5** | 5.1 dan `latest`; 5.2–5.3 tuzatishlar; 4.x — Maintenance | Express 4 loyihalar 2026-oktabrdan keyin istalgan payt xavfsizlik tuzatishlarisiz qolishi mumkin — ko‘chish rejasi kerak (4-bob, codemod bor) |
| **@nestjs/swagger 12** | ESM, `standardSchemaConverter`, OpenAPI 3.0/3.1 da `nullable` yozilishi o‘zgardi | OpenAPI snapshot’larini qayta tekshiring (7-bob) |
| **Prisma 7** (2025-11) | Rust query engine olib tashlandi, TS’da yozilgan client, `prisma.config.ts`, driver adapterlari | Tezroq, kichikroq; migratsiya — 3-tomda |
| **TypeScript 7.0** (2026-07) | Go’da yozilgan kompilyator, 8–12× tezroq; dasturiy API 7.1 da | Nest 12 hozircha 6.0 da — `tsc` (7.0) faqat tez tip tekshiruvi uchun |

## Standartlar va kontraktlar

| Standart | Sana | Mazmuni | Bob |
|---|---|---|---|
| **OpenAPI 3.2** | 2025-09 | Ierarxik teglar, `itemSchema` (SSE, JSON Lines), `QUERY` metodi | 7 |
| **Standard Schema** | 2025 | Zod, Valibot, ArkType uchun umumiy interfeys — NestJS 12, tRPC, Hono, form kutubxonalari qo‘llaydi | 6 |
| **RFC 9745** (Deprecation header) | 2025-03 | `Deprecation: @<unix>` — standart | 7 |
| **RFC 9700** (OAuth 2.0 Security BCP) | 2025-01 | PKCE hamma uchun, implicit yo‘q | 8 |
| **NIST SP 800-63B-4** | 2025-08 | Parol: 15 belgi (yagona omil), tarkib qoidalari va davriy almashtirish taqiqlangan | 8 |
| **OWASP Top 10:2025** (veb) | 2025-11 | Yangi: A03 Software Supply Chain Failures, A10 Mishandling of Exceptional Conditions | 10 |

**OWASP Top 10:2025** — veb ilovalar uchun umumiy ro‘yxat (API Top 10 dan alohida): A01 Broken Access Control, A02 Security Misconfiguration, **A03 Software Supply Chain Failures**, A04 Cryptographic Failures, A05 Injection, A06 Insecure Design, A07 Authentication Failures, A08 Software or Data Integrity Failures, A09 Security Logging & Alerting Failures, **A10 Mishandling of Exceptional Conditions**. Backend uchun ikki yangi band ayniqsa muhim: bog‘liqliklar zanjiri (10-bob) va xatolarni to‘g‘ri boshqarish — fail closed, ichki tafsilotlarni oshkor qilmaslik, timeout’lar (6, 11-boblar).

## Xavfsizlik voqealari

| Sana | Voqea | Saboq backend uchun |
|---|---|---|
| 2025-09 | `chalk`, `debug` va boshqa mashhur paketlarning zararlangan versiyalari; **Shai-Hulud** — o‘zini tarqatuvchi npm qurti | Install skriptlari va CI’dagi token’lar — asosiy nishon; `minimumReleaseAge`, lockfile |
| 2025-11 | **Shai-Hulud 2.0** — yuzlab paketlar, CI sirlarini o‘g‘irlash | CI’da eng kam huquqli token’lar, sirlarni almashtirish rejasi |
| 2025-12 | **React2Shell** (CVE-2025-55182) — React Server Components’da autentifikatsiyasiz RCE | SSR — server kodi: Next/Nuxt serverlari ham backend xavfsizligi qoidalariga bo‘ysunadi |
| 2025-12 | npm klassik token’lari bekor qilindi | Trusted publishing (OIDC), qisqa umrli granular token’lar |
| 2026-04 | Node.js 20 EOL | EOL runtime’da yangi zaifliklar tuzatilmaydi |
| 2026-07 | npm 12: bog‘liqliklarning install skriptlari standart holatda o‘chiq | `allow-scripts` ro‘yxati bilan faqat kerakli paketlarga ruxsat |

## Testlash va kuzatuv

| Yangilik | Nima |
|---|---|
| **Vitest 4** (2025-10) → **Vitest 5** (2026-09) | Barqaror Browser Mode; 5 da tezlik, `vi.when`, `clearMocks` standart, Temporal’ni soxtalashtirish |
| **MSW 3** (2026-09) | Faqat ESM, Node 22+, `onUnhandledFrame` |
| **k6 1.x** | Barqaror API, TypeScript skriptlari |
| **OpenTelemetry JS SDK 2** | Yangilangan API, ESM ilovalar uchun `--import` |
| **`@nestjs/observe`** | Nest’ga xos trace’lar; OpenTelemetry bilan birga ishlatish masalasi hali muhokamada |

## Backend va AI

**MCP** (Model Context Protocol) — AI agentlar tashqi vositalar va ma’lumotlarga ulanadigan ochiq protokol — 2025–2026 yillarda backend’ning yangi “mijoz turi”ga aylandi: ko‘p jamoalar o‘z API’lari ustidan MCP serverlar quradi. Bu bobdagi barcha qoidalar ularga ham tegishli: autentifikatsiya, minimal ruxsat (scope), rate limit, audit, kiritma validatsiyasi va prompt injection’ga qarshi ehtiyotkorlik. Batafsil — 4-tomda.

## Yangiliklarni qanday kuzatish

| Manba | Nima uchun | Qanchalik tez-tez |
|---|---|---|
| **nodejs.org/blog** va `nodejs-sec` pochta ro‘yxati | Node xavfsizlik relizlari (odatda oldindan e’lon qilinadi) | Har e’londa |
| GitHub → Watch → **Releases** va **Security advisories**: `nestjs/nest`, `expressjs/express`, `fastify/fastify`, `prisma/prisma` | Relizlar va zaifliklar birinchi qo‘ldan | Avtomatik |
| **endoflife.date** (`/nodejs`, `/nestjs`, `/express`) | Qo‘llab-quvvatlash muddatlari bir joyda | Chorakda |
| Dependabot / Renovate + `pnpm audit` | Loyihadagi eskirgan va zaif paketlar | Haftalik |
| OWASP (API Security, Cheat Sheets), Socket/Snyk bloglari | Yangi hujum turlari, ta’minot zanjiri voqealari | Oylik / hodisada |
| Node Weekly, InfoQ (Node.js, Architecture) | Umumiy obzor | Haftalik |

::: rule Backend yangilash strategiyasi
1) **Runtime:** production’da faqat LTS; yangi major LTS chiqqach 3–6 oy ichida ko‘chish, eski LTS EOL’idan kamida 6 oy oldin. 2) **Framework major** (Nest 11 → 12): migratsiya qo‘llanmasi, `nest upgrade`, alohida branch, e2e + kontrakt testlari, staging. 3) **Xavfsizlik relizlari** — critical 24–72 soat ichida (Node security release’lari oldindan e’lon qilinadi — tayyorlaning). 4) **Bog‘liqliklar** — patch avtomatik, minor oylik, kutish muddati (`minimumReleaseAge`) bilan. 5) **Har major yangilash — ADR** (11-bob): nima, nega, qanday tekshirildi.
:::

## Mashqlar

:::: ex oson | Versiyalarni tekshirish
TaskFlow serverida va loyihada qaysi versiyalar ishlayotganini va eng so‘nggilarini qanday bilasiz: Node, NestJS paketlari, Express (Nest ostidagi), TypeScript? Buyruqlarni yozing.
::: ans
`node -v`; `pnpm list @nestjs/core @nestjs/common express typescript` (o‘rnatilgan); `pnpm outdated` (eskirganlar va so‘nggilari); `npm view @nestjs/core dist-tags` (`latest`, `next`); `nest info` (Nest CLI — tizim, Node, paket versiyalari); production’da — health endpoint yoki log’da ilova versiyasi va `process.version` (ichki monitoring uchun, ommaga oshkor qilmasdan).
:::
::::

:::: ex oson | Qaysi Node?
2026-yil dekabr: 1) yangi TaskFlow loyihasi; 2) Node 22 dagi mavjud servis; 3) Node 20 dagi eski servis; 4) kutubxona muallifi o‘z paketini kelajak versiyalarga tayyorlamoqchi. Har biriga qaysi versiya va qanday reja?
::: ans
1) Node 26 (Active LTS). 2) Node 22 — 2027-04-30 da EOL: 2027-yil boshigacha 24 yoki to‘g‘ridan-to‘g‘ri 26 ga ko‘chish rejasi. 3) Node 20 — allaqachon EOL: darhol ko‘chish (xavfsizlik tuzatishlari yo‘q); Nest 12 uchun baribir 20.19+ yoki 22.12+ kerak edi. 4) CI matritsasiga Node 27 **Alpha** kanalini qo‘shish (production’da emas) — breaking o‘zgarishlarni erta ko‘rish.
:::
::::

:::: ex o‘rta | NestJS 11 → 12
TaskFlow Nest 11 da (CommonJS, Jest, class-validator, `@nestjs/swagger` 11, NATS mikroservis klienti). Nest 12 ga ko‘chish rejasini tuzing: nima majburiy, nima ixtiyoriy, nimani tekshirasiz?
::: ans
**Majburiy:** Node 20.19+/22.12+ (yaxshisi 26); `npm i -g @nestjs/cli@latest` va `nest upgrade` (paketlar 12, TypeScript 6, mexanik o‘zgarishlar); NATS klienti v3 ga — mikroservis integratsiyasini qayta sinash; `@nestjs/swagger` 12 — OpenAPI snapshot’lardagi `nullable` farqlari. **Ixtiyoriy:** ESM’ga o‘tish (CJS `require(esm)` orqali ishlaydi), Jest → Vitest, class-validator → Standard Schema (bosqichma-bosqich: yangi endpoint’lar Zod bilan), `@nestjs/observe`, 12.1 dagi `useSecurityHeaders()`/`enableCsrfProtection()` (helmet/csurf o‘rniga). **Tekshiruv:** e2e va avtorizatsiya matritsasi, kontrakt diff (oasdiff), lifecycle hook’lar tartibi (12 da ierarxiya bo‘yicha), staging’da yuklama testi. ADR yozing.
:::
::::

:::: ex o‘rta | engines diapazoni
`satisfies(version, range)` yozing (semver’ning kichik qismi): `||` — muqobillar; bo‘shliq bilan ajratilgan komparatorlar — hammasi bajarilishi kerak (`>=`, `>`, `<=`, `<`, `=` yoki prefikssiz — aniq); `^X.Y.Z` (`X > 0` da `>=X.Y.Z <(X+1).0.0`, `X = 0` da `>=0.Y.Z <0.(Y+1).0`); `~X.Y.Z` (`>=X.Y.Z <X.(Y+1).0`). Pre-release’lar hisobga olinmaydi. NestJS 12 ning `engines.node`: `^20.19.0 || >=22.12.0`.
::: ans
```js
const parse = v => v.replace(/^v/, '').split('.').map(Number)
const cmp = (a, b) => { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0 }
function expand(c) {
  if (c.startsWith('^')) {
    const [x, y, z] = parse(c.slice(1))
    return [['>=', [x, y, z]], ['<', x > 0 ? [x + 1, 0, 0] : [0, y + 1, 0]]]
  }
  if (c.startsWith('~')) { const [x, y, z] = parse(c.slice(1)); return [['>=', [x, y, z]], ['<', [x, y + 1, 0]]] }
  const m = c.match(/^(>=|<=|>|<|=)?(.+)$/)
  return [[m[1] ?? '=', parse(m[2])]]
}
const OPS = { '>=': d => d >= 0, '>': d => d > 0, '<=': d => d <= 0, '<': d => d < 0, '=': d => d === 0 }
function satisfies(version, range) {
  const v = parse(version)
  return range.split('||').some(alt => alt.trim().split(/\s+/).flatMap(expand).every(([op, target]) => OPS[op](cmp(v, target))))
}
```
:::
::::

:::: ex o‘rta | Node holati
Prelude’dagi `SCHEDULE` jadvali (Node release `schedule.json` uslubida) bo‘yicha `nodeStatus(major, date)` yozing: `alpha` dan oldin yoki ma’lumot yo‘q — `'unreleased'`; `alpha ≤ date < start` — `'alpha'`; `start ≤ date < lts` (yoki LTS bo‘lmasa `< maintenance`) — `'current'`; `lts ≤ date < maintenance` — `'active-lts'`; `maintenance ≤ date < end` — `'maintenance'`; `date ≥ end` — `'eol'`. So‘ng `recommend(date)` — shu kunda `active-lts` bo‘lgan eng yangi major (bo‘lmasa — `maintenance` dagi eng yangisi).
::: ans
```js
function nodeStatus(major, date) {
  const s = SCHEDULE[major]
  if (!s) return 'unreleased'
  const d = date.slice(0, 10)
  if (d >= s.end) return 'eol'
  if (d >= s.maintenance) return 'maintenance'
  if (s.lts && d >= s.lts) return 'active-lts'
  if (d >= s.start) return 'current'
  if (s.alpha && d >= s.alpha) return 'alpha'
  return 'unreleased'
}
function recommend(date) {
  const majors = Object.keys(SCHEDULE).map(Number).sort((a, b) => b - a)
  return majors.find(m => nodeStatus(m, date) === 'active-lts') ?? majors.find(m => nodeStatus(m, date) === 'maintenance') ?? null
}
```
ISO sanalarni (`YYYY-MM-DD`) satr sifatida solishtirish mumkin — leksik tartib xronologik tartibga mos.
:::
::::

:::: ex o‘rta | Express 4 loyiha
Sizga Express 4.21 dagi API topshirildi (2026-yil dekabr). Qanday xavflar bor va Express 5 ga ko‘chish rejasi qanday?
::: ans
Xavflar: 4.x — Maintenance, EOL “2026-10-01 dan oldin emas” — ya’ni istalgan payt tuzatishlarsiz qolishi mumkin; eskirgan bog‘liqliklar (`path-to-regexp` 0.1.x ReDoS tarixi). Reja: 1) avval 4.x ning oxirgi patch’iga; 2) `npx codemod@latest @expressjs/v5-migration-recipe` — mexanik o‘zgarishlar; 3) qo‘lda: route sintaksisi (`*` → `*splat`, `:id?` → `{:id}`, regex route’lar), `req.query` endi faqat o‘qish uchun getter, `req.body` body-parser’siz `undefined`, `res.status()` noto‘g‘ri kodda xato, `res.redirect('back')` olib tashlangan; 4) async handler xatolari endi avtomatik `next(err)` ga — qo‘lda `try/catch` o‘ramlarini soddalashtirish; 5) testlar (4-bob mashqlari kabi) va staging.
:::
::::

:::: ex o‘rta | require(esm) xatosi
CommonJS’dagi Nest 11 loyihasi Nest 12 ga yangilandi. Node 20.18 da ilova `ERR_REQUIRE_ESM` beryapti; Node 22.14 da esa ba’zi o‘z paketingiz uchun `ERR_REQUIRE_ASYNC_MODULE`. Nima sabab va yechim?
::: ans
1) `require(esm)` Node 20.19+ va 22.12+ da standart holatda yoqilgan — 20.18 da yo‘q, shuning uchun Nest 12 ning ESM paketlarini `require` qilib bo‘lmaydi: Node’ni yangilang (yaxshisi 26). 2) `ERR_REQUIRE_ASYNC_MODULE` — `require` qilinayotgan ES modulda (yoki uning bog‘liqligida) **top-level `await`** bor; sinxron `require` uni kuta olmaydi. Yechim: o‘sha modulda top-level await’ni olib tashlash (ishga tushirishni funksiyaga), yoki `await import()` dan foydalanish, yoki loyihani ESM’ga o‘tkazish.
:::
::::

:::: ex oson | OWASP 2025 va API Top 10
OWASP Top 10:2025 (veb) bandlarini shu tomning boblari bilan bog‘lang: A01, A02, A03, A05, A07, A09, A10.
::: ans
A01 Broken Access Control → 9-bob (API1, API3, API5). A02 Security Misconfiguration → 10-bob (API8), 4-bob (CORS). A03 Software Supply Chain Failures → 10-bob (sirlar va bog‘liqliklar), 1-tom 7-bob. A05 Injection → 10-bob. A07 Authentication Failures → 8-bob (API2). A09 Security Logging & Alerting Failures → 7-bob (loglar), 10-bob (xavfsizlik hodisalari). A10 Mishandling of Exceptional Conditions → 6-bob (exception filter, fail closed), 11-bob (timeout, circuit breaker).
:::
::::

:::: ex o‘rta | Bun’ga o‘tamizmi?
Jamoada taklif: “Bun endi Anthropic’niki, tezroq — TaskFlow API’ni Bun’ga ko‘chiramiz”. Qanday mezonlar bilan baholaysiz va qaroringiz?
::: ans
Mezonlar: NestJS va ishlatilayotgan paketlar (Prisma, argon2 native moduli, OpenTelemetry instrumentatsiyasi, pino) bilan moslik va jamoaviy tajriba; hosting va Docker image’lar; LTS/qo‘llab-quvvatlash siyosati; o‘lchangan (taxmin emas) foyda — real endpoint’lar bo‘yicha k6 testi; ma’lumotlar bazasi va tarmoq odatda tiqilinch, runtime emas. Qaror (odatiy): production API — Node 26 LTS da qoladi; Bun — skriptlar, CLI, test runner yoki yangi kichik servis uchun sinov sifatida; ADR’da yoziladi va 6 oydan keyin qayta ko‘riladi.
:::
::::

:::: ex oson | Paket buzildi
Ertalab xabar: siz ishlatadigan mashhur npm paketining kecha chiqqan versiyasi zararli (CI token’larini o‘g‘irlaydi). Birinchi bir soatda nima qilasiz?
::: ans
1) Lockfile’lar va CI loglarida o‘sha versiya o‘rnatilganmi — tekshirish (`pnpm why <paket>`, CI tarixi). 2) O‘rnatilgan bo‘lsa — hodisa: o‘sha muhitdagi barcha sirlarni (npm, GitHub, bulut, baza) **almashtirish**, CI runner’larni tozalash. 3) Xavfsiz versiyani lockfile’da qadab qo‘yish (`overrides`), keshlarni tozalash. 4) `minimumReleaseAge` va install skriptlari siyosatini tekshirish — nega himoya ishlamadi. 5) Jamoa va kerak bo‘lsa mijozlarga xabar, post-mortem (3-tom).
:::
::::

::: q
1. Node.js’ning yangi reliz jadvali nimani o‘zgartiradi va production uchun qaysi versiyalar tanlanadi?
2. NestJS 12 ning asosiy o‘zgarishlari va mavjud loyihaga ta’siri.
3. Express 4 nega xavfli bo‘lib qolmoqda?
4. Standard Schema nima va u ekotizimda qanday tarqaldi?
5. OWASP Top 10:2025 dagi yangi bandlar backend uchun nimani anglatadi?
6. 2025–2026 dagi npm hujumlaridan qanday saboqlar olindi?
7. Yangiliklarni kuzatish va yangilash strategiyangiz qanday?
:::

::: src
- [Node.js: Evolving the Release Schedule](https://nodejs.org/en/blog/announcements/evolving-the-nodejs-release-schedule)
- [Node.js Releases](https://nodejs.org/en/about/previous-releases)
- [NestJS v12.0.0 release](https://newreleases.io/project/github/nestjs/nest/release/v12.0.0)
- [InfoQ: NestJS 12 roadmap — ESM (2026-04)](https://www.infoq.com/news/2026/04/nestjs-12-roadmap-esm/)
- [InfoQ: NestJS 12 — observability (2026-10)](https://www.infoq.com/news/2026/10/nestjs-12-observability/)
- [Express: v5.1 va LTS jadvali](https://expressjs.com/en/blog/2025-03-31-v5-1-latest-release)
- [Prisma ORM 7.0.0 e’loni](https://www.prisma.io/blog/announcing-prisma-orm-7-0-0)
- [Anthropic acquires Bun](https://www.anthropic.com/news/anthropic-acquires-bun-as-claude-code-reaches-usd1b-milestone)
- [OWASP Top 10:2025](https://owasp.org/Top10/2025/0x00_2025-Introduction/)
- [OpenAPI Specification 3.2.0](https://spec.openapis.org/oas/v3.2.0.html)
- [endoflife.date: Node.js](https://endoflife.date/nodejs)
:::
