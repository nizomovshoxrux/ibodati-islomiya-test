from diagrams import *  # noqa


@dg
def ts_erasure():
    o = [R(0, 0, 680, 104, "zb"), T(12, 18, "Build vaqti (kompilyator ko‘radi)", "d-tb", 11.5, 700),
         R(0, 116, 680, 140, "zc"), T(12, 134, "Runtime (brauzer) — tiplar yo‘q", "d-tc", 11.5, 700)]
    o.append(B(14, 30, 190, 62, "bw", "task.ts", ["const t: Task = …", "t.title.toUpperCase()"], mono=True, ts=12, ss=10.4))
    o.append(A(206, 61, 240, 61, "b"))
    o.append(B(242, 30, 190, 62, "bB", "tsc / vue-tsc", ["tiplarni tekshiradi", "xato bo‘lsa — to‘xtatadi"], ts=12, ss=10.4))
    o.append(A(434, 61, 468, 61, "b"))
    o.append(B(470, 30, 196, 62, "bw", "task.js", ["const t = …", "tiplar o‘chirildi"], mono=True, ts=12, ss=10.4))
    srcs = ["API javobi", "forma kiritish", "URL query", "localStorage"]
    for i, s in enumerate(srcs):
        o.append(B(14, 146 + i * 26, 150, 22, "bw", s, ts=10.8, tw=600))
        o.append(A(166, 157 + i * 26, 236, 200, "c"))
    o.append(B(240, 170, 190, 62, "bC", "Zod: safeParse()", ["unknown → tekshirildi", "xato bo‘lsa — ushlanadi"], ts=12, ss=10.4))
    o.append(A(432, 201, 466, 201, "t"))
    o.append(B(468, 170, 198, 62, "bt", "Domen kodi", ["endi Task tipiga", "haqiqatan mos keladi"], ts=12, ss=10.4))
    return svg(680, 260, "".join(o), "TypeScript tiplari build vaqtida, Zod esa runtime chegarasida")
