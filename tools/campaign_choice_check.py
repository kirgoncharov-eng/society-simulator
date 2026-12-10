"""Play the opening in the built page: python3 tools/campaign_choice_check.py."""
import asyncio
import os
from pathlib import Path
from playwright.async_api import async_playwright

URL = (Path(__file__).resolve().parents[1] / "dist/index.html").as_uri() + "?seed=5000"

async def check(browser, worker, response):
    ctx = await browser.new_context(viewport={"width": 1200, "height": 850}, offline=True)
    try:
        if not worker:
            await ctx.add_init_script("window.Worker = undefined")
        p = await ctx.new_page()
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        await p.goto(URL)
        await p.locator("#goHero").click()
        await p.get_by_role("button", name="Нумэха,", exact=False).click()
        await p.get_by_role("button", name="Начать жить").click()
        await p.locator("#heroGoal").get_by_role("button", name="До следующего решения").click()
        card = p.locator("#focus")
        await card.get_by_text("Роорар сватается к вам").wait_for(timeout=20000)
        first = await p.evaluate("""() => { const W=__lab(), x=SIM.heroAsks(W).asks[0];
            return {tick:W.tick, opened:x.t, spouse:W._a.get(W.hero.id).spouse}; }""")
        assert first["tick"] == first["opened"] and not first["spouse"], first
        # Confirm time stays paused even under fast playback.
        assert await p.locator('#play').text_content() == "Пуск"
        assert await p.evaluate('() => __lab().tick') == first['tick']
        await card.get_by_role("button", name=response, exact=False).click()
        await p.wait_for_function("() => !!__lab().hero?.last1 && __lab().hero.last1.k === 'wed'")
        outcome = await p.evaluate("""() => { const W=__lab();
            return {last:W.hero.last1, spouse:W._a.get(W.hero.id).spouse}; }""")
        assert not outcome["last"]["late"], outcome
        assert bool(outcome["spouse"]) == (response == "Пойти за него"), outcome
        assert not errors, errors
        print(f"{'Worker' if worker else 'без Worker'}: вопрос день {first['tick']}, {response}, применён без просрочки")
    finally:
        await ctx.close()

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),
            args=["--no-sandbox", "--disable-gpu", "--enable-unsafe-swiftshader"])
        await check(browser, True, "Отказать")
        await check(browser, False, "Пойти за него")
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
