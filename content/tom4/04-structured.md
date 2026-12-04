---
num: 4
title: Structured output: javobni sxemaga mos JSON sifatida olish
short: Structured output
en: JSON outputs, schemas and validation
zone: blue
zonename: Poydevor
roadmap: 17-hafta
time: 6–8 soat
versions: output_config.format · zod 4 · @anthropic-ai/sdk 1.16
lead: Model javobi ko‘pincha odamga emas, **kodga** kerak: toifa navbatni tanlaydi, sana kalendarga yoziladi, ijrochi bazadagi foydalanuvchiga bog‘lanadi. Erkin matndan “JSON’ni topib olish” — eng mo‘rt joy: bir kun model javobni ```` ```json ```` ichida beradi, ertasiga oldidan “Mana natija:” deb yozadi. **Structured output** bu muammoni API darajasida yechadi: siz JSON sxema berasiz, model faqat shu sxemaga mos JSON yoza oladi. Bob sxemani qanday loyihalashni, SDK’ning Zod yordamchilarini, kafolat chegaralarini (rad etish, uzilish, cheklovlar), validatsiya va qayta urinishni beradi — TaskFlow’da matndan vazifa yaratish misolida.
---

## Muammo va uch yechim

**Vazifasi.** Model chiqishini kod ishonch bilan o‘qishi kerak: har doim yaroqli JSON, faqat kutilgan maydonlar, to‘g‘ri turlar.

| Usul | Qanday | Ishonchlilik |
|---|---|---|
| Promptda so‘rash | “Faqat JSON qaytar, mana namuna …” | Ko‘pincha ishlaydi, lekin kafolat yo‘q: izoh, markdown, yetishmagan maydon |
| Asbob orqali (eski usul) | JSON’ni asbob kirishi sifatida “chaqirtirish”, `tool_choice` bilan majburlash | Yaxshi, lekin Opus 5.5, Sonnet 5.5 va Fable 5.2 da majburiy `tool_choice` yo‘q |
| **Structured output** | `output_config.format` — JSON sxema; dekodlash grammatika bilan cheklanadi | **Sxemaga moslik kafolatlangan** (istisnolar pastda) |

**Qanday ishlaydi.** API sxemangizni **grammatikaga** kompilyatsiya qiladi; model har tokenni tanlaganda grammatikaga zid tokenlar taqiqlanadi — model `"priority": "urgent"` deb yoza olmaydi, agar enum’da faqat `low | normal | high` bo‘lsa. Grammatika faqat **javob matniga** qo‘llanadi: thinking va asbob chaqiruvlari erkin.

::: fig Structured output: Zod sxemadan tipli obyektgacha va kafolat istisnolari
<!--dg:structured_flow-->
:::

## JSON sxema bilan so‘rov

::: api output_config: { format: { type: 'json_schema', schema } } ¦ Messages API
Javob matnini berilgan JSON sxemaga moslashtiradi. Natija — oddiy `text` bloki, ichida JSON satr. Sxemadagi **har obyektda** `additionalProperties: false` bo‘lishi shart.

```ts
const schema = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Qisqa sarlavha, buyruq maylida' },
    priority: { type: 'string', enum: ['low', 'normal', 'high'] },
    due_date: { type: ['string', 'null'], format: 'date', description: 'YYYY-MM-DD yoki null' },
  },
  required: ['title', 'priority', 'due_date'],
  additionalProperties: false,
}

const msg = await client.messages.create({
  model: 'claude-haiku-5-5',
  max_tokens: 1024,
  output_config: { format: { type: 'json_schema', schema } },
  messages: [{ role: 'user', content: `<today>2026-12-03</today>\n<text>${text}</text>\n\nMatndan vazifa yarat.` }],
})
const json = msg.content.find(b => b.type === 'text')?.text
const task = JSON.parse(json)     // { title: 'Hisobotni yuborish', priority: 'high', due_date: '2026-12-04' }
```

**Qachon:** javobni kod o‘qiydi — ajratib olish (extraction), tasniflash, marshrutlash, UI uchun ma’lumot. **Qachon emas:** foydalanuvchiga ko‘rsatiladigan erkin matn; manbaga havolali javob (citations bilan birga ishlamaydi — `400`).

**Tipik xato:** `additionalProperties: false` ni ichki obyektlarda unutish — `400`. Yoki `JSON.parse` dan oldin `stop_reason` ni tekshirmaslik (pastda).
:::

Grammatika birinchi marta kompilyatsiya qilinganda so‘rov **sekinroq** bo‘ladi; kompilyatsiya qilingan grammatika oxirgi foydalanishdan keyin **24 soat** keshlanadi. Sxema tuzilmasi yoki asboblar to‘plami o‘zgarsa — kesh yangilanadi; faqat `description` yoki `name` o‘zgarishi keshni buzmaydi. Format ko‘rsatmasi modelga qo‘shimcha system matn sifatida ham beriladi — bu bir necha o‘nlab kirish tokeni.

## Zod va SDK yordamchilari

Sxemani qo‘lda yozish o‘rniga TypeScript’da **Zod** (2-tom 6-bob) ishlatiladi: bir sxema — ham API uchun JSON Schema, ham TypeScript turi, ham javobni tekshiruvchi.

::: api zodOutputFormat(schema) · client.messages.parse(params) → parsed_output ¦ @anthropic-ai/sdk/helpers/zod
`zodOutputFormat` Zod sxemani API qo‘llaydigan JSON Schema’ga aylantiradi (**transformatsiya** bilan, pastda) va `parse` funksiyasini qo‘shadi. `messages.parse()` — `create()` + javobni JSON.parse va **asl Zod sxema** bilan tekshirish; natija `msg.parsed_output` da, tipi `z.infer<typeof Schema>`.

```ts
import { z } from 'zod'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'

const TaskDraft = z.object({
  title: z.string().min(3).max(120).describe('Qisqa sarlavha, buyruq maylida'),
  priority: z.enum(['low', 'normal', 'high']),
  due_date: z.iso.date().nullable().describe('YYYY-MM-DD; matnda muddat bo‘lmasa null'),
  assignee: z.string().nullable().describe('Matnda tilga olingan ijrochi ismi, aks holda null'),
})

const msg = await client.messages.parse({
  model: 'claude-haiku-5-5',
  max_tokens: 1024,
  output_config: { format: zodOutputFormat(TaskDraft) },
  messages: [{ role: 'user', content: prompt }],
})
const draft = msg.parsed_output        // TaskDraft | null — tipli
```

**Qachon:** TypeScript loyihada deyarli har doim — tur, sxema va validatsiya bitta manbadan. **Qachon emas:** sxema runtime’da dinamik yig‘iladi (foydalanuvchi o‘z maydonlarini belgilaydi) — oddiy JSON Schema obyekti bilan.

**Tipik xato:** `parse()` faqat `stop_reason` muvaffaqiyatli bo‘lganda ishonchli — rad etish yoki uzilishda u xato tashlaydi (`AnthropicError: Failed to parse structured output…`); bu xatoni ushlang.
:::

### Transformatsiya: API nimani tekshirmaydi

Grammatika JSON Schema’ning **hamma** imkoniyatini qo‘llamaydi. SDK yordamchisi sxemani soddalashtiradi:

1. Qo‘llanmaydigan cheklovlar (`minimum`, `maximum`, `minLength`, `maxLength`, `maxItems`, `pattern`…) **olib tashlanadi** va maydonning `description` iga matn sifatida qo‘shiladi (`{minLength: 3}`) — model ularni “ko‘radi”, lekin grammatika majburlamaydi.
2. Har obyektga `additionalProperties: false` qo‘shiladi.
3. `format` faqat qo‘llanadiganlari qoladi: `date-time`, `time`, `date`, `duration`, `email`, `hostname`, `uri`, `ipv4`, `ipv6`, `uuid`.
4. `minItems` — faqat 0 yoki 1.
5. Javob **asl** sxema bilan (hamma cheklovlar) tekshiriladi — `parse()` ichida.

Demak: model `title: "Ok"` (2 belgi) qaytarishi **mumkin** — grammatika buni taqiqlamaydi, Zod esa rad etadi. Bunday holat uchun validatsiya xatosini qaytarib, qayta so‘rash (pastda) yoki maydonni yumshatish kerak.

## Sxemani loyihalash

| Qoida | Nega |
|---|---|
| **Hamma kalitlarni sanab chiqing** | `additionalProperties: false` — model faqat ro‘yxatdagini yoza oladi; `z.record()` (ixtiyoriy kalitli lug‘at) bo‘sh `{}` bo‘lib qoladi — o‘rniga `[{ key, value }]` massivi |
| **“Bilmayman” uchun joy qoldiring** | `nullable()` yoki `enum` da `'unknown'` — aks holda model **to‘qib** qiymat beradi (muddat yo‘q matnga ham sana) |
| **Enum — kategoriya uchun** | Erkin satr o‘rniga; lekin katta-kichik harf **kafolatlanmaydi** — solishtirishda `toLowerCase()`, faqat harf bilan farq qiladigan qiymatlardan qoching |
| **`description` — ko‘rsatma** | Har maydon nima ekanini, formatini va chegaraviy holatni ayting |
| **Majburiy maydonlar oldin keladi** | Javobda avval `required`, keyin ixtiyoriylar; tartib muhim bo‘lsa — hammasini `required` qiling (`nullable` bilan) |
| **Kichik va tekis** | Chuqur ichma-ich obyektlar va ko‘p ixtiyoriy maydon grammatikani murakkablashtiradi; limitlar: 20 ta strict asbob, jami **24 ta ixtiyoriy** parametr, 16 ta union (`anyOf`/tur massivi) |
| **ID’larni o‘zingiz bering** | Model foydalanuvchi ID’sini bilmaydi; u ismni qaytarsin, kod ismni bazadagi ID’ga moslashtirsin |

::: warn Diqqat
**“Fikrlash” maydoni — ehtiyotkorlik bilan.** Sxemaga `reasoning: "qadam-baqadam fikring"` qo‘shish eski usul edi. Joriy modellarda ichki fikrlashni matnga chiqarishni so‘rash `reasoning_extraction` toifasida rad etilishi mumkin. Thinking modelning o‘zida bor; tushuntirish kerak bo‘lsa — qisqa `explanation` (“1–2 gapda nega bu toifa”) so‘rang.
:::

::: warn Diqqat
**Modelning “ishonch darajasi” — ishonchsiz.** `confidence: 0.93` maydoni chiroyli ko‘rinadi, lekin model o‘z aniqligini yaxshi baholamaydi. Qaror chegarasi kerak bo‘lsa (masalan, “ishonch past — operatorga”), uni eval bilan kalibrlang (10-bob) yoki oddiyroq signal ishlating: `'unknown'` toifasi, maydonlar to‘liqligi.
:::

## Kafolat istisnolari

Structured output **ko‘p hollarda** sxemaga moslikni kafolatlaydi. Istisnolar:

| Holat | Nima bo‘ladi | Nima qilish kerak |
|---|---|---|
| `stop_reason: 'refusal'` | Rad etish matni sxemadan ustun — JSON bo‘lmasligi mumkin; tokenlar baribir to‘lanadi | `stop_details.category` ni loglang, foydalanuvchiga xabar |
| `stop_reason: 'max_tokens'` | JSON uzilgan (`{"title": "Hiso`) | Parse qilmang; `max_tokens` ni oshirib qayta (thinking ham limitga kiradi!) |
| Cheklovlar (`min`, `max`, `pattern`) | Grammatika tekshirmaydi | Zod bilan tekshirish, kerak bo‘lsa qayta so‘rash |
| Mazmun | Sintaksis to‘g‘ri, qiymat noto‘g‘ri (o‘tgan sana, boshqa ijrochi) | Biznes-validatsiya kodda; foydalanuvchi tasdig‘i |

```ts
function readJson(msg: Anthropic.Message) {
  if (msg.stop_reason === 'refusal') return { ok: false, reason: 'refusal' } as const
  if (msg.stop_reason === 'max_tokens') return { ok: false, reason: 'max_tokens' } as const
  const text = msg.content.find(b => b.type === 'text')?.text ?? ''
  try { return { ok: true, data: JSON.parse(text) } as const }
  catch { return { ok: false, reason: 'invalid' } as const }
}
```

## Validatsiya xatosida qayta so‘rash

Zod rad etgan javobni **xato matni bilan** modelga qaytarish — ko‘pincha bir urinishda tuzaladi:

```ts
async function extractWithRetry(text: string) {
  const format = zodOutputFormat(TaskDraft)
  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: promptFor(text) }]
  for (let attempt = 1; attempt <= 2; attempt++) {
    const msg = await client.messages.create({ model, max_tokens: 1024, output_config: { format }, messages })
    const raw = msg.content.find(b => b.type === 'text')?.text ?? ''
    try {
      return format.parse(raw)
    } catch (e) {
      if (attempt === 2) throw e
      messages.push({ role: 'assistant', content: msg.content })
      messages.push({ role: 'user', content: `Javob talablarga mos emas:\n${(e as Error).message}\nTuzatib, to‘liq JSON’ni qayta yubor.` })
    }
  }
}
```

Qayta urinishni **bir marta** bilan cheklang: ikkinchi marta ham xato bo‘lsa, muammo promptda yoki sxemada — tsikl uni tuzatmaydi, faqat pul sarflaydi.

## Strict tool use

Structured output **javob** formatini belgilaydi. Asboblar (5-bob) uchun shunga o‘xshash kafolat — `strict: true`: asbob nomi va `input` sxemaga mos keladi. Ikkalasini bitta so‘rovda birga ishlatish mumkin: model asboblarni strict kirish bilan chaqiradi, yakuniy javobni esa JSON formatda beradi.

```ts
tools: [{
  name: 'create_task', strict: true,
  description: 'TaskFlow’da yangi vazifa yaratadi',
  input_schema: { type: 'object', properties: { title: { type: 'string' }, project_id: { type: 'string' } },
                  required: ['title', 'project_id'], additionalProperties: false },
}]
```

## Oqimda structured output

Structured output oqim bilan ham ishlaydi: JSON matni bo‘lak-bo‘lak keladi. UI’da qisman natijani ko‘rsatish (masalan, sarlavha darhol, qolgani keyin) uchun **qisman JSON parser** kerak — SDK asbob kirishlari uchun buni o‘zi qiladi (`inputJson` hodisasi, jsonSnapshot). Ko‘p hollarda esa oqim shart emas: structured javob odatda qisqa.

## TaskFlow: matndan vazifa

Foydalanuvchi tez kiritish maydoniga yozadi: *“Ertaga soat 10 gacha Malika oylik hisobotni yuborsin, shoshilinch”*. Oqim:

1. **Kontekst**: bugungi sana va foydalanuvchining vaqt mintaqasi (`<today>2026-12-03, payshanba, Asia/Tashkent</today>`) — “ertaga”, “juma kuni” kabi nisbiy sanalar uchun; loyiha a’zolari ismlari ro‘yxati.
2. **So‘rov**: Haiku 5.5, `TaskDraft` sxemasi, `effort: 'low'`.
3. **Kod tekshiruvi**: `due_date` o‘tgan sana emasmi; `assignee` ismi loyiha a’zolaridan biriga mosmi (aniq yoki noaniq moslik) — mos kelmasa `null` va ogohlantirish.
4. **Tasdiq**: natija vazifa **qoralamasi** sifatida forma ko‘rinishida ko‘rsatiladi; foydalanuvchi tuzatib, “Yaratish” ni bosadi. Model hech narsani o‘zi yaratmaydi.

```ts
@Post('tasks/draft-from-text')
async draft(@CurrentUser() user: User, @Body() dto: DraftFromTextDto) {
  const members = await this.projects.members(dto.projectId, user)        // ruxsat tekshiruvi ichida
  const draft = await this.ai.extractTaskDraft(dto.text, { today: todayIn(user.tz), members: members.map(m => m.name) })
  return {
    ...draft,
    assigneeId: matchMember(draft.assignee, members)?.id ?? null,
    warnings: validateDraft(draft),                                          // o‘tgan sana, noma’lum ijrochi
  }
}
```

::: rare
- **`transform_schema` / `transformJSONSchema`** — SDK transformatsiyasini qo‘lda chaqirib, API nimani ko‘rishini tekshirish.
- **Structured output + citations** — `400`; manbali tuzilmaviy ma’lumot uchun alohida naqsh (hujjatdagi “Get structured data with citations”).
- **Message Batches + structured output** — minglab hujjatdan ma’lumot ajratish 50% arzon.
- **`output_format` (eski beta)** — `output_config.format` ga ko‘chgan; eski kod `structured-outputs-2025-11-13` sarlavhasisiz `400` oladi.
- **Pydantic** (Python SDK) — `messages.parse(output_format=Model)`.
:::

## Muqobillar

| Yondashuv | Qachon |
|---|---|
| **Strict tool** | Natija amalga aylanadi (asbob chaqiruvi), yoki bir javobda bir nechta tuzilma |
| **Promptda JSON so‘rash + Zod** | Structured output qo‘llanmaydigan model/platforma; validatsiya va qayta urinish majburiy |
| **XML teglar** (`<category>…</category>`) | Oddiy, bir-ikki maydon; erkin matn bilan aralash javob |
| **Oddiy kod** (regex, parser) | Kirish o‘zi tuzilmaviy (CSV, standart format) — LLM kerak emas |

## Tipik xatolar

1. **Erkin matndan regex bilan JSON qidirish** — structured output o‘rniga.
2. **`stop_reason` tekshirilmagan** — uzilgan JSON parse xatosi yoki rad etish “natija” bo‘lib ketadi.
3. **Ichki obyektda `additionalProperties: false` yo‘q** — `400`.
4. **`z.record()` / erkin lug‘at** — bo‘sh `{}` qaytadi.
5. **“Bilmayman” uchun joy yo‘q** — model sana va ismlarni to‘qiydi.
6. **API cheklovlarni tekshiradi deb o‘ylash** — `minLength`, `max` faqat izohda.
7. **Enum’ni katta-kichik harf bilan solishtirish.**
8. **`reasoning` maydoni** — ortiqcha tokenlar yoki `reasoning_extraction` rad etishi.
9. **Model qaytargan ID’ga ishonish** — ID’ni kod beradi va tekshiradi.
10. **Cheksiz “validatsiya → qayta so‘rash” tsikli** — bir marta yetarli.

## Xavfsizlik

- **Sxemaga mos — xavfsiz degani emas.** `title` maydonida `<img onerror=…>` bo‘lishi mumkin — UI’da escape (Vue `{{ }}` buni qiladi, `v-html` qilmaydi).
- **Model chiqargan qiymatlar bilan ruxsatni tekshiring**: `project_id` foydalanuvchiga tegishlimi, `assignee` loyiha a’zosimi — kodda.
- **Avtomatik amal qilmang**: matndan olingan qoralama — foydalanuvchi tasdig‘i bilan saqlanadi (ayniqsa to‘lov, o‘chirish, xat yuborish).
- **Sxemaga shaxsiy ma’lumot qo‘ymang** (namuna qiymatlar, `description` larda): sxema ham promptning bir qismi.

::: new Structured outputs 2025–2026
- **GA va yangi joy**: beta `output_format` → `output_config.format`, beta sarlavhasiz; Claude 5 oilasining hamma modellarida.
- **Strict tool use** — asbob nomi va kirishi uchun kafolat; Opus 5.5, Sonnet 5.5, Fable 5.2 da majburiy `tool_choice` o‘rniga tavsiya etilgan yo‘l.
- **SDK yordamchilari**: `zodOutputFormat` + `messages.parse()` (TypeScript), Pydantic bilan `parse()` (Python), sxema transformatsiyasi.
- **Grammatika keshi** 24 soat; limitlar: 20 strict asbob, 24 ixtiyoriy parametr, 16 union.
:::

## Mashqlar

Sandbox’dagi o‘quv API sxemani haqiqiy API kabi tekshiradi (`additionalProperties`, limitlar), `zodOutputFormat` — SDK’dagi transformatsiya bilan. Javob JSON’ini mashq sozlamasi beradi (`llm.queue({ json: … })`); o‘quv API grammatikani simulyatsiya qilmaydi — sxemaga mos kelmaydigan javob bilan nima bo‘lishini aynan shu yerda mashq qilasiz.

:::: ex oson | Sxemani qo‘lda yozish
`TASK_SCHEMA` ni yozing: `title` (satr), `priority` (`low`/`normal`/`high`), `due_date` (satr yoki `null`, `format: 'date'`); hammasi majburiy, ortiqcha kalit taqiqlangan. `extract(text)` — `claude-haiku-5-5`, `max_tokens: 1024`, `output_config.format` bilan so‘rov; javob matnini `JSON.parse` qilib qaytarsin.
::: ans
```js
const TASK_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    priority: { type: 'string', enum: ['low', 'normal', 'high'] },
    due_date: { type: ['string', 'null'], format: 'date' },
  },
  required: ['title', 'priority', 'due_date'],
  additionalProperties: false,
}
async function extract(text) {
  const msg = await client.messages.create({
    model: 'claude-haiku-5-5', max_tokens: 1024,
    output_config: { format: { type: 'json_schema', schema: TASK_SCHEMA } },
    messages: [{ role: 'user', content: text }],
  })
  return JSON.parse(msg.content.find(b => b.type === 'text').text)
}
```
:::
::::

:::: ex o‘rta | Zod va parse()
`TaskDraft` (berilgan) bilan `draftFromText(text, today)`: `messages.parse`, `claude-haiku-5-5`, `max_tokens: 1024`, `output_config: { format: zodOutputFormat(TaskDraft), effort: 'low' }`; `user` xabari: `<today>…</today>\n<text>…</text>\n\nMatndan vazifa qoralamasini tuz.` (qiymatlar escape qilingan). Natija — `parsed_output`.
::: ans
```js
async function draftFromText(text, today) {
  const msg = await client.messages.parse({
    model: 'claude-haiku-5-5', max_tokens: 1024,
    output_config: { format: zodOutputFormat(TaskDraft), effort: 'low' },
    messages: [{ role: 'user', content: `<today>${esc(today)}</today>\n<text>${esc(text)}</text>\n\nMatndan vazifa qoralamasini tuz.` }],
  })
  return msg.parsed_output
}
```
:::
::::

:::: ex o‘rta | Avval stop_reason
`safeExtract(text)` → `{ ok: true, data }` yoki `{ ok: false, reason }`: `refusal` → `'refusal'`, `max_tokens` → `'max_tokens'`, JSON parse bo‘lmasa → `'invalid'`. So‘rov: `TASK_SCHEMA` bilan `create` (Haiku, `max_tokens: 1024`).
::: ans
```js
async function safeExtract(text) {
  const msg = await client.messages.create({
    model: 'claude-haiku-5-5', max_tokens: 1024,
    output_config: { format: { type: 'json_schema', schema: TASK_SCHEMA } },
    messages: [{ role: 'user', content: text }],
  })
  if (msg.stop_reason === 'refusal') return { ok: false, reason: 'refusal' }
  if (msg.stop_reason === 'max_tokens') return { ok: false, reason: 'max_tokens' }
  const raw = msg.content.find(b => b.type === 'text')?.text ?? ''
  try { return { ok: true, data: JSON.parse(raw) } } catch { return { ok: false, reason: 'invalid' } }
}
```
:::
::::

:::: ex qiyin | Validatsiya xatosida bir marta qayta
`extractWithRetry(text)`: `format = zodOutputFormat(TaskDraft)` (`title` — kamida 3 belgi, `tags` — ko‘pi bilan 3 ta; bu cheklovlarni API tekshirmaydi). `create` bilan so‘rang, javob matnini `format.parse(raw)` bilan tekshiring. Xato bo‘lsa — assistant javobini va `Javob talablarga mos emas:\n<xato>\nTuzatib, to‘liq JSON’ni qayta yubor.` xabarini tarixga qo‘shib, **bir marta** qayta so‘rang; ikkinchisi ham xato bo‘lsa — xatoni tashlang.
::: ans
```js
async function extractWithRetry(text) {
  const format = zodOutputFormat(TaskDraft)
  const messages = [{ role: 'user', content: text }]
  for (let attempt = 1; attempt <= 2; attempt++) {
    const msg = await client.messages.create({ model: 'claude-haiku-5-5', max_tokens: 1024, output_config: { format }, messages })
    const raw = msg.content.find(b => b.type === 'text')?.text ?? ''
    try {
      return format.parse(raw)
    } catch (e) {
      if (attempt === 2) throw e
      messages.push({ role: 'assistant', content: msg.content })
      messages.push({ role: 'user', content: `Javob talablarga mos emas:\n${e.message}\nTuzatib, to‘liq JSON’ni qayta yubor.` })
    }
  }
}
```
Assistant javobi **bloklari bilan** qaytariladi (thinking ham) — matn sifatida emas.
:::
::::

:::: ex o‘rta | Enum’ni ishonchli o‘qish
`parseTriage(raw)`: JSON satrdan `{ category, priority }` ni o‘qing; ikkalasini `trim()` va kichik harfga keltiring; `category` — `CATEGORIES` dan, `priority` — `PRIORITIES` dan bo‘lmasa `Error`. Ortiqcha maydonlar natijaga tushmasin.
::: ans
```js
function parseTriage(raw) {
  const o = JSON.parse(raw)
  const category = String(o.category ?? '').trim().toLowerCase()
  const priority = String(o.priority ?? '').trim().toLowerCase()
  if (!CATEGORIES.includes(category)) throw new Error(`Noma’lum toifa: ${o.category}`)
  if (!PRIORITIES.includes(priority)) throw new Error(`Noma’lum ustuvorlik: ${o.priority}`)
  return { category, priority }
}
```
:::
::::

:::: ex o‘rta | Hisob-fakturadan ma’lumot
TaskFlow mijozlari xarajat vazifalariga hisob-faktura PDF’ini biriktiradi. Undan: yetkazib beruvchi, sana, jami summa va valyuta, qatorlar (nomi, soni, narxi), INN (bo‘lishi ham, bo‘lmasligi ham mumkin) ajratiladi. Zod sxemasini yozing va har qaror uchun bir jumla: qaysi maydon `nullable`, qayerda `enum`, summalar qanday turda, qaysi tekshiruvlar kodda qoladi.
::: ans
```ts
const Invoice = z.object({
  vendor: z.string().describe('Yetkazib beruvchi nomi, hujjatdagidek'),
  invoice_date: z.iso.date().nullable().describe('YYYY-MM-DD; o‘qib bo‘lmasa null'),
  currency: z.enum(['UZS', 'USD', 'EUR', 'RUB', 'unknown']),
  total: z.string().describe('Jami summa, faqat raqam va nuqta: "1250000.00"'),
  tin: z.string().nullable().describe('INN (9 raqam); hujjatda yo‘q bo‘lsa null'),
  lines: z.array(z.object({ name: z.string(), quantity: z.number(), unit_price: z.string() })),
})
```
`invoice_date`, `tin` — `nullable`: hujjatda bo‘lmasligi yoki o‘qilmasligi mumkin, aks holda model to‘qiydi. Valyuta — `enum` va `'unknown'`. Summalar **satr** (o‘nlik son sifatida) — `number` suzuvchi nuqta xatolariga va katta so‘m summalarida aniqlik yo‘qotishiga olib keladi; kodda `Decimal` ga aylantiriladi. Kodda tekshiriladi: `lines` summasi `total` ga tengmi (yaxlitlash chegarasi bilan), INN 9 raqammi, sana kelajakda emasmi; mos kelmasa — “tekshirish kerak” belgisi bilan inson ko‘rib chiqadi.
:::
::::

::: q
1. Structured output erkin matndan JSON qidirishdan nimasi bilan farq qiladi?
2. Grammatika nimani kafolatlaydi va nimani kafolatlamaydi?
3. SDK transformatsiyasi sxemaga nima qiladi; `minLength` qayerda tekshiriladi?
4. Qaysi `stop_reason` larda JSON’ni parse qilmaslik kerak?
5. Nima uchun sxemada “bilmayman” uchun joy kerak?
6. Ixtiyoriy kalitli lug‘atni sxemada qanday ifodalaysiz?
7. Validatsiya xatosida qayta so‘rash qanday quriladi va nega bir marta?
8. Structured output va strict tool use farqi nima?
:::

::: src
- [Claude Platform: Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [Claude Platform: Tool use (strict)](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)
- [Anthropic TypeScript SDK: helpers](https://github.com/anthropics/anthropic-sdk-typescript/blob/main/helpers.md)
- [Zod 4: JSON Schema](https://zod.dev/json-schema)
:::
