from diagrams import *  # noqa


@dg
def vr_model():
    o = [R(0, 0, 330, 214, "zt"), T(12, 20, "Vue: faqat bog‘liq effektlar", "d-tt", 11.5, 700),
         R(350, 0, 330, 214, "zb"), T(362, 20, "React: komponent funksiyasi qayta chaqiriladi", "d-tb", 11.5, 700)]
    o.append(B(12, 70, 150, 56, "bT", "O‘zgarish", ["filter.value = 'done'"], ts=12, ss=10.2))
    deps = [("computed: visible", "bt", True, 34), ("TaskList render", "bt", True, 76),
            ("Header render", "bw", False, 118), ("watch(sort)", "bw", False, 160)]
    for t, k, on, y in deps:
        o.append(B(190, y, 128, 34, k, t, [] if on else ["ishlamaydi"], ts=11, ss=9.6, tc=None if on else "d-m"))
    o.append(P("M164,92 C176,92 176,51 188,51", "t"))
    o.append(P("M164,100 C176,100 176,93 188,93", "t"))
    o.append(T(12, 160, "Proxy kim nimani", "d-m", 10.4))
    o.append(T(12, 176, "o‘qiganini biladi", "d-m", 10.4))
    o.append(T(12, 204, "faqat filter’ni o‘qiganlar qayta ishlaydi", "d-tt", 10.6, 600))
    o.append(B(364, 32, 302, 38, "bB", "setFilter('done')", ["holat yangi qiymat bilan almashtiriladi"], ts=11.5, ss=9.8))
    o.append(A(515, 72, 515, 82, "b"))
    o.append(B(364, 84, 302, 38, "bb", "TaskList() — butun funksiya qayta ishlaydi", ["barcha hisob-kitoblar qaytadan"], ts=11.5, ss=9.8))
    o.append(A(515, 124, 515, 134, "b"))
    o.append(B(364, 136, 302, 38, "bw", "Bolalar ham render qilinadi", ["React Compiler yoki memo bo‘lmasa"], ts=11.5, ss=9.8))
    o.append(T(364, 204, "virtual DOM solishtiriladi → faqat farq DOM’ga", "d-tb", 10.6, 600))
    return svg(680, 216, "".join(o), "Vue va React yangilanish modeli")
