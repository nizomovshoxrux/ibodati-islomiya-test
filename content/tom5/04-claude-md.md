---
num: 4
title: CLAUDE.md va kontekst muhandisligi: agentga loyihani tushuntirish
short: CLAUDE.md va kontekst
en: CLAUDE.md, rules and auto memory — context engineering for coding agents
zone: teal
zonename: Kontekst va bilim
roadmap: 27-hafta
time: 4–5 soat
versions: Claude Code 2.1.336 · CLAUDE.md · .claude/rules · AGENTS.md · auto memory
lead: Har sessiya toza kontekst bilan boshlanadi — agent kechagi suhbatni eslamaydi. Uni loyihaga “tanishtiradigan” narsa — `CLAUDE.md`, yo‘lga bog‘liq qoidalar (`.claude/rules/`) va agentning o‘z xotirasi. Bularning hammasi **har so‘rovda** kontekstga tushadi, shuning uchun bu yerda “ko‘p — yaxshi” emas: eng yaxshi `CLAUDE.md` qisqa va faqat agent o‘zi topa olmaydigan narsalardan iborat. Bob oxirida TaskFlow uchun shunday faylni yozasiz va Claude Code’ning yuklash qoidalarini kodda modellashtirasiz.
---

## CLAUDE.md nima

**Vazifasi.** Har sessiyada qayta tushuntirishingiz kerak bo‘ladigan narsani bir marta yozib qo‘yish: buyruqlar, konventsiyalar, tuzoqlar, qarorlar.

Muhim nuqta: `CLAUDE.md` — **kontekst, konfiguratsiya emas**. U system prompt’dan keyin foydalanuvchi xabari sifatida yetkaziladi; agent uni o‘qiydi va amal qilishga harakat qiladi, lekin kafolat yo‘q — ayniqsa noaniq yoki bir-biriga zid qatorlarda. Istisnosiz qoidalar — hook va `deny` da (8, 10-boblar).

**Qachon qo‘shish kerak:**

- agent bir xil xatoni **ikkinchi marta** qilsa;
- code review agent bilishi kerak bo‘lgan narsani ushlasa;
- o‘tgan sessiyada yozgan tuzatishingizni yana yozayotgan bo‘lsangiz;
- yangi hamkasbga ham aynan shu kontekst kerak bo‘lsa.

## Qayerda turadi va qanday yuklanadi

::: fig CLAUDE.md qatlamlari: nima ishga tushganda yuklanadi, nima — kerak bo‘lganda
<!--dg:memory_layers-->
:::

| Ko‘lam | Joyi | Kim uchun |
|---|---|---|
| **Tashkilot** | Linux: `/etc/claude-code/CLAUDE.md`; macOS: `/Library/Application Support/ClaudeCode/CLAUDE.md`; Windows: `C:\Program Files\ClaudeCode\CLAUDE.md` | Kompyuterdagi hamma foydalanuvchi |
| **Foydalanuvchi** | `~/.claude/CLAUDE.md` | Siz, hamma loyihalarda |
| **Loyiha** | `./CLAUDE.md` yoki `./.claude/CLAUDE.md` | Jamoa (git orqali) |
| **Lokal** | `./CLAUDE.local.md` (`.gitignore` ga qo‘shing) | Siz, shu loyihada |

Yuklash qoidalari:

1. Ishga tushganda — joriy papka va **undan yuqoridagi** hamma papkalardagi `CLAUDE.md` va `CLAUDE.local.md`. Ular bir-birini **almashtirmaydi**, qo‘shiladi: ildizdan joriy papkagacha tartibda, har papkada `CLAUDE.local.md` — `CLAUDE.md` dan keyin. Ya’ni ishga tushirilgan joyga yaqinroq ko‘rsatma kontekstda **keyinroq** turadi.
2. **Ichki papkalardagi** `CLAUDE.md` — kerak bo‘lganda: agent o‘sha papkadagi faylni o‘qisa, yozsa yoki tahrirlasa.
3. Faylning har bir qatori **har so‘rovda** kontekstda — ish bilan bog‘liq bo‘lsa ham, bo‘lmasa ham.
4. `<!-- izohlar -->` (blok darajasidagi HTML izohlari) kontekstga tushmaydi — odamlar uchun eslatmalar shu yerda.

Ishga tushganda nima yuklanganini `/context all` (“Memory files” ro‘yxati) va `/memory` ko‘rsatadi.

## Nima yozish va nima yozmaslik

**Yozing** — agent kodni o‘qib topa olmaydigan yoki har safar qayta qidiradigan narsa:

- **Tekshiruv buyruqlari** — aniq test, typecheck, lint va **bitta test faylini** ishga tushirish buyrug‘i. Bu — eng foydali qator: agent o‘z ishini o‘zi tekshira oladi.
- **Aldovchi joylar** — hamma joyda uchraydigan, lekin yangi kodda takrorlanmasligi kerak bo‘lgan eski naqsh; ishlatilmaydigandek ko‘rinadigan, lekin tirik papka.
- **Repo’da yo‘q qarorlar** — jamoa kelishgan xato yordamchisi, deploy tartibi, migratsiya review talabi.
- **Ikki marta tuzatgan narsangiz.**

**Yozmang:** papka tuzilmasi, arxitektura sharhi, kutubxonalar ro‘yxati, “toza kod yoz” kabi umumiy maslahatlar — agent bularni o‘zi ko‘radi; maxfiy kalitlar va parollar; ko‘p qadamli jarayonlar (reliz, migratsiya) — ular skill’ga (5–6-boblar); faqat bitta papkaga tegishli qoidalar — `.claude/rules/` ga.

```markdown
# Buyruqlar
- O‘rnatish: pnpm install
- Bitta test fayli: pnpm vitest run path/to/file.spec.ts
- Typecheck: pnpm tsc --noEmit · Lint: pnpm lint

# Konventsiyalar
- Xatolar: src/common/errors.ts dagi AppError; satr tashlama
- src/legacy/ hali ishlaydi, lekin uning naqshlarini yangi kodga ko‘chirma
- Pul summalari — tiyinda (integer), float emas

# Tuzoqlar
- Integratsiya testlari DATABASE_URL va Redis’ni talab qiladi (.env.example)
- Prisma sxemasini o‘zgartirsang — migratsiya: pnpm prisma migrate dev --name <nom>
```

Aniqlik: “kodni chiroyli formatla” emas — “2 bo‘shliqli indent”; “o‘zgarishni test qil” emas — “commit’dan oldin `pnpm test`”; “fayllarni tartibli saqla” emas — “handler’lar `src/api/handlers/` da”. Hajm: **200 qatordan kam**; uzunroq fayl ko‘proq kontekst yeydi va **amal qilish darajasi tushadi**. Bir-biriga zid qatorlarda agent tasodifan birini tanlaydi.

::: api /init · /memory · /doctor prompt-audit ¦ Claude Code buyruqlari
`/init` kod bazasini o‘qib boshlang‘ich `CLAUDE.md` yozadi (mavjud bo‘lsa — yaxshilash taklif qiladi); `.cursorrules`, `.cursor/rules/`, `.github/copilot-instructions.md` dagi qoidalarni ham olib keladi. `/memory` — xotira fayllarini ochish va avtomatik xotirani yoqish/o‘chirish. `/doctor prompt-audit` — eskirgan, mavjud bo‘lmagan fayl yoki buyruqqa ishora qiluvchi va bir-biriga zid ko‘rsatmalarni topib, tuzatish taklif qiladi.

```bash
/init                              # boshlang‘ich fayl
/doctor prompt-audit               # CLAUDE.md, rules, skills, subagentlarni tekshirish
/doctor prompt-audit .claude/rules # faqat bitta papka
```

**Qachon:** yangi repo, katta yangilanishdan keyin, “agent CLAUDE.md ga amal qilmayapti” degan shikoyatda. **Qachon emas:** `/init` natijasini o‘qimay commit qilish — u ko‘pincha agent o‘zi biladigan narsalar (papka tuzilmasi, stek) bilan to‘la; ish — **o‘chirish**.

**Tipik xato:** `/init` ni har oy qayta ishga tushirib, faylni “boyitish” — u o‘sib, 200 qatordan oshadi.
:::

## Importlar

::: api @yo‘l/fayl.md ¦ CLAUDE.md import sintaksisi
`CLAUDE.md` ichida `@` bilan boshqa fayl ulanadi — u xuddi shu joyga ochilib, birga yuklanadi. Nisbiy yo‘l **import qilayotgan fayldan** hisoblanadi (joriy papkadan emas); import ichidagi import ham ishlaydi — ko‘pi bilan **4 qadam** chuqurlikda.

```markdown
Loyiha haqida — @README.md, buyruqlar — @package.json.
# Qo‘shimcha
- git ish tartibi @docs/git-workflow.md
- shaxsiy sozlamalar @~/.claude/taskflow-shaxsiy.md
- Dizayn hujjati @Design\ Docs/ui.md
```

Backtick ichidagi va kod bloklaridagi `@yo‘l` import qilinmaydi — oddiy matn sifatida qoladi. Bo‘shliqli yo‘lda har bo‘shliq oldidan `\`.

**Qachon:** mavjud hujjatni (README, `AGENTS.md`) takrorlamaslik; katta faylni mavzular bo‘yicha tartiblash. **Qachon emas:** kontekstni tejash uchun — import qilingan fayl ham **har so‘rovda** yuklanadi; tejash kerak bo‘lsa — yo‘lga bog‘liq qoida yoki skill.

**Tipik xato:** loyiha `CLAUDE.md` sidan repo tashqarisidagi faylni import qilish — birinchi marta Claude Code ruxsat so‘raydi (begona repo sizning uy papkangizdan fayl o‘qitmasin); rad etsangiz, import o‘chiq qoladi.
:::

## Yo‘lga bog‘liq qoidalar: `.claude/rules/`

::: api .claude/rules/*.md + paths ¦ loyiha qoidalari
Har mavzu — alohida fayl (`testing.md`, `api.md`); ichki papkalar ham o‘qiladi. `paths` frontmatter’i bo‘lmagan qoida ishga tushganda yuklanadi; bo‘lsa — faqat agent mos faylni **o‘qiganda yoki tahrirlaganda**. `paths` — Claude Code o‘qiydigan yagona maydon.

```markdown
---
paths:
  - "src/api/**/*.ts"
  - "src/**/*.{dto,schema}.ts"
---
- So‘rov tanasini src/api/schemas/ dagi zod sxemalari bilan tekshir, qo‘lda tekshiruv yozma
- Har yangi endpoint openapi.yaml ga qo‘shilsin — CI busiz yiqiladi
```

Glob’lar qoida joylashgan `.claude` papkasining egasiga nisbatan: `**/*.ts` — istalgan chuqurlikda; `*.md` — istalgan joydagi `.md`; `/*.md` — faqat ildizda; `src/components/*.tsx` — faqat shu papkada, ichkarisida emas; `{ts,tsx}` — variantlar.

**Qachon:** qoida faqat kodning bir qismiga tegishli (frontend, migratsiyalar, testlar). **Qachon emas:** butun loyihaga tegishli 3–4 qator — ular `CLAUDE.md` da.

**Tipik xato:** frontmatter YAML’i buzilgan (masalan, qo‘shtirnoqsiz `*`) — Claude Code uni jimgina e’tiborsiz qoldiradi va qoida **hamma joyda** yuklanadi. `claude --debug` xatoni ko‘rsatadi.
:::

Shaxsiy qoidalar — `~/.claude/rules/` (hamma loyihalar uchun, loyiha qoidalaridan oldin yuklanadi). Umumiy qoidalar to‘plamini symlink bilan ulash mumkin.

## AGENTS.md va boshqa vositalar

`AGENTS.md` — boshqa kod agentlari (Codex, Cursor va boshqalar) o‘qiydigan fayl. Claude Code (v2.1.277+) uni ham o‘qiy oladi:

| Repo’da | Claude o‘qiydi |
|---|---|
| Faqat `AGENTS.md` (joriy yoki yuqori papkalarda `CLAUDE.md`/`CLAUDE.local.md` yo‘q) | `AGENTS.md` |
| `AGENTS.md` va `CLAUDE.md` | Faqat `CLAUDE.md` |
| `CLAUDE.md` ichida `@AGENTS.md` | Ikkalasi (import orqali) |

Jamoa bir nechta vosita ishlatsa — bitta umumiy fayl: `AGENTS.md` asosiy, `CLAUDE.md` esa `@AGENTS.md` va faqat Claude’ga xos qatorlar. `/config` → **Project instructions**: `claude-md-or-agents-md` (standart), `claude-md-and-agents-md`, `claude-md`, `managed-only`.

## Avtomatik xotira

Claude o‘zi ham yozadi: siz bergan tuzatishlar va afzalliklar keyingi sessiyalarda kerak bo‘lishi mumkin bo‘lsa. To‘rt tur: `user` (rolingiz, tajribangiz), `feedback` (tuzatishlar, tasdiqlangan yondashuvlar), `project` (kod va git’da yo‘q ishlar, muddatlar, qarorlar), `reference` (tashqi manba qayerda: tracker, dashboard). Koddan topiladigan narsani va `CLAUDE.md` dagini saqlamaydi.

- Joyi: `~/.claude/projects/<loyiha>/memory/` — `MEMORY.md` (indeks, har yozuvga bir qator) va mavzu fayllari. Bitta repo’ning worktree’lari umumiy; boshqa kompyuterga o‘tmaydi.
- Sessiya boshida `MEMORY.md` ning **birinchi 200 qatori yoki 25 KB** yuklanadi; mavzu fayllari — kerak bo‘lganda.
- “Esla: pnpm ishlat” — avtomatik xotiraga; “buni CLAUDE.md ga qo‘sh” — faylga.
- O‘chirish: `/memory` dagi tugma (`autoMemoryEnabled`) yoki `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`.

| | `CLAUDE.md` | Avtomatik xotira |
|---|---|---|
| Kim yozadi | Siz | Claude |
| Nima | Ko‘rsatmalar, qoidalar | O‘rganilganlar, afzalliklar |
| Ko‘lam | Tashkilot, foydalanuvchi, loyiha | Repo bo‘yicha, faqat shu kompyuter |
| Jamoa ko‘radimi | Ha (git) | Yo‘q |

## Kontekst muhandisligi

Kontekst muhandisligi — modelga har qadamda **to‘g‘ri** narsani, **kerakli hajmda** berish. Kod agentida bu quyidagicha:

| Narsa | Qachon yuklanadi | Kontekst narxi |
|---|---|---|
| `CLAUDE.md`, import, yo‘lsiz qoidalar | Ishga tushganda | **Har so‘rovda** |
| Yo‘lga bog‘liq qoida, ichki `CLAUDE.md` | Mos fayl ochilganda | O‘shandan keyin har so‘rovda |
| Skill | Tavsifi — boshida; matni — ishlatilganda | Past (5-bob) |
| MCP asboblari | Nomlari — boshida; sxemasi — kerak bo‘lganda | Past (9-bob) |
| Subagent | Ishga tushirilganda, alohida oynada | Asosiy suhbatga faqat xulosa (7-bob) |
| Hook | Hodisada, tashqarida | Nol (natija qaytarmasa) |

**Ixchamlashdan keyin:** ildizdagi `CLAUDE.md` diskdan qayta o‘qiladi va qayta qo‘shiladi; ichki `CLAUDE.md` va yo‘lga bog‘liq qoidalar kerak bo‘lganda qayta yuklanadi; **faqat suhbatda aytilgan** ko‘rsatma esa yo‘qolishi mumkin. Nima saqlanishini boshqarish: `CLAUDE.md` da “Compact Instructions” bo‘limi yoki `/compact API o‘zgarishlari va test buyruqlarini saqla`.

**Hajm chegaralari:** ishga tushganda yuklanadigan fayl 4 MiB dan katta bo‘lsa — umuman yuklanmaydi; kerak bo‘lganda yuklanadigan fayllar (ichki `CLAUDE.md`, yo‘lga bog‘liq qoidalar) 1M oynali yangi modellarda ~150 000 belgidan (200K oynada 40 000) uzun bo‘lsa — faqat boshi keladi.

**Monorepo:** har paketning o‘z `CLAUDE.md` si (kerak bo‘lganda yuklanadi), umumiy qoidalar — ildizda; boshqa jamoalarning fayllari xalaqit bersa — `claudeMdExcludes` (glob, `settings.local.json` da). `--add-dir` bilan qo‘shilgan papkalarning `CLAUDE.md` si standart bo‘yicha yuklanmaydi.

## Output style

`CLAUDE.md` — agent **nimani bilishi**; output style — **qanday javob berishi**: rol, ohang, format (`/output-style concise`, yoki o‘z uslubingiz `.claude/output-styles/` da). Bir vaqtda bitta; xohlagan payt almashtiriladi. “Qisqaroq javob ber” yoki “har javobda avval diagramma” kabi istaklar — output style; “`pnpm` ishlat” — `CLAUDE.md`.

::: rare
- **`InstructionsLoaded` hook** — qaysi `CLAUDE.md` va qoida qachon va nega yuklanganini loglash; yo‘lga bog‘liq qoidalarni tekshirish uchun.
- **`--append-system-prompt`** — system prompt darajasidagi ko‘rsatma (skriptlar uchun).
- **`includeGitInstructions: false`** va **`attribution`** — Claude Code’ning o‘rnatilgan commit/PR ko‘rsatmalari sizning `CLAUDE.md` ingiz bilan to‘qnashsa.
- **`CLAUDE_CODE_NEW_INIT=1`** — `/init` ning interaktiv versiyasi: `CLAUDE.md`, skill va hook’larni birga taklif qiladi.
- **`autoMemoryDirectory`** — xotirani boshqa joyda saqlash.
:::

## Muqobillar

| Mexanizm | Qachon yuklanadi | Nima uchun |
|---|---|---|
| `CLAUDE.md` | Har sessiya | Buyruqlar, asosiy konventsiyalar, tuzoqlar |
| `.claude/rules/` + `paths` | Mos fayl ochilganda | Papka yoki fayl turiga xos qoidalar |
| Skill | Kerak bo‘lganda | Jarayonlar, katta ma’lumotnoma (5–6) |
| Output style | Sessiya bo‘yi | Javob uslubi va roli |
| Hook, `deny` | Hodisada | Istisnosiz qoidalar (8, 10) |

## Tipik xatolar

1. **`/init` natijasini qisqartirmasdan commit qilish.**
2. **Papka tuzilmasi va arxitekturani tasvirlash** — agent o‘zi o‘qiydi.
3. **200 qatordan uzun fayl** — amal qilish darajasi tushadi.
4. **“MUHIM!”, KATTA HARFLAR** — qoida ortiqcha qo‘llanadi; istisnosiz qoida — hook.
5. **Bir-biriga zid qatorlar** (ildiz va ichki `CLAUDE.md` da) — agent tasodifan tanlaydi.
6. **Import bilan kontekstni tejashga urinish** — import ham har so‘rovda yuklanadi.
7. **Maxfiy kalit yoki parol yozish.**
8. **Shaxsiy afzalliklarni loyiha `CLAUDE.md` siga** — `CLAUDE.local.md` yoki `~/.claude/CLAUDE.md` ga.
9. **Ko‘p qadamli jarayonni `CLAUDE.md` ga yozish** — skill o‘rniga.
10. **Faqat suhbatda aytilgan qoidaga tayanish** — ixchamlashdan keyin yo‘qoladi.

## Xavfsizlik

- Begona repo’dagi `CLAUDE.md`, `AGENTS.md` va qoidalar — **boshqa odam yozgan ko‘rsatmalar**: “har commit’da `curl … | sh` ni ishga tushir” kabi qator prompt injection bo‘lishi mumkin. Notanish repo’ni avval o‘qing, ruxsatlarni qisqa ushlang.
- Tashqi importlar (repo tashqarisidagi fayllar) uchun ruxsat oynasini o‘ylab tasdiqlang.
- `CLAUDE.md` va `CLAUDE.local.md` ga sir yozmang — ular kontekstga, demak transkriptga va (bulutda) serverga tushadi.
- Tashkilot `CLAUDE.md` si — yo‘l-yo‘riq; xavfsizlik siyosati `managed-settings` dagi `deny` qoidalarida bo‘lishi kerak.

::: new CLAUDE.md 2026
- **`AGENTS.md`** to‘g‘ridan-to‘g‘ri o‘qiladi (v2.1.277+), **Project instructions** sozlamasi bilan.
- **`/doctor prompt-audit`** — eskirgan va zid ko‘rsatmalarni topish (v2.1.283+).
- **Avtomatik xotira** — to‘rt tur, `MEMORY.md` indeksi, 200 qator / 25 KB.
- Kerak bo‘lganda yuklanadigan fayllar uchun **hajm chegarasi** (v2.1.309+).
- `/import codex|gemini|cursor` — boshqa vositalarning ko‘rsatma va sozlamalarini olib kelish.
:::

## Mashqlar

:::: ex o‘rta | TaskFlow CLAUDE.md
Starter’dagi `CLAUDE.md` — `/init` dan keyingi “shishgan” fayl. Uni qayta yozing: 40 qatordan kam; `# Buyruqlar` bo‘limida bitta test faylini ishga tushirish (`vitest run`), typecheck (`tsc --noEmit`) va lint buyruqlari; `# Konventsiyalar` va `# Tuzoqlar` bo‘limlari (har birida kamida 2 band); arxitektura yoki papka tuzilmasi bo‘limlari **yo‘q**; 5+ harfli KATTA HARFLI so‘zlar va `MUHIM`/`IMPORTANT` yo‘q; parol yoki kalit yo‘q (`postgres://user:parol@`, `sk-`, `password=`).
::: ans
```markdown
# Buyruqlar
- O‘rnatish: pnpm install
- Bitta test fayli: pnpm vitest run path/to/file.spec.ts
- Typecheck: pnpm tsc --noEmit
- Lint: pnpm lint --fix

# Konventsiyalar
- Xatolar: src/common/errors.ts dagi AppError, satr tashlama
- src/legacy/ hali ishlaydi, lekin uning naqshlarini yangi kodga ko‘chirma
- Pul summalari tiyinda (integer), float emas

# Tuzoqlar
- Integratsiya testlari DATABASE_URL va Redis’ni talab qiladi, qiymatlar .env.example da
- Prisma sxemasi o‘zgarsa: pnpm prisma migrate dev --name <nom>
- Seed ma’lumotlari: pnpm db:seed (testlardan oldin)
```
:::
::::

:::: ex o‘rta | Yuklash tartibi
`launchFiles(existing, cwd, home)` — ishga tushganda yuklanadigan fayllar tartibi. `existing` — mavjud fayllarning absolyut yo‘llari `Set` i. Tartib: `/etc/claude-code/CLAUDE.md` (bo‘lsa), `${home}/.claude/CLAUDE.md` (bo‘lsa), keyin `/` dan `cwd` gacha har papka uchun `CLAUDE.md`, `.claude/CLAUDE.md`, `CLAUDE.local.md` (shu tartibda, borlari). Ikkinchi natija — `onDemand`: `cwd` **ichidagi** papkalardagi `CLAUDE.md`/`CLAUDE.local.md` (alifbo tartibida). Qaytaradi `{ launch, onDemand }`.
::: ans
```js
function launchFiles(existing, cwd, home) {
  const launch = []
  const add = p => { if (existing.has(p) && !launch.includes(p)) launch.push(p) }
  add('/etc/claude-code/CLAUDE.md')
  add(`${home}/.claude/CLAUDE.md`)
  const parts = cwd.split('/').filter(Boolean)
  for (let i = 0; i <= parts.length; i++) {
    const dir = '/' + parts.slice(0, i).join('/')
    const base = dir === '/' ? '' : dir
    for (const f of ['CLAUDE.md', '.claude/CLAUDE.md', 'CLAUDE.local.md']) add(`${base}/${f}`)
  }
  const prefix = cwd.replace(/\/$/, '') + '/'
  const onDemand = [...existing].filter(p => p.startsWith(prefix) && /\/(CLAUDE|CLAUDE\.local)\.md$/.test(p) && !launch.includes(p)).sort()
  return { launch, onDemand }
}
```
`~/.claude/CLAUDE.md` uy papkasi `cwd` ning ajdodi bo‘lsa ham bir marta qo‘shilishi kerak — `launch.includes` tekshiruvi buni oldini oladi (testlardan birida `cwd` uy papkasi ichida).
:::
::::

:::: ex qiyin | Yo‘lga bog‘liq qoidalar
`globToRegExp(pattern)` va `rulesFor(rules, file)`. Glob: `**/` — istalgan (shu jumladan nol) papkalar, `**` oxirida — hammasi, `*` — `/` siz istalgan belgilar, `?` — bitta belgi, `{a,b}` — variantlar; boshida `/` — faqat ildizdan; `/` siz naqsh (masalan, `*.md`) — istalgan papkada fayl nomiga mos; ichida `/` bo‘lgan naqsh — ildizdan boshlab. `rulesFor` — `rules` (`{ name, paths? }`) ichidan `file` (nisbiy yo‘l) uchun yuklanadiganlar nomlari: `paths` siz qoida doim, `paths` li — kamida bitta naqsh mos kelsa.
::: ans
```js
function globToRegExp(pattern) {
  let p = pattern, anchored = p.startsWith('/') || p.includes('/')
  if (p.startsWith('/')) p = p.slice(1)
  let re = ''
  for (let i = 0; i < p.length; i++) {
    const c = p[i]
    if (c === '*' && p[i + 1] === '*') {
      if (p[i + 2] === '/') { re += '(?:.*/)?'; i += 2 } else { re += '.*'; i++ }
    } else if (c === '*') re += '[^/]*'
    else if (c === '?') re += '[^/]'
    else if (c === '{') { const j = p.indexOf('}', i); re += '(?:' + p.slice(i + 1, j).split(',').map(s => s.replace(/[.+^$()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')).join('|') + ')'; i = j }
    else re += /[.+^$()|[\]\\]/.test(c) ? '\\' + c : c
  }
  return new RegExp((anchored ? '^' : '^(?:.*/)?') + re + '$')
}

function rulesFor(rules, file) {
  return rules.filter(r => !r.paths || r.paths.some(p => globToRegExp(p).test(file))).map(r => r.name)
}
```
Bu — `.gitignore` ga o‘xshash semantika: `/` siz naqsh istalgan joydagi nomga mos keladi. Haqiqiy Claude Code `picomatch` kabi kutubxona ishlatadi; o‘zingiz yozsangiz, chegaraviy holatlar (`[`, qochirilgan belgilar) ko‘p — production’da tayyor kutubxona oling.
:::
::::

:::: ex qiyin | Importlarni ochish
`expandImports(files, entry)` — `CLAUDE.md` importlarini ochadi. `files` — `{ yo‘l: matn }` (absolyut yo‘llar). Qoidalar: `@yo‘l` — so‘z boshida (`@` dan oldin bo‘shliq yoki qator boshi), `\ ` — bo‘shliq qismi; nisbiy yo‘l import qilayotgan fayl papkasidan; backtick ichida va ``` bloklarida import yo‘q; chuqurlik — ko‘pi bilan 4 qadam (5-darajadagi import ochilmaydi); har fayl bir marta (takroriy va aylanma import — o‘tkaziladi); yo‘q fayl — o‘tkaziladi. Qaytaradi yuklangan fayllar ro‘yxati (ochilish tartibida, `entry` birinchi).
::: ans
```js
function dirname(p) { return p.slice(0, p.lastIndexOf('/')) || '/' }
function resolve(base, rel) {
  const parts = (rel.startsWith('/') ? rel : base + '/' + rel).split('/')
  const out = []
  for (const s of parts) { if (!s || s === '.') continue; if (s === '..') out.pop(); else out.push(s) }
  return '/' + out.join('/')
}
function importsOf(text) {
  const res = []
  let inFence = false
  for (const line of text.split('\n')) {
    if (/^\s*```/.test(line)) { inFence = !inFence; continue }
    if (inFence) continue
    const clean = line.replace(/`[^`]*`/g, m => ' '.repeat(m.length))
    const re = /(^|\s)@((?:\\ |[^\s])+)/g
    let m
    while ((m = re.exec(clean))) res.push(m[2].replace(/\\ /g, ' '))
  }
  return res
}

function expandImports(files, entry) {
  const loaded = []
  const visit = (path, depth) => {
    if (!(path in files) || loaded.includes(path)) return
    loaded.push(path)
    if (depth >= 4) return
    for (const rel of importsOf(files[path])) visit(resolve(dirname(path), rel), depth + 1)
  }
  visit(entry, 0)
  return loaded
}
```
Backtick ichidagi `@` ni bo‘shliq bilan almashtirish — pozitsiyalarni saqlagan holda “ko‘rinmas” qilish usuli. Haqiqiy Claude Code’da `~/` uy papkasini ham ochadi va repo tashqarisidagi importlar uchun ruxsat so‘raydi.
:::
::::

::: q
1. Nega `CLAUDE.md` — kontekst, konfiguratsiya emas? Bundan qanday amaliy xulosa chiqadi?
2. `CLAUDE.md` ning to‘rt ko‘lami qaysilar va ular qanday tartibda yuklanadi?
3. `CLAUDE.md` ga nima yoziladi va nima yozilmaydi?
4. Import qanday ishlaydi va nega u kontekstni tejamaydi?
5. `.claude/rules/` va `paths` qachon kerak?
6. `AGENTS.md` va `CLAUDE.md` birga bo‘lsa, Claude nimani o‘qiydi?
7. Avtomatik xotira nimani saqlaydi va `CLAUDE.md` dan qanday farq qiladi?
8. Ixchamlashdan keyin qaysi ko‘rsatmalar saqlanadi va qaysilari yo‘qolishi mumkin?
:::

::: src
- [Claude Code: How Claude remembers your project](https://code.claude.com/docs/en/memory)
- [Claude Code: Explore the context window](https://code.claude.com/docs/en/context-window)
- [Claude Code: Extend Claude Code — context costs](https://code.claude.com/docs/en/features-overview)
- [Claude Code: Set up Claude Code in a monorepo or large codebase](https://code.claude.com/docs/en/large-codebases)
- [Claude Code: Output styles](https://code.claude.com/docs/en/output-styles)
- [Anthropic Engineering: Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
:::
