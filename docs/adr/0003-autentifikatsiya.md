# ADR 0003 — Autentifikatsiya: qisqa access JWT + aylanuvchi refresh cookie

- **Holat:** qabul qilingan
- **Sana:** 2026-12-02

## Kontekst

SPA va API bitta domenda (`/` va `/api`). Talablar: XSS bo‘lsa ham uzoq muddatli sir o‘g‘irlanmasin, CSRF’dan himoya, “barcha qurilmalardan chiqish”, parol almashtirilganda eski sessiyalar yopilsin, sessiya sahifa yangilanganda saqlansin.

## Qaror

- **Parollar:** Argon2id (`m=19456 KiB, t=2, p=1` — OWASP), NIST 800-63B: kamida 15 belgi, mashhur/oddiy parollar ro‘yxati, email’ning lokal qismi bo‘lmasin; kompozitsiya qoidalari yo‘q. Mavjud bo‘lmagan email uchun ham soxta xesh tekshiriladi (vaqt orqali oshkor qilmaslik).
- **Access token:** JWT HS256 (`jose`), 15 daqiqa, `iss`/`aud`, `sub` va `ver` (tokenVersion). Faqat **xotirada** saqlanadi (localStorage’da emas). Global guard har so‘rovda `ver` ni bazadagi bilan solishtiradi — `logout-all` va parol almashtirish darhol amal qiladi.
- **Refresh token:** 32 tasodifiy bayt; bazada faqat SHA-256 xeshi. Cookie `__Secure-qollanma_rt`, `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`. Har ishlatilganda **aylanadi** (bir oila ichida); ishlatilgan token qayta kelsa — butun oila bekor qilinadi (o‘g‘irlik belgisi). Parallel tab’lar uchun 15 soniyalik “grace” oynasi; brauzerda refresh `navigator.locks` bilan bitta tab’dan bajariladi.
- **CSRF:** Fetch Metadata (`app.enableCsrfProtection()`, NestJS 12.1) + `SameSite=Strict`; bitta domen bo‘lgani uchun CORS o‘chiq.
- **Rate limit:** global 300/daq; login 10/daq, ro‘yxatdan o‘tish va parol amallari 5/10 daq (IP — `trust proxy` orqali haqiqiy mijoz).
- **Hisobni o‘chirish** parol bilan tasdiqlanadi va barcha ma’lumotni (kaskad) o‘chiradi.

## Oqibatlar

- XSS bo‘lsa, hujumchi faqat sahifa ochiq turgan paytda 15 daqiqalik token bilan ishlay oladi; refresh token JS’ga ko‘rinmaydi.
- Cookie `Secure` — production HTTPS talab qiladi (lokal HTTP’da `COOKIE_SECURE=false`, production’da bu taqiqlangan).
- Har so‘rovda `users` jadvalidan `tokenVersion` o‘qiladi (PK bo‘yicha, arzon) — sof stateless JWT’dan voz kechildi, evaziga darhol bekor qilish.

## Keyingi qadamlar

- Email tasdiqlash va parolni tiklash (SMTP provayder kerak), passkey (WebAuthn) — 2-tom 8-bobda tasvirlangan.
