---
num: 7
title: Redis: kesh, rate limit, sessiyalar va taqsimlangan qulflar
short: Redis va kesh
en: In-memory data structures for speed and coordination
zone: teal
zonename: Kesh va navbat
roadmap: 11-hafta
time: 10–12 soat
versions: Redis 8.12 · Valkey 9.1 · node-redis 6 · ioredis 6
lead: PostgreSQL to‘g‘ri va ishonchli, lekin har so‘rovda diskka yaqin ishlaydi va bitta serverda turadi. Ba’zi ishlar uchun boshqa vosita kerak: millisekunddan kam javob beradigan kesh, ilovaning hamma nusxalari bo‘lishadigan hisoblagich (rate limit), sessiya va bekor qilingan token’lar ro‘yxati, “faqat bitta server bajarsin” qulfi, reyting jadvali, real vaqt xabarlari. Bu ishlarning standart vositasi — **Redis** (va uning ochiq fork’i Valkey). Bob ma’lumot turlari va buyruqlarni, kesh naqshlari va ularning tuzoqlarini (stampede, eskirgan ma’lumot), rate limit algoritmlarini, qulflar va ularning chegaralarini, Pub/Sub va Streams’ni, production sozlamalari va xavfsizlikni beradi. Mashqlar sandbox’dagi o‘quv Redis bilan.
---

## Redis nima va qachon kerak

**Vazifasi.** Redis — ma’lumotni **xotirada** saqlaydigan server: kalit → qiymat, lekin qiymat oddiy satr emas, **ma’lumot tuzilmasi** (hash, ro‘yxat, to‘plam, tartiblangan to‘plam, stream). Buyruqlar bitta oqimda ketma-ket bajariladi — har biri **atomar**; javob vaqti — mikrosekundlar.

| Vazifa | Redis tuzilmasi | TaskFlow’da |
|---|---|---|
| Kesh | `STRING` (JSON) + TTL | Loyiha statistikasi, foydalanuvchi profili |
| Rate limit | `INCR` + `EXPIRE` yoki `ZSET` | Login, API limitlari (2-tom 10-bob) |
| Sessiya, token qora ro‘yxati | `STRING`/`HASH` + TTL | Bekor qilingan refresh token’lar |
| Taqsimlangan qulf | `SET NX PX` | Cron bitta nusxada, “bitta eksport” |
| Reyting | `ZSET` | Haftalik XP reytingi |
| Navbat | `LIST`/`STREAM` (BullMQ ichida) | Email, eksport, webhook (8-bob) |
| Real vaqt xabarlari | Pub/Sub, Streams | WebSocket’larni bir nechta server orasida tarqatish |

**Qachon emas:** asosiy, yagona ma’lumot ombori sifatida (xotira cheklangan, murakkab so‘rov yo‘q, sozlamaga qarab qayta ishga tushganda yo‘qotish mumkin). Redis’dagi ma’lumot — **qayta tiklanadigan** yoki **vaqtinchalik** bo‘lishi kerak; haqiqat manbai — PostgreSQL.

## Redis, Valkey va litsenziya

2024-yilda Redis litsenziyasi o‘zgardi (RSAL/SSPL — ochiq kodli emas), va Linux Foundation qo‘llab-quvvatlagan **Valkey** fork’i paydo bo‘ldi (BSD litsenziya; AWS, Google, Oracle va boshqalar). 2025-yilda Redis 8 bilan **AGPLv3** ham variant sifatida qaytdi. Amalda:

- Ilova uchun farq kam: protokol bir xil, `redis` va `ioredis` klientlari ikkalasi bilan ishlaydi.
- Boshqariladigan xizmatlar (AWS ElastiCache, Google Memorystore, Upstash va boshqalar) ko‘pincha Valkey’ni taklif qiladi.
- Redis 8 ning yangi imkoniyatlari (vektor to‘plamlari, `INCREX`, `DELEX`) Valkey’da bo‘lmasligi mumkin — yangi buyruqni ishlatishdan oldin tekshiring.

## Ulanish

::: api createClient({ url }) · client.connect() ¦ node-redis (`redis` paketi)
Klient yaratadi; `connect()` dan keyin buyruqlar yuboriladi. Klient uzilsa o‘zi qayta ulanadi (`reconnectStrategy`); `error` hodisasini **albatta** tinglang — aks holda Node jarayoni yiqiladi.

```ts
import { createClient } from 'redis'

export const redis = createClient({
  url: process.env.REDIS_URL,                 // redis://:parol@host:6379/0 yoki rediss:// (TLS)
  socket: { reconnectStrategy: retries => Math.min(retries * 100, 3000) },
})
redis.on('error', err => logger.error({ err }, 'redis xatosi'))
await redis.connect()

await redis.set('taskflow:health', 'ok', { EX: 30 })
```

**Qachon:** ilova bo‘ylab bitta klient (Nest’da — provider). Pub/Sub uchun alohida klient — `redis.duplicate()` (subscriber rejimidagi ulanish boshqa buyruqlarni bajarmaydi).

**Tipik xato:** `connect()` siz buyruq — `ClientClosedError`; `error` tinglovchisiz — ulanish uzilganda jarayon tushadi. **ioredis** — boshqa mashhur klient (BullMQ shuni ishlatadi): API o‘xshash, buyruqlar kichik harf bilan (`redis.set('k', 'v', 'EX', 30)`).
:::

## Ma’lumot turlari va buyruqlar

**Kalit nomlari** — ikki nuqta bilan ierarxiya: `taskflow:task:019a…`, `taskflow:org:42:stats`, `taskflow:rl:login:ip:1.2.3.4`. Prefiks — ilova nomi (bitta Redis’ni bir nechta servis bo‘lishsa), keyin obyekt turi va identifikatori.

::: api SET kalit qiymat [EX s | PX ms] [NX | XX] [GET] · GET kalit ¦ Redis
Satr qiymat yozadi. `EX`/`PX` — yashash vaqti (TTL), `NX` — faqat kalit **yo‘q** bo‘lsa (qulf, “birinchi marta”), `XX` — faqat bor bo‘lsa, `GET` — eski qiymatni qaytaradi. Javob: `'OK'` yoki shart bajarilmasa `null`.

```ts
await redis.set('taskflow:task:42', JSON.stringify(task), { EX: 300 })     // 5 daqiqalik kesh
const ok = await redis.set('taskflow:lock:report', token, { NX: true, PX: 30_000 })
if (ok !== 'OK') return                                                    // boshqa nusxa bajaryapti
const raw = await redis.get('taskflow:task:42')                            // string | null
const task = raw ? JSON.parse(raw) : null
```

**Qachon:** kesh, qulf, oddiy qiymatlar. **Tipik xato:** obyektni `JSON.stringify` siz yozish (`'[object Object]'`), yoki `SET` keyin alohida `EXPIRE` — orada jarayon yiqilsa kalit abadiy qoladi; TTL’ni `SET` ning o‘zida bering.
:::

::: api INCR · INCRBY · EXPIRE · TTL ¦ Redis
`INCR` — butun sonni atomar oshiradi (kalit yo‘q bo‘lsa 0 dan) va yangi qiymatni qaytaradi; parallel so‘rovlar hech qachon bir xil qiymat olmaydi. `EXPIRE k s` — TTL qo‘yish (`NX` — faqat TTL yo‘q bo‘lsa); `TTL` — qolgan soniyalar (`-1` — TTL yo‘q, `-2` — kalit yo‘q).

```ts
const n = await redis.incr(`taskflow:rl:login:${ip}`)
if (n === 1) await redis.expire(`taskflow:rl:login:${ip}`, 60)     // oyna boshlandi
if (n > 10) throw new TooManyRequestsException()
```

**Qachon:** hisoblagichlar, limitlar, ketma-ket raqamlar. **Tipik xato:** `INCR` va `EXPIRE` orasida yiqilish — TTL’siz kalit va foydalanuvchi abadiy bloklanadi. Ishonchli variant: `MULTI`/`EXEC` bilan birga yoki `EXPIRE … NX` ni har safar chaqirish; Redis 8.8+ da — bitta `INCREX` buyrug‘i.
:::

::: api HSET · HGET · HGETALL · HINCRBY ¦ Redis
Hash — kalit ichida maydon → qiymat (kichik obyekt). Maydonlarni alohida o‘qish/yozish mumkin; `HGETALL` hammasini obyekt sifatida qaytaradi (qiymatlar — satr).

```ts
await redis.hSet('taskflow:org:42:stats', { open: 12, done: 30 })
await redis.hIncrBy('taskflow:org:42:stats', 'done', 1)
const s = await redis.hGetAll('taskflow:org:42:stats')       // { open: '12', done: '31' }
```

**Qachon:** obyektning ayrim maydonlari tez-tez alohida o‘zgaradi (hisoblagichlar, sessiya). **Tipik xato:** hash’ga TTL har maydon uchun emas, butun kalit uchun (Redis 7.4+/Valkey 9 da maydon TTL’i ham bor, lekin klientda qo‘llab-quvvatlanishini tekshiring).
:::

::: api ZADD · ZINCRBY · ZRANGE … REV · ZRANK ¦ Redis
Tartiblangan to‘plam (sorted set): har a’zoning **bali** (score) bor, to‘plam bal bo‘yicha tartiblangan. Qo‘shish va o‘rinni topish — `O(log n)`.

```ts
await redis.zIncrBy('taskflow:lb:2026-w49', 20, userId)                     // +20 XP
const top = await redis.zRangeWithScores('taskflow:lb:2026-w49', 0, 9, { REV: true })  // eng yaxshi 10
const rank = await redis.zRevRank('taskflow:lb:2026-w49', userId)           // 0 dan boshlanadi
```

**Qachon:** reytinglar, “eng so‘nggi N”, vaqt oynasidagi hodisalar (bal — vaqt), ustuvorlik navbati. **Tipik xato:** `ZRANGE 0 -1` bilan millionlab a’zoni o‘qish — sahifalang (`LIMIT`).
:::

Yana: **List** (`LPUSH`/`RPOP` — oddiy navbat, “oxirgi 100 ta hodisa” `LTRIM` bilan), **Set** (`SADD`/`SISMEMBER` — noyob to‘plam: onlayn foydalanuvchilar, teglar), **Stream** (pastda), **HyperLogLog**, **Bitmap**, **Geo**.

## Kesh naqshlari

::: fig Cache-aside: avval kesh, bo‘lmasa baza va keshga yozish
<!--dg:cache_aside-->
:::

**Cache-aside** (lazy loading) — eng keng tarqalgan naqsh: ilova avval keshdan so‘raydi; yo‘q bo‘lsa (**miss**) bazadan o‘qib keshga TTL bilan yozadi; ma’lumot o‘zgarganda kesh kalitini **o‘chiradi**.

```ts
async function getProjectStats(orgId: string, projectId: string) {
  const key = `taskflow:org:${orgId}:project:${projectId}:stats:v1`
  const hit = await redis.get(key)
  if (hit) return JSON.parse(hit)
  const stats = await repo.loadStats(projectId)                    // og‘ir SQL
  await redis.set(key, JSON.stringify(stats), { EX: 300 + Math.floor(Math.random() * 60) })   // TTL + jitter
  return stats
}

async function updateTask(...) {
  await repo.update(...)                                           // 1) baza
  await redis.del(`taskflow:org:${orgId}:project:${projectId}:stats:v1`)  // 2) keshni o‘chirish
}
```

| Naqsh | Qanday | Qachon |
|---|---|---|
| **Cache-aside** | Ilova o‘qiydi/to‘ldiradi; yozishda kalit o‘chiriladi | Ko‘p hollarda — standart |
| **Read-through** | Kesh qatlami o‘zi bazadan yuklaydi (kutubxona) | Bir xil yuklash mantiqi ko‘p joyda |
| **Write-through** | Yozish keshga va bazaga birga | Yozilgan narsa darhol ko‘p o‘qiladi |
| **Write-behind** | Avval keshga, bazaga keyinroq (navbat) | Hisoblagichlar, analitika — yo‘qotishga chidamli |

**Kesh kaliti** so‘rovni to‘liq aniqlashi kerak: tenant (`org`), parametrlar (filtr, sahifa), format versiyasi (`:v1` — javob shakli o‘zgarsa eski kesh avtomatik e’tiborsiz). **Ruxsatlarga bog‘liq** javob (foydalanuvchiga qarab boshqacha) — kalitda foydalanuvchi yoki roli bo‘lmasa, keshlanmaydi.

## Kesh muammolari

| Muammo | Nima bo‘ladi | Yechim |
|---|---|---|
| **Stampede** (thundering herd) | Mashhur kalit tugaydi → yuzlab so‘rov bir vaqtda bazaga | Single-flight (bitta yuklovchi, qolganlar kutadi), qisqa qulf, muddatidan oldin fon yangilash |
| **Avalanche** | Ko‘p kalit bir vaqtda tugaydi (bir xil TTL bilan yozilgan) | TTL’ga tasodifiy **jitter** |
| **Penetration** | Mavjud bo‘lmagan id’lar so‘ralaveradi — har biri miss | Yo‘qlikni ham qisqa TTL bilan keshlash (negative caching), id formatini tekshirish |
| **Eskirgan ma’lumot** | Yozish va kesh to‘ldirish poygasi: eski qiymat keshda qoladi | Yozishdan **keyin** o‘chirish, qisqa TTL, versiyali kalitlar; kritik ma’lumotni keshlamaslik |
| **Issiq kalit** | Bitta kalitga sekundiga 100 000 so‘rov | Ilova ichidagi kichik LRU kesh (ikki darajali), replikalar |
| **Xotira to‘ldi** | `maxmemory` ga yetdi | Eviction siyosati (pastda), TTL’siz kalitlarni topish |

::: warn Diqqat
**“Avval keshni o‘chirish, keyin bazaga yozish” — xato tartib.** O‘chirish va yozish orasida boshqa so‘rov miss oladi, **eski** ma’lumotni bazadan o‘qib, keshga yozadi — yangilanish ko‘rinmay qoladi (TTL tugaguncha). To‘g‘ri tartib: bazaga yozish (`COMMIT`) → keshni o‘chirish. Tranzaksiya ichida bo‘lsa — `COMMIT` dan keyin.
:::

## Rate limiting

2-tomda rate limit xotirada edi — bitta server uchun. Ilova bir nechta nusxada ishlasa, hisoblagich **umumiy** bo‘lishi kerak → Redis.

::: fig Uch algoritm: belgilangan oyna, siljuvchi oyna jurnali, token bucket
<!--dg:rate_limits-->
:::

| Algoritm | Redis’da | Kuchli tomoni | Zaif tomoni |
|---|---|---|---|
| **Belgilangan oyna** (fixed window) | `INCR` + `EXPIRE` (kalitda oyna raqami) | Juda oddiy, 1 kalit | Oyna chegarasida 2× portlash |
| **Siljuvchi oyna jurnali** | `ZSET`: bal — vaqt; eskilarini `ZREMRANGEBYSCORE`, sanash `ZCARD` | Aniq | Har so‘rov — bitta a’zo (xotira) |
| **Token bucket** | Hash (`tokens`, `ts`) + Lua yoki Redis 8.8 `INCREX` | Portlashga ruxsat, o‘rtacha tezlik cheklangan | Atomar bo‘lishi uchun skript kerak |

NestJS’da `@nestjs/throttler` uchun Redis saqlagichi (`ThrottlerStorageRedisService`) shu ishni qiladi. Javobda `429 Too Many Requests` va `Retry-After` (2-tom 3-bob).

## Sessiyalar va token qora ro‘yxati

Access JWT’ni bekor qilib bo‘lmaydi — u muddati tugaguncha amal qiladi. Darhol bekor qilish kerak bo‘lsa (chiqish, parol almashtirish, o‘g‘irlik), token `jti` sini **qora ro‘yxatga** qo‘shing — TTL tokenning qolgan umriga teng:

```ts
async function revoke(jti: string, expUnix: number) {
  await redis.set(`taskflow:revoked:${jti}`, '1', { EXAT: expUnix })   // token tugaganda kalit ham o‘chadi
}
async function isRevoked(jti: string) {
  return (await redis.exists(`taskflow:revoked:${jti}`)) === 1
}
```

Sessiyaga asoslangan auth’da (cookie + server sessiyasi) Redis — sessiya ombori (`connect-redis`): hamma nusxa bir xil sessiyani ko‘radi, chiqishda kalit o‘chiriladi.

## Taqsimlangan qulf

“Faqat bitta jarayon bajarsin” — cron, hisobot, bitta resursni qayta ishlash:

::: api SET qulf token NX PX ttl · DELEX qulf IFEQ token ¦ Redis 8.4+
Qulf olish: tasodifiy `token` bilan `SET … NX PX` — kalit yo‘q bo‘lsa yoziladi (`'OK'`), bor bo‘lsa `null`. TTL — jarayon yiqilsa qulf abadiy qolmasligi uchun. Bo‘shatish: **faqat o‘z token’ingiz bo‘lsa** o‘chirish — Redis 8.4+ da `DELEX … IFEQ token` (atomar); eski versiyalarda va Valkey’da — kichik Lua skripti.

```ts
async function withLock<T>(name: string, ttlMs: number, fn: () => Promise<T>): Promise<T | null> {
  const key = `taskflow:lock:${name}`
  const token = crypto.randomUUID()
  if ((await redis.set(key, token, { NX: true, PX: ttlMs })) !== 'OK') return null   // band
  try {
    return await fn()
  } finally {
    await redis.sendCommand(['DELEX', key, 'IFEQ', token])        // boshqasining qulfini o‘chirmaslik
  }
}
```

**Qachon:** “ikki marta bajarilsa noqulay, lekin falokat emas” (takroriy email, ortiqcha hisob). **Qachon emas:** **to‘g‘rilik** qulfga bog‘liq bo‘lsa (pul, ombor): ish TTL’dan uzoq davom etsa yoki jarayon “muzlasa” (GC pauza), qulf tugaydi va ikkinchi jarayon ham kiradi. Bunday hollarda baza darajasidagi kafolat kerak: tranzaksiya + `FOR UPDATE`, advisory qulf (5-bob) yoki **fencing token** (har qulf olishda oshadigan raqam, yozishda tekshiriladi).

**Tipik xato:** oddiy `DEL` bilan bo‘shatish — sizning TTL’ingiz tugab, qulfni boshqasi olgan bo‘lsa, siz **uning** qulfini o‘chirasiz. Redlock (bir nechta Redis’da qulf) — munozarali algoritm; ko‘p hollarda kerak emas.
:::

## Pub/Sub va Streams

**Pub/Sub** — `PUBLISH kanal xabar`: shu paytda obuna bo‘lgan **hamma** klientga yuboriladi; obunachi bo‘lmasa — xabar yo‘qoladi (fire-and-forget). Ishlatilishi: WebSocket serverlari orasida xabar tarqatish (foydalanuvchi A serverga, xabar B serverdan), kesh invalidatsiyasini hamma nusxaga e’lon qilish.

**Streams** — doimiy, tartiblangan jurnal: `XADD` qo‘shadi, iste’molchi guruhlar (`XREADGROUP`) xabarlarni o‘zaro taqsimlaydi, `XACK` — qayta ishlandi; tasdiqlanmaganlar qayta beriladi (at-least-once). Kafka’ning kichik, oddiy varianti. Redis 8.6 da `XADD … IDMP` — idempotent qo‘shish (takroriy yuborish ikkinchi yozuv yaratmaydi).

| | Pub/Sub | Streams | Navbat (BullMQ, 8-bob) |
|---|---|---|---|
| Saqlanadimi | Yo‘q | Ha (hajm/vaqt bo‘yicha qirqiladi) | Ha |
| Kim oladi | Hamma obunachi | Guruh ichida bittasi, guruhlar — hammasi | Bitta worker |
| Qayta urinish | Yo‘q | Pending ro‘yxat, qo‘lda | Avtomatik, backoff bilan |

## Production’da Redis

- **Saqlash (persistence):** RDB — davriy surat (tez tiklanish, oxirgi daqiqalar yo‘qolishi mumkin); AOF — har yozuv jurnali (`appendfsync everysec`). Faqat kesh bo‘lsa — saqlashsiz ham bo‘ladi.
- **Xotira:** `maxmemory` va **eviction** siyosati: kesh uchun `allkeys-lru` (yoki `allkeys-lfu`); sessiya/qulf ham bo‘lgan Redis’da — `volatile-lru` (faqat TTL’li kalitlar o‘chiriladi) yoki ularni **alohida** instansiyaga ajrating. Navbat (BullMQ) uchun — `noeviction` (vazifalar jim yo‘qolmasin). Redis 8.6 da yozuvga ko‘p yuklamalar uchun `allkeys-lrm`/`volatile-lrm`.
- **Mavjudlik:** replika + Sentinel (avtomatik almashtirish) yoki Redis Cluster (sharding); boshqariladigan xizmatlarda — tayyor.
- **Kuzatuv:** `INFO` (xotira, hit/miss, ulanishlar), `SLOWLOG`, `LATENCY`; hit ratio — kesh samaradorligi (12-bob).
- **Taqiqlar:** production’da `KEYS *` (butun serverni bloklaydi) — `SCAN`; katta kalitlar (10 MB qiymat, millionlik to‘plam); `FLUSHALL` uchun ACL bilan ruxsat yo‘q.

::: rare
- **Lua skriptlar va Functions** (`EVAL`, `FUNCTION LOAD`) — bir nechta buyruqni atomar bajarish (token bucket, murakkab qulflar). [Hujjat](https://redis.io/docs/latest/develop/programmability/)
- **Client-side caching** (RESP3, `CLIENT TRACKING`) — kesh klient xotirasida, server o‘zgarishda xabar beradi.
- **Redis Query Engine / JSON / vektor to‘plamlari** — Redis 8 da asosiy tarkibda (qidiruv, vektorlar, 4-tom).
- **Keyspace notifications** — kalit tugaganda/o‘zgarganda hodisa.
- **`OBJECT FREQ`, `MEMORY USAGE`, `--bigkeys`, `HOTKEYS` (8.6)** — xotira va issiq kalitlar tahlili.
- **HyperLogLog** (`PFADD`/`PFCOUNT`) — taxminiy noyob sanoq (12 KB da millionlab).
:::

## Muqobillar

| Vosita | Qachon |
|---|---|
| **Ilova ichidagi LRU** (`lru-cache`) | Bitta nusxa yoki juda issiq, kichik ma’lumot; Redis oldida ikkinchi daraja |
| **Valkey** | Redis bilan mos, BSD litsenziya, bulut provayderlarida standart |
| **DragonflyDB, KeyDB, Garnet** | Redis protokoli, ko‘p oqimli; yuqori yuklama |
| **Memcached** | Faqat oddiy kesh, ko‘p oqimli; tuzilmalar yo‘q |
| **PostgreSQL** (`UNLOGGED` jadval, advisory qulf, `SKIP LOCKED` navbat) | Qo‘shimcha infratuzilmasiz kichik/o‘rta yuklama |
| **CDN / HTTP kesh** | Ommaviy, foydalanuvchiga bog‘liq bo‘lmagan javoblar (2-tom 3-bob) |

## Tipik xatolar

1. **Redis — yagona haqiqat manbai** (kesh yo‘qolsa ma’lumot ham yo‘qoladi).
2. **TTL’siz kesh kalitlari** — xotira to‘ladi, eski ma’lumot abadiy.
3. **Avval kesh, keyin baza** tartibi — eskirgan kesh.
4. **Bir xil TTL** — avalanche; jitter qo‘shing.
5. **Kalitda tenant/parametr yo‘q** — boshqa tashkilot ma’lumoti keshdan.
6. **`INCR` va `EXPIRE` alohida** — abadiy blok.
7. **Qulfni oddiy `DEL` bilan bo‘shatish** yoki to‘g‘rilikni Redis qulfiga ishonish.
8. **`KEYS *` production’da.**
9. **Navbat va kesh bitta Redis’da `allkeys-lru` bilan** — vazifalar o‘chib ketadi.
10. **`error` tinglovchisi yo‘q** — Redis uzilganda ilova yiqiladi.

## Xavfsizlik

- **Redis’ni internetga ochmang** (`6379`) — eng ko‘p buziladigan servislardan; faqat ichki tarmoq, `protected-mode yes`.
- **Parol va ACL:** ilova foydalanuvchisiga faqat kerakli buyruqlar va kalit prefikslari (`~taskflow:*`, `-flushall -config -keys`).
- **TLS** (`rediss://`) — tarmoq ichida ham, ayniqsa bulutda.
- **Keshdagi shaxsiy ma’lumot** — minimal, qisqa TTL; xotira dampi va zaxiralarda ham bor.
- **Kesh kalitiga foydalanuvchi matnini** to‘g‘ridan-to‘g‘ri qo‘shmang — uzunlikni cheklang yoki xeshlang (juda katta kalitlar, boshqa prefiksga “sakrash”).
- **Rate limit Redis ishlamaganda:** login va parol tiklash uchun **fail-closed** (rad etish yoki zaxira limit), oddiy o‘qishlar uchun **fail-open** — qarorni oldindan qiling.

::: new Redis va Valkey 2025–2026
- **Redis 8.0** (2025): AGPLv3 litsenziya varianti; JSON, qidiruv, vaqt qatorlari va ehtimollik tuzilmalari asosiy tarkibga kirdi; vektor to‘plamlari.
- **Redis 8.4:** `DELEX` va `SET … IFEQ` (shartli o‘chirish/yozish — qulflar Lua’siz), `MSETEX`, gibrid (matn + vektor) qidiruv.
- **Redis 8.6** (2026-fevral): `XADD … IDMP` (idempotent stream yozuvi), `allkeys-lrm`/`volatile-lrm` eviction, `HOTKEYS`, ko‘plab tezlik va xotira optimizatsiyalari.
- **Redis 8.8:** `INCREX` (rate limit uchun bitta atomar buyruq), yangi Array tuzilmasi, `XNACK`. Hozirgi versiya — **8.12** (2026-noyabr).
- **Valkey 9.0** (2025) va **9.1** (2026-may): kalit boshiga ~10% kam xotira, TLS sertifikatlarini avtomatik qayta yuklash, baza darajasidagi ACL, `CLUSTERSCAN`; Valkey Search 1.2 va GLIDE 2.4 klienti.
:::

## Mashqlar

Sandbox’da `import { createClient } from 'redis'` — **o‘quv Redis**: node-redis API’si (`get`, `set` + `EX/PX/NX`, `incr`, `expire`, `ttl`, `hSet`, `zAdd`, `zIncrBy`, `zRangeWithScores`, `multi()`, `sendCommand(['DELEX', …])` va boshqalar), ma’lumot xotirada, TTL `Date.now()` bo‘yicha — testlar `vi.useFakeTimers()` bilan vaqtni siljitadi. Hamma klientlar bitta “server”ni ko‘radi. Lua (`eval`) yo‘q.

:::: ex oson | Cache-aside
`getTask(id)` yozing: avval `task:{id}` kalitidan o‘qisin (JSON), bo‘lmasa `loadTask(id)` (sekin “baza”) dan olib, keshga **60 soniya** TTL bilan yozsin. `loadTask` `null` qaytarsa — keshlamasin va `null` qaytarsin.
::: ans
```js
async function getTask(id) {
  const key = `task:${id}`
  const hit = await redis.get(key)
  if (hit) return JSON.parse(hit)
  const task = await loadTask(id)
  if (task) await redis.set(key, JSON.stringify(task), { EX: 60 })
  return task
}
```
:::
::::

:::: ex o‘rta | Yozishda invalidatsiya
`renameTask(id, title)` yozing: avval “bazani” yangilasin (`saveTitle(id, title)`), keyin `task:{id}` kesh kalitini o‘chirsin. Keyingi `getTask(id)` yangi sarlavhani qaytarishi kerak. Nega tartib aynan shunday?
::: ans
```js
async function renameTask(id, title) {
  await saveTitle(id, title)          // 1) haqiqat manbai
  await redis.del(`task:${id}`)       // 2) eskirgan nusxani olib tashlash
}
```
Teskari tartibda (avval `del`, keyin baza) orada kelgan `getTask` eski qatorni bazadan o‘qib keshga qayta yozadi va TTL tugaguncha eski sarlavha ko‘rinadi.
:::
::::

:::: ex o‘rta | Belgilangan oyna limiti
`allow(userId)` — har foydalanuvchiga **60 soniyada 5 ta** so‘rov: `true`/`false`. Kalit: `rl:{userId}:{oyna raqami}` (`Math.floor(Date.now() / 60000)`), `INCR` va TTL — **bitta** `multi()` da (TTL birinchi so‘rovda yo‘qolib qolmasin).
::: ans
```js
async function allow(userId, limit = 5, windowSec = 60) {
  const win = Math.floor(Date.now() / (windowSec * 1000))
  const key = `rl:${userId}:${win}`
  const [count] = await redis.multi().incr(key).expire(key, windowSec).exec()
  return count <= limit
}
```
Kalitda oyna raqami bor — yangi oyna yangi kalit, eskisi TTL bilan o‘chadi. `EXPIRE` har safar chaqiriladi — bu oyna bo‘yicha zararsiz (kalit baribir oyna oxiridan oldin tugaydi).
:::
::::

:::: ex qiyin | Siljuvchi oyna
`allowSliding(userId, limit = 3, windowMs = 10000)`: oxirgi `windowMs` ichidagi so‘rovlar `limit` dan oshmasin. `ZSET` da har so‘rov — bali vaqt bo‘lgan a’zo; eskilarini `zRemRangeByScore` bilan olib tashlang, `zCard` bilan sanang. Rad etilgan so‘rov hisobga **qo‘shilmasin**. Kalitga TTL qo‘ying.
::: ans
```js
async function allowSliding(userId, limit = 3, windowMs = 10000) {
  const key = `rls:${userId}`
  const now = Date.now()
  const [, count] = await redis.multi()
    .zRemRangeByScore(key, 0, now - windowMs)
    .zCard(key)
    .exec()
  if (count >= limit) return false
  await redis.multi()
    .zAdd(key, { score: now, value: `${now}-${Math.random()}` })
    .pExpire(key, windowMs)
    .exec()
  return true
}
```
A’zo noyob bo‘lishi kerak (bir millisekundda ikki so‘rov) — tasodifiy qo‘shimcha. Haqiqiy Redis’da tekshirish va qo‘shish orasida poyga bor — production’da bularni bitta Lua skriptiga yoki `INCREX` ga o‘tkazish kerak.
:::
::::

:::: ex qiyin | Stampede’dan himoya
`getOrLoad(key, ttlSec, loader)`: kesh bo‘lsa — undan; bo‘lmasa `loader()` dan, keshga yozib. Bir vaqtda kelgan 10 ta so‘rov (`Promise.all`) uchun `loader` **bir marta** chaqirilsin (shu jarayon ichida single-flight); xatoda keyingi chaqiruv qayta urinsin.
::: ans
```js
const inflight = new Map()
async function getOrLoad(key, ttlSec, loader) {
  const hit = await redis.get(key)
  if (hit) return JSON.parse(hit)
  if (inflight.has(key)) return inflight.get(key)
  const p = (async () => {
    try {
      const value = await loader()
      await redis.set(key, JSON.stringify(value), { EX: ttlSec })
      return value
    } finally {
      inflight.delete(key)
    }
  })()
  inflight.set(key, p)
  return p
}
```
Bu bitta jarayon ichidagi himoya. Bir nechta server uchun — qisqa Redis qulfi (`SET lock:key NX PX`) bilan bitta yuklovchi va qolganlariga eski qiymatni qaytarish (stale-while-revalidate).
:::
::::

:::: ex o‘rta | Qulf va xavfsiz bo‘shatish
`acquire(name, ttlMs)` — `lock:{name}` ga tasodifiy token bilan `SET NX PX`; olinsa tokenni, aks holda `null` qaytarsin. `release(name, token)` — **faqat token mos bo‘lsa** o‘chirsin (`sendCommand(['DELEX', key, 'IFEQ', token])`), natija `true/false`.
::: ans
```js
async function acquire(name, ttlMs) {
  const token = crypto.randomUUID()
  const ok = await redis.set(`lock:${name}`, token, { NX: true, PX: ttlMs })
  return ok === 'OK' ? token : null
}
async function release(name, token) {
  return (await redis.sendCommand(['DELEX', `lock:${name}`, 'IFEQ', token])) === 1
}
```
:::
::::

:::: ex o‘rta | Haftalik reyting
`addXp(userId, xp)`, `top(n)` → `[{ userId, xp }]` (kamayish tartibida) va `rankOf(userId)` → 1 dan boshlanadigan o‘rin yoki `null`. Kalit: `lb:week`.
::: ans
```js
async function addXp(userId, xp) {
  return redis.zIncrBy('lb:week', xp, userId)
}
async function top(n) {
  const rows = await redis.zRangeWithScores('lb:week', 0, n - 1, { REV: true })
  return rows.map(r => ({ userId: r.value, xp: r.score }))
}
async function rankOf(userId) {
  const r = await redis.zRevRank('lb:week', userId)
  return r === null ? null : r + 1
}
```
Haftalik kalit odatda sanani o‘z ichiga oladi (`lb:2026-w49`) va hafta tugagach TTL bilan o‘chadi.
:::
::::

:::: ex o‘rta | Bekor qilingan token’lar
`revoke(jti, expUnix)` — `revoked:{jti}` ni token tugash vaqtigacha (`EXAT`) saqlasin; `isRevoked(jti)` — `true/false`. Token muddati o‘tgach kalit o‘zi yo‘qolishi kerak.
::: ans
```js
async function revoke(jti, expUnix) {
  await redis.set(`revoked:${jti}`, '1', { EXAT: expUnix })
}
async function isRevoked(jti) {
  return (await redis.exists(`revoked:${jti}`)) === 1
}
```
Muddati o‘tgan token baribir imzo tekshiruvida rad etiladi — shuning uchun undan keyin qora ro‘yxatda saqlash shart emas va xotira o‘z-o‘zidan tozalanadi.
:::
::::

:::: ex o‘rta | TaskFlow’da nimani keshlaysiz
TaskFlow endpoint’lari: 1) `GET /api/tasks/:id`; 2) `GET /api/projects/:id/stats` (og‘ir agregatsiya); 3) `GET /api/me` (foydalanuvchi va uning tashkilotlardagi rollari); 4) `GET /api/tasks?projectId=…&status=…&cursor=…`; 5) `GET /api/public/changelog` (hamma uchun bir xil). Har biri uchun: keshlaysizmi, qayerda (Redis, CDN, yo‘q), kalit, TTL va invalidatsiya.
::: ans
1) Odatda **yo‘q** — PK bo‘yicha o‘qish allaqachon tez; kesh faqat invalidatsiya xatolarini qo‘shadi. 2) **Ha, Redis**: `taskflow:org:{org}:project:{id}:stats:v1`, TTL 5 daqiqa + jitter, vazifa o‘zgarganda `DEL` (yoki qisqa TTL’ga tayanish — statistikaga 1–2 daqiqa kechikish odatda maqbul). 3) **Ehtiyotkorlik bilan**: rollar — ruxsatlarga ta’sir qiladi; keshlansa ham qisqa TTL (30–60 s) va rol o‘zgarganda `DEL taskflow:user:{id}:me`. 4) **Yo‘q** (yoki faqat birinchi sahifa juda qisqa TTL bilan): parametr kombinatsiyalari ko‘p, hit kam, invalidatsiya murakkab — indekslar va keyset (4-bob) yaxshiroq. 5) **CDN/HTTP**: `Cache-Control: public, max-age=300` + ETag; Redis shart emas.
:::
::::

:::: ex o‘rta | Redis tushib qoldi
Production’da Redis 3 daqiqaga ishlamay qoldi. TaskFlow’da undan kesh, login rate limit, bekor qilingan token’lar ro‘yxati va BullMQ navbati uchun foydalaniladi. Har biri uchun ilova o‘zini qanday tutishi kerak (fail-open yoki fail-closed) va buni kodda qanday tashkil qilasiz?
::: ans
**Kesh** — fail-open: xatoni log qilib to‘g‘ridan-to‘g‘ri bazadan o‘qish (bazaga yuklama oshadi — qisqa timeout va circuit breaker bilan). **Login rate limit** — fail-closed yoki zaxira: Redis’siz limitni butunlay o‘chirish brute-force’ga yo‘l ochadi; jarayon ichidagi vaqtinchalik limit (har nusxada) yoki login’ni vaqtincha rad etish (`503`). **Qora ro‘yxat** — xavf baholanadi: fail-closed (token tekshirib bo‘lmasa — rad) xavfsizroq, lekin hamma chiqib ketadi; ko‘pincha access token qisqa (15 daqiqa) bo‘lgani uchun fail-open + ogohlantirish tanlanadi. **Navbat** — producer `add()` xato bersa, so‘rov `503` yoki outbox (5-bob): vazifa bazada saqlanadi va Redis qaytgach yuboriladi. Kodda: har Redis chaqiruvi qisqa timeout bilan, xatolar ushlanadi va siyosat chaqiruv joyida aniq yozilgan; monitoringda Redis xatolari uchun alert.
:::
::::

::: q
1. Redis qaysi vazifalar uchun va nega asosiy baza sifatida emas?
2. Redis va Valkey farqi nima; ilova uchun bu nimani o‘zgartiradi?
3. `SET` ning `EX`, `NX`, `GET` parametrlari; nega TTL `SET` ning o‘zida beriladi?
4. Cache-aside qanday ishlaydi; nega yozishda avval baza, keyin keshni o‘chirish?
5. Stampede, avalanche va penetration nima va ularning yechimlari?
6. Uch rate limit algoritmini solishtiring.
7. Redis qulfini xavfsiz bo‘shatish qanday va nega to‘g‘rilik uchun u yetarli emas?
8. Pub/Sub, Streams va navbat farqi.
9. Eviction siyosatlari; kesh va navbat bitta Redis’da bo‘lsa nima bo‘ladi?
:::

::: src
- [Redis: Documentation](https://redis.io/docs/latest/)
- [Redis: What’s new in 8.6](https://redis.io/docs/latest/develop/whats-new/8-6/)
- [Redis: What’s new in 8.8](https://redis.io/docs/latest/develop/whats-new/8-8/)
- [Redis 8.12 release notes](https://redis.io/docs/latest/operate/oss_and_stack/stack-with-enterprise/release-notes/redisce/redisos-8.12-release-notes/)
- [Valkey 9.1 release (Linux Foundation)](https://www.linuxfoundation.org/press/valkey-enhances-efficiency-security-and-modular-performance-with-9.1-release-and-new-ecosystem-integrations)
- [node-redis](https://github.com/redis/node-redis)
- [Martin Kleppmann: How to do distributed locking](https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html)
:::
