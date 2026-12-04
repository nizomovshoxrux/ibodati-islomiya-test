<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import Sidebar from './components/Sidebar.vue'
import Topbar from './components/Topbar.vue'
import SearchPalette from './components/SearchPalette.vue'
import TryDrawer from './components/TryDrawer.vue'
import Toasts from './components/Toasts.vue'
import Confetti from './components/Confetti.vue'
import Icon from './components/Icon.vue'
import Dashboard from './views/Dashboard.vue'
import VolumeView from './views/VolumeView.vue'
import ChapterView from './views/ChapterView.vue'
import ExercisesView from './views/ExercisesView.vue'
import PlaygroundView from './views/PlaygroundView.vue'
import LeaderboardView from './views/LeaderboardView.vue'
import AccountModal from './components/AccountModal.vue'
import { BACKEND, auth, initAuth } from './lib/backend.js'
import { route } from './lib/router.js'
import { content, contentError, loadVolume, startSync, checkAchievements, profile } from './lib/store.js'
import { VOLUMES } from './lib/volumes.js'

const menu = ref(false)
const search = ref(false)
const tryState = reactive({ open: false, code: '', lang: 'js' })

const view = computed(() => ({ chapter: ChapterView, exercises: ExercisesView, playground: PlaygroundView, volume: VolumeView, ...(BACKEND ? { leaderboard: LeaderboardView } : {}) }[route.name] || Dashboard))
const viewKey = computed(() => route.name + (route.name === 'chapter' ? '-' + route.vol + '-' + route.ch : route.name === 'volume' ? '-' + route.vol : ''))

watch(() => [route.name, route.ch, route.vol], ([n], old) => {
  menu.value = false
  if (n !== 'chapter' && !(old && old[0] === n)) window.scrollTo({ top: 0 })
})

function focusMain() { const m = document.getElementById('main'); m && m.focus() }
function onKey(e) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); search.value = !search.value; return }
  const tag = (e.target.tagName || '').toLowerCase()
  if (e.key === '/' && !['input', 'textarea', 'select'].includes(tag) && !e.target.isContentEditable) { e.preventDefault(); search.value = true }
  if (e.key === 'Escape') { menu.value = false }
}
function onDocClick(e) {
  const b = e.target.closest && e.target.closest('.code .copy, .code .try')
  if (!b) return
  const pre = b.closest('.code').querySelector('pre')
  const text = (pre ? pre.textContent : '').replace(/\n$/, '')
  if (b.classList.contains('copy')) {
    const done = ok => { b.textContent = ok ? 'Nusxalandi' : 'Nusxalanmadi'; b.classList.toggle('ok', ok); setTimeout(() => { b.textContent = 'Nusxa'; b.classList.remove('ok') }, 1400) }
    try { navigator.clipboard.writeText(text).then(() => done(true), () => done(false)) } catch { done(false) }
  } else {
    tryState.code = text
    tryState.lang = b.dataset.lang || 'js'
    tryState.open = true
  }
}
onMounted(async () => {
  const authReady = BACKEND ? initAuth() : null
  window.addEventListener('keydown', onKey)
  document.addEventListener('click', onDocClick)
  if (route.vol && route.vol !== 1) loadVolume(route.vol)
  await loadVolume(1)
  // the other written volumes load in the background so search, totals and the network map see them
  await Promise.all(VOLUMES.filter(v => v.file && v.n !== 1).map(v => loadVolume(v.n)))
  checkAchievements()
  if (authReady) await authReady
  startSync().then(checkAchievements)
})
onBeforeUnmount(() => { window.removeEventListener('keydown', onKey); document.removeEventListener('click', onDocClick) })
</script>

<template>
  <div class="app" :class="{ 'menu-open': menu }">
    <a class="skip" href="#main" @click.prevent="focusMain">Asosiy qismga o‘tish</a>
    <Sidebar v-if="content" :open="menu" @close="menu = false" />
    <div v-else class="sb sb-ghost"></div>
    <Transition name="fade"><div v-if="menu" class="sb-bg" @click="menu = false"></div></Transition>
    <div class="main">
      <Topbar @menu="menu = !menu" @search="search = true" />
      <main id="main" tabindex="-1">
        <div v-if="!content" class="boot">
          <svg width="220" height="40" viewBox="0 0 220 40" aria-hidden="true"><path class="boot-l" d="M10 20 H210" pathLength="1" /><circle v-for="i in 5" :key="i" class="boot-d" :cx="10 + (i - 1) * 50" cy="20" r="7" :style="{ animationDelay: i * 120 + 'ms' }" /></svg>
          <p v-if="!contentError">Qo‘llanma yuklanmoqda…</p>
          <p v-else>Qo‘llanmani yuklab bo‘lmadi. Sahifani yangilang.</p>
        </div>
        <Transition v-else name="page" mode="out-in">
          <component :is="view" :key="viewKey" />
        </Transition>
      </main>
      <footer v-if="content" class="foot">
        <span>Full-stack + AI qo‘llanma · 5 tom · holat: 2026-yil dekabr</span>
        <span class="foot-s"><Icon :name="profile.synced ? 'check' : 'server'" :size="13" /> {{ profile.synced ? 'Progress hisobingizda saqlanadi' : 'Progress shu brauzerda saqlanadi' }}<template v-if="BACKEND && !auth.user"> · <button class="btn btn-ghost btn-sm" type="button" @click="auth.modal = true">Hisobga kirish</button></template></span>
      </footer>
    </div>
    <nav v-if="content" class="tabbar" aria-label="Pastki menyu">
      <a href="#" :class="{ on: route.name === 'home' }"><Icon name="home" :size="20" /><span>Bosh</span></a>
      <button type="button" :class="{ on: route.name === 'chapter' || route.name === 'volume' }" @click="menu = true"><Icon name="book" :size="20" /><span>Tomlar</span></button>
      <a href="#mashqlar" :class="{ on: route.name === 'exercises' }"><Icon name="grid" :size="20" /><span>Mashqlar</span></a>
      <a href="#konsol" :class="{ on: route.name === 'playground' }"><Icon name="terminal" :size="20" /><span>Konsol</span></a>
    </nav>
    <SearchPalette :open="search" @close="search = false" />
    <TryDrawer :open="tryState.open" :code="tryState.code" :lang="tryState.lang" @close="tryState.open = false" />
    <AccountModal v-if="BACKEND" />
    <Toasts />
    <Confetti />
  </div>
</template>
