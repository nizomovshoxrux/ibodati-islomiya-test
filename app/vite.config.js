import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath } from 'node:url'
const nm = p => fileURLToPath(new URL('./node_modules/' + p, import.meta.url))

export default defineConfig(({ mode }) => ({
  plugins: [vue()],
  // mustaqil versiya: /api so‘rovlari lokal backend’ga (npm run dev:web / preview:web)
  server: { proxy: { '/api': { target: process.env.API_PROXY || 'http://localhost:3000', changeOrigin: false } } },
  preview: {
    proxy: { '/api': { target: process.env.API_PROXY || 'http://localhost:3000', changeOrigin: false } },
    // nginx bilan bir xil CSP — lokal tekshiruv uchun (CSP=1 npm run preview:web)
    headers: process.env.CSP ? { 'Content-Security-Policy': process.env.CSP } : {},
  },
  base: './',
  resolve: { alias: [
    // o‘z serverimizdagi versiyalar (standalone, pages) shriftlarni o‘zi beradi (CSP font-src 'self'); artifact — Google Fonts orqali
    { find: /^@fonts$/, replacement: fileURLToPath(new URL(mode === 'standalone' || mode === 'pages' ? './src/styles/fonts.css' : './src/styles/fonts-none.css', import.meta.url)) },
    { find: /^@lib\/vue-runtime(?=\?|$)/, replacement: nm('vue/dist/vue.runtime.global.prod.js') },
    { find: /^@lib\/marked(?=\?|$)/, replacement: nm('marked/lib/marked.umd.js') },
    { find: /^@lib\/dompurify(?=\?|$)/, replacement: nm('dompurify/dist/purify.min.js') },
    { find: /^@lib\/tailwind(?=\?|$)/, replacement: nm('@tailwindcss/browser/dist/index.global.js') },
    { find: /^@lib\/compiler-sfc(?=\?|$)/, replacement: nm('@vue/compiler-sfc/dist/compiler-sfc.esm-browser.js') },
    // PostgreSQL 19 (PGlite) fayllari — worker ularni o‘zi yuklaydi (3-tom SQL mashqlari)
    { find: /^@lib\/pglite-wasm(?=\?|$)/, replacement: nm('@electric-sql/pglite/dist/pglite.wasm') },
    { find: /^@lib\/pglite-initdb(?=\?|$)/, replacement: nm('@electric-sql/pglite/dist/initdb.wasm') },
    { find: /^@lib\/pglite-data(?=\?|$)/, replacement: nm('@electric-sql/pglite/dist/pglite.data') },
  ] },
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  worker: { format: 'es' },
  define: { __VUE_OPTIONS_API__: true, __VUE_PROD_DEVTOOLS__: false, __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    target: 'es2022',
    modulePreload: { polyfill: false },
    cssCodeSplit: false,
    chunkSizeWarningLimit: 3000,
    rollupOptions: { input: { index: 'index.html', ...(process.env.RUNTEST ? { rt: 'rt.html' } : {}) } },
  },
}))
