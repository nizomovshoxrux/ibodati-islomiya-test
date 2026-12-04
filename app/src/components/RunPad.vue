<script setup>
import { ref, computed, onBeforeUnmount, nextTick, watch } from 'vue'
import CodeEditor from './CodeEditor.vue'
import ConsoleView from './ConsoleView.vue'
import Icon from './Icon.vue'
import { run } from '../runner/host.js'
import { countRun } from '../lib/store.js'
import { isDark } from '../lib/theme.js'

const props = defineProps({ lang: { type: String, default: 'js' }, modelValue: String, minLines: { type: Number, default: 10 }, layout: { type: String, default: 'stack' } })
const emit = defineEmits(['update:modelValue'])
const code = computed({ get: () => props.modelValue, set: v => emit('update:modelValue', v) })
const events = ref([])
const running = ref(false)
const ms = ref(null)
const host = ref(null)
const tab = ref('console')
const isVue = computed(() => props.lang === 'vue')
let cur = null

async function go() {
  if (running.value) return
  countRun()
  events.value = []
  running.value = true
  if (cur) cur.dispose()
  await nextTick()
  const libs = []
  if (/\bmarked\b/.test(code.value)) libs.push('marked')
  if (/\bDOMPurify\b/.test(code.value)) libs.push('dompurify')
  if (props.lang !== 'vue' && /\bVue\b|from ['"]vue['"]/.test(code.value)) libs.push('vue')
  const t0 = performance.now()
  cur = run({ lang: props.lang, code: code.value, libs, container: host.value, visible: isVue.value, keep: true, dark: isDark(), collectTests: /\b(test|it)(\.each)?\s*\(/.test(code.value), onEvent: e => events.value.push(e) })
  const res = await cur.done
  ms.value = Math.round(performance.now() - t0)
  running.value = false
  if (isVue.value && !events.value.some(e => e.type === 'error')) tab.value = 'preview'
  const s = res.summary
  if (s && s.total) events.value.push({ type: 'note', text: `${s.passed}/${s.total} test o‘tdi` })
}
function clear() { events.value = [] }
watch(() => props.lang, () => { events.value = []; tab.value = 'console'; if (cur) { cur.dispose(); cur = null } })
onBeforeUnmount(() => cur && cur.dispose())
defineExpose({ run: go })
</script>

<template>
  <div class="pad" :class="'pad-' + layout">
    <div class="pad-ed">
      <CodeEditor v-model="code" :lang="lang" :min-lines="minLines" @run="go" />
      <div class="wk-tools">
        <button class="btn btn-pri" type="button" :disabled="running" @click="go"><Icon name="play" :size="15" /> Ishga tushirish</button>
        <kbd class="wk-kbd">Ctrl</kbd><span class="wk-plus">+</span><kbd class="wk-kbd">Enter</kbd>
        <span class="wk-sp"></span>
        <span v-if="ms != null && !running" class="pad-ms">{{ ms }} ms</span>
        <button class="btn btn-ghost btn-sm" type="button" @click="clear">Tozalash</button>
      </div>
    </div>
    <div class="pad-out">
      <div v-if="isVue" class="tabs" role="tablist">
        <button role="tab" type="button" :aria-selected="tab === 'console'" @click="tab = 'console'"><Icon name="terminal" :size="14" /> Konsol</button>
        <button role="tab" type="button" :aria-selected="tab === 'preview'" @click="tab = 'preview'"><Icon name="eye" :size="14" /> Ko‘rinish</button>
      </div>
      <ConsoleView v-show="!isVue || tab === 'console'" :events="events" :running="running" />
      <div v-if="isVue" v-show="tab === 'preview'" class="prev">
        <p v-if="!running && !ms" class="prev-empty">Ishga tushiring — komponent shu yerda chiziladi.</p>
        <div ref="host" class="run-host is-prev"></div>
      </div>
      <div v-else ref="host" class="run-host"></div>
    </div>
  </div>
</template>
