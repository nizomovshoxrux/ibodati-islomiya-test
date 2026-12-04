---
num: 8
title: Navbatlar va fon vazifalari: BullMQ, pg-boss, outbox va idempotentlik
short: Navbatlar
en: Background jobs, retries, outbox and idempotent consumers
zone: teal
zonename: Kesh va navbat
roadmap: 11-hafta
time: 10–12 soat
versions: BullMQ 6.7 · pg-boss 12 · @nestjs/bullmq 12
lead: Foydalanuvchi “Eksport” tugmasini bosdi — 40 soniyalik ishni HTTP so‘rov ichida bajarsangiz, so‘rov timeout bo‘ladi, server band bo‘ladi, xato bo‘lsa hammasi yo‘qoladi. Email, webhook, eksport, rasm qayta ishlash, AI chaqiruvlari, tunda hisobot — bularning hammasi **fon vazifalari**: so‘rov ularni navbatga qo‘yadi va darhol javob qaytaradi, alohida **worker** jarayon esa bajaradi, xato bo‘lsa qayta uriniladi. Bob navbatning asosiy tushunchalarini, BullMQ 6 (Redis va endi PostgreSQL ustida) va pg-boss 12 ni, qayta urinish va backoff’ni, “kamida bir marta” yetkazishning oqibati — idempotentlikni, baza va navbatga birga yozish muammosi va **transactional outbox**’ni, worker’larni production’da yuritishni beradi. Mashqlar o‘quv BullMQ va sandbox’dagi PostgreSQL bilan.
---

## Nega fon vazifalari

**Vazifasi.** HTTP so‘rov tez (yuzlab millisekund) va ishonchli bo‘lishi kerak. Sekin, tashqi servisga bog‘liq yoki ko‘p resurs talab qiladigan ish so‘rovdan **ajratiladi**: so‘rov ishni tavsiflovchi kichik xabarni (**job**) navbatga yozadi, `202 Accepted` qaytaradi, worker esa uni o‘z tezligida bajaradi.

| Ish | Qayerda | Nega |
|---|---|---|
| Vazifani saqlash, ruxsat tekshiruvi | So‘rov ichida | Natija darhol kerak, tez |
| Taklif emaili, bildirishnoma | Navbat | SMTP sekin va ba’zan ishlamaydi — qayta urinish kerak |
| CSV/PDF eksport | Navbat + progress | Uzoq; foydalanuvchi holatni kuzatadi |
| Tashqi webhook (Slack, Telegram) | Navbat | Begona servis — timeout, 5xx, rate limit |
| AI xulosa (4-tom) | Navbat | Sekunddan minutgacha, qimmat, limitli |
| Eski sessiyalarni tozalash, kunlik hisobot | Rejalashtirilgan job | Vaqt bo‘yicha, bitta nusxada |

Navbat yana uchta narsa beradi: **yuklamani tekislash** (1000 ta so‘rov birdan kelsa, worker’lar ularni o‘z tezligida bajaradi), **izolyatsiya** (email servisi ishlamasa, API ishlayveradi) va **masshtab** (worker’lar sonini API’dan alohida oshirish).

**Asosiy kafolat — kamida bir marta (at-least-once).** Worker vazifani bajarib, “tayyor” deb belgilashga ulgurmay yiqilsa, vazifa qayta beriladi. Demak, **har bir handler takroriy bajarilishga chidamli** (idempotent) bo‘lishi kerak — bu bobning eng muhim g‘oyasi.

## Tushunchalar va vazifa hayoti

::: fig Vazifa holatlari: navbat, bajarish, qayta urinish va yakun
<!--dg:job_lifecycle-->
:::

- **Producer** — vazifani qo‘shadi (`queue.add`): odatda API.
- **Queue** — nomlangan navbat (`emails`, `exports`); vazifalar Redis yoki PostgreSQL’da saqlanadi.
- **Worker** — navbatdan vazifa oladi va **processor** funksiyasini chaqiradi; `concurrency` — bir vaqtda nechta.
- **Job** — `name`, `data` (JSON — `Date` satrga, `Map`/`class` yo‘qoladi), `opts` (urinishlar, kechiktirish, ustuvorlik), holat, `attemptsMade`, natija (`returnvalue`) yoki `failedReason`.
- **Holatlar:** `waiting` → `active` → `completed` | `failed`; `delayed` (kechiktirilgan yoki backoff kutyapti), `prioritized`.
- **Stalled** — worker vazifani olgan, lekin u “tirik”ligini bildirmay qo‘ydi (jarayon yiqildi yoki event loop bloklandi): vazifa boshqa worker’ga qayta beriladi.

## Vosita tanlash

| | **BullMQ + Redis** | **BullMQ 6 + PostgreSQL** | **pg-boss 12** |
|---|---|---|---|
| Saqlash | Redis (alohida servis) | Mavjud PostgreSQL (`bullmq` sxemasi) | Mavjud PostgreSQL (`pgboss` sxemasi) |
| Tezlik | Eng yuqori | Redis’dan ~1,5–2× kam (hujjat bo‘yicha) | O‘rtacha, ko‘p ilovalar uchun yetarli |
| Bazaviy tranzaksiyada qo‘shish | Yo‘q | Yo‘q (alohida ulanish) | **Ha** (`db: fromPrisma(tx)`) |
| Imkoniyatlar | Eng boy: flow’lar, rate limit, scheduler, dedup, metrikalar, dashboard’lar | BullMQ bilan bir xil API | Retry, DLQ, cron, policy’lar (singleton, stately), pub/sub, dashboard |
| Til | Node, Python, Elixir, Go, .NET, PHP, Rust | Shular | Node (+ SQL) |
| NestJS | `@nestjs/bullmq` | `@nestjs/bullmq` (`backendFactory`) | Qo‘lda provider |

**TaskFlow uchun:** Redis kesh va rate limit uchun baribir bor (7-bob) — **BullMQ + Redis** tabiiy tanlov. Redis’siz kichik loyihada — pg-boss (tranzaksiyada qo‘shish outbox’ni keraksiz qiladi) yoki BullMQ PostgreSQL backend’i (keyin Redis’ga bir qator bilan o‘tish mumkin).

## BullMQ: producer

::: api new Queue(name, { connection, defaultJobOptions }) ¦ bullmq 6
Navbatga ulanish. `connection` — Redis manzili (`{ host, port }` yoki `ioredis` klienti; BullMQ 6 da `ioredis` — alohida o‘rnatiladigan peer dependency). Bir xil nomli `Queue` va `Worker` bir navbatni ko‘radi — turli jarayonlarda va mashinalarda ham.

```ts
import { Queue } from 'bullmq'

export const emailQueue = new Queue('emails', {
  connection: { host: 'redis', port: 6379 },
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: 'exponential', delay: 1000 },     // 1 s, 2 s, 4 s, 8 s
    removeOnComplete: { count: 1000 },                 // oxirgi 1000 tasi qoladi
    removeOnFail: { age: 7 * 24 * 3600 },              // xatolar — 7 kun
  },
})
```

**Qachon:** har navbat uchun bitta obyekt (Nest’da — `BullModule.registerQueue`). **Tipik xato:** `removeOnComplete` siz — tugagan vazifalar Redis’da cheksiz yig‘iladi; navbat nomida `:` — BullMQ ruxsat bermaydi.
:::

::: api queue.add(name, data, opts?) ¦ bullmq 6
Vazifa qo‘shadi va `Job` qaytaradi. Asosiy `opts`: `attempts`, `backoff` (`{ type: 'fixed' | 'exponential', delay, jitter }`), `delay` (ms), `priority` (1 — eng yuqori; berilmagan vazifalar ustuvorlilardan oldin), `jobId` (o‘z id’ingiz — bor bo‘lsa yangisi qo‘shilmaydi), `deduplication: { id, ttl? }`, `removeOnComplete`/`removeOnFail`, `lifo`.

```ts
// taklif emaili: bitta foydalanuvchiga bitta — qayta bosilsa ham
await emailQueue.add('invite', { inviteId: invite.id, to: invite.email }, { jobId: `invite-${invite.id}` })

// eksport: tashkilot uchun bitta kutilayotgan eksport, pullik tarifga ustuvorlik
await exportQueue.add('csv', { orgId, projectId }, {
  deduplication: { id: `export-${orgId}` },
  priority: org.plan === 'pro' ? 1 : 10,
})
```

**`jobId` va `deduplication` farqi:** `jobId` — shu id’li vazifa **saqlanib turgan** ekan (hatto tugagan bo‘lsa ham, `removeOnComplete` o‘chirmaguncha), yangisi qo‘shilmaydi. `deduplication` (oddiy rejim) — faqat oldingi vazifa **tugaguncha**; `ttl` bilan — berilgan vaqt davomida.

**Tipik xato:** `jobId` sifatida butun son (`42`) yoki `:` li satr — BullMQ xato beradi (`invite-42` yozing); `data` ga katta obyekt (butun fayl, 5 MB JSON) — faqat id’lar, qolgani worker’da bazadan o‘qiladi.
:::

## BullMQ: worker

::: api new Worker(name, processor, { connection, concurrency, limiter }) ¦ bullmq 6
Navbatdagi vazifalarni bajaradi. `processor(job)` — async funksiya: qaytargan qiymati `returnvalue` ga yoziladi, xato otsa — urinish muvaffaqiyatsiz (qolgan urinish bo‘lsa, backoff’dan keyin qayta). `concurrency` — bitta worker bir vaqtda nechta vazifa bajaradi (I/O ishlari uchun 5–50). `limiter: { max, duration }` — navbat bo‘yicha tezlik chegarasi (masalan, tashqi API: soniyasiga 10 ta).

```ts
import { Worker, UnrecoverableError } from 'bullmq'

const worker = new Worker('emails', async job => {
  const invite = await invites.findById(job.data.inviteId)
  if (!invite) throw new UnrecoverableError('Taklif o‘chirilgan')   // qayta urinish befoyda
  if (invite.sentAt) return { skipped: true }                       // takroriy bajarilish — idempotent
  const { messageId } = await mailer.send(invite.email, 'TaskFlow’ga taklif', render(invite))
  await invites.markSent(invite.id, messageId)
  return { messageId }
}, { connection, concurrency: 10, limiter: { max: 50, duration: 1000 } })

worker.on('failed', (job, err) => logger.warn({ jobId: job?.id, attempt: job?.attemptsMade, err }, 'email xatosi'))
worker.on('error', err => logger.error({ err }, 'worker xatosi'))
```

**`UnrecoverableError`** — urinishlar qolgan bo‘lsa ham darhol `failed`: noto‘g‘ri ma’lumot, o‘chirilgan obyekt, 4xx javob. **Hodisalar:** `active`, `progress`, `completed`, `failed` (har muvaffaqiyatsiz urinishda), `drained`, `error`. Boshqa jarayondan kuzatish — `QueueEvents`.

**Tipik xato:** processor’da `throw 'matn'` — `Error` obyekti oting; CPU’ni uzoq band qiladigan ish (katta PDF, rasm) — event loop bloklanadi, vazifa “stalled” bo‘lib boshqa worker’da **ikkinchi marta** boshlanadi (sandboxed processor yoki worker thread’da bajaring).
:::

::: api job.updateProgress(n) · QueueEvents · job.waitUntilFinished(events) ¦ bullmq 6
Uzoq vazifa holatini bildirish: worker `updateProgress(45)` chaqiradi, API `queue.getJob(id)` bilan `progress` va holatni o‘qib, frontendga beradi (polling yoki SSE/WebSocket). `QueueEvents` — navbat hodisalarini istalgan jarayonda tinglash.

```ts
// worker
for (const [i, chunk] of chunks.entries()) {
  await writeChunk(chunk)
  await job.updateProgress(Math.round(((i + 1) / chunks.length) * 100))
}
// API: GET /api/exports/:jobId
const job = await exportQueue.getJob(id)
return { state: await job.getState(), progress: job.progress, url: job.returnvalue?.url }
```
:::

### Rejalashtirilgan vazifalar

`@nestjs/schedule` ning `@Cron()` i **har bir nusxada** ishlaydi: API 3 ta replikada bo‘lsa, tungi hisobot 3 marta yuboriladi. Ikki yechim: Redis qulfi (7-bob) yoki navbatning o‘z scheduler’i — u ishni bitta vazifa qilib navbatga qo‘yadi, bajaradigan esa bitta worker:

```ts
// ilova ishga tushganda (har nusxa chaqirsa ham — bitta scheduler, “upsert”)
await maintenanceQueue.upsertJobScheduler(
  'cleanup-sessions',
  { pattern: '0 0 3 * * *', tz: 'Asia/Tashkent' },          // har kuni 03:00 (soniya maydoni bilan)
  { name: 'cleanup-sessions', data: { olderThanDays: 30 }, opts: { removeOnComplete: true } },
)
```

BullMQ 6 da eski `repeat` opsiyasi va `getRepeatableJobs()` olib tashlangan — faqat **job scheduler**’lar (`upsertJobScheduler`, `removeJobScheduler`).

## NestJS bilan

```ts
// app.module.ts
@Module({
  imports: [
    BullModule.forRoot({ connection: { url: env.REDIS_URL } }),
    BullModule.registerQueue({ name: 'emails' }, { name: 'exports' }),
  ],
})
export class AppModule {}

// invites.service.ts — producer
@Injectable()
export class InvitesService {
  constructor(@InjectQueue('emails') private readonly emails: Queue) {}
  async invite(dto: InviteDto) {
    const invite = await this.repo.create(dto)
    await this.emails.add('invite', { inviteId: invite.id }, { jobId: `invite-${invite.id}` })
    return invite
  }
}

// emails.processor.ts — worker
@Processor('emails', { concurrency: 10 })
export class EmailsProcessor extends WorkerHost {
  async process(job: Job<{ inviteId: string }>) {
    switch (job.name) {
      case 'invite': return this.sendInvite(job.data.inviteId)
      default: throw new UnrecoverableError(`Noma’lum vazifa: ${job.name}`)
    }
  }
  @OnWorkerEvent('failed')
  onFailed(job: Job, err: Error) { this.logger.warn({ jobId: job.id, err }, 'email xatosi') }
}
```

**Worker’ni alohida jarayonda ishga tushiring:** bir kod bazasi, ikki kirish nuqtasi — `main.ts` (HTTP) va `main.worker.ts` (`NestFactory.createApplicationContext(WorkerModule)`, HTTP’siz). Docker Compose’da — ikki servis, bitta image (9-bob). Shunda og‘ir eksport API javoblarini sekinlashtirmaydi va worker’lar sonini alohida o‘zgartirish mumkin. PostgreSQL backend’i uchun: `BullModule.forRoot({ connection: env.DATABASE_URL, backendFactory: createPostgresBackend })`.

## Qayta urinish va backoff

Xatolar ikki xil: **vaqtinchalik** (timeout, `503`, `429`, ulanish uzildi) — qayta urinish yordam beradi; **doimiy** (`400`, `404`, validatsiya, o‘chirilgan obyekt) — 100 marta urinsangiz ham bir xil. Birinchisi — oddiy `Error` (navbat qayta uradi), ikkinchisi — `UnrecoverableError`.

**Exponential backoff** — har urinishdan keyin kutish ikki baravar: `delay × 2^(urinish − 1)`, yuqori chegara bilan. **Jitter** — kutishga tasodifiylik: 1000 ta vazifa bir vaqtda yiqilgan bo‘lsa (tashqi servis 1 daqiqa ishlamadi), ular bir vaqtda qayta urib servisni yana yiqitmasin. Keng tarqalgan variant — **full jitter**: `random(0, min(cap, base × 2^n))`.

| Urinish | Fixed 5 s | Exponential (1 s) | Exp. + full jitter |
|---|---|---|---|
| 2 | 5 s | 1 s | 0–1 s |
| 3 | 5 s | 2 s | 0–2 s |
| 5 | 5 s | 8 s | 0–8 s |
| 8 | 5 s | 64 s | 0–64 s |

**`429 Retry-After`** — tashqi API qachon qayta urishni aytsa, o‘sha vaqtni ishlating (BullMQ’da `settings.backoffStrategy` yoki `job.moveToDelayed`). **Urinishlar soni** — vazifaning qiymatiga qarab: email — 5–8 (bir necha soat ichida), to‘lov webhook’i — 10+ (bir necha kun), AI xulosa — 2–3.

### Yakuniy xato va DLQ

Barcha urinishlar tugagan vazifa — **dead letter**: uni yo‘qotmaslik, ko‘rish, sababini tuzatib qayta yuborish kerak. BullMQ’da `failed` holati shu vazifani bajaradi (`removeOnFail` bilan bir necha kun saqlang), dashboard (Bull Board, Taskforce.sh) orqali ko‘riladi va `job.retry()` bilan qayta yuboriladi. pg-boss’da navbatga `deadLetter: 'emails-dlq'` beriladi — tugagan vazifa o‘sha navbatga ko‘chadi. **Monitoring:** `failed` soni o‘sishi va **eng eski kutayotgan vazifa yoshi** — eng foydali ikki alert (12-bob).

## Idempotentlik

At-least-once yetkazishda bir vazifa ikki marta bajarilishi **normal holat**: worker email yubordi, lekin `completed` deb belgilashdan oldin konteyner o‘chirildi → vazifa qayta beriladi. Bunga uch qatlamda javob beriladi:

1. **Producer:** bir hodisa — bitta vazifa (`jobId: invite-${id}`, `deduplication`).
2. **Handler’ning o‘zi idempotent:** “holatni o‘rnatish” “o‘zgartirish”dan yaxshi (`status = 'sent'` — ha, `count = count + 1` — yo‘q); bajarilganini tekshirish (`if (invite.sentAt) return`); `INSERT … ON CONFLICT DO NOTHING`.
3. **Qayta ishlangan xabarlar jadvali:** `processed_messages (id PRIMARY KEY)` — xabar id’si **biznes o‘zgarish bilan bitta tranzaksiyada** yoziladi; ikkinchi marta `INSERT` konflikt beradi va handler hech narsa qilmaydi.

Tashqi API’lar uchun — ularning **idempotency key**’i (`Idempotency-Key: job-${job.id}` — to‘lov tizimlari ikkinchi so‘rovni yangi to‘lov deb hisoblamaydi). Email’ni to‘liq idempotent qilib bo‘lmaydi (yuborildi, lekin belgilashga ulgurmadi) — kamdan-kam takror maqbul, yo‘qolish esa yo‘q.

## Transactional outbox

::: fig Dual write muammosi va outbox: bitta tranzaksiya, keyin relay
<!--dg:outbox-->
:::

**Dual write muammosi:** “vazifani bazaga yozish” va “navbatga hodisa qo‘shish” — ikki xil tizim. Har qanday tartibda ikkinchisi yiqilishi mumkin: baza `COMMIT` bo‘ldi, `queue.add` — Redis ishlamadi → hodisa yo‘qoldi; yoki avval `add`, keyin tranzaksiya `ROLLBACK` → worker mavjud bo‘lmagan vazifa haqida xabar oladi.

**Outbox:** hodisa navbatga emas, **o‘sha tranzaksiyada** bazadagi `outbox` jadvaliga yoziladi — ikkalasi birga saqlanadi yoki birga bekor bo‘ladi. Alohida **relay** jarayoni `outbox` dan yuborilmaganlarini o‘qiydi, navbatga/brokerga yuboradi va `published_at` ni belgilaydi. Relay yiqilsa — keyingi safar qayta yuboradi (yana at-least-once → iste’molchi idempotent).

```sql
CREATE TABLE outbox (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_type   text  NOT NULL,              -- 'task.created'
  payload      jsonb NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  attempts     int NOT NULL DEFAULT 0,
  last_error   text
);
CREATE INDEX outbox_unpublished ON outbox (id) WHERE published_at IS NULL;
```

```ts
// so‘rov ichida — bitta tranzaksiya
await prisma.$transaction(async tx => {
  const task = await tx.task.create({ data })
  await tx.outbox.create({ data: { eventType: 'task.created', payload: { taskId: task.id, orgId } } })
})

// relay (worker jarayonida, har soniya yoki LISTEN/NOTIFY bilan)
const rows = await tx.$queryRaw`SELECT * FROM outbox WHERE published_at IS NULL
                                ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED`
for (const r of rows) {
  await eventsQueue.add(r.eventType, r.payload, { jobId: `outbox-${r.id}` })   // takror bo‘lsa ham bitta job
  await tx.outbox.update({ where: { id: r.id }, data: { publishedAt: new Date() } })
}
```

**Qisqa yo‘l — pg-boss:** vazifa PostgreSQL’da, shuning uchun uni **biznes tranzaksiyasining o‘zida** qo‘shish mumkin — outbox jadvali va relay kerak emas:

```ts
import { PgBoss, fromPrisma } from 'pg-boss'

await prisma.$transaction(async tx => {
  const task = await tx.task.create({ data })
  await boss.send('task-created', { taskId: task.id }, { db: fromPrisma(tx) })   // COMMIT bo‘lsa — vazifa ham
})
```

**Qachon outbox:** hodisalar boshqa servislarga, Kafka/RabbitMQ’ga yoki Redis’dagi navbatga ketadi va yo‘qolishi qabul qilinmaydi (to‘lov, audit, integratsiyalar). Kichik, “yo‘qolsa ham mayli” ishlar (bildirishnoma) uchun `COMMIT` dan keyin oddiy `queue.add` + monitoring ko‘pincha yetarli.

## Worker’lar production’da

- **Graceful shutdown:** `SIGTERM` (deploy, masshtab kamaytirish) kelganda `await worker.close()` — yangi vazifa olinmaydi, faol vazifalar tugaydi. Docker/Kubernetes’da `stop_grace_period`/`terminationGracePeriodSeconds` eng uzun vazifadan katta bo‘lsin; juda uzun ishlarni bo‘laklarga bo‘ling.
- **Stalled vazifalar:** worker har ~15 soniyada qulfni yangilaydi (`lockDuration` standart 30 s); yangilanmasa vazifa “stalled” deb boshqa worker’ga beriladi (`maxStalledCount` dan oshsa — `failed`). Sabab ko‘pincha — event loop’ni bloklovchi sinxron ish.
- **Timeout:** tashqi chaqiruvlarga `AbortSignal.timeout(10_000)`; vazifa cheksiz osilib qolmasin.
- **Redis sozlamasi:** `maxmemory-policy noeviction` (vazifalar jim o‘chmasin), persistence (AOF), `ioredis` da `maxRetriesPerRequest: null` (worker ulanishi uchun BullMQ talabi).
- **Retention:** `removeOnComplete`/`removeOnFail` — aks holda xotira/jadval o‘sadi.
- **Kuzatuv:** navbat chuqurligi (`getJobCounts`), eng eski `waiting` vazifa yoshi, `failed` tezligi, bajarilish vaqti (p95); OpenTelemetry — BullMQ’ning telemetriya interfeysi va `bullmq-otel` paketi (12-bob). Dashboard: Bull Board (`@bull-board/nestjs`), pg-boss uchun `@pg-boss/dashboard` — faqat admin’ga, auth ortida.
- **Masshtab:** worker replikalari soni × `concurrency` = parallel vazifalar; tashqi API limitlari va baza ulanishlari (pool) shunga mos bo‘lsin.

::: rare
- **Flow’lar** (`FlowProducer`) — ota-bola vazifalar: bolalar tugagach ota bajariladi (masalan, 10 ta bo‘lak eksport → birlashtirish). [Hujjat](https://docs.bullmq.io/guide/flows)
- **Sandboxed processor** — processor alohida jarayon/worker thread’da (fayl yo‘li bilan), CPU-og‘ir ishlar uchun.
- **Guruhlar va batch’lar** — BullMQ Pro (tijoriy): tenant bo‘yicha adolatli taqsimlash.
- **BullMQ Relay** (6.4, eksperimental) — jarayonlar orasida mavzu bo‘yicha xabarlar (progress, kesh invalidatsiyasi) navbat ombori orqali.
- **pg-boss policy’lari:** `singleton`, `stately`, `exclusive`, `key_strict_fifo` — navbat darajasida takrorlarni va tartibni boshqarish.
- **Temporal / Restate / Inngest** — uzoq, ko‘p bosqichli **workflow**’lar (kunlar davom etadigan jarayonlar, kompensatsiyalar, saga).
- **CDC (Debezium)** — outbox relay o‘rniga WAL’dan o‘qib Kafka’ga uzatish.
:::

## Muqobillar

| Vosita | Qachon |
|---|---|
| **BullMQ + Redis** | Node’da standart: tez, boy imkoniyatlar, katta ekotizim |
| **BullMQ + PostgreSQL** (6.0+) | Redis’siz, lekin BullMQ API’si va tillar ekotizimi kerak |
| **pg-boss** | PostgreSQL ichida, tranzaksiyada qo‘shish; o‘rta yuklama |
| **Graphile Worker** | PostgreSQL, juda past kechikish (LISTEN/NOTIFY), SQL’dan ham qo‘shish |
| **RabbitMQ, NATS JetStream** | Servislararo xabar almashish, murakkab marshrutlash |
| **Kafka / Redpanda** | Hodisalar oqimi, qayta o‘qish, juda katta hajm, analitika |
| **AWS SQS, Google Cloud Tasks** | Boshqariladigan, infratuzilmasiz; bulutga bog‘lanish |
| **Temporal, Inngest** | Uzoq workflow’lar, holatli jarayonlar |

## Tipik xatolar

1. **Sekin ishni so‘rov ichida bajarish** (email, eksport, AI) — timeout va zanjirli yiqilishlar.
2. **Handler idempotent emas** — takroriy bajarilishda ikki email, ikki to‘lov.
3. **Dual write** — `COMMIT` va `queue.add` orasida hodisa yo‘qoladi.
4. **`data` da butun obyekt** — eskirgan nusxa va katta xabarlar; id yuboring.
5. **Doimiy xatoni qayta urish** — `404`/validatsiya uchun `UnrecoverableError`.
6. **Jitter’siz bir xil backoff** — tiklangan servisni yana yiqitish.
7. **`removeOnComplete` yo‘q** — Redis xotirasi to‘ladi.
8. **Graceful shutdown yo‘q** — deploy’da yarim bajarilgan vazifalar.
9. **`@Cron()` ko‘p replikada** — ish N marta bajariladi.
10. **Navbat Redis’ida `allkeys-lru`** — vazifalar jim yo‘qoladi; `failed` va navbat yoshi kuzatilmaydi.

## Xavfsizlik

- **Navbat ma’lumoti — ishonchsiz kirish:** worker `data` ni validatsiya qilsin (Zod), ruxsatlarni **qayta** tekshirsin (vazifa qo‘shilgandan keyin foydalanuvchi o‘chirilgan yoki roli o‘zgargan bo‘lishi mumkin).
- **Maxfiy ma’lumot `data` da emas:** token, parol, to‘liq karta raqami — Redis’da, log’da, dashboard’da ko‘rinadi. Id yuboring, maxfiyni worker o‘zi oladi.
- **Tenant izolyatsiyasi:** `orgId` ni vazifaga qo‘shing va worker’da RLS kontekstini o‘rnating (5-bob) — worker ham ilova kabi ruxsatlar bilan ishlaydi.
- **Dashboard’lar** (Bull Board, pg-boss dashboard) — faqat admin rolida, auth ortida; ular orqali vazifani qayta yuborish yoki o‘chirish mumkin.
- **Webhook yuborishda** (foydalanuvchi bergan URL) — SSRF: ichki manzillarni (`localhost`, `169.254.169.254`, `10.0.0.0/8`) bloklang, timeout va javob hajmi chegarasi, imzo (`HMAC`) bilan yuboring.
- **Resurs chegaralari:** `concurrency`, `limiter`, xotira — bitta tenant ming vazifa bilan hammani bloklamasin (navbatni tenant bo‘yicha cheklash yoki ustuvorlik).

::: new BullMQ, pg-boss va NestJS 2025–2026
- **BullMQ 6.0** (2026-iyul): **almashtiriladigan backend’lar** — Redis va **PostgreSQL** (`createPostgresBackend`, `runMigrations`, `withBackend`); `ioredis` endi ixtiyoriy peer dependency; eski `repeat` opsiyasi va repeatable API olib tashlandi (faqat job scheduler’lar); `debounce` o‘rniga `deduplication`; `Job#discard()` o‘rniga `UnrecoverableError`; `paused` holati olib tashlandi.
- **BullMQ 6.4** — eksperimental **Relay** (jarayonlararo xabarlar); **6.6** — deduplication uchun `schedule` opsiyasi; **6.7** — vaqtgacha bo‘lgan kechiktirilgan vazifalarni sanash. Hozirgi versiya — **6.7.10**.
- **@nestjs/bullmq 12** (2026-avgust): NestJS 12 va BullMQ 6, `backendFactory` opsiyasi.
- **pg-boss 12** (2025-noyabrdan; hozir 12.40): Node 22.12+, ESM (`import { PgBoss } from 'pg-boss'`), tranzaksiya adapterlari (`fromPrisma`, `fromDrizzle`, `fromKysely`, `fromKnex`), PGlite adapteri, `@pg-boss/dashboard`, CLI va OpenTelemetry.
- **Redis 8.6** `XADD … IDMP` — Redis Streams’ga idempotent yozish (7-bob).
:::

## Mashqlar

Sandbox’da `import { Queue, Worker, QueueEvents, UnrecoverableError } from 'bullmq'` — **o‘quv BullMQ**: navbatlar xotirada (Redis kerak emas), API BullMQ 6 niki: `add` + `attempts`/`backoff`/`delay`/`priority`/`jobId`/`deduplication`, `Worker` + `concurrency`, hodisalar, `getJob`, `getJobCounts`, `upsertJobScheduler` (`every`). Vaqt `setTimeout` bo‘yicha — testlar `vi.useFakeTimers()` va `vi.advanceTimersByTimeAsync()` bilan siljitadi. Outbox va idempotentlik mashqlarida — sandbox’dagi PostgreSQL (`db.query`, `db.transaction`).

:::: ex oson | Taklif emaili navbatga
`enqueueInvite(invite)` yozing: `emails` navbatiga `invite` nomli vazifa, `data` — faqat `{ inviteId }`, `attempts: 5`, exponential backoff 1000 ms bilan, `jobId` — `invite-{id}` (ikki marta chaqirilsa ham bitta vazifa). Natija — `Job`.
::: ans
```js
const emails = new Queue('emails', { connection })
async function enqueueInvite(invite) {
  return emails.add('invite', { inviteId: invite.id }, {
    jobId: `invite-${invite.id}`,
    attempts: 5,
    backoff: { type: 'exponential', delay: 1000 },
  })
}
```
`data` ga email va matn emas, id yoziladi — worker taklifni bazadan o‘qiydi (o‘chirilgan yoki allaqachon yuborilgan bo‘lsa — biladi). `jobId` da `:` va sof son bo‘lmasin.
:::
::::

:::: ex o‘rta | Email worker
`startEmailWorker()` — `emails` navbati uchun `Worker`, `concurrency: 5`. Processor: `invites.get(job.data.inviteId)`; yo‘q bo‘lsa — `UnrecoverableError` (qayta urinish befoyda); `sentAt` bor bo‘lsa — `{ skipped: true }`; aks holda `mailer.send(email)` (ba’zan xato beradi — navbat qayta uradi), so‘ng `sentAt` ni belgilab `{ messageId }` qaytaring.
::: ans
```js
function startEmailWorker() {
  return new Worker('emails', async job => {
    const invite = invites.get(job.data.inviteId)
    if (!invite) throw new UnrecoverableError(`Taklif yo‘q: ${job.data.inviteId}`)
    if (invite.sentAt) return { skipped: true }
    const { messageId } = await mailer.send(invite.email)
    invite.sentAt = Date.now()
    return { messageId }
  }, { connection, concurrency: 5 })
}
```
`sentAt` tekshiruvi — idempotentlik: vazifa qayta berilsa ikkinchi email ketmaydi. Haqiqiy loyihada `sentAt` bazada, `UPDATE … WHERE sent_at IS NULL` bilan.
:::
::::

:::: ex o‘rta | Backoff va qayta urinish qarori
Ikki funksiya: `retryDelay(attempt, { base = 1000, cap = 60000 } = {}, rand = Math.random)` — **full jitter**: `Math.floor(rand() * min(cap, base * 2^(attempt − 1)))`; va `isRetryable(err)` — `err.status` 429 yoki 5xx, yoki `err.code` `ECONNRESET`/`ETIMEDOUT` bo‘lsa `true`, boshqa 4xx — `false`, status ham kod ham yo‘q — `true` (noma’lum — vaqtinchalik deb hisoblaymiz).
::: ans
```js
function retryDelay(attempt, { base = 1000, cap = 60000 } = {}, rand = Math.random) {
  const exp = Math.min(cap, base * 2 ** (attempt - 1))
  return Math.floor(rand() * exp)
}

function isRetryable(err) {
  if (err.code === 'ECONNRESET' || err.code === 'ETIMEDOUT') return true
  if (typeof err.status === 'number') return err.status === 429 || err.status >= 500
  return true
}
```
:::
::::

:::: ex qiyin | Outbox
Jadvallar tayyor. `createTask(title)` — bitta tranzaksiyada `tasks` ga qator va `outbox` ga `task.created` hodisasi (`payload: { taskId, title }`), natija — yangi `id`. `relayOnce(publish, limit = 10)` — yuborilmagan hodisalarni `id` tartibida (`FOR UPDATE SKIP LOCKED`) olib, har biri uchun `await publish(row)` va `published_at = now()`; `publish` xato bersa — `attempts + 1`, `last_error` va **to‘xtash** (tartib buzilmasin). Natija — yuborilganlar soni.
::: ans
```js
async function createTask(title) {
  return db.transaction(async tx => {
    const { rows } = await tx.query('INSERT INTO tasks (title) VALUES ($1) RETURNING id', [title])
    const id = rows[0].id
    await tx.query("INSERT INTO outbox (event_type, payload) VALUES ('task.created', $1)",
      [JSON.stringify({ taskId: id, title })])
    return id
  })
}

async function relayOnce(publish, limit = 10) {
  return db.transaction(async tx => {
    const { rows } = await tx.query(
      `SELECT id, event_type, payload FROM outbox
       WHERE published_at IS NULL ORDER BY id LIMIT $1 FOR UPDATE SKIP LOCKED`, [limit])
    let sent = 0
    for (const row of rows) {
      try {
        await publish(row)
      } catch (e) {
        await tx.query('UPDATE outbox SET attempts = attempts + 1, last_error = $2 WHERE id = $1', [row.id, e.message])
        break
      }
      await tx.query('UPDATE outbox SET published_at = now() WHERE id = $1', [row.id])
      sent++
    }
    return sent
  })
}
```
`publish` va `published_at` orasida yiqilish — hodisa qayta yuboriladi (at-least-once). Shuning uchun navbatga `jobId: outbox-{id}` bilan qo‘shiladi va iste’molchi idempotent.
:::
::::

:::: ex qiyin | Idempotent iste’molchi
`handlePayment(msg)` — `{ id, orderId, amount }` xabari bir necha marta kelishi mumkin. Bitta tranzaksiyada: `processed_messages` ga `msg.id` (`ON CONFLICT DO NOTHING`); yozilmasa — `'duplicate'`; yozilsa — buyurtmaga `paid_amount + amount` va `status = 'paid'`, natija `'processed'`. Buyurtma topilmasa — xato otsin (tranzaksiya bekor, xabar keyin qayta ishlanadi).
::: ans
```js
async function handlePayment(msg) {
  return db.transaction(async tx => {
    const ins = await tx.query(
      'INSERT INTO processed_messages (id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING id', [msg.id])
    if (ins.rowCount === 0) return 'duplicate'
    const upd = await tx.query(
      "UPDATE orders SET paid_amount = paid_amount + $2, status = 'paid' WHERE id = $1", [msg.orderId, msg.amount])
    if (upd.rowCount === 0) throw new Error(`Buyurtma yo‘q: ${msg.orderId}`)
    return 'processed'
  })
}
```
Kalit — `processed_messages` yozuvi va biznes o‘zgarish **bitta tranzaksiyada**: biri bo‘lib, ikkinchisi bo‘lmasligi mumkin emas. Tekshirish (`SELECT`) va yozishni alohida qilish — ikki parallel nusxa ikkalasi ham “yangi” deb o‘ylaydi.
:::
::::

:::: ex o‘rta | Eksport: dedup va ustuvorlik
`requestExport(org)` — `exports` navbatiga `csv` vazifasi, `data: { orgId }`; tashkilot uchun kutilayotgan yoki bajarilayotgan eksport bo‘lsa yangisi qo‘shilmasin (`deduplication: { id: 'export-{orgId}' }`), tugagach yana mumkin; `pro` tarif — `priority: 1`, qolganlar — `10`.
::: ans
```js
const exportsQ = new Queue('exports', { connection })
async function requestExport(org) {
  return exportsQ.add('csv', { orgId: org.id }, {
    deduplication: { id: `export-${org.id}` },
    priority: org.plan === 'pro' ? 1 : 10,
  })
}
```
`jobId` bu yerda mos emas: tugagan vazifa saqlanib turganda (`removeOnComplete` o‘chirmaguncha) yangi eksportni ham bloklaydi. Deduplication oddiy rejimda faqat vazifa tugaguncha amal qiladi.
:::
::::

:::: ex o‘rta | Bitta nusxada rejalashtirish
Starter’da har API nusxasi `setInterval` bilan har soatda `cleanup` vazifasini qo‘shadi — 3 nusxada ish 3 marta bajariladi. `scheduleCleanup(queue)` ni `upsertJobScheduler('cleanup-sessions', { every: 3_600_000 }, { name: 'cleanup', data: { olderThanDays: 30 } })` bilan qayta yozing — necha nusxa chaqirsa ham bitta scheduler.
::: ans
```js
async function scheduleCleanup(queue) {
  await queue.upsertJobScheduler(
    'cleanup-sessions',
    { every: 3_600_000 },
    { name: 'cleanup', data: { olderThanDays: 30 }, opts: { removeOnComplete: true } },
  )
}
```
Production’da aniq vaqt uchun `{ pattern: '0 0 3 * * *', tz: 'Asia/Tashkent' }`. Scheduler id’si bir xil — “upsert” mavjudini yangilaydi, yangisini yaratmaydi.
:::
::::

:::: ex o‘rta | Qaysi ish qayerda
TaskFlow amallari: 1) vazifa yaratish; 2) tayinlanganga email; 3) loyihani PDF’ga eksport (30–60 s); 4) Slack webhook’i (foydalanuvchi bergan URL); 5) har kecha muddati o‘tgan vazifalar haqida xulosa; 6) to‘lov provayderidan kelgan webhook (`payment.succeeded`); 7) vazifa matnidan AI xulosa. Har biri uchun: so‘rov ichida, navbat yoki scheduler; urinishlar/backoff; idempotentlik qanday ta’minlanadi.
::: ans
1) **So‘rov ichida** (+ outbox’ga `task.created`). 2) **Navbat**: `jobId: assign-email-{taskId}-{assigneeId}`, 5 urinish, exponential; worker `notifications` jadvalida yuborilganini belgilaydi. 3) **Navbat + progress**: `deduplication` (tashkilot bo‘yicha), 2–3 urinish, natija — fayl URL’i; idempotent — bir xil fayl nomi, qayta yozish xavfsiz. 4) **Navbat**: `limiter` (Slack limitlari), 8 urinish + jitter, `404/410` → `UnrecoverableError` va integratsiyani o‘chirish; SSRF himoyasi. 5) **Job scheduler** (`pattern`, `tz: 'Asia/Tashkent'`), bitta vazifa; idempotent — `digest_sent (user_id, date)` unikal kaliti. 6) **So‘rov ichida faqat qabul**: imzoni tekshirish, `processed_messages` ga `event.id`, `200` qaytarish; og‘ir ish — navbatga; provayder qayta yuborsa — `duplicate`. 7) **Navbat**: 2–3 urinish, `429` da `Retry-After`; natija bazada, `content_hash` bo‘yicha — matn o‘zgarmagan bo‘lsa qayta chaqirilmaydi (4-tom).
:::
::::

:::: ex qiyin | Deploy paytida yo‘qolgan va takrorlangan email’lar
Har deploy’dan keyin foydalanuvchilar ba’zan bir xil taklifni ikki marta oladi, ba’zan esa umuman olmaydi. Worker konteyneri `docker compose up -d` bilan yangilanadi, `stop_grace_period` — standart 10 s, worker kodi `SIGTERM` ni tinglamaydi, vazifa qo‘shish `prisma.$transaction` ichida. Sabablarni toping va tuzatishlarni yozing.
::: ans
**Takrorlar:** `SIGTERM` tinglanmaydi → 10 soniyadan keyin `SIGKILL`; email yuborilgan, lekin vazifa `completed` bo‘lmagan → qulf muddati tugagach “stalled” deb qayta beriladi. Tuzatish: `process.on('SIGTERM', async () => { await worker.close(); process.exit(0) })` (Nest’da `enableShutdownHooks()`), `stop_grace_period` eng uzun vazifadan katta; handler idempotent (`sentAt` tekshiruvi, `UPDATE … WHERE sent_at IS NULL RETURNING`). **Yo‘qolishlar:** `queue.add` tranzaksiya **ichida** — tranzaksiya keyin bekor bo‘lsa worker yo‘q taklifni oladi (`UnrecoverableError`), yoki `add` Redis vaqtincha ishlamagani uchun xato berib, tranzaksiyani ham bekor qiladi/yoki xato yutiladi. Tuzatish: outbox (yoki pg-boss `send` + `db: fromPrisma(tx)`) — hodisa tranzaksiya bilan birga saqlanadi, relay `jobId: outbox-{id}` bilan yuboradi. Qo‘shimcha: deploy vaqtida `failed` va “stalled” sonini kuzatish, alert.
:::
::::

::: q
1. Qaysi ishlar so‘rov ichida, qaysilari navbatda bajariladi va nega?
2. At-least-once yetkazish nimani anglatadi va handler’ga qanday talab qo‘yadi?
3. BullMQ (Redis), BullMQ PostgreSQL backend’i va pg-boss’ni solishtiring.
4. `jobId` va `deduplication` farqi.
5. Exponential backoff va jitter nima uchun; qaysi xatolar qayta urilmaydi?
6. Dual write muammosi va transactional outbox; pg-boss bu muammoni qanday hal qiladi?
7. `processed_messages` jadvali qanday ishlaydi va nega bitta tranzaksiyada?
8. Graceful shutdown va stalled vazifalar.
9. Nega `@Cron()` ko‘p replikada xavfli va job scheduler buni qanday hal qiladi?
:::

::: src
- [BullMQ: Documentation](https://docs.bullmq.io/)
- [BullMQ: PostgreSQL backend](https://docs.bullmq.io/guide/postgresql)
- [BullMQ: Retrying failing jobs](https://docs.bullmq.io/guide/retrying-failing-jobs)
- [BullMQ: Going to production](https://docs.bullmq.io/guide/going-to-production)
- [BullMQ changelog](https://docs.bullmq.io/changelog)
- [pg-boss](https://pgboss.io/)
- [NestJS: Queues](https://docs.nestjs.com/techniques/queues)
- [AWS: Exponential backoff and jitter](https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/)
- [microservices.io: Transactional outbox](https://microservices.io/patterns/data/transactional-outbox.html)
:::
