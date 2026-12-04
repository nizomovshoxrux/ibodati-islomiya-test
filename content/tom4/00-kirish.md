---
num: 0
title: 4-tom haqida: AI Engineering
short: Kirish
en: How this volume works
zone: blue
zonename: Kirish
roadmap: 15–25-haftalar
time: 30 daqiqa
versions: Claude API 2026-10-21 · @anthropic-ai/sdk 1.16 · MCP 2026-07-28 · pgvector 0.8
lead: Birinchi uch tomda TaskFlow’ning frontendi, API’si va ma’lumotlar bazasi qurildi. Bu tomda unga til modeli qo‘shiladi — lekin “chatbot qo‘shib qo‘yish” emas, muhandislik sifatida. LLM qanday ishlaydi va nimaga qodir emas, Claude API, prompt dizayni, structured output, tool calling, embeddinglar va RAG, agentlar, MCP, baholash, xavfsizlik va production. Har bobdagi kod mashqlari shu yerning o‘zida — brauzerdagi o‘quv Claude API, o‘quv embedding modeli, haqiqiy MCP SDK va pgvector bilan tekshiriladi.
---

## Bu tom nimani beradi

Roadmapning **4-bosqichi (15–25-haftalar)** — AI Engineering — shu tomda. “AI engineer” bu yerda model o‘qitadigan odam emas: tayyor modelni (API orqali) **ilovaga ishonchli ulay oladigan** dasturchi. Uning ishi — model chaqiruvini oddiy funksiyadek emas, **ishonchsiz, qimmat va sekin tashqi servis** sifatida loyihalash: kirishni tayyorlash, chiqishni tekshirish, xatolar va xarajatni boshqarish, sifatni o‘lchash.

Tom oxirida quyidagilarni qila olishingiz kerak:

- LLM nima qila oladi va nima qila olmasligini tushuntirish: tokenlar, kontekst oynasi, gallyutsinatsiya, thinking, model tanlash va narx.
- Claude API bilan to‘g‘ri ishlash: xabarlar, oqim (streaming), xatolar va qayta urinishlar, `stop_reason`, token va xarajat hisobi.
- Barqaror prompt yozish va uni versiyalash; javobni **sxemaga mos JSON** ko‘rinishida olish.
- Modelga asboblar (tools) berish, tool calling siklini xavfsiz yozish, tasdiq talab qiladigan amallarni ajratish.
- Embeddinglar va pgvector bilan semantik qidiruv; RAG: indekslash, qidirish, qayta saralash, manbaga havola.
- Workflow va agentlarni loyihalash: chegaralar, byudjet, kontekstni boshqarish, inson nazorati.
- MCP server yozish va uni Claude’ga ulash.
- Eval’lar bilan sifatni o‘lchash, prompt injection va boshqa AI xavflaridan himoyalanish, production’da kesh, xarajat va kuzatuv.

## Loyiha: TaskFlow AI

TaskFlow’ning arxitekturasi o‘zgarmaydi: Vue frontend → NestJS API → PostgreSQL, Redis va navbatlar. AI — **backend’dagi yana bir servis** (`AiService`): frontend hech qachon model API’siga to‘g‘ridan-to‘g‘ri murojaat qilmaydi, API kaliti faqat serverda.

| Imkoniyat | Nima qiladi | Qaysi bobda |
|---|---|---|
| Vazifani matndan yaratish | “Ertaga soat 10 gacha hisobotni Malikaga ber” → sarlavha, muddat, ijrochi, ustuvorlik | 4 — structured output |
| Murojaatlarni saralash | Yordam xizmatiga kelgan xatni toifa va ustuvorlik bo‘yicha belgilash | 3, 10 — prompt va baholash |
| AI yordamchi | “Kechikkan vazifalarimni ko‘rsat va muddatini surib qo‘y” — asboblar orqali | 5, 8 — tool calling, agentlar |
| Yordam markazi bo‘yicha savol-javob | Hujjatlardan javob, manbaga havola bilan | 6, 7 — embeddinglar, RAG |
| TaskFlow MCP serveri | Claude (yoki boshqa MCP klient) TaskFlow vazifalari bilan ishlaydi | 9 — MCP |
| Haftalik hisobot | Fon vazifasi: loyiha holatini yig‘ib, qisqa xulosa yozish | 8, 12 — agent va navbat |

Har bobda kod ikki qatlamda beriladi: **mashq** (sandbox’da ishlaydigan qisqa funksiya) va **TaskFlow’dagi o‘rni** (NestJS servisi, controller yoki konfiguratsiya). Mashqda modelni o‘quv nusxa almashtiradi, production kodda — haqiqiy `@anthropic-ai/sdk`.

## Nega Claude va nega bitta provayder

Kod misollari **Anthropic Claude API** va rasmiy TypeScript SDK’da. Sabab — bitta API’ni chuqur o‘rganish keng, lekin yuzaki ko‘rib chiqishdan foydaliroq: xabarlar, tool calling, structured output, prompt kesh, oqim — bu tushunchalar boshqa provayderlarda (OpenAI, Google Gemini, ochiq modellar) ham bor, faqat parametr nomlari farq qiladi. 1- va 14-boblarda ular solishtiriladi; provayderni almashtirish kerak bo‘lsa, bitta adapter qatlami (masalan, Vercel AI SDK) yetadi — 12-bob.

Embeddinglar uchun — **Voyage AI** (Anthropic’ning o‘zi embedding modeli bermaydi va hujjatlarida Voyage’ni tavsiya qiladi). Vektorlar saqlanadigan joy — 3-tomdagi **PostgreSQL**, `pgvector` kengaytmasi bilan: alohida vektor bazasi shart emas.

## Har mavzu bitta shablon bo‘yicha

Oldingi tomlardagi shablon saqlangan: **vazifasi**, **qachon va qayerda**, **qanday ishlaydi** (diagramma bilan), **API kartalari**, **kamroq kerak bo‘ladi**, **muqobillar**, **tipik xatolar**, **xavfsizlik**, **yangi**, **mashqlar** va **manbalar**. Bu tomda API kartasi ko‘pincha SDK metodi yoki so‘rov parametri bo‘ladi:

::: api client.messages.create({ model, max_tokens, messages }) ¦ @anthropic-ai/sdk
Modelga bitta so‘rov yuboradi va to‘liq javobni (`Message`) qaytaradi. API **holatsiz**: model oldingi xabarlarni eslamaydi — suhbat tarixini har safar `messages` da o‘zingiz yuborasiz.

**Qaytaradi:** `{ id, model, content: [...bloklar], stop_reason, usage }`. `content` — bloklar ro‘yxati: `text`, `thinking`, `tool_use` va boshqalar; matnni **turi bo‘yicha** tanlang, `content[0]` deb emas.

```ts
import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic()            // ANTHROPIC_API_KEY muhit o‘zgaruvchisidan
const msg = await client.messages.create({
  model: 'claude-opus-5-5',
  max_tokens: 1024,
  messages: [{ role: 'user', content: 'TaskFlow uchun 3 ta vazifa nomini taklif qil' }],
})
const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('')
console.log(text, msg.stop_reason, msg.usage.output_tokens)
// "1. Login ekranini yangilash …"  end_turn  412
```

**Qachon:** har bir “bir savol — bir javob” chaqiruvi; uzun javob yoki chat UI uchun — `messages.stream()` (2-bob). **Qachon emas:** brauzerdagi kodda — kalit oshkor bo‘ladi.

**Tipik xato:** `msg.content[0].text` — Claude 5 modellarida javob ko‘pincha `thinking` bloki bilan boshlanadi va `content[0].text` `undefined` bo‘ladi.
:::

## Mashqlar bu tomda qanday ishlaydi

Haqiqiy model API’si pullik, sekin va **har safar boshqacha javob beradi** — bunday narsani avtomatik test bilan tekshirib bo‘lmaydi. Shuning uchun sandbox’da **o‘quv nusxalar** ishlaydi:

- **O‘quv Claude API** (`import Anthropic from '@anthropic-ai/sdk'`). SDK’ning o‘sha metodlari: `messages.create`, `stream`, `parse`, `countTokens`; o‘sha xato sinflari (`RateLimitError`, `OverloadedError`, …), qayta urinishlar, `usage` va prompt kesh hisobi. So‘rov haqiqiy API kabi **tekshiriladi**: `temperature` yuborsangiz yoki `tool_result` ni unutsangiz — xuddi API’dagidek `400` xatosi. Javobni esa model emas, mashq sozlamasi beradi: global `llm` obyekti orqali (`llm.respond(...)`, `llm.queue(...)`, `llm.fail(429)`). Bu sozlama “Yordamchi kod” bo‘limida ochiq turadi — test qaysi vaziyatni tekshirayotgani ko‘rinib turadi.
- **O‘quv embedding modeli** (`import { VoyageAIClient } from 'voyageai'`). Haqiqiy neyron tarmoq emas: so‘z o‘zaklari va sinonim guruhlaridan yasalgan “o‘yinchoq” vektorlar. Lekin xossalari o‘xshash: “parolni unutdim” va “password reset” yaqin, “to‘lov” va “eksport” uzoq; o‘lcham, `inputType`, partiyalar va limitlar API’dagidek.
- **MCP** — o‘quv nusxa emas, **haqiqiy** `@modelcontextprotocol/server` va `client` 2.4 paketlari; server va klient brauzer ichida xotiradagi transport bilan ulanadi.
- **pgvector** — 3-tomdagi brauzer ichidagi PostgreSQL’da, haqiqiy kengaytma: `vector` turi, masofa operatorlari, HNSW indeksi.

::: warn Diqqat
O‘quv API **modelning aqlini** emas, **API shartnomasini** o‘rgatadi: so‘rov shakli, javob tuzilmasi, xatolar, tokenlar. Modelning haqiqiy xulqi — prompt qanchalik yaxshi ishlashi, gallyutsinatsiya, uslub — faqat haqiqiy model bilan ko‘rinadi. Shuning uchun har bobda “haqiqiy API bilan sinang” topshirig‘i bor; buning uchun Claude Console’da kalit va kichik balans kerak.
:::

## Ish muhiti

| Vosita | Versiya | Nima uchun |
|---|---|---|
| Node.js | 26 LTS | Oldingi tomlardagi kabi |
| `@anthropic-ai/sdk` | 1.16 (API versiyasi `2026-10-21`) | Claude API’ning rasmiy TypeScript SDK’si |
| Claude Console | — | API kaliti, xarajat limitlari, Workbench’da promptni sinash |
| `voyageai` | 0.6 | Embedding va reranking (6–7-boblar) |
| PostgreSQL + `pgvector` | 19 + 0.8.7 | Vektorlarni saqlash va qidirish |
| `@modelcontextprotocol/server`, `client` | 2.4 (spec `2026-07-28`) | MCP server va klient (9-bob) |
| `zod` | 4.x | Sxemalar: structured output, tool kirishlari |
| Claude Code (ixtiyoriy) | — | Terminaldagi agent; MCP serveringizni sinash uchun qulay |

API kalitini **faqat** muhit o‘zgaruvchisida saqlang (`ANTHROPIC_API_KEY`, `VOYAGE_API_KEY`), `.env` faylini git’ga qo‘shmang (2-tom 10-bob). Console’da **oylik xarajat limiti** qo‘ying — tsikl ichida xato qilingan agent bir necha daqiqada kutilmagan hisob chiqarishi mumkin.

::: tip Maslahat
O‘rganish paytida arzon model bilan boshlang: `claude-haiku-5-5` ning narxi 1 million kirish tokeni uchun $0.10 — yuzlab tajriba bir necha sent turadi. Natija yetarli bo‘lmagan joyda `claude-sonnet-5-5` yoki `claude-opus-5-5` ga o‘ting va farqni o‘zingiz ko‘ring.
:::

## Bob va hafta xaritasi

| Bob | Roadmap haftasi | TaskFlow’dagi o‘rni |
|---|---|---|
| 1 · LLM asoslari | 15-hafta | model tanlash, narx va kontekst hisobi |
| 2 · Claude API | 15–16-haftalar | `AiService`, oqim, xatolar |
| 3 · Prompt dizayni | 16-hafta | murojaatlarni saralash promptlari |
| 4 · Structured output | 17-hafta | matndan vazifa yaratish |
| 5 · Tool calling | 17–18-haftalar | AI yordamchi asboblari |
| 6 · Embeddinglar | 19-hafta | pgvector, semantik qidiruv |
| 7 · RAG | 19–20-haftalar | yordam markazi bo‘yicha savol-javob |
| 8 · Agentlar | 21–22-haftalar | ko‘p qadamli vazifalar, haftalik hisobot |
| 9 · MCP | 22–23-haftalar | TaskFlow MCP serveri |
| 10 · Baholash | 23–24-haftalar | eval to‘plami, CI’da sifat darvozasi |
| 11 · AI xavfsizligi | 24-hafta | prompt injection, ruxsatlar, limitlar |
| 12 · Production | 25-hafta | kesh, xarajat, oqimli UI, kuzatuv |

::: note Eslatma
Bu tom yozilish jarayonida: tayyor boblar sidebar’da ochiq, qolganlari “yozilmoqda” belgisi bilan ko‘rinadi. AI sohasi tez o‘zgaradi — model nomlari, narxlar va beta imkoniyatlar 2026-dekabr holatiga ko‘ra; yangilarini 13-bobda va rasmiy hujjatlarda tekshiring.
:::

::: src
- [Claude Platform: Models overview](https://platform.claude.com/docs/about-claude/models/overview)
- [Claude API: Versions (2026-10-21)](https://platform.claude.com/docs/en/api/versioning)
- [Anthropic TypeScript SDK](https://github.com/anthropics/anthropic-sdk-typescript)
- [Model Context Protocol: Specification 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog.md)
- [pgvector](https://github.com/pgvector/pgvector)
- [Claude Platform: Embeddings (Voyage AI)](https://platform.claude.com/docs/en/build-with-claude/embeddings)
:::
