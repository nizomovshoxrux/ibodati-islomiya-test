---
num: 12
title: Production: oqimli UI, prompt kesh, xarajat, ishonchlilik va kuzatuv
short: Production
en: Shipping AI features — streaming, caching, cost, reliability, observability
zone: navy
zonename: Muhandislik
roadmap: 25-hafta · capstone
time: 10–12 soat
versions: SSE · prompt caching · Message Batches · OpenTelemetry · BullMQ
lead: Prototipda AI funksiya bitta `await client.messages.create()`. Production’da esa uning atrofida butun qatlam bor: javob foydalanuvchiga oqim bilan yetib boradi va “To‘xtatish” tugmasi ishlaydi; o‘zgarmas prompt qismi keshdan arzon o‘qiladi; har funksiya qancha turishi ma’lum va limitlangan; Anthropic tomonida yuklama bo‘lsa — qayta urinish, zaxira model yoki navbat; har so‘rov metrika va trace qoldiradi; AI o‘chib qolsa ham ilova ishlaydi. Bob TaskFlow’ning `AiService` ini shu qatlamlar bilan yakunlaydi.
---

## Arxitektura

::: fig AiService qatlamlari: limitlar, prompt registry, model marshruti, rate limiter, ishonchlilik va telemetriya
<!--dg:ai_prod-->
:::

| Ish turi | Qanday bajariladi | TaskFlow misoli |
|---|---|---|
| **Qisqa, sinxron** | `create()`, timeout 10–30 s | Murojaat toifasi, matndan vazifa qoralamasi |
| **Interaktiv, uzun** | `stream()` → SSE → UI | Yordamchi chat, yordam markazi javobi |
| **Fon** | BullMQ vazifasi, progress hodisalari | Haftalik hisobot, ko‘p qadamli agent |
| **Ommaviy, shoshilinch emas** | Message Batches API (50% arzon, ≤ 24 soat) | Eski murojaatlarni qayta tasniflash, eval’lar |

## Oqimli UI: SSE

**Vazifasi.** Javobni yozilishi bilan ko‘rsatish: birinchi so‘zlar 1–2 soniyada, foydalanuvchi istalgan payt to‘xtata oladi.

::: api res.write(`event: …\ndata: …\n\n`) — Server-Sent Events ¦ Express / NestJS
SSE — oddiy HTTP javobi, `Content-Type: text/event-stream`; har hodisa `event:` (ixtiyoriy) va `data:` qatorlari, oxirida bo‘sh qator. Ulanish ochiq turadi, server bo‘laklarni `write` qiladi.

```ts
app.post('/api/ai/chat', auth, async (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' })
  res.flushHeaders()
  const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)

  const stream = client.messages.stream({ model: 'claude-sonnet-5-5', max_tokens: 4096, system, messages: req.body.messages })
  res.on('close', () => { if (!res.writableEnded) stream.abort() })  // foydalanuvchi ketdi — qolgan tokenlar uchun to‘lamaymiz
  const ping = setInterval(() => res.write(': ping\n\n'), 15_000)  // proksi ulanishni uzmasin

  stream.on('text', delta => send('delta', { text: delta }))
  try {
    const final = await stream.finalMessage()
    send('done', { stop_reason: final.stop_reason, output_tokens: final.usage.output_tokens })
  } catch (e) {
    send('error', { message: 'Javob uzildi, qayta urinib ko‘ring' })
  } finally {
    clearInterval(ping)
    res.end()
  }
})
```

**Qachon:** foydalanuvchi kutayotgan har qanday generatsiya. **Qachon emas:** javob 1–2 soniyada tayyor bo‘ladigan qisqa ishlar — oddiy JSON.

**Tipik xato:** nginx ortida SSE “bir yo‘la” keladi — proksi bufferlaydi. `proxy_buffering off` (yoki `X-Accel-Buffering: no` sarlavhasi) va uzun `proxy_read_timeout` (3-tom 10-bob). Yana biri — `error` hodisasini yubormaslik: UI “yozilmoqda…” holatida qotib qoladi. Uchinchisi — mijoz ketganini `req.on('close')` bilan kutish: Node 16 dan beri u so‘rov **tanasi o‘qilganda** chiqadi, ulanish uzilganda emas; to‘g‘risi — `res.on('close')` va `res.writableEnded` tekshiruvi.
:::

**Brauzer tomoni.** `EventSource` faqat `GET` va sarlavhasiz ishlaydi; POST tanasi va `Authorization` kerak — `fetch` va `ReadableStream`:

```ts
// composables/useAiStream.ts
export function useAiStream() {
  const text = ref(''), status = ref<'idle' | 'streaming' | 'done' | 'error'>('idle')
  let ac: AbortController | null = null

  async function start(messages: ChatMessage[]) {
    ac = new AbortController(); text.value = ''; status.value = 'streaming'
    const res = await fetch('/api/ai/chat', { method: 'POST', body: JSON.stringify({ messages }), signal: ac.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.value}` } })
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader()
    const parser = createSseParser(ev => {
      if (ev.event === 'delta') text.value += JSON.parse(ev.data).text
      if (ev.event === 'done') status.value = 'done'
      if (ev.event === 'error') status.value = 'error'
    })
    for (;;) { const { value, done } = await reader.read(); if (done) break; parser.push(value) }
  }
  const stop = () => ac?.abort()
  return { text, status, start, stop }
}
```

Tarmoq bo‘laklari SSE hodisalari chegarasiga mos kelmaydi: bitta `read()` da yarim hodisa yoki uch hodisa kelishi mumkin — parser buferlab, bo‘sh qator bo‘yicha ajratadi (mashq 2). Markdown’ni har bo‘lakda qayta render qilish qimmat — `requestAnimationFrame` bilan cheklang; sanitizatsiya (11-bob) — har renderda.

## Prompt kesh strategiyasi

**Vazifasi.** So‘rovlar orasida **takrorlanadigan prefiks**ni (asboblar, system prompt, hujjatlar, suhbat boshi) arzon va tez o‘qish. Keshdan o‘qish kirish narxining **10%** i (Opus 5.5 va Sonnet 5.5 da **5%**, Fable 5.2 da 2,5%), yozish — 1,25× (5 daqiqa) yoki 2× (1 soat); kesh o‘qishlari ITPM rate limitiga ham kirmaydi.

::: api cache_control: { type: 'ephemeral', ttl?: '5m' | '1h' } ¦ Messages API
Bloklarga (`tools`, `system`, `messages` dagi kontent) yoki so‘rovning **yuqori darajasiga** (avtomatik kesh — oxirgi keshlanadigan blokka qo‘yiladi va suhbat bilan birga “siljiydi”) qo‘yiladi. Ko‘pi bilan **4** nuqta. Prefiks tartibi: `tools` → `system` → `messages`; nuqtagacha hamma narsa **bayt-baytigacha bir xil** bo‘lsa — keshdan o‘qiladi.

```ts
const msg = await client.messages.create({
  model: 'claude-sonnet-5-5', max_tokens: 1024,
  tools,                                                    // o‘zgarmas
  system: [{ type: 'text', text: HELP_CENTER_RULES_AND_DOCS, cache_control: { type: 'ephemeral', ttl: '1h' } }],
  cache_control: { type: 'ephemeral' },                     // suhbat tarixi ham — avtomatik
  messages,
})
// usage: { cache_creation_input_tokens: 0, cache_read_input_tokens: 41_230, input_tokens: 85, … }
```

**Qachon:** prefiks 512+ token (joriy modellarda minimum; kichigi jimgina keshlanmaydi) va 5 daqiqa (yoki 1 soat) ichida qayta ishlatiladi: chatlar, RAG’dagi umumiy qism, agent sikllari, bir hujjat bo‘yicha ko‘p savol. **Qachon emas:** har so‘rov noyob va bir martalik.

**Tipik xato:** system prompt’ga `Bugun: ${new Date().toISOString()}` yoki foydalanuvchi ismi qo‘yish — prefiks har so‘rovda boshqacha, kesh **hech qachon** ishlamaydi (va xato bermaydi!). O‘zgaruvchan qism — oxirgi `user` xabarida.
:::

Keshni nima buzadi (hujjatga ko‘ra): asbob ta’riflari o‘zgarishi — **hamma** keshni; `tool_choice`, rasm qo‘shilishi — xabarlar keshini; thinking yoki effort sozlamasi o‘zgarishi — xabarlar (ba’zi modellarda hammasini); `output_config.format` o‘zgarishi; fast/standard almashinuvi. Shuning uchun bu sozlamalarni suhbat davomida barqaror saqlang.

**O‘lchash**: kesh samaradorligi = `cache_read / (cache_read + cache_creation + input)`. Kutilgan joyda u past bo‘lsa — prefiksda o‘zgaruvchan narsa bor. Har funksiya uchun dashboard’da (pastda).

## Xarajatni boshqarish

| Dastak | Effekt | Izoh |
|---|---|---|
| **To‘g‘ri model** | 20–80× | Haiku 5.5 tasniflash va ajratish uchun; kaskad (pastda) |
| **Effort** | thinking tokenlari | Oddiy vazifada `low`; `max_tokens` bilan birga |
| **Prompt kesh** | statik qism 10–20× arzon | Statik prefiks + barqaror sozlamalar |
| **Batches API** | 50% | Shoshilinch bo‘lmagan ommaviy ishlar |
| **Qisqa chiqish** | chiqish 5× qimmat | Structured output, “3 gapgacha”, keraksiz izohsiz |
| **Kontekst gigiyenasi** | kirish tokenlari | RAG top-k, tarixni qisqartirish, asbob natijalari qisqa |
| **Javob keshi** | 100% (takrorlanganda) | Aniq bir xil so‘rov + prompt versiyasi → saqlangan javob; *semantik* kesh — ehtiyotkorlik bilan (o‘xshash savol ≠ bir xil javob) |
| **Haiku 5.5 chegarasi** | 5× | Promptni 100K tokendan past ushlash |

**Kaskad (cascade)**: avval arzon model; u ishonchsiz bo‘lsa (structured output’da `confident: false`, validatsiya xatosi, “topilmadi”) — kuchliroq model. 80% so‘rov arzon modelda yopilsa, o‘rtacha narx keskin tushadi; eval bilan sifat tekshiriladi (mashq 4).

**Byudjet va alertlar**: funksiya va tashkilot bo‘yicha kunlik xarajat (11-bob), Console’da workspace limiti, “kechagidan 3× ko‘p” alerti.

## Kechikish

- **TTFT** (birinchi token vaqti) va **jami vaqt** — alohida metrikalar; chat uchun TTFT muhimroq.
- **Oqim** — eng arzon “tezlashtirish”.
- **Kichikroq model va past effort** — tezroq.
- **Prompt kesh** uzun prompt’da kechikishni ham kamaytiradi.
- **Fast mode** (`speed: 'fast'`) — Opus 5.5 va Fable 5.2 da chiqishni 2,5× gacha tezlashtiradi, narx ikki baravar.
- **Parallel chaqiruvlar** va **oldindan hisoblash** (fon vazifasida tayyorlab qo‘yish: haftalik xulosa foydalanuvchi ochganda emas, tunda).

## Ishonchlilik

| Chora | Qanday |
|---|---|
| **Qayta urinish** | SDK: 408/409/429/5xx, eksponensial kutish, `retry-after` (2-bob); `maxRetries` funksiyaga qarab |
| **Timeout** | Har chaqiruvda; chat 30–60 s, fon — uzunroq |
| **Zaxira model** | `529` da Sonnet → Haiku (eval bilan tekshirilgan) |
| **Circuit breaker** | Ketma-ket N xato → bir muddat chaqirmaslik, “vaqtincha mavjud emas” (mashq 6) |
| **Navbat** | Cho‘qqi yuklamani silliqlash; qayta urinish va backoff navbatda |
| **Idempotentlik** | AI bajargan yozish amallari idempotentlik kaliti bilan (8-bob) |
| **Kill switch** | Feature flag bilan AI funksiyani darhol o‘chirish; ilova AI’siz ham ishlaydi |

**Mijoz tomoni rate limiter**: API limitlari tashkilot bo‘yicha — bir nechta servis nusxasi birgalikda limitga uriladi. Redis’dagi token bucket (3-tom 7-bob) bilan model bo‘yicha so‘rovlarni tartiblang; interaktiv so‘rovlar fon ishlaridan **ustun**; `anthropic-ratelimit-*-remaining` sarlavhalari pasayganda fon ishlarini sekinlashtiring.

## Kuzatuv

| Metrika | Nima uchun |
|---|---|
| So‘rovlar, xatolar (`error.type` bo‘yicha) | Sog‘lik; 429/529 ulushi |
| Tokenlar: input, output, cache read/write, thinking | Xarajat va kesh samaradorligi |
| Narx (funksiya, model, tashkilot) | Byudjet, rentabellik |
| TTFT, jami vaqt (p50/p95) | Foydalanuvchi tajribasi |
| `stop_reason` taqsimoti | `max_tokens` va `refusal` ulushi — sifat signali |
| Kesh hit rate | Prompt tuzilmasi to‘g‘riligi |
| Foydalanuvchi signallari | 👍/👎, operatorga o‘tish |

**Trace’lar**: SDK global OpenTelemetry provider’ni topsa, har so‘rov uchun span yaratadi (model, tokenlar) — 3-tom 12-bobdagi Tempo/Jaeger’da HTTP so‘rov → servis → Claude chaqiruvi bitta zanjirda. Agentlar uchun — qadamlar ham span. **Loglar**: `request_id`, prompt versiyasi, funksiya, foydalanuvchi (xesh), xato turi; prompt va javob matni — alohida, qisqa saqlanadigan, cheklangan kirishli joyda (yoki umuman yo‘q).

**Alertlar**: xarajat keskin oshdi; 5xx/529 ulushi > X%; p95 TTFT > Y s; kesh hit rate keskin tushdi (kimdir promptga o‘zgaruvchan narsa qo‘shgan); `refusal` ulushi oshdi.

## Versiyalash, reliz va testlar

- **Model ID va prompt versiyasi — konfiguratsiyada**, kodda emas; o‘zgarish — PR, eval darvozasi (10-bob), keyin bosqichma-bosqich (5% → 50% → 100%) feature flag bilan.
- **Model hayot sikli**: har modelning “retirement” sanasi bor (Opus 5.5 — kamida 2027-yil 22-sentabrgacha); migratsiya — yangi model bilan eval, prompt moslashtirish, keyin almashtirish. Deprecation e’lonlarini kuzating.
- **Unit testlar** — mock klient bilan (bu tomdagi sandbox aynan shunday ishlaydi): so‘rov tuzilmasi, xatolarni qayta ishlash, `stop_reason` tarmoqlari, tool sikli. Haqiqiy API kerak emas, tez va bepul.
- **Shartnoma testlari** — prompt va sxema o‘zgarganini snapshot bilan ko‘rish.
- **Eval** — sifat (10-bob); **yuklama testi** — yozib olingan javoblar bilan (haqiqiy API’ni yuklama testiga solmang).

## Provayderdan mustaqillik

To‘liq mustaqillik qimmat: provayderlar imkoniyatlari (structured output, kesh, thinking, asboblar formati) farq qiladi. Amaliy murosa: biznes kod `AiService` interfeysi (`classifyTicket`, `draftTask`, `answerHelp`) bilan ishlaydi, provayderga xos kod — bitta modulda. Ikkinchi provayder kerak bo‘lsa (zaxira yoki narx), Vercel AI SDK kabi adapter qatlami yordam beradi, lekin har funksiya eval bilan qayta tekshiriladi.

::: rare
- **Priority Tier** (`service_tier`) — oldindan kelishilgan, kafolatlangan sig‘im.
- **`inference_geo`** — ma’lumot qayta ishlanadigan hudud.
- **Message Batches** natijalari `custom_id` bo‘yicha; 300K chiqish (beta) — katta hujjatlar uchun.
- **Files API** — bir faylni ko‘p so‘rovda `file_id` bilan.
- **OpenTelemetry GenAI semantik konventsiyalari** — provayderdan mustaqil atribut nomlari.
- **Cache diagnostics** — `cache_miss_reason`: kesh nega ishlamaganini API o‘zi aytadi.
:::

## Muqobillar

| Yondashuv | Qachon |
|---|---|
| **WebSocket** | Ikki tomonlama real vaqt (bir nechta foydalanuvchi bir chatda); oddiy oqim uchun SSE soddaroq |
| **AI gateway** (LiteLLM, Portkey, Cloudflare AI Gateway) | Ko‘p servis, ko‘p provayder: markaziy kalitlar, limitlar, kesh, loglar |
| **Boshqariladigan platformalar** (Bedrock, Google Cloud, Foundry) | Bulut ichida IAM, billing va tarmoq talablari |

## Tipik xatolar

1. **Oqimsiz chat** — foydalanuvchi 20 soniya bo‘sh ekranga qaraydi.
2. **Foydalanuvchi ketganda oqim davom etadi** — `abort()` yo‘q yoki `req.on('close')` ga osilgan.
3. **Proksi SSE’ni bufferlaydi.**
4. **System prompt’da vaqt yoki foydalanuvchi ma’lumoti** — kesh hech qachon ishlamaydi.
5. **Hamma narsa eng kuchli modelda** — kaskad va effort sozlanmagan.
6. **Xarajat funksiya bo‘yicha ko‘rinmaydi.**
7. **Fallback va kill switch yo‘q** — Anthropic’dagi vaqtinchalik muammo butun ilovani to‘xtatadi.
8. **Mijoz tomoni limiter yo‘q** — fon ishi interaktiv so‘rovlarni 429 ga tiqadi.
9. **Model ID kodda** — yangilash deploy talab qiladi, eval’siz o‘tadi.
10. **Testlar haqiqiy API’ni chaqiradi** — sekin, qimmat va beqaror.

## Xavfsizlik

- **SSE endpoint’ida ham auth va limit** — oqim uzun, resurs ko‘p yeydi.
- **Oqimdagi matn ham sanitizatsiya qilinadi** — har bo‘lakda emas, renderda (11-bob).
- **Keshlangan javoblar** — tenant va ruxsat bo‘yicha ajratilgan kalit bilan (3-tom 7-bob qoidasi).
- **Loglardagi prompt/javoblar** — shaxsiy ma’lumot; saqlash muddati, kirish huquqi.
- **Kalitlar** — har muhit uchun alohida, xarajat limiti bilan; rotatsiya rejasi.

::: new Production 2026
- **Kesh o‘qish arzonlashdi**: Opus 5.5 va Sonnet 5.5 da 0.05× (oldin 0.1×), Fable 5.2 da 0.025×; minimal keshlanadigan prompt 512 token.
- **Avtomatik kesh** — yuqori darajadagi `cache_control`.
- **Fast mode** — Opus 5.5 ($8 / $40) va Fable 5.2.
- **SDK’da OpenTelemetry** va `logLevel`; **compaction** (beta) uzun suhbatlar uchun.
- **Ramp limitlar** — keskin yuklama o‘sishida `429` (`ramp_limit_exceeded`); fon ishlarini sekin boshlash.
:::

## Mashqlar

Sandbox’da Express va supertest (2-tom), o‘quv Claude API. Backend o‘quv nusxasi `res.write` bilan oqimni qo‘llaydi — supertest javobni to‘liq matn sifatida oladi.

:::: ex o‘rta | SSE endpoint
`POST /api/ai/chat` (`app` berilgan): sarlavhalar `Content-Type: text/event-stream`, `Cache-Control: no-cache`; `client.messages.stream` (`claude-sonnet-5-5`, `max_tokens: 1024`, `messages: req.body.messages`); har matn bo‘lagi — `event: delta` va `data: {"text": …}`; oxirida `event: done`, `data: {"stop_reason", "output_tokens"}`; xato bo‘lsa — `event: error`, `data: {"message": "Javob uzildi"}`; har holda `res.end()`. Mijoz ketsa — `res.on('close')` da `stream.abort()`.
::: ans
```js
app.post('/api/ai/chat', async (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
  res.flushHeaders()
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
  const stream = client.messages.stream({ model: 'claude-sonnet-5-5', max_tokens: 1024, messages: req.body.messages })
  res.on('close', () => { if (!res.writableEnded) stream.abort() })
  stream.on('text', text => send('delta', { text }))
  try {
    const final = await stream.finalMessage()
    send('done', { stop_reason: final.stop_reason, output_tokens: final.usage.output_tokens })
  } catch {
    send('error', { message: 'Javob uzildi' })
  } finally {
    res.end()
  }
})
```
:::
::::

:::: ex o‘rta | SSE parser
`createSseParser(onEvent)` → `{ push(chunk) }`: bo‘laklar ixtiyoriy joyda kesilgan bo‘lishi mumkin. Hodisa — bo‘sh qator bilan tugaydi; `event:` qatori — nom (yo‘q bo‘lsa `'message'`), `data:` qatorlari `\n` bilan qo‘shiladi; `:` bilan boshlanadigan qator — izoh (e’tiborsiz); `\r\n` ham qo‘llansin; `data:` dan keyingi bitta bo‘shliq olib tashlanadi. Har hodisada `onEvent({ event, data })`.
::: ans
```js
function createSseParser(onEvent) {
  let buf = ''
  function dispatch(block) {
    let event = 'message'; const data = []
    for (const line of block.split('\n')) {
      if (!line || line.startsWith(':')) continue
      const i = line.indexOf(':')
      const field = i < 0 ? line : line.slice(0, i)
      let value = i < 0 ? '' : line.slice(i + 1)
      if (value.startsWith(' ')) value = value.slice(1)
      if (field === 'event') event = value
      else if (field === 'data') data.push(value)
    }
    if (data.length) onEvent({ event, data: data.join('\n') })
  }
  return {
    push(chunk) {
      buf += chunk.replace(/\r\n?/g, '\n')
      let k
      while ((k = buf.indexOf('\n\n')) >= 0) {
        dispatch(buf.slice(0, k))
        buf = buf.slice(k + 2)
      }
    },
  }
}
```
`\r\n` ni almashtirish bo‘lak chegarasida `\r` va `\n` ajralib qolsa xato beradi; to‘liq ishonchli parser `\r` ni keyingi bo‘lakkacha ushlab turadi (SSE spetsifikatsiyasidagi kabi).
:::
::::

:::: ex o‘rta | Keshga mos prompt
Starter’dagi `ask(question)` hech qachon keshdan o‘qimaydi. Tuzating: `SYSTEM` (uzun, o‘zgarmas) — yagona `system` bloki, `cache_control: { type: 'ephemeral' }` bilan; joriy vaqt (`nowIso()`) — `user` xabari boshida (`<now>…</now>\n`). `hitRate(usages)` — `Σ cache_read / Σ (cache_read + cache_creation + input)`.
::: ans
```js
async function ask(question) {
  const msg = await client.messages.create({
    model: 'claude-sonnet-5-5', max_tokens: 500,
    system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: `<now>${nowIso()}</now>\n${question}` }],
  })
  return msg.usage
}
function hitRate(usages) {
  let read = 0, all = 0
  for (const u of usages) {
    const r = u.cache_read_input_tokens ?? 0, w = u.cache_creation_input_tokens ?? 0
    read += r; all += r + w + u.input_tokens
  }
  return all ? read / all : 0
}
```
Birinchi so‘rov keshga **yozadi** (1,25× narx), keyingilari 5 daqiqa ichida o‘qiydi. Vaqt `user` xabarida — u baribir har so‘rovda o‘zgaradigan qism.
:::
::::

:::: ex qiyin | Model kaskadi
`answer(question)`: 1) `claude-haiku-5-5`, `messages.parse`, `zodOutputFormat(Draft)` (`{ answer, confident }`), `effort: 'low'`, `max_tokens: 800`. `confident: true` bo‘lsa — `{ model: 'claude-haiku-5-5', text: answer }`. 2) Aks holda yoki parse/API xatosida — `claude-sonnet-5-5` (`create`, `max_tokens: 1500`, xuddi shu savol) → `{ model: 'claude-sonnet-5-5', text }`.
::: ans
```js
async function answer(question) {
  try {
    const r = await client.messages.parse({
      model: 'claude-haiku-5-5', max_tokens: 800,
      output_config: { format: zodOutputFormat(Draft), effort: 'low' },
      messages: [{ role: 'user', content: question }],
    })
    if (r.parsed_output?.confident) return { model: 'claude-haiku-5-5', text: r.parsed_output.answer }
  } catch {
    // arzon model uddalay olmadi — kuchlisiga
  }
  const m = await client.messages.create({
    model: 'claude-sonnet-5-5', max_tokens: 1500,
    messages: [{ role: 'user', content: question }],
  })
  return { model: 'claude-sonnet-5-5', text: m.content.filter(b => b.type === 'text').map(b => b.text).join('') }
}
```
`confident` — modelning o‘z bahosi, kalibrlanmagan (4-bob); kaskad chegarasini eval bilan tekshiring: Haiku “ishonchli” degan javoblarning qanchasi haqiqatan to‘g‘ri?
:::
::::

:::: ex o‘rta | Usage logi
`withUsageLog(client, log)` → `{ create(params) }`: `client.messages.create` ni chaqiradi va `log` massiviga yozadi: `{ model, input, output, cacheRead, cacheWrite, cost, stop, ms, requestId }` (`cost` — `PRICES[model]` bo‘yicha dollar; `ms` — butun son; `requestId` — `msg._request_id`). Xato bo‘lsa — `{ model, error: e.name, ms }` yozib, xatoni qayta tashlasin.
::: ans
```js
function withUsageLog(client, log) {
  return {
    async create(params) {
      const t0 = performance.now()
      try {
        const msg = await client.messages.create(params)
        const u = msg.usage, p = PRICES[msg.model]
        const c = u.cache_creation || {}
        const cost = (u.input_tokens * p.input + u.output_tokens * p.output
          + (c.ephemeral_5m_input_tokens ?? 0) * p.write5m + (c.ephemeral_1h_input_tokens ?? 0) * p.write1h
          + (u.cache_read_input_tokens ?? 0) * p.read) / 1e6
        log.push({ model: msg.model, input: u.input_tokens, output: u.output_tokens,
          cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0,
          cost, stop: msg.stop_reason, ms: Math.round(performance.now() - t0), requestId: msg._request_id })
        return msg
      } catch (e) {
        log.push({ model: params.model, error: e.name, ms: Math.round(performance.now() - t0) })
        throw e
      }
    },
  }
}
```
:::
::::

:::: ex o‘rta | Circuit breaker
`new Breaker({ failures, coolDownMs, now })` va `await breaker.call(fn)`: ketma-ket `failures` ta xatodan keyin “ochiq” holat — `coolDownMs` davomida `fn` **chaqirilmaydi**, darhol `Error('AI vaqtincha o‘chirilgan')`. Muddat o‘tgach — bitta sinov chaqiruvi: muvaffaqiyatli bo‘lsa yopiladi (hisoblagich 0), xato bo‘lsa yana `coolDownMs` ga ochiladi. Muvaffaqiyat hisoblagichni nollaydi.
::: ans
```js
class Breaker {
  constructor({ failures, coolDownMs, now = () => Date.now() }) {
    Object.assign(this, { failures, coolDownMs, now, count: 0, openUntil: 0 })
  }
  async call(fn) {
    if (this.openUntil && this.now() < this.openUntil) throw new Error('AI vaqtincha o‘chirilgan')
    const trial = this.openUntil !== 0
    try {
      const r = await fn()
      this.count = 0; this.openUntil = 0
      return r
    } catch (e) {
      this.count++
      if (trial || this.count >= this.failures) this.openUntil = this.now() + this.coolDownMs
      throw e
    }
  }
}
```
Bir nechta servis nusxasi bo‘lsa, holat Redis’da umumiy bo‘lishi mumkin; ko‘pincha har nusxada lokal breaker yetarli. Ochiq holatda UI “AI vaqtincha mavjud emas” ko‘rsatadi va qo‘lda yo‘llar ishlaydi.
:::
::::

::: q
1. Qaysi AI ishlari sinxron, qaysilari oqim, fon yoki Batches orqali bajariladi?
2. SSE javobi qanday tuziladi; nginx ortida nimaga e’tibor berish kerak?
3. Brauzerda nega `EventSource` emas, `fetch` + `ReadableStream`; parser nega bufer ushlaydi?
4. Prompt kesh qanday ishlaydi, nimani keshlaymiz va nima uni buzadi?
5. Xarajatni kamaytirishning asosiy dastaklari qaysilar?
6. Kaskad qanday ishlaydi va uning sifatini qanday tekshirasiz?
7. Ishonchlilik choralari: qayta urinish, fallback, breaker, kill switch.
8. AI funksiyasi uchun qaysi metrikalar va alertlar kerak?
:::

::: src
- [Claude Platform: Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- [Claude Platform: Streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)
- [Claude Platform: Batch processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)
- [Claude API: Rate limits](https://platform.claude.com/docs/en/api/rate-limits)
- [MDN: Using server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)
- [OpenTelemetry: GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
:::
