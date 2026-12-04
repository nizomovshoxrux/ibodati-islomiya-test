---
num: 12
title: AI kodini review: tekshiruv, TDD va mas’uliyat
short: AI kodini review
en: Reviewing AI-written code — checks, TDD and ownership
zone: navy
zonename: Sifat va avtomatlashtirish
roadmap: 28-hafta
time: 4–5 soat
versions: Claude Code 2.1.336 · /code-review · /security-review · /verify · Code Review (GitHub)
lead: Agent bir soatda yozgan kodni o‘qish ko‘pincha uni yozishdan qiyinroq — u ishonarli ko‘rinadi, testlari “o‘tadi” va PR tavsifi “hammasi tayyor” deydi. Lekin merge tugmasini **siz** bosasiz va production’da yiqilsa javobgar ham siz. Bu bobda AI kodidagi tipik xatolar, agentga o‘zini tekshirish imkonini berish, testni oldin yozish (TDD) va testlarni qulflash, `/code-review` va boshqa avtomatik review’lar, GitHub’dagi Code Review xizmati va odam review’ining cheklisti.
---

## Nega AI kodi alohida e’tibor talab qiladi

**Vazifasi.** Agent kodiga “hamkasb kodi” kabi emas, **o‘zingiz yozgan, lekin eslamaydigan kod** kabi qarash.

Uch sabab:

1. **Hajm.** Agent bir kunda odam bir haftada yozadigan diff’ni beradi; review — tor bo‘g‘iz.
2. **Ishonarlilik.** Model kodi silliq: nomlar to‘g‘ri, izohlar bor, testlar yashil. Xato — ko‘rinmaydigan joyda: chegaraviy holat, yutilgan istisno, mavjud bo‘lmagan API.
3. **Idrok bilan haqiqat farqi.** METR’ning 2025-yilgi tasodifiy tajribasida tajribali dasturchilar AI bilan vazifalarni **19% sekinroq** bajarishgan, lekin o‘zlarini ~20% **tezroq** deb hisoblashgan. 2026-yil fevralidagi yangilanishda yangi vositalar bilan tezlashish belgilari bor, lekin mualliflar o‘lchovni “juda zaif dalil” deb atashadi. Xulosa: his-tuyg‘u emas, **tekshiruv** ishonch beradi.

“Agent yozdi” — sabab emas. Diff’ni tushunmasangiz, merge qilmang.

::: fig Tekshiruv qatlamlari: arzon va tezdan — qimmat va ishonchligacha
<!--dg:review_layers-->
:::

## AI kodidagi tipik xatolar

| Xato | Qanday ko‘rinadi | Qanday ushlanadi |
|---|---|---|
| **Mavjud bo‘lmagan paket yoki API** | `import { retry } from 'axios-retry-plus'`; noto‘g‘ri metod nomi | `tsc`, lockfile diff’i, paket reyestri tekshiruvi |
| **Testni “tuzatish”** | `expect` yumshatilgan, `.skip`, `it.only`, snapshot yangilangan | Test fayllari diff’ini birinchi o‘qish; testlarni qulflash |
| **Yutilgan xato** | `catch {}`, `catch (e) { return null }`, `?? []` bilan yashirish | Xato yo‘llari bo‘yicha savol: “bu yerda nima bo‘ladi?” |
| **Chegaraviy holatlar** | `null`, bo‘sh ro‘yxat, vaqt mintaqasi, parallel so‘rov | Spec’dagi chegaraviy holatlarga testlar |
| **Doiradan chiqish** | So‘ralmagan fayllar, formatlash “shovqini”, qo‘shimcha refaktor | `git diff --stat`, kichik PR |
| **Ortiqcha murakkablik** | Bitta ishlatish uchun interfeys, fabrika, konfiguratsiya | `/simplify`, “eng oddiy yechim” talabi |
| **Takror kod** | Mavjud yordamchi funksiya o‘rniga yangisi | Repo’ni bilgan reviewer, `CLAUDE.md` da yordamchilar ro‘yxati |
| **Eskirgan API** | Eski kutubxona versiyasining sintaksisi | Typecheck, versiyani `CLAUDE.md` da ko‘rsatish |
| **Xavfsizlik** | Satrlar bilan SQL, avtorizatsiya tekshiruvisiz endpoint, keng CORS | `/security-review`, SAST, odam |
| **Yolg‘on hisobot** | “Hamma testlar o‘tdi” — lekin ishga tushirilmagan | Dalil talab qilish: buyruq va chiqishi |

::: warn Slopsquatting
USENIX Security 2025’dagi tadqiqot 16 model yozgan 576 000 kod namunasida **mavjud bo‘lmagan paket nomlari**ni topgan: tijoriy modellarda o‘rtacha kamida 5,2%, ochiq modellarda 21,7%, jami 205 474 ta noyob “o‘ylab topilgan” nom. Hujumchi shu nomlarni npm/PyPI’da ro‘yxatdan o‘tkazib, zararli kod qo‘yishi mumkin. Har yangi bog‘liqlikni tekshiring: mavjudmi, kim chiqargan, qachondan beri, qancha yuklab olinadi.
:::

## Agentga tekshiruv bering

**Vazifasi.** “Tayyor ko‘rinadi”ni “tayyor”dan ajratadigan **o‘tdi/yiqildi** signali — shunda agent siklni o‘zi yopadi va siz test to‘plami bo‘lib qolmaysiz.

Tekshiruv deyarli har narsa bo‘lishi mumkin: test fayli, build’ning exit kodi, linter, natijani fixture bilan solishtiruvchi skript, maket yonidagi brauzer skrinshoti. Repo’da shunday buyruq bo‘lsa, `CLAUDE.md` dagi eng foydali qator — uni ishga tushirish buyrug‘i.

Qat’iylik darajalari:

| Usul | Kim majburlaydi |
|---|---|
| Promptda: “keyin auth testlarini ishga tushir va o‘tguncha davom et” | Model o‘zi |
| `/goal tests/auth dagi hamma testlar o‘tadi va lint toza` | Alohida model har turn’dan keyin tekshiradi |
| `Stop` hook: `pnpm tsc --noEmit 1>&2 \|\| exit 2` (8-bob) | Harness — typecheck o‘tmaguncha tugatolmaydi |
| `/code-review` — kodni yozilishini ko‘rmagan subagent | Mustaqil kontekst |
| `/verify` — ilovani build qilib, ishga tushirib, natijani ko‘radi | Testlar ko‘rmaydigan xatolar |

Qaysi birini tanlasangiz ham — **dalil** so‘rang: ishga tushirilgan buyruq va uning chiqishi yoki skrinshot. “Hamma testlar o‘tdi” degan gap o‘zi deyarli hech narsa demaydi; chiqishni o‘qish qayta ishga tushirishdan tezroq. Siz kuzatmagan sessiya uchun bu — yagona dalil.

## TDD: avval test, keyin kod

**Vazifasi.** Agentga aniq, o‘zgarmas nishon berish: testlar **spetsifikatsiya**, kod — ularni qondirish.

::: fig Agent bilan TDD: testlar qulflanadi, agent faqat kodni o‘zgartiradi
<!--dg:tdd_cycle-->
:::

1. **Qizil.** Spec bo‘yicha testlarni yozing (o‘zingiz yoki agent bilan) — implementatsiyasiz. Ishga tushiring: **yiqilishi** kerak, va to‘g‘ri sabab bilan (`fetchUser is not a function` emas, assertion).
2. **Commit.** Testlarni alohida commit qiling — keyin o‘zgarganini diff darhol ko‘rsatadi.
3. **Yashil.** “Testlarni o‘zgartirmasdan, ular o‘tadigan qilib implementatsiya qil” — va buni majburlang: `PreToolUse` hook test fayllarini tahrirlashni bloklaydi (mashq 12.3) yoki shu bosqichga `deny: ["Edit(**/*.test.ts)"]`.
4. **Refaktor.** Testlar yashil — endi tozalash (`/simplify`), testlar yana o‘tadi.
5. **Review.** Spec bo‘yicha: har talab bajarilganmi, ro‘yxatdagi chegaraviy holatlarga test bormi.

```text
tests/rate-limit.test.ts dagi testlar SPEC.md ning 1–4-bandlariga mos.
Testlarni o‘zgartirma. src/middleware/rate-limit.ts ni ular o‘tadigan qilib yoz.
Har o‘zgarishdan keyin `pnpm test tests/rate-limit.test.ts` ni ishga tushir; oxirida chiqishni ko‘rsat.
```

Nega ishlaydi: agent nishonga qarab takrorlay oladi (test chiqishini o‘qiydi, tuzatadi), lekin nishonni **siljita olmaydi**. Testsiz “tuzat” topshirig‘ida esa eng oson yo‘l — testni o‘zgartirish.

::: tip Maslahat
Test sifatini ham tekshiring: agent yozgan testlar ko‘pincha implementatsiyani takrorlaydi (mock’lar o‘zi qaytargan qiymatni tekshiradi). **Mutatsion test** (Stryker) — kodga kichik o‘zgarish kiritib, testlar uni ushlashini tekshiradi (mashq 12.5). Tirik qolgan mutant — testlanmagan xatti-harakat.
:::

## /code-review va qo‘shni buyruqlar

::: api /code-review [low|medium|high|xhigh|max|ultra] [--fix] [--comment] [--max-findings n|all] [maqsad] ¦ bundled skill
Joriy branch’ning o‘zgarishlarini (upstream’dan oldingi commit’lar + commit qilinmaganlar) **to‘g‘rilik xatolari** uchun ko‘rib chiqadi. Terminalda fonda, **alohida kontekstli** subagent sifatida ishlaydi — kodni yozgan mulohazani ko‘rmagan, shuning uchun unga “ishonib qolmaydi”. `CLAUDE.md` ga amal qiladi.

```text
/code-review                     # joriy branch
/code-review high --fix          # chuqurroq, topilganlarni tuzatadi
/code-review 1234 --comment      # PR #1234, inline izohlar sifatida
/code-review main...feature/rl   # ikki branch farqi
/code-review ultra               # bulutda ko‘p agentli chuqur review
```

**Effort:** `low` — eng ishonchli topilmalar, kam soxta signal; `medium`…`max` — qamrov kengayadi. **Qaytaradi:** topilmalar ro‘yxati (fayl, qator, qisqa tavsif, toifa) — suhbatga yoki `--comment` bilan PR’ga.

**Qachon:** har PR’dan oldin, ayniqsa agent yozgan diff uchun. **Qachon emas:** uslub va formatlash — bu linter ishi.

**Tipik xato:** `--fix` dan keyin `/rewind` bilan qaytaraman deb o‘ylash — fondagi review tahrirlari checkpoint’dan tashqarida; git bilan qaytaring.
:::

| Buyruq | Nima qiladi |
|---|---|
| `/security-review` | Branch diff’ini xavfsizlik uchun: in’ektsiya, avtorizatsiya, ma’lumot sizishi |
| `/simplify` | To‘rt parallel agent: mavjud yordamchilarni qayta ishlatish, soddalashtirish, samaradorlik, abstraksiya darajasi — **tuzatishlarni qo‘llaydi**, xato qidirmaydi |
| `/verify` | Ilovani build qilib ishga tushiradi va natijani kuzatadi |
| `/diff` | Nima o‘zgarganini ko‘rsatadi |

**Spec bo‘yicha review.** Umumiy “xato qidir” o‘rniga rejangizga qarshi tekshirish:

```text
subagent bilan rate limiter diff’ini SPEC.md ga qarshi review qil: har talab bajarilganmi,
ro‘yxatdagi chegaraviy holatlarga test bormi; faqat to‘g‘rilikka ta’sir qiladigan kamchiliklar, uslubni tashla
```

::: warn Diqqat
“Uslubni tashla”ni olib tashlamang. Muammo qidirishga buyurilgan reviewer **doim** nimadir topadi. Har topilmani tuzatsangiz — ortiqcha abstraksiya qatlamlari va bo‘lishi mumkin bo‘lmagan holatlar uchun testlar bilan yakunlanasiz. Topilmalarni **saralang**: to‘g‘rilik va xavfsizlik — tuzatiladi, didga oid — ixtiyoriy.
:::

## Code Review: GitHub’da har PR

**Vazifasi.** Repo’dagi har PR’ni avtomatik, bir xil sifatda ko‘rib chiqish — odam review’idan **oldin**.

Team va Enterprise tariflari uchun boshqariladigan xizmat: tashkilot egasi Claude GitHub App’ni o‘rnatadi va repo’larni tanlaydi. Review Anthropic infratuzilmasida to‘rt bosqichda ishlaydi:

1. **Find** — bir nechta agent diff va atrofdagi kodni parallel ko‘radi;
2. **Verify** — tekshiruv bosqichi nomzod topilmalarni kodga solishtirib, soxta signallarni olib tashlaydi;
3. **Rank** — takrorlar birlashtiriladi, jiddiylik bo‘yicha saralanadi;
4. **Post** — tegishli qatorlarga inline izohlar, umumiy xulosa va **Claude Code Review** check run.

Review o‘zi PR’ni tasdiqlamaydi va bloklamaydi; repo’ga faqat o‘qish huquqi bilan kiradi, kodni ishga tushirmaydi. Darajalar: **Quick**, **Standard** (standart), **Deep**. Qo‘lda: yozish huquqi bor odam PR’ga `@claude review` yozadi. Nimani belgilashni `REVIEW.md` va `CLAUDE.md` sozlaydi; `REVIEW.md` **asosiy branch’dan** o‘qiladi, PR’ning o‘zidan emas — PR muallifi review qoidalarini o‘zgartira olmaydi.

| Variant | Nima boshlaydi | Qayerda |
|---|---|---|
| Code Review | PR hodisasi yoki `@claude review` | Anthropic infratuzilmasi |
| `/code-review` | Siz, sessiyada | Sizning sessiyangiz, har tarifda |
| `/code-review ultra` | Siz | Bulut sandbox |
| GitHub Actions / GitLab CI (13-bob) | Pipeline hodisalari | O‘z runner’laringiz |
| O‘z reviewer’ingiz (7-bob) | Siz yoki agent | Claude Code qayerda bo‘lsa |

::: note Eslatma
Topilmasiz review “kod xatosiz va xavfsiz” degani emas. Avtomatik review — qatlamlardan biri; u odam review’ini **qisqartiradi**, almashtirmaydi.
:::

## Odam review’i: cheklist

**Vazifasi.** Cheklangan vaqtni eng xavfli joylarga sarflash.

1. **Hajm.** `git diff --stat`. ~400 qatordan katta va bog‘liq bo‘lmagan o‘zgarishlar — bo‘lishni so‘rang.
2. **Testlar birinchi.** Nima tekshirilyapti? Test fayllari **o‘zgarganmi** — nega? `skip`, `only`, yumshatilgan assertion, yangilangan snapshot?
3. **Bog‘liqliklar.** `package.json`/lockfile’da yangi paket — mavjudmi, nomi mashhur paketga o‘xshashmi (typosquat), yaqinda yaratilganmi?
4. **Xato yo‘llari.** Har `catch`, `?? default`, `|| null` — xato **yashirilyaptimi**?
5. **Chegaralar.** Kiruvchi ma’lumot validatsiyasi, avtorizatsiya, SQL parametrlari, sirlar.
6. **Doira.** So‘ralmagan fayllar, “yo‘l-yo‘lakay” refaktor, o‘chirilgan kod.
7. **Ishga tushirib ko‘ring.** Kamida asosiy yo‘lni — yoki `/verify` natijasini.
8. **Tushuntira olasizmi?** Har funksiya nega shunday ekanini ayta olmasangiz — so‘rang yoki qayta yozdiring.

**PR gigiyenasi.** Kichik, mantiqiy commit’lar; PR tavsifida — nima, nega, **qanday tekshirildi** (buyruq va chiqish), xavf va orqaga qaytarish rejasi, AI ishtiroki (mashq 12.4). Branch protection: agent ochgan PR’ni kamida bitta odam tasdiqlaydi, agent o‘z PR’ini merge qilmaydi (auto rejim klassifikatori buni standart bo‘yicha bloklaydi).

**Nimani o‘lchash.** Yozilgan qatorlar emas: qaytarilgan (revert) PR’lar, review aylanishlari soni, CI yiqilishlari, production’ga o‘tib ketgan xatolar. Agent ishini baholashning yagona halol yo‘li — **natija sifati**.

::: rare
- **`/code-review --max-findings all`** — standart chegarasiz hamma topilmalar.
- **`skillOverrides: { "code-review": "user-invocable-only" }`** — agent review’ni o‘zi boshlamasin.
- **`claude ultrareview`** — CI’dan bulutli chuqur review; natijani stdout’ga chiqaradi.
- **Claude Approvals** — Code Review natijasi tasdiqlash siyosatida hisoblanadigan repo’lar.
- **Security guidance plugin** — sessiya davomida agent o‘z o‘zgarishlarini xavfsizlik uchun ko‘rib chiqadi.
- **O‘z `code-review` skill’ingiz** — bir xil nomli loyiha skill’i o‘rnatilganini almashtiradi.
:::

## Muqobillar

| Vosita | Nimani beradi |
|---|---|
| **Typecheck, linter** (`tsc`, ESLint) | Deterministik, arzon — birinchi qatlam |
| **SAST** (Semgrep, CodeQL) | Ma’lum xavfsizlik naqshlari, qoidalar bilan |
| **Mutatsion test** (Stryker) | Testlar haqiqatan nimani ushlashi |
| **Property-based test** (fast-check) | Model o‘ylamagan kirishlar |
| **Juft review** | Kontekst va domen bilimi — almashtirib bo‘lmaydi |
| **Ikkinchi sessiya** | Bepul mustaqil reviewer: biri yozadi, ikkinchisi `@fayl` ni o‘qib review qiladi |

## Tipik xatolar

1. **Yashil CI’ga ishonib, diff’ni o‘qimaslik.**
2. **Test fayllari o‘zgarganini ko‘rmaslik** — agent testni “tuzatgan”.
3. **“Hamma testlar o‘tdi” gapini dalil deb qabul qilish.**
4. **Reviewer’ning har topilmasini tuzatish** — kod shishib ketadi.
5. **Bitta ulkan PR** — review qilib bo‘lmaydi, odam “LGTM” yozadi.
6. **Yangi paketni tekshirmasdan qabul qilish** — slopsquatting.
7. **Kodni yozgan sessiyaning o‘zidan review so‘rash** — u o‘z mulohazasiga ishonadi; yangi kontekst kerak.
8. **TDD’da testlarni qulflamaslik.**
9. **Avtomatik review topilmasiz — “xavfsiz” deb merge qilish.**
10. **Tushunmagan kodni merge qilish** — keyin uni hech kim tuzata olmaydi.

## Xavfsizlik

- Agent kodi xavfsizlik review’idan **o‘tadi**, istisnosiz: autentifikatsiya, avtorizatsiya, kirish validatsiyasi, sirlar, bog‘liqliklar.
- `REVIEW.md`/`CLAUDE.md` dagi review qoidalarini PR muallifi o‘zgartira olmasin (asosiy branch’dan o‘qiladi — Code Review’da shunday).
- Agent PR’i uchun ham branch protection, majburiy CI va odam tasdig‘i.
- Lockfile va bog‘liqlik o‘zgarishlari — alohida e’tibor; `npm view <paket> time` va yuklab olishlar soni.

::: new Review 2026
- **`/code-review`** — bundled skill: effort darajalari, `--fix`, `--comment` (GitHub va GitLab), `--max-findings`; `/review` — taxallus.
- **`/code-review ultra`** (ultrareview) — bulutda ko‘p agentli chuqur review.
- **`/simplify`** endi faqat tozalash; xato qidirish — `/code-review`.
- **Code Review** (GitHub, Team/Enterprise) — Find → Verify → Rank → Post, Quick/Standard/Deep, `REVIEW.md`.
- **`/verify`** va **`/goal`** — ishga tushirib tekshirish va qo‘shimcha model bilan maqsad nazorati.
:::

## Mashqlar

:::: ex qiyin | Diff skaneri
`reviewDiff(diff)` — unified diff matnidan xavfli naqshlarni topadi. `+++ b/<fayl>` — joriy fayl (`/dev/null` — o‘chirilgan, o‘tkazib yuboriladi); `@@ -a,b +c,d @@` — yangi qator raqami `c` dan; `+` qator — tekshiriladi va raqam oshadi; ` ` (bo‘sh joy) — faqat raqam oshadi; `-` — oshmaydi. Qoidalar (`+` qatorlarga): `RULES` ro‘yxatidagi har `{ id, re, files? }` — `files` berilsa faqat fayl nomi unga mos kelganda. Bundan tashqari test faylida (`/\.(test|spec)\.[jt]sx?$/`) **o‘chirilgan** (`-`) qatorda `expect(` bo‘lsa — `{ file, line: null, rule: 'assertion-removed' }` (har fayl uchun bir marta). Qaytaradi `[{ file, line, rule }]` uchragan tartibda. `RULES` — “Yordamchi kod”da.
::: ans
```js
function reviewDiff(diff) {
  const out = []
  let file = null, line = 0, removedFlag = new Set()
  for (const raw of diff.split('\n')) {
    if (raw.startsWith('+++ ')) {
      const p = raw.slice(4).trim()
      file = p === '/dev/null' ? null : p.replace(/^b\//, '')
      continue
    }
    if (raw.startsWith('--- ') || raw.startsWith('diff ') || raw.startsWith('index ')) continue
    const h = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(raw)
    if (h) { line = +h[1]; continue }
    if (!file) continue
    if (raw.startsWith('+')) {
      const text = raw.slice(1)
      for (const r of RULES) {
        if (r.files && !r.files.test(file)) continue
        if (r.re.test(text)) out.push({ file, line, rule: r.id })
      }
      line++
    } else if (raw.startsWith('-')) {
      if (/\.(test|spec)\.[jt]sx?$/.test(file) && raw.includes('expect(') && !removedFlag.has(file)) {
        removedFlag.add(file)
        out.push({ file, line: null, rule: 'assertion-removed' })
      }
    } else if (raw.startsWith(' ')) line++
  }
  return out
}
```
Bu skaner review’ni almashtirmaydi — u odamning e’tiborini **qayerga qarashga** yo‘naltiradi. Shunga o‘xshash tekshiruvni `PostToolUse` hook yoki CI qadami qilish mumkin.
:::
::::

:::: ex o‘rta | Yangi bog‘liqliklar
`checkDeps(before, after, registry, { now, popular })` — `before`/`after` — `package.json` obyektlari (`dependencies` va `devDependencies` birga). Yangi qo‘shilgan har paket uchun muammolar: reyestrda yo‘q → `'mavjud emas'`; `created` (ISO sana) `now` dan 30 kundan yangi → `'yangi paket'`; `weeklyDownloads < 1000` → `'kam yuklab olinadi'`; `popular` ro‘yxatidagi paketdan Levenshtein masofasi 1 yoki 2 (o‘zi emas) → `` `o‘xshash: ${nom}` `` (birinchi mos). Reyestrda yo‘q paket uchun faqat `'mavjud emas'` (va o‘xshashlik). Muammosizlar qaytarilmaydi. Qaytaradi `[{ name, issues }]` nom bo‘yicha alifbo tartibida.
::: ans
```js
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}

function checkDeps(before, after, registry, { now, popular = [] }) {
  const deps = p => ({ ...(p.dependencies || {}), ...(p.devDependencies || {}) })
  const old = deps(before)
  const added = Object.keys(deps(after)).filter(n => !(n in old)).sort()
  const out = []
  for (const name of added) {
    const issues = []
    const info = registry[name]
    if (!info) issues.push('mavjud emas')
    else {
      if (new Date(now) - new Date(info.created) < 30 * 864e5) issues.push('yangi paket')
      if (info.weeklyDownloads < 1000) issues.push('kam yuklab olinadi')
    }
    const twin = popular.find(p => p !== name && lev(p, name) <= 2)
    if (twin) issues.push(`o‘xshash: ${twin}`)
    if (issues.length) out.push({ name, issues })
  }
  return out
}
```
Haqiqiy tekshiruvda `npm view <paket> time.created` va npm downloads API ishlatiladi; Socket, Snyk kabi vositalar buni avtomatlashtiradi.
:::
::::

:::: ex o‘rta | TDD qo‘riqchisi
`tddGuard(input, phase)` — `PreToolUse` hook mantiqi. `phase` — `'red'` (faqat testlar yoziladi) yoki `'green'` (faqat kod). Faqat `Edit`, `Write`, `MultiEdit`, `NotebookEdit` tekshiriladi (`tool_input.file_path`, `\` → `/`). Test fayli: nomi `/\.(test|spec)\.[jt]sx?$/` ga mos yoki yo‘lida `/tests/` yoki `/__tests__/` bor. `green` da test faylini tahrirlash → `{ exitCode: 2, stderr: 'TDD: yashil bosqichda testlar qulflangan — <fayl>' }`; `red` da test bo‘lmagan `src/` ichidagi faylni → `{ exitCode: 2, stderr: 'TDD: qizil bosqichda faqat testlar — <fayl>' }`. Qolgani `{ exitCode: 0 }`.
::: ans
```js
const EDIT_TOOLS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']
const isTest = f => /\.(test|spec)\.[jt]sx?$/.test(f) || /\/(tests|__tests__)\//.test(f)

function tddGuard(input, phase) {
  if (!EDIT_TOOLS.includes(input.tool_name)) return { exitCode: 0 }
  const f = String(input.tool_input?.file_path ?? '').replace(/\\/g, '/')
  if (phase === 'green' && isTest(f)) return { exitCode: 2, stderr: `TDD: yashil bosqichda testlar qulflangan — ${f}` }
  if (phase === 'red' && !isTest(f) && /(^|\/)src\//.test(f)) return { exitCode: 2, stderr: `TDD: qizil bosqichda faqat testlar — ${f}` }
  return { exitCode: 0 }
}
```
Bosqichni fayl (`.claude/tdd-phase`) yoki muhit o‘zgaruvchisidan o‘qish mumkin. Bash orqali tahrir (`sed -i`) bu hook’dan o‘tadi — sandbox yoki `Bash(sed -i *)` deny bilan to‘ldiring.
:::
::::

:::: ex oson | PR tavsifi
Agent ochgan PR uchun `PULL_REQUEST.md` shabloni (Markdown). Sarlavhalar (`##`): `Nima o‘zgardi`, `Nega`, `Qanday tekshirildi`, `Xavf va orqaga qaytarish`, `AI ishtiroki`. `Qanday tekshirildi` bo‘limida kamida bitta kod bloki (buyruq va chiqish). Matnda issue havolasi: `Closes #N`, `Fixes #N` yoki `Resolves #N`. `AI ishtiroki` bo‘limida kim review qilgani yozilgan (`review` so‘zi).
::: ans
````md
## Nima o‘zgardi
Rate limiter middleware: IP bo‘yicha minutiga 100 so‘rov, oshsa 429 va `Retry-After`.

Closes #142

## Nega
Ochiq `/auth/login` endpoint’iga parol tanlash hujumlari (issue #142).

## Qanday tekshirildi
```bash
$ pnpm test tests/rate-limit.test.ts
✓ 100 so‘rovgacha o‘tkazadi
✓ 101-so‘rovda 429 va Retry-After
✓ oyna tugagach hisoblagich tiklanadi
Tests: 3 passed
```

## Xavf va orqaga qaytarish
Redis yo‘q bo‘lsa middleware so‘rovlarni o‘tkazadi (fail-open) va ogohlantirish yozadi. Orqaga qaytarish: `RATE_LIMIT_ENABLED=false`.

## AI ishtiroki
Kodni Claude Code yozdi (TDD: testlar avval, qulflangan). `/code-review high` va men review qildim; 2 topilma tuzatildi.
````
:::
::::

:::: ex o‘rta | Mutatsion ball
`mutationScore(tests, original, mutants)` — `tests` — `[{ name, run }]`, `run(fn)` — `true`/`false` qaytaradi yoki tashlaydi (tashlash = yiqildi); `original` — funksiya; `mutants` — `{ nom: funksiya }`. Avval `original` hamma testdan o‘tishi kerak, aks holda `Error('asl kod testlardan o‘tmaydi')` tashlang. Mutant **o‘ldirilgan** — kamida bitta test yiqilsa. Qaytaradi `{ score, killed, survived }`: `score = killed / jami` (3 xonagacha yaxlitlangan; mutant yo‘q bo‘lsa 1), `killed` va `survived` — nomlar, `mutants` dagi tartibda.
::: ans
```js
function mutationScore(tests, original, mutants) {
  const passes = fn => tests.every(t => { try { return t.run(fn) === true } catch { return false } })
  if (!passes(original)) throw new Error('asl kod testlardan o‘tmaydi')
  const killed = [], survived = []
  for (const [name, fn] of Object.entries(mutants)) (passes(fn) ? survived : killed).push(name)
  const total = killed.length + survived.length
  return { score: total ? Math.round(killed.length / total * 1000) / 1000 : 1, killed, survived }
}
```
Tirik qolgan mutant — testlar sezmaydigan xatti-harakat o‘zgarishi. `isAdult = a => a >= 18` uchun faqat 30 va 10 yoshli testlar bo‘lsa, `>=` → `>` mutanti tirik qoladi: 18 chegarasi testlanmagan. Ba’zi mutantlar esa **ekvivalent** (masalan, `clamp` da `x < lo` → `x <= lo`: `x === lo` da ikkalasi ham `lo` qaytaradi) — ularni hech qanday test o‘ldirmaydi; bunday mutant ballni pasaytiradi, lekin test kamchiligi emas.
:::
::::

::: q
1. Nega AI yozgan kod alohida review strategiyasini talab qiladi?
2. AI kodidagi beshta tipik xatoni ayting va har birini qanday ushlaysiz.
3. Slopsquatting nima va undan qanday himoyalanasiz?
4. Agentga “tekshiruv berish”ning qanday usullari bor va ular qanchalik qat’iy?
5. Agent bilan TDD qadamlari qanday va nega testlarni qulflash kerak?
6. `/code-review`, `/simplify`, `/security-review` va `/verify` farqi nima?
7. GitHub’dagi Code Review xizmati qanday ishlaydi va nega `REVIEW.md` asosiy branch’dan o‘qiladi?
8. Odam review’i cheklistidagi eng muhim uch band qaysi va nega?
:::

::: src
- [Claude Code: Best practices — give Claude a check to run](https://code.claude.com/docs/en/best-practices)
- [Claude Code: Review locally with /code-review](https://code.claude.com/docs/en/code-review-local)
- [Claude Code: Code Review](https://code.claude.com/docs/en/code-review)
- [Claude Code: Commands](https://code.claude.com/docs/en/commands)
- [METR: Early-2025 AI and experienced open-source developer productivity](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/)
- [METR: February 2026 uplift update](https://metr.org/blog/2026-02-24-uplift-update/)
- [Spracklen va boshq.: We Have a Package for You! (USENIX Security 2025)](https://www.usenix.org/conference/usenixsecurity25/presentation/spracklen)
- [Stryker Mutator](https://stryker-mutator.io)
:::
