---
num: 0
title: 5-tom haqida: AI bilan dasturlash
short: Kirish
en: How this volume works
zone: blue
zonename: Kirish
roadmap: 26–28-haftalar
time: 30 daqiqa
versions: Claude Code 2.1.336 · Agent Skills · Claude Agent SDK · Opus 5.5 / Sonnet 5.5
lead: 4-tomda AI ilovaning ichiga qo‘shildi — TaskFlow model chaqiradigan funksiyalarga ega bo‘ldi. Bu tomda AI **dasturchining qo‘liga** o‘tadi. Kod agentiga vazifa berish, unga loyihani tushuntirish, takrorlanadigan ishlarni skill’ga aylantirish, qoidalarni hook va ruxsatlar bilan majburiy qilish, AI yozgan kodni tekshirish va agentni CI’ga olib chiqish — shularning hammasi Claude Code misolida, lekin tushunchalar boshqa kod agentlariga ham o‘tadi.
---

## Bu tom nimani beradi

2026-yilda dasturchining ishi o‘zgardi: kodning katta qismini **agent** yozadi, odam esa vazifani aniqlaydi, kontekst beradi, natijani tekshiradi va javobgarlikni oladi. Bu “AI hammasini qiladi” degani emas — aksincha, yaxshi natija olish uchun yangi ko‘nikmalar kerak bo‘ladi:

- **Agent qanday ishlashini** tushunish: sikl, asboblar, kontekst oynasi, ruxsatlar — shunda nega adashganini ham tushunasiz.
- **Vazifani to‘g‘ri berish**: tekshiriladigan maqsad, aniq kontekst, reja → kod → tekshiruv tartibi.
- **Loyihani tushuntirish**: `CLAUDE.md` — faqat agent o‘zi topa olmaydigan narsalar; qolgani — skill’larda.
- **Agent Skills**: jamoa tajribasini (reliz tartibi, API uslubi, migratsiya qoidalari) qayta ishlatiladigan papkalarga aylantirish.
- **Majburiy qoidalar**: ko‘rsatma — iltimos, hook va `deny` qoidasi — kafolat. Qaysi biri qachon kerakligini ajratish.
- **Tashqi tizimlar**: MCP orqali issue tracker, baza va brauzerni ulash.
- **Xavfsizlik**: ruxsat rejimlari, sandbox, prompt injection va begona skill’lar.
- **Sifat**: AI yozgan kodni review qilish, “test yashil, lekin noto‘g‘ri” holatlarini ushlash.
- **Avtomatlashtirish**: headless rejim, GitHub Actions, Claude Agent SDK bilan o‘z agentingiz.

## Nega alohida tom

4-tom va bu tom bir-birini to‘ldiradi, lekin savollari boshqa:

| | 4-tom: AI Engineering | 5-tom: AI bilan dasturlash |
|---|---|---|
| Kim foydalanadi | TaskFlow foydalanuvchisi | Dasturchi (siz va jamoa) |
| AI qayerda | Ilova ichida, API orqali | Terminal, IDE, CI’da — kod agenti |
| Asosiy savol | Funksiyani qanday ishonchli qurish | Agent bilan qanday tez va xavfsiz ishlash |
| Natija | `AiService`, RAG, MCP server | `CLAUDE.md`, skill’lar, hook’lar, plugin, CI agenti |
| O‘lchov | Eval, xarajat, kechikish | Kod sifati, review vaqti, regressiyalar |

4-tomdagi bilim bu yerda qayta ishlatiladi: agent sikli (8-bob), MCP (9-bob), prompt dizayni (3-bob) va prompt injection (11-bob) tushunchalari kod agenti ichida qanday ko‘rinishini ko‘rasiz.

## Asosiy vosita: Claude Code

Misollar **Claude Code**’da — Anthropic’ning kod agenti. U terminalda, VS Code va JetBrains ichida, desktop ilovada, brauzerda (bulut sessiyalari) va CI’da ishlaydi; agent sikli hammasida bir xil. Sabab 4-tomdagidek: bitta vositani chuqur o‘rganish ko‘pini yuzaki ko‘rishdan foydaliroq. Tushunchalar esa umumiy:

- **Agent Skills** — ochiq standart: bir xil `SKILL.md` papkasi bir nechta AI vositalarida ishlaydi.
- **MCP** — protokol, istalgan klient va server bilan.
- `AGENTS.md` — boshqa kod agentlari o‘qiydigan fayl; Claude Code ham uni `CLAUDE.md` o‘rnida o‘qiy oladi.
- Ruxsatlar, sandbox, hook’lar, subagentlar — boshqa vositalarda nomlari farq qiladi, g‘oyasi o‘sha.

::: fig Tom xaritasi: vazifadan CI’gacha — qaysi bob qaysi qatlamni o‘rgatadi
<!--dg:aidev_map-->
:::

## Har mavzu bitta shablon bo‘yicha

Shablon oldingi tomlardagidek: **vazifasi**, **qachon va qayerda**, **qanday ishlaydi**, **API kartalari**, **kamroq kerak bo‘ladi**, **muqobillar**, **tipik xatolar**, **xavfsizlik**, **yangi**, **mashqlar** va **manbalar**. Bu tomda API kartasi ko‘pincha buyruq, sozlama yoki fayl formati bo‘ladi:

::: api claude ¦ Claude Code CLI
Joriy papkada interaktiv sessiya ochadi. Agent loyiha fayllarini o‘qiydi, buyruqlarni ishga tushiradi va fayllarni tahrirlaydi — har birini ruxsat rejimiga qarab so‘rab yoki so‘ramay.

**Qaytaradi:** terminaldagi suhbat; har bir xabar, asbob chaqiruvi va natija `~/.claude/projects/` ichidagi JSONL faylga yoziladi (davom ettirish va orqaga qaytish uchun).

```bash
cd taskflow
claude                                  # interaktiv sessiya
claude "testlar nega yiqilyapti?"        # birinchi xabar bilan
claude -p "CHANGELOG’ni qisqacha ayt"   # bir martalik, natijani chiqarib yopiladi
claude --continue                       # oxirgi sessiyani davom ettirish
```

**Qachon:** kod bazasi bilan ishlash — tushunish, o‘zgartirish, tekshirish. **Qachon emas:** bir qatorli savol uchun brauzerdagi chat yetarli; maxfiy repo’da — avval ruxsatlar va sandbox (10-bob).

**Tipik xato:** uy papkasida (`~`) yoki butun diskda ishga tushirish — agent keraksiz fayllarni ko‘radi va kontekst ifloslanadi. Har doim loyiha ildizida oching.
:::

## Mashqlar bu tomda qanday ishlaydi

Claude Code — sizning kompyuteringizdagi dastur; brauzer ichida uni ishga tushirib bo‘lmaydi. Shuning uchun mashqlar uning **qismlarini** modellashtiradi va siz yozgan narsani avtomatik tekshiradi:

- **Fayl mashqlari** — `SKILL.md`, `CLAUDE.md`, subagent ta’rifi, `settings.json`, `.mcp.json`, `plugin.json`. Siz faylni yozasiz, testlar uni tahlil qiladi: frontmatter maydonlari, tavsif sifati, tuzilma, ruxsat qoidalari. Xuddi 3-tomdagi Dockerfile va nginx mashqlaridek.
- **Hook mashqlari** — hook skripti JSON qabul qilib qaror qaytaradi; sandbox’da u JS funksiya sifatida yoziladi va haqiqiy hodisa namunalari bilan sinanadi.
- **Mexanizm mashqlari** — Claude Code ichidagi qoidalarni o‘zingiz yozasiz: `Edit` asbobining “aynan bir marta” qoidasi, ruxsat qoidalarini moslashtirish, sozlamalarni birlashtirish tartibi. Qoidani yozgan odam uni yaxshiroq tushunadi.
- **Agent mashqlari** — 4-tomdagi o‘quv Claude API ustida kichik kod agenti va Agent SDK’ga o‘xshash sikl.
- **Nazariy mashqlar** — avtomatik tekshirib bo‘lmaydigan joyda (prompt sifati, review qarorlari) — namunaviy javob bilan.

::: warn Diqqat
Mashqlar **mexanizmni** o‘rgatadi, ko‘nikmani esa faqat haqiqiy ish beradi. Har bobda “o‘z loyihangizda sinang” topshirig‘i bor: Claude Code’ni o‘rnating, TaskFlow (yoki o‘z) repo’ngizda oching va bobdagi narsani qo‘llang. Buning uchun Claude obunasi (Pro va yuqori) yoki Console API kaliti kerak.
:::

## Ish muhiti

| Vosita | Versiya | Nima uchun |
|---|---|---|
| Claude Code | 2.1.336 (avtomatik yangilanadi) | Kod agenti: terminal, IDE, desktop, bulut |
| Git | 2.31+ | Agent o‘zgarishlarini ko‘rish, worktree’lar, PR |
| GitHub CLI (`gh`) | 2.x | Agent PR ochadi va izohlarni o‘qiydi |
| Node.js | 26 LTS | TaskFlow va hook skriptlari |
| VS Code yoki JetBrains | joriy | IDE integratsiyasi (ixtiyoriy) |
| `jq` | 1.7+ | Shell hook’larda JSON o‘qish |
| `@anthropic-ai/claude-agent-sdk` | joriy | O‘z agentingiz (13-bob) |

::: tip Maslahat
Birinchi haftada agentni **kichik va tekshiriladigan** ishlarda sinang: yiqilgan testni tuzatish, bitta endpoint qo‘shish, eski kodni tushuntirish. Katta refaktorni agentga “ishonib topshirish”dan oldin uning qanday adashishini o‘z ko‘zingiz bilan ko‘ring.
:::

## Bob va hafta xaritasi

| Bob | Haftasi | Natija |
|---|---|---|
| 1 · Kod agentlari | 26-hafta | Sikl, asboblar, kontekst — mini agent |
| 2 · Claude Code asoslari | 26-hafta | O‘rnatish, buyruqlar, ruxsat rejimlari, sessiyalar |
| 3 · Agentga vazifa berish | 26-hafta | Tekshiriladigan maqsad, SPEC.md, reja rejimi |
| 4 · CLAUDE.md va kontekst | 27-hafta | Qisqa, foydali `CLAUDE.md`, `.claude/rules/` |
| 5 · Agent Skills | 27-hafta | Skill tuzilmasi va yuklanishi |
| 6 · Skill yozish | 27-hafta | TaskFlow skill’lari, sinov |
| 7 · Subagentlar | 27-hafta | Reviewer, tadqiqotchi, parallel ish |
| 8 · Hook’lar | 28-hafta | Formatlash, himoya, “testsiz tugatma” |
| 9 · MCP | 28-hafta | GitHub, baza, TaskFlow MCP serveri |
| 10 · Ruxsatlar va xavfsizlik | 28-hafta | `settings.json`, sandbox, injection |
| 11 · Plugin’lar | 28-hafta | Jamoa plugin’i, marketplace |
| 12 · AI kodini review | 28-hafta | Review cheklisti, TDD bilan agent |
| 13 · Agent SDK va CI | 28-hafta | GitHub Actions, headless, o‘z agentingiz |
| 14–15 · Yangiliklar, Ilovalar | doimiy | Xronologiya, shpargalkalar, capstone |

::: note Eslatma
Claude Code har hafta yangilanadi: buyruqlar, sozlamalar va standart qiymatlar o‘zgarib turadi. Matndagi holat — **2026-yil dekabr** (versiya 2.1.336). Yangi narsalarni `/release-notes` buyrug‘i va rasmiy changelog’da kuzating (14-bob).
:::

::: src
- [Claude Code: Overview](https://code.claude.com/docs/en/overview)
- [Claude Code: How Claude Code works](https://code.claude.com/docs/en/how-claude-code-works)
- [Claude Code: Best practices](https://code.claude.com/docs/en/best-practices)
- [Claude Code: Extend Claude Code](https://code.claude.com/docs/en/features-overview)
- [Agent Skills — ochiq standart](https://agentskills.io)
- [Claude Code changelog](https://code.claude.com/docs/en/changelog)
:::
