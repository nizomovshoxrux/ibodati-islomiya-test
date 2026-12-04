---
num: 14
title: Yangiliklar: Claude Code 2025–2026 — xronologiya va migratsiya
short: Yangiliklar
en: What changed in Claude Code 2025–2026 — timeline, migrations, staying current
zone: navy
zonename: Ma’lumotnoma
roadmap: doimiy · har oy
time: 2–3 soat
versions: Claude Code 2.1.336 · claude-code-action@v1 · Agent SDK · Agent Skills standarti
lead: Claude Code 2025-yil fevralida terminal uchun “tadqiqot preview” sifatida chiqdi; 2026-yil dekabriga kelib u terminal, IDE, desktop, bulut, Slack va CI’da ishlaydigan, plugin va skill ekotizimiga ega platformaga aylandi. Har hafta yangi versiya chiqadi, standart qiymatlar o‘zgaradi, eski maslahatlar eskiradi. Bu bob — asosiy voqealar xronologiyasi, eski konfiguratsiya va odatlarni yangilash ro‘yxati va yangiliklarni muntazam kuzatish tartibi. Holat — **2026-yil 4-dekabr**, versiya 2.1.336.
---

## Xronologiya

::: fig 2025-fevral — 2026-dekabr: Claude Code’dagi asosiy voqealar
<!--dg:cc_timeline-->
:::

## 2025: terminaldan platformagacha

| Oy | Voqea | Nimani o‘zgartirdi |
|---|---|---|
| Fevral | **Research preview** (Claude 3.7 Sonnet bilan) | Terminalda ishlaydigan agent: fayl o‘qish, tahrir, buyruq |
| May | **Umumiy foydalanish (GA)**, Claude 4 (Opus 4, Sonnet 4) | IDE integratsiyalari, GitHub Actions, SDK |
| Iyun | **Hook’lar**; masofaviy MCP (URL va OAuth) | Deterministik qoidalar (8-bob); tashqi serverlar (9-bob) |
| Iyul | **Subagentlar** (`/agents`) | Alohida kontekst va mustaqil reviewer (7-bob) |
| Sentyabr | Sonnet 4.5, **Claude Code 2.0**: checkpoint’lar, VS Code kengaytmasi; Claude Code SDK → **Claude Agent SDK** | Orqaga qaytish (2-bob); SDK alohida mahsulot (13-bob) |
| Oktyabr | **Plugin’lar va marketplace’lar**; **Agent Skills**; bulutdagi Claude Code; **sandbox** | Tarqatish (11-bob), skill’lar (5–6-boblar), OS darajasidagi izolyatsiya (10-bob) |
| Noyabr | Opus 4.5 | Uzoq agent ishida sezilarli sifat |
| Dekabr | **Agent Skills ochiq standart** (agentskills.io); Slack’da Claude Code | Skill’lar boshqa vositalarda ham |

## 2026: avtonomiya, xavfsizlik va jamoa

| Oy | Voqea |
|---|---|
| Fevral | Opus 4.6; agent jamoalari (preview); **avtomatik xotira** (`MEMORY.md`, 4-bob) |
| Mart | **Auto rejim** — research preview (klassifikator tekshiradigan asbob chaqiruvlari) |
| Aprel | Opus 4.7; desktop qayta dizayni; **routines** (bulutdagi jadvalli va hodisaviy vazifalar) |
| May | Opus 4.8; **agent view** (`claude agents`), **`/goal`** |
| Iyun | Fable 5 va Mythos 5 (9-iyun); Sonnet 5; dinamik workflow’lar (preview) |
| Iyul | **Auto rejim GA**; Opus 5 |
| Avgust | Subagent fork standart (v2.1.232); self-hosted muhitlar (beta); `--restricted` |
| Sentyabr | Fable 5.1; **`claude plugin eval`** (v2.1.269); claude.ai’dan skill va plugin sinxronizatsiyasi; **`AGENTS.md`** (v2.1.277); Opus/Sonnet/Haiku 5.5; **auto — interaktiv sessiyalarda standart** (v2.1.283) |
| Oktyabr | Mod’lar (v2.1.287); hook `onFailure: "block"` (v2.1.295); **Code Review GA** (Team/Enterprise); **`-p` va SDK — Manual rejimda** (v2.1.302); `blockWritesOutsideWorkingDirectories` (v2.1.314) |
| Noyabr | Fable 5.2; plugin `engines` (v2.1.323); `claude mcp add --web` (v2.1.330) |
| Dekabr | v2.1.336 — ushbu tomdagi holat |

Uch katta yo‘nalish ko‘rinadi:

1. **So‘rovdan klassifikatorga.** 2025-yilda xavfsizlik — “har amalni so‘rash”; 2026-yilda — auto rejim, sandbox, managed siyosat va hook’lar. Odam e’tibori faqat haqiqatan xavfli joyga sarflanadi.
2. **Suhbatdan ish oqimiga.** Fondagi sessiyalar, worktree’lar, `/batch`, routines, GitHub Actions, Code Review — agent siz yo‘qligingizda ishlaydi, natija PR bo‘lib keladi.
3. **Shaxsiy sozlamadan jamoa platformasiga.** Plugin’lar, marketplace’lar, claude.ai sinxronizatsiyasi, managed sozlamalar, plugin eval — “mening `.claude/` papkam” → “jamoaning tekshirilgan to‘plami”.

## Eski konfiguratsiyani yangilash

| Eski | Yangi | Sabab |
|---|---|---|
| `npm i -g @anthropic-ai/claude-code` | Native installer (`curl -fsSL https://claude.ai/install.sh \| bash`) yoki paket menejeri | Avto-yangilanish, Node’ga bog‘liqliksiz |
| `@anthropic-ai/claude-code` SDK | `@anthropic-ai/claude-agent-sdk` | 2025-sentyabrda qayta nomlangan |
| `.claude/commands/*.md` | `.claude/skills/<nom>/SKILL.md` | Skill’lar — progressiv yuklanish, resurslar, standart (5-bob) |
| `Bash(git:*)` | `Bash(git *)` | `:*` faqat oxirida; bo‘sh joyli shakl — asosiy (10-bob) |
| `.claudeignore` | `permissions.deny: ["Read(./…)"]` | `.claudeignore` hech qachon ishlamagan |
| Loyiha faylida `defaultMode: "auto"` | `~/.claude/settings.json` | Loyiha fayli auto/bypass’ni o‘rnata olmaydi |
| `claude-code-action@beta` (`mode`, `direct_prompt`, `max_turns`) | `@v1`: `prompt`, `claude_args` | Rejim avtomatik (13-bob) |
| `/simplify` — xato qidirish uchun | `/code-review --fix` | `/simplify` endi faqat tozalash (12-bob) |
| MCP HTTP+SSE | Streamable HTTP (`--transport http`) | SSE eskirgan |
| `-p` skriptlarida “so‘ramaydi” degan taxmin | `--allowedTools` + `dontAsk` yoki `--permission-prompts none` | `-p` Manual rejimda (v2.1.302+) |
| “think harder”, “ultrathink” kalit so‘z sifatida | Effort sozlamasi; `ultrathink` — bitta turn uchun | Effort — asosiy boshqaruv (2-bob) |
| TaskOutput, eski Todo asboblari | Task/agent view, `/goal` | Olib tashlangan yoki cheklangan |

## Eski maslahatlar, endi kerak emas

Rasmiy best practices’dan — ular bir paytlar to‘g‘ri edi, endi modellar yetishib oldi:

| Eski maslahat | Nega endi kerak emas |
|---|---|
| “Kontekst — asosiy cheklov, uni qattiq boshqaring” | Ko‘p modellarda 1M token oyna va avtomatik ixchamlash; `/clear` vazifalar orasida baribir foydali |
| “Ko‘p e’tiborsiz qoldiriladigan ko‘rsatmaga IMPORTANT yoki KATTA HARF” | Hozirgi modellar oddiy yozilgan qatorga amal qiladi; ortiqcha urg‘u qoidani haddan ortiq qo‘llatadi. Majburiy bo‘lsa — hook yoki deny |
| “Kontekstni himoya qilish uchun subagent” | Subagent — parallel ish, shovqinni ajratish va mustaqil review uchun; har biri qo‘shimcha token |
| “Yaxshiroq javob uchun subagentga topshir” | Topshirish javobni yaxshilamaydi; **yangi** reviewer yordam beradi — bu boshqa narsa |
| “think hard”, “be thorough” | Effort — boshqaruv; bu so‘zlar oddiy matn |
| “Davom et, dangasa bo‘lma, tugaguncha aylan” | Modellar kelishilgan vazifani o‘zi davom ettiradi; tekshiruv bering, kerak bo‘lsa `/goal` yoki `Stop` hook |
| “Arxitektura va fayl tuzilmasini `CLAUDE.md` ga yoz” | Claude repo’ni o‘zi o‘qiydi; faqat repo’da yo‘q narsani yozing |

## Yangiliklarni kuzatish

| Manba | Nima uchun | Qanchalik tez-tez |
|---|---|---|
| `/release-notes` va rasmiy **changelog** | Yangi buyruqlar, standartlar, breaking changes | Har hafta |
| `claude --version`, `claude update`, reliz kanali (`stable`/`latest`) | Qaysi versiyadasiz | Har yangilanishda |
| **claude-code-action** releases | Workflow kiritmalari | Har major |
| **Agent SDK** changelog | API o‘zgarishlari, yangi xabar turlari | Har minor |
| Plugin marketplace’lar | Rasmiy plugin yangilanishlari | Avto (rasmiylar) |
| Agent Skills standarti | Frontmatter maydonlari | Har reviziya |

**Jamoaviy amaliyot.** Oyiga bir marta “agent stack review”: changelog’dagi o‘zgarishlar → bizga ta’siri → vazifalar. Avtomatlashtirish: CI’da minimal versiya tekshiruvi (`engines`, mashq 14.3), workflow’larni yangi formatga o‘tkazish skripti (mashq 14.2), `claude plugin validate --strict` va `plugin eval` har yangilanishdan keyin.

::: tip Maslahat
Yangi funksiyani darhol butun jamoaga yoqmang: avval bitta repo’da, kichik vazifada, `CLAUDE.md` va hook’lar bilan to‘qnashuvini tekshiring. Standart qiymat o‘zgarishlari (masalan, auto rejim yoki `-p` ning Manual rejimi) skriptlaringizni **jimgina** buzishi mumkin — CI’da `--permission-mode` ni aniq yozing.
:::

::: rare
- **`/doctor`** — o‘rnatish, sozlamalar va konfliktlarni tekshirish.
- **`claude auto-mode defaults`** — klassifikatorning joriy qoidalari (versiyalar orasida solishtirish uchun).
- **Feature flag’lar** — ba’zi funksiyalar Anthropic tomonidan bosqichma-bosqich yoqiladi; hujjatda “research preview” belgisi.
- **`--system-prompt-snapshot`**, **`--restricted`** — baholash va qayta ishlab chiqarish uchun bashorat qilinadigan sessiyalar.
:::

## Muqobillar

| Vosita | Farqi |
|---|---|
| **OpenAI Codex CLI** | O‘z sandbox va ruxsat modeli; `AGENTS.md` dan foydalanadi |
| **Gemini CLI** | Ochiq kodli terminal agent; `GEMINI.md` |
| **Cursor, Windsurf** | IDE ichidagi agent; o‘z qoidalar fayllari |
| **GitHub Copilot coding agent** | GitHub ichida issue → PR |

Ko‘chma bilim: `AGENTS.md` (ko‘p vositalar o‘qiydi; Claude Code `CLAUDE.md` bo‘lmasa o‘qiydi), Agent Skills standarti, MCP serverlar. Vositaga xos qism: ruxsatlar, hook’lar, plugin formati.

## Tipik xatolar

1. **Eski blog postdagi buyruqni tekshirmasdan ishlatish** — flag nomi o‘zgargan bo‘lishi mumkin.
2. **`@beta` workflow’ni yangilamaslik.**
3. **Standart qiymat o‘zgarishini e’tiborsiz qoldirish** — `-p` skriptlari yangi versiyada rad eta boshlaydi.
4. **`.claude/commands/` va skill’larda bir xil nom** — qaysi biri ishlashini bilmaslik.
5. **Versiyalar aralash jamoa** — bir kishida ishlaydi, boshqasida yo‘q; `engines` va minimal versiya.
6. **Research preview funksiyasiga production jarayonini qurish.**
7. **Model alias’iga (`opus`) tayanib, xatti-harakat o‘zgarganini sezmaslik** — muhim pipeline’da to‘liq ID.
8. **Changelog o‘qimasdan avto-yangilanish** — CI’da versiyani mahkamlang.
9. **Eski “IMPORTANT/KATTA HARF” promptlarni saqlash** — yangi modellar ularni haddan ortiq qo‘llaydi.
10. **Bitta manbaga (blog, video) ishonish** — rasmiy hujjat va changelog birlamchi.

## Xavfsizlik

- Yangilanishlar ko‘pincha **xavfsizlik tuzatishlari** olib keladi (ruxsatlar, symlink, yo‘naltirishlar) — eski versiyada qolmang.
- Yangi funksiya — yangi hujum yuzasi (mod’lar, `command` plugin manbalari, channels): tashkilotda avval managed siyosat bilan cheklang.
- Plugin va marketplace avto-yangilanishi — `sha` bilan mahkamlash va PR orqali yangilash (11-bob).

::: new 2026-dekabr holatiga eng muhim beshta o‘zgarish
- **Auto rejim** — interaktiv sessiyalarda standart; klassifikator + server tomonidagi tekshiruv.
- **`-p` va Agent SDK — Manual** — skriptlarda ruxsatlarni aniq bering.
- **Code Review GA** va `/code-review` effort darajalari bilan.
- **Plugin eval** va claude.ai sinxronizatsiyasi — plugin’lar jamoa platformasi.
- **`AGENTS.md`**, Agent Skills standarti — vositalararo ko‘chma konfiguratsiya.
:::

## Mashqlar

:::: ex o‘rta | Sozlamalarni yangilash
`migrateSettings(settings, { scope, claudeignore = '' })` — eski sozlamalarni yangilaydi va `{ settings, warnings }` qaytaradi (kirish o‘zgarmaydi). `permissions.allow/ask/deny` dagi `Bash(x:*)` → `Bash(x *)` (faqat oxiridagi `:*`). `scope === 'project'` va `permissions.defaultMode` `auto` yoki `bypassPermissions` bo‘lsa — o‘chiriladi, ogohlantirish `` `defaultMode "${v}" loyiha faylida ishlamaydi` ``. `claudeignore` ning bo‘sh bo‘lmagan, `#` bilan boshlanmaydigan har qatori → `deny` ga `Read(./<qator>)` (`./` bilan boshlansa takrorlamang; mavjud bo‘lsa qo‘shmang), bo‘lsa ogohlantirish `'.claudeignore → Read deny qoidalari'`.
::: ans
```js
function migrateSettings(settings, { scope, claudeignore = '' } = {}) {
  const s = JSON.parse(JSON.stringify(settings))
  const warnings = []
  const p = s.permissions || (s.permissions = {})
  for (const k of ['allow', 'ask', 'deny']) if (p[k]) p[k] = p[k].map(r => r.replace(/^Bash\((.*):\*\)$/s, 'Bash($1 *)'))
  if (scope === 'project' && ['auto', 'bypassPermissions'].includes(p.defaultMode)) {
    warnings.push(`defaultMode "${p.defaultMode}" loyiha faylida ishlamaydi`)
    delete p.defaultMode
  }
  const lines = claudeignore.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'))
  if (lines.length) {
    p.deny = p.deny || []
    for (const l of lines) {
      const r = `Read(${l.startsWith('./') ? l : './' + l})`
      if (!p.deny.includes(r)) p.deny.push(r)
    }
    warnings.push('.claudeignore → Read deny qoidalari')
  }
  return { settings: s, warnings }
}
```
:::
::::

:::: ex o‘rta | Workflow’ni v1 ga
`migrateWorkflow(wf)` — `anthropics/claude-code-action@beta` qadamlarini `@v1` ga o‘tkazadi (kirish o‘zgarmaydi). Har shunday qadamning `with` ida: `mode` o‘chiriladi; `direct_prompt` → `prompt`; `claude_args` qismlari tartib bilan: `model` → `--model <v>`, `max_turns` → `--max-turns <v>`, `allowed_tools` → `--allowedTools "<v>"`, `custom_instructions` → `--append-system-prompt "<v>"` (eski kalitlar o‘chiriladi); mavjud `claude_args` bo‘lsa yangilari uning **oxiriga** bo‘sh joy bilan qo‘shiladi; hech qism bo‘lmasa `claude_args` qo‘shilmaydi. Boshqa qadamlar va `@v1` qadamlar o‘zgarmaydi. Qaytaradi yangi obyekt.
::: ans
```js
function migrateWorkflow(wf) {
  const out = JSON.parse(JSON.stringify(wf))
  for (const job of Object.values(out.jobs || {})) for (const st of job.steps || []) {
    if (st.uses !== 'anthropics/claude-code-action@beta') continue
    st.uses = 'anthropics/claude-code-action@v1'
    const w = st.with || (st.with = {})
    delete w.mode
    if ('direct_prompt' in w) { w.prompt = w.direct_prompt; delete w.direct_prompt }
    const parts = []
    if (w.model != null) parts.push(`--model ${w.model}`)
    if (w.max_turns != null) parts.push(`--max-turns ${w.max_turns}`)
    if (w.allowed_tools != null) parts.push(`--allowedTools "${w.allowed_tools}"`)
    if (w.custom_instructions != null) parts.push(`--append-system-prompt "${w.custom_instructions}"`)
    for (const k of ['model', 'max_turns', 'allowed_tools', 'custom_instructions']) delete w[k]
    if (parts.length) w.claude_args = [w.claude_args, ...parts].filter(Boolean).join(' ')
  }
  return out
}
```
:::
::::

:::: ex o‘rta | Versiya diapazoni
`satisfies(version, range)` — plugin `engines` ning `claude-code` maydoni kabi. Versiya — `X.Y.Z`. Diapazon: `||` bilan ajratilgan variantlar (biri yetarli); variant — bo‘sh joy bilan ajratilgan shartlar (hammasi bajarilishi kerak). Shart: `>=`, `>`, `<=`, `<`, `=` yoki operator yo‘q (aniq tenglik), `^X.Y.Z` (`X > 0` da `>=X.Y.Z <(X+1).0.0`; `X === 0` da `>=0.Y.Z <0.(Y+1).0`), `~X.Y.Z` (`>=X.Y.Z <X.(Y+1).0`), `*` (hammasi). Raqamlar son sifatida solishtiriladi.
::: ans
```js
const parse = v => v.split('.').map(Number)
const cmp = (a, b) => { const x = parse(a), y = parse(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0 }

function test1(v, c) {
  if (c === '*' || c === '') return true
  let m
  if ((m = /^\^(\d+)\.(\d+)\.(\d+)$/.exec(c))) {
    const [M, mi] = [+m[1], +m[2]]
    const hi = M > 0 ? `${M + 1}.0.0` : `0.${mi + 1}.0`
    return cmp(v, c.slice(1)) >= 0 && cmp(v, hi) < 0
  }
  if ((m = /^~(\d+)\.(\d+)\.(\d+)$/.exec(c))) return cmp(v, c.slice(1)) >= 0 && cmp(v, `${m[1]}.${+m[2] + 1}.0`) < 0
  m = /^(>=|<=|>|<|=)?(\d+\.\d+\.\d+)$/.exec(c)
  if (!m) return false
  const d = cmp(v, m[2])
  return { '>=': d >= 0, '<=': d <= 0, '>': d > 0, '<': d < 0, '=': d === 0, undefined: d === 0 }[m[1]]
}

function satisfies(version, range) {
  return range.split('||').some(alt => alt.trim().split(/\s+/).every(c => test1(version, c)))
}
```
`2.1.336` va `2.1.40` ni satr sifatida solishtirish xato beradi (`"336" < "40"`) — versiyalar doim son bo‘lib solishtiriladi.
:::
::::

::: q
1. 2025-yilda Claude Code’ning qaysi besh funksiyasi bugungi ish usulini belgiladi?
2. 2026-yildagi uchta asosiy yo‘nalish qaysilar?
3. Auto rejim va `-p` ning standart rejimi qanday o‘zgardi va bu skriptlarga qanday ta’sir qiladi?
4. `.claude/commands/` dan skill’larga o‘tishning foydasi nima?
5. `claude-code-action@beta` dan `@v1` ga o‘tishda nimalar o‘zgaradi?
6. Qaysi eski prompt maslahatlari endi zararli va nega?
7. Yangiliklarni qaysi manbalardan va qanchalik tez-tez kuzatasiz?
8. Nega versiyalarni satr sifatida solishtirib bo‘lmaydi?
:::

::: src
- [Claude Code changelog](https://code.claude.com/docs/en/changelog)
- [Claude Code: Best practices — what you can stop doing](https://code.claude.com/docs/en/best-practices)
- [Claude Code: GitHub Actions — upgrade from beta](https://code.claude.com/docs/en/github-actions)
- [Claude Code: Permission modes](https://code.claude.com/docs/en/permission-modes)
- [ScriptByAI: Claude Code timeline](https://www.scriptbyai.com/claude-code-timeline/)
- [Agent Skills standarti](https://agentskills.io)
:::
