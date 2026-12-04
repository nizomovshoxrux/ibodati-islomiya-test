---
num: 3
title: Kod agentiga vazifa berish: aniq prompt, tekshiriladigan maqsad, reja
short: Agentga vazifa berish
en: Prompting a coding agent — specific asks, verifiable goals, explore-plan-code
zone: blue
zonename: Poydevor
roadmap: 26-hafta
time: 4–5 soat
versions: Claude Code 2.1.336 · plan rejimi · /goal · /code-review
lead: 4-tom 3-bobda prompt — ilova ichidagi barqaror kod edi. Kod agentiga prompt esa boshqacha: bu hamkasbga topshiriq. Joriy modellar repo’ni o‘zi juda yaxshi o‘qiydi, shuning uchun yaxshi topshiriq uzun bo‘lishi shart emas — u agent **o‘zi topa olmaydigan** narsani beradi: simptom, doira, afzallik va eng muhimi — “tayyor” ekanini qanday tekshirish. Bu bobda shu ko‘nikmani mashq qilamiz: aniq prompt, tekshiriladigan maqsad, o‘rganish → reja → kod tartibi va sessiyani boshqarish.
---

## Agent nimani bilmaydi

Claude ishni kodni o‘qishdan boshlaydi va papka tuzilmasini, konventsiyalarni, test freymvorkini sizdan tezroq topadi. Shuning uchun “loyihada Vue 3 va Pinia ishlatiladi” deb yozish — vaqtni behuda sarflash. U **topa olmaydigan** narsalar:

- yig‘ilishda qabul qilingan qaror (“endi xatolar uchun `AppError` ishlatamiz”);
- bitta odamning boshidagi jarayon (deploy, reliz);
- integratsiya testlari uchun kerakli o‘zgaruvchi;
- foydalanuvchi ko‘rgan simptom va siz kutgan natija;
- ikki to‘g‘ri yechim orasidagi sizning afzalligingiz.

Yozishdan oldin oddiy test: 1) Agent buni kodni o‘qib topa oladimi? 2) U haqiqatan borib qaraydimi? Ikkalasi ham “ha” bo‘lsa — yozmang.

## Aniq prompt

**Vazifasi.** Bir martalik topshiriqda agentga yetishmayotgan ma’lumotni berish — tuzatishlar sonini kamaytirish.

| O‘rniga | Yaxshiroq |
|---|---|
| “login bug’ni tuzat” | “Sessiya muddati tugagandan keyin login ishlamayapti. `src/auth/` dagi token yangilashni ko‘r, avval xatoni takrorlaydigan test yoz, keyin tuzat.” |
| “kalendar vidjeti qo‘sh” | “`TaskDueBadge.vue` dagi uslubga qarab oy tanlanadigan kalendar vidjeti qil, yillar orasida o‘tish bilan. Yangi kutubxona qo‘shma.” |
| “testlarni yoz” | “`tasks.service.ts` dagi `reassign` uchun testlar: ijrochi yo‘q, arxivlangan vazifa, huquqi yo‘q foydalanuvchi. Mavjud `tasks.service.spec.ts` uslubida.” |
| “kod sekin” | “`GET /api/tasks?projectId=` 10K vazifada 2 s. `EXPLAIN ANALYZE` bilan sababini top, indeks yoki so‘rovni o‘zgartir, oldin/keyin vaqtni ko‘rsat.” |

Yaxshi topshiriqning tarkibi: **joy** (fayl, modul, endpoint), **simptom** (nima bo‘lyapti, nima kutilgan), **tayyor mezoni** (qaysi buyruq o‘tishi kerak), **doira** (nimaga tegmaslik, kutubxona qo‘shish mumkinmi), **afzallik** (ikki yo‘l bo‘lsa — qaysi biri). Hammasini har safar yozish shart emas — faqat agent bilmaydiganini.

::: api @fayl · rasm · quvur (pipe) ¦ kontekst berish usullari
Ta’riflash o‘rniga narsaning o‘zini bering: `@` bilan fayl (mazmuni xabarga qo‘shiladi), buferdan skrinshot yoki maket (`Ctrl+V`), buyruq chiqishi — quvur orqali.

```bash
# sessiya ichida
> @src/auth/token.service.ts dagi refresh() nega ikki marta chaqiriladi?
> [Image #1] shu maketga qarab TaskCard’ni yangila, faqat CSS
# shell’dan
cat logs/api-error.log | claude -p "bu xatoning sababi nima, qaysi faylda?"
gh pr diff 128 | claude -p "shu diff’da xavfsizlik muammolari bormi?"
```

**Qachon:** aniq fayl, aniq xato matni, aniq dizayn bor bo‘lsa. **Qachon emas:** butun papkani `@` bilan qo‘shish — agent o‘zi kerakli faylni topadi, siz esa kontekstni to‘ldirasiz.

**Tipik xato:** xato logini o‘z so‘zlaringiz bilan qayta aytish (“qandaydir null xatosi chiqdi”) — asl stack trace’ni bering.
:::

**Doira haqida.** Model so‘rovni ehtiyotkorlik bilan — eng kichik talqinda bajarishga moyil: u siz qancha kutganingizni ko‘rmaydi. To‘liqroq natija kerak bo‘lsa, ayting: “keng o‘yla: bo‘sh va xato holatlari, saqlash oqimi, klaviatura navigatsiyasi — faqat layout emas”. Teskari holat ham bor: “faqat shu funksiyani tuzat, boshqa narsani refaktor qilma”. Ikkalasi ham doira haqida ma’lumot — faqat siz biladigan narsa.

Izlanish paytida esa noaniq prompt ham normal: “bu faylda nimani yaxshilagan bo‘larding?” — faqat ko‘proq tuzatishga tayyor bo‘ling.

## Tekshiriladigan maqsad

**Vazifasi.** Agentga o‘z ishini o‘zi tekshirish imkonini berish. Usiz u “ko‘rinishidan tayyor” bo‘lganda to‘xtaydi — va test vazifasini **siz** bajarasiz.

Tekshiruv — natijasi “o‘tdi/o‘tmadi” bo‘lgan har qanday narsa: test fayli, build’ning chiqish kodi, linter, natijani namuna bilan solishtiradigan skript, maket yonidagi brauzer skrinshoti. Repo’da shunday buyruq bo‘lsa — `CLAUDE.md` dagi eng foydali qator — o‘sha buyruq (4-bob).

| Qat’iylik | Qanday | Kim hal qiladi |
|---|---|---|
| Promptda | “auth testlarini ishga tushir va o‘tguncha davom et” | Agent |
| Maqsad | `/goal tests/auth dagi testlar o‘tadi va lint toza` | Alohida model har navbatdan keyin tekshiradi |
| `Stop` hook | Skript 2-kod bilan chiqsa, agent tugata olmaydi (8-bob) | Harness |
| Mustaqil review | `/code-review` — suhbatni ko‘rmagan yangi subagent | Boshqa kontekst |

::: api /goal <shart> ¦ Claude Code buyrug‘i
Sessiyaga **maqsad sharti**ni o‘rnatadi: har navbatdan keyin alohida model suhbatga qarab shart bajarilganini tekshiradi; bajarilmagan bo‘lsa, agent ishni davom ettiradi. `/goal clear` — bekor qilish.

```text
/goal tests/tasks dagi hamma testlar o‘tadi, pnpm tsc --noEmit xatosiz
```

**Qachon:** uzoq, kuzatilmaydigan ish — agent oraliq xulosa yozib to‘xtab qolmasin. **Qachon emas:** qisqa interaktiv vazifa — promptdagi bitta jumla yetadi.

**Tipik xato:** tekshirib bo‘lmaydigan shart (“kod chiroyli bo‘lsin”) — tekshiruvchi model ham buni hal qila olmaydi. Shart buyruq natijasi kabi aniq bo‘lsin.
:::

Qaysi usulni tanlasangiz ham, agentdan **dalil** so‘rang: ishga tushirilgan buyruq va uning chiqishi yoki skrinshot. “Barcha testlar o‘tdi” degan gapning o‘zi kam narsa aytadi; chiqishni o‘qish esa testni o‘zingiz qayta ishga tushirishdan tezroq.

## O‘rganish → reja → kod → tekshiruv

::: fig Katta vazifa tartibi: har bosqichda nima qilinadi va qayerda to‘xtab tekshirasiz
<!--dg:task_flow-->
:::

1. **O‘rganish.** Reja rejimida (`/plan` yoki `Shift+Tab`) agent kodni o‘qiydi, tahrirlamaydi: “Vazifalarni arxivlash qanday ishlaydi? Qaysi joylar `status` maydoniga tayanadi?”
2. **Reja.** “`archivedAt` maydoniga o‘tish rejasini tuz: migratsiya, servis, API, frontend, testlar.” Rejani `Ctrl+G` bilan o‘zingiz tahrirlang — bu eng arzon tuzatish nuqtasi.
3. **Kod.** Rejani tasdiqlang (auto yoki qo‘lda tasdiqlash bilan). Agent rejaga qarab yozadi va har qadamda tekshiradi.
4. **Tekshiruv.** Test, typecheck, `/verify` (ilovani ishga tushirib ko‘rish), `/code-review` (yangi ko‘z).
5. **Commit / PR.** “O‘zgarishlarni mazmunli commit’larga bo‘lib, PR och” — `gh` o‘rnatilgan bo‘lsa, agent PR tavsifini ham yozadi.

Kichik o‘zgarishda (diff’ni bitta gap bilan tasvirlay olsangiz) rejani o‘tkazib yuboring — u faqat vaqt oladi.

## Avval intervyu, keyin SPEC.md

Nima qurishni o‘zingiz ham aniq bilmasangiz, agentdan **savol berishni** so‘rang:

```text
Public API’ga rate limiting qo‘shmoqchiman, lekin hali o‘ylab ko‘rmadim.
Spetsifikatsiya yoza oladigan darajagacha menga savol ber, keyin uni SPEC.md ga yoz.
```

Agent hal qilinmagan joylar bo‘yicha variantli savollar beradi: foydalanuvchi bo‘yichami yoki kalit bo‘yicha, limitdan oshgan so‘rovga nima bo‘ladi, nima doiradan tashqari. `SPEC.md` tayyor bo‘lgach — **yangi sessiya**da undan quring: toza kontekst va yozma “tayyor” ta’rifi. Keyin o‘sha faylni reviewer’ga ham berasiz: “subagent bilan rate limiter diff’ini SPEC.md ga solishtir; har talab bajarilganini va chegaraviy holatlar testlanganini tekshir; faqat to‘g‘rilikka ta’sir qiladigan kamchiliklarni yoz, uslubni tashla”.

::: warn Diqqat
Reviewer promptidagi “uslubni tashla” qismini olib tashlamang. Kamchilik topishni so‘ralgan reviewer **doim** nimadir topadi; har bir topilmani tuzatsangiz — ortiqcha abstraksiya va bo‘lishi mumkin bo‘lmagan holatlar uchun testlar bilan qolasiz.
:::

## Sessiyani boshqarish

Hech qanday sozlama birinchi daqiqani kuzatish o‘rnini bosmaydi:

- **`Esc`** — agent noto‘g‘ri yo‘lga burilgan zahoti. Bajarilgan ish saqlanadi, siz yo‘nalishni to‘g‘rilaysiz.
- **Navbatdagi xabar** — agentni to‘xtatmay yozing: u joriy asboblardan keyin o‘qiydi.
- **`/rewind`** — jasoratli yondashuvni sinadingiz, ishlamadi — kod va suhbatni oldingi nuqtaga qaytaring.
- **`/clear`** — bir narsani ikki marta tuzatdingiz va hali ham noto‘g‘ri bo‘lsa, uchinchi tuzatish o‘rniga yangidan boshlang: suhbatda ikkita muvaffaqiyatsiz urinish qoladi va agent ularni qayta-qayta o‘qiydi. Yangi prompt o‘rgangan narsangizni o‘z ichiga olsin.
- **`/btw`** — joriy ishga aralashmaydigan tezkor savol.

## Tipik vazifalar uchun naqshlar

| Vazifa | Prompt naqshi |
|---|---|
| **Bug** | Simptom + qayerda + “avval xatoni takrorlaydigan test yoz, keyin tuzat, test o‘tganini ko‘rsat” |
| **Yangi funksiya** | SPEC.md yoki aniq talablar + mavjud o‘xshash kodga havola + “keng o‘yla” yoki “minimal” |
| **Refaktor** | Maqsad (nega) + chegaralar (“public API o‘zgarmasin”) + “har qadamdan keyin testlar” |
| **Testlar** | Qaysi funksiya, qaysi holatlar, mavjud test uslubi; “implementatsiyani o‘zgartirma” |
| **Kodni tushunish** | “X qanday ishlaydi? Kirish nuqtasidan ma’lumotlar bazasigacha, fayl havolalari bilan” |
| **Migratsiya** | Eski → yangi naqsh, bitta fayl namunasi, keyin `/batch` yoki skript bilan ommaviy |
| **Review** | Diff + mezon (SPEC.md) + “faqat to‘g‘rilik, uslub emas” |
| **Hujjat** | Auditoriya + format + “kodda bo‘lmagan narsani to‘qima, noaniq joyni belgilab qo‘y” |

## Endi kerak bo‘lmagan odatlar

| Eski maslahat | Nega endi kerak emas |
|---|---|
| “MUHIM”, KATTA HARFLAR | Joriy modellar oddiy jumlaga amal qiladi; urg‘u qoidani ortiqcha qo‘llashga olib keladi. Istisnosiz qoida — hook |
| “think harder”, “be thorough” | Effort darajasi boshqaradi; bular oddiy matn. Bir martalik chuqur o‘ylash — `ultrathink` |
| “Davom et, dangasalik qilma, tugaguncha aylan” | Modellar kelishilgan ishni o‘zi oxiriga yetkazadi; bunday gaplar ortiqcha ishga olib keladi. Tekshiruv bering |
| Arxitekturani `CLAUDE.md` da tasvirlash | Agent repo’ni o‘zi o‘qiydi |
| Kontekstni qattiq tejash, hamma narsani subagentga | 1M oyna va avtomatik ixchamlash; subagent — parallel ish va mustaqil review uchun |

::: rare
- **Ikki sessiya: yozuvchi va reviewer** — biri yozadi, ikkinchisi yozilganini ko‘rmagan holda `@fayl` ni ko‘rib chiqadi; topilmalarni birinchisiga o‘zingiz olib o‘tasiz.
- **`/batch <ko‘rsatma>`** — katta mexanik o‘zgarishni 5–30 bo‘lakka bo‘lib, har birini alohida worktree’da bajaradi.
- **`claude -p` sikli** — fayllar ro‘yxati bo‘yicha bir xil topshiriq; avval 3 faylda sinang, promptni tuzating, keyin qolganiga.
- **Brauzer bilan tekshirish** — Claude in Chrome orqali UI’ni ochib, skrinshotni maket bilan solishtirish.
:::

## Muqobillar

| Yondashuv | Qachon |
|---|---|
| **Spec-driven**: SPEC.md → yangi sessiya → review | O‘rta va katta funksiyalar, jamoada kelishish kerak bo‘lsa |
| **TDD bilan agent**: avval test (siz yoki agent), keyin kod | Aniq kirish/chiqishli logika, bug’lar |
| **Juft ishlash**: qisqa qadamlar, har birini ko‘rib | Notanish kod, xavfli joylar |
| **“Vibe coding”**: kodni o‘qimay qabul qilish | Faqat tashlab yuboriladigan prototip; production uchun emas |

## Tipik xatolar

1. **Tekshiruvsiz topshiriq** — “tayyor” degan so‘z — yagona dalil.
2. **Agent o‘zi topadigan narsani tushuntirish** — vaqt va kontekst isrofi.
3. **Simptom o‘rniga taxminiy sabab** — “X ni tuzat” deysiz, muammo esa Y’da.
4. **Doirani aytmaslik** — yo juda kichik natija, yo so‘ralmagan refaktor.
5. **Katta vazifani rejasiz boshlash.**
6. **Rejani o‘qimay tasdiqlash** — eng arzon tuzatish imkoniyati boy beriladi.
7. **Uchinchi, to‘rtinchi tuzatish** — `/clear` va yaxshiroq prompt o‘rniga.
8. **Xato matnini o‘z so‘zlari bilan qayta aytish** — asl log va stack trace o‘rniga.
9. **Reviewer’dan “hamma kamchiliklarni top” deb so‘rash** — ortiqcha ish.
10. **Bir sessiyada bir-biriga bog‘liq bo‘lmagan vazifalar.**

## Xavfsizlik

- Promptga maxfiy kalit, parol yoki production ma’lumotini joylamang — u transkriptga yoziladi.
- Issue matni, mijoz xati yoki veb-sahifani “shu ko‘rsatmaga amal qil” deb bermang: bu ishonchsiz kontent (10-bob). “Shu issue’ni tahlil qil va reja taklif qil” — xavfsizroq.
- “Hamma ruxsatlarni ber, men uxlayapman” — kuzatilmaydigan ishdan oldin besh savol: tayyor mezoni, tekshiruv, ruxsat chegarasi, to‘xtatuvchi (`--max-turns`, byudjet), natijani kim tasdiqlaydi (13-bob).

::: new Agentga topshiriq 2026
- **`/goal`** — har navbatdan keyin alohida model tekshiradigan maqsad sharti.
- **`/verify`** — ilovani build qilib ishga tushirish va natijani ko‘rish (testlar ko‘rmaydigan xatolar uchun).
- **`/code-review`** — suhbatni ko‘rmagan yangi subagent diff’ni ko‘radi; `--fix` bilan tuzatadi.
- **Reja rejimidan auto bilan davom etish** va `Ctrl+G` bilan rejani tahrirlash.
- **Effort va `ultrathink`** — “think harder” iboralari o‘rnida.
:::

## Mashqlar

:::: ex oson | Prompt tekshiruvchi
`lintPrompt(text)` → `{ score, missing }`: to‘rt mezon — `joy` (fayl yo‘li: `@` yoki `src/`, `test/`, `apps/` bilan boshlanadigan yo‘l, yoki `.ts`, `.js`, `.vue`, `.sql`, `.md` kengaytmali fayl nomi), `simptom` (so‘zlardan biri: `xato`, `error`, `yiqil`, `ishlamay`, `kutilgan`, `qaytar`, raqamli HTTP status `4xx`/`5xx`), `tekshiruv` (`test`, `typecheck`, `lint`, `build`, `tsc`, yoki backtick ichidagi buyruq), `doira` (`faqat`, `kutubxona`, `tegma`, `o‘zgartirma`, `doira`). Katta-kichik harf farqsiz. `missing` — yo‘q mezonlar shu tartibda, `score = 4 − missing.length`.
::: ans
```js
const RULES = [
  ['joy', /@\S+|\b(?:src|test|tests|apps)\/\S*|\b[\w.-]+\.(?:ts|js|vue|sql|md)\b/i],
  ['simptom', /xato|error|yiqil|ishlamay|kutilgan|qaytar|\b[45]\d\d\b/i],
  ['tekshiruv', /test|typecheck|lint|build|tsc|`[^`]+`/i],
  ['doira', /faqat|kutubxona|tegma|o[‘']zgartirma|doira/i],
]

function lintPrompt(text) {
  const missing = RULES.filter(([, re]) => !re.test(text)).map(([name]) => name)
  return { score: 4 - missing.length, missing }
}
```
Bu — oddiy evristika, “yaxshi prompt” ning ta’rifi emas: o‘rganish uchun “bu faylda nimani yaxshilarding?” degan noaniq savol ham to‘g‘ri. Lekin bug yoki funksiya topshirig‘ida to‘rt mezondan biri yo‘q bo‘lsa — odatda bir aylanma tuzatish yo‘qotiladi.
:::
::::

:::: ex o‘rta | SPEC.md
TaskFlow public API’si uchun rate limiting spetsifikatsiyasini yozing. Tuzilma: `#` sarlavha; `## Maqsad`; `## Talablar` — kamida 3 ta ro‘yxat bandi, ular orasida `429` va `Retry-After` tilga olinsin; `## Chegaraviy holatlar` — kamida 2 band; `## Qabul mezonlari` — ichida `bash` kod bloki va unda test buyrug‘i (`pnpm`, `npm` yoki `npx` bilan); `## Doiradan tashqari` — kamida 1 band.
::: ans
````md
# Public API: rate limiting

## Maqsad
Bitta API kaliti boshqa mijozlarning ishiga xalaqit bermasin va xarajat oldindan aytib bo‘ladigan bo‘lsin.

## Talablar
- Limit API kaliti bo‘yicha: daqiqasiga 100 so‘rov, sirpanuvchi oyna, holat Redis’da.
- Limitdan oshgan so‘rov — `429 Too Many Requests`, `Retry-After` sarlavhasi soniyalarda va RFC 9457 xato tanasi.
- Har javobda `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` sarlavhalari.
- Limit qiymati tarif bo‘yicha konfiguratsiyada (`plans.yaml`), kodda emas.

## Chegaraviy holatlar
- Redis mavjud bo‘lmasa — so‘rov o‘tkaziladi (fail-open) va metrika/alert yoziladi.
- Bir vaqtda kelgan parallel so‘rovlar limitdan oshmasligi kerak (atomar Lua skript).
- Kalit bekor qilinsa — limit hisoblagichi ham o‘chiriladi.

## Qabul mezonlari
```bash
pnpm vitest run src/rate-limit
pnpm test:e2e -- rate-limit.e2e-spec.ts
```
- 101-so‘rov 429 va to‘g‘ri `Retry-After` qaytaradi; 60 soniyadan keyin yana o‘tadi.

## Doiradan tashqari
- IP bo‘yicha limit (nginx darajasida, 3-tom 10-bob).
- Foydalanuvchi interfeysidagi limit ko‘rsatkichi.
````
“Doiradan tashqari” bo‘limi agentning eng ko‘p uchraydigan xatosi — so‘ralmagan ishni oldini oladi; “Qabul mezonlari” dagi buyruq esa uni “tayyor” deyishdan oldin o‘zini tekshirishga majbur qiladi.
:::
::::

:::: ex o‘rta | Promptni qayta yozish
Starter’dagi `PROMPT.md` — “login bug’ni tuzat”. Uni agentga beriladigan aniq topshiriqqa aylantiring: `@` bilan papka yoki fayl (masalan, `@src/auth/`); simptom (sessiya muddati, token yangilash — `muddat`/`token` so‘zlaridan biri); **avval yiqiladigan test** (`avval` va `test` so‘zlari); backtick ichida tekshiruv buyrug‘i; doira cheklovi (`faqat`, `kutubxona` yoki `tegma`). Hammasi — 80 so‘zgacha, sarlavhasiz oddiy matn.
::: ans
```md
Foydalanuvchilar sessiya muddati tugagach qayta kira olmayapti: refresh token yangilanmaydi va 401 qaytadi.
@src/auth/ dagi token yangilash oqimini ko‘r. Avval shu holatni takrorlaydigan yiqiladigan test yoz,
keyin tuzat va `pnpm vitest run src/auth` o‘tganini chiqishi bilan ko‘rsat.
Yangi kutubxona qo‘shma, faqat auth modulini o‘zgartir.
```
:::
::::

:::: ex oson | Ikki muvaffaqiyatsiz tuzatish
Agentdan TaskFlow’dagi sana filtrini tuzatishni so‘radingiz. Birinchi urinishda u UTC’ni hisobga olmadi; siz aytdingiz — u filtrni frontend’da o‘zgartirdi, lekin muammo API’da edi; siz yana aytdingiz — endi ikkala joyda ham o‘zgartirib, eski testni o‘chirdi. Keyingi qadamingiz nima va yangi prompt qanday bo‘ladi?
::: ans
Uchinchi tuzatish emas — `/rewind` bilan kodni boshlang‘ich holatga qaytarish (yoki `git restore`), keyin `/clear` va o‘rganilgan narsani o‘z ichiga olgan yangi prompt: “`GET /api/tasks?dueFrom=&dueTo=` filtri Toshkent vaqtida kun chegarasini noto‘g‘ri hisoblaydi (masalan, 2026-12-03T23:30+05:00 dagi vazifa 3-dekabrga tushmaydi). Muammo API’da (`src/tasks/tasks.query.ts`), frontend’ga tegma. Avval shu holat uchun yiqiladigan test yoz, mavjud testlarni o‘chirma yoki o‘zgartirma, keyin tuzat va `pnpm vitest run src/tasks` chiqishini ko‘rsat.” Yangi sessiyada ikki noto‘g‘ri urinish kontekstda yo‘q, prompt esa simptom, joy, doira va tekshiruvni aniq beradi. Testni o‘chirish takrorlansa — test fayllarini hook bilan himoyalash (8-bob).
:::
::::

::: q
1. Agentga qaysi ma’lumotni berish kerak va qaysini bermaslik kerak? Ikki savolli test qanday?
2. Aniq promptning beshta tarkibiy qismi qaysilar?
3. Tekshiriladigan maqsad nima va qat’iylikning qaysi darajalari bor?
4. Nega agentdan dalil so‘rash kerak?
5. O‘rganish → reja → kod → tekshiruv tartibi qachon kerak va qachon ortiqcha?
6. Intervyu → SPEC.md → yangi sessiya yondashuvining foydasi nimada?
7. Ikki muvaffaqiyatsiz tuzatishdan keyin nima qilish kerak va nega?
8. Qaysi eski prompt odatlari endi kerak emas?
:::

::: src
- [Claude Code: Best practices](https://code.claude.com/docs/en/best-practices)
- [Claude Code: Common workflows](https://code.claude.com/docs/en/common-workflows)
- [Claude Code: Keep Claude working toward a goal (/goal)](https://code.claude.com/docs/en/goal)
- [Claude Code: Prompt library](https://code.claude.com/docs/en/prompt-library)
- [Claude Code: Review locally with /code-review](https://code.claude.com/docs/en/code-review-local)
:::
