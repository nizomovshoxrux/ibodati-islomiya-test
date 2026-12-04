from diagrams import *  # noqa

ROWS = [
    ("2025-10", ["Next.js 16", "React Compiler 1.0"], ["Playwright Agents"], []),
    ("2025-11", [], [], ["Shai-Hulud 2.0"]),
    ("2025-12", [], [], ["React2Shell (CVE-2025-55182)", "npm klassik token’lar bekor"]),
    ("2026-01", ["Vue Router 5"], [], []),
    ("2026-02", [], ["npm minimumReleaseAge"], ["Trusted Types — Baseline", "setHTML: Firefox 148"]),
    ("2026-03", ["Temporal — Stage 4"], ["Vite 8 (Rolldown)"], ["Axios hujumi"]),
    ("2026-04", [], [], ["AI agent konfiguratsiyalari", "~o‘g‘irlana boshladi"]),
    ("2026-05", [], ["Tailwind CSS 4.3"], ["TanStack, @antv hujumlari", "Nuxt advisory’lari"]),
    ("2026-06", ["ES2026 tasdiqlandi"], [], ["Red Hat paketlari"]),
    ("2026-07", ["TypeScript 7.0 · Pinia 4", "Nuxt 4.5 · Nuxt 3 EOL"], ["npm 12"], ["Nuxt: RCE tuzatildi"]),
    ("2026-08", ["Next.js 16.3"], ["Zod 4.5"], []),
    ("2026-09", ["React 19.3"], ["Vitest 5 · VueUse 15", "MSW 3 · Vite+ 1.0"], []),
    ("2026-10", ["Nuxt 4.6 · Next.js 16.4"], [], []),
    ("2026-11", ["Nuxt 4.7", "Vue 3.6 RC"], [], ["Nuxt 4.7: 4 advisory"]),
]


@dg
def news_timeline():
    lanes = [(96, 196, "Framework va til", "bb", "d-tb", "b"), (300, 176, "Asboblar", "bt", "d-tt", "t"),
             (484, 196, "Xavfsizlik", "bc", "d-tc", "c")]
    o = []
    for x, w, t, k, tc, _ in lanes:
        o.append(B(x, 0, w, 26, k, None, []))
        o.append(T(x + 10, 17, t, tc, 11.5, 700))
    y = 36
    body = []
    for month, *cells in ROWS:
        n = max(1, *(len(c) for c in cells))
        h = 8 + 14 * n
        body.append(L(0, y - 3, 680, y - 3, "g"))
        body.append(T(0, y + 12, month, "d-h", 11, 700, mono=True))
        for (x, w, _, _, tc, dot), items in zip(lanes, cells):
            for i, s in enumerate(items):
                yy = y + 12 + i * 14
                if not s.startswith("~"):
                    body.append(C(x + 8, yy - 4, 3.2, {"b": "bB", "t": "bT", "c": "bC"}[dot]))
                body.append(T(x + 18, yy, s.lstrip("~"), "d-t", 10.4))
        y += h + 6
    o.append(L(86, 30, 86, y - 4, "g"))
    o.extend(body)
    return svg(680, y, "".join(o), "2025–2026 xronologiyasi")
