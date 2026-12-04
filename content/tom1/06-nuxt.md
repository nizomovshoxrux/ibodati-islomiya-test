---
num: 6
title: Nuxt: full-stack Vue framework
short: Nuxt
en: Rendering, data fetching and the server layer
zone: navy
zonename: Nuxt
roadmap: 2–3-haftalar · capstone frontend
time: 18–20 soat
versions: Nuxt 4.7 · Nitro 2 (v3 — eksperimental)
lead: Nuxt Vue’ga uchta narsa qo‘shadi — server rendering, fayl asosidagi konvensiyalar va o‘z backend qatlami (Nitro). Shu sababli Nuxt’dagi eng qimmat xatolar ham shu uchtasida: ikki marta yuklanadigan ma’lumot, foydalanuvchilar o‘rtasida aralashib ketgan holat va clientga sizib chiqqan maxfiy kalitlar. Bu bobda Nuxt’ning ishda ishlatiladigan har bir composable’i, komponenti va server yordamchisi alohida kartada tushuntiriladi.
---

## Nuxt nima qo‘shadi

::: fig Nuxt = Vue ilova + Nitro server + Vite build, bitta loyiha ichida
<!--dg:nuxt_arch-->
:::

| Vazifa | Faqat Vue (Vite SPA) | Nuxt |
|---|---|---|
| Routing | Vue Router’ni qo‘lda sozlash | `pages/` papkasidan avtomatik |
| Rendering | faqat brauzerda (CSR) | SSR, SSG, CSR, gibrid — har route uchun alohida |
| Ma’lumot yuklash | o‘zingiz (`fetch` + holat) | `useFetch` / `useAsyncData`: SSR, kesh, dedupe |
| Backend | alohida loyiha | `server/` papkasi — Nitro API route’lari |
| SEO / meta | qo‘lda | `useSeoMeta`, `useHead` |
| Importlar | qo‘lda | komponentlar, composables, utils — auto-import |
| Deploy | statik hosting | Node server, statik, serverless, edge — preset bilan |

**Qachon Nuxt kerak emas:** faqat login ortidagi ichki vosita, SEO ahamiyatsiz, alohida backend allaqachon bor va jamoa SSR’ni qo‘llab-quvvatlashni istamaydi — oddiy Vite + Vue SPA yetarli. Hatto bunda ham Nuxt’ni `ssr: false` bilan ishlatish konvensiyalar uchun foydali bo‘lishi mumkin.

::: tip Auto-import
`app/components/`, `app/composables/`, `app/utils/` dagi hamma narsa, Vue API’lari (`ref`, `computed`, `watch`) va Nuxt composables (`useFetch`, `navigateTo`) **import qilmasdan** ishlatiladi. `components/task/Card.vue` → `<TaskCard />`. Aniq import ham ishlaydi: `import { useFetch } from '#imports'`. Tiplar `.nuxt/` papkasida avtomatik yaratiladi.
:::

## Loyiha tuzilmasi (Nuxt 4)

```text
my-app/
├── app/                      # Vue ilova (srcDir)
│   ├── app.vue               # ildiz komponent
│   ├── error.vue             # xato sahifasi
│   ├── app.config.ts         # build-time ommaviy konfiguratsiya (mavzu va h.k.)
│   ├── pages/                # route’lar
│   ├── layouts/              # sahifa karkaslari
│   ├── components/           # auto-import: <TaskCard />, <BoardColumn />
│   ├── composables/          # auto-import: useTasks()
│   ├── utils/                # auto-import: formatDate()
│   ├── middleware/           # route middleware
│   ├── plugins/              # ilova ishga tushganda
│   └── assets/               # build orqali o‘tadigan CSS, rasmlar
├── server/                   # Nitro backend
│   ├── api/                  # /api/* endpointlar
│   ├── routes/               # /api prefiksisiz route’lar
│   ├── middleware/           # har so‘rovda ishlaydi
│   ├── plugins/              # Nitro plaginlari
│   └── utils/                # server uchun auto-import
├── shared/                   # app va server uchun umumiy: types/, utils/ (Zod sxemalar)
├── layers/                   # Nuxt layer’lar (avtomatik ulanadi)
├── public/                   # o‘zgarishsiz beriladigan fayllar: favicon, robots.txt
└── nuxt.config.ts
```

::: note Nuxt 3 dan farqi
Nuxt 4 da ilova kodi `app/` papkasida, `server/` va `shared/` esa ildizda. Bu server va mijoz kodini aniq ajratadi va fayl kuzatuvchisini tezlashtiradi. Nuxt 3 — 2026-yil 31-iyuldan EOL; yangi loyihalar Nuxt 4 da.
:::

## Sahifalar, layout’lar va navigatsiya

### Fayl asosidagi routing

| Fayl | Route |
|---|---|
| `pages/index.vue` | `/` |
| `pages/projects/index.vue` | `/projects` |
| `pages/projects/[projectId]/index.vue` | `/projects/:projectId` |
| `pages/projects/[projectId]/tasks/[taskId].vue` | `/projects/:projectId/tasks/:taskId` |
| `pages/[[lang]]/about.vue` | `/about` va `/uz/about` (ixtiyoriy parametr) |
| `pages/[...slug].vue` | qolgan hamma yo‘llar (404, CMS sahifalar) |
| `pages/settings.vue` + `pages/settings/profile.vue` | ichma-ich route: ota faylda `<NuxtPage />` |

Sahifa ichida `useRoute()` va `useRouter()` — 5-bobdagi Vue Router bilan bir xil.

::: api definePageMeta({ layout, middleware, validate, name, alias })
Sahifa uchun **build vaqtidagi** metama’lumot: qaysi layout, qaysi middleware, parametr tekshiruvi. Kompilyator makrosi — faqat `pages/` dagi komponentlarda, `<script setup>` ning yuqori darajasida.

```vue [app/pages/projects/[projectId]/tasks/[taskId].vue]
<script setup lang="ts">
definePageMeta({
  layout: 'dashboard',                                    // app/layouts/dashboard.vue
  middleware: ['auth'],                                   // app/middleware/auth.ts
  validate: route => /^t_\w+$/.test(route.params.taskId as string),   // false → 404
  keepalive: false,
})
const route = useRoute()
const taskId = computed(() => route.params.taskId as string)
</script>
```

**Tipik xato:** `definePageMeta` ichida reaktiv o‘zgaruvchi yoki sahifadagi funksiyalarni ishlatish — u build vaqtida ajratib olinadi va komponent scope’idan tashqarida. `validate` — xavfsizlik tekshiruvi emas, faqat noto‘g‘ri URL’ni 404 qilish.
:::

::: api <NuxtLink :to="…" :prefetch> · <NuxtPage /> · <NuxtLayout>
`NuxtLink` — ichki havolalarda navigatsiya (RouterLink kabi) + ko‘rinishga kelganda sahifa kodini **oldindan yuklash** (prefetch); tashqi havolalarni o‘zi aniqlaydi. `NuxtPage` — joriy sahifa chiziladigan joy (`app.vue` yoki ota sahifada). `NuxtLayout` — layout o‘rovchisi.

```vue [app/app.vue]
<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
```

```vue [app/layouts/dashboard.vue]
<template>
  <div class="shell">
    <AppSidebar />
    <main><slot /></main>            <!-- sahifa shu yerga tushadi -->
  </div>
</template>
```

```vue
<NuxtLink to="/projects">Loyihalar</NuxtLink>
<NuxtLink :to="{ name: 'projects-projectId', params: { projectId } }">{{ project.name }}</NuxtLink>
<NuxtLink to="https://nuxt.com" external target="_blank">Nuxt</NuxtLink>   <!-- rel="noopener" o‘zi qo‘shiladi -->
<NuxtLink to="/reports" :prefetch="false">Hisobotlar</NuxtLink>
```

**Tipik xato:** ichki havolalar uchun `<a href>` — sahifa to‘liq qayta yuklanadi. Fayl asosidagi route nomlari papka yo‘lidan yasaladi (`projects-projectId`) — yo‘l bilan (`/projects/${id}`) yozish ko‘pincha soddaroq.
:::

::: api navigateTo(to, { replace, redirectCode, external, open })
Dasturiy navigatsiya — **komponentda ham, middleware’da ham, serverda ham** ishlaydi (SSR paytida HTTP redirect qaytaradi). Natijasini `return` yoki `await` qiling.

```ts
await navigateTo(`/projects/${project.id}`)
await navigateTo({ path: '/login', query: { next: route.fullPath } })
return navigateTo('/login', { redirectCode: 302 })                 // middleware ichida — return!
await navigateTo('https://pay.provider.uz/checkout', { external: true })   // tashqi URL — aniq ruxsat
await navigateTo('/reports/42', { open: { target: '_blank' } })
```

**Qachon:** forma saqlangandan keyin, middleware’da yo‘naltirish, login’dan keyin. Vue Router’ning `router.push` o‘rniga — SSR’da ham to‘g‘ri ishlaydi.

**Tipik xato:** middleware’da `navigateTo` natijasini `return` qilmaslik — navigatsiya davom etadi. Foydalanuvchi bergan qiymat bilan `external: true` — ochiq yo‘naltirish va XSS (2026-yil may advisory’si — pastdagi jadval). `safeRedirect` (9-bob) bilan tekshiring.
:::

## Rendering rejimlari

Nuxt’da rendering strategiyasi butun ilova uchun emas, **har route uchun** tanlanadi (`routeRules`). Bu Nuxt’ning eng kuchli imkoniyatlaridan biri.

::: fig SSR va hydration: server HTML va payload yuboradi, brauzer ma’lumotni qayta yuklamasdan jonlantiradi
<!--dg:nuxt_ssr-->
:::

| Rejim | HTML qachon yaratiladi | Afzalligi | Kamchiligi | Misol |
|---|---|---|---|---|
| **SSR** (universal, standart) | Har so‘rovda serverda | Tez birinchi ko‘rinish, SEO, yangi ma’lumot | Server resursi, hydration narxi | Dashboard, katalog |
| **CSR** (`ssr: false`) | Brauzerda | Oddiy hosting, server yuki yo‘q | Sekin LCP, SEO yo‘q | Admin panel, ichki vosita |
| **SSG / prerender** | Build vaqtida | Eng tez, CDN’dan, arzon | Ma’lumot build’gacha eski | Landing, hujjatlar, blog |
| **SWR / ISR** | Birinchi so‘rovda, keyin keshdan, fonda yangilanadi | SSG tezligi + yangilanish | Qisqa muddat eskirgan ma’lumot | Yangiliklar, mahsulot sahifasi |
| **Islands** | Komponent serverda, JS’siz | Juda kam JS | Interaktivlik yo‘q | Statik bloklar, Markdown |

::: api routeRules: { '/yo‘l/**': { prerender, swr, isr, ssr, redirect, headers, cors } }
`nuxt.config.ts` dagi route naqshlari bo‘yicha rendering, kesh, yo‘naltirish va headerlar. `**` — ichidagi barcha yo‘llar.

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  routeRules: {
    '/': { prerender: true },                          // landing — build vaqtida
    '/docs/**': { prerender: true },
    '/blog/**': { swr: 600 },                          // 10 daqiqa kesh, fonda yangilash
    '/app/**': { ssr: false },                         // ichki ilova — faqat CSR
    '/api/**': { headers: { 'cache-control': 'no-store' } },
    '/old-dashboard': { redirect: { to: '/app', statusCode: 301 } },
  },
})
```

| Qoida | Ma’nosi |
|---|---|
| `prerender: true` | build vaqtida HTML |
| `swr: 600` / `isr: 600` | sekundlarda kesh, fonda yangilash (`isr` — platforma CDN’ida) |
| `ssr: false` | shu yo‘llarda faqat CSR |
| `redirect` | server darajasida yo‘naltirish |
| `headers`, `cors` | javob headerlari |

**Tipik xato:** shaxsiy ma’lumotli sahifaga `swr`/`isr` — bitta foydalanuvchi sahifasi keshlanib, boshqalarga beriladi. `routeRules` dagi headerlarni avtorizatsiya deb hisoblash — ruxsat har server handler’da tekshiriladi.
:::

### Hydration va uning xatolari

**Hydration** — brauzer server yuborgan HTML’ni qayta chizmasdan, unga Vue’ni “ulab” interaktiv qilishi. Buning uchun mijozdagi birinchi render server render bilan **aynan bir xil** bo‘lishi kerak. Farq bo‘lsa — *hydration mismatch*: ogohlantirish, miltillash yoki noto‘g‘ri DOM.

| Mismatch sababi | Misol | Yechim |
|---|---|---|
| Vaqt | `new Date().toLocaleTimeString()` | Serverda hisoblab payload orqali uzatish yoki `<ClientOnly>` |
| Tasodifiy qiymat | `Math.random()`, `crypto.randomUUID()` id | `useId()` |
| Brauzer API | `window.innerWidth`, `localStorage` | `onMounted` ichida o‘qish, `<ClientOnly>` |
| Vaqt zonasi / lokal | server UTC, brauzer Asia/Tashkent | Zonani aniq ko‘rsatish |
| Noto‘g‘ri HTML | `<div>` ichida `<p>`, `<table>` siz `<tr>` | To‘g‘ri tuzilma |

::: api <ClientOnly> · import.meta.client · import.meta.server
`<ClientOnly>` — ichidagi kontentni faqat brauzerda render qiladi; serverda `#fallback` slot chiqadi. `import.meta.client` / `import.meta.server` — kod qayerda ishlayotganini bilish (build’da keraksiz shox olib tashlanadi).

```vue
<ClientOnly>
  <ThemeToggle />                                          <!-- localStorage’ga bog‘liq -->
  <template #fallback><span class="skeleton" /></template>
</ClientOnly>
```

```ts
if (import.meta.client) {
  window.addEventListener('online', refresh)
}
const ua = import.meta.server ? useRequestHeaders(['user-agent'])['user-agent'] : navigator.userAgent
```

**Qachon:** brauzer API’siga bog‘liq vidjetlar (xarita, rich text editor, mavzu tugmasi), faqat mijoz kutubxonalari.

**Tipik xato:** SEO uchun muhim kontentni `<ClientOnly>` ichiga qo‘yish — serverda u yo‘q. `setup` ichida tekshiruvsiz `window` — serverda `window is not defined`.
:::

::: api <LazyKomponent hydrate-on-visible | hydrate-on-interaction | hydrate-on-idle />
`Lazy` prefiksi — komponent kodi alohida chunk bo‘ladi va kerak bo‘lganda yuklanadi. `hydrate-*` (Nuxt 3.16+ / Vue 3.5) — SSR’da HTML darhol ko‘rinadi, lekin JS va hydration keyinroq: ko‘ringanda, birinchi bosishda yoki brauzer bo‘shaganda.

```vue
<LazyBurndownChart v-if="showStats" :data="burndown" />   <!-- faqat v-if true bo‘lganda yuklanadi -->
<LazyBurndownChart hydrate-on-visible />                  <!-- ko‘ringanda yuklanadi va hydrate qilinadi -->
<LazyCommentsPanel hydrate-on-interaction />              <!-- birinchi bosish/hover’da -->
<LazyFooterLinks hydrate-on-idle />
```

**Qachon:** og‘ir va pastda joylashgan komponentlar (grafik, izohlar, footer), kamdan-kam ochiladigan modal’lar — bosh sahifa JS’ini kamaytirish.
:::

## Ma’lumot yuklash: `$fetch`, `useFetch`, `useAsyncData`

Bu Nuxt’dagi eng muhim mavzu. Asosiy savol: **ma’lumot SSR paytida (sahifa ochilganda) kerakmi yoki foydalanuvchi harakatidan keyinmi?**

| | `$fetch` | `useFetch` | `useAsyncData` |
|---|---|---|---|
| Nima | oddiy HTTP so‘rov (ofetch) | `useAsyncData` + `$fetch` qulay qobig‘i | istalgan async funksiya uchun SSR-mos holat |
| SSR payload’ga tushadimi | ✗ | ✓ | ✓ |
| Holat (`data`, `status`, `error`) | ✗ | ✓ | ✓ |
| Kalit (kesh, dedupe) | ✗ | URL’dan avtomatik | majburiy yoki avtomatik |
| Qayerda | hodisa handler’lari (submit, click), server kodi | sahifa/komponent `setup`ida bitta endpoint | bir nechta so‘rov, SDK, murakkab logika |

::: api $fetch(url, { method, query, body, headers, baseURL, onResponseError })
Nuxt’ning HTTP klienti (**ofetch**). `fetch` dan farqi: JSON’ni o‘zi parse qiladi, `body` obyektini o‘zi JSON qiladi, **4xx/5xx da xato tashlaydi**, serverda ichki API’ga tarmoqsiz murojaat qiladi va `server/api` route’lari uchun javob tipini biladi.

**Qaytaradi:** Promise — parse qilingan javob. Xato — `FetchError` (`statusCode`, `data` — server javobi).

```ts
const task = await $fetch(`/api/tasks/${id}`)                       // GET; tip server handler’dan
await $fetch('/api/tasks', { method: 'POST', body: { title, projectId } })
await $fetch('/api/tasks', { query: { status: 'todo', page: 2 } })  // ?status=todo&page=2 — o‘zi kodlaydi

try {
  await $fetch(`/api/tasks/${id}`, { method: 'PATCH', body: { status, version } })
} catch (e) {
  if (e instanceof FetchError && e.statusCode === 409) showConflict(e.data)   // import { FetchError } from 'ofetch'
  else throw e
}

const api = $fetch.create({ baseURL: '/api', onResponseError({ response }) { /* umumiy xato ishlash */ } })
```

**Qachon:** foydalanuvchi harakatlari (yaratish, saqlash, o‘chirish), server route’lar ichidagi so‘rovlar, `useAsyncData` ichida.

**Qachon emas:** `setup` da sahifa ma’lumotini yuklash — pastdagi ogohlantirish.
:::

::: warn Eng keng tarqalgan Nuxt xatosi: `setup` ichida `$fetch`
```ts [bad: serverda ham, brauzerda ham yuklanadi]
const tasks = ref(await $fetch('/api/tasks'))
```
SSR paytida so‘rov serverda bajariladi, lekin natija payload’ga tushmaydi — hydration’da brauzer **yana** so‘rov yuboradi. Natija: ikki baravar yuk, miltillash. `setup` ichida doim `useFetch`/`useAsyncData`; `$fetch` — faqat hodisalarda va server kodida.
:::

::: api const { data, status, error, refresh, execute, clear } = await useFetch(url, opsiyalar)
Sahifa yoki komponent uchun ma’lumot yuklaydi: SSR paytida serverda bajariladi, natija **payload** orqali brauzerga uzatiladi (qayta so‘ralmaydi), URL va `query` dagi reaktiv qiymatlar o‘zgarsa avtomatik qayta yuklaydi.

**Qaytaradi:** `data` (`Ref`, boshida `undefined` yoki `default`), `status` (`'idle' | 'pending' | 'success' | 'error'`), `error`, `refresh()`/`execute()` (qayta yuklash), `clear()`.

```vue [app/pages/projects/[projectId]/index.vue]
<script setup lang="ts">
const route = useRoute()
const projectId = computed(() => route.params.projectId as string)
const status = ref<TaskStatus | 'all'>('all')

const { data: tasks, status: loadState, error, refresh } = await useFetch('/api/tasks', {
  query: { projectId, status },               // reaktiv — o‘zgarsa avtomatik qayta yuklanadi
  default: () => [] as Task[],
  transform: (res: Paginated<Task>) => res.data,
})

async function create(input: CreateTaskInput) {
  await $fetch('/api/tasks', { method: 'POST', body: { ...input, projectId: projectId.value } })   // hodisada — $fetch
  await refresh()
}
</script>

<template>
  <p v-if="loadState === 'pending'">Yuklanmoqda…</p>
  <ErrorState v-else-if="error" :error="error" @retry="refresh" />
  <EmptyState v-else-if="!tasks.length" />
  <TaskList v-else :tasks="tasks" />
</template>
```

| Opsiya | Vazifasi |
|---|---|
| `query`, `method`, `body`, `headers` | `$fetch` opsiyalari (reaktiv bo‘lishi mumkin) |
| `key` | Kesh va dedupe kaliti; bir xil kalitli chaqiruvlar holatni bo‘lishadi |
| `server: false` | Faqat brauzerda yuklash (SEO kerak bo‘lmagan qism) |
| `lazy: true` | Navigatsiyani bloklamaydi — yuklanish holatini o‘zingiz ko‘rsatasiz |
| `immediate: false` | Avtomatik boshlamaydi — `execute()` bilan |
| `default` | Boshlang‘ich qiymat (`undefined` o‘rniga) |
| `transform` / `pick` | Payload’ni kichraytirish — faqat keraklisini saqlash |
| `watch` | Qo‘shimcha reaktiv manbalar (`false` — avtomatik qayta yuklashni o‘chirish) |
| `deep: true` | `data` ni chuqur reaktiv qilish (standart — `shallowRef`) |
| `dedupe` | `'cancel'` (standart) yoki `'defer'` — takroriy chaqiruvda |
| `getCachedData` | Keshdan qaytarish qoidasi (navigatsiyada qayta so‘ramaslik) |
| `enabled` | Reaktiv shart bajarilguncha yuklamaslik (4.5) |
| `serialize: false` | Ma’lumotni `__NUXT_DATA__` payload’iga yozmaslik (4.6) |

**Qachon:** sahifa ochilganda kerak bo‘lgan har qanday ma’lumot (bitta endpoint).

**Tipik xato:** 1) `await` siz chaqirib, `data` ni darhol ishlatish — navigatsiya kutmaydi; `lazy` bilan esa yuklanish holatini ko‘rsatish shart. 2) `query: { status: status.value }` — `.value` reaktivlikni uzadi; ref’ning o‘zini bering. 3) Bir kalitni turli opsiyalar bilan ishlatish — ma’lumot aralashadi. 4) `data.value.push(x)` — standart `shallowRef`, UI yangilanmaydi (`deep: true` yoki yangi massiv).
:::

::: api const { data, … } = await useAsyncData(kalit, () => promise, opsiyalar)
`useFetch` ning umumiy shakli: **istalgan** async funksiyani SSR-mos qiladi. Bir nechta so‘rovni birlashtirish, SDK chaqiruvi yoki natijani qayta ishlash uchun.

```ts
// Bir nechta mustaqil so‘rov — bitta kalit ostida, parallel
const { data } = await useAsyncData(() => `dashboard:${projectId.value}`, async () => {
  const [project, members, stats] = await Promise.all([
    $fetch(`/api/projects/${projectId.value}`),
    $fetch(`/api/projects/${projectId.value}/members`),
    $fetch(`/api/projects/${projectId.value}/stats`),
  ])
  return { project, members, stats }
})                                              // kalit funksiya — projectId o‘zgarsa qayta yuklanadi

const { data: user } = await useAsyncData('me', () => useRequestFetch()('/api/me'))
```

**Qachon:** `Promise.all`, uchinchi tomon SDK (Supabase, Stripe), bir nechta manbadan yig‘ish, ma’lumotni yuklagandan keyin o‘zgartirish.

**Tipik xato:** kalitni statik satr qilib, parametrga bog‘liq ma’lumot yuklash (`'project'`) — loyihalar o‘rtasida kesh aralashadi. Kalitga parametrni qo‘shing yoki funksiya bering.
:::

::: api refreshNuxtData(kalit?) · clearNuxtData(kalit?)
Kalit bo‘yicha `useFetch`/`useAsyncData` ma’lumotini boshqa joydan yangilash yoki tozalash.

```ts
await $fetch('/api/tasks', { method: 'POST', body })
await refreshNuxtData('tasks')                  // shu kalitli barcha komponentlar yangilanadi
clearNuxtData()                                 // logout’dan keyin hamma keshni tozalash
```

**Qachon:** mutatsiya boshqa komponentda bo‘lganda (modal’da vazifa yaratildi — ro‘yxat sahifada).
:::

::: note Nuxt 4 dagi data fetching o‘zgarishlari
`data` endi standart holatda `shallowRef` (chuqur o‘zgarishlarni kuzatish uchun `deep: true`); `data` va `error` ning boshlang‘ich qiymati `undefined` (Nuxt 3 da `null` edi); bir xil kalitli `useFetch` chaqiruvlari bitta ref’ni bo‘lishadi. Shu sababli bir kalitni turli opsiyalar bilan ishlatmang.
:::

::: api useRequestFetch() · useRequestHeaders(['cookie']) · useRequestEvent()
SSR paytida `$fetch` serverda bajariladi — u brauzer emas, shuning uchun foydalanuvchi cookie’lari o‘z-o‘zidan qo‘shilmaydi. `useRequestFetch` — joriy kiruvchi so‘rovning headerlari (cookie) bilan ishlaydigan `$fetch`. `useRequestHeaders` — kiruvchi headerlar. `useRequestEvent` — serverdagi h3 event (brauzerda `undefined`).

```ts
const requestFetch = useRequestFetch()            // SSR’da cookie bilan; brauzerda oddiy $fetch
const { data } = await useAsyncData('me', () => requestFetch('/api/me'))

const headers = useRequestHeaders(['cookie'])     // tashqi API’ga qo‘lda uzatish uchun
```

**Qachon:** foydalanuvchiga bog‘liq ma’lumotni SSR’da yuklash. `useFetch` o‘zi buni qiladi — `useAsyncData` + `$fetch` ichida kerak bo‘ladi.

**Tipik xato:** `useRequestHeaders()` ni filtrsiz tashqi (uchinchi tomon) API’ga yuborish — foydalanuvchi cookie’lari begona serverga sizib chiqadi. Faqat kerakli headerlar va faqat o‘z backend’ingizga.
:::

## Holat va SSR: `useState`, Pinia va xavfli global o‘zgaruvchi

::: fig Cross-request state pollution: modul darajasidagi o‘zgaruvchi serverdagi barcha foydalanuvchilar uchun bitta
<!--dg:nuxt_pollution-->
:::

```ts [bad: composables/useCurrentUser.ts — serverda hamma so‘rovlar bo‘lishadi]
const user = ref<User | null>(null)            // modul darajasida: Node jarayonida bitta nusxa
export const useCurrentUser = () => user
```

```ts [good: har so‘rov uchun alohida, payload orqali brauzerga uzatiladi]
export const useCurrentUser = () => useState<User | null>('current-user', () => null)
```

::: api useState<T>(kalit, () => boshlang‘ich)
SSR-mos umumiy holat: serverda **har so‘rov uchun alohida**, payload orqali brauzerga uzatiladi, bir xil kalit bilan istalgan komponentda bitta ref qaytaradi.

```ts [app/composables/useLocale.ts]
export const useLocale = () => useState<'uz' | 'ru' | 'en'>('locale', () => 'uz')
```

```ts
const locale = useLocale()
locale.value = 'ru'                                // hamma joyda yangilanadi
```

**Qachon:** kichik umumiy holat (joriy foydalanuvchi, til, mavzu, feature flag’lar). Ko‘p action va getter’li domen holati uchun — Pinia (`@pinia/nuxt`).

**Tipik xato:** qiymat sifatida funksiya, klass nusxasi yoki `Map` saqlash — payload’ga JSON sifatida serializatsiya qilinmaydi. Maxfiy ma’lumot saqlash — payload sahifa manbasida ko‘rinadi.
:::

::: api useCookie<T>(nom, { maxAge, sameSite, secure, httpOnly, default })
Cookie’ni ref sifatida o‘qish va yozish — serverda ham (kiruvchi so‘rovdan), brauzerda ham. Qiymat o‘zgarsa cookie yangilanadi.

```ts
const theme = useCookie<'light' | 'dark'>('theme', {
  default: () => 'light',
  maxAge: 60 * 60 * 24 * 365,
  sameSite: 'lax',
})
theme.value = 'dark'

const locale = useCookie('i18n_locale')            // SSR’da ham o‘qiladi — hydration farqi yo‘q
```

**Qachon:** SSR’da kerak bo‘ladigan foydalanuvchi sozlamalari (til, mavzu) — `localStorage` dan farqli, serverda ham ko‘rinadi va hydration mismatch bo‘lmaydi.

**Tipik xato:** sessiya token’ini `useCookie` bilan JS’dan yozish — u `HttpOnly` bo‘la olmaydi va XSS o‘qiydi. Sessiya cookie’sini faqat server o‘rnatadi (`setCookie`, `nuxt-auth-utils`, `useSession`).
:::

| Vosita | Qachon |
|---|---|
| `useState(key, init)` | Kichik, SSR-mos umumiy holat (joriy foydalanuvchi, til) |
| Pinia (`@pinia/nuxt`) | Ko‘p action va getter’li domen holati |
| `useCookie(name, opts)` | SSR va mijozda o‘qiladigan cookie (til, mavzu) |
| `useRequestHeaders`, `useRequestEvent` | Serverda kiruvchi so‘rov ma’lumoti |

::: sec Payload — ommaviy ma’lumot
`useState`, Pinia state va `useFetch` natijalari HTML ichidagi `__NUXT_DATA__` payload’iga yoziladi va **sahifa manbasida ko‘rinadi**. Unga token, parol hash’i, boshqa foydalanuvchilar ma’lumoti yoki ichki maydonlarni qo‘ymang. API javobini `pick`/`transform` bilan kerakli maydonlargacha qisqartiring.
:::

## Server qatlami: Nitro

`server/` papkasidagi fayllar API endpoint bo‘ladi. Fayl nomidagi metod qo‘shimchasi HTTP metodini cheklaydi.

| Papka / fayl | Vazifasi |
|---|---|
| `server/api/x.get.ts` | `GET /api/x` |
| `server/api/x/[id].delete.ts` | `DELETE /api/x/:id` |
| `server/api/x/index.post.ts` | `POST /api/x` |
| `server/routes/sitemap.xml.ts` | `/sitemap.xml` (prefiks siz) |
| `server/middleware/log.ts` | Har so‘rovda (javob qaytarmasa — davom etadi) |
| `server/plugins/*.ts` | Nitro ishga tushganda (DB ulanish, hook’lar) |
| `server/utils/*.ts` | Server kodi uchun auto-import (`assertProjectMember`) |

::: api export default defineEventHandler(async (event) => javob)
Server route handler’i. `event` — kiruvchi so‘rov va javob konteksti. Qaytarilgan obyekt JSON bo‘lib ketadi; xato — `throw createError(...)`.

```ts [server/api/tasks/index.get.ts]
import { z } from 'zod'
const Query = z.object({ projectId: z.string(), status: z.enum(['todo', 'in_progress', 'done']).optional() })

export default defineEventHandler(async event => {
  const session = await requireUserSession(event)               // 1) kim? — kirmagan bo‘lsa 401
  const query = await getValidatedQuery(event, Query.parse)      // 2) kiruvchi ma’lumot — noto‘g‘ri bo‘lsa 400
  await assertProjectMember(session.user.id, query.projectId)    // 3) ruxsat bormi? — 403
  return taskRepo.list(query)                                    // 4) faqat kerakli maydonlar (DTO)
})
```

**Qachon:** frontend uchun API (kichik loyihada — to‘liq backend; capstone’da — BFF), webhook’lar, sitemap, OG rasmlar.

**Tipik xato:** handler’ni “faqat bizning sahifa chaqiradi” deb himoyasiz qoldirish — `server/api` dagi har fayl internetdan to‘g‘ridan-to‘g‘ri chaqiriladi. Har handler’da: sessiya → validatsiya → ruxsat.
:::

::: api getValidatedQuery(event, s.parse) · readValidatedBody(event, s.parse) · getRouterParam(event, 'id')
So‘rov ma’lumotini olish: query parametrlari, body va yo‘l parametrlari. `Validated` variantlari sxema bilan tekshiradi va xato bo‘lsa avtomatik 400 qaytaradi.

```ts [server/api/tasks/[id].patch.ts]
import { UpdateTaskSchema } from '#shared/schemas/task'

export default defineEventHandler(async event => {
  const { user } = await requireUserSession(event)
  const id = getRouterParam(event, 'id')!                              // [id] fayl nomidan
  const body = await readValidatedBody(event, UpdateTaskSchema.parse)  // faqat ruxsat etilgan maydonlar
  const task = await taskRepo.find(id)
  if (!task) throw createError({ statusCode: 404, statusMessage: 'Vazifa topilmadi' })
  await assertProjectMember(user.id, task.projectId)
  if (task.version !== body.version) throw createError({ statusCode: 409, statusMessage: 'Versiya eskirgan' })
  return taskRepo.update(id, body)
})
```

**Qachon:** har handler’da — `getQuery`/`readBody` (tekshiruvsiz) o‘rniga.

**Tipik xato:** `readBody` natijasini to‘g‘ridan-to‘g‘ri bazaga yozish — foydalanuvchi `role`, `organizationId`, `version` kabi maydonlarni ham yuborishi mumkin (mass assignment). Sxema faqat ruxsat etilgan maydonlarni o‘tkazadi.
:::

::: api throw createError({ statusCode, statusMessage, data })
HTTP xatosi yaratish. Serverda — javob statusi bo‘ladi; sahifada — Nuxt xato sahifasini ko‘rsatadi (`fatal: true` bo‘lsa, mijozda ham).

```ts
throw createError({ statusCode: 404, statusMessage: 'Vazifa topilmadi' })
throw createError({ statusCode: 422, statusMessage: 'Validatsiya xatosi', data: { errors: { title: 'Bu nom band' } } })

// sahifada: topilmasa to‘liq ekranli xato sahifasi
if (!task.value) throw createError({ statusCode: 404, statusMessage: 'Vazifa topilmadi', fatal: true })
```

Mijozda `$fetch` xatosidagi `e.data` — server bergan `data` (formadagi maydon xatolari uchun).

**Tipik xato:** ichki xato tafsilotlarini (SQL, stack trace, ichki ID’lar) `statusMessage` yoki `data` ga qo‘yish — foydalanuvchiga ko‘rinadi. 500 da umumiy xabar, tafsilot — log’da.
:::

::: api getCookie · setCookie(event, nom, qiymat, opts) · deleteCookie · setHeader · setResponseStatus
Server tomonida cookie va javobni boshqarish.

```ts
setCookie(event, 'last_project', projectId, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 30 })
const last = getCookie(event, 'last_project')
deleteCookie(event, 'last_project')

setResponseStatus(event, 201)
setHeader(event, 'cache-control', 'private, no-store')
```

**Qachon:** server boshqaradigan cookie’lar (sessiya — odatda kutubxona orqali), javob statusi va headerlari.
:::

::: api requireUserSession(event) · useUserSession() ¦ nuxt-auth-utils
**nuxt-auth-utils** — shifrlangan, `HttpOnly` cookie’da saqlanadigan sessiya. Serverda `requireUserSession` (kirmagan bo‘lsa 401), `setUserSession`, `clearUserSession`; mijozda `useUserSession()` — `loggedIn`, `user`, `fetch`, `clear`.

```ts [server/api/auth/login.post.ts]
export default defineEventHandler(async event => {
  const { email, password } = await readValidatedBody(event, LoginSchema.parse)
  const user = await verifyCredentials(email, password)          // xato bo‘lsa 401 — qaysi maydon xatoligini aytmang
  await setUserSession(event, {
    user: { id: user.id, name: user.name, role: user.role },      // brauzerga ko‘rinadi — faqat ommaviy ma’lumot
    secure: { accessToken: user.backendToken },                    // faqat serverda
  })
  return { ok: true }
})
```

```ts
const { loggedIn, user, clear } = useUserSession()          // komponentda
async function logout() { await clear(); await navigateTo('/login') }
```

**Qachon:** Nuxt’da sessiya va OAuth (Google, GitHub) — token’ni JS’dan uzoqda saqlash uchun. Nuxt 4.6 da o‘rnatilgan `useSession` (`nuxt/server`) ham bor.

**Tipik xato:** `NUXT_SESSION_PASSWORD` (kamida 32 belgi) ni repo’ga yozish yoki muhitlar orasida bir xil qilish. `user` ichiga maxfiy ma’lumot qo‘yish.
:::

::: api defineCachedEventHandler(handler, { maxAge, swr, getKey })
Handler javobini serverda keshlaydi (Nitro storage’da). Og‘ir, lekin hamma uchun bir xil javoblar uchun.

```ts [server/api/public/stats.get.ts]
export default defineCachedEventHandler(async () => {
  return await statsRepo.publicSummary()                    // og‘ir so‘rov
}, { maxAge: 60 * 10, swr: true, name: 'public-stats' })
```

**Qachon:** ommaviy statistika, katalog, tashqi API natijasi.

**Tipik xato:** foydalanuvchiga bog‘liq javobni keshlash — standart kesh kaliti foydalanuvchini hisobga olmaydi va bir kishining ma’lumoti boshqasiga beriladi.
:::

::: rare
`useStorage()` (Nitro KV: Redis, fayl, xotira), `defineTask` (rejali vazifalar), WebSocket handler’lari (`defineWebSocketHandler`), `sendStream`, `server/plugins` dagi hook’lar, `event.waitUntil`. [Nitro documentation](https://nitro.build/)
:::

### BFF: Nuxt server alohida backend oldida

Capstone’da asosiy backend — NestJS. Nuxt server esa **BFF** (Backend for Frontend) vazifasini bajaradi: brauzer faqat Nuxt bilan gaplashadi, sessiya `HttpOnly` cookie’da, NestJS tokeni esa serverda qoladi.

::: fig BFF: token brauzerga chiqmaydi, Nuxt server so‘rovni foydalanuvchi nomidan uzatadi
<!--dg:nuxt_bff-->
:::

```ts [server/api/[...path].ts]
export default defineEventHandler(async event => {
  const session = await requireUserSession(event)
  const { apiBase } = useRuntimeConfig(event)                         // maxfiy, faqat server
  const path = getRouterParam(event, 'path')
  return proxyRequest(event, `${apiBase}/${path}`, {
    headers: { authorization: `Bearer ${session.secure?.accessToken}` },
  })
})
```

## Middleware, plaginlar va konfiguratsiya

::: api defineNuxtRouteMiddleware((to, from) => …)
**Route middleware** — sahifaga o‘tishdan oldin ishlaydigan funksiya (Vue Router guard’ining Nuxt ko‘rinishi; SSR’da ham ishlaydi). `navigateTo(...)` qaytarsa — yo‘naltiradi, `abortNavigation()` — to‘xtatadi, hech narsa — davom etadi.

```ts [app/middleware/auth.ts]
export default defineNuxtRouteMiddleware(to => {
  const { loggedIn } = useUserSession()
  if (!loggedIn.value) return navigateTo({ path: '/login', query: { next: to.fullPath } })
})
```

| Fayl | Qachon ishlaydi |
|---|---|
| `middleware/auth.ts` | `definePageMeta({ middleware: ['auth'] })` bo‘lgan sahifalarda |
| `middleware/analytics.global.ts` | har navigatsiyada (`.global`) |
| inline `definePageMeta({ middleware: [(to) => …] })` | faqat shu sahifa |

**Tipik xato:** middleware’ni xavfsizlik deb hisoblash — u faqat sahifani ko‘rsatmaydi, `server/api` endpoint’lari ochiq qoladi. `navigateTo` ni `return` qilmaslik.
:::

::: api defineNuxtPlugin((nuxtApp) => { return { provide: { … } } })
**Plagin** — ilova ishga tushganda bir marta ishlaydigan kod: kutubxonani ulash, global `$fetch` nusxasi, xato tutqichi. `provide` qilingan qiymat `useNuxtApp().$nom` orqali olinadi. Fayl nomidagi `.client` / `.server` — faqat o‘sha tomonda.

```ts [app/plugins/api.ts]
export default defineNuxtPlugin(() => {
  const api = $fetch.create({
    baseURL: '/api',
    onResponseError({ response }) {
      if (response.status === 401) navigateTo('/login')
    },
  })
  return { provide: { api } }               // useNuxtApp().$api
})
```

```ts [app/plugins/sentry.client.ts]
export default defineNuxtPlugin(nuxtApp => {
  nuxtApp.hook('vue:error', err => report(err))       // faqat brauzerda
})
```

**Qachon:** global HTTP klient, monitoring, uchinchi tomon Vue plaginlari (`nuxtApp.vueApp.use(...)`).

**Tipik xato:** og‘ir ishni plaginda `await` qilish — har sahifa ochilishini sekinlashtiradi. Ko‘p hollarda composable yetarli.
:::

::: api useRuntimeConfig() · runtimeConfig: { maxfiy, public: { … } }
Muhitga bog‘liq sozlamalar. Ildizdagi kalitlar — **faqat serverda**; `public` ichidagilar — server va brauzerda (ya’ni hammaga ochiq). Qiymatlar `NUXT_` prefiksli muhit o‘zgaruvchilaridan runtime’da almashtiriladi.

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  runtimeConfig: {
    apiBase: 'http://localhost:3001',       // faqat server — NUXT_API_BASE bilan almashtiriladi
    session: { password: '' },              // NUXT_SESSION_PASSWORD
    public: { appName: 'PM SaaS', sentryDsn: '' },   // brauzerga ham chiqadi — NUXT_PUBLIC_SENTRY_DSN
  },
})
```

```ts
const config = useRuntimeConfig()
config.public.appName                        // hamma joyda
config.apiBase                               // faqat serverda; brauzerda — undefined
// server handler’da: useRuntimeConfig(event)
```

| Konfiguratsiya | Qachon o‘qiladi | Maxfiy bo‘lishi mumkinmi | Misol |
|---|---|---|---|
| `runtimeConfig` (ildiz) | runtime, faqat serverda | ✓ | API kalitlar, DB URL |
| `runtimeConfig.public` | runtime, server va brauzer | ✗ | API manzili, Sentry DSN |
| `app.config.ts` (`useAppConfig()`) | build vaqti, hamma joyda | ✗ | mavzu ranglari, UI sozlamalari |
| `.env` | dev’da yuklanadi | ✓ (repo’ga kirmaydi) | `NUXT_*` qiymatlar |

**Tipik xato:** maxfiy kalitni `public` ga qo‘yish — u HTML payload’iga yoziladi. Muhit o‘zgaruvchisi nomini xato yozish (`NUXT_APIBASE`) — qiymat almashtirilmaydi, dev’dagi default production’da qoladi. Nuxt 4.7 dagi validatsiyalangan `runtimeConfig` buni ushlashga yordam beradi.
:::

## SEO va meta

::: api useSeoMeta({ title, description, ogTitle, ogImage, robots }) · useHead({ … })
Sahifa `<head>` qismini boshqarish. `useSeoMeta` — SEO va ijtimoiy tarmoq meta teglari uchun tiplangan, xatolardan himoyalangan API. `useHead` — boshqa hamma narsa (`htmlAttrs`, `link`, `script`). Qiymatlar reaktiv bo‘lishi mumkin (getter).

```ts
useSeoMeta({
  title: () => `${project.value?.name} — vazifalar`,
  description: 'Loyiha vazifalari va jamoa progressi',
  ogTitle: () => project.value?.name,
  ogImage: '/og/project.png',
  twitterCard: 'summary_large_image',
})
useHead({ htmlAttrs: { lang: 'uz' }, link: [{ rel: 'canonical', href: canonicalUrl }] })

useSeoMeta({ robots: 'noindex, nofollow' })            // login ortidagi sahifalar
```

**Qachon:** ommaviy sahifalar (landing, blog, ochiq profil) — har sahifada. `app.vue` yoki layout’da umumiy `titleTemplate`.

**Tipik xato:** meta qiymatini getter’siz berish (`title: project.value?.name`) — ma’lumot yuklangach yangilanmaydi. Foydalanuvchi kiritgan matnni `useHead({ script: [{ innerHTML: … }] })` ga qo‘yish — XSS.
:::

::: tip SEO kerak bo‘lmagan joy
Login ortidagi sahifalarda SEO ahamiyatsiz — `robots: 'noindex'` qo‘ying va meta uchun ortiqcha ish qilmang. SEO ochiq sahifalar (landing, blog, ochiq profil) uchun muhim.
:::

## Xatolar

::: api app/error.vue · showError(err) · clearError({ redirect })
`error.vue` — ilova darajasidagi xato sahifasi (404, 500, `fatal` xatolar). `showError` — mijozda xato sahifasini ko‘rsatish, `clearError` — xatoni tozalab, boshqa sahifaga o‘tish.

```vue [app/error.vue]
<script setup lang="ts">
import type { NuxtError } from '#app'
const props = defineProps<{ error: NuxtError }>()
const handle = () => clearError({ redirect: '/' })
</script>
<template>
  <main>
    <h1>{{ error.statusCode === 404 ? 'Sahifa topilmadi' : 'Xatolik yuz berdi' }}</h1>
    <button @click="handle">Bosh sahifa</button>
  </main>
</template>
```

**Tipik xato:** `error.vue` da `error.stack` yoki `error.message` ni production’da ko‘rsatish — ichki ma’lumot sizadi.
:::

::: api <NuxtErrorBoundary @error="fn"> · #error="{ error, clearError }"
Sahifaning bir qismidagi xatoni izolyatsiya qiladi: ichidagi komponent yiqilsa, faqat shu qism `#error` slotini ko‘rsatadi, sahifaning qolgani ishlayveradi.

```vue
<NuxtErrorBoundary @error="report">
  <BurndownChart />
  <template #error="{ error, clearError }">
    <p>Grafik yuklanmadi</p>
    <button @click="clearError">Qayta urinish</button>
  </template>
</NuxtErrorBoundary>
```

**Qachon:** dashboard vidjetlari, uchinchi tomon komponentlari, ixtiyoriy bloklar.
:::

## Modullar ekotizimi

| Modul | Vazifasi |
|---|---|
| `@nuxt/ui` | Komponentlar, formalar, dark mode (Tailwind v4) |
| `@pinia/nuxt` | Pinia SSR bilan |
| `@vueuse/nuxt` | VueUse auto-import |
| `@nuxt/image` | `<NuxtImg>`: o‘lcham, format, lazy loading |
| `@nuxt/fonts` | Shriftlarni optimallashtirish (v1 — barqaror) |
| `@nuxt/content` | Markdown/CMS kontent |
| `@nuxtjs/i18n` | Ko‘p tillilik, lokal route’lar |
| `nuxt-auth-utils` | Shifrlangan cookie sessiya, OAuth provayderlar |
| `nuxt-security` | Security headerlar, CSP, rate limit |
| `@nuxt/eslint` | ESLint flat config |
| `@nuxt/test-utils` | Vitest bilan Nuxt testlari |
| `@nuxtjs/seo` | Sitemap, robots, OG rasmlar |

## Layer’lar va deploy

**Layer** — boshqa Nuxt loyihasi kabi tuzilgan, asosiy loyihaga “qo‘shiladigan” qism: komponentlar, sahifalar, server route’lar, konfiguratsiya. `layers/` papkasidagi layer’lar avtomatik ulanadi. Katta loyihani domenlar bo‘yicha bo‘lish (`layers/tasks`, `layers/billing`) yoki bir nechta ilova uchun umumiy dizayn tizimi uchun ishlatiladi — 8-bobda arxitektura sifatida.

| Buyruq | Natija | Qachon |
|---|---|---|
| `nuxt build` | `.output/` — `node .output/server/index.mjs` | SSR, Docker, VPS |
| `nuxt generate` | `.output/public/` — statik fayllar | To‘liq SSG sayt |
| `NITRO_PRESET=vercel nuxt build` | Platformaga moslangan chiqish | Vercel, Netlify, Cloudflare |

```dockerfile [Dockerfile]
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM node:26-alpine
WORKDIR /app
COPY --from=build /app/.output ./.output
ENV NODE_ENV=production PORT=3000
USER node
CMD ["node", ".output/server/index.mjs"]
```

## Performance

| Muammo | Yechim |
|---|---|
| HTML katta, `__NUXT_DATA__` og‘ir | `pick` / `transform`, `serialize: false` (4.6) |
| Bosh sahifa JS’i katta | `Lazy` prefiksli komponentlar, lazy hydration |
| Rasmlar LCP’ni sekinlashtiradi | `<NuxtImg>` (`format`, `sizes`, `preload`) |
| Har so‘rovda bir xil sahifa render | `routeRules`: `prerender`, `swr` |
| Navigatsiya sekin | `<NuxtLink>` prefetch (standart), `lazy` fetch + skeleton |
| TTFB yuqori | SSR streaming (4.5, eksperimental), keshlangan server handler’lar |

## Tipik xatolar

| Xato | Belgisi | Tuzatish |
|---|---|---|
| `setup` ichida `$fetch` | So‘rov ikki marta | `useFetch` |
| Modul darajasidagi `ref` | Foydalanuvchilar ma’lumoti aralashadi | `useState` / Pinia |
| `window`/`localStorage` `setup` da | `window is not defined` serverda | `onMounted`, `import.meta.client`, `<ClientOnly>` |
| Maxfiy kalit `runtimeConfig.public` da | Kalit brauzerda | Ildiz `runtimeConfig` + server route |
| Bir kalit — turli opsiyalar | Kutilmagan ma’lumot almashinuvi | Har so‘rovga noyob kalit |
| Auth faqat route middleware’da | API ochiq qoladi | Har server handler’da `requireUserSession` + ruxsat |
| Shaxsiy sahifaga `swr`/`isr` | Bitta foydalanuvchi sahifasi boshqasiga | Faqat ommaviy sahifalarni keshlash |
| Katta API javobini to‘liq payload’ga | Sekin hydration, ma’lumot oqishi | `pick` / `transform` |

## Xavfsizlik: Nuxt’ga xos hujumlar va himoya

::: sec Nuxt ilovasidagi asosiy xavf nuqtalari
1. **Server route’lar — ommaviy API.** `server/api` dagi har fayl internetdan chaqirilishi mumkin. Har handler’da: sessiya tekshiruvi → kiruvchi ma’lumot validatsiyasi (Zod) → resursga ruxsat (tashkilot a’zoligi). Route middleware faqat sahifalarni himoya qiladi, API’ni emas.
2. **Maxfiy ma’lumot oqishi:** `runtimeConfig.public`, `VITE_*`/`NUXT_PUBLIC_*` o‘zgaruvchilar, payload, production’da ochiq source map’lar.
3. **SSR holati aralashuvi:** modul darajasidagi o‘zgaruvchilar va keshlangan shaxsiy sahifalar.
4. **SSRF:** server route foydalanuvchi bergan URL’ga `$fetch` qilsa, ichki tarmoqqa (`169.254.169.254`, `localhost:5432`) yo‘l ochiladi. Domenlar allowlist’i.
5. **Ochiq yo‘naltirish va XSS:** `navigateTo(userInput, { external: true })` — faqat tekshirilgan URL bilan.
6. **Dev vositalar production’da:** DevTools va `nuxt dev --host` faqat ishonchli tarmoqda.
7. **Yangilanmaslik:** 2026-yilda Nuxt uchun bir necha jiddiy advisory chiqdi — versiyani kuzatish va tez yangilash majburiy.
:::

| Sana | Muammo (2026) | Turi | Tuzatilgan versiya |
|---|---|---|---|
| May | CVE-2026-47200 — island sahifa endpointlari orqali route middleware’ni chetlab o‘tish | Avtorizatsiya | 4.4.6 / 3.21.6 |
| May | CVE-2026-46342 — island props orqali kesh zaharlanishi → XSS | Kesh / XSS | 4.4.6 / 3.21.6 |
| May | CVE-2026-45669 — `navigateTo(…, { external: true })` orqali reflected XSS | XSS | 4.4.6 / 3.21.6 |
| May | CVE-2026-45670 — dev serverda manba kodi ochilishi | Ma’lumot oqishi (dev) | 4.4.6 / 3.21.6 |
| Iyul | Server island props orqali server tomonida kod bajarish (GHSA-9473-5f9j-94wq) | RCE | 4.5.1 / 3.21.10 |
| Iyul | Keshlangan payload’lar foydalanuvchilar o‘rtasida ochilishi (4.4.0+) | Ma’lumot oqishi | 4.5.1 |
| Iyul | Route rule avtorizatsiyasini chetlab o‘tish (oldingi tuzatishdagi regressiya) | Avtorizatsiya | 4.5.1 / 3.21.10 |
| Iyul | Nuxt DevTools’da kod bajarish (faqat dev) | RCE (dev) | `@nuxt/devtools` 3.3.1 |
| Noyabr | To‘rtta advisory, jumladan `_payload.json` uchun route rules | Turli | 4.7.0 |

::: rule Xulosa
1) Avtorizatsiyani **faqat** route middleware yoki `routeRules` ga ishonmang — ma’lumot beradigan har server handler o‘zi tekshiradi. 2) Shaxsiy ma’lumotli sahifa va payload’larni CDN’da keshlamang; yangilagandan keyin kesh tozalang. 3) `npx nuxt upgrade --dedupe` bilan muntazam yangilang va GitHub Security Advisories’ga obuna bo‘ling.
:::

## Yangi: Nuxt 4.5 – 4.7

::: new Nuxt 4.7 — 2026-yil 23-noyabr (4.7.1 — 30-noyabr)
Eksperimental **Nitro v3** builder (`nitro` ni dependency sifatida qo‘shish orqali), **WebMCP** (`experimental.webmcp` — sahifa funksiyalarini AI agentlar uchun brauzer tool’i sifatida ochish), server tomonidagi error boundary (`experimental.ssrErrorBoundary`), Standard Schema bilan **validatsiyalangan `runtimeConfig`**, `builder: 'rsbuild'`, template diagnostikasi va to‘rtta xavfsizlik tuzatishi.
:::

| Versiya | Sana | Asosiy yangiliklar |
|---|---|---|
| 4.5 | 2026-yil iyul | Vite 8; eksperimental SSR streaming; barqaror xato kodlari (`NUXT_E1001`); `useLayout()`; named views (`name@view.vue`); `useFetch` uchun `enabled`; unhead v3 |
| 4.6 | 2026-yil oktyabr | `nuxt/server` import manbai va `useSession` (shifrlangan cookie sessiya); `runtimeConfig.appSecret`; tiplangan `$fetch` (eksperimental); Vue Vapor’ni sinash; `serialize: false`; CLI v4 |
| 4.7 | 2026-yil noyabr | Nitro v3 builder, WebMCP, SSR error boundary, validatsiyalangan runtime config |
| Nuxt 3 | 2026-yil 31-iyul | EOL; oxirgi patch 3.21.11 |
| Nuxt 5 | sana e’lon qilinmagan | Nitro v3 asosida; `future.compatibilityVersion: 5` bilan oldindan sinash mumkin |

## Mashqlar

:::: ex oson | Rendering rejimini tanlang
Har sahifa uchun `routeRules` yozing: (a) `/` — marketing landing; (b) `/pricing` — haftada bir o‘zgaradi; (c) `/blog/**` — kuniga bir necha maqola; (d) `/app/**` — login ortidagi ilova, SEO kerak emas; (e) `/p/:slug` — ommaviy loyiha sahifasi, tez-tez yangilanadi.
::: ans
```ts
routeRules: {
  '/': { prerender: true },
  '/pricing': { prerender: true },
  '/blog/**': { swr: 600 },
  '/app/**': { ssr: false },
  '/p/**': { swr: 60 },
}
```
(d) uchun SSR ham mumkin (tezroq birinchi ko‘rinish), lekin CSR server yukini kamaytiradi. (e) shaxsiy ma’lumot bo‘lmasagina keshlanadi.
:::
::::

:::: ex o‘rta | Ikki marta so‘rov
Network panelida `/api/tasks` sahifa yuklanganda ikki marta chaqirilmoqda: bir marta server, bir marta brauzer. Kod: `const tasks = ref<Task[]>([]); tasks.value = await $fetch('/api/tasks')`. Sababi va tuzatishi?
::: ans
`$fetch` natijasi payload’ga tushmaydi — hydration’da `setup` qayta ishlaganda yana so‘rov ketadi. Tuzatish: `const { data: tasks } = await useFetch('/api/tasks', { default: () => [] })`. Server natijasi `__NUXT_DATA__` ga yoziladi va brauzer uni qayta ishlatadi.
:::
::::

:::: ex qiyin | Holat aralashuvi
Production’da foydalanuvchilar vaqti-vaqti bilan boshqa birovning ismini ko‘rmoqda, dev’da esa muammo yo‘q. `composables/useAuth.ts` da: `const user = ref(null); export function useAuth() { return { user, setUser: (u) => (user.value = u) } }`. Nega faqat production’da va qanday tuzatiladi?
::: ans
Modul darajasidagi `ref` Node jarayonida bitta — server barcha so‘rovlarga xizmat qilgani uchun bir so‘rovda yozilgan foydalanuvchi boshqa so‘rovning render’ida ko‘rinadi (cross-request state pollution). Dev’da odatda bitta foydalanuvchi bo‘lgani uchun sezilmaydi. Tuzatish: `const user = useState<User | null>('auth:user', () => null)` yoki Pinia store; har ikkisi so‘rov kontekstiga bog‘langan.
:::
::::

:::: ex oson | runtimeConfig
Qaysi qiymat qayerga yoziladi: (a) NestJS API manzili (ichki tarmoq), (b) Stripe public key, (c) sessiya shifrlash paroli, (d) Sentry DSN, (e) OpenAI API kaliti?
::: ans
Serverda (ildiz `runtimeConfig`): (a), (c), (e). `runtimeConfig.public`: (b), (d) — ular ommaviy bo‘lishi uchun mo‘ljallangan. Qiymatlar `.env`/deploy muhitidan `NUXT_*` o‘zgaruvchilari orqali beriladi, repo’ga yozilmaydi.
:::
::::

:::: ex o‘rta | Xavfsiz server handler
`DELETE /api/tasks/:id` handler’ini yozing: sessiya tekshiruvi, id formati, vazifa mavjudligi, foydalanuvchi loyiha a’zosi va kamida `admin` roli, muvaffaqiyatda `204`.
::: ans
```ts [server/api/tasks/[id].delete.ts]
const Params = z.object({ id: z.string().regex(/^t_\w+$/) })
export default defineEventHandler(async event => {
  const { user } = await requireUserSession(event)
  const { id } = await getValidatedRouterParams(event, Params.parse)
  const task = await taskRepo.find(id)
  if (!task) throw createError({ statusCode: 404, statusMessage: 'Topilmadi' })
  const role = await memberRole(user.id, task.projectId)
  if (role !== 'admin' && role !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Ruxsat yo‘q' })
  await taskRepo.remove(id)
  setResponseStatus(event, 204)
  return null
})
```
:::
::::

:::: ex o‘rta | Hydration mismatch
Konsolda “Hydration text content mismatch” chiqdi. Komponentda: `<span>{{ new Date().toLocaleTimeString('uz-UZ') }}</span>`. Ikki sababni va ikki yechimni ayting.
::: ans
Sabablar: server va brauzer turli vaqtda render qiladi; server vaqt zonasi (UTC) brauzerniki (Asia/Tashkent) bilan farq qiladi. Yechimlar: 1) `<ClientOnly>` bilan faqat brauzerda ko‘rsatish (fallback bilan); 2) vaqtni serverda hisoblab `useState`/payload orqali uzatish va zonani aniq berish (`timeZone: 'Asia/Tashkent'`); jonli soat kerak bo‘lsa — `onMounted` dan keyin yangilanadigan `useNow`.
:::
::::

:::: ex o‘rta | `useAsyncData` bilan parallel
Loyiha sahifasi uchun loyiha, a’zolar va statistika kerak; ular mustaqil. SSR’da bitta kalit bilan parallel yuklang, `projectId` o‘zgarsa qayta yuklansin.
::: ans
Bobdagi `useAsyncData(\`dashboard:${id}\`, () => Promise.all([...]), { watch: [projectId] })` misoli. Diqqat: kalitda `projectId` qatnashsin (aks holda turli loyihalar keshi aralashadi) va kalit reaktiv bo‘lishi uchun getter ishlating: `useAsyncData(() => \`dashboard:${projectId.value}\`, …)`.
:::
::::

:::: ex qiyin | BFF tanlovi
Capstone’da ikki variant bor: (A) brauzer NestJS’ga to‘g‘ridan-to‘g‘ri murojaat qiladi, access token `localStorage` da; (B) Nuxt server BFF, sessiya `HttpOnly` cookie’da, token serverda. Ikkalasini xavfsizlik, CORS, SSR va murakkablik bo‘yicha solishtiring va tanlang.
::: ans
(A): CORS sozlash kerak, token XSS’da o‘g‘irlanadi, SSR paytida foydalanuvchi nomidan so‘rov uchun tokenni serverga yetkazish qiyin; oddiyroq. (B): bitta origin — CORS yo‘q, token JS uchun ko‘rinmaydi, SSR’da sessiya mavjud, keshlash va ma’lumotni qisqartirish Nuxt’da; lekin qo‘shimcha qatlam va latency. Capstone uchun (B) — xavfsizlik va SSR yutug‘i murakkablikdan ustun. Qaror ADR’da yoziladi.
:::
::::

:::: ex oson | Fayldan route’ga
Quyidagi fayllar qanday URL beradi? `pages/index.vue`, `pages/projects/[id].vue`, `pages/projects/[id]/settings.vue` (va `[id].vue` ichida `<NuxtPage />` bor), `pages/[...slug].vue`, `server/api/tasks/[id].get.ts`.
::: ans
`/`; `/projects/:id`; `/projects/:id/settings` — `[id].vue` ning bolasi sifatida ichida render bo‘ladi; qolgan barcha mos kelmagan yo‘llar (masalan, 404 sahifa); `GET /api/tasks/:id`.
:::
::::

:::: ex qiyin | Payload’ni kichraytiring
Sahifa `useFetch('/api/projects/p_1/tasks')` bilan 500 ta vazifani to‘liq (har birida tavsif, izohlar soni, tarix) yuklaydi; HTML 1,8 MB. Ro‘yxatda faqat `id`, `title`, `status`, `priority` ko‘rsatiladi. Uchta yaxshilashni yozing.
::: ans
1) `pick: ['data']` yoki `transform: r => r.data.map(({ id, title, status, priority }) => ({ id, title, status, priority }))` — payload faqat kerakli maydonlar. 2) Server endpointida `fields` yoki alohida “ro‘yxat” DTO — keraksiz ma’lumot umuman kelmasin. 3) Pagination yoki virtual scroll; kerak bo‘lsa `serialize: false` (ma’lumot payload’ga yozilmaydi, brauzer o‘zi yuklaydi). Bonus: maxfiy maydonlar ham sahifa manbasidan yo‘qoladi.
:::
::::

:::: ex o‘rta | SSRF’ni toping
`server/api/preview.get.ts` havola uchun sarlavha va rasmni oladi: `return $fetch(getQuery(event).url as string)`. Xavfni tushuntiring va himoyani yozing.
::: ans
Hujumchi `?url=http://169.254.169.254/latest/meta-data/` yoki `http://localhost:5432` beradi — server ichki tarmoqqa so‘rov yuborib, javobni qaytaradi (SSRF). Himoya: autentifikatsiya; faqat `https:`; domen allowlist’i yoki DNS orqali IP’ni tekshirib xususiy diapazonlarni (`10.*`, `172.16–31.*`, `192.168.*`, `127.*`, `169.254.*`) rad etish; yo‘naltirishlarni o‘chirish; timeout va javob hajmi limiti; faqat kerakli maydonlarni qaytarish.
:::
::::

:::: ex o‘rta | Yangilash siyosati
Loyihangiz Nuxt 4.4.2 da. Iyul advisory’sida cross-user payload disclosure (4.4.0+) bor va siz autentifikatsiyali sahifalarni CDN’da keshlaysiz. Qanday harakatlar ketma-ketligini bajarasiz?
::: ans
1) `npx nuxt upgrade --dedupe` bilan kamida 4.5.1 ga (yaxshisi oxirgi 4.7.x) yangilash, lockfile commit. 2) Testlar va deploy. 3) CDN keshini tozalash — tuzatishdan oldin yaratilgan payload’lar keshda qolgan bo‘lishi mumkin. 4) Autentifikatsiyali route’lardan `swr/isr` ni olib tashlash yoki `private, no-store`. 5) Advisory’larga obuna va Renovate/Dependabot sozlash. 6) Qisqa post-mortem: nega shaxsiy sahifa keshlangan edi.
:::
::::

:::: ex o‘rta | `useCookie` yoki `localStorage`
Foydalanuvchi tanlagan til (`uz`/`ru`/`en`) sahifa yangilanganda saqlanishi va **server render qilgan HTML ham shu tilda** bo‘lishi kerak. Qaysi vositani tanlaysiz va nega? Kodni yozing.
::: ans
`useCookie` — cookie har so‘rov bilan serverga boradi, shuning uchun SSR birinchi HTML’ni to‘g‘ri tilda chiqaradi; `localStorage` serverda yo‘q — server standart tilda chizadi, brauzer keyin almashtiradi (miltillash va hydration farqi).
```ts
export const useLocale = () => {
  const cookie = useCookie<'uz' | 'ru' | 'en'>('locale', { default: () => 'uz', maxAge: 31_536_000, sameSite: 'lax' })
  return cookie
}
const locale = useLocale()
locale.value = 'ru'          // cookie yangilanadi; keyingi SSR so‘rovi ruscha
```
Til — maxfiy emas, shuning uchun JS o‘qiy oladigan cookie mos. `@nuxtjs/i18n` modulida bu tayyor (`detectBrowserLanguage.useCookie`).
:::
::::

:::: ex qiyin | Xavfsiz server handler
`DELETE /api/tasks/:id` handler’ini yozing: login talab qilinsin, vazifa topilmasa 404, foydalanuvchi loyiha a’zosi bo‘lmasa 404 (mavjudlikni oshkor qilmaslik uchun), faqat `owner`/`admin` rollari o‘chira olsin (aks holda 403), muvaffaqiyatda 204.
::: ans
```ts [server/api/tasks/[id].delete.ts]
export default defineEventHandler(async event => {
  const { user } = await requireUserSession(event)
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400 })
  const task = await taskRepo.find(id)
  const member = task && await projectRepo.findMember(task.projectId, user.id)
  if (!task || !member) throw createError({ statusCode: 404, statusMessage: 'Vazifa topilmadi' })
  if (!['owner', 'admin'].includes(member.role)) throw createError({ statusCode: 403 })
  await taskRepo.remove(id)
  setResponseStatus(event, 204)
  return null
})
```
Tartib muhim: avval autentifikatsiya, keyin resurs va a’zolik (404 — begona loyihadagi vazifa borligini bildirmaydi), keyin rol. Middleware’dagi tekshiruv bunga almashtirilmaydi.
:::
::::

::: q
1. SSR va hydration qanday ishlaydi; payload nima uchun kerak?
2. `$fetch`, `useFetch` va `useAsyncData` qachon ishlatiladi? `useFetch` ning qaysi opsiyalari eng ko‘p kerak?
3. `navigateTo` ni middleware’da ishlatganda nimaga e’tibor berish kerak?
4. `routeRules` bilan qaysi sahifalarni keshlash mumkin va qaysilarini mumkin emas?
5. Cross-request state pollution qanday paydo bo‘ladi va `useState` uni qanday hal qiladi?
6. `useCookie` va `localStorage` SSR nuqtai nazaridan qanday farq qiladi?
7. Server handler’da qaysi to‘rt qadam har doim bo‘lishi kerak?
8. `runtimeConfig` va `runtimeConfig.public` farqi nima?
9. Nega route middleware API’ni himoya qilmaydi?
10. BFF patterni qanday muammolarni hal qiladi?
:::

::: src
- [Nuxt documentation](https://nuxt.com/docs)
- [Nuxt: Data fetching](https://nuxt.com/docs/getting-started/data-fetching)
- [Nuxt: Rendering modes](https://nuxt.com/docs/guide/concepts/rendering)
- [Nuxt: State management](https://nuxt.com/docs/getting-started/state-management)
- [Nuxt: Server directory](https://nuxt.com/docs/guide/directory-structure/server)
- [Nuxt 4.5 release](https://nuxt.com/blog/v4-5)
- [Nuxt 4.6.0 release notes](https://newreleases.io/project/npm/nuxt/release/4.6.0)
- [Nuxt releases (GitHub)](https://github.com/nuxt/nuxt/releases)
- [Netlify: Nuxt security vulnerabilities (2026-05)](https://www.netlify.com/changelog/2026-05-19-nuxt-security-vulnerabilities/)
- [Vercel: Nuxt July 2026 security advisory](https://vercel.com/changelog/nuxt-july-2026-security-advisory)
- [nuxt-auth-utils](https://github.com/atinux/nuxt-auth-utils)
:::
