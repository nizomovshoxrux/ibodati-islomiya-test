# ADR 0004 — Offline-first progress sinxroni va reyting

- **Holat:** qabul qilingan
- **Sana:** 2026-12-02

## Kontekst

Ilova hisobsiz ham to‘liq ishlaydi: progress (`P`: mashqlar, o‘qilgan boblar, kunlik XP, ishga tushirishlar soni, yutuqlar) brauzerda saqlanadi. Hisob ochilganda mehmon progressi yo‘qolmasligi, bir nechta qurilma bir vaqtda ishlatilishi va tarmoq uzilishlari ziddiyat keltirmasligi kerak. Mashqlar foydalanuvchi brauzerida bajariladi — server natijani mustaqil tekshira olmaydi.

## Qaror

- Sinxron birligi — **butun snapshot** (`POST /progress/sync`), shakli frontend’dagi `P` bilan bir xil. Server:
  1. **tozalaydi** — katalogda (`catalog.json`, kontentdan generatsiya qilinadi) yo‘q mashq/bob tashlanadi, XP mashq darajasi maksimumi (10/20/30) bilan chegaralanadi, vaqt belgilari va kunlar oqilona oraliqda;
  2. serverdagi holat bilan **birlashtiradi** — mashq: `done` > boshqasi, keyin katta XP, “javob ko‘rilgan” belgisi saqlanadi; o‘qilgan bob va yutuq — eng erta vaqt; kunlik XP va ishga tushirishlar — kattasi. Birlashtirish kommutativ va idempotent — takroriy yoki tartibsiz so‘rovlar xavfsiz;
  3. tranzaksiyada, foydalanuvchi qatori `FOR UPDATE` bilan qulflangan holda faqat o‘zgargan qatorlarni yozadi va birlashgan holatni qaytaradi.
- Frontend o‘zgarishdan 2,5 s keyin (debounce), tab’ga qaytganda va tarmoq tiklanganda sinxronlaydi; xatoda 20 s dan keyin qayta urinadi; javobni lokal holatga qo‘llaydi.
- Boshqa foydalanuvchi kirganda lokal progress aralashmasligi uchun `fq-owner` belgisi; chiqishda lokal progress va qoralamalar tozalanadi.
- Kod qoralamalari alohida (`/drafts/:key`, 64 KB, 1000 ta) — o‘zgarishdan 1,5 s keyin saqlanadi, mashq ochilganda serverdagisi olinadi.
- **Reyting:** hafta — so‘nggi 7 kunlik XP (`activity_days`), umumiy — mashq XP + o‘qilgan bob uchun 15 XP.

## Oqibatlar

- Konflikt yechimi oddiy va tushunarli; progress hech qachon kamaymaydi (ataylab tozalash — `DELETE /progress`).
- **Reyting halollikka asoslangan:** API’ni qo‘lda chaqirgan foydalanuvchi katalogdagi maksimal XP’ni olishi mumkin. Chegaralar (katalog, maksimal XP, kunlik limit, rate limit) zararni cheklaydi, lekin yo‘q qilmaydi. O‘quv ilovasi uchun qabul qilinadi; sovrinli musobaqa bo‘lsa, yechimlarni serverda izolyatsiyalangan runner’da tekshirish kerak bo‘ladi.

## Ko‘rib chiqilgan muqobillar

- **Hodisalar jurnali (event log)** — aniqroq audit, lekin murakkabroq va mehmon progressini ko‘chirish qiyin.
- **CRDT kutubxonasi** — bu ma’lumotlar uchun ortiqcha: barcha maydonlar “max/min” bilan birlashadi.
