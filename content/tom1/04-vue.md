---
num: 4
title: Vue 3: reaktivlik, komponentlar va composables
short: Vue 3
en: The reactive UI layer
zone: teal
zonename: Vue
roadmap: 2-hafta
time: 16–18 soat
versions: Vue 3.5 (barqaror) · 3.6 RC
lead: Vue’da ishlash oson, lekin reaktivlik qanday ishlashini bilmasdan katta ilovada “nega yangilanmadi?” va “nega ikki marta ishladi?” savollari ko‘payadi. Bu bobda ishda ishlatiladigan har bir direktiva, reaktivlik API’si, kompilyator makrosi va lifecycle hook alohida kartada to‘liq tushuntiriladi, so‘ng ular komponent kontrakti va composables orqali bir tizimga bog‘lanadi.
---

## Vue qanday ishlaydi

Vue ikki g‘oyaga tayanadi: **deklarativ rendering** (siz holatni tasvirlaysiz, Vue DOM’ni moslaydi) va **reaktivlik** (holat o‘zgarsa, unga bog‘liq qismlar avtomatik yangilanadi).

::: fig SFC’dan DOM’gacha: kompilyator, render funksiyasi, Virtual DOM va patch
<!--dg:vue_render-->
:::

1. **Kompilyator** `<template>` ni render funksiyasiga aylantiradi (build vaqtida, Vite plaginida). Statik qismlar belgilanadi va keyingi yangilanishlarda o‘tkazib yuboriladi.
2. **Render funksiyasi** reaktiv holatni o‘qib, Virtual DOM daraxtini (VNode) qaytaradi. O‘qilgan har bir reaktiv qiymat **kuzatiladi** (track).
3. Holat o‘zgarsa (**trigger**), komponent yangilanish navbatiga qo‘yiladi; Vue bitta microtask ichida yangi VNode’ni eskisi bilan solishtiradi va faqat farqlarni haqiqiy DOM’ga qo‘llaydi (**patch**).

::: new Vapor Mode — Vue 3.6 (release candidate)
Vapor Mode komponentni Virtual DOM’siz, to‘g‘ridan-to‘g‘ri DOM operatsiyalariga kompilyatsiya qiladi — kamroq xotira va tezroq yangilanish. U ixtiyoriy va komponent darajasida yoqiladi (`<script setup vapor>`); oddiy komponentlar bilan birga ishlaydi. 2026-yil dekabr holatida Vue 3.6 hali RC bosqichida (npm’da `latest` — 3.5.x), shuning uchun production uchun asosiy yo‘l — odatiy rejim.
:::

## SFC va `<script setup>`

**SFC** (Single-File Component) — bitta `.vue` faylda uch qism: `<script setup>` (logika), `<template>` (markup) va `<style>` (uslub). `<script setup>` ichida e’lon qilingan hamma narsa (o‘zgaruvchi, funksiya, import qilingan komponent) template’da avtomatik ko‘rinadi.

```vue [components/TaskItem.vue]
<script setup lang="ts">
import { computed } from 'vue'
import type { Task } from '~/shared/types/task'

const { task, compact = false } = defineProps<{ task: Task; compact?: boolean }>()
const emit = defineEmits<{ toggle: [id: string] }>()

const isOverdue = computed(() => task.dueDate != null && task.dueDate < new Date().toISOString().slice(0, 10))
</script>

<template>
  <li :class="['task', { 'task--done': task.status === 'done', 'task--late': isOverdue }]">
    <input type="checkbox" :checked="task.status === 'done'" @change="emit('toggle', task.id)">
    <span>{{ task.title }}</span>
    <small v-if="!compact && task.dueDate">{{ task.dueDate }}</small>
  </li>
</template>

<style scoped>
.task--late span { color: var(--danger); }
</style>
```

::: note Makroslar import qilinmaydi
`defineProps`, `defineEmits`, `defineModel` va boshqalar — funksiya emas, **kompilyator ko‘rsatmasi**. Ular faqat `<script setup>` ning yuqori darajasida ishlaydi; shart yoki funksiya ichida chaqirilmaydi va import qilinmaydi.
:::

## Template sintaksisi

::: api {{ ifoda }}
**Interpolatsiya** — JavaScript ifodasi natijasini matn sifatida chiqaradi. Natija **avtomatik escape** qilinadi: HTML teglar matn bo‘lib ko‘rinadi, bajarilmaydi.

```vue
<h2>{{ task.title }}</h2>
<p>{{ tasks.length }} ta vazifa · {{ done ? 'Bajarildi' : 'Ochiq' }}</p>
<span>{{ formatDate(task.dueDate) }}</span>
<p>{{ '<b>qalin</b>' }}</p>          <!-- ekranda: <b>qalin</b> (matn sifatida) -->
```

**Qachon:** har qanday matn chiqarish. Faqat **ifoda** yoziladi (`if`, `for`, `const` — yo‘q).

**Tipik xato:** template’da murakkab hisob yoki filtrlash — har render’da qayta bajariladi va o‘qish qiyin. `computed` ga chiqaring.
:::

::: api :atribut="ifoda" · v-bind="obyekt" · :class · :style
**Atribut bog‘lash** — atribut yoki prop qiymatini JavaScript ifodasidan oladi. `:` — `v-bind:` ning qisqa yozuvi.

```vue
<img :src="user.avatarUrl" :alt="user.name">
<button :disabled="saving || !title">Saqlash</button>
<TaskCard :task="task" :compact="true" />        <!-- prop: true (satr 'true' emas) -->
<TaskCard compact />                              <!-- boolean prop qisqa yozuvi: true -->
<input :id="fieldId" v-bind="$attrs">             <!-- obyektdagi hamma atributlar -->

<!-- class: obyekt (shartli), massiv (bir nechta), oddiy class bilan birga -->
<li class="task" :class="{ 'task--done': task.status === 'done', active: isActive }">
<li :class="['task', `task--${task.status}`, { active: isActive }]">

<!-- style: obyekt, camelCase yoki 'kebab-case' -->
<div class="bar" :style="{ width: progress + '%', backgroundColor: color }">
```

**Qachon:** dinamik atributlar, komponentga props uzatish, shartli klasslar.

**Tipik xato:** `:` ni unutish — `<TaskCard task="task">` satr `'task'` ni uzatadi, o‘zgaruvchini emas. `:disabled="false"` atributni olib tashlaydi, `disabled="false"` (satr) esa tugmani **o‘chiradi**.
:::

::: api @hodisa="handler" · @hodisa.modifikator
**Hodisa tinglash** — `@` — `v-on:` ning qisqa yozuvi. Handler funksiya nomi yoki inline ifoda bo‘lishi mumkin; `$event` — hodisa obyekti yoki komponent emit qilgan qiymat.

```vue
<button @click="save">Saqlash</button>
<button @click="remove(task.id)">O‘chirish</button>
<input @input="q = ($event.target as HTMLInputElement).value">
<TaskCard @toggle="onToggle" @status-change="(id, s) => move(id, s)" />
```

| Modifikator | Ma’nosi |
|---|---|
| `.prevent` | `event.preventDefault()` — `@submit.prevent` (sahifa qayta yuklanmaydi) |
| `.stop` | `event.stopPropagation()` |
| `.once` | bir marta |
| `.self` | faqat elementning o‘zida bosilganda (ichki elementlarda emas) — modal fon |
| `.enter`, `.esc`, `.tab`, `.space`, `.up`, `.down` | klaviatura tugmasi |
| `.ctrl`, `.meta`, `.shift`, `.alt` | qo‘shimcha tugma: `@keydown.ctrl.enter` |
| `.left`, `.right` | sichqoncha tugmasi |

```vue
<form @submit.prevent="save">
<input @keydown.enter="add" @keydown.esc="cancel">
<div class="overlay" @click.self="close">
```

**Tipik xato:** `@click="save()"` va `@click="save"` farqi: ikkinchisida `save` hodisa obyektini argument sifatida oladi. Argument kerak bo‘lmasa farqi yo‘q, lekin `save(task)` imzosida `@click="save"` noto‘g‘ri qiymat beradi.
:::

::: api v-if · v-else-if · v-else · v-show
Shartli render. `v-if` — shart `false` bo‘lsa element **umuman yaratilmaydi** (komponent bo‘lsa — mount qilinmaydi). `v-show` — element doim bor, faqat `display: none` bilan yashiriladi.

```vue
<UiSpinner v-if="pending" />
<UiError v-else-if="error" :error="error" />
<TaskList v-else-if="tasks.length" :tasks="tasks" />
<EmptyState v-else />

<template v-if="isAdmin">                  <!-- bir nechta elementni o‘rab: DOM’da <template> qolmaydi -->
  <button>Tahrirlash</button>
  <button>O‘chirish</button>
</template>

<div v-show="menuOpen" class="menu">…</div>
```

| | `v-if` | `v-show` |
|---|---|---|
| Nima qiladi | Elementni yaratadi / yo‘q qiladi | Element doim bor, `display: none` |
| Boshlang‘ich narx | Arzon (false bo‘lsa hech narsa yo‘q) | Qimmatroq (har doim render) |
| Almashtirish narxi | Qimmat (mount/unmount) | Arzon |
| Ichki holat | Yo‘qoladi | Saqlanadi |
| Qachon | Kamdan-kam o‘zgaradigan shart, ruxsatlar, yuklanish holatlari | Tez-tez almashadigan tab, dropdown |

**Tipik xato:** `v-else` oldidagi element `v-if`/`v-else-if` bo‘lishi shart — orada boshqa element bo‘lsa ishlamaydi. `v-show` ni `<template>` da ishlatish mumkin emas.
:::

::: api v-for="(el, i) in ro‘yxat" :key="el.id"
Ro‘yxatni render qilish. Massiv, obyekt, son va iterable ustida ishlaydi. `:key` — har elementning **barqaror va noyob** identifikatori: Vue u orqali qaysi element qaysi ekanini biladi.

```vue
<li v-for="task in tasks" :key="task.id">{{ task.title }}</li>
<li v-for="(task, index) in tasks" :key="task.id">{{ index + 1 }}. {{ task.title }}</li>
<li v-for="(count, status) in countsByStatus" :key="status">{{ status }}: {{ count }}</li>   <!-- obyekt -->
<button v-for="page in totalPages" :key="page" @click="go(page)">{{ page }}</button>       <!-- 1..N -->

<template v-for="group in groups" :key="group.id">           <!-- bir nechta element -->
  <h3>{{ group.name }}</h3>
  <TaskCard v-for="t in group.tasks" :key="t.id" :task="t" />
</template>
```

**Qachon:** har qanday ro‘yxat. Filtrlash va saralash — `computed` da, template’da emas.

**Tipik xato:** 1) **Indeksni key qilish** — ro‘yxat saralansa yoki element o‘chirilsa, input qiymatlari va komponent holati “siljiydi”. 2) `v-if` va `v-for` bir elementda — `v-if` ustuvor (3.x) va `task` hali mavjud emas; filtrlashni `computed` ga chiqaring. 3) `v-for="n in 10"` 1 dan boshlanadi, 0 dan emas.
:::

::: api v-model · v-model.trim · .number · .lazy
**Ikki tomonlama bog‘lash** — forma elementi qiymatini o‘zgaruvchiga bog‘laydi: o‘zgaruvchi o‘zgarsa input yangilanadi, foydalanuvchi yozsa o‘zgaruvchi yangilanadi.

```vue
<input v-model="title">                                  <!-- satr -->
<input v-model.trim="title">                             <!-- boshi/oxiri bo‘shliqsiz -->
<input v-model.number="estimate" type="number">          <!-- son (bo‘sh bo‘lsa '') -->
<input v-model.lazy="q">                                 <!-- har harf emas, change’da -->
<textarea v-model="description" />
<input type="checkbox" v-model="done">                   <!-- boolean -->
<input type="checkbox" v-model="selectedIds" :value="task.id">   <!-- massiv: belgilanganlar -->
<input type="radio" v-model="priority" :value="1">
<select v-model="status">
  <option disabled value="">Tanlang</option>
  <option v-for="s in statuses" :key="s" :value="s">{{ label[s] }}</option>
</select>
<TaskTitleInput v-model="draft.title" v-model:priority="draft.priority" />   <!-- komponentda -->
```

**Qachon:** formalar. Komponentda `v-model` ishlashi uchun komponent ichida `defineModel` (pastda).

**Tipik xato:** `v-model` ni prop’ga ishlatish (`v-model="props.value"`) — props o‘qish uchun. `select` da `:value` o‘rniga `value` yozish — qiymat har doim satr bo‘ladi (`value="1"` → `'1'`).
:::

::: api ref="nom" · v-slot / #nom · v-html
Uchta maxsus direktiva: `ref` — elementga havola (pastda `useTemplateRef`), `#nom` — slot kontenti (pastda Slots), `v-html` — HTML’ni **escape’siz** qo‘yish.

```vue
<input ref="titleInput">
<DataTable :rows="tasks"><template #empty>Hali vazifa yo‘q</template></DataTable>
<div v-html="sanitizedHtml" />         <!-- ⚠ faqat DOMPurify’dan o‘tgan HTML -->
```

**Tipik xato:** `v-html` ga foydalanuvchi kiritgan matnni berish — XSS (pastdagi xavfsizlik bo‘limi va 9-bob).
:::

::: rare
`v-once` va `v-memo` (katta ro‘yxat optimizatsiyasi — Performance bo‘limida), `v-pre`, `v-cloak`, dinamik argumentlar (`:[attrName]="v"`, `@[event]="h"`), `v-on="{ … }"` obyekt sintaksisi. [Vue: Template Syntax](https://vuejs.org/guide/essentials/template-syntax.html)
:::

## Reaktivlik

### Mexanizm: track va trigger

Vue 3 reaktivligi JavaScript **Proxy** va getter/setter’larga tayanadi. Effekt (render, `computed`, `watch`) ishlaganda o‘qilgan har bir reaktiv qiymat unga **bog‘liqlik** sifatida yoziladi. Qiymat o‘zgarganda faqat unga bog‘liq effektlar qayta ishlaydi.

::: fig Reaktivlik: o‘qishda kuzatish (track), yozishda xabar berish (trigger)
<!--dg:vue_reactivity-->
:::

::: api ref(boshlang‘ich) · r.value
Istalgan qiymatni (primitiv, obyekt, massiv) reaktiv qiladi. JavaScript’da qiymat `.value` orqali o‘qiladi va yoziladi; template’da `.value` avtomatik ochiladi.

**Qaytaradi:** `Ref<T>`. Obyekt yoki massiv berilsa, ichi ham chuqur reaktiv bo‘ladi.

```ts
import { ref } from 'vue'

const count = ref(0)
count.value++                          // JS’da .value
const task = ref<Task | null>(null)    // keyinroq to‘ldiriladigan qiymat — tipni ko‘rsating
task.value = await loadTask(id)
const tasks = ref<Task[]>([])
tasks.value.push(newTask)              // ichki o‘zgarish ham kuzatiladi
tasks.value = tasks.value.filter(t => t.id !== id)   // butunlay almashtirish ham
```

```vue
<template>
  <button @click="count++">{{ count }}</button>   <!-- template’da .value yo‘q -->
</template>
```

**Qachon:** standart tanlov — deyarli har qanday mahalliy holat.

**Tipik xato:** JS’da `.value` ni unutish: `if (count > 5)` — ref obyekti son bilan solishtiriladi, har doim `false`. TypeScript buni ko‘pincha ushlaydi.
:::

::: api reactive(obyekt)
Obyektni chuqur reaktiv Proxy’ga aylantiradi. `.value` kerak emas, lekin faqat obyekt (massiv, `Map`, `Set`) bilan ishlaydi.

```ts
import { reactive } from 'vue'

const filters = reactive({ status: 'all' as TaskStatus | 'all', q: '', page: 1 })
filters.q = 'api'                      // .value yo‘q
filters.page++

Object.assign(filters, { status: 'todo', page: 1 })   // bir nechta maydonni yangilash
```

**Qachon:** bog‘liq maydonlar guruhi (forma, filtrlar), `.value` siz yozish qulay bo‘lgan joy.

**Qachon emas:** butunlay almashtiriladigan qiymat, primitivlar, composable’dan qaytariladigan holat — `ref` ishonchliroq.

**Tipik xato (eng ko‘p uchraydigan):** destructure qilish yoki butunlay almashtirish reaktivlikni uzadi:

```ts
const { q } = filters                  // ✗ q — oddiy satr, endi kuzatilmaydi
let state = reactive({ a: 1 })
state = reactive({ a: 2 })             // ✗ template eski obyektga bog‘langan
```
:::

::: api computed(() => qiymat) · computed({ get, set })
Boshqa reaktiv holatdan **hisoblanadigan** qiymat. Natija keshlanadi va faqat bog‘liqliklari o‘zgarganda qayta hisoblanadi (lazy — o‘qilgandagina).

**Qaytaradi:** faqat o‘qiladigan `ComputedRef<T>` (JS’da `.value`).

```ts
const visible = computed(() =>
  tasks.value.filter(t => filters.status === 'all' || t.status === filters.status))
const doneCount = computed(() => tasks.value.filter(t => t.status === 'done').length)
const progress = computed(() => tasks.value.length ? Math.round(doneCount.value / tasks.value.length * 100) : 0)

// Yoziladigan computed — v-model’ni boshqa shaklga moslash
const tagsText = computed({
  get: () => draft.value.labels.join(', '),
  set: (v: string) => { draft.value.labels = v.split(',').map(s => s.trim()).filter(Boolean) },
})
```

**Qachon:** filtrlangan/saralangan ro‘yxat, yig‘indilar, shartli klasslar — boshqa holatdan chiqariladigan har narsa.

**Tipik xato:** computed ichida yon ta’sir (so‘rov yuborish, boshqa ref’ni o‘zgartirish) yoki `async` — natija Promise bo‘ladi. Yon ta’sir uchun `watch`. Computed ichida massivni `sort()` bilan o‘zgartirish — `toSorted()`.
:::

::: api watch(manba, (yangi, eski) => …, { immediate, deep, once })
Aniq manba o‘zgarganda **yon ta’sir** bajaradi (so‘rov, saqlash, log). Standart holatda faqat o‘zgarishdan keyin ishlaydi (lazy).

**Manba turlari:** `ref`, `reactive` obyekt, **getter funksiya** `() => …`, yoki ularning massivi.

**Qaytaradi:** to‘xtatish funksiyasi (`stop()`); 3.5 da `pause()`/`resume()` ham.

```ts
watch(() => route.params.id, id => loadTask(id as string), { immediate: true })   // darhol va har o‘zgarishda

watch(() => filters.q, async (q, oldQ) => {
  const ctrl = new AbortController()
  onWatcherCleanup(() => ctrl.abort())          // 3.5: keyingi ishga tushishdan oldin eskisini bekor qilish
  tasks.value = await searchTasks(q, ctrl.signal)
})

watch([() => filters.status, () => filters.page], ([status, page]) => syncQuery({ status, page }))

watch(draft, value => saveDraft(value), { deep: true })   // ichki o‘zgarishlarni ham
watch(token, t => connect(t), { once: true })              // bir marta
const stop = watch(source, cb); stop()                    // qo‘lda to‘xtatish
```

| Opsiya | Ma’nosi |
|---|---|
| `immediate: true` | Yaratilganda darhol bir marta ishlaydi |
| `deep: true` / `deep: 2` | Ichki o‘zgarishlarni ham kuzatadi (son — chuqurlik, 3.5) |
| `once: true` | Bir marta ishlab o‘chadi |
| `flush: 'post'` | DOM yangilangandan keyin ishlaydi |

**Tipik xato:** `watch(props.id, …)` yoki `watch(filters.q, …)` — **qiymatni** beradi, manbani emas; bir marta ham ishlamaydi yoki xato beradi. Getter yozing: `watch(() => props.id, …)`. Katta obyektda `deep: true` — har kichik o‘zgarishda qimmat aylanish.
:::

::: api watchEffect(() => …)
Ichida **o‘qilgan** barcha reaktiv qiymatlarni avtomatik kuzatadi va darhol bir marta ishlaydi, keyin har o‘zgarishda qayta ishlaydi.

```ts
watchEffect(() => {
  document.title = `${visible.value.length} ta vazifa — ${project.value?.name ?? ''}`
})

watchEffect(() => {
  localStorage.setItem('filters', JSON.stringify({ status: filters.status, q: filters.q }))
})
```

| | `computed` | `watch` | `watchEffect` |
|---|---|---|---|
| Natija | yangi qiymat | yon ta’sir | yon ta’sir |
| Bog‘liqliklar | avtomatik | aniq ko‘rsatiladi | avtomatik |
| Birinchi ishga tushish | o‘qilganda (lazy) | o‘zgarganda (`immediate` bo‘lmasa) | darhol |
| Eski qiymat | — | ✓ | ✗ |
| Asinxron ish | ✗ | ✓ | ✓ (birinchi `await` gacha kuzatadi) |

**Qachon:** bir nechta manbaga bog‘liq oddiy yon ta’sir, eski qiymat kerak bo‘lmasa.

**Tipik xato:** `await` dan keyin o‘qilgan qiymatlar kuzatilmaydi. Asinxron ishda `watch` aniqroq.
:::

::: api shallowRef(qiymat) · triggerRef(r)
Faqat `.value` ning **o‘zi** almashtirilganda reaktiv. Ichki maydonlar kuzatilmaydi — katta ma’lumotda xotira va vaqt tejaladi.

```ts
const tasks = shallowRef<Task[]>([])
tasks.value = await api.list()                     // ✓ yangilanadi
tasks.value = [...tasks.value, newTask]             // ✓ yangi massiv
tasks.value.push(newTask)                           // ✗ UI yangilanmaydi
tasks.value[0].status = 'done'                      // ✗ kuzatilmaydi
triggerRef(tasks)                                   // qo‘lda yangilashga majburlash (kamdan-kam)
```

**Qachon:** API’dan kelib butunicha almashtiriladigan katta ro‘yxatlar (1000+ element), grafik ma’lumoti, uchinchi tomon obyektlari.

**Tipik xato:** `shallowRef` ichidagi massivga `push` qilib, UI nega yangilanmayotganini qidirish. Immutable yangilashni odat qiling.
:::

::: api toRefs(reactiveObj) · toRef(obj, 'kalit') · toValue(x)
`toRefs` — `reactive` obyektning har maydonini alohida ref’ga aylantiradi (destructure uchun). `toRef` — bitta maydon uchun. `toValue` — ref, getter yoki oddiy qiymatdan **qiymatni** oladi (composables uchun).

```ts
const filters = reactive({ status: 'all', q: '' })
const { status, q } = toRefs(filters)     // status.value — filters.status bilan bog‘langan
q.value = 'api'                           // filters.q ham 'api'

const title = toRef(props, 'title')       // prop’ni ref sifatida composable’ga uzatish

function useSearch(query: MaybeRefOrGetter<string>) {
  watch(() => toValue(query), q => run(q))   // ref ham, getter ham, satr ham ishlaydi
}
useSearch(q)
useSearch(() => props.query)
useSearch('statik')
```

**Qachon:** `toRefs` — composable `reactive` holat qaytarsa; `toValue` — moslashuvchan composable kirishlari.
:::

::: api nextTick()
Vue keyingi DOM yangilanishini qo‘llagunicha kutadi. Holat o‘zgargandan keyin DOM darhol yangilanmaydi — Vue o‘zgarishlarni to‘plab, bitta microtask’da qo‘llaydi.

```ts
items.value.push(newItem)
await nextTick()                          // yangi <li> endi DOM’da bor
listEl.value?.lastElementChild?.scrollIntoView()

editing.value = true
await nextTick()
inputEl.value?.focus()                    // v-if bilan paydo bo‘lgan input’ga fokus
```

**Qachon:** holat o‘zgarishidan keyin DOM bilan ishlash: scroll, fokus, o‘lcham olish.
:::

::: api toRaw(proxy) · markRaw(obj)
`toRaw` — reaktiv Proxy ortidagi asl obyektni qaytaradi. `markRaw` — obyektni hech qachon reaktiv qilmaslikni belgilaydi.

```ts
const draft = structuredClone(toRaw(form))       // Proxy’ni klonlab bo‘lmaydi — avval toRaw
const map = shallowRef(markRaw(new maplibregl.Map({ container: 'map' })))   // uchinchi tomon instansiyasi
```

**Qachon:** `structuredClone`, `postMessage`, IndexedDB’ga yozish; xarita, chart, editor kabi katta tashqi obyektlarni reaktivlikdan chiqarish.
:::

### Qaysi API qachon

| Vazifa | API | Izoh |
|---|---|---|
| Oddiy qiymat, istalgan tur | `ref` | Standart tanlov |
| Bog‘liq obyekt maydonlari (forma) | `reactive` yoki `ref({...})` | `reactive` ni destructure qilmang |
| Katta massiv/obyekt, butunicha almashtiriladi | `shallowRef` | API’dan kelgan ro‘yxat, grafik ma’lumoti |
| Boshqa holatdan hosila | `computed` | Toza bo‘lsin: yon ta’sirsiz, `async` siz |
| O‘zgarishga javoban yon ta’sir | `watch` | So‘rov yuborish, localStorage’ga yozish |
| Bog‘liqliklarni avtomatik kuzatuvchi yon ta’sir | `watchEffect` | Bir nechta manba, eski qiymat kerak emas |
| Props yoki ref’ni qabul qiladigan composable kirishi | `MaybeRefOrGetter<T>` + `toValue()` | Moslashuvchan API |
| Obyektni reaktivlikdan chiqarish | `markRaw`, `toRaw` | Uchinchi tomon instansiyalari (xarita, chart) |

::: warn Reaktivlik yo‘qoladigan 4 holat
1. **`reactive` ni destructure qilish:** `const { status } = filters` — oddiy qiymat, endi kuzatilmaydi. Yechim: `toRefs(filters)` yoki `ref`.
2. **Props’ni oddiy o‘zgaruvchiga olish:** `const id = props.id` — bir martalik nusxa. Yechim: `computed(() => props.id)` yoki `watch(() => props.id, …)`. (3.5 dagi `const { id } = defineProps()` esa kompilyator tufayli reaktiv.)
3. **`reactive` ni butunlay almashtirish:** `filters = reactive({...})` — template eski obyektga bog‘langan. Yechim: `Object.assign(filters, newValues)` yoki `ref`.
4. **`watchEffect` ichida `await` dan keyin o‘qish:** birinchi `await` dan keyingi o‘qishlar kuzatilmaydi. Yechim: kerakli qiymatlarni `await` dan oldin o‘qing yoki `watch` ishlating.
:::

::: rare
`readonly()`, `shallowReactive`, `customRef` (masalan, debounce’li ref — VueUse’da tayyor `refDebounced`), `effectScope` (kutubxona yozishda), `isRef`/`isReactive`/`unref`, `watchPostEffect`, `onTrack`/`onTrigger` debug hook’lari. [Vue: Reactivity API](https://vuejs.org/api/reactivity-core.html)
:::

## Komponentlar: kontrakt va muloqot

Komponentning **kontrakti** — u nima qabul qiladi (props, slot’lar) va tashqariga nima bildiradi (hodisalar, `v-model`). Kontrakt aniq bo‘lsa, komponentni qayta ishlatish va testlash oson.

::: api defineProps<T>() · const { a, b = default } = defineProps<T>() ¦ Vue 3.5
Komponent qabul qiladigan **props** (kiruvchi ma’lumot) ni e’lon qiladi. Props otadan bolaga oqadi va bola uchun **faqat o‘qish uchun**. 3.5 dan boshlab destructure qilingan props reaktiv va default qiymat shu yerda beriladi.

```ts
// 3.5 usuli — tavsiya
const { task, editable = false, labels = () => [] } = defineProps<{
  task: Task
  editable?: boolean          // ixtiyoriy → default kerak bo‘lishi mumkin
  labels?: string[]           // obyekt/massiv default — factory funksiya
}>()
watch(() => task.id, id => loadComments(id))   // destructure qilingan prop’ni getter bilan kuzatish

// Eski usul — ko‘p mavjud kodda uchraydi
const props = withDefaults(defineProps<{ task: Task; editable?: boolean }>(), { editable: false })
props.task.title
```

```vue
<TaskCard :task="task" editable />          <!-- ota komponentda -->
```

**Qachon:** komponentga kiruvchi har qanday ma’lumot.

**Tipik xato:** prop’ni o‘zgartirish (`task.title = 'x'`, `labels.push(…)`) — ota holati buziladi yoki ogohlantirish chiqadi. O‘zgartirish kerak bo‘lsa — emit yoki `defineModel`; mahalliy nusxa kerak bo‘lsa — `ref(structuredClone(toRaw(task)))`. Destructure qilingan prop’ni `watch(task, …)` ga to‘g‘ridan-to‘g‘ri berish — getter kerak.
:::

::: api defineEmits<{ nom: [arg: T] }>() · emit('nom', …)
Komponent chiqaradigan **hodisalar** ro‘yxati va ularning argument tiplari. Bola “nimadir bo‘ldi” deb xabar beradi — nima qilishni ota hal qiladi.

```ts
const emit = defineEmits<{
  toggle: [id: string]
  statusChange: [id: string, status: TaskStatus]
  close: []
}>()

emit('toggle', task.id)
emit('statusChange', task.id, 'done')
```

```vue
<TaskCard :task="t" @toggle="onToggle" @status-change="move" @close="open = false" />
```

**Qachon:** bola komponentdan otaga har qanday signal: tugma bosildi, qiymat tanlandi, yopildi.

**Tipik xato:** e’lon qilinmagan hodisani emit qilish — TypeScript xato beradi, runtime’da esa u `$attrs` ga tushib, ildiz elementga native listener sifatida biriktirilishi mumkin. Ota template’da kebab-case (`@status-change`) yoki camelCase — ikkalasi ishlaydi.
:::

::: api defineModel<T>(nom?, { required, default }) ¦ Vue 3.4
Komponentda `v-model` ni qo‘llab-quvvatlash. Ichki tomondan `modelValue` prop va `update:modelValue` hodisasini yaratadi va **yoziladigan ref** qaytaradi: unga qiymat berilsa — ota yangilanadi.

```vue [components/TaskTitleInput.vue]
<script setup lang="ts">
const title = defineModel<string>({ required: true })                 // v-model="draft.title"
const priority = defineModel<1 | 2 | 3>('priority', { default: 2 })   // v-model:priority="draft.priority"
const emit = defineEmits<{ submit: [] }>()
</script>

<template>
  <input v-model="title" @keydown.enter="emit('submit')">
  <select v-model.number="priority">
    <option :value="1">Yuqori</option><option :value="2">O‘rta</option><option :value="3">Past</option>
  </select>
</template>
```

```vue
<TaskTitleInput v-model="draft.title" v-model:priority="draft.priority" @submit="save" />
```

**Qachon:** forma elementlari va ularning o‘rovchilari (input, select, date picker, toggle), modal ochiq/yopiq holati (`v-model:open`).

**Tipik xato:** obyekt model ichidagi maydonni o‘zgartirish (`model.value.title = 'x'`) — ota obyekti joyida o‘zgaradi, hodisa chiqmaydi. Yangi obyekt bering: `model.value = { ...model.value, title: 'x' }`.
:::

::: api <slot /> · <slot name="x" :item="…" /> · <template #x="{ item }">
**Slot** — ota komponent bolaning ichiga **markup** beradi. Nomlangan slot’lar bir nechta joyga, **scoped slot** — bola o‘z ma’lumotini slot kontentiga uzatadi. Slot ichidagi standart kontent — ota hech narsa bermasa ko‘rinadi.

```vue [components/DataTable.vue]
<script setup lang="ts" generic="T extends { id: string }">
defineProps<{ rows: T[]; loading?: boolean }>()
</script>

<template>
  <table>
    <thead><slot name="header" /></thead>
    <tbody v-if="rows.length">
      <tr v-for="(item, index) in rows" :key="item.id">
        <slot name="row" :item="item" :index="index" />       <!-- scoped: otaga item beriladi -->
      </tr>
    </tbody>
    <slot v-else name="empty"><p>Ma’lumot yo‘q</p></slot>     <!-- standart kontent -->
  </table>
</template>
```

```vue
<DataTable :rows="tasks">
  <template #header><tr><th>Sarlavha</th><th>Holat</th></tr></template>
  <template #row="{ item }"><td>{{ item.title }}</td><td>{{ item.status }}</td></template>
</DataTable>

<UiCard>Oddiy kontent standart slot’ga</UiCard>
```

```ts
const slots = useSlots()
const hasFooter = computed(() => !!slots.footer)   // slot berilganmi — o‘rovchi markupni ko‘rsatish uchun
```

**Qachon:** UI kit komponentlari (karta, modal, jadval, layout), ro‘yxat elementini otaga moslashtirish. Props bilan matn uzatish yetmay qolganda — slot.

**Tipik xato:** scoped slot ma’lumotini ota tomonida o‘zgartirish (`item.title = …`) — bu bolaning ma’lumoti. Slot props tiplari uchun `defineSlots<{ row(p: { item: T }): any }>()`.
:::

::: api provide(key, qiymat) · inject(key, default?)
Ota komponent qiymatni **barcha avlodlariga** beradi; istalgan chuqurlikdagi bola uni oladi — oradagi komponentlar orqali props uzatmasdan.

```ts [features/board/context.ts]
import type { InjectionKey, Ref } from 'vue'
export interface BoardCtx { draggingId: Ref<string | null>; move: (id: string, to: TaskStatus) => Promise<void> }
export const BoardKey: InjectionKey<BoardCtx> = Symbol('board')     // tiplangan kalit
```

```ts
// KanbanBoard.vue
const draggingId = ref<string | null>(null)
provide(BoardKey, { draggingId, move })

// KanbanCard.vue — har qanday chuqurlikda
const board = inject(BoardKey)
if (!board) throw new Error('KanbanCard faqat KanbanBoard ichida ishlaydi')
board.draggingId.value = task.id
```

**Qachon:** bitta kontekstga tegishli chuqur daraxt: forma va uning maydonlari, doska va kartalar, tab’lar, mavzu. Global holat uchun — Pinia (5-bob).

**Tipik xato:** reaktiv bo‘lmagan qiymat berish (`provide(key, count.value)`) — avlodlar o‘zgarishni ko‘rmaydi; ref’ning o‘zini bering. Satr kalitlar (`provide('board', …)`) — tip yo‘q, nom to‘qnashuvi; `InjectionKey` ishlating.
:::

::: api useTemplateRef<T>('nom') · defineExpose({ … }) ¦ Vue 3.5
`useTemplateRef` — template’da `ref="nom"` bilan belgilangan DOM elementi yoki komponent nusxasiga havola. Qiymat `onMounted` dan keyin paydo bo‘ladi. `defineExpose` — bola komponent otaga ochadigan metod va holat (standart holatda `<script setup>` komponenti hech narsa ochmaydi).

```vue
<script setup lang="ts">
const input = useTemplateRef<HTMLInputElement>('title')
const dialog = useTemplateRef<{ open: () => void }>('dialog')
onMounted(() => input.value?.focus())
function askDelete() { dialog.value?.open() }
</script>

<template>
  <input ref="title">
  <ConfirmDialog ref="dialog" @confirm="remove" />
</template>
```

```ts
// ConfirmDialog.vue ichida
const isOpen = ref(false)
function open() { isOpen.value = true }
defineExpose({ open })
```

**Qachon:** fokus, scroll, o‘lchash, uchinchi tomon kutubxonasiga DOM elementini berish; kamdan-kam — bola metodini chaqirish (modal ochish).

**Tipik xato:** `setup` paytida (mount’dan oldin) `input.value` ni ishlatish — `null`. Ma’lumot oqimini `defineExpose` orqali qurish — props/emit o‘rniga “metod chaqirish” kodni chalkashtiradi.
:::

::: api <Teleport to="body">
Komponent ichidagi kontentni DOM’ning boshqa joyiga (masalan, `body` oxiriga) ko‘chiradi; mantiqan esa (props, hodisalar, provide) komponent ichida qoladi.

```vue
<button @click="open = true">Yangi vazifa</button>
<Teleport to="body">
  <div v-if="open" class="modal-overlay" @click.self="open = false">
    <div class="modal" role="dialog" aria-modal="true">…</div>
  </div>
</Teleport>
```

**Qachon:** modal, toast, dropdown, tooltip — ota elementdagi `overflow: hidden` yoki `z-index` kontekstidan qochish uchun.

**Tipik xato:** SSR’da `to` maqsad elementi serverda yo‘q bo‘lsa ogohlantirish — Nuxt’da `<Teleport to="body">` ishlaydi; maxsus konteyner uchun `defer` (3.5) yoki `<ClientOnly>`.
:::

::: api <KeepAlive :include="[…]" :max="n">
Ichidagi dinamik komponentni almashtirganda uni **yo‘q qilmasdan** keshlaydi — holat (scroll, forma, yuklangan ma’lumot) saqlanadi. Keshdagi komponent uchun `onActivated` / `onDeactivated` ishlaydi.

```vue
<KeepAlive :include="['TaskList', 'ProjectOverview']" :max="5">
  <component :is="currentTab" />
</KeepAlive>
<!-- Vue Router bilan: <RouterView v-slot="{ Component }"><KeepAlive><component :is="Component" /></KeepAlive></RouterView> -->
```

**Qachon:** tab’lar, “ro‘yxat → detal → orqaga” oqimi (ro‘yxat filtrlari va scroll saqlansin).

**Tipik xato:** `include` dagi nom komponent nomiga mos emas (`<script setup>` da fayl nomidan olinadi yoki `defineOptions({ name })`). `max` siz cheksiz keshlash — xotira o‘sadi.
:::

::: api <Transition name="x"> · <TransitionGroup tag="ul">
Element paydo bo‘lishi/yo‘qolishiga (`v-if`, `v-show`, `key` o‘zgarishi) CSS animatsiya qo‘shadi. Vue kerakli paytda `x-enter-from`, `x-enter-active`, `x-leave-to` klasslarini qo‘yadi. `TransitionGroup` — ro‘yxat elementlari uchun (qo‘shilish, o‘chirish, joy almashish).

```vue
<Transition name="fade"><p v-if="saved" class="toast">Saqlandi</p></Transition>

<TransitionGroup name="list" tag="ul">
  <li v-for="t in tasks" :key="t.id">{{ t.title }}</li>
</TransitionGroup>
```

```css
.fade-enter-active, .fade-leave-active { transition: opacity .2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
.list-move { transition: transform .25s; }      /* joy almashganda */
```

**Tipik xato:** `<Transition>` ichida bir nechta ildiz element yoki `v-if` siz element — animatsiya ishlamaydi. Foydalanuvchi “harakatni kamaytirish” sozlamasini hurmat qiling: `@media (prefers-reduced-motion: reduce)`.
:::

::: api <component :is="komponent" /> · defineAsyncComponent(() => import(…))
`<component :is>` — qaysi komponent render qilinishini runtime’da tanlash. `defineAsyncComponent` — komponent kodini faqat kerak bo‘lganda yuklash (alohida chunk).

```ts
import { defineAsyncComponent, hydrateOnVisible } from 'vue'

const widgets = { stats: StatsWidget, activity: ActivityWidget } as const   // ruxsat etilgan xarita
const Chart = defineAsyncComponent({
  loader: () => import('./BurndownChart.vue'),
  loadingComponent: ChartSkeleton,
  delay: 200,                         // 200 ms dan tez yuklansa skeleton ko‘rsatilmaydi
  hydrate: hydrateOnVisible(),        // 3.5: SSR’da ko‘ringanda hydrate qilinadi
})
```

```vue
<component :is="widgets[w.type]" v-for="w in dashboard" :key="w.id" :config="w.config" />
<Chart v-if="showStats" :data="burndown" />
```

**Qachon:** `:is` — tab’lar, vidjetlar paneli, CMS bloklari. Async — og‘ir komponentlar (grafik, rich text editor, xarita), kamdan-kam ochiladigan modal’lar.

**Tipik xato:** `:is` ga foydalanuvchi yoki serverdan kelgan satrni to‘g‘ridan-to‘g‘ri berish — faqat oldindan belgilangan xarita orqali.
:::

::: api $attrs · defineOptions({ inheritAttrs: false })
Props yoki emits sifatida e’lon qilinmagan atributlar (`class`, `style`, `id`, `aria-*`, `@click`) komponentning **ildiz elementiga** avtomatik o‘tadi (fallthrough). Wrapper komponentda ularni boshqa elementga o‘tkazish kerak bo‘lsa — `inheritAttrs: false` va `v-bind="$attrs"`.

```vue [components/UiField.vue]
<script setup lang="ts">
defineOptions({ inheritAttrs: false })
const model = defineModel<string>()
</script>
<template>
  <label class="field">
    <span><slot /></span>
    <input v-model="model" v-bind="$attrs">        <!-- placeholder, type, required → input’ga -->
  </label>
</template>
```

```vue
<UiField v-model="email" type="email" placeholder="ali@app.uz" required>Email</UiField>
```

**Qachon:** UI kit wrapper komponentlari (input, button) — native atributlar to‘g‘ri elementga tushishi uchun. JS’da: `useAttrs()`.
:::

::: rare
`<Suspense>` (hali eksperimental; Nuxt o‘z mexanizmiga ega), `defineSlots` (slot tiplari — kutubxona komponentlarida), render funksiyalar va JSX (`h()`), funksional komponentlar, `defineCustomElement` (Web Components), Options API (`data`, `methods` — eski kodni o‘qish uchun). [Vue: Components In-Depth](https://vuejs.org/guide/components/registration.html)
:::

## Lifecycle

::: fig Komponent hayot sikli va SSR’da ishlaydigan qism
<!--dg:vue_lifecycle-->
:::

::: api onMounted(() => …)
Komponent DOM’ga qo‘shilgandan keyin bir marta ishlaydi. **Faqat brauzerda** — SSR’da serverda chaqirilmaydi.

```ts
const chartEl = useTemplateRef<HTMLDivElement>('chart')
let chart: Chart | undefined

onMounted(() => {
  chart = new Chart(chartEl.value!, { data: burndown.value })   // DOM kerak bo‘lgan kutubxona
  titleInput.value?.focus()
  window.addEventListener('keydown', onKey)
})
```

**Qachon:** DOM elementiga muhtoj ish (fokus, o‘lchash, grafik, xarita), faqat brauzerda ishlaydigan API (`localStorage`, `window`), global listener.

**Tipik xato:** `onMounted` da ma’lumot yuklash — SPA’da ishlaydi, lekin SSR’da sahifa ma’lumotsiz render bo‘ladi va SSR foydasi yo‘qoladi. Nuxt’da `useFetch`/`useAsyncData` (6-bob).
:::

::: api onUnmounted(() => …) · onBeforeUnmount(() => …)
Komponent yo‘q qilinayotganda (`onBeforeUnmount` — DOM hali bor, `onUnmounted` — olib tashlangan). Komponent o‘zi boshlagan hamma narsani shu yerda tozalaydi.

```ts
const timer = setInterval(refresh, 30_000)
const ws = new WebSocket(url)
onMounted(() => window.addEventListener('keydown', onKey))

onBeforeUnmount(() => chart?.destroy())          // DOM’ga bog‘liq kutubxona
onUnmounted(() => {
  clearInterval(timer)
  ws.close()
  window.removeEventListener('keydown', onKey)
})
```

**Qachon:** har safar komponent `setInterval`, global listener, observer, WebSocket, uchinchi tomon instansiyasi yaratganda.

**Tipik xato:** tozalashni unutish — sahifalar orasida yurganda listener’lar ko‘payadi, handler bir necha marta ishlaydi, xotira oqadi. VueUse’dagi `useEventListener`, `useIntervalFn` tozalashni o‘zi qiladi (5-bob).
:::

::: api onErrorCaptured((err, instance, info) => false | void)
Avlod komponentlardagi xatoni ushlaydi. `false` qaytarsa — xato yuqoriga uzatilmaydi.

```ts [components/ErrorBoundary.vue]
const error = ref<Error | null>(null)
onErrorCaptured(err => {
  error.value = err instanceof Error ? err : new Error(String(err))
  report(err)
  return false                                  // ilovaning qolgan qismi ishlayveradi
})
// template: <slot v-if="!error" /><UiError v-else :error="error" @retry="error = null" />
```

**Qachon:** vidjet yoki sahifa qismini izolyatsiya qilish (bitta vidjet xatosi butun dashboard’ni yiqitmasin). Nuxt’da tayyor `<NuxtErrorBoundary>` (6-bob).
:::

| Hook | Qachon | Tipik ishlatilishi | SSR’da |
|---|---|---|---|
| `setup` (skript tanasi) | Komponent yaratilganda | Holat, computed, watch | ✓ |
| `onMounted` | DOM tayyor | Fokus, o‘lchash, kutubxona | ✗ |
| `onUpdated` | Har yangilanishdan keyin | Kamdan-kam; `watch` + `nextTick` yaxshiroq | ✗ |
| `onBeforeUnmount` / `onUnmounted` | Yo‘q qilinishda | Tozalash | ✗ |
| `onActivated` / `onDeactivated` | `KeepAlive` ichida | Ma’lumotni yangilash, pauza | ✗ |
| `onErrorCaptured` | Bolalardagi xato | Xato chegarasi | ✓ |
| `onServerPrefetch` | Faqat serverda | SSR ma’lumot (Nuxt’da `useAsyncData` afzal) | ✓ |

::: rare
`onBeforeMount`, `onBeforeUpdate`, `onRenderTracked`/`onRenderTriggered` (debug), `onServerPrefetch` (Nuxt’siz SSR). [Vue: Lifecycle Hooks](https://vuejs.org/api/composition-api-lifecycle.html)
:::

## Composables: qayta ishlatiladigan holatli logika

**Composable** — `use` bilan boshlanadigan, Composition API’dan foydalanadigan va reaktiv holat qaytaradigan funksiya. U Vue’dagi asosiy qayta ishlatish mexanizmi (Vue 2’dagi mixin’lar o‘rniga). Har chaqiruv o‘z holatini yaratadi (2-bobdagi closure).

```ts [composables/useTaskFilters.ts]
import { computed, ref, toValue, type MaybeRefOrGetter } from 'vue'

export function useTaskFilters(source: MaybeRefOrGetter<Task[]>) {
  const status = ref<TaskStatus | 'all'>('all')
  const q = ref('')

  const filtered = computed(() => {
    const needle = q.value.trim().toLowerCase()
    return toValue(source).filter(t =>
      (status.value === 'all' || t.status === status.value) &&
      (!needle || t.title.toLowerCase().includes(needle)))
  })

  function reset() { status.value = 'all'; q.value = '' }
  return { status, q, filtered, reset }          // ref’lar obyekti — destructure qilsa ham reaktiv
}
```

```ts
// komponentda
const { status, q, filtered, reset } = useTaskFilters(() => props.tasks)
```

```ts [composables/useAsync.ts]
import { shallowRef, ref, toValue, watch, onWatcherCleanup, type MaybeRefOrGetter } from 'vue'

export function useAsync<T, A>(fn: (arg: A, signal: AbortSignal) => Promise<T>, arg: MaybeRefOrGetter<A>) {
  const data = shallowRef<T | null>(null)
  const error = ref<string | null>(null)
  const pending = ref(false)

  watch(() => toValue(arg), async value => {
    const ctrl = new AbortController()
    onWatcherCleanup(() => ctrl.abort())           // argument o‘zgarsa — eski so‘rov bekor
    pending.value = true; error.value = null
    try { data.value = await fn(value, ctrl.signal) }
    catch (e) { if (!ctrl.signal.aborted) error.value = e instanceof Error ? e.message : String(e) }
    finally { if (!ctrl.signal.aborted) pending.value = false }
  }, { immediate: true })

  return { data, error, pending }
}
```

::: api onScopeDispose(() => …)
Joriy effekt doirasi (komponent yoki `effectScope`) yo‘q qilinganda ishlaydi. Composable ichida `onUnmounted` o‘rniga ishlatiladi — composable komponentdan tashqarida (store, `effectScope`) chaqirilganda ham to‘g‘ri tozalaydi.

```ts
export function useWindowSize() {
  const width = ref(window.innerWidth)
  const onResize = () => { width.value = window.innerWidth }
  window.addEventListener('resize', onResize, { passive: true })
  onScopeDispose(() => window.removeEventListener('resize', onResize))
  return { width }
}
```
:::

| Qoidasi | Sababi |
|---|---|
| Nomi `use` bilan boshlanadi | Konvensiya, linter va o‘qish uchun |
| `setup` ichida (yoki boshqa composable ichida) sinxron chaqiriladi | Lifecycle hook va `inject` joriy komponentga bog‘lanadi |
| `ref`’lar obyektini qaytaradi | Chaqiruvchi destructure qilsa ham reaktivlik saqlanadi |
| Kirishni `MaybeRefOrGetter` sifatida qabul qiladi | Oddiy qiymat, ref yoki getter — hammasi ishlaydi |
| Yon ta’sirlarni o‘zi tozalaydi | `onScopeDispose`, `onWatcherCleanup` — xotira oqishi yo‘q |
| Bitta mas’uliyat | “`useEverything`” sinovdan o‘tkazish va qayta ishlatish uchun qiyin |

| Nima yozish kerak | Qachon |
|---|---|
| **Oddiy funksiya** (utility) | Reaktivlik kerak emas: `formatDate`, `slugify` |
| **Composable** | Komponentga xos holat va logikani qayta ishlatish |
| **Pinia store** | Bir nechta sahifa/komponent bo‘ylab umumiy, uzoq yashaydigan holat (5-bob) |

## Komponentlar muloqoti xaritasi

::: fig Komponentlar o‘rtasida ma’lumot uzatishning besh yo‘li
<!--dg:vue_comm-->
:::

| Holat | Usul |
|---|---|
| Ota → bola ma’lumot | props |
| Bola → ota “nimadir bo‘ldi” | emit |
| Forma maydoni, toggle | `v-model` / `defineModel` |
| Ota bolaning ichki markup’ini moslashtiradi | slots (scoped slot — bola ma’lumot beradi) |
| Chuqur daraxt, bir xil kontekst (forma, doska, tab) | provide / inject |
| Aloqasi yo‘q komponentlar, sahifalararo holat | Pinia store |
| Global event bus (`mitt`) | Kamdan-kam; oqimni kuzatish qiyinlashadi |

## Custom directive va plaginlar

::: api const vNom: Directive = { mounted(el, binding) {}, updated() {}, unmounted() {} }
**Custom directive** — DOM elementiga past darajadagi xatti-harakat qo‘shish. `<script setup>` ichida `v` bilan boshlanadigan o‘zgaruvchi template’da `v-nom` direktivasi bo‘ladi. `binding.value` — direktivaga berilgan qiymat.

```ts [directives/autofocus.ts]
import type { Directive } from 'vue'
export const vAutofocus: Directive<HTMLElement, boolean | undefined> = {
  mounted(el, binding) { if (binding.value !== false) el.focus() },
}
```

```vue
<script setup lang="ts">
import { vAutofocus } from '~/directives/autofocus'
</script>
<template><input v-autofocus></template>
```

**Qachon:** faqat **past darajadagi DOM** ishi: fokus, tashqariga bosishni aniqlash, `IntersectionObserver`. Ko‘p holatda VueUse’da tayyor composable bor (`onClickOutside`, `useIntersectionObserver`) — 5-bob.

**Tipik xato:** directive ichida `innerHTML` bilan foydalanuvchi matnini yozish — Vue’ning XSS himoyasidan tashqarida. `unmounted` da listener’ni olib tashlamaslik.
:::

::: api createApp(App) · app.use(plugin) · app.config.errorHandler · app.mount('#app')
Vue ilovasini yaratish va sozlash (Nuxt’da bu ishni Nuxt qiladi, sozlash — plaginlarda, 6-bob).

```ts [main.ts]
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { router } from './router'

const app = createApp(App)
app.use(createPinia()).use(router)                        // plaginlar: global imkoniyatlar
app.config.errorHandler = (err, instance, info) => report(err, { info })   // komponentlardagi ushlanmagan xatolar
app.mount('#app')
```

**Qachon:** SPA (Vite + Vue) kirish nuqtasi; o‘z plaginingiz — `app.provide`, global komponent yoki direktivani ro‘yxatdan o‘tkazish uchun `{ install(app) { … } }` obyekti.
:::

## Performance

| Muammo | Yechim |
|---|---|
| 5000 qatorli ro‘yxat sekin | Virtual scroll (`useVirtualList`, `vue-virtual-scroller`), pagination |
| Katta obyektlar chuqur reaktiv | `shallowRef` / `markRaw` |
| Qimmat hisob har render’da | `computed` (kesh), template’da funksiya chaqirmaslik |
| Ro‘yxat elementlari keraksiz qayta render | Barqaror `key`, `v-memo="[item.id, item.updatedAt]"` |
| Hech o‘zgarmaydigan blok | `v-once` |
| Bosh sahifa bundle’i katta | `defineAsyncComponent`, route darajasida lazy import |
| `deep: true` watch katta obyektda | Aniq getter yoki `deep: 1` (3.5: chuqurlik soni) |
| Komponent juda katta | Bo‘lish: har biri o‘z holatini kuzatadi, kamroq qayta render |

## Tipik xatolar

| Xato | Belgisi | Tuzatish |
|---|---|---|
| Props’ni o‘zgartirish | Ogohlantirish yoki ota holati buziladi | emit / `defineModel` |
| `reactive` destructure | UI yangilanmaydi | `toRefs`, `ref` |
| Indeks — key | Input qiymatlari siljiydi | `:key="item.id"` |
| `computed` ichida yon ta’sir yoki `async` | Kutilmagan qayta hisob, Promise ko‘rsatiladi | `watch` |
| `watch` da `props.id` ni to‘g‘ridan-to‘g‘ri berish | Bir marta ishlaydi | `watch(() => props.id, …)` |
| Listener/interval tozalanmagan | Xotira oqishi, takroriy chaqiruvlar | `onUnmounted`, `onScopeDispose` |
| Composable’ni `await` dan keyin yoki shart ichida chaqirish | Hook komponentga bog‘lanmaydi | `setup` boshida sinxron |
| Template’da murakkab ifoda | O‘qish qiyin, har render’da hisob | `computed` ga chiqarish |
| `v-if` + `v-for` bir elementda | Ustuvorlik chalkashligi | `computed` bilan filtrlash |

## Xavfsizlik: Vue’dagi XSS yo‘llari

Vue `{{ }}` va atribut bog‘lashlarni **avtomatik escape** qiladi — foydalanuvchi matni HTML sifatida bajarilmaydi. Xavf Vue bu himoyani chetlab o‘tishga ruxsat bergan joylarda.

::: sec Vue’da XSS’ga olib keladigan joylar
| Xavfli kod | Nega xavfli | Himoya |
|---|---|---|
| `v-html="comment.body"` | HTML’ni tozalamasdan qo‘yadi | Markdown’ni xavfsiz render qilish + DOMPurify; imkon bo‘lsa — oddiy matn |
| `:href="user.website"` | `javascript:alert(1)` URL’i bosilganda bajariladi | Faqat `https:`/`mailto:` protokollariga ruxsat, `new URL()` bilan tekshirish |
| `:src` / `:action` foydalanuvchidan | Tashqi yoki `javascript:` manba | Allowlist |
| `:style="userStyle"` | CSS orqali clickjacking, ma’lumot sizdirish | Faqat aniq xususiyatlar va qiymatlar |
| `<component :is="userInput">` | Kutilmagan komponent | Ruxsat etilgan komponentlar xaritasi |
| Foydalanuvchi matnini template sifatida kompilyatsiya qilish (`template: userStr`, runtime compiler) | **Template injection** → to‘liq JS bajarish | Hech qachon; foydalanuvchi kontenti — faqat ma’lumot |
| `innerHTML` custom directive yoki `onMounted` ichida | Vue himoyasidan tashqarida | `textContent` |
:::

```ts [utils/safe-url.ts]
export function safeUrl(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined
  try {
    const url = new URL(raw, window.location.origin)
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : undefined
  } catch { return undefined }
}
// <a :href="safeUrl(user.website)" target="_blank" rel="noopener noreferrer">
```

## Yangi: Vue 3.5 va 3.6

::: new Vue 3.5 — barqaror qator (oxirgi patch 3.5.4x)
Reaktiv props destructure (standart qiymatlar bilan), `useTemplateRef()`, SSR uchun barqaror `useId()`, lazy hydration (`hydrateOnVisible`, `hydrateOnIdle`, `hydrateOnInteraction`), `onWatcherCleanup()`, `watch` uchun `deep: <son>` va `pause/resume`, `<Teleport defer>`, `data-allow-mismatch`. Reaktivlik tizimi xotira bo‘yicha sezilarli yengillashgan.
:::

::: new Vue 3.6 — release candidate (dekabr 2026: rc.17)
Asosiy mavzu — **Vapor Mode**: ixtiyoriy, Virtual DOM’siz kompilyatsiya rejimi. Shuningdek reaktivlik yadrosi yangilangan. 3.5 dan o‘tish buzuvchi o‘zgarishsiz rejalashtirilgan. Nuxt 4.6+ da sinash mumkin: `vue.vapor: true` yoki `<script setup vapor>` (Vue `^3.6.0-rc.2` talab qilinadi). Production’ga barqaror reliz chiqqach.
:::

## Mashqlar

:::: ex oson | `v-if` yoki `v-show`
Qaysi birini tanlaysiz va nega? (a) Admin bo‘lmagan foydalanuvchiga “O‘chirish” tugmasi ko‘rsatilmasin. (b) Kanban kartasini sichqoncha ustiga kelganda chiqadigan amallar paneli. (c) Og‘ir grafik joylashgan, kamdan-kam ochiladigan “Statistika” bo‘limi.
::: ans
(a) `v-if` — ruxsatga bog‘liq, kamdan-kam o‘zgaradi; DOM’da umuman bo‘lmasligi yaxshiroq (lekin haqiqiy himoya serverda!). (b) `v-show` — tez-tez almashadi. (c) `v-if` + `defineAsyncComponent` — ochilmaguncha kod ham yuklanmaydi.
:::
::::

:::: ex o‘rta | Nega yangilanmadi
UI `status` o‘zgarganini ko‘rsatmayapti. Sababini toping va ikki xil tuzating.
```ts
const filters = reactive({ status: 'todo', q: '' })
const { status } = filters
function showDone() { filters.status = 'done' }
// template: {{ status }}
```
::: ans
`const { status } = filters` — oddiy string nusxasi; reaktivlik bilan aloqasi uzilgan. Tuzatish: 1) `const { status } = toRefs(filters)` — endi `status` ref, `filters.status` bilan bog‘langan; 2) template’da to‘g‘ridan-to‘g‘ri `{{ filters.status }}`. Muqobil: boshidan `ref` lardan foydalanish.
:::
::::

:::: ex o‘rta | `computed` mi, `watch` mi
Qaysi biri mos va nega? (a) Tanlangan vazifalar soni. (b) Qidiruv so‘zi o‘zgarganda API’ga so‘rov. (c) Forma qoralamasini har o‘zgarishda `localStorage` ga yozish. (d) Muddati o‘tgan vazifalar ro‘yxati.
::: ans
(a) `computed` — sof hosila. (b) `watch` (debounce bilan) — asinxron yon ta’sir. (c) `watch(draft, save, { deep: true })` yoki VueUse `useStorage` — yon ta’sir. (d) `computed`. Qoida: qiymat qaytarsa — `computed`, tashqi dunyoga ta’sir qilsa — `watch`.
:::
::::

:::: ex oson | Props’ni o‘zgartirmaslik
Bola komponentda `props.task.status = 'done'` yozilgan. Nima uchun bu yomon va to‘g‘ri yo‘l qanday?
::: ans
Props — ota komponent ma’lumoti; bola uni o‘zgartirsa, ma’lumot oqimi kuzatib bo‘lmaydigan bo‘ladi (Vue obyekt ichini o‘zgartirishni har doim ham ogohlantirmaydi). To‘g‘ri: `emit('statusChange', task.id, 'done')`, ota o‘zi yangilaydi yoki store action chaqiradi.
:::
::::

:::: ex o‘rta | `defineModel` yozing
`StatusSelect` komponentini yozing: `v-model` orqali `TaskStatus` qabul qiladi va qaytaradi, `disabled` prop’i bor, uchta variantni `<select>` bilan ko‘rsatadi.
::: ans
```vue
<script setup lang="ts">
const model = defineModel<TaskStatus>({ required: true })
const { disabled = false } = defineProps<{ disabled?: boolean }>()
const options: { value: TaskStatus; label: string }[] = [
  { value: 'todo', label: 'Bajarilishi kerak' },
  { value: 'in_progress', label: 'Jarayonda' },
  { value: 'done', label: 'Bajarildi' },
]
</script>
<template>
  <select v-model="model" :disabled="disabled">
    <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
  </select>
</template>
```
:::
::::

:::: ex qiyin | `watch` va poyga holati
Foydalanuvchi tez-tez loyiha almashtirsa, eski loyihaning vazifalari yangisining ustiga yozilib qolmoqda. Kodni tuzating.
```ts
watch(() => route.params.projectId, async id => {
  tasks.value = await fetchTasks(id as string)
})
```
::: ans
Sekin javob tez javobdan keyin kelib, uni bosib ketadi (race condition). Tuzatish — eskisini bekor qilish:
```ts
watch(() => route.params.projectId as string, async id => {
  const ctrl = new AbortController()
  onWatcherCleanup(() => ctrl.abort())
  try { tasks.value = await fetchTasks(id, ctrl.signal) }
  catch (e) { if (!ctrl.signal.aborted) throw e }
}, { immediate: true })
```
Muqobil (bekor qilish imkoni bo‘lmasa): `let latest = 0; const my = ++latest; … if (my === latest) tasks.value = res`.
:::
::::

:::: ex o‘rta | Scoped slot
`TaskList` komponenti ro‘yxatni chiqaradi, lekin har qatorning ko‘rinishini ota hal qilishi kerak. Ota komponentda har qatorda sarlavha va qizil “muddati o‘tgan” belgisini chiqaring. Slot qanday e’lon qilinadi va ishlatiladi?
::: ans
Bola: `<li v-for="t in tasks" :key="t.id"><slot :task="t" :overdue="isOverdue(t)">{{ t.title }}</slot></li>`. Ota:
```vue
<TaskList :tasks="tasks">
  <template #default="{ task, overdue }">
    {{ task.title }} <span v-if="overdue" class="badge-danger">muddati o‘tgan</span>
  </template>
</TaskList>
```
:::
::::

:::: ex o‘rta | Composable yozing
`useDebouncedRef(initial, ms)` composable’ini yozing: ikki ref qaytarsin — `value` (darhol o‘zgaradi, input’ga bog‘lanadi) va `debounced` (oxirgi o‘zgarishdan `ms` o‘tib yangilanadi). Komponent yo‘q qilinganda taymer tozalansin.
::: ans
```ts
export function useDebouncedRef<T>(initial: T, ms = 300) {
  const value = ref(initial) as Ref<T>
  const debounced = ref(initial) as Ref<T>
  let t: ReturnType<typeof setTimeout> | undefined
  watch(value, v => { clearTimeout(t); t = setTimeout(() => { debounced.value = v }, ms) })
  onScopeDispose(() => clearTimeout(t))
  return { value, debounced }
}
```
Amalda VueUse’dagi `refDebounced` yoki `watchDebounced` ishlatiladi; mashq mexanizmni tushunish uchun.
:::
::::

:::: ex oson | Lifecycle
Komponent `window` ga `resize` listener qo‘shadi va har 30 soniyada bildirishnomalarni tekshiradi. Qaysi hook’larda nima qilish kerak? Nuxt SSR’da qaysi hook serverda ishlamaydi?
::: ans
`onMounted` — `addEventListener` va `setInterval` (DOM/`window` faqat brauzerda); `onUnmounted` (yoki `onBeforeUnmount`) — `removeEventListener` va `clearInterval`. SSR’da `onMounted`/`onUnmounted` serverda ishlamaydi — shuning uchun brauzer API’larini ular ichida ishlatish xavfsiz. Qisqaroq: VueUse `useEventListener` va `useIntervalFn` tozalashni o‘zi qiladi.
:::
::::

:::: ex qiyin | XSS’ni toping
Vazifa izohlari komponentida quyidagi kod bor. Qaysi qatorlar xavfli va qanday tuzatiladi?
```vue
<a :href="comment.author.website">{{ comment.author.name }}</a>
<div v-html="marked(comment.body)" />
<p :title="comment.body">{{ comment.body }}</p>
```
::: ans
1-qator: `website` = `javascript:…` bo‘lsa, bosilganda kod bajariladi → `safeUrl()` bilan faqat `http(s):`. 2-qator: Markdown → HTML’ni tozalamasdan `v-html` — XSS → `DOMPurify.sanitize(marked(body))` (yoki xavfsiz Markdown renderer) va CSP. 3-qator xavfsiz — atribut va interpolatsiya avtomatik escape qilinadi.
:::
::::

:::: ex o‘rta | `provide/inject` tiplash
Forma komponenti ichidagi istalgan chuqurlikdagi `FormField` komponentlari forma holatiga (`errors`, `register(name)`) murojaat qilishi kerak. Typed `InjectionKey` bilan yozing va `FormField` forma tashqarisida ishlatilsa aniq xato bersin.
::: ans
```ts
export interface FormCtx { errors: Ref<Record<string, string>>; register: (name: string) => void }
export const FormKey: InjectionKey<FormCtx> = Symbol('form')
// AppForm.vue
provide(FormKey, { errors, register })
// FormField.vue
const form = inject(FormKey)
if (!form) throw new Error('FormField faqat AppForm ichida ishlatiladi')
form.register(props.name)
```
:::
::::

:::: ex qiyin | Katta ro‘yxat performansi
3000 ta vazifali doskada har drag & drop’dan keyin UI 400 ms qotadi. `tasks` — `ref<Task[]>`, har karta `TaskCard` komponenti, saralash template’dagi `sortTasks(tasks)` funksiyasi bilan. Uchta yaxshilashni taklif qiling.
::: ans
1) `shallowRef` + o‘zgarmas yangilash (`tasks.value = tasks.value.map(...)`): chuqur proxy va 3000 obyektni kuzatish yo‘qoladi. 2) Saralashni `computed` ga chiqarish — har render’da emas, faqat ma’lumot o‘zgarganda. 3) Virtual scroll yoki ustun bo‘yicha pagination; kartalarda `v-memo="[t.id, t.version]"`. Har o‘zgarishdan keyin Vue DevTools/Performance paneli bilan o‘lchang.
:::
::::

:::: ex o‘rta | `defineModel` bilan komponent
`UiToggle` komponentini yozing: `v-model` (boolean) bilan ishlasin, `label` prop’i bo‘lsin, `disabled` bo‘lsa bosilmasin, klaviaturadan (Space/Enter) ham ishlasin va accessibility uchun to‘g‘ri rol va holatni bildirsin.
::: ans
```vue
<script setup lang="ts">
const on = defineModel<boolean>({ default: false })
const { label, disabled = false } = defineProps<{ label: string; disabled?: boolean }>()
function toggle() { if (!disabled) on.value = !on.value }
</script>

<template>
  <button type="button" role="switch" :aria-checked="on" :disabled="disabled"
          class="toggle" :class="{ 'toggle--on': on }" @click="toggle">
    {{ label }}
  </button>
</template>
```
`<button>` Space va Enter’ni o‘zi qo‘llab-quvvatlaydi — alohida `@keydown` kerak emas. `role="switch"` + `aria-checked` ekran o‘quvchiga holatni aytadi. Ishlatish: `<UiToggle v-model="settings.notifications" label="Bildirishnomalar" />`.
:::
::::

:::: ex oson | `computed` yoki `watch`
Har biri uchun to‘g‘ri API’ni tanlang: (a) bajarilgan vazifalar foizi; (b) filtr o‘zgarganda URL query’ni yangilash; (c) qidiruv so‘zi o‘zgarganda serverdan natija olish; (d) muddati o‘tgan vazifalar ro‘yxati; (e) forma qoralamasini `localStorage` ga saqlash.
::: ans
(a) `computed` — boshqa holatdan hisoblanadi. (b) `watch` — yon ta’sir (router). (c) `watch` + `onWatcherCleanup` (eski so‘rovni bekor qilish) yoki debounce bilan. (d) `computed`. (e) `watch(draft, save, { deep: true })` yoki `watchEffect` — yon ta’sir; yaxshisi VueUse `useLocalStorage`. Qoida: natija qiymat bo‘lsa — `computed`, natija harakat bo‘lsa — `watch`.
:::
::::

::: q
1. Vue komponent qanday yangilanadi: track, trigger, scheduler va patch’ni tushuntiring.
2. `v-if` va `v-show` farqi nima; qaysi biri qachon?
3. Nega `v-for` da indeks emas, `id` key bo‘lishi kerak?
4. `ref` va `reactive` farqi nima; qachon `shallowRef`?
5. `computed`, `watch` va `watchEffect` — har biri qachon?
6. Reaktivlik yo‘qoladigan to‘rtta holatni ayting.
7. Props, emit, `defineModel`, slot va provide/inject — har biri qaysi muloqot uchun?
8. `onMounted` va `onUnmounted` da odatda nima qilinadi va nega `onMounted` da ma’lumot yuklash SSR’da muammo?
9. Composable, oddiy funksiya va Pinia store o‘rtasida qanday tanlov qilasiz?
10. Vue qaysi holatlarda XSS’dan himoya qila olmaydi?
:::

::: src
- [Vue.js Guide](https://vuejs.org/guide/introduction.html)
- [Vue.js: Reactivity in Depth](https://vuejs.org/guide/extras/reactivity-in-depth.html)
- [Vue.js: Rendering Mechanism](https://vuejs.org/guide/extras/rendering-mechanism.html)
- [Vue.js: Composables](https://vuejs.org/guide/reusability/composables.html)
- [Vue.js: Security](https://vuejs.org/guide/best-practices/security.html)
- [Vue.js: Performance](https://vuejs.org/guide/best-practices/performance.html)
- [Announcing Vue 3.5](https://blog.vuejs.org/posts/vue-3-5)
- [vuejs/core releases (3.6 RC)](https://github.com/vuejs/core/releases)
:::
