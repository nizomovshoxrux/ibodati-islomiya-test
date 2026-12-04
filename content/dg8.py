from diagrams import *  # noqa


@dg
def arch_render():
    o = [T(0, 14, "HTML qayerda va qachon yaratiladi", "d-h", 12, 700)]
    o.append(R(0, 26, 196, 124, "zt")); o.append(T(12, 44, "Build vaqtida", "d-tt", 11, 700))
    o.append(R(206, 26, 268, 124, "zb")); o.append(T(218, 44, "Serverda, so‘rov paytida", "d-tb", 11, 700))
    o.append(R(484, 26, 196, 124, "z")); o.append(T(496, 44, "Brauzerda", "d-h", 11, 700))
    o.append(B(12, 56, 172, 82, "bT", "SSG / prerender", ["build’da bir marta", "CDN’dan beriladi", "landing, hujjatlar"], ts=12.5, ss=10.2))
    o.append(B(218, 56, 120, 82, "bb", "ISR / SWR", ["keshdan beriladi,", "fonda yangilanadi", "katalog, blog"], ts=12.5, ss=10.2))
    o.append(B(344, 56, 120, 82, "bB", "SSR", ["har so‘rovda", "+ hydration", "dashboard, profil"], ts=12.5, ss=10.2))
    o.append(B(496, 56, 172, 82, "bn", "CSR / SPA", ["bo‘sh HTML + JS", "hammasi brauzerda", "admin, ichki vosita"], ts=12.5, ss=10.2))
    o.append(A(676, 172, 6, 172, "t"))
    o.append(T(340, 166, "birinchi ko‘rinish tezroq · hosting arzonroq · SEO yaxshiroq", "d-tt", 10.8, 600, "middle"))
    o.append(A(4, 198, 674, 198, "b"))
    o.append(T(340, 216, "ma’lumot yangiroq · har foydalanuvchiga xos · server yoki brauzer ishi ko‘proq", "d-tb", 10.8, 600, "middle"))
    o.append(B(0, 230, 680, 34, "ba", "Islands va server komponentlar — istalgan server rejimida brauzerga yuboriladigan JS’ni kamaytiradi", ts=11, tw=600))
    return svg(680, 268, "".join(o), "Rendering spektri")


@dg
def arch_decision():
    o = []
    o.append(B(220, 0, 240, 48, "bn", "SEO kerakmi?", ["sahifa qidiruvda chiqishi kerakmi"], a="middle", ts=12.5, ss=10.2))
    o.append(P("M262,50 C230,70 140,64 110,86", "m"))
    o.append(T(146, 60, "Yo‘q", "d-m", 11, 700))
    o.append(P("M418,50 C450,70 520,64 530,86", "m"))
    o.append(T(504, 58, "Ha", "d-m", 11, 700))
    o.append(B(0, 88, 230, 64, "bb", "CSR yoki SSR", ["login ortidagi ilova, admin;", "SSR — sessiya bilan tez birinchi", "ko‘rinish, CSR — oddiy hosting"], ts=12.5, ss=10))
    o.append(B(380, 88, 300, 48, "bn", "Ma’lumot qanchalik tez eskiradi?", ["va har foydalanuvchiga xosmi"], a="middle", ts=12.5, ss=10.2))
    o.append(P("M470,138 C470,156 361,152 361,170", "m"))
    o.append(P("M530,138 C530,156 491,152 491,170", "m"))
    o.append(P("M600,138 C600,156 620,152 620,170", "m"))
    o.append(B(300, 172, 122, 58, "bT", "SSG", ["kam o‘zgaradi:", "build bilan"], ts=12.5, ss=10))
    o.append(B(430, 172, 122, 58, "bt", "ISR / SWR", ["daqiqalar —", "soatlar"], ts=12.5, ss=10))
    o.append(B(560, 172, 120, 58, "bB", "SSR", ["har so‘rovda,", "shaxsiy ma’lumot"], ts=12.5, ss=10))
    o.append(B(0, 172, 280, 58, "ba", "Har holatda:", ["interaktivlik kam — islands,", "sahifa guruhiga qarab routeRules"], ts=11.5, ss=10))
    return svg(680, 234, "".join(o), "Rendering strategiyasini tanlash daraxti")


@dg
def arch_fsd():
    layers = [
        ("app", "ishga tushirish: provayderlar, global stillar, plaginlar", "bn"),
        ("pages", "to‘liq sahifalar: projects/[id], login", "bB"),
        ("widgets", "katta mustaqil bloklar: TaskBoard, AppSidebar", "bb"),
        ("features", "foydalanuvchi harakatlari: task-assign, task-create", "bt"),
        ("entities", "biznes obyektlari: task, project, user", "bT"),
        ("shared", "domensiz: ui kit, api klient, lib, config", "b"),
    ]
    o = []
    for i, (n, d, k) in enumerate(layers):
        y = i * 40
        o.append(B(0, y, 540, 34, k, None, []))
        dark = k in DARK
        o.append(T(12, y + 22, n, "d-w" if dark else "d-h", 12.5, 700, mono=True))
        o.append(T(110, y + 22, d, "d-wm" if dark else "d-t", 11))
    o.append(A(600, 6, 600, 230, "t", w=2.4))
    o.append(T(616, 100, "import", "d-tt", 11.5, 700))
    o.append(T(616, 116, "faqat", "d-tt", 11.5, 700))
    o.append(T(616, 132, "pastga", "d-tt", 11.5, 700))
    o.append(T(0, 258, "Bir qatlamdagi slice’lar bir-birini import qilmaydi · har slice tashqariga faqat index.ts orqali ochiladi", "d-tc", 10.8, 600))
    return svg(680, 266, "".join(o), "Feature-Sliced Design qatlamlari")


@dg
def arch_layers():
    o = [R(0, 0, 538, 128, "zb"), T(12, 18, "Brauzer (SSR paytida — Nuxt server ham)", "d-tb", 11, 700),
         R(552, 0, 128, 128, "zt"), T(562, 18, "Server", "d-tt", 11, 700)]
    boxes = [(10, "bw", "Komponent", ["chizish,", "hodisalar"]),
             (114, "bb", "Composable", ["holat, kesh,", "optimistic"]),
             (218, "bb", "API moduli", ["endpoint’lar,", "Zod tekshiruvi"]),
             (322, "bw", "HTTP klient", ["baseURL, header,", "401 → login"]),
             (562, "bT", "BFF / API", ["auth, ruxsat,", "biznes qoidalar"])]
    for x, k, t, s in boxes:
        w = 108 if x == 562 else 94
        o.append(B(x, 34, w, 64, k, t, s, ts=12, ss=10))
    for x in (104, 208, 312):
        o.append(A(x + 1, 56, x + 9, 56, "b"))
    o.append(A(418, 56, 560, 56, "b"))
    o.append(A(560, 80, 418, 80, "t"))
    o.append(T(430, 50, "so‘rov + cookie", "d-tb", 10, 600))
    o.append(T(430, 96, "javob (JSON)", "d-tt", 10, 600))
    o.append(L(545, 4, 545, 134, "c", dash=True, w=1.8))
    o.append(T(10, 118, "← tekshirilgan, tiplangan ma’lumot → reaktiv holat → UI", "d-tb", 10.4, 600))
    o.append(T(680, 152, "ishonch chegarasi: ruxsat faqat serverda tekshiriladi", "d-tc", 10.6, 700, "end"))
    return svg(680, 158, "".join(o), "Frontend ma’lumot qatlamlari")
