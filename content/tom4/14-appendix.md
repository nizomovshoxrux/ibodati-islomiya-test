---
num: 14
title: Ilovalar: lug‘at, shpargalkalar, cheklistlar va yakuniy loyiha
short: Ilovalar
en: Appendices — glossary, cheat sheets, checklists, capstone project
zone: navy
zonename: Ma’lumotnoma
roadmap: doimiy · capstone 23–25-haftalar
time: 3–4 soat (+ capstone 2–3 hafta)
versions: Claude API 2026-10-21 · TS SDK 1.x · MCP 2026-07-28 · Voyage 4 · pgvector 0.8
lead: Tomning oxirgi bobi — ishda qo‘l ostida turadigan ma’lumotnoma. O‘zbekcha–inglizcha lug‘at (hujjat va kod inglizcha, jamoa o‘zbekcha gaplashadi), Messages API, xatolar va narxlar shpargalkalari, har bosqich uchun cheklistlar va butun tomni bitta loyihaga jamlaydigan capstone — TaskFlow AI. Har jadval tegishli bobga havola qiladi: tafsilot o‘sha yerda.
---

## A. Lug‘at

| O‘zbekcha | English | Qisqacha | Bob |
|---|---|---|---|
| Token | token | Model ko‘radigan matn bo‘lagi; narx va limitlar birligi | 1 |
| Kontekst oynasi | context window | Bir so‘rovdagi jami tokenlar chegarasi (joriy modellarda 1M) | 1 |
| Mehnat darajasi | effort | Model qancha o‘ylashi va yozishi: `low` … `max` | 1 |
| Moslashuvchan fikrlash | adaptive thinking | Model kerak bo‘lganda o‘zi fikrlaydi | 1 |
| Tizim prompti | system prompt | Rol, qoidalar, kontekst — `system` maydoni | 3 |
| Oldindan to‘ldirish | prefill | Javobni boshlab berish; joriy modellarda yo‘q | 3 |
| Tuzilmali chiqish | structured output | JSON sxemaga kafolatli mos javob | 4 |
| Asbob, asbob chaqirish | tool, tool use | Model so‘raydigan funksiya; kod bajaradi | 5 |
| Qat’iy asbob | strict tool | Kirishi sxemaga kafolatli mos asbob | 5 |
| Embedding, vektor | embedding, vector | Matn ma’nosining sonli ifodasi | 6 |
| Kosinus o‘xshashlik | cosine similarity | Ikki vektor yo‘nalishining yaqinligi | 6 |
| Bo‘lak | chunk | Indekslanadigan hujjat qismi | 7 |
| Qayta saralash | reranking | Topilganlarni aniqroq model bilan qayta tartiblash | 6, 7 |
| Gibrid qidiruv | hybrid search | Vektor + to‘liq matnli qidiruv, RRF bilan | 7 |
| Asoslanganlik | grounding | Javob manbalarga tayanishi; iqtiboslar | 7 |
| Gallyutsinatsiya | hallucination | Ishonchli ko‘ringan, lekin noto‘g‘ri gap | 1, 7 |
| Agent, sikl | agent, loop | Model asboblarni o‘zi tanlab, maqsadgacha takrorlaydi | 8 |
| Orkestrator, subagent | orchestrator, subagent | Ishni bo‘lib beruvchi va ijrochi agentlar | 8 |
| Ixchamlash | compaction | Uzun tarixni xulosaga almashtirish | 8 |
| MCP server / klient | MCP server / client | Asbob, resurs va promptlarni standart protokol bilan berish | 9 |
| Eval, baholash to‘plami | eval, eval set | Belgilangan misollar va o‘lchov | 10 |
| LLM-hakam | LLM-as-judge | Javobni boshqa model chaqiruvi baholaydi | 10 |
| Prompt in’ektsiyasi | prompt injection | Ma’lumot ichidagi “ko‘rsatma” modelni boshqarishga urinadi | 11 |
| Ortiqcha vakolat | excessive agency | Agentga keragidan ko‘p ruxsat | 11 |
| Ishonchsiz kontent | untrusted content | Foydalanuvchi, hujjat, veb, asbob natijasi | 11 |
| Birinchi token vaqti | TTFT | Oqimda birinchi bo‘lak kelguncha vaqt | 12 |
| Prompt kesh | prompt caching | Takrorlanuvchi prefiksni arzon o‘qish | 12 |
| Kaskad | cascade | Avval arzon model, kerak bo‘lsa kuchlisi | 12 |
| Avtomat o‘chirgich | circuit breaker | Ketma-ket xatolarda chaqiruvlarni to‘xtatish | 12 |
| Ishdan chiqarish | deprecation, retirement | Model e’lon qilinadi, keyin o‘chiriladi | 13 |

## B. Messages API shpargalka

```ts
const msg = await client.messages.create({
  model: 'claude-sonnet-5-5',                 // konfiguratsiyadan (12-bob)
  max_tokens: 2048,                           // thinking + javob; sinxronda ≤ ~21K, oqimda 128K gacha
  system: [{ type: 'text', text: RULES }],    // o‘zgarmas — tepada
  messages,                                   // user / assistant; oxirgisi — user
  output_config: { effort: 'medium', format: zodOutputFormat(Schema) },
  tools, tool_choice: { type: 'auto' },       // strict: true — kafolatli kirish
  cache_control: { type: 'ephemeral' },       // avtomatik kesh
  metadata: { user_id: hash(user.id) },
})
msg.stop_reason       // end_turn | max_tokens | tool_use | refusal | pause_turn | stop_sequence | model_context_window_exceeded
msg.usage             // input, output, cache_read, cache_creation, output_tokens_details.thinking_tokens
msg._request_id       // loglar va qo‘llab-quvvatlash uchun
```

| `stop_reason` | Ilova nima qiladi | Bob |
|---|---|---|
| `end_turn` | Normal javob | 2 |
| `max_tokens` | Javob uzilgan: to‘liq deb ko‘rsatmang | 2 |
| `tool_use` | Asboblarni bajarib, `tool_result` bilan davom etish | 5 |
| `pause_turn` | Server asbobi to‘xtatdi — o‘zgarishsiz qayta yuborish | 2 |
| `refusal` | `stop_details.category` ni loglash, muloyim xabar | 2, 11 |
| `model_context_window_exceeded` | Tarixni qisqartirish yoki compaction | 8 |

## C. Xatolar va qayta urinish

| Status | SDK sinfi | Qayta urinish | Foydalanuvchiga |
|---|---|---|---|
| 400 | `BadRequestError` | yo‘q — kodni tuzating | 500 “AI so‘rovi xato” (bizning aybimiz) |
| 401 / 403 | `AuthenticationError` / `PermissionDeniedError` | yo‘q | 500, alert |
| 404 | `NotFoundError` | yo‘q | Model ID — ishdan chiqqanmi? (13-bob) |
| 413 | `ContentTooLargeError` | yo‘q | Fayl juda katta |
| 429 | `RateLimitError` | ha, `retry-after` | 503 + `Retry-After` |
| 500 | `InternalServerError` | ha | 502 |
| 529 | `OverloadedError` | ha, keyin zaxira model | 503 yoki zaxira javob |
| — | `APIConnectionTimeoutError` | ha (SDK) | 504 |
| — | `APIUserAbortError` | yo‘q | Foydalanuvchi to‘xtatdi |

SDK standarti: 2 marta qayta urinish, eksponensial kutish, 10 daqiqa timeout (2-bob). Interaktiv funksiyada timeout’ni qisqartiring, fon ishida — `maxRetries` ni oshiring.

## D. Narxlar va hisob

| Model | Kirish | Chiqish | Kesh o‘qish | Kesh yozish 5m / 1h |
|---|---|---|---|---|
| Fable 5.2 | 8 | 40 | 0.20 | 10 / 16 |
| Opus 5.5 | 4 | 20 | 0.20 | 5 / 8 |
| Sonnet 5.5 | 2 | 10 | 0.10 | 2.50 / 4 |
| Haiku 5.5 (≤100K) | 0.10 | 0.50 | 0.01 | 0.125 / 0.20 |

$ / 1M token, 2026-dekabr holati — qaror qilishdan oldin rasmiy narxlar sahifasini tekshiring. Qo‘shimcha: **Batches** — 50% chegirma; **fast mode** — Opus 5.5 da $8 / $40; **asbob xizmat matni** — so‘rovga ~286 token; **thinking tokenlari** — chiqish narxida.

```text
narx = (input × P.in + output × P.out + cache_read × P.read + write_5m × P.w5 + write_1h × P.w1) / 1 000 000
oylik ≈ narx(bitta so‘rov) × so‘rovlar/kun × 30
```

## E. Cheklistlar

**Prompt (3-bob)**
- Rol va maqsad aniq; auditoriya va format aytilgan.
- Ma’lumot XML teglarida, escape qilingan; hujjatlar tepada, savol pastda.
- Misollar xilma-xil, chegaraviy holatlar bilan; “bilmayman” yo‘li bor.
- Kuchli “MUST”lar yo‘q, sabablar tushuntirilgan; o‘zgaruvchan qism oxirida.
- Prompt versiyalangan va eval bilan o‘lchangan.

**Structured output va asboblar (4–5-boblar)**
- Sxema `additionalProperties: false`, enum’lar, ixtiyoriy maydonlar kam.
- Server tomonida qayta validatsiya (Zod); biznes qoidalari kodda.
- Asbob tavsifi: nima qiladi, qachon ishlatiladi, nima qaytaradi.
- Asbob xatosi — `is_error: true` va tushunarli matn; sikl chegarasi bor.

**RAG (6–7-boblar)**
- Bo‘laklash hujjat tuzilmasiga mos; metadata (manba, sana, ruxsat).
- Qidiruvda **ruxsat filtri**; gibrid + rerank; “topilmadi” yo‘li.
- Iqtiboslar; retrieval va javob alohida eval qilinadi.
- Embedding modeli jadvalda yozilgan; qayta indekslash rejasi.

**Agent va MCP (8–9-boblar)**
- Eng oddiy pattern tanlangan (workflow → agent).
- Qadam, token va vaqt byudjeti; xavfli amal — tasdiq bilan.
- MCP: kirish sxemalari, auth (OAuth 2.1, auditoriya), rate limit, audit log.

**Eval va xavfsizlik (10–11-boblar)**
- Eval to‘plami ≥ 100 misol, CI darvozasi, regressiya to‘plami.
- Prompt injection testlari; ishonchsiz kontentdan keyin yozish — tasdiq bilan.
- Chiqish sanitizatsiyasi; maxfiy ma’lumot promptga tushmaydi.
- Foydalanuvchi va tashkilot limitlari; xarajat alerti.

**Production (12-bob)**
- Oqim + to‘xtatish; kesh hit rate o‘lchanadi; kaskad yoki to‘g‘ri model.
- Timeout, qayta urinish, zaxira model, breaker, kill switch.
- Metrikalar: narx, TTFT, xatolar, `stop_reason`; trace’lar; `request_id` loglarda.
- Model ID konfiguratsiyada; deprecation monitoringi (13-bob).

## F. Yakuniy loyiha: TaskFlow AI

**Vazifasi.** Butun tomni bitta ishlaydigan tizimda ko‘rsatish — portfolio uchun ham, jamoaga “production’ga tayyor” deb taqdim qilish uchun ham.

| Modul | Talablar | Boblar |
|---|---|---|
| **Yordam markazi chat** | SSE oqim, RAG (pgvector + gibrid + rerank), iqtiboslar, “topilmadi” holati, to‘xtatish tugmasi | 6, 7, 12 |
| **Murojaat triage** | Haiku 5.5 + structured output, toifa va ustuvorlik, eval ≥ 100 misol, aniqlik ≥ 90% | 4, 10 |
| **Vazifa agenti** | 4–6 asbob (qidirish, yaratish, yangilash, izoh), tasdiqlash oqimi, qadam byudjeti, audit log | 5, 8, 11 |
| **MCP server** | TaskFlow vazifalari — asbob va resurs; OAuth; Claude ilovasidan ulanish | 9 |
| **Production qatlami** | Limitlar va byudjet, prompt kesh, kaskad, breaker, kill switch, metrikalar dashboard’i | 11, 12 |

**Bosqichlar**: 1-hafta — triage va eval (eng kichik, o‘lchanadigan qism); 2-hafta — RAG chat va oqim; 3-hafta — agent, MCP, production qatlami, red-team va hisobot.

**Baholash**

| Mezon | Ulush |
|---|---|
| Ishlaydi va deploy qilingan (3-tom pipeline) | 20% |
| Eval: to‘plam, metrikalar, CI darvozasi | 20% |
| Xavfsizlik: injection testlari, ruxsatlar, tasdiq, limitlar | 20% |
| Production: kuzatuv, xarajat, ishonchlilik | 15% |
| Kod sifati va testlar (mock klient) | 15% |
| README: arxitektura, qarorlar va ularning sabablari | 10% |

::: tip Maslahat
Capstone README’sida “nimani qilmadik va nega” bo‘limi bo‘lsin: qaysi funksiya AI’siz qoldi, qaysi model nega tanlandi, eval qaysi holatlarni hali qamramaydi. Bu — eng kuchli signal: siz texnologiyani emas, muammoni boshqarasiz.
:::

## G. Keyingi qadamlar

- **Rasmiy hujjatlar** — Claude Platform docs, cookbook, prompt engineering qo‘llanmasi; har chorakda “nima o‘zgardi” (13-bob).
- **O‘z eval to‘plamingiz** — eng qimmatli aktiv; har yangi model shu bilan o‘lchanadi.
- **Ochiq kod** — MCP serverlar, eval vositalari, SDK’lar: issue va PR’lar orqali o‘rganish.
- **Chuqurlashish** — ochiq vaznli modellar va fine-tuning, multimodal (rasm, PDF, audio), ovozli interfeyslar, kompyuter va brauzer bilan ishlovchi agentlar.

## Muqobillar

| Ma’lumotnoma | Qachon |
|---|---|
| Rasmiy API reference | Aniq parametr, tur va cheklovlar uchun — har doim birinchi |
| SDK tur ta’riflari (`.d.ts`) | IDE’da avtomatik to‘ldirish; hujjatdan ham yangiroq bo‘lishi mumkin |
| Models API (`GET /v1/models`) | Model imkoniyatlarini kodda tekshirish |
| Ushbu bob | Tez eslash va jamoaga o‘rgatish |

## Tipik xatolar

1. **Shpargalkadagi narxni abadiy deb bilish** — narxlar o‘zgaradi; manbani tekshiring.
2. **Lug‘at atamalarini aralashtirish** — “embedding modeli” va “chat modeli”, “eval” va “test”.
3. **Cheklistni bir marta to‘ldirib unutish** — u har relizda qayta ko‘riladi.
4. **Capstone’da hamma narsani birdan qilish** — o‘lchanadigan kichik moduldan boshlang.
5. **Eval’siz demo** — “ishlayapti” degan da’voni raqam bilan ko‘rsating.
6. **README’da faqat “nima”, “nega” yo‘q.**
7. **Xavfsizlikni oxirgi haftaga qoldirish.**
8. **Haqiqiy API kalitini repoga qo‘yish** — `.env`, secret manager (2-bob).
9. **Mock klientsiz testlar** — CI sekin va qimmat.
10. **Xarajatni capstone oxirida hisoblash** — birinchi kundan o‘lchang.

## Xavfsizlik

- Capstone ommaviy demo bo‘lsa — foydalanuvchi va IP bo‘yicha limit, kunlik xarajat chegarasi, Console’da workspace limiti.
- Demo ma’lumotlari — soxta, lekin real ko‘rinishli; haqiqiy shaxsiy ma’lumot ishlatmang.
- MCP server — faqat OAuth bilan; test tokenlari muddatli.
- Red-team natijalarini README’da ochiq yozing: nimani sinadingiz, nima topildi, nima tuzatildi.

::: new Ma’lumotnoma yangilanishi
- Ushbu ilovalar **2026-yil 3-dekabr** holatiga; narxlar, model ID’lari va beta sarlavhalari o‘zgarishi kutiladi.
- Yangilash manbalari — 13-bobdagi kuzatuv jadvali.
:::

## Mashqlar

:::: ex o‘rta | Oylik xarajat kalkulyatori
`monthlyCost(f, prices)`: `f = { model, perDay, input, cached, hitRate, output, batch? }` — `input` — keshlanmaydigan kirish tokenlari, `cached` — keshlanadigan prefiks tokenlari, `hitRate` — prefiks keshdan o‘qiladigan so‘rovlar ulushi (qolganida 5 daqiqalik keshga yoziladi). Bitta so‘rov narxi: `input × in + cached × (hitRate × read + (1 − hitRate) × w5) + output × out` (÷ 1e6); `batch: true` — 50% chegirma. Oylik = × `perDay` × 30, sentgacha yaxlitlangan (`Math.round(x × 100) / 100`).
::: ans
```js
function monthlyCost(f, prices) {
  const p = prices[f.model]
  if (!p) throw new Error('Noma’lum model: ' + f.model)
  const h = f.hitRate ?? 0
  let one = (f.input * p.in + (f.cached ?? 0) * (h * p.read + (1 - h) * p.w5) + f.output * p.out) / 1e6
  if (f.batch) one *= 0.5
  return Math.round(one * f.perDay * 30 * 100) / 100
}
```
Kalkulyator — reja uchun; haqiqiy xarajatni 12-bobdagi usage logidan oling va ikkalasini solishtiring.
:::
::::

:::: ex qiyin | AI so‘rov linteri
`lintRequest(params)` → kodlar massivi (alifbo tartibida, takrorsiz): `sampling` — `temperature`/`top_p`/`top_k` bor; `budget-thinking` — `thinking.type === 'enabled'`; `prefill` — oxirgi xabar `assistant`; `dynamic-system` — `system` matnida ISO vaqt (`2026-12-03T10:15` kabi); `no-cache` — `system` matni 1536 belgidan uzun, lekin `cache_control` hech qayerda (yuqori daraja yoki `system` bloklari) yo‘q; `forced-tool` — `tool_choice` turi `any`/`tool` va model `NO_FORCED` ro‘yxatida; `dated-model` — model ID `-YYYYMMDD` bilan tugaydi; `sync-max-tokens` — `stream` yo‘q va `max_tokens > 21333`.
::: ans
```js
function lintRequest(p) {
  const out = new Set()
  if (['temperature', 'top_p', 'top_k'].some(k => k in p)) out.add('sampling')
  if (p.thinking?.type === 'enabled') out.add('budget-thinking')
  if (p.messages?.at(-1)?.role === 'assistant') out.add('prefill')
  const blocks = typeof p.system === 'string' ? [{ type: 'text', text: p.system }] : (p.system ?? [])
  const sys = blocks.map(b => b.text ?? '').join('\n')
  if (/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(sys)) out.add('dynamic-system')
  if (sys.length > 1536 && !p.cache_control && !blocks.some(b => b.cache_control)) out.add('no-cache')
  if (['any', 'tool'].includes(p.tool_choice?.type) && NO_FORCED.includes(p.model)) out.add('forced-tool')
  if (/-\d{8}$/.test(p.model ?? '')) out.add('dated-model')
  if (!p.stream && p.max_tokens > 21333) out.add('sync-max-tokens')
  return [...out].sort()
}
```
Bunday linter CI’da ishlaydi: kod bazasidagi barcha `messages.create` chaqiruvlari parametrlarini (yoki prompt registry’dagi konfiguratsiyalarni) tekshiradi va 13-bobdagi migratsiya ro‘yxatini avtomatlashtiradi.
:::
::::

::: q
1. Token, kontekst oynasi va effort o‘rtasidagi bog‘liqlik qanday?
2. Messages API so‘rovining majburiy va eng muhim ixtiyoriy maydonlari qaysilar?
3. Qaysi xatolar qayta uriniladi, qaysilari — yo‘q? Nega?
4. Oylik xarajatni qanday baholaysiz va qaysi dastaklar uni kamaytiradi?
5. RAG cheklistidagi eng xavfli tushirib qoldiriladigan band qaysi?
6. Capstone’ni qaysi moduldan boshlaysiz va nega?
7. Capstone’ni baholashda eval va xavfsizlik nima uchun eng katta ulushga ega?
8. AI so‘rov linteri qaysi xatolarni avtomatik ushlay oladi, qaysilarini — yo‘q?
:::

::: src
- [Claude Platform: Messages API reference](https://platform.claude.com/docs/en/api/messages)
- [Claude Platform: Pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- [Claude Platform: Errors](https://platform.claude.com/docs/en/api/errors)
- [Claude Cookbook](https://github.com/anthropics/claude-cookbooks)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [OWASP GenAI Security Project](https://genai.owasp.org/)
:::
