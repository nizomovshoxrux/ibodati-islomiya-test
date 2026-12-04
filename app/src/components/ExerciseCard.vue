<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import Icon from './Icon.vue'
import { loadDraft, saveDraft, pullDraft } from '../lib/drafts.js'
import ExerciseWork from './ExerciseWork.vue'
import { SPECS } from '../runner/exercise.js'
import { P, exerciseById, xpFor, markRevealed, award, markReview } from '../lib/store.js'
import { exAnchor } from '../lib/router.js'
import { exShort } from '../lib/volumes.js'
import { highlight } from '../lib/highlight.js'

const props = defineProps({ id: String, standalone: Boolean })
const ex = computed(() => exerciseById(props.id))
const spec = computed(() => SPECS[props.id])
const rec = computed(() => P.ex[props.id] || {})
const status = computed(() => (rec.value.s === 'done' ? 'done' : rec.value.s === 'review' ? 'review' : 'todo'))
const xp = computed(() => xpFor(props.id))
const started = ref(props.standalone)
const showAnswer = ref(false)
const confirmReveal = ref(false)
const justSolved = ref(false)
const KIND = { code: 'Kod + testlar', predict: 'Natijani toping', tests: 'Test yozish' }
const LVL = { 'oson': 'o', 'o‘rta': 'm', 'qiyin': 'h' }

// theory answer draft
const mine = ref(loadDraft(props.id) || '')
let t, typed = false, fromServer = false
watch(mine, v => {
  if (fromServer) { fromServer = false; return }
  typed = true
  clearTimeout(t)
  t = setTimeout(() => saveDraft(props.id, v), 400)
})
onMounted(() => { pullDraft(props.id).then(c => { if (c != null && !typed) { fromServer = true; mine.value = c } }) })
const assessed = ref(false)

function reveal() {
  if (showAnswer.value) { showAnswer.value = false; return }
  if (status.value !== 'done' && !rec.value.rev && !confirmReveal.value && spec.value) { confirmReveal.value = true; return }
  confirmReveal.value = false
  if (status.value !== 'done') markRevealed(props.id)
  showAnswer.value = true
}
function compare() {
  if (status.value !== 'done' && mine.value.trim().length < 15) markRevealed(props.id)
  showAnswer.value = true
}
function assess(q) {
  assessed.value = true
  if (q === 0) markReview(props.id)
  else award(props.id, { quality: q })
}
function onSolved() {
  justSolved.value = true
  setTimeout(() => (justSolved.value = false), 1600)
}
const solHtml = computed(() => (spec.value && spec.value.solution ? highlight(spec.value.solution, spec.value.lang) : ''))
watch(() => props.id, () => { started.value = props.standalone; showAnswer.value = false; confirmReveal.value = false; assessed.value = false })
</script>

<template>
  <article v-if="ex" :id="exAnchor(id)" class="exc" :class="['is-' + status, { 'is-solved-now': justSolved, 'is-open': started || showAnswer }]">
    <header class="exc-h">
      <span class="exc-n">{{ exShort(id) }}</span>
      <div class="exc-ht">
        <h3 class="exc-t" v-html="ex.title"></h3>
        <div class="exc-meta">
          <span class="lvl" :class="'lvl-' + LVL[ex.lvl]">{{ ex.lvl }}</span>
          <span class="exc-kind" :class="{ 'is-run': spec }"><Icon :name="spec ? 'terminal' : 'pencil'" :size="13" /> {{ spec ? KIND[spec.mode] : 'Nazariy' }}</span>
          <span class="exc-xp" :class="{ 'is-got': status === 'done' }"><Icon name="zap" :size="13" />
            {{ status === 'done' ? rec.xp + ' XP olindi' : (rec.rev ? '+' + Math.round(xp / 2) + ' XP (javob ko‘rilgan)' : '+' + xp + ' XP') }}</span>
        </div>
      </div>
      <span class="exc-st" :title="status === 'done' ? 'Bajarilgan' : status === 'review' ? 'Qayta ko‘rish kerak' : 'Bajarilmagan'">
        <Icon v-if="status === 'done'" name="check" :size="16" :stroke="3" />
        <Icon v-else-if="status === 'review'" name="reset" :size="15" />
      </span>
    </header>

    <div class="exc-task ch-body" v-html="ex.task"></div>

    <ExerciseWork v-if="spec && started" :id="id" :spec="spec" @solved="onSolved" />

    <div v-if="!spec && !assessed && status !== 'done'" class="th">
      <label class="th-l" :for="'th-' + id">Javobingiz <span>— yozib, keyin namuna bilan solishtiring</span></label>
      <textarea :id="'th-' + id" v-model="mine" class="th-ta" rows="4" placeholder="Fikringizni qisqa yozing…"></textarea>
    </div>

    <div class="exc-act">
      <button v-if="spec && !started" class="btn btn-pri" type="button" @click="started = true">
        <Icon name="play" :size="15" /> {{ status === 'done' ? 'Qayta yechish' : 'Mashqni boshlash' }}
      </button>
      <button v-if="!spec && !showAnswer" class="btn btn-pri" type="button" @click="compare">
        <Icon name="eye" :size="15" /> Namuna bilan solishtirish
      </button>
      <button v-if="spec || showAnswer" class="btn btn-ghost" type="button" :aria-expanded="showAnswer" @click="reveal">
        <Icon name="bulb" :size="15" /> {{ showAnswer ? 'Javobni yashirish' : 'Javobni ko‘rish' }}
      </button>
      <span v-if="spec && !started" class="exc-hint">Brauzerda ishlaydi · avtomatik tekshiriladi</span>
    </div>

    <div v-if="confirmReveal" class="exc-confirm" role="alert">
      <span>Javobni ochsangiz, bu mashq uchun XP yarmiga tushadi.</span>
      <button class="btn btn-sm" type="button" @click="reveal">Ha, ko‘rsat</button>
      <button class="btn btn-sm btn-ghost" type="button" @click="confirmReveal = false">O‘zim yechaman</button>
    </div>

    <Transition name="fold">
      <div v-if="showAnswer" class="exc-ans">
        <div class="exc-ans-k">Javob</div>
        <div class="ch-body" v-html="ex.answer"></div>
        <template v-if="solHtml">
          <div class="exc-ans-k">Namuna yechim</div>
          <pre class="code wk-pre"><code v-html="solHtml"></code></pre>
        </template>
        <div v-if="!spec && status !== 'done' && !assessed" class="sa">
          <span class="sa-q">Javobingiz qanday chiqdi?</span>
          <button class="btn btn-sm sa-ok" type="button" @click="assess(1)"><Icon name="check" :size="14" :stroke="3" /> To‘g‘ri</button>
          <button class="btn btn-sm sa-mid" type="button" @click="assess(0.5)">Qisman</button>
          <button class="btn btn-sm btn-ghost" type="button" @click="assess(0)">Qayta o‘rganaman</button>
        </div>
      </div>
    </Transition>
  </article>
</template>
