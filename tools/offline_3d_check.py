"""Cold-start the actual single-file release without a network.

Usage: python3 tools/offline_3d_check.py [path-to-index.html]
Needs Playwright and Chromium, as for page_check.py. Set CHROMIUM_PATH only
if running against an already installed custom Chromium binary.
"""
import argparse
import asyncio
import os
from pathlib import Path

from playwright.async_api import async_playwright


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("page", type=Path, nargs="?",
                        default=Path(__file__).resolve().parents[1] / "dist/index.html")
    parser.add_argument("--screenshot", type=Path)
    args = parser.parse_args()
    async with async_playwright() as p:
        launch = {"args": ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"]}
        if os.environ.get("CHROMIUM_PATH"):
            launch["executable_path"] = os.environ["CHROMIUM_PATH"]
        browser = await p.chromium.launch(**launch)
        try:
            for name, size in [("desktop", (1240, 850)), ("mobile", (390, 844))]:
                view = dict(width=size[0], height=size[1])
                context = await browser.new_context(viewport=view, offline=True, is_mobile=name == "mobile",
                                                    has_touch=name == "mobile")
                page = await context.new_page()
                external_scripts, errors = [], []
                page.on("request", lambda r: external_scripts.append(r.url)
                        if r.resource_type == "script" and r.url.startswith(("http:", "https:")) else None)
                page.on("pageerror", lambda e: errors.append(str(e)))
                await page.goto(args.page.resolve().as_uri() + "?seed=84190")
                await page.wait_for_function("""() => window.__v3?.().ready ||
                    document.getElementById('v3msg')?.textContent.includes('Не удалось')""", timeout=30000)
                result = await page.evaluate("""() => ({
                    ready: __v3().ready, revision: window.THREE?.REVISION,
                    seed: __lab().seed, message: document.querySelector('#v3msg').textContent,
                    modules: Object.keys(JSON.parse(document.querySelector('script[type=importmap]').textContent).imports)
                })""")
                print(name, result, "external JS:", external_scripts, flush=True)
                assert result["ready"] and result["revision"] == "170" and result["seed"] == 84190, result
                assert not external_scripts and not errors, (external_scripts, errors)
                await page.locator("#v2d").click()
                assert not await page.evaluate("() => __v3().on")
                await page.locator("#v3d").click()
                assert await page.evaluate("() => __v3().on")
                if args.screenshot and name == "desktop":
                    await page.locator("#camIsland").click()
                    await page.wait_for_timeout(1000)
                    await page.screenshot(path=str(args.screenshot))
                await context.close()
        finally:
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
