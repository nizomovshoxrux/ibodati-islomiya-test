from diagrams import *  # noqa


@dg
def test_layers():
    o = []
    bars = [("E2E", "Playwright — butun ilova, real brauzer", "bn", 220),
            ("Integratsion", "Vitest + MSW / registerEndpoint", "bB", 300),
            ("Komponent", "Vue Test Utils · mountSuspended", "bb", 380),
            ("Unit", "Vitest — funksiya, composable, store", "bt", 450),
            ("Statik", "vue-tsc · ESLint — kod ishlamasdan", "b", 520)]
    for i, (t, s, k, w) in enumerate(bars):
        x = 270 - w / 2
        o.append(B(x, i * 44, w, 38, k, t, [s], a="middle", ts=12, ss=10))
    o.append(P("M572,212 V12", "m"))
    o.append(T(584, 22, "sekin, qimmat,", "d-h", 10.8, 700))
    o.append(T(584, 38, "real tajribaga", "d-m", 10.4))
    o.append(T(584, 52, "eng yaqin", "d-m", 10.4))
    o.append(T(584, 176, "tez, arzon,", "d-h", 10.8, 700))
    o.append(T(584, 192, "xato joyi", "d-m", 10.4))
    o.append(T(584, 206, "aniq ko‘rinadi", "d-m", 10.4))
    return svg(680, 218, "".join(o), "Test qatlamlari")


@dg
def test_ci():
    o = []
    steps = [("Install", ["--frozen-lockfile", "audit"], "bw", "~30 s"),
             ("Lint + tip", ["ESLint, vue-tsc"], "bw", "~40 s"),
             ("Vitest", ["unit, komponent,", "integratsion"], "bb", "~1 daq"),
             ("Build", ["nuxt build"], "bw", "~1 daq"),
             ("E2E", ["Playwright,", "asosiy oqimlar"], "bB", "3–6 daq"),
             ("Preview", ["deploy + smoke", "test"], "bT", "~2 daq")]
    for i, (t, s, k, tm) in enumerate(steps):
        x = i * 116
        o.append(B(x, 0, 100, 58, k, t, s, ts=12, ss=10))
        o.append(T(x + 50, 76, tm, "d-m", 10.6, 600, "middle"))
        if i < 5:
            o.append(A(x + 101, 29, x + 114, 29, "m"))
    o.append(B(0, 90, 680, 36, "bc", "Birinchi yiqilgan qadamda to‘xtaydi — tez tekshiruvlar oldin; E2E trace va hisobot artefakt sifatida saqlanadi", ts=11, tw=600))
    return svg(680, 130, "".join(o), "CI test pipeline")
