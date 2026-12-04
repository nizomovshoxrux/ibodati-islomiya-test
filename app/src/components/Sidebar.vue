<script setup>
import { BACKEND } from '../lib/backend.js'
import { ref, computed, watch } from 'vue'
import Icon from './Icon.vue'
import Ring from './Ring.vue'
import Logo from './Logo.vue'
import { route, chHash, volHash } from '../lib/router.js'
import { VOLUMES, STATUS } from '../lib/volumes.js'
import { vdata, loadVolume, stationsOf, chapterProgress, zoneOf, doneCount, allExerciseIds, level, xpTotal, volProgress } from '../lib/store.js'
defineProps({ open: Boolean })
const emit = defineEmits(['close'])

const openVol = ref(route.vol || 1)
watch(() => route.vol, v => { if (v) openVol.value = v })
function toggle(n) {
  openVol.value = openVol.value === n ? null : n
  if (openVol.value) loadVolume(n)
}
const vols = computed(() => VOLUMES.map(v => {
  const pr = vdata[v.n] ? volProgress(v.n) : null
  const items = stationsOf(v.n).map(s => {
    const p = s.ch ? chapterProgress(s.ch) : null
    return { ...s, pr: p, pct: p ? Math.round(p.pct * 100) : 0, z: s.ch ? zoneOf(s.ch).css : v.color }
  })
  return { ...v, pr, items, pct: pr ? Math.round(pr.pct * 100) : 0, written: items.filter(i => i.ch).length }
}))
const isCur = (v, num) => route.name === 'chapter' && route.vol === v && route.ch === num
function onNav(e) { if (e.target.closest('a')) emit('close') }
</script>

<template>
  <nav class="sb" :class="{ 'is-open': open }" aria-label="Asosiy menyu" @click="onNav">
    <a class="sb-brand" href="#">
      <Logo />
      <span class="sb-bt"><b>Full-stack + AI</b><small>qo‘llanma · 5 tom</small></span>
    </a>
    <div class="sb-nav">
      <a href="#" :class="{ on: route.name === 'home' && !route.sec }" :aria-current="route.name === 'home' ? 'page' : null" title="Bosh sahifa"><Icon name="home" /><span>Bosh sahifa</span></a>
      <a href="#mashqlar" :class="{ on: route.name === 'exercises' }" :aria-current="route.name === 'exercises' ? 'page' : null" title="Mashqlar"><Icon name="grid" /><span>Mashqlar</span><em>{{ doneCount }}/{{ allExerciseIds.length }}</em></a>
      <a href="#konsol" :class="{ on: route.name === 'playground' }" :aria-current="route.name === 'playground' ? 'page' : null" title="Konsol"><Icon name="terminal" /><span>Konsol</span></a>
      <a v-if="BACKEND" href="#reyting" :class="{ on: route.name === 'leaderboard' }" :aria-current="route.name === 'leaderboard' ? 'page' : null" title="Reyting"><Icon name="trophy" /><span>Reyting</span></a>
    </div>
    <div class="sb-k"><span>Tomlar</span></div>
    <div class="sb-vols">
      <section v-for="v in vols" :key="v.n" class="sv" :class="['st-' + v.status, { open: openVol === v.n, cur: route.vol === v.n }]" :style="{ '--vc': v.color, '--vb': v.bg }">
        <button class="sv-h" type="button" :aria-expanded="openVol === v.n" :aria-controls="'sv-' + v.n" :title="`${v.n}-tom · ${v.title}`" @click.stop="toggle(v.n)">
          <span class="sv-n">
            <Ring v-if="v.pr" :value="v.pr.pct" :size="30" :width="3" :color="v.color" track="color-mix(in srgb, var(--vc) 22%, transparent)" />
            <b>{{ v.n }}</b>
          </span>
          <span class="sv-t"><b>{{ v.title }}</b><small>{{ v.status === 'ready' ? v.pct + '% · ' + v.items.length + ' bob' : STATUS[v.status] + (v.status === 'writing' ? ' · ' + v.written + '/' + v.items.length : '') }}</small></span>
          <Icon class="sv-chev" name="chevD" :size="16" />
        </button>
        <div :id="'sv-' + v.n" class="sv-b" :inert="openVol !== v.n ? true : null">
          <div class="sv-in">
            <a class="sv-over" :href="volHash(v.n)" :class="{ on: route.name === 'volume' && route.vol === v.n }"><Icon name="panel" :size="15" /><span>Tom sahifasi</span></a>
            <ol class="sb-ch">
              <li v-for="it in v.items" :key="it.num">
                <a v-if="it.ch" :href="chHash(v.n, it.num)" :class="{ on: isCur(v.n, it.num), done: it.pr.complete }" :style="{ '--z': it.z }"
                  :aria-current="isCur(v.n, it.num) ? 'page' : null" :title="it.num + '. ' + it.short">
                  <span class="sb-st">
                    <Ring :value="it.pr.pct" :size="26" :width="3" :color="it.z" />
                    <span class="sb-sn"><Icon v-if="it.pr.complete" name="check" :size="12" :stroke="3.2" /><template v-else>{{ it.num }}</template></span>
                  </span>
                  <span class="sb-t">{{ it.short }}</span>
                  <span class="sb-p">{{ it.pct ? it.pct + '%' : '' }}</span>
                </a>
                <span v-else class="sb-na" :title="it.short + ' — ' + (v.status === 'writing' ? 'yozilmoqda' : 'rejada')">
                  <span class="sb-st"><span class="sb-sn">{{ it.num }}</span></span>
                  <span class="sb-t">{{ it.short }}</span>
                  <Icon v-if="v.status === 'writing'" name="pencil" :size="12" />
                  <Icon v-else name="lock" :size="12" />
                </span>
              </li>
            </ol>
          </div>
        </div>
      </section>
    </div>
    <a class="sb-lv" href="#yutuqlar" title="Daraja va yutuqlar">
      <span class="sb-lvn">{{ level.n }}</span>
      <span class="sb-lvb">
        <b>{{ level.name }}</b>
        <span class="bar"><i :style="{ width: Math.round(level.pct * 100) + '%' }"></i></span>
        <small>{{ xpTotal }} XP<template v-if="level.next"> · keyingisi {{ level.to }}</template></small>
      </span>
    </a>
  </nav>
</template>
