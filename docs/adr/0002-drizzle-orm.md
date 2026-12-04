# ADR 0002 — Drizzle ORM va SQL migratsiyalar

- **Holat:** qabul qilingan
- **Sana:** 2026-12-02

## Kontekst

Kerak: PostgreSQL uchun tipli so‘rovlar, versiyalangan migratsiyalar, tranzaksiyalar va qator qulflari (`SELECT … FOR UPDATE` — progress birlashtirish), agregatsiyalar (reyting). Image kichik va build tarmoqqa bog‘liq bo‘lmasligi kerak.

Prisma 7 birinchi tanlov edi, lekin uning CLI’si (schema engine) build vaqtida `binaries.prisma.sh` dan yuklab olinadi — yopiq tarmoqli CI/build muhitida bu ishlamadi va qo‘shimcha tashqi bog‘liqlik.

## Qaror

- **Drizzle ORM** (`drizzle-orm` + `pg`), sxema — `api/src/db/schema.ts` (TypeScript).
- Migratsiyalar `drizzle-kit generate` bilan **SQL fayl** sifatida yaratiladi va repoda saqlanadi (`api/drizzle/`); ko‘rib chiqiladi, PR’da diff ko‘rinadi.
- Qo‘llash — `node dist/db/migrate.js` (`pg_advisory_lock` bilan: bir nechta instansiya bir vaqtda ishga tushsa ham xavfsiz). Compose’da alohida bir martalik `migrate` servisi, API undan keyin.
- CI: `drizzle-kit generate` yangi fayl yaratsa — xato (sxema o‘zgargan, migratsiya unutilgan).

## Oqibatlar

- Runtime’da faqat sof JS paketlar; image’da binar yuklab olish yo‘q.
- Murakkab so‘rovlar (reyting) Drizzle’ning `sql` yordamchisi bilan, parametrlangan holda.
- Migratsiyalar faqat oldinga; orqaga qaytarish — yangi migratsiya va zaxira nusxa (README).

## Ko‘rib chiqilgan muqobillar

- **Prisma 7** — kuchli tooling, lekin yuqoridagi tarmoq talabi; generatsiya qadami.
- **Kysely / toza `pg`** — to‘liq nazorat, lekin migratsiya generatsiyasi va sxemadan tiplar qo‘lda.
