<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import Icon from '../components/Icon.vue'
import ExerciseCard from '../components/ExerciseCard.vue'
import { route, go, chHash, exAnchor } from '../lib/router.js'
import { volByN, exShort } from '../lib/volumes.js'
import { SPECS } from '../runner/exercise.js'
import { vdata, loadVolume, chapterOf, volChapters, chapterProgress, zoneOf, markRead, rememberVisit, P, READ_XP } from '../lib/store.js'

const num = route.ch
const vol = route.vol || 1
const V = volByN(vol)
loadVolume(vol)
const data = computed(() => vdata[vol])
const ch = computed(() => chapterOf(vol, num))
const zone = computed(() => zoneOf(ch.value))
const pr = computed(() => (ch.value ? chapterProgress(ch.value) : null))
const apiCount = computed(() => (data.value ? data.value.api.filter(a => a.ch === num && !/^api0-/.test(a.id)).length : 0))
const runnable = computed(() => (ch.value ? ch.value.exercises.filter(id => SPECS[id]).length : 0))
const list = computed(() => volChapters(vol))
const idx = computed(() => list.value.findIndex(c => c.num === num))
const prev = computed(() => list.value[idx.value - 1])
const next = computed(() => list.value[idx.value + 1])
const body = ref(null)
const active = ref(null)
const prog = ref(0)
const tocOpen = ref(false)

const idToCh = computed(() => {
  const m = new Map()
  if (data.value) for (const e of data.value.search) if (e.k === 's' || e.k === 'a') m.set(e.id, e.ch)
  return m
})

function onClick(e) {
  const a = e.target.closest('a[href^="#"]')
  if (!a) return
  const id = decodeURIComponent(a.getAttribute('href').slice(1))
  if (!id || /^(bob-|t\d+-bob|tom-|mashqlar|konsol|yutuqlar)/.test(id)) return
  e.preventDefault()
  go(chHash(vol, idToCh.value.get(id) ?? num, id))
}

function tuneTry() {
  if (!body.value) return
  const chNum = num
  body.value.querySelectorAll('.code .try').forEach(b => {
    const pre = b.closest('.code').querySelector('pre')
    const txt = pre ? pre.textContent : ''
    const lang = b.dataset.lang
    const nodeOnly = /\bfrom ['"](node:|@nestjs|express|rxjs)|require\(|process\.|__dirname|\bfs\.|^\s*@[A-Z]\w*\(/m.test(txt)
    b.hidden = nodeOnly || !((vol === 1 && (chNum === 2 || chNum === 3)) || /console\.(log|table|warn|error)/.test(txt)) || /<template>|^\s*<script/m.test(txt)
  })
}

let io
function spy() {
  if (io) io.disconnect()
  if (!body.value) return
  const hs = [...body.value.querySelectorAll('h2[id]')]
  io = new IntersectionObserver(entries => {
    for (const en of entries) if (en.isIntersecting) { active.value = en.target.id; rememberVisit(vol, num, en.target.id) }
  }, { rootMargin: '-72px 0px -70% 0px' })
  hs.forEach(h => io.observe(h))
}
function onScroll() {
  const el = body.value
  if (!el) return
  const r = el.getBoundingClientRect()
  const total = r.height - innerHeight + 120
  prog.value = Math.max(0, Math.min(1, (-r.top + 80) / (total > 0 ? total : 1)))
}

function place(smooth) {
  nextTick(() => {
    if (route.sec) {
      const el = document.getElementById(route.sec)
      if (el) {
        el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' })
        if (el.classList.contains('exc') || el.classList.contains('api')) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash') }
        return
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' })
  })
}

watch(() => route.sec, () => { if (route.name === 'chapter' && route.ch === num && route.vol === vol) place(true) })
watch(ch, (c, o) => { if (c && !o) nextTick(() => { tuneTry(); spy(); place(false); onScroll() }) })

onMounted(() => {
  rememberVisit(vol, num, route.sec)
  tuneTry(); spy(); place(false)
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
})
onBeforeUnmount(() => { io && io.disconnect(); window.removeEventListener('scroll', onScroll) })

const justRead = ref(false)
function finish() {
  if (markRead(vol, num)) { justRead.value = true; setTimeout(() => (justRead.value = false), 1600) }
}
const leftEx = computed(() => (ch.value ? ch.value.exercises.filter(id => !(P.ex[id] && P.ex[id].s === 'done')) : []))
</script>

<template>
  <div v-if="ch" class="page chv" :style="{ '--z': zone.css, '--zb': zone.bg }">
    <div class="rprog" aria-hidden="true"><i :style="{ transform: `scaleX(${prog})` }"></i></div>
    <header class="chv-hero">
      <div class="chv-hero-in">
        <div class="chv-k"><span class="chv-st">{{ ch.num }}</span><a class="chv-vol" :href="'#tom-' + vol">{{ vol }}-tom · {{ V.title }}</a><span class="chv-dot">·</span><span>{{ ch.zonename || 'Kirish' }}</span></div>
        <h1 class="chv-t" v-html="ch.title"></h1>
        <p class="chv-en">{{ ch.en }}</p>
        <p class="chv-lead" v-html="ch.lead"></p>
        <div class="chv-f">
          <span v-if="ch.time"><Icon name="clock" :size="15" /> {{ ch.time }}</span>
          <span v-if="ch.versions"><Icon name="layers" :size="15" /> {{ ch.versions }}</span>
          <span v-if="apiCount"><Icon name="code" :size="15" /> {{ apiCount }} API kartasi</span>
          <span v-if="ch.exercises.length"><Icon name="pencil" :size="15" /> {{ ch.exercises.length }} mashq<template v-if="runnable"> · {{ runnable }} tasi brauzerda</template></span>
        </div>
        <div v-if="pr" class="chv-pg">
          <span class="bar"><i :style="{ width: Math.round(pr.pct * 100) + '%' }"></i></span>
          <span>{{ Math.round(pr.pct * 100) }}%<template v-if="pr.total"> · {{ pr.done }}/{{ pr.total }} mashq</template> · {{ pr.read ? 'o‘qilgan' : 'o‘qilmagan' }}</span>
        </div>
      </div>
    </header>

    <div class="chv-grid">
      <article ref="body" class="chv-body ch-body" @click="onClick">
        <details v-if="ch.toc.length" class="mtoc" :open="tocOpen" @toggle="e => (tocOpen = e.target.open)">
          <summary><Icon name="list" :size="16" /> Bob mundarijasi <span>{{ ch.toc.length }} bo‘lim</span></summary>
          <ol><li v-for="t in ch.toc" :key="t.id"><a :href="chHash(vol, ch.num, t.id)" @click="tocOpen = false"><span>{{ t.n }}</span><span v-html="t.title"></span></a></li></ol>
        </details>
        <template v-for="(b, i) in ch.blocks" :key="ch.num + '-' + i">
          <div v-if="b.t === 'h'" class="blk" v-html="b.html"></div>
          <ExerciseCard v-else :id="b.id" />
        </template>

        <section class="chv-end" :class="{ 'is-read': pr.read, pop: justRead }">
          <div class="chv-end-st"><Icon :name="pr.read ? 'check' : 'flag'" :size="22" :stroke="2.6" /></div>
          <div class="chv-end-b">
            <h2 class="chv-end-t">{{ pr.read ? 'Bob o‘qilgan' : 'Bob oxiriga yetdingiz' }}</h2>
            <p v-if="!pr.read">Bobni o‘qib chiqqan bo‘lsangiz belgilang — bekat yonadi va {{ READ_XP }} XP olasiz.</p>
            <p v-else-if="leftEx.length">Bekatni to‘liq yoqish uchun yana {{ leftEx.length }} ta mashq qoldi.</p>
            <p v-else>Bekat to‘liq yondi: bob o‘qilgan va barcha mashqlar bajarilgan.</p>
            <div class="chv-end-a">
              <button v-if="!pr.read" class="btn btn-pri" type="button" @click="finish"><Icon name="check" :size="15" :stroke="3" /> O‘qib chiqdim · +{{ READ_XP }} XP</button>
              <a v-if="leftEx.length" class="btn btn-soft" :href="chHash(vol, ch.num, exAnchor(leftEx[0]))"><Icon name="pencil" :size="15" /> {{ exShort(leftEx[0]) }}-mashqqa</a>
              <a v-if="next" class="btn btn-ghost" :href="chHash(vol, next.num)">Keyingi bob: {{ next.short }} <Icon name="arrowR" :size="15" /></a>
            </div>
          </div>
        </section>

        <nav class="pn" aria-label="Boblar orasida">
          <a v-if="prev" class="pn-a" :href="chHash(vol, prev.num)"><Icon name="chevL" :size="16" /><span><small>Oldingi</small>{{ prev.num }}. {{ prev.short }}</span></a>
          <span v-else></span>
          <a v-if="next" class="pn-a pn-n" :href="chHash(vol, next.num)"><span><small>Keyingi</small>{{ next.num }}. {{ next.short }}</span><Icon name="chevR" :size="16" /></a>
        </nav>
      </article>

      <aside class="chv-toc" aria-label="Bob mundarijasi">
        <div class="toc-k">Bu bobda</div>
        <ol>
          <li v-for="t in ch.toc" :key="t.id"><a :href="chHash(vol, ch.num, t.id)" :class="{ on: active === t.id }"><span class="toc-n">{{ t.n }}</span><span v-html="t.title"></span></a></li>
        </ol>
        <div v-if="pr && pr.total" class="toc-ex">
          <div class="toc-k">Mashqlar</div>
          <div class="toc-cells">
            <a v-for="id in ch.exercises" :key="id" :href="chHash(vol, ch.num, exAnchor(id))" class="cell"
              :class="{ done: P.ex[id] && P.ex[id].s === 'done', run: SPECS[id] }" :title="exShort(id)">{{ exShort(id).split('.')[1] }}</a>
          </div>
        </div>
      </aside>
    </div>
  </div>
  <div v-else class="page empty">
    <template v-if="!data"><p>Yuklanmoqda…</p></template>
    <template v-else><h1 class="pg-t">Bu bob hali yozilmoqda</h1><p>{{ vol }}-tomning {{ num }}-bobi tayyor bo‘lgach shu yerda ochiladi.</p><a class="btn" :href="'#tom-' + vol">{{ vol }}-tom sahifasiga</a></template>
  </div>
</template>
