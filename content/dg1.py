from diagrams import *  # noqa


@dg
def veb_pipeline():
    o = [R(0, 0, 680, 98, "zb"), T(12, 18, "Tarmoq", "d-tb", 11.5, 700),
         R(0, 112, 680, 150, "zt"), T(12, 130, "Brauzer", "d-tt", 11.5, 700)]
    xs = [12, 145, 278, 411, 544]
    net = [("1 · URL", ["app.uz/tasks"]), ("2 · DNS", ["domen → IP manzil"]), ("3 · TCP + TLS", ["ulanish, shifrlash"]),
           ("4 · HTTP so‘rov", ["GET /tasks"]), ("5 · Javob", ["200 OK · HTML"])]
    for x, (t, s) in zip(xs, net):
        o.append(B(x, 30, 122, 54, "bw", t, s))
    for i in range(4):
        o.append(A(xs[i] + 123, 57, xs[i + 1] - 2, 57, "b"))
    o.append(P("M605,85 V100 H70 V140", "t"))
    bx = [12, 122, 232, 342, 452, 562]
    br = [("6 · Parse", ["HTML → DOM"]), ("7 · CSS", ["CSS → CSSOM"]), ("8 · Render tree", ["DOM + CSSOM"]),
          ("9 · Layout", ["o‘lcham, joy"]), ("10 · Paint", ["piksellar"]), ("11 · Composite", ["qatlamlar → ekran"])]
    for x, (t, s) in zip(bx, br):
        o.append(B(x, 142, 104, 54, "bw", t, s, ts=12, ss=10.4))
    for i in range(5):
        o.append(A(bx[i] + 105, 169, bx[i + 1] - 2, 169, "t"))
    o.append(B(12, 210, 214, 40, "bc", "CSS — render-blocking", ["CSSOM tayyor bo‘lmaguncha chizilmaydi"], ts=11.2, ss=10))
    o.append(B(236, 210, 236, 40, "ba", "<script> — parser-blocking", ["defer/async bo‘lmasa HTML parse to‘xtaydi"], ts=11.2, ss=10))
    o.append(B(482, 210, 186, 40, "b", "JS o‘zgartirsa", ["layout/paint qayta ishlaydi"], ts=11.2, ss=10))
    return svg(680, 264, "".join(o), "Brauzer sahifani yuklash va chizish bosqichlari")


@dg
def veb_cache():
    o = []
    cols = [(90, "Brauzer"), (340, "CDN / brauzer keshi"), (590, "Server")]
    for x, t in cols:
        o.append(B(x - 70, 0, 140, 30, "bn", t, a="middle", ts=12))
        o.append(L(x, 30, x, 300, "g", dash=True))
    def msg(y, x1, x2, t, c="b", above=True, dash=False):
        mid = (x1 + x2) / 2
        return A(x1, y, x2, y, c, dash) + T(mid, y - 6, t, "d-t", 11, 500, "middle")
    o.append(T(8, 56, "1-so‘rov", "d-m", 10.5, 700))
    o.append(msg(64, 92, 588, "GET /app.3f9a.js"))
    o.append(msg(92, 588, 92, "200 OK · Cache-Control: max-age=31536000, immutable · ETag: \"a1\"", "t"))
    o.append(T(8, 128, "2-so‘rov", "d-m", 10.5, 700))
    o.append(P("M92,136 h120 v22 h-118", "t"))
    o.append(T(222, 152, "max-age tugamagan → keshdan, tarmoqsiz (0 ms)", "d-tt", 11, 600))
    o.append(T(8, 196, "Muddat o‘tgach", "d-m", 10.5, 700))
    o.append(msg(212, 92, 588, "GET /tasks · If-None-Match: \"a1\""))
    o.append(msg(240, 588, 92, "304 Not Modified — tana yo‘q, eski nusxa ishlatiladi", "t"))
    o.append(B(150, 258, 380, 36, "bb", None, ["HTML: Cache-Control: no-cache (har safar tekshir) · hash’li JS/CSS: 1 yil + immutable"], ss=10.6, a="middle"))
    return svg(680, 300, "".join(o), "HTTP kesh: max-age va 304 Not Modified")


@dg
def veb_cors():
    o = []
    cols = [(80, "JS: app.uz"), (300, "Brauzer"), (580, "API: api.app.uz")]
    for x, t in cols:
        o.append(B(x - 72, 0, 144, 30, "bn", t, a="middle", ts=12))
        o.append(L(x, 30, x, 300, "g", dash=True))
    def msg(y, x1, x2, t, c="b", sub=None):
        mid = (x1 + x2) / 2
        s = A(x1, y, x2, y, c) + T(mid, y - 6, t, "d-t", 11, 600, "middle", mono=False)
        if sub:
            s += T(mid, y + 14, sub, "d-m", 10, 400, "middle", mono=True)
        return s
    o.append(msg(56, 82, 298, "fetch(POST, JSON, cookie)"))
    o.append(msg(92, 302, 578, "1. Preflight: OPTIONS /tasks", "b", "Origin · Access-Control-Request-Method: POST"))
    o.append(msg(140, 578, 302, "204 + ruxsat headerlari", "t", "Allow-Origin: https://app.uz · Allow-Credentials: true"))
    o.append(msg(190, 302, 578, "2. Asl so‘rov: POST /tasks", "b", "Origin: https://app.uz · Cookie"))
    o.append(msg(236, 578, 302, "201 Created + Allow-Origin", "t"))
    o.append(msg(268, 298, 82, "javob JS’ga beriladi", "t"))
    o.append(B(360, 250, 312, 52, "bc", "Header mos kelmasa", ["brauzer javobni JS’dan yashiradi,", "lekin server so‘rovni allaqachon olgan"], ts=11, ss=10))
    return svg(680, 306, "".join(o), "CORS preflight jarayoni")


@dg
def veb_scripts():
    o = []
    rows = [("<script>", "oddiy"), ("<script async>", "async"), ("<script defer>", "defer"), ("type=\"module\"", "module")]
    x0, W = 128, 540
    o.append(T(x0, 12, "HTML parse", "d-m", 10.5, 600))
    o.append(R(x0 + 70, 3, 18, 10, "bB", 2) + T(x0 + 92, 12, "yuklab olish", "d-m", 10.5))
    o.append(R(x0 + 176, 3, 18, 10, "bC", 2) + T(x0 + 198, 12, "bajarish", "d-m", 10.5))
    o.append(R(x0 + 254, 3, 18, 10, "bt", 2) + T(x0 + 276, 12, "parse davom etadi", "d-m", 10.5))
    for i, (lab, key) in enumerate(rows):
        y = 34 + i * 58
        o.append(T(0, y + 16, lab, "d-h", 11.5, 700, mono=True))
        if key == "oddiy":
            o.append(R(x0, y + 4, 150, 18, "bt", 3) + R(x0 + 150, y + 4, 90, 18, "bB", 3) + R(x0 + 240, y + 4, 60, 18, "bC", 3) + R(x0 + 300, y + 4, 240, 18, "bt", 3))
            o.append(T(x0 + 150, y + 40, "parse to‘xtaydi → sahifa kech ko‘rinadi", "d-tc", 10.5, 600))
        elif key == "async":
            o.append(R(x0, y + 4, 330, 18, "bt", 3) + R(x0 + 330, y + 4, 60, 18, "bC", 3) + R(x0 + 390, y + 4, 150, 18, "bt", 3))
            o.append(R(x0 + 150, y + 26, 180, 8, "bB", 2))
            o.append(T(x0, y + 48, "yuklangan zahoti bajariladi, tartib kafolatlanmaydi — analytics uchun", "d-m", 10.5))
        else:
            o.append(R(x0, y + 4, 480, 18, "bt", 3) + R(x0 + 480, y + 4, 60, 18, "bC", 3))
            o.append(R(x0 + 150, y + 26, 180, 8, "bB", 2))
            t = "parse tugagach, hujjatdagi tartibda — ilova kodi uchun" if key == "defer" else "standart holatda defer kabi ishlaydi (Vite chiqargan kod)"
            o.append(T(x0, y + 48, t, "d-m", 10.5))
    return svg(680, 268, "".join(o), "script, async, defer va module yuklanish vaqti")
