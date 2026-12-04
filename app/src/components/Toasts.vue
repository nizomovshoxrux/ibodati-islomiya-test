<script setup>
import { bus, dismiss } from '../lib/store.js'
import Icon from './Icon.vue'
</script>
<template>
  <div class="toasts" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="t in bus.toasts" :key="t.id" class="toast" :class="'t-' + t.kind" @click="dismiss(t.id)">
        <span class="toast-i"><Icon :name="t.icon || (t.kind === 'xp' ? 'zap' : t.kind === 'level' ? 'sparkle' : 'check')" :size="18" /></span>
        <span class="toast-b"><b>{{ t.title }}</b><span v-if="t.text">{{ t.text }}</span></span>
      </div>
    </TransitionGroup>
  </div>
</template>
