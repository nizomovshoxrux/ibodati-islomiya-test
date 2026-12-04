from diagrams import *  # noqa


@dg
def vue_render():
    o = [R(0, 0, 680, 96, "zb"), T(12, 18, "Build vaqti", "d-tb", 11.5, 700),
         R(0, 108, 680, 166, "zt"), T(12, 126, "Brauzerda (runtime)", "d-tt", 11.5, 700)]
    o.append(B(14, 30, 170, 54, "bw", "TaskItem.vue", ["<template> + <script setup>"], ts=12, ss=10.4))
    o.append(A(186, 57, 236, 57, "b"))
    o.append(B(238, 30, 190, 54, "bB", "@vue/compiler-sfc", ["Vite plagini orqali"], ts=12, ss=10.4))
    o.append(A(430, 57, 480, 57, "b"))
    o.append(B(482, 30, 186, 54, "bw", "render()", ["statik qismlar belgilangan"], ts=12, ss=10.4, mono=False))
    o.append(B(14, 140, 150, 56, "bw", "Reaktiv holat", ["ref, reactive, props"], ts=12, ss=10.4))
    o.append(A(166, 168, 202, 168, "t"))
    o.append(B(204, 140, 140, 56, "bT", "render effect", ["holatni o‘qiydi (track)"], ts=12, ss=10.2))
    o.append(A(346, 168, 382, 168, "t"))
    o.append(B(384, 140, 130, 56, "bw", "VNode daraxti", ["yangi vs eski"], ts=12, ss=10.4))
    o.append(A(516, 168, 552, 168, "t"))
    o.append(B(554, 140, 114, 56, "bn", "patch → DOM", ["faqat farqlar"], ts=12, ss=10.4))
    o.append(P("M84,198 V236 H274 V198", "c"))
    o.append(T(84, 256, "o‘zgarish (trigger) → scheduler → qayta render", "d-tc", 10.8, 600))
    o.append(B(384, 208, 284, 54, "ba", "Vapor Mode (3.6, ixtiyoriy)", ["VNode va diff’siz — to‘g‘ridan-to‘g‘ri DOM", "operatsiyalari"], ts=11.5, ss=10.2))
    o.append(P("M575,85 V100 H604 V138", "t"))
    return svg(680, 276, "".join(o), "Vue render mexanizmi")


@dg
def vue_reactivity():
    o = []
    o.append(B(0, 70, 150, 64, "bB", "tasks = ref([...])", ["filter = ref('todo')"], ts=11.5, ss=10.6, mono=True, tw=600))
    deps = [("computed: visible", ["tasks + filter’ni o‘qiydi"], "bt", 20), ("watch(filter)", ["so‘rov yuboradi"], "bt", 92), ("render effect", ["visible’ni chiqaradi"], "bn", 164)]
    for t, s, k, y in deps:
        o.append(B(260, y, 190, 56, k, t, s, ts=12, ss=10.4))
    o.append(P("M152,96 C200,96 210,48 258,48", "t"))
    o.append(P("M152,104 C205,104 210,120 258,120", "t"))
    o.append(A(355, 78, 355, 162, "m"))
    o.append(T(362, 150, "visible o‘qiladi", "d-m", 10))
    o.append(T(0, 168, "1. track: o‘qishda", "d-tt", 11, 700))
    o.append(T(0, 184, "bog‘liqlik yoziladi", "d-m", 10.4))
    o.append(B(490, 20, 186, 196, "b", None, []))
    o.append(T(504, 44, "2. trigger: yozishda", "d-tc", 11.5, 700))
    o.append(T(504, 68, "filter.value = 'done'", "d-t", 11, 500, mono=True))
    o.append(T(504, 96, "→ computed eskirgan deb", "d-t", 11))
    o.append(T(504, 112, "  belgilanadi (lazy)", "d-t", 11))
    o.append(T(504, 136, "→ watch callback navbatga", "d-t", 11))
    o.append(T(504, 160, "→ render navbatga; hammasi", "d-t", 11))
    o.append(T(504, 176, "  bitta microtask’da (nextTick)", "d-t", 11))
    o.append(T(504, 204, "bog‘liq bo‘lmaganlar ishlamaydi", "d-tt", 10.6, 600))
    return svg(680, 226, "".join(o), "Vue reaktivligi: track va trigger")


@dg
def vue_lifecycle():
    o = [R(0, 0, 150, 200, "zt"), T(12, 18, "Server (SSR)", "d-tt", 11.5, 700), R(162, 0, 518, 200, "zb"), T(174, 18, "Faqat brauzer", "d-tb", 11.5, 700)]
    o.append(B(12, 32, 126, 44, "bT", "setup()", ["holat, computed"], ts=12, ss=10))
    o.append(B(12, 90, 126, 44, "bw", "onServerPrefetch", ["SSR ma’lumoti"], ts=11, ss=10))
    o.append(T(12, 160, "onMounted va keyingilari", "d-m", 10))
    o.append(T(12, 174, "serverda ishlamaydi", "d-m", 10))
    steps = [("onBeforeMount", 176, 32), ("onMounted", 312, 32), ("onBeforeUpdate", 448, 32), ("onUpdated", 448, 96), ("onBeforeUnmount", 176, 146), ("onUnmounted", 312, 146)]
    for t, x, y in steps:
        k = "bB" if t == "onMounted" else ("bC" if t == "onUnmounted" else "bw")
        o.append(B(x, y, 124, 44, k, t, ts=11.5, a="middle", mono=True, tw=600))
    o.append(A(140, 54, 174, 54, "m"))
    o.append(A(302, 54, 310, 54, "m"))
    o.append(A(438, 54, 446, 54, "m"))
    o.append(A(510, 78, 510, 94, "m"))
    o.append(P("M572,118 H600 V54 H574", "m"))
    o.append(T(604, 90, "holat", "d-m", 10))
    o.append(T(604, 104, "o‘zgarsa", "d-m", 10))
    o.append(P("M374,78 V112 H238 V144", "m", dash=True))
    o.append(T(246, 130, "komponent olib tashlanganda", "d-m", 10))
    o.append(A(302, 168, 310, 168, "m"))
    o.append(T(448, 160, "onMounted: DOM, fokus, chart", "d-tb", 10.6, 600))
    o.append(T(448, 178, "onUnmounted: listener, interval,", "d-tc", 10.6, 600))
    o.append(T(448, 192, "observer’ni tozalash", "d-tc", 10.6, 600))
    return svg(680, 204, "".join(o), "Vue komponent hayot sikli")


@dg
def vue_comm():
    o = []
    o.append(B(250, 0, 180, 46, "bn", "Ota komponent", ["TaskBoard"], a="middle", ts=12.5, ss=10.4))
    o.append(B(60, 120, 180, 46, "bw", "Bola", ["TaskCard"], a="middle", ts=12.5, ss=10.4))
    o.append(B(440, 120, 180, 46, "bw", "Bola", ["TaskFilters"], a="middle", ts=12.5, ss=10.4))
    o.append(B(60, 214, 180, 40, "bw", "Nevara (chuqur)", ["CardMenu"], a="middle", ts=11.5, ss=10))
    o.append(B(440, 214, 180, 40, "bt", "Pinia store", ["useTaskStore()"], a="middle", ts=11.5, ss=10))
    o.append(P("M280,48 C240,80 180,90 160,118", "b"))
    o.append(T(196, 78, "props ↓", "d-tb", 11, 700))
    o.append(P("M130,118 C130,80 200,40 248,28", "c"))
    o.append(T(54, 70, "emit ↑", "d-tc", 11, 700))
    o.append(P("M400,48 C440,80 500,90 520,118", "t"))
    o.append(P("M560,118 C560,80 470,40 432,28", "t"))
    o.append(T(552, 70, "v-model ⇅", "d-tt", 11, 700))
    o.append(P("M250,30 C20,40 10,200 58,234", "m", dash=True))
    o.append(T(0, 182, "provide/inject ⇣", "d-m", 10.6, 700))
    o.append(A(150, 168, 150, 212, "b"))
    o.append(T(156, 196, "slot kontenti", "d-tb", 10, 600))
    o.append(A(530, 168, 530, 212, "t"))
    o.append(P("M242,234 H438", "t"))
    o.append(T(262, 228, "umumiy holat — store orqali", "d-tt", 10.4, 600))
    return svg(680, 258, "".join(o), "Vue komponentlari muloqoti")
