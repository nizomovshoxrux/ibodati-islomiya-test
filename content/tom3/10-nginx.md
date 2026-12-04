---
num: 10
title: Nginx va HTTPS: reverse proxy, statik fayllar, TLS va chekka himoya
short: Nginx
en: Reverse proxy, static hosting, TLS and edge security
zone: amber
zonename: DevOps
roadmap: 11- va 29-haftalar
time: 8–10 soat
versions: nginx 1.30 (stable) / 1.31 · Caddy 2.11 · Traefik 3.8
lead: Foydalanuvchi `https://taskflow.uz` ni ochadi. Brauzerga Vue ilovasining fayllari kerak, `/api` so‘rovlari NestJS’ga ketishi kerak, ulanish shifrlangan bo‘lishi, eski HTTP manzil HTTPS’ga yo‘naltirilishi, fayllar siqilgan va keshlangan bo‘lishi, login’ni brute-force’dan himoya qilish kerak. Bularning hammasini ilova kodida qilish mumkin, lekin odatda ularni ilova oldida turgan **reverse proxy** — ko‘pincha **nginx** yoki **Caddy** — bajaradi. Bob nginx konfiguratsiyasining tuzilishini, `location` tanlash qoidalarini, SPA va statik fayllarni, `proxy_pass` va header’larni, WebSocket/SSE’ni, TLS va sertifikatlarni avtomatlashtirishni, xavfsizlik header’lari va chekkadagi rate limit’ni beradi. Misol — shu qo‘llanmaning `deploy/nginx/default.conf` va `deploy/Caddyfile` fayllari. Mashqlarda nginx konfiguratsiyasini yozasiz — testlar so‘rov qaysi `location` ga tushishini va qaysi header’lar qo‘yilishini hisoblab tekshiradi.
---

## Reverse proxy nima uchun

::: fig So‘rov yo‘li: brauzer → nginx (TLS, statik, proxy) → API
<!--dg:reverse_proxy-->
:::

**Vazifasi.** Reverse proxy — mijoz va ilova orasidagi server: mijoz faqat uni ko‘radi, u esa so‘rovni ichkaridagi servisga uzatadi yoki o‘zi javob beradi.

| Vazifa | Nega proxy’da |
|---|---|
| **TLS** (HTTPS) | Sertifikat va shifrlash bir joyda; ilova oddiy HTTP’da ishlaydi |
| **Statik fayllar** | nginx fayllarni Node’dan o‘nlab marta samaraliroq beradi (sendfile, kesh) |
| **Bitta origin** | `/` — frontend, `/api` — backend: CORS kerak emas, cookie `SameSite=Strict` ishlaydi |
| **Siqish** | gzip/brotli, oldindan siqilgan `.gz` fayllar |
| **Himoya** | Rate limit, so‘rov hajmi chegarasi, yashirin fayllarni bloklash, xavfsizlik header’lari |
| **Sekin mijozlar** | Buferlash: sekin mobil internet API jarayonini band qilmaydi |
| **Load balancing** | Bir nechta API nusxasi orasida taqsimlash, sog‘lom bo‘lmaganini chetlash |

## Konfiguratsiya tuzilishi

nginx konfiguratsiyasi — **direktivalar** (`nom argumentlar;`) va **bloklar** (`nom { … }`). Asosiy kontekstlar: `http` (umumiy HTTP sozlamalari) → `server` (bitta sayt: port + domen) → `location` (URI bo‘yicha qoidalar); `upstream` — backend serverlar guruhi. Rasmiy Docker image’ida `/etc/nginx/conf.d/*.conf` fayllari `http` bloki ichiga qo‘shiladi — shuning uchun ularda to‘g‘ridan-to‘g‘ri `server`, `upstream`, `map` yoziladi.

**Meros:** ko‘p direktivalar tashqi blokdan ichkiga meros o‘tadi (`root`, `gzip`, `proxy_read_timeout`). Lekin **massiv direktivalar** (`add_header`, `proxy_set_header`) faqat **ichki blokda bittasi ham bo‘lmasa** meros oladi — eng mashhur nginx tuzog‘i (pastda).

```bash
nginx -t                  # konfiguratsiyani tekshirish (deploy’dan oldin har doim)
nginx -s reload           # uzilishsiz qayta yuklash
docker compose exec web nginx -t && docker compose exec web nginx -s reload
```

## `server` va `location`

::: api server { listen; server_name; … } ¦ nginx
Bitta virtual host. So‘rovga server **port** (`listen`) va **`Host` header** (`server_name`) bo‘yicha tanlanadi; mos kelmasa — o‘sha portdagi `default_server` (yoki birinchisi).

```nginx
server {
    listen 80 default_server;
    server_name _;                      # “hech qaysi” — noma’lum domenlar shu yerga
    return 444;                         # javobsiz uzish: IP orqali skanerlarga sayt ko‘rsatilmaydi
}
server {
    listen 80;
    server_name taskflow.uz www.taskflow.uz;
    …
}
```
:::

::: fig location tanlash tartibi
<!--dg:nginx_location-->
:::

::: api location [= | ^~ | ~ | ~*] naqsh { … } ¦ nginx
URI bo‘yicha qoidalar bloki. **Tanlash tartibi:** 1) `=` aniq moslik bo‘lsa — darhol shu; 2) prefiks location’lardan **eng uzun** mosi eslab qolinadi; 3) u `^~` bilan bo‘lsa — shu, regex’lar tekshirilmaydi; 4) aks holda regex’lar (`~` — katta-kichik harf farqli, `~*` — farqsiz) **fayldagi tartibda**, birinchi mosi g‘olib; 5) hech biri mos kelmasa — 2-qadamdagi prefiks. Fayldagi tartib faqat regex’lar uchun ahamiyatli.

```nginx
location = /healthz           { return 200 "ok\n"; }               # faqat aynan /healthz
location /api/                { proxy_pass http://api; }            # /api/… (eng uzun prefiks)
location ^~ /assets/          { expires max; }                      # regex’lar tekshirilmaydi
location ~* \.(png|jpe?g|svg)$ { expires 30d; }
location /                    { try_files $uri $uri/ /index.html; }  # qolgan hammasi
```

**Tipik xato:** `location /api` (slash’siz) `/apiary` ni ham ushlaydi; regex `location` lar `^~` siz prefiksni “o‘g‘irlaydi” (`/assets/logo.png` → rasm qoidasi); `if` ni location ichida murakkab mantiq uchun ishlatish (“if is evil”) — `map` va alohida `location` lar yaxshiroq.
:::

## Statik fayllar va SPA

```nginx
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;

    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml application/wasm;
    gzip_static on;                                   # build’da tayyorlangan .gz bo‘lsa — shuni beradi

    # Vite: nomida hash bor — fayl hech qachon o‘zgarmaydi
    location /assets/ {
        try_files $uri =404;
        add_header Cache-Control "public, max-age=31536000, immutable" always;
    }

    # SPA marshrutlari (/projects/42) — fayl yo‘q, index.html beriladi, router o‘zi ochadi
    location / {
        try_files $uri $uri/ /index.html;
        add_header Cache-Control "no-cache" always;   # index.html har safar tekshiriladi (ETag)
    }

    location ~ /\. { deny all; }                       # .env, .git — hech qachon
}
```

- **`try_files $uri $uri/ /index.html`** — SPA uchun shart: aks holda `/projects/42` sahifasini yangilaganda `404`.
- **Kesh strategiyasi:** hash’li fayllar — bir yil `immutable`; `index.html` — `no-cache` (har safar ETag bilan tekshiriladi), aks holda deploy’dan keyin foydalanuvchilar eski `index.html` orqali mavjud bo‘lmagan JS fayllarni so‘raydi.
- **`root` va `alias`:** `root /srv/www;` + `location /img/` → `/srv/www/img/…`; `alias /srv/images/;` — location qismini almashtiradi. `alias` ni regex/`try_files` bilan aralashtirish — xatolar manbai (nginx 1.31.9 da shu kombinatsiyadagi zaiflik tuzatilgan).

## Reverse proxy: `proxy_pass`

::: api proxy_pass URL ¦ nginx
So‘rovni backend’ga uzatadi. **Slash qoidasi:** `proxy_pass` da URL’ning **yo‘l qismi bo‘lmasa** (`http://api`) — URI o‘zgarmay ketadi (`/api/tasks` → `/api/tasks`); **yo‘l bo‘lsa** (`http://api/` yoki `http://api/v1/`) — location prefiksi shu yo‘l bilan almashtiriladi (`/api/tasks` → `/tasks`).

```nginx
upstream taskflow_api {
    server api:3000;                    # Docker servis nomi
    server api-2:3000 backup;
    # nginx 1.29.7+ (1.30 stable): keepalive va HTTP/1.1 standart
}

location /api/ {
    proxy_pass http://taskflow_api;     # /api/tasks → /api/tasks (NestJS global prefiksi 'api')
    proxy_set_header Host              $host;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Request-Id      $request_id;          # loglarda so‘rovni kuzatish (12-bob)
    proxy_connect_timeout 5s;
    proxy_read_timeout    30s;
    client_max_body_size  1m;                                # standart ham 1m; yuklash uchun location’da kattaroq
}
```

**`X-Forwarded-*` va ishonch:** NestJS/Express’da `trust proxy` ni **faqat proxy manzillariga** qo‘ying (2-tom) — aks holda har kim `X-Forwarded-For: 1.2.3.4` yuborib, IP bo‘yicha rate limit’ni aylanib o‘tadi. **Eski konfiguratsiyalarda** `proxy_http_version 1.1; proxy_set_header Connection "";` (upstream keepalive uchun) uchraydi — nginx 1.29.7 dan buni standart qiladi.

**Tipik xato:** konteyner ichida `proxy_pass http://localhost:3000` — `localhost` nginx konteynerining o‘zi; `proxy_pass http://api/;` bilan `/api` prefiksi kutilmaganda kesiladi; katta yuklashlarda `413 Request Entity Too Large` — `client_max_body_size`.
:::

### WebSocket va SSE

```nginx
map $http_upgrade $connection_upgrade {         # http darajasida
    default upgrade;
    ''      close;
}

location /ws/ {
    proxy_pass http://taskflow_api;
    proxy_http_version 1.1;
    proxy_set_header Upgrade    $http_upgrade;
    proxy_set_header Connection $connection_upgrade;
    proxy_read_timeout 1h;                       # jim ulanish 60 s da uzilmasin
}

location /api/events {                           # Server-Sent Events
    proxy_pass http://taskflow_api;
    proxy_buffering off;                         # hodisalar darhol yetib borsin
    proxy_read_timeout 1h;
}
```

Bir nechta API nusxasida WebSocket xabarlari Redis Pub/Sub orqali tarqatiladi (7-bob); nginx’da sessiya yopishqoqligi (`ip_hash` yoki 1.29.6+ dagi `sticky`) faqat kerak bo‘lsa.

## HTTPS va sertifikatlar

**TLS** — trafikni shifrlaydi va server haqiqiyligini sertifikat orqali isbotlaydi. Sertifikat bepul — **Let’s Encrypt** (ACME protokoli), lekin qisqa muddatli: yangilash **albatta avtomatik** bo‘lishi kerak (CA/Browser Forum qarori bilan barcha ommaviy sertifikatlarning maksimal muddati bosqichma-bosqich kamayib, 2029-yilda 47 kunga tushadi; Let’s Encrypt 2028-yilgacha 90 kundan 45 kunga o‘tadi).

```nginx
server {                                            # 80: faqat ACME va yo‘naltirish
    listen 80;
    server_name taskflow.uz;
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { return 301 https://$host$request_uri; }
}

server {
    listen 443 ssl;
    listen 443 quic reuseport;                      # HTTP/3 (ixtiyoriy)
    http2 on;
    server_name taskflow.uz;

    ssl_certificate     /etc/letsencrypt/live/taskflow.uz/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/taskflow.uz/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;                  # TLS 1.0/1.1 — o‘chirilgan
    ssl_session_cache shared:SSL:10m;

    add_header Strict-Transport-Security "max-age=31536000" always;
    add_header Alt-Svc 'h3=":443"; ma=86400' always;
    …
}
```

Sertifikat olish yo‘llari:

| Yo‘l | Qanday | Qachon |
|---|---|---|
| **Caddy** | Hech narsa qilmaysiz — domen yozilsa, sertifikat avtomatik olinadi va yangilanadi | Kichik/o‘rta loyiha, oddiylik muhim (shu qo‘llanmaning `tls` profili) |
| **nginx ACME moduli** (`ngx_http_acme_module`, 2025) | `acme_issuer` + `acme_certificate` — nginx o‘zi oladi va yangilaydi | nginx’da qolish kerak, certbot’siz |
| **certbot** (webroot) | Alohida konteyner/cron, keyin `nginx -s reload` | An’anaviy usul |
| **Bulut LB / CDN** (Cloudflare, ALB) | TLS chekkada, ichkarida HTTP yoki ichki sertifikat | Bulut infratuzilmasi |

```caddyfile
# deploy/Caddyfile (qo‘llanma repozitoriysidan): shu 3 qator — HTTPS, sertifikat va uni yangilash
{$DOMAIN} {
    reverse_proxy web:80
}
```

**HSTS** (`Strict-Transport-Security`) — brauzer domenga faqat HTTPS orqali kiradi. `includeSubDomains` va `preload` ni barcha subdomenlar HTTPS’ga tayyor bo‘lgandagina qo‘shing — orqaga qaytarish qiyin. **OCSP stapling:** Let’s Encrypt 2025-avgustda OCSP’ni to‘xtatdi — uning sertifikatlari uchun `ssl_stapling` endi kerak emas.

## Xavfsizlik header’lari va `add_header` tuzog‘i

```nginx
# snippets/security-headers.conf
add_header Content-Security-Policy "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
add_header Strict-Transport-Security "max-age=31536000" always;
```

**Tuzoq:** `server` darajasida 5 ta xavfsizlik header’i bor, `location /assets/` da esa `add_header Cache-Control …` — natijada `/assets/` javoblarida **faqat** `Cache-Control` qoladi: ichki blokda bitta `add_header` bo‘lsa, tashqisidagilar meros olinmaydi. Yechimlar:

1. Header’larni snippet’ga chiqarib, `add_header` ishlatadigan **har** location’ga `include` qilish (qo‘llanma repozitoriysidagi usul — eski nginx’larda ham ishlaydi).
2. **nginx 1.29.3+** (1.30 stable): `add_header_inherit merge;` — ichki darajadagi header’lar tashqisidagilarga **qo‘shiladi**. `http` yoki `server` darajasida bir marta yozish yetarli.

`always` — header xato javoblarida (`404`, `500`) ham qo‘yilsin; usiz faqat `200/201/204/206/30x` da.

## Chekkadagi himoya

```nginx
# http darajasida: IP bo‘yicha xotira zonasi
limit_req_zone $binary_remote_addr zone=login:10m rate=5r/m;

location = /api/auth/login {
    limit_req zone=login burst=3 nodelay;    # 3 tagacha portlash, keyin 429
    limit_req_status 429;
    proxy_pass http://taskflow_api;
}
```

- **Rate limit chekkada** — og‘ir hujumni ilovagacha yetkazmaydi; ilovadagi limit (7-bob, Redis) esa foydalanuvchi/tenant bo‘yicha aniqroq. Ikkalasi bir-birini to‘ldiradi.
- `server_tokens off;` — versiyani yashirish; `client_max_body_size` — har location uchun kerakligicha; `location ~ /\. { deny all; }`.
- **Loglar:** `log_format` ga `$request_id` va `$request_time`; JSON log uchun `escape=json` (12-bob).

::: rare
- **`proxy_cache`** — javoblarni nginx’da keshlash (mikro-kesh: 1–5 soniya ham yuklamani keskin kamaytiradi), `proxy_cache_use_stale` — backend ishlamaganda eski javob.
- **`auth_request`** — har so‘rovni avval auth servisiga tekshirtirish.
- **`split_clients`** — A/B test uchun trafikni bo‘lish; **`mirror`** — trafik nusxasini yangi versiyaga yuborish.
- **`stream` moduli** — TCP/UDP proxy (PostgreSQL, Redis oldida).
- **njs** — nginx ichida JavaScript.
- **Predicate location’lar** (1.31.5) — `location $o‘zgaruvchi { … }`: o‘zgaruvchi bo‘sh/`0` bo‘lmasa mos keladi; **`ngx_http_json_module`** va control API ham 1.31 da.
- **HTTP/3 (QUIC)** — `listen 443 quic`, mobil tarmoqlarda tezroq ulanish.
:::

## Muqobillar

| Vosita | Qachon |
|---|---|
| **Caddy** | Avtomatik HTTPS, sodda konfiguratsiya; kichik va o‘rta loyihalar |
| **Traefik** | Docker/Kubernetes label’laridan avtomatik marshrutlash, avtomatik sertifikatlar |
| **HAProxy** | Yuqori yuklamali L4/L7 balanslash, nozik sog‘liq tekshiruvlari |
| **Envoy** | Service mesh, gRPC, dinamik konfiguratsiya |
| **Angie, FreeNGINX** | nginx fork’lari (mos konfiguratsiya, qo‘shimcha imkoniyatlar) |
| **Cloudflare / CDN** | Global kesh, DDoS himoyasi, TLS chekkada |
| **Bulut LB** (AWS ALB, GCP LB) | Boshqariladigan, avtomasshtab |

## Tipik xatolar

1. **SPA’da `try_files … /index.html` yo‘q** — sahifani yangilaganda `404`.
2. **`index.html` uzoq keshlangan** — deploy’dan keyin oq ekran.
3. **`proxy_pass` slash’i** — `/api` prefiksi kutilmaganda kesiladi yoki qolib ketadi.
4. **`location /api`** (slash’siz) — `/apiary` ham API’ga ketadi.
5. **`add_header` merosi** — ichki blokda xavfsizlik header’lari yo‘qoladi.
6. **Konteynerda `localhost`** — backend servis nomi kerak.
7. **WebSocket’da `Upgrade`/`Connection` yo‘q** yoki `proxy_read_timeout` 60 s.
8. **`X-Forwarded-For` ga ko‘r-ko‘rona ishonish** — IP’ni soxtalashtirish.
9. **Konfiguratsiyani `nginx -t` siz yuklash** — xatoda sayt to‘xtaydi.
10. **Sertifikat qo‘lda yangilanadi** — bir kuni muddati o‘tib qoladi.

## Xavfsizlik

- **Faqat 80 va 443 ochiq**; API, baza, Redis — ichki tarmoqda (9-bob).
- **TLS 1.2+**, zamonaviy shifrlar (Mozilla SSL Configuration Generator “intermediate” profili), HSTS.
- **Xavfsizlik header’lari** har javobda (`always`, merosni tekshiring): CSP, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors`.
- **Yashirin va vaqtinchalik fayllar** (`.env`, `.git`, `*.bak`) — `deny`.
- **Chekkada rate limit** (login, parol tiklash, ro‘yxatdan o‘tish) va so‘rov hajmi chegarasi.
- **nginx’ni yangilab turing:** 2026-noyabrda 1.30.8/1.31.9 da HTTP/2, HTTP/3, `try_files` + `alias` bo‘yicha bir qator CVE yopildi — image tag’ini (`nginx:stable-alpine`) muntazam yangilang.
- **Default server** noma’lum `Host` larga sayt ko‘rsatmaydi (`return 444`).

::: new nginx, Caddy va TLS 2025–2026
- **nginx 1.30** (stable, 2026-aprel; hozir 1.30.8): backend’larga **HTTP/2** (`proxy_http_version 2`), upstream **keepalive va HTTP/1.1 standart** (1.29.7), `add_header_inherit` (1.29.3), Encrypted ClientHello (`ssl_ech_file`), ochiq versiyada **sticky** sessiyalar, `early_hints` (103), `max_headers`, OpenSSL 4.0 mosligi.
- **nginx 1.31** (mainline): `ngx_http_tunnel_module`, upstream’da `least_time`, **control API**, **predicate location’lar**, `ngx_http_json_module`, HTTP/2 da RFC 9218 ustuvorligi, MMDB formatidagi GeoIP; noyabrdagi 1.31.9–1.31.10 — xavfsizlik yangilanishlari.
- **nginx ACME moduli** (2025-avgust, `nginx-acme` 0.4): sertifikatlarni nginx o‘zi oladi va yangilaydi.
- **TLS sertifikatlar:** CA/Browser Forum — maksimal muddat 2026-martdan 200 kun, 2027-martdan 100 kun, 2029-martdan 47 kun. Let’s Encrypt: OCSP 2025-avgustda to‘xtatildi (o‘rniga CRL); 45 kunlik sertifikatlar 2026-maydan `tlsserver` profilida ixtiyoriy, standart profil 2027-fevralda 64 kunga, 2028-fevralda 45 kunga o‘tadi; 6 kunlik `shortlived` profil ham bor — yangilashni ACME Renewal Information (ARI) bilan avtomatlashtiring.
- **Caddy 2.11**, **Traefik 3.8** (2026).
:::

## Mashqlar

Mashqlarda **nginx konfiguratsiyasini** yozasiz (Docker image’idagi `conf.d/default.conf` kabi: `upstream`, `map`, `limit_req_zone` va `server` bloklari). Sandbox uni tahlil qiladi, testlar esa nginx qoidalari bilan hisoblaydi: `nginxMatch(nginx, '/api/tasks')` — qaysi `location`; `nginxEffective(nginx, uri, { port })` — o‘sha so‘rov uchun amal qiladigan `add_header`, `proxy_set_header`, `proxy_pass` va boshqalar (meros qoidalari, `add_header_inherit` bilan). Sintaksis xatosi (`;` yoki `}` yo‘q) qator raqami bilan ko‘rsatiladi.

:::: ex oson | SPA’ni berish
Vue ilovasi uchun `server`: `listen 80`, `root /usr/share/nginx/html`, `gzip on`; `/assets/` — `try_files $uri =404` va `Cache-Control "public, max-age=31536000, immutable"`; qolgan hammasi (`/`) — `try_files $uri $uri/ /index.html` va `Cache-Control "no-cache"`. Ikkala header ham `always` bilan.
::: ans
```nginx
server {
    listen 80;
    root /usr/share/nginx/html;
    index index.html;
    gzip on;

    location /assets/ {
        try_files $uri =404;
        add_header Cache-Control "public, max-age=31536000, immutable" always;
    }

    location / {
        try_files $uri $uri/ /index.html;
        add_header Cache-Control "no-cache" always;
    }
}
```
:::
::::

:::: ex o‘rta | /api’ni proxy qilish
Starter’dagi `location /api { proxy_pass http://localhost:3000/; }` uchta xatoga ega. Tuzating: `upstream taskflow_api { server api:3000; }`; `location /api/` → `proxy_pass http://taskflow_api;` (URI o‘zgarmasin), header’lar: `Host $host`, `X-Forwarded-For $proxy_add_x_forwarded_for`, `X-Forwarded-Proto $scheme`, `X-Request-Id $request_id`; `proxy_read_timeout 30s`. SPA qismi saqlansin.
::: ans
```nginx
upstream taskflow_api {
    server api:3000;
}

server {
    listen 80;
    root /usr/share/nginx/html;

    location /api/ {
        proxy_pass http://taskflow_api;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Request-Id $request_id;
        proxy_read_timeout 30s;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```
Uch xato: `localhost` — nginx konteynerining o‘zi; `…:3000/` dagi slash `/api` prefiksini kesadi (`/api/tasks` → `/tasks`); `location /api` `/apiary` ni ham ushlaydi.
:::
::::

:::: ex o‘rta | Yo‘qolgan xavfsizlik header’lari
Starter’da `server` darajasida 3 ta xavfsizlik header’i bor, lekin `/assets/` va `/` location’larida `Cache-Control` qo‘shilgani uchun ular u yerda **yo‘qoladi**. Hamma javoblarda (`/`, `/assets/…`, `/api/…`) uchala xavfsizlik header’i va location’ning `Cache-Control`’i bo‘lsin. Eng qisqa yo‘l — nginx 1.29.3+ direktivasi.
::: ans
```nginx
server {
    listen 80;
    root /usr/share/nginx/html;

    add_header_inherit merge;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Content-Security-Policy "default-src 'self'; frame-ancestors 'none'" always;

    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable" always;
    }

    location / {
        try_files $uri $uri/ /index.html;
        add_header Cache-Control "no-cache" always;
    }

    location /api/ {
        proxy_pass http://api:3000;
    }
}
```
Eski nginx’da — header’larni `snippets/security-headers.conf` ga chiqarib, har location’da `include` qilish.
:::
::::

:::: ex o‘rta | HTTPS
Ikki `server`: 80-port — `/.well-known/acme-challenge/` fayllari `root /var/www/certbot` dan, qolgan hammasi `301` bilan `https://$host$request_uri` ga; 443 — `listen 443 ssl`, `http2 on`, `server_name taskflow.uz`, sertifikat va kalit (`/etc/letsencrypt/live/taskflow.uz/…`), `ssl_protocols TLSv1.2 TLSv1.3`, HSTS kamida bir yil, `location /` da SPA.
::: ans
```nginx
server {
    listen 80;
    server_name taskflow.uz;

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }
    location / {
        return 301 https://$host$request_uri;
    }
}

server {
    listen 443 ssl;
    http2 on;
    server_name taskflow.uz;

    ssl_certificate     /etc/letsencrypt/live/taskflow.uz/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/taskflow.uz/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;

    add_header Strict-Transport-Security "max-age=31536000" always;

    root /usr/share/nginx/html;
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```
:::
::::

:::: ex qiyin | Login limiti, yuklash va WebSocket
Bitta konfiguratsiyada: `limit_req_zone $binary_remote_addr zone=login:10m rate=5r/m`; `location = /api/auth/login` — `limit_req zone=login burst=3 nodelay`, `limit_req_status 429`, proxy; `location /api/uploads/` — `client_max_body_size 10m`, proxy; `location /ws/` — WebSocket: `map $http_upgrade $connection_upgrade`, `proxy_http_version 1.1`, `Upgrade` va `Connection` header’lari, `proxy_read_timeout 1h`; qolgan `/api/` — oddiy proxy. Barcha proxy’lar `upstream taskflow_api` ga.
::: ans
```nginx
upstream taskflow_api {
    server api:3000;
}

map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

limit_req_zone $binary_remote_addr zone=login:10m rate=5r/m;

server {
    listen 80;

    location = /api/auth/login {
        limit_req zone=login burst=3 nodelay;
        limit_req_status 429;
        proxy_pass http://taskflow_api;
    }

    location /api/uploads/ {
        client_max_body_size 10m;
        proxy_pass http://taskflow_api;
    }

    location /api/ {
        proxy_pass http://taskflow_api;
    }

    location /ws/ {
        proxy_pass http://taskflow_api;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_read_timeout 1h;
    }
}
```
:::
::::

:::: ex o‘rta | 502, 504, 413 va oq ekran
Production’dagi to‘rt holat: 1) deploy’dan keyin bir necha soniya `502 Bad Gateway`; 2) eksport endpoint’i ~60 soniyadan keyin `504 Gateway Timeout`; 3) 3 MB rasm yuklashda `413`; 4) deploy’dan keyin ba’zi foydalanuvchilarda oq ekran, konsolda `Failed to fetch dynamically imported module /assets/ProjectView-8c1f.js`. Har biriga sabab va tuzatish.
::: ans
1) API konteyneri qayta ishga tushayotganda upstream’da tirik server yo‘q. Tuzatish: rolling deploy (yangi nusxa sog‘lom bo‘lgach eskisi o‘chiriladi — 11-bob), Compose’da healthcheck + `depends_on`, nginx’da `proxy_next_upstream` va bir nechta upstream server. 2) `proxy_read_timeout` standart 60 s; lekin yechim — uzoq ishni navbatga o‘tkazish (8-bob: `202` + progress), timeout’ni oshirish emas. 3) `client_max_body_size` standart 1 MB — yuklash location’ida `10m`, ilovada ham chegara. 4) `index.html` keshlangan (yoki eski tab ochiq) va yangi deploy eski hash’li fayllarni o‘chirgan: `index.html` — `no-cache`; eski `assets` fayllarini bir necha deploy saqlash (yoki CDN’da); frontend’da dinamik import xatosida sahifani bir marta qayta yuklash.
:::
::::

::: q
1. Reverse proxy qanday vazifalarni bajaradi va nega ular ilova kodida emas?
2. `location` tanlash tartibi: `=`, `^~`, regex va eng uzun prefiks.
3. SPA uchun `try_files` va to‘g‘ri kesh strategiyasi.
4. `proxy_pass` dagi slash qoidasi.
5. `X-Forwarded-For` va `trust proxy`: nega ehtiyotkorlik kerak?
6. WebSocket va SSE uchun qanday sozlamalar kerak?
7. Sertifikatlar qanday avtomatlashtiriladi va nega bu majburiy?
8. `add_header` meros tuzog‘i va uning ikki yechimi.
9. Chekkadagi va ilovadagi rate limit farqi.
:::

::: src
- [nginx: Beginner’s Guide](https://nginx.org/en/docs/beginners_guide.html)
- [nginx: location](https://nginx.org/en/docs/http/ngx_http_core_module.html#location)
- [nginx: proxy module](https://nginx.org/en/docs/http/ngx_http_proxy_module.html)
- [nginx: add_header_inherit](https://nginx.org/en/docs/http/ngx_http_headers_module.html#add_header_inherit)
- [nginx CHANGES](https://nginx.org/en/CHANGES)
- [nginx-acme module](https://github.com/nginx/nginx-acme)
- [Mozilla SSL Configuration Generator](https://ssl-config.mozilla.org/)
- [Let’s Encrypt: From 90 to 45 days](https://letsencrypt.org/2025/12/02/from-90-to-45)
- [Caddy: Automatic HTTPS](https://caddyserver.com/docs/automatic-https)
:::
