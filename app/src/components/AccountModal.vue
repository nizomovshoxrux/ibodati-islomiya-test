<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import Icon from './Icon.vue'
import { auth, updateProfile, changePassword, problemText } from '../lib/backend.js'
import { signIn, signUp, signOut, deleteAccount, resetProgressEverywhere } from '../lib/session.js'
import { sync, doneCount, xpTotal, pushSync } from '../lib/store.js'

const tab = ref('login')
const form = ref({ email: '', password: '', name: '' })
const show = ref(false)
const busy = ref(false)
const err = ref('')
const ok = ref('')
const first = ref(null)

const close = () => { auth.modal = false }
watch(() => auth.modal, o => {
  if (!o) return
  err.value = ''; ok.value = ''; form.value.password = ''
  nextTick(() => first.value && first.value.focus())
})
watch(tab, () => { err.value = '' })

const pwLen = computed(() => [...form.value.password].length)
const hasGuest = computed(() => doneCount.value > 0 || xpTotal.value > 0)

async function run(fn, success) {
  busy.value = true; err.value = ''; ok.value = ''
  try {
    await fn()
    if (success) ok.value = success
    return true
  } catch (e) {
    err.value = e.status === 429 ? 'Juda ko‘p urinish. Birozdan keyin qayta urinib ko‘ring.' : (e.message || problemText(e.body) || 'Xatolik yuz berdi')
    return false
  } finally {
    busy.value = false
  }
}

async function submit() {
  const f = form.value
  const done = await run(() => (tab.value === 'login' ? signIn(f.email, f.password) : signUp(f.email, f.password, f.name)))
  if (done) { f.password = ''; close() }
}

// ---- hisob ichida ----
const name = ref('')
const visible = ref(true)
watch(() => auth.user, u => { if (u) { name.value = u.displayName; visible.value = u.showInLeaderboard } }, { immediate: true })
const saveProfile = () => run(() => updateProfile({ displayName: name.value, showInLeaderboard: visible.value }), 'Saqlandi')

const pw = ref({ cur: '', next: '' })
const changePw = () => run(async () => { await changePassword(pw.value.cur, pw.value.next); pw.value = { cur: '', next: '' } }, 'Parol almashtirildi. Boshqa qurilmalardagi sessiyalar yopildi.')

const danger = ref('')
const delPw = ref('')
async function doReset() {
  if (await run(resetProgressEverywhere, 'Progress nolga qaytarildi')) danger.value = ''
}
async function doDelete() {
  if (await run(() => deleteAccount(delPw.value))) { delPw.value = ''; danger.value = ''; close() }
}
async function doLogout(everywhere) {
  if (await run(() => signOut({ everywhere }))) close()
}

const syncText = computed(() => ({
  syncing: 'Sinxronlanmoqda…',
  ok: 'Sinxronlandi' + (sync.at ? ' · ' + new Date(sync.at).toLocaleTimeString('uz', { hour: '2-digit', minute: '2-digit' }) : ''),
  error: 'Sinxronlashda xato — keyinroq qayta uriniladi',
  offline: 'Server bilan aloqa yo‘q — progress brauzerda saqlanmoqda',
  off: 'Sinxron o‘chiq',
}[sync.state]))
const initial = computed(() => (auth.user ? auth.user.displayName.trim()[0] || '?' : '?').toUpperCase())
function key(e) { if (e.key === 'Escape') close() }
</script>

<template>
  <Transition name="pal">
    <div v-if="auth.modal" class="pal-wrap acc-wrap" @mousedown.self="close" @keydown="key">
      <div class="acc" role="dialog" aria-modal="true" :aria-label="auth.user ? 'Hisob' : 'Hisobga kirish'">
        <button class="ib acc-x" type="button" aria-label="Yopish" @click="close"><Icon name="x" :size="18" /></button>

        <template v-if="!auth.user">
          <div class="acc-h">
            <span class="acc-logo"><Icon name="user" :size="20" /></span>
            <div><h2>{{ tab === 'login' ? 'Hisobga kirish' : 'Hisob yaratish' }}</h2><p>Progress va kodlaringiz har qurilmada saqlanadi</p></div>
          </div>
          <div class="seg acc-seg" role="tablist">
            <button type="button" role="tab" :aria-selected="tab === 'login'" @click="tab = 'login'">Kirish</button>
            <button type="button" role="tab" :aria-selected="tab === 'register'" @click="tab = 'register'">Ro‘yxatdan o‘tish</button>
          </div>
          <form class="acc-f" novalidate @submit.prevent="submit">
            <label v-if="tab === 'register'">Ismingiz<input id="acc-name" v-model="form.name" autocomplete="nickname" maxlength="40" required placeholder="Masalan, Nodira" /></label>
            <label>E-pochta<input id="acc-email" ref="first" v-model="form.email" type="email" autocomplete="email" required placeholder="siz@example.uz" /></label>
            <label>Parol
              <span class="acc-pw">
                <input id="acc-password" v-model="form.password" :type="show ? 'text' : 'password'" :autocomplete="tab === 'login' ? 'current-password' : 'new-password'" required maxlength="256" />
                <button type="button" class="btn btn-ghost btn-sm" @click="show = !show">{{ show ? 'Yashirish' : 'Ko‘rsatish' }}</button>
              </span>
              <small v-if="tab === 'register'" :class="{ good: pwLen >= 15 }">Kamida 15 belgi — 3–4 so‘zdan iborat ibora qulay (<b>{{ pwLen }}</b>/15). Katta harf yoki belgi shart emas.</small>
            </label>
            <p v-if="err" class="acc-err" role="alert">{{ err }}</p>
            <button class="btn btn-pri btn-lg" type="submit" :disabled="busy">{{ busy ? 'Kutilmoqda…' : tab === 'login' ? 'Kirish' : 'Hisob yaratish' }}</button>
          </form>
          <p class="acc-note"><Icon name="cloud" :size="15" /> Hisobsiz ham ishlaydi — progress shu brauzerda saqlanadi.<template v-if="hasGuest"> Kirsangiz, hozirgi progressingiz ({{ xpTotal }} XP) hisobingizga qo‘shiladi.</template></p>
        </template>

        <template v-else>
          <div class="acc-h">
            <span class="acc-av">{{ initial }}</span>
            <div><h2>{{ auth.user.displayName }}</h2><p>{{ auth.user.email }}</p></div>
          </div>
          <button class="acc-sync" :class="'s-' + sync.state" type="button" title="Hozir sinxronlash" @click="pushSync()">
            <Icon :name="sync.state === 'offline' || sync.state === 'error' ? 'cloudOff' : 'cloud'" :size="16" /> {{ syncText }}
          </button>

          <section class="acc-s">
            <h3>Profil</h3>
            <label>Ism (reytingda ko‘rinadi)<input id="acc-dname" v-model="name" maxlength="40" /></label>
            <label class="acc-chk"><input v-model="visible" type="checkbox" /> Reytingda ko‘rinish</label>
            <button class="btn btn-sm" type="button" :disabled="busy" @click="saveProfile">Saqlash</button>
          </section>

          <details class="acc-s">
            <summary><h3>Parolni almashtirish</h3></summary>
            <label>Joriy parol<input v-model="pw.cur" type="password" autocomplete="current-password" /></label>
            <label>Yangi parol<input v-model="pw.next" type="password" autocomplete="new-password" /><small>Kamida 15 belgi</small></label>
            <button class="btn btn-sm" type="button" :disabled="busy || !pw.cur || !pw.next" @click="changePw">Almashtirish</button>
          </details>

          <details class="acc-s">
            <summary><h3>Ma’lumotlar</h3></summary>
            <div class="acc-row">
              <button class="btn btn-sm" type="button" @click="danger = danger === 'reset' ? '' : 'reset'">Progressni nolga qaytarish</button>
              <button class="btn btn-sm acc-red" type="button" @click="danger = danger === 'delete' ? '' : 'delete'">Hisobni o‘chirish</button>
            </div>
            <div v-if="danger === 'reset'" class="acc-confirm">
              <p>Barcha mashqlar, o‘qilgan boblar va yutuqlar o‘chadi. Ortga qaytarib bo‘lmaydi.</p>
              <button class="btn btn-sm acc-red" type="button" :disabled="busy" @click="doReset">Ha, nolga qaytarish</button>
            </div>
            <div v-if="danger === 'delete'" class="acc-confirm">
              <p>Hisob va undagi barcha ma’lumot butunlay o‘chiriladi. Tasdiqlash uchun parolni kiriting.</p>
              <input v-model="delPw" type="password" autocomplete="current-password" aria-label="Parol" />
              <button class="btn btn-sm acc-red" type="button" :disabled="busy || !delPw" @click="doDelete">Hisobni o‘chirish</button>
            </div>
          </details>

          <p v-if="err" class="acc-err" role="alert">{{ err }}</p>
          <p v-if="ok" class="acc-ok" role="status">{{ ok }}</p>
          <div class="acc-row acc-out">
            <button class="btn" type="button" :disabled="busy" @click="doLogout(false)"><Icon name="logout" :size="16" /> Chiqish</button>
            <button class="btn btn-ghost btn-sm" type="button" :disabled="busy" @click="doLogout(true)">Hamma qurilmalardan chiqish</button>
          </div>
          <p class="acc-note">Chiqqaningizda bu brauzerdagi nusxa tozalanadi — hammasi hisobingizda saqlanib qoladi.</p>
        </template>
      </div>
    </div>
  </Transition>
</template>
