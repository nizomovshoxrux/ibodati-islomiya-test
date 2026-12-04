# ADR 0005 — Deploy: Docker Compose + GitHub Actions, statik versiya — GitHub Pages

- **Holat:** qabul qilingan
- **Sana:** 2026-12-02

## Kontekst

Hosting hali tanlanmagan. Tizim istalgan joyga ko‘chirilishi, GitHub orqali avtomatik yetkazilishi va kichik serverda (1 vCPU, 1 GB) arzon ishlashi kerak. GitHub Pages faqat statik fayllarni beradi — backend’ni u yerda ishlatib bo‘lmaydi.

## Qaror

- **Ikki image:** `api` (Node 26 alpine, ko‘p bosqichli, `npm ci --omit=dev --ignore-scripts`, root emas, healthcheck `/api/health/ready`) va `web` (Vite build → nginx: statik fayllar, CSP, kesh siyosati, `/api` proxy).
- **`compose.yaml`:** `db` (PostgreSQL 18, ichki tarmoq, volume) → `migrate` (bir martalik) → `api` → `web`; ixtiyoriy `tls` profili — **Caddy** (Let’s Encrypt avtomatik). Konteynerlar `read_only`, `cap_drop: ALL`, `no-new-privileges`.
- **CI** (`ci.yml`): kontent mosligi, API testlari (haqiqiy PostgreSQL servisi), uchta veb build, brauzer smoke testi; `main` da — image’lar GHCR’ga (`sha-<commit>`, `latest`).
- **CD** (`deploy.yml`): CI muvaffaqiyatli bo‘lgach SSH orqali serverda `docker compose pull && up -d` aynan shu commit teglari bilan; `DEPLOY_HOST` berilmaguncha o‘chiq. `production` environment’i qo‘lda tasdiqlash uchun.
- **Statik versiya** (`pages.yml`): backend’siz build GitHub Pages’ga — server kerak bo‘lmagan birinchi ommaviy manzil.
- Dependabot (`cooldown` 7 kun) npm, Actions va Docker image’lari uchun.

## Oqibatlar

- Platformaga bog‘liqlik yo‘q: xuddi shu image’lar VPS, Kubernetes yoki PaaS’da ishlaydi.
- TLS chekkada (Caddy); nginx va API ichki HTTP’da. API mijoz IP’sini `X-Forwarded-For` dan faqat Docker xususiy tarmog‘idagi proxy’lardan oladi (`TRUST_PROXY=uniquelocal`).
- Bitta serverli sxema — yuqori mavjudlik yo‘q; baza zaxirasi `pg_dump` bilan (README). O‘sish bo‘lsa: boshqariladigan PostgreSQL va bir nechta `api` replikasi (sessiya holati bazada, API stateless).

## Ko‘rib chiqilgan muqobillar

- **Faqat PaaS** (Render, Railway, Fly va h.k.) — qulay, lekin narx va cheklovlar tanlanmagan; image’lar bu yo‘lni ochiq qoldiradi.
- **Kubernetes** — bu hajm uchun ortiqcha.
