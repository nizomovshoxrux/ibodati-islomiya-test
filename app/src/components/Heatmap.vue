<script setup>
import { computed } from 'vue'
import { P, dayKey } from '../lib/store.js'
const WEEKS = 14
const cols = computed(() => {
  const today = new Date()
  const start = new Date(today)
  const dow = (today.getDay() + 6) % 7 // Monday = 0
  start.setDate(today.getDate() - dow - (WEEKS - 1) * 7)
  const out = []
  for (let w = 0; w < WEEKS; w++) {
    const col = []
    for (let d = 0; d < 7; d++) {
      const day = new Date(start)
      day.setDate(start.getDate() + w * 7 + d)
      const k = dayKey(day)
      const xp = P.days[k] || 0
      col.push({ k, xp, future: day > today, lv: xp === 0 ? 0 : xp < 15 ? 1 : xp < 30 ? 2 : xp < 50 ? 3 : 4, label: day.toLocaleDateString('uz-UZ', { day: 'numeric', month: 'short' }) })
    }
    out.push(col)
  }
  return out
})
const active = computed(() => cols.value.flat().filter(c => c.xp > 0).length)
</script>
<template>
  <div class="hm">
    <div class="hm-g" role="img" :aria-label="`So‘nggi ${WEEKS} haftada ${active} kun faol`">
      <div v-for="(col, i) in cols" :key="i" class="hm-c">
        <span v-for="d in col" :key="d.k" class="hm-d" :class="['l' + d.lv, { f: d.future }]" :title="d.future ? '' : `${d.label}: ${d.xp} XP`"></span>
      </div>
    </div>
    <div class="hm-lg"><span>Kam</span><i class="hm-d l0"></i><i class="hm-d l1"></i><i class="hm-d l2"></i><i class="hm-d l3"></i><i class="hm-d l4"></i><span>Ko‘p</span></div>
  </div>
</template>
