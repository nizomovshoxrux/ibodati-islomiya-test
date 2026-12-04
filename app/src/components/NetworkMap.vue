<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { VOLUMES, STATUS } from '../lib/volumes.js'
import { vdata, stationsOf, chapterProgress, currentChapter, volProgress, zoneOf } from '../lib/store.js'
import { chHash, volHash } from '../lib/router.js'

const track = ref(null)
const W = ref(640)
let ro
onMounted(() => {
  ro = new ResizeObserver(([e]) => { W.value = Math.max(200, Math.round(e.contentRect.width)) })
  const el = Array.isArray(track.value) ? track.value[0] : track.value
  if (el) { ro.observe(el); W.value = Math.max(200, el.clientWidth || 640) }
})
onBeforeUnmount(() => ro && ro.disconnect())

const rows = computed(() => VOLUMES.map(v => {
  const st = stationsOf(v.n)
  const pad = 12
  const step = (W.value - pad * 2) / Math.max(1, st.length - 1)
  const cur = currentChapter.value
  const pts = st.map((s, i) => {
    const pr = s.ch ? chapterProgress(s.ch) : null
    return {
      ...s, x: pad + i * step, pr,
      color: s.ch ? zoneOf(s.ch).css : v.color,
      state: !s.ch ? 'na' : pr.complete ? 'done' : pr.pct > 0 ? 'part' : 'none',
      here: !!(cur && s.ch && (cur.vol || 1) === v.n && cur.num === s.num),
    }
  })
  const pr = vdata[v.n] ? volProgress(v.n) : null
  // the line is lit up to the furthest station with any progress
  let lit = -1
  pts.forEach((p, i) => { if (p.pr && p.pr.pct > 0) lit = i })
  return { ...v, pts, pr, lit, litX: lit >= 0 ? pts[lit].x : pad }
}))
const r = computed(() => (W.value < 420 ? 6 : 8))
</script>

<template>
  <div class="nw">
    <div v-for="v in rows" :key="v.n" class="nw-row" :class="'st-' + v.status" :style="{ '--vc': v.color, '--vb': v.bg }">
      <a class="nw-l" :href="volHash(v.n)">
        <span class="nw-n">{{ v.n }}</span>
        <span class="nw-t"><b>{{ v.title }}</b><small>{{ v.pr ? Math.round(v.pr.pct * 100) + '% · ' + v.pr.done + '/' + v.pr.total + ' mashq' : STATUS[v.status] }}</small></span>
      </a>
      <div ref="track" class="nw-tr">
        <svg :width="W" height="40" :viewBox="`0 0 ${W} 40`" role="img" :aria-label="`${v.n}-tom ${v.title}: ${v.pts.length} bekat`">
          <line :x1="12" y1="20" :x2="W - 12" y2="20" class="nw-base" :stroke-dasharray="v.status === 'planned' ? '2 9' : null" />
          <line v-if="v.lit >= 0" :x1="12" y1="20" :x2="v.litX" y2="20" class="nw-lit" pathLength="1" />
          <component :is="p.ch ? 'a' : 'g'" v-for="p in v.pts" :key="p.num" :href="p.ch ? chHash(v.n, p.num) : null" class="nw-st" :class="['is-' + p.state, { here: p.here }]" :style="{ '--z': p.color }">
            <title>{{ v.n }}-tom · {{ p.num }}. {{ p.short }}{{ p.pr ? ' — ' + Math.round(p.pr.pct * 100) + '%' : v.status === 'planned' ? ' — rejada' : ' — yozilmoqda' }}</title>
            <circle v-if="p.here" :cx="p.x" cy="20" :r="r + 7" class="nw-halo" />
            <circle :cx="p.x" cy="20" :r="r" class="nw-dot" />
            <circle v-if="p.state === 'part'" :cx="p.x" cy="20" :r="r" class="nw-arc" pathLength="1" :stroke-dasharray="`${p.pr.pct} 1`" :transform="`rotate(-90 ${p.x} 20)`" />
          </component>
        </svg>
      </div>
    </div>
  </div>
</template>
