---
num: 5
title: Vue ekotizimi: Router, Pinia, VueUse va formalar
short: Vue ekotizimi
en: Routing, state, utilities and forms
zone: teal
zonename: Vue
roadmap: 2-hafta
time: 12–14 soat
versions: Vue Router 5 · Pinia 4 · Pinia Colada 2 · VueUse 15
lead: Vue o‘zi faqat UI qatlami. Haqiqiy ilova uchun marshrutlash, umumiy holat, tayyor composables va formalar kerak. Bu bobda shu to‘rt qismning ishda ishlatiladigan har bir API’si alohida kartada to‘liq tushuntiriladi va har biri qachon kerak emasligi ko‘rsatiladi.
---

## Vue Router: sahifalar va navigatsiya

**Vazifasi:** URL’ni komponentga bog‘lash, sahifalar orasida qayta yuklanmasdan o‘tish va o‘tishlarni nazorat qilish (guard’lar). Nuxt’da router avtomatik sozlanadi (`pages/` papkasidan, 6-bob), lekin ichida aynan Vue Router ishlaydi — `useRoute`, `useRouter`, guard’lar bir xil.

::: api createRouter({ history, routes, scrollBehavior })
Router nusxasini yaratadi. `routes` — URL shablonlari va komponentlar ro‘yxati.

| Route maydoni | Ma’nosi |
|---|---|
| `path: '/projects/:projectId'` | `:projectId` — dinamik parametr |
| `name: 'board'` | nomli route — havolalarda yo‘l o‘rniga ishlatiladi |
| `component: () => import(…)` | lazy yuklash — har sahifa alohida chunk |
| `children: [...]` | ichki route’lar — ota komponentdagi `<RouterView />` ichida |
| `redirect` | boshqa route’ga yo‘naltirish |
| `meta: { requiresAuth: true }` | guard’lar uchun ixtiyoriy ma’lumot |
| `props: true` | parametrlarni komponentga props sifatida berish |
| `'/:pathMatch(.*)*'` | qolgan hamma yo‘llar — 404 sahifa |

```ts [router/index.ts]
import { createRouter, createWebHistory } from 'vue-router'

export const router = createRouter({
  history: createWebHistory(),                       // toza URL’lar: /projects/p1 (# siz)
  routes: [
    { path: '/', redirect: '/projects' },
    { path: '/login', name: 'login', component: () => import('@/pages/LoginPage.vue'), meta: { guestOnly: true } },
    {
      path: '/projects/:projectId',
      component: () => import('@/layouts/ProjectLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        { path: '', name: 'board', component: () => import('@/pages/BoardPage.vue') },            // /projects/p1
        { path: 'tasks/:taskId', name: 'task', component: () => import('@/pages/TaskPage.vue'), props: true },
      ],
    },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('@/pages/NotFound.vue') },
  ],
  scrollBehavior: (to, from, saved) => saved ?? (to.hash ? { el: to.hash } : { top: 0 }),
})
```

**Tipik xato:** `createWebHistory` bilan server har qanday yo‘l uchun `index.html` qaytarishi kerak (SPA fallback) — aks holda `/projects/p1` sahifasi yangilanganda 404. Nuxt buni o‘zi hal qiladi. Vue Router 5 da fayl asosidagi routing ham mavjud (`vue-router/vite` plagini).
:::

::: api <RouterLink :to="…"> · <RouterView />
`RouterLink` — sahifa qayta yuklanmasdan navigatsiya qiladigan havola (`<a>` render qiladi, Ctrl+bosish va “yangi tabda ochish” ishlaydi). `RouterView` — joriy route komponenti chiziladigan joy.

```vue
<RouterLink to="/projects">Loyihalar</RouterLink>
<RouterLink :to="{ name: 'task', params: { projectId, taskId: t.id } }">{{ t.title }}</RouterLink>
<RouterLink :to="{ name: 'board', params: { projectId }, query: { status: 'todo' } }">Ochiq</RouterLink>

<RouterView />                                            <!-- layout ichida -->
<RouterView v-slot="{ Component }">                       <!-- KeepAlive yoki Transition bilan -->
  <Transition name="fade" mode="out-in"><component :is="Component" /></Transition>
</RouterView>
```

Faol havola avtomatik `router-link-active` (va aniq moslikda `router-link-exact-active`) klassini oladi — menyuda joriy sahifani belgilash uchun.

**Tipik xato:** ichki sahifalar uchun oddiy `<a href>` — sahifa to‘liq qayta yuklanadi, holat yo‘qoladi. Nomli route’lar afzal: yo‘l o‘zgarsa havolalar buzilmaydi.
:::

::: api const route = useRoute() · route.params · route.query · route.name · route.meta
Joriy route haqidagi **reaktiv** ma’lumot.

| Xususiyat | Misol (`/projects/p1/tasks/t2?tab=comments`) |
|---|---|
| `route.path` | `'/projects/p1/tasks/t2'` |
| `route.params` | `{ projectId: 'p1', taskId: 't2' }` |
| `route.query` | `{ tab: 'comments' }` |
| `route.fullPath` | `'/projects/p1/tasks/t2?tab=comments'` |
| `route.name` | `'task'` |
| `route.meta` | route va ota route’lar `meta` sining birlashmasi |
| `route.hash` | `'#izoh-5'` |

```ts
const route = useRoute()
const taskId = computed(() => route.params.taskId as string)          // reaktiv
watch(() => route.params.taskId, id => loadTask(id as string), { immediate: true })
const tab = computed(() => (route.query.tab as string) ?? 'details')
```

**Tipik xato:** `const id = route.params.id` — bir martalik qiymat; `/tasks/1` → `/tasks/2` da komponent qayta yaratilmaydi va `id` eskirib qoladi. `computed` yoki `watch(() => route.params.id, …)`. `params` va `query` qiymatlari `string | string[]` — tekshirmasdan son deb ishlatmang.
:::

::: api const router = useRouter() · router.push(to) · router.replace(to) · router.back()
Dasturiy navigatsiya. `push` — tarixga yangi yozuv qo‘shadi, `replace` — joriy yozuvni almashtiradi (“orqaga” tugmasi uni o‘tkazib yuboradi). Ikkalasi Promise qaytaradi.

```ts
const router = useRouter()
await router.push({ name: 'task', params: { projectId, taskId } })
await router.push('/projects')
router.replace({ query: { ...route.query, page: 2 } })           // filtr/sahifa — tarixni to‘ldirmaslik uchun
router.replace({ query: { ...route.query, q: undefined } })      // undefined — parametrni olib tashlaydi
router.back()                                                    // brauzer “orqaga”
```

**Qachon:** forma saqlangandan keyin o‘tish, filtrlarni URL’ga yozish, login’dan keyin yo‘naltirish.

**Tipik xato:** `router.push(...)` dan keyin `route` darhol yangilangan deb o‘ylash — `await` qiling. Foydalanuvchi bergan `?next=` qiymatiga tekshirmasdan `push` — ochiq yo‘naltirish (pastdagi xavfsizlik qutisi).
:::

### Guard’lar: navigatsiya qanday tasdiqlanadi

::: fig Navigatsiya zanjiri: guard’lar ketma-ketligi va to‘xtatish nuqtalari
<!--dg:eco_router-->
:::

::: api router.beforeEach((to, from) => undefined | false | RouteLocation)
Har navigatsiyadan oldin ishlaydigan global guard. Qaytargan qiymati natijani belgilaydi: hech narsa (`undefined`/`true`) — davom etish; `false` — bekor qilish; route — boshqa joyga yo‘naltirish. `async` bo‘lishi mumkin.

```ts [router/guards.ts]
declare module 'vue-router' {
  interface RouteMeta { requiresAuth?: boolean; guestOnly?: boolean; roles?: ('owner' | 'admin' | 'member')[] }
}

router.beforeEach(async to => {
  const auth = useAuthStore()
  if (!auth.ready) await auth.fetchMe()                          // sahifa yangilanganda sessiyani tiklash
  if (to.meta.requiresAuth && !auth.user) return { name: 'login', query: { next: to.fullPath } }
  if (to.meta.guestOnly && auth.user) return { name: 'board', params: { projectId: auth.lastProjectId } }
  if (to.meta.roles && !to.meta.roles.includes(auth.user!.role)) return { name: 'not-found' }
})
```

**Qachon:** autentifikatsiya, rollar, til, sahifa sarlavhasi. `afterEach` — analytics va fokusni boshqarish (navigatsiyadan keyin fokusni sahifa sarlavhasiga o‘tkazish — accessibility).

**Tipik xato:** cheksiz yo‘naltirish — login sahifasining o‘zi ham `requiresAuth` talab qilsa. Maqsad route’ni tekshiring. Eski `next()` callback uslubini qaytish qiymati bilan aralashtirish.
:::

::: api onBeforeRouteLeave((to, from) => …) · onBeforeRouteUpdate((to) => …)
Komponent ichidagi guard’lar. `Leave` — sahifadan chiqib ketishdan oldin (`false` qaytarsa — qoladi). `Update` — xuddi shu komponent boshqa parametr bilan qayta ishlatilganda (`/tasks/1` → `/tasks/2`).

```ts
onBeforeRouteLeave(() => {
  if (form.dirty && !window.confirm('Saqlanmagan o‘zgarishlar yo‘qoladi. Chiqasizmi?')) return false
})
onBeforeRouteUpdate(to => loadTask(to.params.taskId as string))
```

**Qachon:** saqlanmagan forma ogohlantirishi; bir komponentda parametr o‘zgarishiga javob berish (yoki `watch(() => route.params…)`).
:::

| Guard | Qayerda | Qachon ishlatiladi |
|---|---|---|
| `beforeEach` | global | Auth, rollar, til, sahifa sarlavhasi |
| `beforeEnter` | route konfiguratsiyasi | Faqat shu route uchun tekshiruv |
| `onBeforeRouteUpdate` | komponent | `/tasks/1` → `/tasks/2`: komponent qayta yaratilmaydi |
| `onBeforeRouteLeave` | komponent | Saqlanmagan forma |
| `beforeResolve` | global | Hamma guard’lar o‘tgach, oxirgi tekshiruv |
| `afterEach` | global | Analytics, fokus boshqaruvi (accessibility) |

::: sec Route guard — UX, xavfsizlik emas
Brauzerdagi har qanday tekshiruvni foydalanuvchi chetlab o‘tishi mumkin (DevTools, to‘g‘ridan-to‘g‘ri API so‘rovi). Guard faqat keraksiz sahifani ko‘rsatmaslik uchun. Ma’lumotni himoya qilish — **API’dagi avtorizatsiya**. Shuningdek `?next=` parametri bilan yo‘naltirishda faqat ichki yo‘llarga ruxsat bering (ochiq yo‘naltirish, 9-bob).
:::

::: rare
Nomli view’lar (`<RouterView name="sidebar">`), alias’lar, `router.addRoute` (dinamik route’lar), navigation failure tekshiruvi (`isNavigationFailure`), `createWebHashHistory` (`#/` li URL — faqat server sozlab bo‘lmaganda), eksperimental data loader’lar (`vue-router/experimental`). [Vue Router documentation](https://router.vuejs.org/)
:::

::: new Vue Router 5 — 2026-yil yanvar
`unplugin-vue-router` yadroga qo‘shildi: **file-based routing** (`vue-router/vite` plagini), avtomatik yaratiladigan **typed routes** va eksperimental data loader’lar (`vue-router/experimental`). Fayl asosidagi routing ishlatmaydigan v4 loyihalari uchun buzuvchi o‘zgarish yo‘q. Keyingi major (v6) faqat ESM bo‘ladi.
:::

## Pinia: umumiy holat

**Vazifasi:** bir nechta komponent yoki sahifa ishlatadigan holatni (joriy foydalanuvchi, tanlangan loyiha, UI sozlamalari) bitta joyda saqlash, DevTools’da kuzatish va SSR bilan to‘g‘ri ishlash.

::: api defineStore('id', () => { …; return { … } })
Store e’lon qiladi va uni ishlatish uchun `useXStore()` funksiyasini qaytaradi. **Setup store** ichida: `ref` — state, `computed` — getter, funksiya — action. Qaytarilgan hamma narsa store’da ko‘rinadi.

```ts [stores/board.ts]
import { defineStore, acceptHMRUpdate } from 'pinia'

export const useBoardStore = defineStore('board', () => {
  // state
  const tasks = ref<Task[]>([])
  const selectedId = ref<string | null>(null)
  const pending = ref(false)

  // getters
  const byStatus = computed(() => Object.groupBy(tasks.value, t => t.status))
  const selected = computed(() => tasks.value.find(t => t.id === selectedId.value) ?? null)

  // actions
  async function load(projectId: string) {
    pending.value = true
    try { tasks.value = (await api.listTasks(projectId)).data }
    finally { pending.value = false }
  }

  async function move(id: string, status: TaskStatus) {
    const i = tasks.value.findIndex(t => t.id === id)
    if (i < 0) return
    const prev = tasks.value[i]!
    tasks.value = tasks.value.with(i, { ...prev, status })              // optimistic update
    try {
      const saved = await api.updateTask(id, { status, version: prev.version })
      tasks.value = tasks.value.with(i, saved)
    } catch (e) {
      tasks.value = tasks.value.with(i, prev)                           // xato bo‘lsa — orqaga qaytarish
      throw e
    }
  }

  function $reset() { tasks.value = []; selectedId.value = null }      // setup store’da $reset qo‘lda yoziladi
  return { tasks, selectedId, pending, byStatus, selected, load, move, $reset }
})

if (import.meta.hot) import.meta.hot.accept(acceptHMRUpdate(useBoardStore, import.meta.hot))
```

| | Setup store | Option store |
|---|---|---|
| Sintaksis | `defineStore('id', () => {...})` | `defineStore('id', { state, getters, actions })` |
| Composables ishlatish | ✓ to‘liq (`useRoute`, VueUse, watch) | cheklangan |
| `$reset()` | qo‘lda yoziladi | avtomatik |
| Kimga mos | Composition API’ga o‘rganganlar — **tavsiya** | Options API’dan o‘tayotganlar |

**Tipik xato:** state’ni qaytarishni unutish — u store’da bo‘lmaydi, DevTools va SSR ko‘rmaydi. Store ichida boshqa store’ni modul darajasida chaqirish — faqat action yoki getter ichida `useOtherStore()`.
:::

::: api storeToRefs(store)
Store’dan state va getter’larni **reaktivlikni yo‘qotmasdan** destructure qilish. Action’lar oddiy destructure qilinadi.

```ts
const board = useBoardStore()
const { tasks, byStatus, pending } = storeToRefs(board)   // ref’lar — template va watch’da ishlaydi
const { load, move } = board                               // funksiyalar — oddiy

board.pending                                              // destructure qilmasdan ham bo‘ladi
```

**Tipik xato:** `const { pending } = useBoardStore()` — store `reactive` obyekt, undan olingan qiymat oddiy nusxa va hech qachon yangilanmaydi (4-bobdagi `reactive` destructure qoidasi).
:::

::: api store.$patch({ … }) · store.$subscribe((mutation, state) => …)
`$patch` — bir nechta state maydonini bitta o‘zgarish sifatida yangilaydi (DevTools’da bitta yozuv). `$subscribe` — state o‘zgarishlarini kuzatadi (masalan, saqlash uchun); komponent yo‘q qilinganda o‘zi o‘chadi.

```ts
settings.$patch({ theme: 'dark', pageSize: 50 })
board.$patch(state => { state.tasks.push(newTask); state.selectedId = newTask.id })

settings.$subscribe((_, state) => {
  localStorage.setItem('settings', JSON.stringify(state))
}, { detached: true })                                       // komponentdan keyin ham ishlasin
```

**Qachon:** `$patch` — bog‘liq maydonlarni birga yangilash. `$subscribe` — sozlamalarni saqlash, sinxronizatsiya (yoki `pinia-plugin-persistedstate`).
:::

::: warn Pinia — hamma narsa uchun emas
Serverdan kelgan ma’lumotni (vazifalar ro‘yxati) Pinia’da qo‘lda boshqarish — kesh, qayta yuklash, eskirish, so‘rovlarni takrorlamaslik kabi muammolarni o‘zingiz hal qilishingizni anglatadi. Buning uchun maxsus qatlamlar bor: Nuxt’da `useFetch`/`useAsyncData`, Vue’da **Pinia Colada** yoki **TanStack Query**. Pinia’da **mijoz holati** qolsin: kim kirgan, tanlangan loyiha, UI sozlamalari, ko‘p bosqichli forma.
:::

### Holat qayerda yashashi kerak

::: fig Beshta holat turi va ularning to‘g‘ri joyi
<!--dg:eco_state-->
:::

| Holat turi | Misol | Joyi |
|---|---|---|
| **Server holati** | vazifalar, izohlar, foydalanuvchilar ro‘yxati | `useFetch` (Nuxt), Pinia Colada / TanStack Query |
| **Global mijoz holati** | joriy foydalanuvchi, tanlangan tashkilot, mavzu | Pinia |
| **URL holati** | filtr, sahifa, saralash, ochiq tab | `route.query` — ulashish va orqaga tugmasi ishlaydi |
| **Lokal UI holati** | modal ochiqmi, hover, dropdown | komponent ichidagi `ref` |
| **Forma holati** | qoralama, xatolar, “o‘zgargan” belgisi | komponent yoki forma composable’i |

::: tip URL — eng kam baholangan holat ombori
Filtrlar va pagination’ni `route.query` da saqlash uchta muammoni birdaniga hal qiladi: sahifa yangilanganda holat saqlanadi, havolani hamkasbga yuborish mumkin, brauzerning “orqaga” tugmasi kutilgandek ishlaydi.
:::

### Server holati uchun: Pinia Colada

::: api useQuery({ key, query, staleTime, enabled }) ¦ Pinia Colada 2
Server ma’lumotini yuklaydi, **kalit** bo‘yicha keshlaydi, bir xil kalitli so‘rovlarni birlashtiradi va eskirganda fonda yangilaydi.

**Qaytaradi:** `data`, `error`, `status` (`'pending' | 'success' | 'error'`), `isPending`, `isLoading` (so‘rov ketmoqda), `refresh()`, `refetch()`.

```ts
import { useQuery } from '@pinia/colada'

const { data: tasks, isPending, error, refresh } = useQuery({
  key: () => ['tasks', projectId.value, filters.status],   // kalit o‘zgarsa — yangi so‘rov va alohida kesh
  query: () => api.listTasks(projectId.value, { status: filters.status }),
  staleTime: 30_000,                                         // 30 s ichida qayta so‘ralmaydi
  enabled: () => !!projectId.value,                          // shart bajarilmaguncha so‘rov yo‘q
})
```

**Qachon:** Nuxt’siz Vue SPA’da server ma’lumoti (Nuxt’da `useFetch`/`useAsyncData` shu vazifani bajaradi — 6-bob).

**Tipik xato:** kalitga so‘rovga ta’sir qiladigan parametrni qo‘shmaslik — filtr o‘zgarsa ham eski kesh ko‘rsatiladi.
:::

::: api useMutation({ mutation, onSettled }) · queryCache.invalidateQueries({ key })
Ma’lumotni o‘zgartiradigan so‘rov (POST/PATCH/DELETE) va undan keyin tegishli keshni “eskirgan” deb belgilash — keyingi o‘qishda yangilanadi.

```ts
import { useMutation, useQueryCache } from '@pinia/colada'

const queryCache = useQueryCache()
const { mutate: createTask, mutateAsync, isLoading } = useMutation({
  mutation: (input: CreateTaskInput) => api.createTask(projectId.value, input),
  onSettled: () => queryCache.invalidateQueries({ key: ['tasks', projectId.value] }),   // muvaffaqiyat yoki xato
})
createTask({ title: 'Yangi', priority: 2 })
```

**Tipik xato:** mutatsiyadan keyin keshni yangilamaslik — ro‘yxatda yangi vazifa ko‘rinmaydi.
:::

| | Pinia (qo‘lda) | Pinia Colada | TanStack Query (Vue) | Nuxt `useFetch` |
|---|---|---|---|---|
| Kesh va kalitlar | o‘zingiz | ✓ | ✓ | ✓ (key bo‘yicha) |
| Takroriy so‘rovlarni birlashtirish | o‘zingiz | ✓ | ✓ | ✓ (dedupe) |
| Fonda yangilash, eskirish | o‘zingiz | ✓ | ✓ | `refresh`, `getCachedData` |
| Mutatsiya va invalidatsiya | o‘zingiz | ✓ | ✓ | `refreshNuxtData` |
| SSR | qo‘lda | ✓ | ✓ | ✓ tug‘ma |
| Qachon | kichik ilova | Pinia ishlatayotgan Vue SPA | ko‘p framework’li jamoa | Nuxt loyihasi |

::: rare
Option store sintaksisi, `$onAction` (action’lar atrofida log/analytics), Pinia plaginlari va `pinia-plugin-persistedstate`, `$dispose`, store’ni komponentdan tashqarida ishlatish (`useStore(pinia)`), Pinia Colada’ning `useInfiniteQuery` va optimistic update yordamchilari. [Pinia](https://pinia.vuejs.org/) · [Pinia Colada](https://pinia-colada.esm.dev/)
:::

## VueUse: tayyor composables

**Vazifasi:** brauzer API’lari, hodisalar, taymerlar va tez-tez kerak bo‘ladigan patternlar uchun 200 dan ortiq tayyor composable. Ular tozalashni o‘zi qiladi (komponent yo‘q qilinganda listener va taymerlar o‘chadi) va SSR’ga mos. Ko‘p hollarda o‘zingiz yozmoqchi bo‘lgan composable allaqachon shu yerda bor. Nuxt’da `@vueuse/nuxt` moduli bilan auto-import qilinadi.

::: api useStorage(kalit, default) · useLocalStorage · useSessionStorage
`localStorage` (yoki `sessionStorage`) bilan sinxron ref. Qiymatni o‘zgartirsangiz — saqlanadi; boshqa tabda o‘zgarsa — bu yerda ham yangilanadi. Obyektlarni o‘zi JSON’ga aylantiradi.

```ts
const columns = useStorage('board:columns', { todo: 280, in_progress: 280, done: 280 })
columns.value.todo = 320                     // avtomatik saqlanadi
const theme = useLocalStorage<'light' | 'dark'>('theme', 'light')
const draft = useSessionStorage('task:draft', { title: '', description: '' })   // tab yopilguncha
```

**Qachon:** UI sozlamalari, forma qoralamalari.

**Tipik xato:** token yoki shaxsiy ma’lumotni saqlash — `localStorage` sahifadagi har qanday skript uchun ochiq. SSR’da serverda `localStorage` yo‘q: server default qiymatni, brauzer saqlangan qiymatni ko‘rsatadi — hydration farqi; bunday UI’ni `<ClientOnly>` ichiga oling.
:::

::: api refDebounced(ref, ms) · watchDebounced(src, cb, { debounce }) · useDebounceFn(fn, ms)
Debounce (oxirgi o‘zgarishdan `ms` o‘tgach bir marta) uch xil shaklda: kechikkan **qiymat**, kechikkan **watch**, kechikkan **funksiya**. `useThrottleFn` — muntazam, lekin cheklangan chastota.

```ts
const q = ref('')
const debouncedQ = refDebounced(q, 300)           // useQuery kalitida ishlatish uchun qulay

watchDebounced(q, value => {
  router.replace({ query: { ...route.query, q: value || undefined } })
}, { debounce: 300, maxWait: 1000 })              // maxWait: uzluksiz yozilsa ham 1 s da bir marta

const autosave = useDebounceFn(() => saveDraft(form), 800)
const onScroll = useThrottleFn(() => updateShadow(), 100)
```

**Qachon:** qidiruv maydoni, avtomatik saqlash (debounce); scroll, resize, drag (throttle).
:::

::: api useEventListener(target, hodisa, handler, opsiyalar)
Listener qo‘shadi va komponent yo‘q qilinganda **o‘zi olib tashlaydi**. `target` ref bo‘lsa — element o‘zgarganda listener ko‘chadi.

```ts
useEventListener(window, 'keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); openSearch() }
})
useEventListener(document, 'visibilitychange', () => { if (!document.hidden) refresh() })
useEventListener(window, 'beforeunload', e => { if (form.dirty) e.preventDefault() })
```

**Qachon:** `window`/`document` hodisalari — `onMounted` + `onUnmounted` juftligi o‘rniga.
:::

::: api onClickOutside(elRef, handler, { ignore })
Element **tashqarisiga** bosilganda handler’ni chaqiradi.

```ts
const menu = useTemplateRef<HTMLElement>('menu')
const trigger = useTemplateRef<HTMLElement>('trigger')
onClickOutside(menu, () => { open.value = false }, { ignore: [trigger] })   // ochish tugmasini e’tiborsiz qoldirish
```

**Qachon:** dropdown, popover, kontekst menyu. Esc bilan yopishni ham qo‘shing (accessibility).
:::

::: api useIntersectionObserver(el, ([entry]) => …, opsiyalar) · useElementVisibility(el)
Element ko‘rinish maydoniga kirganini kuzatadi; tozalashni o‘zi qiladi. `useElementVisibility` — oddiy `Ref<boolean>`.

```ts
const sentinel = useTemplateRef<HTMLElement>('sentinel')
useIntersectionObserver(sentinel, ([entry]) => {
  if (entry?.isIntersecting && hasMore.value && !loading.value) loadMore()
}, { rootMargin: '200px' })

const chartEl = useTemplateRef<HTMLElement>('chart')
const chartVisible = useElementVisibility(chartEl)     // ko‘ringanda grafikni yaratish
```

**Qachon:** cheksiz scroll, lazy yuklash, ko‘ringanda animatsiya.
:::

::: api useBreakpoints(breakpointsTailwind) · useMediaQuery('(…)')
Ekran o‘lchamiga bog‘liq reaktiv qiymatlar — JavaScript logikasi uchun (faqat ko‘rinish o‘zgarsa CSS media query yetarli).

```ts
import { breakpointsTailwind, useBreakpoints, useMediaQuery } from '@vueuse/core'
const bp = useBreakpoints(breakpointsTailwind)
const isMobile = bp.smaller('md')                     // < 768px
const prefersDark = useMediaQuery('(prefers-color-scheme: dark)')
const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
```

**Qachon:** mobil’da boshqa komponent (drawer o‘rniga sidebar), drag-and-drop’ni mobil’da o‘chirish.

**Tipik xato:** SSR’da server ekran o‘lchamini bilmaydi — serverda va brauzerda turli markup chiqadi. Faqat ko‘rinishga ta’sir qilsa — CSS ishlating.
:::

::: api useClipboard({ copiedDuring }) · useIntervalFn(fn, ms) · useTimeAgo(sana)
Uchta kichik, tez-tez kerak bo‘ladigan composable. `useClipboard` — nusxalash va `copied` holati. `useIntervalFn` — `pause()`/`resume()` bilan boshqariladigan interval. `useTimeAgo` — “5 daqiqa oldin” kabi avtomatik yangilanadigan matn.

```ts
const { copy, copied } = useClipboard({ copiedDuring: 1500 })
await copy(`${location.origin}/tasks/${task.id}`)     // copied 1,5 s davomida true

const { pause, resume, isActive } = useIntervalFn(refreshNotifications, 30_000)
const visibility = useDocumentVisibility()
watch(visibility, v => (v === 'visible' ? resume() : pause()))   // fon tabida polling to‘xtaydi

const ago = useTimeAgo(() => comment.createdAt)        // UI tili uchun messages opsiyasi bilan moslanadi
```
:::

| Boshqa foydali composables | Nima qiladi |
|---|---|
| `useElementSize` / `useResizeObserver` | Element o‘lchami (moslashuvchan grafik) |
| `useDark` / `useColorMode` | Qorong‘i rejim (Nuxt’da `@nuxtjs/color-mode`) |
| `useVirtualList` | Minglab qatorli ro‘yxat |
| `useOnline` / `useDocumentVisibility` | Tarmoq va tab holati |
| `whenever` / `until` | Shart bajarilganda ishlash / shartni kutish |
| `useFocusTrap` (`@vueuse/integrations`) | Modal ichida fokusni ushlab turish |

::: rare
VueUse’ning sensor, animatsiya, Firebase, RxJS va elektron integratsiyalari, `createGlobalState`, `createSharedComposable` (umumiy holat uchun Pinia aniqroq). [VueUse functions](https://vueuse.org/functions.html)
:::

## Formalar va validatsiya

Forma — frontend’dagi eng ko‘p xato chiqadigan joy. Yaxshi forma: boshlang‘ich qiymatlar, mijoz validatsiyasi (tez javob), server validatsiyasi (haqiqiy tekshiruv), yuborish holati, xatolarni maydonlarga bog‘lash va “saqlanmagan o‘zgarishlar” ogohlantirishi. Uchta keng tarqalgan yo‘l bor.

### 1. O‘z composable’ingiz + Zod

Kam va oddiy formalar uchun kutubxonasiz yechim — hamma narsa ko‘rinib turadi:

```ts [composables/useTaskForm.ts]
import { CreateTaskSchema } from '#shared/schemas/task'
import { z } from 'zod'

type Input = z.input<typeof CreateTaskSchema>

export function useTaskForm(initial: Input, submit: (data: z.output<typeof CreateTaskSchema>) => Promise<void>) {
  const values = reactive<Input>(structuredClone(initial))
  const errors = ref<Partial<Record<keyof Input, string>>>({})
  const saving = ref(false)
  const dirty = computed(() => JSON.stringify(values) !== JSON.stringify(initial))

  async function onSubmit() {
    const parsed = CreateTaskSchema.safeParse(values)
    if (!parsed.success) {
      errors.value = Object.fromEntries(parsed.error.issues.map(i => [i.path[0], i.message]))
      return
    }
    errors.value = {}
    saving.value = true
    try { await submit(parsed.data) }
    catch (e: any) {
      if (e?.statusCode === 422 && e.data?.errors) errors.value = e.data.errors   // server xatolari maydonlarga
      else throw e
    } finally { saving.value = false }
  }
  return { values, errors, saving, dirty, onSubmit }
}
```

### 2. Nuxt UI `<UForm>`

::: api <UForm :schema :state @submit> · <UFormField name label> ¦ Nuxt UI 4
Nuxt UI’ning forma komponenti: istalgan **Standard Schema** (Zod 4, Valibot) bilan validatsiya qiladi, xatolarni `name` bo‘yicha tegishli `UFormField` ostida ko‘rsatadi va faqat to‘g‘ri ma’lumot bilan `@submit` ni chaqiradi.

```vue
<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import type { z } from 'zod'
import { CreateTaskSchema } from '#shared/schemas/task'
type Schema = z.output<typeof CreateTaskSchema>

const state = reactive({ title: '', description: '', priority: 2 as 1 | 2 | 3, dueDate: null as string | null })

async function onSubmit(event: FormSubmitEvent<Schema>) {
  await $fetch('/api/tasks', { method: 'POST', body: event.data })   // event.data — tekshirilgan
}
</script>

<template>
  <UForm :schema="CreateTaskSchema" :state="state" class="space-y-4" @submit="onSubmit">
    <UFormField label="Sarlavha" name="title" required>
      <UInput v-model="state.title" />
    </UFormField>
    <UFormField label="Muhimlik" name="priority">
      <USelect v-model="state.priority" :items="[{ label: 'Yuqori', value: 1 }, { label: 'O‘rta', value: 2 }, { label: 'Past', value: 3 }]" />
    </UFormField>
    <UButton type="submit" loading-auto>Saqlash</UButton>
  </UForm>
</template>
```

**Qachon:** Nuxt UI ishlatayotgan loyiha — eng kam kod bilan to‘liq forma (accessibility, xato xabarlari, yuborish holati).

**Tipik xato:** `name` atributini `UFormField` ga bermaslik — xato maydon ostida chiqmaydi. Server xatolarini ko‘rsatish uchun forma ref’ining `setErrors([...])` metodi.
:::

### 3. VeeValidate

::: api useForm({ validationSchema, initialValues }) · defineField(nom) · handleSubmit(fn) ¦ VeeValidate 4.15
Ko‘p va murakkab formalar uchun composable kutubxona: maydon holati (`touched`, `dirty`), validatsiya vaqti, massiv maydonlar, ko‘p bosqichli formalar.

```ts
import { useForm } from 'vee-validate'

const { defineField, handleSubmit, errors, isSubmitting, meta, setErrors, resetForm } = useForm({
  validationSchema: taskFormSchema,          // pastdagi eslatmaga qarang
  initialValues: { title: '', priority: 2 },
})
const [title, titleAttrs] = defineField('title')         // v-model + blur/change hodisalari
const [priority] = defineField('priority')

const onSubmit = handleSubmit(async values => {          // faqat validatsiyadan o‘tsa chaqiriladi
  try { await api.createTask(values); resetForm() }
  catch (e: any) { if (e?.statusCode === 422) setErrors(e.data.errors) else throw e }
})
```

```vue
<form @submit="onSubmit">
  <input v-model="title" v-bind="titleAttrs">
  <p v-if="errors.title" class="err">{{ errors.title }}</p>
  <button :disabled="isSubmitting || !meta.dirty">Saqlash</button>
</form>
```

**Zod versiyasi haqida:** rasmiy `@vee-validate/zod` adapteri (`toTypedSchema`) 4.15.1 da Zod 3 (`^3.24`) ni talab qiladi. Zod 4 bilan to‘g‘ridan-to‘g‘ri Standard Schema qo‘llab-quvvatlash VeeValidate 5 da (2026-dekabr holatida — beta). Zod 4 loyihasida hozircha: o‘z composable’ingiz yoki `<UForm>`, yoki VeeValidate’ning funksiya ko‘rinishidagi validatorlari.

**Qachon:** ko‘p bosqichli formalar, dinamik maydonlar ro‘yxati (`useFieldArray`), har maydon uchun “touched” mantiqi muhim bo‘lgan katta formalar.
:::

| Kutubxona | Yondashuv | Qachon tanlanadi |
|---|---|---|
| O‘z composable + Zod | Minimal, to‘liq nazorat | 3–10 maydonli formalar, kam forma |
| **Nuxt UI `<UForm>`** | UI kutubxona bilan integratsiya, Standard Schema | Nuxt UI ishlatayotgan loyiha |
| **VeeValidate** | Composable’lar (`useForm`, `defineField`) | Ko‘p va murakkab formalar |
| **FormKit** | Sxema asosida forma generatsiyasi, tayyor inputlar | Admin panel, ko‘p CRUD formalar |
| **TanStack Form** | Framework’dan mustaqil, kuchli tiplash | Ko‘p framework’li jamoa |

::: rule Qoida
Mijoz validatsiyasi — **qulaylik**, server validatsiyasi — **haqiqat**. Bir xil Zod sxemasini frontend va backend’da (`shared/` papkasi) ishlatish ikkalasini sinxron saqlaydi.
:::

## UI kutubxonalari va i18n

| Kutubxona | Xarakteri | Kuchli tomoni | E’tibor beradigan joyi |
|---|---|---|---|
| **Nuxt UI** (v4) | Tailwind v4 + Reka UI, Nuxt va Vue uchun | Bepul to‘liq to‘plam, formalar, jadval, dark mode | Tailwind’ga bog‘liq |
| **PrimeVue** | Katta to‘plam, mavzular, “unstyled” rejim | Murakkab jadval va enterprise komponentlar | Bundle hajmi, dizaynni moslash |
| **Vuetify** | Material Design | Tayyor, izchil ko‘rinish | Material uslubidan chiqish qiyin |
| **Element Plus / Naive UI** | Admin panellar uchun | Tez CRUD interfeys | Brend dizayni bilan moslash |
| **shadcn-vue** | Kodni loyihaga nusxalash (Reka UI asosida) | To‘liq nazorat, kutubxona qulfi yo‘q | Yangilanishlarni o‘zingiz kuzatasiz |
| **Reka UI** | Headless (uslubsiz) primitivlar | Accessibility, o‘z dizayn tizimingiz uchun | Hamma uslubni o‘zingiz yozasiz |

::: api const { t, locale } = useI18n() · t(kalit, parametrlar, son) ¦ vue-i18n / @nuxtjs/i18n
Ko‘p tilli ilovada matnlarni kod o‘rniga **kalit** bo‘yicha lokal fayllardan olish. `t` — tarjima funksiyasi (parametrlar va ko‘plik shakllari bilan), `locale` — joriy til (o‘zgartirsa, butun UI yangilanadi).

```json [i18n/locales/uz.json]
{
  "tasks": {
    "title": "Vazifalar",
    "count": "Vazifa yo‘q | {n} ta vazifa | {n} ta vazifa",
    "assigned": "{name} ga biriktirildi"
  }
}
```

```ts
const { t, locale } = useI18n()
t('tasks.title')                                   // 'Vazifalar'
t('tasks.count', tasks.value.length)               // ko‘plik shakli: son bo‘yicha tanlanadi
t('tasks.assigned', { name: user.name })           // parametr
locale.value = 'ru'
```

**Qachon:** O‘zbekiston bozoridagi ko‘p loyihalar (o‘zbek lotin, rus, ingliz). Boshidan i18n kalitlari bilan yozing — keyinroq matnlarni koddan ajratib olish bir necha barobar qimmat. Sana va sonlar — `Intl` (2-bob) yoki `$d`/`$n`.

**Tipik xato:** tarjima matniga HTML qo‘yib `v-html` bilan chiqarish — XSS yo‘li. Matnni bo‘laklarga bo‘ling yoki `<i18n-t>` komponenti va slot’lardan foydalaning.
:::

## Tipik xatolar

| Xato | Oqibati | Tuzatish |
|---|---|---|
| `const { user } = useAuthStore()` | Reaktivlik yo‘qoladi | `storeToRefs` |
| Hamma ma’lumot Pinia’da | Qo‘lda kesh, eskirgan ma’lumot, ortiqcha kod | Server holati — `useFetch` yoki query kutubxonasi |
| Filtrlar faqat `ref` da | Yangilanganda yo‘qoladi, havola bilan ulashib bo‘lmaydi | `route.query` |
| `const id = route.params.id` | Parametr o‘zgarsa eskiradi | `computed` yoki `watch(() => route.params.id)` |
| `router.push` dan keyin `route` darhol yangilangan deb o‘ylash | Eski qiymat | `await router.push(...)` |
| Guard ichida cheksiz yo‘naltirish | “Infinite redirect” xatosi | Maqsad route’ni tekshirish (`to.name !== 'login'`) |
| Store’da tokenni `localStorage` ga persist qilish | XSS’da o‘g‘irlanadi | `HttpOnly` cookie |
| Forma xatolarini faqat mijozda tekshirish | Server noto‘g‘ri ma’lumot qabul qiladi | Bir xil sxema serverda ham |

## Yangi relizlar

::: new Pinia 4 — 2026-yil iyul
Faqat ESM; `@vue/devtools-api` endi Pinia bilan yonma-yon o‘rnatilishi kerak; xato va ogohlantirishlar qayta ishlangan. API darajasida buzuvchi o‘zgarishlar deyarli yo‘q.
:::

| Paket | Joriy barqaror | Asosiy yangilik |
|---|---|---|
| Vue Router | 5.6 | File-based routing va typed routes yadroda (5.0 — 2026-yanvar) |
| Pinia | 4.1 | ESM-only, yangi xato tizimi |
| Pinia Colada | 2.0 | Server holati uchun Pinia’ga asoslangan qatlam |
| VueUse | 15.1 | 15.0 — 2026-yil sentyabr |
| Nuxt UI | 4.13 | Tailwind v4 va Reka UI asosida |
| VeeValidate | 4.15 (5.0 — beta) | v5: Standard Schema’ni to‘g‘ridan-to‘g‘ri qo‘llab-quvvatlash |

## Mashqlar

:::: ex oson | Guard yozing
`requiresAuth` meta bilan belgilangan sahifalarga kirmagan foydalanuvchi kirsa, `/login?next=<asl yo‘l>` ga yo‘naltiring. Kirgan foydalanuvchi `/login` ga kirsa — bosh sahifaga.
::: ans
```ts
router.beforeEach(to => {
  const auth = useAuthStore()
  if (to.meta.requiresAuth && !auth.user) return { name: 'login', query: { next: to.fullPath } }
  if (to.name === 'login' && auth.user) return { path: '/' }
})
```
:::
::::

:::: ex o‘rta | Ochiq yo‘naltirishni yoping
Login’dan keyin `router.push(route.query.next as string)` qilinmoqda. Hujumchi qanday havola yuboradi va qanday tuzatasiz?
::: ans
`/login?next=https://evil.uz` yoki `?next=//evil.uz` — login’dan keyin foydalanuvchi soxta saytga o‘tadi (fishing). Tuzatish:
```ts
const next = typeof route.query.next === 'string' && route.query.next.startsWith('/') && !route.query.next.startsWith('//')
  ? route.query.next : '/'
await router.push(next)
```
:::
::::

:::: ex oson | `storeToRefs`
Nega quyidagi kodda `pending` hech qachon yangilanmaydi? Tuzating.
```ts
const { pending, load } = useBoardStore()
```
::: ans
Store — `reactive` obyekt; undan destructure qilingan `pending` oddiy boolean nusxa. Tuzatish: `const board = useBoardStore(); const { pending } = storeToRefs(board); const { load } = board`.
:::
::::

:::: ex o‘rta | Holat joyini tanlang
Har biri qayerda saqlanishi kerak: (a) joriy foydalanuvchi profili; (b) vazifalar ro‘yxati; (c) “faqat menga biriktirilganlar” filtri; (d) yon panel yig‘ilganmi; (e) yangi vazifa formasining qoralamasi; (f) dropdown ochiqmi.
::: ans
(a) Pinia (global mijoz holati, serverdan bir marta olinadi). (b) server holati — `useFetch` / Pinia Colada. (c) `route.query` — ulashsa bo‘ladi. (d) Pinia + `useStorage` (foydalanuvchi sozlamasi). (e) forma composable’i (kerak bo‘lsa `sessionStorage` qoralamasi). (f) komponent ichidagi `ref`.
:::
::::

:::: ex qiyin | Optimistic update
Kanban’da kartani ustunga ko‘chirish darhol ko‘rinishi kerak, lekin server rad etsa (409 — versiya eskirgan) karta joyiga qaytishi va foydalanuvchiga xabar chiqishi kerak. Store action’ini yozing.
::: ans
Bobdagi `move` action’i asos. Qo‘shimcha: `catch (e)` ichida `if (e?.statusCode === 409) { toast('Vazifa boshqa foydalanuvchi tomonidan o‘zgartirilgan. Yangilandi.'); await load(projectId) }` — eski holatga qaytish bilan birga eng so‘nggi ma’lumotni yuklash. Muhim: yangi massiv yaratish (`with`) — reaktivlik va DevTools tarixi uchun.
:::
::::

:::: ex o‘rta | URL bilan sinxron filtr
`status` va `q` filtrlari URL bilan sinxron bo‘lsin: URL’dan o‘qilsin, o‘zgarganda URL yangilansin (tarixga yozuv qo‘shmasdan), bo‘sh qiymatlar URL’da ko‘rinmasin.
::: ans
```ts
const route = useRoute(), router = useRouter()
const status = computed({
  get: () => (route.query.status as TaskStatus | undefined) ?? 'all',
  set: v => router.replace({ query: { ...route.query, status: v === 'all' ? undefined : v } }),
})
const q = ref((route.query.q as string) ?? '')
watchDebounced(q, v => router.replace({ query: { ...route.query, q: v || undefined } }), { debounce: 300 })
```
Kiruvchi query’ni Zod bilan tekshirish (3-bob) qo‘shimcha himoya beradi.
:::
::::

:::: ex oson | VueUse’dan toping
Qaysi VueUse funksiyasi mos: (a) foydalanuvchi boshqa tabga o‘tsa, polling to‘xtasin; (b) “Nusxalandi!” belgisi; (c) modal tashqarisiga bosilganda yopilish; (d) izoh vaqti “3 daqiqa oldin”; (e) 10 000 qatorli log.
::: ans
(a) `useDocumentVisibility` (+ `useIntervalFn` ning `pause/resume`). (b) `useClipboard` (`copied`). (c) `onClickOutside`. (d) `useTimeAgo`. (e) `useVirtualList`.
:::
::::

:::: ex o‘rta | Setup store’da `$reset`
Logout’dan keyin barcha store’lar tozalanishi kerak. Setup store’da `$reset()` chaqirilsa xato chiqyapti. Sababi va yechimi?
::: ans
Avtomatik `$reset` faqat option store’larda bor, chunki ular boshlang‘ich `state()` funksiyasini biladi. Setup store’da `$reset` ni o‘zingiz yozib qaytarasiz (bobdagi misol). Hamma store’lar uchun: Pinia plagini orqali har store’ning boshlang‘ich holatini `structuredClone` bilan saqlab, `$reset` qo‘shish; yoki logout’da sahifani to‘liq yangilash (eng ishonchli).
:::
::::

:::: ex qiyin | Server xatolarini formaga ulang
API validatsiya xatosida `422` va `{ errors: { title: 'Bu nom band', dueDate: 'O‘tgan sana' } }` qaytaradi. Yuqoridagi `useTaskForm` bilan bu xatolar tegishli maydonlar ostida chiqishini va boshqa xatolar umumiy xabar bo‘lishini ta’minlang. Template qismini yozing.
::: ans
Composable 422 ni `errors` ga yozadi; qolganini `throw` qiladi. Template:
```vue
<form @submit.prevent="onSubmit().catch(() => (formError = 'Saqlab bo‘lmadi, qayta urinib ko‘ring'))">
  <input v-model="values.title" :aria-invalid="!!errors.title">
  <p v-if="errors.title" class="err">{{ errors.title }}</p>
  <input v-model="values.dueDate" type="date">
  <p v-if="errors.dueDate" class="err">{{ errors.dueDate }}</p>
  <p v-if="formError" role="alert">{{ formError }}</p>
  <button :disabled="saving">Saqlash</button>
</form>
```
:::
::::

:::: ex o‘rta | Kutubxona tanlash
Ichki admin panel: 40 ta CRUD sahifa, murakkab jadvallar (filtr, eksport), dizayner yo‘q, muddat qisqa. Mijozlar uchun ochiq sayt: kuchli brend dizayni, SEO. Har biriga UI yondashuvini tanlang.
::: ans
Admin panel: tayyor to‘liq to‘plam — PrimeVue yoki Nuxt UI (jadval, forma, dialoglar tayyor), formalar uchun FormKit/VeeValidate. Ochiq sayt: Tailwind + headless (Reka UI) yoki shadcn-vue — dizayn to‘liq nazoratda, bundle kichik. Ikkala holatda ham tanlovni ADR’da yozing.
:::
::::

:::: ex o‘rta | Kesh kalitini tuzating
Pinia Colada bilan yozilgan kodda filtr o‘zgartirilganda ro‘yxat yangilanmayapti. Sababi va tuzatilgan kodni yozing.
```ts
const { data } = useQuery({
  key: ['tasks'],
  query: () => api.listTasks(projectId.value, { status: filters.status, q: filters.q }),
})
```
::: ans
Kalit statik (`['tasks']`) — loyiha yoki filtr o‘zgarsa ham kalit bir xil, shuning uchun kesh “yangi” hisoblanadi va qayta so‘ralmaydi; turli loyihalar ma’lumoti ham aralashadi. So‘rovga ta’sir qiladigan har bir parametr kalitda bo‘lishi kerak va kalit reaktiv bo‘lishi uchun funksiya:
```ts
const q = refDebounced(toRef(filters, 'q'), 300)
const { data } = useQuery({
  key: () => ['tasks', projectId.value, { status: filters.status, q: q.value }],
  query: () => api.listTasks(projectId.value, { status: filters.status, q: q.value }),
})
```
`refDebounced` — har harfda yangi so‘rov ketmasligi uchun.
:::
::::

:::: ex oson | `useEventListener` ga o‘tkazing
Quyidagi kodni VueUse bilan qisqartiring va qaysi xato xavfi yo‘qolishini ayting.
```ts
onMounted(() => window.addEventListener('resize', onResize))
onUnmounted(() => window.removeEventListener('resize', onResize))
```
::: ans
`useEventListener(window, 'resize', onResize, { passive: true })` — listener komponent yo‘q qilinganda o‘zi olib tashlanadi. Yo‘qolgan xavf: `removeEventListener` ni unutish yoki unga boshqa funksiya havolasini berish (masalan, inline arrow) — natijada listener’lar ko‘payib ketishi. O‘lcham kerak bo‘lsa, yanada qisqasi: `const { width } = useWindowSize()`.
:::
::::

::: q
1. `route.params` va `route.query` qanday farq qiladi; nega ularni `computed` yoki getter orqali o‘qish kerak?
2. `router.push` va `router.replace` qachon ishlatiladi?
3. Route guard nima uchun xavfsizlik vositasi emas?
4. Setup store’da state, getter va action qanday yoziladi? Nega `storeToRefs` kerak?
5. Server holati va mijoz holati nima uchun alohida boshqariladi? Kesh kalitiga nima kiradi?
6. Qaysi holatlarni URL’da saqlash kerak?
7. VueUse’ning qaysi composable’lari tozalashni o‘zi qiladi va bu nega muhim?
8. Nega mijoz validatsiyasi yetarli emas?
:::

::: src
- [Vue Router documentation](https://router.vuejs.org/)
- [Vue Router: Migrating from v4 to v5](https://router.vuejs.org/guide/migration/v4-to-v5)
- [Pinia documentation](https://pinia.vuejs.org/)
- [Pinia Colada](https://pinia-colada.esm.dev/)
- [VueUse functions](https://vueuse.org/functions.html)
- [VeeValidate](https://vee-validate.logaretm.com/v4/)
- [Nuxt UI](https://ui.nuxt.com/)
- [Vue I18n](https://vue-i18n.intlify.dev/)
:::
