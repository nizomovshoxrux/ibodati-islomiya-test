---
num: 11
title: Backend arxitekturasi: modulli monolit, domen, hodisalar va ishonchlilik
short: Arxitektura
en: Architecture and reliability
zone: navy
zonename: Muhandislik
roadmap: 14-hafta
time: 10–12 soat
versions: NestJS 12 · @nestjs/event-emitter · cockatiel 3 · OpenTelemetry JS 2 · OpenFeature
lead: TaskFlow endi bir nechta modul, o‘nlab endpoint va tashqi integratsiyalarga ega. Keyingi savol — u bir yildan keyin ham o‘zgartirish oson bo‘lib qoladimi va hamkor servis yiqilganda o‘zi ham yiqilmaydimi? Bu bob kodni qatlamlarga va modullarga ajratishni, biznes qoidalarni framework’dan mustaqil saqlashni, modullar orasidagi hodisalarni ishonchli yetkazishni (outbox) va tashqi bog‘liqliklarga qarshi himoya naqshlarini — timeout, retry, circuit breaker, bulkhead — ko‘rsatadi. Har muhim qaror ADR bilan yoziladi.
---

## Monolit, modulli monolit yoki mikroservislar?

| | Oddiy monolit | **Modulli monolit** | Mikroservislar |
|---|---|---|---|
| Deploy | Bitta | Bitta | Har servis alohida |
| Chegaralar | Kelishuv (ko‘pincha buziladi) | Kodda majburlangan (public API, CI tekshiruvi) | Tarmoq orqali |
| Tranzaksiyalar | Oddiy | Oddiy (bitta baza) | Taqsimlangan — saga, outbox |
| Operatsion murakkablik | Past | Past | Yuqori: service discovery, tracing, versiyalar, ko‘p pipeline |
| Jamoa | 1–10 kishi | 1–30 kishi | Ko‘p mustaqil jamoalar |
| Kelajak | “Katta loy to‘pi” xavfi | Kerak bo‘lsa modulni servisga ajratish oson | — |

**TaskFlow qarori — modulli monolit.** Mikroservislar tashkiliy muammoni (ko‘p jamoa mustaqil deploy qilishi kerak) hal qiladi; texnik muammolarni esa ko‘pincha qo‘shadi. Ajratish sabablari aniq bo‘lsa (boshqa masshtablash profili, boshqa til, alohida jamoa, qat’iy izolyatsiya) — tayyor modul chegarasi bo‘ylab ajratiladi.

::: fig Modulli monolit: modullar faqat public API yoki hodisalar orqali gaplashadi
<!--dg:modular_monolith-->
:::

### Modul chegaralari

- Har modul **o‘z jadvallariga** ega; boshqa modul jadvaliga SQL yozilmaydi (hatto bitta bazada ham).
- Boshqa modullarga faqat **public API** (eksport qilingan servis/fasad yoki hodisalar) ochiq; `index.ts` dan tashqari import taqiqlanadi.
- Chegaralar **CI’da tekshiriladi** — `dependency-cruiser`, `eslint-plugin-boundaries` yoki Nx module boundaries: “`work/**` faqat `identity/public` va `organizations/public` ni import qila oladi”.
- Aylana bog‘liqliklar (A → B → A) — dizayn signali: umumiy qismni uchinchi modulga chiqaring yoki bog‘lanishni hodisaga aylantiring.

```text
src/modules/
  identity/        public/index.ts   (UsersFacade, AuthUser turi)   internal/…
  organizations/   public/index.ts   (MembershipsFacade, Role)      internal/…
  work/            public/index.ts   (TasksFacade, hodisa turlari)   internal/ domain/ application/ infra/ http/
  notifications/   public/index.ts                                   internal/…
```

## Qatlamlar: biznes qoidalar framework’dan alohida

::: fig Hexagonal arxitektura: domen markazda, adapterlar tashqarida, bog‘liqliklar ichkariga
<!--dg:hex_layers-->
:::

| Qatlam | Nima | TaskFlow’da | Nimaga bog‘liq |
|---|---|---|---|
| **Domen** | Biznes qoidalar: entity, value object, invariantlar, hodisalar | `Task.complete()`, status mashinasi, `TaskCompleted` | Hech narsaga (sof TS) |
| **Ilova** (use case) | Bitta foydalanuvchi amali: ruxsat, tranzaksiya, orkestratsiya | `CompleteTaskHandler`, `InviteMemberHandler` | Domen + portlar (interfeyslar) |
| **Infratuzilma** | Port’larning amalga oshirilishi | `PrismaTasksRepository`, `SmtpMailer`, `TelegramClient` | Ilova/domen portlari, kutubxonalar |
| **Interfeys** (kiruvchi adapterlar) | HTTP controller, webhook, CLI, navbat iste’molchisi | `TasksController`, `TelegramWebhookController` | Ilova qatlami |

**Nega:** biznes qoidasi (“bajarilgan vazifani faqat admin qayta ochadi”) controller, Prisma so‘rovi va frontend’da sochilib ketmaydi; uni Nest’siz, bazasiz unit test qilish mumkin (12-bob); Express’dan Fastify’ga yoki Prisma’dan boshqa ORM’ga o‘tish domenni o‘zgartirmaydi.

**Pragmatizm:** har modulga to‘liq DDD shart emas. Oddiy CRUD (sozlamalar, ma’lumotnomalar) — controller + servis + repository yetadi. Qoidalarga boy joylar (vazifalar ish oqimi, billing) — domen qatlami bilan.

### Domen modeli

```ts
// work/domain/task.ts — framework’siz
export type TaskStatus = 'todo' | 'doing' | 'review' | 'done' | 'archived'
const TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  todo: ['doing', 'archived'],
  doing: ['todo', 'review', 'done'],
  review: ['doing', 'done'],
  done: ['archived'],                 // qayta ochish — alohida amal (reopen), faqat admin
  archived: [],
}

export class Task {
  private events: DomainEvent[] = []
  private constructor(private props: TaskProps) {}

  static create(input: NewTask, now: Date): Task { … }

  moveTo(to: TaskStatus, actor: Actor, now: Date) {
    if (!TRANSITIONS[this.props.status].includes(to)) throw new DomainError('invalid_transition', `${this.props.status} → ${to} mumkin emas`)
    if (to === 'done' && this.props.assigneeId === null) throw new DomainError('no_assignee', 'Biriktirilmagan vazifani yakunlab bo‘lmaydi')
    this.props = { ...this.props, status: to, updatedAt: now }
    if (to === 'done') this.events.push({ type: 'task.completed', taskId: this.props.id, by: actor.id, at: now })
  }

  pullEvents() { const e = this.events; this.events = []; return e }
}
```

- **Invariant** — har doim to‘g‘ri bo‘lishi shart bo‘lgan qoida; uni faqat entity metodlari orqali o‘zgartirish mumkin (to‘g‘ridan-to‘g‘ri `task.status = 'done'` yo‘q).
- **Value object** — identifikatorsiz, o‘zgarmas qiymat: `Email`, `Money`, `DueDate`; yaratishda tekshiriladi.
- **Domen xatolari** HTTP’ni bilmaydi — exception filter ularni 409/422 ga aylantiradi (6-bob).
- **Domen hodisalari** — “nima bo‘ldi” (`task.completed`); boshqa modullar unga obuna bo‘ladi.

## Modullar orasidagi aloqa

| Usul | Qachon | Kamchilik |
|---|---|---|
| **Sinxron chaqiruv** (public fasad) | Javob darhol kerak: “bu foydalanuvchi tashkilot a’zosimi?” | Bog‘liqlik; chaqirilgan modul sekin bo‘lsa — hamma sekin |
| **Jarayon ichidagi hodisa** (EventEmitter) | Yon ta’sir: bildirishnoma, statistika | Jarayon yiqilsa — hodisa yo‘qoladi |
| **Outbox + navbat** | Muhim yon ta’sir: to‘lov, e-pochta, boshqa servis | Murakkabroq, at-least-once (takror) |

::: api EventEmitterModule / EventEmitter2 / @OnEvent() ¦ @nestjs/event-emitter
Jarayon ichidagi hodisalar: modul hodisa chiqaradi, boshqasi tinglaydi — ular bir-birini import qilmaydi.

```ts
// app.module.ts
EventEmitterModule.forRoot()

// work moduli
await this.events.emitAsync('task.completed', new TaskCompletedEvent(task.id, actor.id))

// notifications moduli
@Injectable()
export class TaskNotifications {
  @OnEvent('task.completed', { async: true, promisify: true })
  async onCompleted(e: TaskCompletedEvent) {
    await this.telegram.notifyWatchers(e.taskId)        // xato bo‘lsa — log, asosiy amal bekor bo‘lmaydi
  }
}
```

**Qachon:** yon ta’sirlar yo‘qolsa katta zarar bo‘lmaydigan joyda (bildirishnoma, kesh tozalash). **Qachon emas:** hodisa yo‘qolishi mumkin bo‘lmagan joyda — jarayon `emit` dan oldin yiqilsa, hodisa yo‘q. Unda — outbox.
:::

### Transactional outbox

::: fig Outbox: o‘zgarish va hodisa bitta tranzaksiyada, yuborish — alohida
<!--dg:outbox-->
:::

**Muammo:** “bazaga yozish” va “navbatga hodisa yuborish” — ikki xil tizim; ularni bitta tranzaksiyada bajarib bo‘lmaydi. Jarayon orada yiqilsa, yoki o‘zgarish bor-u hodisa yo‘q, yoki teskarisi. **Yechim:** hodisa o‘zgarish bilan **bitta tranzaksiyada** `outbox` jadvaliga yoziladi; fon jarayoni (relay) yuborilmaganlarini navbatga uzatadi va belgilaydi. Natija — **kamida bir marta** yetkazish; iste’molchi takrorni `event.id` bo‘yicha o‘tkazib yuboradi (idempotentlik). Navbatlar (BullMQ) bilan to‘liq amalga oshirish — 3-tomda.

## Ishonchlilik naqshlari

Tashqi bog‘liqlik (to‘lov tizimi, SMS provayder, Telegram API, boshqa servis) **albatta** sekinlashadi va yiqiladi. Savol — shunda sizning API’ingiz nima qiladi?

| Naqsh | Nima qiladi | Qoidasi |
|---|---|---|
| **Timeout** | Kutishni cheklaydi | Har tashqi chaqiruvda; umumiy so‘rov “byudjeti”dan kichik |
| **Retry + backoff + jitter** | Vaqtinchalik xatoni qayta urinadi | Faqat idempotent amallar va vaqtinchalik xatolar (5xx, timeout, 429); eksponensial kechikish + tasodif; urinishlar soni kichik |
| **Circuit breaker** | Yiqilgan servisga urilishni to‘xtatadi | N ta ketma-ket xatodan keyin “ochiladi”, vaqt o‘tib bitta sinov |
| **Bulkhead** | Parallel chaqiruvlar sonini cheklaydi | Bitta sekin bog‘liqlik butun pool’ni egallamasin |
| **Fallback / degradatsiya** | Zaxira javob | Kurs — keshdagi oxirgi qiymat; tavsiyalar — bo‘sh ro‘yxat |
| **Idempotentlik** | Takror so‘rov — bir xil natija | `Idempotency-Key` (3-bob), hodisa ID bo‘yicha dedup |

::: fig Circuit breaker uch holati
<!--dg:circuit_breaker-->
:::

::: warn Retry bo‘roni
1000 ta mijoz × 3 urinish × 3 qatlam (frontend → API → hamkor) = 27 000 so‘rov yiqilgan servisga. Qoidalar: **faqat bitta qatlamda** retry qiling (odatda tashqi chaqiruvga eng yaqin), **jitter** qo‘shing (hammasi bir vaqtda qaytmasin), `Retry-After` ga rioya qiling va circuit breaker bilan birga ishlating.
:::

::: api retry / circuitBreaker / timeout / bulkhead / wrap ¦ cockatiel
TypeScript uchun ishonchlilik siyosatlari kutubxonasi (.NET Polly uslubida).

```ts
import { retry, circuitBreaker, timeout, bulkhead, wrap, handleWhen, ExponentialBackoff, ConsecutiveBreaker, TimeoutStrategy } from 'cockatiel'

const transient = handleWhen(err => err instanceof TransientError)       // faqat vaqtinchalik xatolar
const policy = wrap(
  bulkhead(10, 50),                                                       // 10 parallel, 50 navbatda
  circuitBreaker(transient, { halfOpenAfter: 30_000, breaker: new ConsecutiveBreaker(5) }),
  retry(transient, { maxAttempts: 2, backoff: new ExponentialBackoff({ initialDelay: 200, maxDelay: 2_000 }) }),
  timeout(3_000, TimeoutStrategy.Aggressive),
)

const rates = await policy.execute(({ signal }) => partner.getRates({ signal }))
```

**Qachon:** har tashqi HTTP/RPC chaqiruvi uchun bitta joyda (adapter ichida) — servislar siyosatni bilmaydi. **Tipik xato:** retry’ni timeout’siz qo‘llash (har urinish 30 s kutadi) yoki POST’ni idempotentlik kalitisiz qayta yuborish (ikki marta to‘lov).
:::

### Timeout byudjeti

Mijoz API’ni 10 s kutadi. API ichida: baza (≤ 1 s), hamkor kursi (3 s × 2 urinish + kechikish), e-pochta navbatga (≤ 200 ms). Har ichki timeout **tashqi**sidan kichik bo‘lishi kerak, aks holda mijoz allaqachon voz kechgan ishni server davom ettiradi. `AbortSignal` ni zanjir bo‘ylab uzating (2-bob): mijoz uzilsa — ichki so‘rovlar ham bekor.

## Fon ishlari

::: api ScheduleModule / @Cron() / @Interval() ¦ @nestjs/schedule
Jarayon ichidagi rejalashtirilgan vazifalar.

```ts
@Injectable()
export class CleanupJobs {
  @Cron(CronExpression.EVERY_DAY_AT_3AM, { name: 'purge-expired-sessions', timeZone: 'Asia/Tashkent' })
  async purgeSessions() { await this.sessions.deleteExpired() }
}
```

**Diqqat:** ilova 3 nusxada ishlasa, cron ham **3 marta** ishlaydi. Yechim: taqsimlangan qulf (Redis), alohida worker jarayoni yoki navbatdagi takrorlanuvchi vazifalar (BullMQ repeatable jobs, 3-tom). Uzoq ishlar (eksport, hisobot) HTTP so‘rov ichida emas — navbatda.
:::

## Konfiguratsiya va feature flag’lar

**12-factor** tamoyillari backend uchun hamon dolzarb: konfiguratsiya muhitda (5-bobdagi Zod bilan tekshirilgan `ConfigModule`), jarayonlar holatsiz (sessiya — Redis/bazada), loglar stdout’ga, backing servislar (baza, Redis) — URL orqali almashtiriladigan resurs, dev/prod imkon qadar o‘xshash.

**Feature flag** — kodni deploy qilish va funksiyani yoqishni ajratadi: yangi Kanban taxtasi avval ichki jamoaga, keyin 10% foydalanuvchiga, keyin hammaga. **OpenFeature** — vendor’dan mustaqil standart API (`client.getBooleanValue('new-board', false, { targetingKey: user.id, orgId })`), provayder esa — Unleash, Flagsmith, GrowthBook yoki oddiy konfiguratsiya. Eski flag’lar o‘chirilmasa — texnik qarz: har flag’ga egasi va muddati.

## Kuzatiluvchanlik (observability)

Uch signal: **loglar** (nima bo‘ldi — 7-bob), **metrikalar** (qancha: so‘rovlar soni, xatolar, kechikish — RED: Rate, Errors, Duration), **trace’lar** (so‘rov qaysi qismlardan o‘tdi va qayerda vaqt ketdi). Ularni bog‘laydigan narsa — `traceId` har log yozuvida.

::: api NodeSDK ¦ @opentelemetry/sdk-node
OpenTelemetry — vendor’dan mustaqil standart; avtomatik instrumentatsiya HTTP, Express/Nest, `pg`, Redis, `fetch` chaqiruvlaridan span’lar yaratadi va OTLP orqali istalgan backend’ga (Grafana Tempo, Jaeger, Honeycomb, Datadog) yuboradi.

```js
// instrumentation.mjs — ilovadan OLDIN yuklanadi
import { NodeSDK } from '@opentelemetry/sdk-node'
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http'

new NodeSDK({
  serviceName: 'taskflow-api',
  traceExporter: new OTLPTraceExporter(),            // OTEL_EXPORTER_OTLP_ENDPOINT muhitdan
  instrumentations: [getNodeAutoInstrumentations()],
}).start()

// node --import ./instrumentation.mjs dist/main.js
```

**NestJS 12** o‘zining `@nestjs/observe` SDK’sini taqdim etdi (controller va provider darajasidagi trace’lar, `instrument` opsiyasi orqali) — u Nest ichini yaxshi ko‘rsatadi, lekin boshqa servislar bilan bog‘lash uchun OpenTelemetry standart yo‘l bo‘lib qoladi. To‘liq sozlash (Prometheus, Grafana, alertlar, SLO) — 3-tomda.
:::

## Arxitektura qarorlarini yozish: ADR

**ADR** (Architecture Decision Record) — bitta muhim qaror haqida qisqa hujjat: nima hal qilindi, nega, qanday muqobillar ko‘rildi va oqibatlari. Repoda `docs/adr/0007-modulli-monolit.md` sifatida saqlanadi, PR orqali ko‘rib chiqiladi, keyin **o‘zgartirilmaydi** — yangi qaror eski qarorni “bekor qilingan” deb belgilaydi.

```markdown
# 0007. Modulli monolit

- Holat: Qabul qilindi (2026-11-20)
- Qaror qabul qiluvchilar: backend jamoasi

## Kontekst
3 dasturchi, MVP 3 oyda. Kutilayotgan yuklama — 50 so‘rov/s. Billing keyinchalik alohida jamoaga o‘tishi mumkin.

## Qaror
Bitta NestJS ilova, to‘rtta modul (identity, organizations, work, notifications). Modullar faqat public API va hodisalar orqali; chegaralar dependency-cruiser bilan CI’da tekshiriladi.

## Ko‘rilgan muqobillar
- Mikroservislar — operatsion xarajat jamoa hajmiga mos emas.
- Oddiy monolit — chegaralar majburlanmaydi, billing’ni ajratish qiyinlashadi.

## Oqibatlar
+ Bitta deploy, oddiy tranzaksiyalar, tez ishlab chiqish.
− Bitta modulni alohida masshtablab bo‘lmaydi; chegaralarga rioya qilish intizom talab qiladi.
```

::: rare
- **`@nestjs/cqrs`** — buyruq/so‘rov/hodisa bus’lari va saga’lar; o‘qish modeli yozishdan juda farq qilsa. [Hujjat](https://docs.nestjs.com/recipes/cqrs)
- **Event sourcing** — holat o‘rniga hodisalar ketma-ketligi saqlanadi; audit va vaqt bo‘yicha qayta tiklash kerak bo‘lsa, murakkab. [Martin Fowler](https://martinfowler.com/eaaDev/EventSourcing.html)
- **Saga** — taqsimlangan tranzaksiya: har qadam va uning bekor qiluvchi (kompensatsiya) amali. [microservices.io](https://microservices.io/patterns/data/saga.html)
- **Strangler fig** — eski tizimni bosqichma-bosqich almashtirish. [Martin Fowler](https://martinfowler.com/bliki/StranglerFigApplication.html)
- **BFF** (Backend for Frontend) — har mijoz turi uchun yupqa qatlam. [Sam Newman](https://samnewman.io/patterns/architectural/bff/)
- **dependency-cruiser** — import qoidalari va grafini tekshirish. [GitHub](https://github.com/sverweij/dependency-cruiser)
- **Temporal / Restate** — uzoq davom etadigan ish oqimlari (durable execution) dvigatellari. [temporal.io](https://temporal.io/)
:::

## Muqobillar

| Yondashuv | Qachon |
|---|---|
| Qatlamli (controller → service → repository) | Ko‘pchilik CRUD API’lar uchun yetarli |
| Hexagonal / Clean | Qoidalarga boy domen, uzoq yashaydigan tizim |
| Vertical slice (har funksiya — o‘z papkasi) | Ko‘p mustaqil use case, kam umumiy mantiq |
| Mikroservislar | Ko‘p mustaqil jamoa, har xil masshtab talablari |
| Serverless funksiyalar | Notekis yuklama, hodisaga asoslangan kichik ishlar |

## Tipik xatolar

1. **Erta mikroservislar** — “taqsimlangan monolit”: hamma servis birga deploy qilinadi, lekin tarmoq xatolari qo‘shiladi.
2. **Modullar bir-birining jadvaliga yozadi** — chegara faqat qog‘ozda.
3. **Biznes qoida controller’da yoki SQL’da** — test qilish va qayta ishlatish qiyin.
4. **Anemik model + “xudo servis”** — `TasksService` 2000 qator, hamma narsani qiladi.
5. **Hodisani commit’dan oldin yoki tranzaksiyadan tashqarida yuborish** — yo‘q o‘zgarish haqida xabar yoki yo‘qolgan hodisa.
6. **Timeout’siz tashqi chaqiruvlar**; retry har qatlamda; idempotent bo‘lmagan amalni retry qilish.
7. **Cron bir nechta nusxada** takrorlanadi.
8. **Qarorlar yozilmagan** — olti oydan keyin “nega shunday qilganmiz?” javobsiz.

## Xavfsizlik va arxitektura

- **Ishonch chegaralari** aniq: tashqi dunyo → controller (validatsiya, auth); modul → modul (public API, tenant konteksti uzatiladi); ilova → tashqi API (API10, 10-bob).
- **Tenant konteksti** fon ishlari va hodisa ishlovchilarida ham aniq uzatiladi (9-bob) — hodisa payload’ida `orgId`.
- **Audit** — domen hodisalari audit log uchun tabiiy manba.
- **Sirlar** faqat infratuzilma adapterlarida; domen va ilova qatlami ularni ko‘rmaydi.
- **Circuit breaker va bulkhead** — DoS’ga qarshi ham: bitta sekin hamkor butun API’ni to‘xtatib qo‘ymaydi.

::: new 2025–2026
- **NestJS 12** — `@nestjs/observe` (Nest’ga xos trace’lar), `nest deploy` buyrug‘i (Mau platformasi), ESM.
- **OpenTelemetry JS SDK 2.0** (2025) — yangilangan API, Node 18.19+/20.6+ talab qilinadi; `--import` bilan ESM ilovalarni instrumentatsiya qilish.
- **Durable execution** (Temporal, Restate, Inngest) — uzoq ish oqimlari uchun saga’larni qo‘lda yozish o‘rniga ommalashmoqda.
- **AI agentlar uchun backend** — MCP serverlari va tool API’lari; ular uchun ham timeout, rate limit, minimal ruxsat — 4-tomda.
:::

## Mashqlar

:::: ex oson | Monolitmi, mikroservismi?
Qaysi arxitektura va nega: 1) 2 dasturchi, MVP 2 oyda, CRM; 2) 40 dasturchi, 6 jamoa, har jamoa haftasiga bir necha marta mustaqil deploy qilishi kerak; 3) TaskFlow: video qayta ishlash funksiyasi qo‘shilmoqda — CPU’ni juda ko‘p ishlatadi va soatlab davom etadi; 4) kichik jamoa “zamonaviy bo‘lsin” deb 12 ta servis qurgan, har reliz hamma servislarni birga deploy qilishni talab qiladi.
::: ans
1) Modulli monolit (yoki oddiy monolit). 2) Mikroservislar (yoki har jamoaga bitta modulli monolit) — tashkiliy mustaqillik asosiy sabab. 3) Monolit + alohida worker servisi (navbat orqali): boshqa masshtablash profili — ajratish uchun haqiqiy sabab. 4) “Taqsimlangan monolit” — servislarni birlashtirish (modulli monolitga qaytish) ko‘rib chiqiladi; ADR bilan.
:::
::::

:::: ex o‘rta | Status mashinasi
`transition(task, to, actor, now)` yozing: ruxsat etilgan o‘tishlar `TRANSITIONS` jadvalida; `done → todo` (qayta ochish) faqat `admin` uchun; `done` ga faqat biriktirilgan vazifa o‘tadi; `archived` — o‘zgarmaydi. Xatolar `DomainError` (`code`: `invalid_transition`, `no_assignee`, `forbidden`). Muvaffaqiyatda **yangi** obyekt (`status`, `updatedAt`) va `events` (done bo‘lsa `task.completed`, qayta ochilsa `task.reopened`).
::: ans
```js
function transition(task, to, actor, now) {
  const reopen = task.status === 'done' && to === 'todo'
  if (reopen) {
    if (actor.role !== 'admin') throw new DomainError('forbidden', 'Faqat admin qayta ochadi')
  } else if (!TRANSITIONS[task.status]?.includes(to)) {
    throw new DomainError('invalid_transition', `${task.status} → ${to} mumkin emas`)
  }
  if (to === 'done' && !task.assigneeId) throw new DomainError('no_assignee', 'Biriktirilmagan vazifa')
  const events = []
  if (to === 'done') events.push({ type: 'task.completed', taskId: task.id, by: actor.id, at: now })
  if (reopen) events.push({ type: 'task.reopened', taskId: task.id, by: actor.id, at: now })
  return { task: { ...task, status: to, updatedAt: now }, events }
}
```
:::
::::

:::: ex o‘rta | Retry: eksponensial kechikish va jitter
`retry(fn, { retries = 3, baseMs = 100, maxMs = 2000, isRetryable, sleep, random })` yozing: `fn(attempt)` xato bersa va `isRetryable(err)` bo‘lsa — `delay = random() × min(maxMs, baseMs × 2^attempt)` (full jitter) kutib qayta urinadi; urinishlar tugasa yoki xato vaqtinchalik bo‘lmasa — oxirgi xatoni tashlaydi. `sleep` va `random` testda almashtiriladi.
::: ans
```js
async function retry(fn, { retries = 3, baseMs = 100, maxMs = 2000, isRetryable = () => true, sleep = ms => new Promise(r => setTimeout(r, ms)), random = Math.random } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn(attempt)
    } catch (err) {
      if (attempt >= retries || !isRetryable(err)) throw err
      await sleep(Math.round(random() * Math.min(maxMs, baseMs * 2 ** attempt)))
    }
  }
}
```
Full jitter (0 dan to‘liq chegaragacha tasodifiy) mijozlarni vaqt bo‘ylab eng yaxshi tarqatadi — AWS Architecture Blog’dagi mashhur tahlil.
:::
::::

:::: ex qiyin | Circuit breaker
`createBreaker(fn, { failureThreshold = 5, resetMs = 30_000, now })` yozing: `call(...args)` — `closed` da `fn` chaqiriladi, ketma-ket xatolar soni `failureThreshold` ga yetsa — `open`; `open` da `fn` chaqirilmaydi, `code: 'circuit_open'` xato; `resetMs` o‘tgach — `half_open`: **bitta** sinov chaqiruvi (shu payt boshqalari `circuit_open`); sinov muvaffaqiyatli — `closed` va hisoblagich 0, xato — yana `open`. `state()` joriy holatni qaytaradi.
::: ans
```js
function createBreaker(fn, { failureThreshold = 5, resetMs = 30_000, now = () => Date.now() } = {}) {
  let state = 'closed', failures = 0, openedAt = 0, trial = false
  const open = () => { state = 'open'; openedAt = now(); trial = false }
  return {
    state: () => (state === 'open' && now() - openedAt >= resetMs ? 'half_open' : state),
    async call(...args) {
      if (state === 'open') {
        if (now() - openedAt < resetMs || trial) throw Object.assign(new Error('Circuit open'), { code: 'circuit_open' })
        trial = true
      }
      try {
        const r = await fn(...args)
        state = 'closed'; failures = 0; trial = false
        return r
      } catch (err) {
        if (trial) open()
        else if (++failures >= failureThreshold) open()
        throw err
      }
    },
  }
}
```
:::
::::

:::: ex o‘rta | Bulkhead
`createLimiter({ concurrency, queueLimit = Infinity })` yozing: `run(fn)` — bir vaqtda ko‘pi bilan `concurrency` ta `fn` ishlaydi, qolganlari FIFO navbatda; navbat to‘lsa — darhol `code: 'queue_full'` xato; `stats()` → `{ active, queued }`. Xato bergan `fn` ham joyni bo‘shatadi.
::: ans
```js
function createLimiter({ concurrency, queueLimit = Infinity }) {
  let active = 0
  const queue = []
  const next = () => {
    if (active >= concurrency || queue.length === 0) return
    const { fn, resolve, reject } = queue.shift()
    active++
    Promise.resolve().then(fn).then(resolve, reject).finally(() => { active--; next() })
  }
  return {
    run(fn) {
      if (active >= concurrency && queue.length >= queueLimit) return Promise.reject(Object.assign(new Error('Navbat to‘la'), { code: 'queue_full' }))
      return new Promise((resolve, reject) => { queue.push({ fn, resolve, reject }); next() })
    },
    stats: () => ({ active, queued: queue.length }),
  }
}
```
:::
::::

:::: ex qiyin | Outbox
Xotiradagi “baza” (`db.transaction(fn)` — xato bo‘lsa o‘zgarishlar bekor) berilgan. 1) `completeTask(db, taskId, actorId)` — vazifa `done` va `outbox` ga `{ id, type: 'task.completed', payload, sentAt: null }` **bitta tranzaksiyada**; 2) `relayOnce(db, publish)` — yuborilmaganlarni `id` tartibida yuboradi, har biridan keyin `sentAt`; `publish` xato bersa — to‘xtaydi (qolganlari keyingi safar); yuborilganlar sonini qaytaradi; 3) `createConsumer(handler)` — `event.id` bo‘yicha takrorni o‘tkazib yuboradi.
::: ans
```js
function completeTask(db, taskId, actorId) {
  return db.transaction(tx => {
    const task = tx.tasks.find(t => t.id === taskId)
    if (!task) throw new Error('Topilmadi')
    task.status = 'done'
    tx.outbox.push({ id: tx.nextId(), type: 'task.completed', payload: { taskId, by: actorId }, sentAt: null })
    return task
  })
}
async function relayOnce(db, publish) {
  let sent = 0
  for (const e of db.state.outbox.filter(e => e.sentAt === null).sort((a, b) => a.id - b.id)) {
    try { await publish(e) } catch { break }
    e.sentAt = Date.now()
    sent++
  }
  return sent
}
function createConsumer(handler) {
  const seen = new Set()
  return async event => {
    if (seen.has(event.id)) return false
    await handler(event)
    seen.add(event.id)
    return true
  }
}
```
`seen` ga ishlov **muvaffaqiyatli** bo‘lgandan keyin qo‘shiladi — xato bo‘lsa, takror yetkazishda qayta uriniladi. Haqiqiy tizimda `seen` — bazadagi `processed_events` jadvali.
:::
::::

:::: ex qiyin | Chegaralarni tekshirish
`checkBoundaries(imports, rules)` yozing (dependency-cruiser’ning kichik nusxasi): `imports` — `[{ from: 'work/internal/tasks.service', to: 'identity/public' }, …]`; modul — yo‘lning birinchi qismi. Qoidalar: bir modul ichida — ruxsat; boshqa modulga — faqat `<modul>/public` (yoki uning ichi); `rules.allow[from]` — `from` modul qaysi modullarga murojaat qila oladi. Natija: `{ violations: [{ from, to, reason: 'not-public' | 'not-allowed' }], cycles: [['a','b','a'], …] }` (modullar darajasidagi aylanalar).
::: ans
```js
function checkBoundaries(imports, rules) {
  const mod = p => p.split('/')[0]
  const violations = [], graph = new Map()
  for (const { from, to } of imports) {
    const a = mod(from), b = mod(to)
    if (a === b) continue
    if (!(to === b + '/public' || to.startsWith(b + '/public/'))) violations.push({ from, to, reason: 'not-public' })
    else if (!(rules.allow[a] ?? []).includes(b)) violations.push({ from, to, reason: 'not-allowed' })
    if (!graph.has(a)) graph.set(a, new Set())
    graph.get(a).add(b)
  }
  const cycles = [], seen = new Set()
  const dfs = (node, path) => {
    for (const next of graph.get(node) ?? []) {
      const i = path.indexOf(next)
      if (i >= 0) {
        const cyc = [...path.slice(i), next]
        const key = [...cyc.slice(0, -1)].sort().join('|')
        if (!seen.has(key)) { seen.add(key); cycles.push(cyc) }
      } else dfs(next, [...path, next])
    }
  }
  for (const start of [...graph.keys()].sort()) dfs(start, [start])
  return { violations, cycles }
}
```
:::
::::

:::: ex o‘rta | ADR yozing
TaskFlow uchun ADR yozing: “Validatsiya uchun Zod + StandardSchemaValidationPipe (class-validator o‘rniga)”. Kontekst, qaror, kamida ikki muqobil va ijobiy/salbiy oqibatlar bo‘lsin.
::: ans
**0004. Validatsiya: Zod + Standard Schema.** *Holat:* qabul qilindi. *Kontekst:* frontend (1-tom) Zod ishlatadi; sxemalar va TS tiplari ikki joyda takrorlanmoqda; NestJS 12 Standard Schema’ni qo‘llab-quvvatlaydi; OpenAPI kerak. *Qaror:* barcha kiritma va javob sxemalari Zod 4 da, `shared/contracts` paketida; Nest’da `StandardSchemaValidationPipe` global, `@Body({ schema })`; OpenAPI — `standardSchemaConverter` + zod-openapi. *Muqobillar:* class-validator (Nest hujjatlarida standart, lekin frontend bilan bo‘lishish qiyin, dekoratorlar + reflect-metadata); Valibot (kichikroq bundle, lekin jamoa Zod’ni biladi). *Oqibatlar:* + bitta manba, tiplar avtomatik, frontend bilan umumiy; − Nest hujjatlaridagi ko‘p misollar class-validator’da, yangi a’zolar uchun moslashish; Swagger plagini DTO’larni avtomatik ko‘rmaydi — konverter sozlanishi kerak.
:::
::::

:::: ex oson | Qaysi qatlam?
Har kod bo‘lagi qaysi qatlamga tegishli (domen, ilova, infratuzilma, interfeys): 1) `if (this.status === 'archived') throw new DomainError(...)`; 2) `@Patch(':id') update(@Body({ schema }) dto)`; 3) `prisma.task.update({ where: { id, version }, data })`; 4) “vazifani olish, ruxsatni tekshirish, `task.moveTo()`, saqlash, hodisalarni outbox’ga yozish” — bitta funksiyada; 5) Telegram Bot API’ga `sendMessage` so‘rovi; 6) `class Email { static parse(s) {...} }`.
::: ans
1) Domen. 2) Interfeys (HTTP adapter). 3) Infratuzilma (repository). 4) Ilova (use case handler). 5) Infratuzilma (chiquvchi adapter, `Notifier` porti). 6) Domen (value object).
:::
::::

:::: ex o‘rta | Timeout byudjeti
`POST /api/orders/:id/pay` uchun mijoz (mobil ilova) 15 s kutadi. Ichida: baza o‘qish (p99 50 ms), to‘lov provayderi (odatda 1–2 s, ba’zan 20 s osiladi), kvitansiya PDF (3 s), e-pochta (1 s). Timeout’lar, retry va qaysi qismlar sinxron/asinxron bo‘lishini taklif qiling.
::: ans
Sinxron yo‘lda faqat zarurlari: baza (timeout 1 s) va to‘lov provayderi. Provayder: timeout 8 s, **retry yo‘q** (yoki faqat idempotentlik kaliti bilan va ulanish xatolarida 1 marta), circuit breaker. Natija noma’lum bo‘lsa (timeout) — `202 Accepted` + “tekshirilmoqda” holati va keyin webhook/so‘rov orqali aniqlash (ikki marta yechib olmaslik uchun). PDF va e-pochta — outbox/navbat orqali asinxron (foydalanuvchi kutmaydi). Umumiy: 1 + 8 + zaxira < 15 s; `AbortSignal` mijoz uzilganda ichki chaqiruvlarni to‘xtatadi.
:::
::::

::: q
1. Modulli monolit oddiy monolit va mikroservislardan nimasi bilan farq qiladi? Qachon modulni servisga ajratish asosli?
2. Modul chegaralari qanday majburlanadi?
3. Hexagonal arxitekturada port va adapter nima; bog‘liqliklar qoidasi.
4. Invariant, value object va domen hodisasi nima?
5. Jarayon ichidagi hodisa va outbox farqi; at-least-once va idempotent iste’molchi.
6. Retry qachon zararli; jitter nima uchun kerak?
7. Circuit breaker holatlari va bulkhead nimadan himoya qiladi?
8. ADR nima, qanday tuziladi va nega o‘zgartirilmaydi?
:::

::: src
- [Martin Fowler: MonolithFirst](https://martinfowler.com/bliki/MonolithFirst.html)
- [Alistair Cockburn: Hexagonal Architecture](https://alistair.cockburn.us/hexagonal-architecture/)
- [microservices.io: Transactional outbox](https://microservices.io/patterns/data/transactional-outbox.html)
- [AWS Architecture Blog: Exponential Backoff and Jitter](https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/)
- [Martin Fowler: CircuitBreaker](https://martinfowler.com/bliki/CircuitBreaker.html)
- [cockatiel](https://github.com/connor4312/cockatiel)
- [NestJS: Events](https://docs.nestjs.com/techniques/events)
- [NestJS: Task scheduling](https://docs.nestjs.com/techniques/task-scheduling)
- [OpenTelemetry: Node.js getting started](https://opentelemetry.io/docs/languages/js/getting-started/nodejs/)
- [OpenTelemetry JS SDK 2.0](https://opentelemetry.io/blog/2025/otel-js-sdk-2-0/)
- [OpenFeature](https://openfeature.dev/)
- [ADR: Michael Nygard — Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
- [The Twelve-Factor App](https://12factor.net/)
- [InfoQ: NestJS 12 — observability (2026-10)](https://www.infoq.com/news/2026/10/nestjs-12-observability/)
:::
