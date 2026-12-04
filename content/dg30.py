"""3-tom diagrammalari: SQL asoslari."""
from diagrams import dg, svg, T, B, A, P, L, R, C


@dg
def sql_order():
    o = [T(0, 14, "Yozilish tartibi", "d-m", 11, 700), T(0, 228, "↑ Mantiqiy bajarilish tartibi", "d-h", 12, 700)]
    written = ["SELECT", "FROM", "WHERE", "GROUP BY", "HAVING", "ORDER BY", "LIMIT"]
    for i, w in enumerate(written):
        o.append(B(i * 97, 24, 89, 30, "bw", w, [], ts=11.5, a="middle", mono=True, tw=600))
    steps = [("1", "FROM / JOIN", "jadvallar, juftlash"), ("2", "WHERE", "qatorlar filtri"), ("3", "GROUP BY", "guruhlar"),
             ("4", "HAVING", "guruhlar filtri"), ("5", "SELECT", "ifoda, taxallus"), ("6", "DISTINCT", "takrorlar"),
             ("7", "ORDER BY", "tartib"), ("8", "LIMIT", "sahifa")]
    for i, (n, t, s) in enumerate(steps):
        x = i * 85
        k = "bB" if n in ("2", "4") else ("bT" if n in ("5", "7") else "bw")
        o.append(B(x, 138, 77, 58, k, t, [s], ts=11, ss=9.2, a="middle", tw=700))
        o.append(C(x + 12, 138, 9, "bn", n, size=10))
        if i < 7:
            o.append(A(x + 78, 167, x + 84, 167, "m"))
    # arrows from written to logical position
    pos = {"SELECT": 4, "FROM": 0, "WHERE": 1, "GROUP BY": 2, "HAVING": 3, "ORDER BY": 6, "LIMIT": 7}
    for i, w in enumerate(written):
        x1 = i * 97 + 44
        x2 = pos[w] * 85 + 38
        o.append(P(f"M{x1},56 C {x1},92 {x2},100 {x2},134", "b" if w == "SELECT" else "m", dash=w != "SELECT"))
    o.append(R(0, 240, 680, 66, "z"))
    o.append(T(12, 262, "Shuning uchun: WHERE da agregat va SELECT taxallusi yo‘q (ular keyin paydo bo‘ladi);", "d-t", 11, 600))
    o.append(T(12, 282, "HAVING agregatni ko‘radi; ORDER BY taxallusni ko‘radi (SELECT’dan keyin).", "d-t", 11, 600))
    o.append(T(12, 300, "Baza amalda boshqacha optimallashtirishi mumkin — natija esa shu tartibdagidek.", "d-m", 10.4))
    return svg(680, 310, "".join(o), "SELECT so‘rovining yozilish va mantiqiy bajarilish tartibi")


@dg
def join_basic():
    o = []
    tasks = [("1", "Login ekrani", "1"), ("2", "Push xabarlar", "2"), ("3", "Offline rejim", "NULL"), ("5", "SEO sozlash", "NULL")]
    users = [("1", "Ali"), ("2", "Malika"), ("4", "Dilnoza")]
    o.append(T(0, 14, "tasks t", "d-h", 12, 700, mono=True))
    o.append(T(0, 30, "id · title · assignee_id", "d-m", 10, mono=True))
    for i, (tid, ti, a) in enumerate(tasks):
        k = "bc" if a == "NULL" else "bw"
        o.append(B(0, 38 + i * 30, 200, 26, k, f"{tid} · {ti} · {a}", [], ts=10.6, tw=600, mono=True))
    o.append(T(250, 14, "users u", "d-h", 12, 700, mono=True))
    o.append(T(250, 30, "id · name", "d-m", 10, mono=True))
    for i, (uid, n) in enumerate(users):
        o.append(B(250, 38 + i * 30, 120, 26, "bw", f"{uid} · {n}", [], ts=10.6, tw=600, mono=True))
    o.append(P("M200,51 C 225,51 225,51 248,51", "b"))
    o.append(P("M200,81 C 225,81 225,81 248,81", "b"))
    o.append(T(250, 150, "ON u.id = t.assignee_id", "d-tb", 10.4, 600, mono=True))
    # results
    o.append(T(410, 14, "JOIN (INNER) — 2 qator", "d-h", 12, 700))
    for i, r in enumerate(["1 · Login ekrani · Ali", "2 · Push xabarlar · Malika"]):
        o.append(B(410, 24 + i * 28, 270, 24, "bt", r, [], ts=10.4, tw=600, mono=True))
    o.append(T(410, 98, "3 va 5 yo‘qoldi — jufti yo‘q", "d-tc", 10.4, 600))
    o.append(T(410, 124, "LEFT JOIN — 4 qator", "d-h", 12, 700))
    rows = [("1 · Login ekrani · Ali", "bt"), ("2 · Push xabarlar · Malika", "bt"), ("3 · Offline rejim · NULL", "ba"), ("5 · SEO sozlash · NULL", "ba")]
    for i, (r, k) in enumerate(rows):
        o.append(B(410, 134 + i * 28, 270, 24, k, r, [], ts=10.4, tw=600, mono=True))
    o.append(R(0, 262, 380, 60, "z"))
    o.append(T(10, 282, "Dilnoza (4) hech bir join’da yo‘q: chap jadval — tasks.", "d-t", 10.6, 600))
    o.append(T(10, 300, "“Hamma foydalanuvchi” kerak bo‘lsa — FROM users LEFT JOIN tasks.", "d-t", 10.6, 600))
    o.append(T(10, 316, "LEFT JOIN’dan keyin WHERE u.… → NULL qatorlar tushib qoladi.", "d-tc", 10.4, 600))
    return svg(680, 326, "".join(o), "INNER va LEFT JOIN natijalari")


@dg
def taskflow_er():
    o = []
    def ent(x, y, w, h, name, cols, k="bw"):
        o.append(R(x, y, w, h, k, 6))
        o.append(R(x, y, w, 22, "bB", 6))
        o.append(R(x, y + 14, w, 8, "bB", 0))
        o.append(T(x + 10, y + 15.5, name, "d-w", 11.5, 700, mono=True))
        for i, c in enumerate(cols):
            cls = "d-tb" if c.startswith("PK") else ("d-ta" if c.startswith("FK") else "d-t")
            o.append(T(x + 10, y + 37 + i * 15, c, cls, 10, 600 if c[:2] in ("PK", "FK") else 400, mono=True))
    ent(0, 0, 190, 84, "organizations", ["PK id uuid", "   name, slug (UNIQUE)", "   created_at"])
    ent(245, 0, 190, 84, "memberships", ["PK,FK org_id", "PK,FK user_id", "   role CHECK (…)"])
    ent(490, 0, 190, 84, "users", ["PK id uuid", "   email (UNIQUE lower)", "   name, password_hash"])
    ent(0, 140, 190, 84, "projects", ["PK id uuid", "FK org_id", "   name, archived_at"])
    ent(245, 126, 190, 128, "tasks", ["PK id uuid", "FK (org_id, project_id)", "FK assignee_id → users", "   title, status, priority", "   due_date, version", "   created_at, updated_at"])
    ent(490, 140, 190, 70, "comments", ["PK id", "FK task_id, author_id", "   body"])
    ent(0, 286, 190, 70, "labels", ["PK id", "FK org_id", "   name (UNIQUE org)"])
    ent(245, 286, 190, 70, "task_labels", ["PK,FK task_id", "PK,FK label_id"])
    # relations: (path, label near child "N")
    rel = [
        ("M190,42 L243,42", 236, 36), ("M490,42 L437,42", 444, 36),
        ("M95,86 L95,138", 102, 130), ("M190,182 L243,182", 236, 176),
        ("M585,86 C 585,110 440,110 437,150", 446, 146), ("M437,190 L488,190", 480, 184),
        ("M340,256 L340,284", 347, 280), ("M190,321 L243,321", 236, 315),
    ]
    for d, lx, ly in rel:
        o.append(P(d, "m"))
        o.append(T(lx, ly, "N", "d-m", 9.5, 700))
    o.append(R(490, 236, 190, 120, "z"))
    o.append(T(500, 256, "Belgilar", "d-h", 11, 700))
    o.append(T(500, 274, "PK — asosiy kalit", "d-tb", 10, 600, mono=True))
    o.append(T(500, 290, "FK — tashqi kalit", "d-ta", 10, 600, mono=True))
    o.append(T(500, 308, "→ N — “ko‘p” tomon", "d-m", 10))
    o.append(T(500, 326, "Hamma ID — uuidv7()", "d-m", 10))
    o.append(T(500, 342, "Vaqtlar — timestamptz", "d-m", 10))
    return svg(680, 358, "".join(o), "TaskFlow ma’lumotlar bazasi sxemasi")


@dg
def window_vs_group():
    o = [T(0, 14, "tasks (ochiqlar)", "d-h", 12, 700)]
    rows = [("Mobil", "Offline rejim", "1"), ("Mobil", "Push xabarlar", "2"), ("Veb", "Kontakt formasi", "2"), ("Veb", "SEO sozlash", "3")]
    for i, (p, t, pr) in enumerate(rows):
        k = "bb" if p == "Mobil" else "bt"
        o.append(B(0, 24 + i * 30, 200, 26, k, f"{p} · {t} · {pr}", [], ts=10.4, tw=600, mono=True))
    o.append(T(240, 14, "GROUP BY project", "d-h", 12, 700, mono=True))
    o.append(T(240, 30, "qatorlar yig‘iladi → 2 qator", "d-m", 10))
    o.append(B(240, 40, 190, 26, "bb", "Mobil · count = 2", [], ts=10.4, tw=600, mono=True))
    o.append(B(240, 72, 190, 26, "bt", "Veb · count = 2", [], ts=10.4, tw=600, mono=True))
    o.append(P("M202,52 C 220,52 220,53 238,53", "m"))
    o.append(P("M202,112 C 220,112 220,85 238,85", "m"))
    o.append(T(470, 14, "row_number() OVER (…)", "d-h", 12, 700, mono=True))
    o.append(T(470, 30, "PARTITION BY project · ORDER BY priority", "d-m", 9.4))
    out = [("Mobil · Offline · 1", "1"), ("Mobil · Push · 2", "2"), ("Veb · Kontakt · 2", "1"), ("Veb · SEO · 3", "2")]
    for i, (r, n) in enumerate(out):
        k = "bb" if r.startswith("Mobil") else "bt"
        o.append(B(470, 40 + i * 30, 160, 26, k, r, [], ts=10.2, tw=600, mono=True))
        o.append(C(650, 53 + i * 30, 11, "bn", n, size=10.5))
    o.append(T(470, 172, "qatorlar saqlanadi + yangi ustun", "d-tt", 10.4, 600))
    o.append(R(0, 190, 680, 56, "z"))
    o.append(T(12, 211, "GROUP BY — har guruhga bitta qator (son, summa). Window — har qator joyida, unga guruh ichidagi", "d-t", 10.8, 600))
    o.append(T(12, 229, "o‘rni, oldingi qiymati yoki yig‘ma summa qo‘shiladi. “Top-2” = WHERE row_number <= 2 (ichki so‘rovda).", "d-t", 10.8, 600))
    return svg(680, 250, "".join(o), "GROUP BY va window funksiya farqi")


@dg
def btree_lookup():
    o = [T(0, 14, "Index Scan: assignee_id = 42", "d-h", 12, 700, mono=True)]
    o.append(B(250, 26, 180, 30, "bB", "ildiz: 700 · 1400", [], ts=11, a="middle", mono=True))
    xs = [(60, "1 … 699"), (250, "700 … 1399"), (440, "1400 … 2000")]
    for x, t in xs:
        o.append(B(x, 84, 180, 28, "bw", t, [], ts=10.6, a="middle", mono=True, tw=600))
        o.append(P(f"M340,57 C 340,70 {x + 90},70 {x + 90},82", "b" if x == 60 else "m", dash=x != 60))
    leaves = ["40 → (12,3)", "41 → (87,1)", "42 → (5,7) (91,2)", "43 → (40,4)"]
    for i, t in enumerate(leaves):
        k = "bT" if t.startswith("42") else "bt"
        o.append(B(i * 128, 142, 120, 28, k, t, [], ts=10, a="middle", mono=True, tw=600))
    o.append(P("M150,113 C 150,128 316,128 316,140", "b"))
    o.append(T(512, 134, "barglar ro‘yxat kabi bog‘langan →", "d-m", 9.6))
    for i, (x, lbl) in enumerate([(40, "sahifa 5"), (210, "sahifa 91"), (380, "sahifa 12"), (550, "sahifa 87")]):
        k = "bb" if lbl in ("sahifa 5", "sahifa 91") else "bw"
        o.append(B(x, 204, 110, 28, k, lbl, [], ts=10.4, a="middle", tw=600))
    o.append(P("M300,171 C 300,188 95,188 95,202", "t"))
    o.append(P("M330,171 C 330,188 265,188 265,202", "t"))
    o.append(T(0, 254, "jadval (heap) — tartibsiz sahifalar", "d-m", 10))
    o.append(R(0, 266, 680, 56, "z"))
    o.append(T(12, 287, "Indeks: ~3 sahifa (ildiz → oraliq → barg) + kerakli jadval sahifalari. Seq Scan: hammasi.", "d-t", 10.8, 600))
    o.append(T(12, 305, "Natija ko‘p bo‘lsa (jadvalning katta qismi) sakrab o‘qish qimmat — planner Seq Scan tanlaydi.", "d-t", 10.8, 600))
    return svg(680, 326, "".join(o), "B-tree indeks orqali qatorni topish")


@dg
def composite_index():
    o = [T(0, 14, "INDEX (project_id, status, due_date) — tartiblangan ro‘yxat", "d-h", 12, 700, mono=True)]
    rows = [("6", "todo", "2026-12-01"), ("7", "done", "2026-11-02"), ("7", "done", "2026-11-20"), ("7", "todo", "2026-11-28"),
            ("7", "todo", "2026-12-03"), ("7", "todo", "2026-12-09"), ("8", "done", "2026-11-05")]
    for i, (p, s, d) in enumerate(rows):
        hit = p == "7" and s == "todo"
        o.append(B(0, 26 + i * 26, 280, 22, "bt" if hit else "bw", f"{p} · {s:<5} · {d}", [], ts=10.4, tw=600, mono=True))
    o.append(P("M282,115 C 300,115 300,145 282,145", "t"))
    o.append(T(306, 128, "project_id = 7 AND status = 'todo'", "d-tt", 10.4, 600, mono=True))
    o.append(T(306, 144, "→ bitta uzluksiz bo‘lak, due_date bo‘yicha", "d-tt", 10.4, 600))
    o.append(T(306, 160, "   allaqachon tartiblangan: Sort yo‘q", "d-tt", 10.4, 600))
    items = [("✓", "WHERE project_id = 7", "b"), ("✓", "WHERE project_id = 7 AND status = 'todo'", "b"),
             ("✓", "… ORDER BY due_date LIMIT 20", "b"), ("~", "WHERE status = 'todo'  (PG 18 skip scan)", "a"),
             ("✗", "WHERE due_date > '2026-12-01'", "c")]
    for i, (m, t, c) in enumerate(items):
        y = 196 + i * 17
        cls = {"b": "d-tt", "a": "d-ta", "c": "d-tc"}[c]
        o.append(T(306, y, m, cls, 12, 800))
        o.append(T(324, y, t, "d-t", 10.4, 500, mono=True))
    o.append(T(0, 222, "Chapdan o‘ngga: avval tenglik,", "d-m", 10.4))
    o.append(T(0, 238, "keyin oraliq yoki saralash ustuni.", "d-m", 10.4))
    o.append(T(0, 254, "(a, b) indeksi (a) ni ortiqcha qiladi.", "d-m", 10.4))
    return svg(680, 282, "".join(o), "Tarkibiy indeks qaysi so‘rovlarga yordam beradi")


@dg
def mvcc_versions():
    o = [T(0, 14, "tasks jadvali sahifasi — bitta qatorning versiyalari", "d-h", 12, 700)]
    vers = [("v1", "xmin 100 · xmax 205", "title = 'Login'", "bw"), ("v2", "xmin 205 · xmax 310", "title = 'Login ekrani'", "bw"),
            ("v3", "xmin 310 · xmax —", "title = 'Login va ro‘yxat'", "bt")]
    for i, (v, x, t, k) in enumerate(vers):
        y = 26 + i * 50
        o.append(B(0, y, 250, 44, k, f"{v} · {t}", [x], ts=10.8, ss=9.8, mono=True, tw=600))
    snaps = [("Snapshot: tx 150 boshlangan", "v1 ni ko‘radi (205 hali yo‘q edi)", "bb"),
             ("Snapshot: tx 250", "v2 ni ko‘radi", "bb"),
             ("Yangi so‘rov", "v3 ni ko‘radi", "bt")]
    for i, (t, s, k) in enumerate(snaps):
        o.append(B(430, 26 + i * 50, 250, 44, k, t, [s], ts=11, ss=10))
    o.append(P("M428,48 C 400,48 280,40 252,44", "b", dash=True))
    o.append(P("M428,98 C 400,98 280,90 252,94", "b", dash=True))
    o.append(P("M428,148 C 400,148 280,140 252,144", "t", dash=True))
    o.append(R(0, 186, 680, 74, "z"))
    o.append(T(12, 207, "v1 va v2 — o‘lik versiyalar: ularni ko‘ra oladigan tranzaksiya qolmagach, VACUUM joyini bo‘shatadi.", "d-t", 10.8, 600))
    o.append(T(12, 225, "Uzoq ochiq tranzaksiya (masalan, tx 150 “idle in transaction”) — v1 dan keyingi hamma narsa saqlanib qoladi.", "d-t", 10.8, 600))
    o.append(T(12, 243, "O‘qish yozishni kutmaydi: har kim o‘z snapshot’idagi versiyani o‘qiydi; ikki yozuvchi esa bir-birini kutadi.", "d-m", 10.4))
    return svg(680, 264, "".join(o), "MVCC: qator versiyalari va snapshot’lar")


@dg
def lost_update():
    o = [T(0, 14, "So‘rov A (−1)", "d-tb", 12, 700), T(470, 14, "So‘rov B (−2)", "d-tc", 12, 700), T(300, 14, "baza: stock", "d-h", 12, 700)]
    steps = [
        (0, "SELECT stock → 5", None, "5"),
        (1, None, "SELECT stock → 5", "5"),
        (2, "UPDATE SET stock = 4", None, "4"),
        (3, "COMMIT", None, "4"),
        (4, None, "UPDATE SET stock = 3", "3  ✗"),
        (5, None, "COMMIT", "3"),
    ]
    for i, a, b, v in steps:
        y = 28 + i * 34
        if a:
            o.append(B(0, y, 210, 28, "bb", a, [], ts=10.6, tw=600, mono=True))
            o.append(A(212, y + 14, 288, y + 14, "b"))
        if b:
            o.append(B(470, y, 210, 28, "bc", b, [], ts=10.6, tw=600, mono=True))
            o.append(A(468, y + 14, 392, y + 14, "c"))
        o.append(B(290, y, 100, 28, "bc" if "✗" in v else "bw", v, [], ts=11, a="middle", mono=True, tw=700))
    o.append(R(0, 238, 680, 56, "z"))
    o.append(T(12, 259, "Kutilgan 2, natija 3: B eski o‘qishdan hisoblangan doimiy qiymatni yozdi — A’ning ishi yo‘qoldi.", "d-t", 10.8, 600))
    o.append(T(12, 277, "Yechim: SET stock = stock − 2 (atomar), SELECT … FOR UPDATE, version ustuni yoki REPEATABLE READ + qayta urinish.", "d-tt", 10.6, 600))
    return svg(680, 298, "".join(o), "Yo‘qolgan yangilanish (lost update) vaqt chizig‘i")


@dg
def expand_contract():
    o = []
    phases = [("1. Expand", "ustun qo‘shish +", "sinxron trigger", "bb"), ("2. Backfill", "eski qatorlarni", "bo‘laklab to‘ldirish", "bb"),
              ("3. Kod deploy", "yangi ustunni o‘qish,", "ikkalasiga yozish", "bt"), ("4. Contract", "trigger va eski", "ustunni o‘chirish", "bc")]
    for i, (t, a, b, k) in enumerate(phases):
        x = i * 172
        o.append(B(x, 0, 160, 58, k, t, [a, b], ts=12, ss=10))
        if i < 3:
            o.append(A(x + 161, 29, x + 171, 29, "m"))
    o.append(T(0, 86, "Baza holati", "d-h", 11, 700))
    cols = [("estimate", True, True, True, False), ("estimate_hours", True, True, True, True)]
    for r, (name, *alive) in enumerate(cols):
        y = 96 + r * 30
        for i, a in enumerate(alive):
            x = i * 172
            o.append(B(x, y, 160, 24, "bw" if a else "z", name if a else "—", [], ts=10.4, a="middle", mono=True, tw=600 if a else 400))
    o.append(T(0, 176, "Kod", "d-h", 11, 700))
    code = ["eski: estimate", "eski: estimate", "yangi: estimate_hours", "yangi: estimate_hours"]
    for i, c in enumerate(code):
        o.append(B(i * 172, 186, 160, 24, "bt" if "yangi" in c else "bw", c, [], ts=10, a="middle", mono=True, tw=600))
    o.append(R(0, 224, 680, 58, "z"))
    o.append(T(12, 245, "Har bosqich — alohida deploy. Istalgan vaqtda eski va yangi kod birga ishlaydi (rolling update) —", "d-t", 10.8, 600))
    o.append(T(12, 263, "shuning uchun har migratsiya ikkalasiga mos. Contract bir necha kundan keyin, orqaga qaytish ehtiyoji o‘tgach.", "d-t", 10.8, 600))
    return svg(680, 286, "".join(o), "Expand-contract: ustunni to‘xtovsiz qayta nomlash")


@dg
def cache_aside():
    o = [T(0, 14, "O‘qish: cache-aside", "d-h", 12, 700), T(440, 14, "Yozish: invalidatsiya", "d-h", 12, 700)]
    def head(cx, w, name, k):
        o.append(B(cx - w / 2, 24, w, 28, k, name, [], ts=11.5, a="middle"))
        o.append(L(cx, 52, cx, 214, "g", dash=True))
    def msg(x1, x2, y, label, c, cls, dash=False):
        o.append(A(x1, y, x2 + (-3 if x2 > x1 else 3), y, c, dash=dash))
        lx = min(x1, x2) + (8 if x2 > x1 else 16)
        o.append(T(lx, y - 5, label, cls, 10, 600, mono=True))
    # o‘qish
    I, Rd, Pg = 45, 205, 350
    head(I, 90, "Ilova", "bw"); head(Rd, 90, "Redis", "bT"); head(Pg, 100, "PostgreSQL", "bB")
    msg(I, Rd, 74, "1 GET key", "m", "d-t")
    msg(Rd, I, 100, "hit: JSON → javob", "t", "d-tt", dash=True)
    msg(Rd, I, 126, "miss: null", "c", "d-tc", dash=True)
    msg(I, Pg, 152, "2 og‘ir SELECT", "b", "d-tb")
    msg(Pg, I, 178, "natija", "b", "d-tb", dash=True)
    msg(I, Rd, 204, "3 SET key … EX 300+jitter", "t", "d-tt")
    # yozish
    I2, Pg2, Rd2 = 478, 578, 652
    head(I2, 76, "Ilova", "bw"); head(Pg2, 84, "PostgreSQL", "bB"); head(Rd2, 56, "Redis", "bT")
    msg(I2, Pg2, 74, "1 UPDATE", "b", "d-tb")
    msg(Pg2, I2, 100, "COMMIT", "b", "d-tb", dash=True)
    msg(I2, Rd2, 126, "2 DEL key", "t", "d-tt")
    o.append(T(440, 160, "Tartib: avval COMMIT, keyin DEL.", "d-tc", 10.4, 700))
    o.append(T(440, 177, "Teskarisida orada kelgan o‘qish eski", "d-m", 10))
    o.append(T(440, 192, "qatorni keshga qaytarib yozadi.", "d-m", 10))
    o.append(R(0, 226, 680, 54, "z"))
    o.append(T(12, 247, "Kalit so‘rovni to‘liq aniqlaydi: taskflow:org:{org}:project:{id}:stats:v1 — tenant, parametrlar, versiya.", "d-t", 10.6, 600))
    o.append(T(12, 266, "TTL — xavfsizlik to‘ri: DEL unutilsa ham ma’lumot ko‘pi bilan TTL qadar eskiradi.", "d-m", 10.4))
    return svg(680, 284, "".join(o), "Cache-aside: o‘qish va yozish ketma-ketligi")


@dg
def rate_limits():
    o = []
    W = 210
    titles = [("Belgilangan oyna", "INCR rl:u:{oyna} + EXPIRE"), ("Siljuvchi oyna jurnali", "ZSET: bal = vaqt"), ("Token bucket", "tokens + oxirgi vaqt")]
    for i, (t, s) in enumerate(titles):
        x = i * (W + 25)
        o.append(T(x, 14, t, "d-h", 12, 700))
        o.append(T(x, 30, s, "d-m", 10, mono=True))
    # fixed window: two windows, burst at boundary
    x0, y0 = 0, 44
    o.append(R(x0, y0, W, 96, "z"))
    o.append(L(x0 + W / 2, y0 + 4, x0 + W / 2, y0 + 92, "g", dash=True))
    o.append(T(x0 + 8, y0 + 16, "oyna 1 (limit 5)", "d-m", 9.6))
    o.append(T(x0 + W / 2 + 8, y0 + 16, "oyna 2", "d-m", 9.6))
    for j in range(5):
        o.append(C(x0 + W / 2 - 12 - j * 11, y0 + 60, 4.5, "bB"))
        o.append(C(x0 + W / 2 + 12 + j * 11, y0 + 60, 4.5, "bB"))
    o.append(T(x0 + W / 2, y0 + 86, "chegarada 1 soniyada 10 ta", "d-tc", 9.6, 600, a="middle"))
    # sliding log
    x0 = W + 25
    o.append(R(x0, y0, W, 96, "z"))
    o.append(R(x0 + 70, y0 + 34, 132, 40, "bt"))
    o.append(T(x0 + 136, y0 + 28, "oxirgi 10 s", "d-tt", 9.6, 600, a="middle"))
    for j, (dx, k) in enumerate([(18, "bn"), (40, "bn"), (88, "bT"), (128, "bT"), (176, "bT")]):
        o.append(C(x0 + dx, y0 + 54, 4.5, k))
    o.append(T(x0 + 8, y0 + 86, "eskilar o‘chadi; ZCARD < limit", "d-m", 9.2))
    # token bucket
    x0 = 2 * (W + 25)
    o.append(R(x0, y0, W, 96, "z"))
    o.append(P(f"M{x0 + 70},{y0 + 20} L{x0 + 80},{y0 + 68} L{x0 + 130},{y0 + 68} L{x0 + 140},{y0 + 20}", "t", arrow=False))
    for j in range(4):
        o.append(C(x0 + 96 + (j % 2) * 18, y0 + 58 - (j // 2) * 13, 5, "bT"))
    o.append(T(x0 + 150, y0 + 30, "+r token/s", "d-tt", 9.6, 600))
    o.append(T(x0 + 150, y0 + 46, "sig‘im b", "d-m", 9.6))
    o.append(T(x0 + 8, y0 + 86, "so‘rov = 1 token; yo‘q bo‘lsa 429", "d-m", 9.2))
    pros = [("1 kalit, juda oddiy", "chegarada 2× portlash"), ("aniq", "har so‘rov — 1 a’zo"), ("portlash + o‘rtacha tezlik", "atomar skript kerak")]
    for i, (p, c) in enumerate(pros):
        x = i * (W + 25)
        o.append(T(x, 160, "+ " + p, "d-tt", 10.4, 600))
        o.append(T(x, 178, "− " + c, "d-tc", 10.4, 600))
    return svg(680, 186, "".join(o), "Rate limit algoritmlari")


@dg
def job_lifecycle():
    o = []
    o.append(B(0, 50, 104, 46, "bw", "Producer", ["queue.add()"], ts=11.5, ss=9.8))
    o.append(A(105, 73, 138, 73, "m"))
    o.append(B(140, 50, 110, 46, "bB", "waiting", ["prioritized"], ts=12, ss=9.8, mono=True))
    o.append(A(251, 73, 296, 73, "b"))
    o.append(T(274, 66, "oldi", "d-m", 9.4, a="middle"))
    o.append(B(298, 50, 110, 46, "bT", "active", ["processor(job)"], ts=12, ss=9.8, mono=True))
    o.append(A(409, 62, 520, 34, "t"))
    o.append(T(436, 38, "qaytardi", "d-tt", 9.8, 600))
    o.append(B(522, 12, 158, 42, "bt", "completed", ["returnvalue"], ts=12, ss=9.8, mono=True))
    o.append(A(409, 86, 520, 112, "c"))
    o.append(T(522, 152, "xato: urinishlar tugadi", "d-tc", 9.8, 600))
    o.append(T(522, 166, "yoki UnrecoverableError", "d-tc", 9.8, 600))
    o.append(B(522, 92, 158, 42, "bc", "failed", ["failedReason · DLQ"], ts=12, ss=9.8, mono=True))
    # retry loop
    o.append(P("M353,97 C 353,150 300,168 252,168", "c", dash=True))
    o.append(B(140, 150, 110, 40, "ba", "delayed", ["backoff kutadi"], ts=12, ss=9.6, mono=True))
    o.append(P("M195,149 L195,99", "m", dash=True))
    o.append(T(262, 186, "xato, urinish qoldi", "d-tc", 9.6, 600))
    o.append(T(202, 128, "vaqti keldi", "d-m", 9.4))
    o.append(P("M52,97 C 52,170 90,170 138,170", "m", dash=True))
    o.append(T(0, 140, "opts.delay", "d-m", 9.4, mono=True))
    # stalled
    o.append(P("M330,49 C 330,20 230,20 220,49", "m", dash=True))
    o.append(T(232, 22, "stalled → qayta", "d-m", 9.4))
    o.append(R(0, 206, 680, 58, "z"))
    o.append(T(12, 227, "Har o‘tish atomar (Redis’da Lua, PostgreSQL’da tranzaksiya). Worker yiqilsa, qulf muddati tugagach vazifa", "d-t", 10.6, 600))
    o.append(T(12, 245, "boshqa worker’ga qayta beriladi — bitta vazifa ikki marta bajarilishi mumkin (at-least-once).", "d-t", 10.6, 600))
    return svg(680, 268, "".join(o), "BullMQ vazifasining hayot sikli")


@dg
def outbox():
    o = [T(0, 14, "Dual write — ikki tizim, ikki xil natija", "d-h", 12, 700), T(360, 14, "Outbox — bitta tranzaksiya", "d-h", 12, 700)]
    o.append(B(0, 28, 90, 40, "bw", "API", [], ts=12, a="middle"))
    o.append(B(170, 24, 140, 40, "bB", "PostgreSQL", ["COMMIT ✓"], ts=11.5, ss=9.6))
    o.append(B(170, 92, 140, 40, "bT", "Redis navbat", ["add ✗ (uzildi)"], ts=11.5, ss=9.6))
    o.append(A(91, 44, 168, 44, "b"))
    o.append(A(91, 56, 168, 110, "c", dash=True))
    o.append(T(0, 150, "Vazifa saqlandi, hodisa yo‘q — email hech qachon", "d-tc", 10.2, 600))
    o.append(T(0, 166, "ketmaydi. Teskari tartibda — yo‘q vazifa haqida hodisa.", "d-tc", 10.2, 600))
    # outbox side
    o.append(B(360, 28, 60, 40, "bw", "API", [], ts=12, a="middle"))
    o.append(R(440, 22, 240, 82, "z"))
    o.append(T(450, 38, "BEGIN … COMMIT", "d-tb", 10, 700, mono=True))
    o.append(B(450, 46, 104, 50, "bB", "tasks", ["INSERT"], ts=11.5, ss=9.6, mono=True))
    o.append(B(566, 46, 104, 50, "bB", "outbox", ["INSERT hodisa"], ts=11.5, ss=9.6, mono=True))
    o.append(A(421, 50, 448, 60, "b"))
    o.append(B(450, 132, 104, 40, "ba", "Relay", ["SKIP LOCKED"], ts=11.5, ss=9.4))
    o.append(B(576, 132, 104, 40, "bT", "Navbat", ["jobId outbox-{id}"], ts=11.5, ss=9.2))
    o.append(P("M600,97 C 600,116 520,112 510,130", "m"))
    o.append(T(608, 120, "o‘qish", "d-m", 9.4))
    o.append(A(555, 152, 574, 152, "t"))
    o.append(T(360, 196, "Relay yiqilsa — qayta yuboradi (at-least-once):", "d-t", 10.2, 600))
    o.append(T(360, 212, "iste’molchi idempotent bo‘lishi shart.", "d-t", 10.2, 600))
    o.append(R(0, 226, 680, 40, "z"))
    o.append(T(12, 250, "pg-boss: vazifa o‘zi bazada → boss.send(..., { db: fromPrisma(tx) }) o‘sha tranzaksiyada — outbox kerak emas.", "d-t", 10.6, 600))
    return svg(680, 270, "".join(o), "Dual write va transactional outbox")


@dg
def docker_layers():
    o = [T(0, 14, "Dockerfile", "d-h", 12, 700), T(300, 14, "1-build: hammasi quriladi", "d-h", 12, 700), T(500, 14, "2-build: faqat src o‘zgardi", "d-h", 12, 700)]
    rows = [("FROM node:26-alpine", "asos"), ("COPY package*.json ./", "~1 KB"), ("RUN npm ci", "~250 MB"), ("COPY src ./src", "~2 MB"), ("RUN npm run build", "~5 MB")]
    for i, (cmd, size) in enumerate(rows):
        y = 26 + i * 36
        o.append(B(0, y, 270, 30, "bw", cmd, [], ts=10.8, tw=600, mono=True))
        o.append(T(262, y + 19, size, "d-m", 9.4, a="end"))
        o.append(B(300, y, 170, 30, "bB", "quriladi", [], ts=10.4, a="middle"))
        cached = i < 3
        o.append(B(500, y, 180, 30, "bt" if cached else "bc", "keshdan ✓" if cached else "qayta quriladi", [], ts=10.4, a="middle", tw=700))
    o.append(P("M690,140 C 700,140 700,166 690,170", "c", arrow=False))
    o.append(R(0, 214, 680, 58, "z"))
    o.append(T(12, 235, "Bir qatlam o‘zgarsa — undan keyingi hammasi qayta quriladi. Shuning uchun kamdan-kam o‘zgaradigan", "d-t", 10.6, 600))
    o.append(T(12, 253, "bog‘liqliklar yuqorida, kod pastda; npm keshi --mount=type=cache bilan build’lar orasida saqlanadi.", "d-t", 10.6, 600))
    return svg(680, 276, "".join(o), "Docker qatlamlari va build keshi")


@dg
def compose_stack():
    o = []
    o.append(R(0, 0, 680, 70, "z"))
    o.append(T(12, 18, "frontend tarmog‘i", "d-m", 10, 700))
    o.append(R(0, 86, 680, 126, "ba"))
    o.append(T(12, 104, "backend tarmog‘i · internal: true — internetga chiqmaydi", "d-m", 10, 700))
    o.append(B(20, 26, 130, 36, "bw", "Brauzer", ["127.0.0.1:8080"], ts=11.5, ss=9.4))
    o.append(A(151, 44, 198, 44, "m"))
    o.append(B(200, 26, 120, 36, "bw", "web", ["nginx · :80"], ts=11.5, ss=9.4, mono=True))
    o.append(A(321, 44, 378, 44, "b"))
    o.append(T(326, 38, "/api", "d-tb", 9.4, 600))
    o.append(B(380, 26, 130, 92, "bB", "api", ["NestJS · :3000", "healthcheck", "init: true"], ts=12, ss=9.4, mono=True))
    o.append(B(540, 120, 130, 40, "bT", "worker", ["BullMQ"], ts=11.5, ss=9.4, mono=True))
    o.append(B(200, 120, 120, 40, "bc", "migrate", ["bir martalik"], ts=11.5, ss=9.4, mono=True))
    o.append(B(200, 166, 150, 40, "bB", "db", ["postgres:18 · healthy"], ts=11.5, ss=9.4, mono=True))
    o.append(B(400, 166, 130, 40, "bT", "redis", ["redis:8 · healthy"], ts=11.5, ss=9.4, mono=True))
    o.append(A(445, 119, 445, 164, "t"))
    o.append(A(400, 119, 330, 165, "b"))
    o.append(A(560, 161, 532, 180, "t"))
    o.append(P("M260,161 L260,164", "c", arrow=False))
    o.append(P("M321,140 C 350,140 360,110 378,104", "c", dash=True))
    o.append(T(326, 132, "completed ✓", "d-tc", 9.2, 600))
    o.append(B(20, 228, 150, 34, "bw", "volume: pgdata", [], ts=10.4, mono=True, tw=600))
    o.append(B(190, 228, 160, 34, "bw", "volume: redisdata", [], ts=10.4, mono=True, tw=600))
    o.append(P("M95,227 C 95,212 200,214 230,207", "m", dash=True, arrow=False))
    o.append(P("M270,227 C 300,214 420,214 450,207", "m", dash=True, arrow=False))
    o.append(T(370, 242, "Ishga tushish: db, redis healthy → migrate", "d-t", 10.2, 600))
    o.append(T(370, 258, "completed → api healthy → web", "d-t", 10.2, 600))
    return svg(680, 268, "".join(o), "TaskFlow Compose: servislar, tarmoqlar, bog‘liqliklar")


@dg
def reverse_proxy():
    o = []
    o.append(B(0, 40, 110, 56, "bw", "Brauzer", ["https://taskflow.uz"], ts=12, ss=9.4))
    o.append(A(111, 68, 168, 68, "m"))
    o.append(T(116, 60, "TLS", "d-m", 9.6, 700))
    o.append(R(170, 6, 230, 154, "ba"))
    o.append(T(182, 26, "nginx (80/443)", "d-h", 12, 700))
    for i, t in enumerate(["TLS’ni ochish, HTTP/2–3", "gzip, kesh header’lari", "rate limit, hajm chegarasi", "xavfsizlik header’lari", "location bo‘yicha tanlash"]):
        o.append(T(184, 48 + i * 20, "• " + t, "d-t", 10.4, 600))
    o.append(A(401, 46, 470, 30, "m"))
    o.append(T(404, 64, "/assets/, /", "d-m", 9, mono=True))
    o.append(B(472, 6, 208, 46, "bw", "Statik fayllar", ["/usr/share/nginx/html (Vite dist)"], ts=11.5, ss=9.2))
    o.append(A(401, 96, 470, 104, "b"))
    o.append(T(410, 92, "/api/", "d-tb", 9.6, 700, mono=True))
    o.append(B(472, 78, 208, 56, "bB", "upstream taskflow_api", ["api:3000 · api-2:3000", "keepalive"], ts=11, ss=9.2, mono=True))
    o.append(A(401, 140, 470, 150, "t"))
    o.append(T(410, 158, "/ws/", "d-tt", 9.6, 700, mono=True))
    o.append(B(472, 140, 208, 34, "bT", "WebSocket: Upgrade", [], ts=10.8, mono=True))
    o.append(R(0, 186, 680, 60, "z"))
    o.append(T(12, 207, "Ilova faqat ichki tarmoqda, oddiy HTTP’da ishlaydi; mijoz IP’si X-Forwarded-For orqali keladi —", "d-t", 10.6, 600))
    o.append(T(12, 225, "ilova trust proxy’ni faqat nginx manzili uchun yoqadi. Bitta origin: CORS kerak emas.", "d-t", 10.6, 600))
    return svg(680, 250, "".join(o), "Reverse proxy: so‘rov yo‘li")


@dg
def nginx_location():
    o = []
    steps = [("1", "= aniq moslik?", "ha → shu location", "bB"), ("2", "eng uzun prefiks", "eslab qolinadi", "bw"),
             ("3", "u ^~ bilanmi?", "ha → shu, regex’siz", "bB"), ("4", "regex’lar", "fayl tartibida; 1-mosi", "bT"),
             ("5", "hech biri mos emas", "→ 2-qadamdagi prefiks", "bw")]
    for i, (n, t, s, k) in enumerate(steps):
        x = i * 137
        o.append(B(x, 10, 127, 56, k, t, [s], ts=11, ss=9.4))
        o.append(C(x + 10, 10, 9, "bn", n, size=10))
        if i < 4:
            o.append(A(x + 128, 38, x + 136, 38, "m"))
    o.append(T(0, 96, "Misol:", "d-h", 11, 700))
    cfg = ["location = /healthz", "location /api/", "location ^~ /assets/", "location ~* \\.(png|svg)$", "location /"]
    for i, c in enumerate(cfg):
        o.append(B(0, 104 + i * 26, 210, 22, "bw", c, [], ts=10, tw=600, mono=True))
    reqs = [("/healthz", "= /healthz", "aniq"), ("/api/tasks", "/api/", "eng uzun prefiks"), ("/assets/logo.png", "^~ /assets/", "regex tekshirilmaydi"),
            ("/img/a.png", "~* \\.(png|svg)$", "regex prefiks / dan ustun"), ("/projects/42", "/", "faqat / mos")]
    o.append(T(240, 96, "So‘rov → tanlangan location", "d-h", 11, 700))
    for i, (u, l, why) in enumerate(reqs):
        y = 104 + i * 26
        o.append(T(240, y + 15, u, "d-tb", 10.2, 600, mono=True))
        o.append(T(370, y + 15, "→ " + l, "d-t", 10.2, 700, mono=True))
        o.append(T(530, y + 15, why, "d-m", 9.6))
    return svg(680, 238, "".join(o), "nginx location tanlash tartibi")


@dg
def cicd_pipeline():
    o = []
    o.append(B(0, 30, 92, 46, "bw", "PR / push", ["git push"], ts=11.5, ss=9.4))
    o.append(A(93, 53, 112, 53, "m"))
    o.append(R(114, 6, 190, 150, "z"))
    o.append(T(124, 24, "CI — parallel job’lar", "d-h", 11, 700))
    for i, (t, k) in enumerate([("lint · typecheck", "bw"), ("test + PostgreSQL, Redis", "bB"), ("web build", "bw"), ("e2e (Playwright)", "bw")]):
        o.append(B(124, 32 + i * 30, 170, 24, k, t, [], ts=10.2, tw=600))
    o.append(A(305, 80, 326, 80, "m"))
    o.append(T(306, 72, "main", "d-m", 9.2, 700))
    o.append(B(328, 54, 112, 52, "bT", "image’lar", ["GHCR · sha-3f2a…", "SBOM, provenance"], ts=11.5, ss=9.2))
    o.append(A(441, 80, 462, 80, "m"))
    o.append(B(464, 30, 96, 44, "ba", "staging", ["avtomatik"], ts=11.5, ss=9.4))
    o.append(B(464, 88, 96, 44, "bc", "production", ["tasdiq bilan"], ts=11.5, ss=9.4))
    o.append(A(512, 75, 512, 86, "m"))
    o.append(B(578, 58, 102, 50, "bw", "health check", ["✗ → orqaga", "qaytish"], ts=11, ss=9.4))
    o.append(A(561, 110, 576, 92, "m"))
    o.append(R(0, 170, 680, 56, "z"))
    o.append(T(12, 191, "Bitta commit → bitta image → hamma muhit. Muhitlar faqat env bilan farqlanadi; ✗ bo‘lgan PR merge qilinmaydi,", "d-t", 10.4, 600))
    o.append(T(12, 209, "deploy navbatda (bekor qilinmaydi), orqaga qaytish — oldingi SHA bilan qayta deploy.", "d-t", 10.4, 600))
    return svg(680, 230, "".join(o), "CI/CD pipeline")


@dg
def deploy_flow():
    o = []
    steps = [("1", "docker compose pull", "sha-NEW image’lar", "bw"), ("2", "run --rm migrate", "orqaga mos (expand)", "ba"),
             ("3", "up -d", "yangi konteynerlar", "bB"), ("4", "/health/ready", "30 × 2 s", "bT")]
    for i, (n, t, s, k) in enumerate(steps):
        x = i * 150
        o.append(B(x, 16, 136, 52, k, t, [s], ts=11, ss=9.4, mono=i != 1 or True))
        o.append(C(x + 10, 16, 9, "bn", n, size=10))
        if i < 3:
            o.append(A(x + 137, 42, x + 148, 42, "m"))
    o.append(B(600, 16, 80, 52, "bt", "✓ tayyor", [], ts=12, a="middle"))
    o.append(A(587, 42, 598, 42, "t"))
    o.append(P("M520,69 C 520,110 300,110 290,96", "c", dash=True))
    o.append(B(170, 92, 220, 40, "bc", "✗ → deploy sha-OLD", ["workflow_dispatch · migratsiya qolmaydi"], ts=11, ss=9.2))
    o.append(R(0, 150, 680, 58, "z"))
    o.append(T(12, 171, "Migratsiya orqaga qaytmaydi: shuning uchun u eski kod bilan ham ishlay oladigan bo‘lishi kerak", "d-t", 10.4, 600))
    o.append(T(12, 189, "(ustun qo‘shish — ha; qayta nomlash yoki o‘chirish — keyingi relizda, expand → contract).", "d-t", 10.4, 600))
    return svg(680, 212, "".join(o), "Deploy ketma-ketligi va orqaga qaytish")


@dg
def observability_stack():
    o = []
    o.append(R(0, 0, 190, 168, "z"))
    o.append(T(12, 20, "TaskFlow ilovasi", "d-h", 11.5, 700))
    for i, (t, s) in enumerate([("pino", "JSON loglar → stdout"), ("prom-client / OTel", "/metrics"), ("OpenTelemetry SDK", "span’lar → OTLP"), ("Sentry SDK", "xatolar, release")]):
        o.append(B(10, 30 + i * 34, 170, 28, "bw", t, [s], ts=10.4, ss=8.8))
    o.append(A(191, 47, 236, 60, "m"))
    o.append(A(191, 81, 236, 72, "m"))
    o.append(A(191, 115, 236, 84, "m"))
    o.append(B(238, 46, 130, 52, "ba", "OTel Collector", ["yoki Grafana Alloy", "filtr · namunalash"], ts=11, ss=9))
    o.append(A(369, 56, 410, 22, "m"))
    o.append(A(369, 72, 410, 72, "m"))
    o.append(A(369, 88, 410, 122, "m"))
    o.append(B(412, 4, 120, 38, "bB", "Loki", ["loglar"], ts=11, ss=9))
    o.append(B(412, 53, 120, 38, "bB", "Prometheus", ["metrikalar"], ts=11, ss=9))
    o.append(B(412, 102, 120, 38, "bB", "Tempo", ["treyslar"], ts=11, ss=9))
    o.append(A(533, 23, 560, 60, "b"))
    o.append(A(533, 72, 560, 72, "b"))
    o.append(A(533, 121, 560, 84, "b"))
    o.append(B(562, 46, 118, 52, "bT", "Grafana", ["dashboard’lar", "log ↔ treys"], ts=11.5, ss=9))
    o.append(B(562, 150, 118, 34, "bc", "Alertmanager", ["page / ticket"], ts=10.6, ss=8.8))
    o.append(P("M532,86 C 552,110 552,150 560,163", "c", dash=True))
    o.append(A(180, 147, 236, 160, "m"))
    o.append(B(238, 146, 130, 38, "bc", "Sentry", ["guruhlangan xatolar"], ts=11, ss=9))
    o.append(R(0, 196, 680, 40, "z"))
    o.append(T(12, 220, "Bog‘lovchi: reqId va trace_id har logda — metrikadan treysga, treysdan shu so‘rov loglariga bir bosishda.", "d-t", 10.4, 600))
    return svg(680, 240, "".join(o), "Kuzatuv tizimi")


@dg
def slo_burn():
    o = []
    X0, Y0, W, H = 40, 16, 600, 150
    o.append(L(X0, Y0 + H, X0 + W, Y0 + H, "g"))
    o.append(L(X0, Y0, X0, Y0 + H, "g"))
    o.append(T(X0 - 6, Y0 + 6, "100%", "d-m", 9, a="end"))
    o.append(T(X0 - 6, Y0 + H, "0", "d-m", 9, a="end"))
    o.append(T(X0 + W, Y0 + H + 16, "30 kun", "d-m", 9.4, a="end"))
    o.append(T(X0, Y0 + H + 16, "oy boshi", "d-m", 9.4))
    o.append(P(f"M{X0},{Y0} L{X0 + W},{Y0 + H}", "m", dash=True, arrow=False))
    o.append(T(X0 + 430, Y0 + 84, "burn rate 1 — byudjet", "d-m", 9.6))
    o.append(T(X0 + 430, Y0 + 98, "aynan 30 kunda tugaydi", "d-m", 9.6))
    o.append(P(f"M{X0},{Y0} L{X0 + 200},{Y0 + 26} L{X0 + 232},{Y0 + 104} L{X0 + 420},{Y0 + 128}", "c", arrow=False))
    o.append(T(X0 + 246, Y0 + 36, "hodisa: 1 soatda byudjetning 2%", "d-tc", 10, 700))
    o.append(T(X0 + 246, Y0 + 50, "burn rate 14,4 → page", "d-tc", 10, 700))
    o.append(T(X0 + 330, Y0 + 146, "qolgan byudjet", "d-tc", 9.6, 600))
    o.append(R(0, 196, 680, 44, "z"))
    o.append(T(12, 214, "SLO 99,9%: byudjet = 0,1% so‘rov. Burn rate = xato ulushi / 0,001. Alert: 1h va 5m > 14,4 → page;", "d-t", 10.4, 600))
    o.append(T(12, 230, "6h va 30m > 6 → ticket. Ikki oyna: tez o‘chadi va bir martalik sakrashga uyg‘otmaydi.", "d-t", 10.4, 600))
    return svg(680, 244, "".join(o), "Xato byudjeti va burn rate")


DATA_ROWS = [
    ("2025-09", ["PostgreSQL 18"], ["GHA: YAML anchor’lar"], ["Shai-Hulud (npm)"]),
    ("2025-10", ["Valkey 9.0"], ["pino 10"], ["RediShell (Redis Lua RCE)"]),
    ("2025-11", ["Prisma 7 (Rust’siz)", "Redis 8.4 · pg-boss 12"], ["Docker Engine 29"], ["Shai-Hulud 2.0"]),
    ("2025-12", [], ["Compose v5", "nginx 1.29.4 (proxy HTTP/2)"], ["LE: 90 → 45 kun rejasi"]),
    ("2026-01", [], ["GHA: narx −39%, case()"], []),
    ("2026-02", ["Redis 8.6 (XADD IDMP)"], [], []),
    ("2026-03", [], ["Docker action’lari (node24)", "GHA: cron timezone"], []),
    ("2026-04", [], ["nginx 1.30 stable", "Grafana 13"], []),
    ("2026-05", ["Redis 8.8 · Valkey 9.1"], ["nginx 1.31"], ["LE: 45 kun (ixtiyoriy)"]),
    ("2026-06", [], ["checkout v7", "GHA: parallel qadamlar"], []),
    ("2026-07", ["BullMQ 6 (PG backend)"], ["setup-node v7"], []),
    ("2026-09", [], ["Sentry 11"], ["GHA execution protections"]),
    ("2026-10", [], ["ubuntu-latest → 26.04", "OTel JS 3.0"], ["nginx CVE’lari"]),
    ("2026-11", ["PostgreSQL 19", "Redis 8.12"], ["Docker 29.10"], ["PG 14 · Prisma 6 — EOL", "PG 18.7 (CVE’lar)"]),
    ("2026-12", [], [], ["Accelerate yopildi", "pull_request_target o‘chiq"]),
]


@dg
def data_news_timeline():
    lanes = [(96, 196, "Ma’lumotlar", "bb", "d-tb", "b"), (300, 176, "DevOps va kuzatuv", "bt", "d-tt", "t"),
             (484, 196, "Xavfsizlik va qo‘llab-quvvatlash", "bc", "d-tc", "c")]
    o = []
    for x, w, t, k, tc, _ in lanes:
        o.append(B(x, 0, w, 26, k, None, []))
        o.append(T(x + 10, 17, t, tc, 11, 700))
    y = 36
    body = []
    for month, *cells in DATA_ROWS:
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
    return svg(680, y, "".join(o), "Ma’lumotlar va DevOps: 2025–2026 xronologiyasi")
