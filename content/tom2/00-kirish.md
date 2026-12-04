---
num: 0
title: 2-tom haqida: backend’ni qanday o‘rganamiz
short: Kirish
en: How this volume works
zone: blue
zonename: Kirish
roadmap: 4–8 va 12–14-haftalar
time: 30 daqiqa
versions: Node.js 26 LTS · Express 5 · NestJS 12 · TypeScript 6
lead: 1-tomda siz API’dan ma’lumot oladigan tomonda turdingiz. Bu tomda stolning narigi tomoniga o‘tasiz: o‘sha `/api/tasks` ni o‘zingiz yozasiz — Node.js qanday ishlashidan boshlab, HTTP va REST dizayni, Express, NestJS, autentifikatsiya, ruxsatlar, xavfsizlik, arxitektura va testlashgacha. Tom 1 dagi qoidalar o‘zgarmaydi: ishda kerak bo‘ladigan har bir API to‘liq tushuntiriladi, kam ishlatiladigani faqat havola bilan qoladi.
---

## Bu tom nimani beradi

Roadmapning **2-bosqichi (4–8-haftalar)** — Node.js va NestJS’da tuzilmali REST API — va **4-bosqichi (12–14-haftalar)** — autentifikatsiya, avtorizatsiya, xavfsizlik va backend arxitekturasi — shu tomda. Ma’lumotlar bazasi (PostgreSQL, SQL, indekslar, tranzaksiyalar, Prisma) ataylab **3-tomga** qoldirilgan: bu tomda ma’lumotlar xotiradagi repository’da saqlanadi va arxitektura shunday quriladiki, 3-tomda bazani almashtirish bitta modulni o‘zgartirish bilan bo‘ladi.

Tom oxirida quyidagilarni qila olishingiz kerak:

- Node.js’ning event loop’i va libuv qanday ishlashini, qaysi kod serverni “muzlatishini” tushuntirish.
- HTTP so‘rovining hayot siklini, status kodlarni, keshlash va shartli so‘rov header’larini to‘g‘ri ishlatish.
- REST resurslarini loyihalash: pagination, filtrlash, saralash, versiyalash, idempotency, xato formati.
- Express’da va NestJS’da validatsiya, xatolarni boshqarish, logging va OpenAPI hujjati bilan API yozish.
- Parol xeshlash, access/refresh token rotatsiyasi, RBAC va tashkilot (tenant) bo‘yicha ruxsatlarni joriy qilish.
- OWASP API Security Top 10 bo‘yicha o‘z API’ingizni tekshirish.
- Controller–service–repository qatlamlari, modulli monolit va ishonchlilik naqshlari (timeout, retry, idempotency, health check) bilan ishlash.
- Unit va e2e testlar yozish.

## Loyiha: TaskFlow API

1-tomdagi frontend `tasks`, `projects`, `users` bilan ishlagan va `/api/tasks` dan ma’lumot olgan edi — `409` (versiya eskirgan), `422` (validatsiya), `401` kabi javoblarni ko‘rgandi. Bu tomda xuddi shu API’ni server tomonda quramiz. Har bobdagi misollar shu domendan olingan:

| Resurs | Maydonlar | Qaysi bobda chuqurlashadi |
|---|---|---|
| `users` | `id`, `email`, `name`, `passwordHash`, `role` | 8 — parol va token’lar |
| `organizations` | `id`, `name`, a’zolar va ularning rollari | 9 — tenant ajratish |
| `projects` | `id`, `orgId`, `name`, `ownerId` | 3 — resurs dizayni, 9 — ruxsatlar |
| `tasks` | `id`, `projectId`, `title`, `status`, `priority`, `assigneeId`, `dueDate`, `version` | 3–7 — CRUD, pagination, validatsiya, optimistic locking |
| `comments` | `id`, `taskId`, `authorId`, `body` | 10 — XSS va mass assignment |

Capstone (26–32-haftalar) uchun backend poydevori shu tomda tayyor bo‘ladi: 27-haftadagi “NestJS backend foundation, authentication, RBAC” bosqichi 5–9-boblarga tayanadi.

## Har mavzu bitta shablon bo‘yicha

1-tomdagi shablon saqlangan: **vazifasi**, **qachon va qayerda**, **qanday ishlaydi** (diagramma bilan), **API kartalari**, **kamroq kerak bo‘ladi**, **muqobillar**, **tipik xatolar**, **xavfsizlik**, **yangi**, **mashqlar** va **manbalar**. API kartasi — bitta funksiya, metod yoki dekorator to‘liq: vazifasi, parametrlari, nima qaytaradi, misol va natijasi, qachon ishlatiladi va qachon emas, tipik xato.

::: api res.status(code).json(body) ¦ Express
Javob status kodini o‘rnatadi va obyektni JSON sifatida yuboradi: `Content-Type: application/json` header’ini qo‘yadi, obyektni `JSON.stringify` qiladi va javobni yakunlaydi.

**Qaytaradi:** `res` — shuning uchun `status()` zanjir qilinadi; `json()` dan keyin javob yuborilgan bo‘ladi.

```js
app.post('/api/tasks', (req, res) => {
  const task = tasks.create(req.body)
  res.status(201).json(task)          // 201 Created + JSON tana
})
```

**Qachon:** deyarli har JSON endpoint’da. **Qachon emas:** fayl yoki stream yuborishda — `res.sendFile()` yoki `pipeline()`.

**Tipik xato:** bitta so‘rovga ikki marta javob berish (`return` unutilgan) — `ERR_HTTP_HEADERS_SENT` xatosi.
:::

## Mashqlar bu tomda qanday ishlaydi

1-tomdagi kabi mashqlarning bir qismi shu yerning o‘zida, brauzerdagi sandbox’da bajariladi. Backend kodi odatda Node.js’da ishlaydi, shuning uchun sandbox’ga uchta narsa qo‘shilgan:

- **`express` — o‘quv versiyasi.** `express()`, `Router()`, `express.json()`, middleware zanjiri, xato middleware’i va Express 5’dagi kabi `async` handler xatolarini ushlash ishlaydi. Tarmoq yo‘q: so‘rov **`request(app).get('/api/tasks')`** bilan yuboriladi — bu `supertest` kutubxonasining soddalashtirilgan nusxasi. Javobda `status`, `body`, `headers` va `text` bor.
- **Node shim’lari:** `process.env`, `process.exitCode`, `EventEmitter` (`import { EventEmitter } from 'node:events'`), `Buffer`’siz sodda `TextEncoder`, `setImmediate`. Fayl tizimi, haqiqiy tarmoq va thread pool yo‘q — ular kerak bo‘lgan mashqlar nazariy yoki “natijani toping” turida.
- **“Natijani toping” mashqlarida** Node.js’ga xos tartib (masalan, `process.nextTick` va `setImmediate`) brauzerda aniq takrorlanmaydi. Bunday mashqlarda kutilgan natija Node.js 26’da tekshirib yozilgan va sizning javobingiz o‘sha bilan solishtiriladi.

::: tip Maslahat
Haqiqiy loyihani kompyuteringizda ham yuritib boring: Node.js 26 LTS, `pnpm`, HTTP so‘rovlar uchun [Bruno](https://www.usebruno.com/) yoki VS Code’dagi REST Client. Sandbox — g‘oyani tez sinash uchun, loyiha — qo‘l bilan mustahkamlash uchun.
:::

## Ish muhiti

| Vosita | Versiya | Nima uchun |
|---|---|---|
| Node.js | 26 LTS (yoki 24 LTS) | Runtime; 26-versiyada Temporal va barqaror TypeScript type stripping |
| Paket menejer | pnpm 12 | 1-tomdagi kabi: tez, qat’iy, supply chain sozlamalari bilan |
| TypeScript | 6.0 (Nest 12 shuni o‘rnatadi) | Tiplar; Node’da `.ts` faylni bevosita ishga tushirish ham mumkin |
| NestJS CLI | 12 | `nest new`, generatorlar, `nest upgrade` |
| HTTP klient | Bruno, REST Client yoki `curl` | So‘rovlarni qo‘lda tekshirish |
| Docker | — | 3-tomda; bu tomda shart emas |

Node.js versiyalarini boshqarish uchun [fnm](https://github.com/Schniz/fnm) yoki [nvm](https://github.com/nvm-sh/nvm) qulay: loyiha ildizidagi `.node-version` (yoki `.nvmrc`) faylida versiya yoziladi va jamoaning hammasi bir xil runtime’da ishlaydi.

## Bob va hafta xaritasi

| Bob | Roadmap haftasi | Capstone’dagi o‘rni |
|---|---|---|
| 1–2 · Node.js runtime va API’lari | 4-hafta | stream bilan fayl yuklash, graceful shutdown |
| 3 · HTTP va REST | 5-hafta | API kontrakti, pagination, xato formati |
| 4 · Express | 5-hafta | middleware tafakkuri, NestJS ostidagi qatlam |
| 5–6 · NestJS | 6–7-haftalar | modullar, DI, guard, pipe, interceptor |
| 7 · API muhandisligi | 7–8-haftalar | DTO, validatsiya, OpenAPI, logging |
| 8–9 · Auth va ruxsatlar | 12–13-haftalar | login, refresh token, RBAC, tashkilotlar |
| 10 · Xavfsizlik | 13-hafta | OWASP API Top 10 tekshiruvi |
| 11 · Arxitektura | 14-hafta | modulli monolit, ADR, ishonchlilik |
| 12 · Testlash | 8- va 31-haftalar | unit, e2e, supertest |

::: note Eslatma
Bu tom yozilish jarayonida: tayyor boblar sidebar’da ochiq, qolganlari “yozilmoqda” belgisi bilan ko‘rinadi. Har bob tayyor bo‘lishi bilan shu yerga qo‘shiladi.
:::

::: src
- [Node.js: Releases](https://nodejs.org/en/about/previous-releases)
- [Express: Getting started](https://expressjs.com/en/starter/installing.html)
- [NestJS: Documentation](https://docs.nestjs.com/)
- [OWASP API Security Top 10 (2023)](https://owasp.org/API-Security/editions/2023/en/0x11-t10/)
:::
