<script setup>
import { ICONS } from '../lib/icons.js'
const { name, size = 18, stroke = 2 } = defineProps({ name: String, size: { type: [Number, String], default: 18 }, stroke: { type: [Number, String], default: 2 } })
</script>
<template>
  <svg class="ic" :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor" :stroke-width="stroke" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="ICONS[name] || ''" /></svg>
</template>
