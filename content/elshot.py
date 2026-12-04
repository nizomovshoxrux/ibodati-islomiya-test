import asyncio, sys, pathlib
from playwright.async_api import async_playwright
async def main(path, outdir, sel, w, theme):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width": w, "height": 900}, device_scale_factor=1, color_scheme=theme)
        html = pathlib.Path(path).read_text()
        doc = '<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + html + '</html>'
        tmp = pathlib.Path(path).resolve().with_name('_preview.html'); tmp.write_text(doc)
        await pg.goto(tmp.as_uri()); await pg.wait_for_timeout(300)
        els = await pg.query_selector_all(sel)
        for i, e in enumerate(els):
            await e.screenshot(path=f"{outdir}/el-{i}.png")
        print(len(els), "elements")
        await b.close()
a = sys.argv
asyncio.run(main(a[1], a[2], a[3], int(a[4]), a[5] if len(a) > 5 else "light"))
