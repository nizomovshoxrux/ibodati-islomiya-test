from diagrams import *  # noqa


@dg
def nuxt_arch():
    o = [R(0, 0, 680, 236, "z"), T(12, 20, "Bitta Nuxt loyihasi", "d-h", 12, 700)]
    o.append(B(14, 34, 210, 150, "bb", None, []))
    o.append(T(26, 56, "app/ — Vue ilova", "d-tb", 12.5, 700))
    for i, t in enumerate(["pages · layouts · components", "composables · middleware", "plugins · app.config"]):
        o.append(T(26, 80 + i * 20, t, "d-t", 10.8))
    o.append(T(26, 160, "server + brauzerda ishlaydi", "d-m", 10.4, 600))
    o.append(B(236, 34, 210, 150, "bt", None, []))
    o.append(T(248, 56, "server/ — Nitro", "d-tt", 12.5, 700))
    for i, t in enumerate(["api · routes · middleware", "utils · plugins · storage", "SSR render shu yerda"]):
        o.append(T(248, 80 + i * 20, t, "d-t", 10.8))
    o.append(T(248, 160, "faqat serverda", "d-m", 10.4, 600))
    o.append(B(458, 34, 210, 150, "b", None, []))
    o.append(T(470, 56, "shared/ · layers/", "d-h", 12.5, 700))
    for i, t in enumerate(["Zod sxemalar, tiplar", "umumiy utils", "domen layer’lari"]):
        o.append(T(470, 80 + i * 20, t, "d-t", 10.8))
    o.append(T(470, 160, "app va server import qiladi", "d-m", 10.4, 600))
    o.append(B(14, 194, 654, 32, "bn", "Vite 8 (Rolldown) build  →  .output/  →  Node server · statik fayllar · serverless/edge preset", ts=11.5, tw=600))
    return svg(680, 240, "".join(o), "Nuxt loyihasi tuzilmasi")


@dg
def nuxt_ssr():
    o = [T(0, 14, "Server", "d-tt", 12, 700), T(0, 118, "Brauzer", "d-tb", 12, 700)]
    o.append(L(70, 10, 70, 220, "g"))
    o.append(B(84, 0, 120, 44, "bt", "1. So‘rov", ["GET /projects/p_1"], ts=11.5, ss=10))
    o.append(A(206, 22, 220, 22, "t"))
    o.append(B(222, 0, 150, 44, "bT", "2. setup + useFetch", ["serverda yuklanadi"], ts=11.5, ss=10))
    o.append(A(374, 22, 388, 22, "t"))
    o.append(B(390, 0, 140, 44, "bt", "3. renderToString", ["tayyor HTML"], ts=11.5, ss=10))
    o.append(A(532, 22, 546, 22, "t"))
    o.append(B(548, 0, 132, 44, "bn", "4. HTML + payload", ["__NUXT_DATA__"], ts=11.5, ss=10))
    o.append(P("M614,46 V84 H160 V102", "b"))
    o.append(B(84, 104, 150, 52, "bb", "5. HTML ko‘rinadi", ["LCP — JS kutilmaydi", "lekin hali interaktiv emas"], ts=11.5, ss=9.8))
    o.append(A(236, 130, 250, 130, "b"))
    o.append(B(252, 104, 132, 52, "bb", "6. JS yuklanadi", ["entry chunk"], ts=11.5, ss=10))
    o.append(A(386, 130, 400, 130, "b"))
    o.append(B(402, 104, 140, 52, "bB", "7. Hydration", ["payload’dan data —", "qayta so‘rov yo‘q"], ts=11.5, ss=9.8))
    o.append(A(544, 130, 558, 130, "b"))
    o.append(B(560, 104, 120, 52, "bT", "8. Interaktiv", ["keyingi navigatsiya", "— SPA kabi"], ts=11.5, ss=9.8))
    o.append(B(84, 172, 596, 46, "bc", "Hydration mismatch: brauzerdagi birinchi render server HTML’idan farq qilsa", ["sabablar: Date.now(), Math.random(), window, vaqt zonasi, noto‘g‘ri HTML tuzilmasi"], ts=11.5, ss=10.2))
    return svg(680, 222, "".join(o), "Nuxt SSR va hydration oqimi")


@dg
def nuxt_pollution():
    o = [R(0, 0, 330, 210, "zc"), T(12, 20, "✕ Modul darajasidagi ref", "d-tc", 12, 700),
         R(350, 0, 330, 210, "zt"), T(362, 20, "✓ useState / Pinia (so‘rovga bog‘langan)", "d-tt", 12, 700)]
    o.append(B(14, 34, 140, 40, "bw", "Ali so‘rovi", ["user = Ali"], ts=11.5, ss=10))
    o.append(B(176, 34, 140, 40, "bw", "Vali so‘rovi", ["user = Vali"], ts=11.5, ss=10))
    o.append(B(70, 104, 190, 46, "bC", "const user = ref()", ["Node jarayonida BITTA"], ts=11.5, ss=10, mono=True, tw=600))
    o.append(A(84, 76, 120, 102, "c"))
    o.append(A(246, 76, 210, 102, "c"))
    o.append(T(165, 178, "Ali sahifasida “Vali” ko‘rinishi mumkin", "d-tc", 11, 700, "middle"))
    o.append(B(364, 34, 140, 40, "bw", "Ali so‘rovi", ["user = Ali"], ts=11.5, ss=10))
    o.append(B(526, 34, 140, 40, "bw", "Vali so‘rovi", ["user = Vali"], ts=11.5, ss=10))
    o.append(B(364, 104, 140, 46, "bT", "nuxtApp #1", ["useState('user')"], ts=11.5, ss=10))
    o.append(B(526, 104, 140, 46, "bT", "nuxtApp #2", ["useState('user')"], ts=11.5, ss=10))
    o.append(A(434, 76, 434, 102, "t"))
    o.append(A(596, 76, 596, 102, "t"))
    o.append(T(515, 178, "har so‘rov — o‘z holati, payload bilan", "d-tt", 11, 700, "middle"))
    o.append(T(515, 194, "brauzerga uzatiladi", "d-tt", 11, 700, "middle"))
    return svg(680, 214, "".join(o), "Cross-request state pollution")


@dg
def nuxt_bff():
    o = []
    o.append(B(0, 40, 150, 92, "bb", "Brauzer", ["Nuxt ilova (JS)", "cookie: __Host-session", "HttpOnly — JS o‘qimaydi"], ts=12.5, ss=10.2))
    o.append(B(214, 30, 220, 112, "bn", "Nuxt server (BFF)", ["sessiyani ochadi (shifrlangan)", "Zod validatsiya, rate limit", "javobni qisqartiradi (pick)", "SSR shu yerda"], ts=12.5, ss=10.2))
    o.append(B(500, 30, 180, 52, "bt", "NestJS API", ["Authorization: Bearer …"], ts=12.5, ss=10.2))
    o.append(B(500, 96, 180, 46, "b", "PostgreSQL", ["faqat API orqali"], ts=12, ss=10.2))
    o.append(A(152, 76, 212, 76, "b"))
    o.append(T(182, 68, "/api/*", "d-tb", 10.4, 600, "middle"))
    o.append(A(212, 104, 152, 104, "b"))
    o.append(A(436, 56, 498, 56, "t"))
    o.append(T(467, 48, "token", "d-tt", 10.4, 600, "middle"))
    o.append(A(590, 84, 590, 94, "m"))
    o.append(B(0, 160, 680, 40, "bt", "Token hech qachon brauzerga chiqmaydi · bitta origin — CORS kerak emas · SSR’da sessiya mavjud", ts=11.5, tw=600))
    return svg(680, 204, "".join(o), "BFF patterni")
