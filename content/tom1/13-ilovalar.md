---
num: 13
title: Ilovalar: lug‘at, cheat sheet’lar va capstone ro‘yxati
short: Ilovalar
en: Appendix
zone: blue
zonename: Ma’lumotnoma
roadmap: doimiy foydalanish uchun
time: ma’lumotnoma
versions: holat — 2026-yil dekabr
lead: Bu bob o‘qish uchun emas, qaytib kelish uchun: atamalar lug‘ati, eng ko‘p ishlatiladigan API’larning qisqa jadvallari va capstone loyihaning frontend qismi uchun tekshiruv ro‘yxati. Har qatorda batafsil tushuntirilgan bobga havola bor.
---

## A. Atamalar lug‘ati

| Atama | Inglizcha | Ma’nosi | Bob |
|---|---|---|---|
| ADR | Architecture Decision Record | Arxitektura qarori va uning sababi yozilgan qisqa hujjat | 8 |
| Auto-import | Auto-import | Nuxt komponent, composable va util’larni `import`siz ishlatish imkoniyati | 6 |
| Baseline | Baseline | Barcha asosiy brauzerlarda mavjud veb imkoniyat (web.dev belgilaydi) | 12 |
| BFF | Backend for Frontend | Frontend uchun maxsus server qatlami: sessiya, token, ma’lumotni moslash | 6, 8 |
| Bundler | Bundler | Modullarni brauzer uchun optimallashtirilgan fayllarga yig‘uvchi vosita (Rolldown) | 7 |
| Closure | Closure | Funksiya o‘zi yaratilgan muhitdagi o‘zgaruvchilarni “eslab qolishi” | 2 |
| Code splitting | Code splitting | Kodni bo‘laklarga ajratib, kerak bo‘lganda yuklash | 7 |
| Composable | Composable | `use` bilan boshlanadigan, holatli logikani qayta ishlatish funksiyasi | 4 |
| Computed | Computed property | Boshqa holatdan hisoblanadigan, keshlangan reaktiv qiymat | 4 |
| Core Web Vitals | Core Web Vitals | LCP (yuklanish), INP (javob tezligi), CLS (barqarorlik) | 1 |
| CORS | Cross-Origin Resource Sharing | Boshqa origin’dan so‘rovga server ruxsati; himoya vositasi emas | 1 |
| CSP | Content Security Policy | Sahifa qaysi manbalardan resurs yuklashi mumkinligini belgilovchi header | 9 |
| CSR | Client-Side Rendering | HTML brauzerda JS orqali yaratiladi | 6, 8 |
| CSRF | Cross-Site Request Forgery | Boshqa saytdan foydalanuvchi nomidan soxta so‘rov | 9 |
| Debounce / Throttle | Debounce / Throttle | Tez-tez hodisani kechiktirish / chastotasini cheklash | 2, 5 |
| DTO | Data Transfer Object | API qaytaradigan, faqat kerakli maydonlardan iborat obyekt | 8, 9 |
| E2E test | End-to-end test | Butun ilovani real brauzerda foydalanuvchi kabi tekshirish | 10 |
| ESM | ECMAScript Modules | `import`/`export` modul tizimi | 2, 7 |
| Event loop | Event loop | Call stack bo‘shaganda vazifalarni navbatdan bajaruvchi mexanizm | 2 |
| Flaky test | Flaky test | Kod o‘zgarmasa ham ba’zan o‘tib, ba’zan yiqiladigan test | 10 |
| FSD | Feature-Sliced Design | Qatlamlar, slice’lar va segmentlarga asoslangan tuzilma metodologiyasi | 8 |
| HMR | Hot Module Replacement | Sahifani yangilamasdan o‘zgargan modulni almashtirish | 7 |
| Hook | Hook (React) | `use` bilan boshlanadigan React funksiyasi; komponent yuqori darajasida chaqiriladi | 11 |
| HttpOnly | HttpOnly | JS o‘qiy olmaydigan cookie atributi | 1, 9 |
| Hydration | Hydration | Server HTML’ini brauzerda JS bilan “jonlantirish” | 6 |
| IDOR | Insecure Direct Object Reference | Boshqa foydalanuvchi resursiga ID orqali ruxsatsiz kirish | 8, 9 |
| Islands | Islands architecture | Statik sahifadagi alohida interaktiv qismlar | 6, 8 |
| ISR / SWR | Incremental Static Regeneration / Stale-While-Revalidate | Keshdan berib, fonda yangilash | 6, 8 |
| Layer | Nuxt Layer | `extends` bilan ulanadigan mini-Nuxt ilova (modulli monolit uchun) | 6, 8 |
| Lockfile | Lockfile | O‘rnatilgan aniq versiyalar ro‘yxati (`pnpm-lock.yaml`) | 7 |
| Microtask | Microtask | Promise callback’lari navbati; macrotask’dan oldin bajariladi | 2 |
| Middleware | Middleware | Route (sahifa) yoki server (har so‘rov) darajasidagi oraliq funksiya | 5, 6 |
| Mock | Mock | Testda haqiqiy bog‘liqlik o‘rnini bosuvchi soxta obyekt | 10 |
| Monorepo | Monorepo | Bir nechta ilova va paket bitta repo’da | 8 |
| MSW | Mock Service Worker | Tarmoq darajasida so‘rovlarni ushlab, soxta javob beruvchi kutubxona | 10 |
| Narrowing | Type narrowing | Shart orqali tipni aniqroq tipga toraytirish | 3 |
| Nitro | Nitro | Nuxt’ning server qatlami va deploy dvigateli | 6 |
| Nonce | Nonce | CSP’da har so‘rovda yangi, bir martalik tasodifiy qiymat | 9 |
| OIDC (trusted publishing) | OpenID Connect | CI’dan npm’ga uzoq muddatli token’siz publish qilish | 7, 9 |
| Optimistic update | Optimistic update | Server javobini kutmasdan UI’ni yangilash, xato bo‘lsa qaytarish | 8 |
| Payload | Nuxt payload | SSR’da yuklangan ma’lumot, HTML ichida brauzerga uzatiladi | 6, 9 |
| PKCE | Proof Key for Code Exchange | Brauzer ilovalari uchun xavfsiz OAuth oqimi | 9 |
| Prerender / SSG | Static Site Generation | HTML build vaqtida yaratiladi | 6, 8 |
| Promise | Promise | Kelajakdagi natija obyekti: pending → fulfilled/rejected | 2 |
| Props | Props | Ota komponentdan bolaga uzatiladigan ma’lumot | 4 |
| Provenance | Provenance | Paket qaysi repo va CI’dan build qilinganini tasdiqlovchi imzo | 7, 9 |
| Proxy | Proxy (JS) | Obyekt amallarini ushlovchi o‘rovchi; Vue reaktivligining asosi | 2, 4 |
| Prototype | Prototype | JS obyektlari meros oladigan zanjir | 2 |
| Reactivity | Reactivity | Holat o‘zgarganda unga bog‘liq qismlarning avtomatik yangilanishi | 4 |
| RSC | React Server Components | Serverda ishlaydigan, brauzerga JS yubormaydigan React komponentlari | 11 |
| SameSite | SameSite | Cookie boshqa saytdan so‘rovda yuborilishini cheklovchi atribut | 1, 9 |
| Sanitization | Sanitization | HTML’dan xavfli teg va atributlarni olib tashlash | 9 |
| SBOM | Software Bill of Materials | Ilovadagi barcha bog‘liqliklar ro‘yxati | 9 |
| Scoped style | Scoped CSS | Faqat shu komponentga ta’sir qiladigan uslublar | 7 |
| Semver | Semantic Versioning | `MAJOR.MINOR.PATCH` versiyalash qoidasi | 7 |
| Server Action | Server Action | React/Next.js’da formadan chaqiriladigan server funksiyasi | 11 |
| Slot | Slot | Ota komponent bolaga beradigan template qismi | 4 |
| SPA | Single Page Application | Sahifalar orasida to‘liq yuklanmasdan ishlaydigan ilova | 8 |
| SRI | Subresource Integrity | Tashqi skript hash’ini tekshiruvchi `integrity` atributi | 9 |
| SSR | Server-Side Rendering | HTML har so‘rovda serverda yaratiladi | 6 |
| SSRF | Server-Side Request Forgery | Serverni ichki manzillarga so‘rov yuborishga majburlash | 9 |
| Supply chain attack | Supply chain attack | Bog‘liqlik (npm paket, CI) orqali hujum | 7, 9 |
| Tree-shaking | Tree-shaking | Ishlatilmagan kodni build’dan olib tashlash | 7 |
| Trusted Types | Trusted Types | DOM sink’lariga faqat policy’dan o‘tgan qiymatni yozishga ruxsat | 9 |
| Type guard | Type guard | Tipni toraytiruvchi funksiya (`x is Task`) | 3 |
| Vapor Mode | Vapor Mode | Vue 3.6 dagi VNode’siz kompilyatsiya rejimi | 4, 12 |
| Virtual DOM | Virtual DOM | DOM’ning JS’dagi yengil nusxasi; farqlar real DOM’ga qo‘llanadi | 4 |
| XSS | Cross-Site Scripting | Begona skriptni sahifa kontekstida bajarish | 4, 9 |
| Zod | Zod | Runtime validatsiya va TypeScript tiplarini bitta sxemadan olish | 3 |

## B. Cheat sheet’lar

### JavaScript: eng ko‘p ishlatiladigan API’lar

| Vazifa | Kod |
|---|---|
| O‘zgartirish / filtr / yig‘ish | `arr.map(f)`, `arr.filter(f)`, `arr.reduce((acc, x) => …, init)` |
| Topish | `find`, `findIndex`, `findLast`, `some`, `every`, `includes` |
| Nusxa bilan o‘zgartirish (immutable) | `toSorted(cmp)`, `toReversed()`, `toSpliced(i, n)`, `with(i, v)` |
| Guruhlash | `Object.groupBy(tasks, t => t.status)`, `Map.groupBy` |
| Yassilash | `flat()`, `flatMap(f)` |
| Obyekt | `Object.entries/fromEntries/keys`, spread `{ ...a, b: 1 }`, `structuredClone(obj)` |
| Xavfsiz kirish | `a?.b?.c`, `x ?? 'default'`, `x ||= 1`, `x ??= []` |
| Async | `await Promise.all([...])`, `allSettled`, `any`, `race` |
| Bekor qilish | `const c = new AbortController(); fetch(url, { signal: c.signal }); c.abort()` |
| Timeout | `AbortSignal.timeout(5000)` |
| Sana | `new Intl.DateTimeFormat('uz', { dateStyle: 'medium' }).format(d)`; Temporal — yangi API |
| Son va pul | `new Intl.NumberFormat('uz-UZ', { style: 'currency', currency: 'UZS' })` |

### TypeScript

| Kerak | Yozilishi |
|---|---|
| Ixtiyoriy / majburiy maydonlar | `Partial<T>`, `Required<T>` |
| Maydonlarni tanlash / chiqarish | `Pick<T, 'id' \| 'title'>`, `Omit<T, 'id'>` |
| Lug‘at | `Record<TaskStatus, string>` |
| Funksiya tiplari | `ReturnType<typeof f>`, `Parameters<typeof f>`, `Awaited<P>` |
| `null` siz | `NonNullable<T>` |
| Literal tiplarni saqlash | `const STATUSES = ['todo', 'done'] as const` |
| Tipni tekshirib, toraytirmasdan | `const cfg = { … } satisfies Config` |
| Type guard | `function isTask(x: unknown): x is Task { … }` |
| Sxemadan tip | `type Task = z.infer<typeof TaskSchema>` |

### Vue

| Kerak | API |
|---|---|
| Holat | `ref()`, `reactive()`, `shallowRef()`, `readonly()` |
| Hisoblangan / kuzatish | `computed()`, `watch(src, cb, { immediate, deep, once })`, `watchEffect()` |
| Hayot sikli | `onMounted`, `onUpdated`, `onUnmounted`, `onBeforeUnmount` |
| Makroslar | `defineProps`, `defineEmits`, `defineModel`, `defineSlots`, `defineExpose`, `withDefaults` |
| Kontekst | `provide(key, val)`, `inject(key, fallback)`, `useTemplateRef('el')`, `useId()` |
| Yordamchilar | `toRef`, `toRefs`, `toValue`, `unref`, `nextTick`, `markRaw` |
| Direktivalar | `v-if/else-if/else`, `v-show`, `v-for` + `:key`, `v-model`, `v-bind` (`:`), `v-on` (`@`), `v-slot` (`#`), `v-html` (ehtiyot!), `v-once`, `v-memo` |
| Maxsus komponentlar | `<Teleport>`, `<KeepAlive>`, `<Suspense>`, `<Transition>`, `<component :is>` |

### Nuxt

| Kerak | API |
|---|---|
| Ma’lumot | `useFetch(url, { key, query, pick, transform, lazy, server })`, `useAsyncData(key, fn)`, `$fetch`, `useRequestFetch()` |
| Holat | `useState(key, init)`, Pinia (`@pinia/nuxt`) |
| Routing | `useRoute()`, `useRouter()`, `navigateTo()`, `definePageMeta({ middleware, layout })` |
| SEO | `useSeoMeta({ title, description, ogImage })`, `useHead()` |
| Konfiguratsiya | `useRuntimeConfig()`, `useAppConfig()` |
| Xatolar | `createError()`, `showError()`, `clearError()`, `<NuxtErrorBoundary>` |
| Cookie va sessiya | `useCookie()`, `useUserSession()` (nuxt-auth-utils), `useSession()` (4.6+) |
| Server | `defineEventHandler`, `readValidatedBody`, `getValidatedQuery`, `getRouterParam`, `setResponseStatus` |
| Papkalar | `app/pages`, `app/layouts`, `app/components`, `app/composables`, `app/middleware`, `app/plugins`, `server/api`, `server/middleware`, `shared/` |
| Buyruqlar | `nuxt dev`, `nuxt build`, `nuxt generate`, `nuxt preview`, `nuxt typecheck`, `nuxt upgrade --dedupe`, `nuxt info` |

### Vue Router va Pinia

| Kerak | Kod |
|---|---|
| Navigatsiya | `router.push({ name: 'task', params: { id } })`, `router.replace()`, `router.back()` |
| Query bilan holat | `router.replace({ query: { ...route.query, status: 'done' } })` |
| Global guard | `router.beforeEach((to) => { if (!auth && to.meta.auth) return { name: 'login' } })` |
| Setup store | `defineStore('tasks', () => { const items = ref([]); const done = computed(…); function add() {…}; return { items, done, add } })` |
| Store’dan reaktiv qism | `const { items } = storeToRefs(store)` |

### Test va sifat

| Kerak | Buyruq / API |
|---|---|
| Testlarni ishga tushirish | `vitest`, `vitest run`, `vitest run --coverage`, `vitest -p nuxt` |
| Mock | `vi.fn()`, `vi.spyOn(obj, 'm')`, `vi.mock('mod')`, `vi.useFakeTimers()`, `vi.advanceTimersByTime(ms)` |
| Komponent | `mount(C, { props })`, `await trigger('click')`, `emitted('x')`, `mountSuspended(C, { route })` |
| E2E | `npx playwright test`, `--ui`, `--debug`, `codegen <url>`, `show-trace trace.zip` |
| Lint va tip | `eslint .`, `nuxt typecheck` / `vue-tsc --noEmit` |

### Xavfsizlik

| Kerak | Qiymat |
|---|---|
| Sessiya cookie | `__Host-session=…; Path=/; Secure; HttpOnly; SameSite=Lax` |
| CSP asosi | `script-src 'nonce-…' 'strict-dynamic'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'` |
| Boshqa headerlar | `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` |
| Shaxsiy javoblar | `Cache-Control: private, no-store` |
| pnpm himoyasi | `minimumReleaseAge`, `allowBuilds`, `blockExoticSubdeps`, `trustPolicy: no-downgrade` |
| Tekshiruv | `pnpm audit --prod`, securityheaders.com, Mozilla Observatory |

### Paket menejer

| Vazifa | pnpm | npm |
|---|---|---|
| O‘rnatish (CI) | `pnpm install --frozen-lockfile` | `npm ci` |
| Qo‘shish | `pnpm add x` / `-D` | `npm i x` / `-D` |
| Eskirganlar | `pnpm outdated` | `npm outdated` |
| Nega o‘rnatilgan | `pnpm why x` | `npm explain x` |
| Bir martalik buyruq | `pnpm dlx x` | `npx x` |
| Workspace’dagi paket | `pnpm --filter web dev` | `npm run dev -w web` |

## C. Capstone: frontend qismi uchun tekshiruv ro‘yxati

| Talab | Bob | ✓ |
|---|---|---|
| Nuxt 4 loyihasi, pnpm, TypeScript `strict`, ESLint, typecheck CI’da | 3, 6, 7 | ☐ |
| Route bo‘yicha rendering: landing — prerender, `/app/**` — SSR yoki CSR; ADR yozilgan | 6, 8 | ☐ |
| Feature bo‘yicha tuzilma (yoki layer’lar), feature’lar orasida public API | 8 | ☐ |
| `shared/` da Zod sxemalar va tiplar; API javoblari validatsiya qilinadi | 3, 8 | ☐ |
| API qatlami: `$fetch` instance, repository, composable’lar; xatolar yagona formatda | 6, 8 | ☐ |
| Holat: server ma’lumoti — `useAsyncData`/Pinia Colada; global — Pinia; filtrlar — URL | 5 | ☐ |
| Kanban: optimistic update + 409 konflikt bilan ishlash | 8 | ☐ |
| Formalar: Zod sxema + `<UForm>` yoki o‘z composable, accessibility (label, xato xabarlari) | 5 | ☐ |
| Auth: BFF, `__Host-` HttpOnly cookie sessiya, har server handler’da ruxsat | 6, 9 | ☐ |
| Security headerlar va CSP (nonce), rate limit login’da, CSRF tekshiruvi | 9 | ☐ |
| Supply chain: lockfile, `minimumReleaseAge`, install skriptlar o‘chiq, Renovate | 7, 9 | ☐ |
| Testlar: util va composable unit, asosiy komponentlar, 5+ E2E oqim, XSS regressiya testi | 10 | ☐ |
| Performance: LCP < 2.5 s, INP < 200 ms, lazy komponentlar, rasm optimizatsiyasi | 1, 6 | ☐ |
| SEO va meta (ommaviy sahifalar), `robots.txt`, sitemap | 6 | ☐ |
| Docker’da build va deploy, xato monitoringi, CSP hisobotlari | 6, 9 | ☐ |

## D. Keyingi tomlar

Bu tom roadmapning frontend qismini qamrab oladi. Keyingi tomlar xuddi shu tuzilmada — har texnologiya uchun vazifasi, qachon ishlatilishi, arxitekturasi, muqobillari, xavfsizlik va mashqlar bilan:

| Tom | Mavzular |
|---|---|
| **2-tom — Backend** | Node.js runtime, Express (asoslar), NestJS (modullar, DI, guard’lar, pipe’lar), REST va GraphQL, autentifikatsiya, backend arxitekturalari, OWASP API Top 10 |
| **3-tom — Ma’lumotlar va infratuzilma** | PostgreSQL, Prisma/TypeORM/Drizzle, Redis, navbatlar, Docker va Docker Compose, CI/CD, monitoring |
| **4-tom — AI Engineering** | LLM API’lar, prompt engineering, RAG, embedding va vektor bazalar, agentlar va MCP, AI xavfsizligi (prompt injection) |
