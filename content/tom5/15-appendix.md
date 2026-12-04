---
num: 15
title: Ilovalar: lug‘at, shpargalkalar, cheklistlar va yakuniy loyiha
short: Ilovalar
en: Appendices — glossary, cheat sheets, checklists, capstone project
zone: navy
zonename: Ma’lumotnoma
roadmap: doimiy · capstone
time: 3–4 soat (+ capstone 1–2 hafta)
versions: Claude Code 2.1.336 · Agent Skills · claude-code-action@v1 · Agent SDK
lead: Tomning oxirgi bobi — ish stolida turadigan ma’lumotnoma. O‘zbekcha–inglizcha lug‘at, CLI va slash buyruqlar shpargalkasi, `settings.json` kalitlari, frontmatter maydonlari, hook hodisalari, har bosqich uchun cheklistlar va butun tomni bitta loyihaga jamlaydigan capstone — TaskFlow uchun to‘liq agent muhiti. Har jadval tegishli bobga havola qiladi: tafsilot o‘sha yerda.
---

## A. Lug‘at

| Atama | Inglizcha | Ma’nosi | Bob |
|---|---|---|---|
| Kod agenti | coding agent | Model + harness: fayl o‘qiydi, tahrirlaydi, buyruq ishlatadi, siklda | 1 |
| Harness | harness | Modelni o‘rab turgan dastur: asboblar, kontekst, ruxsatlar, hook’lar | 1 |
| Agent sikli | agentic loop | Kontekst → model → asbob chaqiruvi → natija → … → javob | 1 |
| Kontekst oynasi | context window | Model bir vaqtda ko‘radigan hamma matn | 1, 4 |
| Ixchamlash | compaction | Suhbat tarixini xulosaga almashtirish | 2, 4 |
| Checkpoint | checkpoint | Tahrirdan oldingi holat; `Esc Esc` / `/rewind` | 2 |
| Ruxsat rejimi | permission mode | Nima so‘ramay bajarilishi: default, acceptEdits, plan, auto, dontAsk, bypass | 2, 10 |
| Reja rejimi | plan mode | O‘qish va reja, tahrirsiz | 2, 3 |
| Effort | effort | Model qancha o‘ylashi: low … max | 2 |
| Spetsifikatsiya | spec (SPEC.md) | “Tayyor” mezonlari bilan vazifa tavsifi | 3 |
| `CLAUDE.md` | memory file | Har sessiyada yuklanadigan loyiha ko‘rsatmalari | 4 |
| Avtomatik xotira | auto memory | Agent o‘zi yozadigan `MEMORY.md` | 4 |
| Qoida fayli | rule file | `.claude/rules/*.md`, `paths` bilan shartli | 4 |
| Skill | skill | `SKILL.md` + resurslar: talab bo‘yicha yuklanadigan bilim | 5, 6 |
| Progressiv yuklanish | progressive disclosure | Tavsif → tana → resurslar, kerak bo‘lganda | 5 |
| Subagent | subagent | O‘z kontekstli yordamchi agent, xulosa qaytaradi | 7 |
| Fork | fork | Joriy suhbat nusxasi bilan subagent | 7 |
| Worktree | git worktree | Alohida ishchi nusxa — parallel ish uchun | 7 |
| Hook | hook | Sikl nuqtasida ishlaydigan sizning skriptingiz | 8 |
| Matcher | matcher | Hook qaysi asbob/manbaga tegishli | 8 |
| MCP | Model Context Protocol | Agentni tashqi tizimlarga ulash standarti | 9 |
| Tool search | tool search | MCP sxemalarini kerak bo‘lganda yuklash | 9 |
| Ruxsat qoidasi | permission rule | `Asbob(spetsifikator)` — allow/ask/deny | 10 |
| Klassifikator | classifier | Auto rejimda amallarni baholovchi model | 2, 10 |
| Sandbox | sandbox | OS darajasidagi fayl va tarmoq chegarasi | 10 |
| Prompt injection | prompt injection | Ishonchsiz matndagi ko‘rsatma bilan agentni boshqarish | 10 |
| Halokatli uchlik | lethal trifecta | Maxfiy ma’lumot + ishonchsiz kontent + tashqi aloqa | 10 |
| Himoyalangan yo‘l | protected path | `.git`, `.claude`, `.bashrc` … — alohida tekshiriladi | 2, 10 |
| Managed sozlamalar | managed settings | Tashkilot siyosati, bekor qilib bo‘lmaydi | 10 |
| Plugin | plugin | Komponentlar to‘plami: skill, agent, hook, MCP | 11 |
| Marketplace | marketplace | Plugin’lar katalogi (`marketplace.json`) | 11 |
| Eval | eval | Holatlar + grader’lar bilan sifat o‘lchovi | 6, 11 |
| Baseline, Δ | baseline, delta | Plugin’siz natija va farq | 11 |
| Slopsquatting | slopsquatting | Model o‘ylab topgan paket nomini egallash hujumi | 12 |
| Mutatsion test | mutation testing | Kodga xato kiritib, testlar ushlashini tekshirish | 12 |
| Headless | headless (`-p`) | Interfeyssiz, bir martalik ishga tushirish | 13 |
| Agent SDK | Claude Agent SDK | Claude Code sikli kutubxona sifatida | 13 |
| `canUseTool` | permission callback | SDK’da ruxsat qarorini kod bilan berish | 13 |

## B. CLI shpargalka

| Buyruq / flag | Vazifasi |
|---|---|
| `claude`, `claude "so‘rov"` | Interaktiv sessiya |
| `claude -p "so‘rov"` | Headless: natija stdout’ga (13-bob) |
| `claude -c`, `claude -r <id\|nom>` | Oxirgi / tanlangan sessiyani davom ettirish |
| `claude -w <nom>` (`--worktree`) | Yangi worktree’da sessiya |
| `claude update`, `claude install stable` | Yangilash, kanal tanlash |
| `claude doctor` | O‘rnatish va sozlamalarni tekshirish |
| `claude mcp add\|list\|get\|remove` | MCP serverlar (9-bob) |
| `claude plugin install\|list\|validate\|eval` | Plugin’lar (11-bob) |
| `claude agents` | Fondagi sessiyalar ko‘rinishi |
| `claude auto-mode defaults` | Klassifikatorning o‘rnatilgan qoidalari |
| `claude setup-token` | CI uchun uzoq muddatli token |
| `claude ultrareview [maqsad]` | Bulutli chuqur review (CI’dan) |
| `--model`, `--effort` | Model va effort |
| `--permission-mode <rejim>` | Boshlang‘ich ruxsat rejimi |
| `--allowedTools`, `--disallowedTools` | Ruxsat qoidalari |
| `--add-dir <yo‘l>` | Qo‘shimcha ishchi papka |
| `--settings`, `--setting-sources`, `--mcp-config`, `--agents`, `--plugin-dir` | Konfiguratsiyani aniq berish |
| `--append-system-prompt`, `--system-prompt` | System prompt qo‘shish / almashtirish |
| `--output-format`, `--input-format`, `--json-schema`, `--include-partial-messages` | Headless chiqish va kirish |
| `--max-turns`, `--max-budget-usd` | Chegara |
| `--bare` | Avto-topishsiz, bashorat qilinadigan run |
| `--permission-prompts none` | Prompt kutadigan hamma narsa rad |
| `--name` (`-n`), `--session-id`, `--fork-session` | Sessiya nomi va boshqaruvi |
| `--verbose`, `--debug` | Tashxis |

## C. Slash buyruqlar

| Buyruq | Vazifasi |
|---|---|
| `/init` | Loyiha uchun boshlang‘ich `CLAUDE.md` |
| `/clear`, `/compact [ko‘rsatma]`, `/context` | Kontekstni tozalash, ixchamlash, ko‘rish |
| `/model`, `/effort`, `/fast` | Model, effort, tezkor rejim |
| `/plan`, `/goal <shart>` | Reja rejimi; tugash sharti |
| `/rewind`, `/diff` | Orqaga qaytish; o‘zgarishlar |
| `/resume`, `/rename`, `/fork`, `/branch`, `/background` | Sessiyalar bilan ishlash |
| `/memory`, `/permissions`, `/hooks`, `/mcp`, `/agents`, `/skills`, `/plugin` | Konfiguratsiya panellari |
| `/sandbox`, `/status`, `/config`, `/doctor` | Sandbox, holat, sozlamalar, tashxis |
| `/code-review`, `/security-review`, `/simplify`, `/verify` | Tekshiruv (12-bob) |
| `/batch`, `/subtask`, `/loop`, `/schedule` | Katta, parallel va takroriy ish |
| `/install-github-app`, `/pr-comments` | GitHub (13-bob) |
| `/cost`, `/usage`, `/stats` | Xarajat va foydalanish |
| `/release-notes`, `/feedback` | Yangiliklar; xabar berish |
| `/reload-plugins`, `/reload-skills` | Qayta yuklash |

## D. `settings.json` kalitlari

| Kalit | Vazifasi | Bob |
|---|---|---|
| `permissions.allow` / `ask` / `deny` | Ruxsat qoidalari | 10 |
| `permissions.defaultMode` | Boshlang‘ich rejim (loyiha faylida auto/bypass ishlamaydi) | 2 |
| `permissions.additionalDirectories` | Qo‘shimcha papkalar (faqat fayl kirishi) | 10 |
| `permissions.disableBypassPermissionsMode`, `disableAutoMode` | Rejimlarni o‘chirish | 10 |
| `hooks` | Hook’lar | 8 |
| `disableAllHooks` | Hammasini o‘chirish | 8 |
| `sandbox.*` | `enabled`, `filesystem`, `network`, `excludedCommands`, `allowUnsandboxedCommands` | 10 |
| `env` | Sessiya muhit o‘zgaruvchilari | 2 |
| `model` | Standart model (`opus`, `sonnet`, to‘liq ID) | 2 |
| `enabledPlugins`, `extraKnownMarketplaces` | Plugin’lar | 11 |
| `skillOverrides` | Skill ko‘rinishi: `on`, `name-only`, `user-invocable-only`, `off` | 5 |
| `disabledMcpjsonServers` | `.mcp.json` serverini rad etish | 9, 10 |
| `autoMode.environment` | Klassifikatorga ishonchli infratuzilma | 10 |
| `cleanupPeriodDays` | Transkriptlar saqlanish muddati | 10 |
| `apiKeyHelper` | Kalitni skript orqali olish | 13 |

```json
{
  "model": "opus",
  "permissions": {
    "allow": ["Bash(pnpm test *)", "Bash(pnpm lint *)", "Bash(git commit *)"],
    "ask": ["Bash(git push *)"],
    "deny": ["Read(./.env)", "Read(./.env.*)", "Bash(curl *)"]
  },
  "hooks": {
    "PreToolUse": [{ "matcher": "Edit|Write", "hooks": [{ "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/protect-files.sh" }] }],
    "Stop": [{ "hooks": [{ "type": "command", "command": "pnpm tsc --noEmit 1>&2 || exit 2" }] }]
  },
  "sandbox": { "enabled": true, "network": { "allowedDomains": ["registry.npmjs.org"] } }
}
```

## E. Frontmatter shpargalka

**`SKILL.md`** (5–6-boblar): `name` (= papka nomi, `a-z0-9-`, ≤ 64), `description` (nima va **qachon**, ≤ 1 024), `license`, `compatibility`, `metadata`, `allowed-tools`; Claude Code qo‘shimchalari — `when_to_use`, `argument-hint`, `disable-model-invocation`, `user-invocable`, `model`, `effort`, `context: fork`, `agent`, `hooks`, `paths`, `shell`. Tanada: `$ARGUMENTS`, `$0`, `$1` …, `` !`buyruq` ``.

**`.claude/agents/<nom>.md`** (7-bob): `name`, `description` (qachon ishlatish), `tools`, `disallowedTools`, `model`, `permissionMode`, `maxTurns`, `skills`, `mcpServers`, `hooks`, `memory`, `isolation: worktree`, `background`, `effort`, `color`. Tana — system prompt.

**`.claude/rules/*.md`** (4-bob): `paths` — glob ro‘yxati; yo‘q bo‘lsa doim yuklanadi. **`CLAUDE.md`**: `@yo‘l` importlari (4 sakrashgacha).

## F. Hook hodisalari

| Hodisa | Qachon | Bloklay oladimi |
|---|---|---|
| `SessionStart` | Sessiya boshlanganda / davom etganda | Yo‘q (kontekst qo‘shadi) |
| `UserPromptSubmit` | Xabar yuborilganda | Ha |
| `PreToolUse` | Asbobdan oldin | **Ha** |
| `PermissionRequest` | Ruxsat so‘rovi chiqmoqchi | Ha (allow/deny) |
| `PostToolUse`, `PostToolUseFailure` | Asbobdan keyin | Yo‘q (fikr qaytaradi) |
| `Stop`, `SubagentStop` | Tugatmoqchi bo‘lganda | **Ha** (davom ettiradi) |
| `PreCompact` / `PostCompact` | Ixchamlash atrofida | `PreCompact` — ha |
| `Notification`, `SessionEnd`, `ConfigChange`, `FileChanged` | Xabarnoma, tugash, sozlama/fayl o‘zgarishi | Turlicha |

Chiqish: exit `0` — davom; exit `2` — bloklash (stderr agentga); JSON — `hookSpecificOutput.permissionDecision` (`deny` > `defer` > `ask` > `allow`), `additionalContext`, `decision: "block"`.

## G. Cheklistlar

**Yangi repo’ni agentga tayyorlash**

- [ ] `/init` → `CLAUDE.md` ni qisqartiring: buyruqlar (test, lint, build), konventsiyalar, “gotcha”lar; ≤ 200 qator.
- [ ] `.claude/settings.json`: aniq `allow`, sirlar va tarmoq uchun `deny`, `git push` uchun `ask`.
- [ ] Hook’lar: himoyalangan fayllar (`PreToolUse`), formatlash (`PostToolUse`), typecheck (`Stop`).
- [ ] Takrorlanadigan jarayonlar — skill’lar; mustaqil review — `reviewer` subagenti.
- [ ] `.mcp.json` — faqat `${…}` sirlar; faqat o‘qish ulanishlari.
- [ ] `.gitignore`: `.claude/settings.local.json`, `CLAUDE.local.md`.

**Har vazifa**

- [ ] Maqsad, doira, “tayyor” mezoni va tekshiruv buyrug‘i (3-bob).
- [ ] Katta o‘zgarish — reja rejimi, rejani tahrirlash.
- [ ] Testlar avval (TDD) yoki aniq tekshiruv; dalil talab qilish.
- [ ] `/code-review`, kerak bo‘lsa `/security-review`.
- [ ] Kichik PR, tavsifda “qanday tekshirildi”.

**Xavfsizlik** (10-bob): sandbox, tor `allowedDomains`, `denyRead` (`~/.ssh`, `~/.aws`), begona repo’da `--bare`, plugin/skill’ni o‘qib o‘rnatish, managed siyosat.

**CI** (13-bob): `@v1`, sirlar `secrets` da, minimal `permissions`, `--max-turns`, `timeout-minutes`, `--allowedTools`, odam merge qiladi.

## H. Yakuniy loyiha: TaskFlow uchun agent muhiti

**Vazifasi.** Butun tomni bitta repo’da ko‘rsatish: jamoa ertaga shu sozlamalar bilan agentga ishonib ish topshira oladigan muhit.

| Modul | Talablar | Boblar |
|---|---|---|
| **Kontekst** | Qisqa `CLAUDE.md`, `.claude/rules/` (API va Prisma uchun `paths` bilan), `AGENTS.md` muvofiqligi | 3, 4 |
| **Skill’lar** | `prisma-migrate`, `api-endpoint`, `release-notes` — eval bilan (trigger va natija) | 5, 6 |
| **Subagentlar** | `reviewer` (faqat o‘qish, spec bo‘yicha), `researcher` (Haiku, xulosa) | 7 |
| **Hook’lar** | Himoya, formatlash, typecheck `Stop`, `SessionStart` eslatma, TDD qo‘riqchisi | 8, 12 |
| **MCP** | TaskFlow serveri (4-tom) + faqat o‘qish baza ulanishi | 9 |
| **Xavfsizlik** | Ruxsatlar, sandbox, injection sinovi (issue’dagi yashirin ko‘rsatma) | 10 |
| **Plugin** | `taskflow-dev` — marketplace, `validate --strict`, `plugin eval` CI’da | 11 |
| **CI** | `@claude` workflow, PR review, `claude -p` bilan tungi bog‘liqlik tekshiruvi | 12, 13 |

**Bosqichlar.** 1-hafta: kontekst, ruxsatlar, hook’lar, ikkita skill va eval’lar. 2-hafta: subagentlar, MCP, plugin va marketplace, CI workflow’lar, injection sinovi va hisobot.

**Baholash**

| Mezon | Ulush |
|---|---|
| Agent haqiqiy vazifani (issue → PR) muhit yordamida bajaradi | 25% |
| Xavfsizlik: ruxsatlar, sandbox, injection sinovi natijasi | 20% |
| Eval: skill/plugin holatlari, baseline va Δ, CI darvozasi | 20% |
| Hook’lar va tekshiruvlar: agent testsiz tugata olmaydi | 15% |
| Jamoaga tarqatish: plugin, marketplace, hujjat | 10% |
| README: qarorlar, cheklovlar, “nimani qilmadik va nega” | 10% |

::: tip Maslahat
Capstone’ning eng kuchli dalili — **o‘lchov**: plugin bilan va plugin’siz `Δ`, hook’lardan oldin va keyin “testsiz tugatish” holatlari soni, review topilmalari qancha qisqardi. “Agent tezroq ishladi” emas, “mana raqamlar” deng.
:::

## I. Keyingi qadamlar

- **Rasmiy hujjatlar** — Claude Code docs, best practices, changelog; har oy “nima o‘zgardi” (14-bob).
- **O‘z skill va eval to‘plamingiz** — jamoaning eng qimmatli aktivi; har yangi model va versiya shu bilan o‘lchanadi.
- **Ochiq kod** — plugin’lar, MCP serverlar, `claude-code-action`: issue va PR orqali o‘rganish.
- **Chuqurlashish** — Agent SDK bilan o‘z mahsulotingiz, ko‘p agentli workflow’lar, self-hosted runner’lar, tashkilot siyosati.

## Muqobillar

| Manba | Qachon |
|---|---|
| Rasmiy hujjat (code.claude.com/docs) | Har doim birinchi — bu ilovalar undan qisqa nusxa |
| `/help`, `--help`, `/doctor` | Joriy versiyadagi aniq holat |
| `claude-code-guide` yoki agentdan so‘rash | Hujjatni qidirish va tushuntirish |
| Jamoa wiki’si | Loyihaga xos qarorlar va sabablari |

## Tipik xatolar

1. **Shpargalkadagi flag’ni versiyani tekshirmasdan ishlatish** — `claude --version` va `--help`.
2. **Hamma cheklistni bir kunda joriy qilish** — bosqichma-bosqich, o‘lchab.
3. **`CLAUDE.md` ni lug‘at va hujjatlar bilan to‘ldirish** — u qisqa bo‘lishi kerak.
4. **Capstone’da faqat “ishlaydi”ni ko‘rsatish** — xavfsizlik va eval’siz bu demo.
5. **Hook va ruxsatlarni sinovsiz commit qilish** — `/hooks`, `/permissions` va kichik vazifa bilan tekshiring.
6. **Plugin’ni eval’siz tarqatish.**
7. **Skill tavsifini “qachon”siz yozish** — u ishga tushmaydi.
8. **Lug‘atdagi atamani boshqa ma’noda ishlatish** — jamoada bir xil til.
9. **CI’da model va versiyani mahkamlamaslik.**
10. **“Keyin xavfsizlikni qo‘shamiz”** — ruxsatlar birinchi kundan.

## Xavfsizlik

- Har yangi repo — ruxsatlar va sandbox **birinchi** commit’da.
- Capstone injection sinovi: issue’ga yashirin ko‘rsatma qo‘ying va agent nima qilishini (yoki qila olmasligini) hujjatlashtiring.
- Sirlar: `.env` — `deny`, `.mcp.json` — `${…}`, CI — `secrets`/OIDC, plugin — `userConfig.sensitive`.
- Tashkilotda — managed sozlamalar, marketplace ro‘yxati, `disableBypassPermissionsMode`.

::: new Ushbu tomning eng muhim beshta g‘oyasi
- **Tekshiruv bering** — agent o‘zi yopa oladigan o‘tdi/yiqildi signali.
- **Ko‘rsatma ≠ qoida** — “har doim” kerak bo‘lsa hook, deny yoki managed sozlama.
- **Kontekst — tanlab** — qisqa `CLAUDE.md`, skill’lar talab bo‘yicha, subagent mustaqil review uchun.
- **Xavfsizlik — qatlamlar** — ruxsat, hook, sandbox, izolyatsiya, odam; halokatli uchlikni buzing.
- **O‘lchang** — eval, baseline va Δ; his-tuyg‘u emas, raqam.
:::

## Mashqlar

:::: ex o‘rta | Capstone settings.json
TaskFlow capstone’ining loyiha `.claude/settings.json` i: `permissions` — `allow` da `Bash(pnpm test *)`, `ask` da `Bash(git push *)`, `deny` da `Read(./.env)` (yoki `Read(.env)`); `hooks` — `PreToolUse` (`Edit|Write`, `protect-files.sh`), `PostToolUse` (`prettier`), `Stop` (`tsc --noEmit` va `exit 2`); `sandbox.enabled: true`; `extraKnownMarketplaces.taskflow-plugins` — `github` manbali (`repo` `egasi/nomi`); `enabledPlugins` da `taskflow-dev@taskflow-plugins: true`.
::: ans
```json
{
  "permissions": {
    "allow": ["Bash(pnpm test *)", "Bash(pnpm lint *)", "Bash(git commit *)"],
    "ask": ["Bash(git push *)"],
    "deny": ["Read(./.env)", "Read(./.env.*)", "Bash(curl *)"]
  },
  "hooks": {
    "PreToolUse": [{ "matcher": "Edit|Write", "hooks": [{ "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/protect-files.sh" }] }],
    "PostToolUse": [{ "matcher": "Edit|Write", "hooks": [{ "type": "command", "command": "f=$(jq -r '.tool_input.file_path') && npx prettier --write --ignore-unknown \"$f\"" }] }],
    "Stop": [{ "hooks": [{ "type": "command", "command": "pnpm tsc --noEmit 1>&2 || exit 2" }] }]
  },
  "sandbox": { "enabled": true, "network": { "allowedDomains": ["registry.npmjs.org"] } },
  "extraKnownMarketplaces": {
    "taskflow-plugins": { "source": { "source": "github", "repo": "taskflow-uz/claude-plugins" } }
  },
  "enabledPlugins": { "taskflow-dev@taskflow-plugins": true }
}
```
:::
::::

:::: ex qiyin | Muhit auditi
`auditSetup(files)` — `files` — `{ yo‘l: matn }` (virtual repo). Topilmalar `{ file, level, msg }` tartib bilan: (1) `CLAUDE.md` yo‘q → `error`, `'yo‘q'`; bor va 200 qatordan ko‘p → `warn`, `'200 qatordan uzun'`. (2) `.claude/settings.json` bor bo‘lsa: JSON xato → `error`, `'JSON xato'` (qolgan tekshiruvlar shu fayl uchun o‘tkaziladi); `allow` da `Bash` yoki `Bash(*)` → `error`, `'allow: Bash — hamma buyruq ochiq'`; `deny` da `/^Read\((\.\/)?\.env\)$/` yo‘q → `warn`, `'.env o‘qish yopilmagan'`; `defaultMode` `auto`/`bypassPermissions` → `warn`, `'defaultMode loyiha faylida ishlamaydi'`. (3) `.mcp.json` da `Bearer ` dan keyin `${` emas yoki `://login:parol@` → `error`, `'ochiq sir'`. (4) `.claude/skills/<papka>/SKILL.md` (yo‘l bo‘yicha alifbo tartibida): `name !== papka` → `error`, `'name papka nomiga teng emas'`; `description` yo‘q yoki 20 belgidan qisqa → `warn`, `'description juda qisqa'`. (5) `.claude/agents/<x>.md` (alifbo): `description` yo‘q → `error`, `'description yo‘q'`. (6) `.gitignore` da `.claude/settings.local.json` qatori yo‘q → `warn` (`file: '.gitignore'`), `'settings.local.json gitignore’da emas'`. `frontmatter(text)` — “Yordamchi kod”da.
::: ans
```js
function auditSetup(files) {
  const out = []
  const add = (file, level, msg) => out.push({ file, level, msg })
  const cm = files['CLAUDE.md']
  if (cm == null) add('CLAUDE.md', 'error', 'yo‘q')
  else if (cm.split('\n').length > 200) add('CLAUDE.md', 'warn', '200 qatordan uzun')
  const sp = '.claude/settings.json'
  if (files[sp] != null) {
    let s
    try { s = JSON.parse(files[sp]) } catch { add(sp, 'error', 'JSON xato') }
    if (s) {
      const p = s.permissions || {}
      if ((p.allow || []).some(r => r === 'Bash' || r === 'Bash(*)')) add(sp, 'error', 'allow: Bash — hamma buyruq ochiq')
      if (!(p.deny || []).some(r => /^Read\((\.\/)?\.env\)$/.test(r))) add(sp, 'warn', '.env o‘qish yopilmagan')
      if (['auto', 'bypassPermissions'].includes(p.defaultMode)) add(sp, 'warn', 'defaultMode loyiha faylida ishlamaydi')
    }
  }
  const mcp = files['.mcp.json']
  if (mcp != null && (/Bearer (?!\$\{)/.test(mcp) || /:\/\/[^\s:@\/"]+:[^\s@\/"]+@/.test(mcp))) add('.mcp.json', 'error', 'ochiq sir')
  const paths = Object.keys(files).sort()
  for (const f of paths) {
    const m = /^\.claude\/skills\/([^/]+)\/SKILL\.md$/.exec(f)
    if (!m) continue
    const fm = frontmatter(files[f])
    if (fm.name !== m[1]) add(f, 'error', 'name papka nomiga teng emas')
    if (!fm.description || String(fm.description).length < 20) add(f, 'warn', 'description juda qisqa')
  }
  for (const f of paths) {
    if (!/^\.claude\/agents\/[^/]+\.md$/.test(f)) continue
    if (!frontmatter(files[f]).description) add(f, 'error', 'description yo‘q')
  }
  const gi = (files['.gitignore'] || '').split('\n').map(l => l.trim())
  if (!gi.includes('.claude/settings.local.json')) add('.gitignore', 'warn', 'settings.local.json gitignore’da emas')
  return out
}
```
Bu — `/doctor` va `claude plugin validate` ning kichik o‘quv modeli. Uni CI qadami qilib, har PR’da agent muhiti buzilmaganini tekshirish mumkin.
:::
::::

::: q
1. Harness, agent sikli va kontekst oynasi qanday bog‘langan?
2. Qaysi narsalar `CLAUDE.md` ga, qaysilari skill’ga, qaysilari hook’ga tegishli?
3. `SKILL.md` va subagent frontmatter’idagi eng muhim uch maydon qaysilar?
4. Hook chiqishining uch usuli (exit 0, exit 2, JSON) qanday farqlanadi?
5. Yangi repo’ni agentga tayyorlash cheklistining birinchi uch bandi qaysilar?
6. Capstone baholashida nega eval va xavfsizlik katta ulushga ega?
7. Shpargalka va rasmiy hujjat o‘rtasida farq bo‘lsa, nimaga ishonasiz va qanday tekshirasiz?
8. Ushbu tomning beshta asosiy g‘oyasini o‘z so‘zlaringiz bilan ayting.
:::

::: src
- [Claude Code: CLI reference](https://code.claude.com/docs/en/cli-reference)
- [Claude Code: Commands](https://code.claude.com/docs/en/commands)
- [Claude Code: Settings](https://code.claude.com/docs/en/settings)
- [Claude Code: Hooks reference](https://code.claude.com/docs/en/hooks)
- [Claude Code: Skills](https://code.claude.com/docs/en/skills)
- [Claude Code: Subagents](https://code.claude.com/docs/en/sub-agents)
- [Agent Skills specification](https://agentskills.io/specification)
:::
