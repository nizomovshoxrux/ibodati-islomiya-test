// The five volumes of the guide. `plan` lists every chapter (written or not) so the
// route map can show the whole line; written chapters come from the volume's JSON.
export const VOLUMES = [
  {
    n: 1, key: 'frontend', title: 'Frontend', long: 'Frontend: Vue, Nuxt va TypeScript',
    sub: 'JavaScript · TypeScript · Vue 3 · Nuxt 4', weeks: '1–3-haftalar', file: 'content.json', status: 'ready',
    color: 'var(--v1)', bg: 'var(--v1-bg)',
    text: 'Brauzer va HTTP, JavaScript va TypeScript, Vue 3 va ekotizimi, Nuxt, asboblar, arxitektura, xavfsizlik va testlash.',
  },
  {
    n: 2, key: 'backend', title: 'Backend', long: 'Backend: Node.js, Express va NestJS',
    sub: 'Node.js · REST · Express · NestJS · Auth', weeks: '4–8 va 12–14-haftalar', file: 'content-t2.json', status: 'ready',
    color: 'var(--v2)', bg: 'var(--v2-bg)',
    text: 'Node.js runtime va API’lari, HTTP va REST dizayni, Express, NestJS, API muhandisligi, autentifikatsiya va avtorizatsiya, OWASP API Top 10, arxitektura va testlash.',
    plan: [
      [0, 'Kirish'], [1, 'Node.js runtime'], [2, 'Node.js API’lari'], [3, 'HTTP va REST'], [4, 'Express'],
      [5, 'NestJS asoslari'], [6, 'So‘rov sikli'], [7, 'API muhandisligi'], [8, 'Autentifikatsiya'],
      [9, 'Avtorizatsiya'], [10, 'Xavfsizlik'], [11, 'Arxitektura'], [12, 'Testlash'], [13, 'Yangiliklar'], [14, 'Ilovalar'],
    ],
  },
  {
    n: 3, key: 'data', title: 'Ma’lumotlar va DevOps', long: 'Ma’lumotlar bazasi va infratuzilma',
    sub: 'PostgreSQL 19 · Prisma 7 · Redis · Docker · CI/CD', weeks: '9–11 va 29–31-haftalar · capstone', file: 'content-t3.json', status: 'ready',
    color: 'var(--v3)', bg: 'var(--v3-bg)',
    text: 'Relyatsion modellash va SQL, indekslar va EXPLAIN, tranzaksiyalar va MVCC, Prisma va migratsiyalar, Redis, navbatlar, Docker, Nginx, CI/CD va kuzatuv. SQL mashqlari brauzerdagi haqiqiy PostgreSQL 19 da, Redis va BullMQ — o‘quv nusxalarda, Dockerfile, Compose, nginx va GitHub Actions fayllari — tahlilchi bilan tekshiriladi.',
    plan: [
      [0, 'Kirish'], [1, 'SQL asoslari'], [2, 'Sxema dizayni'], [3, 'Murakkab so‘rovlar'], [4, 'Indekslar'],
      [5, 'Tranzaksiyalar'], [6, 'Prisma'], [7, 'Redis va kesh'], [8, 'Navbatlar'], [9, 'Docker'],
      [10, 'Nginx'], [11, 'CI/CD'], [12, 'Kuzatuv'], [13, 'Yangiliklar'], [14, 'Ilovalar'],
    ],
  },
  {
    n: 4, key: 'ai', title: 'AI Engineering', long: 'AI Engineering: LLM’dan agentlargacha',
    sub: 'Claude API · RAG · tool calling · agentlar · MCP', weeks: '15–25-haftalar · capstone', file: 'content-t4.json', status: 'ready',
    color: 'var(--v4)', bg: 'var(--v4-bg)',
    text: 'LLM qanday ishlaydi, Claude API va oqim, prompt dizayni, structured output, tool calling, embeddinglar va pgvector, RAG, agentlar, MCP, baholash, AI xavfsizligi, production, 2025–2026 yangiliklari va TaskFlow AI capstone. Mashqlar brauzerdagi o‘quv Claude API, o‘quv Voyage embeddinglari, haqiqiy MCP SDK va pgvector bilan.',
    plan: [
      [0, 'Kirish'], [1, 'LLM asoslari'], [2, 'Claude API'], [3, 'Prompt dizayni'], [4, 'Structured output'],
      [5, 'Tool calling'], [6, 'Embeddinglar'], [7, 'RAG'], [8, 'Agentlar'], [9, 'MCP'],
      [10, 'Baholash'], [11, 'AI xavfsizligi'], [12, 'Production'], [13, 'Yangiliklar'], [14, 'Ilovalar'],
    ],
  },
  {
    n: 5, key: 'aidev', title: 'AI bilan dasturlash', long: 'AI bilan dasturlash: Claude Code, Skills va agentlar',
    sub: 'Claude Code · CLAUDE.md · Agent Skills · hook’lar · Agent SDK', weeks: '26–28-haftalar', file: 'content-t5.json', status: 'ready',
    color: 'var(--v5)', bg: 'var(--v5-bg)',
    text: 'Kod agentlari qanday ishlaydi, Claude Code, agentga to‘g‘ri vazifa berish, CLAUDE.md va kontekst muhandisligi, Agent Skills, subagentlar, hook’lar, MCP, ruxsatlar va sandbox, plugin’lar, AI yozgan kodni review qilish, Agent SDK va CI’dagi agentlar. Mashqlarda SKILL.md, CLAUDE.md, sozlamalar va hook’lar avtomatik tekshiriladi.',
    plan: [
      [0, 'Kirish'], [1, 'Kod agentlari'], [2, 'Claude Code asoslari'], [3, 'Agentga vazifa berish'], [4, 'CLAUDE.md va kontekst'],
      [5, 'Agent Skills'], [6, 'Skill yozish'], [7, 'Subagentlar'], [8, 'Hook’lar'], [9, 'MCP'],
      [10, 'Ruxsatlar va xavfsizlik'], [11, 'Plugin’lar'], [12, 'AI kodini review'], [13, 'Agent SDK va CI'], [14, 'Yangiliklar'], [15, 'Ilovalar'],
    ],
  },
]
export const volByN = n => VOLUMES.find(v => v.n === n)
export const STATUS = { ready: 'Tayyor', writing: 'Yozilmoqda', planned: 'Rejada' }

// ids: volume 1 keeps the short form ('2.5'); later volumes are prefixed ('t2:3.4')
export const exVol = id => (id && id[0] === 't' ? Number(id.slice(1, id.indexOf(':'))) : 1)
export const exShort = id => (id && id[0] === 't' ? id.slice(id.indexOf(':') + 1) : id)
export const readKey = (vol, num) => (vol === 1 ? String(num) : `t${vol}:${num}`)
