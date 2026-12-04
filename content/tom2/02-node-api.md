---
num: 2
title: Node.js API’lari: fayllar, stream’lar, hodisalar va HTTP
short: Node.js API’lari
en: The standard library a backend actually uses
zone: blue
zonename: Poydevor
roadmap: 4-hafta
time: 8–10 soat
versions: Node.js 26 LTS · node:fs/promises · node:stream/promises · Undici 8
lead: Framework qanchalik qulay bo‘lmasin, uning ostida Node’ning standart modullari ishlaydi: so‘rov tanasi — stream, javob — stream, fayl yuklash — stream, webhook imzosi — `crypto`, ichki hodisalar — `EventEmitter`. Bu bob backend’da muntazam ishlatiladigan modullarni to‘liq ko‘rsatadi va xotirani tejash, path traversal va imzo tekshiruvi kabi amaliy masalalarni hal qiladi.
---

## Qaysi modul nimaga kerak

| Modul | Backend’dagi vazifasi | Qanchalik tez-tez |
|---|---|---|
| `node:fs/promises` | Fayl o‘qish/yozish, papkalar, yuklangan fayllar | Har loyihada |
| `node:path` | Yo‘llarni xavfsiz birlashtirish | Har loyihada |
| `node:stream`, `node:stream/promises` | Katta ma’lumotni bo‘laklab uzatish, eksport, yuklash | Har loyihada (ko‘pincha framework ichida) |
| `node:events` | Hodisalar, ichki pub/sub, stream’lar asosi | Tez-tez |
| `node:crypto` | UUID, tasodifiy token, xesh, HMAC imzo | Har loyihada |
| `node:http` | Server asosi — frameworklar shu ustida | Bilish kerak, kam yoziladi |
| Global `fetch` | Tashqi API’larga so‘rov (Undici) | Har loyihada |
| `node:buffer` | Ikkilik ma’lumot, base64, kodlashlar | Tez-tez |

## Fayl tizimi: `node:fs/promises`

Fayl API’sining uch shakli bor: callback (`fs.readFile(p, cb)`), sinxron (`fs.readFileSync`) va Promise (`fs/promises`). Server kodida **Promise** shakli ishlatiladi; sinxron shakl faqat ilova ishga tushayotganda (konfiguratsiya o‘qish) yoki CLI skriptlarda.

::: api readFile(path, encoding) ¦ node:fs/promises
Faylni to‘liq o‘qiydi. `encoding` berilsa satr, berilmasa `Buffer` qaytaradi.

**Qaytaradi:** `Promise<string | Buffer>`.

```js
import { readFile } from 'node:fs/promises'
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
const logo = await readFile('assets/logo.png')        // Buffer
```

**Qachon:** kichik fayllar: konfiguratsiya, shablon, JSON fixture. **Qachon emas:** katta yoki hajmi oldindan noma’lum fayllar (yuklangan video, log arxivi) — butun fayl xotiraga tushadi; stream ishlating.

**Tipik xato:** xatoni tekshirmaslik. Fayl yo‘q bo‘lsa `err.code === 'ENOENT'`, ruxsat yo‘q bo‘lsa `'EACCES'` — operatsion xato, 404 yoki 500 ga aylantirish kerak.
:::

::: api writeFile(path, data, options) ¦ node:fs/promises
Faylga yozadi; fayl bo‘lsa — ustidan yozadi (standart `flag: 'w'`). `flag: 'wx'` — fayl mavjud bo‘lsa xato beradi, `flag: 'a'` — oxiriga qo‘shadi.

**Qaytaradi:** `Promise<void>`.

```js
import { writeFile, rename } from 'node:fs/promises'
// atomik yozish: avval vaqtinchalik faylga, keyin nomini o‘zgartirish
await writeFile(`${file}.tmp`, JSON.stringify(data))
await rename(`${file}.tmp`, file)
```

**Qachon:** kichik natijalar, eksport, kesh. **Qachon emas:** bir nechta jarayon bitta faylga yozadigan holat (lock yo‘q) — baza yoki navbat.

**Tipik xato:** muhim faylni to‘g‘ridan-to‘g‘ri ustidan yozish — jarayon o‘rtada yiqilsa, yarim fayl qoladi. Vaqtinchalik fayl + `rename` atomik.
:::

::: api mkdir(path, { recursive: true }) / rm(path, { recursive, force }) ¦ node:fs/promises
`mkdir` papka yaratadi; `recursive: true` bilan oraliq papkalarni ham yaratadi va papka mavjud bo‘lsa xato bermaydi. `rm` fayl yoki papkani o‘chiradi; `force: true` — yo‘q bo‘lsa ham xato bermaydi.

```js
await mkdir(join(uploadsDir, orgId), { recursive: true })
await rm(tmpDir, { recursive: true, force: true })
```

**Qachon:** yuklash papkalari, vaqtinchalik fayllar, test tozalash. **Tipik xato:** `rm` ga foydalanuvchi kiritmasidan yig‘ilgan yo‘lni berish — butun papkani o‘chirib yuborish mumkin; avval yo‘lni tekshiring (pastdagi `safeResolve`).
:::

::: api readdir(path, { withFileTypes: true }) / stat(path) ¦ node:fs/promises
`readdir` papka ichidagi nomlarni, `withFileTypes` bilan `Dirent` obyektlarini (`isFile()`, `isDirectory()`) qaytaradi. `stat` hajm, vaqtlar va turini beradi.

```js
const entries = await readdir(dir, { withFileTypes: true })
const files = entries.filter(e => e.isFile()).map(e => e.name)
const { size, mtime } = await stat(join(dir, files[0]))
```

**Qachon:** fayl ro‘yxati, hajmni tekshirish, `Last-Modified` header. **Tipik xato:** `exists` tekshirib, keyin ochish (race condition): orada fayl o‘chirilishi mumkin. To‘g‘ridan-to‘g‘ri ochib, `ENOENT` ni ushlang.
:::

::: api createReadStream / createWriteStream ¦ node:fs
Faylni bo‘laklab o‘qiydigan va yozadigan stream’lar. Katta fayllar uchun asosiy usul (pastdagi stream bo‘limi).

```js
import { createReadStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
await pipeline(createReadStream('export.csv'), res)    // 2 GB fayl ham bir necha MB xotira bilan
```
:::

## Yo‘llar: `node:path` va path traversal

::: api path.join(...parts) / path.resolve(...parts) ¦ node:path
`join` qismlarni joriy OS ajratgichi bilan birlashtiradi va `..`, `.` larni normallashtiradi. `resolve` o‘ngdan chapga qarab **absolyut** yo‘l quradi (oxirida `process.cwd()` qo‘shiladi).

```js
join('uploads', 'org1', '../org2/a.pdf')    // 'uploads/org2/a.pdf'
resolve('/srv/app', 'uploads', 'a.pdf')     // '/srv/app/uploads/a.pdf'
resolve('/srv/app', '/etc/passwd')          // '/etc/passwd'  ← absolyut qism hammasini almashtiradi
```

**Qachon:** har qanday yo‘l yig‘ishda — satr bilan `+ '/' +` qilmang. **Tipik xato:** foydalanuvchi bergan nomni `join` qilib, natijani tekshirmaslik — `../../etc/passwd` bilan papkadan chiqib ketish (**path traversal**).
:::

::: api path.basename / extname / dirname ¦ node:path
Yo‘lning oxirgi qismi, kengaytmasi va papkasi.

```js
basename('/u/org1/report.final.pdf')        // 'report.final.pdf'
extname('report.final.pdf')                 // '.pdf'
dirname('/u/org1/report.pdf')               // '/u/org1'
```

**Qachon:** yuklangan fayl nomini tozalash, kengaytma bo‘yicha qaror. **Tipik xato:** fayl turini faqat kengaytma bo‘yicha aniqlash — `virus.exe` ni `photo.png` deb nomlash mumkin; tarkibni ham tekshiring (magic bytes) va fayl nomini o‘zingiz yarating (UUID).
:::

Path traversal’dan himoyaning ishonchli usuli — yo‘lni **resolve qilib, asosiy papka ichida qolganini tekshirish**:

```js
import { resolve, sep } from 'node:path'
const BASE = resolve('/srv/app/uploads')
export function safeResolve(userPath) {
  const full = resolve(BASE, userPath)
  if (full !== BASE && !full.startsWith(BASE + sep)) throw new Error('Ruxsat etilmagan yo‘l')
  return full
}
```

`startsWith(BASE)` yetarli emas: `/srv/app/uploads-old/secret` ham `/srv/app/uploads` bilan boshlanadi — shuning uchun oxiriga ajratgich (`sep`) qo‘shiladi.

## Buffer: ikkilik ma’lumot

`Buffer` — baytlar massivi (`Uint8Array` ning vorisi). Fayl, tarmoq va kriptografiya API’lari ko‘pincha `Buffer` qaytaradi.

::: api Buffer.from(value, encoding) / buf.toString(encoding) ¦ node:buffer
Satr, massiv yoki `ArrayBuffer` dan buffer yaratadi; `toString` teskari aylantiradi. Kodlashlar: `utf8` (standart), `base64`, `base64url`, `hex`, `latin1`.

```js
Buffer.from('Salom, dunyo').toString('base64')        // 'U2Fsb20sIGR1bnlv'
Buffer.from('U2Fsb20sIGR1bnlv', 'base64').toString()  // 'Salom, dunyo'
Buffer.from(JSON.stringify({ id: 't42' })).toString('base64url')   // URL-xavfsiz, = belgisiz
```

**Qachon:** base64 kodlash (JWT qismlari, cursor, ma’lumotni URL’da tashish), ikkilik protokollar. **Qachon emas:** brauzer bilan umumiy kodda — u yerda `TextEncoder`, `btoa`/`atob` yoki `Uint8Array.fromBase64` (ES2026).

**Tipik xato:** `Buffer.byteLength` va `string.length` ni chalkashtirish: `'o‘'` — 2 belgi, lekin UTF-8’da 4 bayt. `Content-Length` header’i baytlarda hisoblanadi.
:::

::: api Buffer.concat(list) / buf.subarray(start, end) ¦ node:buffer
`concat` bir nechta buffer’ni bittaga yig‘adi; `subarray` nusxa olmasdan qismini ko‘rsatadi (bir xil xotira).

```js
const chunks = []
for await (const chunk of req) chunks.push(chunk)     // so‘rov tanasini qo‘lda yig‘ish
const body = Buffer.concat(chunks).toString('utf8')
```

**Tipik xato:** chegarasiz yig‘ish — hujumchi 2 GB tana yuborsa, xotira tugaydi. Yig‘ayotganda umumiy hajmni hisoblab, chegaradan oshsa `413` qaytaring (frameworklar buni `limit` bilan qiladi).
:::

## Stream’lar

Stream — ma’lumotni bo‘laklab (chunk) qayta ishlash. Node’da HTTP so‘rov tanasi, javob, fayllar, siqish, kriptografiya — hammasi stream. To‘rt turi bor: **Readable** (o‘qiladi), **Writable** (yoziladi), **Duplex** (ikkalasi, masalan TCP soket) va **Transform** (o‘zgartirib o‘tkazadi, masalan gzip).

::: fig Stream pipeline: ma’lumot o‘ngga, backpressure signali chapga
<!--dg:stream_pipe-->
:::

**Backpressure.** Yozuvchi (masalan, sekin mijoz) o‘quvchidan sekin bo‘lsa, ma’lumot xotirada to‘planib qoladi. `writable.write()` `false` qaytarsa — “bufer to‘ldi, kutib tur” degani; o‘quvchi `'drain'` hodisasigacha to‘xtashi kerak. `pipeline()` buni avtomatik qiladi — shuning uchun stream’larni qo‘lda ulamang.

::: api pipeline(source, ...transforms, destination) ¦ node:stream/promises
Stream’larni ulaydi, backpressure’ni boshqaradi va **istalgan bosqichda xato bo‘lsa hammasini yopadi**. Hammasi tugaganda resolve bo‘ladi.

**Qaytaradi:** `Promise<void>`.

```js
import { pipeline } from 'node:stream/promises'
import { createReadStream, createWriteStream } from 'node:fs'
import { createGzip } from 'node:zlib'

await pipeline(createReadStream('logs/app.log'), createGzip(), createWriteStream('logs/app.log.gz'))

// HTTP javobiga fayl uzatish; mijoz ulanishni uzsa — fayl ham yopiladi
app.get('/api/exports/:id', async (req, res) => {
  res.type('text/csv')
  await pipeline(createReadStream(exportPath(req.params.id)), res, { signal: req.signal })
})
```

**Qachon:** har qanday stream ulanishida. **Qachon emas:** butun ma’lumot baribir xotirada kerak bo‘lsa (kichik JSON) — oddiy `readFile`.

**Tipik xato:** `a.pipe(b)` — xatoda manba yopilmaydi, fayl deskriptorlari oqadi va xato hech qayerga tushmaydi. `pipeline` ishlating.
:::

::: api Readable.from(iterable) / for await (const chunk of readable) ¦ node:stream
`Readable.from` massiv, generator yoki async generator’dan stream yaratadi. Har qanday Readable’ni `for await` bilan o‘qish mumkin — eng sodda iste’mol usuli.

```js
import { Readable } from 'node:stream'

async function* rowsAsCsv(cursor) {
  yield 'id,title,status\n'
  for await (const t of cursor) yield `${t.id},${csvEscape(t.title)},${t.status}\n`
}
await pipeline(Readable.from(rowsAsCsv(repo.streamAll())), res)   // millionlab qator, oz xotira
```

**Qachon:** generator’dan eksport, bazadan kursor bilan o‘qib uzatish, testlarda soxta stream. **Tipik xato:** `for await` ichida xatoni ushlamaslik — stream ochiq qoladi; `try/finally` yoki `pipeline`.
:::

::: api new Transform({ transform(chunk, enc, cb) }) ¦ node:stream
O‘tayotgan ma’lumotni o‘zgartiradigan stream. `objectMode: true` bilan chunk sifatida obyektlar o‘tadi.

```js
import { Transform } from 'node:stream'
const upper = new Transform({
  transform(chunk, _enc, cb) { cb(null, chunk.toString().toUpperCase()) },
})
```

**Qachon:** satr bo‘yicha qayta ishlash, format o‘zgartirish, hisoblash (masalan, yuklanayotgan faylning SHA-256 xeshi). **Qachon emas:** oddiy holatlarda async generator ko‘pincha tushunarliroq: `pipeline(src, async function* (s) { for await (const c of s) yield f(c) }, dst)`.
:::

::: rare
- **`stream.Duplex`, `PassThrough`** — ikki tomonlama va o‘zgartirmaydigan stream’lar; kutubxona yozganda kerak. [Hujjat](https://nodejs.org/api/stream.html#class-streamduplex)
- **Web Streams** (`ReadableStream`, `TransformStream`) — brauzer bilan umumiy API; `fetch` javobi shunday. `Readable.fromWeb()` / `toWeb()` bilan aylantiriladi. [Hujjat](https://nodejs.org/api/webstreams.html)
- **`node:readline`** — faylni qatorma-qator o‘qish (`for await (const line of rl)`). [Hujjat](https://nodejs.org/api/readline.html)
- **`fs.glob`** — shablon bo‘yicha fayl qidirish. [Hujjat](https://nodejs.org/api/fs.html#fspromisesglobpattern-options)
- **`node:sqlite`** — o‘rnatilgan SQLite moduli; prototip va testlar uchun. [Hujjat](https://nodejs.org/api/sqlite.html)
:::

## Hodisalar: `EventEmitter`

`EventEmitter` — Node’dagi kuzatuvchi (observer) naqshi: obyekt hodisa chiqaradi, tinglovchilar unga obuna bo‘ladi. Stream’lar, HTTP server, soketlar — hammasi `EventEmitter`.

::: api emitter.on(event, listener) / emitter.emit(event, ...args) ¦ node:events
`on` tinglovchi qo‘shadi; `emit` barcha tinglovchilarni **sinxron**, qo‘shilgan tartibda chaqiradi.

**Qaytaradi:** `on` — emitter (zanjir uchun); `emit` — tinglovchi bor bo‘lsa `true`.

```js
import { EventEmitter } from 'node:events'
const events = new EventEmitter()
events.on('task.completed', task => notifications.send(task.assigneeId, `Bajarildi: ${task.title}`))
events.on('task.completed', task => audit.log('complete', task.id))
events.emit('task.completed', task)      // ikkala tinglovchi shu yerda, ketma-ket bajariladi
```

**Qachon:** modul ichidagi bog‘liqlikni kamaytirish (servis “nima bo‘lganini” e’lon qiladi, kim nima qilishini bilmaydi). NestJS’da — `@nestjs/event-emitter` (11-bob). **Qachon emas:** jarayonlar yoki servislar orasida — `EventEmitter` faqat bitta jarayon xotirasida; ishonchli yetkazish uchun navbat (3-tom).

**Tipik xato:** tinglovchi `async` va xato tashlaydi — `emit` buni kutmaydi va xato ushlanmagan rad etishga aylanadi. Tinglovchi ichida `try/catch` yoki `captureRejections: true`.
:::

::: api emitter.once(event, listener) / emitter.off(event, listener) ¦ node:events
`once` — faqat birinchi hodisada chaqiriladi va o‘zini olib tashlaydi; `off` (`removeListener`) — tinglovchini olib tashlaydi (aynan o‘sha funksiya havolasi kerak).

```js
const onData = chunk => total += chunk.length
stream.on('data', onData)
stream.once('end', () => stream.off('data', onData))
```

**Tipik xato:** har so‘rovda uzoq yashaydigan emitter’ga tinglovchi qo‘shib, olib tashlamaslik — xotira oqishi. Node 10 tadan ortiq tinglovchida `MaxListenersExceededWarning` beradi — bu ko‘pincha aynan shu xatoning belgisi.
:::

::: api once(emitter, event, { signal }) ¦ node:events
Hodisani **Promise** sifatida kutadi: hodisa argumentlari massivi bilan resolve bo‘ladi; emitter `'error'` chiqarsa reject bo‘ladi.

```js
import { once } from 'node:events'
const server = app.listen(0)
await once(server, 'listening')
const { port } = server.address()          // testlarda tasodifiy port
```

**Qachon:** “hodisa bo‘lishini kutish” — server ishga tushdi, stream tugadi, worker javob berdi. **Tipik xato:** timeout’siz kutish — hodisa hech qachon kelmasa, kod abadiy osiladi; `signal: AbortSignal.timeout(ms)` bering.
:::

::: warn Diqqat
`'error'` hodisasi maxsus: tinglovchisi bo‘lmagan emitter `emit('error', err)` qilsa, Node **xatoni tashlaydi** va bu ushlanmasa jarayon yiqiladi. Har bir stream, soket va o‘zingiz yaratgan emitter uchun `'error'` tinglovchisi bo‘lishi (yoki `pipeline` ishlatilishi) kerak.
:::

## HTTP: `node:http` va frameworklar ostida nima bor

Express ham, NestJS ham oxir-oqibat `http.createServer` ni chaqiradi. Uni bir marta qo‘lda yozish frameworklar nima qilishini tushunishga yordam beradi.

::: fig HTTP so‘rovining hayot sikli: ulanishdan javobgacha
<!--dg:http_lifecycle-->
:::

::: api http.createServer((req, res) => {}) ¦ node:http
Har kelgan so‘rov uchun callback’ni chaqiradi: `req` — `IncomingMessage` (Readable: metod, URL, header’lar, tana), `res` — `ServerResponse` (Writable).

**Qaytaradi:** `http.Server` (`listen`, `close`, `'connection'` hodisalari).

```js
import { createServer } from 'node:http'

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  if (req.method === 'GET' && url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' })
    return res.end(JSON.stringify({ status: 'ok' }))
  }
  res.writeHead(404, { 'content-type': 'application/json' })
  res.end(JSON.stringify({ title: 'Topilmadi' }))
})
server.listen(3000)
```

**Qachon:** juda kichik servislar (health, webhook qabul qiluvchi), framework ichini o‘rganish. **Qachon emas:** haqiqiy API — routing, tana o‘qish, xatolar, xavfsizlik header’larini qayta yozib chiqish kerak bo‘ladi; Express yoki NestJS.

**Tipik xato:** tanani o‘qishni unutish yoki `res.end()` ni chaqirmaslik — mijoz javob kutib qoladi.
:::

**Server timeout’lari.** Sekin mijozlar (Slowloris hujumi) ulanishlarni band qilib qo‘ymasligi uchun Node’da cheklovlar bor: `server.headersTimeout` (header’lar uchun, standart 60 s), `server.requestTimeout` (butun so‘rov, standart 300 s), `server.keepAliveTimeout` (bo‘sh keep-alive ulanish, standart 5 s). Load balancer orqasida `keepAliveTimeout` LB’nikidan **uzunroq** bo‘lishi kerak, aks holda vaqti-vaqti bilan `502` xatolari chiqadi.

### Tashqi API’larga so‘rov: global `fetch`

Node 18+ da brauzerdagi `fetch` global (ichida Undici). Backend’da u bilan ishlashning uchta qoidasi:

```js
const res = await fetch('https://partner.uz/api/rates', {
  headers: { authorization: `Bearer ${config.partnerToken}` },
  signal: AbortSignal.timeout(3000),                   // 1) har doim timeout
})
if (!res.ok) throw new Error(`Partner API: ${res.status}`)   // 2) status tekshiruvi
const rates = RatesSchema.parse(await res.json())          // 3) tashqi javobni validatsiya
```

Tashqi API javobi ham foydalanuvchi kiritmasi kabi ishonchsiz: sxema bilan tekshirmasdan bazaga yozmang (OWASP API10 — Unsafe Consumption of APIs, 10-bob).

## Kriptografiya: `node:crypto`

::: api crypto.randomUUID() / crypto.randomBytes(n) ¦ node:crypto
Kriptografik xavfsiz tasodifiy qiymatlar: `randomUUID` — v4 UUID satri, `randomBytes(n)` — `n` baytli buffer.

```js
import { randomUUID, randomBytes } from 'node:crypto'
const id = randomUUID()                                  // 'f47ac10b-58cc-4372-a567-0e02b2c3d479'
const resetToken = randomBytes(32).toString('base64url') // parol tiklash havolasi uchun
```

**Qachon:** identifikatorlar, sessiya va tiklash token’lari, API kalitlar, fayl nomlari. **Qachon emas:** `Math.random()` — **hech qachon** xavfsizlik uchun emas (bashorat qilinadi).

**Tipik xato:** tiklash token’ini bazada ochiq saqlash — baza sizsa, hamma akkauntni egallash mumkin. Bazada token’ning **xeshini** saqlang (8-bob).
:::

::: api createHash('sha256') / createHmac('sha256', key) ¦ node:crypto
`createHash` — ma’lumotning “barmoq izi” (bir tomonlama). `createHmac` — maxfiy kalit bilan imzo: ma’lumot o‘zgarmaganini va kalit egasidan kelganini tasdiqlaydi.

**Qaytaradi:** `Hash`/`Hmac` obyekti; `.update(data).digest('hex' | 'base64url')`.

```js
import { createHash, createHmac } from 'node:crypto'
const etag = createHash('sha256').update(JSON.stringify(task)).digest('base64url')
const sig = createHmac('sha256', webhookSecret).update(rawBody).digest('hex')
```

**Qachon:** ETag, fayl yaxlitligi, token xeshini saqlash (SHA-256 — uzun tasodifiy token uchun yetarli), webhook imzolari. **Qachon emas:** **parollar** uchun — SHA-256 juda tez, millionlab urinishni bir soniyada sinash mumkin; parollar uchun Argon2id yoki scrypt (8-bob).
:::

::: api timingSafeEqual(a, b) ¦ node:crypto
Ikki buffer’ni **doimiy vaqtda** solishtiradi — qayerda farq qilishidan qat’i nazar bir xil vaqt ketadi. Uzunliklar teng bo‘lishi shart (aks holda xato).

```js
import { createHmac, timingSafeEqual } from 'node:crypto'
export function verifyWebhook(rawBody, signatureHex, secret) {
  const expected = createHmac('sha256', secret).update(rawBody).digest()
  const given = Buffer.from(signatureHex, 'hex')
  return given.length === expected.length && timingSafeEqual(given, expected)
}
```

**Qachon:** imzo, token, API kalitni solishtirishda. **Qachon emas:** oddiy satrlar uchun shart emas.

**Tipik xato:** `signature === expected` — birinchi farqli belgida to‘xtaydi; javob vaqtini o‘lchab, imzoni belgima-belgi topish mumkin (timing attack). Va imzoni **xom tana** (`rawBody`) bo‘yicha hisoblang — JSON parse qilib qayta `stringify` qilingan matn boshqacha bo‘lishi mumkin.
:::

::: note Web Crypto
`crypto.subtle` (Web Crypto API) Node’da ham, brauzerda ham bir xil ishlaydi: `importKey`, `sign`, `verify`, `digest` — hammasi Promise qaytaradi. Kod ikkala muhitda ishlashi kerak bo‘lsa (edge funksiyalar, umumiy kutubxona) — `crypto.subtle`; faqat Node bo‘lsa — `node:crypto` qisqaroq.
:::

## `node:util` dan foydali yordamchilar

| Funksiya | Vazifasi |
|---|---|
| `util.promisify(fn)` | Eski callback API’ni Promise’ga aylantirish (ko‘p core API’larda tayyor `/promises` versiyasi bor) |
| `util.parseArgs({ options })` | CLI argumentlarini qo‘shimcha paketsiz o‘qish |
| `util.inspect(obj, { depth })` | Chuqur obyektni o‘qiladigan qilib chiqarish (`console.log` shuni ishlatadi) |
| `util.styleText('red', s)` | Terminalda rangli matn |
| `util.types.isPromise(x)` va boshqalar | Tur tekshiruvlari |

## Muqobillar

| Vazifa | Node standart | Paket | Qachon paket |
|---|---|---|---|
| `.env` o‘qish | `--env-file`, `loadEnvFile` | `dotenv` | Eski Node versiyasi |
| HTTP klient | `fetch` (Undici) | `axios`, `ky`, `got` | Interceptor’lar, retry o‘rnatilgan kerak bo‘lsa |
| Fayl qidirish | `fs.glob` | `fast-glob` | Murakkab shablonlar |
| CLI argumentlar | `util.parseArgs` | `commander`, `yargs` | Ko‘p buyruqli CLI |
| Test runner | `node:test` | Vitest, Jest | Ekotizim, mock, watch (12-bob) |
| Hodisalar | `EventEmitter` | `mitt`, `eventemitter3` | Brauzer bilan umumiy kod |

## Tipik xatolar

1. **Katta faylni `readFile` bilan o‘qib javobga yozish** — xotira tugaydi. `pipeline(createReadStream(...), res)`.
2. **`.pipe()` bilan ulash** — xato ushlanmaydi, deskriptorlar oqadi.
3. **Path traversal** — foydalanuvchi bergan nomni `join` qilib, chegarani tekshirmaslik.
4. **`exists` + `open`** — race condition; to‘g‘ridan-to‘g‘ri ochib `ENOENT` ni ushlash.
5. **`'error'` tinglovchisiz emitter/stream** — jarayon yiqiladi.
6. **Har so‘rovda global emitter’ga tinglovchi qo‘shish** — xotira oqishi.
7. **Imzoni `===` bilan solishtirish** va JSON’dan qayta yig‘ilgan tana bo‘yicha hisoblash.
8. **`Math.random()` bilan token** yaratish.
9. **Tashqi `fetch` da timeout va status tekshiruvi yo‘q.**

## Xavfsizlik

- **Path traversal** (OWASP: A01 Broken Access Control). Foydalanuvchi bergan yo‘lni `resolve` qilib, chegarani tekshiring; yaxshisi — fayllarni ID bo‘yicha saqlang, nomini o‘zingiz yarating.
- **Fayl yuklash.** Hajm chegarasi (stream’da sanab), ruxsat etilgan turlar (tarkib bo‘yicha), saqlash joyi veb-ildizdan tashqarida, yuklangan fayl hech qachon bajarilmaydi; antivirus tekshiruvi kerak bo‘lsa — navbat orqali.
- **Resurs iste’moli** (API4). Tana hajmi, yuklash hajmi, bir vaqtdagi stream’lar soni — hammasi cheklangan bo‘lsin; server timeout’lari standartdan qisqaroq bo‘lishi mumkin.
- **Kriptografiya.** `randomBytes`/`randomUUID`; imzolar uchun HMAC va `timingSafeEqual`; parollar uchun SHA emas, Argon2id.
- **SSRF** (API7). Foydalanuvchi bergan URL’ga server `fetch` qilsa — ichki tarmoqqa (`169.254.169.254`, `localhost`) yo‘l ochiladi. Ruxsat etilgan domenlar ro‘yxati (10-bob).
- **`child_process`** — `exec(`convert ${name}`)` buyruq injeksiyasi; `execFile('convert', [name])`.

::: new Node.js 2025–2026
- **Undici 8** (Node 26) — global `fetch` ostidagi HTTP klient yangilandi.
- **Stream’larning standart `highWaterMark`i 64 KiB** (Node 22 dan) — katta fayllar tezroq uzatiladi.
- **Node 26 da eski `_stream_*` modullari olib tashlandi** (`_stream_readable` va boshqalar) — eski paketlar sinishi mumkin; `node:stream` ishlating.
- **`http.Server.prototype.writeHeader()` olib tashlandi** — `writeHead()`.
- **`localStorage` Node’da** — fayl sozlanmagan bo‘lsa `undefined` qaytaradi (Node 26).
:::

## Mashqlar

:::: ex o‘rta | Path traversal’ni yoping
`safeResolve(base, userPath)` yozing: `userPath` ni `base` papkasiga nisbatan yo‘lga aylantirsin va natija `base` ichida bo‘lmasa xato tashlasin. `uploads-old` kabi qo‘shni papka ham rad etilsin.
::: ans
```js
import { resolve, sep } from 'node:path'
export function safeResolve(base, userPath) {
  const root = resolve(base)
  const full = resolve(root, userPath)
  if (full !== root && !full.startsWith(root + sep)) throw new Error('Ruxsat etilmagan yo‘l')
  return full
}
```
`resolve` `..` larni va absolyut yo‘llarni hal qiladi; tekshiruv `root + sep` bilan — `/srv/uploads-old` rad etiladi.
:::
::::

:::: ex oson | Bayt yoki belgi
`'Toshkent ‘Yangi’'.length` va `Buffer.byteLength('Toshkent ‘Yangi’')` nima qaytaradi? Nega `Content-Length` uchun ikkinchisi kerak?
::: ans
`.length` — 16 (UTF-16 birliklar soni). `Buffer.byteLength` — 20: `‘` va `’` UTF-8’da 3 baytdan. HTTP `Content-Length` baytlarda; noto‘g‘ri bo‘lsa, javob kesiladi yoki mijoz kutib qoladi.
:::
::::

:::: ex o‘rta | 2 GB eksport
Foydalanuvchi 2 GB lik CSV eksportni yuklab olmoqda. Hozirgi kod: `const data = await readFile(path); res.send(data)`. Uchta muammoni ayting va tuzating.
::: ans
1) Butun fayl xotiraga tushadi (2 GB RAM, bir nechta foydalanuvchida — jarayon yiqiladi). 2) Mijoz sekin bo‘lsa, backpressure yo‘q. 3) Mijoz ulanishni uzsa, ish davom etadi. Tuzatish:
```js
res.type('text/csv').attachment('tasks.csv')
await pipeline(createReadStream(path), res, { signal: req.signal })
```
:::
::::

:::: ex oson | Ushlanmagan 'error'
Nima bo‘ladi va qanday tuzatiladi?
```js
import { EventEmitter } from 'node:events'
const bus = new EventEmitter()
bus.emit('error', new Error('baza uzildi'))
console.log('davom etdi')
```
::: ans
`'error'` tinglovchisi yo‘q — `emit` xatoni tashlaydi, `davom etdi` chiqmaydi, ushlanmasa jarayon yiqiladi. Tuzatish: `bus.on('error', err => logger.error(err))` yoki `emit` ni `try/catch` ichida.
:::
::::

:::: ex o‘rta | Hodisani timeout bilan kutish
`waitFor(emitter, event, ms)` yozing: hodisa kelsa uning birinchi argumenti bilan resolve; `ms` ichida kelmasa `TimeoutError` nomli xato bilan reject; emitter `'error'` chiqarsa — o‘sha xato bilan reject. Har holatda tinglovchilar olib tashlansin.
::: ans
```js
import { once } from 'node:events'
export async function waitFor(emitter, event, ms) {
  const signal = AbortSignal.timeout(ms)
  try {
    const [value] = await once(emitter, event, { signal })
    return value
  } catch (e) {
    if (signal.aborted) { const t = new Error(`${event} ${ms} ms ichida kelmadi`); t.name = 'TimeoutError'; throw t }
    throw e
  }
}
```
`once` tinglovchilarni o‘zi olib tashlaydi, `'error'` ni ham kuzatadi, `signal` bilan bekor qilinadi.
:::
::::

:::: ex o‘rta | Webhook imzosi
To‘lov tizimi `X-Signature` header’ida tananing HMAC-SHA256 imzosini (hex) yuboradi. `verifySignature(secret, rawBody, signatureHex)` ni **Web Crypto** (`crypto.subtle`) bilan yozing — Node’da ham, edge’da ham ishlasin. Solishtirish doimiy vaqtda bo‘lsin.
::: ans
```js
const enc = new TextEncoder()
export async function verifySignature(secret, rawBody, signatureHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(rawBody)))
  const given = (signatureHex.match(/../g) ?? []).map(h => parseInt(h, 16))
  if (given.length !== mac.length) return false
  let diff = 0
  for (let i = 0; i < mac.length; i++) diff |= mac[i] ^ given[i]
  return diff === 0
}
```
XOR yig‘indisi farq qayerdaligidan qat’i nazar hamma baytni o‘tadi. Alternativa: `crypto.subtle.verify('HMAC', key, signature, data)` — u ham doimiy vaqtda solishtiradi.
:::
::::

:::: ex o‘rta | Qo‘lda tana o‘qish
`node:http` serverida JSON tanani o‘qiydigan `readJson(req, limit)` yozing: hajm `limit` baytdan oshsa — 413 holatini bildiradigan xato, JSON buzilgan bo‘lsa — 400.
::: ans
```js
export async function readJson(req, limit = 100_000) {
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw Object.assign(new Error('Tana juda katta'), { status: 413 })
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') }
  catch { throw Object.assign(new Error('JSON buzilgan'), { status: 400 }) }
}
```
Hajmni yig‘ish **paytida** tekshirish muhim — oxirida tekshirilsa, xotira allaqachon to‘lgan bo‘ladi. Frameworklarda bu `express.json({ limit })`.
:::
::::

:::: ex qiyin | Generator’dan CSV
`toCsv(rows)` async generator yozing: sarlavha qatorini, keyin har obyekt uchun qatorni chiqarsin; vergul, qo‘shtirnoq yoki yangi qator bo‘lgan qiymatlar RFC 4180 bo‘yicha qo‘shtirnoqqa olinsin (ichidagi `"` — `""`). Natijani `pipeline(Readable.from(toCsv(rows)), res)` bilan uzatish mumkin bo‘lsin.
::: ans
```js
const cell = v => {
  const s = v == null ? '' : String(v)
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}
export async function* toCsv(rows, columns = ['id', 'title', 'status']) {
  yield columns.join(',') + '\n'
  for await (const row of rows) yield columns.map(c => cell(row[c])).join(',') + '\n'
}
```
Qo‘shimcha xavfsizlik: Excel’da ochiladigan CSV’da `=`, `+`, `-`, `@` bilan boshlanadigan qiymat formula sifatida bajarilishi mumkin (CSV injection) — oldiga `'` qo‘yish tavsiya etiladi.
:::
::::

:::: ex oson | Qaysi API
Har vazifa uchun to‘g‘ri API’ni tanlang: 1) parol tiklash token’i; 2) fayl yaxlitligini tekshirish uchun barmoq izi; 3) webhook imzosini solishtirish; 4) foydalanuvchi parolini saqlash; 5) yangi vazifa ID’si.
::: ans
1) `randomBytes(32).toString('base64url')` (bazada — SHA-256 xeshi). 2) `createHash('sha256')`. 3) `createHmac` + `timingSafeEqual`. 4) Argon2id (yoki `crypto.scrypt`) — SHA emas. 5) `randomUUID()` (yoki baza generatsiya qilgan ID).
:::
::::

:::: ex o‘rta | Load balancer va 502
Servis AWS ALB orqasida (idle timeout 60 s). Ba’zan, tasodifan, mijozlar `502 Bad Gateway` oladi, servis loglarida xato yo‘q. Ehtimoliy sabab va tuzatish?
::: ans
Node’ning `keepAliveTimeout` standart 5 s — ALB’nikidan (60 s) qisqa. Node bo‘sh ulanishni yopadi, ALB esa uni hali ochiq deb, o‘sha ulanishga so‘rov yuboradi → 502. Tuzatish: `server.keepAliveTimeout = 65_000` va `server.headersTimeout = 66_000` (headersTimeout keepAliveTimeout’dan katta bo‘lishi kerak).
:::
::::

:::: ex o‘rta | Async tinglovchi xatosi
`bus.on('task.created', async task => { await mailer.send(task) })` — mailer ishlamay qoldi. Nima bo‘ladi va xatoni to‘g‘ri boshqarishning ikki usulini ayting.
::: ans
`emit` Promise’ni kutmaydi: rad etish ushlanmaydi → `unhandledRejection` → Node 15+ da jarayon yiqiladi. 1) Tinglovchi ichida `try/catch` va log (yoki retry navbatiga qo‘yish). 2) `new EventEmitter({ captureRejections: true })` — rad etishlar emitter’ning `'error'` hodisasiga yo‘naltiriladi va o‘sha yerda bitta joyda boshqariladi.
:::
::::

::: q
1. `readFile` va `createReadStream` qachon ishlatiladi? Backpressure nima?
2. Nega `pipeline()` `.pipe()` dan xavfsizroq?
3. Path traversal qanday ishlaydi va `startsWith(base)` nega yetarli emas?
4. `'error'` hodisasining boshqa hodisalardan farqi nima?
5. Hash, HMAC va parol xeshlash funksiyalari qanday farqlanadi?
6. `timingSafeEqual` qaysi hujumni to‘xtatadi?
7. Tashqi `fetch` chaqiruvida qaysi uchta narsa majburiy?
8. `keepAliveTimeout` noto‘g‘ri sozlansa nima bo‘ladi?
:::

::: src
- [Node.js: File system (promises API)](https://nodejs.org/api/fs.html#promises-api)
- [Node.js: Path](https://nodejs.org/api/path.html)
- [Node.js: Buffer](https://nodejs.org/api/buffer.html)
- [Node.js: Stream](https://nodejs.org/api/stream.html)
- [Node.js: Backpressuring in Streams](https://nodejs.org/en/learn/modules/backpressuring-in-streams)
- [Node.js: Events](https://nodejs.org/api/events.html)
- [Node.js: HTTP](https://nodejs.org/api/http.html)
- [Node.js: Crypto](https://nodejs.org/api/crypto.html)
- [MDN: SubtleCrypto](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto)
- [OWASP: Path Traversal](https://owasp.org/www-community/attacks/Path_Traversal)
- [OWASP: File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)
- [RFC 4180: CSV format](https://www.rfc-editor.org/rfc/rfc4180)
:::
