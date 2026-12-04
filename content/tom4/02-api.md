---
num: 2
title: Claude API: so‘rov, javob, oqim va xatolar
short: Claude API
en: Messages API, streaming, errors and retries
zone: blue
zonename: Poydevor
roadmap: 15–16-haftalar
time: 10–12 soat
versions: API 2026-10-21 · @anthropic-ai/sdk 1.16 · Node.js 26
lead: Model bilan muloqot bitta endpoint orqali — `POST /v1/messages`. Uning atrofida esa production kodning hammasi turadi: kalitni qayerda saqlash, so‘rovni qanday tuzish, javob bloklarini qanday o‘qish, `stop_reason` ning har qiymatida nima qilish, suhbat tarixini qanday yuritish, javobni foydalanuvchiga oqim bilan yetkazish, xatolar, qayta urinishlar va rate limit. Bob TaskFlow’ning `AiService` ini shu qoidalar asosida quradi.
---

## Arxitektura: kalit faqat backend’da

**Vazifasi.** Claude API — server-server API. Uning kaliti (`sk-ant-…`) hisobingizdan pul sarflash huquqi: brauzer yoki mobil ilovaga tushgan kalitni har kim DevTools’da ko‘radi. Shuning uchun frontend TaskFlow API’ga murojaat qiladi, TaskFlow API esa — Claude’ga.

::: fig Brauzer → TaskFlow API → Claude API: kalit va nazorat backend’da
<!--dg:api_proxy-->
:::

Backend shu yerda **nazorat nuqtasi** bo‘ladi: foydalanuvchini autentifikatsiya qiladi, uning limitini tekshiradi (11-bob), promptni yig‘adi, javobni tekshiradi va loglaydi, xarajatni hisoblaydi. SDK ham brauzerda ishlashni rad etadi — `dangerouslyAllowBrowser: true` bermasangiz, konstruktor xato tashlaydi.

::: api new Anthropic({ apiKey?, maxRetries?, timeout?, baseURL?, logLevel? }) ¦ @anthropic-ai/sdk
Klient yaratadi. Hamma parametr ixtiyoriy: `apiKey` — standart bo‘yicha `process.env.ANTHROPIC_API_KEY`; `maxRetries` — **2** (jami 3 urinish); `timeout` — **10 daqiqa** (ms); `baseURL` — proksi yoki shlyuz uchun (`ANTHROPIC_BASE_URL`); `logLevel` — `'debug'` bo‘lsa har so‘rov va javob loglanadi (`ANTHROPIC_LOG`).

```ts
// ai.module.ts — bitta klient butun ilova uchun
import Anthropic from '@anthropic-ai/sdk'

export const anthropicProvider = {
  provide: Anthropic,
  useFactory: (config: ConfigService) => new Anthropic({
    apiKey: config.getOrThrow('ANTHROPIC_API_KEY'),
    maxRetries: 3,
    timeout: 60_000,          // chat uchun: 1 daqiqadan uzoq javob — oqim bilan
  }),
  inject: [ConfigService],
}
```

**Qachon:** ilova ishga tushganda bir marta (Nest’da — provider). Klient ulanishlarni qayta ishlatadi; har so‘rovda yangisini yaratish shart emas. **Qachon emas:** frontend kodida.

**Tipik xato:** kalitni kodga yozish yoki `.env` ni repoga qo‘shish. GitHub ommaviy repolarda `sk-ant-` kalitlarini avtomatik qidiradi va Anthropic’ga xabar beradi — kalit bekor qilinadi, lekin undan oldin ishlatib ulgurishlari mumkin.
:::

## So‘rov tuzilmasi

| Parametr | Majburiy | Ma’nosi |
|---|---|---|
| `model` | ha | `claude-opus-5-5`, `claude-sonnet-5-5`, … |
| `max_tokens` | ha | Chiqish (thinking + javob) uchun **qat’iy** yuqori chegara; 128 000 gacha |
| `messages` | ha | Suhbat: `{ role: 'user' \| 'assistant', content }` ro‘yxati |
| `system` | — | Rol, qoidalar, kontekst — satr yoki `text` bloklari |
| `output_config` | — | `{ effort, format }` — mehnat darajasi va JSON sxema (4-bob) |
| `thinking` | — | `{ type: 'adaptive', display }` (1-bob) |
| `tools`, `tool_choice` | — | Asboblar (5-bob) |
| `stop_sequences` | — | Shu satr chiqsa — to‘xtash (`stop_reason: 'stop_sequence'`) |
| `cache_control` | — | Avtomatik prompt kesh (12-bob) |
| `metadata.user_id` | — | Foydalanuvchining **noaniq** identifikatori (xesh yoki uuid) — suiiste’molni aniqlash uchun; email yoki ism emas |
| `service_tier`, `speed`, `inference_geo` | — | Sig‘im turi, fast mode, hudud |

`content` — satr yoki **bloklar** ro‘yxati: `text`, `image`, `document`, `tool_use`/`tool_result`, `thinking`. Satr — bitta `text` blokining qisqa yozuvi. Ketma-ket ikki `user` (yoki ikki `assistant`) xabari bittaga birlashtiriladi.

::: warn Diqqat
**Prefill yo‘q.** Ilgari javobni boshlab berish mumkin edi (`messages` oxirida `{ role: 'assistant', content: '{' }`) — modellar shu davomidan yozardi. Claude 4.6 va keyingi modellar buni `400` bilan rad etadi. JSON kerak bo‘lsa — structured output (4-bob), uslub kerak bo‘lsa — system prompt.
:::

**Suhbat o‘rtasidagi system xabarlar.** Opus 5.5 kabi joriy modellar `messages` ichida `{ role: 'system', content }` ham qabul qiladi: suhbat davomida yo‘riqnomani o‘zgartirish (masalan, “endi faqat ingliz tilida javob ber”) boshidagi `system` ni tahrir qilmasdan — bu prompt keshni va thinking bloklarining amal qilishini saqlaydi.

## Javob tuzilmasi

```jsonc
{
  "id": "msg_01XF…",
  "type": "message",
  "role": "assistant",
  "model": "claude-opus-5-5",
  "content": [
    { "type": "thinking", "thinking": "", "signature": "EqQBCkY…" },   // display: omitted
    { "type": "text", "text": "Ertaga soat 10:00 gacha …" }
  ],
  "stop_reason": "end_turn",
  "stop_sequence": null,
  "stop_details": null,
  "usage": { "input_tokens": 412, "output_tokens": 188, "cache_read_input_tokens": 0, "cache_creation_input_tokens": 0,
             "output_tokens_details": { "thinking_tokens": 96 }, "service_tier": "standard" }
}
```

Javob bloklarini **turi bo‘yicha** o‘qing: `thinking` (yoki `redacted_thinking`) boshida bo‘lishi mumkin, asboblar bilan ishlaganda matn va `tool_use` aralash keladi, Opus 5.5 da asbob chaqiruvlari orasidagi izohlar ham `thinking` bloklarida.

```ts
export function textOf(msg: Anthropic.Message) {
  return msg.content.filter((b): b is Anthropic.TextBlock => b.type === 'text').map(b => b.text).join('')
}
```

### `stop_reason` — har qiymatda nima qilish kerak

| Qiymat | Ma’nosi | Ilova nima qiladi |
|---|---|---|
| `end_turn` | Model javobni tugatdi | Normal holat |
| `max_tokens` | `max_tokens` ga yetdi — javob **uzilgan** | Foydalanuvchiga to‘liq deb ko‘rsatmang; limitni oshiring yoki “davom et” bilan yangi so‘rov; JSON bo‘lsa — parse qilmang |
| `stop_sequence` | `stop_sequences` dagi satr chiqdi | `stop_sequence` maydonida qaysi biri |
| `tool_use` | Model asbob chaqirmoqchi | Asbobni bajarib, `tool_result` yuboring (5-bob) |
| `pause_turn` | Server asbobi (masalan, web search) uzoq ishini to‘xtatib turdi | Javobni o‘zgartirmasdan qayta yuborib davom ettiring |
| `refusal` | Model xavfsizlik sababli rad etdi | `stop_details.category` (`cyber`, `bio`, `general_harms`, …) ni loglang, foydalanuvchiga muloyim xabar; qayta urinish yordam bermaydi |
| `model_context_window_exceeded` | Kontekst oynasi to‘ldi | Tarixni qisqartiring (8-bob) |

::: api client.messages.create(params, options?) ¦ @anthropic-ai/sdk
Bitta so‘rov. `options` — so‘rov darajasidagi sozlamalar: `{ timeout, maxRetries, signal, headers }`. Natija — `Message`; `msg._request_id` — xatoni Anthropic qo‘llab-quvvatlash xizmatiga yuborishda kerak bo‘ladigan ID.

```ts
const ac = new AbortController()
req.on('close', () => ac.abort())                    // foydalanuvchi sahifani yopdi — so‘rovni bekor qilamiz

const msg = await client.messages.create({
  model: 'claude-sonnet-5-5',
  max_tokens: 2048,
  system: 'Sen TaskFlow yordamchisisan. Qisqa va aniq javob ber.',
  messages,
  metadata: { user_id: sha256(user.id) },
}, { signal: ac.signal, timeout: 30_000 })

if (msg.stop_reason === 'max_tokens') logger.warn({ id: msg._request_id }, 'javob uzildi')
```

**Qachon:** javob kutilgan hajmda (bir necha ming tokengacha) va foydalanuvchiga to‘liq holda ko‘rsatiladi. **Qachon emas:** `max_tokens` 21 333 dan katta bo‘lsa — SDK sinxron so‘rovni rad etadi (“Streaming is required…”): uzun javob uchun `stream()`.

**Tipik xato:** `stop_reason` ni tekshirmaslik — uzilgan javob yoki rad etish “muvaffaqiyatli” javob sifatida bazaga yoziladi.
:::

## Suhbat tarixi

API holatsiz: har so‘rovda suhbatning **hamma** xabarlari yuboriladi. Assistant javobi tarixga **to‘liq** — barcha bloklari bilan (`thinking` ham) — qo‘shiladi; aks holda asboblar bilan ishlashda `400`, oddiy suhbatda esa model o‘z fikrlash zanjirini yo‘qotadi.

```ts
const history: Anthropic.MessageParam[] = []

async function send(text: string) {
  history.push({ role: 'user', content: text })
  const msg = await client.messages.create({ model, max_tokens: 2048, system, messages: history })
  history.push({ role: 'assistant', content: msg.content })     // matn emas — bloklar
  return textOf(msg)
}
```

TaskFlow’da tarix xotirada emas, bazada: `ai_conversations (id, user_id, title, model, created_at)` va `ai_messages (id, conversation_id, role, content jsonb, usage jsonb, created_at)`. Har yangi xabar — tarixni o‘qish, so‘rov, ikki yangi qatorni yozish. Uzun suhbatlarda tarix byudjetga sig‘dirib kesiladi yoki xulosa bilan almashtiriladi (8-bob).

## Oqim (streaming)

**Vazifasi.** Sinxron so‘rovda foydalanuvchi javob to‘liq yozilguncha (5–30 soniya) bo‘sh ekranga qaraydi. Oqimda birinchi so‘zlar bir-ikki soniyada keladi — **TTFT** (time to first token) qisqaradi, javob ko‘z oldida “yoziladi”. Uzun javoblar (21 333 tokendan katta `max_tokens`) uchun oqim majburiy.

::: fig Oqimli javob hodisalari: blok boshlanadi, bo‘laklar keladi, blok tugaydi; oxirida stop_reason va usage
<!--dg:stream_events-->
:::

::: api client.messages.stream(params, options?) → MessageStream ¦ @anthropic-ai/sdk
Oqimli so‘rov va yordamchi obyekt: hodisalarni yig‘ib `currentMessage` ni yangilab boradi. Hodisalar: `text` (bo‘lak, shu paytgacha matn), `inputJson`, `thinking`, `contentBlock`, `message`, `error`, `abort`, `end`. Metodlar: `finalMessage()`, `finalText()`, `done()`, `abort()`; `for await` bilan xom hodisalarni ham o‘qish mumkin.

```ts
const stream = client.messages.stream({
  model: 'claude-sonnet-5-5', max_tokens: 4096, system, messages,
})
stream.on('text', delta => res.write(`data: ${JSON.stringify({ delta })}\n\n`))   // SSE brauzerga
req.on('close', () => stream.abort())

const final = await stream.finalMessage()                       // to‘liq Message, usage bilan
res.write(`event: done\ndata: ${JSON.stringify({ stop: final.stop_reason })}\n\n`)
res.end()
```

**Qachon:** chat UI, uzun javoblar, foydalanuvchi kutayotgan har qanday generatsiya. **Qachon emas:** fon vazifasi va qisqa javob (tasniflash) — `create()` soddaroq.

**Tipik xato:** oqim o‘rtasidagi xatoni ushlamaslik — tarmoq yoki `overloaded_error` hodisasi kelsa, `finalMessage()` rad etiladi; foydalanuvchida yarim javob va “yozilmoqda…” abadiy qoladi. SDK oqim **boshlangandan keyin** qayta urinmaydi.
:::

Past darajada `create({ ..., stream: true })` xom hodisalar oqimini qaytaradi (`for await (const event of stream)`) — o‘z proksi yoki boshqa protokolga uzatish kerak bo‘lsa. Ko‘p hollarda `stream()` yordamchisi qulayroq: u matnni yig‘adi, `tool_use` kirishini bo‘lak-bo‘lak JSON’dan tiklaydi va yakuniy `Message` ni beradi.

Brauzer tomonda SSE’ni `EventSource` bilan emas (u faqat `GET` va sarlavhasiz), `fetch` + `ReadableStream` bilan o‘qish qulay — POST tanasi va `Authorization` sarlavhasi bilan. To‘liq misol — 12-bobda.

## Xatolar va qayta urinishlar

| HTTP | `error.type` | SDK sinfi | Qayta urinish? | Sabab |
|---|---|---|---|---|
| 400 | `invalid_request_error` | `BadRequestError` | yo‘q | So‘rov noto‘g‘ri: parametr, tarix tuzilmasi, xabarda ko‘rsatilgan |
| 401 | `authentication_error` | `AuthenticationError` | yo‘q | Kalit noto‘g‘ri yoki bekor qilingan |
| 402 | `billing_error` | `PaymentRequiredError` | yo‘q | Balans yoki to‘lov muammosi |
| 403 | `permission_error` | `PermissionDeniedError` | yo‘q | Kalitda bu resursga ruxsat yo‘q |
| 404 | `not_found_error` | `NotFoundError` | yo‘q | Model ID yoki resurs topilmadi |
| 413 | `request_too_large` | `ContentTooLargeError` | yo‘q | So‘rov hajmi limitdan katta |
| 429 | `rate_limit_error` | `RateLimitError` | **ha** (`retry-after`) | Limit; `errorCode` `enforced_spend_limit_reached` bo‘lsa — oy oxirigacha foydasiz |
| 500 | `api_error` | `InternalServerError` | **ha** | Anthropic tomonidagi xato |
| 529 | `overloaded_error` | `OverloadedError` | **ha** | Vaqtincha yuklama |
| — | — | `APIConnectionError`, `APIConnectionTimeoutError` | **ha** | Tarmoq, timeout |
| — | — | `APIUserAbortError` | yo‘q | Siz `signal` bilan bekor qildingiz |

**SDK o‘zi nima qiladi:** 408, 409, 429, 5xx va ulanish xatolarida `maxRetries` marta qayta urinadi; kutish — `retry-after` (yoki `retry-after-ms`) sarlavhasi bo‘lsa shuncha, bo‘lmasa eksponensial: 0,5 s → 1 s → 2 s … (8 s gacha) va tasodifiy jitter. Server `x-should-retry: false` desa — urinmaydi.

::: api try { … } catch (e) { e instanceof Anthropic.RateLimitError … } ¦ @anthropic-ai/sdk
Hamma API xatolari `Anthropic.APIError` dan meros oladi: `status`, `headers`, `requestID`, `type` (`error.type`), `errorCode` (`error.details.error_code`). Tarmoq xatolarida `status` — `undefined`.

```ts
try {
  return await client.messages.create(params)
} catch (e) {
  if (e instanceof Anthropic.RateLimitError) {
    if (e.errorCode === 'enforced_spend_limit_reached') alerts.page('Claude oylik limiti tugadi')
    throw new ServiceUnavailableException('AI vaqtincha band', { cause: e })
  }
  if (e instanceof Anthropic.OverloadedError) return fallbackModel(params)
  if (e instanceof Anthropic.BadRequestError) logger.error({ requestId: e.requestID, msg: e.message }, 'Claude so‘rovi noto‘g‘ri')
  throw e
}
```

**Qachon:** har AI chaqiruvi atrofida — xatoni foydalanuvchiga mos HTTP javobga aylantirish (12-bob). **Qachon emas:** SDK allaqachon qayta urinadigan xatolarni yana o‘z tsiklingizda cheksiz qayta urinish — so‘rovlar ko‘payadi, limitga tezroq urilasiz.

**Tipik xato:** `400` ni qayta urinish — natija baribir bir xil; xabarni o‘qing, u aynan qaysi maydon noto‘g‘ri ekanini aytadi (`messages.2: tool_use ids were found without tool_result blocks…`).
:::

### Rate limit

Limitlar **model sinfi bo‘yicha** uch o‘lchovda: daqiqasiga so‘rovlar (RPM), kirish tokenlari (ITPM) va chiqish tokenlari (OTPM). Ular “token bucket” algoritmi bilan — sig‘im daqiqa boshida emas, uzluksiz to‘ladi; qisqa portlash ham `429` berishi mumkin. Muhim tafsilotlar:

- **Keshdan o‘qilgan tokenlar ITPM’ga kirmaydi** — prompt kesh o‘tkazuvchanlikni ham oshiradi.
- `max_tokens` OTPM hisobiga ta’sir qilmaydi — haqiqiy chiqish hisoblanadi.
- Javob sarlavhalari: `anthropic-ratelimit-requests-remaining`, `…-input-tokens-remaining`, `…-reset` va `retry-after` — limitga yaqinlashganda o‘zingiz sekinlashing.
- Keskin o‘sishda **ramp limit** ham bor: limitdan past bo‘lsangiz ham, yuklama birdan oshsa `429` (`ramp_limit_exceeded`). Katta fon ishlarini past tezlikdan boshlang.
- Tashkilotning **oylik xarajat chegarasi** (tier bo‘yicha) tugasa — `429` va `enforced_spend_limit_reached`, keyingi oygacha.

## Fallback va ishonchlilik

`529 overloaded_error` — Anthropic tomonidagi vaqtinchalik yuklama; SDK’ning qayta urinishlari ko‘pincha yetadi. Muhim yo‘llar uchun qo‘shimcha himoya:

1. **Zaxira model.** Asosiy model uch urinishda ham `529` bersa — boshqa modelga (masalan, Sonnet → Haiku) bir marta urinish. Sifat pasayishini eval bilan tekshirilgan bo‘lishi kerak.
2. **Timeout’lar qatlamli.** Chat uchun 30–60 s; fon vazifasi uchun uzunroq, lekin baribir chegaralangan.
3. **Navbat.** Foydalanuvchi kutmaydigan ishlar (hisobot, katta tahlil) — BullMQ’da (3-tom 8-bob): qayta urinish va backoff navbatda, API so‘rovi tez javob qaytaradi.
4. **Circuit breaker.** Ketma-ket ko‘p xato bo‘lsa, bir muddat AI funksiyani o‘chirib, “vaqtincha mavjud emas” rejimiga o‘tish — o‘lik servisni urib turmaslik uchun.

## TaskFlow: `AiService`

```ts
@Injectable()
export class AiService {
  private readonly log = new Logger(AiService.name)
  constructor(private readonly client: Anthropic, private readonly usage: UsageRepository) {}

  async complete(userId: string, feature: string, params: Anthropic.MessageCreateParamsNonStreaming) {
    const started = performance.now()
    try {
      const msg = await this.client.messages.create({ ...params, metadata: { user_id: hashId(userId) } })
      await this.usage.record({ userId, feature, model: msg.model, usage: msg.usage, requestId: msg._request_id,
                                stopReason: msg.stop_reason, ms: Math.round(performance.now() - started) })
      if (msg.stop_reason === 'refusal') throw new UnprocessableEntityException('So‘rov bajarilmadi')
      return msg
    } catch (e) {
      this.log.warn({ feature, err: e instanceof Anthropic.APIError ? { status: e.status, type: e.type, requestId: e.requestID } : String(e) }, 'Claude xatosi')
      throw mapAiError(e)          // 429/529 → 503, timeout → 504, 400 → 500 (bizning xato)
    }
  }
}
```

Har chaqiruvda yoziladigan minimal ma’lumot: **funksiya nomi** (`feature`), foydalanuvchi, model, `usage`, `stop_reason`, kechikish, `request_id`, prompt versiyasi. Shu jadvaldan keyin xarajat hisoboti, foydalanuvchi limitlari va sifat tahlili quriladi (10-, 12-boblar).

::: rare
- **Message Batches API** (`client.messages.batches.create`) — minglab so‘rov 50% arzon, 24 soat ichida; natijalar `custom_id` bo‘yicha. Kunlik hisobotlar va katta qayta ishlash uchun. [Hujjat](https://platform.claude.com/docs/en/build-with-claude/batch-processing)
- **Beta imkoniyatlar** — `client.beta.messages.create({ betas: ['…'] })` yoki `anthropic-beta` sarlavhasi; masalan, inline tool ta’riflari, compaction, task budgets.
- **`.withResponse()`** — `Message` bilan birga xom HTTP javobi (rate limit sarlavhalarini o‘qish uchun).
- **OpenTelemetry** — SDK global tracer provider ro‘yxatdan o‘tgan bo‘lsa, har so‘rov uchun span yaratadi (`openTelemetry: false` bilan o‘chiriladi) — 3-tom 12-bobdagi trace’larga avtomatik qo‘shiladi.
- **Refusal fallback** (beta) — rad etilgan so‘rovni server tomonda boshqa modelga yo‘naltirish.
- **Bulut SDK’lari** — `@anthropic-ai/bedrock-sdk`, `@anthropic-ai/vertex-sdk`: o‘sha API, boshqa autentifikatsiya.
:::

## Muqobillar

| Vosita | Qachon |
|---|---|
| **To‘g‘ridan-to‘g‘ri `fetch`** | SDK o‘rnatib bo‘lmaydigan muhit (edge, boshqa til); qayta urinish va oqimni o‘zingiz yozasiz |
| **Vercel AI SDK** (`ai` 7 + `@ai-sdk/anthropic`) | Bir nechta provayder, React/Vue uchun tayyor chat hook’lari; Anthropic’ning yangi imkoniyatlari biroz kechikib keladi |
| **LangChain.js** | Tayyor zanjirlar, ko‘p integratsiya; abstraksiya qatlami qalin, xatoni topish qiyinroq |
| **Amazon Bedrock / Google Cloud / Microsoft Foundry** | Tashkilot shu bulutda; to‘lov, IAM va ma’lumot hududi bulut orqali |

## Tipik xatolar

1. **Kalit frontend’da** yoki git’da.
2. **`content[0].text`** — `thinking` bloki birinchi kelishi mumkin.
3. **Assistant javobini tarixga matn sifatida qo‘shish** — thinking va `tool_use` bloklari yo‘qoladi.
4. **`stop_reason` ni tekshirmaslik** — uzilgan yoki rad etilgan javob “muvaffaqiyatli”.
5. **Prefill** (`assistant` bilan tugaydigan `messages`) — joriy modellarda `400`.
6. **Sinxron so‘rovda katta `max_tokens`** — SDK oqim talab qiladi.
7. **O‘z cheksiz qayta urinish tsikli** SDK’ning qayta urinishlari ustidan.
8. **`400` ni qayta urinish** — xabarni o‘qish o‘rniga.
9. **Oqim o‘rtasidagi xatoni ushlamaslik** va foydalanuvchi ketganda oqimni `abort()` qilmaslik — u ketgan, siz esa tokenlar uchun to‘layapsiz.
10. **`usage` va `request_id` ni loglamaslik** — xarajat va nosozlikni tahlil qilib bo‘lmaydi.

## Xavfsizlik

- Kalit — **secret manager** yoki muhit o‘zgaruvchisida; ishlab chiqish, staging va production uchun **alohida** kalitlar va workspace’lar, har birida xarajat limiti.
- `metadata.user_id` — xesh yoki uuid; shaxsiy ma’lumot (email, telefon) emas.
- Foydalanuvchi matnini loglashda ehtiyot bo‘ling: unda shaxsiy ma’lumot bo‘lishi mumkin — saqlash muddati va kirish huquqlari (3-tom 12-bob).
- Har AI endpoint’ida **auth va foydalanuvchi limiti** — aks holda ochiq endpoint orqali kimdir sizning hisobingizdan bepul chat qiladi.
- Javob — **ishonchsiz ma’lumot**: HTML sifatida ko‘rsatishdan oldin sanitizatsiya (11-bob).

::: new Claude API 2026
- **API versiyasi `2026-10-21`** (SDK 1.0, 21-oktabr): `temperature`, `top_p`, `top_k` olib tashlandi; `assistant` xabaridagi `document` bloki va `user` xabaridagi tayyor `citations` — `400`.
- **Suhbat o‘rtasidagi system xabarlar** — `messages` ichida `role: 'system'`.
- **`stop_details`** — rad etish sababi (`category`, `explanation`).
- **Fast mode** (`speed: 'fast'`) — Opus 5.5 va Fable 5.2 uchun tezroq chiqish, yuqori narxda.
- **SDK**: OpenTelemetry tracing (0.134), `logLevel`/`ANTHROPIC_LOG`, oqimdagi noma’lum hodisalarga chidamlilik.
:::

## Mashqlar

Sandbox’da `import Anthropic from '@anthropic-ai/sdk'` — **o‘quv Claude API**. So‘rovlar API kabi tekshiriladi (noto‘g‘ri tuzilma → `BadRequestError`), javobni mashq sozlamasi beradi: `llm.respond(...)`, `llm.queue(...)`, xatolar — `llm.fail(529, { times: 3 })`. `llm.requests` — yuborilgan so‘rovlar, `llm.calls` — HTTP urinishlar soni. Claude 5 modellarida javob `thinking` bloki bilan boshlanadi — xuddi haqiqiy API’dagidek.

:::: ex oson | Matnni to‘g‘ri olish
`ask(question)`: `claude-opus-5-5`, `max_tokens: 1024`, bitta `user` xabari. Javobdagi **barcha** `text` bloklarini birlashtirib qaytaring.
::: ans
```js
const client = new Anthropic()
async function ask(question) {
  const msg = await client.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 1024,
    messages: [{ role: 'user', content: question }],
  })
  return msg.content.filter(b => b.type === 'text').map(b => b.text).join('')
}
```
`content[0]` — bu yerda `thinking` bloki (matni bo‘sh). Asboblar bilan ishlaganda matn bir nechta blokda kelishi mumkin.
:::
::::

:::: ex o‘rta | Suhbat sinfi
`new Chat(system)` va `await chat.send(text)` → javob matni. Tarix `chat.messages` da: har `send` — `user` xabari, so‘rov (`claude-sonnet-5-5`, `max_tokens: 1024`, `system`), keyin assistant javobi **bloklari bilan**.
::: ans
```js
class Chat {
  constructor(system) {
    this.system = system
    this.messages = []
  }
  async send(text) {
    this.messages.push({ role: 'user', content: text })
    const msg = await client.messages.create({
      model: 'claude-sonnet-5-5', max_tokens: 1024, system: this.system, messages: this.messages,
    })
    this.messages.push({ role: 'assistant', content: msg.content })
    return msg.content.filter(b => b.type === 'text').map(b => b.text).join('')
  }
}
```
So‘rov xato bilan tugasa, oxirgi `user` xabari tarixda qolib ketadi — keyingi `send` ikki ketma-ket `user` yuboradi (API ularni birlashtiradi, lekin ma’no buziladi). Ishonchliroq: xabarni muvaffaqiyatdan keyin qo‘shish yoki xatoda olib tashlash.
:::
::::

:::: ex o‘rta | stop_reason bilan ishlash
`summarize(text)` → `{ status, text, category? }`: `end_turn` → `'ok'`; `max_tokens` → `'truncated'` (matn bilan); `refusal` → `'refused'` va `category` (`stop_details` dan); boshqa holatlar → `'error'`. Model: `claude-haiku-5-5`, `max_tokens: 400`, prompt: `Qisqacha mazmunini yoz:\n\n` + matn.
::: ans
```js
async function summarize(text) {
  const msg = await client.messages.create({
    model: 'claude-haiku-5-5', max_tokens: 400,
    messages: [{ role: 'user', content: 'Qisqacha mazmunini yoz:\n\n' + text }],
  })
  const out = msg.content.filter(b => b.type === 'text').map(b => b.text).join('')
  switch (msg.stop_reason) {
    case 'end_turn': return { status: 'ok', text: out }
    case 'max_tokens': return { status: 'truncated', text: out }
    case 'refusal': return { status: 'refused', text: out, category: msg.stop_details?.category ?? null }
    default: return { status: 'error', text: out }
  }
}
```
:::
::::

:::: ex o‘rta | Oqim
`streamAnswer(question, onText)`: `client.messages.stream` (`claude-sonnet-5-5`, `max_tokens: 1024`); har matn bo‘lagi kelganda `onText(delta)` chaqirilsin. Natija: `{ text, outputTokens }` — yakuniy xabardan.
::: ans
```js
async function streamAnswer(question, onText) {
  const stream = client.messages.stream({
    model: 'claude-sonnet-5-5', max_tokens: 1024,
    messages: [{ role: 'user', content: question }],
  })
  stream.on('text', delta => onText(delta))
  const final = await stream.finalMessage()
  const text = final.content.filter(b => b.type === 'text').map(b => b.text).join('')
  return { text, outputTokens: final.usage.output_tokens }
}
```
:::
::::

:::: ex qiyin | Zaxira model
`askWithFallback(question)`: avval `claude-sonnet-5-5` (SDK’ning standart qayta urinishlari bilan). Natija `OverloadedError` bo‘lsa — **bir marta** `claude-haiku-5-5` bilan. Boshqa xatolar (400, 429, …) — o‘zgarishsiz qayta tashlansin. Natija: `{ model, text }` (`model` — javob bergan model).
::: ans
```js
async function askWithFallback(question) {
  const params = { max_tokens: 1024, messages: [{ role: 'user', content: question }] }
  let msg
  try {
    msg = await client.messages.create({ ...params, model: 'claude-sonnet-5-5' })
  } catch (e) {
    if (!(e instanceof Anthropic.OverloadedError)) throw e
    msg = await client.messages.create({ ...params, model: 'claude-haiku-5-5' })
  }
  return { model: msg.model, text: msg.content.filter(b => b.type === 'text').map(b => b.text).join('') }
}
```
Sonnet’ga jami 3 urinish (1 + 2 qayta), keyin Haiku’ga yana 3 tagacha. 429 uchun fallback qilinmaydi: limit tashkilot bo‘yicha, boshqa modelga o‘tish ko‘pincha yordam bermaydi va limit muammosini yashiradi.
:::
::::

:::: ex o‘rta | Xatoni HTTP javobga aylantirish
`toHttp(err)` → `{ status, message, retryAfter? }`: `RateLimitError` → 503 va `retryAfter` (`retry-after` sarlavhasidan, soniya, son); `OverloadedError` → 503; `APIConnectionTimeoutError` → 504; `BadRequestError` → 500 (`'AI so‘rovi noto‘g‘ri tuzilgan'` — bu bizning xatomiz); `AuthenticationError` → 500; boshqa hammasi → 502. `message` — foydalanuvchiga ko‘rsatiladigan o‘zbekcha matn (ichki tafsilotsiz).
::: ans
```js
function toHttp(err) {
  if (err instanceof Anthropic.RateLimitError) {
    const ra = Number(err.headers?.get('retry-after'))
    return { status: 503, message: 'AI hozir band, birozdan keyin urinib ko‘ring', ...(ra ? { retryAfter: ra } : {}) }
  }
  if (err instanceof Anthropic.OverloadedError) return { status: 503, message: 'AI hozir band, birozdan keyin urinib ko‘ring' }
  if (err instanceof Anthropic.APIConnectionTimeoutError) return { status: 504, message: 'AI javobi kechikdi' }
  if (err instanceof Anthropic.BadRequestError) return { status: 500, message: 'AI so‘rovi noto‘g‘ri tuzilgan' }
  if (err instanceof Anthropic.AuthenticationError) return { status: 500, message: 'AI xizmati sozlanmagan' }
  return { status: 502, message: 'AI xizmatida xato' }
}
```
Tartib muhim: `APIConnectionTimeoutError` — `APIConnectionError` ning ichki sinfi; `OverloadedError` — `InternalServerError` niki. Umumiyroq sinfni oldin tekshirsangiz, xususiysi hech qachon ishlamaydi.
:::
::::

:::: ex o‘rta | Nima loglanadi
TaskFlow’da AI chaqiruvlari uchun log va `ai_usage` jadvali loyihasini tuzing: qaysi ustunlar, qaysi indekslar, nima **loglanmaydi** va nega. Bu jadval asosida qanday uchta hisobot qurasiz?
::: ans
Ustunlar: `id`, `created_at`, `user_id`, `org_id`, `feature` (`ticket_triage`, `assistant_chat`, …), `model`, `prompt_version`, `input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_write_tokens`, `thinking_tokens`, `cost_usd` (yozish paytidagi narx bilan — narx keyin o‘zgarishi mumkin), `stop_reason`, `latency_ms`, `request_id`, `error_type`. Indekslar: `(org_id, created_at)`, `(feature, created_at)`, `(user_id, created_at)`. **Loglanmaydi** (yoki alohida, qisqa muddatli, cheklangan kirishli joyda): to‘liq prompt va javob matni — shaxsiy ma’lumot, hajm katta; kalitlar. Hisobotlar: 1) kunlik xarajat funksiya va model bo‘yicha; 2) foydalanuvchi/tashkilot bo‘yicha sarf va limitga yaqinlashganlar; 3) sifat signallari — `max_tokens`/`refusal` ulushi, xatolar va p95 kechikish funksiya bo‘yicha.
:::
::::

::: q
1. Nima uchun Claude API’ga brauzerdan to‘g‘ridan-to‘g‘ri murojaat qilinmaydi?
2. `messages` qanday tuziladi; prefill nima va nega endi ishlamaydi?
3. Javob bloklarini nega turi bo‘yicha o‘qish kerak?
4. Har `stop_reason` qiymatida ilova nima qilishi kerak?
5. Suhbat tarixiga assistant javobi qanday qo‘shiladi?
6. Oqim qachon kerak va oqim o‘rtasidagi xato qanday ushlanadi?
7. SDK qaysi xatolarni o‘zi qayta urinadi va qanday kutadi?
8. Rate limit qaysi o‘lchovlarda; prompt kesh limitga qanday ta’sir qiladi?
:::

::: src
- [Claude API: Messages](https://platform.claude.com/docs/en/api/messages)
- [Claude API: Errors](https://platform.claude.com/docs/en/api/errors)
- [Claude API: Rate limits](https://platform.claude.com/docs/en/api/rate-limits)
- [Claude Platform: Streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)
- [Claude API: Versions](https://platform.claude.com/docs/en/api/versioning)
- [Anthropic TypeScript SDK](https://github.com/anthropics/anthropic-sdk-typescript)
:::
