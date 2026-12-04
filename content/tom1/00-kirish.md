---
num: 0
title: Qo‘llanmadan qanday foydalanish
short: Kirish
en: How to use this book
lead: Bu tom roadmapning frontend qismi uchun o‘quv qo‘llanma va mashqlar kitobi. Ishda kerak bo‘ladigan har bir asosiy metod, funksiya va API to‘liq tushuntiriladi: nima qiladi, nima qaytaradi, misol va natijasi, qachon ishlatiladi, tipik xato. Kam ishlatiladigan va ikkinchi darajali narsalar o‘rgatilmaydi — ular faqat “Kamroq kerak bo‘ladi” ro‘yxatida hujjat havolasi bilan qoladi.
---

## Bu tom kim uchun va nimani beradi

Qo‘llanma frontendni tizimli o‘rganib, Vue 3 va Nuxt’da production darajasidagi loyiha qilmoqchi bo‘lgan dasturchi uchun. Maqsad ikki bosqichli: avval ishda kerak bo‘ladigan **har bir asosiy metod, funksiya va API’ni to‘liq tushunish** (nima qiladi, nima qaytaradi, qanday natija beradi, qayerda xato qilinadi), keyin “**nega aynan shunday ishlashini tushuntira olaman va to‘g‘ri tanlov qila olaman**” darajasiga o‘tish: qaysi API qachon, qaysi arxitektura qaysi loyihaga, qaysi xato qayerdan keladi.

Nimani o‘rgatish va nimani o‘rgatmaslik bitta mezon bilan tanlangan: **real loyihalarda muntazam ishlatiladimi?** Ishlatilsa — to‘liq tushuntiriladi. Kamdan-kam kerak bo‘ladigan yoki eskirgan narsalar o‘rgatilmaydi, faqat bo‘lim oxiridagi “Kamroq kerak bo‘ladi” ro‘yxatida nomi va hujjat havolasi bilan qoladi.

Qo‘llanma roadmapdagi **1-bosqich (1–3-haftalar)** uchun asosiy material, keyin esa capstone loyihaning (26–32-haftalar) frontend qismi uchun ma’lumotnoma bo‘lib xizmat qiladi.

## Har mavzu bitta shablon bo‘yicha yozilgan

| Qism | Nimaga javob beradi |
|---|---|
| **Vazifasi** | Bu texnologiya qaysi muammoni hal qiladi |
| **Qachon va qayerda** | Qaysi holatda ishlatiladi, qaysida kerak emas |
| **Qanday ishlaydi** | Ichki mexanizm — ko‘pincha diagramma bilan |
| **API kartalari** | Har asosiy metod va funksiya alohida: vazifasi, parametrlari, nima qaytaradi, misol va natijasi, qachon ishlatiladi va qachon emas, tipik xato |
| **Kamroq kerak bo‘ladi** | Ikkinchi darajali narsalar: faqat nomi, bir jumla va hujjat havolasi |
| **Muqobillar** | Taqqoslash jadvali va tanlov mezoni |
| **Tipik xatolar** | Real loyihalarda tez-tez uchraydigan xatolar |
| **Xavfsizlik** | Shu texnologiyaga xos hujumlar va himoya |
| **Yangi** | 2025–2026-yillardagi muhim relizlar |
| **Mashqlar** | 10+ ta: natijani oldindan aytish, xatoni topish, kod yozish, tanlov qilish |
| **Manbalar** | Rasmiy hujjat va maqolalarga havolalar |

## Belgilar

::: api arr.includes(qiymat) ¦ ES2016
API kartasi: bitta metod yoki funksiya to‘liq. Sarlavhada — chaqirish shakli, o‘ng tomonda — qaysi versiyadan beri mavjudligi yoki muhim belgi.

**Qaytaradi:** `true` yoki `false`.

```js
['todo', 'done'].includes('done')   // true
[NaN].includes(NaN)                 // true  (indexOf bu yerda -1 qaytaradi)
```

**Qachon:** qiymat ro‘yxatda bormi degan savol. **Qachon emas:** obyektni maydon bo‘yicha qidirish — `some()`.

**Tipik xato:** obyektlarni solishtirish: `[{ id: 1 }].includes({ id: 1 })` → `false`, chunki havola boshqa.
:::

::: rare
Ikkinchi darajali narsalar: nomi, bir jumla va hujjat havolasi. Ularni yodlash shart emas — kerak bo‘lganda topa olish yetarli.
:::

::: note Eslatma
Qo‘shimcha kontekst yoki mavzuni boshqa bob bilan bog‘lovchi izoh.
:::

::: tip Maslahat
Amaliy tavsiya: ishda vaqt tejaydigan usul.
:::

::: warn Tipik tuzoq
Ko‘p uchraydigan xato yoki chalg‘ituvchi xatti-harakat.
:::

::: sec Hujum va himoya
Xavfsizlikka oid ma’lumot. Bu qutilar har bobda bor; 9-bob ularni bitta tizimga jamlaydi.
:::

::: new Yangi relizlar
2025–2026-yillarda chiqqan funksiya. Versiya va sana ko‘rsatiladi.
:::

Kod bloklarida **✕ Noto‘g‘ri** va **✓ To‘g‘ri** belgilari xato va uning tuzatilgan variantini ko‘rsatadi. Mashqlar darajasi: <span class="lvl lvl-o">oson</span> <span class="lvl lvl-m">o‘rta</span> <span class="lvl lvl-h">qiyin</span>. Veb-versiyada har mashqni “Bajarildi” deb belgilash mumkin — progress shu brauzerda saqlanadi.

## Versiyalar holati: 2026-yil dekabr

Qo‘llanma quyidagi barqaror versiyalarga tayanadi. Ular npm reyestri va rasmiy reliz e’lonlaridan tekshirilgan.

| Texnologiya | Barqaror versiya | Muhim eslatma |
|---|---|---|
| Node.js | 26 (Active LTS), 24 va 22 (Maintenance) | Vite 8 uchun kamida 20.19 / 22.12; Vitest 5 uchun 22.12+ |
| ECMAScript | ES2026 (iyun 2026) | Temporal — Stage 4, ES2027 ga kiradi |
| TypeScript | 7.0 (Go’da yozilgan, iyul 2026) | Vue tooling hali 6.0 da — 3-bobga qarang |
| Vue | 3.5.x | 3.6 — release candidate (Vapor Mode) |
| Vue Router | 5.x | file-based routing yadroga qo‘shildi |
| Pinia | 4.x | faqat ESM |
| VueUse | 15.x | — |
| Nuxt | 4.7 | Nuxt 3 — EOL (2026-yil 31-iyul) |
| Vite | 8.x | Rolldown — yagona bundler |
| Vitest | 5.x | `clearMocks` endi standart holatda yoqilgan |
| Tailwind CSS | 4.3 | CSS-first konfiguratsiya |
| Zod | 4.6 | `z.compile()` — 4.5 dan |
| npm / pnpm | npm 12 · pnpm 12 | install skriptlar standart holatda o‘chirilgan |

## Barcha misollar bitta domenda

Kod misollari roadmapdagi **Project Management** domeniga tayanadi: loyihalar, vazifalar, foydalanuvchilar. Bu misollarni bir-biriga bog‘laydi va ularni to‘g‘ridan-to‘g‘ri capstone’da qayta ishlatish mumkin. Asosiy tiplar:

```ts [shared/types/task.ts]
export type TaskStatus = 'todo' | 'in_progress' | 'done'
export type Priority = 1 | 2 | 3            // 1 — yuqori

export interface Task {
  id: string
  projectId: string
  title: string
  description: string | null
  status: TaskStatus
  priority: Priority
  assigneeId: string | null
  dueDate: string | null                    // ISO sana: "2026-12-15"
  createdAt: string
  version: number                           // optimistic locking uchun
}

export interface Paginated<T> {
  data: T[]
  meta: { nextCursor: string | null; total?: number }
}
```

## Qanday o‘qish va mashq qilish kerak

1. **Birinchi o‘qish — tez.** Bobning boshidagi diagramma va jadvallarni ko‘ring. Maqsad — xarita, detal emas.
2. **Ikkinchi o‘qish — kod bilan.** Har kod blokini o‘zingiz yozib ishga tushiring. Nusxa olmang — qo‘lda yozish xotirada qoldiradi.
3. **Mashqlar — javobga qaramasdan.** Avval o‘zingiz yeching, keyin javobni oching. Javob mos kelmasa, sababini yozib qo‘ying.
4. **Nazorat savollari — ovoz chiqarib.** Har bob oxiridagi savollarga konspektsiz javob bering. Ularni “socratic-tutor” skill bilan ham ishlatish mumkin: “4-bob nazorat savollari bo‘yicha meni sina”.

| Bob | Roadmap haftasi | Capstone’dagi o‘rni |
|---|---|---|
| 1–3 · Veb, JavaScript, TypeScript | 1-hafta | typed API client, xatolarni boshqarish |
| 4–5 · Vue va ekotizim | 2-hafta | komponentlar, composables, Pinia |
| 6 · Nuxt | 2–3-haftalar | SSR, data fetching, BFF |
| 7–8 · Asboblar va arxitektura | 3-hafta | papka tuzilmasi, rendering strategiyasi |
| 9 · Xavfsizlik | 3- va 14-haftalar | CSP, cookie, supply chain |
| 10 · Testlash | 3- va 31-haftalar | Vitest, Playwright |
| 11 · Vue va React | istalgan vaqtda | ish bozori uchun savodxonlik |
