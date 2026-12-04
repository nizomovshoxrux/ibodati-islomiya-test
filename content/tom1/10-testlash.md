---
num: 10
title: Testlash: Vitest, Vue Test Utils, Playwright
short: Testlash
en: Testing the frontend
zone: navy
zonename: Muhandislik
roadmap: 3- va 31-haftalar · capstone
time: 10–12 soat
versions: Vitest 5.1 · @vue/test-utils 2.6 · @nuxt/test-utils 4.4 · MSW 3.0 · Playwright 1.65
lead: Test — o‘zgartirishdan qo‘rqmaslik uchun vosita. Yaxshi test to‘plami refaktoringni xavfsiz qiladi, xatoni foydalanuvchidan oldin topadi va kodning qanday ishlatilishini hujjatlashtiradi. Bu bobda Vitest, Vue Test Utils, Nuxt test utilitalari, MSW va Playwright’ning ishda ishlatiladigan har bir API’si alohida kartada tushuntiriladi, so‘ng qaysi narsani qaysi darajada testlash kerakligi ko‘riladi.
---

## Test turlari va ularning narxi

::: fig Test qatlamlari: pastdagilar tez va arzon, yuqoridagilar real foydalanuvchiga yaqin
<!--dg:test_layers-->
:::

| Tur | Nimani tekshiradi | Vosita | Tezlik | Qachon |
|---|---|---|---|---|
| **Statik** | Tiplar, xato patternlar | `vue-tsc`, ESLint | Soniyalar | Har saqlashda, CI’da |
| **Unit** | Bitta funksiya, composable, store | Vitest (`node` muhiti) | Millisekundlar | Biznes logika, util’lar, formatlash |
| **Komponent** | Komponent render, props, hodisalar | Vitest + Vue Test Utils / Testing Library; Nuxt’da `mountSuspended` | Tez | UI holatlari: bo‘sh, xato, yuklanmoqda |
| **Integratsion** | Bir nechta qism birga, API mock bilan | Vitest + MSW yoki `registerEndpoint` | O‘rtacha | Sahifa + composable + API qatlami |
| **E2E** | Butun ilova real brauzerda | Playwright | Sekin | Asosiy oqimlar: login, vazifa yaratish, to‘lov |

::: rule Qancha test kerak
Maqsad — foiz emas, ishonch. Amaliy taqsimot: ko‘p unit va komponent testlar (tez, aniq), kamroq integratsion, eng muhim 5–15 ta foydalanuvchi oqimi uchun E2E. Coverage 100% ga intilish ko‘pincha implementation tafsilotlarini testlashga olib keladi.
:::

## Vitest: asoslar

**Vazifasi:** Vite ustida ishlaydigan test runner — loyihangizning `vite.config` va aliaslarini ishlatadi, TypeScript va ESM’ni sozlamasiz tushunadi, Jest bilan deyarli bir xil API. Test fayllari: `*.test.ts` yoki `*.spec.ts`.

::: api describe(nom, fn) · it(nom, fn) / test(…) · expect(qiymat).matcher()
Test tuzilmasi. `describe` — bog‘liq testlarni guruhlaydi, `it` — bitta tekshiriladigan xatti-harakat, `expect` — natijani kutilgan qiymat bilan solishtiradi. Test nomi — **xatti-harakatni** tasvirlaydi (“muddati o‘tgan vazifa — overdue”).

```ts [app/utils/task-utils.test.ts]
import { describe, it, expect } from 'vitest'
import { isOverdue } from './task-utils'

describe('isOverdue', () => {
  const today = '2026-12-01'

  it('muddati o‘tgan va tugallanmagan vazifa — overdue', () => {
    expect(isOverdue({ dueDate: '2026-11-30', status: 'todo' }, today)).toBe(true)   // Arrange-Act-Assert
  })

  it('tugallangan vazifa — overdue emas', () => {
    expect(isOverdue({ dueDate: '2026-11-30', status: 'done' }, today)).toBe(false)
  })

  it.skip('hali yozilmagan holat', () => {})        // vaqtincha o‘tkazib yuborish
  it.todo('vaqt zonasi bilan')                      // reja
})
```

```bash
pnpm vitest              # watch rejim — fayl saqlanganda qayta ishlaydi
pnpm vitest run          # bir marta (CI)
pnpm vitest run task-utils   # nomi bo‘yicha filtrlash
pnpm vitest run --coverage
```

**Tipik xato:** bitta `it` ichida ko‘p narsani tekshirish — birinchi xatoda qolgani bajarilmaydi va nima buzilgani noaniq. Testda `it.only` ni commit qilib qo‘yish — CI’da qolgan testlar ishlamaydi.
:::

::: api it.each(jadval)('nom $maydon', (qator) => …)
Bir xil testni turli kirishlar bilan ishga tushirish — har qator alohida test sifatida ko‘rinadi.

```ts
it.each([
  { dueDate: '2026-11-30', status: 'done', expected: false },   // tugallangan
  { dueDate: null, status: 'todo', expected: false },            // muddat yo‘q
  { dueDate: '2026-12-01', status: 'todo', expected: false },    // bugun — hali emas
  { dueDate: '2026-11-30', status: 'todo', expected: true },
] as const)('$status, $dueDate → $expected', ({ expected, ...task }) => {
  expect(isOverdue(task, '2026-12-01')).toBe(expected)
})
```

**Qachon:** chegaraviy holatlar ro‘yxati, validatsiya qoidalari, formatlash funksiyalari.
:::

::: api toBe · toEqual · toMatchObject · toContain · toThrow · resolves / rejects
Eng ko‘p ishlatiladigan matcher’lar.

| Matcher | Ishlatilishi |
|---|---|
| `toBe(x)` | Primitivlar, aynan shu havola (`Object.is`) |
| `toEqual(obj)` / `toStrictEqual` | Obyekt va massiv tarkibi (strict — `undefined` maydonlar va klasslarni ham) |
| `toMatchObject({ … })` | Obyektning bir qismi |
| `toContain(x)`, `toHaveLength(n)` | Massiv va satr |
| `toBeNull()`, `toBeUndefined()`, `toBeTruthy()` | Bo‘sh qiymatlar |
| `toThrow(/xabar/)` | Xato tashlanishi (funksiyani o‘rab: `expect(() => f()).toThrow()`) |
| `await expect(p).resolves.toEqual(…)` / `.rejects.toThrow()` | Promise natijasi — **await shart** |
| `toHaveBeenCalledWith(…)`, `toHaveBeenCalledTimes(n)` | Mock chaqiruvlari |
| `expect.any(String)`, `expect.objectContaining({…})` | Moslashuvchan solishtirish |
| `.not.` | Inkor: `expect(x).not.toBe(y)` |

```ts
expect(createTask('Dizayn')).toMatchObject({ title: 'Dizayn', status: 'todo', id: expect.any(String) })
expect(() => parsePriority('x')).toThrow(/noto‘g‘ri/)
await expect(api.update('t1', { version: 0 })).rejects.toMatchObject({ statusCode: 409 })
```

**Tipik xato:** obyektlarni `toBe` bilan solishtirish — ikki xil obyekt, test yiqiladi. `toEqual`. `resolves`/`rejects` dan oldin `await` ni unutish.
:::

::: api vi.fn() · vi.spyOn(obj, 'metod') · mockReturnValue · mockResolvedValue
**Mock funksiya** — chaqiruvlarni yozib boradigan va kerakli qiymatni qaytaradigan soxta funksiya. `spyOn` — mavjud metodni kuzatadi (va xohlasangiz almashtiradi).

```ts
import { vi } from 'vitest'

const onSave = vi.fn()                                       // bo‘sh mock
onSave('t1')
expect(onSave).toHaveBeenCalledWith('t1')

const load = vi.fn().mockResolvedValue({ data: [], meta: { nextCursor: null } })   // async javob
const fail = vi.fn().mockRejectedValue(new Error('500'))
const id = vi.fn().mockReturnValueOnce('a').mockReturnValueOnce('b')

const spy = vi.spyOn(console, 'error').mockImplementation(() => {})   // log’larni jim qilish
expect(spy).toHaveBeenCalledTimes(1)
spy.mockRestore()
```

**Qachon:** callback props’ni tekshirish, tarmoq va vaqtga bog‘liq funksiyalarni almashtirish.

**Tipik xato:** Vitest 5 da `clearMocks` standart holatda yoqilgan — mock chaqiruvlari har testdan oldin tozalanadi; testlar orasida chaqiruvlar soniga tayanmang.
:::

::: api vi.mock('modul', () => ({ … })) · vi.mocked(fn)
Butun modulni soxta versiya bilan almashtiradi — test qilinayotgan kod import qilgan modul ham almashadi. Vitest 5 da faqat **fayl yuqori darajasida** yoziladi (u import’lardan oldin ko‘tariladi).

```ts
import { vi, it, expect } from 'vitest'
import { createTaskApi } from '~/features/tasks/api'
import { useProjectTasks } from './useProjectTasks'

vi.mock('~/features/tasks/api', () => ({
  createTaskApi: vi.fn(() => ({ list: vi.fn().mockResolvedValue({ data: [], meta: { nextCursor: null } }) })),
}))

it('bo‘sh ro‘yxat', async () => {
  vi.mocked(createTaskApi).mockReturnValueOnce({ list: vi.fn().mockResolvedValue({ data: [{ id: 't1' }], meta: { nextCursor: null } }) } as any)
  // …
})
```

**Qachon:** tashqi modul (SDK, analytics, vaqt) — tarmoq so‘rovlari uchun esa MSW afzal (pastda): kod o‘zgarishsiz, haqiqiy `fetch` bilan.

**Tipik xato:** o‘z ichki modullaringizni ko‘p mock qilish — test faqat mock’ni tekshiradi va refaktoringda sinadi.
:::

::: api vi.useFakeTimers() · vi.advanceTimersByTime(ms) · vi.setSystemTime(sana) · vi.useRealTimers()
Taymerlar va joriy vaqtni boshqarish: `setTimeout`, `setInterval`, `Date.now()` (Vitest 5 da Temporal ham) — haqiqiy kutishsiz.

```ts
import { beforeEach, afterEach, it, expect, vi } from 'vitest'

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-01T09:00:00Z')) })
afterEach(() => { vi.useRealTimers() })

it('debounce 300 ms dan keyin qidiradi', () => {
  const search = vi.fn()
  const debounced = debounce(search, 300)
  debounced('dizayn')
  vi.advanceTimersByTime(299); expect(search).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1);   expect(search).toHaveBeenCalledWith('dizayn')
})
```

**Qachon:** debounce/throttle, polling, muddat hisoblari, “3 daqiqa oldin” matnlari.

**Tipik xato:** `useRealTimers` ni qaytarmaslik — keyingi testlarda `await` va Promise’lar “osilib” qoladi.
:::

::: api beforeEach(fn) · afterEach(fn) · beforeAll(fn) · afterAll(fn)
Har testdan oldin/keyin (yoki fayldagi barcha testlardan oldin/keyin bir marta) ishlaydigan tayyorlov va tozalash.

```ts
beforeAll(() => server.listen())                 // bir marta: MSW server
beforeEach(() => setActivePinia(createPinia()))  // har test — toza store
afterEach(() => server.resetHandlers())          // test ichidagi o‘zgarishlarni bekor qilish
afterAll(() => server.close())
```

**Qachon:** har test mustaqil bo‘lishi uchun umumiy holatni qayta yaratish.
:::

::: warn Vitest 5 dagi o‘zgarishlar — eski testlar sinishi mumkin
- `clearMocks` endi **standart holatda yoqilgan**: har testdan oldin mock chaqiruvlari tozalanadi.
- `await` qilinmagan `resolves`/`rejects` va `toMatchFileSnapshot` endi testni **yiqitadi** (oldin faqat ogohlantirish edi).
- `vi.mock` faqat fayl yuqori darajasida; `expect.poll` muddat ichida natija bermasa reject qiladi; fake timer’lar Temporal API’ni ham mock qiladi.
- Hisobotlar `.vitest/` papkasiga yoziladi; talab: Node 22.12+ va Vite 6.4+.
:::

## Composable va store’ni testlash

Composable — oddiy funksiya, shuning uchun komponentsiz testlanadi. Lifecycle hook yoki `inject` ishlatsa, uni vaqtinchalik komponent yoki `effectScope` ichida chaqirish kerak.

```ts [app/composables/useTaskFilters.test.ts]
import { describe, it, expect } from 'vitest'
import { nextTick } from 'vue'
import { useTaskFilters } from './useTaskFilters'

const tasks = [
  { id: '1', title: 'Dizayn', status: 'todo', priority: 1 },
  { id: '2', title: 'API', status: 'done', priority: 2 },
] as Task[]

it('status bo‘yicha filtrlaydi va filtr o‘zgarsa qayta hisoblaydi', async () => {
  const { status, filtered } = useTaskFilters(() => tasks)
  expect(filtered.value).toHaveLength(2)
  status.value = 'done'
  await nextTick()
  expect(filtered.value.map(t => t.id)).toEqual(['2'])
})
```

::: api setActivePinia(createPinia()) · createTestingPinia({ initialState, stubActions })
Pinia store’ni testlash. Unit testda — har test uchun yangi Pinia. Komponent testida — `@pinia/testing` dagi `createTestingPinia`: boshlang‘ich holat beriladi, action’lar avtomatik mock bo‘ladi.

```ts [app/stores/auth.test.ts]
import { setActivePinia, createPinia } from 'pinia'
import { beforeEach, it, expect } from 'vitest'
import { useAuthStore } from './auth'

beforeEach(() => setActivePinia(createPinia()))        // har test — toza store

it('logout foydalanuvchini tozalaydi', () => {
  const auth = useAuthStore()
  auth.user = { id: 'u1', name: 'Ali', role: 'member' }
  auth.logout()
  expect(auth.user).toBeNull()
  expect(auth.isLoggedIn).toBe(false)
})
```

```ts
import { createTestingPinia } from '@pinia/testing'
const wrapper = mount(TaskBoard, {
  global: { plugins: [createTestingPinia({ initialState: { board: { tasks: [task] } }, createSpy: vi.fn })] },
})
const board = useBoardStore()
await wrapper.get('[data-testid="move"]').trigger('click')
expect(board.move).toHaveBeenCalledWith('t1', 'done')          // action — mock
```
:::

## Komponent testlari

**Asosiy tamoyil:** komponentni foydalanuvchi ko‘rgandek testlang — matn, rol, label orqali; ichki `ref` yoki metod nomlari orqali emas. Shunda refaktoring testni sindirmaydi.

::: api mount(Komponent, { props, slots, global }) ¦ @vue/test-utils 2.6
Komponentni test muhitida (happy-dom/jsdom) render qiladi va `wrapper` qaytaradi.

| Opsiya | Ma’nosi |
|---|---|
| `props` | Props |
| `slots: { default: 'Matn', footer: '<b>…</b>' }` | Slot kontenti |
| `global.plugins` | Pinia, router, i18n |
| `global.stubs` | Bola komponentlarni soxta bilan almashtirish (`{ HeavyChart: true }`) |
| `global.provide` | `inject` uchun qiymatlar |
| `attachTo: document.body` | Fokus va hodisalar haqiqiy DOM’da kerak bo‘lsa |

```ts [app/components/TaskCard.test.ts]
import { mount } from '@vue/test-utils'
import { it, expect } from 'vitest'
import TaskCard from './TaskCard.vue'

const task: Task = { id: 't1', projectId: 'p1', title: 'Login sahifasi', description: null,
  status: 'todo', priority: 1, assigneeId: null, dueDate: '2026-11-30', createdAt: '', version: 1 }

it('sarlavha va muddati o‘tgan belgisini ko‘rsatadi', () => {
  const wrapper = mount(TaskCard, { props: { task, today: '2026-12-01' } })
  expect(wrapper.text()).toContain('Login sahifasi')
  expect(wrapper.find('[data-testid="overdue"]').exists()).toBe(true)
})
```

**Tipik xato:** `shallowMount` ni standart qilish — bola komponentlar stub bo‘ladi va integratsiya xatolari ko‘rinmaydi.
:::

::: api wrapper.get(sel) · find(sel) · findAll(sel) · text() · html() · attributes()
Element qidirish va o‘qish. `get` — topilmasa testni darhol yiqitadi (aniq xato xabari); `find` — `exists()` bilan tekshirish uchun.

```ts
wrapper.get('button[aria-label="Bajarildi deb belgilash"]')   // bo‘lishi shart
wrapper.find('[data-testid="overdue"]').exists()              // bormi?
wrapper.findAll('li').length                                   // nechta
wrapper.get('a').attributes('href')                            // atribut
wrapper.findComponent(UiBadge).props('variant')                // bola komponent props’i
```

**Tipik xato:** CSS klasslari bo‘yicha qidirish (`.btn-primary`) — dizayn o‘zgarsa test sinadi. Rol, `aria-label` yoki `data-testid` barqarorroq.
:::

::: api await el.trigger('click') · await el.setValue(qiymat) · wrapper.emitted('hodisa') · await wrapper.setProps({…})
Foydalanuvchi harakatini simulyatsiya qilish va natijani tekshirish. `trigger` va `setValue` Promise qaytaradi — DOM yangilanishini kutish uchun `await`.

```ts
it('“Bajarildi” bosilganda status-change hodisasini chiqaradi', async () => {
  const wrapper = mount(TaskCard, { props: { task } })
  await wrapper.get('button[aria-label="Bajarildi deb belgilash"]').trigger('click')
  expect(wrapper.emitted('status-change')?.[0]).toEqual(['t1', 'done'])
})

it('sarlavha kiritilib Enter bosilsa submit', async () => {
  const wrapper = mount(TaskTitleInput, { props: { modelValue: '' } })
  await wrapper.get('input').setValue('Yangi')
  await wrapper.get('input').trigger('keydown', { key: 'Enter' })
  expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['Yangi'])
  expect(wrapper.emitted('submit')).toHaveLength(1)
})

it('XSS: sarlavhadagi HTML bajarilmaydi', () => {
  const evil = { ...task, title: '<img src=x onerror="alert(1)">' }
  const wrapper = mount(TaskCard, { props: { task: evil } })
  expect(wrapper.find('img').exists()).toBe(false)          // matn sifatida chiqadi
  expect(wrapper.text()).toContain('<img src=x')
})
```

**Tipik xato:** `await` siz `trigger` — keyingi `expect` eski DOM’ni ko‘radi. Asinxron ma’lumot uchun `await flushPromises()` (`@vue/test-utils`).
:::

::: api render(C, opts) · screen.getByRole(rol, { name }) · getByLabelText · userEvent ¦ @testing-library/vue
**Testing Library** — elementlarni foydalanuvchi kabi topadi: rol va ko‘rinadigan nom, label, matn. Bir vaqtda accessibility’ni ham tekshiradi: label’siz input’ni topib bo‘lmaydi.

```ts
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'

it('forma bo‘sh sarlavhada xato ko‘rsatadi', async () => {
  render(TaskForm)
  await userEvent.click(screen.getByRole('button', { name: 'Saqlash' }))
  expect(screen.getByText('Sarlavha majburiy')).toBeTruthy()
  await userEvent.type(screen.getByLabelText('Sarlavha'), 'Dizayn')
  expect(screen.queryByText('Sarlavha majburiy')).toBeNull()   // query* — yo‘q bo‘lishi mumkin
})
```

| Qidiruv | Qachon |
|---|---|
| `getByRole('button', { name })` | Birinchi tanlov — tugma, havola, sarlavha, checkbox |
| `getByLabelText('Sarlavha')` | Forma maydonlari |
| `getByText('…')` | Oddiy matn |
| `queryBy…` | Element **yo‘qligini** tekshirish (`null` qaytaradi) |
| `findBy…` | Asinxron paydo bo‘ladigan element (Promise) |
:::

## Nuxt loyihasida testlash

`@nuxt/test-utils` testlarni haqiqiy Nuxt muhitida ishlatadi: auto-import, plaginlar, `useFetch`, `useState`, router. Testlar project’larga ajratiladi: tez `unit` (node), Nuxt muhitidagi `nuxt` va `e2e`.

```ts [vitest.config.ts]
import { defineConfig } from 'vitest/config'
import { defineVitestProject } from '@nuxt/test-utils/config'

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['test/unit/**/*.test.ts'], environment: 'node' } },
      await defineVitestProject({
        test: { name: 'nuxt', include: ['test/nuxt/**/*.test.ts'], environment: 'nuxt' },
      }),
      { test: { name: 'e2e', include: ['test/e2e/**/*.test.ts'], environment: 'node' } },
    ],
  },
})
```

::: api await mountSuspended(Komponent, { props, route }) ¦ @nuxt/test-utils 4
Komponentni **Nuxt kontekstida** mount qiladi va asinxron `setup` (masalan, `await useFetch(...)`) tugashini kutadi. `route` — sahifa qaysi URL’da ochilganini belgilaydi.

```ts [test/nuxt/project-page.test.ts]
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { it, expect } from 'vitest'
import ProjectPage from '~/pages/projects/[projectId]/index.vue'

it('loyiha vazifalarini ko‘rsatadi', async () => {
  const page = await mountSuspended(ProjectPage, { route: '/projects/p_1' })
  expect(page.text()).toContain('Dizayn')
})
```

**Qachon:** `useFetch`, `useRoute`, `useState`, auto-import ishlatadigan komponent va sahifalar. `renderSuspended` — xuddi shu, Testing Library uslubida.

**Tipik xato:** Nuxt komponentini oddiy `mount` bilan testlash — `useFetch is not defined` yoki kontekst xatolari.
:::

::: api registerEndpoint(url, handler | { method, handler })
Test uchun **soxta server endpoint** — `$fetch` va `useFetch` uni haqiqiy API o‘rniga chaqiradi.

```ts
import { registerEndpoint } from '@nuxt/test-utils/runtime'

registerEndpoint('/api/tasks', () => ([{ id: 't1', title: 'Dizayn', status: 'todo' }]))
registerEndpoint('/api/tasks', {
  method: 'POST',
  handler: async event => ({ id: 't2', ...(await readBody(event)) }),
})
```

**Qachon:** Nuxt muhitidagi komponent/sahifa testlarida backend’siz ishlash.
:::

::: api mockNuxtImport('nom', () => soxtaFn) · mockComponent('Nom', () => …)
Auto-import qilingan composable yoki komponentni soxta versiya bilan almashtirish (fayl yuqori darajasida).

```ts
import { mockNuxtImport, mockComponent } from '@nuxt/test-utils/runtime'

mockNuxtImport('useUserSession', () => () => ({
  loggedIn: ref(true),
  user: ref({ id: 'u1', role: 'member' }),
}))
mockComponent('BurndownChart', async () => {
  const { h } = await import('vue')
  return { setup: () => () => h('div', { 'data-testid': 'chart-stub' }) }
})
```

**Qachon:** autentifikatsiya, vaqt, og‘ir komponentlar (grafik, xarita) — test mavzusiga aloqasi yo‘q qismlarni olib tashlash.

**Tipik xato:** har test uchun boshqacha qiymat kerak bo‘lsa — `vi.hoisted` bilan mock funksiyani tashqariga chiqarib, testda `mockReturnValue` bilan o‘zgartiring.
:::

| `@nuxt/test-utils/e2e` | Vazifasi |
|---|---|
| `await setup({ rootDir, browser })` | Ilovani build qilib, haqiqiy server ishga tushiradi |
| `await $fetch('/')` | Server render qilgan HTML yoki API javobi |
| `await createPage('/projects')` | Playwright sahifasi |

## API’ni mock qilish: MSW

**Vazifasi:** tarmoq darajasida so‘rovlarni ushlab, soxta javob qaytarish. Kod o‘zgarmaydi — `fetch` haqiqiy ishlaydi, faqat javob MSW’dan keladi. Bir xil handler’lar testlarda (Node), brauzerda (dev’da backend’siz ishlash) va Storybook’da ishlatiladi.

::: api http.get(url, resolver) · http.post · http.patch · HttpResponse.json(data, { status }) ¦ MSW 3
**Handler** — qaysi so‘rovga qanday javob berishni tasvirlaydi. `resolver` — `{ request, params, cookies }` oladi va `HttpResponse` qaytaradi.

```ts [test/mocks/handlers.ts]
import { http, HttpResponse, delay } from 'msw'

export const handlers = [
  http.get('/api/projects/:id/tasks', ({ params }) =>
    HttpResponse.json({ data: [{ id: 't1', projectId: params.id, title: 'Dizayn', status: 'todo' }], meta: { nextCursor: null } })),

  http.patch('/api/tasks/:id', async ({ request }) => {
    const body = await request.json() as { version: number }
    if (body.version !== 1) return HttpResponse.json({ message: 'Conflict' }, { status: 409 })
    await delay(50)
    return HttpResponse.json({ id: 't1', status: 'done', version: 2 })
  }),

  http.get('/api/me', () => new HttpResponse(null, { status: 401 })),
]
```

**Qachon:** komponent, composable va sahifa testlari — haqiqiy HTTP klient bilan; xato holatlarini (401, 409, 500, sekin tarmoq) sinash.
:::

::: api setupServer(...handlers) · server.listen() · server.use(…) · server.resetHandlers()
Node’da (Vitest) handler’larni faollashtiradi. `server.use` — **bitta test** uchun vaqtinchalik handler (xato holati); `resetHandlers` — ularni bekor qiladi.

```ts [test/setup.ts]
import { setupServer } from 'msw/node'
import { beforeAll, afterEach, afterAll } from 'vitest'
import { handlers } from './mocks/handlers'

export const server = setupServer(...handlers)
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))   // MSW 3: oldingi onUnhandledRequest
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
```

```ts
it('server 500 qaytarsa xato holati ko‘rsatiladi', async () => {
  server.use(http.get('/api/projects/:id/tasks', () => HttpResponse.json({ message: 'boom' }, { status: 500 })))
  const page = await mountSuspended(ProjectPage, { route: '/projects/p_1' })
  expect(page.text()).toContain('Xatolik yuz berdi')
})
```

**Tipik xato:** mock qilinmagan so‘rovlarni jim o‘tkazib yuborish — test haqiqiy tarmoqqa chiqadi yoki kutilmagan natija beradi. `onUnhandledFrame: 'error'` ularni darhol ko‘rsatadi.
:::

::: new MSW 3.0 — 2026-yil 28-sentyabr
Faqat ESM, Node 22+, TypeScript 5.9+. `onUnhandledRequest` → `onUnhandledFrame`; WebSocket hodisasi `connection` → `websocket:connection`; Node’da cookie’lar boshqarilmaydi (resolver’dagi `cookies` argumenti ishlatiladi). Yangi: sahifa navigatsiyasi va forma yuborishni ushlash, Vite plagini, `msw/utils`.
:::

## E2E: Playwright

**Vazifasi:** ilovani haqiqiy brauzerlarda (Chromium, Firefox, WebKit) foydalanuvchi kabi boshqarish: sahifa ochish, bosish, yozish, natijani tekshirish. Elementlar tayyor bo‘lishini o‘zi kutadi (auto-waiting) — `sleep` kerak emas.

::: api test('nom', async ({ page }) => …) · page.goto(url) · test.describe · test.beforeEach
E2E test tuzilmasi. Har test **yangi, toza brauzer konteksti** oladi (cookie, storage — alohida). `page` — brauzer sahifasi.

```ts [test/e2e/tasks.spec.ts]
import { test, expect } from '@playwright/test'

test.describe('Vazifalar', () => {
  test.beforeEach(async ({ page }) => { await page.goto('/projects/p_1') })

  test('foydalanuvchi vazifa yaratadi va bajarildi deb belgilaydi', async ({ page }) => {
    await page.getByRole('button', { name: 'Yangi vazifa' }).click()
    await page.getByLabel('Sarlavha').fill('Hisobotni tayyorlash')
    await page.getByRole('button', { name: 'Saqlash' }).click()

    const card = page.getByRole('article').filter({ hasText: 'Hisobotni tayyorlash' })
    await expect(card).toBeVisible()
    await card.getByRole('button', { name: 'Bajarildi deb belgilash' }).click()
    await expect(card.getByText('Bajarildi')).toBeVisible()
  })
})
```

```bash
pnpm exec playwright test                 # hammasi
pnpm exec playwright test --ui            # interaktiv rejim
pnpm exec playwright test tasks --debug   # qadam-baqadam
pnpm exec playwright codegen localhost:3000   # harakatlarni yozib kod generatsiya
```
:::

::: api page.getByRole · getByLabel · getByText · getByTestId · locator.filter({ hasText })
**Locator** — elementni topish usuli (darhol emas, ishlatilganda qidiriladi va kutiladi). Foydalanuvchi ko‘radigan narsalar bo‘yicha — barqaror.

| Locator | Qachon |
|---|---|
| `getByRole('button', { name: 'Saqlash' })` | Birinchi tanlov |
| `getByLabel('Email')` | Forma maydonlari |
| `getByText('Vazifa yaratildi')` | Matn |
| `getByTestId('kanban-column-todo')` | Boshqa usul bo‘lmasa (`data-testid`) |
| `.filter({ hasText: '…' })`, `.nth(0)`, `.first()` | Bir nechtasidan tanlash |
| `locator.getByRole(…)` | Element ichida qidirish |

```ts
await page.getByLabel('Email').fill('ali@app.uz')
await page.getByRole('combobox', { name: 'Holat' }).selectOption('done')
await page.getByRole('checkbox', { name: 'Faqat menga' }).check()
await page.getByRole('row').filter({ hasText: 'Dizayn' }).getByRole('button', { name: 'O‘chirish' }).click()
```

**Tipik xato:** uzun CSS/XPath selektorlar (`div > ul li:nth-child(3) .btn`) — dizayn o‘zgarsa sinadi.
:::

::: api await expect(locator).toBeVisible() · toHaveText · toHaveURL · toHaveCount · toHaveScreenshot
**Web-first assertions** — shart bajarilguncha (standart 5 s) avtomatik qayta tekshiradi. Shuning uchun `waitForTimeout` kerak emas.

```ts
await expect(page).toHaveURL(/\/projects\/p_1/)
await expect(page.getByRole('status')).toHaveText('Saqlandi')
await expect(page.getByRole('article')).toHaveCount(3)
await expect(page.getByRole('button', { name: 'Saqlash' })).toBeDisabled()
await expect(page).toHaveScreenshot('board.png')            // vizual regressiya
```

**Tipik xato:** `expect(await locator.textContent()).toBe(...)` — bir marta o‘qiydi va qayta urinmaydi; flaky testlarning eng ko‘p sababi.
:::

::: api defineConfig({ use: { baseURL, trace, storageState }, projects, webServer })
`playwright.config.ts` — brauzerlar, qurilmalar, umumiy sozlamalar va ilovani test oldidan ishga tushirish.

```ts [playwright.config.ts]
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'test/e2e',
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  use: { baseURL: 'http://localhost:3000', trace: 'on-first-retry' },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    { name: 'chromium', use: { ...devices['Desktop Chrome'], storageState: 'test/.auth/user.json' }, dependencies: ['setup'] },
    { name: 'mobile', use: { ...devices['Pixel 7'], storageState: 'test/.auth/user.json' }, dependencies: ['setup'] },
  ],
  webServer: { command: 'pnpm build && pnpm preview', url: 'http://localhost:3000', reuseExistingServer: !process.env.CI },
})
```

| Sozlama | Ma’nosi |
|---|---|
| `storageState` + `setup` project | Bir marta login, cookie’lar faylga saqlanadi va hamma testlarda qayta ishlatiladi |
| `trace: 'on-first-retry'` | Yiqilgan test qayta urinilganda trace yoziladi (`show-trace`) |
| `webServer` | Testdan oldin ilovani ishga tushirish |
| `projects` | Har brauzer/qurilma uchun alohida ishga tushirish |
:::

::: api page.route('**/api/**', route => route.fulfill(…) | route.abort())
Brauzer darajasida tarmoqni ushlash: javobni almashtirish, xato yoki sekinlikni simulyatsiya qilish.

```ts
test('server ishlamasa xato xabari', async ({ page }) => {
  await page.route('**/api/projects/*/tasks', route => route.fulfill({ status: 500, json: { message: 'boom' } }))
  await page.goto('/projects/p_1')
  await expect(page.getByText('Xatolik yuz berdi')).toBeVisible()
})
```

**Qachon:** backend’ga bog‘liq bo‘lmagan UI holatlari, uchinchi tomon xizmatlarini (to‘lov, xarita) o‘chirish.
:::

::: sec Testlardagi maxfiy ma’lumotlar
`storageState` fayli (`test/.auth/user.json`) haqiqiy sessiya cookie’sini saqlaydi — uni `.gitignore` ga qo‘shing. Test foydalanuvchisi parollari — CI secret’larida, kodda emas. E2E testlarni production ma’lumotlariga qarshi ishlatmang; alohida test muhiti va test akkauntlari bo‘lsin. Trace va video fayllarida ham token va shaxsiy ma’lumot bo‘lishi mumkin — artefaktlarni ommaviy qilmang.
:::

```ts
test('security headerlar o‘rnatilgan', async ({ request }) => {
  const res = await request.get('/')
  expect(res.headers()['content-security-policy']).toContain("object-src 'none'")
  expect(res.headers()['x-content-type-options']).toBe('nosniff')
})
```

::: rare
Vitest: snapshot testlar (`toMatchSnapshot`, `toMatchInlineSnapshot` — faqat kichik barqaror chiqishlar uchun), browser mode, benchmark (`bench`), type testlar (`expectTypeOf`). Playwright: komponent testlari, API testlari (`request` fixture’dan tashqari), Playwright Agents, sharding. [Vitest](https://vitest.dev/guide/) · [Playwright](https://playwright.dev/docs/intro)
:::

## CI’da testlar

::: fig Merge request uchun test pipeline’i: tezdan sekinga
<!--dg:test_ci-->
:::

```yaml [.github/workflows/ci.yml]
jobs:
  check:
    runs-on: ubuntu-latest
    permissions: { contents: read }              # minimal ruxsat (9-bob)
    steps:                                       # production’da action’larni commit SHA bilan pin qiling
      - uses: actions/checkout@v5
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v5
        with: { node-version: 26, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint && pnpm typecheck
      - run: pnpm vitest run --coverage
      - run: pnpm exec playwright install --with-deps chromium
      - run: pnpm exec playwright test --project=chromium
      - uses: actions/upload-artifact@v4
        if: failure()
        with: { name: playwright-report, path: playwright-report/ }
```

## Nimani testlash kerak

| Testlang | Testlamang |
|---|---|
| Biznes qoidalari (muddat o‘tganmi, ruxsat bormi, narx hisobi) | Framework’ning o‘zi (`v-if` ishlashini) |
| Foydalanuvchi ko‘radigan natija va hodisalar | Ichki `ref` nomlari, private funksiyalar |
| Chegaraviy holatlar: bo‘sh ro‘yxat, xato, 409, uzun matn | Har CSS klassi |
| Xavfsizlik: XSS qatori matn bo‘lib chiqishi, 401/403, redirect | Uchinchi tomon kutubxonasining ichki ishlashi |
| Regressiya: topilgan har bug uchun test | Katta snapshot’lar (hech kim o‘qimaydi) |

## Tipik xatolar

| Xato | Natija | To‘g‘risi |
|---|---|---|
| Implementation tafsilotini testlash (`wrapper.vm.internalState`) | Har refaktoringda test sinadi | Ko‘rinadigan natija va hodisalar |
| `await` unutilgan (`trigger`, `nextTick`, `resolves`) | Test doim “o‘tadi” yoki tasodifan yiqiladi | Har async amaldan keyin `await`; Vitest 5 endi buni ushlaydi |
| `setTimeout`/`waitForTimeout` bilan kutish | Sekin va beqaror (flaky) testlar | Fake timer’lar; Playwright’da auto-waiting tekshiruvlar |
| Testlar orasida umumiy holat | Tartibga bog‘liq yiqilishlar | `beforeEach` da yangi Pinia, `resetHandlers` |
| Hamma narsani mock qilish | Test faqat mock’ni tekshiradi | Tarmoq chegarasida mock (MSW), ichki modullarni emas |
| CSS selektorlar E2E’da (`.btn-primary > span`) | Dizayn o‘zgarsa sinadi | `getByRole`, `getByLabel`, zarur bo‘lsa `data-testid` |

## Yangiliklar

| Vosita | Holat (2026-dekabr) | Muhim yangilik |
|---|---|---|
| Vitest 5 | 2026-yil 3-sentyabr; 5.1 | Tezlik (53% gacha), browser mode’da Trace View, `vi.when`, ichma-ich project’lar, `vitest doctor`, Temporal mock |
| MSW 3 | 2026-yil 28-sentyabr | ESM-only, navigatsiya va formalarni ushlash, Vite plagini |
| @nuxt/test-utils 4 | 4.4 | `defineVitestProject` bilan project’larga ajratilgan konfiguratsiya |
| Playwright | 1.65 | 1.56 (2025-oktyabr) dan beri **Playwright Agents** — test rejalashtirish, generatsiya va “tuzatish” uchun AI agentlar |

## Mashqlar

:::: ex oson | Test turini tanlang
Qaysi test turi eng mos: 1) `formatDueDate()` funksiyasi; 2) `TaskForm` bo‘sh sarlavhada xato ko‘rsatadi; 3) login → loyiha → vazifa yaratish oqimi; 4) `useProjectTasks` 409 javobda o‘zgarishni orqaga qaytaradi.
::: ans
1) Unit (Vitest, node). 2) Komponent (VTU yoki Testing Library). 3) E2E (Playwright). 4) Integratsion: composable + MSW (yoki `registerEndpoint`) bilan 409 javob.
:::
::::

:::: ex oson | it.each
`priorityLabel(p: 1 | 2 | 3)` funksiyasi `'Yuqori' | 'O‘rta' | 'Past'` qaytaradi. `it.each` bilan test yozing.
::: ans
```ts
it.each([[1, 'Yuqori'], [2, 'O‘rta'], [3, 'Past']] as const)('%i → %s', (p, label) => {
  expect(priorityLabel(p)).toBe(label)
})
```
:::
::::

:::: ex o‘rta | Fake timers
`useAutosave(fn, 2000)` — oxirgi o‘zgarishdan 2 soniya keyin `fn` ni chaqiradi. Uni fake timer’lar bilan testlang: ketma-ket 3 o‘zgarishda `fn` faqat bir marta chaqirilishi kerak.
::: ans
```ts
vi.useFakeTimers()
const fn = vi.fn()
const { touch } = useAutosave(fn, 2000)
touch(); vi.advanceTimersByTime(1000)
touch(); vi.advanceTimersByTime(1000)
touch(); vi.advanceTimersByTime(1999)
expect(fn).not.toHaveBeenCalled()
vi.advanceTimersByTime(1)
expect(fn).toHaveBeenCalledTimes(1)
vi.useRealTimers()
```
:::
::::

:::: ex o‘rta | Emit testi
`TaskStatusSelect` komponenti `v-model` (`modelValue`) bilan ishlaydi. Foydalanuvchi “Bajarildi” variantini tanlaganda `update:modelValue` hodisasi `'done'` bilan chiqishini testlang.
::: ans
```ts
const wrapper = mount(TaskStatusSelect, { props: { modelValue: 'todo' } })
await wrapper.get('select').setValue('done')
expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['done'])
```
:::
::::

:::: ex o‘rta | MSW bilan xato holati
`useProjectTasks` server 500 qaytarganda `error` ni to‘ldirishini va `tasks` bo‘sh massiv bo‘lishini testlang (MSW `server.use` bilan).
::: ans
```ts
server.use(http.get('/api/projects/:id/tasks', () => HttpResponse.json({ message: 'boom' }, { status: 500 })))
const page = await mountSuspended(ProjectPage, { route: '/projects/p_1' })
expect(page.text()).toContain('Xatolik yuz berdi')     // UiErrorState
```
Yoki composable’ni bevosita: `const { error, tasks } = useProjectTasks('p_1'); await flushPromises(); expect(error.value).toBeTruthy(); expect(tasks.value).toEqual([])`.
:::
::::

:::: ex qiyin | Optimistic update testi
`moveTask` optimistic update qiladi va 409 bo‘lsa orqaga qaytaradi. Ikkala holat uchun integratsion test stsenariysini yozing.
::: ans
1) Muvaffaqiyat: MSW `PATCH` → 200; `moveTask('t1','done')` chaqirilgach status darhol `'done'` (await’dan oldin), so‘rovdan keyin ham `'done'`. 2) Konflikt: `server.use(http.patch(..., () => HttpResponse.json({}, { status: 409 })))`; `await expect(moveTask('t1','done')).rejects.toMatchObject({ statusCode: 409 })`; status yana `'todo'`. Har ikkalasida `await` — Vitest 5 await’siz `rejects` ni yiqitadi.
:::
::::

:::: ex o‘rta | Flaky E2E
E2E test ba’zan yiqiladi: `await page.click('.save'); await page.waitForTimeout(1000); expect(await page.textContent('.toast')).toBe('Saqlandi')`. Sabablari va tuzatilgan versiyasi?
::: ans
Qat’iy kutish — server sekin bo‘lsa yetmaydi, tez bo‘lsa vaqt bekorga ketadi; CSS selektorlar mo‘rt; `textContent` qayta urinmaydi. Tuzatilgan: `await page.getByRole('button', { name: 'Saqlash' }).click(); await expect(page.getByRole('status')).toHaveText('Saqlandi')` — auto-retry bilan.
:::
::::

:::: ex o‘rta | Auth setup
Playwright’da har test login sahifasidan o‘tmasligi uchun setup project yozing.
::: ans
```ts
// test/e2e/auth.setup.ts
import { test as setup, expect } from '@playwright/test'
setup('login', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill(process.env.E2E_EMAIL!)
  await page.getByLabel('Parol').fill(process.env.E2E_PASSWORD!)
  await page.getByRole('button', { name: 'Kirish' }).click()
  await expect(page).toHaveURL(/\/app/)
  await page.context().storageState({ path: 'test/.auth/user.json' })
})
```
Konfiguratsiyada `dependencies: ['setup']` va `storageState`; `test/.auth/` — `.gitignore` da; parol — CI secret.
:::
::::

:::: ex qiyin | Xavfsizlik regressiyasi
Izohlar `renderMarkdown` + `v-html` bilan ko‘rsatiladi. XSS himoyasini tekshiradigan kamida 4 ta test holatini yozing.
::: ans
Har biri uchun `const html = renderMarkdown(input)` va DOM’ga qo‘yib tekshirish: 1) `<img src=x onerror=alert(1)>` → `onerror` atributi yo‘q. 2) `[link](javascript:alert(1))` → `href` da `javascript:` yo‘q. 3) `<script>alert(1)</script>` → `<script>` yo‘q. 4) `<svg><animate onbegin=alert(1)>` → SVG olib tashlangan. 5) `<a href="https://x.uz" target="_blank">` → `rel` da `noopener`. 6) Oddiy Markdown (`**qalin**`) → `<strong>` saqlanadi (sanitizatsiya ortiqcha kesmasligi).
:::
::::

:::: ex oson | Nima testlanmaydi
Jamoadoshingiz `expect(wrapper.vm.isOpen).toBe(true)` va 400 qatorli snapshot testlar yozgan. Nima muammo va qanday yozish kerak?
::: ans
`vm.isOpen` — ichki holat: nom o‘zgarsa test sinadi, lekin foydalanuvchi uchun hech narsa o‘zgarmagan. Katta snapshot’ni hech kim o‘qimaydi, har o‘zgarishda “update” qilinadi. To‘g‘risi: `expect(wrapper.find('[role="dialog"]').exists()).toBe(true)` yoki Testing Library’da `getByRole('dialog')`; snapshot — faqat kichik, barqaror chiqishlar uchun (`toMatchInlineSnapshot`).
:::
::::


::: q
1. Unit, komponent, integratsion va E2E testlar nimasi bilan farq qiladi? Har biriga loyihangizdan misol keltiring.
2. `toBe` va `toEqual` farqi nima? `resolves`/`rejects` bilan nega `await` shart?
3. `vi.fn`, `vi.spyOn` va `vi.mock` qachon ishlatiladi? Nega tarmoq uchun MSW afzal?
4. Nega komponentni ichki holat orqali emas, foydalanuvchi ko‘radigan natija orqali testlash kerak?
5. `mountSuspended` oddiy `mount` dan nimasi bilan farq qiladi?
6. Playwright’dagi web-first assertions flaky testlarni qanday kamaytiradi?
7. Vitest 5 ga o‘tishda qaysi o‘zgarishlar eski testlarni sindirishi mumkin?
:::

::: src
- [Vitest documentation](https://vitest.dev/guide/)
- [Vitest 5 announcement (2026-09)](https://v5.cn.vitest.dev/blog/vitest-5)
- [Vue Test Utils](https://test-utils.vuejs.org/)
- [Testing Library: Vue](https://testing-library.com/docs/vue-testing-library/intro/)
- [Nuxt: Testing](https://nuxt.com/docs/getting-started/testing)
- [MSW documentation](https://mswjs.io/docs/)
- [MSW v3.0.0 release notes](https://newreleases.io/project/github/mswjs/msw/release/v3.0.0)
- [Playwright: Writing tests](https://playwright.dev/docs/writing-tests)
- [Playwright: Test agents](https://playwright.dev/docs/test-agents)
- [Pinia: Testing stores](https://pinia.vuejs.org/cookbook/testing.html)
:::
