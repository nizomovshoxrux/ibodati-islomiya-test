---
num: 3
title: HTTP va REST: API dizayni qoidalari
short: HTTP va REST
en: Designing HTTP APIs that age well
zone: blue
zonename: Poydevor
roadmap: 5-hafta
time: 8–10 soat
versions: RFC 9110 (HTTP Semantics) · RFC 9457 (Problem Details) · OpenAPI 3.2
lead: API — frontend, mobil ilova va boshqa servislar bilan tuzilgan shartnoma. Uni bir marta noto‘g‘ri loyihalasangiz, keyin o‘zgartirish hamma mijozni sindiradi. Bu bob HTTP’ni backend nuqtai nazaridan to‘liq ko‘rsatadi — metodlar semantikasi, status kodlar, header’lar, keshlash va shartli so‘rovlar — keyin REST resurslarini loyihalash: URL’lar, pagination, filtrlash, saralash, versiyalash, idempotency va xatolar formati. Hammasi TaskFlow API misolida.
---

## HTTP: so‘rov va javob

**Vazifasi.** HTTP — mijoz va server o‘rtasidagi so‘rov–javob protokoli. Har so‘rovda **metod**, **manzil** (yo‘l + query), **header’lar** va ixtiyoriy **tana** bor; har javobda **status kod**, header’lar va tana.

```http
POST /api/projects/p1/tasks HTTP/1.1
Host: api.taskflow.uz
Authorization: Bearer eyJhbGciOi…
Content-Type: application/json
Idempotency-Key: 9f1c4e0a-7b6e-4a51-9d0e-2f3a1c5b8e77

{"title":"Hisobotni tayyorlash","priority":2}
```

```http
HTTP/1.1 201 Created
Location: /api/tasks/t42
Content-Type: application/json
ETag: "v1"

{"id":"t42","projectId":"p1","title":"Hisobotni tayyorlash","status":"todo","priority":2,"version":1}
```

1-tomning 1-bobida so‘rov brauzer tomonidan ko‘rilgan edi (DNS, TLS, kesh, CORS). Bu bobda o‘sha so‘rovni **server qanday qabul qilishi va nima qaytarishi** kerakligi.

## Metodlar semantikasi

Metodning ma’nosi — shartnomaning bir qismi. Proxy, kesh, brauzer va mijoz kutubxonalari shu ma’noga tayanadi (masalan, `GET` ni avtomatik qayta yuboradi).

| Metod | Ma’nosi | Safe | Idempotent | Tana | TaskFlow misoli |
|---|---|---|---|---|---|
| `GET` | Resursni o‘qish | ha | ha | yo‘q | `GET /api/tasks/t42` |
| `HEAD` | `GET` kabi, faqat header’lar | ha | ha | yo‘q | Fayl hajmini bilish |
| `POST` | Yangi resurs yaratish yoki amal bajarish | yo‘q | **yo‘q** | ha | `POST /api/projects/p1/tasks` |
| `PUT` | Resursni **to‘liq** almashtirish (yoki ma’lum ID bilan yaratish) | yo‘q | ha | ha | `PUT /api/tasks/t42/settings` |
| `PATCH` | Resursni **qisman** o‘zgartirish | yo‘q | odatda yo‘q | ha | `PATCH /api/tasks/t42` `{ "status": "done" }` |
| `DELETE` | Resursni o‘chirish | yo‘q | ha | odatda yo‘q | `DELETE /api/tasks/t42` |
| `OPTIONS` | Ruxsat etilgan metodlar; CORS preflight | ha | ha | yo‘q | Brauzer o‘zi yuboradi |

- **Safe** — server holatini o‘zgartirmaydi. `GET` handler’ida yozuv qilish (masalan, `GET /api/tasks/t42/delete`) — xato: crawler, prefetch yoki kesh uni chaqirib yuboradi.
- **Idempotent** — bir xil so‘rovni N marta yuborish natijasi 1 martanikidek. `DELETE` ikkinchi marta `404` qaytarishi mumkin, lekin server holati bir xil. Tarmoq uzilganda mijoz idempotent so‘rovni xavfsiz qayta yuboradi; `POST` ni esa yo‘q — shuning uchun unga **Idempotency-Key** kerak (pastda).

::: tip Maslahat
`PATCH` uchun eng sodda va keng tarqalgan format — **JSON Merge Patch** (RFC 7396): yuborilgan maydonlar o‘zgaradi, `null` — maydonni tozalaydi, yuborilmagani — tegilmaydi. Massiv ichidagi elementni o‘zgartirish kabi murakkab holatlar uchun JSON Patch (RFC 6902) bor, lekin u kam kerak bo‘ladi.
:::

## Status kodlar

Status kod — mijoz uchun eng muhim signal: kod bo‘yicha retry qilinadi, xato ko‘rsatiladi, login sahifasiga yo‘naltiriladi. Ishda kerak bo‘ladiganlari:

| Kod | Ma’nosi | Qachon qaytariladi |
|---|---|---|
| **200 OK** | Muvaffaqiyat, tanada natija | `GET`, `PATCH`, `PUT` |
| **201 Created** | Yaratildi; `Location` header’ida manzil | `POST` bilan yaratish |
| **202 Accepted** | Qabul qilindi, fonda bajariladi | Eksport, og‘ir hisobot; tanada status manzili |
| **204 No Content** | Muvaffaqiyat, tana yo‘q | `DELETE`, tanasiz `PUT` |
| **304 Not Modified** | Kesh hali yaroqli (shartli `GET`) | `If-None-Match` mos kelganda |
| **400 Bad Request** | So‘rov buzilgan: JSON parse bo‘lmadi, noto‘g‘ri query | Sintaksis darajasidagi xato |
| **401 Unauthorized** | **Autentifikatsiya** yo‘q yoki yaroqsiz | Token yo‘q, muddati o‘tgan |
| **403 Forbidden** | Kimligi ma’lum, lekin **ruxsat yo‘q** | Boshqa tashkilot loyihasi, rol yetmaydi |
| **404 Not Found** | Resurs yo‘q (yoki borligini oshkor qilmaslik kerak) | Noma’lum ID |
| **409 Conflict** | Holat ziddiyati | Band email, versiya ziddiyati (`If-Match` siz) |
| **412 Precondition Failed** | Shart bajarilmadi | `If-Match` dagi ETag eskirgan |
| **413 Content Too Large** | Tana juda katta | Fayl yoki JSON chegaradan oshdi |
| **415 Unsupported Media Type** | `Content-Type` qo‘llab-quvvatlanmaydi | JSON kutilgan, boshqa keldi |
| **422 Unprocessable Content** | Sintaksis to‘g‘ri, ma’no xato (validatsiya) | `title` bo‘sh, `dueDate` o‘tmishda |
| **428 Precondition Required** | Shartli so‘rov majburiy | `PATCH` `If-Match` siz keldi |
| **429 Too Many Requests** | Rate limit; `Retry-After` bilan | Login urinishlari, API kvota |
| **500 Internal Server Error** | Kutilmagan xato (bug) | Ushlanmagan xato |
| **502 / 503 / 504** | Gateway xatosi / servis vaqtincha ishlamayapti / gateway timeout | Hamkor API, deploy, yuklama |

::: warn Diqqat
**401 va 403 ni chalkashtirmang.** 401 — “siz kimsiz, bilmayman” (login kerak), 403 — “bilaman, lekin mumkin emas”. Frontend 401 da login sahifasiga yuboradi, 403 da yuborsa — foydalanuvchi aylanib qoladi. **Boshqa tashkilot resursi** uchun ko‘pincha **404** qaytariladi: 403 resurs mavjudligini oshkor qiladi (ID’larni sanab chiqish — enumeration).
:::

## Header’lar: backend uchun muhimlari

| Header | Yo‘nalish | Vazifasi |
|---|---|---|
| `Content-Type` | ikkalasi | Tana formati: `application/json`, `multipart/form-data` |
| `Accept` | so‘rov | Mijoz qaysi formatni xohlaydi |
| `Authorization` | so‘rov | `Bearer <token>` (8-bob) |
| `Location` | javob | Yaratilgan resurs manzili (`201`) yoki yo‘naltirish |
| `Cache-Control` | javob | Keshlash siyosati: `no-store`, `private, max-age=60` |
| `ETag` / `If-None-Match` | javob / so‘rov | Versiya belgisi va shartli o‘qish → `304` |
| `If-Match` | so‘rov | Shartli yozish (optimistic locking) → `412` |
| `Retry-After` | javob | `429`/`503` da qachon qayta urinish |
| `Idempotency-Key` | so‘rov | `POST` ni takrorlanishdan himoya |
| `X-Request-Id` / `traceparent` | ikkalasi | So‘rovni loglarda kuzatish (7, 11-boblar) |
| `Deprecation` / `Sunset` | javob | Endpoint eskirgani va qachon o‘chirilishi (RFC 9745, RFC 8594) |

### Keshlash va shartli so‘rovlar

**ETag** — resurs versiyasining belgisi (xesh yoki versiya raqami). Mijoz uni eslab qoladi va keyingi `GET` da `If-None-Match` bilan yuboradi; o‘zgarmagan bo‘lsa, server **304** qaytaradi — tana yuborilmaydi.

```js
app.get('/api/tasks/:id', async (req, res) => {
  const task = await tasks.get(req.params.id)
  const etag = `"v${task.version}"`
  res.set('ETag', etag).set('Cache-Control', 'private, no-cache')   // har safar tekshirib ol
  if (req.get('If-None-Match') === etag) return res.status(304).end()
  res.json(task)
})
```

Xuddi shu ETag **yozishda** ziddiyatni ushlaydi — 1-tomdagi `409` misolining standart shakli:

```js
app.patch('/api/tasks/:id', async (req, res) => {
  const ifMatch = req.get('If-Match')
  if (!ifMatch) return res.status(428).json(problem(428, 'If-Match header’i majburiy'))
  const task = await tasks.get(req.params.id)
  if (ifMatch !== `"v${task.version}"`) return res.status(412).json(problem(412, 'Vazifa boshqa foydalanuvchi tomonidan o‘zgartirilgan'))
  const saved = await tasks.update(task.id, req.body, task.version)
  res.set('ETag', `"v${saved.version}"`).json(saved)
})
```

`Cache-Control` qiymatlari: **`no-store`** — umuman saqlanmasin (shaxsiy ma’lumot, token); **`no-cache`** — saqlansin, lekin har safar tekshirilsin (ETag bilan); **`private`** — faqat brauzer keshida, CDN’da emas; **`public, max-age=300`** — hamma joyda 5 daqiqa (ochiq katalog). Autentifikatsiyali API javoblari hech qachon `public` bo‘lmasin.

## REST resurslarini loyihalash

REST — qat’iy standart emas, balki uslub: hamma narsa **resurs** (ot), resurslar ustida **standart metodlar**, holat URL’da emas, tanada va header’larda.

| Qoida | Yaxshi | Yomon |
|---|---|---|
| Resurs — ko‘plikdagi ot | `/api/tasks`, `/api/tasks/t42` | `/api/getTasks`, `/api/task/42/get` |
| Ierarxiya — faqat haqiqiy egalik bo‘lsa, 2 darajadan chuqur emas | `/api/projects/p1/tasks` | `/api/orgs/o1/projects/p1/tasks/t42/comments/c9` |
| Harakat — metod bilan | `PATCH /api/tasks/t42 { "status": "done" }` | `POST /api/tasks/t42/markDone` |
| Haqiqiy “amal” resursga to‘g‘ri kelmasa — alohida resurs | `POST /api/tasks/t42/assignments`, `POST /api/exports` | — |
| Kichik harflar, chiziqcha | `/api/time-entries` | `/api/TimeEntries`, `/api/time_entries` |
| Filtr — query’da | `/api/tasks?status=todo&assigneeId=u1` | `/api/tasks/todo/u1` |
| Bir xil shakl | Har ro‘yxat bir xil “konvert” | Har endpoint o‘zicha |

**Ro‘yxat javobi “konverti”.** Massivni to‘g‘ridan-to‘g‘ri qaytarish keyin meta-ma’lumot (jami son, keyingi sahifa) qo‘shishga imkon bermaydi. Boshidan obyekt qaytaring:

```json
{
  "data": [{ "id": "t42", "title": "Hisobot", "status": "todo" }],
  "page": { "limit": 20, "nextCursor": "eyJjIjoiMjAyNi0xMi0wMVQwOTowMDowMFoiLCJpIjoidDQyIn0", "hasMore": true }
}
```

## Pagination, filtrlash, saralash

::: fig Offset va cursor pagination: qachon qaysi biri
<!--dg:paging-->
:::

**Har ro‘yxat endpoint’ida pagination majburiy** — limitsiz `GET /api/tasks` bir kun 100 000 qator qaytaradi va bazani, tarmoqni, mijozni to‘xtatadi (OWASP API4: Unrestricted Resource Consumption). Qoidalar:

- `limit` uchun standart (20) va **maksimum** (100) bo‘lsin; oshsa — kesib qo‘ying yoki `400`.
- **Offset** (`?page=3&limit=20` yoki `?offset=40`) — kichik, kam o‘zgaradigan ro‘yxatlar va admin jadvallar uchun; jami son va sahifa raqami kerak bo‘lganda.
- **Cursor** (`?after=<cursor>&limit=20`) — katta va tez o‘zgaradigan ro‘yxatlar, lentalar, mobil “ko‘proq yuklash” uchun. Cursor — oxirgi elementning saralash kaliti (masalan, `createdAt` + `id`), base64url bilan kodlangan va mijoz uchun **noaniq** (ichini ochishga tayanmasin).
- Saralash **barqaror** bo‘lsin: teng qiymatlar uchun ikkinchi kalit (`id`) qo‘shing, aks holda sahifalar orasida elementlar takrorlanadi yoki yo‘qoladi.

**Filtrlash va saralash konvensiyasi:**

```text
GET /api/tasks?status=todo,in_progress&assigneeId=u1&dueBefore=2026-12-31&q=hisobot&sort=-priority,createdAt&limit=20
```

- Bir maydonga bir nechta qiymat — vergul bilan (`status=todo,in_progress`).
- `sort` — maydonlar ro‘yxati, `-` — kamayish tartibi.
- **Faqat ruxsat etilgan maydonlar** bo‘yicha saralash va filtrlash (allowlist). `sort=passwordHash` yoki ixtiyoriy maydon nomini SQL’ga qo‘yish — injeksiya va ma’lumot sizishi.

## Versiyalash

API o‘zgaradi; mavjud mijozlarni sindirmaslik kerak.

| Usul | Misol | Afzallik | Kamchilik |
|---|---|---|---|
| URL’da | `/api/v1/tasks` | Ko‘rinadi, oson marshrutlanadi, keshga mos | Resurs “ikki manzilli” bo‘ladi |
| Header’da | `Accept: application/vnd.taskflow.v2+json` yoki `Api-Version: 2026-12-01` | URL toza, sana bo‘yicha versiyalash mumkin | Ko‘rinmaydi, test qilish qiyinroq |
| Versiyasiz, faqat qo‘shish | Yangi maydonlar qo‘shiladi, hech narsa o‘chirilmaydi | Eng oddiy | Uzoq muddatda “axlat” yig‘iladi |

Amaliy tavsiya: **o‘zgarishlarning ko‘pi buzmaydigan bo‘lsin** — yangi ixtiyoriy maydon, yangi endpoint, yangi enum qiymati (mijoz noma’lum qiymatga tayyor bo‘lsa). Buzadigan o‘zgarish kerak bo‘lsa — URL versiyasi (`/api/v2`), eskisiga `Deprecation` va `Sunset` header’lari, migratsiya muddati. NestJS’da bu `app.enableVersioning()` (7-bob).

**Buzadigan o‘zgarishlar:** maydonni o‘chirish yoki nomini o‘zgartirish, turini o‘zgartirish (`"priority": "high"` → `2`), majburiy yangi maydon so‘rash, status kodni o‘zgartirish, standart saralashni o‘zgartirish.

## Idempotency: `POST` ni xavfsiz qayta yuborish

Mijoz “Saqlash” ni bosdi, so‘rov serverga yetdi va vazifa yaratildi, lekin javob yo‘lda yo‘qoldi (Wi-Fi uzildi). Mijoz qayta yuboradi — endi **ikkita** vazifa. To‘lovda bu ikki marta pul yechish degani.

**Yechim — `Idempotency-Key` header’i:** mijoz har mantiqiy amal uchun bitta UUID yaratadi va qayta urinishlarda **o‘sha** kalitni yuboradi. Server kalit bo‘yicha birinchi javobni saqlaydi va takroriy so‘rovga saqlangan javobni qaytaradi.

| Holat | Server javobi |
|---|---|
| Kalit yangi | Amalni bajaradi, javobni kalit bilan saqlaydi (masalan, 24 soat) |
| Kalit bor, so‘rov tanasi bir xil | Saqlangan javobni qaytaradi — amal qayta bajarilmaydi |
| Kalit bor, tana **boshqa** | `422` — kalit boshqa amal uchun ishlatilgan |
| Kalit bor, birinchi so‘rov hali bajarilmoqda | `409` — parallel takror |

Kalit foydalanuvchi bilan bog‘lanadi (bir foydalanuvchining kaliti boshqasinikiga to‘qnashmasin). Saqlash joyi — Redis yoki baza jadvali (3-tom); bu tomda xotiradagi `Map`. Header IETF’da standartlashtirilmoqda (draft) va Stripe, PayPal kabi API’larda yillardan beri ishlatiladi.

## Xatolar formati: Problem Details (RFC 9457)

Har endpoint xatoni o‘zicha qaytarsa (`{ error: '…' }`, `{ message: '…' }`, `{ errors: […] }`), mijoz har biri uchun alohida kod yozadi. **RFC 9457** standart format beradi — `Content-Type: application/problem+json`:

```json
{
  "type": "https://taskflow.uz/problems/validation",
  "title": "Validatsiya xatosi",
  "status": 422,
  "detail": "2 ta maydon noto‘g‘ri",
  "instance": "/api/projects/p1/tasks",
  "errors": [
    { "pointer": "/title", "detail": "Sarlavha bo‘sh bo‘lmasligi kerak" },
    { "pointer": "/dueDate", "detail": "Sana o‘tmishda bo‘lmasligi kerak" }
  ],
  "requestId": "req_01JE8Z…"
}
```

- `type` — xato turini aniqlovchi URI (hujjatga olib boradi); `title` — tur uchun qisqa, o‘zgarmas matn; `status` — HTTP kod; `detail` — shu holat uchun tushuntirish; `instance` — qaysi so‘rov.
- Qo‘shimcha maydonlar ruxsat etiladi (`errors`, `requestId`).
- **500 xatolarida** ichki tafsilot (stack, SQL, fayl yo‘li) hech qachon chiqmasin — faqat umumiy `title` va `requestId` (loglarda qidirish uchun).

## OpenAPI: shartnomani yozib qo‘yish

**OpenAPI** — API’ni mashina o‘qiydigan formatda (YAML/JSON) tasvirlash standarti: endpoint’lar, parametrlar, sxemalar, xatolar, autentifikatsiya. Undan hujjat (Swagger UI, Scalar, Redoc), mijoz SDK’lari, mock serverlar va kontrakt testlari yaratiladi. 2025-sentyabrda **3.2** chiqdi (oqimli javoblar, `QUERY` metodi, teglar ierarxiyasi); ko‘p vositalar hali 3.1 bilan ishlaydi.

```yaml
paths:
  /api/tasks/{id}:
    get:
      summary: Vazifani olish
      parameters:
        - { name: id, in: path, required: true, schema: { type: string } }
      responses:
        '200': { description: Vazifa, content: { application/json: { schema: { $ref: '#/components/schemas/Task' } } } }
        '404': { description: Topilmadi, content: { application/problem+json: { schema: { $ref: '#/components/schemas/Problem' } } } }
```

Qo‘lda YAML yozish shart emas: NestJS’da dekoratorlar va DTO’lardan avtomatik yaratiladi (`@nestjs/swagger`, 7-bob), Express’da Zod sxemalaridan (`zod-openapi` va o‘xshash vositalar). Frontend esa shu fayldan tiplarni yaratadi (`openapi-typescript`) — 1-tomdagi typed API client shunday bog‘lanadi.

## REST, GraphQL va boshqalar

| Usul | Kuchli tomoni | Qachon |
|---|---|---|
| **REST + OpenAPI** | Oddiy, HTTP keshi, keng vositalar, har tilda mijoz | Standart tanlov; ommaviy API |
| **GraphQL** | Mijoz kerakli maydonlarni o‘zi tanlaydi, bitta so‘rovda bog‘liq ma’lumot | Ko‘p turli mijozlar (web, mobil) va murakkab grafik; jamoa kesh, N+1, ruxsatlar murakkabligini ko‘tara olsa |
| **tRPC / oRPC** | TypeScript tiplari server va mijoz o‘rtasida avtomatik | Bitta jamoa, monorepo, faqat TS mijozlar |
| **gRPC** | Tez ikkilik protokol, oqimlar, qat’iy sxema | Servislar orasidagi ichki aloqa |
| **WebSocket / SSE** | Server tomondan push | Real-time bildirishnomalar, chat, AI javob oqimi (4-tom) |

::: rare
- **HTTP `QUERY` metodi** — tanali, xavfsiz va idempotent qidiruv so‘rovi; IETF loyihasi, OpenAPI 3.2 qo‘llab-quvvatlaydi. [Draft](https://datatracker.ietf.org/doc/draft-ietf-httpbis-safe-method-w-body/)
- **HATEOAS** — javobda keyingi amallar havolalari; amalda kam ishlatiladi. [Wikipedia](https://en.wikipedia.org/wiki/HATEOAS)
- **`Link` header** bilan pagination (RFC 8288) — GitHub API uslubi. [RFC 8288](https://www.rfc-editor.org/rfc/rfc8288)
- **`RateLimit` / `RateLimit-Policy` header’lari** — standartlashtirilayotgan rate limit ma’lumoti. [Draft](https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/)
- **Content negotiation** (`Accept: text/csv`) — bitta resursning bir nechta formati. [MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Content_negotiation)
:::

## Tipik xatolar

1. **Har narsaga `200`** va tanada `{ success: false }` — mijozlar, proxy’lar va monitoring xatoni ko‘rmaydi.
2. **`GET` bilan holat o‘zgartirish** — crawler yoki prefetch ma’lumotni o‘chiradi.
3. **Limitsiz ro‘yxatlar** — bir kun servis va baza yiqiladi.
4. **Saralashda ikkinchi kalit yo‘q** — sahifalar orasida takror/yo‘qolgan elementlar.
5. **Ixtiyoriy maydon bo‘yicha `sort`/`filter`** — injeksiya va maxfiy maydonlar bo‘yicha qidirish.
6. **401/403 chalkashligi**, boshqa tashkilot resursiga 403 (mavjudlikni oshkor qiladi).
7. **Xato formati har joyda boshqacha**, 500 da stack trace.
8. **`POST` takrorlanishidan himoya yo‘q** — dublikat buyurtmalar, ikki marta to‘lov.
9. **Maydon nomini “jimgina” o‘zgartirish** — buzadigan o‘zgarish versiyasiz.
10. **Shaxsiy javoblarda `Cache-Control: public`** — CDN bir foydalanuvchi ma’lumotini boshqasiga beradi.

## Xavfsizlik

- **API1 — BOLA** (Broken Object Level Authorization): `GET /api/tasks/t42` dagi ID’ni almashtirib boshqaning ma’lumotini olish. Har resurs so‘rovida **egalik/tashkilot** tekshiriladi (9-bob). Ketma-ket ID’lar (1, 2, 3…) sanashni osonlashtiradi — UUID yoki ULID afzal (lekin bu tekshiruv o‘rnini bosmaydi).
- **API3 — BOPLA:** javobda keraksiz maydonlar (`passwordHash`, `internalNotes`) qaytarish yoki so‘rovda yozilmasligi kerak bo‘lgan maydonlarni (`role`, `orgId`) qabul qilish (mass assignment). Javob va kirish uchun alohida DTO’lar (7-bob).
- **API4 — resurs iste’moli:** limit, tana hajmi, timeout, rate limit.
- **API9 — inventarizatsiya:** eski `/api/v1` va unutilgan test endpoint’lari himoyasiz qoladi. OpenAPI hujjati — hamma endpoint’lar ro‘yxati.
- **Xato javoblari** ichki tafsilotni oshkor qilmasin; “email topilmadi” va “parol xato” ni ajratib aytmang (8-bob).
- **CORS** — server tomonda aniq origin’lar ro‘yxati; `*` va `credentials` birga emas (1-tom, 1-bob; 4-bobda Express’da).

::: new 2025–2026
- **OpenAPI 3.2** (2025-sentyabr): `QUERY` metodi, oqimli (SSE/JSON Lines) javoblarni tasvirlash, teglar ierarxiyasi; vositalar asta-sekin qo‘shmoqda.
- **RFC 9745 — `Deprecation` header** (2025-mart): endpoint eskirganini standart bildirish; `Sunset` (RFC 8594) bilan birga.
- **`Idempotency-Key`** va **`RateLimit`** header’lari IETF’da standartlashtirish jarayonida.
:::

## Mashqlar

:::: ex oson | Status kodni tanlang
Har holat uchun status kod: 1) vazifa yaratildi; 2) `title` bo‘sh; 3) token muddati o‘tgan; 4) boshqa tashkilotning loyihasi; 5) JSON buzilgan; 6) `If-Match` eskirgan; 7) eksport fonda boshlandi; 8) login urinishlari chegaradan oshdi; 9) vazifa o‘chirildi; 10) hamkor API 30 soniyada javob bermadi.
::: ans
1) 201 + `Location`. 2) 422. 3) 401. 4) 404 (mavjudlikni oshkor qilmaslik uchun; ichki ilovalarda 403 ham qabul qilinadi). 5) 400. 6) 412. 7) 202 + status manzili. 8) 429 + `Retry-After`. 9) 204. 10) 504 (gateway timeout) yoki 503.
:::
::::

:::: ex oson | URL’larni tuzating
REST qoidalari bo‘yicha qayta yozing: `GET /api/getAllTasks`, `POST /api/tasks/42/delete`, `GET /api/user/5/tasks/done`, `POST /api/updateTaskStatus`, `GET /api/Tasks?page_size=1000`.
::: ans
`GET /api/tasks`; `DELETE /api/tasks/42`; `GET /api/tasks?assigneeId=5&status=done` (yoki `GET /api/users/5/tasks?status=done`); `PATCH /api/tasks/:id` `{ "status": "…" }`; `GET /api/tasks?limit=100` — kichik harf, bir xil nomlash va maksimal limit (1000 emas).
:::
::::

:::: ex o‘rta | Pagination parametrlari
`parsePage(query)` yozing: `limit` (standart 20, 1–100 oralig‘ida qisib qo‘yiladi, son bo‘lmasa standart), `offset` (standart 0, manfiy bo‘lmaydi), `sort` — ruxsat etilgan maydonlar (`createdAt`, `priority`, `dueDate`, `title`) ro‘yxati, `-` — kamayish; noma’lum maydon tashlanmaydi, xato beriladi. Natija: `{ limit, offset, sort: [{ field, dir }] }`, standart saralash `-createdAt`.
::: ans
```js
const SORTABLE = new Set(['createdAt', 'priority', 'dueDate', 'title'])
export function parsePage(q) {
  const n = Number.parseInt(q.limit, 10)
  const limit = Number.isNaN(n) ? 20 : Math.min(100, Math.max(1, n))
  const o = Number.parseInt(q.offset, 10)
  const offset = Number.isNaN(o) || o < 0 ? 0 : o
  const sort = String(q.sort || '-createdAt').split(',').filter(Boolean).map(s => {
    const field = s.replace(/^-/, '')
    if (!SORTABLE.has(field)) throw Object.assign(new Error(`Saralab bo‘lmaydi: ${field}`), { status: 400 })
    return { field, dir: s.startsWith('-') ? 'desc' : 'asc' }
  })
  return { limit, offset, sort }
}
```
Allowlist — injeksiyadan va maxfiy maydonlar bo‘yicha saralashdan himoya.
:::
::::

:::: ex qiyin | Cursor pagination
`paginate(items, { after, limit })` yozing: `items` — `createdAt` (ISO satr) bo‘yicha **kamayish**, teng bo‘lsa `id` bo‘yicha kamayish tartibida saralangan. `after` — oldingi sahifa qaytargan cursor (base64url JSON `{ c, i }`). Natija `{ data, nextCursor, hasMore }`; buzilgan cursor — `status: 400` xato.
::: ans
```js
const enc = o => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const dec = s => JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/')))
export function paginate(items, { after, limit = 20 } = {}) {
  let start = 0
  if (after) {
    let cur
    try { cur = dec(after) } catch { throw Object.assign(new Error('Cursor buzilgan'), { status: 400 }) }
    start = items.findIndex(t => t.createdAt < cur.c || (t.createdAt === cur.c && t.id < cur.i))
    if (start === -1) start = items.length
  }
  const page = items.slice(start, start + limit + 1)
  const hasMore = page.length > limit
  const data = page.slice(0, limit)
  const last = data.at(-1)
  return { data, hasMore, nextCursor: hasMore ? enc({ c: last.createdAt, i: last.id }) : null }
}
```
`limit + 1` ta olish — `hasMore` ni alohida `COUNT` siz bilish usuli. SQL’da: `WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT $3` (3-tom).
:::
::::

:::: ex o‘rta | Problem Details
Express uchun `problem(status, title, extras)` yordamchisi va oxirgi xato middleware’ini yozing: `err.status` bo‘lsa — shu kod va `err.message` (`detail`), aks holda 500 va umumiy matn (ichki xabar chiqmasin). Javob `application/problem+json`, `instance` — so‘rov yo‘li.
::: ans
```js
export const problem = (status, title, extras = {}) => ({ type: 'about:blank', title, status, ...extras })

export function errorHandler(err, req, res, next) {
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500
  const body = status >= 500
    ? problem(500, 'Ichki xato', { instance: req.path })
    : problem(status, err.title ?? err.message, { detail: err.message, instance: req.path, ...(err.errors ? { errors: err.errors } : {}) })
  if (status >= 500) console.error(err)
  res.status(status).type('application/problem+json').json(body)
}
```
:::
::::

:::: ex o‘rta | ETag va 304
`GET /api/tasks/:id` handler’ini yozing: `ETag: "v<version>"` qaytarsin; `If-None-Match` mos kelsa — tanasiz `304`. Sandbox’da `tasks` massivi va `express` tayyor.
::: ans
```js
app.get('/api/tasks/:id', (req, res) => {
  const task = tasks.find(t => t.id === req.params.id)
  if (!task) return res.status(404).json({ title: 'Topilmadi', status: 404 })
  const etag = `"v${task.version}"`
  res.set('ETag', etag).set('Cache-Control', 'private, no-cache')
  if (req.get('If-None-Match') === etag) return res.status(304).end()
  res.json(task)
})
```
:::
::::

:::: ex qiyin | If-Match bilan optimistic locking
`PATCH /api/tasks/:id`: `If-Match` yo‘q — `428`; eskirgan — `412`; mos kelsa — maydonlarni qo‘llab `version` ni oshirsin, yangi `ETag` bilan `200`. Faqat `title`, `status`, `priority` o‘zgartirilishi mumkin (boshqa maydonlar e’tiborsiz qoladi).
::: ans
```js
const EDITABLE = ['title', 'status', 'priority']
app.patch('/api/tasks/:id', (req, res) => {
  const task = tasks.find(t => t.id === req.params.id)
  if (!task) return res.status(404).json({ title: 'Topilmadi', status: 404 })
  const ifMatch = req.get('If-Match')
  if (!ifMatch) return res.status(428).json({ title: 'If-Match majburiy', status: 428 })
  if (ifMatch !== `"v${task.version}"`) return res.status(412).json({ title: 'Versiya eskirgan', status: 412 })
  for (const k of EDITABLE) if (k in (req.body ?? {})) task[k] = req.body[k]
  task.version++
  res.set('ETag', `"v${task.version}"`).json(task)
})
```
Allowlist — mass assignment’dan himoya (`version`, `projectId` ni mijoz o‘zgartira olmaydi).
:::
::::

:::: ex qiyin | Idempotency-Key middleware
`idempotency()` middleware’ini yozing: `POST` so‘rovda `Idempotency-Key` bo‘lsa, birinchi javob (status + tana) saqlansin va xuddi shu kalit + tana bilan kelgan takroriy so‘rovga saqlangan javob qaytsin (handler qayta chaqirilmasin); kalit bir xil, tana boshqa bo‘lsa — `422`. Kalit bo‘lmasa — oddiy ishlov.
::: ans
```js
export function idempotency(store = new Map()) {
  return (req, res, next) => {
    const key = req.get('Idempotency-Key')
    if (req.method !== 'POST' || !key) return next()
    const fingerprint = JSON.stringify(req.body ?? null)
    const saved = store.get(key)
    if (saved) {
      if (saved.fingerprint !== fingerprint) return res.status(422).json({ title: 'Kalit boshqa so‘rov uchun ishlatilgan', status: 422 })
      return res.status(saved.status).set('Idempotent-Replayed', 'true').json(saved.body)
    }
    const json = res.json.bind(res)
    res.json = body => { store.set(key, { fingerprint, status: res.statusCode, body }); return json(body) }
    next()
  }
}
```
Production’da kalit foydalanuvchi ID’si bilan birlashtiriladi, Redis’da muddat (TTL) bilan saqlanadi va “bajarilmoqda” holati ham yoziladi (parallel takror uchun `409`).
:::
::::

:::: ex o‘rta | Versiyalash qarori
Mobil ilova versiyalari 6 oy yangilanmay ishlaydi. `Task.priority` ni `"low" | "medium" | "high"` dan `1 | 2 | 3` ga o‘zgartirish kerak. Qanday qilasiz?
::: ans
Bu buzadigan o‘zgarish. Variantlar: 1) maydonni o‘zgartirmay, yangi `priorityLevel: 1|2|3` qo‘shish va eski maydonni ham to‘ldirib turish; eskisini `Deprecation` bilan belgilash va 6+ oydan keyin olib tashlash. 2) `/api/v2/tasks` da yangi shakl, `/api/v1` uchun `Sunset` sanasi. Eski mobil versiyalar uzoq yashashi tufayli 1-variant arzonroq va xavfsizroq. Hech qanday holatda eski maydon turini “jimgina” almashtirmang.
:::
::::

:::: ex o‘rta | REST yoki GraphQL
TaskFlow’ning web va mobil ilovalari bor; mobil kanban ekrani uchun bir so‘rovda loyiha, ustunlar, vazifalar, ularning ijrochilari va izohlar soni kerak. Jamoa 3 kishi, hammasi TypeScript. REST’da qolasizmi yoki GraphQL’ga o‘tasizmi? Asoslang.
::: ans
Kichik jamoa va bitta asosiy mijoz turi uchun REST + OpenAPI yetarli: maxsus “ko‘rinish” endpoint’i (`GET /api/projects/p1/board`) kerakli ma’lumotni bitta javobda beradi, HTTP keshi va mavjud vositalar ishlaydi. GraphQL qo‘shimcha murakkablik olib keladi: kesh, N+1 (DataLoader), so‘rov murakkabligini cheklash, maydon darajasidagi ruxsatlar. Agar mijozlar soni va turlari ko‘paysa (ommaviy API, turli hamkor ilovalar), GraphQL’ni qayta ko‘rib chiqish mumkin.
:::
::::

:::: ex oson | Kesh sarlavhalari
Har javob uchun `Cache-Control`: 1) foydalanuvchining vazifalar ro‘yxati; 2) ommaviy narxlar sahifasi API’si (soatda bir yangilanadi); 3) login javobi (token bilan); 4) ETag bilan tekshiriladigan vazifa.
::: ans
1) `private, no-cache` (yoki `no-store`, ma’lumot sezgir bo‘lsa). 2) `public, max-age=300, stale-while-revalidate=3600`. 3) `no-store`. 4) `private, no-cache` + `ETag`.
:::
::::

::: q
1. Safe va idempotent metodlar farqi; nega `POST` ni avtomatik qayta yuborib bo‘lmaydi?
2. 400, 401, 403, 404, 409, 412, 422 qachon qaytariladi?
3. ETag o‘qishda va yozishda qanday ishlatiladi?
4. Offset va cursor pagination’ning kuchli va zaif tomonlari.
5. Nega saralash barqaror bo‘lishi kerak?
6. Qaysi o‘zgarishlar API’ni buzadi va ularni qanday chiqarish kerak?
7. `Idempotency-Key` qanday ishlaydi; kalit bir xil, tana boshqa bo‘lsa nima qilinadi?
8. RFC 9457 xato formatining maydonlari va 500 xatoda nimani ko‘rsatmaslik kerak?
:::

::: src
- [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110)
- [RFC 9111: HTTP Caching](https://www.rfc-editor.org/rfc/rfc9111)
- [RFC 9457: Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457)
- [RFC 7396: JSON Merge Patch](https://www.rfc-editor.org/rfc/rfc7396)
- [RFC 9745: The Deprecation HTTP Response Header Field](https://www.rfc-editor.org/rfc/rfc9745)
- [IETF draft: The Idempotency-Key HTTP Header Field](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/)
- [OpenAPI Specification v3.2.0](https://spec.openapis.org/oas/v3.2)
- [MDN: HTTP response status codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status)
- [MDN: HTTP conditional requests](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests)
- [Stripe: Idempotent requests](https://docs.stripe.com/api/idempotent_requests)
- [Microsoft REST API Guidelines](https://github.com/microsoft/api-guidelines)
- [OWASP API Security Top 10 (2023)](https://owasp.org/API-Security/editions/2023/en/0x11-t10/)
:::
