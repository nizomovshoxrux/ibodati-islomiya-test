<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import Icon from './Icon.vue'
import { searchIndex, chapterOf } from '../lib/store.js'
import { go, exHash, chHash } from '../lib/router.js'
import { volByN } from '../lib/volumes.js'
const props = defineProps({ open: Boolean })
const emit = defineEmits(['close'])
const q = ref('')
const sel = ref(0)
const input = ref(null)
const list = ref(null)
const norm = s => s.toLowerCase().replace(/[‘’ʻʼ`´]/g, "'").replace(/\s+/g, ' ')
const KIND = { c: 'Bob', s: 'Bo‘lim', a: 'API', x: 'Mashq' }
const ICON = { c: 'book', s: 'list', a: 'code', x: 'pencil' }
const index = computed(() => searchIndex.value.map(e => ({ ...e, n: norm(e.t) })))
const results = computed(() => {
  const s = norm(q.value.trim())
  if (!s) {
    return index.value.filter(e => e.k === 'c').slice(0, 30)
  }
  const words = s.split(' ')
  const out = []
  for (const e of index.value) {
    if (!words.every(w => e.n.includes(w))) continue
    let score = e.n.startsWith(s) ? 0 : e.n.includes(s) ? 1 : 2
    score += { c: 0, a: 0.2, s: 0.4, x: 0.6 }[e.k]
    out.push({ ...e, score })
  }
  return out.sort((a, b) => a.score - b.score).slice(0, 40)
})
watch(() => props.open, o => { if (o) { q.value = ''; sel.value = 0; nextTick(() => input.value && input.value.focus()) } })
watch(q, () => (sel.value = 0))
function hashOf(e) {
  if (e.k === 'c') return chHash(e.v, e.ch)
  if (e.k === 'x') return exHash(e.id)
  return chHash(e.v, e.ch, e.id)
}
function pick(e) { if (!e) return; emit('close'); go(hashOf(e)) }
function key(e) {
  if (e.key === 'ArrowDown') { e.preventDefault(); sel.value = Math.min(results.value.length - 1, sel.value + 1); scroll() }
  else if (e.key === 'ArrowUp') { e.preventDefault(); sel.value = Math.max(0, sel.value - 1); scroll() }
  else if (e.key === 'Enter') { e.preventDefault(); pick(results.value[sel.value]) }
  else if (e.key === 'Escape') emit('close')
}
function scroll() { nextTick(() => { const el = list.value && list.value.querySelector('.is-sel'); el && el.scrollIntoView({ block: 'nearest' }) }) }
const chName = (v, n) => { const c = chapterOf(v, n); return (v > 1 ? volByN(v).title + ' · ' : '') + (c ? c.num + '. ' + c.short : '') }
</script>
<template>
  <Transition name="pal">
    <div v-if="open" class="pal-wrap" @mousedown.self="emit('close')">
      <div class="pal" role="dialog" aria-modal="true" aria-label="Qidirish">
        <div class="pal-in">
          <Icon name="search" :size="18" />
          <input ref="input" v-model="q" type="search" placeholder="Bob, mavzu, API yoki mashq…" aria-label="Qidiruv so‘zi" @keydown="key" />
          <kbd>Esc</kbd>
        </div>
        <ul ref="list" class="pal-list" role="listbox">
          <li v-for="(e, i) in results" :key="e.k + e.ch + e.id + i" role="option" :aria-selected="i === sel" :class="{ 'is-sel': i === sel }" @mousemove="sel = i" @click="pick(e)">
            <span class="pal-ic" :class="'k-' + e.k"><Icon :name="ICON[e.k]" :size="15" /></span>
            <span class="pal-t">{{ e.t }}</span>
            <span class="pal-m">{{ KIND[e.k] }}<template v-if="e.k !== 'c'"> · {{ chName(e.v, e.ch) }}</template><template v-else-if="e.v > 1"> · {{ e.v }}-tom</template></span>
          </li>
          <li v-if="!results.length" class="pal-none">“{{ q }}” bo‘yicha hech narsa topilmadi</li>
        </ul>
        <div class="pal-f"><span><kbd>↑</kbd><kbd>↓</kbd> tanlash</span><span><kbd>Enter</kbd> ochish</span></div>
      </div>
    </div>
  </Transition>
</template>
