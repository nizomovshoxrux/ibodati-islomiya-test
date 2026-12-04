<script setup>
import { computed, ref, watch } from 'vue'
import Icon from './Icon.vue'
import Ring from './Ring.vue'
import { route } from '../lib/router.js'
import { chapterOf, streak, xpTotal, level, bus, todayXp, DAILY_GOAL } from '../lib/store.js'
import { volByN, exVol, exShort } from '../lib/volumes.js'
import { BACKEND, auth } from '../lib/backend.js'
import { sync } from '../lib/store.js'
const emit = defineEmits(['menu', 'search'])
const crumb = computed(() => {
  if (route.name === 'chapter') { const c = chapterOf(route.vol, route.ch); const v = volByN(route.vol); return (v ? v.title + ' · ' : '') + (c ? `${c.num}-bob · ${c.short}` : `${route.ch}-bob`) }
  if (route.name === 'volume') { const v = volByN(route.vol); return v ? `${v.n}-tom · ${v.title}` : 'Tom' }
  if (route.name === 'exercises') return route.ex ? `Mashqlar · ${volByN(exVol(route.ex)).title} · ${exShort(route.ex)}` : 'Mashqlar'
  if (route.name === 'playground') return 'Konsol'
  if (route.name === 'leaderboard') return 'Reyting'
  return 'Bosh sahifa'
})
const bump = ref(false)
watch(() => bus.xpBump, () => { bump.value = false; requestAnimationFrame(() => { bump.value = true; setTimeout(() => (bump.value = false), 700) }) })
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || '')
</script>

<template>
  <header class="top">
    <button class="top-menu ib" type="button" aria-label="Menyuni ochish" @click="emit('menu')"><Icon name="menu" :size="20" /></button>
    <div class="crumbs"><a href="#" class="crumb-home">Qo‘llanma</a><Icon name="chevR" :size="14" /><span>{{ crumb }}</span></div>
    <button class="top-search" type="button" @click="emit('search')"><Icon name="search" :size="16" /><span>Qidirish</span><kbd>{{ isMac ? '⌘' : 'Ctrl' }} K</kbd></button>
    <button class="top-search-m ib" type="button" aria-label="Qidirish" @click="emit('search')"><Icon name="search" :size="19" /></button>
    <div class="top-streak" :class="{ on: streak > 0 }" :title="`Seriya: ${streak} kun · bugun ${todayXp}/${DAILY_GOAL} XP`"><Icon name="flame" :size="17" /><b>{{ streak }}</b></div>
    <a class="top-xp" :class="{ bump }" href="#yutuqlar" :title="`${level.n}-daraja · ${level.name}`">
      <Ring :value="level.pct" :size="26" :width="3.2" color="var(--amber)" />
      <span><b>{{ xpTotal }}</b> XP</span>
    </a>
    <template v-if="BACKEND && auth.ready">
      <button v-if="auth.user" class="top-acc" type="button" :title="`${auth.user.displayName} · hisob`" @click="auth.modal = true">
        <span class="av">{{ (auth.user.displayName.trim()[0] || '?').toUpperCase() }}</span><span class="nm">{{ auth.user.displayName }}</span><i class="dot" :class="'s-' + sync.state" aria-hidden="true"></i>
      </button>
      <button v-else class="top-acc out" type="button" @click="auth.modal = true">Kirish</button>
    </template>
  </header>
</template>
