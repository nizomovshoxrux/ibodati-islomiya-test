---
num: 8
title: Frontend arxitekturasi: qaysi loyihaga qaysi tuzilma
short: Arxitektura
en: Frontend architecture and decisions
zone: navy
zonename: Muhandislik
roadmap: 3-hafta · System Design haftalari · capstone
time: 6–8 soat
versions: Nuxt 4.7 · Vue 3.5 · pnpm workspaces
lead: Arxitektura — keyin o‘zgartirish qimmatga tushadigan qarorlar majmuasi: sahifa qayerda yaratiladi, kod qanday bo‘linadi, ma’lumot qanday oqadi, xavfsizlik chegarasi qayerda. Bu bob har qaror uchun variantlarni, ularning narxini va loyiha turiga qarab qaysi birini tanlash kerakligini ko‘rsatadi. Backend arxitekturasi 2-tomda alohida ko‘riladi.
---

## Arxitektura qaysi savollarga javob beradi

| Savol | Variantlar | Noto‘g‘ri tanlov narxi |
|---|---|---|
| HTML qayerda va qachon yaratiladi? | CSR, SSR, SSG, ISR, islands | SEO yo‘qolishi, sekin LCP yoki ortiqcha server xarajati |
| Kod qanday bo‘linadi? | Tur bo‘yicha, feature bo‘yicha, FSD, Nuxt layer’lar | Har o‘zgarish o‘nlab fayllarga tegadi, jamoalar bir-biriga xalaqit beradi |
| Ma’lumot qanday oqadi? | Komponentda so‘rov, composable, API qatlami, BFF | Takroriy kod, nomuvofiq xatolar, tokenlar brauzerda |
| Holat qayerda yashaydi? | Lokal, URL, server keshi, global store | Eskirgan ma’lumot, sinxronlash xatolari (5-bob) |
| Bitta ilovami yoki bir nechta? | Monolit, modulli monolit, monorepo, micro-frontend | Ortiqcha murakkablik yoki jamoalar bir-birini bloklaydi |
| Xavfsizlik chegarasi qayerda? | Brauzer, BFF, API | Avtorizatsiya brauzerda “qilingan” — ya’ni umuman yo‘q |

::: rule Qoida: eng oddiy ishlaydigan variantdan boshlang
Arxitektura muammoni hal qilishi kerak, kelajakdagi taxminiy muammoni emas. Kichik jamoa uchun micro-frontend yoki 6 qatlamli tuzilma — foyda emas, yuk. Har murakkablik qo‘shilganda: “Qaysi aniq og‘riqni yo‘qotyapti?” degan savolga javob bo‘lishi kerak.
:::

## Rendering arxitekturalari

**Vazifasi:** foydalanuvchi ko‘radigan HTML qayerda (server, build, brauzer) va qachon (har so‘rovda, oldindan, birinchi so‘rovda) yaratilishini belgilash. Bu tezlik (LCP, INP), SEO, hosting narxi va ma’lumot yangiligini bir vaqtda belgilaydi.

::: fig Rendering spektri: HTML qanchalik oldin yaratilsa, shunchalik tez va arzon, lekin ma’lumot shunchalik eskiroq
<!--dg:arch_render-->
:::

| Arxitektura | Qanday ishlaydi | Kuchli tomoni | Zaif tomoni | Qachon |
|---|---|---|---|---|
| **MPA** (server shablonlari) | Har sahifa serverda, har o‘tishda to‘liq yuklanadi | Oddiy, SEO, kam JS | Sahifalar orasida holat yo‘q, “sakrash” | Kontent saytlar, oddiy forma oqimlari |
| **SPA / CSR** | Bo‘sh HTML + katta JS; hammasi brauzerda | Ilovaga o‘xshash tajriba, oddiy statik hosting | Sekin birinchi ko‘rinish, SEO yo‘q | Login ortidagi ichki vositalar, admin panel |
| **SSR + hydration** | Har so‘rovda serverda HTML, keyin brauzerda jonlanadi | Tez LCP, SEO, yangi ma’lumot | Server narxi, hydration JS’i | Ommaviy + dinamik sahifalar (katalog, profil) |
| **SSG** (prerender) | Build vaqtida HTML, CDN’dan | Eng tez va arzon | Ma’lumot faqat build’da yangilanadi | Landing, hujjatlar, blog |
| **ISR / SWR** | Keshdan beriladi, fonda qayta yaratiladi | SSG tezligi + yangilanish | Qisqa muddat eskirgan ma’lumot | Mahsulot sahifasi, yangiliklar |
| **Islands / partial hydration** | Statik HTML ichida faqat interaktiv “orollar” jonlanadi | Juda kam JS | Orollar orasida holat almashish qiyin | Kontent ko‘p, interaktivlik kam (Astro, Nuxt islands) |
| **Streaming SSR / RSC** | HTML bo‘laklab oqadi; React’da server komponentlar JS’siz | Tez TTFB, sekin qism boshqasini kutmaydi | Murakkab model, yangi xavf turlari (9-bob) | Next.js App Router |

::: why Nega Nuxt’da “bitta tanlov” shart emas
Nuxt `routeRules` bilan har route uchun alohida strategiya beradi: landing — prerender, blog — SWR, `/app/**` — CSR, katalog — SSR (6-bob). Shuning uchun real loyihada savol “SSR yoki SPA?” emas, balki “qaysi sahifa guruhi uchun qaysi biri?”.
:::

### Qaror qabul qilish: 4 savol

1. **Sahifa qidiruv tizimida chiqishi kerakmi?** Ha → SSR, SSG yoki ISR. Yo‘q (login ortida) → CSR yetarli.
2. **Ma’lumot qanchalik tez eskiradi?** Hech qachon/kam → SSG. Daqiqalar → ISR/SWR. Har foydalanuvchiga xos va real vaqt → SSR yoki CSR.
3. **Sahifa qanchalik interaktiv?** Kam → islands yoki SSG. Ko‘p (dashboard, editor) → SSR/CSR + to‘liq hydration.
4. **Hosting cheklovi bormi?** Faqat statik hosting/CDN → SSG + CSR. Node yoki edge mavjud → hammasi mumkin.

::: fig Rendering strategiyasini tanlash daraxti
<!--dg:arch_decision-->
:::

## Kod tuzilmasi: papkalar arxitekturasi

Kod tuzilmasi faqat “tartib” emas — u qaysi kod qaysi kodga bog‘lanishi mumkinligini belgilaydi. Yaxshi tuzilmada bitta feature’ni o‘zgartirish uchun bitta papkaga kirish yetarli.

### 1. Tur bo‘yicha (type-based) — Nuxt standarti

```text
app/
  components/   TaskCard.vue, TaskList.vue, ProjectHeader.vue, UiButton.vue …
  composables/  useTasks.ts, useProjects.ts, useAuth.ts
  stores/       auth.ts, ui.ts
  pages/        index.vue, projects/[id].vue
```

Kichik va o‘rta loyihalar uchun eng yaxshi: Nuxt auto-import bilan ishlaydi, o‘rganish oson. Muammo: 100+ komponentda `components/` papkasi “hamma narsa” omboriga aylanadi va feature chegaralari ko‘rinmaydi.

### 2. Feature bo‘yicha (feature-based)

```text
app/
  features/
    tasks/
      components/  TaskCard.vue, TaskForm.vue
      composables/ useTasks.ts
      api.ts       createTaskApi($fetch)
      schema.ts    Zod sxema
      index.ts     ← tashqi dunyo uchun ochiq API
    projects/ …
    auth/ …
  components/ui/   umumiy UI kit (UiButton, UiModal)
  pages/           feature’larni yig‘adigan yupqa sahifalar
```

Bitta feature — bitta papka. Boshqa feature faqat `index.ts` orqali import qiladi, ichki fayllarga emas. Nuxt’da `components.dirs` va `imports.dirs` ga `features/*/components` va `features/*/composables` qo‘shiladi.

### 3. Feature-Sliced Design (FSD)

Katta jamoalar uchun standartlashtirilgan metodologiya: kod **qatlamlarga** (layers), qatlam ichida **slice**’larga (biznes domen), slice ichida **segment**’larga (`ui`, `model`, `api`, `lib`) bo‘linadi. Asosiy qoida: **qatlam faqat o‘zidan pastdagi qatlamlardan import qiladi**, bir qatlamdagi slice’lar bir-birini import qilmaydi.

::: fig FSD qatlamlari: import faqat pastga yo‘naladi
<!--dg:arch_fsd-->
:::

```ts
// ✓ features/task-assign → entities/task, entities/user, shared
import { TaskCard, type Task } from '@/entities/task'
import { UserAvatar } from '@/entities/user'
import { UiSelect } from '@/shared/ui'

// ✕ entities/task → features/... (yuqoriga import) yoki entities/task → entities/user/model/internal.ts (public API’ni chetlab o‘tish)
```

### 4. Nuxt Layers — modulli monolit

Har domen yoki umumiy qism — alohida **layer**: o‘z `components/`, `composables/`, `server/api/`, `pages/` va `nuxt.config.ts` ga ega mini-Nuxt ilova. Asosiy ilova ularni `extends` bilan birlashtiradi.

```ts [nuxt.config.ts]
export default defineNuxtConfig({
  extends: [
    './layers/base',        // UI kit, umumiy composables, dizayn tokenlari
    './layers/auth',        // login sahifalari, sessiya, middleware
    './layers/tasks',       // vazifalar domeni: sahifalar, API route’lar
  ],
})
```

| Tuzilma | Jamoa / hajm | Afzalligi | Narxi |
|---|---|---|---|
| Tur bo‘yicha | 1–3 dasturchi, < 50 komponent | Oddiy, Nuxt standarti | Kattalashganda chegaralar yo‘qoladi |
| Feature bo‘yicha | 3–10 dasturchi | Bitta o‘zgarish — bitta papka | Umumiy kodni qayerga qo‘yish bo‘yicha kelishuv kerak |
| FSD | 5+ dasturchi, uzoq muddatli mahsulot | Qat’iy qoidalar, linter bilan tekshiriladi | O‘rganish egri chizig‘i, kichik loyihada ortiqcha |
| Nuxt Layers | Bir nechta domen yoki bir nechta ilova | Domenlarni alohida paket qilib ajratish mumkin | Layer’lar orasidagi bog‘liqliklarni boshqarish |

::: tip Chegaralarni linter bilan himoya qiling
Kelishuv yozilgan qoida bo‘lmasa, tez buziladi. `eslint-plugin-boundaries` yoki `import/no-restricted-paths` qoidalari “feature ichki fayliga import” yoki “yuqori qatlamga import” holatlarini CI’da to‘xtatadi. FSD uchun maxsus `steiger` linteri bor.
:::

## Komponent arxitekturasi

Komponentlarni vazifasiga qarab uch darajaga ajratish kodni tushunarli qiladi:

| Daraja | Vazifasi | Nimani biladi | Misol |
|---|---|---|---|
| **UI kit** (base) | Ko‘rinish va accessibility | Faqat props va slot’lar; domen haqida hech narsa | `UiButton`, `UiModal`, `UiSelect` |
| **Domen komponentlari** | Bitta biznes obyektini ko‘rsatish | `Task`, `Project` tiplari; ma’lumotni o‘zi yuklamaydi | `TaskCard`, `TaskStatusBadge` |
| **Sahifa / konteyner** | Ma’lumot yuklash, holat, komponentlarni yig‘ish | Composables, route, store | `pages/projects/[id].vue`, `TaskBoard` |

```vue [app/pages/projects/[id]/board.vue]
<script setup lang="ts">
// Konteyner: ma’lumot va hodisalar shu yerda, ko‘rinish — pastdagi komponentlarda
const route = useRoute()
const { tasks, pending, error, moveTask } = useProjectTasks(() => route.params.id as string)
</script>

<template>
  <UiErrorState v-if="error" :error="error" />
  <TaskBoardSkeleton v-else-if="pending" />
  <TaskBoard v-else :tasks="tasks" @move="moveTask" />
</template>
```

```vue [app/components/TaskBoard.vue]
<script setup lang="ts">
// Presentational: props oladi, emit qiladi; $fetch, store, route — yo‘q. Test va Storybook uchun oson.
const props = defineProps<{ tasks: Task[] }>()
const emit = defineEmits<{ move: [id: string, status: TaskStatus] }>()
const columns = computed(() => Object.groupBy(props.tasks, t => t.status))   // ES2024
</script>
```

::: tip Logika composable’da, ko‘rinish komponentda
Vue 3’da “smart/dumb” ajratishning zamonaviy shakli: biznes logika va ma’lumot yuklash — composable (`useProjectTasks`), komponent esa uni chaqirib natijani chizadi. Composable’ni komponentsiz testlash mumkin (10-bob).
:::

## Ma’lumot qatlami: API bilan ishlash arxitekturasi

`$fetch('/api/tasks')` ni har komponentda to‘g‘ridan-to‘g‘ri yozish kichik loyihada ishlaydi, lekin URL, header, xato formati va validatsiya o‘nlab joyga tarqaladi. Yechim — qatlamlar:

::: fig Ma’lumot qatlamlari: har qatlam bitta vazifani bajaradi
<!--dg:arch_layers-->
:::

```ts [app/features/tasks/api.ts]
import { z } from 'zod'
import { TaskSchema } from '#shared/schemas/task'

const TaskPage = z.object({ data: z.array(TaskSchema), meta: z.object({ nextCursor: z.string().nullable() }) })

// Repository: endpoint’lar bir joyda; $fetch tashqaridan beriladi — testda almashtirish oson
export function createTaskApi(http: typeof $fetch) {
  return {
    list: async (projectId: string, cursor?: string) =>
      TaskPage.parse(await http(`/api/projects/${projectId}/tasks`, { query: { cursor } })),
    update: async (id: string, patch: Partial<Pick<Task, 'status' | 'title'>>, version: number) =>
      TaskSchema.parse(await http(`/api/tasks/${id}`, { method: 'PATCH', body: { ...patch, version } })),
  }
}
```

```ts [app/features/tasks/composables/useProjectTasks.ts]
export function useProjectTasks(projectId: MaybeRefOrGetter<string>) {
  const api = createTaskApi(useRequestFetch())        // SSR’da cookie’lar uzatiladi (6-bob)
  const { data, pending, error, refresh } = useAsyncData(
    () => `tasks:${toValue(projectId)}`,
    () => api.list(toValue(projectId)),
  )
  async function moveTask(id: string, status: TaskStatus) {
    const task = data.value?.data.find(t => t.id === id)
    if (!task) return
    const prev = task.status
    task.status = status                                // optimistic update
    try { await api.update(id, { status }, task.version) }
    catch (e) { task.status = prev; throw normalizeError(e) }   // orqaga qaytarish
  }
  return { tasks: computed(() => data.value?.data ?? []), pending, error, refresh, moveTask }
}
```

| Qatlam | Javobgarligi | Bilmasligi kerak |
|---|---|---|
| Komponent | Chizish, foydalanuvchi hodisalari | URL, header, xato formati |
| Composable | Holat, kesh kaliti, optimistic update, loading/error | HTTP tafsilotlari |
| API moduli (repository) | Endpoint, parametrlar, javobni Zod bilan tekshirish | UI, Vue reaktivligi |
| HTTP klient (`$fetch` instance) | Base URL, header, `onResponseError`, retry | Domen |
| BFF / API | Autentifikatsiya, **avtorizatsiya**, biznes qoidalar | Brauzerdagi UI |

::: sec Chegarada validatsiya — ikki tomonda
Serverdan kelgan javobni Zod bilan tekshirish frontendni buzilgan yoki kutilmagan ma’lumotdan himoya qiladi (masalan, API versiyasi o‘zgarganda). Lekin bu **xavfsizlik chorasi emas**: brauzerdagi har qanday tekshiruvni foydalanuvchi chetlab o‘tadi. Kiruvchi ma’lumotni server (Nitro handler yoki NestJS) yana tekshiradi va avtorizatsiyani faqat server qiladi.
:::

## Katta loyihalar: monorepo va micro-frontendlar

| Yondashuv | Nima | Qachon asosli | Narxi |
|---|---|---|---|
| **Modulli monolit** | Bitta ilova, ichida qat’iy chegaralangan modullar (FSD yoki layer’lar) | Ko‘p hollarda — standart tanlov | Chegaralar intizomi kerak |
| **Monorepo** | Bir nechta ilova va paket bitta repo’da (`apps/web`, `apps/admin`, `packages/ui`, `packages/shared`) | Umumiy UI kit va tiplar bir nechta ilovada; frontend + backend bitta jamoada | Build orkestratsiyasi (Turborepo/Nx), CI sozlash |
| **Micro-frontendlar** | Sahifa yoki uning qismlari alohida jamoalar tomonidan alohida deploy qilinadi (Module Federation, iframe, Web Components) | Ko‘p mustaqil jamoalar, alohida reliz sikllari, eski va yangi texnologiyani birga ishlatish | Bundle takrorlanishi, versiya mosligi, umumiy dizayn va auth murakkabligi |

```yaml [pnpm-workspace.yaml]
packages:
  - apps/*          # web (Nuxt), admin (Nuxt), api (NestJS — 2-tom)
  - packages/*      # ui (Nuxt layer), shared (Zod sxemalar, tiplar), eslint-config
```

```json [apps/web/package.json]
{ "dependencies": { "@acme/shared": "workspace:*", "@acme/ui": "workspace:*" } }
```

::: warn Micro-frontend — tashkiliy yechim, texnik emas
Micro-frontend jamoalar soni va mustaqilligi muammosini hal qiladi. Bitta jamoa yoki bitta reliz sikli bo‘lsa, u faqat murakkablik qo‘shadi: bir nechta Vue nusxasi, sinxron bo‘lmagan dizayn, tarqoq autentifikatsiya. Avval modulli monolit va Nuxt Layers bilan boshlang.
:::

## Qaror matritsasi: loyiha turi bo‘yicha

| Loyiha turi | Rendering | Tuzilma | Holat va ma’lumot | Sababi |
|---|---|---|---|---|
| Landing, marketing sayt | SSG (prerender) | Tur bo‘yicha | Deyarli yo‘q; formalar server route’ga | SEO va tezlik eng muhim, ma’lumot kam o‘zgaradi |
| Blog, hujjatlar | SSG yoki SWR; Nuxt Content | Tur bo‘yicha | Markdown kontent, qidiruv indeksi | Kontent build vaqtida ma’lum, CDN’dan arzon |
| Internet-do‘kon | Katalog — SWR/ISR; savat va checkout — SSR/CSR | Feature bo‘yicha | Server holati keshi; savat — cookie/server | SEO + yangi narx va qoldiq; to‘lov xavfsizligi |
| SaaS dashboard (login ortida) | Marketing qismi — SSG; `/app/**` — SSR yoki CSR | Feature yoki FSD | `useAsyncData`/Pinia Colada; Pinia — user, tashkilot | SEO kerak emas, interaktivlik ko‘p, BFF orqali token himoyasi |
| Admin panel, ichki vosita | CSR (SPA) | Tur yoki feature | Jadval, filtr — URL’da | Eng oddiy hosting, foydalanuvchilar kam, SEO kerak emas |
| Real vaqt (chat, kanban birgalikda) | SSR qobiq + CSR | Feature | WebSocket/SSE + server holati keshini yangilash | Ma’lumot soniyalarda o‘zgaradi; optimistic update |
| AI chat ilova | SSR qobiq + streaming | Feature | Streaming javob (SSE), suhbat tarixi serverda | Token’lab oqim, API kalit faqat serverda (4-tom) |
| Ko‘p jamoali korporativ portal | Route bo‘yicha aralash | Monorepo + Nuxt Layers; zarurat bo‘lsa micro-frontend | Umumiy auth va dizayn tizimi paketlari | Jamoalar mustaqilligi va umumiy tajriba |

## Arxitektura qarorlarini yozib borish: ADR

Arxitektura qarori nima uchun qabul qilinganini olti oydan keyin hech kim eslamaydi. **ADR** (Architecture Decision Record) — har muhim qaror uchun qisqa Markdown fayl, repo’da `docs/adr/` papkasida saqlanadi.

```markdown [docs/adr/0003-rendering-strategiyasi.md]
# 3. Rendering strategiyasi: route bo‘yicha aralash

Holat: qabul qilindi · Sana: 2026-12-01

## Kontekst
Marketing sahifalari SEO talab qiladi; /app login ortida va juda interaktiv.
Hosting: Node server (Docker).

## Qaror
`/`, `/pricing`, `/docs/**` — prerender; `/blog/**` — swr: 600; `/app/**` — SSR.

## Oqibatlar
+ Marketing sahifalari CDN’dan; /app’da sessiya SSR’da mavjud.
− Node server kerak; hydration xatolarini kuzatish kerak.
Ko‘rib chiqilgan muqobil: butun ilova SPA — SEO yo‘qolgani uchun rad etildi.
```

## Tipik xatolar (anti-patternlar)

| Anti-pattern | Belgisi | Yechim |
|---|---|---|
| “Xudo” komponent | 800+ qatorli `.vue` fayl, 15 ta `ref` | Composable’larga va kichik komponentlarga ajratish |
| Props drilling | Prop 4–5 daraja pastga o‘zgarishsiz uzatiladi | `provide/inject`, composable yoki store |
| Hamma narsa global store’da | Pinia’da modal holati, forma qoralamasi, server ma’lumoti | Holat turini aniqlash (5-bob): lokal, URL, server keshi |
| Har joyda to‘g‘ridan-to‘g‘ri `$fetch` | URL va xato formati o‘nlab faylda | API moduli + composable |
| `utils/` axlatxonasi | 60 funksiyali `helpers.ts` | Funksiyani ishlatadigan feature yoniga ko‘chirish |
| Feature’lar bir-birining ichiga kiradi | `features/a` → `features/b/components/X.vue` | Public API (`index.ts`) va linter qoidasi |
| Muddatidan oldingi murakkablik | 2 dasturchi uchun micro-frontend | Modulli monolit, keyinroq ajratish |
| Avtorizatsiya faqat UI’da | Tugma yashirilgan, lekin API tekshirmaydi | Har endpoint’da server tekshiruvi |

## Xavfsizlik arxitekturasi: ishonch chegaralari

::: sec Brauzer — ishonchsiz muhit
Brauzerdagi har narsani foydalanuvchi ko‘radi va o‘zgartiradi: JS kod, `localStorage`, Pinia holati, so‘rov parametrlari. Shuning uchun arxitekturada uchta qoida bor:

1. **Avtorizatsiya — faqat serverda.** Route middleware va yashirilgan tugmalar — UX uchun; ruxsatni har API endpoint tekshiradi.
2. **Maxfiy ma’lumot brauzerga chiqmaydi.** API kalitlar, boshqa foydalanuvchi ma’lumotlari, ichki xatolar — server javobidan oldin filtrlanadi (BFF, `pick`, DTO).
3. **Token’lar JS’dan uzoqda.** Sessiya — `HttpOnly; Secure; SameSite` cookie’da, tashqi API token’i — BFF’da (6-bob). Shunda XSS bo‘lsa ham token o‘g‘irlanmaydi.

Rendering tanlovi ham xavfsizlikka ta’sir qiladi: SSR va server komponentlari serverda kod ishlatadi, demak server tomonidagi zaifliklar (SSRF, kesh orqali ma’lumot sizishi, payload’da maxfiy ma’lumot) paydo bo‘ladi. Batafsil — 9-bob.
:::

## Yangi tendensiyalar

::: new 2026: arxitekturaga ta’sir qilayotgan o‘zgarishlar
- **Route bo‘yicha rendering** — standartga aylandi: Nuxt `routeRules`, Next.js’da `cacheComponents` va partial prerendering.
- **Kamroq JS**: Vue 3.6 Vapor Mode (RC) — VNode’siz render; islands va server komponentlar — hydration qilinadigan kod hajmini kamaytirish.
- **Rust asosidagi toolchain**: Vite 8 (Rolldown), Vite+ — monorepo’da build va lint tezligi arxitektura tanloviga kamroq to‘sqinlik qiladi.
- **Nuxt Layers** modulli monolit uchun asosiy vosita sifatida keng qo‘llanmoqda; Nuxt 4’da `app/` va `server/` ajratilgani tufayli chegaralar aniqroq.
- **Server qismidagi zaifliklar ko‘paydi**: 2025–2026-yillarda React Server Components va Nuxt server islands bilan bog‘liq jiddiy CVE’lar (9-bob) — server rendering arxitekturasi xavfsizlik kuzatuvini talab qiladi.
:::

## Mashqlar

:::: ex oson | Rendering tanlash
Uchta sahifa uchun rendering strategiyasini tanlang va asoslang: 1) `/pricing` — narxlar oyda bir marta o‘zgaradi; 2) `/app/projects/:id` — login ortidagi kanban; 3) `/blog/:slug` — har kuni yangi maqola.
::: ans
1) Prerender (SSG): SEO kerak, ma’lumot kam o‘zgaradi — CDN’dan eng tez. 2) SSR yoki CSR: SEO kerak emas, har foydalanuvchiga xos; sessiya cookie’si bilan SSR birinchi ko‘rinishni tezlashtiradi, CSR esa oddiyroq. 3) SWR/ISR (`swr: 600`): SEO kerak, yangi maqola tez paydo bo‘lishi kerak, lekin har so‘rovda render qilish shart emas.
:::
::::

:::: ex oson | Komponent darajasi
Quyidagilar qaysi darajaga tegishli (UI kit, domen, konteyner): `UiDatePicker`, `TaskCard`, `pages/projects/[id].vue`, `ProjectMembersList` (props orqali `members` oladi), `UiConfirmDialog`?
::: ans
UI kit: `UiDatePicker`, `UiConfirmDialog`. Domen: `TaskCard`, `ProjectMembersList` (domen tipini ko‘rsatadi, lekin o‘zi yuklamaydi). Konteyner: `pages/projects/[id].vue`.
:::
::::

:::: ex o‘rta | Feature tuzilmasiga o‘tkazish
Loyiha tur bo‘yicha tuzilgan: `components/` (80 fayl), `composables/` (25), `stores/` (8). Uni feature bo‘yicha tuzilmaga bosqichma-bosqich o‘tkazish rejasini yozing.
::: ans
1) Domenlarni aniqlash: tasks, projects, auth, comments. 2) `components/ui/` ga domenga bog‘liq bo‘lmagan base komponentlarni ajratish. 3) Har sprintda bitta feature: `features/tasks/` yaratib, tegishli komponent, composable, store va API kodni ko‘chirish, `index.ts` public API qo‘shish. 4) Nuxt `components.dirs`/`imports.dirs` sozlash. 5) Linter qoidasi bilan feature ichki fayllariga import’ni taqiqlash. 6) Har qadamdan keyin testlar — katta “big bang” ko‘chirish emas.
:::
::::

:::: ex o‘rta | FSD qoidasi
FSD loyihasida `entities/task/ui/TaskCard.vue` ichida “Vazifani o‘zimga olish” tugmasi kerak, u `features/task-assign` dagi logikani ishlatadi. Nega to‘g‘ridan-to‘g‘ri import qilib bo‘lmaydi va qanday yechiladi?
::: ans
Entities qatlami features’dan pastda — yuqoriga import taqiqlangan (aylanma bog‘liqlik va chegaralar buzilishi). Yechim: `TaskCard` ga slot (`#actions`) qo‘shish; uni yuqoriroq qatlam (widget yoki page) `features/task-assign` dagi `AssignButton` bilan to‘ldiradi. Shunda entity feature’ni bilmaydi.
:::
::::

:::: ex o‘rta | API qatlami
Komponentlarda 30 joyda `$fetch('/api/...')` yozilgan, xato bo‘lsa har joyda boshqacha toast chiqadi. Qatlamli yechimning tuzilmasini (fayllar va ularning vazifasi) tavsiflang.
::: ans
1) `plugins/api.ts` — umumiy `$fetch.create({ baseURL, onResponseError })`: 401 → login’ga, xatoni yagona formatga keltirish. 2) `features/*/api.ts` — endpoint’lar va Zod bilan javobni tekshirish. 3) `features/*/composables/use*.ts` — `useAsyncData`, kesh kaliti, optimistic update. 4) Komponentlar faqat composable chaqiradi. 5) Xato ko‘rsatish — bitta `useErrorToast` yoki error boundary orqali.
:::
::::

:::: ex qiyin | Optimistic update xavfi
`moveTask` optimistic update qiladi. Ikki foydalanuvchi bir vaqtda bitta vazifani turli ustunlarga sudrasa nima bo‘ladi? Arxitekturada buni qanday hal qilasiz?
::: ans
Oxirgi yozuv g‘olib bo‘ladi va birinchi foydalanuvchi eskirgan holatni ko‘radi. Yechim: `version` maydoni bilan optimistic locking — server `version` mos kelmasa 409 Conflict qaytaradi; frontend o‘zgarishni orqaga qaytaradi, yangi ma’lumotni qayta yuklaydi va xabar ko‘rsatadi. Real vaqt kerak bo‘lsa — WebSocket/SSE orqali boshqalarning o‘zgarishlari keshga qo‘llanadi.
:::
::::

:::: ex o‘rta | Monorepo yoki yo‘q
Jamoa: 4 dasturchi. Mahsulot: Nuxt mijoz ilovasi, Nuxt admin panel, NestJS API. Zod sxemalar va UI kit ikki frontendda takrorlanmoqda. Qanday tuzilma taklif qilasiz?
::: ans
pnpm workspaces monorepo: `apps/web`, `apps/admin`, `apps/api`, `packages/shared` (Zod sxemalar, tiplar — frontend va backend birga ishlatadi), `packages/ui` (Nuxt layer: UI kit va dizayn tokenlari). Micro-frontend kerak emas — bitta jamoa, umumiy reliz. Build uchun Turborepo yoki Nx (kesh va faqat o‘zgargan paketlarni build qilish).
:::
::::

:::: ex qiyin | Micro-frontend so‘rovi
Rahbar 6 dasturchili jamoaga “zamonaviy bo‘lishi uchun” micro-frontend arxitekturasini taklif qilmoqda. Qarshi va tarafdor argumentlarni yozing va o‘z tavsiyangizni bering.
::: ans
Tarafdor: mustaqil deploy, texnologiya erkinligi, katta kodni bo‘lish. Qarshi: bitta jamoa — tashkiliy muammo yo‘q; bundle takrorlanishi va sekinlashish; umumiy auth, routing, dizayn tizimini sinxronlash; versiya mosligi; murakkab lokal dev va E2E test. Tavsiya: modulli monolit (feature yoki FSD) + Nuxt Layers; ADR yozish va “jamoalar soni 3+ va reliz sikllari mustaqil bo‘lsa qayta ko‘rib chiqiladi” sharti.
:::
::::

:::: ex oson | Anti-pattern topish
`TaskPage.vue` — 950 qator: 4 ta `$fetch`, 18 ta `ref`, 3 ta modal, filtr holati `ref` da (URL’da emas), drag-and-drop logikasi. Qaysi anti-patternlar bor va birinchi uchta qadam nima?
::: ans
Xudo komponent, to‘g‘ridan-to‘g‘ri `$fetch`, URL holati lokal `ref` da (havolani ulashib bo‘lmaydi, orqaga tugmasi ishlamaydi). Qadamlar: 1) ma’lumot yuklash va mutatsiyalarni `useProjectTasks` composable’ga; 2) filtrni `route.query` ga (5-bob); 3) modal va drag-and-drop’ni alohida komponent/composable’ga ajratish.
:::
::::

:::: ex o‘rta | Xavfsizlik chegarasi
Loyihada admin sahifasi `middleware/admin.ts` bilan himoyalangan: `if (user.role !== 'admin') return navigateTo('/')`. `/api/admin/users` endpoint’i esa faqat login bo‘lganini tekshiradi. Muammo nima?
::: ans
Middleware — faqat UX: oddiy foydalanuvchi endpoint’ga to‘g‘ridan-to‘g‘ri (`curl` yoki DevTools orqali) murojaat qilib, barcha foydalanuvchilar ro‘yxatini oladi (Broken Access Control — OWASP Top 10’da 1-o‘rin). Yechim: server handler’da rolni tekshirish (`requireUserSession` + `role === 'admin'`, aks holda 403), javobdan faqat kerakli maydonlarni qaytarish.
:::
::::

:::: ex qiyin | ADR yozish
Capstone loyihangiz uchun “Holat boshqaruvi: Pinia + Pinia Colada” mavzusida ADR yozing (kontekst, qaror, oqibatlar, ko‘rib chiqilgan muqobil).
::: ans
Namuna: **Kontekst** — server ma’lumoti ko‘p (vazifalar, loyihalar), kesh va invalidatsiya kerak; global mijoz holati kam (user, mavzu). **Qaror** — server holati: Pinia Colada (yoki Nuxt `useAsyncData`), kalitlar `['tasks', projectId]`; global mijoz holati: Pinia setup store; filtrlar: URL. **Oqibatlar** — (+) qayta yuklash va invalidatsiya avtomatik, store’lar kichik; (−) jamoa ikki vositani o‘rganadi. **Muqobil** — hammasi Pinia’da: kesh va eskirishni qo‘lda yozish kerak bo‘lgani uchun rad etildi.
:::
::::

::: q
1. Rendering strategiyasini tanlashda qaysi 4 savol beriladi?
2. Tur bo‘yicha, feature bo‘yicha va FSD tuzilmalari qaysi hajmdagi jamoaga mos?
3. FSD’da import yo‘nalishi qoidasi nima va u nimani oldini oladi?
4. API qatlamida komponent, composable va repository’ning javobgarligi qanday bo‘linadi?
5. Micro-frontend qachon asosli va qachon ortiqcha?
6. Nega avtorizatsiya faqat serverda bo‘lishi kerak?
:::

::: src
- [web.dev: Rendering on the Web](https://web.dev/articles/rendering-on-the-web)
- [Nuxt: Rendering modes](https://nuxt.com/docs/guide/concepts/rendering)
- [Nuxt: Layers](https://nuxt.com/docs/getting-started/layers)
- [Feature-Sliced Design](https://feature-sliced.design/)
- [patterns.dev: Islands Architecture](https://patterns.dev/vanilla/islands-architecture)
- [Martin Fowler: Micro Frontends](https://martinfowler.com/articles/micro-frontends.html)
- [Vue: Composables](https://vuejs.org/guide/reusability/composables.html)
- [pnpm: Workspaces](https://pnpm.io/workspaces)
- [ADR (Architecture Decision Records)](https://adr.github.io/)
- [OWASP Top 10: Broken Access Control](https://owasp.org/Top10/A01_2021-Broken_Access_Control/)
:::
