<script setup>
import { computed, onMounted, nextTick } from 'vue'
import Icon from '../components/Icon.vue'
import Ring from '../components/Ring.vue'
import NetworkMap from '../components/NetworkMap.vue'
import Heatmap from '../components/Heatmap.vue'
import { route, chHash, exHash, volHash } from '../lib/router.js'
import { SPECS } from '../runner/exercise.js'
import { VOLUMES, STATUS, volByN } from '../lib/volumes.js'
import {
  P, profile, vdata, chapterProgress, currentChapter, lastVisit, xpTotal, level, todayXp, DAILY_GOAL,
  streak, doneCount, allExerciseIds, readCount, allStudy, ACHIEVEMENTS, overallPct, LEVELS, volProgress, stationsOf, isDone,
} from '../lib/store.js'

const hour = new Date().getHours()
const hello = hour < 5 ? 'Xayrli tun' : hour < 11 ? 'Xayrli tong' : hour < 18 ? 'Xayrli kun' : 'Xayrli kech'
const started = computed(() => xpTotal.value > 0)
const cur = computed(() => currentChapter.value)
const curVol = computed(() => volByN(cur.value ? cur.value.vol || 1 : 1))
const curPr = computed(() => (cur.value ? chapterProgress(cur.value) : null))
const nextEx = computed(() => {
  if (!cur.value) return null
  const ids = cur.value.exercises.filter(id => !isDone(id))
  return ids.find(id => SPECS[id]) || ids[0] || null
})
const contHref = computed(() => {
  if (!cur.value) return '#bob-0'
  const v = cur.value.vol || 1
  return chHash(v, cur.value.num, lastVisit.vol === v && lastVisit.ch === cur.value.num ? lastVisit.sec : null)
})
const goalPct = computed(() => Math.min(1, todayXp.value / DAILY_GOAL))
const runnableLeft = computed(() => Object.keys(SPECS).filter(id => vdata[id[0] === 't' ? Number(id[1]) : 1] && !isDone(id)).length)
const vols = computed(() => VOLUMES.map(v => {
  const st = stationsOf(v.n)
  return { ...v, pr: vdata[v.n] ? volProgress(v.n) : null, written: st.filter(s => s.ch).length, total: st.length }
}))
const achList = computed(() => ACHIEVEMENTS.map(a => ({ ...a, got: !!P.ach[a.id] })))
const achGot = computed(() => achList.value.filter(a => a.got).length)
const short = id => (id && id[0] === 't' ? id.slice(id.indexOf(':') + 1) : id)

onMounted(() => {
  if (route.sec === 'yutuqlar') nextTick(() => { const el = document.getElementById('yutuqlar'); el && el.scrollIntoView({ behavior: 'smooth', block: 'start' }) })
})
</script>

<template>
  <div class="page dash">
    <section class="dh">
      <div class="dh-l">
        <p class="eyebrow">Full-stack + AI qo‘llanma · 5 tom · 32 hafta</p>
        <h1 class="dh-t">{{ started ? `${hello}${profile.name ? ', ' + profile.name : ''}!` : 'Frontend’dan AI’gacha — bekatma‑bekat' }}</h1>
        <p v-if="started && cur" class="dh-lead">
          Siz <b>{{ curVol.title }} · {{ cur.num }}-bob · {{ cur.short }}</b> bekatidasiz: {{ curPr.done }}/{{ curPr.total }} mashq bajarilgan.
          <template v-if="todayXp < DAILY_GOAL">Bugungi maqsadga {{ DAILY_GOAL - todayXp }} XP qoldi.</template>
          <template v-else>Bugungi maqsad bajarildi — zo‘r!</template>
        </p>
        <p v-else class="dh-lead">
          To‘rt tom — Frontend, Backend, Ma’lumotlar va DevOps, AI Engineering — bitta metro tarmog‘i: har tom bir liniya, har bob bir bekat.
          Mashqlarning ko‘pi shu yerning o‘zida kod yozib tekshiriladi, har biri XP beradi.
        </p>
        <div class="dh-cta">
          <a class="btn btn-pri btn-lg" :href="contHref"><Icon name="play" :size="16" /> {{ started ? 'Davom ettirish' : 'Boshlash' }}<span v-if="cur" class="btn-sub">{{ curVol.n }}-tom · {{ cur.num }}-bob</span></a>
          <a v-if="nextEx" class="btn btn-lg btn-soft" :href="exHash(nextEx)"><Icon name="terminal" :size="16" /> Keyingi mashq <span class="btn-sub">{{ short(nextEx) }}</span></a>
        </div>
      </div>
      <div class="dh-goal" :title="`Bugun ${todayXp} XP`">
        <Ring :value="goalPct" :size="132" :width="11" color="var(--amber)" track="var(--panel2)" />
        <div class="dh-goal-in"><b>{{ todayXp }}</b><span>/ {{ DAILY_GOAL }} XP</span></div>
        <div class="dh-goal-k">Bugungi maqsad<span class="dh-goal-of"> · {{ todayXp }}/{{ DAILY_GOAL }} XP</span></div>
        <div class="dh-streak" :class="{ on: streak > 0 }"><Icon name="flame" :size="16" /> {{ streak }} kunlik seriya</div>
      </div>
    </section>

    <section class="card map-card">
      <header class="card-h">
        <h2>Tarmoq xaritasi</h2>
        <span class="card-m">{{ Math.round(overallPct * 100) }}% bosib o‘tildi · liniya yoki bekatni bosing</span>
      </header>
      <NetworkMap />
    </section>

    <section class="stats">
      <div class="stat"><span class="stat-i s-amber"><Icon name="zap" :size="18" /></span><b>{{ xpTotal }}</b><span>XP jami<template v-if="todayXp"> · bugun +{{ todayXp }}</template></span></div>
      <div class="stat"><span class="stat-i s-blue"><Icon name="sparkle" :size="18" /></span><b>{{ level.n }}-daraja</b><span>{{ level.name }}<template v-if="level.next"> → {{ level.next }} ({{ level.to - level.xp }} XP)</template></span></div>
      <div class="stat"><span class="stat-i s-teal"><Icon name="check" :size="18" /></span><b>{{ doneCount }}<small>/{{ allExerciseIds.length }}</small></b><span>mashq bajarildi · {{ runnableLeft }} amaliy qoldi</span></div>
      <div class="stat"><span class="stat-i s-navy"><Icon name="book" :size="18" /></span><b>{{ readCount }}<small>/{{ allStudy.length }}</small></b><span>bob o‘qildi</span></div>
    </section>

    <section class="card">
      <header class="card-h"><h2>Tomlar</h2><span class="card-m">Har tom — bitta liniya: o‘qish +15 XP, mashqlar 10–30 XP</span></header>
      <div class="vg">
        <a v-for="v in vols" :key="v.n" class="vc" :class="'st-' + v.status" :href="volHash(v.n)" :style="{ '--vc': v.color, '--vb': v.bg }">
          <span class="vc-top">
            <span class="vc-n">{{ v.n }}</span>
            <span class="vc-s">{{ STATUS[v.status] }}<template v-if="v.status === 'writing'"> · {{ v.written }}/{{ v.total }} bob</template></span>
          </span>
          <b class="vc-t">{{ v.title }}</b>
          <span class="vc-sub">{{ v.sub }}</span>
          <span class="vc-bar"><i :style="{ width: (v.pr ? Math.round(v.pr.pct * 100) : 0) + '%' }"></i></span>
          <span class="vc-m">
            <template v-if="v.pr">{{ Math.round(v.pr.pct * 100) }}% · {{ v.pr.done }}/{{ v.pr.total }} mashq</template>
            <template v-else>{{ v.total }} bob rejada</template>
            <span>{{ v.weeks }}</span>
          </span>
        </a>
      </div>
    </section>

    <section class="dash-2">
      <div id="yutuqlar" class="card">
        <header class="card-h"><h2>Yutuqlar</h2><span class="card-m">{{ achGot }}/{{ achList.length }} ochilgan</span></header>
        <ul class="ach">
          <li v-for="a in achList" :key="a.id" :class="{ got: a.got }">
            <span class="ach-i"><Icon :name="a.got ? a.icon : 'lock'" :size="20" /></span>
            <b>{{ a.title }}</b><span>{{ a.text }}</span>
          </li>
        </ul>
        <div class="lvls">
          <span v-for="(l, i) in LEVELS" :key="l[1]" class="lvl-chip" :class="{ on: i <= level.idx, cur: i === level.idx }" :title="l[0] + ' XP'">{{ i + 1 }}. {{ l[1] }}</span>
        </div>
      </div>
      <div class="card">
        <header class="card-h"><h2>Faollik</h2><span class="card-m">so‘nggi 14 hafta</span></header>
        <Heatmap />
        <p class="hm-note">Har kuni oz-ozdan: kuniga {{ DAILY_GOAL }} XP — taxminan ikki mashq yoki bitta bob. Seriya kun o‘tkazib yuborilsa noldan boshlanadi.</p>
      </div>
    </section>
  </div>
</template>
