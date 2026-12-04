import { reactive } from 'vue'
export const SAMPLES = {
  js: [
    { name: 'Event loop tartibi', code: "setTimeout(() => console.log('timeout'), 0)\nPromise.resolve().then(() => console.log('microtask'))\nconsole.log('sinxron')\n" },
    { name: 'Massiv metodlari', code: "const done = tasks.filter(t => t.status === 'done')\nconst titles = tasks.map(t => t.title)\nconst total = tasks.reduce((s, t) => s + t.estimate, 0)\nconsole.log(done.length, titles, total)\nconsole.log(Object.groupBy(tasks, t => t.status))\n" },
    { name: 'fetch — soxta API', code: "const res = await fetch('/api/tasks?status=todo')\nconsole.log(res.status, res.ok)\nconst list = await res.json()\nconsole.table(list.map(t => t.title))\n\nconst bad = await fetch('/api/tasks/yoq')\nconsole.log(bad.status, await bad.json())\n" },
    { name: 'Promise.all va allSettled', code: "const ok = id => sleep(100).then(() => id)\nconst fail = () => sleep(50).then(() => { throw new Error('500') })\n\nconsole.log(await Promise.allSettled([ok(1), fail(), ok(3)]))\ntry {\n  await Promise.all([ok(1), fail()])\n} catch (e) {\n  console.log('all:', e.message)\n}\n" },
    { name: 'Test yozish', code: "function slugify(s) {\n  return s.trim().toLowerCase().replace(/\\s+/g, '-')\n}\n\ntest('bo‘shliqlar chiziqcha bo‘ladi', () => {\n  expect(slugify(' Salom Dunyo ')).toBe('salom-dunyo')\n})\ntest('xato test', () => {\n  expect(slugify('A B')).toBe('a_b')\n})\n" },
  ],
  ts: [
    { name: 'Discriminated union', code: "type State =\n  | { status: 'loading' }\n  | { status: 'ok'; data: string[] }\n  | { status: 'error'; message: string }\n\nfunction view(s: State): string {\n  switch (s.status) {\n    case 'loading': return 'Yuklanmoqda…'\n    case 'ok': return s.data.join(', ')\n    case 'error': return 'Xato: ' + s.message\n  }\n}\n\nconsole.log(view({ status: 'ok', data: ['a', 'b'] }))\n" },
    { name: 'Generic va keyof', code: "function pluck<T, K extends keyof T>(items: T[], key: K): T[K][] {\n  return items.map(i => i[key])\n}\n\nconsole.log(pluck(tasks, 'title'))\n" },
  ],
  vue: [
    { name: 'Hisoblagich', code: "<script setup>\nimport { ref, computed } from 'vue'\nconst count = ref(0)\nconst double = computed(() => count.value * 2)\n</script>\n\n<template>\n  <button @click=\"count++\">Bosildi: {{ count }}</button>\n  <p>Ikki baravar: {{ double }}</p>\n</template>\n" },
    { name: 'Ro‘yxat va filtr', code: "<script setup>\nimport { ref, computed } from 'vue'\nconst q = ref('')\nconst list = ref(tasks)\nconst shown = computed(() => list.value.filter(t => t.title.toLowerCase().includes(q.value.toLowerCase())))\n</script>\n\n<template>\n  <input v-model=\"q\" placeholder=\"Qidirish…\">\n  <ul>\n    <li v-for=\"t in shown\" :key=\"t.id\">{{ t.title }} — <i>{{ t.status }}</i></li>\n  </ul>\n  <p v-if=\"!shown.length\">Hech narsa topilmadi</p>\n</template>\n" },
    { name: 'Ikki komponent + props', code: "<!-- fayl: Badge.vue -->\n<script setup>\nconst { tone = 'info' } = defineProps(['tone'])\n</script>\n\n<template>\n  <span class=\"badge\" :class=\"tone\"><slot /></span>\n</template>\n\n<style>\n.badge { padding: 2px 8px; border-radius: 999px; font-size: 13px }\n.info { background: #dbe7fe; color: #1e40af }\n.danger { background: #fde2d6; color: #9a3412 }\n</style>\n\n<!-- fayl: App.vue -->\n<template>\n  <p>Holat: <Badge>yangi</Badge> <Badge tone=\"danger\">muddati o‘tgan</Badge></p>\n</template>\n" },
  ],
}
export const pg = reactive({ incoming: null })
export function sendToPlayground(code, lang) {
  pg.incoming = { code, lang: lang === 'ts' ? 'ts' : lang === 'vue' ? 'vue' : 'js', t: Date.now() }
}
