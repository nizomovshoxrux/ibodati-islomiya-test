---
num: 1
title: Kod agentlari qanday ishlaydi: sikl, asboblar, kontekst
short: Kod agentlari
en: How coding agents work — the loop, tools and context
zone: blue
zonename: Poydevor
roadmap: 26-hafta
time: 4–5 soat
versions: Claude Code 2.1.336 · Opus 5.5 · 1M kontekst
lead: Kod agenti — bu model va uning atrofidagi **harness** (jabduq): model o‘ylaydi, harness esa unga asboblar beradi, kontekstni yig‘adi, ruxsatlarni tekshiradi va natijani qaytaradi. Agent qanday “ko‘rishi”, qaysi asbob nima qilishi va kontekst qanday to‘lishini bilsangiz, uning xatolarini oldindan ko‘ra olasiz va kamroq vaqt yo‘qotasiz. Bob oxirida xuddi shunday kichik agentni o‘zingiz yozasiz.
---

## Avtoto‘ldirishdan agentgacha

| Avlod | Nima ko‘radi | Nima qiladi | Odamning roli |
|---|---|---|---|
| **Avtoto‘ldirish** (2021–) | Joriy fayl, kursor atrofi | Keyingi qatorni taklif qiladi | Har bir qatorni qabul qiladi |
| **Chat** (2023–) | Siz joylagan kod | Javob va kod parchasi beradi | Nusxalab, o‘zi qo‘llaydi va tekshiradi |
| **Agent** (2025–) | Butun repo, terminal, git, tashqi tizimlar | O‘qiydi, tahrirlaydi, buyruq ishlatadi, tekshiradi | Maqsad va chegarani beradi, natijani qabul qiladi |

Farq — **harakat**: agent o‘z qadamining natijasini ko‘radi va keyingi qadamni shunga qarab tanlaydi. “Yiqilgan testni tuzat” deganda u testni ishga tushiradi, xatoni o‘qiydi, tegishli faylni topadi, tahrirlaydi va testni qayta ishga tushiradi — o‘nlab qadam, siz aralashmasangiz ham.

## Agent sikli

**Vazifasi.** Bitta so‘rovni ko‘p qadamli ishga aylantirish: kontekst yig‘ish → harakat → natijani tekshirish, maqsadga yetguncha.

::: fig Agent sikli va harness: model qaror qiladi, harness asboblarni bajaradi, ruxsat va kontekstni boshqaradi
<!--dg:agent_harness-->
:::

Bu 4-tom 5- va 8-boblardagi tool calling sikli — faqat asboblar endi kod bilan ishlaydi. Har qadam:

1. Harness modelga yuboradi: system prompt, `CLAUDE.md`, suhbat tarixi, asbob ta’riflari.
2. Model javob beradi: matn va/yoki **asbob chaqiruvi** (`tool_use`) — masalan, `Bash` bilan `npm test`.
3. Harness chaqiruvni **ruxsatlar** bo‘yicha tekshiradi (10-bob): avtomatik bajaradi, sizdan so‘raydi yoki rad etadi.
4. Natija (`tool_result`) tarixga qo‘shiladi — keyingi qadamda model uni ko‘radi.
5. Model asbob chaqirmasdan javob bersa (`end_turn`), navbat sizga o‘tadi.

Siz ham siklning bir qismisiz: `Esc` agentni darhol to‘xtatadi (bajarilgan ish saqlanadi), yangi xabar yozsangiz — u navbatga qo‘yiladi va agent joriy asboblardan keyin uni o‘qiydi.

## Asboblar

Asbob nomlari — ruxsat qoidalari, hook matcher’lari va subagent ro‘yxatlarida ishlatiladigan aniq satrlar:

| Toifa | Asboblar | Ruxsat so‘raydimi |
|---|---|---|
| **Fayllar** | `Read`, `Edit`, `Write`, `NotebookEdit` | `Read` — yo‘q; yozish — ha |
| **Qidiruv** | `find` va `grep` (Bash ichida, o‘rnatilgan `bfs`/`ugrep`); Windows’da `Glob`, `Grep` | Yo‘q (o‘qish) |
| **Bajarish** | `Bash`, `PowerShell`, `Monitor` (fon jarayoni chiqishini kuzatish) | Ha |
| **Veb** | `WebFetch`, `WebSearch` | Ha |
| **Kod intellekti** | `LSP` — ta’rifga o‘tish, havolalar, tur xatolari (plugin bilan) | Yo‘q |
| **Boshqaruv** | `Agent` (subagent), `Skill`, `AskUserQuestion`, `EnterPlanMode`/`ExitPlanMode`, `TaskCreate`… | Turlicha |
| **Tashqi** | MCP serverlari asboblari: `mcp__github__…` (9-bob) | Sozlamaga qarab |

::: api Edit { file_path, old_string, new_string, replace_all? } ¦ Claude Code asbobi
Faylda **aniq matn bo‘lagini** almashtiradi. Butun faylni qayta yozmaydi — shuning uchun tez, arzon va diff’i aniq.

**Qaytaradi:** muvaffaqiyat yoki xato matni (modelga qaytadi va u qayta urinadi).

```json
{ "file_path": "src/tasks/tasks.service.ts",
  "old_string": "return this.repo.find()",
  "new_string": "return this.repo.find({ where: { deletedAt: IsNull() } })" }
```

Qoidalar: fayl avval shu sessiyada **o‘qilgan** bo‘lishi kerak; `old_string` faylda **aynan bir marta** uchrashi kerak (aks holda xato — model atrofidagi qatorlarni qo‘shib aniqlashtiradi) yoki `replace_all: true`; `old_string` va `new_string` bir xil bo‘lmasligi kerak.

**Qachon:** mavjud faylga nuqtali o‘zgarish. **Qachon emas:** yangi fayl yoki to‘liq qayta yozish — `Write`.

**Tipik xato:** fayl agent o‘qigandan keyin diskda o‘zgargan (siz IDE’da tahrirladingiz) — harness buni sezadi va agentga xabar beradi; eski nusxaga tayanib tahrirlash xatoga olib keladi. Agent ishlayotganda bir xil faylni qo‘lda o‘zgartirmang.
:::

::: api Bash { command, timeout?, run_in_background? } ¦ Claude Code asbobi
Buyruqni alohida jarayonda bajaradi: build, test, git, paket menejerlari — terminalda qila oladigan hamma narsa.

**Qaytaradi:** chiqish va chiqish kodi. Muvaffaqiyatli natija ~30 000 belgigacha to‘liq, undan uzuni — faylga saqlanib, 2 000 belgilik boshlanishi; xato natija ~10 000 belgigacha, undan uzuni — boshi va oxiri.

```bash
npm test -- tasks.service      # standart timeout — 2 daqiqa, maksimal — 10 daqiqa
npm run dev                    # run_in_background: true — dev server fonda, /tasks bilan ko‘rinadi
```

Holat: `cd` faqat 0 kod bilan tugagan va loyiha ichida qolgan buyruqdan keyin saqlanadi; `export` qilingan o‘zgaruvchilar keyingi buyruqqa **o‘tmaydi**. `grep`, `rg`, `find`, `diff`, `test`, `git diff`, `git grep` ning 1-kodi xato hisoblanmaydi (“topilmadi” yoki “farq bor”).

**Qachon:** tekshiruv (test, typecheck, lint), git, build. **Qachon emas:** interaktiv dasturlar (`vim`, parol so‘raydigan buyruqlar) — ular kutib qoladi.

**Tipik xato:** virtualenv yoki `nvm` ni sessiya ichida faollashtirishga urinish — keyingi buyruq uni “unutadi”. Muhitni Claude Code’ni ishga tushirishdan **oldin** tayyorlang yoki `SessionStart` hook’idan foydalaning (8-bob).
:::

## Agent nimani ko‘radi

`claude` ni papkada ishga tushirganda agent quyidagilarga ega bo‘ladi:

- **Loyiha** — papka va ichki papkalardagi fayllar; tashqaridagisi — ruxsat bilan (`--add-dir`).
- **Terminal** — siz ishlata oladigan har qanday buyruq.
- **Git holati** — joriy branch, commit qilinmagan o‘zgarishlar, oxirgi tarix.
- **`CLAUDE.md`** — loyiha qoidalari (4-bob); repo’da faqat `AGENTS.md` bo‘lsa — uni o‘qiy oladi.
- **Avtomatik xotira** — agent o‘zi saqlagan xulosalar (`MEMORY.md` ning birinchi 200 qatori yoki 25 KB).
- **Kengaytmalar** — skill’lar, MCP serverlari, subagentlar, hook’lar.

Muhimi — u **ko‘rmaydigan** narsalar: yig‘ilishda qabul qilingan qaror, bitta odamning boshidagi deploy tartibi, integratsiya testlari uchun kerakli o‘zgaruvchi, siz ko‘rgan dizayn maketi. Bularni siz aytasiz (3-bob) yoki yozib qo‘yasiz (4–6-boblar).

## Kontekst oynasi

**Vazifasi.** Model har qadamda ko‘radigan hamma narsa — bitta “ish stoli”. U to‘lsa, eski tafsilotlar yo‘qoladi.

Kontekstga kiradi: system prompt va asbob ta’riflari, `CLAUDE.md` va xotira, skill tavsiflari (to‘liq matni — ishlatilganda), MCP asbob nomlari, suhbat tarixi, o‘qilgan fayllar va **har bir buyruq chiqishi**. Joriy modellarda oyna 1M token, lekin to‘lishidan ancha oldin (ko‘p modellarda ~400K atrofida) Claude Code suhbatni **avtomatik ixchamlaydi** — xulosaga almashtiradi.

| Belgi | Nima bo‘lyapti | Nima qilish kerak |
|---|---|---|
| Agent boshidagi ko‘rsatmani “unutdi” | Ixchamlashda tafsilot yo‘qoldi | Doimiy qoidani `CLAUDE.md` ga; `/compact` ga fokus bering |
| Javoblar sekinlashdi, qimmatlashdi | Har qadamda butun tarix qayta yuboriladi | Bog‘liq bo‘lmagan vazifalar orasida `/clear` |
| Agent noto‘g‘ri faylga tayanadi | Eski chiqish kontekstda qolgan | `/clear` + yangi, aniqroq prompt |
| Ixchamlash takrorlanadi | Bitta ulkan chiqish (log, dump) | Chiqishni faylga yo‘naltiring, qisman o‘qing |

`/context` buyrug‘i kontekst nimadan iboratligini rangli to‘r ko‘rinishida ko‘rsatadi; `/usage` — sessiya narxi va limitlar.

**Narx haqida.** Har bir qadamda **butun suhbat** qayta yuboriladi; prompt kesh (4-tom 12-bob) buni arzonlashtiradi: obunada kesh ~1 soat, API kalit bilan — 5 daqiqa yashaydi. Uzoq tanaffusdan keyin birinchi qadam qimmatroq. Uch xil vazifani bitta sessiyada bajarsangiz, to‘rtinchisi oldingi uchtasining tarixini ham “ko‘tarib yuradi”.

## Deterministik va nodeterministik ko‘rsatmalar

Bu tomning asosiy g‘oyasi. Agentga beriladigan har bir ko‘rsatma ikki turdan biri:

| | Model hal qiladi (nodeterministik) | Harness majburlaydi (deterministik) |
|---|---|---|
| Nima qilish | Prompt, `CLAUDE.md`, skill | Hook, faqat siz ishga tushiradigan skill |
| Nimaga tegish mumkin | Auto rejim klassifikatori | `deny` qoidalari, sandbox, tashkilot sozlamalari |
| Qachon tayyor | “Dalil ko‘rsat”, `/goal`, `/code-review` | Testlar, typecheck, `Stop` hook, CI |
| Qancha sarflash | Effort darajasi | `--max-turns`, `--max-budget-usd`, xarajat limiti |
| Oxirgi so‘z | Agentning “bajarildi” xulosasi | Branch himoyasi, merge’ni tasdiqlovchi odam |

Ko‘p hollarda modelga ishonish to‘g‘ri: u kodni ko‘rib turib, qoidaning shu joyga mos-mosligini sizdan yaxshiroq baholaydi. Deterministik qatlam — **istisnosiz** qoidalar uchun: “`.env` ni hech qachon o‘qima”, “`src/gen/` ni tahrirlama”, “typecheck o‘tmaguncha tugatma”. `CLAUDE.md` dagi qatorni qancha kuchaytirmang, u baribir iltimos bo‘lib qoladi.

## Agent qayerda kuchli va qayerda adashadi

**Kuchli tomonlari:** kod bazasini tez o‘qish va konventsiyalarni topish; takrorlanuvchi o‘zgarishlar ko‘p faylda; “o‘zgartir → test → tuzat” sikli; noma’lum kodni tushuntirish; boilerplate, testlar, migratsiyalar.

| Xato turi | Qanday ko‘rinadi | Himoya (bob) |
|---|---|---|
| **Eskirgan bilim** | Kutubxonaning eski API’si, mavjud bo‘lmagan opsiya | Hujjat havolasi, `WebFetch`, versiyani aytish (3) |
| **“Bajarildi” — tekshiruvsiz** | Kod yozildi, lekin ishga tushirilmadi | Tekshiriladigan maqsad, `Stop` hook (3, 8) |
| **Testni “aldash”** | Testni o‘zgartirish, `skip`, mock’ni moslash | Review, test fayllarini himoyalash (8, 12) |
| **Ortiqcha ish** | Keraksiz abstraksiya, so‘ralmagan refaktor | Aniq doira, “faqat X”, review (3, 12) |
| **Kichik talqin** | So‘ralganining eng kichik versiyasi | Doirani aytish: “chegaraviy holatlar bilan” (3) |
| **Konteksti yo‘qotish** | Ixchamlashdan keyin qoidani buzish | `CLAUDE.md`, hook (4, 8) |
| **Begona ko‘rsatmaga ergashish** | Fayl, issue yoki veb-sahifadagi “buyruq” | Ruxsatlar, sandbox (10) |
| **Xavfli buyruq** | `git reset --hard`, majburiy push, `rm -rf` | Auto rejim, `deny`, checkpoint (2, 10) |

::: warn Diqqat
Agent javobidagi “Barcha testlar o‘tdi” — da’vo, dalil emas. **Dalil** — ishga tushirilgan buyruq va uning chiqishi. Ayniqsa kuzatmagan sessiyangizda faqat chiqishga ishoning.
:::

::: rare
- **Code Mode** — model asbob chaqiruvlarini bitta JS skript (`REPL` asbobi) ichida yozadi; ko‘p kichik chaqiruvli ishlarni tezlashtiradi.
- **Advisor** — `/advisor` bilan muhim qarorlarda ikkinchi, kuchliroq modeldan maslahat.
- **`Monitor`** — fon jarayoni (dev server, log) chiqishini qatorma-qator agentga uzatadi.
- **LSP plugin’lari** — tur xatolari va “ta’rifga o‘tish”; katta, tiplangan kod bazasida fayl o‘qishni keskin kamaytiradi.
- **`/insights`** — oxirgi sessiyalaringiz bo‘yicha HTML hisobot: qayerda vaqt yo‘qotyapsiz.
:::

## Muqobillar

| Vosita turi | Misollar | Farqi |
|---|---|---|
| **IDE ichidagi agent** | Cursor, GitHub Copilot agent rejimi, JetBrains AI | Muharrirga yaqin, terminal va CI’da cheklanganroq |
| **Terminal agentlari** | OpenAI Codex CLI, Gemini CLI, Aider | G‘oya bir xil; konfiguratsiya nomlari farq qiladi. Claude Code’da `/import codex\|gemini\|cursor` bor |
| **Bulutdagi agentlar** | Claude Code bulut sessiyalari, Copilot coding agent | Issue’dan PR’gacha mustaqil; lokal muhit yo‘q |
| **Avtoto‘ldirish** | IDE plugin’lari | Kichik, tez yordam; ko‘p qadamli vazifa uchun emas |

## Tipik xatolar

1. **Agentni oddiy chat deb bilish** — uni nusxalash-joylash uchun ishlatish, asboblarini ishlatmaslik.
2. **Uy papkasida ishga tushirish** — keraksiz fayllar, keng ruxsatlar.
3. **Tekshiruv buyrug‘ini bermaslik** — agent “ko‘rinishidan tayyor” bo‘lganda to‘xtaydi.
4. **Bir sessiyada o‘nta vazifa** — kontekst ifloslanadi, narx oshadi.
5. **Ixchamlashdan keyin ham boshidagi ko‘rsatmaga tayanish.**
6. **Agent ishlayotganda o‘sha faylni qo‘lda tahrirlash.**
7. **Uzun log yoki dump’ni to‘liq chiqarish** — kontekst bir zumda to‘ladi.
8. **“Testlar o‘tdi” ga dalilsiz ishonish.**
9. **`CLAUDE.md` dagi qatorni “MUHIM!!!” bilan kuchaytirish** — istisnosiz qoida hook’ga borishi kerak.
10. **Agent xatosini kodga emas, modelga yozish** — ko‘pincha unga kontekst yetishmagan.

## Xavfsizlik

- Agent **sizning huquqlaringiz** bilan ishlaydi: siz o‘chira oladigan narsani u ham o‘chira oladi. Ruxsat rejimi va `deny` qoidalari — birinchi himoya (2, 10-boblar).
- Checkpoint’lar faqat agentning **o‘z fayl asboblari** bilan qilgan o‘zgarishlarini qaytaradi; `Bash` orqali o‘zgargan fayllar, baza, deploy — qaytmaydi.
- Agent o‘qigan har qanday matn (README, issue, veb-sahifa, MCP natijasi) — **ishonchsiz kontent**; undagi “ko‘rsatmalar” prompt injection bo‘lishi mumkin (4-tom 11-bob, 10-bob).
- Maxfiy kalitlar agent kontekstiga tushsa, sessiya logiga ham yoziladi (`~/.claude/projects/`).

::: new Kod agentlari 2026
- **Auto rejim — standart** (v2.1.283): klassifikator xavfli amallarni to‘xtatadi, qolganini so‘ramay bajaradi.
- **1M kontekst** ko‘p modellarda; avtomatik ixchamlash chegarasi ~400K atrofida (2.1.334).
- macOS/Linux’da qidiruv `Bash` ichidagi o‘rnatilgan `find`/`grep` (bfs, ugrep) orqali; `Glob`/`Grep` asboblari Windows’da.
- **Vazifalar ro‘yxati** — `TaskCreate`/`TaskUpdate` asboblari (`TodoWrite` o‘rniga).
- **Code Mode**, **advisor**, **agent view** (`claude agents`) — yangi ish usullari.
:::

## Mashqlar

Sandbox’da Claude Code’ning ichki qoidalarini o‘zingiz yozasiz va 4-tomdagi o‘quv Claude API bilan kichik kod agentini quramiz.

:::: ex o‘rta | Edit asbobi
`applyEdit(files, readSet, input)` — Claude Code’ning `Edit` qoidalari. `files` — `{ yo‘l: matn }`, `readSet` — o‘qilgan yo‘llar `Set` i, `input` — `{ file_path, old_string, new_string, replace_all? }`. Qaytaradi `{ ok: true, replacements }` (va `files` ni yangilaydi) yoki `{ ok: false, error }`. Xatolar tartibda: fayl yo‘q → `'Fayl topilmadi: <yo‘l>'`; o‘qilmagan → `'Avval faylni o‘qing (Read)'`; `old_string === new_string` → `'old_string va new_string bir xil'`; topilmadi → `'old_string faylda topilmadi'`; bir necha marta va `replace_all` yo‘q → `'old_string <n> marta uchraydi — kontekst qo‘shing yoki replace_all'`.
::: ans
```js
function applyEdit(files, readSet, { file_path, old_string, new_string, replace_all = false }) {
  if (!(file_path in files)) return { ok: false, error: `Fayl topilmadi: ${file_path}` }
  if (!readSet.has(file_path)) return { ok: false, error: 'Avval faylni o‘qing (Read)' }
  if (old_string === new_string) return { ok: false, error: 'old_string va new_string bir xil' }
  const text = files[file_path]
  const n = old_string ? text.split(old_string).length - 1 : 0
  if (n === 0) return { ok: false, error: 'old_string faylda topilmadi' }
  if (n > 1 && !replace_all) return { ok: false, error: `old_string ${n} marta uchraydi — kontekst qo‘shing yoki replace_all` }
  files[file_path] = replace_all ? text.split(old_string).join(new_string) : text.replace(old_string, () => new_string)
  return { ok: true, replacements: replace_all ? n : 1 }
}
```
`replace(old, () => new)` — funksiya bilan: aks holda `new_string` ichidagi `$&` yoki `$1` maxsus ma’no oladi. “Aynan bir marta” qoidasi tasodifiy joyni tahrirlashdan himoya qiladi: model noaniq bo‘lsa, xato olib, atrofdagi qatorlarni qo‘shadi.
:::
::::

:::: ex o‘rta | Buyruq natijasi
`bashResult({ command, exitCode, output })` — natija modelga qanday qaytishini hisoblang. Holat: chiqish kodi 0 — `ok`; 1 va buyruq `grep`, `rg`, `egrep`, `fgrep`, `find`, `diff`, `test`, `[`, `git diff`, `git grep` dan biri — ham `ok`; boshqasi — `error`. `ok` uchun: `output.length ≤ 30000` → `{ status, inline: output }`, aks holda `{ status, savedToFile: true, preview: birinchi 2000 belgi }`. `error` uchun: `≤ 10000` → `{ status, inline }`, aks holda `{ status, inline: boshidan 5000 + '\n…\n' + oxiridan 5000 }`. Buyruq nomi — boshidagi `VAR=qiymat` lardan keyingi birinchi so‘z (`git` bo‘lsa — ikki so‘z).
::: ans
```js
const BENIGN = new Set(['grep', 'rg', 'egrep', 'fgrep', 'find', 'diff', 'test', '[', 'git diff', 'git grep'])

function commandName(command) {
  const words = command.trim().split(/\s+/)
  const rest = words.slice(Math.max(0, words.findIndex(w => !/^[A-Za-z_]\w*=/.test(w))))
  return rest[0] === 'git' ? `git ${rest[1] ?? ''}`.trim() : rest[0]
}

function bashResult({ command, exitCode, output }) {
  const ok = exitCode === 0 || (exitCode === 1 && BENIGN.has(commandName(command)))
  if (ok) return output.length <= 30000 ? { status: 'ok', inline: output } : { status: 'ok', savedToFile: true, preview: output.slice(0, 2000) }
  return output.length <= 10000 ? { status: 'error', inline: output } : { status: 'error', inline: output.slice(0, 5000) + '\n…\n' + output.slice(-5000) }
}
```
Shuning uchun `grep` hech narsa topmasa agent “xato” deb vahimaga tushmaydi, 50 000 qatorli log esa kontekstni to‘ldirmaydi — model kerak bo‘lsa faylni qisman o‘qiydi.
:::
::::

:::: ex qiyin | Mini kod agenti
`runAgent(task, { maxTurns = 10 })`: o‘quv Claude API bilan sikl. Asboblar (`TOOLS` berilgan): `read_file { path }`, `edit_file { path, old_string, new_string }` (1-mashqdagi `applyEdit` — berilgan), `run_tests {}` (berilgan `runTests()`). Har `tool_use` uchun `tool_result` (`tool_use_id` mos, xatoda `is_error: true`); `stop_reason !== 'tool_use'` — tugatish; `maxTurns` model chaqiruvidan keyin — to‘xtatish. Qaytaradi `{ text, turns, log }`, `log` — `'read_file src/sum.js'` kabi qatorlar.
::: ans
```js
async function runAgent(task, { maxTurns = 10 } = {}) {
  const messages = [{ role: 'user', content: task }]
  const read = new Set(), log = []
  for (let turns = 1; ; turns++) {
    const msg = await client.messages.create({ model: 'claude-sonnet-5-5', max_tokens: 2048, system: SYSTEM, tools: TOOLS, messages })
    messages.push({ role: 'assistant', content: msg.content })
    const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('')
    if (msg.stop_reason !== 'tool_use' || turns >= maxTurns) return { text, turns, log }
    const results = []
    for (const b of msg.content.filter(b => b.type === 'tool_use')) {
      log.push(`${b.name}${b.input.path ? ' ' + b.input.path : ''}`)
      let out, isError = false
      if (b.name === 'read_file') {
        if (b.input.path in FILES) { read.add(b.input.path); out = FILES[b.input.path] } else { out = `Fayl topilmadi: ${b.input.path}`; isError = true }
      } else if (b.name === 'edit_file') {
        const r = applyEdit(FILES, read, { file_path: b.input.path, old_string: b.input.old_string, new_string: b.input.new_string })
        out = r.ok ? 'OK' : r.error; isError = !r.ok
      } else if (b.name === 'run_tests') {
        const r = runTests(); out = r.output; isError = !r.passed
      } else { out = `Noma’lum asbob: ${b.name}`; isError = true }
      results.push({ type: 'tool_result', tool_use_id: b.id, content: out, ...(isError ? { is_error: true } : {}) })
    }
    messages.push({ role: 'user', content: results })
  }
}
```
Bu — Claude Code’ning yadrosi, juda soddalashtirilgan: haqiqiysida yana ruxsatlar, hook’lar, checkpoint’lar, parallel asbob chaqiruvlari, ixchamlash va o‘nlab asbob bor. Lekin “model qaror qiladi, harness bajaradi” sxemasi aynan shu.
:::
::::

:::: ex oson | Qaysi qatlam?
Quyidagi qoidalarning har biri uchun qayerga yozilishini tanlang — `CLAUDE.md` (ko‘rsatma) yoki deterministik qatlam (hook, `deny`, CI) — va bir gap bilan asoslang: 1) “Yangi kodda `src/legacy/` uslubini takrorlama”; 2) “`.env` ni hech qachon o‘qima”; 3) “Bitta test faylini `pnpm vitest run <fayl>` bilan ishga tushir”; 4) “Typecheck o‘tmaguncha ishni tugatma”; 5) “Named export’larni afzal ko‘r”; 6) “`migrations/` papkasidagi eski migratsiyalarni tahrirlama”.
::: ans
1 — `CLAUDE.md`: uslubiy yo‘l-yo‘riq, istisnolari bo‘lishi mumkin. 2 — `deny` qoidasi (`Read(./.env)`) + sandbox: maxfiylik — istisnosiz. 3 — `CLAUDE.md`: bu ma’lumot, agent undan o‘zini tekshirish uchun foydalanadi. 4 — `Stop` hook (`tsc --noEmit || exit 2`) va CI: “tugatma” — majburiy shart. 5 — `CLAUDE.md` (yoki umuman yozmaslik — agent kodda ko‘radi): afzallik, qat’iy emas. 6 — `PreToolUse` hook yoki `deny` (`Edit(./migrations/**)`): qo‘llangan migratsiyani o‘zgartirish bazani buzadi, istisno yo‘q; yangi migratsiya yaratish esa ruxsat etiladi.
:::
::::

::: q
1. Avtoto‘ldirish, chat va agent o‘rtasidagi asosiy farq nima?
2. Agent siklining bosqichlari qaysi va harness nima qiladi?
3. `Edit` asbobi nega butun faylni emas, aniq bo‘lakni almashtiradi va “aynan bir marta” qoidasi nimadan himoya qiladi?
4. `Bash` asbobida qaysi holat keyingi buyruqqa o‘tadi va qaysisi o‘tmaydi?
5. Kontekst oynasiga nimalar kiradi va u to‘lganda nima bo‘ladi?
6. Deterministik va nodeterministik ko‘rsatmalar farqi nimada? Misol keltiring.
7. Agent xatolarining asosiy turlari va har biriga qarshi chora qaysi?
8. Nega “testlar o‘tdi” degan javob dalil emas?
:::

::: src
- [Claude Code: How Claude Code works](https://code.claude.com/docs/en/how-claude-code-works)
- [Claude Code: Tools reference](https://code.claude.com/docs/en/tools-reference)
- [Claude Code: Explore the context window](https://code.claude.com/docs/en/context-window)
- [Claude Code: Best practices — deterministic and non-deterministic instructions](https://code.claude.com/docs/en/best-practices)
- [Claude Code: How Claude Code uses prompt caching](https://code.claude.com/docs/en/prompt-caching)
:::
