import asyncio, sys, pathlib
from playwright.async_api import async_playwright
async def main(path, out, w, h, full, scroll_to=None, theme=None):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width": w, "height": h}, device_scale_factor=1, color_scheme=theme or "light")
        html = pathlib.Path(path).read_text()
        doc = '<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + html + '</html>'
        tmp = pathlib.Path(path).resolve().with_name('_preview.html'); tmp.write_text(doc)
        await pg.goto(tmp.as_uri())
        await pg.wait_for_timeout(300)
        if scroll_to:
            await pg.evaluate(f"document.querySelector('{scroll_to}').scrollIntoView()")
            await pg.wait_for_timeout(200)
        await pg.screenshot(path=out, full_page=full)
        errs = []
        await b.close()
a = sys.argv
asyncio.run(main(a[1], a[2], int(a[3]), int(a[4]), a[5] == "full", a[6] if len(a) > 6 and a[6] != "-" else None, a[7] if len(a) > 7 else None))
