---
num: 7
title: Subagentlar va parallel ish: ijrochilar, mustaqil reviewer, worktree’lar
short: Subagentlar
en: Subagents and parallel work — workers, independent reviewers, worktrees
zone: amber
zonename: Avtomatlashtirish
roadmap: 27-hafta
time: 4–5 soat
versions: Claude Code 2.1.336 · .claude/agents · fork · agent view · dynamic workflows
lead: Subagent — o‘z kontekst oynasida ishlaydigan alohida agent: unga vazifa berasiz, u fayllarni o‘qiydi, qidiradi, buyruq ishlatadi va asosiy suhbatga faqat **qisqa xulosa** qaytaradi. Bu uch narsa beradi — parallel ish, asosiy suhbatni “shovqin”dan himoya qilish va eng muhimi, kodni yozilishini ko‘rmagan **mustaqil reviewer**. Lekin u bepul emas va “aqlliroq” ham emas. Bobda o‘rnatilgan subagentlar, o‘zingiznikini yozish, fork, worktree va parallel ishning boshqa usullari.
---

## Subagent nima

**Vazifasi.** Yon vazifani alohida kontekstda bajarish va asosiy suhbatga faqat natijani qaytarish.

::: fig Asosiy suhbat va subagent: subagent toza kontekst bilan boshlanadi, faqat xulosa qaytaradi; fork esa suhbat nusxasini oladi
<!--dg:subagent_ctx-->
:::

Subagent nimani **oladi**: o‘z system prompt’i (Claude Code’niki emas), asosiy agent yozgan topshiriq, `CLAUDE.md` (Explore va Plan bundan mustasno), git holati, oldindan yuklangan skill’lar. Nimani **olmaydi**: asosiy suhbat tarixi, output style, asosiy suhbatning avtomatik xotirasi. Shuning uchun topshiriq to‘liq bo‘lishi kerak — subagent siz bilan nima kelishganingizni bilmaydi.

**Qachon foydali:**

- **Parallel ish** — mustaqil qismlar bir vaqtda (har biri o‘z worktree’sida).
- **Shovqinni ajratish** — keng qidiruv, to‘liq test chiqishi, ko‘p fayl o‘qish asosiy kontekstga tushmaydi.
- **Mustaqil review** — kod qanday yozilganini ko‘rmagan reviewer.
- **Cheklangan asboblar** — masalan, faqat o‘qiy oladigan reviewer: bu cheklovni harness majburlaydi.

**Narxi:** har subagent o‘z so‘rovlarini yuboradi — tokenlar sizning limitingizdan; toza subagent avval kontekst yig‘adi, shuning uchun ba’zan asosiy suhbatda qilishdan **sekinroq**. Va u odatda o‘sha (yoki kichikroq) model — parallellik yoki yangi ko‘z beradi, **aqlliroq javob emas**.

## O‘rnatilgan subagentlar

| Nomi | Vazifasi | Asboblar |
|---|---|---|
| **Explore** | Kod bazasini qidirish va tahlil (`quick`, `medium`, `very thorough`) | O‘qish, Bash, MCP; tahrir yo‘q |
| **Plan** | Reja rejimidagi tadqiqot | Explore bilan bir xil |
| **general-purpose** | Qidiruv va harakat talab qiladigan murakkab vazifalar | Hammasi |
| **claude-code-guide** | Claude Code haqida savollar (Haiku) | — |
| **web-fetch** | Veb-sahifalarni o‘qish (Haiku) | — |

Claude o‘zi ham delegatsiya qiladi: keng qidiruv — Explore’ga, yon vazifalar — fork’ga. Siz ko‘pincha so‘rashingiz shart emas.

## O‘z subagentingiz

::: api .claude/agents/<nom>.md ¦ subagent ta’rifi
Markdown fayl: frontmatter — sozlamalar, tana — subagentning **system prompt**i. Faqat `name` va `description` majburiy; maydon nomlari katta-kichik harfga sezgir, noma’lum maydonlar jimgina o‘tkaziladi.

```markdown
---
name: reviewer
description: O‘zgargan fayllarni ular qurilgan spetsifikatsiyaga solishtiradi. Funksiya yozilgandan keyin, PR ochishdan oldin ishlat.
tools: Read, Grep, Glob
model: sonnet
---
Siz yozmagan kodni review qilyapsiz. O‘zgargan fayllarni berilgan spetsifikatsiya bilan solishtiring:
har talab bajarilganmi, ko‘rsatilgan chegaraviy holatlar testlanganmi. Faqat to‘g‘rilikka ta’sir qiladigan
kamchiliklarni yozing — fayl va qator bilan. Uslubni tashlang.
```

| Maydon | Vazifasi |
|---|---|
| `tools`, `disallowedTools` | Ruxsat ro‘yxati (yo‘q bo‘lsa — hammasi meros) va taqiq ro‘yxati (avval qo‘llanadi) |
| `model` | `haiku`, `sonnet`, `opus`, `fable`, to‘liq ID yoki `inherit` |
| `permissionMode` | `default`, `acceptEdits`, `plan`, `auto`, `dontAsk`, `bypassPermissions` |
| `maxTurns` | Navbatlar chegarasi — natija “qisman” deb belgilanadi |
| `skills` | To‘liq matni ishga tushganda yuklanadigan skill’lar |
| `mcpServers`, `hooks` | Shu subagent uchun MCP serverlari va hook’lari |
| `memory` | `user`, `project` yoki `local` — subagentning o‘z doimiy xotirasi |
| `isolation: worktree` | Vaqtinchalik git worktree’da ishlaydi |
| `background`, `effort`, `color`, `omitClaudeMd` | Fon rejimi, effort, rang, `CLAUDE.md` siz boshlash |

**Qachon:** takrorlanadigan ixtisoslashgan ish — review, testlarni ishga tushirib tahlil, hujjat havolalarini tekshirish, xavfsizlik auditi. **Qachon emas:** asosiy suhbat kontekstini talab qiladigan ish — fork yoki asosiy suhbatning o‘zi.

**Tipik xato:** reviewer’ga `Edit` va `Bash` qoldirish — u “tuzatib” yuboradi; yoki tavsifda “qachon” yo‘q — Claude uni ishlatmaydi.
:::

Joylashuv va ustuvorlik: tashkilot sozlamalari > `--agents` bayrog‘i (JSON, faqat shu sessiya) > `.claude/agents/` (loyiha) > `~/.claude/agents/` (shaxsiy) > plugin’ning `agents/` papkasi. Nom fayl yo‘lidan emas, `name` maydonidan olinadi.

**Chaqirish:**

- **Avtomatik** — Claude so‘rovni `description` bilan solishtiradi; “proactively ishlat” iborasi ko‘proq delegatsiyaga undaydi.
- **So‘z bilan** — “reviewer subagenti bilan rate limiter’ni SPEC.md ga solishtir”.
- **`@` bilan** — `@agent-reviewer auth o‘zgarishlariga qara`.
- **Butun sessiya** — `claude --agent reviewer` yoki sozlamalarda `"agent": "reviewer"`.

## Arzonroq va xavfsizroq subagentlar

- Oddiy ish (importlarni yig‘ish, havolalarni tekshirish) — `model: haiku`: bir necha baravar arzon.
- Qisqa xulosa so‘rang — yigirma natija asosiy kontekstni baribir to‘ldirmasin.
- Reviewer’ga faqat `tools: Read, Grep, Glob` — tahrirlay olmaydi, bu harness cheklovi, iltimos emas.
- `/usage` — qaysi subagent turi qancha sarflayotganini ko‘rsatadi.
- Ichma-ich chaqirish standart bo‘yicha 3 qavatgacha; subagentga `Agent` asbobini bermaslik — o‘z subagentlarini yaratmaydi.

## Fon, fork va davom ettirish

- **Fon.** Claude ishga tushirgan subagentlar odatda **fonda** ishlaydi — asosiy suhbat davom etadi; ruxsat so‘rovlari asosiy oynada subagent nomi bilan chiqadi. `Ctrl+B` — ishlayotganini fonga o‘tkazish; `/tasks` — ro‘yxat.
- **Fork.** Toza kontekst o‘rniga **joriy suhbat nusxasini** oladigan subagent: “shu kontekst bilan yon vazifani qil”. `/subtask <vazifa>`; fork rejimi standart yoqilgan.
- **Davom ettirish.** Har chaqiruv — yangi nusxa; tugagan subagentni nomi yoki ID’si bilan davom ettirish mumkin — u o‘z tarixini saqlaydi.

## Parallel ishning boshqa usullari

| Usul | Nima | Qachon |
|---|---|---|
| **Subagentlar** | Bitta sessiya ichidagi ijrochilar | Yon vazifa, qidiruv, review |
| **Worktree’lar** (`claude -w nom`) | Har sessiyaga alohida git nusxa | O‘zingiz boshqaradigan parallel sessiyalar bir xil fayllarga tegsa |
| **`/batch`** | Katta o‘zgarishni 5–30 bo‘lakka bo‘lib, har birini worktree’dagi subagentda | Mexanik migratsiya ko‘p faylda |
| **Agent view** (`claude agents`) | Fondagi sessiyalarni bir ekranda boshqarish | Mustaqil vazifalarni topshirib, keyin tekshirish |
| **Dinamik workflow’lar** | Claude yozgan skript ko‘p subagentni ishga tushiradi va natijalarni o‘zaro tekshiradi | Butun kod bazasi auditi, 500 faylli migratsiya |
| **Agent jamoalari** | Yetakchi va jamoa a’zolari, umumiy vazifalar ro‘yxati | Eksperimental, standart o‘chiq |

Worktree — yangi checkout: `.gitignore` dagi fayllar (`.env`) yo‘q, bog‘liqliklar o‘rnatilmagan. Kichik fayllar uchun — `.worktreeinclude` (`.gitignore` sintaksisi), katta papkalar uchun — `worktree.symlinkDirectories` sozlamasi yoki `CLAUDE.md` dagi o‘rnatish buyrug‘i.

## Mustaqil review naqshi

Eng foydali ishlatilishlardan biri — **yozuvchi va reviewer**:

1. Yozuvchi (asosiy suhbat yoki subagent) SPEC.md bo‘yicha kod yozadi.
2. Reviewer — **yangi kontekst**, faqat spetsifikatsiya va diff, faqat o‘qish asboblari: “har talab bajarilganmi, chegaraviy holatlar testlanganmi; faqat to‘g‘rilik, uslub emas”.
3. Topilmalar yozuvchiga qaytadi; takrorlash chegarasi bilan (masalan, 2 aylanish).

Reviewer yozilish jarayonidagi mulohazalarni ko‘rmagani uchun ularga “ishonib” ketmaydi. `/code-review` aynan shu naqshni bajaradi; ikki alohida sessiya bilan qo‘lda ham qilish mumkin.

::: warn Diqqat
Subagentni “yaxshiroq javob uchun” ishlatish — xato tushuncha. Xuddi shu vazifani o‘sha modelga boshqa kontekstda berish natijani yaxshilamaydi; yaxshilaydigani — **mustaqil ko‘z** (review) yoki **parallellik**. Ikkalasi ham qo‘shimcha token turadi.
:::

::: rare
- **`--agents '{…}'`** — JSON bilan faqat shu sessiya uchun subagent (skriptlar uchun qulay).
- **`initialPrompt`** — subagent asosiy agent sifatida ishga tushganda avtomatik birinchi xabar.
- **`autoCompactWindow`** — subagent uchun ixchamlash chegarasi.
- **Cross-session messaging** — o‘z sessiyalaringiz o‘rtasida xabar uzatish (`SendMessage`).
- **`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`**, **`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`** — chuqurlik va parallellik chegaralari.
:::

## Muqobillar

| Mexanizm | Qachon subagent o‘rniga |
|---|---|
| **Skill** | Bilim yoki jarayon kerak, alohida kontekst emas |
| **Skill + `context: fork`** | Takrorlanadigan topshiriqni alohida kontekstda — skill sifatida chaqirish |
| **Hook (`type: agent`)** | Hodisada avtomatik tekshiruvchi agent (8-bob) |
| **Ikkinchi sessiya** | Eng oddiy mustaqil reviewer — natijani o‘zingiz olib o‘tasiz |

## Tipik xatolar

1. **Topshiriq to‘liq emas** — subagent suhbat tarixini bilmaydi.
2. **Reviewer’ga tahrir asboblari** — review o‘rniga “tuzatish”.
3. **Hamma narsani subagentlarga** — kontekst tejaladi, tokenlar esa ko‘payadi.
4. **Oddiy ish uchun katta model** — `haiku` yetarli joyda.
5. **Uzun natijalar qaytarish** — asosiy kontekst baribir to‘ladi.
6. **Bir xil fayllarga parallel sessiyalar worktree’siz** — o‘zgarishlar to‘qnashadi.
7. **Noaniq `description`** — Claude subagentni ishlatmaydi yoki noto‘g‘ri joyda ishlatadi.
8. **Reviewer’dan “hamma kamchiliklarni top”** — ortiqcha ish; “faqat to‘g‘rilik”.
9. **Worktree’da `.env` va bog‘liqliklarni unutish.**
10. **Subagentni “aqlliroq javob” uchun ishlatish.**

## Xavfsizlik

- Subagent ham ruxsat qoidalari ostida: fonda ishlaganda so‘rovlar asosiy oynaga chiqadi — kim so‘rayotganini o‘qing.
- `permissionMode: bypassPermissions` li subagent — faqat izolyatsiyada; loyiha subagentlarining frontmatter hook’lari ishonch oynasidan keyingina ishlaydi.
- Subagent o‘qigan begona kontent (veb, issue) ham prompt injection manbai; tadqiqotchi subagentga yozish asboblarini bermang.
- Plugin subagentlarida `permissionMode`, `hooks`, `mcpServers` e’tiborsiz qoldiriladi — begona plugin ruxsatlarni o‘zi kengaytira olmaydi.

::: new Subagentlar 2026
- **Fon rejimi standart** — Claude ishga tushirgan subagentlar fonda, ruxsatlar asosiy oynada.
- **Fork rejimi** va **`/subtask`** — suhbat nusxasi bilan subagent.
- **`isolation: worktree`**, **`memory`**, **`maxTurns`**, **`effort`** — yangi frontmatter maydonlari.
- **Agent view** (`claude agents`), **dinamik workflow’lar**, **`/batch`** — katta parallel ishlar uchun.
:::

## Mashqlar

:::: ex oson | Reviewer subagenti
`.claude/agents/reviewer.md`: `name: reviewer`; `description` — 40+ belgi va “qachon” (`ishlat`, `keyin` yoki `oldin`); `tools` — faqat o‘qish: `Read`, `Grep`, `Glob` (`Edit`, `Write`, `Bash` yo‘q); `model: haiku` yoki `sonnet`; tana (system prompt) — spetsifikatsiya bilan solishtirish (`spetsifikatsiya` yoki `SPEC`), faqat to‘g‘rilik (`to‘g‘ri`), uslubni tashlash (`uslub`), fayl va qator ko‘rsatish (`qator`).
::: ans
```markdown
---
name: reviewer
description: O‘zgargan fayllarni ular qurilgan spetsifikatsiyaga solishtiradi. Funksiya yozilgandan keyin, PR ochishdan oldin ishlat.
tools: Read, Grep, Glob
model: sonnet
---
Siz yozmagan kodni review qilyapsiz. O‘zgargan fayllarni berilgan spetsifikatsiya (SPEC.md) bilan solishtiring:
har talab bajarilganmi, ko‘rsatilgan chegaraviy holatlar testlanganmi.
Faqat to‘g‘rilikka ta’sir qiladigan kamchiliklarni yozing — har biri fayl va qator bilan.
Uslub, nomlash va formatlashni tashlang. Kamchilik yo‘q bo‘lsa — “Kamchilik topilmadi” deb yozing.
```
:::
::::

:::: ex o‘rta | Subagent asboblari
`resolveTools(parent, def, depth = 1)` — subagentning amaldagi asboblari. `parent` — asosiy sessiyadagi asboblar massivi; `def.tools`, `def.disallowedTools` — vergulli satr yoki massiv (yo‘q bo‘lishi mumkin). Qoidalar: 1) `tools` yo‘q — `parent` ning hammasi; bor — ro‘yxatdagilar, faqat `parent` da borlari; **istisno**: `tools` da `Glob` yoki `Grep` bo‘lib, `Bash` bo‘lmasa — ular `parent` da bo‘lmasa ham qo‘shiladi; 2) `disallowedTools` dagilar olib tashlanadi; 3) `depth >= 3` bo‘lsa `Agent` olib tashlanadi. Natija — `parent` tartibida, keyin qo‘shilgan `Glob`/`Grep`.
::: ans
```js
const list = v => (Array.isArray(v) ? v : String(v ?? '').split(',')).map(s => s.trim()).filter(Boolean)

function resolveTools(parent, def = {}, depth = 1) {
  const deny = new Set(list(def.disallowedTools))
  let out
  if (def.tools == null) out = [...parent]
  else {
    const want = list(def.tools)
    out = parent.filter(t => want.includes(t))
    if (!want.includes('Bash')) for (const t of ['Glob', 'Grep']) if (want.includes(t) && !out.includes(t)) out.push(t)
  }
  out = out.filter(t => !deny.has(t))
  if (depth >= 3) out = out.filter(t => t !== 'Agent')
  return out
}
```
`Glob`/`Grep` istisnosi Claude Code’ning haqiqiy xatti-harakati: macOS/Linux’da ular standart to‘plamda yo‘q (qidiruv `Bash` orqali), lekin `Bash` siz faqat o‘qiydigan subagentga ular qaytariladi — aks holda u qidira olmaydi.
:::
::::

:::: ex oson | Nomlar to‘qnashuvi
`resolveAgents(defs)` — bir xil `name` li ta’riflardan qaysi biri yutishini hisoblang. `defs` — `[{ name, scope, file }]`, `scope` — `managed`, `cli`, `project`, `user`, `plugin`. Ustuvorlik shu tartibda (`managed` eng yuqori); teng ustuvorlikda — birinchi uchragani. Qaytaradi `{ [name]: file }` (kalitlar alifbo tartibida).
::: ans
```js
const ORDER = ['managed', 'cli', 'project', 'user', 'plugin']

function resolveAgents(defs) {
  const win = {}
  for (const d of defs) {
    const cur = win[d.name]
    if (!cur || ORDER.indexOf(d.scope) < ORDER.indexOf(cur.scope)) win[d.name] = d
  }
  return Object.fromEntries(Object.keys(win).sort().map(k => [k, win[k].file]))
}
```
:::
::::

:::: ex qiyin | Yozuvchi va reviewer
`writeAndReview(task, { maxRounds = 2 })` — o‘quv Claude API bilan. Yozuvchi: `claude-sonnet-5-5`, `system: WRITER_SYSTEM`, o‘z suhbati (har javob va kamchiliklar tarixga qo‘shiladi). Reviewer: `claude-haiku-5-5`, `system: REVIEWER_SYSTEM`, **har safar yangi kontekst** — bitta xabar: `SPEC:\n${SPEC}\n\nKOD:\n${code}`; javobi — JSON massiv (kamchiliklar). Bo‘sh bo‘lsa — tugatish; `maxRounds` ga yetsa — kamchiliklar bilan qaytarish; aks holda yozuvchiga `Kamchiliklar:\n- …\n- …`. Qaytaradi `{ code, rounds, findings }`. `max_tokens` — 2000.
::: ans
```js
const textOf = m => m.content.filter(b => b.type === 'text').map(b => b.text).join('')

async function writeAndReview(task, { maxRounds = 2 } = {}) {
  const writer = [{ role: 'user', content: task }]
  for (let rounds = 1; ; rounds++) {
    const w = await client.messages.create({ model: 'claude-sonnet-5-5', max_tokens: 2000, system: WRITER_SYSTEM, messages: writer })
    const code = textOf(w)
    writer.push({ role: 'assistant', content: w.content })
    const r = await client.messages.create({
      model: 'claude-haiku-5-5', max_tokens: 2000, system: REVIEWER_SYSTEM,
      messages: [{ role: 'user', content: `SPEC:\n${SPEC}\n\nKOD:\n${code}` }],
    })
    const findings = JSON.parse(textOf(r))
    if (!findings.length || rounds >= maxRounds) return { code, rounds, findings }
    writer.push({ role: 'user', content: 'Kamchiliklar:\n- ' + findings.join('\n- ') })
  }
}
```
Reviewer yozuvchining mulohazalarini ko‘rmaydi — faqat spetsifikatsiya va natija. Arzonroq model reviewer bo‘la oladi: uning ishi tor (solishtirish), yozish emas.
:::
::::

::: q
1. Subagent nima oladi va nimani olmaydi? Bundan topshiriq yozish uchun qanday xulosa chiqadi?
2. Subagentlar qaysi to‘rt holatda foydali va qachon zararli?
3. O‘rnatilgan Explore va Plan nimasi bilan farq qiladi?
4. Subagent ta’rifining asosiy maydonlari qaysilar?
5. Nega reviewer’ga faqat o‘qish asboblari beriladi va bu qanday majburlanadi?
6. Fork oddiy subagentdan nimasi bilan farq qiladi?
7. Worktree qachon kerak va unda nimalar yo‘q bo‘ladi?
8. Subagentlar, `/batch`, agent view va dinamik workflow’lardan qaysi birini qachon tanlaysiz?
:::

::: src
- [Claude Code: Create custom subagents](https://code.claude.com/docs/en/sub-agents)
- [Claude Code: Run agents in parallel](https://code.claude.com/docs/en/agents)
- [Claude Code: Run parallel sessions with worktrees](https://code.claude.com/docs/en/worktrees)
- [Claude Code: Orchestrate subagents at scale with dynamic workflows](https://code.claude.com/docs/en/workflows)
- [Claude Code: Best practices — know what subagents cost](https://code.claude.com/docs/en/best-practices)
:::
