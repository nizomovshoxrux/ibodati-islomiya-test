<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { highlight } from '../lib/highlight.js'

const props = defineProps({
  modelValue: { type: String, default: '' },
  lang: { type: String, default: 'js' },
  readonly: Boolean,
  label: { type: String, default: 'Kod muharriri' },
  minLines: { type: Number, default: 6 },
})
const emit = defineEmits(['update:modelValue', 'run'])
const ta = ref(null)
const pre = ref(null)
const lines = computed(() => Math.max(props.minLines, props.modelValue.split('\n').length))
const html = computed(() => highlight(props.modelValue, props.lang) + '\n')

function sync() {
  if (pre.value && ta.value) pre.value.scrollLeft = ta.value.scrollLeft
}
function onInput(e) { emit('update:modelValue', e.target.value) }

function insert(text) {
  const el = ta.value
  el.focus()
  if (!document.execCommand || !document.execCommand('insertText', false, text)) {
    const { selectionStart: s, selectionEnd: e, value } = el
    el.value = value.slice(0, s) + text + value.slice(e)
    el.selectionStart = el.selectionEnd = s + text.length
    emit('update:modelValue', el.value)
  }
}
function lineStart(v, pos) { return v.lastIndexOf('\n', pos - 1) + 1 }

function onKey(e) {
  const el = ta.value
  if ((e.ctrlKey || e.metaKey) && (e.key === 'Enter' || e.key === 's')) { e.preventDefault(); emit('run'); return }
  if (props.readonly) return
  if (e.key === 'Escape') { el.blur(); return }
  const { selectionStart: s, selectionEnd: en, value: v } = el
  if (e.key === 'Tab') {
    e.preventDefault()
    const ls = lineStart(v, s)
    if (s !== en && v.slice(s, en).includes('\n')) {
      // block indent / outdent
      const block = v.slice(ls, en)
      const next = e.shiftKey ? block.replace(/^ {1,2}/gm, '') : block.replace(/^/gm, '  ')
      el.setSelectionRange(ls, en)
      insert(next)
      el.setSelectionRange(ls, ls + next.length)
    } else if (e.shiftKey) {
      const n = v.slice(ls, ls + 2).match(/^ {1,2}/)
      if (n) { el.setSelectionRange(ls, ls + n[0].length); insert(''); el.setSelectionRange(s - n[0].length, s - n[0].length) }
    } else insert('  ')
    return
  }
  if (e.key === 'Enter' && !e.shiftKey && !e.altKey) {
    e.preventDefault()
    const ls = lineStart(v, s)
    const indent = v.slice(ls).match(/^[ \t]*/)[0]
    const before = v.slice(ls, s).trimEnd()
    const after = v[en]
    const opens = /[{([]$/.test(before) || (/^\s*<(?!\/)[^>]*[^/]>$/.test(before) && !/<\/[^>]+>$/.test(before))
    if (opens && after && /[)}\]<]/.test(after)) {
      insert('\n' + indent + '  ' + '\n' + indent)
      const p = s + 1 + indent.length + 2
      el.setSelectionRange(p, p)
    } else insert('\n' + indent + (opens ? '  ' : ''))
    return
  }
  const pairs = { '(': ')', '[': ']', '{': '}' }
  if (pairs[e.key] && s !== en) {
    e.preventDefault()
    insert(e.key + v.slice(s, en) + pairs[e.key])
    return
  }
  if (/[)\]}]/.test(e.key) && v[s] === e.key && s === en) {
    // type-over a closing bracket that is already there only if the line was auto-closed
    return
  }
}
defineExpose({ focus: () => ta.value && ta.value.focus() })
watch(() => props.modelValue, () => nextTick(sync))
</script>

<template>
  <div class="ed" :class="{ 'is-ro': readonly }" :style="{ '--lines': lines }">
    <div class="ed-gut" aria-hidden="true"><span v-for="n in lines" :key="n">{{ n }}</span></div>
    <div class="ed-area">
      <pre ref="pre" class="ed-pre code" aria-hidden="true"><code v-html="html"></code></pre>
      <textarea ref="ta" class="ed-ta" :value="modelValue" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off"
        autocorrect="off" :readonly="readonly" :aria-label="label" @input="onInput" @keydown="onKey" @scroll="sync"></textarea>
    </div>
  </div>
</template>
