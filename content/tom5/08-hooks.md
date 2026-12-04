---
num: 8
title: Hook’lar: ko‘rsatmani majburiy qoidaga aylantirish
short: Hook’lar
en: Hooks — deterministic automation around the agent loop
zone: amber
zonename: Avtomatlashtirish
roadmap: 28-hafta
time: 5–6 soat
versions: Claude Code 2.1.336 · 30+ hodisa · command / http / mcp_tool / prompt / agent
lead: “`.env` ni hech qachon tahrirlama” deb `CLAUDE.md` ga yozsangiz, agent deyarli har doim amal qiladi. “Deyarli” yetmaydigan joyda **hook** kerak: Claude Code siklning muayyan nuqtasida — asbob chaqiruvidan oldin, keyin, agent tugatmoqchi bo‘lganda, sessiya boshlanganda — **sizning skriptingizni** ishga tushiradi va natijasiga qarab amalni bloklaydi, davom ettiradi yoki agentga xabar beradi. Hook — model qarori emas, harness qoidasi. Bobda hodisalar, kirish va chiqish formati, chiqish kodlari va TaskFlow uchun to‘rtta amaliy hook.
---

## Hook nima

**Vazifasi.** Har safar va istisnosiz bajarilishi kerak bo‘lgan amalni agentning “xotirasi”ga emas, harness’ga topshirish.

::: fig Hook hodisalari agent siklida: qayerda ishlaydi va qaysilari bloklay oladi
<!--dg:hook_events-->
:::

| Hook | Skill (taqqoslash uchun) |
|---|---|
| Hodisada **har doim** ishlaydi | Model tavsifga qarab tanlaydi yoki siz chaqirasiz |
| Skript, HTTP, MCP asbobi, prompt yoki agent | Model o‘qiydigan va talqin qiladigan ko‘rsatma |
| Kontekst narxi — nol (natija qaytarmasa) | Tavsif doim, matn — ishlatilganda |
| Formatlash, bloklash, loglash, xabarnoma | Mulohaza talab qiladigan jarayonlar |

**Qoida:** hook — **nol istisnoli** qoida uchun. “Named export’larni afzal ko‘r” kabi istisnolari bor qoidalar `CLAUDE.md` da qoladi. Qirqta hook — ko‘pchiligi aslida afzallik bo‘lgan belgi; har biri ba’zan noto‘g‘ri ishlaydi va qo‘llab-quvvatlashni talab qiladi.

## Asosiy hodisalar

| Hodisa | Qachon | Bloklay oladimi |
|---|---|---|
| `SessionStart` | Sessiya boshlanganda yoki davom etganda (`startup`, `resume`, `clear`, `compact`, `fork`) | Yo‘q; stdout kontekstga qo‘shiladi |
| `UserPromptSubmit` | Xabaringiz agentga yetishidan oldin | Ha; stdout yoki `additionalContext` qo‘shiladi |
| `PreToolUse` | Asbob chaqiruvidan **oldin** | **Ha** — chaqiruv bajarilmaydi |
| `PermissionRequest` | Ruxsat so‘rovi chiqmoqchi bo‘lganda | `decision.behavior` orqali (allow/deny) |
| `PostToolUse` | Asbob **muvaffaqiyatli** bajarilgandan keyin | Yo‘q (asbob bajarilgan); xabar agentga boradi |
| `PostToolUseFailure` | Asbob xato bilan tugaganda | Yo‘q |
| `Stop` | Agent javobini tugatmoqchi bo‘lganda | **Ha** — ishni davom ettirishga majburlaydi |
| `SubagentStart`, `SubagentStop` | Subagent boshlanganda / tugaganda | `SubagentStop` — ha |
| `PreCompact`, `PostCompact` | Ixchamlashdan oldin / keyin | `PreCompact` — ha |
| `Notification` | Claude Code xabarnoma yuborganda (sizni kutyapti) | Yo‘q |
| `InstructionsLoaded`, `FileChanged`, `CwdChanged`, `ConfigChange` | Ko‘rsatma yuklanganda, fayl o‘zgarganda, papka almashganda, sozlama o‘zgarganda | Turlicha |
| `SessionEnd` | Sessiya tugaganda | Yo‘q |

Jami 30 dan ortiq hodisa bor (`PreSkillShellCommand`, `WorktreeCreate`, `Elicitation`, `TaskCompleted` va boshqalar) — to‘liq ro‘yxat hujjatda.

## Konfiguratsiya

::: api "hooks": { Hodisa: [{ matcher, hooks: [{ type, command }] }] } ¦ settings.json
Hook’lar sozlamalar faylida: `~/.claude/settings.json` (shaxsiy), `.claude/settings.json` (jamoa, commit qilinadi), `.claude/settings.local.json`, tashkilot sozlamalari, plugin’ning `hooks/hooks.json`, skill va subagent frontmatter’i. Hamma darajadagilar **birlashadi** — mos keladigan hammasi ishlaydi (parallel).

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [{ "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/protect-files.sh" }]
      },
      {
        "matcher": "Bash",
        "hooks": [{ "type": "command", "if": "Bash(git push *)", "command": "./.claude/hooks/check-branch.sh", "timeout": 30 }]
      }
    ]
  }
}
```

**Matcher:** `"*"`, `""` yoki yo‘q — hammasi; faqat harf, raqam, `_`, `-`, bo‘shliq, `,`, `|` bo‘lsa — **aniq nomlar** ro‘yxati (`Edit|Write`); boshqa belgi bo‘lsa — **regex** (`^Notebook`, `mcp__github__.*`). `mcp__github` (yulduzsiz) hech narsaga mos kelmaydi. `if` — ruxsat qoidasi sintaksisidagi qo‘shimcha filtr.

**Turlari:** `command` (shell yoki `args` bilan exec), `http` (POST), `mcp_tool` (MCP server asbobi), `prompt` (bitta model chaqiruvi qaror qiladi), `agent` (asboblari bor tekshiruvchi agent, eksperimental). Standart timeout: buyruq/HTTP — 600 s, `prompt` — 30 s, `agent` — 60 s.

**Qachon:** formatlash, himoya, tekshiruv, xabarnoma, audit. **Qachon emas:** mulohaza talab qiladigan qaror — skill yoki agentning o‘zi.

**Tipik xato:** skriptga ijro huquqini bermaslik (`chmod +x`), yoki `~/.zshrc` dagi `echo` JSON chiqishini buzishi — Claude Code stdout’ni faqat butunlay bitta JSON obyekt bo‘lsa JSON deb o‘qiydi.
:::

## Kirish: stdin’dagi JSON

Har hodisada skript stdin’dan JSON oladi. Umumiy maydonlar: `session_id`, `transcript_path`, `cwd`, `permission_mode`, `hook_event_name`. Hodisaga xoslari:

```json
{
  "session_id": "abc123",
  "cwd": "/home/ali/taskflow",
  "permission_mode": "auto",
  "hook_event_name": "PreToolUse",
  "tool_name": "Edit",
  "tool_input": { "file_path": "/home/ali/taskflow/.env", "old_string": "…", "new_string": "…" },
  "tool_use_id": "toolu_01ABC"
}
```

`UserPromptSubmit` — `prompt`; `PostToolUse` — `tool_input` va `tool_response`; `Stop` — `stop_hook_active`; `SessionStart` — `source`. Muhit o‘zgaruvchilari: `CLAUDE_PROJECT_DIR`, plugin’da `CLAUDE_PLUGIN_ROOT`.

## Chiqish: kod va JSON

| Chiqish | Natija |
|---|---|
| **0** | Muvaffaqiyat, e’tiroz yo‘q. `PreToolUse` da — **ruxsat emas**: oddiy ruxsat oqimi davom etadi. `SessionStart`, `UserPromptSubmit` da stdout kontekstga qo‘shiladi |
| **2** | Bloklovchi xato: stderr — sabab. `PreToolUse` — chaqiruv bekor, stderr agentga; `Stop` — agent davom etadi; `PostToolUse` — stderr agentga (asbob allaqachon bajarilgan) |
| Boshqa | Bloklamaydigan xato — amal davom etadi (agar `onFailure: "block"` bo‘lmasa) |

Ko‘proq nazorat — 0 bilan chiqib, stdout’ga JSON:

```json
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "Migratsiyalar papkasidagi qo‘llangan fayllar o‘zgartirilmaydi — yangi migratsiya yarat"
  }
}
```

`permissionDecision`: `allow` (so‘rovni o‘tkazib yuborish; `deny`/`ask` qoidalari baribir ishlaydi), `deny`, `ask` (foydalanuvchidan so‘rash), `defer` (faqat `-p` rejimida). Bir nechta hook javob bersa — **eng qat’iysi**: `deny` > `defer` > `ask` > `allow`; `additionalContext` hammasidan yig‘iladi. Boshqa maydonlar: `continue: false` + `stopReason` (agentni butunlay to‘xtatish), `systemMessage` (foydalanuvchiga ogohlantirish), `decision: "block"` + `reason` (`PostToolUse`, `Stop` va boshqalarda).

## TaskFlow hook’lari

**1. Tahrirdan keyin formatlash** (`PostToolUse`):

```json
{ "matcher": "Edit|Write",
  "hooks": [{ "type": "command", "command": "f=$(jq -r '.tool_input.file_path') && npx prettier --write --ignore-unknown \"$f\"" }] }
```

**2. Himoyalangan fayllar** (`PreToolUse`, `.claude/hooks/protect-files.sh`):

```bash
#!/bin/bash
INPUT=$(cat)
FILE=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')
FILE="${FILE//\\//}"                                   # Windows \ → /
for p in ".env" "package-lock.json" ".git/" "prisma/migrations/"; do
  if [[ "$FILE" == *"$p"* ]]; then
    echo "Bloklandi: $FILE himoyalangan ($p). Yangi migratsiya yarating yoki menga ayting." >&2
    exit 2
  fi
done
exit 0
```

Bu faqat `Edit`/`Write` ni to‘xtatadi; `sed -i` kabi buyruqlar uchun — `Edit(...)` `deny` qoidalari va sandbox (10-bob).

**3. Typecheck’siz tugatmaslik** (`Stop`):

```json
{ "hooks": [{ "type": "command", "command": "pnpm tsc --noEmit 1>&2 || exit 2" }] }
```

Agent tugatmoqchi bo‘lganda typecheck ishga tushadi; xato bo‘lsa — kompilyator chiqishi agentga qaytadi va u davom etadi. Cheksiz siklga qarshi: Claude Code ketma-ket 8 marta bloklangandan keyin to‘xtatishga ruxsat beradi; murakkabroq skriptda `stop_hook_active` maydoni `true` bo‘lsa — darhol 0 bilan chiqing.

**4. Ixchamlashdan keyin eslatma** (`SessionStart`, matcher `compact`):

```json
{ "matcher": "compact",
  "hooks": [{ "type": "command", "command": "echo 'Eslatma: pnpm ishlat; sprint — auth refaktor; prisma/migrations ga tegma.' && git log --oneline -5" }] }
```

## Prompt va agent hook’lari

`type: "prompt"` — kichik model hodisa ma’lumotini ko‘rib qaror qiladi (`{"ok": false, "reason": "…"}`); `type: "agent"` — asboblari bor tekshiruvchi (masalan, `Stop` da “testlar haqiqatan o‘tdimi — ishga tushirib ko‘r”). Ular **deterministik emas** — boshqa model baribir hal qiladi. Haqiqiy majburlash uchun `command`, `http` yoki `mcp_tool` va kerak bo‘lsa `onFailure: "block"` (hook ishlamay qolsa ham amal bloklansin — masalan, sirlarni skanerlovchi hook).

::: rare
- **`async: true`** — hook fonda, agentni kutdirmaydi (loglar, xabarnomalar).
- **`updatedInput`** — `PreToolUse`/`PermissionRequest` da asbob kirishini o‘zgartirish (bitta asbobga bitta “qayta yozuvchi”).
- **`CLAUDE_ENV_FILE`** + `SessionStart` — muhit o‘zgaruvchilarini sessiya bo‘yi saqlash.
- **`FileChanged`** — fayl qanday o‘zgarishidan qat’i nazar (shu jumladan `Bash` orqali) formatlash.
- **`allowManagedHooksOnly`**, **`disableAllHooks`** — tashkilot darajasida boshqarish.
- **`/hooks`** menyusi — qaysi hook’lar faolligini ko‘rish.
:::

## Muqobillar

| Vosita | Qachon hook o‘rniga |
|---|---|
| **`deny` qoidasi** | Faqat “ruxsat yo‘q” kerak — skriptsiz, soddaroq (10-bob) |
| **Sandbox** | OS darajasida fayl va tarmoq chegarasi |
| **git hook / pre-commit** | Agentdan qat’i nazar, har commit’da (odamlar uchun ham) |
| **CI** | Merge oldidan yakuniy darvoza |
| **Skill** | Mulohaza kerak bo‘lgan jarayon |

Odatda ular **birga** ishlaydi: hook agentni darhol tuzatishga yo‘naltiradi, CI esa baribir yakuniy kafolat.

## Tipik xatolar

1. **Afzalliklarni hook’ga aylantirish** — istisnolar paydo bo‘lganda hook xalaqit beradi.
2. **`PreToolUse` da 0 = ruxsat deb o‘ylash** — 0 faqat “e’tiroz yo‘q”.
3. **Sababni stdout’ga yozish** — 2-kod bilan agent faqat **stderr** ni ko‘radi.
4. **JSON’ni noto‘g‘ri darajaga qo‘yish** — `additionalContext` `hookSpecificOutput` ichida bo‘lishi kerak.
5. **Shell profilidagi `echo` JSON’ni buzadi.**
6. **`Stop` hook’da cheksiz sikl** — `stop_hook_active` tekshiruvisiz.
7. **Sekin hook har tahrirda** — butun loyiha testi `PostToolUse` da; tezini qo‘ying, to‘lig‘i — `Stop` yoki CI.
8. **Faqat `Edit` ni bloklash** — `Bash` orqali o‘zgartirish ochiq qoladi.
9. **`prompt`/`agent` hook’ni qat’iy qoida deb bilish.**
10. **Skriptga `chmod +x` bermaslik** yoki nisbiy yo‘l (`$CLAUDE_PROJECT_DIR` o‘rniga).

## Xavfsizlik

- Loyiha hook’lari — sizning kompyuteringizda ishlaydigan **kod**: begona repo’dagi `.claude/settings.json` hook’lari ishonch oynasidan keyin ishlaydi — ularni o‘qing.
- Hook stdin’dagi ma’lumot (fayl yo‘li, buyruq) agentdan keladi — uni shell’da qo‘shtirnoqsiz ishlatmang (`"$f"`), aks holda in’ektsiya.
- `if` filtri “eng yaxshi harakat” — qat’iy ruxsat/taqiq ruxsat tizimida bo‘lsin.
- `http` hook’lar uchun `allowedHttpHookUrls`; sirlarni sarlavhalarga faqat `allowedEnvVars` orqali.
- Tashkilot siyosati: `allowManagedHooksOnly` — faqat markaziy hook’lar.

::: new Hook’lar 2026
- **Yangi turlar:** `http`, `mcp_tool`, `prompt`, `agent`; **`onFailure: "block"`** (v2.1.295+).
- **`defer`** qarori (`-p` rejimida), **`PermissionDenied`** va **`retry`**.
- **Yangi hodisalar:** `PostToolBatch`, `InstructionsLoaded`, `FileChanged`, `PreModelSwitch`, `PreSkillShellCommand`, `WorktreeCreate` va boshqalar.
- **`if`** maydoni — ruxsat qoidasi sintaksisida filtr; **`args`** — shell’siz exec.
:::

## Mashqlar

Sandbox’da hook skripti JS funksiya sifatida yoziladi: kirish — hodisa JSON’i, chiqish — `{ exitCode, stdout, stderr }`.

:::: ex oson | Himoyalangan fayllar
`protectFiles(input)` — `PreToolUse` hook’i. `tool_name` — `Edit` yoki `Write` bo‘lmasa — `{ exitCode: 0 }`. `tool_input.file_path` dagi `\` lar `/` ga almashtiriladi; yo‘lda `PROTECTED` (berilgan: `.env`, `package-lock.json`, `.git/`, `prisma/migrations/`) dan biri **qism-satr** sifatida bo‘lsa — `{ exitCode: 2, stderr: 'Bloklandi: <yo‘l> himoyalangan (<naqsh>)' }` (birinchi mos naqsh); aks holda `{ exitCode: 0 }`.
::: ans
```js
function protectFiles(input) {
  if (!['Edit', 'Write'].includes(input.tool_name)) return { exitCode: 0 }
  const file = String(input.tool_input?.file_path ?? '').replace(/\\/g, '/')
  const hit = PROTECTED.find(p => file.includes(p))
  return hit ? { exitCode: 2, stderr: `Bloklandi: ${file} himoyalangan (${hit})` } : { exitCode: 0 }
}
```
Qism-satr tekshiruvi qo‘pol: `.env` `.environment.ts` ni ham ushlaydi. Haqiqiy loyihada aniqroq naqsh yoki `deny` qoidalari (`Edit(./.env)`) yaxshiroq; hook — qo‘shimcha himoya va agentga **tushunarli sabab** berish uchun.
:::
::::

:::: ex o‘rta | Matcher
`matches(matcher, name)` — Claude Code matcher qoidalari: `undefined`, `''` yoki `'*'` — hammasi; faqat `[A-Za-z0-9_\- ,|]` belgilaridan iborat — `|` yoki `,` bilan ajratilgan aniq nomlar (bo‘shliqlar kesiladi); boshqa holda — JS regex, langarsiz (`test`). Noto‘g‘ri regex — `false`.
::: ans
```js
function matches(matcher, name) {
  if (matcher === undefined || matcher === '' || matcher === '*') return true
  if (/^[A-Za-z0-9_\- ,|]+$/.test(matcher)) return matcher.split(/[|,]/).map(s => s.trim()).filter(Boolean).includes(name)
  try { return new RegExp(matcher).test(name) } catch { return false }
}
```
Nozik joy: `mcp__github` — faqat harf va `_`, demak **aniq nom**; hech qaysi asbob shunday atalmagani uchun hech narsaga mos kelmaydi. Server asboblarining hammasi — `mcp__github__.*` (regex).
:::
::::

:::: ex qiyin | Natijalarni birlashtirish
`combine(results)` — bitta `PreToolUse` hodisasidagi bir nechta hook natijasi (`{ exitCode, stdout, stderr }`). Qoidalar: 2-kod — `deny`, sabab — `stderr`; 0-kod va stdout **butunlay** bitta JSON obyekt (atrofida faqat bo‘shliq) bo‘lsa — `hookSpecificOutput.permissionDecision` (sabab — `permissionDecisionReason`) va `hookSpecificOutput.additionalContext`; aks holda stdout e’tiborsiz. Yakuniy qaror — eng qat’iysi: `deny` > `defer` > `ask` > `allow`; hech biri yo‘q — `null`. Qaytaradi `{ decision, reasons, context }` — `reasons` — yakuniy qarorga mos sabablar, `context` — barcha `additionalContext` (tartib bilan).
::: ans
```js
const RANK = ['deny', 'defer', 'ask', 'allow']

function combine(results) {
  const votes = [], context = []
  for (const r of results) {
    if (r.exitCode === 2) { votes.push({ d: 'deny', reason: r.stderr || '' }); continue }
    if (r.exitCode !== 0) continue
    let j
    try { j = JSON.parse((r.stdout || '').trim()) } catch { continue }
    if (!j || typeof j !== 'object' || Array.isArray(j)) continue
    const h = j.hookSpecificOutput || {}
    if (h.additionalContext) context.push(h.additionalContext)
    if (RANK.includes(h.permissionDecision)) votes.push({ d: h.permissionDecision, reason: h.permissionDecisionReason || '' })
  }
  if (!votes.length) return { decision: null, reasons: [], context }
  const decision = RANK.find(d => votes.some(v => v.d === d))
  return { decision, reasons: votes.filter(v => v.d === decision).map(v => v.reason).filter(Boolean), context }
}
```
Bitta hook’ning `deny` i boshqa hook’ni to‘xtatmaydi — hammasi **parallel** va oxirigacha ishlaydi. Shuning uchun loglovchi hook bloklangan buyruqni ham yozadi.
:::
::::

:::: ex o‘rta | settings.json hook’lari
TaskFlow `.claude/settings.json` ini yozing (`hooks` ichida): `PostToolUse` — matcher `Edit|Write`, prettier bilan formatlash (`prettier --write`); `PreToolUse` — matcher `Edit|Write`, buyruq `$CLAUDE_PROJECT_DIR` orqali `.claude/hooks/protect-files.sh`; `Stop` — `tsc --noEmit` va `exit 2`; `SessionStart` — matcher `compact`, `echo` bilan eslatma. Hamma handler’lar `"type": "command"`.
::: ans
```json
{
  "hooks": {
    "PostToolUse": [
      { "matcher": "Edit|Write",
        "hooks": [{ "type": "command", "command": "f=$(jq -r '.tool_input.file_path') && npx prettier --write --ignore-unknown \"$f\"" }] }
    ],
    "PreToolUse": [
      { "matcher": "Edit|Write",
        "hooks": [{ "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/protect-files.sh" }] }
    ],
    "Stop": [
      { "hooks": [{ "type": "command", "command": "pnpm tsc --noEmit 1>&2 || exit 2" }] }
    ],
    "SessionStart": [
      { "matcher": "compact",
        "hooks": [{ "type": "command", "command": "echo 'Eslatma: pnpm ishlat; prisma/migrations ga tegma.'" }] }
    ]
  }
}
```
:::
::::

:::: ex oson | Stop hook
`stopHook(input, typecheck)` — `typecheck()` → `{ ok, output }` (berilgan). `input.stop_hook_active === true` bo‘lsa — darhol `{ exitCode: 0 }` (typecheck chaqirilmaydi); typecheck o‘tsa — `{ exitCode: 0 }`; o‘tmasa — `{ exitCode: 2, stderr: 'Typecheck xatolari — tuzatmasdan tugatma:\n' + output }`.
::: ans
```js
function stopHook(input, typecheck) {
  if (input.stop_hook_active === true) return { exitCode: 0 }
  const r = typecheck()
  return r.ok ? { exitCode: 0 } : { exitCode: 2, stderr: 'Typecheck xatolari — tuzatmasdan tugatma:\n' + r.output }
}
```
`stop_hook_active` — agent allaqachon shu hook tufayli davom etayotganini bildiradi. Uni tekshirish oddiy “bir martalik” siyosat; qat’iyroq variant — hisoblagich bilan bir necha urinishga ruxsat berish. Claude Code baribir 8 ta ketma-ket bloklashdan keyin to‘xtatishga ruxsat beradi.
:::
::::

::: q
1. Hook va `CLAUDE.md` ko‘rsatmasining asosiy farqi nima? Qachon qaysi biri kerak?
2. Qaysi hodisalar amalni bloklay oladi va qaysilari yo‘q?
3. Matcher qanday ishlaydi: aniq nom va regex qachon qo‘llanadi?
4. `PreToolUse` hook’ining 0, 2 va boshqa chiqish kodlari nimani bildiradi?
5. JSON chiqishda `permissionDecision` qiymatlari va ularni birlashtirish tartibi qanday?
6. `Stop` hook bilan qanday qilib “typecheck’siz tugatmaslik”ka erishiladi va cheksiz sikldan qanday saqlaniladi?
7. `prompt`/`agent` hook’lari nega deterministik emas?
8. Begona repo hook’lari qanday xavf tug‘diradi?
:::

::: src
- [Claude Code: Automate actions with hooks](https://code.claude.com/docs/en/hooks-guide)
- [Claude Code: Hooks reference](https://code.claude.com/docs/en/hooks)
- [Claude Code: Best practices — enforce the rules that can't have exceptions](https://code.claude.com/docs/en/best-practices)
- [Claude Code: Configure permissions](https://code.claude.com/docs/en/permissions)
:::
