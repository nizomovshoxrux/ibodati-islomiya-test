<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import Icon from '../components/Icon.vue'
import ExerciseCard from '../components/ExerciseCard.vue'
import { route, go, exHash, chHash } from '../lib/router.js'
import { VOLUMES, exVol, exShort } from '../lib/volumes.js'
import { SPECS } from '../runner/exercise.js'
import { P, vdata, loadVolume, volStudy, volExerciseIds, exerciseById, zoneOf } from '../lib/store.js'

const kind = ref('all')    // all | run | theory
const state = ref('all')   // all | todo | done
const lvl = ref('all')
const detail = ref(null)
const vol = ref(route.ex ? exVol(route.ex) : route.vol || 1)
watch(() => route.ex, id => { if (id) vol.value = exVol(id) })
watch(() => route.vol, v => { if (v && !route.ex) vol.value = v })
watch(vol, v => loadVolume(v), { immediate: true })
const VOLTABS = VOLUMES.filter(v => v.file)
const volIds = computed(() => volExerciseIds(vol.value))
const volSpecs = computed(() => volIds.value.filter(id => SPECS[id]))
const doneHere = computed(() => volIds.value.filter(isDone).length)
const KINDS = [['all', 'Hammasi'], ['run', 'Amaliy (kod)'], ['theory', 'Nazariy']]
const STATES = [['all', 'Har qanday'], ['todo', 'Bajarilmagan'], ['done', 'Bajarilgan']]
const LVLS = [['all', 'Barcha darajalar'], ['oson', 'oson'], ['o‘rta', 'o‘rta'], ['qiyin', 'qiyin']]

const isDone = id => !!(P.ex[id] && P.ex[id].s === 'done')
function match(id) {
  const ex = exerciseById(id)
  if (!ex) return false
  if (kind.value === 'run' && !SPECS[id]) return false
  if (kind.value === 'theory' && SPECS[id]) return false
  if (state.value === 'todo' && isDone(id)) return false
  if (state.value === 'done' && !isDone(id)) return false
  if (lvl.value !== 'all' && ex.lvl !== lvl.value) return false
  return true
}
const rows = computed(() => volStudy(vol.value).map(c => ({
  c, z: zoneOf(c),
  cells: c.exercises.map(id => ({ id, n: exShort(id).split('.')[1], ok: match(id), done: isDone(id), rev: P.ex[id] && P.ex[id].rev, review: P.ex[id] && P.ex[id].s === 'review', run: !!SPECS[id] })),
})))
const visible = computed(() => rows.value.flatMap(r => r.cells.filter(c => c.ok).map(c => c.id)))
const runDone = computed(() => volSpecs.value.filter(isDone).length)
const sel = computed(() => route.ex && exerciseById(route.ex) ? route.ex : null)
const suggestion = computed(() => volSpecs.value.find(id => !isDone(id)) || volIds.value.find(id => !isDone(id)))
const pos = computed(() => visible.value.indexOf(sel.value))
const prevId = computed(() => (pos.value > 0 ? visible.value[pos.value - 1] : null))
const nextId = computed(() => (pos.value >= 0 && pos.value < visible.value.length - 1 ? visible.value[pos.value + 1] : visible.value.find(id => id !== sel.value && !isDone(id)) || null))
const selCh = computed(() => sel.value ? volStudy(exVol(sel.value)).find(c => c.exercises.includes(sel.value)) : null)

watch(sel, v => {
  if (v && innerWidth < 1200) nextTick(() => setTimeout(() => detail.value && detail.value.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40))
})
</script>

<template>
  <div class="page exv">
    <header class="exv-h">
      <div>
        <h1 class="pg-t">Mashqlar</h1>
        <p class="pg-lead">{{ vol }}-tomda {{ volIds.length }} ta mashq. <b>{{ volSpecs.length }} tasi amaliy</b> — kodni shu yerda yozasiz, testlar avtomatik tekshiradi. Qolganlari nazariy: javob yozib, namuna bilan solishtirasiz.</p>
      </div>
      <div class="exv-sum">
        <div><b>{{ doneHere }}</b><span>/{{ volIds.length }} bajarilgan</span></div>
        <div><b>{{ runDone }}</b><span>/{{ volSpecs.length }} amaliy</span></div>
      </div>
    </header>

    <div class="filters" role="group" aria-label="Filtrlar">
      <div class="seg seg-vol" role="tablist" aria-label="Tom"><button v-for="v in VOLTABS" :key="v.n" type="button" role="tab" :aria-selected="vol === v.n" :style="{ '--vc': v.color }" @click="vol = v.n; route.ex && go('#mashqlar')"><i></i>{{ v.n }} · {{ v.title }}</button></div>
      <div class="seg"><button v-for="k in KINDS" :key="k[0]" type="button" :aria-pressed="kind === k[0]" @click="kind = k[0]">{{ k[1] }}</button></div>
      <div class="seg"><button v-for="k in STATES" :key="k[0]" type="button" :aria-pressed="state === k[0]" @click="state = k[0]">{{ k[1] }}</button></div>
      <select v-model="lvl" class="sel" aria-label="Daraja"><option v-for="k in LVLS" :key="k[0]" :value="k[0]">{{ k[1] }}</option></select>
      <span class="filters-n">{{ visible.length }} ta mos</span>
    </div>

    <div class="exv-grid">
      <section class="exv-map card" aria-label="Mashqlar xaritasi">
        <p v-if="!rows.length" class="card-m">{{ vdata[vol] ? 'Bu tomda hali mashqlar yo‘q.' : 'Yuklanmoqda…' }}</p>
        <div v-for="r in rows" :key="r.c.num" class="exr" :style="{ '--z': r.z.css }">
          <a class="exr-l" :href="chHash(vol, r.c.num)"><span class="exr-n">{{ r.c.num }}</span><span class="exr-t">{{ r.c.short }}</span></a>
          <div class="exr-c">
            <a v-for="c in r.cells" :key="c.id" :href="exHash(c.id)" class="cell"
              :class="{ done: c.done, run: c.run, dim: !c.ok, sel: sel === c.id, review: c.review, rev: c.rev && !c.done }"
              :title="exShort(c.id) + (c.run ? ' · amaliy' : ' · nazariy') + (c.done ? ' · bajarilgan' : '')" :aria-label="'Mashq ' + exShort(c.id)">{{ c.n }}</a>
          </div>
        </div>
        <div class="exv-lg">
          <span><i class="cell done"></i> bajarilgan</span><span><i class="cell run"></i> amaliy</span><span><i class="cell"></i> nazariy</span><span><i class="cell review"></i> qayta ko‘rish</span>
        </div>
      </section>

      <section ref="detail" class="exv-d" :class="{ 'has-sel': sel }">
        <template v-if="sel">
          <div class="exv-nav">
            <a class="lnk" :href="chHash(exVol(sel), selCh.num)"><Icon name="book" :size="14" /> {{ selCh.num }}-bob · {{ selCh.short }}</a>
            <span class="wk-sp"></span>
            <button class="btn btn-sm btn-ghost" type="button" :disabled="!prevId" @click="go(exHash(prevId))"><Icon name="chevL" :size="14" /> Oldingi</button>
            <button class="btn btn-sm btn-ghost" type="button" :disabled="!nextId" @click="go(exHash(nextId))">Keyingi <Icon name="chevR" :size="14" /></button>
          </div>
          <ExerciseCard :id="sel" :key="sel" standalone />
        </template>
        <div v-else class="exv-empty card">
          <Icon name="target" :size="34" :stroke="1.6" />
          <h2>Mashqni tanlang</h2>
          <p>Chapdagi xaritadan istalgan katakni bosing. Ko‘k nuqtali kataklar — brauzerda kod yozib tekshiriladigan amaliy mashqlar.</p>
          <button v-if="suggestion" class="btn btn-pri" type="button" @click="go(exHash(suggestion))"><Icon name="play" :size="15" /> Tavsiya: {{ exShort(suggestion) }} — {{ exerciseById(suggestion).title.replace(/<[^>]+>/g, '') }}</button>
        </div>
      </section>
    </div>
  </div>
</template>
