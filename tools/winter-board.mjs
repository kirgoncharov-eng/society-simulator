// The village as the board of «Одна зима» (49-winter-town), for the browser checks: a portrait for everyone who has a voice,
// for the chief and for the player; none on top of another, none under a panel, none over the edge of the screen.
import assert from 'node:assert/strict';
export async function winterBoard(page, where) {
  await page.waitForFunction(() => window.__labWinter.shown());
  await boardClean(page, where, await page.evaluate(() => window.__labWinter.view().people.length + 2), ['.wn-side', '.wn-head', '.wn-top', '.wn-say']);
}
// the same for the scenes of the campaign (stage-check): need portraits, clear of the panels named
export async function boardClean(page, where, need, panels) {
  // after the page's own next frame: a page drawn anew this very moment has its portraits in the corner until that frame
  const bad = await page.evaluate(async ([need, panels]) => {
    await new Promise(requestAnimationFrame);
    const box = e => e.getBoundingClientRect(), every = [...document.querySelectorAll('.wn-town .wn-tok')], all = every.filter(e => e.style.visibility !== 'hidden'), R = all.map(box), out = [];
    const name = e => e.querySelector('strong').textContent, on = (a, b, gap) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > gap && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > gap;
    if (every.length !== need) out.push(`портретов ${every.length}, а людей ${need}`);
    if (every.length - all.length > 1) out.push(`не видно ${every.length - all.length} человек`);
    const walls = panels.map(s => document.querySelector(s)).filter(Boolean).map(box);
    R.forEach((r, i) => {
      if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) out.push(name(all[i]) + ' за краем');
      if (walls.some(w => on(r, w, 4))) out.push(name(all[i]) + ' под панелью');
      R.forEach((q, j) => { if (j > i && on(r, q, 8)) out.push(`${name(all[i])} и ${name(all[j])} друг на друге`); });
    });
    // a portrait stands over its own person: in a crowd a little aside, never half a screen away
    const far = window.__labFaces(), mean = far.reduce((n, d) => n + d, 0) / Math.max(1, far.length); if (mean > 110) out.push(`портреты далеко от людей: в среднем ${Math.round(mean)}, дальше всех ${Math.max(...far)}`);
    return out;
  }, [need, panels]);
  assert.deepEqual(bad, [], `${where}: люди на поле`);
}
