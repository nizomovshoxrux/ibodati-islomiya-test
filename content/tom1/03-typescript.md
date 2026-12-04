---
num: 3
title: TypeScript: tiplar bilan xavfsiz kod
short: TypeScript
en: Types that catch bugs before users do
zone: blue
zonename: Poydevor
roadmap: 1-hafta
time: 10–12 soat
versions: TypeScript 7.0 (6.0 — Vue tooling uchun) · Zod 4.6
lead: TypeScript xatolarni foydalanuvchidan oldin, kod yozilayotgan paytda topadi. Lekin u faqat kompilyatsiya paytida ishlaydi — runtime’da tiplar yo‘q. Bu bobda kundalik ishda ishlatiladigan har bir tip konstruksiyasi, utility tip va Zod metodi alohida kartada tushuntiriladi, keyin narrowing, generics va “ishonchsiz chegaralarda” runtime validatsiya ko‘riladi.
---

## TypeScript nima qiladi va nima qilmaydi

TypeScript — JavaScript ustiga qo‘shilgan **statik tiplar** tizimi. Kompilyator (`tsc`, `vue-tsc`) kodni tekshiradi, keyin tiplarni **o‘chirib** oddiy JavaScript chiqaradi. Bu ikki muhim xulosaga olib keladi:

::: fig Tiplar build paytida tekshiriladi va o‘chiriladi; runtime’dagi tashqi ma’lumot uchun validatsiya kerak
<!--dg:ts_erasure-->
:::

| TypeScript qiladi | TypeScript qilmaydi |
|---|---|
| Noto‘g‘ri xususiyat, noto‘g‘ri argument, `undefined` ehtimolini ko‘rsatadi | Serverdan kelgan JSON haqiqatan e’lon qilingan shaklda ekanini tekshirmaydi |
| Refactoring’ni xavfsiz qiladi (nom o‘zgartirish, imzo o‘zgarishi) | Runtime’da `as Task` yolg‘on bo‘lsa, xato chiqarmaydi |
| Avtomatik to‘ldirish va hujjat vazifasini bajaradi | Kodni tezlashtirmaydi va kichraytirmaydi |

::: rule Qoida
Ilova **ichidagi** kodga TypeScript tiplari yetarli. Ilovaga **tashqaridan** kiradigan har qanday ma’lumot (API javobi, forma, URL query, `localStorage`, `postMessage`) chegarada runtime validatsiyadan o‘tishi kerak.
:::

## Tiplarni yozish va inference

::: api let x: Tip = qiymat · function f(a: A): R
**Tip annotatsiyasi** — o‘zgaruvchi, parametr yoki qaytariladigan qiymatga tip yozish. **Inference** — TypeScript tipni qiymatdan o‘zi chiqaradi; ko‘p joyda annotatsiya kerak emas.

```ts
let count = 0                     // inference: number — yozish shart emas
let title: string = 'Dizayn'      // ortiqcha, lekin xato emas
const status = 'todo'             // literal tip: 'todo' (const o‘zgarmaydi)

function formatTask(task: Task, compact = false): string {   // parametrlar — har doim annotatsiya
  return compact ? task.title : `${task.title} (${task.status})`
}
const items = [] as Task[]        // bo‘sh massiv — tipni ko‘rsatish kerak
const ids: string[] = []          // yoki shunday
```

**Qachon yozish kerak:** funksiya parametrlari (TS ularni chiqara olmaydi), modul eksport qiladigan funksiyalarning qaytish tipi (API kontrakti), bo‘sh massiv va `null` bilan boshlanadigan o‘zgaruvchilar (`ref<Task | null>(null)`).

**Qachon kerak emas:** qiymatdan aniq ko‘rinib turgan lokal o‘zgaruvchilar — ortiqcha annotatsiya shovqin.

**Tipik xato:** `let x = []` — tip `any[]` (yoki noaniq) bo‘ladi; keyin noto‘g‘ri element qo‘shilsa ham xato chiqmaydi.
:::

| Tip | Misol | Izoh |
|---|---|---|
| Primitivlar | `string`, `number`, `boolean`, `bigint`, `symbol` | `String` (katta harf) emas |
| `null`, `undefined` | `string \| null` | `strict` rejimda alohida tiplar |
| Massiv | `Task[]` yoki `Array<Task>` | |
| Tuple | `[number, number]` | qat’iy uzunlik va tartib |
| `void` | `(): void` | funksiya hech narsa qaytarmaydi |

::: api { id: string; title?: string; readonly createdAt: string }
**Obyekt tipi** — obyekt shaklini tasvirlaydi. `?` — ixtiyoriy maydon (`T | undefined`), `readonly` — faqat o‘qish uchun (tip darajasida).

```ts
interface Task {
  readonly id: string
  title: string
  description: string | null       // maydon bor, lekin qiymati null bo‘lishi mumkin
  dueDate?: string                 // maydonning o‘zi bo‘lmasligi mumkin
  labels: string[]
}

const t: Task = { id: 't1', title: 'Dizayn', description: null, labels: [] }   // dueDate yo‘q — ✓
t.id = 'x'                         // ✗ readonly
t.status = 'done'                  // ✗ Task’da status yo‘q — xato yozuvni ushlaydi
```

**Farqi:** `description: string | null` — maydon har doim bor (server `null` yuboradi). `dueDate?: string` — maydon umuman bo‘lmasligi mumkin. API kontraktiga mos tanlang.

**Tipik xato:** hamma maydonni `?` qilish — har foydalanishda `undefined` tekshiruvi kerak bo‘ladi va tip hech narsani kafolatlamaydi.
:::

::: api type Nom = … · interface Nom { … } · interface B extends A
Tipga nom berish. `type` — istalgan tip uchun alias (union, tuple, primitiv, obyekt). `interface` — faqat obyekt shakli; `extends` bilan kengaytiriladi va qayta e’lon qilinsa birlashadi (declaration merging).

```ts
type TaskStatus = 'todo' | 'in_progress' | 'done'      // faqat type bilan
type Point = [x: number, y: number]                     // faqat type bilan

interface Entity { id: string; createdAt: string }
interface Project extends Entity { name: string }        // meros
type Task2 = Entity & { title: string }                  // type’da: intersection (&)

declare global {                                          // faqat interface: kutubxona tipini kengaytirish
  interface Window { __APP_VERSION__: string }
}
```

| | `interface` | `type` |
|---|---|---|
| Obyekt shakli | ✓ | ✓ |
| Union, tuple, primitiv alias | ✗ | ✓ |
| Kengaytirish | `extends` | `&` (intersection) |
| Declaration merging | ✓ | ✗ |
| Mapped, conditional tiplar | ✗ | ✓ |

**Amaliy tanlov:** obyekt shakllari uchun `interface`, qolgan hamma narsa uchun `type` — yoki jamoada bitta qoida. Vue’da `defineProps<Props>()` ikkalasini ham qabul qiladi.
:::

::: api A | B · 'todo' | 'done'
**Union** — qiymat bir nechta tipdan biri. **Literal tip** — aniq qiymat (`'todo'`, `1`, `true`). Ikkalasi birga — cheklangan qiymatlar to‘plami (enum o‘rniga).

```ts
type TaskStatus = 'todo' | 'in_progress' | 'done'
type Priority = 1 | 2 | 3
type Id = string | number

let s: TaskStatus = 'todo'
s = 'archived'                      // ✗ — imlo xatosini ham ushlaydi

function setPriority(p: Priority) { … }
setPriority(4)                      // ✗

function show(id: Id) {
  id.toUpperCase()                  // ✗ — number’da yo‘q; avval toraytirish kerak (narrowing)
}
```

**Qachon:** status, rol, rejim, variant (`'primary' | 'ghost'`) — cheklangan qiymatlar. Union’dagi har tipga xos ishni qilish uchun avval narrowing kerak (pastda).
:::

::: api unknown · any · never
Uch maxsus tip.

| Tip | Ma’nosi | Qachon |
|---|---|---|
| `unknown` | “nimaligi noma’lum” — ishlatishdan oldin tekshirish **shart** | tashqi ma’lumot: `JSON.parse`, `catch (e)`, API javobi |
| `any` | tekshiruvni **o‘chiradi** — hamma narsaga ruxsat | deyarli hech qachon (eski JS kodni bosqichma-bosqich o‘tkazishda) |
| `never` | hech qachon bo‘lmaydigan qiymat | exhaustive tekshiruv, doim xato tashlaydigan funksiya |

```ts
function parseLimit(raw: unknown): number {
  if (typeof raw === 'string' && /^\d+$/.test(raw)) return Number(raw)
  if (typeof raw === 'number' && Number.isInteger(raw)) return raw
  return 20
}

const x: any = 'matn'
x.foo.bar()                        // kompilyatsiyadan o‘tadi, runtime’da yiqiladi
const y: unknown = 'matn'
y.toUpperCase()                    // ✗ — avval: if (typeof y === 'string')

function fail(msg: string): never { throw new Error(msg) }
```

**Tipik xato:** xatoni yo‘qotish uchun `any` qo‘yish — xato yo‘qolmaydi, faqat runtime’ga ko‘chadi. ESLint `@typescript-eslint/no-explicit-any` buni ushlaydi.
:::

::: api (a: A, b?: B) => R · function f(...args: T[]): R
**Funksiya tipi** — parametrlar va qaytariladigan qiymat. Callback va props’dagi funksiyalarni tiplash uchun.

```ts
type OnSelect = (id: string) => void
type Comparator<T> = (a: T, b: T) => number

function sortTasks(tasks: Task[], cmp: Comparator<Task>): Task[] {
  return tasks.toSorted(cmp)
}

function log(message: string, level?: 'info' | 'warn') { … }     // ixtiyoriy parametr
function sum(...nums: number[]): number { return nums.reduce((s, n) => s + n, 0) }

const fetchTask = async (id: string): Promise<Task> => { … }     // async → Promise<T>
```

**Tipik xato:** `Function` tipi — istalgan funksiyani qabul qiladi va argumentlarni tekshirmaydi. Aniq imzo yozing. `void` qaytaradigan callback’dan qiymat kutish.
:::

## Narrowing: tipni toraytirish

**Union** bilan ishlaganda TypeScript tekshiruvlardan keyin tipni **toraytiradi**: `if` bloki ichida qiymat aniqroq tipga ega bo‘ladi.

::: api typeof · instanceof · in · === · truthiness
TypeScript tushunadigan tekshiruvlar.

```ts
function label(due: string | Date | null): string {
  if (due === null) return 'Muddat yo‘q'           // equality → due: string | Date
  if (typeof due === 'string') return due          // typeof → string
  return due.toLocaleDateString('uz-UZ')           // qolgani: Date
}

function message(e: unknown): string {
  if (e instanceof ApiError) return `${e.status}: ${e.message}`   // instanceof
  if (e instanceof Error) return e.message
  return 'Noma’lum xato'
}

type Card = { kind: 'task'; title: string } | { kind: 'note'; body: string }
function text(c: Card) {
  if ('title' in c) return c.title                 // in → { kind: 'task' }
  return c.body
}

function upper(s?: string) {
  if (!s) return ''                                // truthiness → s: string
  return s.toUpperCase()
}
```

**Tipik xato:** truthiness bilan sonni tekshirish: `if (!count)` — `0` ham “yo‘q” bo‘lib qoladi. Sonlar uchun `count == null` yoki `count === undefined`.
:::

::: api type U = { kind: 'a'; … } | { kind: 'b'; … } · switch (u.kind)
**Discriminated union** — har variantda bir xil nomli, lekin har xil literal qiymatli **kalit maydon** (discriminant). `switch` yoki `if` bilan shu maydon tekshirilganda TypeScript aniq variantni biladi.

Yuklash holatini `loading: boolean; error?: string; data?: T` bilan ifodalash “imkonsiz holatlar”ga yo‘l qo‘yadi (`loading: true` va `error` bir vaqtda). Discriminated union buni tip darajasida taqiqlaydi.

```ts
type RemoteData<T> =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'error'; error: string }
  | { state: 'success'; data: T }

function render(r: RemoteData<Task[]>) {
  switch (r.state) {
    case 'idle':    return 'Boshlanmagan'
    case 'loading': return 'Yuklanmoqda…'
    case 'error':   return r.error           // bu yerda faqat error bor
    case 'success': return `${r.data.length} ta vazifa`
    default: {
      const _exhaustive: never = r           // yangi holat qo‘shilsa — kompilyatsiya xatosi
      return _exhaustive
    }
  }
}
```

**Qachon:** holat mashinalari (yuklash, to‘lov, yuklab olish), har xil turdagi elementlar ro‘yxati (bildirishnomalar, faollik lentasi), WebSocket xabarlari.

**Tipik xato:** `default` da `never` tekshiruvini qo‘ymaslik — yangi variant qo‘shilganda unutilgan `case` jim o‘tib ketadi.
:::

::: api function isX(v: unknown): v is X · function assertX(v): asserts v is X
**Type guard** (type predicate) — `true` qaytarsa, TypeScript argumentni `X` deb hisoblaydi. **Assertion funksiya** — shart bajarilmasa xato tashlaydi, keyingi kodda qiymat toraytirilgan.

```ts
function isTask(x: unknown): x is Task {
  return typeof x === 'object' && x !== null && 'id' in x && 'title' in x
}
const items: unknown[] = await loadMixed()
const tasks = items.filter(isTask)              // Task[] — filter ham tushunadi

function assertDefined<T>(v: T, msg = 'Qiymat yo‘q'): asserts v is NonNullable<T> {
  if (v == null) throw new Error(msg)
}
const el = document.querySelector('#app')
assertDefined(el)                               // keyin: Element (null emas)
```

**Qachon:** bir xil tekshiruv ko‘p joyda kerak bo‘lsa; `filter` natijasini toraytirish.

**Tipik xato:** guard ichidagi tekshiruv yolg‘on bo‘lishi — TypeScript guard’ning to‘g‘riligini tekshirmaydi. Murakkab shakllar uchun qo‘lda guard o‘rniga Zod sxemasi ishonchliroq.
:::

::: api qiymat as Tip · qiymat! ¦ ehtiyot bo‘ling
**Type assertion** (`as`) — kompilyatorga “bu qiymat shu tipda, menga ishon” deyish. **Non-null assertion** (`!`) — “bu `null`/`undefined` emas”. Ikkalasi **hech narsani tekshirmaydi**.

```ts
const input = document.querySelector('#title') as HTMLInputElement   // DOM tipini aniqlashtirish
input.value

const id = route.params.id as string             // Vue Router’da params: string | string[]
const task = tasks.find(t => t.id === id)!       // ⚠ topilmasa — runtime’da undefined bilan davom etadi

const data = (await res.json()) as Task[]        // ✗ yolg‘on bo‘lishi mumkin — Zod ishlating
```

**Qachon:** TypeScript bilmaydigan, lekin siz aniq biladigan holat (DOM elementining aniq turi). Iloji bo‘lsa — tekshiruv bilan almashtiring.

**Tipik xato:** API javobi va `JSON.parse` natijasiga `as` qo‘yish; `!` ni har joyda ishlatish — xato tip tizimidan runtime’ga ko‘chadi.
:::

## Generics

**Generic** — tipni parametr sifatida qabul qiladigan funksiya yoki tip. U “har qanday tip”, lekin **bog‘langan**: kiruvchi va chiquvchi tip o‘rtasidagi aloqani saqlaydi.

::: api function f<T>(x: T): T · <T extends Cheklov> · interface Box<T = Default>
Funksiya, interfeys yoki tip uchun tip parametri. Chaqiruvda `T` odatda argumentdan avtomatik aniqlanadi. `extends` — `T` ga cheklov qo‘yadi, `= Default` — standart tip.

```ts
function first<T>(items: readonly T[]): T | undefined {
  return items[0]
}
first(tasks)                    // T = Task → natija: Task | undefined
first(['a', 'b'])               // T = string

function byId<T extends { id: string }>(items: T[]): Map<string, T> {   // T’da id bo‘lishi shart
  return new Map(items.map(i => [i.id, i]))
}
byId(tasks)                     // ✓ Map<string, Task>
byId([1, 2])                    // ✗ number’da id yo‘q

interface Paginated<T> { data: T[]; meta: { nextCursor: string | null } }
type TaskPage = Paginated<Task>

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json() as Promise<T>          // ⚠ T — va’da, kafolat emas (Zod bo‘limiga qarang)
}
const page = await getJson<TaskPage>('/api/tasks')   // T qo‘lda berilgan
```

**Qachon:** qayta ishlatiladigan yordamchi funksiyalar (`groupBy`, `byId`), API klient, composables (`useAsyncState<T>`), generic komponentlar (4-bob: `<script setup generic="T">`).

**Tipik xato:** tip parametri faqat bir joyda ishlatilsa (`function log<T>(x: T): void`), u hech narsani bog‘lamaydi — `unknown` yetarli. `getJson<Task[]>` — tekshiruv emas, faqat tipni e’lon qilish.
:::

## Utility tiplar

Mavjud tipdan yangisini yasash — tiplarni takrorlamaslikning asosiy usuli. Quyidagi misollarda bitta `Task` tipi ishlatiladi:

```ts
interface Task {
  id: string; projectId: string; title: string; description: string | null
  status: 'todo' | 'in_progress' | 'done'; priority: 1 | 2 | 3
  assigneeId: string | null; dueDate: string | null; createdAt: string; version: number
}
```

::: api Partial<T> · Required<T> · Readonly<T>
`Partial` — barcha maydonlarni ixtiyoriy qiladi. `Required` — barchasini majburiy. `Readonly` — barchasini faqat o‘qish uchun. Faqat **1-daraja** ga ta’sir qiladi.

```ts
type TaskPatch = Partial<Task>
const patch: TaskPatch = { status: 'done' }        // ✓ boshqa maydonlar shart emas

interface Options { pageSize?: number; sort?: string }
const DEFAULTS: Required<Options> = { pageSize: 20, sort: 'createdAt' }   // hammasi to‘ldirilishi shart

function show(task: Readonly<Task>) {
  task.title = 'x'                                 // ✗ props kabi o‘zgartirib bo‘lmaydi
}
```

**Qachon:** `Partial` — PATCH so‘rovi, forma qoralamasi, `Object.groupBy` natijasi. `Required` — default sozlamalar. `Readonly` — funksiya argumentni o‘zgartirmasligini kafolatlash.

**Tipik xato:** `Partial<Task>` ni API’ga yuborishda `id` va `version` kabi o‘zgarmasligi kerak bo‘lgan maydonlarga ham ruxsat berib qo‘yish — kerakli maydonlarni `Pick` bilan cheklang.
:::

::: api Pick<T, 'a' | 'b'> · Omit<T, 'a' | 'b'>
`Pick` — faqat ko‘rsatilgan maydonlardan iborat tip. `Omit` — ko‘rsatilganlardan **tashqari** barcha maydonlar.

```ts
type TaskPreview = Pick<Task, 'id' | 'title' | 'status'>        // ro‘yxat uchun qisqa shakl
type CreateTaskInput = Omit<Task, 'id' | 'createdAt' | 'version'>   // server o‘zi beradigan maydonlarsiz

type UpdateTaskInput =
  Partial<Pick<Task, 'title' | 'description' | 'status' | 'priority' | 'dueDate'>>
  & Pick<Task, 'version'>                                        // version majburiy, qolgani ixtiyoriy
```

**Qachon:** DTO’lar (yaratish, yangilash), komponent props’i uchun kerakli qism, API javobining qisqa shakli.

**Tipik xato:** `Omit` da kalit nomini xato yozish xato bermaydi (`Omit<Task, 'idd'>` — jim o‘tadi). `Pick` noto‘g‘ri kalitda xato beradi — shuning uchun mumkin bo‘lsa `Pick` xavfsizroq.
:::

::: api Record<K, V>
Kalitlari `K` tipidagi, qiymatlari `V` tipidagi obyekt.

```ts
type Board = Record<Task['status'], Task[]>
const board: Board = { todo: [], in_progress: [], done: [] }   // uchala kalit shart

const STATUS_LABEL: Record<Task['status'], string> = {
  todo: 'Bajarilishi kerak',
  in_progress: 'Jarayonda',
  done: 'Bajarildi',
}                                                // yangi status qo‘shilsa — shu yerda xato chiqadi

const cache: Record<string, Task> = {}           // istalgan satr kalit
```

**Qachon:** union’ning har qiymati uchun mapping (yorliqlar, ranglar, ikonkalar) — yangi qiymat qo‘shilganda unutilgan joy kompilyatsiyada topiladi.

**Tipik xato:** `Record<string, Task>` dan o‘qilgan qiymatni har doim bor deb hisoblash — `cache['yo‘q']` tip bo‘yicha `Task`, aslida `undefined`. `noUncheckedIndexedAccess` yoqing (pastda) yoki `Map` ishlating.
:::

::: api Exclude<U, X> · Extract<U, X> · NonNullable<T>
Union’lar bilan ishlash. `Exclude` — union’dan `X` ga mos a’zolarni olib tashlaydi. `Extract` — faqat mos a’zolarni qoldiradi. `NonNullable` — `null` va `undefined` ni olib tashlaydi.

```ts
type Status = Task['status']                       // 'todo' | 'in_progress' | 'done'
type OpenStatus = Exclude<Status, 'done'>          // 'todo' | 'in_progress'
type Final = Extract<Status, 'done' | 'archived'>  // 'done'
type AssigneeId = NonNullable<Task['assigneeId']>  // string
```

**Qachon:** union’ning qismi bilan ishlaydigan funksiyalar (`moveToOpen(s: OpenStatus)`), tekshiruvdan keyingi tip.
:::

::: api ReturnType<F> · Parameters<F> · Awaited<T>
Funksiyadan tip olish. `ReturnType` — qaytaradigan tip, `Parameters` — argumentlar tuple’i, `Awaited` — Promise ichidagi tip.

```ts
function useTasks() { const tasks = ref<Task[]>([]); async function load() { … ; return tasks.value }; return { tasks, load } }

type UseTasks = ReturnType<typeof useTasks>         // { tasks: Ref<Task[]>; load: () => Promise<Task[]> }
type LoadResult = Awaited<ReturnType<UseTasks['load']>>   // Task[]
type FetchArgs = Parameters<typeof fetch>           // [input: RequestInfo | URL, init?: RequestInit]
```

**Qachon:** kutubxona tipni eksport qilmagan bo‘lsa, composable natijasini boshqa joyda tiplash, wrapper funksiyalar (`(...args: Parameters<typeof f>)`).
:::

### `keyof`, `typeof` va indexed access

::: api keyof T · typeof qiymat · T['maydon'] · T[number]
`keyof` — obyekt tipi kalitlarining union’i. Tip pozitsiyasidagi `typeof` — **qiymatdan** tip olish. `T['k']` — maydon tipi. `T[number]` — massiv elementi tipi.

```ts
type TaskKey = keyof Task                          // 'id' | 'projectId' | 'title' | …
type TaskId = Task['id']                           // string
type StatusOrNull = Task['status' | 'assigneeId']  // union

const STATUS_LABEL = { todo: 'Bajarilishi kerak', in_progress: 'Jarayonda', done: 'Bajarildi' } as const
type StatusKey = keyof typeof STATUS_LABEL         // 'todo' | 'in_progress' | 'done'
type Label = (typeof STATUS_LABEL)[StatusKey]      // qiymatlar union’i

const PRIORITIES = [1, 2, 3] as const
type Priority = (typeof PRIORITIES)[number]        // 1 | 2 | 3

function getField<T, K extends keyof T>(obj: T, key: K): T[K] { return obj[key] }
getField(task, 'title')                            // string
getField(task, 'titel')                            // ✗ — xato kalit
```

**Qachon:** konstanta obyekt yoki massivdan tip chiqarish (bitta manba), maydon nomini parametr qilib oladigan funksiyalar (saralash ustuni, forma maydoni).
:::

::: api { [K in keyof T]: … } · T extends U ? X : Y
**Mapped type** — boshqa tipning har maydoni uchun yangi tip yasaydi. **Conditional type** — shartga qarab tip tanlaydi (`infer` bilan ichidagi tipni ajratib olish mumkin). Utility tiplar aynan shular bilan yozilgan.

```ts
type FormErrors<T> = { [K in keyof T]?: string }
const errors: FormErrors<CreateTaskInput> = { title: 'Sarlavha majburiy' }

type Nullable<T> = { [K in keyof T]: T[K] | null }

type ElementOf<T> = T extends readonly (infer U)[] ? U : never
type T1 = ElementOf<Task[]>                       // Task
```

**Qachon:** forma xatolari, “har maydon uchun” tiplar. Murakkab conditional tiplar ko‘proq kutubxona yozuvchilari uchun — ilova kodida kamdan-kam kerak.
:::

## `as const`, `satisfies` va `import type`

::: api qiymat as const ¦ TS 3.4
Qiymatni eng **tor** tip bilan belgilaydi: satrlar literal tip, massivlar `readonly` tuple, obyekt maydonlari `readonly` bo‘ladi.

```ts
const statuses = ['todo', 'in_progress', 'done']            // string[]
const STATUSES = ['todo', 'in_progress', 'done'] as const   // readonly ['todo', 'in_progress', 'done']
type Status = (typeof STATUSES)[number]                     // 'todo' | 'in_progress' | 'done'

const ROUTES = { tasks: '/tasks', settings: '/settings' } as const
ROUTES.tasks                                                // tip: '/tasks' (string emas)
```

**Qachon:** konstantalar ro‘yxati, `enum` o‘rniga — runtime’dagi massiv va tip bitta manbadan.

**Tipik xato:** `as const` massivga `push` qilishga urinish — `readonly`.
:::

::: api qiymat satisfies Tip ¦ TS 4.9
Qiymat tipga **mosligini tekshiradi**, lekin qiymatning aniq (tor) tipini saqlab qoladi. `: Tip` annotatsiyasi esa tipni kengaytirib yuboradi.

```ts
type RouteMap = Record<string, string | ((id: string) => string)>

const routes = {
  tasks: '/tasks',
  task: (id: string) => `/tasks/${id}`,
} satisfies RouteMap

routes.task('t1')               // ✓ tip saqlangan — funksiya ekanini biladi
routes.tasks.toUpperCase()      // ✓ satr ekanini biladi

const routes2: RouteMap = { tasks: '/tasks', task: (id: string) => `/tasks/${id}` }
routes2.task('t1')              // ✗ string | (id) => string — avval tekshirish kerak
```

**Qachon:** konfiguratsiya obyektlari, mapping’lar — shakli tekshirilsin, lekin aniq tip yo‘qolmasin. `as const satisfies T` — ikkalasi birga.
:::

::: api import type { T } from '…' · import { type T, f } from '…'
Faqat tipni import qilish. Build’da to‘liq o‘chiriladi — runtime’da modul yuklanmaydi.

```ts
import type { Task } from '#shared/types/task'
import { type Task, TaskSchema } from '#shared/schemas/task'   // aralash
```

**Qachon:** har doim, faqat tip kerak bo‘lsa. `verbatimModuleSyntax: true` buni majburiy qiladi va bundler bilan muammolarni oldini oladi.
:::

| | `enum Status { Todo = 'todo' }` | `type Status = 'todo' \| 'done'` + `as const` obyekt |
|---|---|---|
| Runtime kodi | yaratadi (obyekt) | yo‘q (faqat tip) |
| `erasableSyntaxOnly` / Node type stripping | mos emas | mos |
| JSON bilan ishlash | qiymatni o‘girish kerak | to‘g‘ridan-to‘g‘ri |
| Tavsiya | yangi kodda kerak emas | ✓ |

::: rare
`enum`, `namespace`, function overload’lar, abstract klasslar, dekoratorlar (NestJS’da kerak — 2-tom), template literal tiplar (`` `${Entity}:created` ``), `declare module` (kutubxona tiplarini kengaytirishda), `unique symbol`, variance annotatsiyalari (`in`/`out`). [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html)
:::

## Runtime chegarasi: Zod

**Zod** — runtime’da ma’lumotni tekshiradigan va undan TypeScript tipini chiqaradigan sxema kutubxonasi. Bitta sxema — ham validatsiya, ham tip. 4-versiyadan boshlab tezroq va kichikroq (`zod/mini` — tree-shaking uchun).

::: api z.string() · z.number() · z.boolean() · z.object({…}) · z.array(s) ¦ Zod 4
Sxema quruvchilari. Har biri zanjir metodlari bilan aniqlashtiriladi.

| Quruvchi | Tez-tez ishlatiladigan zanjirlar |
|---|---|
| `z.string()` | `.min(1)`, `.max(200)`, `.trim()`, `.toLowerCase()`, `.regex(re)` |
| `z.email()`, `z.url()`, `z.uuid()` | format tekshiruvlari (Zod 4: yuqori darajadagi funksiyalar) |
| `z.iso.date()`, `z.iso.datetime()` | ISO sana va vaqt satri |
| `z.number()` | `.int()`, `.min(0)`, `.max(100)`, `.positive()` |
| `z.boolean()`, `z.date()` | |
| `z.array(S)` | `.min(1)`, `.max(10)`, `.nonempty()` |
| `z.object({...})` | `.strict()` — noma’lum maydonlarni rad etish |

```ts [shared/schemas/task.ts]
import { z } from 'zod'

export const TaskSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  title: z.string().min(1).max(200),
  description: z.string().nullable(),
  status: z.enum(['todo', 'in_progress', 'done']),
  priority: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  assigneeId: z.string().nullable(),
  dueDate: z.iso.date().nullable(),
  createdAt: z.iso.datetime(),
  version: z.number().int(),
  labels: z.array(z.string().max(30)).max(10).default([]),
})
```

**Tipik xato:** `z.object` standart holatda noma’lum maydonlarni **jim olib tashlaydi** (strip) — xato bermaydi. Kiruvchi so‘rovda ortiqcha maydon xato bo‘lishi kerak bo‘lsa — `.strict()`.
:::

::: api z.enum([…]) · z.literal(v) · z.union([…]) · z.discriminatedUnion(key, […])
Cheklangan qiymatlar va variantlar. `z.enum` — satr literallari to‘plami (eng ko‘p ishlatiladi). `z.literal` — bitta aniq qiymat. `z.union` — bir nechta sxemadan biri. `z.discriminatedUnion` — kalit maydon bo‘yicha tez va aniq xato xabarli union.

```ts
const TaskStatus = z.enum(['todo', 'in_progress', 'done'])
TaskStatus.options                       // ['todo', 'in_progress', 'done'] — select uchun
type TaskStatus = z.infer<typeof TaskStatus>

const Notification = z.discriminatedUnion('type', [
  z.object({ type: z.literal('assigned'), taskId: z.string() }),
  z.object({ type: z.literal('comment'), taskId: z.string(), text: z.string() }),
])
```
:::

::: api .optional() · .nullable() · .nullish() · .default(v)
Bo‘sh qiymatlar. `optional` — `undefined` (maydon bo‘lmasligi) mumkin. `nullable` — `null` mumkin. `nullish` — ikkalasi. `default` — `undefined` bo‘lsa berilgan qiymat qo‘yiladi.

```ts
z.object({
  description: z.string().nullable(),       // string | null — maydon bo‘lishi shart
  dueDate: z.iso.date().optional(),         // string | undefined
  page: z.number().default(1),              // kelmasa → 1
})
```

**Tipik xato:** API `null` yuboradigan maydonni `.optional()` qilish — `null` kelganda validatsiya xatosi. Server kontraktiga qarang: `null` → `nullable`, maydon yo‘q → `optional`.
:::

::: api schema.parse(x) · schema.safeParse(x) · z.infer<typeof S>
`parse` — mos bo‘lsa tiplangan ma’lumotni qaytaradi, aks holda `ZodError` tashlaydi. `safeParse` — xato tashlamaydi: `{ success: true, data }` yoki `{ success: false, error }`. `z.infer` — sxemadan TypeScript tipi.

```ts
export type Task = z.infer<typeof TaskSchema>      // tip sxemadan — qo‘lda takrorlanmaydi

const ListSchema = z.object({ data: z.array(TaskSchema), meta: z.object({ nextCursor: z.string().nullable() }) })

export async function listTasks(projectId: string) {
  const json: unknown = await $fetch(`/api/projects/${projectId}/tasks`)
  const parsed = ListSchema.safeParse(json)
  if (!parsed.success) {
    console.error(z.prettifyError(parsed.error))   // qaysi maydon nima uchun — o‘qiladigan matn
    throw new Error('Server javobi kutilgan formatda emas')
  }
  return parsed.data                               // to‘liq tiplangan va tekshirilgan
}

const r = CreateTaskSchema.safeParse(formValues)
if (!r.success) errors.value = z.flattenError(r.error).fieldErrors   // { title: ['Sarlavha majburiy'] }
```

**Qachon:** `parse` — kutilmagan ma’lumot dasturchi xatosi bo‘lgan joyda (API kontrakti, konfiguratsiya). `safeParse` — foydalanuvchi kiritgan ma’lumot (formalar, URL query): xatoni ko‘rsatish kerak.

**Tipik xato:** `parse` natijasini olmasdan asl qiymatni ishlatish — `transform`, `default`, `trim` faqat **natijada** qo‘llanadi.
:::

::: api .pick({…}) · .omit({…}) · .extend({…}) · .partial()
Sxemalarni qayta ishlatish — `Pick`, `Omit`, intersection va `Partial` ning runtime ekvivalentlari.

```ts
export const CreateTaskSchema = TaskSchema
  .pick({ title: true, description: true, priority: true, dueDate: true })
  .extend({ title: z.string().trim().min(1, 'Sarlavha majburiy') })   // maydonni qayta aniqlash

export const UpdateTaskSchema = CreateTaskSchema.partial()            // hammasi ixtiyoriy
  .extend({ version: z.number().int() })

const PublicUser = UserSchema.omit({ passwordHash: true, email: true })   // javobdan maxfiy maydonlarni chiqarish
```

**Qachon:** yaratish/yangilash sxemalari bitta asosiy sxemadan — maydon qoidalari bir joyda o‘zgaradi.
:::

::: api z.coerce.number() · .transform(fn) · .refine(fn, xabar)
`coerce` — qiymatni avval tipga o‘giradi (`Number(x)`), keyin tekshiradi. `transform` — validatsiyadan keyin shaklni o‘zgartiradi. `refine` — maxsus qoida.

```ts
const FilterSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),       // URL’dan '2' → 2
  q: z.string().trim().max(100).optional(),
  tags: z.string().optional().transform(s => s?.split(',').filter(Boolean) ?? []),
})

const PasswordForm = z.object({ password: z.string().min(8), confirm: z.string() })
  .refine(v => v.password === v.confirm, { message: 'Parollar mos emas', path: ['confirm'] })

const DateRange = z.object({ from: z.iso.date(), to: z.iso.date() })
  .refine(r => r.from <= r.to, { message: '“Gacha” sanasi “dan” dan oldin bo‘lmasin', path: ['to'] })
```

**Tipik xato:** `z.coerce.number()` bo‘sh satrni `0` ga aylantiradi (`Number('') === 0`) — majburiy maydon uchun avval `z.string().min(1)` tekshiruvi yoki `.pipe()` ishlating. `refine` da `path` bermaslik — xato forma maydoniga bog‘lanmaydi.
:::

::: note Standard Schema
Zod, Valibot va ArkType umumiy **Standard Schema** interfeysini qo‘llab-quvvatlaydi. Shuning uchun ko‘plab kutubxonalar (forma kutubxonalari, Nuxt’ning validatsiyalangan `runtimeConfig`’i, h3’ning `readValidatedBody`’si) istalgan mos sxemani qabul qiladi.
:::

::: rare
`z.compile(schema)` (4.5 dan — juda ko‘p marta parse qilinadigan sxemalarni tezlashtirish), `z.deepPartial`, `.brand()` (nominal tiplar), `z.lazy` (rekursiv sxemalar), `.superRefine`, `.pipe`, `zod/mini`, JSON Schema’ga eksport (`z.toJSONSchema`). [Zod documentation](https://zod.dev/)
:::

## Xatolarni tiplash: `Result` patterni

`throw` qilingan xato tipda ko‘rinmaydi — chaqiruvchi uni unutishi mumkin. Kutiladigan xatolar uchun **natija tipi** qulay:

```ts
type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E }

async function safeCall<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try { return { ok: true, value: await fn() } }
  catch (e) { return { ok: false, error: e instanceof Error ? e.message : 'Noma’lum xato' } }
}

const r = await safeCall(() => listTasks('p_1'))
if (!r.ok) showToast(r.error)
else tasks.value = r.value.data
```

## `tsconfig`: eng muhim sozlamalar

| Sozlama | Tavsiya | Nima uchun |
|---|---|---|
| `strict` | `true` (TS 6+ da standart) | `null` tekshiruvi, implicit `any` taqiqi va boshqalar |
| `noUncheckedIndexedAccess` | `true` | `arr[0]` va `obj[key]` → `T \| undefined` |
| `exactOptionalPropertyTypes` | ixtiyoriy | `?:` va `\| undefined` farqini qat’iy qiladi |
| `verbatimModuleSyntax` | `true` | `import type` ni majburlaydi, bundler bilan muammolarni kamaytiradi |
| `moduleResolution` | `bundler` | Vite/Nuxt loyihalari uchun |
| `isolatedModules` | `true` | Har fayl alohida transpilyatsiya qilinadi (Vite shunday ishlaydi) |
| `skipLibCheck` | `true` | `node_modules` tiplarini qayta tekshirmaslik — tezlik |
| `paths` | Nuxt o‘zi yaratadi | `~/`, `@/` alias’lar |

::: tip Nuxt loyihasida
Nuxt `.nuxt/tsconfig.*.json` fayllarini o‘zi yaratadi; root `tsconfig.json` ularga havola qiladi. Aliaslar va auto-import tiplari shu yerdan keladi — ularni qo‘lda takrorlamang. Tip tekshiruvi: `npx nuxt typecheck` (ichida `vue-tsc`).
:::

## TypeScript va Vue

```vue [components/TaskCard.vue]
<script setup lang="ts">
import type { Task } from '~/shared/types/task'

const props = withDefaults(defineProps<{ task: Task; compact?: boolean }>(), { compact: false })
const emit = defineEmits<{
  select: [id: string]
  statusChange: [id: string, status: Task['status']]
}>()
</script>
```

Batafsil — 4-bobda: typed `defineModel`, `InjectionKey`, generic komponentlar (`<script setup lang="ts" generic="T">`).

::: warn TypeScript 7 va Vue loyihalari
TypeScript 7.0 (Go’dagi yangi kompilyator, 2026-yil iyul) 8–12 baravar tez, lekin **barqaror dasturiy API’siz** chiqdi. Shu sababli TypeScript’ni ichiga oladigan vositalar — `vue-tsc`/Volar, Astro, Svelte, MDX — hali 7.0 dan foydalana olmaydi. TypeScript jamoasining tavsiyasi: bunday loyihalar editor va tip tekshiruvi uchun **6.0 da qoladi** (`@typescript/typescript6` paketi orqali yonma-yon o‘rnatish mumkin). Yangi API 7.1 da rejalashtirilgan.
:::

## Tipik xatolar

| Xato | Muammo | Tuzatish |
|---|---|---|
| `any` bilan “tuzatish” | Xato yo‘qolmaydi, faqat yashirinadi | `unknown` + narrowing |
| `as Task` API javobida | Runtime’da tekshirilmaydi | Zod `parse` / `safeParse` |
| `!` (non-null assertion) hamma joyda | `undefined` xatosi runtime’ga ko‘chadi | Aniq tekshiruv yoki `assertDefined` |
| Tiplarni qo‘lda takrorlash | Sxema va tip ajralib ketadi | `z.infer`, utility tiplar |
| `// @ts-ignore` | Keyingi qatordagi hamma xatoni yashiradi | `// @ts-expect-error` + izoh, yoki asl sababni tuzatish |
| Boolean flaglar bilan holat | Imkonsiz holatlar | Discriminated union |
| `enum` | Runtime kodi, type stripping bilan mos emas | Literal union + `as const` |
| `Function`, `object`, `{}` tiplari | Deyarli hech narsani tekshirmaydi | Aniq imzo: `(id: string) => void` |

## Xavfsizlik: tiplar himoya emas

::: sec “Tiplangan” degani “tekshirilgan” degani emas
- **Tashqi ma’lumot** — API javobi, `route.query`, `localStorage`, WebSocket xabari — kompilyator nazoratidan tashqarida. Hujumchi yoki noto‘g‘ri versiyadagi server istalgan shakl yuborishi mumkin. Chegarada Zod bilan tekshiring.
- **`as` va `any`** xavfli joylarni yashiradi: `JSON.parse(x) as Settings` dan keyin `settings.redirectUrl` bilan yo‘naltirish — ochiq yo‘naltirishga olib kelishi mumkin.
- **Ruxsatlar tip emas.** `user.role === 'admin'` tekshiruvi frontendda faqat UI uchun; haqiqiy avtorizatsiya serverda.
- **Supply chain.** `@types/*` paketlar ham npm paketi — ularni ham lockfile va yangilash siyosati qamrab olishi kerak (7- va 9-boblar).
:::

## Yangi: TypeScript 6 va 7

::: new TypeScript 7.0 — 2026-yil 8-iyul
Kompilyator Go tiliga ko‘chirildi: to‘liq build 8–12 baravar tez, xotira 6–26% kam. `npm i -D typescript` endi 7.0 ni o‘rnatadi (`tsc` buyrug‘i o‘sha). 6.0 dagi standart qiymat o‘zgarishlari saqlangan: `strict: true`, `module: esnext`, `types: []`; eskirgan sozlamalar (`target: es5`, `moduleResolution: node`, `baseUrl` va boshqalar) endi qat’iy xato. Editor qo‘llab-quvvatlashi LSP orqali. Barqaror API — 7.1 da.
:::

| Versiya | Sana | Asosiy o‘zgarish | Vue dasturchisi uchun xulosa |
|---|---|---|---|
| 5.8–5.9 | 2025 | `erasableSyntaxOnly`, tezroq tekshiruv | Node’ning type stripping’i bilan mos kod |
| 6.0 | 2026 | Standart qiymatlar zamonaviylashdi, eskirganlar deprecated — 7.0 ga ko‘prik | Vue loyihalari hozircha shu versiyada |
| 7.0 | 2026-07 | Go’dagi native kompilyator | CLI tekshiruvlar uchun tez; Vue tooling’ni kuting |
| 7.1 | beta (npm’da `beta` tegi) | Yangi dasturiy API | Volar/`vue-tsc` o‘tishi uchun kerak |

## Mashqlar

:::: ex oson | `any` va `unknown`
Quyidagi ikki funksiyaning farqi nimada? Qaysi biri kompilyatsiya xatosi beradi?
```ts
function a(x: any) { return x.title.toUpperCase() }
function b(x: unknown) { return x.title.toUpperCase() }
```
::: ans
`b` xato beradi: `unknown` qiymatdan foydalanishdan oldin uni toraytirish shart. `a` kompilyatsiyadan o‘tadi, lekin `x` da `title` bo‘lmasa runtime’da yiqiladi — `any` tekshiruvni o‘chirib qo‘yadi. To‘g‘ri: `if (isTask(x)) return x.title.toUpperCase()`.
:::
::::

:::: ex oson | Utility tiplar
`Task` tipidan quyidagilarni utility tiplar bilan yasang: (1) yaratish uchun kirish (`id`, `createdAt`, `version` siz); (2) faqat `status` va `version` dan iborat yangilash; (3) status bo‘yicha guruhlangan doska.
::: ans
```ts
type CreateTask = Omit<Task, 'id' | 'createdAt' | 'version'>
type ChangeStatus = Pick<Task, 'status' | 'version'>
type Board = Record<Task['status'], Task[]>
```
:::
::::

:::: ex o‘rta | Discriminated union yozing
Fayl yuklash komponenti holatlari: kutilmoqda, yuklanmoqda (foiz bilan), muvaffaqiyatli (fayl URL’i bilan), xato (xabar bilan). Tipni yozing va har holat uchun matn qaytaradigan, yangi holat qo‘shilsa kompilyatsiya xatosi beradigan funksiya yozing.
::: ans
```ts
type Upload =
  | { kind: 'idle' }
  | { kind: 'uploading'; percent: number }
  | { kind: 'done'; url: string }
  | { kind: 'failed'; message: string }

function text(u: Upload): string {
  switch (u.kind) {
    case 'idle': return 'Fayl tanlang'
    case 'uploading': return `${u.percent}%`
    case 'done': return 'Yuklandi'
    case 'failed': return u.message
    default: { const n: never = u; return n }
  }
}
```
:::
::::

:::: ex o‘rta | Generic funksiya
`groupBy` funksiyasini tiplang: massiv va kalit funksiyasini qabul qiladi, `Record<K, T[]>` qaytaradi, `K` — `string` ning qism-tipi bo‘lsin. `groupBy(tasks, t => t.status)` natijasi `Record<TaskStatus, Task[]>` (yoki `Partial`) bo‘lishi kerak.
::: ans
```ts
function groupBy<T, K extends string>(items: readonly T[], key: (item: T) => K): Partial<Record<K, T[]>> {
  const out: Partial<Record<K, T[]>> = {}
  for (const item of items) (out[key(item)] ??= []).push(item)
  return out
}
const board = groupBy(tasks, t => t.status)   // Partial<Record<TaskStatus, Task[]>>
```
`Partial` — chunki ba’zi status’larda vazifa bo‘lmasligi mumkin; bu haqiqatni tip ham aks ettiradi.
:::
::::

:::: ex o‘rta | `satisfies` va `as const`
Quyidagi kodda `config.retries` ning tipi qanday? `satisfies` o‘rniga `: Config` yozilsa nima o‘zgaradi?
```ts
type Config = { baseURL: string; retries: number | 'off' }
const config = { baseURL: '/api', retries: 3 } as const satisfies Config
```
::: ans
`config.retries` — literal `3` (`as const` tufayli), `baseURL` — `'/api'`. `satisfies` shaklni tekshiradi, lekin aniq tipni saqlaydi. `const config: Config = …` yozilsa tip kengayadi: `retries: number | 'off'` — ya’ni `'off'` holatini ham hisobga olib tekshirish kerak bo‘ladi.
:::
::::

:::: ex oson | Narrowing xatosi
Nega quyidagi kod xato beradi va qanday tuzatiladi?
```ts
function due(task: Task) {
  return task.dueDate.slice(0, 10)
}
```
::: ans
`dueDate` tipi `string | null` — `null` da `.slice` yo‘q. Tuzatish: `return task.dueDate?.slice(0, 10) ?? '—'` yoki `if (!task.dueDate) return '—'`.
:::
::::

:::: ex o‘rta | Zod sxemadan tip
URL query’dan filtr parametrlarini o‘qing: `status` (ixtiyoriy, uchta qiymatdan biri), `page` (string keladi, son bo‘lishi kerak, standart 1, minimal 1), `q` (ixtiyoriy, bo‘sh joylar olib tashlangan, ko‘pi bilan 100 belgi). Sxema va tipni yozing.
::: ans
```ts
const FilterSchema = z.object({
  status: z.enum(['todo', 'in_progress', 'done']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  q: z.string().trim().max(100).optional(),
})
type Filters = z.infer<typeof FilterSchema>
const filters = FilterSchema.parse(route.query)   // noto‘g‘ri bo‘lsa — xato; UI uchun safeParse
```
:::
::::

:::: ex qiyin | Mapped type
`FormState<T>` tipini yozing: `T` ning har maydoni uchun `{ value: T[K]; touched: boolean; error?: string }` bo‘lsin. `FormState<CreateTask>['title']['value']` — `string` bo‘lishi kerak.
::: ans
```ts
type FormState<T> = {
  [K in keyof T]: { value: T[K]; touched: boolean; error?: string }
}
type S = FormState<CreateTask>['title']['value']   // string
```
:::
::::

:::: ex o‘rta | `as` qayerda yolg‘on gapiradi
Quyidagi kodda qanday runtime xavfi bor? TypeScript buni nega ushlamaydi?
```ts
const saved = JSON.parse(localStorage.getItem('filters') ?? '{}') as Filters
router.push({ query: { ...saved } })
```
::: ans
`localStorage` ni foydalanuvchi, brauzer kengaytmasi yoki eski versiyadagi kod o‘zgartirgan bo‘lishi mumkin — shakl `Filters` ga mos bo‘lmasligi mumkin. `as` kompilyatorga “menga ishon” deydi va hech qanday tekshiruv qilinmaydi. Tuzatish: `FilterSchema.safeParse(JSON.parse(...))`, muvaffaqiyatsiz bo‘lsa standart qiymat.
:::
::::

:::: ex oson | `type` yoki `interface`
Qaysilarini faqat `type` bilan yozish mumkin? (a) `Task` obyekt shakli; (b) `'todo' | 'done'`; (c) `[number, number]`; (d) kutubxonaning global `Window` tipiga maydon qo‘shish.
::: ans
(b) va (c) — faqat `type`. (a) — ikkalasi ham. (d) — faqat `interface` (declaration merging): `declare global { interface Window { __APP_VERSION__: string } }`.
:::
::::

:::: ex qiyin | `infer` bilan tip chiqarish
`useTasks()` composable `Promise` qaytaradigan `load` funksiyasini o‘z ichiga oladi. `load` resolve bo‘ladigan qiymat tipini composable tipidan chiqaradigan ifodani yozing (kodni import qilmasdan, faqat `typeof useTasks` dan).
::: ans
```ts
type LoadResult = Awaited<ReturnType<ReturnType<typeof useTasks>['load']>>
```
O‘qilishi: `useTasks` qaytaradigan obyekt → uning `load` maydoni → `load` qaytaradigan Promise → `Awaited` bilan ichidagi tip.
:::
::::

:::: ex o‘rta | TS 7 ga o‘tish qarori
Jamoa rahbari: “TypeScript 7 chiqdi, 10 baravar tez — Nuxt loyihamizni bugun o‘tkazamiz” dedi. Qanday javob berasiz va qanday xavfsiz yo‘l taklif qilasiz?
::: ans
TS 7.0 barqaror API’siz chiqqan, shuning uchun `vue-tsc`/Volar (Vue SFC tip tekshiruvi va editor) hali unga o‘ta olmaydi. Xavfsiz yo‘l: loyiha va editor 6.0 da qoladi; CI’da faqat `.ts` fayllar uchun tezlik kerak bo‘lsa, 7.0 ni alohida skriptda sinab ko‘rish mumkin. Vue tooling 7.x API’siga o‘tganini rasmiy e’londan tekshirgach, butun loyiha o‘tkaziladi. Qaror ADR’da yoziladi.
:::
::::


:::: ex o‘rta | Forma xatolarini ko‘rsatish
`CreateTaskSchema` bilan forma qiymatlarini tekshiring va har maydon uchun birinchi xato xabarini `errors` obyektiga yozing (`{ title?: string; dueDate?: string }`). Xato bo‘lmasa, tekshirilgan qiymatni API’ga yuboring.
::: ans
```ts
const errors = ref<Partial<Record<keyof CreateTaskInput, string>>>({})

async function submit() {
  const r = CreateTaskSchema.safeParse(form.value)
  if (!r.success) {
    const fe = z.flattenError(r.error).fieldErrors
    errors.value = Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v?.[0]]))
    return
  }
  errors.value = {}
  await $fetch('/api/tasks', { method: 'POST', body: r.data })   // r.data — trim qilingan, tekshirilgan
}
```
`r.data` yuboriladi, `form.value` emas: `trim()` va `default` faqat natijada qo‘llangan.
:::
::::

:::: ex o‘rta | `keyof` bilan saralash
`sortBy(items, key, dir)` funksiyasini tiplang: `key` faqat `T` ning `string` yoki `number` qiymatli maydonlari bo‘lishi mumkin. `sortBy(tasks, 'priority', 'asc')` ishlasin, `sortBy(tasks, 'labels', 'asc')` xato bersin.
::: ans
```ts
type SortableKey<T> = { [K in keyof T]: T[K] extends string | number ? K : never }[keyof T]

function sortBy<T>(items: readonly T[], key: SortableKey<T>, dir: 'asc' | 'desc' = 'asc'): T[] {
  const m = dir === 'asc' ? 1 : -1
  return items.toSorted((a, b) => {
    const x = a[key] as string | number, y = b[key] as string | number
    return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'uz')) * m
  })
}
```
Mapped type har maydonni o‘zi (agar qiymati satr yoki son bo‘lsa) yoki `never` ga aylantiradi; `[keyof T]` ularning union’ini oladi — `never` lar tushib qoladi. `dueDate: string | null` kabi nullable maydonlar ham chiqib ketadi — kerak bo‘lsa shartni kengaytiring.
:::
::::

::: q
1. TypeScript runtime’da nimani kafolatlaydi va nimani kafolatlamaydi?
2. Qachon tip annotatsiyasi yozish shart, qachon inference yetarli?
3. `description: string | null` va `dueDate?: string` qanday farq qiladi?
4. Discriminated union qanday “imkonsiz holatlar”ning oldini oladi?
5. `unknown` va `any` farqi nima; qaysi biri qachon?
6. `Pick`, `Omit`, `Partial`, `Record` — har biriga loyihangizdan misol keltiring.
7. Nega API javobini `as` bilan emas, Zod bilan tekshirish kerak? `parse` va `safeParse` farqi?
8. `satisfies` qanday muammoni hal qiladi?
:::

::: src
- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html)
- [TypeScript: Utility Types](https://www.typescriptlang.org/docs/handbook/utility-types.html)
- [TypeScript: Narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html)
- [Announcing TypeScript 7.0 (2026-07-08)](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)
- [Zod 4 documentation](https://zod.dev/)
- [Zod 4.5: schema compilation (2026-08)](https://zod.dev/blog/zod-4-5)
- [Vue.js: TypeScript with Composition API](https://vuejs.org/guide/typescript/composition-api.html)
- [Nuxt: TypeScript](https://nuxt.com/docs/guide/concepts/typescript)
:::
