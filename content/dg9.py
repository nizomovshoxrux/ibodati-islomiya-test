from diagrams import *  # noqa


def _list(x, y, items, c="d-t", size=10.8, step=17):
    return "".join(T(x, y + i * step, s, c, size) for i, s in enumerate(items))


@dg
def sec_threat():
    o = [R(0, 0, 250, 176, "zb"), T(12, 20, "Brauzer — ishonchsiz muhit", "d-tb", 11.5, 700),
         R(262, 0, 150, 176, "z"), T(274, 20, "Tarmoq", "d-h", 11.5, 700),
         R(424, 0, 256, 176, "zt"), T(436, 20, "Server / SSR / BFF", "d-tt", 11.5, 700)]
    o.append(T(12, 42, "Hujumlar", "d-tc", 10.4, 700))
    o.append(_list(12, 60, ["XSS: stored, reflected, DOM", "CSRF · clickjacking", "open redirect · postMessage", "token o‘g‘irlash, begona skript"]))
    o.append(T(12, 136, "Himoya", "d-tt", 10.4, 700))
    o.append(T(12, 154, "escape · CSP · Trusted Types", "d-t", 10.8))
    o.append(T(12, 170, "HttpOnly · SameSite · SRI", "d-t", 10.8))
    o.append(T(274, 42, "Hujumlar", "d-tc", 10.4, 700))
    o.append(_list(274, 60, ["MITM", "HTTP’ga tushirish", "cookie tutib olish"]))
    o.append(T(274, 136, "Himoya", "d-tt", 10.4, 700))
    o.append(T(274, 154, "HTTPS · HSTS", "d-t", 10.8))
    o.append(T(274, 170, "Secure cookie", "d-t", 10.8))
    o.append(T(436, 42, "Hujumlar", "d-tc", 10.4, 700))
    o.append(_list(436, 60, ["IDOR — boshqaning ma’lumoti", "SSRF · brute force", "payload / kesh orqali sizish", "framework RCE (RSC, islands)"]))
    o.append(T(436, 136, "Himoya", "d-tt", 10.4, 700))
    o.append(T(436, 154, "har handler’da ruxsat · Zod", "d-t", 10.8))
    o.append(T(436, 170, "rate limit · tez yangilash", "d-t", 10.8))
    o.append(A(150, 214, 150, 180, "c"))
    o.append(A(552, 214, 552, 180, "c"))
    o.append(B(0, 216, 680, 48, "bc", "Supply chain va dasturchi muhiti", ["zararli npm paket · buzilgan CI · o‘g‘irlangan token · AI agent konfiguratsiyasi — kod ikkala tomonda ham ishlaydi"], ts=12, ss=10.4))
    return svg(680, 268, "".join(o), "Frontend ilovaning hujum yuzasi")


@dg
def sec_xss():
    o = [T(0, 12, "Hujum yo‘li", "d-tc", 11.5, 700)]
    steps = [("bC", "1. Izoh yoziladi", ["<img src=x onerror=…>"]),
             ("bw", "2. Bazaga saqlanadi", ["tekshiruvsiz"]),
             ("bw", "3. Qurbonga ko‘rsatiladi", ["v-html / innerHTML"]),
             ("bC", "4. Skript bajariladi", ["token, so‘rov, soxta forma"])]
    for i, (k, t, s) in enumerate(steps):
        x = i * 172
        o.append(B(x, 22, 164, 52, k, t, s, ts=11.8, ss=10, mono=False))
        if i < 3:
            o.append(A(x + 165, 48, x + 171, 48, "c"))
    o.append(T(680, 12, "pastda — himoya qatlamlari: har biri yo‘lni shu nuqtada uzadi", "d-tt", 11, 700, "end"))
    defs = [("Server validatsiya", ["Zod, uzunlik, format;", "ixtiyoriy sanitizatsiya"]),
            ("Escape va sanitizatsiya", ["{{ }} — avtomatik escape;", "DOMPurify yoki setHTML"]),
            ("CSP + Trusted Types", ["inline va begona skript", "bloklanadi; sink’lar yopiq"]),
            ("HttpOnly cookie, BFF", ["token’ni o‘qib bo‘lmaydi —", "zarar cheklanadi"])]
    for i, (t, s) in enumerate(defs):
        x = i * 172
        o.append(B(x, 100, 164, 58, "bt", t, s, ts=11.5, ss=10))
        o.append(L(x + 82, 76, x + 82, 98, "t", dash=True))
    return svg(680, 162, "".join(o), "Stored XSS va himoya qatlamlari")


@dg
def sec_csrf():
    o = [R(0, 0, 252, 214, "zb"), T(12, 20, "Foydalanuvchi brauzeri", "d-tb", 11.5, 700)]
    o.append(B(12, 32, 228, 52, "bw", "1. app.uz’ga login qilingan", ["cookie: session=… (app.uz uchun)"], ts=11.5, ss=10))
    o.append(B(12, 100, 228, 52, "bC", "2. evil.com sahifasi ochiladi", ["yashirin forma avtomatik yuboriladi"], ts=11.5, ss=10))
    o.append(T(12, 176, "Foydalanuvchi hech narsa", "d-m", 10.4))
    o.append(T(12, 192, "bosmasligi ham mumkin", "d-m", 10.4))
    o.append(A(242, 126, 282, 126, "c"))
    o.append(B(284, 96, 186, 60, "bw", "3. POST app.uz/api/", ["projects/p_1/delete", "cookie qo‘shiladimi?"], ts=11.5, ss=10))
    o.append(P("M472,112 C490,112 490,58 506,58", "t"))
    o.append(P("M472,140 C490,140 490,176 506,176", "c"))
    o.append(B(508, 20, 172, 82, "bt", "SameSite=Lax/Strict", ["boshqa saytdan POST —", "cookie yo‘q → 401", "(standart holat)"], ts=11.5, ss=10))
    o.append(B(508, 128, 172, 82, "bc", "SameSite=None", ["cookie qo‘shiladi →", "amal bajariladi, agar", "Origin tekshirilmasa"], ts=11.5, ss=10))
    o.append(T(284, 186, "Qo‘shimcha qatlam:", "d-tt", 10.6, 700))
    o.append(T(284, 202, "Sec-Fetch-Site / Origin → 403", "d-tt", 10.6, 600))
    return svg(680, 216, "".join(o), "CSRF hujumi")


@dg
def sec_supply():
    o = []
    nodes = [(250, 0, 180, 54, "Token o‘g‘irlanadi", ["fishing, CI “pwn request”"]),
             (490, 92, 190, 54, "Zararli versiya", ["publish qilinadi"]),
             (420, 214, 210, 54, "O‘rnatish", ["preinstall skript ishlaydi"]),
             (50, 214, 230, 54, "Stealer", ["npm/GitHub/bulut token’lari,", "AI agent konfiguratsiyasi"]),
             (0, 92, 190, 54, "Worm", ["qurbonning paketlari zararlanadi"])]
    for x, y, w, h, t, s in nodes:
        o.append(B(x, y, w, h, "bC", t, s, ts=12, ss=10))
    o.append(P("M432,22 C520,22 585,40 585,90", "c"))
    o.append(P("M585,148 C585,180 560,196 540,212", "c"))
    o.append(A(418, 241, 282, 241, "c"))
    o.append(P("M120,212 C100,190 95,170 95,148", "c"))
    o.append(P("M95,90 C95,40 170,22 248,22", "c"))
    for n, (cx, cy) in enumerate([(160, 34), (528, 32), (574, 186), (350, 241), (104, 184)], 1):
        o.append(C(cx, cy, 9, "bT", str(n), size=10.5))
    o.append(B(212, 70, 266, 132, "bt", None, []))
    o.append(T(226, 92, "Siklni uzadigan himoya", "d-tt", 11.5, 700))
    items = ["2FA, CI’da minimal ruxsatlar", "trusted publishing (OIDC)", "minimumReleaseAge — 1–3 kun", "install skriptlari o‘chiq", "sirlar izolyatsiyasi, rotatsiya"]
    for i, s in enumerate(items):
        y = 114 + i * 19
        o.append(C(234, y - 4, 7.5, "bT", str(i + 1), size=9))
        o.append(T(248, y, s, "d-t", 10.6))
    return svg(680, 272, "".join(o), "Supply chain worm sikli")
