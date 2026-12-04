import { createApp } from 'vue'
import App from './App.vue'
import './styles/base.css'
import './styles/code.css'
import './styles/app.css'
// shriftlar: mustaqil versiyada o‘zimizdan (fonts.css), artifact’da Google Fonts — vite.config.js’dagi alias tanlaydi
import '@fonts'

createApp(App).mount('#app')
