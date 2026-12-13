"""Play both branches of «Первая крыша» in the assembled, offline campaign."""
import asyncio
import os
from pathlib import Path
from playwright.async_api import async_playwright

URL = (Path(__file__).resolve().parents[1] / "dist/index.html").as_uri()

async def play(browser, take):
    ctx = await browser.new_context(offline=True, viewport={"width": 1200 if take else 390, "height": 850})
    p = await ctx.new_page()
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    if not take:
        await ctx.add_init_script("window.Worker = undefined")
    await p.goto(URL if take else URL + "?roof=1")
    card = p.locator("#focus")
    if take:
        await p.locator('[data-ts="roof"]').click(timeout=10000)
    await card.get_by_text("До холодов нужна крыша").wait_for(timeout=30000)
    assert await p.evaluate("() => __lab().tick") == 210
    if take:
        await card.get_by_role("button", name="Попроситься на постой").click()
        await card.get_by_text("Ответ придёт на следующем рассвете.", exact=False).wait_for()
        assert await p.evaluate("() => __lab().tick") == 211
        await card.get_by_role("button", name="До ответа").click()
        await card.get_by_text("Ночь под крышей", exact=True).wait_for()
    else:
        await card.get_by_role("button", name="Остаться в шалаше").click()
        await card.get_by_text("Пока в шалаше", exact=True).wait_for()
    r = await p.evaluate("""() => { const w = __lab(), h = w._a.get(w.hero.id);
        const d = w.deals?.find(d => d.kind==='lodge' && d.from===h.id);
        const g = w._g.get(h.group), house = g.houses.find(x => x.id === h.house);
        return {tick:w.tick, house:h.house ?? null, shelter:h.shelter, lodger:h.lodger ?? false,
            deal:d ? [d.state,d.rent,d.paid] : null, actualHost:!!d && d.to === house?.owner,
            host:d ? w._a.get(d.to)?.name : null, hero:h.name}; }""")
    assert r["tick"] == 212 and r["hero"] == "Роха", r
    if take:
        assert r["lodger"] and r["house"] and r["deal"] == ["open", 1.5, 0], r
        assert r["actualHost"] and r["host"] in await card.inner_text(), r
    else:
        assert not r["house"] and r["shelter"] and not r["deal"], r
    await card.get_by_role("button", name="Продолжить за Роху").click()
    option = "hostWork" if take else "pairRoof"
    await card.locator(f'[data-ask-opt$=":{option}"]').wait_for(state="visible")
    assert await p.evaluate("() => __lab().hero.id") == 64
    assert not errors, errors
    print("постой, Worker, десктоп" if take else "шалаш, без Worker, мобильный размер", r)
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),
            args=["--no-sandbox", "--disable-gpu", "--enable-unsafe-swiftshader"])
        await play(b, True)
        await play(b, False)
        await b.close()

if __name__ == "__main__":
    asyncio.run(main())
