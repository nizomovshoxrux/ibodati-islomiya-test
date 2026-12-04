"""2-tom diagrammalari: avtorizatsiya, xavfsizlik."""
from diagrams import dg, svg, T, B, A, P, L, R, C


@dg
def authz_layers():
    o = [T(0, 14, "Uch savol — uch daraja (OWASP API Top 10)", "d-h", 12, 700)]
    rows = [("Funksiya darajasi", "API5 · BFLA", "Bu amalni umuman bajara oladimi?", "DELETE /api/users/:id — faqat admin", "guard + @Roles / ruxsatlar"),
            ("Obyekt darajasi", "API1 · BOLA", "Aynan SHU obyektga ruxsati bormi?", "GET /api/tasks/t_9 — t_9 uning tashkilotidami?", "servis: orgId/egalik bo‘yicha so‘rov"),
            ("Xususiyat darajasi", "API3 · BOPLA", "Qaysi maydonlarni ko‘radi va o‘zgartiradi?", "PATCH { role: 'admin' } — mumkinmi?", "sxema + maydon ruxsatlari")]
    for i, (t, tag, q, ex, how) in enumerate(rows):
        y = 28 + i * 74
        o.append(B(0, y, 170, 64, "bB" if i == 1 else "bw", t, [tag], ts=12.4, ss=10))
        o.append(B(182, y, 270, 64, "bw", q, [ex], ts=11.2, ss=9.6, tw=700))
        o.append(B(464, y, 216, 64, "bt", "Qayerda", [how], ts=11, ss=9.6))
        o.append(A(171, y + 32, 181, y + 32, "b"))
        o.append(A(453, y + 32, 463, y + 32, "t"))
    o.append(T(0, 264, "Eng ko‘p uchraydigani — obyekt darajasi (API1): route himoyalangan, lekin ID boshqa tashkilotniki.", "d-t", 11, 600))
    return svg(680, 272, "".join(o), "Avtorizatsiya darajalari: funksiya, obyekt, xususiyat")


@dg
def authz_models():
    o = []
    cols = [(0, "RBAC", "rol → ruxsatlar", "bB"), (232, "ABAC", "atributlar → qoida", "bT"), (464, "ReBAC", "munosabatlar grafi", "bC")]
    for x, t, s, k in cols:
        o.append(B(x, 0, 216, 44, k, t, [s], ts=13, ss=10, a="middle"))
    # RBAC
    o.append(B(0, 60, 80, 34, "bw", "Ali", [], ts=11, tw=600, a="middle"))
    o.append(A(81, 77, 99, 77, "b"))
    o.append(B(100, 60, 116, 34, "bw", "admin", [], ts=11, tw=600, a="middle"))
    for j, perm in enumerate(["tasks:*", "members:invite", "billing:read"]):
        o.append(B(100, 104 + j * 30, 116, 24, "bw", perm, [], ts=9.8, tw=500, a="middle", mono=True))
    o.append(P("M158,95 V102", "b"))
    o.append(T(0, 214, "Oddiy, tushunarli; “o‘z", "d-m", 10.2))
    o.append(T(0, 228, "vazifasi”ni ifodalay olmaydi", "d-m", 10.2))
    # ABAC
    o.append(B(232, 60, 216, 120, "bw", None, ["ruxsat agar:", "  user.orgId == task.orgId", "  VA (user.id == task.assigneeId", "    YOKI user.role == 'admin')", "  VA project.archived == false", "  VA soat 08–20 (ixtiyoriy)"], ss=9.8, mono=True))
    o.append(T(232, 214, "Moslashuvchan; qoidalar ko‘paysa", "d-m", 10.2))
    o.append(T(232, 228, "tekshirish va audit qiyinlashadi", "d-m", 10.2))
    # ReBAC
    nodes = [(510, 74, "user:ali"), (626, 74, "org:o7"), (626, 126, "project:p1"), (520, 174, "task:t9")]
    for x, y, t in nodes:
        o.append(B(x - 46, y - 13, 92, 26, "bw", t, [], ts=9.8, tw=600, a="middle", mono=True))
    o.append(A(557, 74, 579, 74, "c"))
    o.append(T(568, 56, "member", "d-tc", 9, 600, "middle"))
    o.append(A(626, 88, 626, 112, "c"))
    o.append(T(632, 103, "org", "d-tc", 9, 600))
    o.append(P("M580,130 C 545,140 530,150 525,160", "c"))
    o.append(T(528, 146, "project", "d-tc", 9, 600, "end"))
    o.append(T(464, 214, "“kimning nimasi” tabiiy; Zanzibar,", "d-m", 10.2))
    o.append(T(464, 228, "OpenFGA, SpiceDB — alohida servis", "d-m", 10.2))
    o.append(T(0, 256, "Amalda aralash: tashkilot ichida RBAC rollari + obyekt sharti (ABAC) — TaskFlow shunday.", "d-t", 11, 600))
    return svg(680, 264, "".join(o), "Avtorizatsiya modellari: RBAC, ABAC, ReBAC")


@dg
def tenant_scope():
    o = [T(0, 14, "Tenant ajratish: har so‘rov faqat o‘z tashkiloti ma’lumotini ko‘radi", "d-h", 12, 700)]
    st = [("So‘rov", ["Bearer JWT", "org: o_7"], "bw"), ("JwtAuthGuard", ["cls.set('auth',", "{ userId, orgId })"], "bw"),
          ("Servis", ["tasks.list(filter)", "orgId haqida bilmaydi"], "bw"), ("Scoped repository", ["WHERE org_id = cls.orgId", "har so‘rovga avtomatik"], "bT")]
    for i, (t, s, k) in enumerate(st):
        x = i * 172
        o.append(B(x, 28, 160, 60, k, t, s, ts=12, ss=9.6))
        if i < 3:
            o.append(A(x + 161, 58, x + 171, 58, "b"))
    o.append(B(516, 112, 164, 56, "bB", "PostgreSQL", ["Row-Level Security —", "ikkinchi qator (3-tom)"], ts=12, ss=9.6))
    o.append(A(598, 90, 598, 110, "b"))
    o.append(B(0, 112, 490, 56, "bC", "Xato bo‘lsa nima bo‘ladi?", ["Bitta unutilgan WHERE — boshqa mijozning ma’lumoti (eng og‘ir sizish turi).", "Shuning uchun filtr qo‘lda emas, qatlamda: repository / ORM kengaytmasi / RLS."], ts=12, ss=9.8))
    o.append(T(0, 194, "AsyncLocalStorage (nestjs-cls) kontekstni singleton servislardan o‘tkazadi — request scope kerak emas.", "d-t", 10.8, 600))
    return svg(680, 202, "".join(o), "Tenant ajratish: kontekst va scoped repository")


@dg
def owasp_map():
    o = [T(0, 14, "OWASP API Security Top 10 (2023) — TaskFlow’da qayerda yopiladi", "d-h", 12, 700)]
    items = [("API1", "BOLA", "9-bob", "c"), ("API2", "Broken Authentication", "8-bob", "c"), ("API3", "BOPLA", "7, 9-boblar", "c"),
             ("API4", "Resurs iste’moli", "shu bob", "b"), ("API5", "BFLA", "6, 9-boblar", "c"), ("API6", "Biznes oqimlari", "shu bob", "b"),
             ("API7", "SSRF", "shu bob", "b"), ("API8", "Noto‘g‘ri sozlash", "shu bob, 4, 6", "b"), ("API9", "Inventarizatsiya", "7-bob", "t"),
             ("API10", "Tashqi API’lar", "shu bob, 11", "b")]
    for i, (code, name, where, k) in enumerate(items):
        col, row = i % 2, i // 2
        x, y = col * 344, 28 + row * 48
        kind = {"c": "bC", "b": "bB", "t": "bT"}[k]
        o.append(B(x, y, 64, 40, kind, code, [], ts=11.6, a="middle"))
        o.append(B(x + 70, y, 266, 40, "bw", name, [where], ts=11.6, ss=9.6))
    o.append(T(0, 278, "Qizil — avtorizatsiya/autentifikatsiya (oldingi boblar), ko‘k — shu bob, yashil — API hujjati va versiyalar.", "d-t", 10.6, 600))
    return svg(680, 286, "".join(o), "OWASP API Top 10 2023 va TaskFlow boblari")


@dg
def ssrf_guard():
    o = [T(0, 14, "Foydalanuvchi bergan URL’ga so‘rov: har qadam — tekshiruv", "d-h", 12, 700)]
    st = [("1. Parse", ["new URL(input)", "faqat https:, port 443"]), ("2. Host", ["login:parol yo‘q", "ruxsat ro‘yxati (iloji bo‘lsa)"]),
          ("3. DNS", ["barcha IP’larni olish", "ichki diapazon — rad"]), ("4. Ulanish", ["aynan tekshirilgan IP’ga", "(DNS rebinding’ga qarshi)"])]
    for i, (t, s) in enumerate(st):
        x = i * 172
        o.append(B(x, 28, 160, 62, "bw" if i < 3 else "bT", t, s, ts=12, ss=9.6))
        if i < 3:
            o.append(A(x + 161, 59, x + 171, 59, "b"))
    o.append(B(0, 112, 330, 92, "bC", "Bloklanadigan manzillar", ["127.0.0.0/8, ::1 — localhost", "10/8, 172.16/12, 192.168/16, fc00::/7 — ichki tarmoq", "169.254.0.0/16 — bulut metadata (169.254.169.254)", "0.0.0.0/8, 100.64/10, fe80::/10, ::ffff:… — boshqalar"], ts=12, ss=9.6))
    o.append(B(350, 112, 330, 92, "bw", "Javobni ham cheklang", ["redirect’larni o‘chirish yoki har birini qayta tekshirish", "timeout (3–5 s) va hajm chegarasi (masalan, 5 MB)", "javob tanasini mijozga xom qaytarmaslik", "alohida egress proxy / tarmoq siyosati"], ts=12, ss=9.6))
    o.append(T(0, 230, "Klassik hujum: http://169.254.169.254/latest/meta-data/ → bulut kalitlari. 2019-yildagi Capital One sizishi shunday boshlangan.", "d-t", 10.6, 600))
    return svg(680, 238, "".join(o), "SSRF himoyasi: URL, DNS va ulanish tekshiruvi")


@dg
def rate_algos():
    o = [T(0, 14, "Rate limit algoritmlari: bir xil limit (10 so‘rov / 10 s), har xil xulq", "d-h", 12, 700)]
    rows = [("Fixed window", ["chegarada 2× portlash", "bo‘lishi mumkin"], "bw"), ("Sliding window", ["oldingi oyna og‘irligi", "bilan — silliq"], "bw"), ("Token bucket", ["sig‘im = portlash,", "to‘ldirish = o‘rtacha tezlik"], "bT")]
    for i, (t, s, k) in enumerate(rows):
        y = 30 + i * 62
        o.append(B(0, y, 170, 52, k, t, s, ts=12, ss=9.4))
        o.append(L(186, y + 44, 676, y + 44, "g"))
    # fixed: bursts at boundary
    for j in range(10):
        o.append(R(400 + j * 6, 30 + 14, 4, 30, "bC", r=1))
    for j in range(10):
        o.append(R(470 + j * 6, 30 + 14, 4, 30, "bC", r=1))
    o.append(L(462, 34, 462, 82, "c", dash=True))
    o.append(T(466, 40, "oyna chegarasi", "d-tc", 9.4, 600))
    o.append(T(560, 64, "1 s ichida 20 ta!", "d-tc", 10, 700))
    # sliding: spread
    for j in range(10):
        o.append(R(200 + j * 46, 92 + 14, 4, 30, "bB", r=1))
    # token bucket: burst then steady
    for j in range(6):
        o.append(R(200 + j * 6, 154 + 14, 4, 30, "bT", r=1))
    for j in range(8):
        o.append(R(270 + j * 50, 154 + 14, 4, 30, "bT", r=1))
    o.append(T(200, 164, "6 ta birdan (sig‘im)", "d-tt", 9.4, 600))
    o.append(T(420, 164, "keyin 1 tadan / soniya", "d-tt", 9.4, 600))
    o.append(T(0, 238, "Taqsimlangan tizimda hisoblagich Redis’da (atomik INCR/Lua); kalit — IP, foydalanuvchi, API kaliti yoki ularning kombinatsiyasi.", "d-t", 10.4, 600))
    return svg(680, 246, "".join(o), "Rate limit algoritmlari: fixed window, sliding window, token bucket")
