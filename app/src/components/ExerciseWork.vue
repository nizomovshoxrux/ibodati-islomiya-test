<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import CodeEditor from './CodeEditor.vue'
import ConsoleView from './ConsoleView.vue'
import Icon from './Icon.vue'
import { runCode, runPredict, comparePredict, runTestsMode } from '../runner/exercise.js'
import { P, award, markAuto, markRevealed, countRun, xpFor } from '../lib/store.js'
import { highlight } from '../lib/highlight.js'
import { isDark } from '../lib/theme.js'
import { loadDraft as readDraft, saveDraft, pullDraft } from '../lib/drafts.js'
import { pgWarm, pgState } from '../runner/pg.js'

const props = defineProps({ id: String, spec: Object })
const emit = defineEmits(['solved'])
const spec = props.spec
const LANG = { js: 'JavaScript', ts: 'TypeScript', vue: 'Vue SFC', sql: 'SQL · PostgreSQL 19', dockerfile: 'Dockerfile', yaml: 'YAML', nginx: 'nginx.conf' }
const CONF = ['dockerfile', 'yaml', 'nginx', 'md', 'json']
const usesDb = spec.lang === 'sql' || spec.db === 'yes'

const loadDraft = () => readDraft(props.id)
const code = ref(spec.mode === 'predict' ? '' : (loadDraft() ?? spec.starter))
const guess = ref(spec.mode === 'predict' ? (loadDraft() ?? '') : '')
let saveT, touched = false, remote = false
watch([code, guess], () => {
  if (remote) { remote = false; return }
  touched = true
  clearTimeout(saveT)
  saveT = setTimeout(() => saveDraft(props.id, spec.mode === 'predict' ? guess.value : code.value), 400)
})
// boshqa qurilmada yozilgan yangiroq kod bo‘lsa — olib kelamiz (foydalanuvchi hali yozmagan bo‘lsa)
onMounted(() => {
  // bazani oldindan yuklab qo‘yamiz — birinchi ishga tushirish tez bo‘lsin
  if (usesDb) pgWarm().catch(() => {})
  pullDraft(props.id).then(c => {
    if (c == null || touched) return
    remote = true
    if (spec.mode === 'predict') guess.value = c
    else code.value = c
  })
})

const events = ref([])
const running = ref(false)
const result = ref(null)
const tab = ref('console')
const host = ref(null)
const showTests = ref(false)
const confirmReset = ref(false)
const ms = ref(null)
let current = null

const rec = computed(() => P.ex[props.id] || {})
const done = computed(() => rec.value.s === 'done')
const hasPreview = computed(() => !!spec.preview)
const helperCode = computed(() => spec.prelude || spec.globals || '')
const schemaCode = computed(() => spec.schema || '')
const testsCode = computed(() => spec.mode === 'code' ? spec.tests : '')

async function run() {
  if (running.value) return
  countRun()
  running.value = true
  result.value = null
  events.value = []
  const t0 = performance.now()
  if (current) current.dispose()
  current = null
  await nextTick()
  if (spec.mode === 'code') {
    current = runCode(spec, code.value, { container: host.value, visible: hasPreview.value, keep: true, dark: isDark(), onEvent: e => events.value.push(e) })
    const res = await current.done
    ms.value = Math.round(performance.now() - t0)
    running.value = false
    result.value = res
    if (res.ok) solved()
    else if (res.total && tab.value === 'preview' && res.passed < res.total) tab.value = 'console'
  } else if (spec.mode === 'tests') {
    const res = await runTestsMode(spec, code.value, { container: host.value, dark: isDark(), onEvent: e => events.value.push(e) })
    ms.value = Math.round(performance.now() - t0)
    running.value = false
    result.value = res
    if (res.ok) solved()
  }
}

async function checkPredict() {
  if (running.value) return
  countRun()
  running.value = true
  events.value = []
  const res = await runPredict(spec, { container: host.value, dark: isDark(), onEvent: e => events.value.push(e) })
  running.value = false
  const cmp = comparePredict(guess.value, res.lines)
  result.value = { ...cmp, lines: res.lines }
  if (cmp.ok) solved()
  else markRevealed(props.id)
}

function solved() {
  const g = award(props.id, { quality: 1, label: { auto: true } })
  markAuto(props.id)
  emit('solved', g)
}

function reset() {
  if (!confirmReset.value) { confirmReset.value = true; return }
  confirmReset.value = false
  code.value = spec.starter
  result.value = null
  events.value = []
}
const testsHtml = computed(() => highlight(testsCode.value || '', 'js'))
const helperHtml = computed(() => highlight(helperCode.value, 'js'))
const schemaHtml = computed(() => highlight(schemaCode.value, 'sql'))
const segs = computed(() => (result.value && result.value.tests ? result.value.tests : []))
onBeforeUnmount(() => { if (current) current.dispose() })
</script>

<template>
  <section class="wk" :class="['wk-' + spec.mode, { 'is-solved': done }]" aria-label="Amaliy mashq">
    <div v-if="spec.note" class="wk-note"><span class="wk-note-k">Talab</span><div v-html="spec.note"></div></div>

    <details v-if="schemaCode" class="wk-help">
      <summary><Icon name="database" :size="15" /> Tayyor jadvallar va ma’lumotlar (har ishga tushirishda qaytadan yaratiladi)</summary>
      <pre class="code wk-pre"><code v-html="schemaHtml"></code></pre>
    </details>
    <details v-if="helperCode" class="wk-help">
      <summary><Icon name="code" :size="15" /> Tayyor kod (sandbox’da e’lon qilingan)</summary>
      <pre class="code wk-pre"><code v-html="helperHtml"></code></pre>
    </details>

    <!-- predict -->
    <template v-if="spec.mode === 'predict'">
      <div class="wk-bar"><span class="wk-lang">{{ LANG[spec.lang] }}</span><span class="wk-hint">Kodni o‘qing, natijani taxmin qiling</span></div>
      <CodeEditor :model-value="spec.code" :lang="spec.lang" readonly :min-lines="3" label="Mashq kodi" />
      <label class="wk-glab" :for="'g-' + id">Konsolda nima chiqadi? Har qatorga bittadan.</label>
      <textarea :id="'g-' + id" v-model="guess" class="wk-guess" rows="4" spellcheck="false" placeholder="masalan:&#10;2&#10;1"></textarea>
      <div class="wk-tools">
        <button class="btn btn-pri" type="button" :disabled="running || !guess.trim()" @click="checkPredict"><Icon name="play" :size="15" /> Tekshirish</button>
        <span v-if="rec.rev && !done" class="wk-warn">Natija ko‘rsatilgan — keyingi to‘g‘ri javob XP’ning yarmini beradi</span>
      </div>
      <div v-if="result" class="pr" :class="result.ok ? 'is-ok' : 'is-no'">
        <div class="pr-h">{{ result.ok ? 'To‘g‘ri! Hammasi mos keldi.' : 'Ba’zi qatorlar mos kelmadi' }}</div>
        <ol class="pr-rows">
          <li v-for="(r, i) in result.rows" :key="i" :class="r.ok ? 'ok' : 'no'">
            <Icon :name="r.ok ? 'check' : 'x'" :size="14" :stroke="3" />
            <code>{{ r.expected }}</code>
            <span v-if="!r.ok" class="pr-got">siz: <code>{{ r.got || '—' }}</code></span>
          </li>
        </ol>
      </div>
    </template>

    <!-- code / tests -->
    <template v-else>
      <div class="wk-bar">
        <span class="wk-lang">{{ LANG[spec.lang] }}</span>
        <span class="wk-hint">{{ spec.mode === 'tests' ? 'Siz testlarni yozasiz' : spec.lang === 'sql' ? 'So‘rovni yozing va ishga tushiring' : CONF.includes(spec.lang) ? 'Faylni yozing — testlar uni tahlil qiladi' : 'Kodni yozing va ishga tushiring' }}</span>
        <span v-if="usesDb" class="wk-pg" :class="'pg-' + pgState.state" :title="pgState.version ? 'PostgreSQL ' + pgState.version + ' brauzerda (PGlite)' : 'PostgreSQL brauzerda (PGlite)'">
          <span class="dot" aria-hidden="true"></span>{{ pgState.state === 'ready' ? 'Baza tayyor' : pgState.state === 'loading' ? 'Baza yuklanmoqda…' : pgState.state === 'error' ? 'Baza xatosi' : 'Baza' }}</span>
        <button v-if="testsCode" class="lnk" type="button" :aria-expanded="showTests" @click="showTests = !showTests"><Icon name="flask" :size="14" /> {{ showTests ? 'Testlarni yashirish' : 'Testlarni ko‘rish' }}</button>
      </div>
      <Transition name="fold"><pre v-if="showTests" class="code wk-pre wk-tsrc"><code v-html="testsHtml"></code></pre></Transition>
      <CodeEditor v-model="code" :lang="spec.lang" :min-lines="8" @run="run" />
      <div class="wk-tools">
        <button class="btn btn-pri" type="button" :disabled="running" @click="run">
          <Icon name="play" :size="15" /> {{ spec.mode === 'tests' ? 'Testlarni tekshirish' : 'Ishga tushirish' }}
        </button>
        <kbd class="wk-kbd">Ctrl</kbd><span class="wk-plus">+</span><kbd class="wk-kbd">Enter</kbd>
        <span class="wk-sp"></span>
        <template v-if="confirmReset">
          <span class="wk-warn">Kod boshlang‘ich holatga qaytsinmi?</span>
          <button class="btn btn-sm" type="button" @click="reset">Ha</button>
          <button class="btn btn-sm btn-ghost" type="button" @click="confirmReset = false">Yo‘q</button>
        </template>
        <button v-else class="btn btn-ghost btn-sm" type="button" @click="reset"><Icon name="reset" :size="14" /> Qayta boshlash</button>
      </div>

      <!-- result summary -->
      <div v-if="result && spec.mode === 'code'" class="rs" :class="result.ok ? 'is-ok' : 'is-no'">
        <div class="rs-segs" aria-hidden="true"><span v-for="(t, i) in segs" :key="i" :class="t.ok ? 'ok' : 'no'" :style="{ animationDelay: i * 70 + 'ms' }"></span></div>
        <div class="rs-t">
          <template v-if="result.ok"><b>Barcha testlar o‘tdi</b> · {{ result.total }}/{{ result.total }}</template>
          <template v-else-if="result.status === 'compile' || result.status === 'syntax'"><b>Kod ishga tushmadi</b> — xatoni konsolda ko‘ring</template>
          <template v-else><b>{{ result.passed }}/{{ result.total }} test o‘tdi</b> — qizil qatorlarni ko‘ring</template>
        </div>
      </div>
      <div v-if="result && spec.mode === 'tests'" class="rs rs-mut" :class="result.ok ? 'is-ok' : 'is-no'">
        <ul class="mut">
          <li :class="result.correctOk ? 'ok' : 'no'"><Icon :name="result.correctOk ? 'check' : 'x'" :size="14" :stroke="3" />
            To‘g‘ri versiyada: {{ result.correct.tests.length - result.correct.failed.length }}/{{ result.correct.tests.length }} test o‘tdi</li>
          <li :class="result.enough ? 'ok' : 'no'"><Icon :name="result.enough ? 'check' : 'x'" :size="14" :stroke="3" />
            Testlar soni: {{ result.total }} (kamida {{ spec.minTests || 1 }})</li>
          <li v-for="m in result.mutants" :key="m.name" :class="m.caught ? 'ok' : 'no'">
            <Icon :name="m.caught ? 'bug' : 'x'" :size="14" :stroke="2.4" />
            Xatoli versiya — {{ m.name }}: {{ m.caught ? 'ushlandi' : 'testlaringiz sezmadi' }}
          </li>
          <li v-if="result.correctOk && !result.mutants.length" class="no"><Icon name="x" :size="14" :stroke="3" /> Xatoli versiyalar tekshirilmadi</li>
        </ul>
      </div>

      <div class="wk-out" :class="{ 'has-prev': hasPreview }">
        <div v-if="hasPreview" class="tabs" role="tablist">
          <button role="tab" :aria-selected="tab === 'console'" type="button" @click="tab = 'console'"><Icon name="terminal" :size="14" /> Konsol</button>
          <button role="tab" :aria-selected="tab === 'preview'" type="button" @click="tab = 'preview'"><Icon name="eye" :size="14" /> Ko‘rinish</button>
        </div>
        <ConsoleView v-show="!hasPreview || tab === 'console'" :events="events" :running="running" />
        <div v-if="hasPreview" v-show="tab === 'preview'" class="prev">
          <p v-if="!result && !running" class="prev-empty">Ishga tushiring — natija shu yerda ko‘rinadi. Bosish va yozish mumkin.</p>
          <div ref="host" class="run-host is-prev"></div>
        </div>
      </div>
    </template>
    <div v-if="!hasPreview" ref="host" class="run-host"></div>
  </section>
</template>
