from diagrams import *  # noqa


@dg
def tool_vite():
    o = [R(0, 0, 680, 130, "zb"), T(12, 18, "Dev: vite dev", "d-tb", 11.5, 700),
         R(0, 142, 680, 124, "zt"), T(12, 160, "Production: vite build", "d-tt", 11.5, 700)]
    o.append(B(14, 30, 160, 58, "bb", "Brauzer", ["import '/src/App.vue'", "native ES modullar"], ts=12, ss=10.2))
    o.append(A(176, 59, 218, 59, "b"))
    o.append(B(220, 30, 210, 58, "bB", "Vite dev server", ["faqat so‘ralgan modulni o‘giradi", "(SFC → JS, TS → JS)"], ts=12, ss=10.2))
    o.append(A(432, 59, 474, 59, "b"))
    o.append(B(476, 30, 190, 58, "bw", "src/ · node_modules", ["deps bir marta oldindan", "bundle qilinadi (.vite/deps)"], ts=12, ss=10.2))
    o.append(P("M570,90 V112 H94 V92", "b", dash=True))
    o.append(T(110, 106, "fayl saqlandi → WebSocket → HMR: faqat shu modul almashtiriladi, holat saqlanadi", "d-tb", 10.6, 600))
    o.append(B(14, 178, 140, 62, "bw", "src/", ["kod, CSS, rasmlar,", "public/ — o‘zgarishsiz"], ts=12, ss=10.2))
    o.append(A(156, 209, 196, 209, "t"))
    o.append(B(198, 178, 230, 62, "bT", "Rolldown + Oxc", ["tree-shaking, code splitting,", "minify, CSS ajratish"], ts=12, ss=10.2))
    o.append(A(430, 209, 470, 209, "t"))
    o.append(B(472, 172, 194, 80, "bt", "dist/", ["assets/index-a1b2.js", "assets/tasks-9f3c.js", "assets/index-77de.css"], ts=12, ss=10.2, mono=True))
    o.append(T(198, 258, "fayl nomidagi hash → uzoq muddatli kesh (1-bob)", "d-tt", 10.4, 600))
    return svg(680, 268, "".join(o), "Vite dev va build rejimlari")
