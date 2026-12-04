<script setup>
import { computed, onMounted } from 'vue'
import Icon from '../components/Icon.vue'
import RouteMap from '../components/RouteMap.vue'
import { route, chHash } from '../lib/router.js'
import { SPECS } from '../runner/exercise.js'
import { volByN, STATUS } from '../lib/volumes.js'
import { vdata, loadVolume, stationsOf, chapterProgress, zoneOf, volProgress, currentChapter, volExerciseIds } from '../lib/store.js'

const n = route.vol
const v = computed(() => volByN(n))
onMounted(() => loadVolume(n))
const loaded = computed(() => !!vdata[n])
const st = computed(() => stationsOf(n).map(s => ({ ...s, pr: s.ch ? chapterProgress(s.ch) : null, z: s.ch ? zoneOf(s.ch) : null })))
const pr = computed(() => (loaded.value ? volProgress(n) : null))
const exIds = computed(() => volExerciseIds(n))
const runnable = computed(() => exIds.value.filter(id => SPECS[id]).length)
const firstCh = computed(() => st.value.find(s => s.ch))
const cur = computed(() => (currentChapter.value && (currentChapter.value.vol || 1) === n ? currentChapter.value : null))
const cta = computed(() => cur.value ? { href: chHash(n, cur.value.num), label: 'Davom ettirish', sub: cur.value.num + '-bob' }
  : firstCh.value ? { href: chHash(n, firstCh.value.num), label: 'Boshlash', sub: firstCh.value.num + '-bob' } : null)
const written = computed(() => st.value.filter(s => s.ch).length)
</script>

<template>
  <div v-if="v" class="page vv" :style="{ '--vc': v.color, '--vb': v.bg }">
    <header class="vv-hero">
      <div class="vv-in">
        <div class="vv-k"><span class="vv-n">{{ v.n }}</span><span>{{ v.n }}-tom</span><span class="chv-dot">·</span><span>{{ v.weeks }}</span><span class="vv-chip" :class="'st-' + v.status">{{ STATUS[v.status] }}</span></div>
        <h1 class="vv-t">{{ v.long }}</h1>
        <p class="vv-sub">{{ v.sub }}</p>
        <p class="vv-lead">{{ v.text }}</p>
        <div class="vv-f">
          <span><Icon name="book" :size="15" /> {{ st.length }} bob<template v-if="v.status === 'writing'"> · {{ written }} tasi tayyor</template></span>
          <span v-if="exIds.length"><Icon name="pencil" :size="15" /> {{ exIds.length }} mashq<template v-if="runnable"> · {{ runnable }} tasi brauzerda</template></span>
        </div>
        <div v-if="pr && pr.total" class="chv-pg vv-pg">
          <span class="bar"><i :style="{ width: Math.round(pr.pct * 100) + '%' }"></i></span>
          <span>{{ Math.round(pr.pct * 100) }}% · {{ pr.done }}/{{ pr.total }} mashq · {{ pr.read }}/{{ pr.chapters }} bob o‘qilgan</span>
        </div>
        <div v-if="cta" class="dh-cta vv-cta"><a class="btn btn-pri btn-lg" :href="cta.href"><Icon name="play" :size="16" /> {{ cta.label }} <span class="btn-sub">{{ cta.sub }}</span></a></div>
      </div>
    </header>

    <div class="vv-body">
      <section v-if="v.status !== 'planned'" class="card map-card">
        <header class="card-h"><h2>O‘quv yo‘li</h2><span class="card-m">{{ v.status === 'writing' ? 'Uzuq chiziqli bekatlar hali yozilmoqda' : 'Bekatni bosing' }}</span></header>
        <RouteMap :vol="n" />
      </section>
      <section v-else class="card vv-plan">
        <Icon name="calendar" :size="28" :stroke="1.6" />
        <div>
          <h2>Bu tom rejada</h2>
          <p>{{ v.n }}-tom oldingi tomlar tugagach shu tuzilmada yoziladi: har mavzu uchun API kartalari, diagrammalar, xavfsizlik, 10+ mashq va manbalar. Quyida — rejalashtirilgan boblar.</p>
        </div>
      </section>

      <section class="card">
        <header class="card-h"><h2>Boblar</h2><span class="card-m">{{ written }}/{{ st.length }} tayyor</span></header>
        <div class="chg">
          <template v-for="s in st" :key="s.num">
            <a v-if="s.ch" class="chc" :href="chHash(n, s.num)" :class="{ done: s.pr.complete, here: cur && cur.num === s.num }" :style="{ '--z': s.z.css, '--zb': s.z.bg }">
              <span class="chc-st"><Icon v-if="s.pr.complete" name="check" :size="16" :stroke="3" /><template v-else>{{ s.num }}</template></span>
              <span class="chc-b">
                <span class="chc-z">{{ s.ch.zonename || 'Kirish' }}<template v-if="s.ch.time"> · {{ s.ch.time }}</template></span>
                <b class="chc-t">{{ s.ch.short }}</b>
                <span class="chc-en">{{ s.ch.en }}</span>
                <span class="chc-bar"><i :style="{ width: Math.round(s.pr.pct * 100) + '%' }"></i></span>
                <span class="chc-m">
                  <template v-if="s.pr.total">{{ s.pr.done }}/{{ s.pr.total }} mashq</template><template v-else>Mashqsiz bob</template>
                  <span v-if="s.pr.read" class="chc-read"><Icon name="book" :size="12" /> o‘qilgan</span>
                </span>
              </span>
            </a>
            <div v-else class="chc chc-na" :style="{ '--z': v.color }">
              <span class="chc-st">{{ s.num }}</span>
              <span class="chc-b">
                <span class="chc-z">{{ v.status === 'writing' ? 'Yozilmoqda' : 'Rejada' }}</span>
                <b class="chc-t">{{ s.short }}</b>
                <span class="chc-m"><span><Icon :name="v.status === 'writing' ? 'pencil' : 'lock'" :size="12" /> hali ochilmagan</span></span>
              </span>
            </div>
          </template>
        </div>
      </section>
    </div>
  </div>
</template>
