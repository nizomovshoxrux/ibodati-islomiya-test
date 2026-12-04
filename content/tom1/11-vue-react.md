---
num: 11
title: Vue va React, Nuxt va Next: farqlar va qachon qaysi biri
short: Vue va React
en: Vue vs React, Nuxt vs Next
zone: blue
zonename: Ma’lumotnoma
roadmap: istalgan vaqtda · ish bozori uchun
time: 3–4 soat
versions: Vue 3.5 · React 19.3 · Nuxt 4.7 · Next.js 16.4
lead: Vue’ni bilgan dasturchi React’ni bir necha haftada o‘rganadi — tushunchalar deyarli bir xil, farq asosan “holat o‘zgarganda nima qayta ishlaydi” degan savolda. Bu bob tushunchalar xaritasini, yonma-yon kodni, React’ga xos tuzoqlarni va Nuxt bilan Next.js farqini qisqa va amaliy ko‘rinishda beradi.
---

## Asosiy farq: o‘zgarish qanday tarqaladi

::: fig Vue aniq bog‘liqliklarni kuzatadi; React komponent funksiyasini qayta chaqiradi
<!--dg:vr_model-->
:::

| | Vue 3 | React 19 |
|---|---|---|
| Reaktivlik | **Kuzatiladigan holat** (Proxy): qaysi effekt qaysi qiymatni o‘qiganini biladi | **Qayta render**: `setState` → komponent funksiyasi qaytadan chaqiriladi |
| Holatni o‘zgartirish | To‘g‘ridan-to‘g‘ri: `task.status = 'done'` | Immutable: `setTasks(prev => prev.map(…))` |
| Shablon | HTML’ga o‘xshash template (kompilyator optimallashtiradi) | JSX — JavaScript ichida markup |
| `setup` / komponent tanasi | **Bir marta** ishlaydi | **Har render**da ishlaydi |
| Memoizatsiya | Avtomatik (`computed` keshlaydi, kompilyator statik qismlarni belgilaydi) | React Compiler (1.0, 2025-oktyabr) avtomatik; aks holda `useMemo`/`useCallback` |
| Rasmiy yechimlar | Router, Pinia, Devtools — rasmiy | Router, holat — jamoa kutubxonalari (React Router, TanStack, Zustand) |
| Meta-framework | Nuxt | Next.js (shuningdek React Router v7, TanStack Start) |

## Tushunchalar xaritasi

| Vue | React | Izoh |
|---|---|---|
| `ref(0)`, `reactive({})` | `useState(0)`, `useReducer` | React’da qiymatni faqat setter orqali yangilash |
| `computed(() => …)` | Oddiy hisoblash yoki `useMemo` | React Compiler bilan ko‘pincha oddiy ifoda yetarli |
| `watch(src, cb)` / `watchEffect` | `useEffect(cb, [deps])` | Bog‘liqliklar React’da **qo‘lda** yoziladi |
| `onMounted` / `onUnmounted` | `useEffect(() => { …; return cleanup }, [])` | Bitta hook — ikkala vazifa |
| `defineProps` / `defineEmits` | Props + callback prop (`onChange`) | React’da “emit” yo‘q — funksiya uzatiladi |
| `v-model` | `value` + `onChange` | Ikki tomonlama bog‘lash yo‘q |
| Slot’lar | `children`, render props, element props | Nomli slot → oddiy prop (`header={<X/>}`) |
| `provide` / `inject` | `createContext` + `use(Ctx)` / `useContext` | |
| Composable (`useX`) | Custom hook (`useX`) | Hook qoidalari: shartsiz, yuqori darajada chaqiriladi |
| `v-if` / `v-for` | `cond && <X/>`, `items.map(i => <X key={i.id}/>)` | |
| `<Teleport>` | `createPortal` | |
| `<KeepAlive>` | `<Activity mode="hidden">` (React 19.2) | |
| `<Suspense>` | `<Suspense>` | React’da ma’lumot yuklashning asosiy mexanizmi |
| `defineExpose` + template ref | `ref` — oddiy prop sifatida (React 19), `useImperativeHandle` | |
| Pinia | Zustand, Redux Toolkit, Jotai | |
| Pinia Colada / `useFetch` | TanStack Query, SWR | |
| VueUse | usehooks-ts, react-use | |
| `<style scoped>` | CSS Modules, Tailwind | |

## Yonma-yon: bitta komponent ikki usulda

Ikkala misolda `type Filter = TaskStatus | 'all'` va `save()` — `localStorage` ga yozadigan kichik yordamchi funksiya.

:::: cols
::: col Vue
```vue
<script setup lang="ts">
const props = defineProps<{ tasks: Task[] }>()
const emit = defineEmits<{ toggle: [string] }>()
const filter = ref<Filter>('all')

const visible = computed(() =>
  filter.value === 'all'
    ? props.tasks
    : props.tasks.filter(
        t => t.status === filter.value))

watch(filter, f => save('filter', f))
</script>

<template>
  <select v-model="filter">
    <option value="all">Hammasi</option>
    <option value="todo">Qilinadi</option>
  </select>
  <p v-if="!visible.length">Vazifa yo‘q</p>
  <ul v-else>
    <li v-for="t in visible" :key="t.id"
      @click="emit('toggle', t.id)">
      {{ t.title }}
    </li>
  </ul>
</template>
```
:::
::: col React
```tsx
type Props = {
  tasks: Task[]
  onToggle: (id: string) => void
}

export function TaskList(
  { tasks, onToggle }: Props) {
  const [filter, setFilter] =
    useState<Filter>('all')

  const visible = filter === 'all'
    ? tasks
    : tasks.filter(
        t => t.status === filter)

  useEffect(() => {
    save('filter', filter)
  }, [filter])

  return (<>
    <select value={filter} onChange={e =>
      setFilter(e.target.value as Filter)}>
      <option value="all">Hammasi</option>
      <option value="todo">Qilinadi</option>
    </select>
    {visible.length === 0
      ? <p>Vazifa yo‘q</p>
      : <ul>{visible.map(t =>
          <li key={t.id}
            onClick={() => onToggle(t.id)}>
            {t.title}
          </li>)}
        </ul>}
  </>)
}
```
:::
::::

### Holatni yangilash: mutable va immutable

```ts
// Vue — reaktiv proxy o‘zgarishni o‘zi sezadi
tasks.value.push(newTask)
tasks.value.find(t => t.id === id)!.status = 'done'

// React — yangi massiv/obyekt yaratish shart, aks holda render bo‘lmaydi
setTasks(prev => [...prev, newTask])
setTasks(prev => prev.map(t => (t.id === id ? { ...t, status: 'done' } : t)))
```

## React’ga o‘tayotgan Vue dasturchisi uchun tuzoqlar

| Tuzoq | Nima bo‘ladi | To‘g‘risi |
|---|---|---|
| Holatni mutatsiya qilish | `tasks.push(x); setTasks(tasks)` — havola o‘zgarmagani uchun render yo‘q | Yangi massiv: `[...tasks, x]` |
| Eskirgan closure | `setCount(count + 1)` ikki marta → +1 | Funksional yangilash: `setCount(c => c + 1)` |
| `useEffect` bog‘liqliklari | Ro‘yxatda yo‘q qiymat — eski qiymat bilan ishlaydi; ortiqcha — cheksiz sikl | ESLint `react-hooks` qoidalari; ko‘p hollarda effekt umuman kerak emas |
| Hook’ni shart ichida chaqirish | `if (x) useState()` — hook tartibi buziladi | Hook’lar har doim yuqori darajada |
| Effektda hisoblangan holat | `useEffect(() => setVisible(filter(tasks)), [tasks])` — ortiqcha render | Renderda hisoblash (Vue’dagi `computed` o‘rnida) |
| `key` sifatida index | Ro‘yxat o‘zgarganda holat aralashadi | Barqaror `id` (Vue’da ham xuddi shunday) |
| StrictMode’da effekt ikki marta | Dev’da effekt mount → cleanup → mount | Cleanup’ni to‘g‘ri yozish — bu xato emas, tekshiruv |

::: tip Yangi React’da nimalar soddalashdi
**React Compiler** (1.0) memoizatsiyani avtomatik qiladi — `useMemo`/`useCallback` kamdan-kam kerak. **`use()`** Promise va Context’ni o‘qiydi. **Actions** (`useActionState`, `useOptimistic`, `<form action={fn}>`) — formalar va optimistic update uchun tayyor patternlar. **`ref` — oddiy prop**: `forwardRef` kerak emas.
:::

## Nuxt va Next.js

| Mavzu | Nuxt 4.7 | Next.js 16.4 (App Router) |
|---|---|---|
| Asos | Vue + Vite 8 + Nitro server | React + Turbopack (standart bundler) |
| Routing | `app/pages/` — fayl asosida; `layouts/` | `app/` — papka = route; `page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx` |
| Ma’lumot yuklash | `useFetch`/`useAsyncData` — SSR’da yuklanadi, payload orqali hydration | **Server Components**: komponent serverda `await fetch()` qiladi; kod brauzerga bormaydi |
| Mutatsiya | `server/api` endpoint’lari + `$fetch` | **Server Actions** (`'use server'`) — formadan to‘g‘ridan-to‘g‘ri server funksiyasi |
| Rendering strategiyasi | `routeRules`: `prerender`, `swr`, `isr`, `ssr: false` | Cache Components: `'use cache'`, `cacheLife`; partial prerendering |
| Server qatlami | Nitro: `server/api`, `server/middleware`, storage, tasks | Route Handlers (`route.ts`), `proxy.ts` (Next 16’da `middleware.ts` o‘rniga) |
| Holat | `useState`, Pinia | React holati, Context, Zustand; server ma’lumoti — Server Components’da |
| Deploy | Nitro preset’lari: Node, Docker, Vercel, Netlify, Cloudflare, statik | Vercel’da eng to‘liq; Node/Docker standalone, boshqa platformalar uchun adapterlar |
| Modullar | Nuxt Modules ekotizimi (UI, Content, Image, Auth Utils, Security) | npm paketlar; konfiguratsiya qo‘lda ko‘proq |
| O‘rganish | Konvensiyalar va auto-import — tez boshlash | Server/Client komponent chegarasi — yangi mental model |
| Ish bozori | Kamroq vakansiya, raqobat ham kam; Osiyo va Yevropada kuchli | Eng ko‘p vakansiya; korporativ standart |

::: why Server Components — eng katta konseptual farq
Next.js’da komponent standart holatda **serverda** ishlaydi va brauzerga faqat natija (RSC payload) boradi; interaktiv qism `'use client'` bilan belgilanadi. Nuxt’da esa komponent serverda render qilinib, brauzerda **hydration** qilinadi (islands — istisno). Natija: Next.js’da JS hajmi kamroq bo‘lishi mumkin, lekin server/client chegarasini doim o‘ylash kerak va server komponentlar protokoli yangi xavf turlarini keltirdi (9-bob, React2Shell).
:::

## Qachon qaysi birini tanlash

| Vaziyat | Tavsiya | Sababi |
|---|---|---|
| Jamoa Vue biladi, SaaS/dashboard | **Nuxt** | Tez ishga tushish, rasmiy ekotizim, `routeRules` |
| Kontent sayt + interaktiv qismlar | Nuxt (Content, islands) yoki Next.js | Ikkalasi ham kuchli; jamoa tajribasi hal qiladi |
| Katta korporativ loyiha, ko‘p yollash | Next.js | React dasturchilarni topish oson, ekotizim katta |
| React Native bilan kod/bilim ulashish | React + Next.js | Bir til va paradigma mobil va veb uchun |
| Vercel platformasiga to‘liq tayanish | Next.js | Platforma imkoniyatlari birinchi Next uchun chiqadi |
| Har qanday hostingda (VPS, Docker, edge) | Nuxt | Nitro preset’lari — platformaga bog‘lanmagan |
| O‘rganish egri chizig‘i muhim (juniorlar) | Vue/Nuxt | Template, kamroq tuzoq (dependency array, immutability) |

::: rule Amaliy xulosa
Texnologiya tanlovi — jamoa, yollash bozori va mavjud kod haqidagi qaror; “qaysi biri tezroq” emas. Ikkala stack ham 2026-yilda production uchun yetuk. Roadmap Vue/Nuxt’ga asoslangan, lekin React’ni o‘qish va oddiy komponent yozish darajasida bilish ish bozorida muhim afzallik.
:::

## Xavfsizlik bo‘yicha solishtirish

| Mavzu | Vue / Nuxt | React / Next.js |
|---|---|---|
| Matnni escape qilish | `{{ }}` — avtomatik | `{value}` — avtomatik |
| HTML kiritish | `v-html` | `dangerouslySetInnerHTML={{ __html }}` — nomi ogohlantiradi |
| `javascript:` URL | Bloklanmaydi — o‘zingiz tekshirasiz (`safeUrl`, 4-bob) | React 19 `href`/`src` dagi `javascript:` URL’larni bloklaydi |
| Trusted Types | Kutubxona mosligini report-only bilan tekshirish | React 19.3 dan qo‘llab-quvvatlanadi |
| Server tomoni xavflari | Server routes, payload, islands (2026-yil CVE’lari) | Server Components, Server Actions, proxy (React2Shell, middleware bypass) |
| Server Actions/API ruxsati | Har `server/api` handler’da tekshirish | Har Server Action — **ommaviy endpoint**: ichida auth va validatsiya shart |
| Maxfiy o‘zgaruvchilar | `runtimeConfig` (ildiz — server, `public` — hammaga) | `process.env` (server), `NEXT_PUBLIC_*` — hammaga |

## Yangiliklar

::: new React 19.3 (2026-yil 9-sentyabr) va Next.js 16.3–16.4
**React 19.3:** `<ViewTransition>` barqaror, `addTransitionType`, Fragment ref’lari, Trusted Types qo‘llab-quvvatlash, RSC’da Context render. **Next.js 16** (2025-oktyabr): Turbopack standart, Cache Components (`'use cache'`), `proxy.ts`. **16.3** (2026-avgust): Instant Navigations, `partialPrefetching`, TypeScript 7 bilan tip tekshiruvi, Rust’da yozilgan React Compiler (eksperimental). **16.4** — 2026-yil 6-oktyabr.
:::

| Versiya (2026-dekabr) | Vue tomonda | React tomonda |
|---|---|---|
| Kutubxona | Vue 3.5.x (3.6 — RC, Vapor Mode) | React 19.3.x |
| Meta-framework | Nuxt 4.7 | Next.js 16.4 |
| Kompilyator yo‘nalishi | Vapor Mode — VNode’siz render | React Compiler — avtomatik memoizatsiya |
| Router | Vue Router 5 (file-based yadroda) | React Router 7, TanStack Router |

## Mashqlar

:::: ex oson | Tushunchani tarjima qiling
Vue’dagi quyidagilarning React ekvivalentini yozing: `computed`, `watch`, `onUnmounted`, `v-model`, `provide/inject`, `<Teleport>`.
::: ans
Renderda hisoblash yoki `useMemo`; `useEffect(cb, [dep])`; `useEffect` qaytargan cleanup funksiyasi; `value` + `onChange`; `createContext` + `use(Ctx)`/`useContext`; `createPortal`.
:::
::::

:::: ex oson | Nega render bo‘lmadi
```tsx
const [tasks, setTasks] = useState<Task[]>([])
function add(t: Task) { tasks.push(t); setTasks(tasks) }
```
Yangi vazifa ekranda ko‘rinmayapti. Nega va qanday tuzatiladi?
::: ans
React holat o‘zgarganini havola (`Object.is`) bo‘yicha aniqlaydi; `push` o‘sha massivni o‘zgartiradi, havola bir xil — render o‘tkazib yuboriladi. Tuzatish: `setTasks(prev => [...prev, t])`. Vue’da esa `tasks.value.push(t)` ishlaydi, chunki Proxy mutatsiyani kuzatadi.
:::
::::

:::: ex o‘rta | Stale closure
```tsx
function Timer() {
  const [s, setS] = useState(0)
  useEffect(() => { const id = setInterval(() => setS(s + 1), 1000); return () => clearInterval(id) }, [])
  return <p>{s}</p>
}
```
Hisoblagich 1 da to‘xtab qoladi. Sababi va ikki xil tuzatish?
::: ans
Effekt bir marta ishlaydi va `s` ning boshlang‘ich qiymatini (0) “ushlab qoladi” — har safar `0 + 1`. Tuzatish: 1) `setS(prev => prev + 1)` — eng yaxshisi; 2) `[s]` bog‘liqlik qo‘shish — har soniyada interval qayta yaratiladi. Vue’da bu muammo yo‘q: `setup` bir marta ishlaydi va `s.value` har doim joriy qiymatni o‘qiydi.
:::
::::

:::: ex o‘rta | Komponentni ko‘chiring
4-bobdagi `TaskCard` (props: `task`; emit: `status-change`; slot: `actions`) ni React’ga ko‘chiring.
::: ans
```tsx
type Props = { task: Task; onStatusChange: (id: string, s: TaskStatus) => void; actions?: React.ReactNode }
export function TaskCard({ task, onStatusChange, actions }: Props) {
  return (
    <article>
      <h3>{task.title}</h3>
      <button aria-label="Bajarildi deb belgilash" onClick={() => onStatusChange(task.id, 'done')}>✓</button>
      {actions}
    </article>
  )
}
```
Emit → callback prop, nomli slot → `ReactNode` prop.
:::
::::

:::: ex o‘rta | Composable → hook
`useDebouncedRef(value, 300)` composable’ining React hook ekvivalentini (`useDebouncedValue`) yozing.
::: ans
```ts
export function useDebouncedValue<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return debounced
}
```
:::
::::

:::: ex o‘rta | Nuxt → Next.js
Nuxt’dagi `pages/projects/[id].vue` sahifasi `useFetch('/api/projects/' + id)` bilan ma’lumot yuklaydi. Next.js App Router’dagi ekvivalentini tavsiflang (fayl yo‘li va ma’lumot yuklash usuli).
::: ans
`app/projects/[id]/page.tsx` — async Server Component: `export default async function Page({ params }) { const { id } = await params; const project = await getProject(id); return <ProjectView project={project} /> }`. Ma’lumot serverda yuklanadi, `getProject` ichida ruxsat tekshiriladi; interaktiv qismlar `'use client'` komponentlarda. Yuklanish holati — `loading.tsx`, xato — `error.tsx`.
:::
::::

:::: ex oson | Xavfsiz HTML
Vue’dagi `<div v-html="sanitized" />` ning React ekvivalentini yozing. Nega React’da prop nomi shunchalik uzun?
::: ans
`<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }} />`. Nom ataylab “xavfli” deb qo‘yilgan — code review’da ko‘zga tashlanishi va dasturchi ikki marta o‘ylashi uchun. Sanitizatsiya ikkala framework’da ham dasturchining vazifasi.
:::
::::

:::: ex qiyin | Server Action xavfsizligi
```ts
'use server'
export async function deleteTask(id: string) { await db.task.delete({ where: { id } }) }
```
Bu Server Action’da qanday xavfsizlik muammolari bor va qanday tuzatiladi?
::: ans
Server Action — ommaviy POST endpoint: istalgan kishi istalgan `id` bilan chaqira oladi. Muammolar: autentifikatsiya yo‘q, ruxsat (vazifa foydalanuvchi tashkilotiga tegishlimi) yo‘q, `id` validatsiyasi yo‘q. Tuzatish: `const session = await auth(); if (!session) throw …; const { id: taskId } = z.object({ id: z.string().uuid() }).parse({ id }); const task = await db.task.findFirst({ where: { id: taskId, project: { orgId: session.orgId } } }); if (!task) throw new Error('Topilmadi'); await db.task.delete({ where: { id: task.id } })`. Nuxt’dagi `server/api` handler uchun ham xuddi shu qoidalar.
:::
::::

:::: ex o‘rta | Tanlovni asoslang
Kompaniya: 5 kishilik jamoa, 3 nafari Vue biladi, mahsulot — B2B CRM (login ortida), hosting — o‘z serverlari (Docker). Nuxt yoki Next.js? 4 ta argument bilan asoslang.
::: ans
Nuxt: 1) jamoaning ko‘pchiligi Vue biladi — o‘rganish vaqti tejaladi; 2) login ortidagi ilova — SEO ustunligi muhim emas, `routeRules` bilan `/app/**` uchun SSR yoki CSR; 3) o‘z serverlari — Nitro Node preset’i Docker’da sodda, platformaga bog‘lanish yo‘q; 4) rasmiy ekotizim (Nuxt UI, Auth Utils, Security) tez ishga tushiradi. Xavf: kelajakda yollash — React dasturchilari ko‘proq; buni ADR’da qayd etish.
:::
::::

:::: ex oson | Effekt kerakmi
React kodida: `const [full, setFull] = useState(''); useEffect(() => setFull(first + ' ' + last), [first, last])`. Bu yaxshi yechimmi?
::: ans
Yo‘q: ortiqcha holat va qo‘shimcha render, bir lahza eski qiymat ko‘rinadi. To‘g‘risi — renderda hisoblash: `const full = first + ' ' + last`. Vue’da bu `computed`. Qoida: boshqa holatdan hisoblanadigan qiymat — holat emas.
:::
::::

::: q
1. Vue va React o‘zgarishni qanday tarqatadi? “`setup` bir marta” va “render har safar” nimani anglatadi?
2. React’da nega holatni immutable yangilash kerak?
3. Vue’dagi slot va emit React’da qanday ifodalanadi?
4. Server Components Nuxt’dagi SSR + hydration’dan nimasi bilan farq qiladi?
5. Nuxt `routeRules` va Next.js Cache Components qaysi muammoni hal qiladi?
6. Server Action nega ommaviy endpoint sifatida himoyalanishi kerak?
:::

::: src
- [React documentation](https://react.dev/learn)
- [React: You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)
- [React Compiler](https://react.dev/learn/react-compiler)
- [Next.js 16 (2025-10-21)](https://nextjs.org/blog/next-16)
- [Next.js: Upgrading to version 16](https://nextjs.org/docs/app/guides/upgrading/version-16)
- [Vue.js: Reactivity in Depth](https://vuejs.org/guide/extras/reactivity-in-depth.html)
- [Nuxt documentation](https://nuxt.com/docs)
- [React: Critical Security Vulnerability in RSC (2025-12-03)](https://react.dev/blog/2025/12/03/critical-security-vulnerability-in-react-server-components)
:::
