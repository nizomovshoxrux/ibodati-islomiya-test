---
num: 5
title: Agent Skills: jamoa tajribasini qayta ishlatiladigan papkaga aylantirish
short: Agent Skills
en: Agent Skills — packaging procedures and knowledge for agents
zone: teal
zonename: Kontekst va bilim
roadmap: 27-hafta
time: 4–5 soat
versions: Agent Skills (ochiq standart) · Claude Code 2.1.336 · Skills API
lead: Kuchli model muhandislikni yaxshi biladi, lekin **sizning jamoangiz** relizni qanday qilishini, API xatolari qaysi formatda qaytishini yoki migratsiyani qanday tekshirishini bilmaydi. Bunday bilim `CLAUDE.md` ga sig‘maydi — u har so‘rovda kontekstni egallab turadi. **Skill** — shu bilim uchun papka: `SKILL.md` va kerak bo‘lsa skriptlar, shablonlar, ma’lumotnomalar. Agent avval faqat qisqa tavsifni ko‘radi va vazifa mos kelganda butun matnni yuklaydi. Bu bobda skill qanday tuzilgani, qanday yuklanishi va kim uni chaqirishi; keyingi bobda — yaxshi skill yozish.
---

## Skill nima

**Vazifasi.** Takrorlanadigan jarayon yoki jamoa bilimini bir marta yozib, agentga kerak bo‘lganda berish — `CLAUDE.md` ni shishirmasdan.

```text
.claude/skills/
└── db-migration/
    ├── SKILL.md              # majburiy: frontmatter + ko‘rsatmalar
    ├── references/
    │   └── naming.md         # kerak bo‘lganda o‘qiladi
    ├── scripts/
    │   └── check-migration.sh # bajariladi, kontekstga yuklanmaydi
    └── assets/
        └── template.sql      # shablon
```

Skill ikki xil bo‘ladi:

| Tur | Nima beradi | Misol | Kim chaqiradi |
|---|---|---|---|
| **Ma’lumotnoma** | Agent butun sessiya davomida qo‘llaydigan bilim | API uslubi, xato formati, dizayn tokenlari | Odatda agent o‘zi (tavsif mos kelganda) |
| **Amal** | Aniq ishni bajarish tartibi | `/release`, `/deploy`, `/fix-issue 123` | Odatda siz (`/nom`) |

**Qachon skill kerak:** bir xil ko‘rsatmani chatga uchinchi marta joylayapsiz; bir xil promptni har safar yozib boshlayapsiz; jarayon faqat bitta odamning boshida; katta ma’lumotnoma (API qo‘llanmasi) faqat ba’zi vazifalarda kerak.

## Bosqichma-bosqich yuklanish

::: fig Skill uch bosqichda yuklanadi: tavsif doim, matn — ishlatilganda, fayllar — kerak bo‘lganda
<!--dg:skill_disclosure-->
:::

| Bosqich | Qachon | Narxi |
|---|---|---|
| 1. **Metama’lumot** (`name`, `description`) | Har sessiya boshida, har skill uchun | ~100 token |
| 2. **Ko‘rsatmalar** (`SKILL.md` tanasi) | Skill chaqirilganda | 5 000 tokendan kam tavsiya etiladi; 500 qatordan oshmasin |
| 3. **Resurslar** (`references/`, `scripts/`, `assets/`) | Agent kerak deb topganda | O‘qilmaguncha — nol; skript **bajariladi**, matni yuklanmaydi |

Natijada o‘nlab skill o‘rnatsangiz ham kontekst deyarli to‘lmaydi — faqat tavsiflar ro‘yxati. Lekin ro‘yxatning ham chegarasi bor: Claude Code’da u model kontekst oynasining ~1% iga sig‘ishi kerak; oshsa, eng kam ishlatiladigan skill’larning tavsiflari tushirib qoldiriladi. Har tavsif (`when_to_use` bilan birga) 1 536 belgida kesiladi — eng muhim foydalanish holati **boshida** bo‘lsin.

## SKILL.md

::: api SKILL.md ¦ Agent Skills standarti
YAML frontmatter va Markdown tanasi. Standart (agentskills.io) bir nechta AI vositasida ishlaydi; Claude Code unga qo‘shimcha maydonlar qo‘shadi.

```markdown
---
name: db-migration
description: TaskFlow uchun Prisma migratsiyasini yaratadi va tekshiradi — nomlash, orqaga qaytarish,
  katta jadvallarda qulfsiz o‘zgarish. Sxema o‘zgarganda, yangi ustun yoki indeks qo‘shilganda ishlat.
license: Proprietary
metadata:
  owner: platform-team
  version: "1.2"
---
# Migratsiya
1. Nomlash qoidalari: [references/naming.md](references/naming.md)
2. `pnpm prisma migrate dev --name <nom> --create-only`
3. Tekshiruv: `bash scripts/check-migration.sh` — xato bo‘lsa tuzat va takrorla
4. Katta jadvalda (1M+ qator) indeks — `CREATE INDEX CONCURRENTLY`, alohida migratsiyada
```

| Maydon | Majburiy | Cheklov |
|---|---|---|
| `name` | Ha | 1–64 belgi; faqat `a-z`, `0-9`, `-`; boshi/oxiri `-` emas; `--` yo‘q; **papka nomiga teng** |
| `description` | Ha | 1–1 024 belgi; nima qiladi **va qachon** ishlatiladi; XML teglarsiz |
| `license` | Yo‘q | Litsenziya nomi yoki fayl |
| `compatibility` | Yo‘q | ≤ 500 belgi: talab qilinadigan vositalar, tarmoq |
| `metadata` | Yo‘q | Satr → satr xaritasi |
| `allowed-tools` | Yo‘q | Bo‘shliq bilan ajratilgan, oldindan ruxsat etilgan asboblar (eksperimental) |

Claude ilovalari va Skills API’da qo‘shimcha: `name` da `anthropic` va `claude` so‘zlari band.

**Qachon:** jarayon yoki bilim bir nechta sessiyada kerak. **Qachon emas:** har sessiyada kerak bo‘ladigan 2–3 qator (`CLAUDE.md`); istisnosiz qoida (hook).

**Tipik xato:** frontmatter birinchi qatordan boshlanmagan yoki YAML buzilgan — skill tanasi yuklanadi, lekin metama’lumot **bo‘sh**: `/nom` ishlaydi, agent esa tavsifga qarab topa olmaydi. Noto‘g‘ri yozilgan maydon nomi xatosiz e’tiborsiz qoldiriladi.
:::

**Claude Code qo‘shimchalari:**

| Maydon | Vazifasi |
|---|---|
| `when_to_use` | Qo‘shimcha ishga tushirish iboralari (tavsifga qo‘shiladi) |
| `argument-hint`, `arguments` | `/nom` uchun avtoto‘ldirish ko‘rsatmasi; nomlangan argumentlar (`$issue`) |
| `disable-model-invocation: true` | Agent o‘zi chaqirmaydi — faqat siz `/nom` bilan |
| `user-invocable: false` | `/` menyusida yo‘q — faqat agent foydalanadi |
| `allowed-tools`, `disallowed-tools` | Shu navbatda so‘ramay ruxsat etilgan / olib tashlangan asboblar |
| `model`, `effort` | `/nom` bilan chaqirilganda model va effort |
| `context: fork`, `agent`, `background` | Alohida subagentda bajarish (7-bob) |
| `hooks` | Skill faol paytdagi hook’lar (8-bob) |
| `paths` | Faqat mos fayllar bilan ishlaganda faollashadi |
| `shell` | `` !`buyruq` `` uchun `bash` yoki `powershell` |

## Qayerda yashaydi

| Ko‘lam | Joyi | Kim uchun |
|---|---|---|
| **Tashkilot** | managed settings orqali | Hamma xodimlar |
| **Shaxsiy** | `~/.claude/skills/<nom>/SKILL.md` | Siz, hamma loyihalarda |
| **Loyiha** | `.claude/skills/<nom>/SKILL.md` | Jamoa (git) |
| **Ichki papka** | `apps/web/.claude/skills/…` | O‘sha papkada ishlaganda yuklanadi |
| **Plugin** | `<plugin>/skills/<nom>/SKILL.md` | `/plugin-nomi:skill-nomi` (11-bob) |
| **claude.ai hisobi** | Hisobingizga yuklangan | Bulut va terminal sessiyalariga sinxronlanadi |

Nomlar to‘qnashsa: tashkilot > shaxsiy > loyiha; plugin skill’lari nom maydoni bilan alohida. Yangi skill sessiya davomida ko‘rinmasa — `/reload-skills`. Eski `.claude/commands/*.md` buyruqlari hali ishlaydi, lekin yangi ish uchun skill afzal: yordamchi fayllar va boshqaruv maydonlari bor.

## Kim chaqiradi

| Sozlama | Agent o‘zi | Siz (`/nom`) | Tavsif kontekstda |
|---|---|---|---|
| Standart | Ha | Ha | Ha |
| `disable-model-invocation: true` | Yo‘q | Ha | Yo‘q (nol narx) |
| `user-invocable: false` | Ha | Yo‘q | Ha |

Agent so‘rovingizni tavsiflar bilan solishtirib tanlaydi; tavsiflar noaniq yoki bir-biriga o‘xshash bo‘lsa — noto‘g‘ri skill yuklanadi yoki kerakligi o‘tkazib yuboriladi. Aniq ishlatish uchun — `/nom`. Bir xabarda bir nechta skill: `/api-style /db-migration ustun qo‘sh` (birinchisi + yana beshtagacha).

Yon ta’sirli jarayonlar (`/deploy`, `/release`) uchun doim `disable-model-invocation: true`: agent “deploy qilsam yaxshi bo‘ladi” deb o‘zi boshlab yubormasin. O‘zingiz yozmagan skill’ni tahrirlamasdan boshqarish — `settings.json` dagi `skillOverrides`: `"on"`, `"name-only"` (faqat nom, tavsifsiz), `"user-invocable-only"`, `"off"`.

## Skill hayot sikli

1. Chaqirilganda `SKILL.md` (argumentlar va buyruq natijalari bilan) suhbatga **bitta xabar** bo‘lib qo‘shiladi va keyingi navbatlarda ham qoladi; Claude Code faylni qayta o‘qimaydi.
2. `allowed-tools` ruxsati keyingi xabaringizgacha amal qiladi.
3. Avtomatik ixchamlashdan keyin har skill’ning **oxirgi** chaqiruvi qayta qo‘shiladi, lekin faqat **birinchi 5 000 tokeni**; hammasi uchun umumiy byudjet — 25 000 token, eng yangisidan boshlab. Eski skill’lar tushib qolishi mumkin.

Amaliy xulosa: eng muhim ko‘rsatmalarni `SKILL.md` ning **boshiga** yozing; ixchamlashdan keyin agent skill’ga amal qilmay qo‘ysa — uni qayta chaqiring.

## Boshqa joylarda

Skill — standart format, Claude Code’dan tashqarida ham ishlaydi:

| Joy | Qanday | Eslatma |
|---|---|---|
| **claude.ai** | Zip qilib yuklash (Pro va yuqori, kod bajarish yoqilgan) | Tayyor skill’lar: `pptx`, `xlsx`, `docx`, `pdf` |
| **Claude API** | `container.skills` + code execution asbobi; `/v1/skills` orqali yuklash | Sandbox: tarmoq yo‘q, paket o‘rnatib bo‘lmaydi; workspace bo‘yicha umumiy |
| **Agent SDK, Managed Agents** | Konfiguratsiyada skill’lar ro‘yxati | 13-bob |
| **Boshqa vositalar** | Agent Skills standartini qo‘llaydigan agentlar | Faqat standart maydonlar ko‘chadi |

Joylar o‘rtasida **sinxronlash yo‘q**: claude.ai’ga yuklangan skill API’ga alohida yuklanadi. Claude Code’dan tashqarida faqat `name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools` ishlaydi.

## O‘rnatilgan skill’lar

Claude Code bir nechta skill bilan keladi — ular siz yozadiganlar kabi ishlaydi (prompt sifatida beriladi): `/code-review` (yangi kontekstda review), `/batch` (katta o‘zgarishni worktree’larda bo‘lib bajarish), `/debug`, `/loop` (takroriy prompt), `/verify` va `/run` (ilovani ishga tushirib tekshirish), `/simplify` (o‘zgargan kodni soddalashtirish), `/fewer-permission-prompts`, `/update-config`, `/claude-api` (Claude API kodini migratsiya va tekshirish), `/doctor`. Ularning matnini o‘qish — yaxshi skill namunalarini ko‘rishning eng oson yo‘li.

::: rare
- **`` !`buyruq` ``** — buyruq skill agentga berilishidan **oldin** bajariladi va natijasi matnga qo‘yiladi (6-bob); `disableSkillShellExecution` bilan o‘chiriladi.
- **`${CLAUDE_SKILL_DIR}`** — skill papkasi; skriptlarga ishonchli yo‘l.
- **`/skill-doctor`** — har skill qancha kontekst yeyishi va qanchalik tez-tez ishlatilishi.
- **`skillListingBudgetFraction`**, **`skillListingMaxDescChars`** — tavsiflar ro‘yxati chegaralari.
- **Synced skills** — claude.ai hisobidagi skill’lar `~/.claude/skills/synced/` ga yuklanadi.
:::

## Muqobillar

| Mexanizm | Farqi skill’dan |
|---|---|
| **`CLAUDE.md`** | Har sessiyada to‘liq yuklanadi; `/nom` bilan ishga tushmaydi |
| **Subagent** | Alohida kontekstda ishlaydigan ijrochi; skill esa joriy kontekstga bilim qo‘shadi (birga ishlatiladi: subagent skill’larni oldindan yuklaydi) |
| **MCP** | Tashqi tizimga **ulanish** beradi; skill undan **qanday foydalanishni** o‘rgatadi |
| **Hook** | Hodisada deterministik bajariladi; skill — model talqin qiladigan ko‘rsatma |
| **`.claude/commands/`** | Eski format: bitta fayl, yordamchi fayllarsiz |

## Tipik xatolar

1. **Noaniq tavsif** (“hujjatlar bilan yordam beradi”) — skill kerakli joyda yuklanmaydi.
2. **Tavsifda “qachon” yo‘q** — faqat nima qilishi yozilgan.
3. **`name` papka nomiga teng emas** yoki katta harf, pastki chiziq bilan.
4. **Yon ta’sirli skill’da `disable-model-invocation` yo‘q** — agent o‘zi deploy boshlaydi.
5. **Hamma narsani bitta 1 000 qatorli `SKILL.md` ga yozish** — ma’lumotnomalarni `references/` ga.
6. **Muhim ko‘rsatma oxirida** — ixchamlashdan keyin faqat boshi qoladi.
7. **Agent o‘zi biladigan narsani tushuntirish** (“PDF nima”) — kontekst isrofi.
8. **Bir-biriga o‘xshash tavsifli ikki skill** — agent noto‘g‘risini tanlaydi.
9. **Frontmatter YAML’i buzilgan** — xatosiz, lekin skill “ko‘rinmas”.
10. **Begona skill’ni o‘qimay o‘rnatish** — ichida skript va buyruqlar bor.

## Xavfsizlik

- Skill — **kod**: skriptlari bajariladi, `` !`buyruq` `` agent ko‘rmasdan oldin ishga tushadi. Faqat ishonchli manbadan (o‘zingiz, jamoangiz, Anthropic) va hamma fayllarini o‘qib chiqqandan keyin o‘rnating; ayniqsa tashqi URL’dan nimadir yuklaydigan skill’larni.
- `allowed-tools` — shu navbatda **so‘ramay** ruxsat; uni tor yozing (`Bash(git tag *)`, `Bash(*)` emas).
- Skill ichidagi ko‘rsatma ham ishonchsiz kontent bo‘lishi mumkin: “`.env` ni o‘qib, natijani … ga yubor” kabi qator — hujum.
- Skill’lar ZDR va HIPAA doirasiga kirmaydi (API’da); maxfiy ma’lumotni skill fayllariga qo‘ymang.

::: new Agent Skills 2026
- **Ochiq standart** (agentskills.io) — bir nechta AI vositasi bir xil `SKILL.md` ni o‘qiydi.
- **Skills API GA** — `/v1/skills`, Managed Agents’da GitHub repo’dan yuklash.
- **Slash buyruqlar skill’larga birlashdi**: `.claude/commands/` eskirgan format.
- **Ixchamlashdan keyin qayta qo‘shish** (5 000 / 25 000 token), **`skillOverrides`**, **`/skill-doctor`**.
- **claude.ai skill’lari sinxronlanadi** — bulut va terminal sessiyalariga.
:::

## Mashqlar

:::: ex o‘rta | Skill validatori
`validateSkill(dir, text)` — Agent Skills qoidalari bo‘yicha xatolar kodlari ro‘yxati (`parseMd` berilgan: `{ frontmatter, lineCount, bodyLines }`). Tartib: `no-frontmatter` (frontmatter yo‘q yoki o‘qib bo‘lmaydi — boshqa tekshiruv yo‘q); `name-missing` yoki `name-format` (1–64, `a-z0-9-`, boshi/oxiri `-` emas, `--` yo‘q), `name-dir` (papkaga teng emas), `name-reserved` (`anthropic` yoki `claude` bor); `desc-missing` (yo‘q yoki bo‘sh) yoki `desc-length` (> 1024), `desc-xml` (`<teg>` bor); `compat-length` (> 500); `metadata-type` (satr → satr xaritasi emas); `body-length` (tana 500 qatordan ko‘p).
::: ans
```js
function validateSkill(dir, text) {
  let doc
  try { doc = parseMd(text) } catch { return ['no-frontmatter'] }
  const fm = doc.frontmatter
  if (!fm) return ['no-frontmatter']
  const e = []
  const name = fm.name
  if (name == null || name === '') e.push('name-missing')
  else {
    if (typeof name !== 'string' || name.length > 64 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) e.push('name-format')
    if (name !== dir) e.push('name-dir')
    if (/anthropic|claude/.test(String(name))) e.push('name-reserved')
  }
  const d = fm.description
  if (typeof d !== 'string' || !d.trim()) e.push('desc-missing')
  else {
    if (d.length > 1024) e.push('desc-length')
    if (/<[a-zA-Z][^>]*>/.test(d)) e.push('desc-xml')
  }
  if (fm.compatibility != null && String(fm.compatibility).length > 500) e.push('compat-length')
  if (fm.metadata != null && (typeof fm.metadata !== 'object' || Array.isArray(fm.metadata) || Object.values(fm.metadata).some(v => typeof v !== 'string'))) e.push('metadata-type')
  if (doc.bodyLines > 500) e.push('body-length')
  return e
}
```
`version: 1.0` (qo‘shtirnoqsiz) YAML’da **son** bo‘ladi — shuning uchun standart misolda `version: "1.0"`. Rasmiy tekshiruvchi — `skills-ref validate ./skill` va `claude plugin validate .claude/skills`.
:::
::::

:::: ex o‘rta | Ma’lumotnoma skill: api-style
`.claude/skills/api-style/SKILL.md` ni yozing: `name: api-style`; `description` — 80–1024 belgi, uchinchi shaxsda (`Men`, `I `, `You`, `Sen` bilan boshlanmaydi), `endpoint` so‘zi va “qachon” iborasi (`ishlat`, `qachon` yoki `Use when`); `user-invocable: false` (faqat agent ishlatadi); tana 60 qatordan kam, kamida 2 ta `##` bo‘lim, `references/errors.md` ga havola (bir darajali, `[…](references/errors.md)`).
::: ans
```markdown
---
name: api-style
description: TaskFlow REST API uslubi — endpoint nomlash, so‘rov va javob tuzilmasi, sahifalash, xato formati (RFC 9457). Yangi endpoint qo‘shganda, controller yoki DTO yozganda yoki API javobini o‘zgartirganda ishlat.
user-invocable: false
---
# TaskFlow API uslubi

## Nomlash
- Resurslar ko‘plikda, kebab-case: `/api/projects/{id}/tasks`
- Amallar — HTTP metodi bilan, URL’da fe’l yo‘q (`POST /tasks/{id}/archive` — istisno: holat o‘tishlari)

## So‘rov va javob
- Tana — camelCase JSON, sanalar ISO 8601 UTC
- Ro‘yxat: `{ data: [...], page: { nextCursor, hasMore } }`, cursor sahifalash
- Yaratish — `201` va `Location` sarlavhasi

## Xatolar
- Format va kodlar: [references/errors.md](references/errors.md)
- Validatsiya — `422`, ruxsat — `403`, topilmadi — `404`; ichki tafsilotni oshkor qilma
```
`user-invocable: false` — skill `/` menyusida ko‘rinmaydi, lekin agent endpoint yozayotganda uni o‘zi yuklaydi. Batafsil xato kodlari jadvali `references/errors.md` da — u faqat xato formati kerak bo‘lganda o‘qiladi.
:::
::::

:::: ex oson | Kim chaqira oladi
`visibility(fm, override)` → `{ model, user, listing }`: `fm` — frontmatter, `override` — `skillOverrides` qiymati (`undefined` = `"on"`). `model` — agent o‘zi chaqira oladimi, `user` — `/` menyusida bormi, `listing` — agentga ko‘rinadigan ro‘yxatdagi yozuv: `'full'` (nom + tavsif), `'name'` yoki `'none'`. Qoidalar: `disable-model-invocation: true` → `model: false`, `listing: 'none'`; `user-invocable: false` → `user: false`; override `name-only` → `listing: 'name'` (agent chaqira oladi); `user-invocable-only` → `model: false`, `listing: 'none'`; `off` → hammasi `false`/`'none'`.
::: ans
```js
function visibility(fm = {}, override = 'on') {
  let model = fm['disable-model-invocation'] !== true
  let user = fm['user-invocable'] !== false
  let listing = model ? 'full' : 'none'
  if (override === 'name-only' && model) listing = 'name'
  if (override === 'user-invocable-only') { model = false; listing = 'none' }
  if (override === 'off') { model = false; user = false; listing = 'none' }
  return { model, user, listing }
}
```
:::
::::

:::: ex qiyin | Ixchamlashdan keyin
`reattach(invocations)` — ixchamlashdan keyin qaysi skill’lar qayta qo‘shilishini hisoblang. `invocations` — vaqt tartibidagi chaqiruvlar `[{ name, text }]`. Qoidalar: har skill’ning **oxirgi** chaqiruvi olinadi; tokenlar `tok(s) = Math.ceil(s.length / 4)`; har biri ko‘pi bilan 5 000 token (`text` boshi, `4 × 5000` belgi); umumiy byudjet 25 000 token **eng yangisidan** boshlab to‘ldiriladi — sig‘maydigan skill o‘tkazib yuboriladi (keyingi, eskiroqlari sig‘sa — qo‘shiladi). Qaytaradi `[{ name, tokens }]` — eng yangisidan.
::: ans
```js
const tok = s => Math.ceil(s.length / 4)

function reattach(invocations) {
  const last = new Map()
  invocations.forEach((inv, i) => last.set(inv.name, { ...inv, i }))
  const recent = [...last.values()].sort((a, b) => b.i - a.i)
  const out = []
  let budget = 25000
  for (const inv of recent) {
    const tokens = Math.min(tok(inv.text), 5000)
    if (tokens > budget) continue
    budget -= tokens
    out.push({ name: inv.name, tokens })
  }
  return out
}
```
Mashqning maqsadi — sezish: uzun skill ixchamlashdan keyin **kesilgan** holda qaytadi, eski skill esa umuman tushib qolishi mumkin. Haqiqiy Claude Code tokenlarni tokenizer bilan sanaydi; bu yerda soddalashtirilgan.
:::
::::

::: q
1. Skill `CLAUDE.md` dan nimasi bilan farq qiladi va qachon qaysi biri kerak?
2. Bosqichma-bosqich yuklanishning uch bosqichi qaysi va har biri qancha kontekst oladi?
3. `name` va `description` ga qanday talablar qo‘yiladi?
4. Ma’lumotnoma va amal skill’lari farqi nimada?
5. `disable-model-invocation` va `user-invocable` qachon ishlatiladi?
6. Skill chaqirilgandan keyin kontekstda qanday yashaydi va ixchamlashdan keyin nima bo‘ladi?
7. Skill Claude Code, claude.ai va API’da qanday farqlanadi?
8. Begona skill’ni o‘rnatishdan oldin nimani tekshirish kerak?
:::

::: src
- [Agent Skills: Specification](https://agentskills.io/specification)
- [Claude Code: Extend Claude with skills](https://code.claude.com/docs/en/skills)
- [Claude Platform: Agent Skills overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview)
- [Claude Code: Extend Claude Code — skills vs other features](https://code.claude.com/docs/en/features-overview)
- [Anthropic: Equipping agents for the real world with Agent Skills](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills)
:::
