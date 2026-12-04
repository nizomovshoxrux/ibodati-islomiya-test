<script setup>
import { ref, watch, onBeforeUnmount } from 'vue'
import { bus } from '../lib/store.js'
const cv = ref(null)
let raf = 0, parts = []
const COLORS = ['#1d4ed8', '#0f766e', '#f2b65e', '#c2410c', '#7ca8ff', '#43d2bf']
function burst() {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const c = cv.value
  if (!c) return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  c.width = innerWidth * dpr; c.height = innerHeight * dpr
  const ctx = c.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const ox = innerWidth / 2, oy = innerHeight * 0.38
  for (let i = 0; i < 110; i++) {
    const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 7
    parts.push({ x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, r: 3 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - .5) * .3, c: COLORS[i % COLORS.length], life: 0, shape: i % 3 })
  }
  if (!raf) tick()
}
function tick() {
  const c = cv.value
  if (!c) return
  const ctx = c.getContext('2d')
  ctx.clearRect(0, 0, innerWidth, innerHeight)
  parts = parts.filter(p => p.life < 150 && p.y < innerHeight + 20)
  for (const p of parts) {
    p.life++; p.vy += 0.22; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += p.vr
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot)
    ctx.globalAlpha = Math.max(0, 1 - p.life / 150)
    ctx.fillStyle = p.c
    if (p.shape === 0) ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r)
    else if (p.shape === 1) { ctx.beginPath(); ctx.arc(0, 0, p.r / 1.6, 0, Math.PI * 2); ctx.fill() }
    else { ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.lineTo(p.r, p.r); ctx.lineTo(-p.r, p.r); ctx.fill() }
    ctx.restore()
  }
  raf = parts.length ? requestAnimationFrame(tick) : 0
  if (!parts.length) ctx.clearRect(0, 0, innerWidth, innerHeight)
}
watch(() => bus.confetti, burst)
onBeforeUnmount(() => cancelAnimationFrame(raf))
</script>
<template><canvas ref="cv" class="confetti" aria-hidden="true"></canvas></template>
