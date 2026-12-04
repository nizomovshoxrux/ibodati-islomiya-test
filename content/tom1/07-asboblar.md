---
num: 7
title: Styling va asboblar: Tailwind, Vite, paket menejerlar
short: Styling va asboblar
en: The toolchain around your code
zone: navy
zonename: Muhandislik
roadmap: 1–3-haftalar · capstone
time: 10–12 soat
versions: Vite 8 · Tailwind CSS 4.3 · npm 12 · pnpm 12 · ESLint 10
lead: Kodning sifati faqat komponentlarda emas — uni quradigan, tekshiradigan va o‘rnatadigan asboblarda ham. Bu bobda paket menejer buyruqlari, Vite sozlamalari, zamonaviy CSS (Flexbox, Grid, container queries), Tailwind CSS’ning ishda ishlatiladigan utility va direktivalari hamda kod sifati vositalari alohida kartalarda tushuntiriladi; oxirida 2025–2026-yillarning asosiy xavfi — supply chain hujumlaridan himoya.
---

## Paket menejerlar

| | npm | pnpm | Yarn (Berry) | Bun |
|---|---|---|---|---|
| Node bilan keladi | ✓ | corepack orqali | corepack orqali | alohida runtime |
| `node_modules` tuzilmasi | tekis | symlink + global store (diskni tejaydi) | PnP yoki `node_modules` | tekis |
| Tezlik | o‘rtacha | tez | tez | eng tez |
| Monorepo (workspaces) | ✓ | ✓ eng qulay | ✓ | ✓ |
| “Fantom” bog‘liqliklar | mumkin | qat’iy taqiqlangan | PnP’da taqiqlangan | mumkin |
| Supply chain sozlamalari | `allowScripts`, `minimumReleaseAge` | `allowBuilds`, `minimumReleaseAge` (standart: 1 kun), `trustPolicy` | `npmMinimalAgeGate` | `minimumReleaseAge` |
| Tavsiya | oddiy loyihalar | **Nuxt/Vue loyihalar va monorepo uchun** | mavjud loyihalar | tajriba, tezlik |

::: api pnpm add · pnpm install · pnpm update · pnpm remove · pnpm why · pnpm dlx · pnpm --filter
Kundalik buyruqlar (npm ekvivalenti — 13-bobdagi jadvalda).

| Buyruq | Nima qiladi |
|---|---|
| `pnpm add zod` | `dependencies` ga qo‘shadi (production’da kerak) |
| `pnpm add -D vitest` | `devDependencies` ga (faqat ishlab chiqish va build) |
| `pnpm install` | `package.json` + lockfile bo‘yicha o‘rnatadi |
| `pnpm install --frozen-lockfile` | lockfile’ni **o‘zgartirmasdan** aniq o‘rnatish — CI uchun (npm: `npm ci`) |
| `pnpm update --interactive --latest` | eskirganlarni ko‘rib, tanlab yangilash |
| `pnpm outdated` | qaysi paketlar eskirgan |
| `pnpm remove lodash` | paketni olib tashlash |
| `pnpm why vue` | paket nega o‘rnatilgan (qaysi paket talab qiladi) |
| `pnpm dlx nuxi@latest init app` | paketni o‘rnatmasdan bir marta ishga tushirish (npx kabi) |
| `pnpm --filter web dev` | monorepo’da faqat `web` paketida buyruq |
| `pnpm run build` / `pnpm build` | `package.json` dagi skript |

```bash
pnpm add zod @pinia/nuxt
pnpm add -D @nuxt/test-utils vitest
pnpm why esbuild                 # kim olib kelgan?
pnpm install --frozen-lockfile   # CI
```

**Qachon `dependencies`, qachon `devDependencies`:** brauzer yoki serverda runtime’da ishlatiladigan kutubxona — `dependencies`; build, test, lint vositalari va tiplar — `devDependencies`. Nuxt/Vite loyihasida bundle’ga kiradigan hamma narsa build vaqtida olinadi, lekin Docker’da `--prod` o‘rnatishda farq muhim.

**Tipik xato:** paketni `pnpm add` siz qo‘lda `package.json` ga yozish yoki lockfile’ni `.gitignore` ga qo‘shish.
:::

::: api "^1.2.3" · "~1.2.3" · "1.2.3" — semver diapazonlari
**Semver** — `MAJOR.MINOR.PATCH`: major — buzuvchi o‘zgarish, minor — yangi imkoniyat (orqaga mos), patch — tuzatish. `package.json` dagi belgi qaysi yangilanishlarga ruxsat berilishini aytadi.

| Yozuv | Ruxsat etilgan versiyalar | Xavf |
|---|---|---|
| `"vue": "3.5.46"` | faqat aynan shu | yangilanishlarni qo‘lda kuzatish kerak |
| `"vue": "~3.5.46"` | 3.5.x (patch) | kam |
| `"vue": "^3.5.46"` | 3.x.x (minor + patch) | standart; buzilgan minor reliz kirishi mumkin |
| `"vue": "latest"` / `"*"` | istalgan | **hech qachon** |
| `"tiny-lib": "^0.4.1"` | 0.4.x — 0.x’da `^` faqat patch’ga ruxsat beradi | 0.x — beqaror API |
| `"@acme/ui": "workspace:*"` | monorepo ichidagi paket | — |

**Tipik xato:** diapazonni “o‘rnatiladigan versiya” deb o‘ylash — haqiqiy versiyani **lockfile** belgilaydi.
:::

::: rule Lockfile — kod
`pnpm-lock.yaml` / `package-lock.json` repo’ga commit qilinadi va code review’da ko‘riladi. CI faqat lockfile bo‘yicha o‘rnatadi. Lockfile’dagi kutilmagan o‘zgarish (yangi paket, boshqa registry URL’i) — tekshirish uchun signal.
:::

::: api package.json → "scripts": { … }
Loyihaning buyruqlari bir joyda — har dasturchi va CI bir xil buyruqni ishlatadi.

```json [package.json]
{
  "scripts": {
    "dev": "nuxt dev",
    "build": "nuxt build",
    "preview": "nuxt preview",
    "lint": "eslint .",
    "lint:fix": "eslint . --fix",
    "typecheck": "nuxt typecheck",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "check": "pnpm lint && pnpm typecheck && pnpm test"
  }
}
```

**Qachon:** har loyihada. `pnpm check` — commit va merge request’dan oldin bitta buyruq bilan hamma tekshiruvlar.
:::

## Vite: dev server va build

**Vazifasi:** dev paytida kodni deyarli bir zumda ishga tushirish va o‘zgarishlarni sahifani qayta yuklamasdan qo‘llash (HMR); production uchun optimallashtirilgan, kontent hash’li fayllar to‘plamini yaratish. Nuxt, Vitest, Vue loyihalari — hammasi Vite ustida.

::: fig Vite: dev’da modullar talab bo‘yicha, build’da Rolldown bilan bitta optimallashtirilgan to‘plam
<!--dg:tool_vite-->
:::

::: api defineConfig({ plugins, resolve.alias, server.proxy, build }) ¦ Vite 8
`vite.config.ts` — Vite sozlamalari. Nuxt’da xuddi shu sozlamalar `nuxt.config.ts` dagi `vite: { … }` kaliti ichida yoziladi.

```ts [vite.config.ts]
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://localhost:3001', changeOrigin: true } },   // dev’da CORS’siz
  },
  build: { sourcemap: 'hidden', target: 'baseline-widely-available' },
})
```

| Sozlama | Vazifasi |
|---|---|
| `plugins` | Vue SFC, Tailwind, auto-import va boshqalar |
| `resolve.alias` | `@/components/…` kabi qisqa yo‘llar (TS’da ham `paths` kerak) |
| `server.proxy` | dev’da `/api` ni backend’ga uzatish — CORS muammosiz |
| `build.sourcemap` | `'hidden'` — fayl yaratiladi, lekin bundle’da havola yo‘q |
| `build.target` | qaysi brauzerlar uchun |

**Tipik xato:** production’da `sourcemap: true` — manba kodingiz hammaga ochiq.
:::

::: api import.meta.env.MODE · .DEV · .PROD · .VITE_*
Build paytida qiymat qo‘yiladigan muhit o‘zgaruvchilari. `.env`, `.env.local`, `.env.production` fayllaridan faqat `VITE_` prefiksli qiymatlar kodga kiradi.

```bash [.env]
VITE_API_URL=https://api.app.uz
VITE_SENTRY_DSN=https://…
```

```ts
const api = import.meta.env.VITE_API_URL
if (import.meta.env.DEV) console.debug('dev rejim')
```

**Tipik xato:** maxfiy kalitni `VITE_` bilan yozish — pastdagi xavfsizlik qutisi. Nuxt’da `import.meta.env` o‘rniga `runtimeConfig` ishlating (6-bob) — u runtime’da almashtiriladi, qayta build kerak emas.
:::

| Boshqa Vite imkoniyatlari | Izoh |
|---|---|
| `public/` | Build’ga o‘zgarishsiz nusxalanadi (`/robots.txt`) |
| `src/assets/` | Build orqali o‘tadi: hash, optimallashtirish |
| `import.meta.glob('./x/*.ts')` | Bir nechta modulni dinamik import |
| `?url`, `?raw`, `?worker` | Import qo‘shimchalari: fayl URL’i, matn, Web Worker |

::: sec `VITE_` prefiksi — ommaviy degani
`VITE_API_KEY=...` qiymati build paytida JS faylga matn sifatida yoziladi va saytga kirgan har kim uni ko‘radi. Frontend `.env` ga faqat ommaviy qiymatlar (API manzili, public key) qo‘yiladi. Maxfiy kalitlar faqat serverda (Nuxt’da — ildiz `runtimeConfig`). Source map’larni production’da ochiq qoldirmang (`sourcemap: 'hidden'` — fayllar yaratiladi, lekin havola qo‘shilmaydi; xato monitoringiga yuklanadi).
:::

## CSS: zamonaviy asoslar

Tailwind ishlatsangiz ham, uning ostida oddiy CSS turadi — Flexbox va Grid’ni tushunmasdan utility klasslar faqat yodlangan ro‘yxat bo‘lib qoladi.

::: api display: flex · gap · justify-content · align-items · flex: 1
**Flexbox** — elementlarni **bir o‘q** bo‘ylab (qator yoki ustun) joylashtirish: tugmalar guruhi, navbar, karta ichidagi sarlavha va belgi.

| Xususiyat | Nima qiladi | Tez-tez qiymatlar |
|---|---|---|
| `flex-direction` | asosiy o‘q | `row` (standart), `column` |
| `gap` | elementlar orasidagi masofa | `8px`, `1rem` |
| `justify-content` | asosiy o‘q bo‘ylab joylashuv | `space-between`, `center`, `flex-end` |
| `align-items` | ko‘ndalang o‘q bo‘ylab | `center`, `stretch`, `flex-start` |
| `flex-wrap` | sig‘masa keyingi qatorga | `wrap` |
| `flex: 1` (bolada) | bo‘sh joyni egallash | qidiruv maydoni |
| `min-width: 0` (bolada) | uzun matn qisqarishi uchun | `text-overflow: ellipsis` bilan |

```css
.card-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.toolbar { display: flex; flex-wrap: wrap; gap: 8px; }
.search { flex: 1; min-width: 0; }
```

**Tipik xato:** flex bolasidagi uzun matn konteynerdan chiqib ketadi — bolaga `min-width: 0` qo‘yilmagan.
:::

::: api display: grid · grid-template-columns · repeat(auto-fit, minmax(…))
**Grid** — **ikki o‘q** bo‘ylab joylashtirish: sahifa karkasi, kartalar to‘ri, forma ustunlari.

```css
.layout { display: grid; grid-template-columns: 260px 1fr; min-height: 100dvh; }   /* sidebar + kontent */
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }   /* media query’siz responsive */
.form { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 16px; }
.form .full { grid-column: 1 / -1; }                                                  /* butun qator */
.board { display: grid; grid-auto-flow: column; grid-auto-columns: 280px; overflow-x: auto; }   /* kanban ustunlari */
```

**Qachon:** flex — bitta qator/ustun; grid — qator **va** ustun birga, aniq to‘r.

**Tipik xato:** `1fr` ustunda uzun so‘z yoki jadval to‘rni kengaytirib yuboradi — `minmax(0, 1fr)` ishlating.
:::

::: api --o‘zgaruvchi: qiymat · var(--o‘zgaruvchi, zaxira)
**CSS custom properties** — CSS o‘zgaruvchilari. Mavzu (yorug‘/qorong‘i), dizayn tokenlari va komponent variantlari uchun.

```css
:root { --color-primary: #1d4ed8; --radius: 8px; --space: 4px; }
[data-theme="dark"] { --color-primary: #7ca8ff; }
.btn { background: var(--color-primary); border-radius: var(--radius); padding: calc(var(--space) * 2) calc(var(--space) * 4); }
.badge { background: var(--badge-bg, #eef2f7); }       /* zaxira qiymat bilan */
```

```vue
<div class="progress" :style="{ '--value': progress + '%' }" />   <!-- Vue’dan qiymat uzatish -->
```

**Qachon:** mavzular, tokenlar, JS’dan uslubga dinamik qiymat uzatish.
:::

::: api @container (min-width: …) · :has(…)
**Container queries** — komponent **o‘z konteyneri** kengligiga moslashadi (ekran kengligiga emas): bir xil karta tor sidebar’da va keng kontentda turlicha ko‘rinadi. **`:has()`** — ota elementni ichidagi holatga qarab uslublash.

```css
.card-wrap { container-type: inline-size; }
@container (min-width: 420px) {
  .card { display: grid; grid-template-columns: 120px 1fr; }
}

.field:has(input:invalid) label { color: var(--danger); }     /* xatoli input’ning label’i */
.card:has(input[type="checkbox"]:checked) { opacity: .6; }    /* belgilangan vazifa kartasi */
```

**Qachon:** qayta ishlatiladigan komponentlar (UI kit), forma holatlari — JS’siz.
:::

| Boshqa zamonaviy CSS | Misol |
|---|---|
| Native nesting | `.card { &:hover { … } .title { … } }` |
| Logical properties | `margin-inline`, `padding-block` — RTL uchun ham to‘g‘ri |
| `clamp()` | `font-size: clamp(16px, 2vw, 20px)` |
| `dvh` birligi | mobil brauzer paneli hisobga olingan balandlik |

::: api <style scoped> · :deep(.x) · :slotted(.x) · v-bind() ¦ Vue SFC
Vue komponentida uslublar. `scoped` — uslub faqat shu komponent elementlariga tegadi (Vue har elementga maxsus atribut qo‘shadi). `:deep()` — bola komponent ichiga ta’sir qilish. `:slotted()` — slot orqali kelgan kontent. `v-bind()` — CSS ichida reaktiv qiymat.

```vue
<style scoped>
.task-card { padding: 12px; }
.task-card :deep(.badge) { font-weight: 600; }      /* UiBadge ichidagi element */
:slotted(p) { margin: 0; }
.bar { width: v-bind(widthPx); }                     /* const widthPx = computed(() => progress.value + '%') */
</style>
```

**Tipik xato:** `:deep()` ni ko‘p ishlatish — bola komponentning ichki tuzilmasiga bog‘lanib qolasiz. Variant prop (`<UiBadge variant="danger">`) yaxshiroq.
:::

## Tailwind CSS v4

**Vazifasi:** HTML/template ichida kichik “utility” klasslar bilan uslub berish. Afzalligi: CSS fayl o‘smaydi (faqat ishlatilgan klasslar yaratiladi), dizayn tokenlari bir joyda, komponentlar orasida nom to‘qnashuvi yo‘q. Kamchiligi: template’lar uzunlashadi, jamoa konvensiyasi kerak.

::: api Utility klasslar: joylashuv, o‘lcham, matn, rang, chegara
Har klass — bitta CSS xususiyati. O‘lchamlar shkalasi: `1` = `0.25rem` (4px), `4` = 16px, `8` = 32px.

| Guruh | Klasslar | CSS |
|---|---|---|
| Joylashuv | `flex`, `grid`, `items-center`, `justify-between`, `gap-4`, `grid-cols-3`, `flex-1` | flex/grid xususiyatlari |
| Bo‘shliq | `p-4`, `px-3`, `py-2`, `m-2`, `mt-4`, `space-y-3` | padding, margin |
| O‘lcham | `w-full`, `w-64`, `max-w-prose`, `h-10`, `min-h-dvh`, `size-8` | width, height |
| Matn | `text-sm`, `text-lg`, `font-medium`, `font-semibold`, `leading-6`, `truncate`, `line-clamp-2` | font, line-height |
| Rang | `text-slate-900`, `bg-white`, `bg-brand-600`, `border-slate-200`, `text-red-600/80` | color, background (`/80` — shaffoflik) |
| Chegara | `border`, `rounded-lg`, `rounded-full`, `ring-2`, `divide-y` | border, radius, outline |
| Effekt | `shadow-sm`, `opacity-60`, `transition`, `duration-200` | shadow, transition |
| Pozitsiya | `relative`, `absolute`, `inset-0`, `top-2`, `z-10`, `sticky top-0` | position |
| Ko‘rinish | `hidden`, `block`, `sr-only` | display, ekran o‘quvchi uchun matn |

```vue
<article class="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
  <header class="flex items-center justify-between gap-2">
    <h3 class="truncate text-base font-semibold text-slate-900">{{ task.title }}</h3>
    <span :class="statusClass[task.status]" class="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium">{{ label }}</span>
  </header>
  <p class="line-clamp-2 text-sm text-slate-600">{{ task.description }}</p>
</article>
```

**Tipik xato:** bir xil xususiyatga ikki klass (`p-2 p-4`) — qaysi biri ishlashi klass tartibiga emas, CSS’dagi tartibga bog‘liq. Komponentga tashqaridan klass qo‘shilganda `tailwind-merge` bilan birlashtiring.
:::

::: api hover: · focus-visible: · disabled: · md: · dark: · group-hover: · data-[…]: — variantlar
**Variant** — klassni shartga bog‘laydigan prefiks: holat, ekran kengligi, mavzu, ota yoki qo‘shni element holati.

| Variant | Ma’nosi |
|---|---|
| `hover:`, `focus-visible:`, `active:`, `disabled:` | Holatlar (`focus-visible` — klaviatura fokusida) |
| `sm:` `md:` `lg:` `xl:` | Breakpoint’lar, **mobile-first**: `md:` — 768px va undan katta |
| `@container` + `@md:` | Konteyner o‘lchamiga qarab |
| `dark:` | Qorong‘i rejim |
| `group-hover:`, `peer-checked:` | Ota (`group`) yoki qo‘shni (`peer`) element holatiga qarab |
| `data-[state=open]:`, `aria-expanded:` | Atributlar — headless komponentlar bilan |
| `first:`, `last:`, `odd:` | Ro‘yxatdagi o‘rni |

```vue
<button class="rounded-lg bg-brand-600 px-4 py-2 text-white hover:bg-brand-700 focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 disabled:opacity-50">
  Saqlash
</button>
<div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">…</div>
<li class="group flex items-center gap-2">
  {{ task.title }}
  <button class="invisible group-hover:visible">⋯</button>        <!-- qator ustiga kelganda -->
</li>
```

**Tipik xato:** mobile-first’ni teskari tushunish: `md:hidden` — **katta** ekranda yashiradi; prefikssiz klass — eng kichik ekran uchun.
:::

::: api @import "tailwindcss" · @theme { … } · @utility · @custom-variant ¦ Tailwind 4
Tailwind 4 da sozlama — **CSS faylida** (`tailwind.config.js` shart emas). `@theme` — dizayn tokenlari (ranglar, shriftlar, radiuslar) — ulardan avtomatik utility’lar yaratiladi. `@utility` — o‘z klassingiz. `@custom-variant` — o‘z variantingiz.

```css [app/assets/css/main.css]
@import "tailwindcss";

@theme {
  --color-brand-50: oklch(0.97 0.02 255);
  --color-brand-600: oklch(0.52 0.2 262);      /* → bg-brand-600, text-brand-600, border-brand-600 */
  --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
  --radius-card: 0.75rem;                       /* → rounded-card */
}

@custom-variant dark (&:where(.dark, .dark *));     /* klass asosidagi dark mode */

@utility card {                                      /* o‘z utility’ingiz: class="card" */
  border-radius: var(--radius-card);
  background: var(--color-white);
  padding: --spacing(4);
}
```

**Qachon:** loyiha boshida — brend ranglari va shriftlar bir joyda. Vite’da `@tailwindcss/vite` plagini; Nuxt UI ishlatilsa, u Tailwind’ni o‘zi ulaydi.
:::

::: api w-[372px] · bg-(--brand) · grid-cols-[200px_1fr] — ixtiyoriy qiymatlar
Shkalada yo‘q qiymat kerak bo‘lsa — kvadrat qavsda aniq qiymat yoki oddiy qavsda CSS o‘zgaruvchi.

```vue
<div class="w-[372px] grid-cols-[200px_1fr] top-[calc(100%+4px)]">
<div class="bg-(--status-color)" :style="{ '--status-color': color }">
```

**Qachon:** kamdan-kam — doimiy qiymat bo‘lsa, uni `@theme` ga token sifatida qo‘shing.
:::

```ts
// Shartli klasslar — map orqali: Tailwind faqat to‘liq yozilgan klass nomlarini topa oladi
const statusClass: Record<TaskStatus, string> = {
  todo: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-amber-100 text-amber-800',
  done: 'bg-emerald-100 text-emerald-800',
}
```

::: warn Dinamik klass nomlari ishlamaydi
`` `bg-${color}-500` `` kabi yig‘ilgan nomlarni Tailwind build paytida topa olmaydi — klass yaratilmaydi. Yechim: to‘liq klass nomlari bilan map (yuqoridagi `statusClass`) yoki CSS o‘zgaruvchi (`bg-(--status-color)`). Klasslar to‘qnashsa (`p-2` va `p-4`), `tailwind-merge` yordamida birlashtiring.
:::

| Yondashuv | Qachon tanlanadi | Kamchiligi |
|---|---|---|
| **Tailwind** | Komponent kutubxonasi bilan (Nuxt UI), tez prototip, katta jamoa | Uzun template’lar |
| **Vue `<style scoped>` + CSS o‘zgaruvchilar** | Kichik loyiha, dizayner CSS yozadi | Tokenlarni qo‘lda boshqarish |
| **UnoCSS** | Tailwind’ga o‘xshash, lekin moslashuvchanroq | Kichikroq ekotizim |
| **SCSS** | Eski loyihalar, murakkab mixin’lar | Native CSS ko‘p narsani qopladi |
| **CSS Modules** | Tashqi kutubxona uchun izolyatsiya | Vue’da scoped bilan deyarli bir xil |

::: rare
`@apply` (utility’larni CSS ichida qayta ishlatish — kamroq tavsiya), `@source` (qo‘shimcha fayllarni skanerlash), `@plugin`, `@layer`, 4.3 dagi `scrollbar-*`, `zoom-*`, `tab-*` utility’lari, animatsiya utility’lari (`animate-spin`), `prose` (typography plagini). [Tailwind CSS documentation](https://tailwindcss.com/docs)
:::

## Kod sifati: lint, format, tip tekshiruvi

::: api eslint.config.mjs — flat config ¦ ESLint 10
ESLint kodda xatoga olib keladigan patternlarni topadi. ESLint 10 faqat **flat config** (`eslint.config.mjs` — konfiguratsiyalar massivi). Nuxt loyihasida `@nuxt/eslint` moduli loyihaga mos tayyor sozlamani yaratadi.

```js [eslint.config.mjs]
// @nuxt/eslint — Nuxt loyihasiga moslangan flat config
import withNuxt from './.nuxt/eslint.config.mjs'
export default withNuxt({
  rules: {
    'vue/no-v-html': 'error',                     // XSS xavfini ko‘rinadigan qilish
    'no-console': ['warn', { allow: ['warn', 'error'] }],
    '@typescript-eslint/no-explicit-any': 'error',
  },
})
```

```bash
pnpm lint            # eslint .
pnpm lint --fix      # avtomatik tuzatiladiganlarni tuzatish
```

**Qachon:** har loyihada, editor’da (saqlashda) va CI’da.

**Tipik xato:** qoidani o‘chirish uchun fayl boshiga `/* eslint-disable */` — butun fayl tekshiruvsiz qoladi. Kerak bo‘lsa — bitta qatorga, sabab izohi bilan: `// eslint-disable-next-line vue/no-v-html -- DOMPurify’dan o‘tgan`.
:::

| Vosita | Vazifasi |
|---|---|
| ESLint (flat config) | Xatoga olib keladigan patternlar, Vue qoidalari, xavfsizlik qoidalari |
| Prettier (yoki ESLint Stylistic) | Formatlash — bahslarni yo‘qotish uchun |
| `vue-tsc` / `nuxt typecheck` | SFC’lar bilan birga tip tekshiruvi |
| `lint-staged` + git hook | Commit’dan oldin faqat o‘zgargan fayllarni tekshirish |
| EditorConfig | Bo‘shliq, qator oxiri — editorlar orasida bir xil |

## Supply chain xavfsizligi

2025–2026-yillarda npm ekotizimi eng ko‘p hujumga uchragan joylardan biri bo‘ldi: o‘g‘irlangan maintainer akkauntlari va CI token’lari orqali mashhur paketlarning zararli versiyalari chiqarildi. Ular o‘rnatilish paytida skript ishga tushirib, npm/GitHub token’lari, SSH kalitlari va bulut kalitlarini o‘g‘irlagan, so‘ng o‘g‘irlangan token bilan qurbonning o‘z paketlarini zararlab tarqalgan (“worm”). Batafsil xronologiya — 9-bobda.

::: sec Paket menejer darajasidagi himoya
| Chora | Qanday |
|---|---|
| Install skriptlarni o‘chirish | npm 12 da standart holatda o‘chiq (`allowScripts`); pnpm’da `allowBuilds` ro‘yxati — faqat ishonchli paketlar |
| Yangi chiqqan versiyani darhol olmaslik | pnpm `minimumReleaseAge` (standart 1440 daqiqa), npm `minimumReleaseAge`, Renovate’da ham kechiktirish |
| Git va URL bog‘liqliklarini bloklash | npm 12: `--allow-git`/`--allow-remote` standart holatda yo‘q; pnpm: `blockExoticSubdeps` |
| Ishonch darajasi pasayishini aniqlash | pnpm `trustPolicy: no-downgrade` (avval provenance bilan chiqqan paket endi provenance’siz) |
| Aniq o‘rnatish | lockfile + `--frozen-lockfile` / `npm ci` |
| Zaifliklarni kuzatish | `pnpm audit`, Dependabot/Renovate, GitHub advisories |
| Akkaunt himoyasi | 2FA, npm’ga publish faqat trusted publishing (OIDC) orqali |
:::

```yaml [pnpm-workspace.yaml]
minimumReleaseAge: 4320          # 3 kun: zararli versiyalar odatda shu vaqt ichida aniqlanadi
minimumReleaseAgeExclude:
  - '@my-org/*'                  # o‘z ichki paketlaringiz
allowBuilds:
  esbuild: true                  # faqat haqiqatan build skripti kerak bo‘lganlar
  sharp: true
blockExoticSubdeps: true
trustPolicy: no-downgrade
```

::: warn AI agentlar ham hujum yo‘li
2026-yildagi ba’zi zararli paketlar AI coding vositalarining konfiguratsiya fayllarini (`.claude/`, MCP sozlamalari) o‘g‘irlagan yoki repo’ga yozgan, bittasi esa editor workspace yuklanganda o‘z-o‘zidan ishga tushgan. Repo’dagi agent va editor konfiguratsiyalarini ham code review’dan o‘tkazing va noma’lum repo’ni ochishda ehtiyot bo‘ling.
:::

## Yangi relizlar

::: new Vite 8 — 2026-yil 12-mart
Rolldown (Rust) — yagona bundler (esbuild + Rollup juftligi o‘rniga); Oxc kompilyatori; o‘rnatilgan Devtools; `resolve.tsconfigPaths`; Node 20.19+ / 22.12+. Ko‘p loyihalarda build bir necha barobar tezlashgan; eski `esbuild`/`rollupOptions` konfiguratsiyasi avtomatik o‘giriladi. Dekabr holatida — 8.4.
:::

| Asbob | Sana | Yangilik |
|---|---|---|
| Vite 8 | 2026-mart | Rolldown, Oxc, Devtools |
| Vite+ 1.0 | 2026-sentyabr | Vite ustidagi yagona Rust asosidagi toolchain |
| Tailwind CSS 4.2 / 4.3 | 2026 / 2026-may | Webpack plagini, yangi palitralar va logical utility’lar; 4.3: `scrollbar-*`, `@container-size`, `zoom-*`, `tab-*`, ichma-ich `@variant` |
| npm 12 | 2026-iyul | Dependency install skriptlari, git va URL bog‘liqliklari standart holatda o‘chiq |
| npm (2025–2026) | — | Klassik token’lar bekor qilindi (2025-dekabr); `minimumReleaseAge` (2026-fevral); 2027-yanvardan granular token’lar faqat “staged publish” |
| pnpm 11 → 12 | 2026 | `minimumReleaseAge` standart holatda yoqilgan |
| ESLint 10 | 2026 | Faqat flat config |

## Mashqlar

:::: ex oson | Qaysi paket menejer
Yangi Nuxt monorepo: `apps/web`, `apps/api` (NestJS), `packages/shared` (Zod sxemalar). Qaysi paket menejerni tanlaysiz va nega?
::: ans
pnpm: workspaces eng qulay (`workspace:*` protokoli), qat’iy `node_modules` fantom bog‘liqliklarni ushlaydi, global store diskni tejaydi va supply chain sozlamalari (`minimumReleaseAge`, `allowBuilds`) standart holatda kuchli.
:::
::::

:::: ex oson | Semver
`"zod": "^4.5.0"` qaysi versiyalarni o‘rnatishi mumkin: 4.5.3, 4.6.7, 5.0.0? Lockfile bo‘lsa, `pnpm install --frozen-lockfile` nimani o‘rnatadi?
::: ans
`^4.5.0` — 4.5.3 va 4.6.7 (5.0.0 emas). `--frozen-lockfile` esa diapazonga qaramaydi: aynan lockfile’da yozilgan versiyani o‘rnatadi; lockfile `package.json` ga mos kelmasa — xato beradi.
:::
::::

:::: ex o‘rta | `.env` dagi xato
Frontend `.env` faylida: `VITE_API_URL=https://api.app.uz`, `VITE_STRIPE_SECRET=sk_live_...`, `VITE_SENTRY_DSN=...`. Qaysisi muammo va qanday tuzatiladi?
::: ans
`VITE_STRIPE_SECRET` — maxfiy kalit, bundle’ga yoziladi va hammaga ochiq bo‘ladi. Darhol kalitni bekor qilish (rotate) kerak, so‘ng uni faqat serverda (`runtimeConfig` yoki backend) saqlash; to‘lov operatsiyalari server endpoint orqali. Qolgan ikkitasi ommaviy bo‘lishi uchun mo‘ljallangan.
:::
::::

:::: ex o‘rta | Dinamik Tailwind klass
Nega `:class="`text-${color}-600`"` ba’zi ranglarda ishlamayapti? Ikkita to‘g‘ri yechim yozing.
::: ans
Tailwind klasslarni manba kodidagi to‘liq matn bo‘yicha topadi; yig‘ilgan nomni ko‘rmaydi va CSS yaratmaydi. 1) Map: `const textClass = { red: 'text-red-600', green: 'text-green-600' }`. 2) CSS o‘zgaruvchi: `:style="{ '--c': colorValue }" class="text-(--c)"`.
:::
::::

:::: ex oson | Responsive
Kartalar mobilda bitta ustunda, 768px dan katta ekranda ikkita, 1280px dan katta ekranda to‘rtta ustunda bo‘lsin; oraliq 16px. Tailwind klasslarini yozing.
::: ans
`class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"` (`gap-4` = 1rem = 16px). Tailwind mobile-first: prefikssiz klass — eng kichik ekran uchun.
:::
::::

:::: ex o‘rta | Dev proxy
Vite SPA `localhost:5173` da, NestJS API `localhost:3001` da. CORS xatosini dev’da konfiguratsiya bilan hal qiling; production’da nima qilasiz?
::: ans
`vite.config.ts`: `server.proxy: { '/api': { target: 'http://localhost:3001', changeOrigin: true } }` va kodda `/api/...` ga murojaat. Production’da: frontend va API bitta domen ortida (Nginx: `location /api/ { proxy_pass … }`) yoki API’da aniq origin allowlist’i bilan CORS. Nuxt’da — `routeRules` proxy yoki BFF.
:::
::::

:::: ex qiyin | Supply chain siyosati
Jamoa uchun `pnpm-workspace.yaml` dagi xavfsizlik sozlamalarini yozing va har birini bir jumlada asoslang. Talablar: yangi versiyalar 3 kun kutsin (ichki paketlardan tashqari), build skriptlari faqat `esbuild` uchun, git bog‘liqliklari taqiqlansin.
::: ans
```yaml
minimumReleaseAge: 4320            # zararli versiyalar odatda bir necha soat–kun ichida aniqlanib olib tashlanadi
minimumReleaseAgeExclude: ['@acme/*']   # ichki paketlarni kutish shart emas
allowBuilds: { esbuild: true }     # boshqa install/build skriptlari ishlamaydi
blockExoticSubdeps: true           # tranzitiv git/tarball bog‘liqliklar taqiqlanadi
trustPolicy: no-downgrade          # provenance’siz “tushgan” versiya — ogohlantirish
```
Qo‘shimcha: CI’da `--frozen-lockfile`, Renovate’da ham `minimumReleaseAge`, lockfile diff’ini review qilish.
:::
::::

:::: ex o‘rta | Lockfile diff
Renovate PR’ida faqat `@vueuse/core` patch yangilanishi kutilgan, lekin `pnpm-lock.yaml` da yangi `postinstall-helper` paketi va boshqa registry URL’i paydo bo‘lgan. Nima qilasiz?
::: ans
PR’ni merge qilmaysiz. Yangi tranzitiv paket va boshqa registry — supply chain hujumi belgisi bo‘lishi mumkin. Tekshirish: `pnpm why postinstall-helper`, paket sahifasi, chiqqan sanasi, maintainer o‘zgarishi, provenance; npm/GitHub advisories. Shubha tasdiqlansa — xabar berish, versiyani bloklash, agar biror joyda o‘rnatilgan bo‘lsa — token va kalitlarni almashtirish.
:::
::::

:::: ex oson | Scoped style
Ota komponent `TaskCard` ichidagi `UiBadge` bola komponentning `.badge` elementi rangini faqat shu kartada o‘zgartirmoqchi. `<style scoped>` bilan qanday yoziladi?
::: ans
`.task-card :deep(.badge) { background: var(--danger-bg); }` — `:deep()` scoped atributni bola ichidagi elementga ham qo‘llaydi. Yaxshiroq yo‘l: `UiBadge` ga `variant` prop berish — bola komponent ichki tuzilmasiga bog‘lanmaslik.
:::
::::

:::: ex o‘rta | CI tekshiruvlari
Har merge request’da ishlaydigan minimal tekshiruvlar ro‘yxatini va ularning tartibini yozing (tezdan sekinga).
::: ans
1) `pnpm install --frozen-lockfile` (+ audit, yangi paketlar uchun ogohlantirish). 2) `pnpm lint`. 3) `pnpm typecheck`. 4) `pnpm test` (unit). 5) `pnpm build`. 6) E2E (Playwright) — asosiy oqimlar. Tez tekshiruvlar oldin — xato tez topiladi va CI vaqti tejaladi.
:::
::::


:::: ex oson | Flex yoki Grid
Har biri uchun Flexbox yoki Grid’ni tanlang va asosiy CSS’ni yozing: (a) karta sarlavhasi — chapda nom, o‘ngda belgi; (b) dashboard: 260px sidebar va qolgan joy kontent; (c) kartalar to‘ri — ekran kengligiga qarab ustunlar soni o‘zgaradi, media query’siz.
::: ans
(a) Flex: `display: flex; align-items: center; justify-content: space-between; gap: 8px` (nomga `min-width: 0` + `truncate`). (b) Grid: `display: grid; grid-template-columns: 260px minmax(0, 1fr)`. (c) Grid: `grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px`. Tailwind’da (c) uchun: `grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4` yoki breakpoint’lar bilan `grid-cols-1 md:grid-cols-2 xl:grid-cols-4`.
:::
::::

:::: ex o‘rta | Tailwind tugma
Tailwind bilan `UiButton` komponentini yozing: `variant` (`primary` | `ghost` | `danger`), `size` (`sm` | `md`), `loading` holati; klaviatura fokusida aniq ko‘rinadigan halqa, `disabled` da shaffoflik. Dinamik klass nomlarini yig‘mang.
::: ans
```vue
<script setup lang="ts">
const { variant = 'primary', size = 'md', loading = false } =
  defineProps<{ variant?: 'primary' | 'ghost' | 'danger'; size?: 'sm' | 'md'; loading?: boolean }>()
const variants = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700',
  ghost: 'bg-transparent text-slate-700 hover:bg-slate-100',
  danger: 'bg-red-600 text-white hover:bg-red-700',
} as const
const sizes = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4' } as const
</script>

<template>
  <button :class="[variants[variant], sizes[size]]" :disabled="loading" :aria-busy="loading"
    class="inline-flex items-center justify-center gap-2 rounded-lg font-medium transition
           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2
           disabled:pointer-events-none disabled:opacity-50">
    <span v-if="loading" class="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
    <slot />
  </button>
</template>
```
Har variant to‘liq klass nomi bilan map’da — Tailwind ularni topadi. `focus-visible` — sichqoncha bilan bosganda halqa chiqmaydi, klaviaturada chiqadi.
:::
::::

::: q
1. `dependencies` va `devDependencies` farqi nima? `--frozen-lockfile` nima uchun kerak?
2. `^`, `~` va aniq versiya qanday farq qiladi; haqiqiy o‘rnatiladigan versiyani nima belgilaydi?
3. Vite dev serveri va production build qanday farq qiladi?
4. `VITE_` prefiksli o‘zgaruvchi qayerga tushadi?
5. Flexbox va Grid qachon ishlatiladi? Container query media query’dan nimasi bilan farq qiladi?
6. Tailwind’da mobile-first variantlar qanday ishlaydi? Nega dinamik klass nomlari ishlamaydi?
7. Install skriptlarni o‘chirish va `minimumReleaseAge` qaysi hujumlarga qarshi?
:::

::: src
- [Vite documentation](https://vite.dev/guide/)
- [Announcing Vite 8](https://vite.dev/blog/announcing-vite8)
- [Tailwind CSS documentation](https://tailwindcss.com/docs)
- [Tailwind CSS v4.3](https://tailwindcss.com/blog/tailwindcss-v4-3)
- [pnpm: Mitigating supply chain attacks](https://pnpm.io/supply-chain-security)
- [The Hacker News: npm 12 disables install scripts by default (2026-07)](https://thehackernews.com/2026/07/npm-12-disables-install-scripts-by.html)
- [Socket: npm introduces minimumReleaseAge (2026-02)](https://socket.dev/blog/npm-introduces-minimumreleaseage-and-bulk-oidc-configuration)
- [@nuxt/eslint](https://eslint.nuxt.com/)
- [MDN: CSS layout](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout)
:::
