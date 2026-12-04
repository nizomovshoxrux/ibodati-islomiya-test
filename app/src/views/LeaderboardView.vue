<script setup>
import { ref, watch, onMounted } from 'vue'
import Icon from '../components/Icon.vue'
import { api, auth } from '../lib/backend.js'
import { sync } from '../lib/store.js'

const period = ref('week')
const data = ref(null)
const loading = ref(true)
const error = ref('')

async function load() {
  loading.value = true; error.value = ''
  try { data.value = await api(`/leaderboard?period=${period.value}&limit=30`) }
  catch (e) { error.value = e.message || 'Reytingni yuklab bo‘lmadi' }
  finally { loading.value = false }
}
onMounted(load)
watch(period, load)
watch(() => [auth.user && auth.user.id, sync.at], load)
const MEDAL = { 1: 'g1', 2: 'g2', 3: 'g3' }
</script>

<template>
  <div class="lb">
    <header class="lb-h">
      <div>
        <h1><Icon name="trophy" :size="26" /> Reyting</h1>
        <p>Mashqlar va o‘qilgan boblar uchun XP. Haftalik reyting har kuni yangilanadi.</p>
      </div>
      <div class="seg" role="tablist" aria-label="Davr">
        <button type="button" role="tab" :aria-selected="period === 'week'" @click="period = 'week'">Bu hafta</button>
        <button type="button" role="tab" :aria-selected="period === 'all'" @click="period = 'all'">Umumiy</button>
      </div>
    </header>

    <div v-if="!auth.user" class="lb-cta">
      <Icon name="user" :size="20" />
      <span>Reytingda qatnashish uchun hisobga kiring — progressingiz shu zahoti qo‘shiladi.</span>
      <button class="btn btn-pri btn-sm" type="button" @click="auth.modal = true">Kirish</button>
    </div>
    <div v-else-if="data && data.me" class="lb-me">
      <span class="lb-me-r">{{ data.me.rank ? data.me.rank + '-o‘rin' : 'Yashirin' }}</span>
      <span><b>{{ data.me.xp }}</b> XP · {{ data.me.solved }} ta mashq</span>
      <small v-if="!data.me.rank && data.me.xp > 0">Profilda “Reytingda ko‘rinish” o‘chirilgan</small>
      <small v-else-if="!data.me.rank">{{ period === 'week' ? 'Bu hafta' : 'Hali' }} XP yo‘q — bitta mashq yetarli</small>
    </div>

    <div class="lb-card">
      <p v-if="loading && !data" class="lb-empty">Yuklanmoqda…</p>
      <p v-else-if="error" class="lb-empty">{{ error }} <button class="btn btn-sm" type="button" @click="load">Qayta urinish</button></p>
      <p v-else-if="data && !data.top.length" class="lb-empty">{{ period === 'week' ? 'Bu hafta hali hech kim XP to‘plamadi — birinchi bo‘ling!' : 'Hali hech kim yo‘q.' }}</p>
      <ol v-else-if="data" class="lb-list">
        <li v-for="r in data.top" :key="r.rank + r.name" :class="{ me: r.isMe }">
          <span class="lb-r" :class="MEDAL[r.rank]">{{ r.rank }}</span>
          <span class="lb-n">{{ r.name }}<em v-if="r.isMe">siz</em></span>
          <span class="lb-s">{{ r.solved }} mashq</span>
          <span class="lb-x"><b>{{ r.xp }}</b> XP</span>
        </li>
      </ol>
    </div>
  </div>
</template>
