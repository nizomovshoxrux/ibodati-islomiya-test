"""4-tom diagrammalari: AI Engineering."""
from diagrams import dg, svg, T, B, A, P, L, R, C


@dg
def llm_loop():
    o = [T(0, 14, "Avtoregressiv generatsiya: har qadamda bitta token", "d-h", 12, 700)]
    toks = ["Vazifa", "ni", " ertaga", " soat", " 10", " gacha"]
    x = 0
    for i, t in enumerate(toks):
        w = 16 + len(t) * 7.2
        o.append(B(x, 28, w, 26, "bw" if i < 5 else "bt", t.replace(" ", "·"), [], ts=11, a="middle", mono=True, tw=600))
        x += w + 4
    o.append(T(680, 14, "kontekst: prompt + shu paytgacha yozilgan tokenlar", "d-m", 10, a="end"))
    o.append(A(150, 58, 150, 84, "m"))
    o.append(B(60, 86, 180, 46, "bB", "Model (transformer)", ["butun kontekstga qaraydi"], ts=12, ss=9.8, a="middle"))
    o.append(A(240, 109, 284, 109, "m"))
    # distribution
    o.append(T(290, 80, "Keyingi token ehtimollari", "d-h", 11, 700))
    probs = [("·tugat", 0.46), ("·yubor", 0.21), ("·bajar", 0.14), ("·Malika", 0.06), ("…", 0.13)]
    for i, (t, pr) in enumerate(probs):
        y = 90 + i * 17
        o.append(T(290, y + 11, t, "d-t", 10, 600, mono=True))
        o.append(R(360, y + 2, 200 * pr, 11, "bT" if i == 0 else "bt", 2))
        o.append(T(366 + 200 * pr, y + 11, f"{pr:.2f}", "d-m", 9.4))
    o.append(A(560, 99, 600, 99, "t"))
    o.append(B(604, 84, 76, 30, "bt", "tanlash", [], ts=11, a="middle"))
    o.append(P(f"M642,84 C 642,44 560,41 {x + 4},41", "t", dash=True))
    o.append(T(x + 12, 66, "kontekst oxiriga qo‘shiladi", "d-tt", 10, 600))
    o.append(T(0, 192, "Sikl to‘xtaguncha takrorlanadi: model “tugadi” desa (end_turn), stop_sequence uchrasa yoki max_tokens ga yetsa.", "d-tt", 10.4, 600))
    o.append(R(0, 204, 680, 58, "z"))
    o.append(T(12, 225, "Model “bilmaydi” — ehtimoliy davom ettiradi: ishonchli ohangdagi noto‘g‘ri matn (gallyutsinatsiya) shu yerdan.", "d-t", 10.6, 600))
    o.append(T(12, 244, "Chiqish tokenlari ketma-ket yaratiladi — shuning uchun ular kirishdan qimmat va sekin; oqim (streaming) shu sababli kerak.", "d-m", 10.2))
    return svg(680, 266, "".join(o), "LLM keyingi tokenni ehtimollar asosida tanlab, matnni bittalab yaratadi")


@dg
def context_budget():
    o = [T(0, 14, "Bitta so‘rovning kontekst oynasi (1M token)", "d-h", 12, 700)]
    parts = [("tools", 52, "bn", "ta’riflar"), ("system", 64, "bB", "qoidalar"), ("hujjatlar", 120, "bT", "RAG, fayllar"),
             ("tarix", 112, "bw", "oldingi xabarlar"), ("savol", 52, "bC", "user"), ("thinking", 70, "ba", "o‘ylash"), ("javob", 70, "bt", "matn")]
    x = 0
    for name, w, k, sub in parts:
        o.append(B(x, 26, w - 2, 44, k, name, [sub], ts=11, ss=9, a="middle"))
        x += w
    o.append(L(0, 80, 398, 80, "b"))
    o.append(L(400, 80, 538, 80, "c"))
    o.append(T(0, 96, "kirish (input_tokens + kesh)", "d-tb", 10.4, 700))
    o.append(T(404, 96, "chiqish (output_tokens)", "d-ta", 10.4, 700))
    o.append(R(548, 26, 132, 44, "z", 6))
    o.append(T(614, 44, "bo‘sh joy", "d-m", 10, 600, a="middle"))
    o.append(T(614, 60, "(jami 1M gacha)", "d-m", 9.4, a="middle"))
    rows = [
        ("Tartib", "statik qism oldinda (tools → system → hujjatlar) — prompt kesh shuni qayta ishlatadi"),
        ("Holatsizlik", "har so‘rovda butun tarix qayta yuboriladi: 20-xabarda 1–19 ham to‘lanadi"),
        ("Chiqish", "thinking ham chiqish tokeni: max_tokens = thinking + javob uchun joy"),
        ("Chegara", "oyna to‘lsa — stop_reason: model_context_window_exceeded"),
    ]
    for i, (a, b) in enumerate(rows):
        y = 124 + i * 22
        o.append(T(0, y, a, "d-h", 10.6, 700))
        o.append(T(92, y, b, "d-t", 10.6))
    return svg(680, 210, "".join(o), "Kontekst oynasi qanday to‘ladi")


@dg
def api_proxy():
    o = [T(0, 14, "So‘rov yo‘li", "d-h", 12, 700)]
    o.append(B(0, 40, 130, 70, "bw", "Brauzer (Vue)", ["kalit yo‘q", "fetch /api/ai/…"], ts=12, ss=9.6, a="middle"))
    o.append(A(130, 64, 196, 64, "b"))
    o.append(T(136, 58, "JWT", "d-tb", 9.6, 700, mono=True))
    o.append(A(196, 88, 130, 88, "t", dash=True))
    o.append(T(140, 104, "SSE oqim", "d-tt", 9.6, 600))
    o.append(R(198, 22, 270, 132, "zb", 10))
    o.append(T(210, 40, "TaskFlow API (NestJS)", "d-h", 12, 700))
    steps = [("1", "auth, ruxsat, limit (foydalanuvchi)"), ("2", "prompt + kontekst yig‘ish"), ("3", "AiService → SDK"), ("4", "javobni tekshirish, log, xarajat")]
    for i, (n, t) in enumerate(steps):
        y = 58 + i * 23
        o.append(C(220, y, 8, "bB", n, size=9.5))
        o.append(T(234, y + 4, t, "d-t", 10.4, 600))
    o.append(A(468, 64, 540, 64, "b"))
    o.append(T(474, 58, "x-api-key", "d-tb", 9.6, 700, mono=True))
    o.append(A(540, 88, 468, 88, "t", dash=True))
    o.append(T(474, 104, "javob, SSE", "d-tt", 9.6, 600))
    o.append(B(542, 40, 138, 70, "bT", "Claude API", ["api.anthropic.com", "/v1/messages"], ts=12, ss=9.6, a="middle"))
    o.append(B(240, 170, 190, 40, "bw", "PostgreSQL", ["suhbatlar, usage, audit"], ts=11, ss=9.4, a="middle"))
    o.append(A(335, 154, 335, 168, "m"))
    o.append(B(452, 170, 150, 40, "bw", "Redis / navbat", ["limitlar, uzun ishlar"], ts=11, ss=9.4, a="middle"))
    o.append(P("M440,154 C 460,160 500,160 520,168", "m"))
    o.append(R(0, 224, 680, 54, "z"))
    o.append(T(12, 245, "Kalit faqat serverda (muhit o‘zgaruvchisi). Brauzerga tushgan kalitni har kim DevTools’da ko‘radi va hisobingizdan ishlatadi.", "d-t", 10.6, 600))
    o.append(T(12, 264, "Backend — nazorat nuqtasi: kim, qancha, qaysi model, qaysi prompt versiyasi; foydalanuvchi limitlari va audit shu yerda.", "d-m", 10.2))
    return svg(680, 282, "".join(o), "Brauzer → TaskFlow API → Claude API: kalit va nazorat backend’da")


@dg
def stream_events():
    o = [T(0, 14, "messages.stream(): SSE hodisalari ketma-ketligi", "d-h", 12, 700)]
    ev = [("message_start", "id, model, usage.input_tokens", "bB"),
          ("content_block_start [0]", "thinking", "ba"),
          ("content_block_delta", "signature_delta", "ba"),
          ("content_block_stop [0]", "", "ba"),
          ("content_block_start [1]", "text", "bT"),
          ("content_block_delta × N", "text_delta: “Ertaga”, “ soat 10”…", "bt"),
          ("content_block_stop [1]", "", "bT"),
          ("message_delta", "stop_reason, usage.output_tokens", "bB"),
          ("message_stop", "", "bB")]
    for i, (n, s, k) in enumerate(ev):
        y = 26 + i * 25
        o.append(B(0, y, 186, 21, k, n, [], ts=10, a="start", mono=True, tw=600))
        if s:
            o.append(T(194, y + 14.5, s, "d-m", 9.8, mono=s.startswith(("id", "thinking", "signature", "text", "stop"))))
    x0 = 430
    o.append(T(x0, 36, "SDK yordamchisi qo‘shimcha beradi:", "d-h", 11, 700))
    helpers = [("on('text', (delta, snapshot))", "har matn bo‘lagi"), ("on('inputJson', …)", "tool kirishi bo‘lak-bo‘lak"),
               ("on('contentBlock', b)", "blok tugadi"), ("await finalMessage()", "to‘liq Message"),
               ("abort()", "foydalanuvchi to‘xtatdi")]
    for i, (a, b) in enumerate(helpers):
        y = 58 + i * 34
        o.append(T(x0, y, a, "d-tb", 10, 700, mono=True))
        o.append(T(x0, y + 15, b, "d-m", 9.8))
    o.append(R(0, 256, 680, 40, "z"))
    o.append(T(12, 280, "Oqim o‘rtasida xato bo‘lishi mumkin (error hodisasi, masalan overloaded_error) — SDK uni avtomatik qayta urinmaydi.", "d-tc", 10.4, 600))
    return svg(680, 300, "".join(o), "Oqimli javobning hodisalari va SDK yordamchilari")


@dg
def prompt_anatomy():
    o = [T(0, 14, "Prompt qismlari — statikdan dinamikka (oxirgi uchtasi messages ichida)", "d-h", 12, 700)]
    # left column: request structure
    rows = [
        ("system", "bB", ["Rol: “Sen TaskFlow yordam xizmati operatorisan”", "Kontekst: mahsulot, foydalanuvchilar, til", "Qoidalar va sabablari", "Chiqish formati"]),
        ("tools", "bn", ["asbob ta’riflari (5-bob)"]),
        ("misollar", "bw", ["3–5 ta misol: <example> teglar yoki user/assistant juftlari"]),
        ("hujjatlar", "bT", ["<documents><document index=\"1\">…", "uzun matnlar — yuqorida"]),
        ("vazifa", "bC", ["<ticket>{{foydalanuvchi matni}}</ticket>", "savol va ko‘rsatma — eng oxirida"]),
    ]
    y = 26
    for name, k, lines in rows:
        h = 20 + 15 * len(lines)
        o.append(R(0, y, 400, h, "z", 6))
        o.append(B(0, y, 120, h, k, name, [], ts=10.4, a="middle", mono=True, tw=700))
        for i, ln in enumerate(lines):
            o.append(T(130, y + 17 + i * 15, ln, "d-t", 10.2, 500, mono=ln.startswith("<")))
        y += h + 6
    # right: arrows/labels
    o.append(L(420, 30, 420, y - 6, "g"))
    o.append(T(432, 44, "o‘zgarmaydi", "d-tb", 10.6, 700))
    o.append(T(432, 60, "→ prompt keshga", "d-m", 10))
    o.append(T(432, 74, "  (12-bob)", "d-m", 10))
    o.append(T(432, y - 70, "har so‘rovda yangi", "d-tc", 10.6, 700))
    o.append(T(432, y - 54, "→ escaping, chegaralar", "d-m", 10))
    o.append(T(432, y - 40, "  (foydalanuvchi matni —", "d-m", 10))
    o.append(T(432, y - 26, "  ma’lumot, buyruq emas)", "d-m", 10))
    o.append(A(426, 96, 426, y - 92, "m"))
    o.append(R(0, y + 2, 680, 40, "z"))
    o.append(T(12, y + 26, "Model bajaradigan ishni hamkasbingizga shu matnning o‘zini berib tushuntirib ko‘ring: u adashsa, model ham adashadi.", "d-t", 10.6, 600))
    return svg(680, y + 46, "".join(o), "Prompt qismlari: system, tools, misollar, hujjatlar, vazifa")


@dg
def structured_flow():
    o = [T(0, 14, "Structured output: sxemadan tipli obyektgacha", "d-h", 12, 700)]
    boxes = [
        (0, "Zod sxema", ["title: min(3)", "priority: enum", "due: date | null"], "bw"),
        (139, "SDK transform", ["minLength → izohga", "additionalProperties:", "false qo‘shiladi"], "bB"),
        (278, "API: grammatika", ["sxema → grammatika", "24 soat keshlanadi", "1-so‘rov sekinroq"], "bT"),
        (417, "Javob: text bloki", ["{\"title\":\"Hisobot\",", " \"priority\":\"high\"…}"], "bt"),
        (556, "parse()", ["JSON.parse + Zod", "→ parsed_output"], "bw"),
    ]
    for x, t, sub, k in boxes:
        o.append(B(x, 28, 124, 70, k, t, sub, ts=11, ss=9.2, a="middle"))
    for x in (124, 263, 402, 541):
        o.append(A(x + 1, 63, x + 14, 63, "m"))
    # branches
    o.append(T(290, 124, "Kafolat istisnolari — stop_reason’ni avval tekshiring:", "d-h", 11, 700))
    rows = [("refusal", "rad etish matni sxemadan ustun — JSON bo‘lmasligi mumkin", "c"),
            ("max_tokens", "JSON uzilgan — parse qilmang, max_tokens’ni oshirib qayta", "c"),
            ("enum harfi", "“Billing” ≠ “billing” — katta-kichik harfsiz solishtiring", "a"),
            ("cheklovlar", "min/max/minLength API’da tekshirilmaydi — Zod tekshiradi", "a")]
    for i, (a, b, k) in enumerate(rows):
        y = 144 + i * 22
        o.append(T(290, y, a, "d-tc" if k == "c" else "d-ta", 10.4, 700, mono=True))
        o.append(T(372, y, b, "d-t", 10.2))
    o.append(R(0, 124, 270, 104, "z"))
    o.append(T(12, 146, "Nimani kafolatlaydi:", "d-h", 10.8, 700))
    o.append(T(12, 166, "✓ JSON sintaksisi to‘g‘ri", "d-tt", 10.4, 600))
    o.append(T(12, 184, "✓ faqat ro‘yxatdagi kalitlar, majburiylari bor", "d-tt", 10.4, 600))
    o.append(T(12, 202, "✓ turlar va enum qiymatlari", "d-tt", 10.4, 600))
    o.append(T(12, 220, "✗ qiymat to‘g‘riligi (sana haqiqatmi?)", "d-tc", 10.4, 600))
    return svg(680, 234, "".join(o), "Structured output oqimi va kafolat chegaralari")


@dg
def tool_loop():
    o = [T(0, 14, "Tool calling sikli: model so‘raydi, kod bajaradi", "d-h", 12, 700)]
    cols = [(60, "Foydalanuvchi", "bw"), (250, "TaskFlow API", "bB"), (470, "Claude", "bT"), (630, "Asbob", "bw")]
    for cx, name, k in cols:
        o.append(B(cx - 50, 24, 100, 26, k, name, [], ts=11, a="middle"))
        o.append(L(cx, 50, cx, 318, "g", dash=True))
    def msg(x1, x2, y, label, c="m", cls="d-t", dash=False):
        o.append(A(x1, y, x2 + (-3 if x2 > x1 else 3), y, c, dash=dash))
        lx = min(x1, x2) + 8
        o.append(T(lx, y - 5, label, cls, 9.8, 600, mono=label.startswith(("{", "tool", "stop", "search", "[", "end"))))
    msg(60, 250, 72, "“Kechikkan vazifalarim?”")
    msg(250, 470, 98, "tools + messages", "b", "d-tb")
    msg(470, 250, 124, "stop_reason: tool_use", "t", "d-tt", dash=True)
    o.append(T(258, 142, "search_tasks {status:'overdue'}", "d-m", 9.4, mono=True))
    msg(250, 630, 162, "ruxsat bilan bajarish", "m", "d-t")
    msg(630, 250, 186, "[3 ta vazifa]", "m", "d-t", dash=True)
    msg(250, 470, 212, "assistant content + tool_result", "b", "d-tb")
    msg(470, 250, 238, "end_turn: “3 ta vazifa…”", "t", "d-tt", dash=True)
    msg(250, 60, 264, "javob (oqim)", "t", "d-tt", dash=True)
    o.append(R(262, 276, 418, 44, "z", 6))
    o.append(T(272, 294, "stop_reason = tool_use bo‘lsa — takrorlanadi (chegara bilan)", "d-tc", 10, 700))
    o.append(T(272, 311, "har tool_use → bitta tool_result, hammasi bitta user xabarida", "d-m", 9.8))
    return svg(680, 324, "".join(o), "Tool calling sikli")


@dg
def embedding_space():
    o = [T(0, 14, "Embedding fazosi (1024 o‘lchamning 2D proyeksiyasi)", "d-h", 12, 700)]
    o.append(R(0, 24, 430, 250, "z", 8))
    groups = [
        ("bB", "kirish / parol", [(70, 70, "parolni unutdim"), (120, 100, "password reset"), (60, 120, "kira olmayapman"), (140, 62, "2FA kodi kelmadi")]),
        ("bT", "to‘lov / obuna", [(270, 70, "karta yechildi"), (296, 105, "obunani bekor qilish"), (258, 132, "pulni qaytarish")]),
        ("bn", "eksport / hisobot", [(110, 210, "CSV eksport"), (180, 235, "oylik hisobot"), (60, 240, "Excel’ga yuklash")]),
        ("bw", "jamoa", [(290, 212, "a’zo taklif qilish"), (318, 244, "rolni o‘zgartirish")]),
    ]
    for k, name, pts in groups:
        for (x, y, label) in pts:
            o.append(C(x, y, 5, k))
            o.append(T(x + 9, y + 4, label, "d-t", 9.6))
    # query
    o.append(C(105, 88, 7, "bC"))
    o.append(P("M105,88 m-46,0 a46,46 0 1,0 92,0 a46,46 0 1,0 -92,0", "c", dash=True, arrow=False))
    o.append(T(170, 150, "so‘rov: “hisobimga kira olmayman”", "d-tc", 10, 700))
    o.append(P("M168,146 C 150,130 128,108 112,94", "c", arrow=True))
    # right: explanations
    x0 = 450
    o.append(T(x0, 40, "Yaqin = ma’nosi o‘xshash", "d-h", 11, 700))
    lines = ["“kira olmayman” va “password reset”", "umumiy so‘zi yo‘q, lekin yaqin —", "kalit so‘z qidiruvi buni topmaydi."]
    for i, l in enumerate(lines):
        o.append(T(x0, 58 + i * 15, l, "d-t", 10))
    o.append(T(x0, 124, "O‘lchov: kosinus", "d-h", 11, 700))
    o.append(T(x0, 142, "cos(a, b) = a·b / (|a|·|b|)", "d-tb", 10, 700, mono=True))
    o.append(T(x0, 158, "Voyage vektorlari normallangan:", "d-t", 10))
    o.append(T(x0, 173, "|a| = 1 → cos = a·b (dot product)", "d-t", 10))
    o.append(T(x0, 204, "pgvector:", "d-h", 11, 700))
    o.append(T(x0, 222, "e <=> q   kosinus masofa (1 − cos)", "d-t", 10, mono=True))
    o.append(T(x0, 238, "e <#> q   −(a·b)", "d-t", 10, mono=True))
    o.append(T(x0, 254, "e <-> q   L2 (Evklid)", "d-t", 10, mono=True))
    return svg(680, 280, "".join(o), "Embedding fazosida ma’nosi yaqin matnlar yaqin joylashadi")


@dg
def rag_pipeline():
    o = [T(0, 14, "Indekslash (fon vazifasi)", "d-h", 12, 700)]
    idx = [("Hujjatlar", ["markdown, PDF, wiki"], "bw"), ("Bo‘laklash", ["sarlavhalar, 300–400 so‘z", "+ kontekst"], "bw"),
           ("Embedding", ["voyage-4, document"], "bT"), ("PostgreSQL", ["vector + tsvector", "org_id, doc_id"], "bB")]
    for i, (t, sub, k) in enumerate(idx):
        x = i * 172
        o.append(B(x, 24, 150, 50, k, t, sub, ts=11, ss=9.2, a="middle"))
        if i < 3:
            o.append(A(x + 151, 49, x + 170, 49, "m"))
    o.append(T(0, 104, "So‘rov (har savolda)", "d-h", 12, 700))
    q = [("Savol", ["+ suhbat → mustaqil", "so‘rovga qayta yozish"], "bw"), ("Gibrid qidiruv", ["vektor top-50", "+ matn top-50 → RRF"], "bB"),
         ("Rerank", ["rerank-3 → top-5", "chegara: topilmadi?"], "bT"), ("Prompt", ["<documents> + savol", "“faqat manbadan”"], "bw"),
         ("Claude", ["javob + iqtiboslar", "→ UI, fikr tugmasi"], "bC")]
    for i, (t, sub, k) in enumerate(q):
        x = i * 137
        o.append(B(x, 114, 125, 56, k, t, sub, ts=11, ss=9, a="middle"))
        if i < 4:
            o.append(A(x + 126, 142, x + 135, 142, "m"))
    o.append(P("M590,74 C 590,92 300,90 270,112", "b", dash=True))
    o.append(R(0, 186, 680, 62, "z"))
    o.append(T(12, 206, "Topilmasa — modelni chaqirmang: “Bu haqda ma’lumot topilmadi” + operatorga yo‘l (gallyutsinatsiyaga qarshi).", "d-tc", 10.4, 700))
    o.append(T(12, 224, "Har javob bilan qaysi bo‘laklar ishlatilgani loglanadi — eval to‘plami va “nega shunday javob berdi?” uchun.", "d-t", 10.2))
    o.append(T(12, 241, "Ruxsat qidiruv paytida tekshiriladi: model ko‘rmagan hujjatni oshkor qila olmaydi.", "d-m", 10))
    return svg(680, 252, "".join(o), "RAG: indekslash va so‘rov bosqichlari")


@dg
def agent_patterns():
    o = []
    W, H = 216, 128
    cells = [(0, 0, "Prompt zanjiri"), (232, 0, "Marshrutlash (routing)"), (464, 0, "Parallellashtirish"),
             (0, 140, "Orkestrator → ishchilar"), (232, 140, "Baholovchi → tuzatuvchi"), (464, 140, "Agent (sikl)")]
    for x, y, t in cells:
        o.append(R(x, y, W, H, "z", 8))
        o.append(T(x + 10, y + 18, t, "d-h", 11, 700))
    def box(x, y, w, label, k="bw"):
        o.append(B(x, y, w, 22, k, label, [], ts=9.6, a="middle", tw=600))
    # chaining
    box(10, 40, 56, "LLM 1", "bB"); box(80, 40, 40, "kod"); box(134, 40, 56, "LLM 2", "bB")
    o.append(A(66, 51, 78, 51, "m")); o.append(A(120, 51, 132, 51, "m"))
    o.append(T(10, 86, "qadamlar oldindan ma’lum;", "d-m", 9.4)); o.append(T(10, 100, "orada tekshiruv (gate)", "d-m", 9.4))
    # routing
    box(242, 54, 54, "tasnif", "bT")
    for i, lab in enumerate(["billing", "bug", "boshqa"]):
        box(330, 30 + i * 25, 70, lab, "bB")
        o.append(A(296, 65, 328, 41 + i * 25, "m"))
    o.append(T(242, 118, "har toifaga o‘z prompt/model", "d-m", 9.4))
    # parallel
    for i in range(3):
        box(474 + i * 66, 40, 58, f"LLM {i + 1}", "bB")
        o.append(A(503 + i * 66, 63, 572, 76, "m"))
    box(536, 78, 70, "yig‘ish")
    o.append(T(474, 118, "bo‘laklar yoki ovoz berish", "d-m", 9.4))
    # orchestrator
    box(10, 180, 80, "orkestrator", "bC")
    for i in range(3):
        box(120, 168 + i * 25, 60, f"ishchi {i + 1}", "bB")
        o.append(A(90, 191, 118, 179 + i * 25, "m"))
    o.append(T(10, 258, "vazifalarni model o‘zi bo‘ladi", "d-m", 9.4))
    # evaluator
    box(242, 172, 76, "yaratish", "bB"); box(354, 172, 76, "baholash", "bT")
    o.append(A(318, 183, 352, 183, "m"))
    o.append(P("M392,194 C 392,222 280,222 280,198", "c", dash=True))
    o.append(T(300, 232, "izoh bilan qayta", "d-tc", 9.4, 600))
    # agent loop
    box(474, 170, 64, "LLM", "bC"); box(580, 170, 76, "asboblar", "bw"); box(530, 214, 80, "muhit", "bw")
    o.append(A(538, 176, 578, 176, "m")); o.append(A(618, 192, 600, 212, "m")); o.append(P("M530,225 C 500,225 496,206 500,194", "m"))
    o.append(T(474, 252, "to‘xtash: maqsad / limit", "d-tc", 9.4, 600))
    o.append(T(0, 286, "Chapdan o‘ngga — erkinlik ortadi, nazorat va bashoratlilik kamayadi. Eng soddasidan boshlang.", "d-t", 10.6, 600))
    return svg(680, 294, "".join(o), "Workflow naqshlari va agent sikli")


@dg
def mcp_arch():
    o = [T(0, 14, "MCP: bitta server — ko‘p AI ilova", "d-h", 12, 700)]
    hosts = [("Claude Code", "terminal agenti"), ("Claude ilovalari", "connector sifatida"), ("TaskFlow agenti", "o‘z siklingiz + Client")]
    for i, (t, s) in enumerate(hosts):
        y = 28 + i * 62
        o.append(R(0, y, 190, 52, "z", 8))
        o.append(T(10, y + 20, t, "d-h", 11, 700))
        o.append(T(10, y + 37, s, "d-m", 9.6))
        o.append(B(120, y + 26, 62, 20, "bB", "client", [], ts=9.4, a="middle", tw=600, mono=True))
    # transports
    o.append(A(184, 64, 300, 98, "b"))
    o.append(A(184, 126, 300, 112, "b"))
    o.append(A(184, 188, 300, 126, "b"))
    o.append(T(206, 70, "Streamable HTTP", "d-tb", 9.6, 700))
    o.append(T(212, 172, "yoki stdio", "d-tb", 9.6, 700))
    o.append(R(302, 54, 190, 120, "zb", 10))
    o.append(T(314, 76, "TaskFlow MCP server", "d-h", 11.5, 700))
    prims = [("tools", "search_tasks, create_task"), ("resources", "task://{id}"), ("prompts", "weekly_summary")]
    for i, (a, b) in enumerate(prims):
        y = 96 + i * 24
        o.append(T(314, y, a, "d-tb", 10, 700, mono=True))
        o.append(T(392, y, b, "d-t", 9.6, mono=True))
    o.append(A(492, 114, 540, 114, "m"))
    o.append(B(542, 84, 138, 60, "bw", "TaskFlow servislari", ["ruxsat, tenant, audit"], ts=10.6, ss=9.4, a="middle"))
    o.append(R(0, 222, 680, 66, "z"))
    o.append(T(12, 242, "2026-07-28: holatsiz — initialize yo‘q, har so‘rov _meta da protokol versiyasi va klient imkoniyatlari bilan;", "d-t", 10.2, 600))
    o.append(T(12, 259, "server/discover — versiya va imkoniyatlarni oldindan bilish; Roots, Sampling, Logging, HTTP+SSE — eskirgan.", "d-t", 10.2))
    o.append(T(12, 276, "Server — xavfsizlik chegarasi: autentifikatsiya (OAuth 2.1), foydalanuvchi huquqlari, kirishni tekshirish.", "d-tc", 10.2, 600))
    return svg(680, 292, "".join(o), "MCP arxitekturasi: hostlar, klientlar, server va primitivlar")


@dg
def eval_loop():
    o = [T(0, 14, "Eval sikli: o‘zgarish → o‘lchash → qaror", "d-h", 12, 700)]
    steps = [("Eval to‘plami", ["300 ta belgilangan", "murojaat, v7"], "bw"), ("Tizim", ["prompt v4 + Haiku 5.5", "(o‘zgargan qism)"], "bB"),
             ("Javoblar", ["300 ta chiqish", "+ usage, vaqt"], "bw"), ("Baholovchilar", ["kod · LLM-hakam", "· inson (namuna)"], "bT"),
             ("Metrikalar", ["aniqlik 93% ±3", "high recall 99%"], "bw")]
    for i, (t, sub, k) in enumerate(steps):
        x = i * 137
        o.append(B(x, 26, 125, 58, k, t, sub, ts=11, ss=9.2, a="middle"))
        if i < 4:
            o.append(A(x + 126, 55, x + 135, 55, "m"))
    o.append(B(420, 110, 260, 52, "bC", "CI darvozasi", ["bazaviy natijadan 2 p.p. tushsa — merge yo‘q"], ts=11, ss=9.2, a="middle"))
    o.append(A(616, 84, 600, 108, "m"))
    o.append(B(120, 110, 240, 52, "bw", "Production", ["loglar, 👎, operatorga o‘tishlar"], ts=11, ss=9.2, a="middle"))
    o.append(A(420, 136, 362, 136, "t"))
    o.append(T(366, 128, "deploy", "d-tt", 9.6, 600))
    o.append(P("M120,136 C 40,136 30,110 40,86", "c", dash=True))
    o.append(T(0, 178, "yangi xato holatlari → to‘plamga (inson belgilaydi)", "d-tc", 9.8, 600))
    o.append(R(0, 190, 680, 44, "z"))
    o.append(T(12, 210, "Bir xil to‘plam, bir xil baholovchi, bir necha ishga tushirish — aks holda farq shovqindan iborat bo‘lishi mumkin.", "d-t", 10.4, 600))
    o.append(T(12, 226, "To‘plamdagi misollar promptga misol sifatida tushmasin — eval o‘zini aldaydi.", "d-m", 10))
    return svg(680, 238, "".join(o), "Eval sikli")


@dg
def threat_model():
    o = [T(0, 14, "LLM ilovasining ishonch chegaralari", "d-h", 12, 700)]
    ins = [("Foydalanuvchi matni", "to‘g‘ridan-to‘g‘ri injection"), ("Hujjatlar, xatlar, veb", "bilvosita injection"), ("Asbob natijalari", "begona ma’lumot"), ("MCP serverlar, modellar", "ta’minot zanjiri")]
    for i, (t, s) in enumerate(ins):
        y = 28 + i * 50
        o.append(B(0, y, 170, 42, "bc", t, [s], ts=10.4, ss=9, a="middle"))
        o.append(A(170, y + 21, 234, 112, "c"))
    o.append(B(236, 76, 150, 72, "bB", "Model", ["kontekstdagi hamma narsa", "“ko‘rsatma” bo‘lishi mumkin"], ts=12, ss=9, a="middle"))
    outs = [("Matn → UI", "XSS, rasm orqali sizish", "sanitizatsiya, CSP"), ("Asbob chaqiruvi", "ortiqcha vakolat", "huquq + tasdiq"), ("Tokenlar, vaqt", "cheksiz iste’mol", "limit, byudjet")]
    for i, (t, r, c) in enumerate(outs):
        y = 34 + i * 62
        o.append(A(386, 112, 440, y + 22, "m"))
        o.append(R(442, y, 238, 50, "z", 6))
        o.append(T(452, y + 17, t, "d-h", 10.6, 700))
        o.append(T(452, y + 32, "xavf: " + r, "d-tc", 9.4, 600))
        o.append(T(452, y + 45, "himoya: " + c, "d-tt", 9.4, 600))
    o.append(L(212, 22, 212, 226, "c", dash=True))
    o.append(T(200, 238, "ishonchsiz ↔ nazorat ostida", "d-tc", 9.6, 600, a="middle"))
    o.append(R(0, 248, 680, 40, "z"))
    o.append(T(12, 272, "Asosiy faraz: model aldanishi mumkin. Xavfsizlik model atrofidagi kodda — ruxsatlar, tasdiq, limitlar, sanitizatsiya.", "d-t", 10.4, 600))
    return svg(680, 292, "".join(o), "LLM ilovasining tahdid modeli")


@dg
def ai_prod():
    o = [T(0, 14, "Production’da AI qatlami", "d-h", 12, 700)]
    o.append(B(0, 30, 120, 60, "bw", "Vue UI", ["SSE oqim", "To‘xtatish tugmasi"], ts=11, ss=9.2, a="middle"))
    o.append(A(120, 52, 160, 52, "b")); o.append(A(160, 70, 120, 70, "t", dash=True))
    o.append(R(162, 24, 340, 176, "zb", 10))
    o.append(T(174, 44, "AiService (NestJS)", "d-h", 11.5, 700))
    layers = [("1", "Auth · foydalanuvchi limiti · byudjet"), ("2", "Prompt registry (versiya) · kesh nuqtalari"), ("3", "Model marshruti: Haiku → Sonnet"),
              ("4", "Mijoz tomoni rate limiter · parallellik"), ("5", "Qayta urinish · timeout · fallback · breaker"), ("6", "Telemetriya: usage, narx, TTFT, request_id")]
    for i, (n, t) in enumerate(layers):
        y = 64 + i * 22
        o.append(C(184, y - 4, 8, "bB", n, size=9.5))
        o.append(T(198, y, t, "d-t", 10, 600))
    o.append(A(502, 70, 560, 70, "b"))
    o.append(B(562, 40, 118, 60, "bT", "Claude API", ["create / stream", "+ prompt kesh"], ts=11, ss=9.2, a="middle"))
    o.append(A(502, 160, 560, 160, "m"))
    o.append(B(562, 130, 118, 60, "bw", "BullMQ", ["uzoq ishlar", "Batches API 50%"], ts=11, ss=9.2, a="middle"))
    o.append(A(332, 200, 332, 222, "m"))
    o.append(B(210, 224, 250, 40, "bw", "Kuzatuv", ["metrikalar · trace · alert (xarajat, xato, kechikish)"], ts=10.6, ss=9, a="middle"))
    o.append(R(0, 276, 680, 40, "z"))
    o.append(T(12, 300, "AI o‘chsa ham ilova ishlaydi: qo‘lda yaratish, oddiy qidiruv, operatorga yozish — “kill switch” va graceful degradation.", "d-t", 10.4, 600))
    return svg(680, 320, "".join(o), "Production’da AI servisining qatlamlari")


@dg
def ai_timeline():
    X0, MW = 92, 41.5
    def x(m, d=1):  # m: 0 = 2025-noyabr
        return X0 + (m + (d - 1) / 30) * MW
    o = [T(0, 14, "2025-noyabr → 2026-dekabr: AI muhandisligidagi asosiy o‘zgarishlar", "d-h", 12, 700)]
    months = ["noy", "dek", "yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"]
    o.append(L(X0, 36, x(13, 30), 36, "g"))
    for i, mo in enumerate(months):
        o.append(T(x(i, 16), 32, mo, "d-m", 9, 600, a="middle"))
        o.append(L(x(i), 38, x(i), 300, "g", dash=True))
    o.append(T(x(0) + 2, 47, "2025", "d-m", 8.6))
    o.append(T(x(2) + 2, 47, "2026", "d-m", 8.6))
    lanes = [("Claude", "zb", 52, 68), ("API · SDK", "zt", 126, 54), ("MCP", "za", 186, 34), ("Qidiruv", "zc", 226, 34), ("Xavfsizlik", "z", 266, 34)]
    for name, k, y, h in lanes:
        o.append(R(0, y, 680, h, k, 6))
        o.append(T(8, y + h / 2 + 4, name, "d-t", 10.4, 700))
    def ev(m, d, y, k, label=None, pos=-1, size=9):
        cx = x(m, d)
        o.append(C(cx, y, 4.2, k))
        if label:
            o.append(T(cx, {-1: y - 8, 1: y + 15, 2: y + 27}[pos], label, "d-t", size, 600, a="middle"))
    # eksport nazorati davri (12-iyun – 1-iyul)
    o.append(B(x(7, 12), 58, x(8, 1) - x(7, 12), 5, "bC", r=2))
    for m, d, lab, pos in [(0, 24, "Opus 4.5", -1), (3, 5, "Opus/Sonnet 4.6", 1), (5, 16, "Opus 4.7", -1), (6, 28, "Opus 4.8", 1),
                           (7, 9, "Fable 5", -1), (7, 30, "Sonnet 5", 2), (8, 24, "Opus 5", -1), (10, 1, "Fable 5.1", 1),
                           (10, 22, "Opus·Sonnet·Haiku 5.5", -1), (12, 9, "Fable 5.2", 1)]:
        ev(m, d, 84, "bB", lab, pos)
    ev(10, 28, 84, "bB"); ev(11, 7, 84, "bB")
    for m, d, lab, pos in [(2, 29, "Structured out. GA", -1), (3, 5, "adaptive + effort", 1), (5, 8, "Managed Agents", -1),
                           (6, 28, "mid-conv. system", 1), (8, 24, "effort: max", -1), (11, 21, "API 2026-10-21 · SDK 1.0", 1)]:
        ev(m, d, 155, "bT", lab, pos, 8.8)
    ev(0, 25, 199, "bn", "spec 2025-11-25", 1, 8.8)
    ev(8, 28, 199, "bn", "spec 2026-07-28 · SDK v2", 1, 8.8)
    for m, d, lab in [(2, 15, "Voyage 4"), (7, 15, "voyage-context-4"), (9, 15, "code-4"), (10, 20, "rerank-3")]:
        ev(m, d, 239, "bC", lab, 1, 8.8)
    ev(9, 15, 290, "bn", "OWASP LLM Top 10 2026", -1, 8.8)
    ev(12, 3, 290, "bn", "matn watermark", -1, 8.8)
    o.append(T(0, 318, "Qizil chiziq — 12-iyun – 1-iyul: eksport nazorati sababli Fable 5 va Mythos 5 ga kirish to‘xtatilgan davr.", "d-m", 9.4))
    o.append(T(0, 332, "Sanalar: Anthropic release notes, MCP spetsifikatsiyasi, Voyage AI, OWASP GenAI.", "d-m", 9.4))
    return svg(680, 338, "".join(o), "2025–2026 xronologiyasi")
