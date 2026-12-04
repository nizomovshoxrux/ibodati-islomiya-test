---
num: 12
title: Kuzatuv: loglar, metrikalar, treyslar, alertlar va SLO
short: Kuzatuv
en: Observability: logs, metrics, traces, alerting and SLOs
zone: amber
zonename: DevOps
roadmap: 31-hafta · capstone
time: 8–10 soat
versions: OpenTelemetry JS 3 · Prometheus 3.16 · Grafana 13 · pino 10 · Sentry 11
lead: TaskFlow production’da. Dushanba ertalab foydalanuvchi “sayt sekin” deb yozadi. Qaysi endpoint? Hammadami yoki bitta tashkilotdami? Bazami, Redis’mi, tashqi servismi? Qachondan beri? Kuzatuvsiz bu savollarga javob — taxmin. **Kuzatuv** (observability) — tizim ichida nima bo‘layotganini tashqaridan, kodni o‘zgartirmasdan bilish imkoniyati. Uchta asosiy signal: **loglar** (nima bo‘ldi), **metrikalar** (qancha va qanchalik tez) va **treyslar** (so‘rov qayerda vaqt sarfladi); ularga xatolarni kuzatish (Sentry) va sog‘liq tekshiruvlari qo‘shiladi. Bob strukturali loglarni (pino), Prometheus metrikalarini va gistogrammalarni, OpenTelemetry treyslarini, liveness/readiness’ni, alertlar va SLO’larni (xato byudjeti, burn rate) beradi. Mashqlarda maxfiy ma’lumotni logdan yashirish, gistogrammadan p95 hisoblash, RED metrikalari, readiness tekshiruvi, burn rate va Prometheus alert qoidalarini yozasiz.
---

## Monitoring va kuzatuv

::: fig TaskFlow kuzatuv tizimi: ilova → OpenTelemetry → saqlash → Grafana va alertlar
<!--dg:observability_stack-->
:::

**Monitoring** — oldindan ma’lum savollar: “CPU 90% dan oshdimi?”, “sayt ochilyaptimi?”. **Kuzatuv** — oldindan o‘ylanmagan savollarga ham javob topish: “nega faqat `org=42` da `/api/projects/:id/stats` 3 soniya, va faqat soat 9 dan keyin?”. Buning uchun signallar **kontekst bilan** (so‘rov id’si, tenant, versiya) va **bir-biriga bog‘langan** bo‘lishi kerak: metrikadagi sakrashdan treysga, treysdan shu so‘rovning loglariga.

| Signal | Savol | Shakli | Vosita |
|---|---|---|---|
| **Log** | Aynan nima bo‘ldi? | Hodisa: JSON qator | pino → stdout → Loki / Elasticsearch |
| **Metrika** | Qancha, qanchalik tez, qanchalik tez-tez? | Vaqt qatori: son + label’lar | prom-client / OTel → Prometheus |
| **Treys** | So‘rov qaysi qismlarda vaqt sarfladi? | Span’lar daraxti | OpenTelemetry → Tempo / Jaeger |
| **Xato** | Qaysi xato, qaysi versiyada, nechta foydalanuvchida? | Stack trace + kontekst | Sentry |
| **Profil** | Qaysi funksiya CPU/xotirani yeydi? | Flame graph | Pyroscope (rare) |

## Strukturali loglar

**Vazifasi.** Log — mashina o‘qiydigan hodisa yozuvi: **JSON**, bitta qator, doimiy maydonlar (`level`, `time`, `msg`, `reqId`, `traceId`, `orgId`). `console.log('user ' + id + ' created task')` ni qidirib, guruhlab, filtrlash qiyin; `{"msg":"vazifa yaratildi","taskId":"…","orgId":"42"}` — oson.

::: api pino({ level, redact, base }) · logger.child(bindings) ¦ pino 10
Eng tez Node logger’i: JSON yozadi, darajalar (`trace` … `fatal`), child logger’lar (doimiy maydonlar bilan), **redaction** (maxfiy maydonlarni yashirish). NestJS’da — `nestjs-pino` (har so‘rovga `req.id` va avtomatik so‘rov/javob logi).

```ts
// app.module.ts
LoggerModule.forRoot({
  pinoHttp: {
    level: env.LOG_LEVEL ?? 'info',
    genReqId: req => req.headers['x-request-id'] ?? randomUUID(),     // nginx’dan (10-bob) yoki yangi
    redact: {
      paths: ['req.headers.authorization', 'req.headers.cookie', '*.password', '*.token', '*.refreshToken'],
      censor: '[REDACTED]',
    },
    customProps: req => ({ orgId: req.user?.orgId, userId: req.user?.sub }),
    autoLogging: { ignore: req => req.url?.startsWith('/api/health') },  // health check shovqini yo‘q
  },
})

// servis ichida
this.logger.info({ taskId: task.id, projectId }, 'vazifa yaratildi')
this.logger.error({ err, jobId: job.id }, 'eksport muvaffaqiyatsiz')     // err — stack bilan seriyalanadi
```

**Darajalar:** `error` — kimdir aralashishi kerak; `warn` — g‘ayrioddiy, lekin ishlayapti (qayta urinish, sekin so‘rov); `info` — muhim biznes hodisalari va so‘rovlar; `debug` — faqat muammoni qidirganda (production’da o‘chiq, kerak bo‘lsa vaqtincha yoqiladi).

**Tipik xato:** parol, token, cookie, to‘liq so‘rov tanasi logda; har tsikl iteratsiyasida `info` (log hajmi va narxi portlaydi); xato matnini string sifatida (`'xato: ' + err`) — stack yo‘qoladi; loglarni faylga yozish (konteynerda — faqat stdout).
:::

**Korrelyatsiya:** nginx `X-Request-Id` beradi → API uni `reqId` qiladi → BullMQ vazifasiga `data.reqId` sifatida o‘tadi → worker loglarida ham shu id. OpenTelemetry yoqilgan bo‘lsa, pino har qatorga `trace_id`/`span_id` qo‘shadi — Grafana’da logdan treysga bir bosishda o‘tiladi.

## Metrikalar

**Vazifasi.** Metrika — vaqt bo‘yicha o‘lchanadigan son: so‘rovlar soni, xatolar, kechikish, navbat uzunligi. Arzon (raqamlar, matn emas), uzoq saqlanadi, alertlar va dashboard’lar shularga quriladi.

**Nimani o‘lchash:**

- **RED** (har servis uchun): **R**ate — sekundiga so‘rovlar, **E**rrors — xatolar ulushi, **D**uration — kechikish taqsimoti (p50, p95, p99).
- **USE** (har resurs uchun): **U**tilization, **S**aturation (navbat, kutish), **E**rrors — CPU, xotira, ulanishlar puli, disk.
- **Biznes metrikalari:** yaratilgan vazifalar, faol tashkilotlar, eksportlar — texnik grafik “yashil”, lekin ro‘yxatdan o‘tish nolga tushgan bo‘lishi mumkin.

| Tur | Nima | Misol | PromQL |
|---|---|---|---|
| **Counter** | Faqat o‘sadi (qayta ishga tushganda 0 dan) | `http_requests_total` | `rate(x[5m])` — sekundiga |
| **Gauge** | Ixtiyoriy qiymat | `bullmq_queue_waiting`, `db_pool_in_use` | To‘g‘ridan-to‘g‘ri |
| **Histogram** | Qiymatlar “savat”larga (bucket) bo‘lingan soni | `http_request_duration_seconds` | `histogram_quantile(0.95, …)` |

::: api new Histogram({ name, help, labelNames, buckets }) ¦ prom-client 15
Kechikish kabi qiymatlarning taqsimoti: har kuzatuv mos `le` (≤) savatga tushadi; Prometheus o‘rtacha emas, **persentil**larni hisoblaydi. O‘rtacha yolg‘on gapiradi: 99 ta 50 ms va 1 ta 10 s so‘rovning o‘rtachasi 150 ms, lekin har yuzinchi foydalanuvchi 10 soniya kutdi.

```ts
const httpDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP so‘rovlar davomiyligi',
  labelNames: ['method', 'route', 'status_class'],
  buckets: [0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
})
const end = httpDuration.startTimer({ method: req.method, route: req.route?.path ?? 'unknown' })
res.on('finish', () => end({ status_class: `${String(res.statusCode)[0]}xx` }))
```

```promql
# p95 kechikish, route bo‘yicha, oxirgi 5 daqiqa
histogram_quantile(0.95, sum by (le, route) (rate(http_request_duration_seconds_bucket[5m])))

# 5xx ulushi
sum(rate(http_requests_total{status_class="5xx"}[5m])) / sum(rate(http_requests_total[5m]))
```

**Kardinallik:** har noyob label kombinatsiyasi — alohida vaqt qatori. Label’da **route shabloni** (`/api/tasks/:id`) bo‘lsin, haqiqiy URL (`/api/tasks/019a…`) yoki `userId` emas — aks holda millionlab qator va Prometheus xotirasi tugaydi.

**Tipik xato:** counter’ni `gauge` qilib `set()` qilish; `rate()` siz counter grafigi (faqat o‘sib boradi); `/metrics` endpoint’ini internetga ochish.
:::

## Treyslar: OpenTelemetry

**Vazifasi.** **Treys** — bitta so‘rovning butun yo‘li: HTTP handler → Prisma so‘rovlari → Redis → BullMQ’ga qo‘shish → worker → tashqi API. Har qadam — **span** (nom, boshlanish, davomiylik, atributlar, holat), span’lar ota-bola daraxti. Kontekst servislar orasida `traceparent` header’i (W3C Trace Context) orqali uzatiladi.

**OpenTelemetry (OTel)** — loglar, metrikalar va treyslar uchun ochiq standart va SDK’lar: ilova bir marta instrumentatsiya qilinadi, ma’lumot esa istalgan backend’ga (Tempo, Jaeger, Grafana Cloud, Datadog, Honeycomb) OTLP protokoli bilan yuboriladi.

```ts
// telemetry.mjs — ilovadan OLDIN yuklanadi: node --import ./telemetry.mjs dist/main.js
import { startNodeSdk } from '@opentelemetry/sdk-node'
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node'

const sdk = startNodeSdk({
  resourceAttributes: {
    'service.name': 'taskflow-api',
    'service.version': process.env.GIT_SHA ?? 'dev',
    'deployment.environment.name': process.env.APP_ENV ?? 'local',
  },
  instrumentations: getNodeAutoInstrumentations({
    '@opentelemetry/instrumentation-fs': { enabled: false },   // shovqinli
  }),
})
process.on('SIGTERM', () => sdk.shutdown())
```

```bash
# eksport manzili va namunalash — env bilan
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1          # so‘rovlarning 10% i
```

- **Avtomatik instrumentatsiya** HTTP, NestJS, `pg`/Prisma (`@prisma/instrumentation`), ioredis/redis, BullMQ, `fetch` span’larini o‘zi yaratadi.
- **Qo‘lda span** — muhim biznes qadamlari uchun: `tracer.startActiveSpan('export.render', span => { … span.setAttribute('rows', n); span.end() })`.
- **Namunalash (sampling):** hamma treysni saqlash qimmat. *Head sampling* — so‘rov boshida (10%); *tail sampling* (Collector’da) — tugagach: xatoli va sekin treyslar 100%, qolganlari 5%.
- **OTel Collector** — ilova va backend orasidagi agent: qabul qiladi, filtrlaydi, maxfiy atributlarni o‘chiradi, namunalaydi va kerakli joylarga yuboradi. Grafana Alloy — Collector’ning distributivi.

## Sog‘liq tekshiruvlari

| | **Liveness** (`/health/live`) | **Readiness** (`/health/ready`) |
|---|---|---|
| Savol | Jarayon tirikmi (osilib qolmaganmi)? | Hozir so‘rov qabul qila oladimi? |
| Tekshiradi | Faqat jarayonning o‘zi | Baza, Redis (qisqa timeout bilan) |
| Muvaffaqiyatsiz bo‘lsa | Konteyner **qayta ishga tushiriladi** | Trafik **yuborilmaydi** (LB/proxy chetlaydi) |
| Xato | Bazaga bog‘lash — baza 1 daqiqa ishlamasa, hamma API qayta ishga tushadi va vaziyat yomonlashadi | Tekshiruvsiz — deploy paytida tayyor bo‘lmagan nusxaga trafik |

NestJS’da `@nestjs/terminus`: `PrismaHealthIndicator`, `MicroserviceHealthIndicator` (Redis), o‘zingizniki — har biri **timeout** bilan, parallel. Readiness `503` qaytarsa, Docker healthcheck (9-bob) va deploy health check’i (11-bob) shunga tayanadi.

## Xatolarni kuzatish: Sentry

```ts
// instrument.ts — main.ts’da birinchi import
import * as Sentry from '@sentry/nestjs'
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.APP_ENV,
  release: process.env.GIT_SHA,                 // qaysi deploy’da paydo bo‘ldi
  tracesSampleRate: 0.1,
  sendDefaultPii: false,                         // IP, cookie, foydalanuvchi ma’lumoti yuborilmaydi
})

// app.module.ts
imports: [SentryModule.forRoot(), …]             // '@sentry/nestjs/setup'
providers: [{ provide: APP_FILTER, useClass: SentryGlobalFilter }]
```

Sentry xatolarni **guruhlaydi** (bir xil stack — bitta issue), qaysi relizda paydo bo‘lganini, nechta foydalanuvchiga ta’sir qilganini va oldingi qadamlarni (breadcrumbs) ko‘rsatadi. Frontend’da ham (`@sentry/vue`) — source map’lar CI’da yuklanadi (11-bob), production’da ochiq berilmaydi. `4xx` (validatsiya, ruxsat yo‘q) — Sentry’ga yuborilmaydi: bu xato emas, normal javob.

## Alertlar va SLO

**SLI** (indikator) — o‘lchov: “muvaffaqiyatli (`!5xx`) va 500 ms dan tez javoblar ulushi”. **SLO** (maqsad) — “30 kun ichida 99,5%”. **Xato byudjeti** — `1 − SLO`: 30 kunda 0,5% so‘rov “yomon” bo‘lishi mumkin. Byudjet qolgan bo‘lsa — tez chiqaramiz; tugab qolsa — ishonchlilikka e’tibor.

::: fig Burn rate: byudjet qanchalik tez yonmoqda
<!--dg:slo_burn-->
:::

**Burn rate** — byudjetning sarflanish tezligi: `xato_ulushi / (1 − SLO)`. 1 — byudjet aynan 30 kunda tugaydi; 14,4 — 2 kunda (1 soatda 2%). **Ko‘p oynali alert** (Google SRE): “1 soatlik **va** 5 daqiqalik burn rate ikkalasi ham > 14,4” — tez yonish (darhol uyg‘otish); “6 soatlik va 30 daqiqalik > 6” — sekinroq (tiket). Qisqa oyna alert muammo tugagach tez o‘chishini, uzun oyna — bir martalik sakrashga uyg‘otmaslikni ta’minlaydi.

```yaml
# prometheus/alerts.yml
groups:
  - name: taskflow-api
    rules:
      - alert: ApiHighErrorRate
        expr: |
          sum(rate(http_requests_total{status_class="5xx"}[5m]))
            / sum(rate(http_requests_total[5m])) > 0.05
        for: 5m
        labels: { severity: page }
        annotations:
          summary: "API xatolari 5% dan yuqori ({{ $value | humanizePercentage }})"
          runbook_url: https://wiki.taskflow.uz/runbooks/api-errors
      - alert: ExportQueueStuck
        expr: bullmq_queue_oldest_waiting_seconds{queue="exports"} > 600
        for: 10m
        labels: { severity: ticket }
```

**Alert qoidalari:** **simptom** bo‘yicha (foydalanuvchi sezadigan: xatolar, kechikish, navbat yoshi), sabab bo‘yicha emas (CPU 80% — o‘zi muammo emas); har alert **harakat talab qiladi** va **runbook**’ga ega (nima tekshiriladi, qanday tuzatiladi); `page` (hozir uyg‘otish) va `ticket` (ish vaqtida) ajratilgan. Har kuni o‘zi o‘chib qoladigan alert — e’tiborsiz qoldiriladi (alert charchog‘i). Yana: **tashqi uptime tekshiruvi** (sayt butunlay ishlamasa, ichki Prometheus ham jim bo‘lishi mumkin), **sertifikat muddati**, **disk**, **zaxira nusxa muvaffaqiyati**.

## TaskFlow uchun kuzatuv tizimi

| Variant | Tarkibi | Qachon |
|---|---|---|
| **O‘z serverida (Compose)** | OTel Collector (yoki Alloy) + Prometheus + Loki + Tempo + Grafana + Alertmanager | Ma’lumot o‘zingizda; sozlash va saqlash vaqti bor |
| **Boshqariladigan** | Grafana Cloud, Better Stack, Axiom, Honeycomb, Datadog | Tez start, bepul tariflar; narx hajm bilan o‘sadi |
| **Minimal start** | pino → stdout, `/metrics` + bitta Grafana, Sentry, tashqi uptime | Kichik jamoa, birinchi oylar |

Ilova kodi uchala holatda **bir xil** — OTel va Prometheus formatlari standart; backend’ni almashtirish — Collector konfiguratsiyasi.

::: rare
- **Exemplar’lar** — metrikadagi nuqtadan aynan shu so‘rovning treysiga havola.
- **Continuous profiling** (Pyroscope 2.0) — production’da doimiy CPU/xotira profili.
- **eBPF instrumentatsiya** (Grafana Beyla, OTel eBPF) — kodga tegmasdan HTTP/SQL metrikalari.
- **RUM / Web Vitals** — brauzerdagi haqiqiy foydalanuvchi tajribasi (LCP, INP).
- **OTel declarative config** (`OTEL_CONFIG_FILE`) — SDK sozlamalari YAML faylda.
- **Log’dan metrika** (LogQL `rate({app="api"} |= "error" [5m])`) — tez yechim, lekin qimmat.
- **Synthetic monitoring** — muhim oqimlarni (login → vazifa yaratish) har daqiqada robot bilan sinash.
:::

## Muqobillar

| Vosita | Qachon |
|---|---|
| **Grafana LGTM** (Loki, Grafana, Tempo, Mimir/Prometheus) | Ochiq kodli to‘liq stek, o‘z serverida yoki Grafana Cloud |
| **SigNoz, OpenObserve, Uptrace** | OTel’ga asoslangan “hammasi bittada” ochiq platformalar |
| **Elastic / OpenSearch** | Kuchli log qidiruvi, mavjud ELK infratuzilmasi |
| **Datadog, New Relic, Dynatrace** | To‘liq SaaS, ko‘p integratsiyalar; qimmat |
| **Honeycomb** | Yuqori kardinallikdagi treys/hodisa tahlili |
| **Better Stack, Axiom** | Arzon loglar + uptime, sodda |
| **Sentry / GlitchTip** | Xatolarni kuzatish (GlitchTip — Sentry API’siga mos, o‘z serverida) |

## Tipik xatolar

1. **Matnli loglar** (`console.log`) — qidirib bo‘lmaydi, kontekst yo‘q.
2. **Maxfiy ma’lumot logda** — parol, token, cookie, shaxsiy ma’lumot.
3. **O‘rtacha kechikish** — persentillar (p95, p99) o‘rniga.
4. **Yuqori kardinallikdagi label’lar** — `userId`, haqiqiy URL.
5. **Liveness bazaga bog‘langan** — baza tebranishi barcha API’larni qayta ishga tushiradi.
6. **Sabab bo‘yicha alertlar** va runbook’siz alertlar — charchoq, muhim alert e’tiborsiz.
7. **Faqat ichki monitoring** — tizim butunlay tushsa, xabar beradigan hech kim yo‘q.
8. **Treyslar 100% namunalangan** — narx va ortiqcha yuklama; yoki 0% — kerak bo‘lganda yo‘q.
9. **`release`/versiya belgilanmagan** — xato qaysi deploy’dan keyin boshlangani noma’lum.
10. **Zaxira nusxa kuzatilmaydi** — tiklash kerak bo‘lgandagina u ishlamagani ma’lum bo‘ladi.

## Xavfsizlik

- **Loglarda shaxsiy va maxfiy ma’lumot yo‘q:** redaction ro‘yxati (auth header, cookie, parol, token, karta), so‘rov tanasini logga yozmaslik; email/telefonni kerak bo‘lsa niqoblash.
- **Saqlash muddati va kirish:** loglar ham shaxsiy ma’lumot — retention (masalan 14–30 kun), Grafana/Loki’ga faqat kerakli odamlar, SSO bilan.
- **`/metrics`, Collector, Prometheus, Grafana** — ichki tarmoqda yoki auth ortida; `/metrics` ichki ma’lumotni (route’lar, versiyalar) ochadi.
- **Treys atributlari:** SQL parametrlari, header’lar — Collector’da filtrlash (`attributes` processor).
- **Sentry:** `sendDefaultPii: false`, `beforeSend` bilan qo‘shimcha tozalash; source map’lar ochiq emas.
- **Log inyeksiyasi:** foydalanuvchi matnidagi `\n` soxta log qatori yaratmasin — JSON loglar buni o‘zi hal qiladi.
- **Audit log** (kim, qachon, nimani o‘zgartirdi) — oddiy logdan alohida, o‘zgartirib bo‘lmaydigan joyda (5-bob, RLS bilan bazada).

::: new Kuzatuv vositalari 2025–2026
- **OpenTelemetry JS 3.0** (2026-noyabr): Node 22.15+, trace SDK paketlari bitta `@opentelemetry/sdk-trace` ga birlashtirildi, `api-logs` — `@opentelemetry/api` ichida, to‘liq ESM; `sdk-node` da yangi `startNodeSdk()` va declarative config (`OTEL_CONFIG_FILE`).
- **Prometheus 3** (3.0 — 2024-noyabr; hozir 3.16): yangi UI, OTLP qabul qilish, UTF-8 metrika nomlari, native histogram’lar.
- **Grafana 13** (2026-aprel): dinamik dashboard’lar GA, Git bilan ikki tomonlama sinxron, RED/USE shablonlari; **Loki** — Kafka asosidagi qabul va yangi so‘rov rejalashtiruvchi; **Alloy** — OTel Collector YAML’ini to‘g‘ridan-to‘g‘ri qabul qiladi; **Pyroscope 2.0**.
- **Sentry JS SDK 11** (2026-sentabr), **pino 10** (2025-oktabr), **@nestjs/terminus 12** (2026-avgust).
:::

## Mashqlar

JavaScript mashqlari oddiy funksiyalar — tashqi servis kerak emas; vaqt bilan bog‘liq joylarda testlar `vi.useFakeTimers()` ishlatadi. Oxirgi kod mashqi — Prometheus alert qoidalari (YAML).

:::: ex oson | Maxfiy maydonlarni yashirish
`redact(value, keys = ['password', 'token', 'authorization', 'cookie', 'secret'])` — obyekt/massivning **chuqur nusxasi**, kalit nomida ro‘yxatdagi so‘zlardan biri bo‘lgan (katta-kichik harf farqsiz: `refreshToken`, `X-Api-Secret`) maydonlar qiymati `'[REDACTED]'` bo‘lsin. Asl obyekt o‘zgarmasin; `null`, sanalar va oddiy qiymatlar o‘z holicha.
::: ans
```js
function redact(value, keys = ['password', 'token', 'authorization', 'cookie', 'secret']) {
  const lower = keys.map(k => k.toLowerCase())
  const walk = v => {
    if (Array.isArray(v)) return v.map(walk)
    if (v === null || typeof v !== 'object' || v instanceof Date) return v
    const out = {}
    for (const [k, val] of Object.entries(v)) {
      out[k] = lower.some(s => k.toLowerCase().includes(s)) ? '[REDACTED]' : walk(val)
    }
    return out
  }
  return walk(value)
}
```
:::
::::

:::: ex o‘rta | Gistogrammadan persentil
`histogramQuantile(q, buckets)` — Prometheus’ning `histogram_quantile` i kabi: `buckets` — kumulyativ `[{ le, count }]` (`le` o‘sish tartibida, oxirgisi `Infinity`). Kerakli tartib raqami `rank = q × jami`; u tushgan savat ichida **chiziqli interpolyatsiya** (savatning pastki chegarasi — oldingi `le`, birinchisi uchun 0). `+Inf` savatiga tushsa — oxirgi chekli `le`; bo‘sh gistogramma — `NaN`.
::: ans
```js
function histogramQuantile(q, buckets) {
  const total = buckets[buckets.length - 1].count
  if (!total) return NaN
  const rank = q * total
  let prevLe = 0, prevCount = 0
  for (const b of buckets) {
    if (b.count >= rank) {
      if (b.le === Infinity) return prevLe
      const inBucket = b.count - prevCount
      if (inBucket === 0) return b.le
      return prevLe + (b.le - prevLe) * ((rank - prevCount) / inBucket)
    }
    prevLe = b.le
    prevCount = b.count
  }
  return prevLe
}
```
Natija — taxmin: aniqlik savat chegaralariga bog‘liq. Shuning uchun savatlar SLO chegarasi atrofida zichroq tanlanadi (masalan, SLO 500 ms bo‘lsa — 0,25; 0,5; 1).
:::
::::

:::: ex o‘rta | RED metrikalari
`instrument(route, handler)` — handler’ni o‘rab, har chaqiruvda `requests.inc({ route, status })` va `duration.observe({ route }, soniyalar)` qilsin. `handler(req)` — `{ status, body }` qaytaradi yoki xato otadi (xato — `status: 500` deb sanaladi va **qayta otiladi**). Label’da **route shabloni** (`/tasks/:id`), `req.url` emas. Vaqt — `Date.now()` bilan.
::: ans
```js
function instrument(route, handler) {
  return async req => {
    const start = Date.now()
    let status = 500
    try {
      const res = await handler(req)
      status = res.status
      return res
    } finally {
      requests.inc({ route, status: String(status) })
      duration.observe({ route }, (Date.now() - start) / 1000)
    }
  }
}
```
`finally` — xato bo‘lsa ham metrika yoziladi; `status` boshlang‘ich qiymati 500 bo‘lgani uchun otilgan xato 500 sifatida sanaladi.
:::
::::

:::: ex o‘rta | Readiness tekshiruvi
`readiness(checks, timeoutMs = 1000)` — `checks` — `{ db: async () => …, redis: async () => … }`. Hammasini **parallel** ishga tushirsin, har biri `timeoutMs` ichida tugamasa yoki xato otsa — `'down'`, aks holda `'up'`. Natija: `{ status: 'ok' | 'error', httpStatus: 200 | 503, checks: { db: 'up', redis: 'down' } }`. `liveness()` — tashqi narsani tekshirmaydi: `{ status: 'ok', httpStatus: 200 }`.
::: ans
```js
function withTimeout(promise, ms) {
  let t
  return Promise.race([
    promise.finally(() => clearTimeout(t)),
    new Promise((_, rej) => { t = setTimeout(() => rej(new Error('timeout')), ms) }),
  ])
}

async function readiness(checks, timeoutMs = 1000) {
  const names = Object.keys(checks)
  const results = await Promise.allSettled(names.map(n => withTimeout(Promise.resolve().then(checks[n]), timeoutMs)))
  const out = {}
  names.forEach((n, i) => { out[n] = results[i].status === 'fulfilled' ? 'up' : 'down' })
  const ok = Object.values(out).every(s => s === 'up')
  return { status: ok ? 'ok' : 'error', httpStatus: ok ? 200 : 503, checks: out }
}

function liveness() {
  return { status: 'ok', httpStatus: 200 }
}
```
:::
::::

:::: ex qiyin | Xato byudjeti va burn rate
Uchta funksiya: `errorBudget(slo, totalRequests)` — ruxsat etilgan “yomon” so‘rovlar soni (`Math.floor`); `burnRate(errors, total, slo)` — `(errors / total) / (1 − slo)` (`total = 0` bo‘lsa 0); `shouldPage(windows, slo)` — `windows = { '5m': { errors, total }, '1h': …, '30m': …, '6h': … }`: `'page'` agar 1h **va** 5m burn rate > 14,4; aks holda `'ticket'` agar 6h **va** 30m > 6; aks holda `null`.
::: ans
```js
function errorBudget(slo, totalRequests) {
  return Math.floor(totalRequests * (1 - slo) + 1e-9)
}

function burnRate(errors, total, slo) {
  if (!total) return 0
  return (errors / total) / (1 - slo)
}

function shouldPage(w, slo) {
  const br = k => burnRate(w[k].errors, w[k].total, slo)
  if (br('1h') > 14.4 && br('5m') > 14.4) return 'page'
  if (br('6h') > 6 && br('30m') > 6) return 'ticket'
  return null
}
```
`1e-9` — suzuvchi nuqta xatosi (`1 − 0.999 = 0.0010000000000000009`) sababli `999.9999` bo‘lib qolmasligi uchun.
:::
::::

:::: ex o‘rta | Prometheus alert qoidalari
`alerts.yml`: `taskflow-api` guruhida ikkita qoida. `ApiHighErrorRate` — 5xx so‘rovlar ulushi (`rate(…[5m])` bilan) `0.05` dan katta, `for: 5m`, `severity: page`, `summary` va `runbook_url` annotatsiyalari; `ExportQueueStuck` — `bullmq_queue_oldest_waiting_seconds{queue="exports"} > 600`, `for: 10m`, `severity: ticket`, `summary`.
::: ans
```yaml
groups:
  - name: taskflow-api
    rules:
      - alert: ApiHighErrorRate
        expr: |
          sum(rate(http_requests_total{status_class="5xx"}[5m]))
            / sum(rate(http_requests_total[5m])) > 0.05
        for: 5m
        labels:
          severity: page
        annotations:
          summary: "API xatolari 5% dan yuqori"
          runbook_url: https://wiki.taskflow.uz/runbooks/api-errors
      - alert: ExportQueueStuck
        expr: bullmq_queue_oldest_waiting_seconds{queue="exports"} > 600
        for: 10m
        labels:
          severity: ticket
        annotations:
          summary: "Eksport navbatida 10 daqiqadan eski vazifa bor"
```
:::
::::

:::: ex o‘rta | “Sayt sekin”
Dushanba 09:10 dan beri p95 kechikish 180 ms dan 2,4 s ga ko‘tarildi, 5xx ulushi o‘zgarmagan. Sizda: RED metrikalari (route bo‘yicha), treyslar (10% namunalash, sekinlari 100%), pino loglari (`reqId`, `orgId`), Sentry, PostgreSQL metrikalari (`pg_stat_statements`), BullMQ navbat metrikalari. Qaysi tartibda nimaga qaraysiz va qanday gipotezalarni tekshirasiz?
::: ans
1) **Qamrov:** p95 ni route bo‘yicha ajratish — hamma endpoint’mi yoki bittasi (`/api/projects/:id/stats`)? Deploy bo‘lganmi (09:00 da `service.version` o‘zgargan)? Faqat bitta tenantmi (loglarda `orgId` bo‘yicha sekin so‘rovlar)? 2) **Treys:** sekin treyslardan birini ochish — vaqt qayerda: bitta uzun SQL span, ko‘plab mayda (N+1, 4-bob), Redis, tashqi API yoki span’lar orasidagi bo‘shliq (event loop bloklangan / ulanishlar pulida kutish). 3) **Baza:** `pg_stat_statements` da 09:00 dan keyin vaqti oshgan so‘rov, `EXPLAIN (ANALYZE, BUFFERS)` — indeks ishlatilmayaptimi (yangi migratsiya, statistika eskirgan), qulf kutish (`pg_stat_activity`, `wait_event`); ulanishlar puli to‘lganmi. 4) **Yuklama:** dushanba ertalab — so‘rovlar soni (R) oshganmi; kesh (7-bob) hit ratio tushganmi (Redis qayta ishga tushgan → stampede). 5) **Fon ishlari:** og‘ir eksport/hisobot worker’i API bilan bir bazada — navbat metrikalari. Natijadan keyin: tuzatish, so‘ng shu holat uchun alert va dashboard paneli, postmortem.
:::
::::

::: q
1. Monitoring va kuzatuv farqi; uchta asosiy signal.
2. Strukturali logning afzalliklari; nimalarni logga yozmaslik kerak?
3. Counter, gauge, histogram; nega o‘rtacha kechikish yetarli emas?
4. Kardinallik nima va u qanday muammo tug‘diradi?
5. Treys, span va kontekst uzatish; namunalash turlari.
6. Liveness va readiness farqi; nega liveness bazaga bog‘lanmaydi?
7. SLI, SLO, xato byudjeti va burn rate.
8. Yaxshi alertning belgilari.
9. Kuzatuv tizimida qanday xavfsizlik xavflari bor?
:::

::: src
- [OpenTelemetry: JavaScript](https://opentelemetry.io/docs/languages/js/)
- [Announcing the OpenTelemetry JavaScript SDK 3.0](https://opentelemetry.io/blog/2026/otel-js-sdk-3-0/)
- [Prometheus: Histograms and summaries](https://prometheus.io/docs/practices/histograms/)
- [Prometheus: Alerting rules](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/)
- [Google SRE Workbook: Alerting on SLOs](https://sre.google/workbook/alerting-on-slos/)
- [pino](https://getpino.io/) · [nestjs-pino](https://github.com/iamolegga/nestjs-pino)
- [Sentry for NestJS](https://docs.sentry.io/platforms/javascript/guides/nestjs/)
- [Grafana 13 release](https://grafana.com/blog/grafana-13-release-all-the-latest-features/)
:::
