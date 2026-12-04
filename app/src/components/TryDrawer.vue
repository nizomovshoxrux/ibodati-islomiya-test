<script setup>
import { ref, watch, nextTick } from 'vue'
import RunPad from './RunPad.vue'
import Icon from './Icon.vue'
import { sendToPlayground } from '../lib/playground.js'
import { go } from '../lib/router.js'
const props = defineProps({ open: Boolean, code: String, lang: String })
const emit = defineEmits(['close'])
const text = ref('')
const pad = ref(null)
const panel = ref(null)
watch(() => [props.open, props.code], ([o]) => {
  if (o) {
    text.value = props.code || ''
    nextTick(() => { panel.value && panel.value.focus(); pad.value && pad.value.run() })
  }
})
function toPlayground() { sendToPlayground(text.value, props.lang); emit('close'); go('#konsol') }
function onKey(e) { if (e.key === 'Escape') emit('close') }
</script>
<template>
  <Transition name="drawer">
    <div v-if="open" class="dr-wrap" @keydown="onKey">
      <div class="dr-bg" @click="emit('close')"></div>
      <aside ref="panel" class="dr" role="dialog" aria-modal="true" aria-label="Kodni sinash" tabindex="-1">
        <header class="dr-h">
          <Icon name="terminal" :size="18" />
          <b>Konsolda sinash</b>
          <span class="dr-l">{{ lang === 'ts' ? 'TypeScript' : 'JavaScript' }}</span>
          <span class="wk-sp"></span>
          <button class="btn btn-ghost btn-sm" type="button" @click="toPlayground"><Icon name="external" :size="14" /> Konsol sahifasida</button>
          <button class="ib" type="button" aria-label="Yopish" @click="emit('close')"><Icon name="x" :size="18" /></button>
        </header>
        <p class="dr-note">Kodni o‘zgartirib qayta ishga tushiring. Sandbox’da <code>tasks</code>, <code>users</code>, <code>sleep(ms)</code> va soxta <code>fetch('/api/…')</code> tayyor.</p>
        <RunPad ref="pad" v-model="text" :lang="lang === 'ts' ? 'ts' : 'js'" :min-lines="6" />
      </aside>
    </div>
  </Transition>
</template>
