#!/usr/bin/env python3
"""Tom 1 — Frontend qo'llanma. Bitta Markdown manbadan ikki natija:
   out/frontend-qollanma.html  (interaktiv veb, artifact)
   out/fullstack-qollanma-tom-1-frontend.pdf  (Chrome orqali, 2 bosqichli sahifa raqamlari)
"""
import re, sys, html, json, pathlib, asyncio
from markdown_it import MarkdownIt
from mdit_py_plugins.container import container_plugin
from pygments import highlight
from pygments.lexers import get_lexer_by_name
from pygments.formatters import HtmlFormatter
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import diagrams

ROOT = pathlib.Path(__file__).parent
SRC, OUT = ROOT / "tom1", ROOT.parent / "out"
WEB_OUT = OUT / "frontend-qollanma-static.html"
PRINT_HTML = OUT / "print.html"
PDF_OUT = OUT / "fullstack-qollanma-tom-1-frontend.pdf"

# ------------------------------------------------------------------ helpers
_UZ = str.maketrans({"‘": "", "’": "", "'": "", "ʻ": "", "ʼ": "", "`": ""})

def slugify(s: str) -> str:
    s = re.sub(r"<[^>]+>", "", s).lower().translate(_UZ)
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s[:50] or "bolim"

LANG_ALIAS = {"js": "javascript", "ts": "typescript", "sh": "bash", "shell": "bash",
              "txt": "text", "yml": "yaml", "md": "markdown"}
LANG_LABEL = {"js": "JavaScript", "javascript": "JavaScript", "ts": "TypeScript", "typescript": "TypeScript",
              "vue": "Vue SFC", "sh": "Terminal", "bash": "Terminal", "console": "Terminal", "json": "JSON",
              "css": "CSS", "html": "HTML", "yaml": "YAML", "yml": "YAML", "http": "HTTP", "diff": "Diff",
              "ini": "Config", "tsx": "React TSX", "jsx": "React JSX", "text": "Matn", "txt": "Matn"}

LEVELS = {"oson": "o", "o‘rta": "m", "o'rta": "m", "qiyin": "h"}

# ------------------------------------------------------------------ markdown
APP = {'on': False}


def make_md():
    md = MarkdownIt("commonmark", {"html": True, "linkify": False, "typographer": False}).enable("table").enable("strikethrough")

    # fenced code -> highlighted block with header + copy button
    def fence(self, tokens, idx, options, env):
        t = tokens[idx]
        info = t.info.strip()
        m = re.match(r"^(\S*)\s*(?:\[(.*?)\])?\s*$", info)
        lang = (m.group(1) if m else "") or "text"
        meta = (m.group(2) if m else "") or ""
        kind = ""
        if meta.startswith("bad:") or meta == "bad":
            kind, meta = "bad", meta[4:].strip() or "Noto‘g‘ri"
        elif meta.startswith("good:") or meta == "good":
            kind, meta = "good", meta[5:].strip() or "To‘g‘ri"
        try:
            lexer = get_lexer_by_name(LANG_ALIAS.get(lang, lang))
        except Exception:
            lexer = get_lexer_by_name("text")
        code = t.content.rstrip("\n")
        hl = highlight(code, lexer, HtmlFormatter(nowrap=True))
        label = LANG_LABEL.get(lang, lang.upper())
        badge = ""
        if kind == "bad":
            badge = '<span class="code-k bad">✕ Noto‘g‘ri</span>'
        elif kind == "good":
            badge = '<span class="code-k good">✓ To‘g‘ri</span>'
        fname = f'<span class="code-f">{html.escape(meta)}</span>' if meta and kind == "" else (
            f'<span class="code-f">{html.escape(meta)}</span>' if meta and meta not in ("Noto‘g‘ri", "To‘g‘ri") else "")
        head = (f'<div class="code-h"><span class="code-l">{label}</span>{badge}{fname}'
                f'<button class="copy" type="button" aria-label="Kodni nusxalash">Nusxa</button></div>')
        cls = "code" + (f" code-{kind}" if kind else "")
        if APP['on']:
            runnable = lang in ("js", "javascript", "ts", "typescript") and kind != "bad"
            tryb = (f'<button class="try" type="button" data-lang="{"ts" if lang.startswith("t") else "js"}">▶ Konsolda sinash</button>' if runnable else "")
            head = head.replace('<button class="copy"', tryb + '<button class="copy"')
        return f'<div class="{cls}">{head}<pre><code>{hl}</code></pre></div>\n'
    md.add_render_rule("fence", fence)

    # headings with ids + section numbers + TOC collection
    def heading_open(self, tokens, idx, options, env):
        t = tokens[idx]
        lvl = int(t.tag[1])
        text = tokens[idx + 1].content
        if lvl in (2, 3) and env.get("num") is not None:
            base = f"c{env['num']}-" + slugify(text)
            sid, k = base, 2
            while sid in env["ids"]:
                sid, k = f"{base}-{k}", k + 1
            env["ids"].add(sid)
            if lvl == 2:
                env["sec"] += 1
                num = f"{env['num']}.{env['sec']}" if env["num"] else f"{env['sec']}"
                env["toc"].append((sid, num, md.renderInline(text)))
                return f'<h2 id="{sid}"><span class="sn">{num}</span> '
            return f'<h3 id="{sid}">'
        return f"<{t.tag}>"
    md.add_render_rule("heading_open", heading_open)

    md.add_render_rule("table_open", lambda s, t, i, o, e: '<div class="tw"><table>\n')
    md.add_render_rule("table_close", lambda s, t, i, o, e: "</table></div>\n")

    def link_open(self, tokens, idx, options, env):
        href = tokens[idx].attrGet("href") or ""
        if href.startswith("http"):
            tokens[idx].attrSet("rel", "noopener")
            tokens[idx].attrSet("class", "ext")
        return self.renderToken(tokens, idx, options, env)
    md.add_render_rule("link_open", link_open)

    # ---- containers
    def title_of(t, name):
        return t.info.strip()[len(name):].strip()

    BOX = {"note": "Eslatma", "tip": "Maslahat", "warn": "Diqqat", "sec": "Xavfsizlik",
           "new": "Yangi", "why": "Nega bu muhim", "q": "Nazorat savollari", "rule": "Qoida",
           "rare": "Kamroq kerak bo‘ladi — kerak bo‘lsa hujjatdan qarang"}
    for kind, label in BOX.items():
        def mk(kind=kind, label=label):
            def render(self, tokens, idx, options, env):
                t = tokens[idx]
                if t.nesting == 1:
                    ttl = title_of(t, kind)
                    ttl_html = md.renderInline(ttl) if ttl else label
                    tag = f'<span class="box-tag">{label}</span>' if ttl and kind in ("sec", "new", "warn") else ""
                    return f'<div class="box box-{kind}"><div class="box-t">{tag}{ttl_html}</div>\n'
                return "</div>\n"
            return render
        container_plugin(md, kind, render=mk())

    # API card: ::: api signature | badge
    def api_render(self, tokens, idx, options, env):
        t = tokens[idx]
        if t.nesting == 1:
            raw = title_of(t, "api")
            sig, _, badge = raw.partition(" ¦ ")
            sig = sig.strip()
            core = re.sub(r"^[<{:@$\s]+", "", sig.replace("new ", ""))
            name = re.split(r"[(<>{=\s/]", core, maxsplit=1)[0] or core or sig
            base = f"api{env['num']}-" + slugify(name)
            aid, k = base, 2
            while aid in env["ids"]:
                aid, k = f"{base}-{k}", k + 1
            env["ids"].add(aid)
            env["api"] = env.get("api", 0) + 1
            b = f'<span class="api-badge">{html.escape(badge.strip())}</span>' if badge.strip() else ""
            return (f'<div class="api" id="{aid}"><div class="api-h"><code class="api-sig">{html.escape(sig)}</code>{b}</div>'
                    f'<div class="api-b">\n')
        return "</div></div>\n"
    container_plugin(md, "api", render=api_render)

    def ex_render(self, tokens, idx, options, env):
        t = tokens[idx]
        if t.nesting == 1:
            raw = title_of(t, "ex")
            lvl, _, ttl = raw.partition("|")
            lvl = lvl.strip()
            env["ex"] += 1
            exid = f"{env['num']}.{env['ex']}"
            env["cur_ex"] = exid
            code = LEVELS.get(lvl, "m")
            if APP['on']:
                import json as _j
                return "\n<!--EXS " + _j.dumps({"id": exid, "lvl": lvl or "o‘rta", "title": md.renderInline(ttl.strip())}, ensure_ascii=False).replace("--", "\\u002d\\u002d") + "-->\n"
            return (f'<div class="ex" id="ex-{exid.replace(".", "-")}" data-ex="{exid}">'
                    f'<div class="ex-h"><span class="ex-n">{exid}</span>'
                    f'<span class="lvl lvl-{code}">{html.escape(lvl or "o‘rta")}</span>'
                    f'<span class="ex-t">{md.renderInline(ttl.strip())}</span>'
                    f'<label class="done"><input type="checkbox" data-ex="{exid}"><span>Bajarildi</span></label></div>\n'
                    f'<div class="ex-b">\n')
        return "\n<!--EXE-->\n" if APP['on'] else "</div></div>\n"
    container_plugin(md, "ex", render=ex_render)

    def ans_render(self, tokens, idx, options, env):
        t = tokens[idx]
        if APP['on']:
            return "\n<!--ANS-->\n" if t.nesting == 1 else "\n<!--/ANS-->\n"
        if t.nesting == 1:
            return (f'<details class="ans" data-ex="{env.get("cur_ex", "")}"><summary>Javob va izoh</summary>'
                    f'<div class="ans-b">\n')
        return "</div></details>\n"
    container_plugin(md, "ans", render=ans_render)

    def fig_render(self, tokens, idx, options, env):
        t = tokens[idx]
        if t.nesting == 1:
            env["fig"] += 1
            env.setdefault("figcap", []).append(title_of(t, "fig"))
            return '<figure class="fig"><div class="fig-s">\n'
        cap = env["figcap"].pop()
        n = f"{env['num']}.{env['fig']}"
        return (f'</div><figcaption><b>Rasm {n}.</b> {md.renderInline(cap)}</figcaption></figure>\n')
    container_plugin(md, "fig", render=fig_render)

    def cols_render(self, tokens, idx, options, env):
        return '<div class="cols">\n' if tokens[idx].nesting == 1 else "</div>\n"
    container_plugin(md, "cols", render=cols_render)

    def col_render(self, tokens, idx, options, env):
        t = tokens[idx]
        if t.nesting == 1:
            ttl = title_of(t, "col")
            return f'<div class="col">' + (f'<div class="col-t">{md.renderInline(ttl)}</div>' if ttl else "") + "\n"
        return "</div>\n"
    container_plugin(md, "col", render=col_render)

    def src_render(self, tokens, idx, options, env):
        if tokens[idx].nesting == 1:
            return '<div class="src"><div class="src-t">Manbalar va qo‘shimcha o‘qish</div>\n'
        return "</div>\n"
    container_plugin(md, "src", render=src_render)

    def raw_render(self, tokens, idx, options, env):  # wrapper with custom class
        t = tokens[idx]
        if t.nesting == 1:
            cls = title_of(t, "div") or "blk"
            return f'<div class="{html.escape(cls)}">\n'
        return "</div>\n"
    container_plugin(md, "div", render=raw_render)
    return md


MD = make_md()

def parse_front(text):
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    meta = {}
    if m:
        for line in m.group(1).splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                meta[k.strip()] = v.strip()
        text = text[m.end():]
    return meta, text


def render_chapters():
    chapters = []
    for f in sorted(SRC.glob("*.md")):
        meta, body = parse_front(f.read_text(encoding="utf-8"))
        num = int(meta.get("num", "0"))
        env = {"num": num, "sec": 0, "ex": 0, "fig": 0, "ids": set(), "toc": []}
        body_html = MD.render(body, env)
        def _dg(m):
            fn = diagrams.DG.get(m.group(1))
            if not fn:
                print("  !! diagram topilmadi:", m.group(1)); return ""
            return fn()
        body_html = re.sub(r"<!--dg:(\w+)-->", _dg, body_html)
        body_html = re.sub(r"<strong>([^<]{2,34}:)</strong>", r'<strong class="lbl">\1</strong>', body_html)
        chapters.append({"num": num, "meta": meta, "html": body_html, "toc": env["toc"],
                         "ex": env["ex"], "api": env.get("api", 0), "file": f.name})
    return chapters


def chapter_header(ch, mode):
    m = ch["meta"]
    num = ch["num"]
    label = "Kirish" if num == 0 else f"{num}-bob"
    zone = m.get("zone", "")
    facts = []
    if m.get("roadmap"):
        facts.append(f'<span><b>Roadmap:</b> {html.escape(m["roadmap"])}</span>')
    if ch.get("api"):
        facts.append(f'<span><b>To‘liq tushuntirilgan API:</b> {ch["api"]} ta</span>')
    if ch["ex"]:
        facts.append(f'<span><b>Mashqlar:</b> {ch["ex"]} ta</span>')
    if m.get("time"):
        facts.append(f'<span><b>O‘qish va amaliyot:</b> {html.escape(m["time"])}</span>')
    if m.get("versions"):
        facts.append(f'<span><b>Versiyalar:</b> {html.escape(m["versions"])}</span>')
    return (f'<header class="ch-h z-{zone}"><div class="ch-k">{label}'
            + (f' · {html.escape(m.get("zonename", ""))}' if m.get("zonename") else "")
            + f'</div><h1 id="ch-{num}-t">{MD.renderInline(m.get("title", ""))}</h1>'
            + (f'<p class="ch-en">{html.escape(m["en"])}</p>' if m.get("en") else "")
            + (f'<p class="ch-lead">{MD.renderInline(m["lead"])}</p>' if m.get("lead") else "")
            + (f'<div class="ch-f">{"".join(facts)}</div>' if facts else "")
            + "</header>")


def assemble_body(chapters, mode):
    parts = []
    for ch in chapters:
        parts.append(f'<article class="chapter" id="ch-{ch["num"]}" data-ch="{ch["num"]}">'
                     + chapter_header(ch, mode) + '<div class="ch-body">' + ch["html"] + "</div></article>")
    return "\n".join(parts)


# ------------------------------------------------------------------ web
def sidebar(chapters):
    items = []
    for ch in chapters:
        num = ch["num"]
        label = "Kirish" if num == 0 else f"{num}"
        subs = "".join(f'<li><a href="#{sid}"><span class="sn">{n}</span>{t}</a></li>' for sid, n, t in ch["toc"])
        prog = (f'<span class="prog" data-ch="{num}" data-total="{ch["ex"]}">0/{ch["ex"]}</span>' if ch["ex"] else "")
        items.append(f'<li class="tc" data-ch="{num}"><div class="tc-row"><a class="tc-a" href="#ch-{num}">'
                     f'<span class="tc-n">{label}</span><span class="tc-t">{MD.renderInline(ch["meta"].get("short", ch["meta"].get("title", "")))}</span></a>'
                     f'{prog}<button class="tc-x" type="button" aria-label="Bo‘limlarni ochish"></button></div>'
                     f'<ul class="tc-s">{subs}</ul></li>')
    return "<ol class=\"toc\">" + "".join(items) + "</ol>"


def build_web(chapters):
    css = "\n".join((ROOT / n).read_text(encoding="utf-8") for n in ("base.css", "code.css", "web.css"))
    js = (ROOT / "app.js").read_text(encoding="utf-8")
    hero = (ROOT / "hero.html").read_text(encoding="utf-8")
    total_ex = sum(c["ex"] for c in chapters)
    total_api = sum(c.get("api", 0) for c in chapters if c["num"] > 0)
    hero = hero.replace("{{TOTAL_API}}", str(total_api)).replace("{{TOTAL_EX}}", str(total_ex)).replace("{{CHAPTERS}}", str(sum(1 for c in chapters if c["num"] > 0)))
    page = f"""<title>Frontend qo‘llanma</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="Full-stack + AI qo‘llanma, 1-tom: veb asoslari, JavaScript, TypeScript, Vue, Nuxt, arxitektura, xavfsizlik va testlash.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<style>
{css}
</style>
<div class="top" id="top"><button class="menu" id="menuBtn" type="button" aria-controls="side" aria-expanded="false">Mundarija</button><a class="top-t" href="#ch-0">Frontend qo‘llanma <span>· 1-tom</span></a><span class="top-p" id="topProg"></span></div>
{diagrams.MARKERS}
<div class="shell">
<aside class="side" id="side" aria-label="Mundarija">
  <div class="side-h"><a href="#hero" class="brand">Full-stack + AI<br><b>Qo‘llanma · 1-tom</b></a></div>
  <label class="search"><span class="vh">Qidirish</span><input id="q" type="search" placeholder="Qidirish: useFetch, closure, CSRF…" autocomplete="off"></label>
  <div class="results" id="results" hidden></div>
  <nav id="tocNav">{sidebar(chapters)}</nav>
  <div class="side-f"><span id="allProg">0/{total_ex}</span> mashq bajarildi · <button type="button" id="resetProg">tozalash</button></div>
</aside>
<div class="scrim" id="scrim" hidden></div>
<main class="main" id="main">
{hero}
{assemble_body(chapters, "web")}
<footer class="foot"><p>Full-stack + AI Engineering qo‘llanmasi · 1-tom: Frontend · Holat: 2026-yil dekabr. Versiyalar va yangiliklar rasmiy manbalardan tekshirilgan; har bob oxirida havolalar bor.</p></footer>
</main>
</div>
<script>
{js}
</script>
"""
    WEB_OUT.write_text(page, encoding="utf-8")
    return total_ex


# ------------------------------------------------------------------ print / PDF
def build_print(chapters, pages=None):
    css = "\n".join((ROOT / n).read_text(encoding="utf-8") for n in ("base.css", "code.css", "print.css"))
    cover = (ROOT / "cover.html").read_text(encoding="utf-8")
    total_ex = sum(c["ex"] for c in chapters)
    total_api = sum(c.get("api", 0) for c in chapters if c["num"] > 0)
    cover = cover.replace("{{TOTAL_EX}}", str(total_ex)).replace("{{TOTAL_API}}", str(total_api))
    def pg(sid):
        if pages is None:
            return "00"
        return str(pages.get(sid, "??"))
    toc = ['<section class="ptoc"><div class="ptoc-k">Mundarija</div><h1>Mundarija</h1><div class="ptoc-l">']
    for ch in chapters:
        num = ch["num"]
        label = "Kirish" if num == 0 else f"{num}-bob"
        toc.append(f'<div class="pt-c"><a href="#ch-{num}-t"><span class="pt-n">{label}</span>'
                   f'<span class="pt-t">{MD.renderInline(ch["meta"].get("title", ""))}</span><span class="pt-d"></span>'
                   f'<span class="pt-p">{pg(f"ch-{num}-t")}</span></a></div>')
        if num == 0:
            continue
        for sid, n, t in ch["toc"]:
            toc.append(f'<div class="pt-s"><a href="#{sid}"><span class="pt-n">{n}</span><span class="pt-t">{t}</span>'
                       f'<span class="pt-d"></span><span class="pt-p">{pg(sid)}</span></a></div>')
    toc.append("</div></section>")
    fonts = f"""
@font-face{{font-family:"Inter";src:url("{(ROOT/'fonts/Inter-Regular.ttf').as_uri()}");font-weight:400}}
@font-face{{font-family:"Inter";src:url("{(ROOT/'fonts/Inter-Italic.ttf').as_uri()}");font-weight:400;font-style:italic}}
@font-face{{font-family:"Inter";src:url("{(ROOT/'fonts/Inter-Medium.ttf').as_uri()}");font-weight:500}}
@font-face{{font-family:"Inter";src:url("{(ROOT/'fonts/Inter-SemiBold.ttf').as_uri()}");font-weight:600}}
@font-face{{font-family:"Inter";src:url("{(ROOT/'fonts/Inter-Bold.ttf').as_uri()}");font-weight:700 800}}
@font-face{{font-family:"Inter Display";src:url("{(ROOT/'fonts/InterDisplay-Bold.ttf').as_uri()}");font-weight:700}}
"""
    page = f"""<!doctype html><html lang="uz" data-theme="light"><head><meta charset="utf-8">
<title>Full-stack + AI qo‘llanma — 1-tom: Frontend</title>
<style>{fonts}
{css}</style></head><body class="print">
{diagrams.MARKERS}
{cover}
{''.join(toc)}
{assemble_body(chapters, "print")}
</body></html>"""
    PRINT_HTML.write_text(page, encoding="utf-8")


PREP_JS = r"""
() => {
  // move answers to the end of each chapter
  document.querySelectorAll('article.chapter').forEach(ch => {
    const list = ch.querySelectorAll('details.ans');
    if (!list.length) return;
    const sec = document.createElement('section');
    sec.className = 'answers';
    sec.innerHTML = '<h3 class="answers-h">Mashqlar javoblari</h3>';
    list.forEach(d => {
      const item = document.createElement('div');
      item.className = 'ans-item';
      const n = document.createElement('div'); n.className = 'ans-n'; n.textContent = d.dataset.ex;
      item.appendChild(n);
      item.appendChild(d.querySelector('.ans-b'));
      sec.appendChild(item);
      const ref = document.createElement('div'); ref.className = 'ans-ref';
      ref.textContent = 'Javob bob oxirida: ' + d.dataset.ex;
      d.replaceWith(ref);
    });
    const src = ch.querySelector('.ch-body > .src');
    if (src) src.before(sec); else ch.querySelector('.ch-body').appendChild(sec);
  });
  document.querySelectorAll('button.copy, label.done').forEach(e => e.remove());
}
"""

async def render_pdf(path_pdf):
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--font-render-hinting=none"])
        pg = await b.new_page()
        await pg.goto(PRINT_HTML.as_uri(), wait_until="networkidle")
        await pg.evaluate(PREP_JS)
        await pg.evaluate("document.fonts.ready")
        await pg.pdf(path=str(path_pdf), prefer_css_page_size=True, print_background=True, outline=True, tagged=True)
        await b.close()


def find_pages(pdf_path):
    from pypdf import PdfReader
    r = PdfReader(str(pdf_path))
    res = {}
    for name, d in r.named_destinations.items():
        try:
            res[name.lstrip("/")] = r.get_destination_page_number(d) + 1
        except Exception:
            pass
    return res, len(r.pages)


def build_pdf(chapters):
    from pypdf import PdfReader, PdfWriter
    build_print(chapters, None)
    tmp = OUT / "_pass1.pdf"
    asyncio.run(render_pdf(tmp))
    pages, n = find_pages(tmp)
    build_print(chapters, pages)
    asyncio.run(render_pdf(PDF_OUT))
    pages2, n2 = find_pages(PDF_OUT)
    if any(pages.get(k) != pages2.get(k) for k in pages2):
        build_print(chapters, pages2)
        asyncio.run(render_pdf(PDF_OUT))
        pages2, n2 = find_pages(PDF_OUT)
    r = PdfReader(str(PDF_OUT)); w = PdfWriter(clone_from=r)
    w.add_metadata({"/Title": "Full-stack + AI qo‘llanma — 1-tom: Frontend",
                    "/Subject": "JavaScript, TypeScript, Vue 3, Nuxt, frontend arxitekturasi, xavfsizlik va testlash",
                    "/Keywords": "JavaScript, TypeScript, Vue, Nuxt, Pinia, Vite, Tailwind, frontend security, qo‘llanma",
                    "/Creator": "Full-stack + AI qo‘llanma · 1-tom"})
    with open(PDF_OUT, "wb") as f:
        w.write(f)
    tmp.unlink(missing_ok=True)
    missing = [k for k in pages2 if pages2[k] is None]
    print("PDF pages:", n2)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    chs = render_chapters()
    total = build_web(chs)
    print("chapters:", len(chs), "| exercises:", total, "| web:", WEB_OUT.stat().st_size // 1024, "KB")
    for c in chs:
        print(f"  {c['num']:>2} {c['file']:<28} ex={c['ex']:>2} api={c.get('api',0):>3} sections={len(c['toc'])}")
    if "--pdf" in sys.argv:
        build_pdf(chs)
