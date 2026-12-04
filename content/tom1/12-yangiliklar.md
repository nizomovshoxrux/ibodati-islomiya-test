---
num: 12
title: Yangiliklar: frontend ekotizimi 2026-yil dekabr holatida
short: Yangiliklar
en: What changed in 2025–2026
zone: blue
zonename: Ma’lumotnoma
roadmap: har oy qayta ko‘rib chiqish
time: 2 soat
versions: holat — 2026-yil 1-dekabr
lead: Frontend ekotizimi tez o‘zgaradi: so‘nggi 14 oyda TypeScript kompilyatori Go’da qayta yozildi, Vite yagona Rust bundlerga o‘tdi, npm install skriptlarini standart holatda o‘chirdi va bir nechta jiddiy server rendering zaifliklari topildi. Bu bob barcha muhim o‘zgarishlarni bir joyga yig‘adi va ularni qanday kuzatib borishni ko‘rsatadi. Versiyalar npm reyestri va rasmiy e’lonlar bo‘yicha tekshirilgan.
---

## 14 oylik xronologiya

::: fig 2025-oktyabr — 2026-noyabr: framework’lar, asboblar va xavfsizlik bo‘yicha asosiy voqealar
<!--dg:news_timeline-->
:::

## Joriy versiyalar

| Texnologiya | Barqaror (2026-12-01) | Keyingisi | Muhim eslatma |
|---|---|---|---|
| Node.js | 26 (Active LTS) | — | 24 va 22 — Maintenance, 20 — EOL |
| ECMAScript | ES2026 | ES2027: Temporal | `Math.sumPrecise`, `Iterator.concat`, `Error.isError`, `Map.getOrInsert` |
| TypeScript | 7.0.2 | 7.1 (beta) | Vue tooling hali 6.0 da (`@typescript/typescript6`) |
| Vue | 3.5.46 | 3.6.0-rc.17 | Vapor Mode — ixtiyoriy, komponent darajasida |
| Vue Router | 5.6 | — | File-based routing yadroda (`vue-router/vite`) |
| Pinia | 4.1 | — | Faqat ESM |
| VueUse | 15.1 | — | — |
| Nuxt | 4.7.1 | Nuxt 5 (sana yo‘q) | Nuxt 3 — EOL 2026-07-31 |
| Nuxt UI | 4.13 | — | — |
| Vite | 8.4 | — | Rolldown + Oxc; Node 20.19+ / 22.12+ |
| Vitest | 5.1 | — | Node 22.12+, Vite 6.4+ |
| Tailwind CSS | 4.3 | — | CSS-first konfiguratsiya |
| Zod | 4.6 | — | `z.compile()` (4.5 dan) |
| npm / pnpm | 12.2 / 12.25 | — | Install skriptlari standart holatda o‘chiq |
| ESLint | 10.16 | — | Faqat flat config |
| Playwright | 1.65 | — | Test agents (1.56 dan) |
| MSW | 3.0 | — | ESM-only, Node 22+ |
| React | 19.3.1 | — | `<ViewTransition>`, Trusted Types |
| Next.js | 16.4 | — | Turbopack, Cache Components, `proxy.ts` |

## Framework’lar

::: new Vue 3.6 — Vapor Mode (release candidate)
Vapor Mode komponentni VNode va virtual DOM’siz, to‘g‘ridan-to‘g‘ri DOM operatsiyalariga kompilyatsiya qiladi: kamroq xotira, tezroq yangilanish, kichikroq runtime. U **ixtiyoriy** va komponent darajasida yoqiladi (`<script setup vapor>`), oddiy komponentlar bilan birga ishlaydi. Noyabr oxirida 3.6.0-rc.17 chiqdi; barqaror reliz sanasi e’lon qilinmagan. Amaliy tavsiya: production’da 3.5 da qoling, Vapor’ni alohida, performance kritik komponentlarda sinang.
:::

| Yangilik | Nima o‘zgardi | Sizga ta’siri |
|---|---|---|
| **Vue Router 5** (2026-yanvar) | `unplugin-vue-router` yadroga qo‘shildi: file-based routing, tiplangan route’lar, eksperimental data loader’lar | Vue SPA’da ham Nuxt’dagidek `pages/` papkasi; v4 dan migratsiya oson |
| **Pinia 4** (2026-iyul) | Faqat ESM, `@vue/devtools-api` peer dependency | CommonJS loyihalar uchun moslashtirish kerak |
| **Nuxt 4.5 → 4.7** | Vite 8, SSR streaming (eksperimental), `useSession`, tiplangan `$fetch`, Nitro v3 builder, WebMCP, validatsiyalangan `runtimeConfig` | Batafsil — 6-bob |
| **Nuxt 3 EOL** (2026-07-31) | Xavfsizlik tuzatishlari to‘xtadi (oxirgisi 3.21.11) | Nuxt 3 loyihalarni 4 ga ko‘chirish — majburiy |
| **React 19.3** (2026-sentyabr) | `<ViewTransition>` barqaror, Fragment ref’lari, Trusted Types | 11-bob |
| **Next.js 16 → 16.4** | Turbopack standart, Cache Components, `proxy.ts`, Instant Navigations | 11-bob |

## Til va asboblar

::: new TypeScript 7.0 — 2026-yil 8-iyul
Kompilyator Go tilida qayta yozildi: build va tip tekshiruvi **8–12 barobar** tezroq, editor xotirasi ancha kam. Lekin dasturiy API 7.1 da rejalashtirilgan — shuning uchun Volar (Vue), Astro, Svelte va MDX tooling’i hozircha TypeScript 6.0 da qoladi. Vue loyihalarida: `tsc` uchun 7.0, `vue-tsc` uchun `@typescript/typescript6` paketi (6.0 nusxasi, `tsc6` buyrug‘i). Batafsil — 3-bob.
:::

| Yangilik | Nima o‘zgardi |
|---|---|
| **ES2026** (2026-iyun) | `Math.sumPrecise`, `Iterator.concat`, `Array.fromAsync`, `Error.isError`, `Map/WeakMap.getOrInsert(Computed)`, `Uint8Array` base64/hex, JSON.parse source text |
| **Temporal — Stage 4** (2026-mart) | ES2027 ga kiradi; Chrome 144 va Node 26 da mavjud, Safari’da to‘liq emas |
| **Vite 8** (2026-mart) | Rolldown — yagona Rust bundler, Oxc, o‘rnatilgan Devtools |
| **Vite+ 1.0** (2026-sentyabr oxiri) | Vite ustida yagona toolchain: dev, build, test, lint, format |
| **Vitest 5** (2026-sentyabr) | Tezlik, Trace View, `vi.when`, `clearMocks` standart holatda yoqilgan |
| **Tailwind CSS 4.3** (2026-may) | `scrollbar-*`, `@container-size`, `zoom-*`, `tab-*` utility’lari |
| **Zod 4.5** (2026-avgust) | `z.compile()` — sxemani tezkor validatorga kompilyatsiya |
| **MSW 3** (2026-sentyabr) | ESM-only, navigatsiya va formalarni ushlash |

## Brauzer platformasi

| Imkoniyat | Holat | Foydasi |
|---|---|---|
| **Trusted Types** | Baseline (2026-fevral) | DOM XSS sink’larini yopish (9-bob) |
| **Sanitizer API** (`setHTML`) | Firefox 148, Chrome/Edge 146; Safari — yo‘q | Brauzerning o‘z HTML sanitizeri |
| **Temporal** | Chrome 144+, Firefox; Safari — qisman | `Date` o‘rniga to‘g‘ri sana/vaqt API |
| **`Map.getOrInsert`** | Baseline (2026-fevral) | “Bor bo‘lsa ol, yo‘q bo‘lsa qo‘y” bitta chaqiruvda |

## Xavfsizlik

| Sana | Voqea | Saboq |
|---|---|---|
| 2025-sentyabr–noyabr | Shai-Hulud va Shai-Hulud 2.0 — o‘z-o‘zidan tarqaluvchi npm worm’lar | Install skriptlari va token’lar — asosiy hujum yo‘li |
| 2025-dekabr | React2Shell (CVE-2025-55182) — RSC’da autentifikatsiyasiz RCE, CVSS 10 | Server rendering = server xavfsizligi |
| 2025-dekabr | npm klassik token’lari bekor qilindi | Trusted publishing (OIDC) va granular token’lar |
| 2026-aprel–iyul | Bitwarden CLI, SAP CAP, TanStack, @antv, Red Hat, AsyncAPI hujumlari | `minimumReleaseAge`, install skriptlarini o‘chirish, CI qattiqlashtirish |
| 2026-may–noyabr | Nuxt: middleware chetlab o‘tish, server islands orqali RCE, payload sizishi | Ruxsatni har handler’da tekshirish, tez yangilash |
| 2026-iyul | npm 12: dependency install skriptlari standart holatda o‘chiq | Ekotizim darajasidagi himoya |
| 2027-yanvar (reja) | npm granular token’lari to‘g‘ridan-to‘g‘ri publish qila olmaydi | Paket chiqaruvchilar trusted publishing’ga o‘tishi kerak |

## Yangiliklarni qanday kuzatish

| Manba | Nima uchun | Qanchalik tez-tez |
|---|---|---|
| GitHub → Watch → **Releases** va **Security advisories** (`vuejs/core`, `nuxt/nuxt`, `vitejs/vite`) | Relizlar va zaifliklar birinchi qo‘ldan | Avtomatik bildirishnoma |
| Rasmiy bloglar: blog.vuejs.org, nuxt.com/blog, vite.dev/blog, devblogs.microsoft.com/typescript | Katta relizlar va migratsiya qo‘llanmalari | Har chiqqanda |
| Dependabot / Renovate | Loyihangizdagi eskirgan va zaif paketlar | Haftalik |
| web.dev Baseline digest, MDN | Brauzerlarda yangi imkoniyatlar | Oylik |
| TC39 finished proposals | JavaScript tiliga nima qo‘shilmoqda | Yiliga bir necha marta |
| JavaScript Weekly, Frontend Focus, Vue.js Developers | Umumiy obzor | Haftalik |
| Socket, Snyk, Unit 42 bloglari | Supply chain hujumlari haqida tezkor xabar | Hodisa bo‘lganda |

::: rule Yangilash strategiyasi
1) **Patch** — tez (avtomatik PR, testlar o‘tsa merge). 2) **Minor** — har oy, changelog o‘qib. 3) **Major** — rejali: migratsiya qo‘llanmasi, codemod, alohida branch, staging’da sinov. 4) **Xavfsizlik** — 9-bobdagi muddatlar bo‘yicha (critical — 24–72 soat). 5) Hech qachon chiqqan kuni o‘rnatmang: `minimumReleaseAge` 1–3 kun.
:::

## Mashqlar

:::: ex oson | Versiyani tekshirish
Loyihangizda `vue`, `nuxt`, `vite`, `typescript` ning qaysi versiyalari o‘rnatilganini va eng so‘nggi versiyalarini qanday bilib olasiz? Buyruqlarni yozing.
::: ans
`pnpm list vue nuxt vite typescript` (o‘rnatilgan), `pnpm outdated` (eskirganlar va so‘nggisi), `npm view nuxt version` / `npm view vue dist-tags` (reyestrdagi teglar: `latest`, `rc`, `beta`). `npx nuxt info` — Nuxt muhiti haqida to‘liq ma’lumot.
:::
::::

:::: ex oson | Dist-tag
`npm view vue dist-tags` natijasida `latest: 3.5.46`, `rc: 3.6.0-rc.17` ko‘rinadi. `pnpm add vue` qaysi versiyani o‘rnatadi? 3.6 RC’ni qanday sinab ko‘rasiz va nega production’ga qo‘ymaysiz?
::: ans
`latest` tegidagi 3.5.46. RC: `pnpm add vue@rc` — alohida branch yoki sinov loyihasida. Production’ga emas: API hali o‘zgarishi mumkin, ekotizim (kutubxonalar, tooling) to‘liq moslashmagan, xatolar topilmoqda.
:::
::::

:::: ex o‘rta | Nuxt 3 loyiha
Sizga Nuxt 3.20 dagi loyiha topshirildi. 2026-yil dekabrida qanday xavflar bor va yangilash rejasi qanday?
::: ans
Nuxt 3 — 2026-07-31 dan EOL: yangi zaifliklar tuzatilmaydi; 2026-yil may va iyul advisory’lari faqat 3.21.6 / 3.21.10 da tuzatilgan — 3.20 zaif. Reja: 1) darhol 3.21.11 ga (oxirgi patch); 2) `future.compatibilityVersion: 4` bilan Nuxt 4 xatti-harakatini sinash; 3) `app/` papka tuzilmasi va boshqa o‘zgarishlar uchun codemod (`npx codemod@latest nuxt/4/migration-recipe`); 4) testlar va staging; 5) Nuxt 4.7 ga o‘tish.
:::
::::

:::: ex o‘rta | TypeScript 7 va Vue
Jamoadoshingiz `typescript` ni 7.0 ga yangiladi va `vue-tsc` ishlamay qoldi. Nima sabab va qanday hal qilinadi?
::: ans
TS 7.0 da hali dasturiy API yo‘q (7.1 da rejalashtirilgan), Volar/`vue-tsc` esa shu API’ga tayanadi. Yechim: `@typescript/typescript6` ni o‘rnatib, `vue-tsc` uchun 6.0 dan foydalanish; `.ts` fayllar uchun `tsc` (7.0) tez tip tekshiruvi sifatida qoladi. Yoki butun loyihada 7.1 chiqguncha 6.0 da qolish.
:::
::::

:::: ex o‘rta | Advisory ta’sirini aniqlash
Nuxt uchun yangi advisory chiqdi: “4.4.0 – 4.6.x versiyalarda server islands yoqilgan bo‘lsa…”. Loyihangiz ta’sirlanganmi — qanday aniqlaysiz?
::: ans
1) O‘rnatilgan aniq versiya: `pnpm why nuxt` yoki lockfile. 2) Shart: `nuxt.config` da `experimental.componentIslands` yoki `.server.vue` komponentlar bormi? 3) Advisory’dagi ta’sirlangan route’lar/headerlar production’da ochiqmi? 4) Ta’sirlangan bo‘lsa — tuzatilgan versiyaga yangilash va log’larda ekspluatatsiya izlarini qidirish; bo‘lmasa ham — rejali yangilash.
:::
::::

:::: ex oson | Renovate sozlamasi
Renovate uchun qoida yozing: patch yangilanishlar avtomatik merge qilinsin, lekin faqat 3 kun o‘tgach; major yangilanishlar alohida PR bo‘lib, avtomatik merge qilinmasin.
::: ans
```json
{
  "extends": ["config:recommended"],
  "minimumReleaseAge": "3 days",
  "packageRules": [
    { "matchUpdateTypes": ["patch"], "automerge": true },
    { "matchUpdateTypes": ["major"], "automerge": false, "dependencyDashboardApproval": true }
  ]
}
```
:::
::::

:::: ex o‘rta | ES2026’dan foydalanish
ES2026 dagi qaysi imkoniyatlar Project Management ilovasida foydali bo‘ladi? Uchta misol keltiring.
::: ans
1) `Map.getOrInsertComputed` — vazifalarni status bo‘yicha guruhlashda: `groups.getOrInsertComputed(t.status, () => []).push(t)`. 2) `Math.sumPrecise` — soatlar yoki narxlar yig‘indisida suzuvchi nuqta xatolarisiz. 3) `Error.isError` — `catch` blokida turli realm’lardan kelgan xatolarni ishonchli aniqlash. 4) `Array.fromAsync` — sahifalangan API’dan async iterator orqali hammasini yig‘ish.
:::
::::

:::: ex o‘rta | Vite 8 ga o‘tish
Vite 6 dagi loyihani Vite 8 ga o‘tkazishda nimalarni tekshirasiz?
::: ans
Node versiyasi (20.19+ / 22.12+); `build.rollupOptions` va `esbuild` sozlamalari (Rolldown/Oxc’ga avtomatik o‘giriladi, lekin maxsus plaginlarni sinash kerak); Rollup plaginlarining mosligi; CommonJS bog‘liqliklar; build natijasi hajmi va chunk’lar; Vitest versiyasi (5.x Vite 6.4+ talab qiladi); Nuxt ishlatilsa — Nuxt 4.5+ Vite 8 bilan keladi.
:::
::::

:::: ex qiyin | Yangiliklar kuzatish tizimi
Jamoangiz uchun “texnologik radar” jarayonini tavsiflang: kim, qaysi manbalarni, qanchalik tez-tez kuzatadi va qarorlar qayerda qayd etiladi.
::: ans
Navbatchi (har hafta almashadi) GitHub releases/advisories, rasmiy bloglar va Socket/Snyk xabarlarini ko‘rib chiqadi; xavfsizlik xabarlari darhol kanalga. Oyiga bir marta 30 daqiqalik uchrashuv: har texnologiya uchun “qo‘llash / sinash / kutish / to‘xtatish” bahosi. Qarorlar ADR sifatida `docs/adr/` da (8-bob), yangilash vazifalari backlog’da. Renovate PR’lari bilan avtomatik qism ishlaydi.
:::
::::

:::: ex oson | Manbani tekshirish
Blogda “Vue 3.6 iyulda chiqdi” deb yozilgan. Bu da’voni qanday tekshirasiz va nega muhim?
::: ans
Birlamchi manbalar: `npm view vue dist-tags` (`latest` qaysi versiya), github.com/vuejs/core/releases, blog.vuejs.org. Dekabr holatida `latest` — 3.5.46, 3.6 — RC: da’vo noto‘g‘ri. Ikkilamchi maqolalar ko‘pincha beta/RC’ni “reliz” deb yozadi; noto‘g‘ri ma’lumot asosida production’ga RC qo‘yish xatoga olib keladi.
:::
::::

::: q
1. TypeScript 7.0 nega Vue loyihalarida darhol to‘liq ishlatilmaydi?
2. Vite 8 dagi asosiy arxitektura o‘zgarishi nima?
3. Nuxt 3 EOL loyihangiz uchun nimani anglatadi?
4. 2025–2026-yillardagi supply chain hujumlaridan keyin npm va pnpm qanday standart sozlamalarni o‘zgartirdi?
5. Versiya haqidagi da’voni qaysi birlamchi manbalar orqali tekshirasiz?
:::

::: src
- [Vue core releases (GitHub)](https://github.com/vuejs/core/releases)
- [Nuxt releases (GitHub)](https://github.com/nuxt/nuxt/releases)
- [Announcing Vite 8](https://vite.dev/blog/announcing-vite8)
- [Announcing TypeScript 7.0 (2026-07-08)](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)
- [InfoWorld: ECMAScript 2026 specification approved (2026-07)](https://www.infoworld.com/article/4193461/ecmascript-2026-specification-approved.html)
- [Igalia: Temporal reaches Stage 4 (2026-03)](https://www.igalia.com/chats/temporal-stage-4)
- [Vue Router: Migrating from v4 to v5](https://router.vuejs.org/guide/migration/v4-to-v5)
- [Vitest 5 announcement (2026-09)](https://v5.cn.vitest.dev/blog/vitest-5)
- [Tailwind CSS v4.3](https://tailwindcss.com/blog/tailwindcss-v4-3)
- [Zod 4.5: schema compilation (2026-08)](https://zod.dev/blog/zod-4-5)
- [web.dev: Baseline digest — February 2026](https://web.dev/blog/baseline-digest-feb-2026)
- [The Hacker News: npm 12 disables install scripts by default (2026-07)](https://thehackernews.com/2026/07/npm-12-disables-install-scripts-by.html)
- [Unit 42: Monitoring npm supply chain attacks (2026-07)](https://unit42.paloaltonetworks.com/monitoring-npm-supply-chain-attacks/)
- [Next.js 16](https://nextjs.org/blog/next-16)
:::
