"""Cold-start the release without external network:
1. Local HTTP serving dist/ (verifies GLBs load from dist/assets/ with zero external requests).
2. Direct file:// offline open (verifies embedded fallback models work without dist/assets/).

Usage: python3 tools/offline_3d_check.py [path-to-index.html]
Needs Playwright and Chromium, as for page_check.py. Set CHROMIUM_PATH only
if running against an already installed custom Chromium binary.
"""
import argparse
import asyncio
import functools
import http.server
import os
import socketserver
import threading
from pathlib import Path

from playwright.async_api import async_playwright


class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def _start_local_server(directory: Path):
    handler = functools.partial(_QuietHandler, directory=str(directory))
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("page", type=Path, nargs="?",
                        default=Path(__file__).resolve().parents[1] / "dist/index.html")
    parser.add_argument("--screenshot", type=Path)
    args = parser.parse_args()
    dist_dir = args.page.resolve().parent
    assets_count = sum(1 for p in (dist_dir / "assets").rglob("*.glb")) if (dist_dir / "assets").exists() else 0
    httpd, port = _start_local_server(dist_dir)
    async with async_playwright() as p:
        launch = {"args": ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"]}
        if os.environ.get("CHROMIUM_PATH"):
            launch["executable_path"] = os.environ["CHROMIUM_PATH"]
        browser = await p.chromium.launch(**launch)
        try:
            # 1) Local offline HTTP check (dist/index.html + dist/assets/, external network blocked)
            for name, size, dpr, touch in [
                ("macbook-http", (1512, 982), 2, False),
                ("ipad-http", (1194, 834), 2, True),
            ]:
                context = await browser.new_context(
                    viewport=dict(width=size[0], height=size[1]),
                    device_scale_factor=dpr,
                    has_touch=touch,
                )
                external_reqs, errors = [], []
                async def _route(route):
                    url = route.request.url
                    if url.startswith((f"http://127.0.0.1:{port}/", "blob:", "data:")):
                        await route.continue_()
                    else:
                        if not url.startswith(("https://fonts.googleapis.com/", "https://fonts.gstatic.com/")):
                            external_reqs.append(url)
                        await route.abort()
                await context.route("**/*", _route)
                page = await context.new_page()
                page.on("pageerror", lambda e: errors.append(str(e)))
                await page.goto(f"http://127.0.0.1:{port}/{args.page.name}?seed=84190")
                await page.wait_for_function("""() => window.__v3?.().ready ||
                    document.getElementById('v3msg')?.textContent.includes('Не удалось')""", timeout=30000)
                result = await page.evaluate("""() => ({
                    ready: __v3().ready, revision: window.THREE?.REVISION,
                    seed: __lab().seed, isMob: __v3().isMob,
                    glbSource: __v3().glb?.source,
                    extCount: __v3().glb?.external?.length || 0,
                    embCount: __v3().glb?.embedded?.length || 0,
                    missing: __v3().glb?.missing?.length || 0
                })""")
                print(name, result, "external:", external_reqs, flush=True)
                assert result["ready"] and result["revision"] == "170" and result["seed"] == 84190, result
                assert not result["isMob"], f"{name} should run full MacBook/iPad 3D, not phone fallback"
                if assets_count:
                    assert result["glbSource"] == "dist/assets" and result["extCount"] == assets_count and result["missing"] == 0, result
                assert not external_reqs and not errors, (external_reqs, errors)
                await page.locator("#v2d").click()
                assert not await page.evaluate("() => __v3().on")
                await page.locator("#v3d").click()
                assert await page.evaluate("() => __v3().on")
                if args.screenshot and name == "macbook-http":
                    await page.locator("#camIsland").click()
                    await page.wait_for_timeout(1000)
                    await page.screenshot(path=str(args.screenshot))
                await context.close()

            # 2) Direct file:// offline fallback check (dist/assets/ unreachable -> embedded GLBs)
            for name, size in [("desktop-file-fallback", (1240, 850)), ("mobile-file-fallback", (390, 844))]:
                view = dict(width=size[0], height=size[1])
                context = await browser.new_context(viewport=view, offline=True, is_mobile=name.startswith("mobile"),
                                                    has_touch=name.startswith("mobile"))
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
                    glbSource: __v3().glb?.source,
                    embCount: __v3().glb?.embedded?.length || 0,
                    modules: Object.keys(JSON.parse(document.querySelector('script[type=importmap]').textContent).imports)
                })""")
                print(name, result, "external JS:", external_scripts, flush=True)
                assert result["ready"] and result["revision"] == "170" and result["seed"] == 84190, result
                assert result["glbSource"] == "embedded" and result["embCount"] >= 30, result
                assert not external_scripts and not errors, (external_scripts, errors)
                await page.locator("#v2d").click()
                assert not await page.evaluate("() => __v3().on")
                await page.locator("#v3d").click()
                assert await page.evaluate("() => __v3().on")
                await context.close()
        finally:
            await browser.close()
            httpd.shutdown()


if __name__ == "__main__":
    asyncio.run(main())
