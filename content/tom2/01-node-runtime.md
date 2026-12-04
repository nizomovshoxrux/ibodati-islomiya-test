---
num: 1
title: Node.js runtime: event loop, modullar va jarayon
short: Node.js runtime
en: How Node.js runs your server
zone: blue
zonename: Poydevor
roadmap: 4-hafta
time: 8–10 soat
versions: Node.js 26 LTS (24 LTS) · libuv · V8 14
lead: Brauzerdagi JavaScript bilan Node.js’dagi JavaScript bir xil til, lekin muhit boshqa: oyna va DOM o‘rniga fayl tizimi, tarmoq soketlari, jarayon va thread pool bor. Backend’dagi eng qimmat xatolar — server bitta og‘ir so‘rovdan “muzlab” qolishi, xotira oqishi, yo‘qolgan xato tufayli jarayon yiqilishi — shu muhitni tushunmaslikdan keladi. Bu bob Node.js qanday tuzilganini, event loop fazalarini, modul tizimlarini, `process` obyektini va xatolarni boshqarishni to‘liq ko‘rsatadi.
---

## Node.js nima va qachon to‘g‘ri tanlov

**Vazifasi.** Node.js — V8 dvigateli ustida qurilgan JavaScript runtime: brauzerdan tashqarida JS’ni ishga tushiradi va unga fayl, tarmoq, jarayon, kriptografiya kabi tizim imkoniyatlarini beradi. Uning asosiy g‘oyasi — **bloklanmaydigan I/O**: bitta oqim minglab ulanishni ushlab turadi, chunki tarmoq yoki diskni kutish vaqtida boshqa so‘rovlar bilan ishlaydi.

**Qachon to‘g‘ri tanlov:**
- I/O ko‘p, hisob kam bo‘lgan servislar: REST/GraphQL API, BFF, real-time (WebSocket), proxy, fon vazifalari.
- Frontend jamoasi bilan bitta til va umumiy tiplar (Zod sxemalari, DTO’lar) kerak bo‘lganda.
- Tez iteratsiya: npm ekotizimi, TypeScript, NestJS kabi tuzilmali frameworklar.

**Qachon emas (yoki ehtiyotkorlik bilan):**
- Og‘ir CPU hisobi har so‘rovda: video kodlash, katta matritsa, ML inferens. Bunda worker thread, alohida servis (Go, Rust, Python) yoki navbat kerak.
- Qattiq real-time kafolatlari (millisekund aniqligidagi kechikish) kerak bo‘lgan tizimlar.

::: fig Node.js arxitekturasi: sizning kodingiz, V8, core modullar va libuv
<!--dg:node_arch-->
:::

## Arxitektura: V8, libuv va thread pool

Node.js uch qatlamdan iborat:

| Qatlam | Nima qiladi | Siz qachon his qilasiz |
|---|---|---|
| **V8** | JS’ni kompilyatsiya qiladi va bajaradi, xotirani boshqaradi (heap, garbage collector) | Xotira oqishi, `--max-old-space-size`, uzoq GC pauzalari |
| **Core modullar + bindings** | `node:fs`, `node:http`, `node:crypto` kabi JS API’lar va ularning C++ qismi | Har kuni — `import { readFile } from 'node:fs/promises'` |
| **libuv** | Event loop, taymerlar, OS asinxron I/O va thread pool | Server sekinlashganda: qaysi ish loop’ni to‘sayapti |

**Thread pool nima uchun kerak.** Operatsion tizimlar tarmoq soketlari uchun asinxron mexanizm beradi (Linux’da epoll, macOS’da kqueue, Windows’da IOCP), lekin ba’zi amallar uchun bermaydi: ko‘pchilik fayl amallari, `dns.lookup`, `crypto.pbkdf2`/`scrypt`, `zlib`. libuv bularni standart holatda **4 ta** fon oqimida bajaradi va natijani event loop’ga qaytaradi. Oqimlar sonini `UV_THREADPOOL_SIZE` muhit o‘zgaruvchisi bilan (jarayon boshlanishidan oldin) o‘zgartirish mumkin.

::: note Eslatma
“Node.js bitta oqimli” degani — **sizning JS kodingiz** bitta oqimda bajariladi. Node’ning o‘zi ichkarida bir nechta oqim ishlatadi (thread pool, GC, kompilyatsiya). Shuning uchun parol xeshlash kabi og‘ir amalning **asinxron** versiyasi serverni to‘smaydi, **sinxron** versiyasi esa to‘sadi.
:::

## Event loop: fazalar va navbatlar

Event loop — Node.js jarayonining yuragi: tayyor bo‘lgan hodisalarni oladi va ularning callback’larini bittadan bajaradi. Har aylanish bir necha **fazadan** o‘tadi:

::: fig Event loop fazalari; har callback’dan keyin nextTick va Promise navbatlari bo‘shatiladi
<!--dg:node_loop-->
:::

| Faza | Bu yerda bajariladi |
|---|---|
| **timers** | Muddati yetgan `setTimeout` va `setInterval` callback’lari |
| **pending callbacks** | Oldingi aylanishdan kechiktirilgan ayrim tizim xatolari (masalan, TCP `ECONNREFUSED`) |
| **poll** | Yangi I/O hodisalari (soketdan ma’lumot keldi, fayl o‘qildi). Ish bo‘lmasa, loop shu yerda kutadi |
| **check** | `setImmediate` callback’lari — poll’dan keyin darhol |
| **close callbacks** | `socket.on('close')` kabi yopilish hodisalari |

**Microtask’lar fazalar orasida emas, har callback’dan keyin bajariladi.** Avval `process.nextTick` navbati to‘liq bo‘shatiladi, keyin Promise microtask’lari (`then`, `await` davomi, `queueMicrotask`). Shu tufayli quyidagi tartib har doim bir xil:

```js
setTimeout(() => console.log('timeout'), 0)
setImmediate(() => console.log('immediate'))
Promise.resolve().then(() => console.log('promise'))
process.nextTick(() => console.log('nextTick'))
console.log('sync')
// sync → nextTick → promise → keyin timeout va immediate
```

`timeout` va `immediate` tartibi asosiy modulda **kafolatlanmagan**: loop boshlanganda 1 ms o‘tganmi-yo‘qmi — jarayon tezligiga bog‘liq. Lekin I/O callback ichida (`fs.readFile` callback’i, so‘rov handler’i) `setImmediate` **har doim** birinchi, chunki poll fazasidan keyin check fazasi keladi.

### Event loop’ni to‘sish — eng qimmat xato

Loop bitta. Agar callback 200 ms hisoblasa, shu 200 ms davomida **hech qaysi** boshqa so‘rovga javob berilmaydi, health check ham kutadi, load balancer servisni “o‘lik” deb hisoblashi mumkin.

| To‘sadi | O‘rniga |
|---|---|
| `fs.readFileSync`, `crypto.pbkdf2Sync`, `zlib.gzipSync` handler ichida | `node:fs/promises`, asinxron `crypto.scrypt`, stream bilan `zlib` |
| Katta massivni bitta sikl bilan qayta ishlash (100 000+ element) | Sahifalab olish, stream, yoki `worker_threads` |
| Katta JSON’ni `JSON.parse`/`stringify` qilish (o‘nlab MB) | Javobni cheklash, stream parser, pagination |
| Yomon regex (catastrophic backtracking, ReDoS) | Oddiyroq regex, kirish uzunligini cheklash, `re2` |
| Sinxron log yozish katta hajmda | Asinxron logger (`pino`) |

Loop sog‘ligini o‘lchash: `perf_hooks.monitorEventLoopDelay()` p99 kechikishni beradi; production’da APM yoki OpenTelemetry metrikalari bilan kuzatiladi (11-bob).

## API kartalari: vaqt va navbatlar

::: api process.nextTick(fn, ...args) ¦ Node.js
`fn` ni joriy amal tugashi bilan, **har qanday Promise microtask’idan oldin** bajarish uchun navbatga qo‘yadi.

**Qaytaradi:** `undefined`.

```js
function emitLater(emitter) {
  // listener’lar ulanib olishi uchun hodisani keyingi “tik”ga qoldiramiz
  process.nextTick(() => emitter.emit('ready'))
}
```

**Qachon:** kutubxona kodida — API’ni doim asinxron qilish (callback ba’zan sinxron, ba’zan asinxron chaqirilmasligi uchun) yoki konstruktor tugagach hodisa chiqarish. **Qachon emas:** oddiy ilova kodida — `queueMicrotask` yoki `await` yetarli va tushunarliroq.

**Tipik xato:** rekursiv `nextTick` — navbat hech qachon bo‘shamaydi va I/O umuman bajarilmaydi (loop “och” qoladi).
:::

::: api setImmediate(fn, ...args) ¦ Node.js
`fn` ni event loop’ning **check** fazasida — joriy poll fazasidan keyin — bajaradi.

**Qaytaradi:** `Immediate` obyekti; `clearImmediate(obj)` bilan bekor qilinadi.

```js
// og‘ir ishni bo‘laklab, orada I/O’ga yo‘l berish
function processChunks(items, i = 0) {
  const end = Math.min(i + 1000, items.length)
  for (; i < end; i++) handle(items[i])
  if (i < items.length) setImmediate(() => processChunks(items, i))
}
```

**Qachon:** uzun ishni bo‘laklarga bo‘lib, har bo‘lak orasida boshqa so‘rovlarga imkon berish; I/O’dan keyin “darhol, lekin hozir emas”. **Qachon emas:** vaqt bo‘yicha kechiktirish — `setTimeout`.

**Tipik xato:** `setImmediate` brauzerda yo‘q — umumiy (izomorf) kodda `setTimeout(fn, 0)` yoki `queueMicrotask`.
:::

::: api setTimeout(fn, ms) / timer.unref() ¦ Node.js
`ms` millisekunddan keyin (kamida) `fn` ni timers fazasida bajaradi. Node’da brauzerdan farqli ravishda raqam emas, **`Timeout` obyekti** qaytadi.

**Qaytaradi:** `Timeout` — `clearTimeout(t)`, `t.unref()`, `t.refresh()` metodlari bilan.

```js
const t = setInterval(flushMetrics, 10_000)
t.unref()   // faqat shu taymer qolgan bo‘lsa, jarayon tugashiga to‘sqinlik qilmasin
```

**Qachon:** kechiktirish, timeout, davriy ish. `unref()` — fon taymerlari (metrika, kesh tozalash) jarayonni “tirik” ushlab turmasligi uchun. **Qachon emas:** aniq vaqtli rejalashtirish — taymer *kamida* `ms` kutadi, loop band bo‘lsa kechikadi.

**Tipik xato:** testlarda yoki CLI’da yopilmagan `setInterval` jarayonni tugatmaydi — `clearInterval` yoki `unref()`.
:::

::: api import { setTimeout as sleep } from 'node:timers/promises' ¦ Node 16+
Taymerlarning Promise versiyalari: `sleep(ms, value, { signal })` berilgan vaqtdan keyin resolve bo‘ladi va `AbortSignal` bilan bekor qilinadi.

**Qaytaradi:** `Promise<value>`.

```js
import { setTimeout as sleep } from 'node:timers/promises'

for (let attempt = 1; attempt <= 3; attempt++) {
  try { return await callPartner() }
  catch { await sleep(200 * 2 ** attempt) }      // 400, 800, 1600 ms
}
```

**Qachon:** retry/backoff, testlarda kutish, `async` kod ichida pauza. **Qachon emas:** brauzer bilan umumiy kodda — u yerda o‘zingiz yozasiz: `new Promise(r => setTimeout(r, ms))`.

**Tipik xato:** `signal` uzatilmagan — so‘rov bekor qilinganda ham kutish davom etadi.
:::

::: api AbortSignal.timeout(ms) ¦ Node 17.3+
Berilgan vaqtdan keyin avtomatik bekor bo‘ladigan signal yaratadi. `fetch`, `timers/promises`, `fs/promises`, `stream.pipeline` va boshqa ko‘p API’lar `signal` qabul qiladi.

**Qaytaradi:** `AbortSignal`; muddati tugaganda `reason` — `TimeoutError` nomli `DOMException`.

```js
const res = await fetch('https://partner.uz/api/rates', { signal: AbortSignal.timeout(3000) })
// 3 soniyada javob bo‘lmasa: TimeoutError

const signal = AbortSignal.any([req.signal, AbortSignal.timeout(5000)])   // ikkalasidan biri
```

**Qachon:** har bir tashqi chaqiruvda — timeout’siz `fetch` backend’dagi eng keng tarqalgan “osilib qolish” sababi. **Qachon emas:** o‘zingizning uzoq ishlaydigan ichki vazifangiz uchun — u yerda aniq bekor qilish mantig‘i kerak.

**Tipik xato:** `AbortError` va `TimeoutError` ni bir xil ko‘rish: birinchisi — mijoz ketdi, ikkinchisi — hamkor sekin; log va metrikada farqlang.
:::

## Modullar: CommonJS va ES modules

Node.js’da ikki modul tizimi bor va ular hali birga yashaydi.

::: fig CommonJS va ES modullar; require(esm) ularni bog‘laydi
<!--dg:node_modules-->
:::

**Qaysi biri ishlatiladi** — fayl kengaytmasi va eng yaqin `package.json` dagi `"type"` maydoni hal qiladi:

| Fayl | Modul tizimi |
|---|---|
| `.mjs`, `.mts` | Har doim ESM |
| `.cjs`, `.cts` | Har doim CommonJS |
| `.js`, `.ts` | `"type": "module"` bo‘lsa ESM, aks holda CommonJS |

Yangi loyihalar uchun tavsiya — **ESM** (`"type": "module"`). NestJS 12 core paketlari ham ESM bo‘ldi; eski CommonJS ilovalar esa `require(esm)` orqali ishlashda davom etadi.

::: api import / export ¦ ESM
Standart JavaScript modullari. Import’lar statik tahlil qilinadi (tree-shaking, xatolar oldindan), yuklash asinxron, top-level `await` mumkin.

```js
// src/config.js
export const port = Number(process.env.PORT ?? 3000)
export default function loadConfig() { /* ... */ }

// src/server.js
import loadConfig, { port } from './config.js'     // kengaytma majburiy
import { readFile } from 'node:fs/promises'         // core modullar "node:" bilan
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
```

**Qachon:** har yangi loyihada. **Qachon emas:** faqat eski CommonJS’ga bog‘langan muhitda (ba’zi serverless runtime’lar, eski vositalar).

**Tipik xato:** `import './config'` — ESM’da kengaytmasiz yo‘l ishlamaydi (`ERR_MODULE_NOT_FOUND`); `'./config.js'` yozing. TypeScript’da ham `.js` (yoki type stripping bilan `.ts`) yoziladi.
:::

::: api require(id) / module.exports ¦ CommonJS
CommonJS modulni **sinxron** yuklaydi va uning `module.exports` qiymatini qaytaradi. Natija keshlanadi: ikkinchi `require` o‘sha obyektni beradi.

```js
const { join } = require('node:path')
const db = require('./db.cjs')
module.exports = { findTask }
```

**Qachon:** mavjud CJS loyihalarda, CJS bo‘lib qolgan konfiguratsiya fayllarida. **Qachon emas:** yangi kodda.

**Tipik xato:** ESM paketni `require` qilish — Node 22.12+ da ishlaydi, lekin paketda top-level `await` bo‘lsa `ERR_REQUIRE_ASYNC_MODULE`. Yechim: `await import('paket')`.
:::

::: api import.meta.dirname / import.meta.filename ¦ Node 20.11+
ESM’dagi joriy faylning papkasi va to‘liq yo‘li — CommonJS’dagi `__dirname` va `__filename` o‘rnini bosadi.

```js
import { join } from 'node:path'
const templates = join(import.meta.dirname, 'templates')   // fayl qayerdan chaqirilishidan qat’i nazar
```

**Qachon:** fayl yoniga joylashgan resurslar (shablon, migratsiya, fixture) yo‘lini topish. **Qachon emas:** foydalanuvchi bergan yo‘lni birlashtirish — bu path traversal xavfi (2-bob).

**Tipik xato:** `process.cwd()` ni ishlatish — u jarayon qayerdan ishga tushirilganini beradi, fayl qayerda turganini emas.
:::

::: api package.json: "type", "exports", "imports", "engines" ¦ Node.js
Paket qanday yuklanishini belgilaydigan maydonlar.

```json
{
  "type": "module",
  "engines": { "node": ">=24" },
  "imports": { "#db": "./src/db/index.js", "#config": "./src/config.js" },
  "exports": { ".": "./dist/index.js", "./testing": "./dist/testing.js" },
  "scripts": { "dev": "node --watch --env-file=.env src/main.ts", "start": "node dist/main.js" }
}
```

- **`imports`** — loyiha ichidagi qisqa yo‘llar (`import db from '#db'`); `#` bilan boshlanadi va Node’ning o‘zi tushunadi (TypeScript `paths` dan farqli).
- **`exports`** — paket tashqariga nimani ochishini cheklaydi: ro‘yxatda yo‘q fayllarni import qilib bo‘lmaydi.
- **`engines`** — qaysi Node versiyasi kerak; CI va `pnpm` ogohlantiradi.

**Tipik xato:** `"exports"` qo‘shib, ichki fayllarni ishlatayotgan mijozlarni sindirish — bu semver-major o‘zgarish.
:::

### TypeScript’ni bevosita ishga tushirish

Node.js 22.18+ va 23.6+ da **type stripping** standart holatda yoqilgan, 24.12 va 25.2 dan boshlab **barqaror**: `node src/main.ts` ishlaydi. Node tiplarni shunchaki bo‘sh joy bilan almashtiradi — tekshirmaydi va `tsconfig.json` ni o‘qimaydi.

| Ishlaydi | Ishlamaydi (xato) |
|---|---|
| Tip annotatsiyalari, `interface`, `type`, generic’lar, `satisfies`, `as` | `enum`, runtime kodli `namespace`, constructor’dagi parameter properties |
| `import type { Task } from './task.ts'` | Dekoratorlar (NestJS!) |
| Kengaytmali import: `'./db.ts'` | `tsconfig` `paths` taxalluslari; `.tsx` |

Shuning uchun: oddiy skriptlar, CLI va Express servislarida `node --watch src/main.ts` qulay; **NestJS dekoratorlarga tayanadi**, u yerda kompilyator (`tsc`, SWC) yoki `nest start` kerak. `tsconfig` da `"erasableSyntaxOnly": true` yoqilsa, TypeScript Node tushunmaydigan sintaksisni oldindan xato deb ko‘rsatadi.

## Jarayon: `process`, muhit va signallar

::: api process.env ¦ Node.js
Muhit o‘zgaruvchilari — **har doim satr** (yoki `undefined`). Konfiguratsiya (port, baza manzili, sirlar) shu orqali beriladi, kodga yozilmaydi.

```js
const port = Number(process.env.PORT ?? 3000)
const isProd = process.env.NODE_ENV === 'production'
const debug = process.env.DEBUG === 'true'      // 'false' satri ham truthy!
```

**Qachon:** har qanday muhitga bog‘liq sozlama (12-factor app tamoyili). **Qachon emas:** foydalanuvchi ma’lumotlari yoki tez-tez o‘zgaradigan sozlamalar — ular bazada.

**Tipik xato:** `if (process.env.FEATURE)` — `'false'` va `'0'` ham true bo‘ladi. Konfiguratsiyani ilova boshida **bir marta** o‘qib, tekshirib, tiplangan obyektga aylantiring (Zod bilan — 7-bob); kodning ichida `process.env` ga to‘g‘ridan-to‘g‘ri murojaat qilmang.
:::

::: api node --env-file=.env / process.loadEnvFile() ¦ Node 20.6+ / 20.12+
`.env` faylidagi `KEY=value` qatorlarini `process.env` ga yuklaydi — `dotenv` paketisiz.

```bash
node --env-file=.env --env-file-if-exists=.env.local src/main.ts
```

```js
import { loadEnvFile } from 'node:process'
loadEnvFile('.env.test')        // testlarda
```

**Qachon:** lokal ishlab chiqish va testlar. **Qachon emas:** production — u yerda sirlar platforma (Kubernetes secret, CI o‘zgaruvchilari, secret manager) orqali beriladi, fayl orqali emas.

**Tipik xato:** `.env` ni git’ga qo‘shib yuborish. `.gitignore` ga yozing, namunasini `.env.example` sifatida saqlang.
:::

::: api process.exitCode / process.exit(code) ¦ Node.js
Jarayon chiqish kodi: `0` — muvaffaqiyat, boshqasi — xato. `exitCode` ni o‘rnatish ishlar tugagach chiqishni ta’minlaydi; `exit()` esa **darhol** to‘xtatadi.

```js
try {
  await runMigrations()
} catch (e) {
  console.error(e)
  process.exitCode = 1          // log va boshqa asinxron ishlar tugaydi, keyin chiqadi
}
```

**Qachon:** CLI, migratsiya, cron skriptlari. **Qachon emas:** server ichida xato bo‘lganda `process.exit()` — yozilayotgan javoblar, loglar va bazaga yozuvlar uziladi.

**Tipik xato:** `process.exit(0)` dan keyin log chiqmay qolishi — `stdout` ba’zan asinxron yoziladi.
:::

::: api process.on('SIGTERM', handler) ¦ Node.js
Jarayonga tashqaridan kelgan signalni ushlaydi. Konteyner platformalari (Docker, Kubernetes) servisni to‘xtatishdan oldin `SIGTERM` yuboradi va bir muddat (odatda 30 s) kutadi.

```js
const server = app.listen(port)

async function shutdown(signal) {
  console.log(`${signal}: yangi so‘rovlar qabul qilinmaydi`)
  server.close()                          // yangi ulanishlarni to‘xtatadi, joriylarini kutadi
  await queue.close()                     // fon vazifalari
  await db.end()                          // baza ulanishlari
  process.exit(0)
}
process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)          // Ctrl+C
```

**Qachon:** har qanday server va worker — **graceful shutdown**. **Qachon emas:** `SIGKILL` ni ushlab bo‘lmaydi; u har doim darhol o‘ldiradi.

**Tipik xato:** shutdown’da cheklov vaqti yo‘q — bitta osilib qolgan ulanish tufayli jarayon hech qachon tugamaydi. Taymer qo‘ying: `setTimeout(() => process.exit(1), 10_000).unref()`. NestJS’da bu `app.enableShutdownHooks()` (5-bob).
:::

## Xatolarni boshqarish

Backend’da xatolar ikki turga bo‘linadi va har biriga boshqacha munosabat kerak:

| Tur | Misol | Nima qilish kerak |
|---|---|---|
| **Operatsion xato** — kutiladigan, tashqi sabab | Hamkor API 503, baza ulanishi uzildi, foydalanuvchi noto‘g‘ri ma’lumot yubordi, fayl yo‘q | Ushlab, mazmunli javob qaytarish (4xx/5xx), retry, log |
| **Dasturchi xatosi** — bug | `undefined.map`, noto‘g‘ri argument, buzilgan invariant | Log qilib, jarayonni toza qayta ishga tushirish; kodni tuzatish |

::: api try / catch bilan async xatolar ¦ ES2017
`await` qilingan Promise reject bo‘lsa, xato `catch` ga tushadi. `await` siz qoldirilgan Promise’ning xatosi **hech qayerga** tushmaydi.

```js
async function getTask(id) {
  try {
    return await repo.findById(id)       // "return await" — xato shu catch’ga tushadi
  } catch (e) {
    throw new Error(`Vazifani o‘qib bo‘lmadi: ${id}`, { cause: e })   // sabab saqlanadi
  }
}
```

**Qachon:** xatoni aniq qayta ishlay oladigan joyda (retry, standart qiymat, mazmunliroq xato). **Qachon emas:** har funksiyada “har ehtimolga” — xatoni yutib yuborish undan ham yomon.

**Tipik xato:** `catch (e) { console.log(e) }` va davom etish — mijoz `200` va noto‘g‘ri ma’lumot oladi. Yoki `return repo.findById(id)` ni `try` ichida `await` siz yozish — reject `catch` ga tushmaydi.
:::

::: api new Error(message, { cause }) ¦ ES2022
Yangi xato yaratib, asl xatoni `cause` maydonida saqlaydi — stack trace va kontekst yo‘qolmaydi.

```js
catch (e) {
  throw new PaymentError('To‘lovni yuborib bo‘lmadi', { cause: e })
}
// log: PaymentError: To‘lovni yuborib bo‘lmadi
//      [cause]: FetchError: connect ECONNREFUSED 10.0.0.5:443
```

**Qachon:** past darajadagi xatoni domen tilidagi xatoga o‘rashda. **Qachon emas:** mijozga qaytariladigan javobda — `cause` ichida ichki manzil, SQL yoki sir bo‘lishi mumkin (10-bob).
:::

::: api process.on('unhandledRejection') / 'uncaughtException' ¦ Node.js
Hech kim ushlamagan xatolar uchun oxirgi chegara. Node 15+ da ushlanmagan Promise rad etilishi standart holatda **jarayonni yiqitadi** (`--unhandled-rejections=throw`).

```js
process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Ushlanmagan Promise xatosi')
  process.exitCode = 1
  shutdown('unhandledRejection')          // toza to‘xtash, keyin orkestrator qayta ishga tushiradi
})
```

**Qachon:** log yozish va toza to‘xtash uchun. **Qachon emas:** xatoni “yutib” serverni ishlashda davom ettirish uchun — `uncaughtException` dan keyin jarayon holati noaniq (yarim yozilgan ma’lumot, ochiq resurslar).

**Tipik xato:** `async` handler’ni `await` siz chaqirish (`items.forEach(async i => save(i))`) — xatolar `unhandledRejection` ga ketadi va jarayon kutilmaganda yiqiladi. `for...of` + `await` yoki `Promise.all`.
:::

## CPU-og‘ir ish: worker threads

Asosiy oqimni to‘smasdan og‘ir hisob qilish uchun `node:worker_threads`: har worker o‘z V8 instansiyasi va event loop’iga ega, asosiy oqim bilan xabar almashadi.

```js
// main.js
import { Worker } from 'node:worker_threads'
export function resizeInWorker(file) {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./resize.worker.js', import.meta.url), { workerData: { file } })
    w.once('message', resolve)
    w.once('error', reject)
  })
}

// resize.worker.js
import { parentPort, workerData } from 'node:worker_threads'
parentPort.postMessage(await resize(workerData.file))
```

| Usul | Nima uchun | Qachon |
|---|---|---|
| `worker_threads` | Bir jarayon ichida parallel CPU ish | Rasm/PDF ishlash, katta hisob; amalda **pool** bilan (`piscina`) |
| `child_process` | Boshqa dastur yoki skriptni ishga tushirish | `ffmpeg`, `git`; foydalanuvchi kiritmasi bilan **juda ehtiyotkor** |
| `cluster` / bir nechta konteyner | Bir xil serverning bir nechta nusxasi | Ko‘p yadroli mashinada; amalda orkestrator (Docker, Kubernetes) bilan |
| Navbat (BullMQ, 3-tom) | Og‘ir ishni so‘rovdan ajratish | Natija darhol kerak bo‘lmaganda — eng ko‘p uchraydigan to‘g‘ri yechim |

::: rare
- **`node:cluster`** — bitta portni bir nechta jarayon o‘rtasida bo‘lish; konteyner davrida kam ishlatiladi. [Hujjat](https://nodejs.org/api/cluster.html)
- **`node:async_hooks` / `AsyncLocalStorage`** — so‘rov kontekstini (request id, tenant) asinxron chaqiruvlar bo‘ylab tashish; 9-bobda multi-tenancy uchun ko‘ramiz. [Hujjat](https://nodejs.org/api/async_context.html)
- **`node:vm`** — kodni alohida kontekstda bajarish; **xavfsizlik chegarasi emas**. [Hujjat](https://nodejs.org/api/vm.html)
- **Permission model** (`--permission`, `--allow-fs-read`) — jarayonga fayl/tarmoq ruxsatlarini cheklash. [Hujjat](https://nodejs.org/api/permissions.html)
- **Single executable applications** — ilovani bitta bajariladigan faylga yig‘ish. [Hujjat](https://nodejs.org/api/single-executable-applications.html)
- **`node --run <script>`** — `package.json` skriptlarini npm’siz tez ishga tushirish. [Hujjat](https://nodejs.org/api/cli.html#--run)
:::

## Versiyalar va relizlar

Node.js juft raqamli versiyalarni **LTS** (uzoq qo‘llab-quvvatlanadigan) qiladi; production’da faqat LTS ishlatiladi.

| Versiya | Holat (2026-dekabr) | Izoh |
|---|---|---|
| **26** (Lithium) | LTS (2026-oktabrdan) | Temporal standart holatda; V8 14.6; yangi loyihalar uchun |
| **24** (Krypton) | LTS | Ko‘p production tizimlar; 2028-aprelgacha |
| **22** (Jod) | LTS (maintenance) | 2027-aprelda tugaydi — yangilashni rejalashtiring |
| **20** | Tugagan (EOL) | Xavfsizlik yamoqlari yo‘q |

**Reliz jadvali o‘zgarmoqda:** 27-versiyadan boshlab yiliga **bitta** major reliz (aprelda), har biri LTS bo‘ladi; oktabrdan martgacha alpha kanali. Versiya raqami yilga mos keladi: 27 — 2027.

## Muqobillar

| Runtime | Kuchli tomoni | Qachon tanlanadi |
|---|---|---|
| **Node.js** | Eng katta ekotizim, barqarorlik, NestJS/Express, hosting hamma joyda | Standart tanlov — bu tom shunga qurilgan |
| **Bun** | Tez ishga tushish, ichida bundler, test runner, paket menejer | Skriptlar, tez prototip; production’da moslikni tekshirib |
| **Deno** | Xavfsizlik ruxsatlari standart, TypeScript va web API’lar ichida | Edge funksiyalar, kichik servislar, Deno Deploy |
| **Go / Rust / Java** | CPU unumdorligi, qat’iy tiplar, kam xotira | Og‘ir hisob, yuqori yuklama, katta jamoa standartlari |

## Tipik xatolar

1. **Handler ichida sinxron API** (`readFileSync`, `pbkdf2Sync`) — bitta so‘rov hammasini to‘sadi.
2. **`await` siz Promise** (`forEach(async …)`) — xatolar `unhandledRejection` ga ketadi, tartib buziladi.
3. **Timeout’siz tashqi chaqiruv** — hamkor osilib qolsa, sizning servisingiz ham osiladi.
4. **`process.env` ni kod bo‘ylab tarqatish** — tekshirilmagan, satr bo‘lgan sozlamalar. Bitta tiplangan `config`.
5. **Graceful shutdown yo‘q** — deploy paytida so‘rovlar uziladi, bazaga yarim yozuvlar tushadi.
6. **`uncaughtException` dan keyin ishlashda davom etish** — holat noaniq; log qilib qayta ishga tushirish kerak.
7. **ESM’da `__dirname`** yoki kengaytmasiz import — `import.meta.dirname` va `'./file.js'`.
8. **Production’da LTS bo‘lmagan versiya** yoki EOL versiya (Node 20).

## Xavfsizlik

- **Event loop’ni to‘sish — DoS vektori.** ReDoS (yomon regex), juda katta JSON tanasi, cheklanmagan sikl — bitta so‘rov bilan servisni to‘xtatish mumkin. So‘rov hajmini cheklang (`express.json({ limit: '100kb' })`), regex’larni sinang.
- **Sirlar.** Kodda va git’da emas; muhit o‘zgaruvchilari yoki secret manager. Loglarda `process.env` ni to‘liq chiqarmang.
- **`child_process` va `eval`.** Foydalanuvchi kiritmasini `exec` ga uzatish — buyruq injeksiyasi. `execFile`/`spawn` argumentlar massivi bilan, shell’siz.
- **Ushlanmagan xatolar** stack trace’ni mijozga chiqarib yubormasin — global xato handler (4, 6-boblar).
- **Supply chain.** 1-tomning 9-bobidagi qoidalar backend’da ham amal qiladi: lockfile, `minimumReleaseAge`, install skriptlarini o‘chirish. Backend paketi buzilsa — serverdagi barcha sirlar xavf ostida.
- **Yangilanish.** Node.js xavfsizlik relizlari muntazam chiqadi; LTS ichida minor/patch yangilanishlarni kechiktirmang.

::: new Node.js 2025–2026
- **Node.js 26** (2026-may, LTS — 2026-oktabr): `Temporal` standart holatda, V8 14.6 (`Map.prototype.getOrInsert`, `Iterator.concat`), Undici 8; `--experimental-transform-types` olib tashlandi.
- **TypeScript type stripping barqaror** (24.12 / 25.2): `node main.ts` flagsiz va ogohlantirishsiz.
- **`require(esm)` barqaror** (25.4); 22.12+ va 20.19+ da flagsiz ishlaydi.
- **Yangi reliz jadvali** — 27-versiyadan yiliga bitta major, hammasi LTS, alpha kanali.
- **Node.js 20 EOL** (2026-aprel).
:::

## Mashqlar

:::: ex oson | Tartibni ayting
Node.js’da konsolga qanday tartibda chiqadi?

```js
setTimeout(() => console.log('A'), 0)
Promise.resolve().then(() => console.log('B'))
process.nextTick(() => console.log('C'))
console.log('D')
```
::: ans
`D C B A`. Avval sinxron kod (`D`), keyin `process.nextTick` navbati (`C`), keyin Promise microtask’lari (`B`), oxirida timers fazasi (`A`).
:::
::::

:::: ex o‘rta | I/O ichida setImmediate
Fayl o‘qilgandan keyin qaysi biri birinchi chiqadi va nega? Asosiy modulda (fayl o‘qimasdan) xuddi shu ikki qator bo‘lsa-chi?

```js
import { readFile } from 'node:fs'
readFile(import.meta.filename, () => {
  setTimeout(() => console.log('timeout'), 0)
  setImmediate(() => console.log('immediate'))
})
```
::: ans
I/O callback’i poll fazasida bajariladi; undan keyin check fazasi keladi, shuning uchun **har doim** `immediate`, keyin `timeout`. Asosiy modulda tartib kafolatlanmagan: loop boshlanguncha 1 ms o‘tgan bo‘lsa — `timeout` birinchi, aks holda — `immediate`.
:::
::::

:::: ex o‘rta | Nega server muzladi
`/api/report` endpoint’i 50 000 ta vazifadan hisobot tuzadi (sinxron sikl, ~400 ms). Shu so‘rov ishlayotganda boshqa foydalanuvchilarning oddiy `GET /api/tasks/1` so‘rovlari ham 400 ms kutmoqda. Sababini tushuntiring va uchta yechim taklif qiling.
::: ans
JS bitta oqimda: sikl tugamaguncha event loop boshqa callback’ni olmaydi. Yechimlar: 1) hisobotni fon vazifasiga (navbat) chiqarib, natijani keyin berish (`202 Accepted` + status endpoint); 2) `worker_threads` pool’ida hisoblash; 3) ishni bo‘laklarga bo‘lib, orasida `setImmediate` bilan loop’ga yo‘l berish; qo‘shimcha — baza darajasida agregatsiya (3-tom) va natijani keshlash.
:::
::::

:::: ex oson | Thread pool’ga tushadimi
Quyidagilardan qaysilari libuv thread pool’ida bajariladi: 1) `fetch` bilan HTTP so‘rov; 2) `fs.promises.readFile`; 3) `crypto.scrypt`; 4) `dns.lookup`; 5) `setTimeout`; 6) TCP serverga kelgan ulanish.
::: ans
2, 3, 4 — thread pool’da. 1 va 6 — OS asinxron tarmoq I/O’si (epoll/kqueue/IOCP), 5 — event loop’ning timers fazasi. Shuning uchun bir vaqtda ko‘p `scrypt` (parol xeshlash) va fayl amallari 4 ta oqimni band qilib, bir-birini kutishi mumkin.
:::
::::

:::: ex o‘rta | Konfiguratsiyani tekshiring
`process.env` dan konfiguratsiya obyektini yasaydigan `loadConfig(env)` funksiyasini yozing: `PORT` (son, standart 3000), `NODE_ENV` (`development` / `test` / `production`, standart `development`), `DATABASE_URL` (majburiy), `CORS_ORIGINS` (vergul bilan ajratilgan ro‘yxat). Noto‘g‘ri qiymatda aniq xato tashlansin.
::: ans
```js
const ENVS = ['development', 'test', 'production']
export function loadConfig(env) {
  const errors = []
  const port = env.PORT === undefined ? 3000 : Number(env.PORT)
  if (!Number.isInteger(port) || port < 1 || port > 65535) errors.push('PORT: 1–65535 oralig‘idagi butun son')
  const nodeEnv = env.NODE_ENV ?? 'development'
  if (!ENVS.includes(nodeEnv)) errors.push(`NODE_ENV: ${ENVS.join(' | ')}`)
  if (!env.DATABASE_URL) errors.push('DATABASE_URL majburiy')
  if (errors.length) throw new Error('Konfiguratsiya xato:\n- ' + errors.join('\n- '))
  const corsOrigins = (env.CORS_ORIGINS ?? '').split(',').map(s => s.trim()).filter(Boolean)
  return Object.freeze({ port, nodeEnv, databaseUrl: env.DATABASE_URL, corsOrigins })
}
```
Hamma xatolarni birdan yig‘ish — deploy’da bir urinishda tuzatiladi. Ilova boshida bir marta chaqiriladi; amalda Zod sxemasi bilan (7-bob).
:::
::::

:::: ex o‘rta | Timeout bilan chaqiruv
`withTimeout(promiseFactory, ms)` yozing: `promiseFactory(signal)` ni chaqiradi va `ms` ichida tugamasa `TimeoutError` nomli xato bilan reject qiladi, bunda `signal` ham bekor qilinsin (so‘rov haqiqatan to‘xtasin).
::: ans
```js
export async function withTimeout(factory, ms) {
  const signal = AbortSignal.timeout(ms)
  try {
    return await factory(signal)
  } catch (e) {
    if (signal.aborted) {
      const err = new Error(`${ms} ms ichida javob bo‘lmadi`, { cause: e })
      err.name = 'TimeoutError'
      throw err
    }
    throw e
  }
}
// await withTimeout(signal => fetch(url, { signal }), 3000)
```
Factory’ga `signal` uzatilgani muhim: faqat `Promise.race` qilinsa, so‘rov fonda davom etadi va resurs sarflaydi.
:::
::::

:::: ex oson | Ushlanmagan rad etish
Node.js 26’da quyidagi kod nima bilan tugaydi? Qanday tuzatiladi?

```js
const ids = ['t1', 't2', 'bad']
ids.forEach(async id => { await saveTask(id) })   // 'bad' da reject
console.log('tayyor')
```
::: ans
`tayyor` chiqadi, keyin `'bad'` uchun rad etish hech qayerda ushlanmaydi → `unhandledRejection` → jarayon yiqiladi (Node 15+ standart). `forEach` Promise’larni kutmaydi. Tuzatish: `for (const id of ids) await saveTask(id)` (ketma-ket) yoki `await Promise.all(ids.map(saveTask))` (parallel), xatoni `try/catch` bilan ushlash.
:::
::::

:::: ex o‘rta | ESM’ga ko‘chirish
Eski CommonJS faylni ESM’ga o‘tkazing va nima o‘zgarishini izohlang:

```js
const path = require('path')
const { loadUsers } = require('./users')
const tpl = path.join(__dirname, 'templates', 'mail.html')
module.exports = { sendWelcome }
```
::: ans
```js
import { join } from 'node:path'
import { loadUsers } from './users.js'
const tpl = join(import.meta.dirname, 'templates', 'mail.html')
export { sendWelcome }
```
`package.json` ga `"type": "module"`; core modullar `node:` prefiksi bilan; nisbiy import’da kengaytma majburiy; `__dirname` o‘rniga `import.meta.dirname`; `module.exports` o‘rniga `export`. `./users` hali CJS bo‘lsa, ESM uni `import` qila oladi (default yoki nomli eksport sifatida, Node statik tahlil qila olsa).
:::
::::

:::: ex o‘rta | Graceful shutdown
Kubernetes pod’ni to‘xtatayotganda `SIGTERM` yuboradi va 30 soniya kutadi. Server HTTP so‘rovlarga javob beradi, BullMQ worker’i bor va Postgres pool’i ochiq. Shutdown funksiyasining qadamlarini to‘g‘ri tartibda yozing va har biri nega kerakligini ayting.
::: ans
1) Health/readiness endpoint’ni “tayyor emas” holatiga o‘tkazish — load balancer yangi so‘rov yubormasin. 2) `server.close()` — yangi ulanishlarni to‘xtatish, joriy so‘rovlarni yakunlash. 3) Worker’ni yopish — joriy vazifa tugasin, yangisini olmasin. 4) Baza pool’ini yopish — oxirgi yozuvlar tugagandan keyin. 5) Loglarni flush qilish, `process.exit(0)`. Hammasiga umumiy cheklov (masalan, 25 s) — undan keyin `process.exit(1)`. Tartib teskari bo‘lsa (avval baza), joriy so‘rovlar xato bilan tugaydi.
:::
::::

:::: ex qiyin | Bo‘laklab ishlash
`processInChunks(items, handle, chunkSize = 500)` funksiyasini yozing: elementlarni bo‘laklab qayta ishlasin va har bo‘lakdan keyin event loop’ga yo‘l bersin (boshqa callback’lar bajarilishi uchun). Natija — Promise, barcha elementlar tugaganda resolve bo‘lsin; `handle` xato tashlasa, Promise reject bo‘lsin.
::: ans
```js
const yieldToLoop = () => new Promise(r => setImmediate(r))
export async function processInChunks(items, handle, chunkSize = 500) {
  for (let i = 0; i < items.length; i += chunkSize) {
    const end = Math.min(i + chunkSize, items.length)
    for (let j = i; j < end; j++) handle(items[j], j)
    if (end < items.length) await yieldToLoop()
  }
}
```
`setImmediate` check fazasida bajariladi — orada poll fazasi (I/O) o‘tadi. `queueMicrotask` yoki `Promise.resolve()` bu yerda **ishlamaydi**: microtask’lar fazalar orasida emas, darhol bajariladi va loop’ga yo‘l bermaydi.
:::
::::

:::: ex qiyin | Thread pool to‘lib qoldi
Login endpoint’i parolni `crypto.scrypt` bilan tekshiradi (har biri ~80 ms). Yuklama testida 100 parallel login’da javob vaqti 2 soniyagacha o‘sdi, CPU esa 40% band. Nima bo‘lyapti va qanday yechimlar bor?
::: ans
`scrypt` thread pool’da ishlaydi, standart pool — 4 ta oqim. 100 so‘rov navbatda turadi: 100 / 4 × 80 ms ≈ 2 s. Shu pool’ni fayl amallari va `dns.lookup` ham ishlatadi, shuning uchun ular ham sekinlashadi. Yechimlar: `UV_THREADPOOL_SIZE` ni yadrolar soniga yaqin oshirish (jarayon boshida); servisni bir nechta nusxada (konteyner) yurgizish; login’ga rate limit (brute force himoyasi ham — 8, 10-boblar); xesh parametrlarini xavfsizlik va tezlik o‘rtasida muvozanatlash (OWASP tavsiyalari doirasida).
:::
::::

::: q
1. Node.js’da “bitta oqim” iborasi aniq nimani anglatadi va nimani anglatmaydi?
2. Event loop fazalarini sanab bering. `process.nextTick` va Promise microtask’lari qachon bajariladi?
3. Qaysi amallar libuv thread pool’ida, qaysilari OS asinxron I/O’sida bajariladi?
4. Event loop’ni to‘sadigan beshta tipik kod va ularning muqobillari.
5. CommonJS va ESM farqlari; `require(esm)` qanday cheklovga ega?
6. Type stripping nima va NestJS loyihasida nega yetarli emas?
7. Operatsion xato va dasturchi xatosining farqi; har biriga qanday munosabat kerak?
8. Graceful shutdown qadamlari va ularning tartibi.
:::

::: src
- [Node.js: The Node.js Event Loop](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick)
- [Node.js: Don’t Block the Event Loop (or the Worker Pool)](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop)
- [libuv: Design overview](https://docs.libuv.org/en/v1.x/design.html)
- [Node.js: Modules — ECMAScript modules](https://nodejs.org/api/esm.html)
- [Node.js: Modules — CommonJS (require(esm))](https://nodejs.org/api/modules.html#loading-ecmascript-modules-using-require)
- [Node.js: Modules — TypeScript](https://nodejs.org/api/typescript.html)
- [Node.js: Process](https://nodejs.org/api/process.html)
- [Node.js: Worker threads](https://nodejs.org/api/worker_threads.html)
- [Node.js 26.0.0 release notes](https://nodejs.org/en/blog/release/v26.0.0)
- [Node.js: Evolving the Node.js release schedule](https://nodejs.org/en/blog/announcements/evolving-the-nodejs-release-schedule)
- [Node.js: Releases](https://nodejs.org/en/about/previous-releases)
- [The Twelve-Factor App: Config](https://12factor.net/config)
:::
