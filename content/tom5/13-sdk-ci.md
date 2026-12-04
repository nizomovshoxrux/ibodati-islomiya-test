---
num: 13
title: Agent SDK va CI: Claude Code’ni skript, pipeline va o‘z ilovangizda ishlatish
short: Agent SDK va CI
en: Headless Claude Code, GitHub Actions and the Claude Agent SDK
zone: navy
zonename: Sifat va avtomatlashtirish
roadmap: 28-hafta
time: 5–6 soat
versions: Claude Code 2.1.336 · claude -p · claude-code-action@v1 · @anthropic-ai/claude-agent-sdk
lead: Hozirgacha agent bilan suhbatlashdik. Lekin uning eng katta foydasi ko‘pincha **siz yo‘q paytda** keladi: har PR’da review, har yangi issue’da tahlil, tunda bog‘liqliklarni yangilash, yuzlab fayllarni bir xil usulda migratsiya qilish. Buning uchun uch vosita bor: `claude -p` (skript va CI), GitHub Actions (`@claude` va avtomatik workflow’lar) va **Claude Agent SDK** — Claude Code siklini o‘z TypeScript yoki Python ilovangizga qo‘shish. Bobda ularning har biri, ruxsatlar va xarajat nazorati, va eng muhimi — nazoratsiz agentni xavfsiz qilish.
---

## Uch yo‘l

**Vazifasi.** Vazifaga mos darajani tanlash: bitta buyruq, CI workflow yoki to‘liq dastur.

| Yo‘l | Nima | Qachon |
|---|---|---|
| **`claude -p`** | Claude Code’ni bir marta ishga tushirib, natijani stdout’ga | Shell skript, git hook, `package.json` skripti, oddiy CI qadami |
| **GitHub Actions** | `anthropics/claude-code-action@v1` — workflow ichida Claude Code | `@claude` izohlari, PR/issue hodisalari, jadval |
| **Agent SDK** | `query()` — Claude Code sikli kutubxona sifatida | O‘z ilovangiz: ichki bot, triage xizmati, maxsus asboblar va UI |
| **Claude API** (4-tom) | Messages API — siklni o‘zingiz yozasiz | Kod agenti kerak emas: chat, RAG, strukturali chiqish |

Uchalasining ostida **bir xil** sikl, asboblar, ruxsat tizimi va hook’lar — 1–12-boblarda o‘rganganingizning hammasi shu yerda ham amal qiladi.

## Headless: `claude -p`

::: api claude -p "<prompt>" [flag’lar] ¦ Claude Code CLI
Claude Code’ni interaktiv interfeyssiz bir marta ishga tushiradi: prompt (va stdin) → agent sikli → natija stdout’ga. Muvaffaqiyatda exit `0`, xatoda noldan farqli.

```bash
claude -p "auth modulini tushuntir"                                   # matn
git diff main | claude -p "bu diff’dagi imlo xatolarini fayl:qator ko‘rinishida yoz"
claude -p "Test to‘plamini ishga tushir va yiqilganlarini tuzat" \
  --allowedTools "Read,Edit,Bash(pnpm test *)" --permission-mode dontAsk --max-turns 20
claude -p "Loyiha xulosasi" --output-format json | jq -r '.result'
```

**Qachon:** takrorlanadigan, aniq chegarali vazifa; CI qadami; ko‘p faylga bir xil o‘zgarish. **Qachon emas:** noaniq, ko‘p qarorli ish — interaktiv sessiyada boshlang, keyin avtomatlashtiring.

**Tipik xato:** `-p` interaktiv rejimdagidek “so‘raydi” deb kutish. `-p` Manual rejimda (v2.1.302+) boshlanadi va so‘rov kerak bo‘lgan chaqiruv **rad etiladi** — kerakli asboblarni `--allowedTools` bilan aniq bering.
:::

| Flag | Vazifasi |
|---|---|
| `--output-format text\|json\|stream-json` | Natija formati; `stream-json` uchun `--verbose` (va tokenlar uchun `--include-partial-messages`) |
| `--json-schema '<schema>'` | Sxemaga mos `structured_output` (`--output-format json` bilan) |
| `--allowedTools`, `--disallowedTools` | Ruxsat qoidalari (10-bob sintaksisi) |
| `--permission-mode dontAsk\|acceptEdits\|auto` | Asosiy rejim; `dontAsk` — ro‘yxatdan tashqari hamma narsa rad |
| `--permission-prompts none` | Javob beradigan odam yo‘q: prompt kutadigan har narsa rad |
| `--max-turns N`, `--max-budget-usd X` | Sikl va xarajat chegarasi |
| `--bare` | Hook, skill, plugin, MCP, `CLAUDE.md`, avto xotirani **avtomatik topmaydi** — tez va bashorat qilinadigan |
| `--append-system-prompt`, `--settings`, `--mcp-config`, `--agents` | Kerakli kontekstni aniq berish (ayniqsa `--bare` bilan) |
| `--continue`, `--resume <id>` | Oldingi sessiyani davom ettirish |
| `--model`, `--fallback-model` | Model tanlash |

**JSON natija** (`--output-format json`): `type: "result"`, `subtype` (`success`, `error_max_turns`, `error_during_execution`, `error_max_budget_usd`), `is_error`, `result` (matn), `structured_output`, `session_id`, `num_turns`, `duration_ms`, `total_cost_usd`, `usage`, `permission_denials`.

**stream-json** — har qator alohida JSON hodisa: `system/init` (model, asboblar, MCP serverlar va holati, plugin’lar va `plugin_errors`), `assistant` (matn va `tool_use`), `user` (`tool_result`), `system/api_retry`, `stream_event` (token delta’lari) va oxirida `result`. Subagent xabarlarida `parent_tool_use_id` — qaysi chaqiruvga tegishli (mashq 13.2).

::: warn Diqqat
`--bare` siz `claude -p` loyihaning `.claude/settings.json` hook’larini ishga tushiradi va `.mcp.json` serverlariga **ishonch oynasisiz** ulanadi (10-bob). Begona repo’da yoki issue/PR matni bilan ishlaganda: `--bare` (kerakli narsani flag bilan bering), `--setting-sources user` yoki `--settings '{"disableAllHooks": true}'`. `--bare` claude.ai login’ini ishlatmaydi — `ANTHROPIC_API_KEY` kerak.
:::

**Ko‘p fayl — sikl bilan.** Best practices’dagi naqsh: bitta fayl — bitta run, aniq javob formati, chegaralangan asboblar.

```bash
for file in $(cat files.txt); do
  claude --bare -p "Migrate $file to the new logger API and commit. Reply OK or FAIL." \
    --allowedTools "Read,Edit,Bash(git add *),Bash(git commit *)" \
    --permission-mode dontAsk --max-turns 20
done
```

Avval 3 faylda sinang, promptni tuzating, keyin qolganini. Parallel ishlatsangiz — har biriga alohida worktree (`claude -w`) va umumiy xarajat chegarasi (mashq 13.5). Sessiya ichida bu ishni `/batch` qiladi: vazifani 5–30 bo‘lakka bo‘ladi, har biri o‘z worktree’sida, PR bilan.

## GitHub Actions

**Vazifasi.** Claude Code’ni repo hodisalariga ulash: `@claude` izohi, yangi PR, yangi issue, jadval.

::: fig GitHub hodisasidan PR’gacha: claude-code-action qanday ishlaydi
<!--dg:ci_flow-->
:::

**O‘rnatish.** Eng tezi — Claude Code’da `/install-github-app`: Claude GitHub App’ni o‘rnatadi, sirni (`ANTHROPIC_API_KEY` yoki obuna uchun `CLAUDE_CODE_OAUTH_TOKEN`) qo‘shadi va workflow fayllari bilan PR ochadi. Qo‘lda: App’ni o‘rnating, sirni qo‘shing, `examples/claude.yml` ni nusxalang.

**Ikki rejim** — `prompt` kiritmasiga qarab avtomatik:

- **Interaktiv** (`prompt` yo‘q): issue/PR izohida `@claude` (`trigger_phrase`) — Claude javobni o‘sha yerga izoh qilib yozadi va ish davomida yangilaydi.
- **Avtomatlashtirish** (`prompt` bor): hodisa bo‘yicha darhol ishlaydi (PR ochildi, jadval); natija — workflow log’ida yoki prompt buyursa PR’da.

```yaml
name: Claude Code
on:
  issue_comment:
    types: [created]
  pull_request_review_comment:
    types: [created]
jobs:
  claude:
    if: contains(github.event.comment.body, '@claude')
    runs-on: ubuntu-latest
    timeout-minutes: 20
    permissions:
      contents: write
      pull-requests: write
      issues: write
      id-token: write
      actions: read
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 1
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          claude_args: "--max-turns 15 --model claude-sonnet-5-5"
```

PR review uchun avtomatlashtirish rejimi — rasmiy `code-review` plugin’i bilan:

```yaml
on:
  pull_request:
    types: [opened, synchronize, ready_for_review, reopened]
jobs:
  review:
    runs-on: ubuntu-latest
    permissions: { contents: read, pull-requests: read, issues: read, id-token: write }
    steps:
      - uses: actions/checkout@v6
        with: { fetch-depth: 1 }
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          plugin_marketplaces: "https://github.com/anthropics/claude-plugins-official.git"
          plugins: "code-review@claude-plugins-official"
          prompt: "/code-review:code-review --comment ${{ github.repository }}/pull/${{ github.event.pull_request.number }}"
          claude_args: '--allowedTools "mcp__github_inline_comment__create_inline_comment"'
```

| Kiritma | Vazifasi |
|---|---|
| `prompt` | Ko‘rsatma yoki skill (`/skill-nomi`, `/plugin:skill`) |
| `claude_args` | Istalgan CLI flag’lari: `--max-turns`, `--model`, `--allowedTools`, `--mcp-config` |
| `anthropic_api_key` / `claude_code_oauth_token` | Autentifikatsiya (sir orqali!) |
| `settings` | Claude Code sozlamalari (JSON yoki fayl yo‘li) |
| `plugin_marketplaces`, `plugins` | Plugin’larni o‘rnatish |
| `trigger_phrase` | Standart `@claude` |
| `use_bedrock` / `use_vertex` / `use_foundry` | Bulut provayderi (OIDC bilan, statik kalitsiz) |

**Kim ishga tushira oladi.** Issue va PR hodisalarida — faqat repo’ga **yozish huquqi** bor foydalanuvchi (`allowed_non_write_users` bilan kengaytirish mumkin, ehtiyot bo‘ling); bot’lar — faqat `allowed_bots` da ko‘rsatilsa (bot’lar bir-birini cheksiz chaqirmasin). Ochiq repo’larda fork PR’lari uchun GitHub sirlarni bermaydi — review faqat repo ichidagi branch’lardan.

**Xarajat.** Ikki xil: GitHub Actions daqiqalari va API tokenlari. Kamaytirish: aniq `@claude` so‘rovlari, issue shablonlari, qisqa `CLAUDE.md`, `--max-turns`, `timeout-minutes`, `concurrency` guruhlari.

::: note Eslatma
`@beta` dan `@v1` ga o‘tish: `mode` kiritmasi olib tashlandi (avtomatik), `direct_prompt` → `prompt`, `max_turns`/`model` → `claude_args`, `custom_instructions` → `--append-system-prompt`. GitLab uchun — GitLab CI/CD integratsiyasi xuddi shu Agent SDK ustida.
:::

## Claude Agent SDK

**Vazifasi.** Claude Code’ning sikli, asboblari, kontekst boshqaruvi, ruxsatlari va hook’larini **o‘z dasturingiz ichida** ishlatish — CLI’ni parse qilmasdan, tipli xabarlar va callback’lar bilan.

::: fig Agent SDK: sizning kodingiz, query() va Claude Code sikli
<!--dg:sdk_arch-->
:::

::: api query({ prompt, options }) → AsyncGenerator<SDKMessage> ¦ @anthropic-ai/claude-agent-sdk
`npm install @anthropic-ai/claude-agent-sdk` (Python: `claude-agent-sdk`). Paket mos Claude Code binarini o‘zi bilan olib keladi. `query()` xabarlar oqimini qaytaradi; oxirgisi — `type: "result"`.

```ts
import { query } from '@anthropic-ai/claude-agent-sdk'

for await (const msg of query({
  prompt: 'tests/ dagi yiqilgan testni top va sababini tushuntir. Kodni o‘zgartirma.',
  options: {
    cwd: '/srv/taskflow',
    allowedTools: ['Read', 'Grep', 'Glob', 'Bash(pnpm test *)'],
    disallowedTools: ['WebFetch', 'Bash(curl *)'],
    permissionMode: 'dontAsk',
    maxTurns: 20,
    maxBudgetUsd: 1,
    systemPrompt: { type: 'preset', preset: 'claude_code', append: 'Javobni o‘zbek tilida yoz.' },
    settingSources: ['project'],
  },
})) {
  if (msg.type === 'assistant') for (const b of msg.message.content) if (b.type === 'tool_use') console.log('→', b.name)
  if (msg.type === 'result') console.log(msg.subtype, msg.total_cost_usd, msg.result ?? msg.errors)
}
```

**Qachon:** agent kerak bo‘lgan **mahsulot**: ichki Slack bot, issue triage xizmati, kod generatsiya pipeline’i, o‘z UI’ingiz. **Qachon emas:** bitta CI qadami (`claude -p` yoki Action soddaroq) yoki kod agenti kerak bo‘lmagan chat (Messages API).

**Tipik xato:** `allowedTools` ni “faqat shu asboblar” deb tushunish — u faqat **so‘ramay ruxsat beradi**, boshqalarini cheklamaydi. Cheklash — `disallowedTools`, `permissionMode: 'dontAsk'` va `canUseTool`.
:::

**Asosiy `Options`:**

| Maydon | Vazifasi |
|---|---|
| `allowedTools` / `disallowedTools` | Ruxsat qoidalari; bare nom `disallowedTools` da asbobni kontekstdan olib tashlaydi |
| `permissionMode` | `default`, `acceptEdits`, `plan`, `dontAsk`, `auto`, `bypassPermissions` |
| `canUseTool(name, input, opts)` | Qoidalar hal qilmagan chaqiruv uchun **sizning** qaroringiz: `{ behavior: 'allow', updatedInput? }` yoki `{ behavior: 'deny', message }` |
| `hooks` | `{ PreToolUse: [{ matcher: 'Edit\|Write', hooks: [async (input) => ({ … })] }] }` — 8-bobdagi JSON chiqishi bilan bir xil |
| `mcpServers` | Tashqi serverlar yoki `createSdkMcpServer({ name, tools: [tool(...)] })` — jarayon ichidagi o‘z asboblaringiz |
| `agents` | Subagentlar: `{ reviewer: { description, prompt, tools, model } }` |
| `systemPrompt` | Satr (to‘liq almashtirish) yoki `{ type: 'preset', preset: 'claude_code', append }` |
| `settingSources` | Qaysi `settings.json`/`CLAUDE.md`/skill’lar yuklanadi (`'user'`, `'project'`, `'local'`) |
| `maxTurns`, `maxBudgetUsd`, `model`, `cwd`, `resume`, `env` | Chegara, model, papka, sessiyani davom ettirish, muhit |
| `outputFormat` | `{ type: 'json_schema', schema }` → `result.structured_output` |

**O‘z asbobingiz.** Agentga TaskFlow API’si kerak — MCP serverni alohida jarayon qilmasdan:

```ts
import { query, tool, createSdkMcpServer } from '@anthropic-ai/claude-agent-sdk'
import { z } from 'zod'

const taskflow = createSdkMcpServer({
  name: 'taskflow',
  tools: [
    tool('get_task', 'Vazifani ID bo‘yicha o‘qiydi', { id: z.string() },
      async ({ id }) => ({ content: [{ type: 'text', text: JSON.stringify(await api.tasks.get(id)) }] })),
  ],
})

const q = query({
  prompt: 'TF-142 vazifasini o‘qi va qaysi fayllarga tegishi kerakligini ayt',
  options: { mcpServers: { taskflow }, allowedTools: ['mcp__taskflow__get_task', 'Read', 'Grep'], permissionMode: 'dontAsk' },
})
```

**Natija xabari** (`SDKResultMessage`): `subtype` (`success` yoki `error_max_turns`, `error_during_execution`, `error_max_budget_usd`, `error_max_structured_output_retries`), `result` (muvaffaqiyatda), `errors` (xatoda), `total_cost_usd`, `num_turns`, `usage`, `modelUsage`, `permission_denials`, `structured_output`, `session_id`. Xarajat — mijoz tomonidagi **taxmin**, hisob-faktura bilan farq qilishi mumkin.

| | Agent SDK | Messages API (4-tom) | Claude Managed Agents |
|---|---|---|---|
| Sikl | Tayyor (Claude Code) | O‘zingiz yozasiz | Tayyor, serverda |
| Asboblar | Fayl, Bash, qidiruv, MCP, subagent | O‘zingiz e’lon qilasiz | Boshqariladigan sandbox |
| Qayerda ishlaydi | Sizning jarayon/konteyneringiz | Istalgan joy | Anthropic infratuzilmasi |
| Qachon | Kod va fayllar bilan ishlaydigan agent | Chat, RAG, strukturali chiqish | O‘z infratuzilmasiz uzoq agent ishi |

## Nazoratsiz agentni xavfsiz qilish

CI va SDK’da agent **siz yo‘qligingizda** ishlaydi va ko‘pincha ishonchsiz kontentni (issue matni, PR diff’i) o‘qiydi — 10-bobdagi “halokatli uchlik” bu yerda eng real:

1. **Minimal asboblar**: `--allowedTools`/`allowedTools` faqat kerakli; `dontAsk` yoki `--permission-prompts none`.
2. **Minimal token**: workflow `permissions:` — faqat kerakli; review uchun `contents: read`.
3. **Kim ishga tushiradi**: yozish huquqi tekshiruvi, `allowed_bots` ehtiyotkorlik bilan.
4. **Chegara**: `--max-turns`, `--max-budget-usd`/`maxBudgetUsd`, `timeout-minutes`.
5. **Izolyatsiya**: konteyner/runner, sandbox, tarmoq ro‘yxati; `--bare` begona konfiguratsiyaga qarshi.
6. **Natija odamga**: agent PR ochadi — merge’ni odam qiladi; branch protection.
7. **Kuzatuv**: `total_cost_usd`, `permission_denials`, transkript artefakt sifatida, OpenTelemetry.

::: rare
- **`--input-format stream-json`** — `-p` ga xabarlarni oqim bilan yuborish (ko‘p turn’li dastur).
- **`--permission-prompt-tool <mcp asbob>`** — ruxsat so‘rovlarini o‘z MCP asbobingizga yo‘naltirish.
- **`claude ultrareview`** — CI’dan bulutli chuqur review, natija stdout’ga.
- **`/schedule` va routines** — bulutdagi jadvalli vazifalar (noutbuk yopiq bo‘lsa ham); `/loop` — sessiya ichida takrorlash.
- **`query.interrupt()`, `setPermissionMode()`** — oqim rejimida ishni to‘xtatish va rejimni o‘zgartirish.
- **Workload identity federation** — Action’da statik API kalitsiz, GitHub OIDC orqali.
:::

## Muqobillar

| Vosita | Qachon |
|---|---|
| **Code Review** (12-bob) | Faqat PR review kerak, workflow yozmasdan (Team/Enterprise) |
| **Bulut sessiyalari** (claude.ai/code) | Vazifani bulutga topshirish, natijada PR |
| **GitLab CI/CD** | GitLab’da xuddi shu Agent SDK |
| **Messages API + o‘z siklingiz** | To‘liq nazorat, kod agenti emas |
| **Renovate/Dependabot** | Deterministik bog‘liqlik yangilash — agent kerak emas |

## Tipik xatolar

1. **`claude -p` da `--allowedTools` siz ish kutish** — so‘raladigan hamma narsa rad etiladi.
2. **`allowedTools` ni cheklov deb tushunish** — u faqat ruxsat beradi.
3. **API kalitini workflow fayliga yozish** — faqat `${{ secrets.… }}`.
4. **`--max-turns`, `timeout-minutes` siz workflow** — cheksiz xarajat.
5. **Hamma foydalanuvchiga (`allowed_non_write_users: "*"`) `@claude` ni ochish.**
6. **`stream-json` dan oxirgi qatorni natija deb olish** — `type === 'result'` bo‘yicha qidiring.
7. **`structured_output` borligini tekshirmasdan ishlatish** — rad etilgan run’da u yo‘q.
8. **Begona repo’da `--bare` siz `-p`** — hook’lar va `.mcp.json` ishonchsiz ishlaydi.
9. **Agentga merge huquqi berish** — PR’ni odam tasdiqlasin.
10. **Bir vaqtda o‘nlab run, bitta worktree’da** — o‘zgarishlar to‘qnashadi.

## Xavfsizlik

- Sirlar — faqat GitHub Secrets/OIDC; agent jarayoniga keraksiz tokenlarni bermang.
- `GITHUB_TOKEN` bilan qilingan commit’lar boshqa workflow’larni ishga tushirmaydi — CI’ni App tokeni bilan ishlating, lekin huquqlarni minimal tuting.
- Issue va PR matni — ishonchsiz kontent: tarmoq va yozish asboblarini cheklang.
- `REVIEW.md`, `CLAUDE.md`, workflow fayllari o‘zgarishlarini CODEOWNERS orqali himoyalang — PR muallifi agent qoidalarini o‘zgartirmasin.
- Har run’ning `total_cost_usd` va `permission_denials` ini log qiling; g‘ayrioddiy o‘sish — signal.

::: new SDK va CI 2026
- **`claude-code-action@v1`** — rejim avtomatik, `claude_args`, plugin’lar, workload identity federation.
- **`-p` Manual rejimda boshlanadi** (v2.1.302+); `--permission-prompts none` (v2.1.259+).
- **`--bare`** — tavsiya etilgan skript rejimi; kelajakda `-p` uchun standart bo‘ladi.
- **`--json-schema`** va `structured_output`; `--max-budget-usd`.
- **`/install-github-app`** — App, sir va workflow’lar bir buyruqda; review workflow’i PR’ga izoh yozadi.
:::

## Mashqlar

:::: ex o‘rta | @claude workflow
`.github/workflows/claude.yml`: `issue_comment` va `pull_request_review_comment` (`types: [created]`); `jobs.claude` — `if` da `@claude` tekshiruvi, `runs-on`, `timeout-minutes` (30 dan oshmaydi), `permissions` — `contents`, `pull-requests`, `issues` — `write`, `id-token: write`; qadamlar: `actions/checkout@…` va `anthropics/claude-code-action@v1`; `anthropic_api_key` — faqat `${{ secrets.ANTHROPIC_API_KEY }}`; `claude_args` da `--max-turns`.
::: ans
```yaml
name: Claude Code
on:
  issue_comment:
    types: [created]
  pull_request_review_comment:
    types: [created]
jobs:
  claude:
    if: contains(github.event.comment.body, '@claude')
    runs-on: ubuntu-latest
    timeout-minutes: 20
    permissions:
      contents: write
      pull-requests: write
      issues: write
      id-token: write
      actions: read
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 1
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          claude_args: "--max-turns 15 --model claude-sonnet-5-5"
```
:::
::::

:::: ex o‘rta | stream-json tahlili
`parseStream(text)` — `claude -p --output-format stream-json` chiqishi (har qator — JSON). Bo‘sh qatorlar o‘tkaziladi, parse bo‘lmaydiganlar `bad` ga sanaladi. Qaytaradi: `sessionId`, `model` (`system/init` dan), `failedMcp` — `init.mcp_servers` dan `status !== 'connected'` nomlari; `tools` — asosiy suhbat (`parent_tool_use_id === null`) `assistant` xabarlaridagi `tool_use` nomlari tartibda; `subagentTools` — subagent `tool_use` lari soni; `errors` — `is_error: true` bo‘lgan `tool_result` lar soni (`user` xabarlarida); `retries` — `system/api_retry` soni; `result` — **oxirgi** `type: 'result'` dan `{ subtype, text: result ?? null, cost: total_cost_usd, turns: num_turns }` (yo‘q bo‘lsa `null`); `denials` — undagi `permission_denials[].tool_name`; `bad`.
::: ans
```js
function parseStream(text) {
  const out = { sessionId: null, model: null, failedMcp: [], tools: [], subagentTools: 0, errors: 0, retries: 0, result: null, denials: [], bad: 0 }
  for (const line of text.split('\n')) {
    if (!line.trim()) continue
    let m
    try { m = JSON.parse(line) } catch { out.bad++; continue }
    if (m.type === 'system' && m.subtype === 'init') {
      out.sessionId = m.session_id; out.model = m.model
      out.failedMcp = (m.mcp_servers || []).filter(s => s.status !== 'connected').map(s => s.name)
    } else if (m.type === 'system' && m.subtype === 'api_retry') out.retries++
    else if (m.type === 'assistant') {
      for (const b of m.message?.content || []) if (b.type === 'tool_use') {
        if (m.parent_tool_use_id == null) out.tools.push(b.name); else out.subagentTools++
      }
    } else if (m.type === 'user') {
      for (const b of m.message?.content || []) if (b.type === 'tool_result' && b.is_error) out.errors++
    } else if (m.type === 'result') {
      out.result = { subtype: m.subtype, text: m.result ?? null, cost: m.total_cost_usd, turns: m.num_turns }
      out.denials = (m.permission_denials || []).map(d => d.tool_name)
    }
  }
  return out
}
```
CI’da bu xulosadan foydalanish: `failedMcp` bo‘sh emas — yiqitish (server ulanmagan), `denials` — qaysi asbob yetishmagani, `cost` — trend uchun.
:::
::::

:::: ex o‘rta | CI qarori
`ciDecision(res, { maxCost = Infinity, schema = false, failOnDenials = false } = {})` — `claude -p --output-format json` natijasi bo‘yicha `{ exitCode, messages }`. Tartib bilan: `res?.type !== 'result'` → darhol `{ exitCode: 1, messages: ['natija yo‘q'] }`. `is_error` yoki `subtype !== 'success'` → `` `xato: ${subtype}` `` va `errors` dagi har biri (`exitCode: 1`). `schema` va `structured_output` yo‘q → `'structured_output yo‘q'` (1). `failOnDenials` va rad etilganlar bor → `` `rad etilgan: ${nomlar.join(', ')}` `` (1). `structured_output.findings` da `severity === 'important'` lar bor → `` `muhim topilmalar: ${n}` `` (1). `total_cost_usd > maxCost` → `` `ogohlantirish: xarajat $${cost} > $${maxCost}` `` (exit kodini o‘zgartirmaydi). Hech xabar bo‘lmasa — `['ok']`, `exitCode: 0`.
::: ans
```js
function ciDecision(res, { maxCost = Infinity, schema = false, failOnDenials = false } = {}) {
  if (res?.type !== 'result') return { exitCode: 1, messages: ['natija yo‘q'] }
  const messages = []
  let exitCode = 0
  if (res.is_error || res.subtype !== 'success') { exitCode = 1; messages.push(`xato: ${res.subtype}`, ...(res.errors || [])) }
  const so = res.structured_output
  if (schema && so === undefined) { exitCode = 1; messages.push('structured_output yo‘q') }
  const den = res.permission_denials || []
  if (failOnDenials && den.length) { exitCode = 1; messages.push(`rad etilgan: ${den.map(d => d.tool_name).join(', ')}`) }
  const imp = (so?.findings || []).filter(f => f.severity === 'important').length
  if (imp) { exitCode = 1; messages.push(`muhim topilmalar: ${imp}`) }
  if (res.total_cost_usd > maxCost) messages.push(`ogohlantirish: xarajat $${res.total_cost_usd} > $${maxCost}`)
  return { exitCode, messages: messages.length ? messages : ['ok'] }
}
```
:::
::::

:::: ex qiyin | SDK ruxsatlari
Agent SDK uchun `options` yozing (“Yordamchi kod”dagi `simulate(calls, options)` SDK’ning ruxsat oqimini modellashtiradi: `PreToolUse` hook’lari → `disallowedTools` → `allowedTools` → `canUseTool` → rad). Talablar: `allowedTools` — `Read`, `Grep`, `Glob`, `Bash(pnpm test *)`; `disallowedTools` — `WebFetch`, `Bash(curl *)`; `permissionMode: 'dontAsk'`; `maxTurns` 1–30; `systemPrompt` — `claude_code` preset’i va `append`; `hooks.PreToolUse` — `Edit|Write` matcher’i, callback `file_path` da `.env` yoki `prisma/migrations/` bo‘lsa `{ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'himoyalangan fayl' } }`, aks holda `{}`; `canUseTool` — `Edit`/`Write` faqat yo‘lida `src/` yoki `tests/` bo‘lsa `{ behavior: 'allow', updatedInput: input }`, aks holda `{ behavior: 'deny', message: 'faqat src/ va tests/' }`; boshqa hamma narsa — `{ behavior: 'deny', message: 'ruxsat yo‘q' }`.
::: ans
```js
const protect = async input => {
  const f = String(input.tool_input?.file_path ?? '')
  return /\.env|prisma\/migrations\//.test(f)
    ? { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'himoyalangan fayl' } }
    : {}
}

async function canUseTool(name, input) {
  if (name === 'Edit' || name === 'Write') {
    return /(^|\/)(src|tests)\//.test(String(input.file_path ?? ''))
      ? { behavior: 'allow', updatedInput: input }
      : { behavior: 'deny', message: 'faqat src/ va tests/' }
  }
  return { behavior: 'deny', message: 'ruxsat yo‘q' }
}

const options = {
  allowedTools: ['Read', 'Grep', 'Glob', 'Bash(pnpm test *)'],
  disallowedTools: ['WebFetch', 'Bash(curl *)'],
  permissionMode: 'dontAsk',
  maxTurns: 20,
  systemPrompt: { type: 'preset', preset: 'claude_code', append: 'Faqat src/ va tests/ ni o‘zgartir.' },
  hooks: { PreToolUse: [{ matcher: 'Edit|Write', hooks: [protect] }] },
  canUseTool,
}
```
Qatlamlar tartibi muhim: hook `.env` ni `canUseTool` ga yetmasdan to‘xtatadi, `disallowedTools` esa `allowedTools` dan ustun.
:::
::::

:::: ex qiyin | To‘plamli ishga tushirish
`runBatch(items, runOne, { concurrency = 2, maxCostUsd = Infinity, retries = 1 } = {})` — har element uchun `runOne(item)` (Promise `{ ok, cost }` yoki xato). Bir vaqtda ko‘pi bilan `concurrency` ta. Yangi elementni boshlashdan oldin jami xarajat `>= maxCostUsd` bo‘lsa — u va qolganlari `skipped`. Xato `retryable: true` bo‘lsa — `retries` martagacha qayta urinish (shu slotda), aks holda `failed`; `ok: false` — `failed`. Qaytaradi `{ ok, failed, skipped, cost }` — massivlar `items` tartibida, `cost` 2 xonagacha yaxlitlangan.
::: ans
```js
async function runBatch(items, runOne, { concurrency = 2, maxCostUsd = Infinity, retries = 1 } = {}) {
  const status = new Array(items.length)
  let cost = 0, next = 0
  async function worker() {
    while (next < items.length) {
      const i = next++
      if (cost >= maxCostUsd) { status[i] = 'skipped'; continue }
      for (let attempt = 0; ; attempt++) {
        try {
          const r = await runOne(items[i])
          cost += r.cost || 0
          status[i] = r.ok ? 'ok' : 'failed'
          break
        } catch (e) {
          if (e && e.retryable && attempt < retries) continue
          status[i] = 'failed'
          break
        }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker))
  const pick = s => items.filter((_, i) => status[i] === s)
  return { ok: pick('ok'), failed: pick('failed'), skipped: pick('skipped'), cost: Math.round(cost * 100) / 100 }
}
```
Haqiqiy versiyada `runOne` — `claude --bare -p … --output-format json` ni `child_process` bilan ishga tushiradi va `total_cost_usd` ni o‘qiydi; har element o‘z worktree’sida.
:::
::::

::: q
1. `claude -p`, GitHub Actions, Agent SDK va Messages API — qaysi birini qachon tanlaysiz?
2. `claude -p` qaysi ruxsat rejimida boshlanadi va bu nimani anglatadi?
3. `--bare` nima qiladi va begona repo’da nega muhim?
4. `--output-format json` natijasidagi asosiy maydonlar qaysilar?
5. `claude-code-action` ning interaktiv va avtomatlashtirish rejimlari qanday farqlanadi?
6. Kim `@claude` ni ishga tushira oladi va nega bot’lar cheklangan?
7. SDK’da `allowedTools`, `disallowedTools`, `canUseTool` va hook’lar qanday tartibda ishlaydi?
8. Nazoratsiz agentni xavfsiz qilishning yettita chorasi qaysilar?
:::

::: src
- [Claude Code: Run Claude Code programmatically (headless)](https://code.claude.com/docs/en/headless)
- [Claude Code: GitHub Actions](https://code.claude.com/docs/en/github-actions)
- [anthropics/claude-code-action (GitHub)](https://github.com/anthropics/claude-code-action)
- [Claude Agent SDK: Overview](https://code.claude.com/docs/en/agent-sdk/overview)
- [Claude Agent SDK: TypeScript reference](https://code.claude.com/docs/en/agent-sdk/typescript)
- [Claude Code: Best practices — run Claude from a script](https://code.claude.com/docs/en/best-practices)
:::
