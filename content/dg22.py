"""2-tom diagrammalari: API muhandisligi, auth."""
from diagrams import dg, svg, T, B, A, P, L, R, C


@dg
def api_contract():
    o = [B(250, 0, 180, 62, "bT", "Zod sxema", ["CreateTaskSchema", "bitta manba"], ts=13, ss=10.2, a="middle")]
    outs = [("Runtime validatsiya", ["StandardSchemaValidationPipe", "→ 400 / 422"]), ("TypeScript tiplari", ["z.infer<typeof Schema>", "controller, servis"]),
            ("OpenAPI hujjati", ["@nestjs/swagger +", "standardSchemaConverter"]), ("Frontend", ["1-tomdagi forma ham", "shu sxemani oladi"])]
    for i, (t, s) in enumerate(outs):
        x = i * 172
        o.append(B(x, 112, 160, 62, "bB" if i == 2 else "bw", t, s, ts=12, ss=9.8))
        o.append(P(f"M340,64 C 340,88 {x + 80},88 {x + 80},110", "t"))
    tools = [("Scalar / Swagger UI", "hujjat sahifasi"), ("openapi-typescript", "mijoz tiplari, SDK"), ("oasdiff (CI)", "buzuvchi o‘zgarishlar")]
    for i, (t, s) in enumerate(tools):
        x = 120 + i * 190
        o.append(B(x, 214, 176, 50, "bw", t, [s], ts=11.6, ss=9.8))
        o.append(P(f"M424,176 C 424,196 {x + 88},196 {x + 88},212", "b"))
    o.append(T(0, 292, "Kontrakt bir joyda: validatsiya, tiplar, hujjat va mijozlar bir-biridan ajralib qolmaydi.", "d-t", 11, 600))
    o.append(T(0, 310, "Sxema o‘zgarsa — CI oldingi OpenAPI bilan solishtiradi va buzuvchi o‘zgarishni to‘xtatadi.", "d-t", 11, 600))
    return svg(680, 318, "".join(o), "API kontrakti: Zod sxemadan validatsiya, tiplar, OpenAPI va mijozlar")


@dg
def api_lifecycle():
    o = [T(0, 14, "API versiyasining hayoti: e’lon → eskirish → o‘chirish", "d-h", 12, 700)]
    o.append(L(20, 76, 660, 76, "m"))
    pts = [(40, "v2 chiqdi", "2026-03-01", "bT"), (250, "Deprecation", "2026-06-01", "bC"), (470, "Sunset", "2027-01-01", "bC"), (640, "410 Gone", "", "bn")]
    for x, t, d, k in pts:
        o.append(C(x, 76, 7, k))
        o.append(T(x, 52, t, "d-h", 11.6, 700, "middle"))
        if d:
            o.append(T(x, 100, d, "d-m", 10.4, 400, "middle", mono=True))
    o.append(R(60, 118, 180, 26, "zt"))
    o.append(T(150, 135, "v1 va v2 parallel, v1 jim", "d-tt", 10.4, 600, "middle"))
    o.append(R(270, 118, 190, 26, "zc"))
    o.append(T(365, 135, "v1 javoblarida ogohlantirish", "d-tc", 10.4, 600, "middle"))
    o.append(B(0, 162, 330, 82, "bw", "v1 javobidagi header’lar", ["Deprecation: @1780272000", "Sunset: Fri, 01 Jan 2027 00:00:00 GMT", "Link: </v2/tasks>; rel=\"successor-version\""], ts=11.6, ss=9.6, mono=False))
    o.append(B(350, 162, 330, 82, "bw", "Provayder nima qiladi", ["changelog + e-pochta, mijozlar ro‘yxati", "loglarda v1 chaqiruvchilarni kuzatish", "Sunset’dan keyin: 410 + hujjat havolasi"], ts=11.6, ss=9.6))
    o.append(T(0, 270, "RFC 9745: Deprecation — “@” + Unix soniya. RFC 8594: Sunset — HTTP-date, Deprecation’dan oldin bo‘lmaydi.", "d-t", 10.4, 600))
    return svg(680, 278, "".join(o), "API versiyasi hayot sikli: Deprecation va Sunset header’lari")


@dg
def jwt_anatomy():
    o = [T(0, 14, "JWT = base64url(header) . base64url(payload) . imzo", "d-h", 12, 700)]
    parts = [(0, 160, "bB", "Header", "eyJhbGciOiJIUzI1NiIs…"), (172, 300, "bT", "Payload (claims)", "eyJzdWIiOiJ1XzQyIiwib3JnIjoib183Ii…"), (484, 196, "bC", "Imzo", "Q2xhdWRlIGlzIG5pY2Ug…")]
    for x, w, k, t, s in parts:
        o.append(B(x, 26, w, 48, k, t, [s], ts=12, ss=9.6, mono=False))
    o.append(T(166, 56, ".", "d-h", 16, 700, "middle"))
    o.append(T(478, 56, ".", "d-h", 16, 700, "middle"))
    o.append(B(0, 90, 160, 92, "bw", None, ['{', '\u00a0\u00a0"alg": "HS256",', '\u00a0\u00a0"typ": "JWT",', '\u00a0\u00a0"kid": "2026-11"', '}'], ss=9.8, mono=True))
    o.append(B(172, 90, 300, 92, "bw", None, ['{ "sub": "u_42", "org": "o_7",', '\u00a0\u00a0"role": "admin",', '\u00a0\u00a0"iat": 1764576000, "exp": 1764576900,', '\u00a0\u00a0"iss": "taskflow", "aud": "taskflow-api",', '\u00a0\u00a0"jti": "9f1c…" }'], ss=9.8, mono=True))
    o.append(B(484, 90, 196, 92, "bw", None, ['HMAC-SHA256(', '\u00a0\u00a0header + "." + payload,', '\u00a0\u00a0JWT_SECRET', ')', 'RS256/EdDSA: kalit jufti'], ss=9.8, mono=True))
    o.append(R(0, 198, 680, 64, "zc"))
    o.append(T(12, 220, "Payload shifrlanmagan — faqat imzolangan: hamma o‘qiy oladi, hech kim o‘zgartira olmaydi.", "d-tc", 11, 600))
    o.append(T(12, 240, "Tekshiruv tartibi: alg ruxsat ro‘yxatida → imzo → exp/nbf (soat farqi bilan) → iss → aud → kerak bo‘lsa jti/versiya.", "d-tc", 11, 600))
    return svg(680, 266, "".join(o), "JWT tuzilishi: header, payload va imzo")


@dg
def auth_refresh():
    o = [T(0, 14, "Access + refresh: rotatsiya va qayta ishlatishni aniqlash", "d-h", 12, 700)]
    st = [("1. Login", ["access (15 daq) → xotira", "refresh R1 → HttpOnly cookie"], "bw"),
          ("2. API so‘rovlari", ["Authorization: Bearer …", "server faqat imzoni tekshiradi"], "bw"),
          ("3. 401 → /auth/refresh", ["cookie: R1", "R1 xeshi bazada topiladi"], "bw"),
          ("4. Rotatsiya", ["R1 → “ishlatilgan”", "yangi access + R2"], "bT")]
    for i, (t, s, k) in enumerate(st):
        x = i * 172
        o.append(B(x, 28, 160, 64, k, t, s, ts=11.8, ss=9.4))
        if i < 3:
            o.append(A(x + 161, 60, x + 171, 60, "b"))
    o.append(P("M620,94 C 620,124 424,124 424,96", "t", dash=True))
    o.append(T(522, 134, "keyingi safar — R2 bilan", "d-tt", 10.2, 600, "middle"))
    o.append(B(0, 142, 200, 64, "bC", "Hujumchi R1 ni yuboradi", ["(o‘g‘irlangan, eski token)"], ts=11.8, ss=9.6))
    o.append(A(201, 174, 238, 174, "c"))
    o.append(B(240, 142, 200, 64, "bw", "R1 allaqachon ishlatilgan", ["= qayta ishlatish belgisi"], ts=11.8, ss=9.6))
    o.append(A(441, 174, 478, 174, "c"))
    o.append(B(480, 142, 200, 64, "bC", "Butun oila bekor", ["R1, R2, … → 401, qayta login", "+ xavfsizlik logi"], ts=11.8, ss=9.6))
    o.append(T(0, 232, "Bazada token emas, uning SHA-256 xeshi saqlanadi; har yozuvda userId, familyId, expiresAt, usedAt.", "d-t", 10.8, 600))
    o.append(T(0, 250, "Kim birinchi bo‘lib eski tokenni ishlatsa ham — haqiqiy foydalanuvchimi, hujumchimi — oila yopiladi.", "d-t", 10.8, 600))
    return svg(680, 258, "".join(o), "Refresh token rotatsiyasi va qayta ishlatishni aniqlash")
