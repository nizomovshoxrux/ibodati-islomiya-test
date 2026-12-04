from diagrams import *  # noqa


@dg
def js_runtime():
    o = [R(0, 0, 300, 250, "zb"), T(12, 20, "JS engine (V8)", "d-tb", 12, 700)]
    o.append(B(14, 34, 130, 200, "bw", None, []))
    o.append(T(79, 54, "Call stack", "d-h", 12, 700, "middle"))
    for i, t in enumerate(["loadTasks()", "render()", "onClick()", "main"]):
        o.append(B(26, 66 + i * 38, 106, 30, "bb" if i else "bB", t, a="middle", ts=11, mono=True))
    o.append(B(156, 34, 130, 200, "bw", None, []))
    o.append(T(221, 54, "Heap", "d-h", 12, 700, "middle"))
    for (cx, cy, r) in [(190, 90, 14), (240, 110, 20), (200, 150, 11), (250, 170, 15), (196, 200, 17), (240, 215, 9)]:
        o.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" class="d-bb"/>')
    o.append(R(320, 0, 360, 106, "z"))
    o.append(T(332, 20, "Web API (brauzer)", "d-h", 12, 700))
    for i, t in enumerate(["setTimeout", "fetch", "DOM hodisalari"]):
        o.append(B(332 + i * 114, 34, 104, 56, "bw", t, ["taymer"] if i == 0 else (["tarmoq"] if i == 1 else ["click, input"]), ts=11.5, ss=10))
    o.append(B(320, 122, 360, 52, "bt", "Microtask navbati", ["Promise.then · await davomi · queueMicrotask"], ts=12, ss=10.5))
    o.append(B(320, 186, 360, 52, "ba", "Task (macrotask) navbati", ["setTimeout · hodisalar · MessageChannel"], ts=12, ss=10.5))
    o.append(P("M318,148 H300", "t"))
    o.append(P("M318,212 H300", "m"))
    o.append(C(300, 180, 22, "bn", "loop", size=10))
    o.append(T(0, 266, "Stack bo‘shaganda: avval barcha microtask’lar → bitta task → chizish → takror", "d-t", 11, 600))
    return svg(680, 272, "".join(o), "JavaScript runtime: stack, heap, Web API, navbatlar")


@dg
def js_memory():
    o = [T(10, 16, "Stack: o‘zgaruvchilar", "d-h", 12, 700), T(380, 16, "Heap: obyektlar", "d-h", 12, 700)]
    rows = [("const n = 5", "5", None), ("const m = n", "5", None), ("const a = { … }", "→ #1", 60), ("const b = a", "→ #1", 60), ("const c = { ...a }", "→ #2", 160)]
    for i, (k, v, target) in enumerate(rows):
        y = 28 + i * 40
        o.append(B(10, y, 160, 30, "bw", k, mono=True, ts=11.5, tw=500))
        o.append(B(178, y, 70, 30, "bb" if target else "b", v, a="middle", ts=11.5, mono=True))
        if target is not None:
            o.append(P(f"M249,{y + 15} C320,{y + 15} 320,{target + 28} 378,{target + 28}", "b"))
    o.append(B(380, 50, 290, 72, "bt", "#1  { status: 'done' }", ["a va b — bitta obyekt:", "b.status = 'done' → a.status ham 'done'"], ts=12, ss=10.6, mono=False))
    o.append(B(380, 150, 290, 64, "b", "#2  { status: 'todo' }", ["c — yangi obyekt (sayoz nusxa)", "ichki obyektlar hali umumiy!"], ts=12, ss=10.6))
    return svg(680, 232, "".join(o), "Primitiv qiymatlar va obyekt havolalari")


@dg
def js_closure():
    o = [R(0, 0, 400, 200, "zb"), T(14, 22, "createCounter(10) chaqiruvi — muhit (Lexical Environment)", "d-tb", 11.5, 700)]
    o.append(B(20, 40, 160, 46, "bw", "let count = 10", ["tashqaridan ko‘rinmaydi"], mono=True, ts=12, ss=10))
    o.append(B(20, 120, 160, 60, "bB", "return { inc, get }", ["funksiyalar qaytdi"], ts=12, ss=10))
    o.append(B(220, 40, 160, 140, "bw", None, []))
    o.append(T(300, 62, "inc = () => ++count", "d-t", 11.5, 500, "middle", mono=True))
    o.append(T(300, 92, "get = () => count", "d-t", 11.5, 500, "middle", mono=True))
    o.append(P("M230,104 C150,110 120,95 110,88", "t"))
    o.append(T(300, 130, "ikkalasi ham count’ga", "d-tt", 10.8, 600, "middle"))
    o.append(T(300, 146, "havolani saqlaydi", "d-tt", 10.8, 600, "middle"))
    o.append(R(430, 0, 250, 200, "z"))
    o.append(T(444, 22, "Funksiya tugagach ham", "d-h", 12, 700))
    o.append(T(444, 50, "c.inc()  → 11", "d-t", 12, 500, mono=True))
    o.append(T(444, 74, "c.inc()  → 12", "d-t", 12, 500, mono=True))
    o.append(T(444, 98, "c.count  → undefined", "d-t", 12, 500, mono=True))
    o.append(T(444, 136, "Muhit garbage collector’dan", "d-m", 10.8))
    o.append(T(444, 152, "omon qoladi, chunki unga", "d-m", 10.8))
    o.append(T(444, 168, "tirik funksiyalar ishora qiladi.", "d-m", 10.8))
    return svg(680, 204, "".join(o), "Closure diagrammasi")


@dg
def js_proto():
    o = []
    items = [("err", ["status: 401", "code: 'AUTH'"], "bB", 104), ("ApiError.prototype", ["get isAuth()", "constructor"], "bb", 150),
             ("Error.prototype", ["message, name", "toString()"], "b", 132), ("Object.prototype", ["hasOwnProperty()", "toString()"], "b", 140), ("null", ["oxiri"], "bw", 66)]
    x = 0
    for i, (t, s, k, w) in enumerate(items):
        o.append(B(x, 30, w, 66, k, t, s, ts=11.5, ss=10.2))
        if i < 4:
            o.append(A(x + w + 2, 63, x + w + 20, 63, "b"))
        x += w + 22
    o.append(T(0, 16, "err.isAuth  →  err’da yo‘q → ApiError.prototype’da topildi", "d-t", 11.5, 600))
    o.append(T(0, 122, "err.toString()  →  ApiError’da yo‘q → Error.prototype’da topildi", "d-t", 11.5, 600))
    o.append(T(0, 142, "err.foo  →  zanjir oxirigacha (null) topilmadi → undefined · strelkalar: [[Prototype]] havolasi", "d-m", 11, 500))
    return svg(680, 152, "".join(o), "Prototip zanjiri")


@dg
def js_eventloop():
    o = []
    steps = [("1", "Sinxron kod", ["call stack bo‘shaguncha"], "bB"), ("2", "Barcha microtask’lar", ["then, await, queueMicrotask", "(yangi qo‘shilganlari ham)"], "bT"),
             ("3", "Chizish (kerak bo‘lsa)", ["requestAnimationFrame →", "style → layout → paint"], "bn"), ("4", "Bitta task", ["setTimeout, click, message"], "ba")]
    xs = [0, 172, 344, 516]
    for x, (n, t, s, k) in zip(xs, steps):
        o.append(B(x, 20, 160, 76, k, t, s, ts=12.5, ss=10.2))
    for i in range(3):
        o.append(A(xs[i] + 162, 58, xs[i + 1] - 2, 58, "m"))
    o.append(P("M596,98 V124 H80 V100", "m"))
    o.append(T(338, 140, "takrorlanadi — har aylanishda faqat BITTA task, lekin microtask’lar navbat bo‘shaguncha", "d-m", 10.8, 500, "middle"))
    o.append(T(0, 12, "Event loop aylanishi", "d-h", 12, 700))
    return svg(680, 150, "".join(o), "Event loop aylanishi")


@dg
def js_events():
    o = [R(0, 0, 420, 214, "z")]
    nest = [("document", 10, 26, 400, 178), ("ul#tasks  (listener shu yerda)", 30, 56, 360, 140), ("li[data-task-id=t_7]", 50, 88, 320, 100), ("button  ← bosildi (target)", 70, 120, 280, 58)]
    for i, (t, x, y, w, h) in enumerate(nest):
        o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" class="{"d-bw" if i % 2 == 0 else "d-bb"}"/>')
        o.append(T(x + 10, y + 18, t, "d-h" if i == 3 else "d-t", 11.2, 600, mono=True))
    o.append(P("M384,20 V150", "c", dash=True))
    o.append(T(392, 30, "1", "d-tc", 11, 700))
    o.append(P("M404,150 V20", "b"))
    o.append(T(408, 168, "3", "d-tb", 11, 700))
    o.append(T(446, 30, "1. Capturing", "d-tc", 12, 700))
    o.append(T(446, 46, "document → target (pastga)", "d-m", 10.6))
    o.append(T(446, 76, "2. Target", "d-h", 12, 700))
    o.append(T(446, 92, "hodisa elementning o‘zida", "d-m", 10.6))
    o.append(T(446, 122, "3. Bubbling", "d-tb", 12, 700))
    o.append(T(446, 138, "target → document (yuqoriga)", "d-m", 10.6))
    o.append(T(446, 172, "Delegation: listener ul’da,", "d-t", 11, 600))
    o.append(T(446, 188, "e.target.closest('[data-task-id]')", "d-t", 10.4, 500, mono=True))
    o.append(T(446, 204, "bilan qaysi qator ekanini topadi", "d-t", 11, 400))
    return svg(680, 216, "".join(o), "Hodisa fazalari va delegation")
