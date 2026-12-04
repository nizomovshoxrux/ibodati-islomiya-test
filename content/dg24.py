"""2-tom diagrammalari: arxitektura, ishonchlilik, testlash."""
from diagrams import dg, svg, T, B, A, P, L, R, C


@dg
def hex_layers():
    o = [R(0, 0, 680, 250, "zb", r=14)]
    o.append(T(14, 20, "Infratuzilma (adapterlar): HTTP, baza, navbat, e-pochta, tashqi API", "d-tb", 11.4, 700))
    o.append(R(120, 34, 440, 170, "zt", r=12))
    o.append(T(134, 54, "Ilova qatlami (use case’lar): CompleteTask, InviteMember", "d-tt", 11.2, 700))
    o.append(R(230, 70, 220, 96, "bT", r=10))
    o.append(T(340, 96, "Domen", "d-w", 13, 700, "middle"))
    o.append(T(340, 116, "Task, Project, qoidalar,", "d-wm", 10, 400, "middle"))
    o.append(T(340, 132, "status mashinasi, hodisalar", "d-wm", 10, 400, "middle"))
    o.append(T(340, 150, "— framework’siz toza kod —", "d-wm", 9.4, 400, "middle"))
    adapters = [(4, 60, "TasksController", "HTTP → use case"), (4, 130, "TelegramWebhook", "kiruvchi adapter"),
                (564, 60, "PrismaTasksRepo", "port: TasksRepository"), (564, 130, "SmtpMailer", "port: Mailer")]
    for x, y, t, s in adapters:
        o.append(B(x, y, 112, 50, "bw", t, [s], ts=10, ss=8.6, pad=6))
    o.append(A(117, 85, 228, 100, "b"))
    o.append(A(117, 155, 228, 130, "b"))
    o.append(A(563, 85, 452, 100, "t", dash=True))
    o.append(A(563, 155, 452, 130, "t", dash=True))
    o.append(T(340, 196, "Bog‘liqliklar faqat ichkariga: domen Nest, Prisma, Express haqida bilmaydi.", "d-tt", 10.6, 600, "middle"))
    o.append(T(340, 236, "Chap — kiruvchi (driving) adapterlar; o‘ng — chiquvchi (driven): domen interfeys (port) e’lon qiladi, infratuzilma uni amalga oshiradi.", "d-tb", 9.8, 600, "middle"))
    return svg(680, 252, "".join(o), "Qatlamlar va portlar/adapterlar (hexagonal arxitektura)")


@dg
def modular_monolith():
    o = [T(0, 14, "Modulli monolit: bitta deploy, aniq chegaralar", "d-h", 12, 700)]
    mods = [("identity", ["users, auth, sessiyalar"], 0), ("organizations", ["a’zolar, rollar, takliflar"], 172), ("work", ["projects, tasks, comments"], 344), ("notifications", ["e-pochta, Telegram"], 516)]
    for t, s, x in mods:
        o.append(R(x, 28, 160, 132, "zb", r=10))
        o.append(T(x + 10, 46, t, "d-tb", 12, 700))
        o.append(T(x + 10, 62, s[0], "d-m", 9.6))
        o.append(B(x + 10, 74, 140, 30, "bB", "public API", [], ts=10.4, a="middle"))
        o.append(B(x + 10, 112, 140, 38, "bw", "ichki: servis, repo,", ["o‘z jadvallari"], ts=9.8, ss=9.4, tw=500))
    o.append(A(353, 89, 324, 89, "b"))
    o.append(P("M424,150 C 424,190 596,190 596,152", "t", dash=True))
    o.append(T(510, 196, "hodisa: task.assigned", "d-tt", 9.6, 600, "middle"))
    o.append(B(0, 214, 330, 46, "bC", "Taqiqlangan", ["boshqa modul ichiga import, boshqa modul jadvaliga SQL"], ts=11.6, ss=9.6))
    o.append(B(350, 214, 330, 46, "bT", "Ruxsat", ["public API chaqiruvi yoki hodisa; CI’da tekshiriladi"], ts=11.6, ss=9.6))
    return svg(680, 264, "".join(o), "Modulli monolit: modullar, public API va hodisalar")


@dg
def circuit_breaker():
    o = [T(0, 14, "Circuit breaker: ishlamayotgan servisga urilishni to‘xtatish", "d-h", 12, 700)]
    st = [(70, 120, "bT", "CLOSED", "so‘rovlar o‘tadi"), (340, 120, "bC", "OPEN", "darhol xato"), (610, 120, "bB", "HALF-OPEN", "1 ta sinov")]
    for x, y, k, t, s in st:
        o.append(C(x, y, 52, k))
        o.append(T(x, y - 4, t, "d-w", 12, 700, "middle"))
        o.append(T(x, y + 14, s, "d-wm", 9.6, 400, "middle"))
    o.append(P("M118,98 C 190,50 270,50 292,98", "c"))
    o.append(T(205, 50, "ketma-ket N ta xato", "d-tc", 10, 600, "middle"))
    o.append(P("M390,98 C 450,50 530,50 562,98", "b"))
    o.append(T(476, 50, "resetMs o‘tdi", "d-tb", 10, 600, "middle"))
    o.append(P("M562,146 C 520,190 430,190 390,146", "c"))
    o.append(T(476, 196, "sinov xato", "d-tc", 10, 600, "middle"))
    o.append(P("M600,173 C 560,250 140,250 82,173", "t"))
    o.append(T(340, 244, "sinov muvaffaqiyatli → hisoblagich nolga", "d-tt", 10, 600, "middle"))
    o.append(T(0, 276, "Foyda: hamkor yiqilganda biz uni yanada bosmaymiz, foydalanuvchi esa 3 soniya kutish o‘rniga darhol zaxira javob oladi.", "d-t", 10.4, 600))
    return svg(680, 284, "".join(o), "Circuit breaker holatlari: closed, open, half-open")


@dg
def outbox():
    o = [T(0, 14, "Transactional outbox: “bazaga yozildi, lekin hodisa yo‘qoldi” muammosi", "d-h", 12, 700)]
    o.append(R(0, 28, 330, 140, "zt", r=10))
    o.append(T(12, 46, "Bitta tranzaksiya", "d-tt", 11, 700))
    o.append(B(12, 56, 306, 42, "bw", "UPDATE tasks SET status = 'done'", [], ts=10.4, tw=500, mono=True))
    o.append(B(12, 108, 306, 50, "bT", "INSERT INTO outbox", ["(id, type: task.completed, payload, sent_at: null)"], ts=10.6, ss=9.4, mono=True))
    o.append(B(370, 56, 140, 50, "bw", "Relay (fon)", ["har 1 s: sent_at IS NULL"], ts=11.4, ss=9.4))
    o.append(A(320, 132, 368, 90, "t"))
    o.append(B(540, 56, 140, 50, "bB", "Navbat / bus", ["BullMQ, Kafka, …"], ts=11.4, ss=9.4))
    o.append(A(511, 81, 538, 81, "b"))
    o.append(B(540, 128, 140, 50, "bw", "Iste’molchilar", ["event.id bo‘yicha", "dedup (idempotent)"], ts=11.4, ss=9.4))
    o.append(A(610, 107, 610, 126, "b"))
    o.append(T(370, 128, "yuborilgach:", "d-m", 9.8))
    o.append(T(370, 144, "sent_at = now()", "d-m", 9.8, mono=True))
    o.append(T(0, 196, "Kafolat: hodisa kamida bir marta yetadi (at-least-once) — shuning uchun iste’molchi takrorni ko‘tara olishi kerak.", "d-t", 10.6, 600))
    o.append(T(0, 214, "Muqobil xato: avval commit, keyin publish — jarayon orada yiqilsa hodisa yo‘qoladi; teskarisi — yo‘q o‘zgarish haqida hodisa.", "d-t", 10.6, 600))
    return svg(680, 222, "".join(o), "Transactional outbox naqshi")


@dg
def test_shape():
    o = [T(0, 14, "Backend test portfeli: ko‘p tez testlar pastda, kam sekinlari tepada", "d-h", 12, 700)]
    layers = [("E2E / API (supertest)", "endpoint, auth, xato formati, ruxsatlar", 300, "bB"),
              ("Integratsiya (Testcontainers)", "repository, migratsiyalar, tranzaksiyalar", 400, "bT"),
              ("Unit (domen, servislar, siyosatlar)", "sof funksiyalar, status mashinasi, soxta portlar bilan servislar", 480, "bw"),
              ("Statik: TypeScript, lint, Zod sxemalar", "kompilyatsiyada topiladigan xatolar — eng arzon", 560, "bw")]
    y = 28
    for t, s, w, k in layers:
        x = (680 - w) / 2 - 60
        o.append(B(x, y, w, 46, k, t, [s], ts=11.4, ss=9.4, a="middle"))
        y += 54
    o.append(L(620, 30, 620, 240, "g"))
    o.append(T(628, 44, "sekin", "d-m", 9.6))
    o.append(T(628, 58, "qimmat", "d-m", 9.6))
    o.append(T(628, 226, "tez", "d-m", 9.6))
    o.append(T(628, 240, "arzon", "d-m", 9.6))
    o.append(T(0, 262, "Qo‘shimcha: kontrakt (OpenAPI), xossa (fast-check), mutatsiya (Stryker), yuklama (k6) — maqsadli, har PR’da emas.", "d-t", 10.4, 600))
    return svg(680, 270, "".join(o), "Backend test portfeli")


@dg
def authz_matrix():
    o = [T(0, 14, "Avtorizatsiya matritsasi: har endpoint × har aktor — kutilgan status", "d-h", 12, 700)]
    actors = ["anonim", "viewer", "member", "admin", "boshqa tenant"]
    eps = [("GET /tasks/:id", ["401", "200", "200", "200", "404"]), ("PATCH /tasks/:id", ["401", "403", "200", "200", "404"]),
           ("DELETE /tasks/:id", ["401", "403", "403", "204", "404"]), ("POST /members/invite", ["401", "403", "403", "201", "404"]),
           ("GET /billing", ["401", "403", "403", "403", "404"])]
    for j, a in enumerate(actors):
        o.append(T(200 + j * 96 + 44, 42, a, "d-h", 10.4, 700, "middle"))
    for i, (ep, codes) in enumerate(eps):
        y = 52 + i * 34
        o.append(T(0, y + 21, ep, "d-t", 10.4, 600, mono=True))
        for j, c in enumerate(codes):
            k = "bT" if c.startswith("2") else ("bC" if c in ("401", "403") else "bB")
            o.append(B(200 + j * 96, y + 4, 88, 26, k, c, [], ts=11, a="middle"))
    o.append(T(0, 238, "Matritsa — ma’lumot; testlar undan avtomatik yaratiladi. Yangi endpoint qo‘shilsa, qatori bo‘lmasa — CI yiqiladi.", "d-t", 10.4, 600))
    return svg(680, 246, "".join(o), "Avtorizatsiya matritsasi: endpoint va aktorlar bo‘yicha kutilgan status kodlar")


BE_ROWS = [
    ("2025-09", ["~"], ["OpenAPI 3.2", "PostgreSQL 18"], ["chalk/debug buzildi", "Shai-Hulud (npm qurti)"]),
    ("2025-10", ["Node 25 · 24 → LTS"], ["Vitest 4"], []),
    ("2025-11", ["Prisma 7 (Rust’siz)"], [], ["Shai-Hulud 2.0", "OWASP Top 10:2025"]),
    ("2025-12", ["Bun → Anthropic"], [], ["React2Shell (RSC RCE)", "npm klassik token’lar bekor"]),
    ("2026-03", [], ["Node: yangi reliz jadvali"], []),
    ("2026-04", [], [], ["Node 20 — EOL"]),
    ("2026-05", ["Node 26"], [], []),
    ("2026-07", ["TypeScript 7.0"], ["npm 12"], ["install skriptlari o‘chiq"]),
    ("2026-08", ["NestJS 12 (ESM)"], ["Zod 4.5"], []),
    ("2026-09", [], ["Vitest 5 · MSW 3"], []),
    ("2026-10", ["Node 26 → LTS", "NestJS 12.1–12.2"], ["Node 27 Alpha"], ["Express 4: EOL muddati"]),
]


@dg
def be_news_timeline():
    lanes = [(96, 196, "Runtime va framework", "bb", "d-tb", "b"), (300, 176, "Standart va asboblar", "bt", "d-tt", "t"),
             (484, 196, "Xavfsizlik va qo‘llab-quvvatlash", "bc", "d-tc", "c")]
    o = []
    for x, w, t, k, tc, _ in lanes:
        o.append(B(x, 0, w, 26, k, None, []))
        o.append(T(x + 10, 17, t, tc, 11, 700))
    y = 36
    body = []
    for month, *cells in BE_ROWS:
        cells = [[c for c in cl if c != "~"] for cl in cells]
        n = max(1, *(len(c) for c in cells))
        h = 8 + 14 * n
        body.append(L(0, y - 3, 680, y - 3, "g"))
        body.append(T(0, y + 12, month, "d-h", 11, 700, mono=True))
        for (x, w, _, _, tc, dot), items in zip(lanes, cells):
            for i, s in enumerate(items):
                yy = y + 12 + i * 14
                body.append(C(x + 8, yy - 4, 3.2, {"b": "bB", "t": "bT", "c": "bC"}[dot]))
                body.append(T(x + 18, yy, s, "d-t", 10.4))
        y += h + 6
    o.append(L(86, 30, 86, y - 4, "g"))
    o.extend(body)
    return svg(680, y, "".join(o), "Backend: 2025–2026 xronologiyasi")
