// The village as the board of «Одна зима» (49-winter-town), for the browser checks: a portrait for everyone who has a voice,
// for the chief and for the player; none on top of another, none under a panel, none over the edge of the screen.
import assert from 'node:assert/strict';
export async function winterBoard(page, where) {
  await page.waitForFunction(() => window.__labWinter.shown());
  const bad = await page.evaluate(() => {
    const box = e => e.getBoundingClientRect(), every = [...document.querySelectorAll('.wn-town .wn-tok')], all = every.filter(e => e.style.visibility !== 'hidden'), R = all.map(box), out = [], v = window.__labWinter.view();
    const name = e => e.querySelector('strong').textContent, on = (a, b, gap) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > gap && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > gap;
    if (every.length !== v.people.length + 2) out.push(`портретов ${every.length}, а людей ${v.people.length + 2}`);
    if (every.length - all.length > 1) out.push(`не видно ${every.length - all.length} человек`);
    const walls = ['.wn-side', '.wn-head', '.wn-top', '.wn-say'].map(s => document.querySelector(s)).filter(Boolean).map(box);
    R.forEach((r, i) => {
      if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) out.push(name(all[i]) + ' за краем');
      if (walls.some(w => on(r, w, 4))) out.push(name(all[i]) + ' под панелью');
      R.forEach((q, j) => { if (j > i && on(r, q, 8)) out.push(`${name(all[i])} и ${name(all[j])} друг на друге`); });
    });
    return out;
  });
  assert.deepEqual(bad, [], `${where}: люди на поле`);
}
