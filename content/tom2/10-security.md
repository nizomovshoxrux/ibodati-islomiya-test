---
num: 10
title: API xavfsizligi: OWASP API Top 10, rate limit, SSRF, injeksiyalar va webhook’lar
short: Xavfsizlik
en: API security
zone: coral
zonename: Xavfsizlik
roadmap: 13-hafta
time: 10–12 soat
versions: OWASP API Security Top 10 (2023) · @nestjs/throttler · NestJS 12.1 · Cloudflare Turnstile
lead: Autentifikatsiya va avtorizatsiya tayyor — lekin API boshqa yo‘llar bilan ham buziladi: cheksiz so‘rovlar serverni yiqitadi yoki SMS hisobini bo‘shatadi, foydalanuvchi bergan URL ichki tarmoqqa eshik ochadi, SQL satriga qo‘shilgan kiritma bazani o‘chiradi, soxta webhook “to‘lov o‘tdi” deydi. Bu bob OWASP API Top 10 ning qolgan bandlarini yopadi va TaskFlow uchun to‘liq xavfsizlik tekshiruv ro‘yxatini beradi.
---

## Xarita: OWASP API Security Top 10 (2023)

::: fig O‘nta xavf va ularni yopadigan boblar
<!--dg:owasp_map-->
:::

| Band | Xavf | Bir jumlada |
|---|---|---|
| API1 | Broken Object Level Authorization | Boshqaning obyektiga ID orqali kirish (9-bob) |
| API2 | Broken Authentication | Zaif login, token, parol tiklash (8-bob) |
| API3 | Broken Object Property Level Authorization | Ortiqcha maydon o‘qish yoki yozish (7, 9-boblar) |
| API4 | Unrestricted Resource Consumption | Cheklovsiz so‘rov, hajm, xarajat |
| API5 | Broken Function Level Authorization | Oddiy foydalanuvchi admin funksiyasini chaqiradi (6, 9-boblar) |
| API6 | Unrestricted Access to Sensitive Business Flows | Botlar biznes jarayonini suiiste’mol qiladi |
| API7 | Server Side Request Forgery | Server foydalanuvchi bergan URL’ga so‘rov yuboradi |
| API8 | Security Misconfiguration | Header’lar, CORS, xato tafsilotlari, sozlamalar |
| API9 | Improper Inventory Management | Eski versiyalar, hujjatsiz endpoint’lar (7-bob) |
| API10 | Unsafe Consumption of APIs | Tashqi API javobiga ko‘r-ko‘rona ishonish |

## Tahdid modeli: avval o‘ylash

Kod yozishdan oldin har yangi funksiya uchun 15 daqiqalik savol: **nima noto‘g‘ri ketishi mumkin?** STRIDE ro‘yxati yordam beradi:

| Tahdid | Savol | TaskFlow’da misol | Himoya |
|---|---|---|---|
| **S**poofing | Kimdir o‘zini boshqa deb ko‘rsata oladimi? | Soxta webhook “to‘lov o‘tdi” | Imzo tekshiruvi |
| **T**ampering | Ma’lumotni o‘zgartira oladimi? | `PATCH` da `orgId` | Strict sxema, maydon ruxsatlari |
| **R**epudiation | “Men qilmadim” deya oladimi? | Admin vazifani o‘chirdi | Audit log |
| **I**nformation disclosure | Ortiqcha ma’lumot ko‘radimi? | 500 javobida SQL matni | Problem filter, javob sxemasi |
| **D**enial of service | Xizmatni to‘xtata oladimi? | 10 000 ta eksport so‘rovi | Rate limit, navbat, kvota |
| **E**levation of privilege | Huquqini oshira oladimi? | Member o‘zini admin qiladi | BFLA/BOPLA tekshiruvlari |

## API4: resurs iste’moli

Har resursning chegarasi bo‘lishi kerak — CPU, xotira, tarmoq, baza ulanishlari **va pul** (SMS, e-pochta, AI token’lari, tashqi API’lar).

| Nima | TaskFlow chegarasi | Qayerda |
|---|---|---|
| JSON body | 100 KB | `express.json({ limit })` / Nest `bodyParser` |
| Fayl yuklash | 10 MB, 1 fayl | multer `limits` (7-bob) |
| Sahifa hajmi | `limit ≤ 100` | Query sxemasi |
| So‘rov vaqti | 5–30 s | Timeout interceptor (6-bob), reverse proxy |
| Login urinishlari | 5 / daqiqa (IP + e-pochta) | Rate limit |
| Umumiy API | 300 / daqiqa foydalanuvchiga | Rate limit |
| SMS/e-pochta | 3 ta kod / soat raqamga, kunlik umumiy byudjet | Biznes limit |
| Eksport | 1 ta parallel, navbat orqali | Navbat (3-tom) |
| Baza so‘rovlari | `statement_timeout`, pool hajmi | Baza sozlamasi (3-tom) |

### Rate limit

::: fig Uch algoritm: bir xil limit, har xil portlash xulqi
<!--dg:rate_algos-->
:::

| Algoritm | Qanday | Afzallik | Kamchilik |
|---|---|---|---|
| **Fixed window** | Har oyna (masalan, daqiqa) uchun hisoblagich | Eng sodda (4-bob mashqi) | Oyna chegarasida 2× portlash |
| **Sliding window** | Joriy + oldingi oyna (og‘irlik bilan) | Silliq, arzon | Taxminiy |
| **Token bucket** | Chelak `capacity` token, `rate` tezlikda to‘ladi | Qisqa portlashga ruxsat, o‘rtacha tezlik qat’iy | Holat ko‘proq |

::: api ThrottlerModule / @Throttle() / @SkipThrottle() ¦ @nestjs/throttler
Nest’ning rate limit guard’i: bir nechta nomli limit to‘plami, global yoki route darajasida.

```ts
ThrottlerModule.forRoot({
  throttlers: [
    { name: 'short', ttl: seconds(1), limit: 10 },          // portlashga qarshi
    { name: 'long', ttl: minutes(1), limit: 300 },
  ],
  storage: new ThrottlerStorageRedisService(redis),        // bir nechta server — umumiy hisoblagich (3-tom)
})
// providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }]

@Controller('auth')
export class AuthController {
  @Throttle({ short: { limit: 3, ttl: seconds(1) }, long: { limit: 5, ttl: minutes(1) } })
  @Post('login') login() {}
}

@SkipThrottle()
@Controller('health') export class HealthController {}
```

**Kalit (tracker):** standart — IP; autentifikatsiyadan keyingi endpoint’larda foydalanuvchi ID yaxshiroq (`getTracker` ni qayta yozish). **Proxy ortida:** `app.set('trust proxy', 'loopback')` yoki aniq proxy manzili — aks holda hamma mijozlar bitta IP bo‘lib ko‘rinadi yoki hujumchi `X-Forwarded-For` ni soxtalashtiradi. Javobda `429` va `Retry-After`.
:::

## API6: sezgir biznes oqimlari

Texnik jihatdan to‘g‘ri, lekin avtomatlashtirilganda zararli jarayonlar: botlar bilan minglab ro‘yxatdan o‘tish (bepul tarif suiiste’moli), taklif kodlarini terish, SMS orqali pul ishlash (SMS pumping — hujumchining premium raqamlariga kod yuborish), chegirmali mahsulotni to‘liq sotib olish.

Himoya qatlamlari:
1. **Oqimni aniqlang** — qaysi endpoint’lar biznes uchun sezgir (ro‘yxat, taklif, SMS, to‘lov, eksport).
2. **Biznes limitlari** — IP emas, **ob’ekt** bo‘yicha: telefon raqamiga soatiga 3 SMS, mamlakat bo‘yicha ruxsat ro‘yxati, kunlik byudjet.
3. **Inson tekshiruvi** — ko‘rinmas CAPTCHA (Cloudflare Turnstile, hCaptcha) faqat sezgir oqimlarda.
4. **Anomaliyalarni kuzatish** — to‘satdan ko‘p ro‘yxatlar, bir xil qurilmadan ko‘p hisob.

::: api Turnstile siteverify ¦ Cloudflare
Frontend vidjeti token beradi, server uni Cloudflare’da tekshiradi. Token 300 soniya amal qiladi va **bir martalik**.

```ts
const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ secret: config.TURNSTILE_SECRET, response: token, remoteip: req.ip }),
  signal: AbortSignal.timeout(3000),
})
const out = await r.json()   // { success, challenge_ts, hostname, action, 'error-codes': [...] }
if (!out.success || out.hostname !== 'app.taskflow.uz' || out.action !== 'signup') throw new ForbiddenException()
```

**Qachon:** ro‘yxatdan o‘tish, parolni tiklash, SMS yuborish, taklif kodi. **Qachon emas:** har bir API so‘rovi — foydalanuvchiga xalal beradi va mobil/servis mijozlar uchun ishlamaydi. **Tipik xato:** faqat frontendda tekshirish (server tekshirmasa, bot vidjetni chetlab o‘tadi) yoki `hostname`/`action` ni tekshirmaslik.
:::

## API7: SSRF

Server foydalanuvchi bergan URL’ga so‘rov yuboradigan har funksiya xavfli: webhook URL, “rasmni havoladan yuklash”, havola ko‘rinishi (link preview), URL’dan import, PDF generator (HTML ichidagi rasmlar). Hujumchi URL o‘rniga ichki manzil beradi: `http://localhost:6379` (Redis), `http://10.0.0.12/admin`, bulut metadata servisi `http://169.254.169.254/` (kalitlar).

::: fig SSRF himoyasi: URL → host → DNS → aynan tekshirilgan IP’ga ulanish
<!--dg:ssrf_guard-->
:::

Nozik joylar:
- **IP yozilishi:** `http://2130706433/`, `http://0x7f.1/`, `http://127.1/` — hammasi `127.0.0.1`; `http://[::ffff:127.0.0.1]/` — IPv6 ichidagi IPv4. Satr bilan solishtirish ishlamaydi — `new URL()` normallashtiradi, keyin IP diapazonlari tekshiriladi.
- **DNS rebinding:** tekshiruvda `evil.uz → 93.184.216.34`, ulanishda esa `→ 127.0.0.1`. Himoya: DNS’ni bir marta hal qilib, **aynan o‘sha IP’ga** ulanish (Undici `Agent` ning `connect.lookup` opsiyasi yoki tayyor `ssrf-req-filter` kabi agent).
- **Redirect:** tashqi URL `302 → http://169.254.169.254/` qaytaradi. `redirect: 'manual'` va har yo‘naltirishni qayta tekshirish.
- **Eng ishonchlisi** — ruxsat ro‘yxati (faqat `hooks.slack.com`, `api.telegram.org`) va alohida egress proxy, ichki tarmoqqa umuman yo‘l yo‘q.

## Injeksiyalar

2023 nashrida injeksiya alohida band emas (API8 va API10 ichida), lekin u hamon eng xavfli xatolardan.

::: api Parametrlangan so‘rovlar ¦ pg / Prisma
Foydalanuvchi qiymati SQL matniga **hech qachon** qo‘shilmaydi — alohida parametr sifatida yuboriladi.

```ts
// ✗ SQL injeksiya: q = "x' OR 1=1 --"
await pool.query(`SELECT * FROM tasks WHERE title LIKE '%${q}%'`)

// ✓ node-postgres: $1, $2 …
await pool.query('SELECT * FROM tasks WHERE org_id = $1 AND title ILIKE $2', [orgId, `%${q}%`])

// ✓ Prisma: tagged template avtomatik parametrlaydi
await prisma.$queryRaw`SELECT * FROM tasks WHERE org_id = ${orgId} AND title ILIKE ${'%' + q + '%'}`
// ✗ $queryRawUnsafe(`… ${q} …`) — nomi bejiz “Unsafe” emas
```

**Identifikatorlar** (ustun, jadval nomi, `ORDER BY` yo‘nalishi) parametrlanmaydi — ular faqat **ruxsat ro‘yxati**dan olinadi: `const col = { createdAt: 'created_at', priority: 'priority' }[sort]`. `LIKE` dagi `%` va `_` ham qochiriladi, aks holda `q = '%'` hamma narsaga mos keladi.
:::

| Injeksiya | Misol | Himoya |
|---|---|---|
| **NoSQL operator** | `{ "password": { "$ne": null } }` → MongoDB “parol bo‘sh emas” deb tushunadi | Sxema: `password: z.string()`; kalitlarda `$` taqiqi |
| **Buyruq (command)** | `exec('convert ' + filename)` → `filename = "a.png; rm -rf /"` | `execFile('convert', [filename])` — shell’siz, argumentlar massivda |
| **Path traversal** | `../../etc/passwd` | `path.resolve` + ildiz tekshiruvi (2-bob) |
| **Prototype pollution** | `{"__proto__": {"isAdmin": true}}` chuqur birlashtirishda | `__proto__`, `constructor`, `prototype` kalitlarini o‘tkazib yuborish, `Object.create(null)`, sxema |
| **ReDoS** | `/^(a+)+$/` uzun satrda soniyalab ishlaydi | Kiritma uzunligini cheklash, oddiy regex, RE2 |
| **Saqlangan XSS** | Izohda `<script>` — keyin admin panelida ko‘rsatiladi | Chiqishda ekranlash (Vue — avtomatik), HTML kerak bo‘lsa DOMPurify; `Content-Type: application/json` + `nosniff` |
| **Log injeksiya** | Foydalanuvchi nomida `\n` va soxta log qatori | Tuzilmali (JSON) log — maydonlar ekranlanadi |

::: api execFile / spawn ¦ node:child_process
Tashqi dasturni **shell’siz** ishga tushiradi: argumentlar massivda, `;`, `|`, `$()` maxsus ma’no olmaydi.

```ts
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
const run = promisify(execFile)

await run('pdftoppm', ['-png', '-r', '96', inputPath, outPrefix], { timeout: 30_000, maxBuffer: 10 * 1024 * 1024 })
// ✗ exec(`pdftoppm -png ${inputPath} ${outPrefix}`) — shell orqali, injeksiya
```

**Qachon:** rasm/PDF qayta ishlash, arxivlash, git. Argument `-` bilan boshlansa — dastur uni opsiya deb tushunadi (`--` ajratuvchisini qo‘ying yoki nomlarni o‘zingiz yarating).
:::

## API8: noto‘g‘ri sozlash

::: api app.useSecurityHeaders() ¦ NestJS 12.1+
Helmet 8 bilan bir xil standart xavfsizlik header’larini qo‘yadi, qo‘shimcha paketsiz. Bir marta, `NestFactory.create()` dan keyin darhol chaqiriladi.

| Header | Standart | Nima uchun |
|---|---|---|
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | Faqat HTTPS |
| `Content-Security-Policy` | `default-src 'self'; …` | XSS ta’sirini cheklash (HTML javoblar uchun) |
| `X-Content-Type-Options` | `nosniff` | Brauzer turni taxmin qilmasin |
| `X-Frame-Options` | `SAMEORIGIN` | Clickjacking |
| `Referrer-Policy` | `no-referrer` | URL’dagi token sizmasin |
| `Cross-Origin-Opener-Policy`, `-Resource-Policy` | `same-origin` | Oynalar va resurslarni ajratish |
| `X-Powered-By` | olib tashlanadi | Texnologiyani oshkor qilmaslik |

```ts
const app = await NestFactory.create(AppModule)
app.useSecurityHeaders({
  strictTransportSecurity: { maxAge: 63072000, preload: true },
  contentSecurityPolicy: false,          // sof JSON API — HTML bermaydi; /docs uchun alohida sozlash
})
// Nest 12.1 dan oldin yoki Express’da: app.use(helmet())
```
:::

Boshqa sozlash xatolari:
- **CORS** `origin: '*'` + cookie, yoki `Origin` ni aks ettirish (4-bob).
- **Batafsil xatolar** production’da (stack trace, SQL) — problem filter (6-bob).
- **`trust proxy`** noto‘g‘ri — IP bo‘yicha rate limit va loglar buziladi.
- **Keraksiz metodlar** (`TRACE`), debug endpoint’lar (`/debug/env`), ochiq `/metrics`, `/docs` himoyasiz.
- **Standart parollar** va ochiq portlar (Redis, Postgres internetga ochiq) — 3-tom.
- **TLS** — faqat HTTPS, HSTS, eskirgan protokollar o‘chiq (reverse proxy’da).

## API10: tashqi API’lardan xavfsiz foydalanish

Hamkor API — ham ishonchsiz kiritma. Uning javobini ham sxema bilan tekshiring, vaqt chegarasi qo‘ying, ishlamay qolsa tizim yiqilmasin (11-bob: circuit breaker, retry).

```ts
const res = await fetch(`${PARTNER}/rates`, { signal: AbortSignal.timeout(3000), redirect: 'error' })
if (!res.ok) throw new BadGatewayException()
const rates = RatesSchema.parse(await res.json())       // kutilmagan shakl — xato, bazaga yozilmaydi
```

### Kiruvchi webhook’lar

Telegram, to‘lov tizimlari (Payme, Click, Stripe), GitHub sizning endpoint’ingizni chaqiradi. Hujumchi ham chaqira oladi — shuning uchun:

1. **Imzo:** provayder `HMAC-SHA256(secret, timestamp + "." + body)` ni header’da yuboradi; server **xom body** bo‘yicha qayta hisoblaydi va doimiy vaqtda solishtiradi.
2. **Vaqt:** `timestamp` 5 daqiqadan eski — rad (replay hujumi).
3. **Idempotentlik:** hodisa ID’si saqlanadi, takror kelsa — qayta ishlanmaydi (provayderlar qayta yuboradi).
4. **Tez javob:** `200` darhol, og‘ir ish — navbatda (3-tom).
5. **Kalit almashtirish:** bir vaqtda ikki sir qabul qilinadi.

::: api NestFactory.create(AppModule, { rawBody: true }) ¦ @nestjs/core
Imzo **aynan kelgan baytlar** bo‘yicha hisoblanadi — `JSON.parse` dan keyin qayta `JSON.stringify` qilingan matn boshqacha bo‘lishi mumkin (bo‘shliqlar, kalit tartibi). `rawBody: true` bilan `req.rawBody` (`Buffer`) saqlanadi.

```ts
const app = await NestFactory.create(AppModule, { rawBody: true })

@Public()
@Post('webhooks/payments')
@HttpCode(200)
async payments(@Req() req: RawBodyRequest<Request>, @Headers('x-signature') sig: string) {
  await this.webhooks.verify(req.rawBody!, sig)        // HMAC + vaqt + doimiy vaqtli solishtirish
  await this.webhooks.enqueue(req.body)                 // idempotentlik: event.id bo‘yicha
}
```
:::

## Sirlar va ta’minot zanjiri

- **Sirlar** — kodda va repoda emas: muhit o‘zgaruvchilari (konteynerda), ishlab chiqarishda sir menejeri (Vault, AWS/GCP Secret Manager, Doppler); `gitleaks` pre-commit va CI’da; sizib chiqqan sir — darhol **almashtiriladi**, faqat o‘chirish yetarli emas (git tarixi).
- **Eng kam huquq** — ilova bazaga `SUPERUSER` emas, faqat kerakli jadvallarga huquqli foydalanuvchi bilan ulanadi; migratsiyalar alohida foydalanuvchi.
- **Bog‘liqliklar** — 1-tomdagi qoidalar backend uchun ham: lockfile, `pnpm install --frozen-lockfile`, yangi versiyalar uchun kutish muddati (`minimumReleaseAge`), `pnpm audit`/Socket, install skriptlarini cheklash. 2025-yildagi npm hujumlari (mashhur paketlarning o‘g‘irlangan maintainer hisoblari orqali zararlangan versiyalari, o‘zini tarqatuvchi “Shai-Hulud” qurti) backend’dagi sirlarni o‘g‘irlashga qaratilgan edi.

## Xavfsizlikni tekshirish

| Usul | Vosita | Qachon |
|---|---|---|
| Statik tahlil (SAST) | Semgrep, CodeQL, `eslint-plugin-security` | Har PR |
| Bog‘liqliklar | `pnpm audit`, Socket, Dependabot/Renovate | Har PR va har kuni |
| Sirlar | gitleaks, GitHub secret scanning | Pre-commit, CI |
| Dinamik (DAST) | OWASP ZAP (OpenAPI’dan skanerlash) | Staging’da, haftada |
| Avtorizatsiya testlari | O‘z e2e testlaringiz: har endpoint × “begona tenant” × “past rol” | Har PR (12-bob) |
| Pentest / bug bounty | Mutaxassislar | Reliz oldidan, yiliga |

**Kuzatish:** xavfsizlik hodisalari alohida log/metrika — 401/403/429 to‘lqini, bir IP’dan ko‘p login xatosi, webhook imzo xatolari, admin harakatlari. Ogohlantirishlar va hodisaga javob rejasi (kim, nima qiladi, sirlarni qanday almashtiradi) — 3-tom.

::: rare
- **IETF RateLimit header’lari** (`RateLimit-Policy`, `RateLimit`) — standartlashtirish jarayonida; hozircha ko‘p API `X-RateLimit-*` ishlatadi. [Draft](https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/)
- **mTLS** — servislar orasida ikki tomonlama sertifikat. [Cloudflare](https://www.cloudflare.com/learning/access-management/what-is-mutual-tls/)
- **Request signing (HTTP Message Signatures, RFC 9421)** — so‘rovning o‘zini imzolash. [RFC 9421](https://www.rfc-editor.org/rfc/rfc9421)
- **WAF** (Cloudflare, AWS WAF) — ma’lum hujum naqshlarini chekkada to‘xtatish; kodni tuzatish o‘rnini bosmaydi. [OWASP CRS](https://coreruleset.org/)
- **`--disable-proto=delete`** — Node’da `__proto__` ni butunlay o‘chirish (prototype pollution’ga qarshi qo‘shimcha qatlam). [Node CLI](https://nodejs.org/api/cli.html#--disable-protomode)
- **Permission Model** (`--permission`) — Node jarayoniga fayl, tarmoq, child_process huquqlarini cheklash. [Node](https://nodejs.org/api/permissions.html)
:::

## Tipik xatolar

1. **Rate limit faqat IP bo‘yicha** va proxy sozlanmagan — yoki hamma bitta IP, yoki `X-Forwarded-For` soxtalashtiriladi.
2. **SMS/e-pochta endpoint’larida byudjet yo‘q** — bir kechada katta hisob.
3. **URL’ni satr bilan tekshirish** (`url.includes('localhost')`) — SSRF.
4. **SQL’da `${}`** yoki `$queryRawUnsafe`; `ORDER BY` ga foydalanuvchi qiymati.
5. **`exec` bilan tashqi buyruq.**
6. **Chuqur birlashtirish** (`merge(config, req.body)`) — prototype pollution.
7. **Webhook imzosini `JSON.stringify(req.body)` bo‘yicha** yoki `===` bilan tekshirish; vaqtni tekshirmaslik.
8. **Hamkor javobini tekshirmasdan bazaga yozish.**
9. **Xavfsizlik header’lari, CORS, xato formati** — “keyinroq”ga qoldirilgan.

## TaskFlow xavfsizlik tekshiruv ro‘yxati

- [ ] **API1–3, 5:** 8–9-boblar ro‘yxatlari bajarilgan; har endpoint uchun avtorizatsiya testlari.
- [ ] **API4:** body/fayl/sahifa/timeout chegaralari; global va login rate limit (Redis); SMS/e-pochta byudjeti.
- [ ] **API6:** sezgir oqimlar ro‘yxati; Turnstile ro‘yxat va tiklashda; obyekt bo‘yicha limitlar.
- [ ] **API7:** tashqi URL’lar — ruxsat ro‘yxati yoki to‘liq SSRF filtri (DNS, IP diapazonlari, redirect, timeout).
- [ ] **API8:** `useSecurityHeaders()`, CORS ruxsat ro‘yxati, problem filter, `trust proxy`, debug yo‘llari yo‘q.
- [ ] **API9:** OpenAPI to‘liq va CI’da diff; eski versiyalar Sunset bilan (7-bob).
- [ ] **API10:** tashqi javoblar sxema bilan, timeout, webhook imzo + vaqt + idempotentlik.
- [ ] **Injeksiyalar:** faqat parametrlangan so‘rovlar, `execFile`, xavfsiz birlashtirish, regex uzunlik chegarasi.
- [ ] **Sirlar va bog‘liqliklar:** gitleaks, audit, kutish muddati, eng kam huquqli baza foydalanuvchisi.

::: new 2025–2026
- **NestJS 12.1** — `app.useSecurityHeaders()` (Helmet 8 standartlari, paketsiz) va `app.enableCsrfProtection()`.
- **@nestjs/throttler** — IPv6 manzillarni subnet bo‘yicha guruhlash (`ipv6SubnetPrefix`, standart /64): hujumchi manzilni almashtirib limitdan qochib qutula olmaydi.
- **npm ta’minot zanjiri hujumlari (2025)** — o‘g‘irlangan maintainer hisoblari va o‘zini tarqatuvchi qurtlar; npm token’lar va trusted publishing qoidalari qattiqlashdi.
- **Node Permission Model** (`--permission`) barqaror (22.13+/23.5+) — jarayonning fayl, tarmoq va child_process huquqlarini cheklash.
:::

## Mashqlar

:::: ex oson | Qaysi band?
OWASP API Top 10 ning qaysi bandi: 1) `POST /api/auth/otp` — bitta raqamga daqiqasiga 500 ta SMS; 2) avatar “URL’dan yuklash” `http://169.254.169.254/` ni qabul qildi; 3) 500 javobida `QueryFailedError: relation "taskz" does not exist`; 4) bot 3 daqiqada 2000 ta bepul hisob ochib, har birida sinov AI kreditlarini ishlatdi; 5) to‘lov hamkoridan kelgan `amount` maydoni tekshirilmasdan balansga qo‘shildi; 6) `/api/v1` o‘chirilgan deb o‘ylangan, lekin eski server hali ishlayapti.
::: ans
1) API4 (va API6 — SMS pumping). 2) API7 (SSRF). 3) API8 (batafsil xato). 4) API6 (biznes oqimi). 5) API10 (tashqi API’ga ishonish). 6) API9 (inventarizatsiya).
:::
::::

:::: ex o‘rta | Token bucket
`createTokenBucket({ capacity, refillPerSec, now })` yozing: `take(key, cost = 1)` → `{ allowed, remaining, retryAfterMs }`. Har kalitning chelagi to‘la boshlanadi, to‘ldirish uzluksiz (`elapsed × refillPerSec`), `capacity` dan oshmaydi; `remaining` — butun qismi; rad etilganda `retryAfterMs` — yetarli token bo‘lguncha (yuqoriga yaxlitlangan).
::: ans
```js
function createTokenBucket({ capacity, refillPerSec, now = () => Date.now() }) {
  const buckets = new Map()
  return {
    take(key, cost = 1) {
      const t = now()
      const b = buckets.get(key) ?? { tokens: capacity, at: t }
      b.tokens = Math.min(capacity, b.tokens + ((t - b.at) / 1000) * refillPerSec)
      b.at = t
      buckets.set(key, b)
      if (b.tokens >= cost) {
        b.tokens -= cost
        return { allowed: true, remaining: Math.floor(b.tokens), retryAfterMs: 0 }
      }
      return { allowed: false, remaining: Math.floor(b.tokens), retryAfterMs: Math.ceil(((cost - b.tokens) / refillPerSec) * 1000) }
    },
  }
}
```
Redis’da xuddi shu mantiq Lua skripti bilan atomik bajariladi (3-tom).
:::
::::

:::: ex o‘rta | Ichki manzilmi?
`isPrivateAddress(ip)` yozing: IPv4 (`0/8`, `10/8`, `100.64/10`, `127/8`, `169.254/16`, `172.16/12`, `192.168/16`, `224/4` va undan yuqori) va IPv6 (`::`, `::1`, `fc00::/7`, `fe80::/10`, `ff00::/8`, IPv4-mapped `::ffff:…` — ichidagi IPv4 bo‘yicha) — `true`. Kvadrat qavslar bo‘lishi mumkin.
::: ans
```js
function isPrivateV4(ip) {
  const p = ip.split('.').map(Number)
  if (p.length !== 4 || p.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return true   // shubhali — rad
  const [a, b] = p
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
}
function isPrivateAddress(ip) {
  const s = String(ip).replace(/^\[|\]$/g, '').toLowerCase()
  if (!s.includes(':')) return isPrivateV4(s)
  if (s === '::' || s === '::1') return true
  const mapped = s.match(/^::ffff:(.+)$/)
  if (mapped) {
    const m = mapped[1]
    if (m.includes('.')) return isPrivateV4(m)
    const [hi, lo] = m.split(':').map(h => parseInt(h, 16))
    return isPrivateV4([hi >> 8, hi & 255, lo >> 8, lo & 255].join('.'))
  }
  const first = parseInt(s.split(':')[0] || '0', 16)
  return (first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80 || (first & 0xff00) === 0xff00
}
```
:::
::::

:::: ex qiyin | SSRF filtri
`checkOutboundUrl(input, { resolve, allowPorts = [443] })` yozing: xato bo‘lsa `status: 400` va `code`: `invalid` (parse), `scheme` (faqat `https:`), `credentials` (login/parol), `port`, `private` (IP literal yoki DNS natijalaridan **birortasi** ichki), `dns` (manzil yo‘q). Muvaffaqiyatda `{ url, address }` — ulanish uchun birinchi IP. `isPrivateAddress` tayyor.
::: ans
```js
const IP_LITERAL = /^(\d{1,3}(\.\d{1,3}){3}|\[[0-9a-f:.]+\])$/i
async function checkOutboundUrl(input, { resolve, allowPorts = [443] }) {
  const bad = code => Object.assign(new Error('URL rad etildi: ' + code), { status: 400, code })
  let url
  try { url = new URL(input) } catch { throw bad('invalid') }
  if (url.protocol !== 'https:') throw bad('scheme')
  if (url.username || url.password) throw bad('credentials')
  const port = url.port ? Number(url.port) : 443
  if (!allowPorts.includes(port)) throw bad('port')
  const host = url.hostname
  const addresses = IP_LITERAL.test(host) ? [host] : await resolve(host)
  if (!addresses?.length) throw bad('dns')
  if (addresses.some(isPrivateAddress)) throw bad('private')
  return { url, address: addresses[0].replace(/^\[|\]$/g, '') }
}
```
`new URL()` `2130706433`, `0x7f.1`, `127.1` ni `127.0.0.1` ga normallashtiradi — tekshiruv satr emas, haqiqiy IP bo‘yicha. Keyin so‘rov **aynan `address` ga** yuboriladi (DNS rebinding), redirect o‘chiq.
:::
::::

:::: ex o‘rta | Webhook imzosi
`verifyWebhook({ secrets, header, body, now, toleranceSec = 300 })` yozing: header `t=<unix>,v1=<hex>[,v1=<hex>…]`; imzo — `HMAC-SHA256(secret, `${t}.${body}`)` hex; har sir va har `v1` bo‘yicha doimiy vaqtli solishtirish; xatolar `status: 400` va `code`: `header`, `timestamp` (|now − t| > tolerance), `signature`. Muvaffaqiyatda `true`.
::: ans
```js
async function hmacHex(secret, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(msg)))].map(b => b.toString(16).padStart(2, '0')).join('')
}
async function verifyWebhook({ secrets, header, body, now = Date.now(), toleranceSec = 300 }) {
  const bad = code => Object.assign(new Error('Webhook: ' + code), { status: 400, code })
  const parts = String(header ?? '').split(',').map(p => p.trim().split('='))
  const t = Number(parts.find(([k]) => k === 't')?.[1])
  const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v)
  if (!Number.isInteger(t) || sigs.length === 0) throw bad('header')
  if (Math.abs(now / 1000 - t) > toleranceSec) throw bad('timestamp')
  for (const secret of secrets) {
    const expected = await hmacHex(secret, `${t}.${body}`)
    if (sigs.some(s => safeEqualStr(s, expected))) return true
  }
  throw bad('signature')
}
```
:::
::::

:::: ex o‘rta | Xavfsiz birlashtirish
`safeMerge(target, source)` yozing: oddiy obyektlarni chuqur birlashtiradi (massivlar almashtiriladi), `__proto__`, `constructor`, `prototype` kalitlarini o‘tkazib yuboradi, faqat o‘z (own) kalitlar; `target` ni qaytaradi.
::: ans
```js
const BLOCKED = new Set(['__proto__', 'constructor', 'prototype'])
const isPlain = v => v !== null && typeof v === 'object' && !Array.isArray(v)
function safeMerge(target, source) {
  for (const key of Object.keys(source)) {
    if (BLOCKED.has(key)) continue
    const v = source[key]
    if (isPlain(v)) {
      if (!isPlain(target[key]) || !Object.hasOwn(target, key)) target[key] = {}
      safeMerge(target[key], v)
    } else target[key] = v
  }
  return target
}
```
`JSON.parse('{"__proto__": {...}}')` `__proto__` ni **o‘z kalit** sifatida yaratadi — xavf aynan keyingi birlashtirishda: `target['__proto__']` — bu `Object.prototype`.
:::
::::

:::: ex o‘rta | Parametrlangan qidiruv
`buildTaskSearch(orgId, { q, status, sort = '-createdAt', limit = 20 })` → `{ text, values }`. Matn: `SELECT id, title, status, created_at FROM tasks WHERE org_id = $1`, so‘ng (bo‘lsa) `AND title ILIKE $n` (qiymat `%…%`, ichidagi `\`, `%`, `_` qochiriladi), `AND status = ANY($n)` (massiv), `ORDER BY <ustun> ASC|DESC` (faqat `createdAt`, `priority`, `title`), `LIMIT $n` (1–100). Ruxsatsiz sort yoki limit — `status: 400`.
::: ans
```js
const SORT = { createdAt: 'created_at', priority: 'priority', title: 'title' }
function buildTaskSearch(orgId, { q, status, sort = '-createdAt', limit = 20 } = {}) {
  const bad = m => Object.assign(new Error(m), { status: 400 })
  const values = [orgId]
  const where = ['org_id = $1']
  if (q) { values.push('%' + q.replace(/[\\%_]/g, c => '\\' + c) + '%'); where.push(`title ILIKE $${values.length}`) }
  if (status?.length) { values.push(status); where.push(`status = ANY($${values.length})`) }
  const desc = sort.startsWith('-')
  const col = SORT[sort.replace(/^[-+]/, '')]
  if (!col) throw bad('Saralash maydoni ruxsat etilmagan')
  const n = Number(limit)
  if (!Number.isInteger(n) || n < 1 || n > 100) throw bad('limit 1–100')
  values.push(n)
  return {
    text: `SELECT id, title, status, created_at FROM tasks WHERE ${where.join(' AND ')} ORDER BY ${col} ${desc ? 'DESC' : 'ASC'} LIMIT $${values.length}`,
    values,
  }
}
```
:::
::::

:::: ex o‘rta | Operator injeksiyasi
MongoDB uslubidagi `findOne` (prelude’da: `$ne`, `$gt`, `$regex` operatorlarini tushunadi) bilan yozilgan login `{ "password": { "$ne": null } }` bilan aldanmoqda. `LoginBody` Zod sxemasini (`email` — e-pochta, `password` — 1–256 belgili satr, boshqa maydon yo‘q) va `login(body)` ni yozing: sxemadan o‘tmasa `status: 400`, topilmasa `401`.
::: ans
```js
const LoginBody = z.strictObject({ email: z.email(), password: z.string().min(1).max(256) })
function login(body) {
  const r = LoginBody.safeParse(body)
  if (!r.success) throw Object.assign(new Error('So‘rov noto‘g‘ri'), { status: 400 })
  const user = findOne(USERS, { email: r.data.email.toLowerCase(), password: r.data.password })
  if (!user) throw Object.assign(new Error('E-pochta yoki parol noto‘g‘ri'), { status: 401 })
  return { id: user.id }
}
```
Asosiy saboq — **tur**: kutilgan joyda obyekt kelishi mumkin emas. (Haqiqiy loyihada parol, albatta, xeshlangan — 8-bob.)
:::
::::

:::: ex o‘rta | Turnstile tekshiruvi
`verifyTurnstile(token, { secret, remoteip, expectedAction, expectedHostname, fetchFn, now })` yozing: token yo‘q — `fetch` chaqirilmaydi; `POST` JSON (`secret`, `response`, `remoteip`) siteverify manziliga; tarmoq xatosi — `unavailable` (fail closed); natija: `{ ok: true }` yoki `{ ok: false, reason }` — `missing`, `failed`, `hostname`, `action`, `expired` (`challenge_ts` 300 s dan eski).
::: ans
```js
const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
async function verifyTurnstile(token, { secret, remoteip, expectedAction, expectedHostname, fetchFn = fetch, now = Date.now() }) {
  if (!token) return { ok: false, reason: 'missing' }
  let out
  try {
    const r = await fetchFn(SITEVERIFY, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ secret, response: token, remoteip }) })
    out = await r.json()
  } catch { return { ok: false, reason: 'unavailable' } }
  if (!out?.success) return { ok: false, reason: 'failed' }
  if (out.hostname !== expectedHostname) return { ok: false, reason: 'hostname' }
  if (out.action !== expectedAction) return { ok: false, reason: 'action' }
  if (now - Date.parse(out.challenge_ts) > 300_000) return { ok: false, reason: 'expired' }
  return { ok: true }
}
```
:::
::::

:::: ex o‘rta | STRIDE: ilovalar (attachments)
TaskFlow’ga “vazifaga fayl biriktirish” qo‘shilmoqda: yuklash, ko‘rish, o‘chirish, rasm uchun preview. STRIDE bo‘yicha har toifaga kamida bitta tahdid va himoyani yozing.
::: ans
**S:** boshqa foydalanuvchi nomidan yuklash → autentifikatsiya, `uploadedBy` serverda. **T:** faylni almashtirish → obyekt omborida versiya/xesh, yozish faqat server orqali (presigned URL qisqa muddatli, aniq kalit bilan). **R:** “men o‘chirmadim” → audit log. **I:** begona tashkilot fayliga havola → BOLA tekshiruvi, presigned URL’lar 5 daqiqalik, `Content-Disposition: attachment`, ombor ommaviy emas. **D:** ulkan fayllar, minglab yuklash → hajm chegarasi, kvota tashkilotga, rate limit, preview navbatda va timeout bilan. **E:** HTML/SVG fayl orqali XSS (bir domendan ko‘rsatilsa) → fayllar alohida domenda (`files.taskflow-cdn.uz`), turni magic number bo‘yicha tekshirish, SVG’ni rasm sifatida ko‘rsatmaslik yoki tozalash; preview generatori (ImageMagick) — `execFile`, cheklangan konteyner.
:::
::::

:::: ex oson | Javobni tahlil qiling
Production javobi: `HTTP/1.1 500`, `X-Powered-By: Express`, `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Credentials: true`, tana: `{"error":"ER_ACCESS_DENIED_ERROR: Access denied for user 'root'@'10.0.3.7'","stack":"Error: … at /srv/app/node_modules/mysql2/…"}`. Nechta muammo bor va har birini qanday tuzatasiz?
::: ans
1) `X-Powered-By` — texnologiya oshkor: `useSecurityHeaders()`/helmet. 2) `*` + `Credentials: true` — CORS noto‘g‘ri (brauzer baribir rad etadi, lekin sozlama xato): aniq ruxsat ro‘yxati. 3) Xato matni va stack — ichki tafsilotlar: problem filter, 500 da umumiy matn, tafsilot logda `requestId` bilan. 4) Baza foydalanuvchisi `root` — eng kam huquq tamoyili buzilgan. 5) Ichki IP manzili oshkor. 6) Xavfsizlik header’lari (HSTS, `nosniff`) yo‘q.
:::
::::

::: q
1. OWASP API Top 10 (2023) bandlari va TaskFlow’da har biri qayerda yopiladi?
2. STRIDE nima va yangi funksiya uchun tahdid modelini qanday tuzasiz?
3. API4’da qaysi resurslar cheklanadi; rate limit algoritmlari farqi; proxy ortida nimaga e’tibor beriladi?
4. API6 qanday hujumlar va nega IP bo‘yicha limit yetarli emas?
5. SSRF nima; IP yozilishlari, DNS rebinding va redirect’lar nega xavfli?
6. SQL, NoSQL, buyruq va prototype pollution injeksiyalaridan qanday himoyalanasiz?
7. Webhook’ni qanday xavfsiz qabul qilasiz?
8. Qaysi xavfsizlik header’lari muhim va ular nimadan himoya qiladi?
:::

::: src
- [OWASP API Security Top 10 (2023)](https://owasp.org/API-Security/editions/2023/en/0x11-t10/)
- [OWASP: SSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)
- [OWASP: Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Injection_Prevention_Cheat_Sheet.html)
- [OWASP: Prototype Pollution Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Prototype_Pollution_Prevention_Cheat_Sheet.html)
- [OWASP: Threat Modeling Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html)
- [NestJS: Rate limiting](https://docs.nestjs.com/security/rate-limiting)
- [NestJS: Security headers](https://docs.nestjs.com/security/helmet)
- [NestJS: Raw body](https://docs.nestjs.com/faq/raw-body)
- [Cloudflare Turnstile: server-side validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)
- [Stripe: webhook imzolarini tekshirish](https://docs.stripe.com/webhooks#verify-events)
- [Prisma: raw queries va SQL injeksiya](https://www.prisma.io/docs/orm/prisma-client/using-raw-sql/raw-queries)
- [Node.js: child_process.execFile](https://nodejs.org/api/child_process.html#child_processexecfilefile-args-options-callback)
:::
