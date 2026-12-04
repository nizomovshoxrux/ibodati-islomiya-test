"""SVG diagrammalar. Ranglar CSS klasslari orqali (light/dark mavzuga moslashadi)."""
import html as _h

def esc(s):
    return _h.escape(str(s), quote=False)

MARKERS = ('<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>'
           + "".join(f'<marker id="a{k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" '
                     f'orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="{c}"/></marker>'
                     for k, c in (("m", "d-fm"), ("b", "d-fb"), ("t", "d-ft"), ("c", "d-fc"), ("n", "d-fn")))
           + "</defs></svg>")

def svg(w, h, body, label=""):
    return (f'<svg viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" role="img" '
            f'aria-label="{_h.escape(label)}">{body}</svg>')

def T(x, y, s, c="d-t", size=12, w=400, a="start", mono=False, italic=False):
    cls = c + (" d-mono" if mono else "")
    st = ' font-style="italic"' if italic else ""
    return f'<text x="{x}" y="{y}" class="{cls}" font-size="{size}" font-weight="{w}" text-anchor="{a}"{st}>{esc(s)}</text>'

DARK = ("bn", "bB", "bT", "bC")

def B(x, y, w, h, k="b", title=None, sub=(), r=6, ts=12.5, ss=10.8, a="start", pad=10, tc=None, sc=None, mono=False, tw=700):
    out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" class="d-{k}"/>']
    dark = k in DARK
    tc = tc or ("d-w" if dark else "d-h")
    sc = sc or ("d-wm" if dark else "d-m")
    if isinstance(sub, str):
        sub = (sub,)
    lt, ls = ts * 1.28, ss * 1.38
    total = (lt if title else 0) + ls * len(sub)
    yy = y + (h - total) / 2
    tx = x + w / 2 if a == "middle" else x + pad
    if title:
        yy += ts * 0.98
        out.append(T(tx, round(yy, 1), title, tc, ts, tw, a, mono))
        yy += lt - ts * 0.98
    for s in sub:
        yy += ss * 1.02
        out.append(T(tx, round(yy, 1), s, sc, ss, 400, a, mono))
        yy += ls - ss * 1.02
    return "".join(out)

def A(x1, y1, x2, y2, c="m", dash=False, w=None):
    cls = {"m": "d-l", "b": "d-lb", "t": "d-lt", "c": "d-lc", "n": "d-l"}[c] + (" d-dash" if dash else "")
    sw = f' stroke-width="{w}"' if w else ""
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" class="{cls}"{sw} marker-end="url(#a{c})"/>'

def P(d, c="m", dash=False, arrow=True, w=None):
    cls = {"m": "d-l", "b": "d-lb", "t": "d-lt", "c": "d-lc", "g": "d-lg"}[c] + (" d-dash" if dash else "")
    sw = f' stroke-width="{w}"' if w else ""
    mk = f' marker-end="url(#a{c})"' if arrow and c != "g" else ""
    return f'<path d="{d}" class="{cls}"{sw}{mk}/>'

def L(x1, y1, x2, y2, c="g", dash=False, w=None):
    cls = {"m": "d-l", "b": "d-lb", "t": "d-lt", "c": "d-lc", "g": "d-lg"}[c] + (" d-dash" if dash else "")
    sw = f' stroke-width="{w}"' if w else ""
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" class="{cls}"{sw}/>'

def R(x, y, w, h, k="z", r=8):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" class="d-{k}"/>'

def C(x, y, r, k="bB", label=None, tc="d-w", size=11):
    out = f'<circle cx="{x}" cy="{y}" r="{r}" class="d-{k}"/>'
    if label is not None:
        out += T(x, y + size * 0.36, label, tc, size, 700, "middle")
    return out


DG = {}
def dg(fn):
    DG[fn.__name__] = fn
    return fn

import importlib, pathlib as _pl  # noqa: E402
for _f in sorted(_pl.Path(__file__).parent.glob('dg*.py')):
    if _f.stem != 'diagrams':
        importlib.import_module(_f.stem)
