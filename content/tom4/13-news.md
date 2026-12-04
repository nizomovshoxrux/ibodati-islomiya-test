---
num: 13
title: Yangiliklar: 2025–2026 yillarda AI muhandisligida nima o‘zgardi
short: Yangiliklar
en: What changed in 2025–2026 — models, API, SDKs, MCP, retrieval, security
zone: navy
zonename: Ma’lumotnoma
roadmap: doimiy · har oy
time: 3–4 soat
versions: API 2026-10-21 · TS SDK 1.0 · MCP 2026-07-28 · Voyage 4 · OWASP LLM 2026
lead: AI muhandisligida bir yil — boshqa sohalardagi besh yilga teng. 2025-noyabrdan 2026-dekabrgacha Claude’ning uch avlodi chiqdi, API’dan sampling parametrlari olib tashlandi, “thinking” qo‘lda byudjetdan effort’ga o‘tdi, MCP holatsiz protokolga aylandi, Voyage 4 chiqdi, OWASP o‘z ro‘yxatini yangiladi. Bu bob — o‘sha o‘zgarishlarning xronologiyasi, eski kodni yangilash ro‘yxati va yangiliklarni muntazam kuzatish tartibi. Holat — **2026-yil 3-dekabr**; sanalar rasmiy release notes va spetsifikatsiyalardan.
---

## Xronologiya

::: fig 2025-noyabr — 2026-dekabr: modellar, API, MCP, qidiruv va xavfsizlikdagi asosiy voqealar
<!--dg:ai_timeline-->
:::

## Modellar: Claude 5 oilasi

**Vazifasi.** Qaysi model qachon chiqqanini, narxini va qachongacha ishlashi kafolatlanganini bilish — model tanlash (1-bob) va reliz rejasi (12-bob) uchun.

| Model | ID | Chiqdi | Narx, $/MTok (kirish / chiqish) | Ishdan chiqarish — kamida |
|---|---|---|---|---|
| Fable 5.2 | `claude-fable-5-2` | 2026-11-09 | 8 / 40 | 2027-11-09 |
| Haiku 5.5 | `claude-haiku-5-5` | 2026-10-07 | 0.10 / 0.50 (≤100K) | 2027-10-07 |
| Sonnet 5.5 | `claude-sonnet-5-5` | 2026-09-28 | 2 / 10 | 2027-09-28 |
| Opus 5.5 | `claude-opus-5-5` | 2026-09-22 | 4 / 20 | 2027-09-22 |
| Fable 5.1 | `claude-fable-5-1` | 2026-09-01 | 10 / 50 | 2027-09-01 |
| Opus 5 | `claude-opus-5` | 2026-07-24 | 5 / 25 | 2027-07-24 |
| Sonnet 5 | `claude-sonnet-5` | 2026-06-30 | 2 / 10 | 2027-06-30 |
| Fable 5 | `claude-fable-5` | 2026-06-09 | 10 / 50 | 2027-06-09 |

- **Mythos** — Fable bilan bir xil asosiy model, qo‘shimcha cheklovlarsiz; faqat **Project Glasswing** ishtirokchilari uchun (Mythos Preview — 2026-aprel, Mythos 5 / 5.1 / 5.2 — Fable bilan birga).
- **Claude 4.x avlodi** shu davrda: Opus 4.5 (2025-11-24), Opus 4.6 (2026-02-05), Sonnet 4.6 (02-17), Opus 4.7 (04-16), Opus 4.8 (05-28). Ularning ko‘pi hali faol, lekin yangi loyihalar uchun 5-oila tavsiya etiladi.
- **Fable 5 va Mythos 5** ga kirish 2026-yil 12-iyundan 1-iyulgacha AQSh Savdo vazirligining eksport nazorati talablari sababli to‘xtatilgan, nazorat bekor qilingach tiklangan. Muhandislik xulosasi oddiy: eng kuchli model ham vaqtincha mavjud bo‘lmasligi mumkin — zaxira model va kill switch (12-bob) shuning uchun kerak.

**Ishdan chiqarilganlar (2026)**: Opus 3 (01-05), Sonnet 3.7 va Haiku 3.5 (02-19), Haiku 3 (04-20), Sonnet 4 va Opus 4 (06-15), Opus 4.1 (08-05), **Sonnet 4.5 (11-30)**. E’lon qilingan: **Opus 4.5 — 2027-01-22**. Ishdan chiqqan modelga so‘rov xato qaytaradi — ilova birdaniga “sinadi”.

## API va SDK

| Sana | O‘zgarish | Kodga ta’siri |
|---|---|---|
| 2025-11-24 | Effort (beta), tool search, programmatic tool calling | Thinking chuqurligini effort bilan boshqarish boshlandi |
| 2026-01-29 | **Structured outputs GA** | `output_format` (beta) → `output_config.format` |
| 2026-02-05 | Opus 4.6: **adaptive thinking**, effort GA, compaction (beta), `inference_geo` | `budget_tokens` eskirdi; prefill qo‘llanmaydi |
| 2026-02-19 | **Avtomatik kesh** (yuqori darajadagi `cache_control`) | Kesh nuqtalarini qo‘lda boshqarish shart emas |
| 2026-03-13 | 1M kontekst — beta’siz, standart narxda (4.6) | `context-1m` sarlavhasi kerak emas |
| 2026-03-16 | `thinking.display: 'omitted'` | Oqim tezroq; imzo saqlanadi |
| 2026-04-08 | **Managed Agents** (beta), `ant` CLI | Agent sikli va sandbox — Anthropic tomonida |
| 2026-04-16 | Opus 4.7: yangi tokenizer, `xhigh` effort, task budgets | Tokenlar soni o‘zgardi — narx va limitlarni qayta o‘lchang |
| 2026-05-28 | Opus 4.8: suhbat o‘rtasidagi `system` xabarlar, `stop_details` | Rad etish toifasi bo‘yicha marshrut (11-bob) |
| 2026-07-24 | Opus 5: effort zinasi `max` bilan, server tomoni `fallbacks` (beta) | — |
| 2026-09-01 | Fable 5.1: majburiy `tool_choice` yo‘q, thinking prefiks tekshiruvi | Strict tools / structured output; tarix append-only |
| 2026-09-22 | **Opus 5.5** ($4 / $20), inline tools (beta) | Opus narxi pasaydi |
| 2026-10-07 | **Haiku 5.5**; Sonnet 5.5 kesh o‘qishi $0.10 | Arzon marshrut va kaskad (12-bob) |
| 2026-10-21 | **API `2026-10-21`**, yangi SDK major versiyalari (TS 1.0.0, Python 2.0.0, Go 2.0.0, Java 3.0.0…), Apache 2.0 | `temperature`, `top_p`, `top_k` → `400` |
| 2026-10-28 | So‘rov hajmi limiti 32 → 128 MB | Katta PDF va rasmlar |
| 2026-11-09 | **Fable 5.2** ($8 / $40), fast mode ($16 / $80) | — |

::: api anthropic-version: 2026-10-21 ¦ HTTP sarlavha · SDK
API xatti-harakati **versiya sarlavhasi** bilan belgilanadi. SDK o‘z versiyasiga mos sarlavhani o‘zi yuboradi: TypeScript SDK 1.x — `2026-10-21`. SDK’ni major versiyaga yangilash — API versiyasini ham almashtirish demak.

```ts
// package.json: "@anthropic-ai/sdk": "^1.0.0"  → har so‘rovda anthropic-version: 2026-10-21
const client = new Anthropic()
await client.messages.create({ model: 'claude-sonnet-5-5', max_tokens: 1024, temperature: 0.2, messages })
// → 400: temperature: This parameter is not supported in API version 2026-10-21. Remove it from the request.
```

**Qachon:** SDK major yangilanishi — alohida PR, changelog va migratsiya qo‘llanmasini o‘qib, testlar (mock) va eval bilan. **Qachon emas:** “`npm update` hammasini yangilab qo‘ydi” — lockfile va Renovate/Dependabot’da major versiyalarni alohida guruhlang.

**Tipik xato:** xatoni “model yomonlashdi” deb o‘ylash — aslida so‘rov parametri endi qabul qilinmaydi. `400` xabarini to‘liq loglang (2-bob).
:::

## MCP

- **2025-11-25** reviziyasi: elicitation URL rejimi, tasks (eksperimental), OAuth yaxshilanishlari.
- **2026-07-28** reviziyasi: **holatsiz** protokol, `server/discover`, `subscriptions/listen`, kesh maslahatlari; Roots, Sampling, Logging va eski HTTP+SSE transporti — **eskirgan**; dinamik klient ro‘yxatdan o‘tkazish (DCR) o‘rniga Client ID Metadata Documents; tasks — rasmiy kengaytma.
- **TypeScript SDK v2**: yagona `@modelcontextprotocol/sdk` o‘rniga `@modelcontextprotocol/server`, `client`, `node` paketlari, Zod 4, `createMcpHandler`; joriy versiya 2.4 (9-bob).
- **Messages API MCP connector**: `mcp-client-2025-11-20`, keyin tool-list pinning bilan `mcp-client-2026-09-15`.

## Embeddinglar va qidiruv

- **Voyage 4** (2026-yanvar): `voyage-4-large`, `voyage-4`, `voyage-4-lite`, ochiq vaznli `voyage-4-nano`; keyin `voyage-context-4` (iyun), `voyage-code-4` (avgust), reranker’lar `rerank-3` va `rerank-3-lite` (sentabr).
- **Voyage — MongoDB Atlas tarkibida**: kalitlar Atlas’da, endpoint `ai.mongodb.com` (6-bob).
- **pgvector 0.8.x**: iterativ indeks skanlari (filtrli qidiruv ishonchli), 0.8.3–0.8.7 da HNSW vakuum va IVFFlat tuzatishlari; PostgreSQL 18–19.
- **Search result bloklari** va **arzon kesh o‘qish + 1M kontekst** — kichik bilim bazalari uchun RAG’siz yondashuv amaliy bo‘ldi (7-bob).

::: warn Diqqat
Embedding modelini almashtirish — **butun indeksni qayta hisoblash** demak: `voyage-3` va `voyage-4` vektorlari bir fazoda emas, ularni aralashtirib qidirib bo‘lmaydi. Shuning uchun jadvalda `model` ustuni bor (6-bob): yangi model bilan parallel indeks quriladi, eval bilan solishtiriladi, keyin almashtiriladi.
:::

## Xavfsizlik

- **OWASP Top 10 for LLM Applications 2026** (avgust): Excessive Agency — 3-o‘rin, Unbounded Consumption — 6-o‘rin, System Prompt Leakage → Hidden Context Exposure; prompt injection ko‘p modalli hujumlarni ham qamraydi (11-bob).
- **MCP 2026-07-28** xavfsizlik amaliyotlari: token passthrough taqiqi, auditoriya tekshiruvi, Client ID Metadata Documents (9-bob).
- **Claude**: `stop_details` bilan rad etish toifalari; Fable 5.1 dan boshlab generatsiya qilingan matnda Anthropic **watermark**i (noyabrda eski modellarga ham kengaydi); Fable modellari uchun 30 kunlik saqlash talabi.

## Eski kodni yangilash: migratsiya ro‘yxati

| Eski | Yangi | Sabab |
|---|---|---|
| `temperature`, `top_p`, `top_k` | Olib tashlang; xilma-xillik — prompt yoki bir necha variant so‘rash orqali | API `2026-10-21` da `400` |
| `thinking: { type: 'enabled', budget_tokens }` | `{ type: 'adaptive' }` + `output_config.effort` | Claude 5 oilasida `400` |
| `thinking: { type: 'disabled' }` | Olib tashlang, `effort: 'low'` | Fable, Opus 5.5, Sonnet 5.5 da `400` |
| Oxirgi `assistant` xabari (prefill) | Structured output yoki aniq yo‘riqnoma | 4.6 dan beri `400` |
| `output_format` (beta sarlavha bilan) | `output_config.format` | GA, 2026-01-29 |
| `tool_choice: { type: 'any' \| 'tool' }` | `auto` + strict tools yoki structured output | Fable 5.x, Opus 5.5, Sonnet 5.5 da `400` |
| `claude-sonnet-4-5-20250929` va boshqa eski ID’lar | `claude-sonnet-5-5` va h.k. | Ishdan chiqqan model — xato |
| Qo‘lda kesh nuqtalari hamma joyda | Yuqori darajadagi `cache_control` + kerakli joyda nuqta | Soddaroq, siljiydigan kesh |
| `@modelcontextprotocol/sdk` (v1) | `@modelcontextprotocol/server` / `client` (v2) | v2 — joriy |
| MCP HTTP+SSE transporti | Streamable HTTP | Eskirgan |
| `voyage-3*` | `voyage-4*` — qayta embedding bilan | Yangi seriya |

Migratsiya tartibi: 1) mock testlar yashil; 2) yangi model/SDK bilan **eval** (10-bob) — sifat, narx, kechikish; 3) prompt moslashtirish (yangi modellar ko‘rsatmalarga aniqroq amal qiladi — “MUST”larni yumshating, 3-bob); 4) feature flag bilan bosqichma-bosqich; 5) eski yo‘lni bir reliz davomida saqlang.

## Yangiliklarni kuzatish tartibi

| Manba | Nima uchun | Qanchalik tez-tez |
|---|---|---|
| Claude Platform **release notes** | API, modellar, beta sarlavhalar | Har hafta |
| **Model deprecations** sahifasi | Ishdan chiqarish sanalari | Har oy + kalendar eslatma |
| SDK **CHANGELOG** / GitHub releases | Breaking changes, yangi yordamchilar | Har major/minor |
| MCP spetsifikatsiyasi **changelog** | Protokol reviziyalari | Har reviziya |
| Voyage / MongoDB changelog | Yangi embedding va reranker modellar | Har chorak |
| OWASP GenAI Security Project | Xavflar ro‘yxati, qo‘llanmalar | Yiliga |

**Jamoaviy amaliyot**: oyiga bir marta “AI stack review” — o‘zgarishlar ro‘yxati, ta’sir bahosi, Jira/Linear vazifalari. Avtomatlashtirish: konfiguratsiyadagi model ID’larini deprecations jadvali bilan solishtirib alert berish (mashq 3), Renovate’da `@anthropic-ai/sdk` va MCP paketlarini alohida guruh, CI’da “noma’lum model ID” tekshiruvi.

::: rare
- **Models API** (`GET /v1/models`) — `max_input_tokens`, `max_tokens` va `capabilities` (thinking turlari, server asboblari): modelning imkoniyatlarini kodda tekshirish mumkin.
- **Server tomoni `fallbacks`** (beta) — model mavjud bo‘lmasa API o‘zi zaxiraga o‘tadi.
- **Cache diagnostics** — `cache_miss_reason`: kesh nega ishlamaganini API aytadi.
- **Workload Identity Federation** — statik API kalitlari o‘rniga qisqa muddatli OIDC tokenlar.
- **Claude Platform on AWS**, **Google Cloud**, **Microsoft Foundry** — bir xil Messages API boshqa bulutlar ichida.
:::

## Muqobillar

| Yondashuv | Qachon |
|---|---|
| **Eng so‘nggi modelga darhol o‘tish** | Prototip, ichki vositalar; eval to‘plami tayyor bo‘lsa |
| **Bir avlod orqada yurish** | Regulyatsiya, katta eval xarajati; lekin deprecation sanalarini nazorat qiling |
| **Model “snapshot”ini qotirish** | Claude 5 oilasida ID’lar o‘zi qat’iy (`claude-opus-5-5`) — alias’lar bilan ehtiyot bo‘ling |
| **Bir nechta provayder** | Mavjudlik va narx raqobati uchun; har funksiya eval bilan (12-bob) |

## Tipik xatolar

1. **Model ID kodda tarqalgan** — ishdan chiqarilganda o‘nlab joyni qidirish.
2. **Deprecation e’lonini o‘tkazib yuborish** — ilova sana kelganda to‘satdan xato beradi.
3. **SDK major versiyasini changelog o‘qimay yangilash** — `temperature` kabi parametrlar `400` beradi.
4. **Yangi modelga eval’siz o‘tish** — “aqlliroq” model sizning vazifangizda boshqacha ishlashi mumkin.
5. **Eski prompt uslubini saqlash** — kuchli “MUST”lar, qo‘lda chain-of-thought, prefill.
6. **Tokenizer o‘zgarishini hisobga olmaslik** — xarajat va kontekst limitlari siljiydi.
7. **Embedding modelini almashtirib, indeksni qayta qurmaslik.**
8. **Beta sarlavhalarini abadiy qoldirish** — GA bo‘lgach ular keraksiz, ba’zan boshqa xatti-harakat beradi.
9. **Oqim parserining noma’lum hodisada yiqilishi** — API yangi hodisa turi qo‘shadi (mashq 2).
10. **Yangiliklarni faqat ijtimoiy tarmoqdan kuzatish** — rasmiy release notes va changelog’lar asosiy manba.

## Xavfsizlik

- **Ishdan chiqqan modelga “eng yaqin” noma’lum provayderga o‘tish** — ma’lumotlar qayerga ketishini tekshirmasdan qilinmaydi.
- **Yangi model — yangi xavfsizlik bahosi**: rad etish xatti-harakati, prompt injection’ga chidamlilik, asbob chaqirish uslubi o‘zgaradi; 11-bobdagi red-team to‘plamini qayta ishga tushiring.
- **SDK yangilanishlari** — ta’minot zanjiri: lockfile, imzolangan paketlar, `npm audit`, Renovate’da kutish muddati.
- **Ma’lumot saqlash talablari** model bo‘yicha farq qiladi (masalan, Fable uchun 30 kun) — maxfiy ma’lumotli funksiyalar uchun tekshiring.

::: new 2026-dekabr holatiga eng muhim beshta o‘zgarish
- **API `2026-10-21`** va SDK 1.0: sampling parametrlari yo‘q, adaptive thinking + effort — standart.
- **Claude 5.5 avlodi**: Opus 5.5 ($4 / $20), Sonnet 5.5, Haiku 5.5; Fable 5.2 — eng kuchli ommaviy model.
- **Structured outputs va strict tools** — majburiy `tool_choice` o‘rnini egalladi.
- **MCP 2026-07-28** — holatsiz protokol va TypeScript SDK v2.
- **OWASP LLM Top 10 2026** — agentlar xavfi (Excessive Agency) yuqoriga ko‘tarildi.
:::

## Mashqlar

:::: ex o‘rta | So‘rovni yangi API’ga ko‘chirish
`migrateRequest(old)` → yangi obyekt (kirish **o‘zgarmasin**): 1) `model` — `REPLACEMENT` jadvali bo‘yicha (yo‘q bo‘lsa o‘zgarmaydi); 2) `temperature`, `top_p`, `top_k` — olib tashlanadi; 3) `output_format` → `output_config.format`; 4) `thinking.type === 'enabled'` → `{ type: 'adaptive' }` va `output_config.effort`: `budget_tokens < 4000` — `low`, `< 16000` — `medium`, aks holda `high` (effort allaqachon bo‘lsa — tegmang); 5) `thinking.type === 'disabled'` → `thinking` olib tashlanadi, effort yo‘q bo‘lsa — `low`; 6) oxirgi `assistant` xabari (prefill) olib tashlanadi; 7) `tool_choice` turi `any` yoki `tool` bo‘lsa → `{ type: 'auto' }`.
::: ans
```js
const effortFor = budget => budget < 4000 ? 'low' : budget < 16000 ? 'medium' : 'high'

function migrateRequest(old) {
  const p = structuredClone(old)
  p.model = REPLACEMENT[p.model] ?? p.model
  delete p.temperature; delete p.top_p; delete p.top_k
  const oc = { ...(p.output_config ?? {}) }
  if (p.output_format) { oc.format = p.output_format; delete p.output_format }
  if (p.thinking?.type === 'enabled') {
    oc.effort ??= effortFor(p.thinking.budget_tokens)
    p.thinking = { type: 'adaptive' }
  } else if (p.thinking?.type === 'disabled') {
    oc.effort ??= 'low'
    delete p.thinking
  }
  if (Object.keys(oc).length) p.output_config = oc
  if (p.messages.at(-1)?.role === 'assistant') p.messages = p.messages.slice(0, -1)
  if (p.tool_choice?.type === 'any' || p.tool_choice?.type === 'tool') p.tool_choice = { type: 'auto' }
  return p
}
```
Avtomatik migratsiya — faqat birinchi qadam: prefill o‘rniga format yoki yo‘riqnoma kerakmi, majburiy asbob o‘rniga strict tool yetarlimi — har funksiya uchun eval hal qiladi.
:::
::::

:::: ex oson | Oqimga chidamli parser
`reduceEvents(events)` → `{ text, stopReason, outputTokens }`: xom oqim hodisalari (`message_start`, `content_block_delta`, `message_delta`, …). Matn — faqat `text_delta` lardan; `stopReason` va `outputTokens` — `message_delta` dan; `error` hodisasi — `Error(error.message)`. **Noma’lum** hodisa va delta turlari jimgina o‘tkazib yuborilsin — API yangilarini qo‘shib boradi.
::: ans
```js
function reduceEvents(events) {
  let text = '', stopReason = null, outputTokens = 0
  for (const ev of events) {
    if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') text += ev.delta.text
    else if (ev.type === 'message_delta') {
      stopReason = ev.delta?.stop_reason ?? stopReason
      outputTokens = ev.usage?.output_tokens ?? outputTokens
    } else if (ev.type === 'error') throw new Error(ev.error?.message ?? 'Oqim xatosi')
    // qolganlari (ping, thinking, yangi turlar) — e’tiborsiz
  }
  return { text, stopReason, outputTokens }
}
```
API hujjati buni ochiq aytadi: yangi hodisa turlari qo‘shilishi mumkin, klient ularni o‘tkazib yuborishi kerak. Rasmiy SDK’lar shunday qiladi.
:::
::::

:::: ex o‘rta | Model hayot sikli hisoboti
`lifecycleReport(config, models, today)`: `config` — `[{ feature, model }]`, `models` — `MODELS` jadvali (`id`, `retiresOn`, `notBefore`, `replacement`), `today` — `'YYYY-MM-DD'`. Har funksiya uchun `{ feature, model, level, days, replacement }`: jadvalda yo‘q — `unknown` (`days: null`); `retiresOn` o‘tgan — `retired`; kelajakda — `deprecated`; e’lon yo‘q, `notBefore` gacha ≤ 90 kun (o‘tib ketgan bo‘lsa ham) — `watch`; aks holda `ok`. `days` — tegishli sanagacha kunlar (UTC). Tartib: `retired`, `deprecated`, `watch`, `unknown`, `ok`, keyin `feature` bo‘yicha.
::: ans
```js
const ORDER = ['retired', 'deprecated', 'watch', 'unknown', 'ok']
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

function lifecycleReport(config, models, today) {
  const byId = new Map(models.map(m => [m.id, m]))
  return config.map(({ feature, model }) => {
    const m = byId.get(model)
    if (!m) return { feature, model, level: 'unknown', days: null, replacement: null }
    const replacement = m.replacement ?? null
    if (m.retiresOn) {
      const days = daysBetween(today, m.retiresOn)
      return { feature, model, level: days <= 0 ? 'retired' : 'deprecated', days, replacement }
    }
    const days = daysBetween(today, m.notBefore)
    return { feature, model, level: days <= 90 ? 'watch' : 'ok', days, replacement }
  }).sort((a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level) || a.feature.localeCompare(b.feature))
}
```
Bu funksiya CI’da yoki kunlik cron’da ishlaydi: `retired` — build qizil, `deprecated` — alert va vazifa, `watch` — haftalik hisobotda.
:::
::::

::: q
1. Claude 5 oilasida qaysi modellar bor va qaysi biri qaysi ish uchun?
2. API `2026-10-21` versiyasi nimani o‘zgartirdi va u kodga qanday yetib keladi?
3. `budget_tokens` dan effort’ga o‘tish nima uchun kerak bo‘ldi?
4. Model deprecation jarayoni qanday: e’lon, ishdan chiqarish, tavsiya etilgan almashtirish?
5. MCP 2026-07-28 reviziyasidagi asosiy o‘zgarishlar qaysilar?
6. Embedding modelini almashtirishda nima qilish kerak?
7. Oqim parseri nega noma’lum hodisalarni o‘tkazib yuborishi kerak?
8. Jamoada AI stack yangiliklarini kuzatish jarayonini qanday tashkil qilasiz?
:::

::: src
- [Claude Platform: Release notes](https://platform.claude.com/docs/en/release-notes/overview)
- [Claude Platform: Model deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations)
- [Claude Platform: Migration guide](https://platform.claude.com/docs/en/about-claude/models/migration-guide)
- [Anthropic: Fable va Mythos’ga kirish haqida bayonot](https://www.anthropic.com/news/fable-mythos-access)
- [Model Context Protocol: Specification](https://modelcontextprotocol.io/specification)
- [OWASP GenAI Security Project](https://genai.owasp.org/)
:::
