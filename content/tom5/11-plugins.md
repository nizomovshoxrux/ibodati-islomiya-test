---
num: 11
title: Plugin’lar: skill, agent, hook va MCP’ni jamoaga tarqatish
short: Plugin’lar
en: Plugins and marketplaces — packaging and distributing Claude Code extensions
zone: coral
zonename: Xavfsizlik va jamoa
roadmap: 28-hafta
time: 4–5 soat
versions: Claude Code 2.1.336 · plugin.json · marketplace.json · claude plugin eval
lead: 6–9-boblarda TaskFlow uchun skill’lar, reviewer subagent, hook’lar va MCP sozlamasini yozdik — hammasi bitta repo’ning `.claude/` papkasida. Ikkinchi repo’da ham kerak bo‘lsa-chi? Jamoadagi o‘n kishiga bir xil versiyada, yangilanishlari bilan yetkazish kerak bo‘lsa-chi? Buning uchun **plugin** bor: komponentlar to‘plami, nomi va versiyasi bilan, **marketplace** orqali tarqatiladi va bitta buyruq bilan o‘rnatiladi. Bobda plugin tuzilmasi, `plugin.json`, marketplace, o‘rnatish ko‘lamlari, versiyalar, eval bilan sinash va tashkilot siyosati — oxirida TaskFlow’ning `taskflow-dev` plugin’ini yig‘amiz.
---

## Plugin nima

**Vazifasi.** Claude Code kengaytmalarini (skill, subagent, hook, MCP/LSP server, buyruq, chiqish uslubi) **bitta nomli, versiyali paket** qilib, ko‘p repo va ko‘p odamga tarqatish.

| | `.claude/` (repo ichida) | Plugin |
|---|---|---|
| Qayerda | Shu repo | Istalgan repo, hamma loyihalarda (`user` ko‘lami) |
| Nomlar | `/deploy`, `reviewer` | `/taskflow-dev:deploy`, `taskflow-dev:reviewer` (nomlar fazosi) |
| Versiya | Repo commit’i | `version`, yangilanishlar, marketplace |
| Sozlash | Qo‘lda `settings.json` | `userConfig` — o‘rnatishda so‘raladi, sirlar xavfsiz omborda |
| Qachon | Bitta loyihaga xos qoidalar | Bir nechta repo, jamoa, ommaga tarqatish |

Qoida: avval `.claude/` da yozing va sinang; ikkinchi joyda kerak bo‘lganda — plugin’ga ko‘chiring.

::: fig Plugin anatomiyasi: papka → komponentlar → Claude Code
<!--dg:plugin_anatomy-->
:::

## Tuzilma

```text
taskflow-dev/
├── .claude-plugin/
│   └── plugin.json          # manifest (ixtiyoriy, lekin tavsiya)
├── skills/
│   ├── prisma-migrate/SKILL.md
│   └── api-endpoint/SKILL.md
├── agents/
│   └── reviewer.md
├── hooks/
│   └── hooks.json           # { "hooks": { ... } } o‘rami bilan
├── scripts/
│   └── protect-files.sh
├── .mcp.json                # MCP serverlar
├── .lsp.json                # til serverlari (ixtiyoriy)
├── bin/                     # Bash PATH’iga qo‘shiladi
└── evals/                   # claude plugin eval holatlari
```

Faqat `plugin.json` `.claude-plugin/` ichida; qolgan hammasi plugin **ildizida**. Plugin ildizidagi `CLAUDE.md` kontekstga **yuklanmaydi** — ko‘rsatmalarni skill’ga qo‘ying. `commands/` — eski format; yangi plugin’larda `skills/`.

## plugin.json

::: api .claude-plugin/plugin.json ¦ plugin manifest
Plugin metadatasi, standart joydan tashqaridagi komponentlar va o‘rnatishda so‘raladigan sozlamalar. Yagona majburiy maydon — `name`.

```json
{
  "name": "taskflow-dev",
  "version": "1.2.0",
  "description": "TaskFlow: Prisma migratsiyalari, API endpoint skill’lari, reviewer va himoya hook’lari",
  "author": { "name": "TaskFlow jamoasi", "email": "dev@taskflow.uz" },
  "repository": "https://github.com/taskflow-uz/claude-plugins",
  "license": "MIT",
  "keywords": ["nestjs", "prisma", "review"],
  "agents": ["./agents/reviewer.md"],
  "mcpServers": {
    "taskflow": {
      "type": "http",
      "url": "https://mcp.taskflow.uz/mcp",
      "headers": { "Authorization": "Bearer ${user_config.taskflow_token}" }
    }
  },
  "userConfig": {
    "taskflow_token": { "type": "string", "title": "TaskFlow token", "description": "Faqat o‘qish huquqli API token", "sensitive": true }
  }
}
```

**Qachon:** metadata (versiya, muallif), komponent standart papkadan tashqarida, `userConfig`, inline MCP yoki hook. **Qachon emas:** faqat `skills/` dan iborat oddiy plugin — manifestsiz ham yuklanadi (nom marketplace yozuvidan yoki papkadan olinadi).

**Tipik xato:** yo‘lni `agents/reviewer.md` deb yozish — hamma komponent yo‘li `./` bilan boshlanishi shart; `..` bilan plugin’dan tashqariga chiqish taqiqlangan.
:::

**`name`** — kebab-case; `claude-`, `anthropic-`, `cc-plugin-` bilan boshlanadigan yoki `claude-code` kabi nomlar band (Anthropic’niki bo‘lib ko‘rinmasin). Hamma komponent shu nom ostida: `taskflow-dev:reviewer`.

**`version`** — o‘rnatilgan foydalanuvchilarni shu versiyada ushlab turadi, siz o‘zgartirmaguningizcha. Versiyasiz plugin har commit’da yangilanadi.

**Komponent kalitlari standart papka bilan qanday ishlaydi:**

- **Almashtiradi:** `commands`, `agents`, `outputStyles` — kalit berilsa, standart papka skanerlanmaydi (`"agents": ["./agents/", "./extra/x.md"]` — ikkalasi).
- **Qo‘shadi:** `skills` — `skills/` baribir skanerlanadi.
- **Birlashtiradi:** `hooks`, `mcpServers`, `lspServers` — avval standart fayl, keyin manifest.

**Yo‘l o‘zgaruvchilari:**

| O‘zgaruvchi | Qiymati | Nima uchun |
|---|---|---|
| `${CLAUDE_PLUGIN_ROOT}` | O‘rnatilgan versiyaning absolyut yo‘li | Plugin ichidagi skript va fayllar; yangilanishda **o‘zgaradi** — holat yozmang |
| `${CLAUDE_PLUGIN_DATA}` | `~/.claude/plugins/data/<id>/` | `node_modules`, kesh — yangilanishlardan keyin ham saqlanadi |
| `${CLAUDE_PROJECT_DIR}` | Loyiha ildizi | Loyihadagi fayllar |

Hook buyrug‘ida yo‘lni qo‘shtirnoqqa oling: `"\"${CLAUDE_PLUGIN_ROOT}\"/scripts/protect-files.sh"` — bo‘sh joyli yo‘l bitta argument bo‘lib qoladi.

**`userConfig`** — plugin yoqilganda Claude Code foydalanuvchidan so‘raydi; maydonlar: `type` (`string`, `number`, `boolean`, `directory`, `file`), `title`, `description` (uchalasi majburiy), `required`, `default`, `options`, `sensitive`, `min`/`max`. `sensitive: true` — qiymat yashirin kiritiladi va `settings.json` ga emas, OS’ning xavfsiz omboriga yoziladi. Ishlatish: MCP/LSP konfiguratsiyasi va skill matnida `${user_config.KEY}`, hook jarayonida `CLAUDE_PLUGIN_OPTION_<KEY>` muhit o‘zgaruvchisi. Shell orqali ishlaydigan hook `command` ida `${user_config.*}` **rad etiladi** (shell qiymatni qayta tahlil qilib, in’ektsiyaga yo‘l ochardi) — `args` li exec-shakl yoki muhit o‘zgaruvchisidan foydalaning.

## Mahalliy ishlab chiqish

```bash
claude plugin validate ./taskflow-dev --strict   # manifest, yo‘llar, MCP yozuvlari; ogohlantirish = xato
claude --plugin-dir ./taskflow-dev               # o‘rnatmasdan bitta sessiyaga yuklash
# sessiya ichida, fayllarni o‘zgartirgandan keyin:
/reload-plugins
claude plugin details taskflow-dev               # har sessiyaga qancha token qo‘shadi
```

`claude plugin validate` — yagona ishonchli tekshiruv: `Validation passed`, `… with warnings` (noma’lum maydon, versiya yoki tavsif yo‘q, kebab-case emas) yoki `Validation failed` (tur xatosi, mavjud bo‘lmagan yoki plugin’dan chiqadigan yo‘l, `userConfig` dagi noma’lum kalit). CI’da `--strict` bilan ishlating.

## Marketplace

**Vazifasi.** Plugin’lar katalogi: qaysi plugin’lar bor va ularni **qayerdan** olish kerak.

::: fig Muallifdan foydalanuvchigacha: marketplace, o‘rnatish ko‘lami, yangilanish
<!--dg:plugin_flow-->
:::

::: api .claude-plugin/marketplace.json ¦ marketplace manifest
Marketplace repo’sining `.claude-plugin/marketplace.json` fayli. Majburiy: `name`, `owner.name`, `plugins` (har yozuvda `name` va `source`).

```json
{
  "name": "taskflow-plugins",
  "owner": { "name": "TaskFlow jamoasi", "email": "dev@taskflow.uz" },
  "description": "TaskFlow ishlab chiqish plugin’lari",
  "plugins": [
    { "name": "taskflow-dev", "source": "./plugins/taskflow-dev", "description": "Skill’lar, reviewer, hook’lar, MCP" },
    {
      "name": "formatter",
      "description": "Prettier va ESLint hook’lari",
      "source": { "source": "github", "repo": "taskflow-uz/formatter-plugin", "ref": "v2.0.0", "sha": "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0" }
    }
  ]
}
```

**Qachon:** jamoa yoki tashkilot uchun plugin’lar ro‘yxati; bitta repo — bir nechta plugin. **Qachon emas:** bitta plugin’ni bir marta sinash — `--plugin-dir` yetarli.

**Tipik xato:** nisbiy manbani `plugins/x` deb yozish (`./` kerak) yoki marketplace’ni faqat `marketplace.json` URL’i bilan qo‘shib, nisbiy manbalar ishlashini kutish — URL manbasida plugin fayllari yo‘q, `github`/`git-subdir` manba bering.
:::

**Plugin manbalari:**

| Tur | Maydonlar | Qachon |
|---|---|---|
| Nisbiy yo‘l | `"./plugins/x"` | Plugin marketplace repo’sining o‘zida |
| `github` | `repo`, `ref`, `sha` | Alohida GitHub repo |
| `url` | `url`, `ref`, `sha` | Istalgan git (GitLab, Azure DevOps) |
| `git-subdir` | `url`, `path` | Boshqa repo’ning bitta papkasi (monorepo) |
| `npm` | `package`, `version`, `registry` | npm paketi (install skriptlari **ishlamaydi**) |
| `archive` | `url`, `sha256` | HTTPS zip |

`sha` (40 belgi) — aniq commit’ga mahkamlash: ko‘rib chiqqan kodingiz o‘rnatiladi, branch keyin o‘zgarsa ham.

**Band nomlar.** `claude-plugins-official`, `claude-code-plugins`, `anthropic-plugins`, `agent-skills` va ularga o‘xshash (`official-claude-plugins`, ASCII bo‘lmagan belgili) nomlar, `claudeai-` bilan boshlanadiganlar — rasmiy marketplace’ni soxtalashtirmaslik uchun.

## O‘rnatish va ko‘lamlar

```bash
# sessiya ichida
/plugin                                              # Discover · Installed · Marketplaces · Errors
/plugin marketplace add taskflow-uz/claude-plugins   # GitHub owner/repo (#ref bilan mahkamlash mumkin)
/plugin install taskflow-dev@taskflow-plugins        # tafsilotlar → ko‘lamni tanlash
# shell’dan (skriptlar, CI)
claude plugin marketplace add taskflow-uz/claude-plugins
claude plugin install taskflow-dev@taskflow-plugins --scope project
claude plugin list · claude plugin disable … · claude plugin uninstall …
```

Rasmiy `claude-plugins-official` marketplace’i birinchi interaktiv sessiyada avtomatik qo‘shiladi. O‘rnatishdan oldin tafsilotlar oynasi **nima o‘rnatilishini** (skill, agent, hook, MCP/LSP serverlar) va rasmiy plugin’lar uchun kontekst narxini ko‘rsatadi — uni o‘qing.

| Ko‘lam | Qayerga yoziladi (`enabledPlugins`) | Kim uchun |
|---|---|---|
| `user` | `~/.claude/settings.json` | Siz, hamma loyihalarda |
| `project` | `.claude/settings.json` (git) | Repo’dagi hamma |
| `local` | `.claude/settings.local.json` | Siz, shu repo’da |
| `managed` | Tashkilot sozlamasi | Hamma; o‘chirib bo‘lmaydi |

Ustuvorlik: `local` > `project` > `user`. Jamoa uchun loyiha `settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "taskflow-plugins": { "source": { "source": "github", "repo": "taskflow-uz/claude-plugins" } }
  },
  "enabledPlugins": { "taskflow-dev@taskflow-plugins": true }
}
```

::: warn Diqqat
`enabledPlugins` ni commit qilish plugin’ni hamkasblar uchun **yoqadi**, lekin ularning kompyuteriga **yuklamaydi**: har kim bir marta `claude plugin install taskflow-dev@taskflow-plugins --scope project` ishlatishi kerak (yoki ishonch oynasida taklifni qabul qiladi).
:::

## Versiyalar va yangilanishlar

- **Avto-yangilanish**: rasmiy marketplace’lar va claude.ai’dan qo‘shilganlar uchun **yoqilgan**, qolgan hamma (jamoa, uchinchi tomon, lokal) uchun **o‘chiq**. `/plugin` → Marketplaces → yoqish/o‘chirish.
- Yangilanish kelganda: `Plugin updated: <name> · Run /reload-plugins to apply`.
- Qo‘lda: `claude plugin update taskflow-dev@taskflow-plugins`; marketplace bo‘yicha — `/plugin` → Marketplaces → **Update marketplace**.
- `dependencies` — boshqa plugin’lar kerak bo‘lsa: `"dependencies": ["formatter"]` (o‘sha marketplace’dan) yoki `"name@marketplace"`; o‘rnatishda birga o‘rnatiladi.
- Mahkamlash: marketplace manbasida `ref` — commit SHA, plugin yozuvida `sha`.

## Plugin’ni sinash: `claude plugin eval`

**Vazifasi.** Plugin haqiqatan **yordam beryaptimi** — va yangi versiya yoki yangi model uni buzmadimi — raqam bilan bilish.

```text
taskflow-dev/evals/
├── migration-safe/
│   ├── prompt.md          # frontmatter: max_turns, allowed_tools; tana — foydalanuvchi so‘rovi
│   └── graders/
│       ├── criteria.md    # type: llm — PASS/FAIL mezonlari
│       └── skill-fired.md # type: tool_used — skill chaqirildimi
└── ignores-unrelated/ …
```

```markdown
---
type: tool_used
tool: Skill
input_match: '"skill"\s*:\s*"(?:[\w-]+:)?prisma-migrate"'
---
```

Har holat standart bo‘yicha **3 marta** ishlaydi (agent deterministik emas); run bahosi — o‘tgan grader’lar ulushi (`weight` bilan), holat bahosi — o‘rtacha. Har holat **plugin’siz** ham ishlatiladi: `WITH`, `W/OUT` va `Δ` — plugin qo‘shgan foyda. Skill chaqirilganini tekshiruvchi grader’lar `Δ` ni sun’iy oshirmasligi uchun hisobdan chiqariladi (faqat ko‘rsatkich).

| Grader | Nimani tekshiradi | Narx |
|---|---|---|
| `regex` | Javob, transkript yoki fayl matnida naqsh (`match: not_contains`, `count:N`) | Bepul |
| `tool_used` | Asbob chaqiruvlari soni (`min`/`max`, `input_match`) | Bepul |
| `tool_order` | Bir asbob boshqasidan oldin chaqirilganmi | Bepul |
| `file_exists` | Run davomida fayl yaratildimi | Bepul |
| `llm` | Hakam model rubrika bo‘yicha (3 ovozdan 2) | Pullik |
| `baseline` | Namuna transkriptdan yomon emasmi | Pullik |

```bash
claude plugin eval init                   # Claude holatlarni taklif qiladi va yozadi
claude plugin eval . --trust-plugin --json results.json --threshold 0.8 \
  --model claude-sonnet-5-5 --judge-model claude-haiku-5-5 --no-publish --max-cost-usd 20
```

CI’da: exit `0` — hamma holat `--threshold` dan yuqori; `1` — biror holat past yoki yuklanmadi; `2` — xarajat chegarasi. Modelni mahkamlang — aks holda model yangilanishi plugin regressiyasidek ko‘rinadi. 6-bobdagi skill-creator eval’lari bilan farq: u **bitta skill**ni suhbat ichida takrorlaydi, `plugin eval` — butun plugin’ni izolyatsiyalangan sessiyalarda, CI darvozasi sifatida.

## Tashkilot

| Kalit (managed) | Nima qiladi |
|---|---|
| `enabledPlugins` | Majburiy plugin’lar — foydalanuvchi o‘chira olmaydi |
| `extraKnownMarketplaces` | Marketplace’ni hamma uchun oldindan ro‘yxatga olish |
| `strictKnownMarketplaces` | Faqat ro‘yxatdagi marketplace’lar (`{"source": "github", "repo": "taskflow-uz/*"}`, `hostPattern`) |
| `blockedMarketplaces` | Taqiqlangan manbalar |
| `disableCommandPluginSources` | `command` turidagi manbalarni o‘chirish |

claude.ai’da tashkilot yoqqan plugin’lar Claude Code’ga **sinxronlanadi** (`<name>@synced`) — terminal, desktop va bulut sessiyalarida bir xil to‘plam.

## TaskFlow: `taskflow-dev` plugin’i

6–9-boblardagi `.claude/` ni plugin’ga ko‘chiramiz:

| Komponent | Qayerdan | Plugin’da |
|---|---|---|
| `prisma-migrate`, `api-endpoint` skill’lari | 6-bob | `skills/` |
| `reviewer` subagenti | 7-bob | `agents/reviewer.md` → `taskflow-dev:reviewer` |
| Himoya va formatlash hook’lari | 8-bob | `hooks/hooks.json`, `scripts/` — `${CLAUDE_PLUGIN_ROOT}` bilan |
| `taskflow` MCP serveri | 9-bob | `plugin.json` → `mcpServers`, token — `userConfig` |
| Eval’lar | shu bob | `evals/` |

Repo’ga xos narsalar (`CLAUDE.md`, loyiha `permissions`, `.claude/rules/`) plugin’ga **kirmaydi** — ular loyihaning o‘zida qoladi. Plugin — umumiy “qanday ishlaymiz”, loyiha — “bu repo nimasi bilan alohida”.

::: rare
- **LSP serverlari** (`.lsp.json`) — agentga “go to definition” va tahrirdan keyingi diagnostikani beradi; rasmiy til plugin’lari bor.
- **Monitors** (`experimental.monitors`) — fonda ishlaydigan buyruq (deploy holati), hodisalar haqida xabar beradi.
- **`bin/`** — fayllar Bash `PATH` iga qo‘shiladi; claude.ai va Cowork bunday plugin’ni o‘rnatmaydi.
- **Output styles, themes, workflows** — javob uslubi, interfeys mavzusi, JS workflow’lar.
- **Mod’lar** — Claude Code ichida o‘z kodini ishga tushiradigan plugin’lar (panel, ruxsat qarori `tool.check`): eng kuchli va eng xavfli tur.
- **`channels`** — chat ilovasidan xabarlarni sessiyaga olib keluvchi MCP ko‘prigi.
:::

## Muqobillar

| Yo‘l | Qachon plugin o‘rniga |
|---|---|
| Repo’dagi `.claude/` | Bitta loyiha, tarqatish kerak emas |
| `~/.claude/skills/`, `~/.claude/agents/` | Faqat o‘zingiz uchun, hamma loyihalarda |
| claude.ai’ga skill yuklash | Claude ilovasi va API’da ham ishlatish (Agent Skills standarti) |
| `AGENTS.md` + skill’lar papkasi | Bir nechta agent vositasi (Codex, Cursor) uchun umumiy |
| Managed sozlamalar | Faqat siyosat (ruxsatlar, hook’lar) — komponent emas |

## Tipik xatolar

1. **Komponentlarni `.claude-plugin/` ichiga qo‘yish** — u yerda faqat `plugin.json`.
2. **Yo‘llar `./` siz yoki `..` bilan.**
3. **`commands` kalitini berib, `commands/` papkasi ham yuklanadi deb kutish** — kalit almashtiradi.
4. **`${CLAUDE_PLUGIN_ROOT}` ga holat yozish** — yangilanishda yo‘qoladi; `${CLAUDE_PLUGIN_DATA}`.
5. **Token’ni `plugin.json` ga yozish** — `userConfig` + `sensitive: true`.
6. **Versiyani o‘zgartirmasdan chiqarish** — foydalanuvchilar eski versiyada qoladi.
7. **`enabledPlugins` commit qilinsa hamkasblarda o‘rnatiladi deb o‘ylash.**
8. **Plugin’ga loyihaga xos qoidalarni tiqish** — u boshqa repo’larda zarar qiladi.
9. **Eval’siz “yaxshilash”** — skill tavsifini o‘zgartirib, trigger yomonlashganini bilmaslik.
10. **Notanish marketplace’dan o‘qimay o‘rnatish.**

## Xavfsizlik

- Plugin — siz bilan bir xil huquqda ishlaydigan kod: hook’lar, MCP stdio serverlar, `bin/` fayllari, skill skriptlari. O‘rnatishdan oldin “Will install” ro‘yxatini va fayllarni o‘qing.
- Anthropic rasmiy marketplace’dagi plugin’larni ko‘rib chiqadi, lekin **har bir MCP serverni audit qilmaydi**; uchinchi tomon marketplace — o‘z javobgarligingizda.
- Jamoa marketplace’i: `sha` bilan mahkamlash, PR orqali yangilash, `claude plugin validate --strict` va `plugin eval` CI’da.
- Tashkilot: `strictKnownMarketplaces` + majburiy `enabledPlugins` — hamma bir xil, tekshirilgan to‘plamda.
- npm manbasi install skriptlarini ishga tushirmaydi — lekin plugin’ning o‘z hook’lari baribir kod.

::: new Plugin’lar 2026
- **`claude plugin eval`** (v2.1.269+) — holatlar, grader’lar, plugin’siz baseline va `Δ`, CI exit kodlari.
- **`userConfig.options`**, `/config` qatorlari; `sensitive` qiymatlar xavfsiz omborda.
- **Yangi manbalar**: `archive` (sha256), `command`, `git-subdir` partial clone.
- **claude.ai sinxronizatsiyasi** (`@synced`) va `--claudeai` marketplace’lari.
- **`claude plugin details`** — kontekst narxi; “Not used recently” ro‘yxati.
- **`engines`** — qaysi Claude Code versiyalari qo‘llab-quvvatlanadi (v2.1.323+).
:::

## Mashqlar

:::: ex o‘rta | plugin.json
`taskflow-dev` uchun `plugin.json`: `name` — kebab-case va `claude-`/`anthropic-` bilan boshlanmaydi; `version` — `X.Y.Z`; `description` va `author.name`; `userConfig.taskflow_token` — `type: "string"`, `title`, `description`, `sensitive: true`; `mcpServers.taskflow` — `type: "http"`, `https://` URL, `Authorization` — `Bearer ${user_config.taskflow_token}`; `hooks.PreToolUse` — `Edit|Write` matcher’i, buyruq `"${CLAUDE_PLUGIN_ROOT}"/…` (qo‘shtirnoq ichida); `agents` yo‘llari `./` bilan, `..` siz.
::: ans
```json
{
  "name": "taskflow-dev",
  "version": "1.2.0",
  "description": "TaskFlow: skill’lar, reviewer, himoya hook’lari va MCP",
  "author": { "name": "TaskFlow jamoasi" },
  "agents": ["./agents/reviewer.md"],
  "hooks": {
    "PreToolUse": [
      { "matcher": "Edit|Write",
        "hooks": [{ "type": "command", "command": "\"${CLAUDE_PLUGIN_ROOT}\"/scripts/protect-files.sh" }] }
    ]
  },
  "mcpServers": {
    "taskflow": {
      "type": "http",
      "url": "https://mcp.taskflow.uz/mcp",
      "headers": { "Authorization": "Bearer ${user_config.taskflow_token}" }
    }
  },
  "userConfig": {
    "taskflow_token": { "type": "string", "title": "TaskFlow token", "description": "Faqat o‘qish huquqli API token", "sensitive": true }
  }
}
```
:::
::::

:::: ex qiyin | Manifest validatori
`validateManifest(m)` → `{ errors, warnings }` (Claude Code qoidalarining qismi). **Xatolar:** `name` yo‘q → `'name: majburiy'`; bo‘sh joy, `@`, `:`, `/`, `\` → `'name: noto‘g‘ri belgi'`; band nom (`claude-`, `anthropic-`, `anthropics-`, `cc-plugin-` bilan boshlanadi yoki `claude`, `anthropic`, `anthropics`, `claude-code`, `claude-mods` ga teng; katta-kichik harf farqsiz) → `'name: band nom'`; `PATH_KEYS` dagi kalitning satr qiymati (yoki massiv elementi) `./` bilan boshlanmasa (`skills` uchun `.`, `mcpServers` uchun `https://` ham mumkin) → `` `${key}: ./ kerak (${p})` ``, `..` bo‘lsa → `` `${key}: .. taqiqlangan (${p})` ``; `userConfig` opsiyasida noma’lum kalit → `` `userConfig.${o}.${k}: noma’lum kalit` ``, `type`/`title`/`description` yo‘q → `` `userConfig.${o}.${k}: majburiy` ``, `type` ro‘yxatda emas → `` `userConfig.${o}.type: noto‘g‘ri` ``. **Ogohlantirishlar:** `name` kebab-case emas → `'name: kebab-case emas'`; `version`, `description`, `author` yo‘q → `'<kalit>: yo‘q'`; `KNOWN` da bo‘lmagan yuqori kalit → `` `${k}: noma’lum maydon` ``. `KNOWN`, `PATH_KEYS`, `UC_KEYS`, `UC_TYPES` — “Yordamchi kod”da.
::: ans
```js
const RESERVED_PREFIX = ['claude-', 'anthropic-', 'anthropics-', 'cc-plugin-']
const RESERVED = ['claude', 'anthropic', 'anthropics', 'claude-code', 'claude-mods']

function validateManifest(m) {
  const errors = [], warnings = []
  const n = m.name
  if (!n) errors.push('name: majburiy')
  else {
    if (/[\s@:/\\]/.test(n)) errors.push('name: noto‘g‘ri belgi')
    const l = n.toLowerCase()
    if (RESERVED.includes(l) || RESERVED_PREFIX.some(p => l.startsWith(p))) errors.push('name: band nom')
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(n)) warnings.push('name: kebab-case emas')
  }
  for (const k of ['version', 'description', 'author']) if (m[k] == null) warnings.push(`${k}: yo‘q`)
  for (const k of Object.keys(m)) if (!KNOWN.includes(k)) warnings.push(`${k}: noma’lum maydon`)
  for (const key of PATH_KEYS) {
    const v = m[key]
    const list = typeof v === 'string' ? [v] : Array.isArray(v) ? v.filter(x => typeof x === 'string') : []
    for (const p of list) {
      if (p.includes('..')) errors.push(`${key}: .. taqiqlangan (${p})`)
      else if (!p.startsWith('./') && !(key === 'skills' && p === '.') && !(key === 'mcpServers' && p.startsWith('https://'))) errors.push(`${key}: ./ kerak (${p})`)
    }
  }
  for (const [o, opt] of Object.entries(m.userConfig || {})) {
    for (const k of Object.keys(opt)) if (!UC_KEYS.includes(k)) errors.push(`userConfig.${o}.${k}: noma’lum kalit`)
    for (const k of ['type', 'title', 'description']) if (opt[k] == null) errors.push(`userConfig.${o}.${k}: majburiy`)
    if (opt.type != null && !UC_TYPES.includes(opt.type)) errors.push(`userConfig.${o}.type: noto‘g‘ri`)
  }
  return { errors, warnings }
}
```
Noma’lum **yuqori** maydon — faqat ogohlantirish (olib tashlanadi, plugin yuklanadi), `userConfig` ichidagisi esa xato (qat’iy obyekt): xato kalit sir saqlash yoki tekshiruvni jimgina o‘chirib qo‘ymasligi uchun.
:::
::::

:::: ex o‘rta | marketplace.json
`taskflow-plugins` marketplace’i: `name` — harf/raqam bilan boshlanadi, faqat harf, raqam, `.`, `_`, `-`; band nom emas (`claude-plugins-official`, `claude-code-plugins`, `anthropic-plugins`, `agent-skills`) va `claudeai-` bilan boshlanmaydi. `owner.name` bor. Kamida ikki plugin, har birida `name` va `description`: biri nisbiy `./plugins/taskflow-dev` manbali, biri `github` manbali — `repo` `egasi/nomi` shaklida va 40 belgili kichik harfli hex `sha`. Nisbiy manbalar `./` bilan va `..` siz.
::: ans
```json
{
  "name": "taskflow-plugins",
  "owner": { "name": "TaskFlow jamoasi" },
  "description": "TaskFlow ishlab chiqish plugin’lari",
  "plugins": [
    { "name": "taskflow-dev", "source": "./plugins/taskflow-dev", "description": "Skill’lar, reviewer, hook’lar, MCP" },
    { "name": "formatter", "description": "Prettier va ESLint hook’lari",
      "source": { "source": "github", "repo": "taskflow-uz/formatter-plugin", "sha": "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0" } }
  ]
}
```
:::
::::

:::: ex o‘rta | Qaysi plugin’lar yoqilgan
`resolveEnabled({ installed, user = {}, project = {}, local = {}, managed = {} })` — `installed`: `[{ id, defaultEnabled?, dependencies? }]` (`id` — `nom@marketplace`), ko‘lamlar — `{ id: true|false }`. Har plugin uchun: `managed` da qiymat bo‘lsa — u; aks holda `local` > `project` > `user`; hech qayerda bo‘lmasa — `defaultEnabled` (standart `true`). Yoqilgan plugin’ning `dependencies` dagi plugin’i hech qaysi ko‘lamda aniq berilmagan bo‘lsa — `defaultEnabled: false` bo‘lsa ham yoqiladi. Qaytaradi `{ enabled, missing }` — `enabled`: yoqilgan o‘rnatilganlar, `missing`: biror ko‘lamda yakuniy qiymati `true`, lekin o‘rnatilmagan; ikkalasi alifbo tartibida.
::: ans
```js
function resolveEnabled({ installed, user = {}, project = {}, local = {}, managed = {} }) {
  const order = [managed, local, project, user]
  const explicit = id => { for (const s of order) if (id in s) return s[id]; return undefined }
  const on = new Set()
  for (const p of installed) {
    const v = explicit(p.id)
    if (v === undefined ? p.defaultEnabled !== false : v) on.add(p.id)
  }
  for (const p of installed) if (on.has(p.id)) for (const d of p.dependencies || []) {
    if (explicit(d) === undefined && installed.some(x => x.id === d)) on.add(d)
  }
  const ids = new Set(order.flatMap(s => Object.keys(s)))
  const missing = [...ids].filter(id => explicit(id) === true && !installed.some(p => p.id === id))
  return { enabled: [...on].sort(), missing: missing.sort() }
}
```
`missing` — “project sozlamasida yoqilgan, lekin o‘rnatilmagan” holati: Claude Code buni ogohlantirish bilan ko‘rsatadi va o‘rnatishni taklif qiladi.
:::
::::

:::: ex o‘rta | Eval bahosi
`scoreCase({ with: runsW, without: runsWo }, { threshold = 1 } = {})` — har run — grader natijalari massivi `{ passed, weight = 1, scored = true }`. Run bahosi: `scored !== false` grader’lar ichida o‘tganlar og‘irligi / jami og‘irlik; run’dagi **hamma** grader `scored: false` bo‘lsa — hammasi hisoblanadi; grader yo‘q run — 0. Holat bahosi — run’lar o‘rtachasi. Qaytaradi `{ with, without, delta, pass }`: `with` va `without` 3 xonagacha yaxlitlangan (`Math.round(x * 1000) / 1000`), `delta` — ularning ayirmasi (yana yaxlitlangan), `without` berilmagan yoki bo‘sh bo‘lsa — `without` va `delta` `null`; `pass` — `with >= threshold`.
::: ans
```js
const r3 = x => Math.round(x * 1000) / 1000

function runScore(graders) {
  if (!graders.length) return 0
  const scored = graders.filter(g => g.scored !== false)
  const use = scored.length ? scored : graders
  const total = use.reduce((s, g) => s + (g.weight ?? 1), 0)
  const got = use.filter(g => g.passed).reduce((s, g) => s + (g.weight ?? 1), 0)
  return total ? got / total : 0
}

function scoreCase({ with: runsW = [], without: runsWo } = {}, { threshold = 1 } = {}) {
  const mean = runs => runs.length ? runs.reduce((s, r) => s + runScore(r), 0) / runs.length : 0
  const w = r3(mean(runsW))
  const wo = runsWo && runsWo.length ? r3(mean(runsWo)) : null
  return { with: w, without: wo, delta: wo === null ? null : r3(w - wo), pass: w >= threshold }
}
```
`Δ` — eng foydali raqam: 1.0 ga 1.0 bo‘lsa, plugin hech narsa qo‘shmayapti; manfiy bo‘lsa — u agentni chalg‘ityapti (yoki hakam rubrikasi formatga haddan tashqari qattiq).
:::
::::

::: q
1. `.claude/` papkasi va plugin o‘rtasidagi asosiy farqlar nima va qachon plugin’ga o‘tasiz?
2. Plugin papkasining tuzilmasi qanday va `.claude-plugin/` ichida nima turadi?
3. `${CLAUDE_PLUGIN_ROOT}` va `${CLAUDE_PLUGIN_DATA}` farqi nima?
4. `userConfig` dagi `sensitive: true` nima qiladi va nega shell hook’da `${user_config.*}` rad etiladi?
5. Marketplace’da plugin manbasi turlari qaysilar va `sha` nima uchun?
6. `user`, `project`, `local` ko‘lamlari qayerga yoziladi va qaysi biri ustun?
7. `claude plugin eval` da `WITH`, `W/OUT` va `Δ` nimani anglatadi?
8. Plugin o‘rnatishdan oldin nimalarni tekshirasiz va tashkilot buni qanday nazorat qiladi?
:::

::: src
- [Claude Code: Plugins overview](https://code.claude.com/docs/en/plugins/overview)
- [Claude Code: Plugin manifest reference](https://code.claude.com/docs/en/plugins/manifest-reference)
- [Claude Code: Marketplace reference](https://code.claude.com/docs/en/plugins/marketplace-reference)
- [Claude Code: Install and manage plugins](https://code.claude.com/docs/en/plugins/install)
- [Claude Code: Test plugins with evals](https://code.claude.com/docs/en/plugin-evals)
- [Anthropic: claude-plugins-official (GitHub)](https://github.com/anthropics/claude-plugins-official)
:::
