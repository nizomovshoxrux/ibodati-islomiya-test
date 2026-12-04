---
num: 1
title: LLM asoslari: tokenlar, kontekst, thinking va model tanlash
short: LLM asoslari
en: How large language models work and what they cost
zone: blue
zonename: Poydevor
roadmap: 15-hafta
time: 6–8 soat
versions: Claude Fable 5.2 · Opus 5.5 · Sonnet 5.5 · Haiku 5.5 · API 2026-10-21
lead: Model bilan to‘g‘ri ishlash uchun uning ichki matematikasini bilish shart emas, lekin bir nechta xossasini bilmaslik qimmatga tushadi. Model matnni **token**larga bo‘lib o‘qiydi va bittalab yozadi; har so‘rovda butun kontekstni qaytadan oladi va hech narsani eslab qolmaydi; javobi ehtimoliy — ishonchli ohangda xato qilishi mumkin; “o‘ylash” (thinking) ham pullik token. Bob shu xossalarni, kontekst oynasini, effort va adaptive thinking’ni, joriy Claude modellarini, narxni hisoblashni va LLM qayerda kerak emasligini beradi.
---

## LLM nima qiladi

**Vazifasi.** Katta til modeli (LLM) — berilgan matnning **davomini** yozadigan neyron tarmoq. U ulkan matn to‘plamida “keyingi bo‘lak nima bo‘ladi?” degan savolga javob berishga o‘qitilgan, keyin ko‘rsatmalarga amal qilish, xavfsiz va foydali javob berishga moslashtirilgan (instruction tuning, inson va AI fikr-mulohazasi bilan o‘qitish). Natijada u savolga javob beradi, kod yozadi, matnni qisqartiradi, tasniflaydi va asboblarni chaqiradi — lekin hammasining ostida bitta mexanizm: **keyingi tokenni tanlash**.

::: fig Model har qadamda keyingi token ehtimollarini hisoblaydi, bittasini tanlaydi va kontekstga qo‘shadi
<!--dg:llm_loop-->
:::

Bundan kelib chiqadigan muhandislik xulosalari:

| Xossa | Amaldagi oqibati |
|---|---|
| Javob ehtimoliy | Bir savolga har safar boshqacha matn; testlar aniq matnni emas, **xossalarni** tekshiradi (10-bob) |
| Model faktlar bazasi emas | Ishonchli ohangdagi noto‘g‘ri javob — **gallyutsinatsiya**; muhim faktlar manbadan berilsin (RAG, 7-bob) yoki asbob bilan olinsin (5-bob) |
| Bilim muddati bor | Joriy Claude modellarining ishonchli bilimi — **2026-yil iyunigacha**; undan keyingi narsalarni model bilmaydi |
| Holatsiz | Model oldingi so‘rovni eslamaydi; “xotira” — siz yuboradigan tarix |
| Chiqish ketma-ket yaratiladi | Uzun javob sekin; foydalanuvchiga **oqim** bilan ko‘rsatiladi (2-bob) |
| Hamma narsa token | Narx, tezlik va sig‘im tokenlarda o‘lchanadi |

**Qachon kerak:** tabiiy tildagi kirish (xat, izoh, hujjat), noaniq qoidalar (tasniflash, xulosa, tarjima), matn yoki kod yaratish, ko‘p qadamli vazifani asboblar bilan bajarish. **Qachon emas:** aniq qoida bilan yechiladigan ish (sanani formatlash, email tekshirish, hisob-kitob) — oddiy kod tezroq, arzonroq va har doim to‘g‘ri.

## Tokenlar

**Vazifasi.** Model matnni harflar yoki so‘zlar bilan emas, **token**lar bilan ko‘radi: tez-tez uchraydigan so‘z bo‘laklari lug‘ati (subword). “TaskFlow” bir-ikki token, kam uchraydigan so‘z yoki kod esa ko‘proq bo‘laklarga bo‘linadi. Tokenizer modelga bog‘liq; joriy Claude tokenizer’ida (Opus 4.7 dan beri) 1M token ≈ **2,5 million belgi** ≈ 555 ming inglizcha so‘z.

- **Til farqi.** O‘zbek tili lug‘atda ingliz tilichalik ko‘p uchramaydi va qo‘shimchalarga boy — bir xil ma’no odatda ko‘proq tokenga tushadi. Aniq sonni **o‘lchang**, taxmin qilmang.
- **Nima token sarflaydi:** system prompt, butun suhbat tarixi, asbob ta’riflari (asboblar bo‘lsa — yana ~286 token xizmat matni), hujjatlar, rasmlar, PDF va — chiqishda — javob hamda **thinking**.
- **Narx va limitlar** tokenda: kirish (input) va chiqish (output) alohida narxlanadi, chiqish odatda **5 baravar** qimmat.

::: api client.messages.countTokens({ model, messages, system?, tools? }) ¦ @anthropic-ai/sdk
So‘rovni modelga yubormasdan, uning **kirish tokenlari** sonini qaytaradi. Parametrlar `messages.create` bilan bir xil (`max_tokens` dan tashqari) — asboblar, rasmlar va system ham hisobga olinadi. Chaqiruv bepul (alohida rate limit bilan).

**Qaytaradi:** `{ input_tokens: number }`.

```ts
const { input_tokens } = await client.messages.countTokens({
  model: 'claude-haiku-5-5',
  system: SUPPORT_PROMPT,
  messages: [{ role: 'user', content: ticket.body }],
})
if (input_tokens > 50_000) throw new BadRequestException('Murojaat juda uzun')
```

**Qachon:** foydalanuvchi yuborgan katta matn (fayl, uzun xat) oldidan, kontekstni kesish strategiyasini tanlashda, xarajatni oldindan baholashda. **Qachon emas:** har oddiy so‘rov oldidan — javobdagi `usage` baribir aniq sonni beradi, ortiqcha tarmoq chaqiruvi.

**Tipik xato:** `text.length / 4` kabi taxmin bilan limitni tekshirish — tilga va matn turiga qarab ikki baravargacha adashadi.
:::

## Kontekst oynasi

**Vazifasi.** Kontekst oynasi — bitta so‘rovda model **ko‘ra oladigan** jami tokenlar: kirishdagi hamma narsa va yoziladigan javob. Joriy Claude modellarida — **1M token**, bitta javob (sinxron API’da) — **128K** tokengacha.

::: fig Kontekst nimalardan to‘ladi va qaysi qismi kirish, qaysi chiqish
<!--dg:context_budget-->
:::

**Qanday ishlaydi.** API holatsiz: suhbatning 20-xabarini yuborganingizda 1–19-xabarlar ham qayta yuboriladi va **qayta to‘lanadi**. Suhbat uzaygan sari har so‘rov qimmatlashadi va sekinlashadi. Yechimlar: prompt kesh (statik qism arzon o‘qiladi, 12-bob), eski qismlarni qisqartirish yoki xulosa bilan almashtirish (8-bob), keraksiz asbob natijalarini kesish.

- **Uzun kontekst — bepul emas.** 900K tokenli so‘rov 9K tokenli so‘rov bilan bir xil narxda **token boshiga** (Haiku 5.5 dan tashqari), lekin jami narx 100 baravar. Kechikish ham oshadi.
- **Tartib muhim.** Uzun hujjatlar — boshida, savol va ko‘rsatma — **oxirida**; bu javob sifatini sezilarli yaxshilaydi (3-bob).
- **Oyna to‘lsa** generatsiya xato bilan emas, `stop_reason: 'model_context_window_exceeded'` bilan to‘xtaydi.

::: warn Diqqat
**1M token — “hamma narsani yuboraveraman” degani emas.** Ko‘p keraksiz matn modelni chalg‘itadi, narx va kechikishni oshiradi. Kerakli 5 ta bo‘lakni topib yuborish (RAG) ko‘pincha 500 ta bo‘lakni yuborishdan **yaxshiroq** javob beradi.
:::

## Ehtimoliylik va determinizm

Model har qadamda token ehtimollarini hisoblaydi va ulardan tanlaydi. Ilgari bu tanlovni `temperature`, `top_p`, `top_k` parametrlari bilan boshqarish mumkin edi. **API versiyasi `2026-10-21` da bu parametrlar olib tashlandi**: ularni yuborsangiz, istalgan modelda `400` xatosi. Yangi modellar tanlovni o‘zi sozlaydi; xulq **effort**, prompt va structured output bilan boshqariladi.

Amaliy oqibat: **bir xil so‘rovga bir xil javob kafolatlanmaydi.** Shuning uchun:

- Mashinaga kerak bo‘lgan javob — **sxema bilan** (structured output, 4-bob), erkin matndan regex bilan “sug‘urib olish” emas.
- Testlarda aniq satr emas, xossa tekshiriladi: JSON sxemaga mos, kerakli maydon bor, toifa ruxsat etilganlardan biri (10-bob).
- Qayta ishlab chiqarish kerak bo‘lsa (audit, “nega bunday javob berdi?”) — so‘rov va javobni **loglang**: model ID, prompt versiyasi, `request-id`.

## Thinking va effort

**Vazifasi.** Thinking — model javob berishdan oldin (va asbob chaqiruvlari orasida) **o‘ylaydigan** matn yaratishi. Murakkab masalalarda (rejalash, kod, ko‘p shartli tahlil) sifatni oshiradi. Claude 5 oilasida **adaptive thinking** standart: model qachon va qancha o‘ylashni o‘zi hal qiladi, siz esa **effort** bilan yo‘naltirasiz.

| Effort | Ma’nosi (hujjatdan) | Qachon |
|---|---|---|
| `low` | Eng tejamkor, sifat biroz pasayadi | Chat, oddiy va ko‘p sonli so‘rovlar, subagentlar |
| `medium` | Muvozanat | Ko‘p agentik vazifalar; Opus 5.5 va Haiku 5.5 da standart |
| `high` | Vazifaga qancha kerak bo‘lsa shuncha | Murakkab tahlil, qiyin kod; Fable 5.2 va Sonnet 5.5 da standart |
| `xhigh` | Uzoq agentik ish uchun kengaytirilgan | 30 daqiqadan uzoq ishlar |
| `max` | Cheklovsiz | Model chegarasini o‘lchash |

::: api output_config: { effort } · thinking: { type: 'adaptive', display } ¦ Messages API
`effort` — javobga qancha mehnat sarflashni bildiruvchi **signal**: thinking, matn va asbob chaqiruvlari soniga ta’sir qiladi; qat’iy byudjet emas. `thinking.display` — thinking matni javobda qanday ko‘rinadi: `'omitted'` (Claude 5 modellarida standart — blok bor, matni bo‘sh) yoki `'summarized'` (qisqa xulosa).

```ts
const msg = await client.messages.create({
  model: 'claude-opus-5-5',
  max_tokens: 16_000,                              // thinking + javob uchun joy
  output_config: { effort: 'high' },
  thinking: { type: 'adaptive', display: 'summarized' },
  messages: [{ role: 'user', content: 'Sprint rejasidagi bog‘liqliklarni tekshir: …' }],
})
for (const b of msg.content) {
  if (b.type === 'thinking') console.log('O‘yladi:', b.thinking)    // xulosa
  if (b.type === 'text') console.log(b.text)
}
console.log(msg.usage.output_tokens_details?.thinking_tokens)     // to‘langan o‘ylash tokenlari
```

**Qachon:** murakkab vazifada sifat yetmasa — effort’ni oshirish; oddiy, ko‘p sonli vazifada — `low` bilan tejash. **Qachon emas:** sifat masalasini faqat effort bilan yechishga urinish — avval prompt va kontekstni tuzating.

**Tipik xato:** `max_tokens: 500` va `effort: 'high'` — thinking butun limitni yeb qo‘yadi, javob `stop_reason: 'max_tokens'` bilan uziladi. Thinking **to‘liq** to‘lanadi, `display: 'omitted'` bo‘lsa ham (u faqat kechikishni kamaytiradi).
:::

Model bo‘yicha qoidalar farq qiladi: Fable 5.2, Opus 5.5 va Sonnet 5.5 da thinking’ni **o‘chirib bo‘lmaydi** (`thinking: { type: 'disabled' }` → `400`); Haiku 5.5 da — faqat `high` va undan past effort’da. Eski “qo‘lda byudjet” rejimi (`type: 'enabled', budget_tokens`) Claude 5 oilasida yo‘q. Sonnet 5.5 da `type: 'between_tools'` — boshlang‘ich o‘ylashni o‘chiradi, asboblar orasidagisini qoldiradi.

## Model tanlash

Joriy Claude modellari (2026-dekabr):

| Model | API ID | Narx (kirish / chiqish, $ / 1M token) | Standart effort | Nima uchun |
|---|---|---|---|---|
| **Claude Fable 5.2** | `claude-fable-5-2` | 8 / 40 | `high` | Eng qiyin fikrlash, soatlab davom etadigan agentik ish, chuqur tadqiqot |
| **Claude Opus 5.5** | `claude-opus-5-5` | 4 / 20 | `medium` | Ko‘p ishlar uchun standart tanlov: agentik kod va bilim ishi |
| **Claude Sonnet 5.5** | `claude-sonnet-5-5` | 2 / 10 | `high` | Tezlik va aql muvozanati: kundalik kod, agentlar, kontent |
| **Claude Haiku 5.5** | `claude-haiku-5-5` | 0.10 / 0.50 (prompt ≤100K) · 0.50 / 2.50 (>100K) | `medium` | Eng tez: tasniflash, ajratib olish, marshrutlash, subagentlar |

Hammasida — 1M kontekst, 128K chiqish, matn va rasm kirishi, bilim muddati 2026-iyun. Model ID’larida sana qo‘shimchasi yo‘q (`claude-opus-5-5` — qat’iy ID). **Claude Mythos 5.2** — Fable 5.2 bilan bir xil imkoniyatli, faqat Anthropic’ning tekshiruv dasturlaridan o‘tgan tashkilotlar uchun.

**Tanlash tartibi:**

1. Vazifani **eng kuchli mos model** bilan ishlating va eval to‘plami (10-bob) bilan sifat “shipini” o‘lchang.
2. Arzonroq modelga tushing (yoki effort’ni pasaytiring) — eval natijasi qabul qilinadigan darajada qolsa, shu yerda to‘xtang.
3. Turli vazifa — turli model: TaskFlow’da murojaatni saralash Haiku’da, yordamchi agent Sonnet yoki Opus’da.

::: tip Maslahat
Model imkoniyatlarini kodga qattiq yozmang: Models API (`client.models.retrieve('claude-opus-5-5')`) har modelning `max_input_tokens`, `max_tokens` va qo‘llab-quvvatlanadigan imkoniyatlarini qaytaradi. Model ID’ni esa konfiguratsiyada saqlang — yangi model chiqqanda kodni emas, sozlamani almashtirasiz (va eval’ni qayta ishga tushirasiz).
:::

## Narxni hisoblash

Har javobdagi `usage` — hisob uchun manba:

```ts
// usage: { input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens,
//          cache_creation: { ephemeral_5m_input_tokens, ephemeral_1h_input_tokens } }
const P = { input: 2, output: 10, write5m: 2.5, write1h: 4, read: 0.1 }   // Sonnet 5.5, $ / 1M
function costUsd(u) {
  return (u.input_tokens * P.input
    + u.output_tokens * P.output
    + (u.cache_creation?.ephemeral_5m_input_tokens ?? 0) * P.write5m
    + (u.cache_creation?.ephemeral_1h_input_tokens ?? 0) * P.write1h
    + (u.cache_read_input_tokens ?? 0) * P.read) / 1e6
}
```

**Misol.** TaskFlow kuniga 20 000 ta murojaatni saralaydi; har biri ~1 500 kirish (prompt + xat) va ~40 chiqish tokeni.

| Model | Bir so‘rov | Kuniga | Oyiga (30 kun) |
|---|---|---|---|
| Opus 5.5 | 1 500 × 4 + 40 × 20 = 6 800 µ$ ≈ $0.0068 | ≈ $136 | ≈ $4 080 |
| Sonnet 5.5 | 1 500 × 2 + 40 × 10 = 3 400 µ$ | ≈ $68 | ≈ $2 040 |
| Haiku 5.5 | 1 500 × 0.1 + 40 × 0.5 = 170 µ$ | ≈ $3.4 | ≈ $102 |

Bu hisobda thinking yo‘q — u yoqilgan bo‘lsa, chiqish tokenlari bir necha baravar ko‘payishi mumkin; effort’ni `low` ga qo‘yish va structured output bilan javobni qisqa qilish bu yerda katta tejov beradi. Yana ikki dastak: **prompt kesh** (o‘zgarmas 1 200 token system prompt keshdan o‘qilsa, 10–20 baravar arzon) va **Message Batches API** (darhol javob kerak bo‘lmasa — 50% chegirma, 24 soat ichida natija).

## LLM nimaga yaxshi emas

| Zaif tomon | Misol | Nima qilish kerak |
|---|---|---|
| Gallyutsinatsiya | Mavjud bo‘lmagan API metodi, to‘qilgan havola | Manbani kontekstda bering, “bilmasang — ayt” deb ruxsat bering, javobni manbaga bog‘lang |
| Aniq hisob | Katta sonlarni ko‘paytirish, belgilarni sanash | Hisobni kod yoki asbob bajarsin (code execution, o‘z funksiyangiz) |
| Yangi ma’lumot | Bugungi kurs, foydalanuvchining vazifalari | Asbob yoki RAG orqali bering |
| Determinizm | Bir xil kirish — bir xil chiqish | Sxema, xossaga asoslangan testlar, keshlash |
| Sir saqlash | System prompt’dagi kalit yoki ichki qoida | Promptga sir qo‘ymang — u foydalanuvchiga oshkor bo‘lishi mumkin (11-bob) |
| 100% itoat | “Hech qachon X qilma” — baribir ba’zan qiladi | Muhim cheklovlar kodda: ruxsatlar, validatsiya, tasdiq |

## Ko‘p modallik: rasm va PDF

Claude rasmlarni (`image` bloki: base64, URL yoki Files API) va PDF hujjatlarni (`document` bloki) o‘qiydi: skrinshotdagi xato, chizma, skanerlangan hisob-faktura, jadval. Rasm ham tokenga aylanadi — o‘lchamiga qarab yuzlab–minglab; katta rasmni yuborishdan oldin kichraytiring. TaskFlow’da: foydalanuvchi xato haqida murojaatga skrinshot biriktirsa, saralash modeli uni ham ko‘radi.

```ts
await client.messages.create({
  model: 'claude-sonnet-5-5', max_tokens: 1024,
  messages: [{ role: 'user', content: [
    { type: 'image', source: { type: 'base64', media_type: 'image/png', data: pngBase64 } },
    { type: 'text', text: 'Skrinshotdagi xato xabarini va qaysi sahifa ekanini yoz.' },
  ] }],
})
```

::: rare
- **Fast mode** (`speed: 'fast'`) — Opus 5.5 va Fable 5.2 da chiqishni 2,5 baravargacha tezlashtiradi, narxi ikki baravar (Opus 5.5: $8 / $40). [Hujjat](https://platform.claude.com/docs/en/build-with-claude/fast-mode)
- **Message Batches API** — minglab so‘rovni asinxron, 50% arzon bajarish; natija 24 soat ichida. [Hujjat](https://platform.claude.com/docs/en/build-with-claude/batch-processing)
- **Files API** — faylni bir marta yuklab, `file_id` bilan ko‘p so‘rovda ishlatish.
- **`inference_geo`** — ma’lumot qaysi hududda qayta ishlanishini tanlash (ma’lumot rezidentligi talablari uchun).
- **Models API** (`GET /v1/models`) — modellar, limitlar va imkoniyatlar ro‘yxati.
- **Bulut platformalari** — Amazon Bedrock, Google Cloud, Microsoft Foundry: o‘sha modellar, boshqa model ID va autentifikatsiya.
:::

## Muqobillar

| Yondashuv | Qachon |
|---|---|
| **Oddiy kod va qoidalar** | Format tekshirish, hisob-kitob, aniq qoidali marshrutlash — har doim birinchi variant |
| **Klassik ML** (gradient boosting, logistik regressiya) | Ko‘p belgilangan ma’lumot, juda katta hajm, millisekund kechikish talabi |
| **To‘liq matnli qidiruv** (PostgreSQL `tsvector`, 3-tom) | Aniq so‘z va nom bo‘yicha qidiruv; embeddinglar bilan birga (7-bob) |
| **Boshqa provayderlar** (OpenAI, Google Gemini) | Tushunchalar bir xil; adapter qatlami bilan almashtirish mumkin |
| **Ochiq vaznli modellar** (Ollama, vLLM orqali) | Ma’lumot tashqariga chiqmasligi kerak, katta hajmli arzon vazifalar; o‘z GPU va operatsiya xarajati |

## Tipik xatolar

1. **`content[0].text`** — javob `thinking` bloki bilan boshlanishi mumkin; bloklarni turi bo‘yicha tanlang.
2. **`temperature` yuborish** — API 2026-10-21 da `400`.
3. **Tokenni belgi soni bilan taxmin qilish** — ayniqsa o‘zbekcha matnda.
4. **`max_tokens` ni juda kichik qo‘yish** — thinking limitni yeydi, javob uziladi.
5. **Butun tarixni cheksiz yuborish** — har xabar oldingilaridan qimmat, oxiri kontekst to‘ladi.
6. **Modeldan fakt so‘rab, tekshirmaslik** — gallyutsinatsiya production’ga chiqadi.
7. **Hisob-kitobni modelga topshirish** — kod bilan qiling.
8. **Har vazifaga eng qimmat model** — Haiku yetadigan joyda Opus 40 baravar qimmat.
9. **Model ID kodga qattiq yozilgan** — yangilash uchun deploy kerak.
10. **Narxni kuzatmaslik** — `usage` loglanmasa, hisob oy oxirida kutilmaganda keladi.

## Xavfsizlik

- **Model chiqishi — ishonchsiz kirish.** Uni to‘g‘ridan-to‘g‘ri SQL’ga, `innerHTML` ga, shell’ga yubormang (11-bob).
- **Promptga sir qo‘ymang**: kalitlar, parollar, boshqa foydalanuvchilar ma’lumoti — model ularni javobga chiqarib yuborishi mumkin.
- **Shaxsiy ma’lumot** — faqat kerakli qismi; provayderning ma’lumot saqlash siyosatini va tashkilot shartlarini biling (masalan, Fable 5.2 30 kunlik saqlashni talab qiladi).
- **Xarajat ham xavfsizlik masalasi**: foydalanuvchi boshiga limit, `max_tokens`, Console’da oylik limit — aks holda bitta bot hisobni to‘ldiradi (11-, 12-boblar).

::: new LLM’lar 2025–2026
- **Claude 5 oilasi** (2026): Fable 5 va Mythos 5 (9-iyun), Opus 5 (24-iyul), Sonnet 5, Opus 5.5 (22-sentabr), Sonnet 5.5 (28-sentabr), Haiku 5.5 (7-oktabr), Fable 5.2 (9-noyabr).
- **Adaptive thinking va effort** qo‘lda byudjetli thinking o‘rnini egalladi; Claude 5 oilasida thinking standart yoqilgan, `display` standarti — `omitted`.
- **API versiyasi `2026-10-21`**: `temperature`, `top_p`, `top_k` olib tashlandi; SDK’lar 1.0 dan boshlab shu versiyani yuboradi.
- **1M kontekst** barcha joriy modellarda standart (beta sarlavhasiz); yangi tokenizer (Opus 4.7 dan).
- **Narxlar pasaydi**: Opus 5.5 — $4 / $20 (Opus 5 da $5 / $25 edi); Haiku 5.5 — kichik promptlar uchun $0.10 / $0.50.
:::

## Mashqlar

Sandbox’da `import Anthropic from '@anthropic-ai/sdk'` — o‘quv Claude API. Bu bobda u faqat `countTokens` uchun kerak; qolgan mashqlar — oddiy JavaScript.

:::: ex oson | So‘rov narxi
`costUsd(usage, price)` yozing: `price` — `{ input, output, write5m, write1h, read }` ($ / 1M token), `usage` — API javobidagi obyekt. Kesh maydonlari bo‘lmasligi yoki `null` bo‘lishi mumkin. Natija — dollar (yaxlitlamang).
::: ans
```js
function costUsd(usage, price) {
  const c = usage.cache_creation || {}
  const tokens =
    usage.input_tokens * price.input +
    usage.output_tokens * price.output +
    (c.ephemeral_5m_input_tokens ?? 0) * price.write5m +
    (c.ephemeral_1h_input_tokens ?? 0) * price.write1h +
    (usage.cache_read_input_tokens ?? 0) * price.read
  return tokens / 1e6
}
```
`cache_creation_input_tokens` — ikki TTL yig‘indisi; uni alohida qo‘shsangiz, kesh yozuvi ikki marta hisoblanadi.
:::
::::

:::: ex o‘rta | Haiku 5.5 ning ikki pog‘onali narxi
`haikuCost(usage)`: prompt uzunligi (`input_tokens` + kesh o‘qish + kesh yozish) **100 000 dan oshsa**, so‘rovning **hamma** tokenlari yuqori pog‘onada narxlanadi. Pog‘onalar ($ / 1M): ≤100K — kirish 0.10, chiqish 0.50, yozish 5m 0.125, yozish 1h 0.20, o‘qish 0.01; >100K — 0.50, 2.50, 0.625, 1, 0.05.
::: ans
```js
const LOW = { input: 0.1, output: 0.5, write5m: 0.125, write1h: 0.2, read: 0.01 }
const HIGH = { input: 0.5, output: 2.5, write5m: 0.625, write1h: 1, read: 0.05 }
function haikuCost(u) {
  const c = u.cache_creation || {}
  const w5 = c.ephemeral_5m_input_tokens ?? 0, w1 = c.ephemeral_1h_input_tokens ?? 0
  const read = u.cache_read_input_tokens ?? 0
  const prompt = u.input_tokens + read + w5 + w1
  const p = prompt > 100_000 ? HIGH : LOW
  return (u.input_tokens * p.input + u.output_tokens * p.output + w5 * p.write5m + w1 * p.write1h + read * p.read) / 1e6
}
```
Chegara **so‘rov bo‘yicha**: 100 001 tokenli so‘rovning keshdan o‘qilgan qismi ham yuqori narxda. Haiku’da kontekstni 100K dan past ushlash — 5 baravar tejov.
:::
::::

:::: ex o‘rta | Tarixni byudjetga sig‘dirish
`fitHistory(messages, budget, count)`: `count(m)` — xabarning token soni. Eng **so‘nggi** xabarlarni saqlab, jami `budget` dan oshmaydigan eng uzun qismni qaytaring. Natija `role: 'user'` bilan boshlanishi shart (kerak bo‘lsa boshidagi assistant xabarini ham tashlang). Oxirgi xabarning o‘zi sig‘masa — `Error` tashlang.
::: ans
```js
function fitHistory(messages, budget, count) {
  let total = 0, start = messages.length
  for (let i = messages.length - 1; i >= 0; i--) {
    const t = count(messages[i])
    if (total + t > budget) break
    total += t
    start = i
  }
  if (start === messages.length) throw new Error('Oxirgi xabar byudjetga sig‘maydi')
  while (start < messages.length && messages[start].role !== 'user') start++
  return messages.slice(start)
}
```
Production’da kesilgan qismni tashlab yubormasdan, uning qisqa xulosasini birinchi xabarga qo‘shish yaxshiroq (8-bob) — aks holda model suhbat boshidagi kelishuvlarni “unutadi”.
:::
::::

:::: ex o‘rta | Yuborishdan oldin o‘lchash
`safeAsk(text, limit)`: `client.messages.countTokens` bilan `claude-haiku-5-5` uchun kirish tokenlarini o‘lchang (system: `'Qisqa javob ber.'`). `limit` dan oshsa — model chaqirilmasin va `{ ok: false, tokens }` qaytsin; aks holda `messages.create` (`max_tokens: 300`) chaqirib `{ ok: true, tokens, text }` qaytaring (`text` — `text` bloklari).
::: ans
```js
const client = new Anthropic()
async function safeAsk(text, limit) {
  const params = { model: 'claude-haiku-5-5', system: 'Qisqa javob ber.', messages: [{ role: 'user', content: text }] }
  const { input_tokens: tokens } = await client.messages.countTokens(params)
  if (tokens > limit) return { ok: false, tokens }
  const msg = await client.messages.create({ ...params, max_tokens: 300 })
  const out = msg.content.filter(b => b.type === 'text').map(b => b.text).join('')
  return { ok: true, tokens, text: out }
}
```
:::
::::

:::: ex o‘rta | TaskFlow uchun model va effort tanlang
Har vazifaga model va effort tanlang, sababini bir jumlada yozing: 1) kuniga 50 000 ta bildirishnoma matnini “muhim / oddiy” ga ajratish; 2) foydalanuvchi bilan chatda vazifalar bo‘yicha yordamchi (asboblar bilan); 3) har dushanba 200 ta loyiha uchun haftalik hisobot (javob ertalabgacha kerak); 4) yangi API uchun migratsiya rejasi va kod (bir martalik, murakkab); 5) skrinshotdan xato matnini o‘qish.
::: ans
1) **Haiku 5.5, `low`** — oddiy tasniflash, katta hajm; structured output bilan bitta so‘z. 2) **Sonnet 5.5, `medium`** (chat kechikishi muhim) yoki sifat yetmasa Opus 5.5 — asboblar va bir necha qadam. 3) **Sonnet 5.5 yoki Opus 5.5 + Message Batches API** — darhol javob kerak emas, 50% arzon. 4) **Opus 5.5 `high`/`xhigh` yoki Fable 5.2** — bir martalik, sifat narxdan muhim. 5) **Haiku 5.5 yoki Sonnet 5.5** — vision hamma modelda bor; oddiy OCR uchun arzon model yetadi, eval bilan tekshiring.
:::
::::

:::: ex oson | LLM kerakmi?
Qaysilariga LLM kerak, qaysilariga oddiy kod yetadi: 1) email formatini tekshirish; 2) mijoz xatidan buyurtma raqami, muammo turi va kayfiyatini ajratib olish; 3) vazifa muddati o‘tganini aniqlash; 4) vazifa izohlarini ingliz tiliga tarjima; 5) “eng ko‘p vazifa bajargan 3 kishi” hisoboti; 6) uzun muhokamadan qaror va mas’ullarni xulosa qilish.
::: ans
Oddiy kod: **1** (regex/validator), **3** (sana solishtirish), **5** (SQL `GROUP BY` + `ORDER BY`). LLM: **2** (erkin matndan tuzilma — structured output bilan), **4** (tarjima), **6** (xulosa). Qoida: natijani aniq algoritm bilan olish mumkin bo‘lsa — kod; tabiiy tilni tushunish yoki yaratish kerak bo‘lsa — LLM. Aralash ham bo‘ladi: 2-da buyurtma raqamini regex bilan, kayfiyatni model bilan olish mumkin.
:::
::::

:::: ex o‘rta | Gallyutsinatsiya tahlili
Yordam chatida foydalanuvchi so‘radi: “TaskFlow’da vazifani Jira’ga qanday eksport qilaman?” Model batafsil javob berdi: “Sozlamalar → Integratsiyalar → Jira → Ulash” — lekin TaskFlow’da Jira integratsiyasi **yo‘q**. Nega shunday bo‘ldi va arxitekturada nimani o‘zgartirasiz? Kamida uchta chora.
::: ans
Model TaskFlow’ni bilmaydi va “odatda shunday bo‘ladi” degan ehtimoliy davomni yozdi — o‘xshash mahsulotlar hujjatlarida bunday yo‘llar ko‘p. Choralar: 1) **RAG** — javobni faqat yordam markazi hujjatlaridan berish (7-bob), kontekstda bo‘lmasa “bilmayman”; 2) system prompt’da “hujjatda yo‘q funksiyani taklif qilma, bilmasang ayt” va javobni **manbaga havola** bilan berish; 3) **eval** to‘plamiga mavjud bo‘lmagan funksiyalar haqidagi savollarni qo‘shish (10-bob); 4) foydalanuvchiga “javob AI tomonidan, xato bo‘lishi mumkin” va fikr bildirish tugmasi; 5) ma’lum mavjud bo‘lmagan funksiyalar ro‘yxatini promptga qo‘shish.
:::
::::

::: q
1. LLM nima uchun ishonchli ohangda noto‘g‘ri javob bera oladi?
2. Token nima va nima uchun o‘zbekcha matnda ko‘proq token bo‘ladi?
3. Kontekst oynasiga nimalar kiradi; nima uchun uzun suhbat har xabarda qimmatlashadi?
4. API 2026-10-21 da qaysi parametrlar olib tashlandi va bu testlarga qanday ta’sir qiladi?
5. Adaptive thinking va effort qanday ishlaydi; thinking qanday to‘lanadi?
6. To‘rt joriy Claude modelini narx va vazifa bo‘yicha solishtiring.
7. Narxni hisoblashda kesh maydonlari qanday qo‘shiladi?
8. LLM o‘rniga oddiy kod qachon yaxshiroq?
:::

::: src
- [Claude Platform: Models overview](https://platform.claude.com/docs/about-claude/models/overview)
- [Claude Platform: Pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- [Claude Platform: Effort](https://platform.claude.com/docs/en/build-with-claude/effort)
- [Claude Platform: Adaptive thinking](https://platform.claude.com/docs/en/build-with-claude/thinking)
- [Claude Platform: API versions](https://platform.claude.com/docs/en/api/versioning)
- [Claude Opus 5.5: overview](https://platform.claude.com/docs/en/models/opus-5-5/overview)
- [Claude Haiku 5.5: overview](https://platform.claude.com/docs/en/models/haiku-5-5/overview)
:::
