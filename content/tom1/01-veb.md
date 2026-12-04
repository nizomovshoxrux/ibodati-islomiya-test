---
num: 1
title: Veb asoslari: brauzer, HTTP va rendering
short: Veb asoslari
en: How the web actually works
zone: blue
zonename: Poydevor
roadmap: 1-hafta · System Design: client-server
time: 5–6 soat
lead: Vue va Nuxt’dagi ko‘p muammolarning ildizi frameworkda emas, platformada: CORS xatosi, eskirgan kesh, sekin LCP, ishlamayotgan cookie. Bu bob ana shu platformani — brauzer va HTTP qanday ishlashini — tushuntiradi.
---

## URL kiritilgandan sahifa chizilguncha

Foydalanuvchi `https://app.uz/tasks` manzilini ochganda ikki katta jarayon ketma-ket ishlaydi: **tarmoq** (sahifani olib kelish) va **rendering** (uni ekranga chizish). Frontend performansining deyarli barcha muammolari shu ikki zanjirning biror halqasida.

::: fig Sahifa yuklanishining ikki zanjiri: tarmoq (1–5) va brauzer rendering’i (6–11)
<!--dg:veb_pipeline-->
:::

| Bosqich | Nima sodir bo‘ladi | Frontendchi nimani boshqaradi |
|---|---|---|
| DNS | Domen IP manzilga aylantiriladi | `<link rel="dns-prefetch">`, kam domen ishlatish |
| TCP + TLS | Ulanish va HTTPS shifrlash | `<link rel="preconnect">` muhim domenlarga (API, CDN, shrift) |
| HTTP | So‘rov va javob | Kesh headerlari, siqish, hajm |
| Parse → DOM | HTML daraxtga aylanadi | Server render (SSR) — HTML tayyor keladi |
| CSSOM | CSS qoidalari hisoblanadi | Kritik CSS, keraksiz CSS’ni olib tashlash |
| Layout / Paint | Joylashuv va chizish | Layout shift’dan qochish, og‘ir animatsiyalardan qochish |

::: why Nega bu muhim
SPA rejimidagi Vue ilova birinchi chizishgacha bu zanjirni ikki marta o‘tadi: avval bo‘sh HTML, keyin JS yuklanib API’ga so‘rov. SSR (Nuxt) aynan shu ikkinchi aylanishni qisqartiradi — 6-bobda batafsil.
:::

## HTTP: so‘rov va javob anatomiyasi

HTTP — matnga asoslangan so‘rov–javob protokoli. Har so‘rovda **metod**, **yo‘l**, **headerlar** va ixtiyoriy **tana** (body) bor; javobda **status kodi**, headerlar va tana.

```http
POST /api/tasks HTTP/1.1
Host: app.uz
Content-Type: application/json
Cookie: session=Fe26.2**...
Accept: application/json

{"title":"Login sahifasi","projectId":"p_12","priority":1}

HTTP/1.1 201 Created
Content-Type: application/json; charset=utf-8
Location: /api/tasks/t_981
Cache-Control: no-store

{"data":{"id":"t_981","title":"Login sahifasi","status":"todo"}}
```

### Metodlar

**Safe** — server holatini o‘zgartirmaydi. **Idempotent** — bir xil so‘rovni N marta yuborish natijasi bir marta yuborish bilan bir xil. Bu ikki xususiyat qayta urinish (retry) va keshlash qarorlarini belgilaydi.

| Metod | Vazifasi | Safe | Idempotent | Tana |
|---|---|---|---|---|
| `GET` | Resursni o‘qish | ✓ | ✓ | yo‘q |
| `POST` | Yaratish yoki amal bajarish | ✗ | ✗ | bor |
| `PUT` | Resursni to‘liq almashtirish | ✗ | ✓ | bor |
| `PATCH` | Qisman yangilash | ✗ | odatda ✗ | bor |
| `DELETE` | O‘chirish | ✗ | ✓ | odatda yo‘q |
| `HEAD` | Faqat headerlar (fayl hajmini bilish) | ✓ | ✓ | yo‘q |
| `OPTIONS` | Imkoniyatlar; CORS preflight | ✓ | ✓ | yo‘q |

### Status kodlar: eng ko‘p uchraydiganlari

| Kod | Ma’nosi | Frontendda nima qilish kerak |
|---|---|---|
| `200 OK` | Muvaffaqiyat | Ma’lumotni ko‘rsatish |
| `201 Created` | Yaratildi | Ro‘yxatni yangilash, yangi elementga o‘tish |
| `204 No Content` | Muvaffaqiyat, tana yo‘q | `response.json()` chaqirmang — xato beradi |
| `301 / 308` | Doimiy yo‘naltirish | SEO uchun muhim; 308 metodni saqlaydi |
| `302 / 307` | Vaqtinchalik yo‘naltirish | 307 metod va tanani saqlaydi |
| `304 Not Modified` | Kesh hali yaroqli | Brauzer o‘zi hal qiladi |
| `400 Bad Request` | Noto‘g‘ri so‘rov | Forma xatolarini ko‘rsatish |
| `401 Unauthorized` | Autentifikatsiya yo‘q yoki eskirgan | Token yangilash yoki login sahifasi |
| `403 Forbidden` | Kim ekaningiz ma’lum, lekin ruxsat yo‘q | “Ruxsat yo‘q” holati; qayta login yordam bermaydi |
| `404 Not Found` | Topilmadi | Bo‘sh holat yoki 404 sahifa |
| `409 Conflict` | To‘qnashuv (masalan, versiya) | Foydalanuvchiga yangilashni taklif qilish |
| `422 Unprocessable Content` | Validatsiya xatosi | Maydonlar bo‘yicha xatolarni ko‘rsatish |
| `429 Too Many Requests` | Limit oshdi | `Retry-After` bo‘yicha kutish |
| `500 / 502 / 503 / 504` | Server yoki gateway xatosi | Umumiy xato, keyinroq qayta urinish (faqat idempotent so‘rovlarda) |

::: warn 401 va 403 ni chalkashtirmang
401 — “siz kimsiz?” (login kerak). 403 — “siz kimligingizni bilamiz, lekin bunga ruxsatingiz yo‘q”. 403 da foydalanuvchini login sahifasiga yuborish — keng tarqalgan UX xatosi.
:::

### Eng muhim headerlar

| Header | Yo‘nalish | Vazifasi |
|---|---|---|
| `Content-Type` | ikkala | Tana formati: `application/json`, `multipart/form-data` |
| `Accept` | so‘rov | Mijoz qaysi formatni kutadi |
| `Authorization` | so‘rov | `Bearer <token>` — token asosidagi auth |
| `Cookie` / `Set-Cookie` | so‘rov / javob | Sessiya va boshqa cookie’lar |
| `Cache-Control` | ikkala | Keshlash qoidalari |
| `ETag` / `If-None-Match` | javob / so‘rov | Kesh validatsiyasi (304) |
| `Location` | javob | Yangi resurs manzili yoki yo‘naltirish |
| `Origin` | so‘rov | So‘rov qaysi saytdan — CORS va CSRF himoyasi uchun |
| `Retry-After` | javob | 429/503 dan keyin qancha kutish |
| `Content-Security-Policy` | javob | Qaysi skript va resurslar ruxsat etilgan (9-bob) |

### HTTP/1.1, HTTP/2, HTTP/3

| | HTTP/1.1 | HTTP/2 | HTTP/3 |
|---|---|---|---|
| Transport | TCP | TCP | QUIC (UDP ustida) |
| Bir ulanishda | bitta so‘rov navbatda | ko‘p so‘rov parallel (multiplexing) | ko‘p so‘rov, paket yo‘qolsa ham bir-birini to‘smaydi |
| Amaliy ta’siri | fayllarni birlashtirish foydali edi | ko‘p kichik fayl muammo emas | mobil va beqaror tarmoqda tezroq |

::: tip Amalda
HTTP versiyasini server/CDN hal qiladi. Frontendchi uchun xulosa: HTTP/2+ da kodni route bo‘yicha bo‘lish (code splitting) zararsiz, lekin juda ko‘p mayda chunk’lar ham waterfall hosil qiladi.
:::

## Keshlash: tezlikning eng arzon manbai

Eng tez so‘rov — umuman yuborilmagan so‘rov. HTTP keshi ikki mexanizmga tayanadi: **muddat** (`max-age` davomida tarmoqqa chiqmaydi) va **validatsiya** (muddat o‘tgach `ETag` bilan “o‘zgardimi?” deb so‘raydi, javob `304` bo‘lsa eski nusxa ishlatiladi).

::: fig Kesh muddati va validatsiyasi: 200 → keshdan → 304
<!--dg:veb_cache-->
:::

| Direktiva | Ma’nosi | Qachon |
|---|---|---|
| `max-age=N` | N soniya yangi hisoblanadi | Statik resurslar |
| `immutable` | Muddat ichida umuman tekshirmaslik | Hash’li fayllar: `app.3f9a.js` |
| `no-cache` | Saqlash mumkin, lekin har safar tekshirish | HTML sahifalar |
| `no-store` | Umuman saqlamaslik | Shaxsiy ma’lumot, bank, token javoblari |
| `private` | Faqat brauzer keshi, CDN emas | Foydalanuvchiga xos sahifalar |
| `public` | CDN ham saqlashi mumkin | Hammaga bir xil kontent |
| `s-maxage=N` | CDN uchun alohida muddat | SSR sahifalar CDN’da |
| `stale-while-revalidate=N` | Eskini darhol berib, fonda yangilash | Yangiliklar, katalog |

**Vite/Nuxt loyihasi uchun to‘g‘ri strategiya:** build fayl nomlariga kontent hash qo‘shadi (`entry.B7x2k.js`). Shuning uchun JS/CSS’ga `max-age=31536000, immutable`, HTML’ga esa `no-cache` beriladi. Yangi deploy’da HTML yangi hash’li fayllarga havola qiladi, eski fayllar keshda zararsiz qoladi.

::: sec Shaxsiy ma’lumot CDN keshida
Foydalanuvchiga xos sahifa (`/dashboard`) `public` yoki `s-maxage` bilan keshlansa, bitta foydalanuvchining sahifasi boshqasiga ko‘rsatilishi mumkin. Bu real hodisa: 2026-yilda Nuxt’da keshlangan payload’lar orqali foydalanuvchilararo ma’lumot oqishi aniqlangan (6- va 9-boblar). Qoida: autentifikatsiyali javoblar — `private` yoki `no-store`.
:::

## Brauzer xotiralari: qaysi ma’lumot qayerda

| Ombor | Hajm | Serverga yuboriladimi | JS o‘qiy oladimi | Qachon ishlatiladi |
|---|---|---|---|---|
| Cookie | ~4 KB | ✓ har so‘rovda | `HttpOnly` bo‘lmasa | Sessiya, auth (HttpOnly bilan) |
| `localStorage` | ~5–10 MB | ✗ | ✓ | Mavzu, til, qoralama — maxfiy bo‘lmagan sozlamalar |
| `sessionStorage` | ~5 MB, faqat shu tab | ✗ | ✓ | Vaqtinchalik forma holati |
| IndexedDB | katta (diskka bog‘liq) | ✗ | ✓ asinxron | Oflayn ma’lumot, katta keshlar |
| Cache API | katta | ✗ | ✓ | Service Worker, PWA |

### Cookie atributlari

| Atribut | Vazifasi | Tavsiya |
|---|---|---|
| `HttpOnly` | JS (`document.cookie`) o‘qiy olmaydi | Sessiya/token cookie’lari uchun **majburiy** — XSS’dan himoya |
| `Secure` | Faqat HTTPS orqali | Har doim |
| `SameSite=Lax` | Boshqa saytdan faqat top-level GET navigatsiyada yuboriladi | Ko‘pchilik holatda standart tanlov |
| `SameSite=Strict` | Boshqa saytdan umuman yuborilmaydi | Bank, admin panel |
| `SameSite=None` | Har doim yuboriladi (`Secure` bilan) | Faqat haqiqiy cross-site holatlar |
| `Max-Age` / `Expires` | Muddat | Sessiya uchun qisqa |
| `Path`, `Domain` | Qamrov | `Domain` ni keng bermang |
| `__Host-` prefiksi | `Secure`, `Path=/`, `Domain`siz bo‘lishga majbur qiladi | Sessiya cookie nomi: `__Host-session` |

::: sec Tokenni localStorage’da saqlash
`localStorage` dagi token sahifadagi istalgan JS — jumladan XSS orqali kiritilgan kod yoki buzilgan npm paket — tomonidan o‘g‘irlanadi. `HttpOnly` cookie’ni JS o‘qiy olmaydi. 9-bobda variantlar to‘liq taqqoslangan; capstone uchun tavsiya — `HttpOnly; Secure; SameSite=Lax` cookie va server tomonidagi sessiya (BFF).
:::

## Same-origin siyosati va CORS

**Origin** = protokol + domen + port. `https://app.uz` va `https://api.app.uz` — turli origin’lar. Brauzer bir origin’dagi JS’ga boshqa origin javobini o‘qishni **standart holatda taqiqlaydi** (same-origin policy). CORS — server bu taqiqni qaysi origin’lar uchun yumshatishini aytadigan mexanizm.

::: fig CORS preflight: brauzer avval ruxsat so‘raydi, keyin asl so‘rovni yuboradi
<!--dg:veb_cors-->
:::

Preflight (`OPTIONS`) qachon yuboriladi: metod `GET/HEAD/POST` dan boshqa bo‘lsa, `Content-Type: application/json` bo‘lsa yoki maxsus header (masalan `Authorization`) qo‘shilsa. Ya’ni oddiy JSON API so‘rovlarining deyarli hammasida.

| Javob headeri | Vazifasi |
|---|---|
| `Access-Control-Allow-Origin` | Ruxsat etilgan origin. Cookie bilan ishlaganda `*` bo‘lishi mumkin emas |
| `Access-Control-Allow-Credentials: true` | Cookie/auth bilan so‘rovlarga ruxsat |
| `Access-Control-Allow-Methods` | Ruxsat etilgan metodlar |
| `Access-Control-Allow-Headers` | Ruxsat etilgan so‘rov headerlari |
| `Access-Control-Max-Age` | Preflight natijasini necha soniya eslab qolish |

```ts [bad: CORS xatosini “mode” bilan yashirish]
// Javob o‘qib bo‘lmaydigan "opaque" bo‘ladi — muammo hal bo‘lmaydi
await fetch('https://api.app.uz/tasks', { mode: 'no-cors' })
```

```ts [good: dev’da proxy, prod’da bitta origin yoki to‘g‘ri CORS]
// nuxt.config.ts — brauzer faqat /api ga murojaat qiladi, CORS kerak emas
export default defineNuxtConfig({
  routeRules: { '/api/**': { proxy: 'http://localhost:3001/api/**' } },
})
```

::: sec CORS — himoya emas
CORS faqat **brauzerdagi JS** javobni o‘qishini cheklaydi. `curl`, Postman yoki server-to-server so‘rov CORS’ni umuman bilmaydi. Shuning uchun API’dagi autentifikatsiya va avtorizatsiya CORS’ga tayanmasligi kerak. `Access-Control-Allow-Origin` ga so‘rovdagi `Origin` ni tekshirmasdan qaytarish (reflect) va `Allow-Credentials: true` — xavfli konfiguratsiya.
:::

## Rendering: brauzer sahifani qanday chizadi

### Skriptlar va CSS yuklanishi

::: fig script, async, defer va module: HTML parse’ga ta’siri
<!--dg:veb_scripts-->
:::

| Resurs | Bloklaydi | Tavsiya |
|---|---|---|
| `<link rel="stylesheet">` | Renderni (chizishni) | Kritik CSS kichik bo‘lsin; keraksiz CSS’ni olib tashlang |
| `<script>` (atributsiz) | HTML parse’ni | `<head>` da ishlatmang |
| `<script defer>` | Hech narsani | Ilova kodi |
| `<script async>` | Bajarilganda qisqa muddat | Mustaqil skriptlar: analytics |
| `<script type="module">` | Hech narsani (defer kabi) | Zamonaviy build’lar shuni chiqaradi |
| `<link rel="preload">` | — | LCP rasmi, asosiy shrift |

### Reflow, repaint, composite

DOM yoki uslub o‘zgarganda brauzer kerakli bosqichdan boshlab qayta hisoblaydi:

- **Layout (reflow)** — o‘lcham va joylashuv o‘zgarsa: `width`, `height`, `top`, `font-size`, element qo‘shish. Eng qimmat.
- **Paint** — faqat ko‘rinish: `color`, `background`, `box-shadow`.
- **Composite** — faqat qatlamlar: `transform`, `opacity`. Eng arzon — animatsiyalar shular bilan qilinadi.

```js [bad: layout thrashing — har iteratsiyada o‘qish va yozish aralash]
for (const el of cards) {
  el.style.height = el.offsetHeight + 10 + 'px'   // o‘qish → layout → yozish → ...
}
```

```js [good: avval hammasini o‘qing, keyin yozing]
const heights = cards.map(el => el.offsetHeight)   // bitta layout
cards.forEach((el, i) => { el.style.height = heights[i] + 10 + 'px' })
```

## Core Web Vitals: foydalanuvchi tajribasining uch o‘lchovi

Google uchta metrikani standart qilgan; ular haqiqiy foydalanuvchilarning 75-persentili bo‘yicha baholanadi.

| Metrika | Nimani o‘lchaydi | Yaxshi | Yomon | Asosiy yaxshilash usuli |
|---|---|---|---|---|
| **LCP** — Largest Contentful Paint | Eng katta kontent qachon chiqdi | ≤ 2,5 s | > 4 s | SSR/SSG, LCP rasmini `preload`, rasm o‘lchamini optimallashtirish |
| **INP** — Interaction to Next Paint | Bosishdan keyingi javob tezligi | ≤ 200 ms | > 500 ms | Uzun JS vazifalarni bo‘lish, og‘ir hisobni Web Worker’ga |
| **CLS** — Cumulative Layout Shift | Sahifa “sakrashi” | ≤ 0,1 | > 0,25 | Rasm/reklama uchun joy ajratish (`width`/`height`), shriftlar uchun `font-display` |

::: tip Qanday o‘lchash
Lab o‘lchov: Chrome DevTools → Lighthouse va Performance paneli. Haqiqiy foydalanuvchi o‘lchovi: `web-vitals` kutubxonasi yoki hosting analitikasi. Lab natija yaxshi, real natija yomon bo‘lishi mumkin — sekin telefon va 3G tarmoqda sinang (Network throttling).
:::

## DevTools: eng ko‘p ishlatiladigan panellar

| Panel | Nimani ko‘rasiz | Tipik vazifa |
|---|---|---|
| **Network** | Har so‘rov: status, headerlar, vaqt, waterfall | CORS, 401, kesh (`disk cache`, `304`), sekin API |
| **Console** | Xatolar, `console.log`, Vue ogohlantirishlari | Hydration mismatch, unhandled rejection |
| **Elements** | DOM va hisoblangan CSS | Layout muammosi, qaysi CSS qoidasi ishlayapti |
| **Application** | Cookie, Storage, Service Worker | Cookie atributlari, localStorage tozalash |
| **Performance** | Main thread vaqt chizig‘i | Uzun vazifalar (INP), layout thrashing |
| **Lighthouse** | Performance, SEO, accessibility audit | Release oldidan tekshiruv |
| **Vue DevTools** | Komponent daraxti, Pinia, timeline | Reaktivlik muammolari (4-bob) |

::: tip Kichik, lekin foydali
Network panelida “Disable cache” — faqat DevTools ochiq turganda ishlaydi. “Preserve log” — sahifa yo‘naltirilganda ham so‘rovlar o‘chib ketmaydi (login oqimini debug qilishda zarur). So‘rovni o‘ng tugma → “Copy as fetch / cURL” bilan qayta yuborish mumkin.
:::

## Xavfsizlik asoslari: platforma darajasi

::: sec Har frontend loyihada platformadan boshlanadigan himoya
- **HTTPS va HSTS.** `Strict-Transport-Security: max-age=63072000; includeSubDomains` brauzerni doim HTTPS ishlatishga majbur qiladi.
- **Mixed content.** HTTPS sahifada `http://` skript yoki API chaqiruvi brauzer tomonidan bloklanadi.
- **Secure context.** `crypto.subtle`, Service Worker, clipboard kabi API’lar faqat HTTPS’da (va `localhost`’da) ishlaydi.
- **Cookie bayroqlari** (`HttpOnly`, `Secure`, `SameSite`) — XSS va CSRF’ga qarshi birinchi qatlam.
- **CORS himoya vositasi emas** — avtorizatsiya doim serverda.
- **Security headerlar** (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`) — 9-bobda to‘liq ro‘yxat va Nuxt konfiguratsiyasi.
:::

## Mashqlar

:::: ex oson | Status kodni tanlang
Quyidagi holatlarda API qaysi status kodni qaytarishi kerak? (a) Foydalanuvchi boshqa tashkilotning vazifasini o‘chirmoqchi. (b) Token muddati tugagan. (c) `title` maydoni bo‘sh yuborilgan. (d) Ikki foydalanuvchi bitta vazifani bir vaqtda tahrirladi, ikkinchisining versiyasi eskirgan. (e) Vazifa muvaffaqiyatli o‘chirildi.
::: ans
(a) `403` (yoki resurs mavjudligini yashirish uchun `404`). (b) `401` — frontend tokenni yangilashga urinadi. (c) `400` yoki `422` — API bo‘yicha bittasini izchil tanlang. (d) `409 Conflict`. (e) `204 No Content` — tana yo‘q, `response.json()` chaqirilmaydi.
:::
::::

:::: ex oson | Idempotentlik va retry
Tarmoq uzilib qoldi va javob kelmadi. Qaysi so‘rovlarni avtomatik qayta yuborish xavfsiz: `GET /tasks`, `POST /tasks`, `PUT /tasks/1`, `DELETE /tasks/1`, `PATCH /tasks/1`? Nega?
::: ans
`GET`, `PUT`, `DELETE` — idempotent, qayta yuborish natijani o‘zgartirmaydi. `POST` ikkinchi vazifani yaratib qo‘yishi mumkin; `PATCH` ham operatsiyaga qarab (masalan, “+1”) xavfli. `POST` ni xavfsiz qayta yuborish uchun server `Idempotency-Key` headerini qo‘llab-quvvatlashi kerak (2-tom).
:::
::::

:::: ex o‘rta | Kesh siyosatini yozing
Nuxt ilovangizda uch turdagi javob bor: (1) `/_nuxt/entry.B7x2k.js`, (2) `/` bosh sahifa HTML’i (hammaga bir xil), (3) `/api/me` (joriy foydalanuvchi). Har biri uchun `Cache-Control` qiymatini yozing va sababini tushuntiring.
::: ans
(1) `public, max-age=31536000, immutable` — nomida hash bor, kontent o‘zgarsa nom ham o‘zgaradi. (2) `public, max-age=0, s-maxage=60, stale-while-revalidate=600` yoki shunchaki `no-cache` — HTML har deploy’da yangi fayllarga havola qiladi, CDN qisqa muddat saqlashi mumkin. (3) `private, no-store` — shaxsiy ma’lumot, CDN’da ham, diskda ham saqlanmasligi kerak.
:::
::::

:::: ex o‘rta | CORS xatosini tahlil qiling
Konsolda: *“Access to fetch at 'https://api.app.uz/tasks' from origin 'https://app.uz' has been blocked by CORS policy: The value of the 'Access-Control-Allow-Origin' header in the response must not be the wildcard '*' when the request's credentials mode is 'include'.”* Muammo nimada va qayerda tuzatiladi?
::: ans
So‘rov `credentials: 'include'` bilan (cookie bilan) yuborilgan, server esa `Access-Control-Allow-Origin: *` qaytargan. Cookie bilan ishlaganda server aniq origin (`https://app.uz`) va `Access-Control-Allow-Credentials: true` qaytarishi shart. Tuzatish — **serverda**, frontendda emas. Muqobil: Nuxt orqali proxy qilib, so‘rovni bitta origin’dan yuborish.
:::
::::

:::: ex o‘rta | Preflight bo‘ladimi?
Qaysi so‘rovlardan oldin brauzer `OPTIONS` preflight yuboradi (cross-origin holatda)? (a) `GET /tasks` hech qanday maxsus headersiz. (b) `POST /tasks` `Content-Type: application/json` bilan. (c) `GET /tasks` `Authorization: Bearer ...` bilan. (d) `POST /upload` `multipart/form-data` bilan.
::: ans
(a) Yo‘q — oddiy (simple) so‘rov. (b) Ha — `application/json` “oddiy” content-type’lar ro‘yxatida yo‘q. (c) Ha — `Authorization` maxsus header. (d) Yo‘q — `multipart/form-data` oddiy content-type hisoblanadi (maxsus header qo‘shilmasa).
:::
::::

:::: ex o‘rta | Cookie’ni sozlang
Sessiya cookie’si uchun to‘liq `Set-Cookie` headerini yozing: nomi `__Host-session`, JS o‘qiy olmasin, faqat HTTPS, boshqa saytlardan POST so‘rovlarda yuborilmasin, 7 kun yashasin.
::: ans
`Set-Cookie: __Host-session=<qiymat>; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=604800`. `__Host-` prefiksi `Domain` atributisiz va `Path=/` bo‘lishini talab qiladi. `SameSite=Lax` cross-site POST’da cookie’ni yubormaydi, lekin oddiy havoladan o‘tganda (GET) yuboradi.
:::
::::

:::: ex oson | Skriptni qanday ulash kerak
Uchta skript bor: (1) ilovaning asosiy bundle’i, (2) Google Analytics, (3) sahifa boshida bajarilishi shart bo‘lgan kichik mavzu (theme) skripti — u “miltillash”ning oldini oladi. Har biriga `defer`, `async` yoki inline’ni tanlang.
::: ans
(1) `type="module"` yoki `defer` — tartib saqlanadi, parse bloklanmaydi. (2) `async` — mustaqil, tartib muhim emas. (3) `<head>` ichida kichik inline skript — u chizishdan oldin ishlashi kerak, shuning uchun bloklashi maqsadga muvofiq (juda kichik bo‘lsa zarari yo‘q).
:::
::::

:::: ex qiyin | Layout thrashing’ni toping
Quyidagi kodda nima sekin ishlaydi va qanday tuzatiladi?
```js
items.forEach(item => {
  const el = document.getElementById(item.id)
  el.style.width = container.clientWidth / 3 + 'px'
  el.classList.add('ready')
})
```
::: ans
Har iteratsiyada `container.clientWidth` o‘qiladi (layout hisoblashni talab qiladi), keyin `style.width` yoziladi (layout’ni yaroqsiz qiladi). Natijada N marta majburiy layout. Tuzatish: `const w = container.clientWidth / 3` ni sikldan oldin bir marta o‘qing. Yaxshiroq yechim — CSS’da `width: calc(100% / 3)` yoki grid: JS umuman kerak emas.
:::
::::

:::: ex o‘rta | LCP’ni yaxshilang
Vazifalar sahifasining LCP’si mobil qurilmada 4,8 s. Lighthouse ko‘rsatadi: LCP elementi — banner rasmi (1,2 MB PNG); sahifa SPA rejimida; shrift `font-display` siz yuklanadi. Uchta eng samarali chorani tartib bilan yozing.
::: ans
1) Rasmni optimallashtirish: AVIF/WebP, to‘g‘ri o‘lcham (`srcset`), `fetchpriority="high"` yoki `preload` — eng katta yutuq. 2) Sahifani SSR/SSG qilish (Nuxt) — HTML va LCP elementi JS kutmasdan keladi. 3) Shrift uchun `font-display: swap` va `preload` (yoki `@nuxt/fonts`). Shundan keyin qayta o‘lchang — taxmin emas, o‘lchov.
:::
::::

:::: ex o‘rta | 304 nimani anglatadi
Network panelida bitta so‘rov `304`, boshqasi `200 (from disk cache)` ko‘rsatilgan. Ularning farqi nimada va qaysi biri tezroq?
::: ans
`(from disk cache)` — so‘rov tarmoqqa umuman chiqmagan, `max-age` hali amal qilmoqda: eng tez. `304` — muddat tugagan, brauzer `If-None-Match`/`If-Modified-Since` bilan serverdan so‘ragan, server “o‘zgarmagan” deb tanasiz javob bergan: bitta tarmoq aylanishi bor, lekin ma’lumot qayta yuklanmaydi.
:::
::::

:::: ex qiyin | Xavfsiz konfiguratsiyani tanlang
Jamoadoshingiz shunday taklif qildi: “API’da CORS’ni yoqamiz: `Access-Control-Allow-Origin` ga so‘rovdagi `Origin` qiymatini qaytaramiz va `Allow-Credentials: true` qo‘yamiz — shunda hamma frontendlarimiz ishlaydi.” Bu nimaga olib keladi va to‘g‘ri yechim qanday?
::: ans
Har qanday sayt (shu jumladan zararli sayt) foydalanuvchi brauzeri orqali uning cookie’lari bilan API’ga so‘rov yuborib, **javobni o‘qiy oladi** — bu shaxsiy ma’lumotlar oqishiga olib keladi. To‘g‘ri yechim: ruxsat etilgan origin’lar ro‘yxati (allowlist) bilan tekshirish va faqat mos kelganda shu origin’ni qaytarish; yoki frontend va API’ni bitta origin ortida (Nginx/Nuxt proxy) joylashtirish.
:::
::::

::: q
1. URL kiritilgandan to birinchi piksel chizilguncha bo‘lgan bosqichlarni ketma-ket ayting.
2. `no-cache` va `no-store` farqi nima?
3. Nega CORS server xavfsizligini ta’minlamaydi?
4. Qaysi CSS xususiyatlarini animatsiya qilish arzon va nega?
5. INP yomon bo‘lsa, birinchi navbatda nimani tekshirasiz?
:::

::: src
- [MDN: An overview of HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview)
- [MDN: HTTP caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching)
- [MDN: Cross-Origin Resource Sharing (CORS)](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)
- [MDN: Using HTTP cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies)
- [web.dev: Web Vitals](https://web.dev/articles/vitals)
- [web.dev: Critical rendering path](https://web.dev/learn/performance)
- [Chrome DevTools documentation](https://developer.chrome.com/docs/devtools)
:::
