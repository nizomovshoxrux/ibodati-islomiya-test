# ADR 0001 — Monorepo va texnologiyalar

- **Holat:** qabul qilingan
- **Sana:** 2026-12-02

## Kontekst

Loyiha uch qismdan iborat: kitob manbasi (Markdown + diagramma generatorlari), interaktiv Vue ilova va uning backend’i. Ular bir-biriga bog‘liq: mashqlar ro‘yxati va XP qiymatlari kontentdan chiqadi, frontend progress shakli backend sinxroni bilan bir xil bo‘lishi kerak. Kitobning o‘zi (2-tom) NestJS 12, Express 5, Node 26 LTS, TypeScript 6 ni o‘rgatadi — ilova o‘rgatilayotgan narsaning namunasi bo‘lishi kerak.

## Qaror

- **Bitta repo** (`content/`, `app/`, `api/`, `e2e/`, `deploy/`), har paket o‘z `package.json` i bilan; workspace vositasisiz — paketlar bir-biridan kod import qilmaydi, faqat generatsiya qilingan JSON orqali bog‘lanadi (`content/export_app.py` → `app/public/*.json` va `api/src/progress/catalog.json`).
- **Backend:** NestJS 12 (ESM, Express 5 adapteri), TypeScript 6 (dekorator metadata’si uchun), Zod 4 + Standard Schema validatsiyasi, pino loglari, Vitest + SWC.
- **Baza:** PostgreSQL (ilova ma’lumoti relyatsion: foydalanuvchi, sessiya, progress yozuvlari; reyting — agregatsiya so‘rovlari).
- **Frontend:** mavjud Vue 3 + Vite ilova; backend rejimi `VITE_BACKEND=1` bilan yoqiladi, shuning uchun bitta kod bazasidan uch xil build chiqadi (to‘liq tizim, statik Pages, claude.ai artifact).
- Generatsiya qilingan JSON’lar **repoda saqlanadi**: Docker build’lar Python talab qilmaydi; CI manba bilan mosligini tekshiradi.

## Oqibatlar

- Kontent, frontend va backend bitta PR’da birga o‘zgaradi; CI ularning kelishuvini tekshiradi.
- Repo hajmiga ~4 MB JSON qo‘shiladi (`.gitattributes` da `linguist-generated`, diff’siz).
- Backend kitobdagi tavsiyalarni (ESM, Standard Schema, Fetch Metadata CSRF, RFC 9457) amalda ko‘rsatadi.

## Ko‘rib chiqilgan muqobillar

- **Nuxt server (Nitro) bitta ilova sifatida** — frontend Vite SPA sifatida yozilgan va artifact/Pages build’lari kerak; backend’ni alohida xizmat qilish kitob mavzusiga mos.
- **pnpm/npm workspaces** — umumiy kod yo‘q, shuning uchun foydasi kam; alohida lock-fayllar Docker kontekstlarini sodda qiladi.
