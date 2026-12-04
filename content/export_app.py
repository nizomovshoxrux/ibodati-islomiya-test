"""Export the book as data for the Vue app: app/public/content.json"""
import json
import re
import html as H
import pathlib

import build

build.APP['on'] = True
ROOT = pathlib.Path(__file__).parent
REPO = ROOT.parent
OUT = REPO / "app" / "public"
OUT.mkdir(parents=True, exist_ok=True)

TAG = re.compile(r"<[^>]+>")


def text(s):
    return H.unescape(TAG.sub("", s)).strip()


VOLS = [(1, 'tom1', 'content.json'), (2, 'tom2', 'content-t2.json'), (3, 'tom3', 'content-t3.json'), (4, 'tom4', 'content-t4.json'), (5, 'tom5', 'content-t5.json')]


def export(vol, src, out_name):
    build.SRC = ROOT / src
    if not build.SRC.exists():
        return
    pre = '' if vol == 1 else f't{vol}:'
    chapters = build.render_chapters()
    data = {"chapters": [], "exercises": {}, "api": [], "search": []}
    for ch in chapters:
        m = ch["meta"]
        num = ch["num"]
        src = ch["html"]
        blocks, exs = [], []
        pos = 0
        for mm in re.finditer(r"\n<!--EXS (.*?)-->\n(.*?)\n<!--EXE-->\n", src, re.S):
            if mm.start() > pos:
                blocks.append({"t": "h", "html": src[pos:mm.start()]})
            meta = json.loads(mm.group(1))
            meta["id"] = pre + meta["id"]
            body = mm.group(2)
            am = re.search(r"\n<!--ANS-->\n(.*?)\n<!--/ANS-->\n", body, re.S)
            ans = am.group(1) if am else ""
            task = body[:am.start()] if am else body
            ex = {"id": meta["id"], "ch": num, "lvl": meta["lvl"], "title": meta["title"],
                  "task": task.strip(), "answer": ans.strip()}
            data["exercises"][meta["id"]] = ex
            exs.append(meta["id"])
            blocks.append({"t": "x", "id": meta["id"]})
            pos = mm.end()
        blocks.append({"t": "h", "html": src[pos:]})
        # merge consecutive html blocks
        merged = []
        for b in blocks:
            if merged and b["t"] == "h" and merged[-1]["t"] == "h":
                merged[-1]["html"] += b["html"]
            elif b["t"] == "h" and not b["html"].strip():
                continue
            else:
                merged.append(b)
        toc = [{"id": sid, "n": n, "title": t} for sid, n, t in ch["toc"]]
        # h3 for search
        for hm in re.finditer(r'<h([23]) id="([^"]+)">(.*?)</h\1>', src, re.S):
            data["search"].append({"k": "s", "ch": num, "id": hm.group(2), "t": text(hm.group(3))})
        for am in re.finditer(r'<div class="api" id="([^"]+)"><div class="api-h"><code class="api-sig">(.*?)</code>', src, re.S):
            sig = text(am.group(2))
            data["api"].append({"ch": num, "id": am.group(1), "sig": sig})
            data["search"].append({"k": "a", "ch": num, "id": am.group(1), "t": sig})
        for eid in exs:
            data["search"].append({"k": "x", "ch": num, "id": eid, "t": text(data["exercises"][eid]["title"])})
        data["chapters"].append({
            "num": num,
            "title": build.MD.renderInline(m.get("title", "")),
            "short": m.get("short", ""),
            "en": m.get("en", ""),
            "zone": m.get("zone", "blue"),
            "zonename": m.get("zonename", ""),
            "roadmap": m.get("roadmap", ""),
            "time": m.get("time", ""),
            "versions": m.get("versions", ""),
            "lead": build.MD.renderInline(m.get("lead", "")),
            "toc": toc,
            "blocks": merged,
            "exercises": exs,
            "api": ch.get("api", 0),
        })
        data["search"].append({"k": "c", "ch": num, "id": "", "t": text(build.MD.renderInline(m.get("title", "")))})
    p = OUT / out_name
    p.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(out_name, round(p.stat().st_size / 1024), "KB",
          "chapters", len(data["chapters"]), "exercises", len(data["exercises"]), "api", len(data["api"]))
    return data



XP_BY_LVL = {"oson": 10, "o‘rta": 20, "qiyin": 30}


def main():
    catalog = {"exercises": {}, "chapters": []}
    for vol, src, out_name in VOLS:
        data = export(vol, src, out_name)
        if not data:
            continue
        for ex_id, ex in data["exercises"].items():
            catalog["exercises"][ex_id] = XP_BY_LVL.get(ex.get("lvl"), 10)
        for ch in data["chapters"]:
            catalog["chapters"].append(str(ch["num"]) if vol == 1 else f"t{vol}:{ch['num']}")
    # backend uchun: mashqlar ro‘yxati va maksimal XP (progress sinxronida tekshiriladi)
    cat = REPO / "api" / "src" / "progress" / "catalog.json"
    if cat.parent.exists():
        cat.write_text(json.dumps(catalog, ensure_ascii=False, indent=0, sort_keys=True), encoding="utf-8")
        print("catalog.json", len(catalog["exercises"]), "exercises", len(catalog["chapters"]), "chapters")
    # styles needed by chapter html: base + code
    st = REPO / "app" / "src" / "styles"
    st.mkdir(parents=True, exist_ok=True)
    for name in ("base.css", "code.css"):
        (st / name).write_text((ROOT / name).read_text(encoding="utf-8"), encoding="utf-8")


if __name__ == "__main__":
    main()
