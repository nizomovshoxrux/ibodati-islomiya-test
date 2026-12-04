---
num: 2
title: Claude Code asoslari: o‘rnatish, buyruqlar, ruxsat rejimlari, sessiyalar
short: Claude Code asoslari
en: Claude Code basics — install, commands, permission modes, sessions
zone: blue
zonename: Poydevor
roadmap: 26-hafta
time: 4–5 soat
versions: Claude Code 2.1.336 · native installer · auto rejim · checkpoint’lar
lead: Claude Code — terminalda, IDE’da, desktop ilovada va bulutda ishlaydigan bitta agent. Bu bobda uni o‘rnatamiz, birinchi sessiyani ochamiz va har kuni kerak bo‘ladigan narsalarni o‘rganamiz: buyruqlar va tugmalar, model va effort, ruxsat rejimlari (agent nimani so‘ramay qiladi), sessiyalarni davom ettirish va checkpoint’lar bilan xatoni orqaga qaytarish. Oxirida `.claude/` papkasi nimadan iboratligini ko‘ramiz — keyingi boblar uni to‘ldiradi.
---

## O‘rnatish

::: api curl -fsSL https://claude.ai/install.sh | bash ¦ native installer
Tavsiya etilgan usul: bitta mustaqil binar fayl, Node.js shart emas, fonda **avtomatik yangilanadi**. O‘rnatilgandan keyin `claude --version` versiyani chiqaradi, `claude doctor` — o‘rnatish va sozlamalar diagnostikasi.

```bash
# macOS, Linux, WSL
curl -fsSL https://claude.ai/install.sh | bash
# Windows PowerShell
irm https://claude.ai/install.ps1 | iex
# Muqobillar (avtomatik yangilanmaydi)
brew install --cask claude-code          # stable kanal; claude-code@latest — latest
winget install Anthropic.ClaudeCode
npm install -g @anthropic-ai/claude-code@latest   # Node.js 22+; sudo’siz!
```

Talablar: macOS 13+, Windows 10 1809+, Ubuntu 20.04+, Debian 10+, Alpine 3.19+; 4 GB RAM; internet. Windows’da Git for Windows tavsiya etiladi (Bash asbobi uchun), WSL 2 da sandbox ham ishlaydi. Kirish: Claude **Pro, Max, Ultra, Team, Enterprise** obunasi yoki Console API kaliti (bepul reja kirmaydi); Bedrock, Google Cloud yoki Foundry orqali ham.

**Qachon:** shaxsiy kompyuter, devcontainer. **Qachon emas:** umumiy tarmoq diskidagi uy papkasi — binar sessiya davomida o‘qiladi, boshqa mashinadagi yangilanish uni o‘chirib yuborishi mumkin (lokal diskka o‘rnating).

**Tipik xato:** `sudo npm install -g` — keyin avtomatik yangilanish ruxsat xatosi bilan to‘xtaydi. Yana biri — ikki xil usulda o‘rnatib, `PATH` da eski nusxa qolishi: `claude doctor` buni ko‘rsatadi.
:::

**Yangilanish kanallari.** `autoUpdatesChannel`: `"latest"` (standart, darhol) yoki `"stable"` (taxminan bir hafta eski, jiddiy regressiyalarsiz). Jamoada `stable` + `minimumVersion` qulay; tashkilot `managed-settings` orqali kanalni majburlay oladi. Qo‘lda: `claude update`; o‘chirish: `DISABLE_AUTOUPDATER=1`.

## Qayerda ishlaydi

| Interfeys | Kod qayerda bajariladi | Qachon |
|---|---|---|
| **Terminal** (`claude`) | Kompyuteringizda | Asosiy ish usuli, hamma imkoniyatlar |
| **VS Code, JetBrains** | Kompyuteringizda | Diff’ni muharrirda ko‘rish, tanlangan kod bilan ishlash |
| **Desktop ilova** | Kompyuteringizda yoki bulutda | Bir nechta sessiya yonma-yon, vizual diff |
| **Bulut** (claude.ai/code) | Anthropic VM’ida yoki tashkilotning o‘z muhitida | Lokal nusxasiz repo, uzoq vazifa, telefondan nazorat |
| **Remote Control** | Kompyuteringizda, brauzerdan boshqariladi | Ish stolidan uzoqda turib lokal sessiyani davom ettirish |
| **CI** (GitHub Actions, GitLab) | Runner’da | PR review, issue’dan PR (13-bob) |

Agent sikli, asboblar va sozlamalar hammasida bir xil — o‘zgaradigani faqat kod qayerda ishlashi va siz qanday kuzatishingiz.

## Birinchi sessiya

```bash
cd ~/code/taskflow
claude
```

Birinchi ochilishda Claude Code papkaga **ishonish**ni so‘raydi: loyiha sozlamalaridagi `allow` qoidalari va hook’lar faqat shundan keyin kuchga kiradi (10-bob). Keyin:

1. `/init` — kod bazasini o‘qib, boshlang‘ich `CLAUDE.md` yozadi (4-bobda uni qisqartiramiz).
2. Savol bering: “Bu loyihada autentifikatsiya qanday ishlaydi? Asosiy fayllarni ko‘rsat.”
3. Kichik, tekshiriladigan vazifa: “`tasks.service.spec.ts` dagi yiqilgan testni tuzat va testni qayta ishga tushir.”

**Kiritish belgilari:**

| Belgi | Nima qiladi |
|---|---|
| `/` boshida | Buyruq yoki skill (`/init`, `/release`) |
| `!` boshida | Shell rejimi: buyruqni o‘zingiz ishlatasiz, chiqishi suhbatga qo‘shiladi |
| `@` | Fayl yo‘lini avtoto‘ldirish; fayl mazmuni xabarga qo‘shiladi |
| `Ctrl+V` (`Alt+V` Windows’da) | Buferdagi rasmni joylash (skrinshot, maket) |
| `\` + `Enter`, `Ctrl+J`, `Shift+Enter` | Ko‘p qatorli xabar |
| `?` bo‘sh qatorda | Tugmalar yordamini ko‘rsatish |

**Eng kerakli tugmalar:**

| Tugma | Vazifasi |
|---|---|
| `Esc` | Agentni darhol to‘xtatish (bajarilgan ish saqlanadi) |
| `Esc` `Esc` | Bo‘sh qatorda — orqaga qaytish menyusi (`/rewind`) |
| `Shift+Tab` | Ruxsat rejimini almashtirish |
| `Ctrl+G` | Xabarni (yoki rejani) tashqi muharrirda ochish |
| `Ctrl+O` | Batafsil transkript: har bir asbob chaqiruvi |
| `Ctrl+B` | Ishlayotgan buyruq yoki agentni fonga o‘tkazish |
| `Ctrl+T` | Agentning vazifalar ro‘yxatini ko‘rsatish/yashirish |
| `Ctrl+R` | Oldingi xabarlarni qidirish |
| `Alt+P` / `Option+P` | Modelni almashtirish |
| `Ctrl+C` ×2, `Ctrl+D` ×2 | Chiqish |

## Buyruqlar

Ko‘p buyruqlar ish oqimining muayyan bosqichida kerak bo‘ladi:

| Bosqich | Buyruqlar |
|---|---|
| **Repo’dagi birinchi sessiya** | `/init` (CLAUDE.md), `/memory` (xotira fayllari), `/mcp` (serverlar), `/permissions` (qoidalar) |
| **Vazifa davomida** | `/plan` (reja rejimi), `/model`, `/effort`, `/context` (kontekst nimadan iborat), `/compact [fokus]`, `/btw` (tarixga qo‘shilmaydigan savol) |
| **Parallel ish** | `/tasks` (fondagi ishlar), `/background` (sessiyani fonga), `/batch` (katta o‘zgarishni bo‘laklarga bo‘lib, worktree’larda) |
| **Topshirishdan oldin** | `/diff`, `/code-review` (yangi kontekstdagi reviewer), `/security-review`, `/verify` (ilovani ishga tushirib tekshirish) |
| **Sessiyalar orasida** | `/clear [nom]`, `/resume`, `/rename`, `/branch` (suhbatni tarmoqlash), `/fork` (fon nusxasi) |
| **Muammo bo‘lsa** | `/rewind` (orqaga qaytish), `/doctor` (sozlamalar tekshiruvi), `/debug`, `/feedback` |
| **Xarajat** | `/usage` (`/cost`) — sessiya narxi, limitlar, nima ko‘p sarflayapti |

Ro‘yxatdagi ba’zilari aslida **o‘rnatilgan skill**lar (`/code-review`, `/batch`, `/verify`, `/loop`, `/debug`): ular siz yozadigan skill’lar bilan bir xil ishlaydi (5-bob). Hammasini ko‘rish — `/help` yoki `/` yozib filtrlash.

## Model va effort

Standart: **Opus 5.5, `medium` effort** (ko‘p rejalar va provayderlarda). `/model sonnet` — oddiy ishlarda arzonroq, `/model haiku` — oddiy subagentlar uchun, `/model fable` — eng kuchli model.

| Effort | Qachon |
|---|---|
| `low` | Tez “oldinga-orqaga”: g‘oya, eskiz, bir necha faylda nom o‘zgartirish |
| `medium` | Aniq doiradagi kundalik vazifalar (standart) |
| `high`, `xhigh` | Begona koddagi bug, beqaror test, sxema o‘zgarishi — chegaraviy holatlar muhim joyda |
| `max` | Siz qatnashmaydigan murakkab tahlil (masalan, zaiflik qidirish); oddiy ishda ortiqcha o‘ylaydi |

Faqat bitta xabar uchun chuqurroq o‘ylash kerak bo‘lsa — xabarga `ultrathink` so‘zini qo‘shing. “Think harder”, “be thorough” kabi iboralar endi kalit so‘z emas — oddiy matn. `/fast` (fast mode) — tezroq chiqish, qimmatroq narx.

## Ruxsat rejimlari

**Vazifasi.** Agent nimani **so‘ramay** bajarishini belgilash — xavfsizlik va tezlik o‘rtasidagi muvozanat.

::: fig Ruxsat rejimlari: har biri nimani so‘ramay bajaradi
<!--dg:perm_modes-->
:::

| Rejim | So‘ramay bajaradi | Qachon |
|---|---|---|
| `default` (Manual) | Ishchi papkadagi fayllarni o‘qish | Notanish repo, har qadamni ko‘rmoqchisiz |
| `acceptEdits` | O‘qish, fayl tahrirlari, `mkdir`, `mv`, `cp` kabi buyruqlar | Diff’ni keyin ko‘rasiz, buyruqlarni esa nazorat qilasiz |
| `plan` | O‘qish (+ klassifikator ma’qullagan buyruqlar) — **tahrir yo‘q** | Katta o‘zgarishdan oldin reja |
| `auto` | Hammasi, fonda klassifikator tekshiruvi bilan | Interaktiv sessiyalarda standart |
| `dontAsk` | Faqat oldindan ruxsat berilganlar; so‘raladigan hamma narsa rad etiladi | Skriptlar, CI |
| `bypassPermissions` | Hammasi (`deny` dan tashqari) | Faqat izolyatsiyalangan konteyner yoki VM |

::: api --permission-mode <rejim> · permissions.defaultMode ¦ CLI · settings.json
Sessiya qaysi rejimda boshlanishini belgilaydi. Tartib (birinchi mos kelgani yutadi): 1) `--permission-mode` yoki `--dangerously-skip-permissions` bayrog‘i; 2) sozlamalardagi `permissions.defaultMode` — lekin loyiha fayllaridagi (`.claude/settings.json`, `.claude/settings.local.json`) `"auto"` va `"bypassPermissions"` **e’tiborga olinmaydi** (begona repo rejimni o‘zi tanlay olmasin); 3) o‘rnatilgan standart — terminal va VS Code’da `auto` (v2.1.283+), `claude -p` va Agent SDK’da `default` (v2.1.302+).

```bash
claude --permission-mode plan        # avval reja
claude -p "…" --permission-mode dontAsk --allowedTools "Read,Bash(npm test)"
```

Sessiya ichida `Shift+Tab`: `default` → `acceptEdits` → `plan` → (yoqilgan bo‘lsa `bypassPermissions`) → (mavjud bo‘lsa `auto`) → `default`. `dontAsk` aylanishda yo‘q.

**Qachon:** loyiha yoki skript uchun rejimni aniq belgilash. **Qachon emas:** `bypassPermissions` ni o‘z kompyuteringizda — Linux va macOS’da `root` yoki `sudo` ostida u umuman rad etiladi.

**Tipik xato:** `.claude/settings.json` ga `"defaultMode": "auto"` yozib, jamoaning hammasida auto bo‘ladi deb kutish — loyiha faylidagi bu qiymat e’tiborsiz qoldiriladi; u shaxsiy (`~/.claude/settings.json`) sozlamada bo‘lishi kerak.
:::

**Reja rejimi.** Agent o‘qiydi, o‘ylaydi va **reja** taklif qiladi; manba fayllarni tahrirlamaydi. Tasdiqlashda: “Ha, auto rejimda davom et”, “Ha, tahrirlarni qo‘lda tasdiqlayman” yoki “Yo‘q, rejalashtirishda davom et”; `Ctrl+G` — rejani muharrirda o‘zingiz tahrirlash. Rejadan chiqish uchun tasdiq oynasida avval `Esc` bosing — u yerda `Shift+Tab` rejani **tasdiqlaydi**.

**Auto rejim klassifikatori.** Avval qoidalar (`allow`/`ask`/`deny`), keyin o‘qish va ishchi papkadagi tahrirlar avtomatik o‘tadi, qolganini alohida model baholaydi. Standart bo‘yicha to‘xtatadi: `curl | bash`, majburiy push, `git reset --hard`, `git clean -fd`, `terraform destroy`, production deploy va migratsiyalar, maxfiy ma’lumotni tashqariga yuborish, IAM yoki repo huquqlarini berish, mavjud fayllarni qaytarib bo‘lmas o‘chirish, tasdiqlanmagan PR’ni merge qilish. Ketma-ket 3 ta (yoki jami 20 ta) bloklashdan keyin auto pauza qiladi va yana so‘ray boshlaydi.

**Himoyalangan yo‘llar.** `.git`, `.vscode`, `.idea`, `.husky`, `.devcontainer`, `.claude` papkalari va `.bashrc`, `.zshrc`, `.npmrc`, `.gitconfig`, `.mcp.json`, `.claude.json`, `.pre-commit-config.yaml` kabi fayllarga yozish `default`/`acceptEdits` da so‘raladi, `auto` da klassifikatorga boradi, `dontAsk` da rad etiladi. Sabab: bu fayllar orqali keyingi sessiyalarga yoki git hook’lariga kod “ekish” mumkin.

## Sessiyalar

Har bir suhbat lokal JSONL faylga yoziladi (`~/.claude/projects/`) va joriy papkaga bog‘langan. Yangi sessiya **toza kontekst** bilan boshlanadi — oldingi suhbatni eslamaydi (doimiy narsalar `CLAUDE.md` va avtomatik xotirada).

| Amal | Qanday | Natija |
|---|---|---|
| Oxirgisini davom ettirish | `claude --continue` (`-c`) | Shu sessiya, shu ID |
| Tanlab davom ettirish | `claude --resume [nom]`, `/resume` | Ro‘yxatdan tanlash |
| Nom berish | `/rename oauth-migration` | Keyin `claude --resume oauth-migration` |
| Tarmoqlash | `/branch`, `--fork-session` | Yangi ID, asl suhbat o‘zgarmaydi |
| Yangidan boshlash | `/clear [nom]` | Bo‘sh kontekst; eskisi nom bilan saqlanadi |
| Parallel ish | `claude -w feature-auth` | Alohida git worktree’da yangi sessiya |

## Checkpoint’lar va orqaga qaytish

Claude Code agent tahrirlagan fayllarning nusxasini har xabarda saqlaydi. `Esc` `Esc` (bo‘sh qatorda) yoki `/rewind` — oldingi xabarni tanlab, **kodni**, **suhbatni** yoki **ikkalasini** o‘sha holatga qaytarish; yoki suhbatning bir qismini xulosaga almashtirish. Bu jasoratli yondashuvni xavfsiz sinashga imkon beradi: ishlamasa — orqaga.

::: warn Diqqat
Checkpoint faqat agentning **o‘z fayl asboblari** (`Edit`, `Write`) qilgan o‘zgarishlarni qaytaradi. `Bash` orqali o‘zgargan fayllar (`sed -i`, `npm run format`, kod generatori), baza, API va deploy — qaytmaydi. Checkpoint git’ning o‘rnini bosmaydi: muhim nuqtalarda commit qiling.
:::

## `.claude/` papkasi

```text
~/.claude/                     # shaxsiy, hamma loyihalar uchun
├── settings.json              # shaxsiy sozlamalar (auto rejim, model, ruxsatlar)
├── CLAUDE.md                  # shaxsiy ko‘rsatmalar
├── skills/<nom>/SKILL.md      # shaxsiy skill’lar
├── agents/<nom>.md            # shaxsiy subagentlar
└── projects/…                 # sessiya transkriptlari (JSONL)

taskflow/                      # loyiha — git’ga commit qilinadi
├── CLAUDE.md                  # jamoa uchun loyiha ko‘rsatmalari
├── CLAUDE.local.md            # shaxsiy, .gitignore’da
├── .mcp.json                  # loyiha MCP serverlari
├── .worktreeinclude           # worktree’ga ko‘chiriladigan gitignore fayllar
└── .claude/
    ├── settings.json          # jamoa ruxsatlari va hook’lari
    ├── settings.local.json    # shaxsiy, .gitignore’da
    ├── rules/*.md             # yo‘lga bog‘liq qoidalar (4-bob)
    ├── skills/<nom>/SKILL.md  # loyiha skill’lari (5–6-boblar)
    └── agents/<nom>.md        # loyiha subagentlari (7-bob)
```

::: rare
- **`/btw`** — joriy ishga aralashmaydigan tezkor savol; tarixga qo‘shilmaydi.
- **`/tui fullscreen`** — miltillamaydigan to‘liq ekranli rejim, `/focus` — faqat oxirgi so‘rov va natija.
- **`/remote-control`**, **`/teleport`**, **`/desktop`** — sessiyani boshqa qurilma yoki interfeysga ko‘chirish.
- **`/statusline`**, **`/keybindings`**, **`/theme`** — interfeysni sozlash.
- **`/voice`** — ovozli kiritish.
:::

## Muqobillar

| Ish usuli | Qachon |
|---|---|
| **Terminal** | Hamma imkoniyatlar, skriptlar, tmux bilan bir nechta oyna |
| **IDE kengaytmasi** | Diff va tanlangan kodni muharrirda ko‘rish muhim bo‘lsa |
| **Desktop ilova** | Bir nechta parallel sessiya, terminalsiz ish |
| **Bulut sessiyasi** | Uzoq vazifa, lokal muhit kerak emas, telefondan kuzatish |

## Tipik xatolar

1. **`sudo` bilan o‘rnatish** — avtomatik yangilanish buziladi.
2. **Ishonch so‘rovini o‘ylamay tasdiqlash** — begona repo hook’lari ishga tushadi.
3. **Hamma narsani `bypassPermissions` da qilish** — xavfli buyruqlarga hech qanday to‘siq yo‘q.
4. **Manual rejimda hamma narsani o‘qimay “Ha” bosish** — o‘ninchi so‘rovdan keyin diqqat yo‘qoladi; auto yoki aniq `allow` qoidalari yaxshiroq.
5. **Reja rejimini ishlatmaslik** — katta o‘zgarish noto‘g‘ri yo‘nalishda boshlanadi.
6. **Bir sessiyada kunlab ishlash** — `/clear` va nomlangan sessiyalar o‘rniga.
7. **Checkpoint’ni git o‘rnida ko‘rish.**
8. **Effort’ni doim `max` da ushlash** — sekin, qimmat, oddiy ishda foydasiz.
9. **`Esc` o‘rniga `Ctrl+C`** — ish to‘xtaydi, lekin keyingi xabaringizni yozish o‘rniga chiqib ketish xavfi.
10. **`.claude/settings.local.json` va `CLAUDE.local.md` ni commit qilish** — shaxsiy ruxsatlar jamoaga tarqaladi.

## Xavfsizlik

- Begona repo’ni ochganda ishonch oynasini o‘qing: loyiha hook’lari — sizning kompyuteringizda bajariladigan kod.
- `bypassPermissions` — faqat izolyatsiyalangan konteyner/VM’da va tarmoq cheklovi bilan.
- Auto rejim — model bahosi, kafolat emas: “hech qachon” qoidalari `deny` va hook’larda (10-bob).
- Sessiya transkriptlari (`~/.claude/projects/`) — agent ko‘rgan hamma narsa, maxfiy ma’lumot ham; saqlash muddatini sozlang, umumiy kompyuterda ehtiyot bo‘ling.
- Binar butunligini tekshirish mumkin: imzolangan `manifest.json` va SHA256 (korporativ muhit uchun).

::: new Claude Code 2026
- **Auto rejim** — interaktiv sessiyalarda standart; reja rejimidan “auto bilan davom et”.
- **Linux paket repozitoriylari** (apt, dnf, apk) — imzolangan, `stable`/`latest` kanallari.
- **`/branch`, `/fork`, `/background`, `claude agents`** — parallel va fondagi ish.
- **`/verify`, `/code-review`, `/batch`, `/goal`** — o‘rnatilgan skill va buyruqlar.
- **`ultrathink`** — bitta xabar uchun chuqur o‘ylash; “think harder” endi kalit so‘z emas.
:::

## Mashqlar

Claude Code’ning ruxsat va sessiya qoidalarini kodda modellashtiramiz.

:::: ex oson | Shift+Tab aylanishi
`nextMode(current, { bypassEnabled = false, autoAvailable = true } = {})` — `Shift+Tab` dan keyingi rejim. Aylanish: `default` → `acceptEdits` → `plan` → `bypassPermissions` (faqat `bypassEnabled`) → `auto` (faqat `autoAvailable`) → `default`. `dontAsk` yoki noma’lum qiymat → `default`.
::: ans
```js
function nextMode(current, { bypassEnabled = false, autoAvailable = true } = {}) {
  const cycle = ['default', 'acceptEdits', 'plan']
  if (bypassEnabled) cycle.push('bypassPermissions')
  if (autoAvailable) cycle.push('auto')
  const i = cycle.indexOf(current)
  return i < 0 ? 'default' : cycle[(i + 1) % cycle.length]
}
```
:::
::::

:::: ex o‘rta | Sessiya qaysi rejimda boshlanadi
`startMode({ flag, skipPermissions, settings, surface, version })`: `settings` — `{ managed, local, project, user }` (har biri `defaultMode` li obyekt yoki `undefined`), `surface` — `'terminal'`, `'vscode'`, `'print'` (`-p`) yoki `'sdk'`, `version` — `'2.1.300'` kabi. Qoidalar: 1) `skipPermissions` → `bypassPermissions`; `flag` → `flag`. 2) Sozlamalar `managed`, `local`, `project`, `user` tartibida — birinchi `defaultMode`; lekin `local` va `project` dagi `auto` va `bypassPermissions` o‘tkazib yuboriladi. 3) Standart: `terminal`/`vscode` va versiya ≥ `2.1.283` → `auto`; aks holda `default`.
::: ans
```js
const cmpVer = (a, b) => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0)
  return 0
}

function startMode({ flag, skipPermissions, settings = {}, surface, version }) {
  if (skipPermissions) return 'bypassPermissions'
  if (flag) return flag
  for (const scope of ['managed', 'local', 'project', 'user']) {
    const m = settings[scope]?.defaultMode
    if (!m) continue
    if ((scope === 'local' || scope === 'project') && (m === 'auto' || m === 'bypassPermissions')) continue
    return m
  }
  if ((surface === 'terminal' || surface === 'vscode') && cmpVer(version, '2.1.283') >= 0) return 'auto'
  return 'default'
}
```
Versiyalarni satr sifatida solishtirmang: `'2.1.300' < '2.1.99'` — `true`, chunki satrlar belgi-belgi solishtiriladi.
:::
::::

:::: ex o‘rta | Himoyalangan yo‘llar
`protectedWrite(path, mode)` — himoyalangan yo‘lga yozish qarori: `null` (himoyalanmagan — oddiy qoidalar), aks holda `default`/`acceptEdits`/`plan` → `'ask'`, `auto` → `'classifier'`, `dontAsk` → `'deny'`, `bypassPermissions` → `'allow'`. Himoyalangan: yo‘lning **papka** qismlaridan biri `PROTECTED_DIRS` da (berilgan) yoki fayl nomi `PROTECTED_FILES` da; istisno — `.claude/worktrees/` ichidagi hamma narsa. Yo‘l `./` bilan boshlanishi mumkin.
::: ans
```js
function protectedWrite(path, mode) {
  const p = path.replace(/^\.\//, '')
  if (p.startsWith('.claude/worktrees/')) return null
  const parts = p.split('/')
  const name = parts.pop()
  const hit = parts.some(d => PROTECTED_DIRS.includes(d)) || PROTECTED_FILES.includes(name)
  if (!hit) return null
  return { default: 'ask', acceptEdits: 'ask', plan: 'ask', auto: 'classifier', dontAsk: 'deny', bypassPermissions: 'allow' }[mode]
}
```
:::
::::

:::: ex oson | Skript uchun buyruq
`headless({ prompt, tools = [], mode, maxTurns, json = false, bare = false, budget })` → `argv` massivi: `'claude'`, keyin `bare` bo‘lsa `'--bare'`, `'-p'`, `prompt`, `tools` bo‘sh bo‘lmasa `'--allowedTools'` va vergul bilan qo‘shilgan ro‘yxat, `mode` bo‘lsa `'--permission-mode'` va qiymat, `maxTurns` bo‘lsa `'--max-turns'` va satr, `budget` bo‘lsa `'--max-budget-usd'` va satr, `json` bo‘lsa `'--output-format'`, `'json'`.
::: ans
```js
function headless({ prompt, tools = [], mode, maxTurns, json = false, bare = false, budget }) {
  const a = ['claude']
  if (bare) a.push('--bare')
  a.push('-p', prompt)
  if (tools.length) a.push('--allowedTools', tools.join(','))
  if (mode) a.push('--permission-mode', mode)
  if (maxTurns != null) a.push('--max-turns', String(maxTurns))
  if (budget != null) a.push('--max-budget-usd', String(budget))
  if (json) a.push('--output-format', 'json')
  return a
}
```
Massiv sifatida qaytarish — shell’ga satr yig‘ishdan xavfsizroq: `prompt` ichidagi qo‘shtirnoq yoki `$()` buyruqqa aylanib ketmaydi (`execFile`/`spawn` bilan ishlating).
:::
::::

::: q
1. Native installer’ning Homebrew va npm’dan asosiy farqi nima?
2. `latest` va `stable` kanallari qachon kerak?
3. `/init`, `/context`, `/compact`, `/clear` va `/rewind` nima qiladi?
4. Ruxsat rejimlarining farqi nimada va qaysi biri qachon to‘g‘ri?
5. Nega loyiha sozlamalaridagi `"defaultMode": "auto"` e’tiborsiz qoldiriladi?
6. Reja rejimi qanday ishlaydi va undan qanday chiqiladi?
7. Checkpoint nimani qaytaradi va nimani qaytara olmaydi?
8. `.claude/` papkasidagi qaysi fayllar commit qilinadi, qaysilari yo‘q?
:::

::: src
- [Claude Code: Advanced setup](https://code.claude.com/docs/en/setup)
- [Claude Code: Commands](https://code.claude.com/docs/en/commands)
- [Claude Code: Interactive mode](https://code.claude.com/docs/en/interactive-mode)
- [Claude Code: Choose a permission mode](https://code.claude.com/docs/en/permission-modes)
- [Claude Code: Checkpointing](https://code.claude.com/docs/en/checkpointing)
- [Claude Code: Manage sessions](https://code.claude.com/docs/en/sessions)
:::
