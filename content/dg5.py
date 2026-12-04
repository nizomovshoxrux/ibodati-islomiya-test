from diagrams import *  # noqa


@dg
def eco_router():
    o = []
    steps = [("router.push()", ["yoki RouterLink"], "bB"), ("beforeEach", ["global: auth, rollar"], "bw"), ("beforeEnter", ["route darajasida"], "bw"),
             ("onBeforeRoute…", ["Update / komponent"], "bw"), ("beforeResolve", ["oxirgi tekshiruv"], "bw"), ("tasdiqlandi", ["URL va DOM"], "bT")]
    x = 0
    for i, (t, s, k) in enumerate(steps):
        o.append(B(x, 24, 104, 56, k, t, s, ts=11.5, ss=9.8))
        if i < 5:
            o.append(A(x + 105, 52, x + 113, 52, "m"))
        x += 115
    o.append(A(632, 82, 632, 116, "t"))
    o.append(B(560, 118, 120, 40, "bt", "afterEach", ["analytics, fokus"], ts=11.5, ss=9.8))
    for i in (1, 2, 3, 4):
        cx = i * 115 + 52
        o.append(P(f"M{cx},82 V128", "c", dash=True))
    o.append(B(110, 130, 420, 50, "bc", "return false  →  navigatsiya bekor qilinadi", ["return { name: 'login' }  →  boshqa route’ga yo‘naltiriladi"], ts=11.5, ss=10.4))
    o.append(T(0, 14, "Har guard: hech narsa qaytarmasa — davom; false — to‘xtatish; route — yo‘naltirish", "d-m", 10.8, 600))
    return svg(680, 186, "".join(o), "Vue Router navigatsiya zanjiri")


@dg
def eco_state():
    o = []
    o.append(B(240, 84, 200, 64, "bn", "Komponent", ["UI shu manbalarni birlashtiradi"], a="middle", ts=13, ss=10.4))
    items = [
        (0, 0, "bB", "Server holati", ["useFetch · Pinia Colada", "kesh, eskirish, refetch"], 150, 210, 84, 116),
        (470, 0, "bT", "Global mijoz holati", ["Pinia: user, tashkilot,", "mavzu, sozlamalar"], 530, 210, 440, 116),
        (0, 168, "b", "URL holati", ["route.query: filtr,", "sahifa, saralash"], 150, 240, 120, 148),
        (470, 168, "b", "Forma holati", ["qoralama, xatolar,", "dirty — composable"], 530, 240, 440, 148),
        (240, 186, "bw", "Lokal UI holati", ["ref: modal, hover, tab"], None, None, None, None),
    ]
    for x, y, k, t, s, *_ in items:
        o.append(B(x, y, 210, 62, k, t, s, ts=12.5, ss=10.4))
    o.append(A(212, 40, 270, 82, "b"))
    o.append(A(468, 40, 410, 82, "t"))
    o.append(A(212, 196, 238, 140, "m"))
    o.append(A(468, 196, 442, 140, "m"))
    o.append(A(340, 184, 340, 150, "m"))
    return svg(680, 252, "".join(o), "Holat turlari va ularning joyi")
