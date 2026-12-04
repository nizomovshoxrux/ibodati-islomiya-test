---
num: 8
title: Agentlar: workflow’lar, sikl, kontekst va nazorat
short: Agentlar
en: Workflows, agent loops, context management and human oversight
zone: amber
zonename: Agentlar va asboblar
roadmap: 21–22-haftalar
time: 12–14 soat
versions: Messages API · compaction (beta) · Claude Agent SDK · Managed Agents
lead: “Agent” so‘zi bugun hamma narsaga yopishtiriladi. Muhandislik ma’nosida agent — **o‘z yo‘lini o‘zi tanlaydigan** tizim: model siklda asboblarni chaqiradi, natijani ko‘radi va maqsadga yetguncha keyingi qadamni hal qiladi. Bu kuchli, lekin qimmat, sekin va bashorat qilish qiyin. Shuning uchun bob avval **workflow** naqshlaridan boshlanadi — yo‘lni kod belgilaydigan, model esa har qadamni bajaradigan tizimlar — keyin agent siklini, to‘xtash shartlari va byudjetlarni, kontekstni boshqarishni (qisqartirish, compaction, xotira), holat va davom ettirishni, ko‘p agentli tizimlarni, inson nazoratini va kuzatuvni beradi.
---

## Workflow yoki agent

**Vazifasi.** Ko‘p qadamli vazifani model yordamida bajarish. Ikki yondashuv:

- **Workflow** — qadamlar ketma-ketligini **kod** belgilaydi; model har qadamni bajaradi (3-bobdagi zanjir, routing, parallel ishlar).
- **Agent** — model **o‘zi** qaysi asbobni, qanday tartibda va necha marta chaqirishni hal qiladi; kod faqat sikl, asboblar va chegaralarni beradi.

::: fig Workflow naqshlari va agent sikli: erkinlik oshgan sari nazorat kamayadi
<!--dg:agent_patterns-->
:::

Anthropic’ning “Building effective agents” tavsiyasi: **eng sodda yechimdan boshlang** — bitta so‘rov + yaxshi kontekst (RAG, asboblar). Murakkablikni faqat eval ko‘rsatgan joyda qo‘shing. Agentlar ochiq, oldindan bashorat qilib bo‘lmaydigan vazifalar uchun (kod yozish, tadqiqot, ko‘p tizimli tekshiruv); qadamlari ma’lum vazifa uchun workflow arzonroq, tezroq va testlash osonroq.

| Savol | Workflow | Agent |
|---|---|---|
| Qadamlar oldindan ma’lummi? | Ha | Yo‘q, vaziyatga bog‘liq |
| Necha so‘rov? | Belgilangan | 3 dan 100 gacha |
| Xarajat va kechikish | Bashoratli | O‘zgaruvchan, ko‘pincha yuqori |
| Xato qidirish | Qaysi qadam — aniq | Trayektoriyani tahlil qilish kerak |
| TaskFlow misoli | Murojaatni saralash → javob qoralamasi | “Kechikkan loyihalarni tekshir va har biriga reja tuz” |

## Workflow naqshlari

| Naqsh | Qanday | Qachon |
|---|---|---|
| **Prompt zanjiri** | Bir qadam chiqishi — keyingisining kirishi; orada kod tekshiruvi (“gate”) | Vazifa tabiiy bosqichlarga bo‘linadi (ajratish → tahlil → yozish) |
| **Routing** | Avval tasniflash, keyin toifaga mos prompt/model | Turli kirishlarga turli ishlov kerak; arzon model oddiylarini oladi |
| **Parallellashtirish** | Mustaqil qismlar bir vaqtda (*bo‘laklash*) yoki bir vazifa bir necha marta (*ovoz berish*) | Tezlik; ishonchlilik (3 ta baholashning ko‘pchiligi) |
| **Orkestrator → ishchilar** | Model vazifani qismlarga bo‘ladi, ishchilar bajaradi, natija yig‘iladi | Qismlar soni va turi oldindan ma’lum emas |
| **Baholovchi → tuzatuvchi** | Yaratish → baholash (mezonlar bilan) → izoh bilan qayta | Aniq sifat mezonlari bor (format, faktlar, ohang) |

```ts
// Routing: Haiku tasniflaydi, har toifa o‘z promptiga
const { category } = (await client.messages.parse({
  model: 'claude-haiku-5-5', max_tokens: 200, output_config: { format: zodOutputFormat(Route), effort: 'low' },
  messages: [{ role: 'user', content: ticketPrompt(ticket) }],
})).parsed_output!
const h = HANDLERS[category] ?? HANDLERS.other                      // { model, system }
const reply = await client.messages.create({ model: h.model, max_tokens: 1500, system: h.system, messages: [...] })
```

Parallel ishlarda **cheklangan parallellik** kerak: 200 ta loyiha uchun bir vaqtda 200 ta so‘rov — `429`. 4–8 ta bir vaqtdagi so‘rov va navbat yetarli (mashq 2).

## Agent sikli

Agent — 5-bobdagi tool calling sikli, lekin uch farq bilan: qadamlar ko‘p, maqsad ochiq va **to‘xtash shartlari** muhandislik qarori.

```ts
type Stop = 'done' | 'max_steps' | 'budget' | 'loop' | 'cancelled'

async function runAgent(goal: string, opts: { maxSteps: number; maxTokens: number; signal: AbortSignal }) {
  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: goal }]
  let tokens = 0
  for (let step = 1; step <= opts.maxSteps; step++) {
    if (opts.signal.aborted) return finish('cancelled')
    const msg = await client.messages.create({ model, max_tokens: 8000, system, tools, messages }, { signal: opts.signal })
    tokens += msg.usage.input_tokens + msg.usage.output_tokens
    messages.push({ role: 'assistant', content: msg.content })
    await trace.step(runId, step, msg)                                    // kuzatuv
    if (msg.stop_reason !== 'tool_use') return finish('done', msg)
    if (tokens > opts.maxTokens) return finish('budget')
    if (repeatsLastCall(messages)) return finish('loop')                  // bir xil chaqiruv qayta-qayta
    messages.push({ role: 'user', content: await executeAll(msg) })
  }
  return finish('max_steps')
}
```

| To‘xtash sharti | Nega kerak |
|---|---|
| **Maqsadga yetdi** (`end_turn`) | Normal holat — lekin natijani tekshiring (test, validatsiya) |
| **Qadamlar limiti** | Cheksiz sikl — eng ko‘p uchraydigan nosozlik |
| **Token/xarajat byudjeti** | Har qadam butun tarixni qayta yuboradi — xarajat kvadratik o‘sadi |
| **Vaqt limiti** | Foydalanuvchi va navbat kutadi |
| **Takrorlanish** | Bir xil asbob bir xil kirish bilan 3 marta — model “tiqilib qolgan” |
| **Foydalanuvchi to‘xtatdi** | `AbortController` — “To‘xtatish” tugmasi |

To‘xtaganda **holatni** qaytaring: nima qilindi, nima qoldi, nega to‘xtadi — foydalanuvchi yoki keyingi ishga tushirish davom ettira olsin.

## Kontekstni boshqarish

Agent tarixida har asbob natijasi qoladi; 30 qadamdan keyin kontekst katta, sekin va qimmat, model esa eski, keraksiz tafsilotlarga chalg‘iydi. Hujjatga ko‘ra, suhbat uzaygan sari javob sifati pasayadi. Usullar (oddiysidan):

1. **Asbob natijalari qisqa bo‘lsin** — 5-bobdagi dizayn: kerakli maydonlar, sahifalash, “yana 37 ta”.
2. **Eski asbob natijalarini qisqartirish** — oxirgi N ta xabardan oldingi katta `tool_result` lar “[qisqartirildi: 12 KB, kerak bo‘lsa qayta so‘rang]” bilan almashtiriladi (mashq 5). API’da shunga o‘xshash **context editing** imkoniyati bor — eski asbob natijalari yoki thinking bloklari qoida bo‘yicha tozalanadi.
3. **Compaction** — eski qadamlarni model yozgan xulosa bilan almashtirish. Claude API’da: so‘rov bo‘yicha (`compact-2026-09-04` beta, `compaction` parametri — imzolangan `compaction` bloki qaytadi va u xulosa qilingan xabarlar o‘rniga birinchi bo‘lib yuboriladi), token chegarasida avtomatik, yoki o‘z xulosachingiz.
4. **Tashqi xotira** — agent eslatmalarni faylga yoki bazaga yozadi (`notes`, `progress.json`), keyin kerakli qismini o‘qiydi; Anthropic’ning `memory` asbobi shu naqsh uchun.
5. **“Just-in-time” kontekst** — hamma ma’lumotni oldindan yuklamaslik: agent ID va sarlavhalarni oladi, kerakli narsani asbob bilan o‘qiydi.
6. **Subagentlar** — alohida, toza kontekstli kichik agent katta ishni bajarib, faqat **qisqa natijani** qaytaradi; asosiy agent konteksti toza qoladi.

::: warn Diqqat
**Tarixni o‘zgartirish thinking bloklarini buzadi.** Opus 5.5 va Fable modellarida thinking bloklari suhbat prefiksiga bog‘langan: `system`, asboblar yoki oldingi xabar o‘zgarsa, blok yaroqsiz bo‘lishi mumkin. Tarixni faqat **oxiriga qo‘shib** boring (append-only); qisqartirish va xulosa — compaction mexanizmi yoki hujjatdagi qoidalar bilan.
:::

## Holat, davom ettirish va fon ishlari

Uzoq agent HTTP so‘rov ichida ishlamaydi: 5 daqiqalik vazifa — navbatdagi ish (BullMQ, 3-tom 8-bob).

- **Holat bazada**: `agent_runs (id, user_id, goal, status, stop_reason, tokens, cost_usd, created_at, finished_at)` va `agent_steps (run_id, n, request jsonb, response jsonb, tool_calls jsonb, ms)`. Jarayon yiqilsa — oxirgi qadamdan davom etadi.
- **Asboblar idempotent**: qayta urinishda vazifa ikki marta yaratilmasin (idempotentlik kaliti — 2-tom 3-bob).
- **Progress UI’ga**: har qadamda hodisa (SSE yoki WebSocket): “Loyihalar ro‘yxati olindi”, “3/12 loyiha tahlil qilindi”.
- **Tasdiq kutish**: xavfli amalda run `waiting_approval` holatiga o‘tadi; foydalanuvchi javobidan keyin navbatga qaytadi.

## Ko‘p agentli tizimlar

Orkestrator agent vazifani bo‘lib, **subagentlar**ga beradi (har biri o‘z konteksti va asboblari bilan), natijalarni yig‘adi. Foyda — parallellik va toza kontekstlar (masalan, 10 ta manbani parallel o‘qish). Narx — tokenlar bir necha baravar ko‘payadi, muvofiqlashtirish xatolari (ikki subagent bir ishni qiladi, biri boshqasining natijasini bilmaydi). Qoida: subagentga **aniq topshiriq, chegaralar va qaytariladigan format** bering, natijasini tekshiring.

## Inson nazorati

- **Tasdiq nuqtalari** — qaytarib bo‘lmaydigan amallar oldidan (5-bob).
- **Byudjetlar ko‘rinib tursin** — “bu vazifa ~$0.40 sarflaydi, davom etaymi?”
- **To‘xtatish tugmasi** — `AbortController` siklga va so‘rovlarga uzatilgan.
- **Shaffoflik** — qaysi asboblar chaqirilgani va nima o‘zgargani — har run uchun hisobot.
- **Natijani tekshirish** — agent “bajardim” desa ham, kod natijani tekshiradi (testlar, validatsiya, solishtirish).

## Kuzatuv

Agent nosozligini bitta log qatoridan topib bo‘lmaydi — butun **trayektoriya** kerak: har qadamda prompt (yoki uning versiyasi), model javobi, asbob chaqiruvlari va natijalari, tokenlar, vaqt. Bularni trace sifatida saqlang (OpenTelemetry span’lari — 3-tom 12-bob; SDK o‘z span’larini yaratadi) va eval’da trayektoriyani ham baholang (10-bob): “to‘g‘ri asbob chaqirildimi?”, “keraksiz qadamlar bormi?”.

## Tayyor vositalar

| Vosita | Nima beradi |
|---|---|
| **O‘z siklingiz** (5-bob + shu bob) | To‘liq nazorat: tasdiq, audit, byudjet; TaskFlow uchun tavsiya |
| **Tool runner** (`client.beta.messages.toolRunner`) | SDK siklni o‘zi yuritadi; oddiy agentlar uchun |
| **Claude Agent SDK** (`@anthropic-ai/claude-agent-sdk`) | Claude Code’ning agent “dvigateli” kutubxona sifatida: fayl va bash asboblari, subagentlar, MCP, ruxsatlar, hook’lar |
| **Managed Agents** (Claude API) | Server tomonida yuritiladigan agentlar va boshqariladigan sandbox — infratuzilmani o‘zingiz ko‘tarmaysiz |
| **Vercel AI SDK, LangGraph** | Ko‘p provayderli agentlar, graf ko‘rinishidagi workflow’lar |

## TaskFlow: haftalik hisobot

Har dushanba 07:00 da (BullMQ repeatable job) har tashkilot uchun:

1. **Kod**: tashkilotning faol loyihalari va har birining statistikasi (SQL ko‘rinishlari: bajarilgan, kechikkan, yangi vazifalar).
2. **Parallel ishchilar** (Sonnet, 4 tadan bir vaqtda): har loyiha uchun 3–5 jumlali bo‘lim — faqat berilgan raqamlar asosida.
3. **Yig‘uvchi** (Sonnet): bo‘limlardan umumiy xulosa va “e’tibor talab qiladi” ro‘yxati.
4. **Tekshiruvchi** (kod + Haiku): matndagi raqamlar statistikaga mosmi; mos kelmasa — izoh bilan bir marta qayta.
5. Natija bazaga va email’ga; `agent_runs` da xarajat va vaqt.

Bu — agent emas, **workflow**: yo‘l oldindan ma’lum, shuning uchun arzon, bashoratli va testlanadi. Agent — foydalanuvchi chatda ochiq vazifa berganda (“Kechikkan loyihalarni tahlil qilib, har biriga yangi muddat taklif qil”).

::: rare
- **Task budgets** (beta) — modelga butun vazifa uchun token byudjetini berish; model rejani shunga moslaydi.
- **Effort per message** (beta) — suhbat davomida effort’ni keshni buzmasdan o‘zgartirish.
- **Advisor** server asbobi — kuchliroq modeldan maslahat so‘rash.
- **Computer va browser toolset** — ekran va brauzer bilan ishlaydigan agentlar.
- **Claude Code** — terminaldagi tayyor kod agenti; o‘z agentingiz uchun g‘oyalar manbai (subagentlar, hook’lar, ruxsatlar).
:::

## Muqobillar

| Yondashuv | Qachon |
|---|---|
| **Bitta so‘rov + RAG/asboblar** | Ko‘p hollarda yetarli — avval shuni sinang |
| **Workflow** | Qadamlar ma’lum; bashoratlilik va narx muhim |
| **Agent** | Ochiq vazifalar, ko‘p tizimli tekshiruv, kod |
| **Oddiy avtomatlashtirish** (cron + kod) | Qoida bilan yechiladigan jarayon — LLM umuman kerak emas |

## Tipik xatolar

1. **Hamma narsani agent qilish** — workflow yetadigan joyda.
2. **Qadam va byudjet chegarasi yo‘q.**
3. **Tarix cheksiz o‘sadi** — kontekst va xarajat portlaydi.
4. **Asbob natijalari ulkan** — kontekst shovqinga to‘ladi.
5. **Agent HTTP so‘rov ichida** — timeout, holat yo‘qoladi.
6. **Asboblar idempotent emas** — qayta urinishda dublikatlar.
7. **Agent “tayyor” dedi — tekshirilmadi.**
8. **Cheklanmagan parallellik** — `429` to‘lqini.
9. **Trayektoriya loglanmaydi** — nosozlikni tushuntirib bo‘lmaydi.
10. **Tarixni tahrirlash** — thinking bloklari va kesh buziladi.

## Xavfsizlik

- **Agent huquqlari = foydalanuvchi huquqlari** (yoki kamroq) — hech qachon servis/admin huquqi.
- **Qaytarib bo‘lmaydigan amallar — tasdiq bilan**; to‘lov va tashqi xabarlar — har doim inson.
- **Byudjetlar xavfsizlik chorasi ham**: prompt injection agentni cheksiz siklga yoki qimmat ishga undashi mumkin.
- **Asbob natijalari — ishonchsiz kontent**: agent o‘qigan veb-sahifa, xat yoki fayl ichidagi ko‘rsatmalar (11-bob).
- **Sandbox**: kod bajaradigan agent — izolyatsiyalangan muhitda, tarmoq va fayl tizimi cheklangan.

::: new Agentlar 2026
- **Compaction** (beta): so‘rov bo‘yicha (`compact-2026-09-04`) va token chegarasida; imzolangan `compaction` bloki.
- **Context editing** — eski asbob natijalari va thinking bloklarini qoida bo‘yicha tozalash.
- **Managed Agents** — Anthropic tomonidan yuritiladigan agentlar va sandbox; SDK’da session tool runner (`maxConcurrentCalls`, 1.16).
- **Task budgets** (beta) va **per-message effort** (beta).
- **Thinking bloklari prefiksga bog‘langan** (Opus 5.5): tarix append-only bo‘lishi kerak.
:::

## Mashqlar

O‘quv Claude API bilan. `usage` tokenlari o‘quv tokenizatoridan (taxminiy), lekin byudjet hisoblash mantig‘i haqiqiy API bilan bir xil.

:::: ex o‘rta | Routing
`route(ticket)`: 1) `claude-haiku-5-5`, `messages.parse`, `zodOutputFormat(Route)` (`{ category: 'billing' | 'bug' | 'other' }`), `max_tokens: 200`; 2) `HANDLERS[category]` (`{ model, system }`) bilan `messages.create` (`max_tokens: 1000`, `user` — xat matni). Natija `{ category, reply }`.
::: ans
```js
async function route(ticket) {
  const r = await client.messages.parse({
    model: 'claude-haiku-5-5', max_tokens: 200,
    output_config: { format: zodOutputFormat(Route) },
    messages: [{ role: 'user', content: ticket }],
  })
  const category = r.parsed_output.category
  const h = HANDLERS[category]
  const msg = await client.messages.create({
    model: h.model, max_tokens: 1000, system: h.system,
    messages: [{ role: 'user', content: ticket }],
  })
  return { category, reply: msg.content.filter(b => b.type === 'text').map(b => b.text).join('') }
}
```
:::
::::

:::: ex o‘rta | Cheklangan parallellik
`mapLimit(items, limit, fn)`: har elementga `fn(item, index)` (asinxron) ni qo‘llang, bir vaqtda ko‘pi bilan `limit` ta; natija — kirish tartibida. Biri xato bersa — `mapLimit` shu xato bilan rad etilsin.
::: ans
```js
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length)
  let next = 0
  async function worker() {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return out
}
```
`next++` — JavaScript bir oqimli, shuning uchun ikki ishchi bir xil indeksni ololmaydi. Xato bo‘lsa `Promise.all` rad etiladi, lekin boshqa ishchilar o‘z joriy ishini tugatadi — production’da `AbortSignal` bilan to‘xtatish qo‘shiladi.
:::
::::

:::: ex qiyin | Byudjetli agent sikli
`runAgent(goal, { maxSteps, maxTokens })`: `tools: TOOLS`, `claude-sonnet-5-5`, `max_tokens: 2000`; har javobdan keyin `tokens += input_tokens + output_tokens`. `end_turn` (yoki boshqa, `tool_use` dan farqli) → `'done'`; `tool_use` bo‘lsa — avval byudjetni tekshiring (`tokens > maxTokens` → `'budget'`), keyin `executeAll(msg)` (berilgan) natijasini `user` xabari qilib qo‘shing; qadamlar tugasa → `'max_steps'`. Natija: `{ status, steps, tokens, text }` (`text` — oxirgi javob matni).
::: ans
```js
async function runAgent(goal, { maxSteps, maxTokens }) {
  const messages = [{ role: 'user', content: goal }]
  let tokens = 0, text = ''
  for (let step = 1; step <= maxSteps; step++) {
    const msg = await client.messages.create({ model: 'claude-sonnet-5-5', max_tokens: 2000, tools: TOOLS, messages })
    tokens += msg.usage.input_tokens + msg.usage.output_tokens
    text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('')
    messages.push({ role: 'assistant', content: msg.content })
    if (msg.stop_reason !== 'tool_use') return { status: 'done', steps: step, tokens, text }
    if (tokens > maxTokens) return { status: 'budget', steps: step, tokens, text }
    messages.push({ role: 'user', content: await executeAll(msg) })
  }
  return { status: 'max_steps', steps: maxSteps, tokens, text }
}
```
Byudjet asbobni bajarishdan **oldin** tekshiriladi: keyingi so‘rov butun tarixni yana yuboradi va byudjetni yanada oshiradi.
:::
::::

:::: ex qiyin | Baholovchi → tuzatuvchi
`improve(task)`: `claude-sonnet-5-5` qoralama yozadi (`system: WRITER`, `max_tokens: 1500`, tarix `messages` da). Keyin `claude-haiku-5-5` baholaydi (`messages.parse`, `zodOutputFormat(Verdict)` — `{ pass, feedback }`, `user`: `RUBRIC + '\n\n<draft>' + qoralama + '</draft>'`). `pass` bo‘lsa — tayyor; aks holda yozuvchi tarixiga assistant javobi va `Tuzat: ` + `feedback` qo‘shilib, qayta yoziladi. Ko‘pi bilan 3 qoralama. Natija `{ draft, rounds, passed }`.
::: ans
```js
async function improve(task) {
  const messages = [{ role: 'user', content: task }]
  let draft = ''
  for (let round = 1; round <= 3; round++) {
    const w = await client.messages.create({ model: 'claude-sonnet-5-5', max_tokens: 1500, system: WRITER, messages })
    draft = w.content.filter(b => b.type === 'text').map(b => b.text).join('')
    const v = await client.messages.parse({
      model: 'claude-haiku-5-5', max_tokens: 500,
      output_config: { format: zodOutputFormat(Verdict) },
      messages: [{ role: 'user', content: RUBRIC + '\n\n<draft>' + draft + '</draft>' }],
    })
    if (v.parsed_output.pass) return { draft, rounds: round, passed: true }
    messages.push({ role: 'assistant', content: w.content })
    messages.push({ role: 'user', content: 'Tuzat: ' + v.parsed_output.feedback })
  }
  return { draft, rounds: 3, passed: false }
}
```
Baholovchi — boshqa (arzonroq) model va **aniq rubrika** bilan; yozuvchi o‘zini baholasa, xatolarini ko‘pincha ko‘rmaydi. `passed: false` natija foydalanuvchiga “tekshiruvdan o‘tmadi” belgisi bilan ko‘rsatiladi.
:::
::::

:::: ex o‘rta | Eski asbob natijalarini qisqartirish
`trimToolResults(messages, keepLast, maxChars)`: oxirgi `keepLast` ta `user` xabaridan **oldingi** `user` xabarlaridagi `tool_result` bloklarining satr `content` i `maxChars` dan uzun bo‘lsa — birinchi `maxChars` belgi + `'… [qisqartirildi]'`. Kirish massivi va obyektlari **o‘zgarmasin**; boshqa bloklar va xabarlar o‘z holicha.
::: ans
```js
function trimToolResults(messages, keepLast, maxChars) {
  const userIdx = messages.map((m, i) => (m.role === 'user' ? i : -1)).filter(i => i >= 0)
  const protectedFrom = userIdx.length > keepLast ? userIdx[userIdx.length - keepLast] : 0
  return messages.map((m, i) => {
    if (m.role !== 'user' || i >= protectedFrom || !Array.isArray(m.content)) return m
    return {
      ...m,
      content: m.content.map(b =>
        b.type === 'tool_result' && typeof b.content === 'string' && b.content.length > maxChars
          ? { ...b, content: b.content.slice(0, maxChars) + '… [qisqartirildi]' }
          : b),
    }
  })
}
```
Bu tarixni **o‘zgartiradi** — prompt kesh shu joydan boshlab ishlamaydi va Opus 5.5 kabi modellarda thinking bloklari bilan ehtiyot bo‘lish kerak. Shuning uchun qisqartirishni har qadamda emas, kontekst chegaraga yaqinlashganda, bir martada va katta qism bilan qiling.
:::
::::

:::: ex oson | Takrorlanishni aniqlash
`isStuck(calls, n = 3)`: `calls` — `[{ name, input }]` (asbob chaqiruvlari tarixi). Oxirgi `n` ta chaqiruv **bir xil** nom va bir xil kirish (`JSON.stringify` bo‘yicha) bo‘lsa — `true`.
::: ans
```js
function isStuck(calls, n = 3) {
  if (calls.length < n) return false
  const key = c => c.name + ':' + JSON.stringify(c.input)
  const last = calls.slice(-n).map(key)
  return last.every(k => k === last[0])
}
```
`JSON.stringify` kalitlar tartibiga sezgir (`{a,b}` ≠ `{b,a}`); ishonchliroq taqqoslash uchun kalitlarni saralab serializatsiya qiling.
:::
::::

:::: ex o‘rta | Workflow yoki agent
Har vazifa uchun tanlang (bitta so‘rov / workflow naqshi / agent) va asoslang: 1) yangi murojaatga toifa va javob qoralamasi; 2) “TaskFlow’dagi barcha kechikkan vazifalarni ko‘rib chiqib, har biri uchun nima qilish kerakligini taklif qil” (chat); 3) PR’dagi o‘zgarishlarni ko‘rib chiqib, xatolarni topish va tuzatish; 4) maqolani 5 tilga tarjima qilish; 5) hisobotdagi raqamlar bazadagi bilan mosligini tekshirish.
::: ans
1) **Workflow — routing + zanjir**: qadamlar ma’lum (tasniflash → toifaga mos qoralama), arzon va testlanadi. 2) **Agent** (yoki orkestrator → ishchilar): vazifalar soni va har biri uchun kerakli ma’lumot oldindan ma’lum emas, model qidirish va o‘qish asboblarini o‘zi chaqiradi; byudjet va tasdiq bilan (muddatni o‘zgartirish — tasdiq). 3) **Agent** — kod o‘qish, testlarni ishga tushirish, qayta urinish; Claude Code / Agent SDK aynan shu uchun. 4) **Workflow — parallellashtirish** (5 ta mustaqil so‘rov, `mapLimit`), ixtiyoriy baholovchi. 5) **Kod** (SQL bilan solishtirish) + kerak bo‘lsa bitta so‘rov raqamlarni matndan ajratish uchun (structured output) — agent kerak emas.
:::
::::

::: q
1. Workflow va agent farqi; qachon qaysi biri?
2. Beshta workflow naqshini va har biri qachon kerakligini ayting.
3. Agent siklining to‘xtash shartlari qaysilar va nega har biri kerak?
4. Agent konteksti nega o‘sadi va uni boshqarishning usullari qanday?
5. Compaction nima; tarixni o‘zgartirishning qanday xavfi bor?
6. Uzoq agent qanday qilib ishonchli ishga tushiriladi (holat, navbat, idempotentlik)?
7. Ko‘p agentli tizimning foydasi va narxi.
8. Agent kuzatuvida nima saqlanadi?
:::

::: src
- [Anthropic Engineering: Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)
- [Anthropic Engineering: Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- [Claude Platform: Compaction](https://platform.claude.com/docs/en/build-with-claude/compaction)
- [Claude Platform: Context editing](https://platform.claude.com/docs/en/build-with-claude/context-editing)
- [Claude Agent SDK](https://platform.claude.com/docs/agent-sdk/intro)
:::
