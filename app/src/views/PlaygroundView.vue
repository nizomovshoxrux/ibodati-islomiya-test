<script setup>
import { ref, watch, onMounted } from 'vue'
import Icon from '../components/Icon.vue'
import RunPad from '../components/RunPad.vue'
import { SAMPLES, pg } from '../lib/playground.js'

const LANGS = [['js', 'JavaScript'], ['ts', 'TypeScript'], ['vue', 'Vue SFC']]
const read = k => { try { return localStorage.getItem('fq-pg:' + k) } catch { return null } }
const lang = ref(read('lang') || 'js')
const codes = ref({ js: read('js') ?? SAMPLES.js[0].code, ts: read('ts') ?? SAMPLES.ts[0].code, vue: read('vue') ?? SAMPLES.vue[0].code })
const pad = ref(null)
let t
watch([codes, lang], () => {
  clearTimeout(t)
  t = setTimeout(() => { try { localStorage.setItem('fq-pg:lang', lang.value); for (const k in codes.value) localStorage.setItem('fq-pg:' + k, codes.value[k]) } catch { /* ignore */ } }, 400)
}, { deep: true })
function take() {
  if (pg.incoming) {
    lang.value = pg.incoming.lang
    codes.value[pg.incoming.lang] = pg.incoming.code
    pg.incoming = null
  }
}
onMounted(take)
watch(() => pg.incoming, take)
function sample(e) {
  const s = SAMPLES[lang.value][Number(e.target.value)]
  if (s) { codes.value[lang.value] = s.code; setTimeout(() => pad.value && pad.value.run(), 30) }
  e.target.value = ''
}
</script>

<template>
  <div class="page pgv">
    <header class="pgv-h">
      <div>
        <h1 class="pg-t">Konsol</h1>
        <p class="pg-lead">Erkin maydon: JavaScript, TypeScript yoki Vue komponent yozing va natijani darhol ko‘ring. Sandbox’da <code>tasks</code>, <code>users</code>, <code>sleep(ms)</code>, soxta <code>fetch('/api/tasks')</code> hamda <code>test</code>/<code>expect</code>/<code>vi</code> tayyor.</p>
      </div>
    </header>
    <div class="pgv-bar">
      <div class="seg" role="tablist" aria-label="Til">
        <button v-for="l in LANGS" :key="l[0]" type="button" role="tab" :aria-selected="lang === l[0]" @click="lang = l[0]">{{ l[1] }}</button>
      </div>
      <select class="sel" aria-label="Namuna" @change="sample">
        <option value="">Namuna tanlang…</option>
        <option v-for="(s, i) in SAMPLES[lang]" :key="s.name" :value="i">{{ s.name }}</option>
      </select>
    </div>
    <RunPad ref="pad" v-model="codes[lang]" :lang="lang" :min-lines="16" layout="split" />
  </div>
</template>
