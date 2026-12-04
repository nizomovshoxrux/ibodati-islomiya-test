"""2-tom diagrammalari: Node.js runtime, HTTP, Express."""
from diagrams import dg, svg, T, B, A, P, L, R, C


@dg
def node_arch():
    o = [B(0, 0, 680, 44, "bw", "Sizning kodingiz: JavaScript / TypeScript", ["route handler’lar, servislar, middleware — bitta asosiy oqimda bajariladi"], ts=12.5, ss=10.6)]
    o.append(A(340, 46, 340, 62, "m"))
    o.append(R(0, 64, 680, 96, "zb"))
    o.append(T(12, 84, "Node.js", "d-tb", 12, 700))
    o.append(B(12, 94, 200, 56, "bB", "V8", ["call stack · heap · JIT · GC"], ts=12.5, ss=10.4))
    o.append(B(224, 94, 444, 56, "bw", "Core modullar va C++ bindings", ["node:fs · node:http · node:crypto · node:stream · node:zlib · node:dns"], ts=12, ss=10.4))
    o.append(A(446, 152, 446, 176, "m"))
    o.append(R(0, 178, 680, 120, "zt"))
    o.append(T(12, 198, "libuv", "d-tt", 12, 700))
    o.append(B(12, 208, 196, 78, "bT", "Event loop", ["timers → poll → check → close", "bitta oqim"], ts=12.5, ss=10.4))
    o.append(B(220, 208, 214, 78, "bw", "Thread pool (4 ta oqim)", ["fs, dns.lookup, crypto.scrypt/pbkdf2,", "zlib — bloklovchi OS chaqiruvlari"], ts=12, ss=10.2))
    o.append(B(446, 208, 222, 78, "bw", "OS asinxron I/O", ["epoll · kqueue · IOCP", "TCP/HTTP soketlar, taymerlar"], ts=12, ss=10.2))
    o.append(P("M208,247 H218", "t"))
    o.append(P("M434,247 H444", "t"))
    o.append(T(0, 318, "Qoida: JS kodi bitta oqimda. Kutish (tarmoq, disk) oqimni to‘smaydi; og‘ir hisob (sikl, sync crypto, katta JSON) — to‘sadi.", "d-t", 11, 600))
    return svg(680, 326, "".join(o), "Node.js arxitekturasi: V8, core modullar, libuv event loop, thread pool va OS I/O")


@dg
def node_loop():
    phases = [("timers", "setTimeout, setInterval"), ("pending", "kechiktirilgan I/O xatolari"),
              ("poll", "yangi I/O hodisalari; shu yerda kutadi"), ("check", "setImmediate"), ("close", "socket.on('close')")]
    o = []
    w, gap = 122, 17
    for i, (t, s) in enumerate(phases):
        x = i * (w + gap)
        k = "bT" if t == "poll" else "bt"
        o.append(B(x, 20, w, 66, k, t, [s] if len(s) < 22 else [s[:s.rfind(' ', 0, 22)], s[s.rfind(' ', 0, 22) + 1:]], ts=12.5, ss=9.8, a="middle"))
        if i < len(phases) - 1:
            o.append(A(x + w + 1, 53, x + w + gap - 1, 53, "t"))
    o.append(P("M 625 88 C 625 126, 61 126, 61 92", "t", dash=True))
    o.append(T(340, 140, "keyingi aylanish", "d-tt", 10.5, 600, "middle"))
    o.append(R(0, 156, 680, 92, "z"))
    o.append(T(12, 176, "Har bir callback tugagach — faza almashishini kutmasdan:", "d-h", 11.5, 700))
    o.append(B(12, 188, 300, 48, "ba", "1. process.nextTick navbati", ["to‘liq bo‘shatiladi"], ts=12, ss=10.4))
    o.append(A(314, 212, 340, 212, "m"))
    o.append(B(344, 188, 324, 48, "ba", "2. Promise microtask’lari", ["then/catch, await davomi, queueMicrotask"], ts=12, ss=10.4))
    o.append(T(0, 270, "Shuning uchun: nextTick → Promise → (keyingi faza) setTimeout yoki setImmediate.", "d-t", 10.8, 600))
    o.append(T(0, 288, "I/O callback ichida setImmediate har doim setTimeout(0) dan oldin bajariladi.", "d-t", 10.8, 600))
    return svg(680, 296, "".join(o), "Node.js event loop fazalari va microtask navbatlari")


@dg
def node_modules():
    o = [B(0, 0, 330, 150, "bw", None, []), T(14, 22, "CommonJS (.cjs yoki \"type\" yo‘q)", "d-h", 12, 700)]
    rows = ["const fs = require('node:fs')", "module.exports = { load }", "sinxron yuklanadi, __dirname bor", "top-level await yo‘q"]
    for i, r in enumerate(rows):
        o.append(T(14, 48 + i * 24, r, "d-t" if i > 1 else "d-tb", 11, 500, mono=i < 2))
    o.append(B(350, 0, 330, 150, "bb", None, []))
    o.append(T(364, 22, "ES modullar (.mjs yoki \"type\": \"module\")", "d-tb", 12, 700))
    rows = ["import fs from 'node:fs'", "export function load() {}", "import.meta.dirname, top-level await", "kengaytma majburiy: './db.js'"]
    for i, r in enumerate(rows):
        o.append(T(364, 48 + i * 24, r, "d-t" if i > 1 else "d-tb", 11, 500, mono=i < 2))
    o.append(B(0, 160, 680, 52, "bt", "require(esm) — Node 22.12+ / 20.19+ da flagsiz, 25.4 dan barqaror", ["CJS kod ESM paketni require() qila oladi, agar unda top-level await bo‘lmasa (aks holda ERR_REQUIRE_ASYNC_MODULE)"], ts=12, ss=10.4))
    return svg(680, 216, "".join(o), "CommonJS va ES modullar")


@dg
def stream_pipe():
    o = []
    items = [("bw", "Readable", ["fs.createReadStream", "req (so‘rov tanasi)"]), ("bt", "Transform", ["zlib.createGzip()", "CSV → JSON qatorlar"]), ("bw", "Writable", ["res (javob)", "fs.createWriteStream"])]
    for i, (k, t, s) in enumerate(items):
        x = i * 236
        o.append(B(x, 24, 208, 72, k, t, s, ts=13, ss=10.6))
        if i < 2:
            o.append(A(x + 210, 50, x + 234, 50, "b"))
            o.append(P(f"M{x + 234},74 H{x + 210}", "c", dash=True))
    o.append(T(0, 14, "pipeline(readable, transform, writable)", "d-tb", 11.5, 700, mono=True))
    o.append(T(220, 118, "ma’lumot bo‘laklari (chunk, odatda 64 KiB) →", "d-tb", 10.6, 600))
    o.append(T(220, 136, "← backpressure: write() false qaytarsa, o‘qish to‘xtaydi", "d-tc", 10.6, 600))
    o.append(R(0, 152, 680, 52, "z"))
    o.append(T(12, 172, "Xotira: butun fayl emas, faqat bir nechta chunk. 2 GB fayl ~ bir necha MB RAM bilan uzatiladi.", "d-t", 11, 600))
    o.append(T(12, 192, "pipeline() xatoda hamma stream’larni yopadi; .pipe() — yopmaydi (deskriptor oqadi).", "d-t", 11, 600))
    return svg(680, 210, "".join(o), "Stream pipeline va backpressure")


@dg
def http_lifecycle():
    o = [T(0, 14, "Brauzer / mijoz", "d-h", 12, 700), T(430, 14, "Server (Node.js)", "d-h", 12, 700)]
    steps = [("DNS", "app.uz → 203.0.113.7"), ("TCP", "3-tomonlama qo‘l berish"), ("TLS 1.3", "sertifikat, kalit kelishuvi")]
    for i, (t, s) in enumerate(steps):
        o.append(B(0, 26 + i * 46, 200, 38, "bw", t, [s], ts=12, ss=10, tw=700))
    o.append(B(0, 172, 200, 66, "bB", "So‘rov", ["POST /api/tasks HTTP/2", "headers + JSON tana"], ts=12.5, ss=10.2))
    o.append(A(202, 205, 418, 205, "b"))
    o.append(R(420, 26, 260, 270, "zt"))
    srv = [("Reverse proxy / LB", "TLS tugatish, rate limit"), ("Router", "metod + yo‘l → handler"), ("Middleware", "auth, JSON parse, log"), ("Handler", "validatsiya → servis → baza"), ("Javob", "status + headers + tana")]
    for i, (t, s) in enumerate(srv):
        o.append(B(432, 36 + i * 52, 236, 42, "bT" if i == 3 else "bw", t, [s], ts=11.8, ss=10))
        if i < len(srv) - 1:
            o.append(A(550, 79 + i * 52, 550, 87 + i * 52, "t"))
    o.append(P("M418,272 C 320,272 300,268 202,268", "t"))
    o.append(B(0, 250, 200, 44, "bT", "201 Created", ["Location: /api/tasks/t42"], ts=12, ss=10))
    o.append(T(0, 318, "Keep-alive: TCP/TLS bir marta, ichida ko‘p so‘rov. HTTP/2 — bitta ulanishda parallel oqimlar.", "d-t", 11, 600))
    return svg(680, 326, "".join(o), "HTTP so‘rovining hayot sikli")


@dg
def paging():
    o = [B(0, 0, 330, 186, "bw", None, []), T(14, 22, "Offset: ?page=3&limit=20", "d-h", 12, 700)]
    o.append(T(14, 44, "SQL: … ORDER BY created_at LIMIT 20 OFFSET 40", "d-tb", 10.4, 500, mono=True))
    for i in range(10):
        k = "bB" if 4 <= i <= 5 else "b"
        o.append(R(14 + i * 30, 60, 24, 24, k, 4))
    o.append(T(14, 106, "+ istalgan sahifaga sakrash, jami son", "d-tt", 11, 600))
    o.append(T(14, 126, "− katta offset sekin (40 000 qatorni o‘tkazadi)", "d-tc", 11, 600))
    o.append(T(14, 146, "− orada yozuv qo‘shilsa: takror yoki tushib qolish", "d-tc", 11, 600))
    o.append(T(14, 172, "Admin jadvallar, kichik ro‘yxatlar", "d-m", 10.6, 400))
    o.append(B(350, 0, 330, 186, "bb", None, []), )
    o.append(T(364, 22, "Cursor: ?after=eyJpZCI6…&limit=20", "d-tb", 12, 700))
    o.append(T(364, 44, "SQL: … WHERE (created_at, id) < ($1, $2) LIMIT 21", "d-tb", 10.4, 500, mono=True))
    for i in range(10):
        k = "bB" if i >= 6 else "b"
        o.append(R(364 + i * 30, 60, 24, 24, k, 4))
    o.append(T(364, 106, "+ doim tez (indeks bo‘yicha), barqaror natija", "d-tt", 11, 600))
    o.append(T(364, 126, "+ cheksiz lenta, real-time ro‘yxatlar", "d-tt", 11, 600))
    o.append(T(364, 146, "− sahifa raqamiga sakrab bo‘lmaydi", "d-tc", 11, 600))
    o.append(T(364, 172, "Lentalar, API’lar, katta jadvallar", "d-m", 10.6, 400))
    return svg(680, 190, "".join(o), "Offset va cursor pagination")


@dg
def express_mw():
    o = [T(0, 14, "app.use(…) tartibida: har biri next() chaqiradi yoki javob beradi", "d-h", 12, 700)]
    mws = [("helmet()", "xavfsiz header’lar"), ("cors()", "ruxsat etilgan origin"), ("express.json()", "req.body"), ("requestId + log", "req.id, vaqt"), ("auth", "req.user yoki 401")]
    for i, (t, s) in enumerate(mws):
        x = i * 112
        o.append(B(x, 28, 102, 58, "bw", t, [s], ts=11.2, ss=9.6, mono=False))
        o.append(A(x + 103, 57, x + 111, 57, "b"))
    o.append(B(560, 28, 120, 58, "bT", "router", ["GET /api/tasks/:id"], ts=12, ss=9.6))
    o.append(B(560, 110, 120, 52, "bt", "handler", ["res.json(task)"], ts=12, ss=10))
    o.append(A(620, 88, 620, 108, "t"))
    o.append(P("M560,136 C 420,136 300,150 222,150", "c", dash=True))
    o.append(T(250, 128, "throw / next(err) / rad etilgan Promise", "d-tc", 10.4, 600))
    o.append(B(0, 120, 220, 52, "bC", "xato middleware’i", ["(err, req, res, next) — oxirida"], ts=12, ss=10))
    o.append(T(0, 196, "Javob berilgan joyda zanjir to‘xtaydi. Topilmasa — oxiridagi 404 handler. Tartib = xavfsizlik: auth router’dan oldin.", "d-t", 10.8, 600))
    return svg(680, 204, "".join(o), "Express middleware zanjiri va xato yo‘li")
