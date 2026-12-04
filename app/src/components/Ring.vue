<script setup>
import { computed } from 'vue'
const props = defineProps({ value: { type: Number, default: 0 }, size: { type: Number, default: 40 }, width: { type: Number, default: 4 }, color: { type: String, default: 'var(--blue-s)' }, track: { type: String, default: 'var(--line)' } })
const r = computed(() => (props.size - props.width) / 2)
const c = computed(() => 2 * Math.PI * r.value)
const off = computed(() => c.value * (1 - Math.max(0, Math.min(1, props.value))))
</script>
<template>
  <svg class="ring" :width="size" :height="size" :viewBox="`0 0 ${size} ${size}`" aria-hidden="true">
    <circle :cx="size / 2" :cy="size / 2" :r="r" fill="none" :stroke="track" :stroke-width="width" />
    <circle class="ring-v" :cx="size / 2" :cy="size / 2" :r="r" fill="none" :stroke="color" :stroke-width="width" stroke-linecap="round"
      :stroke-dasharray="c" :stroke-dashoffset="off" :transform="`rotate(-90 ${size / 2} ${size / 2})`" />
    <slot />
  </svg>
</template>
