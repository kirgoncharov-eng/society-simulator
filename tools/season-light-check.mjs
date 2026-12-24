// The light of a season (src/ui/61-season-light3d.js): it opens in the morning, ends in dusk, never jumps, passes
// the night on the way to the next season; the live day keeps its own clock; a player who asked for calm sees a still hour.
// node tools/season-light-check.mjs   (мгновенно, без браузера)
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), src = readFileSync(new URL('../src/ui/61-season-light3d.js', import.meta.url), 'utf8');
function page(o = {}) {
  const c = vm.createContext({ SIM, V3: {}, reduce: false, dayWatch: false, dailyNight: 0, effectiveMode: 'days', Math, ...o }); vm.runInContext(src, c); return c;
}
for (const climate of ['temperate', 'north']) {
  const c = page(), W = { tick: 360 * 5, seed: 1, climate, minute: 0 }; let now = 0, turn = 0, last = null, days = 0;
  const seen = {}; // season → hours of its days
  for (let day = 0; day < 760; day++) { for (let f = 0; f < 20; f++) { now += 50; c.skyHour3D(W, now); const h = c.V3.skyHour; assert.ok(h >= 0 && h < 24 && c.V3.skyNight >= 0 && c.V3.skyNight <= 0.62);
    if (last != null) { const d = (h - last + 24) % 24; assert.ok(d < 1.1 || d > 23.7, `${climate}: день ${day}, час прыгнул с ${last.toFixed(1)} на ${h.toFixed(1)}`); if (last - h > 12) turn++; } last = h; }
    const s = SIM.seasonOf(W.tick, climate) + ':' + Math.floor((W.tick + (climate === 'north' ? 12 : 0)) / 360); (seen[s] ||= []).push([c.V3.skyHour, SIM.daylightHours(W.tick)]); W.tick++; days++; }
  const whole = Object.entries(seen).slice(1, -1); assert.ok(whole.length >= 6, 'мало времён года');
  for (const [s, list] of whole) {
    const [h8, l8] = list[8], [hm] = list[list.length >> 1], [he, le] = list[list.length - 1];
    assert.ok(h8 > l8.sunrise - 0.5 && h8 < l8.sunrise + 4, `${climate} ${s}: начало не утреннее, ${h8.toFixed(1)}`); assert.ok(hm > 10.5 && hm < 16, `${climate} ${s}: середина не дневная, ${hm.toFixed(1)}`);
    assert.ok(Math.abs(he - le.sunset) < 0.8, `${climate} ${s}: конец не в сумерках, ${he.toFixed(1)} при закате ${le.sunset}`);
  }
  assert.ok(turn >= whole.length && turn <= whole.length + 2, `${climate}: ночей ${turn} на ${whole.length} времён года`);
}
{ const c = page({ dayWatch: true, dailyNight: 0.9 }); c.skyHour3D({ tick: 40, seed: 1, minute: 23 * 60 }, 10); assert.equal(c.V3.skyHour, 23); assert.equal(c.V3.skyNight, 0.9); }
for (const o of [{ reduce: true }, { effectiveMode: 'years' }]) { const c = page(o), W = { tick: 1800, seed: 1, minute: 0 }, H = new Set(); for (let i = 0; i < 90; i++) { W.tick++; c.skyHour3D(W, i * 1000); H.add(c.V3.skyHour); } assert.ok([...H].every(h => h >= 15.2 && h <= 15.8), 'час должен стоять'); }
// a save opened in spring after an autumn evening shows its own hour at once, no night flies by
{ const c = page(), W = { tick: 360 * 5 + 265, seed: 1, minute: 0 }; for (let i = 0; i < 40; i++) c.skyHour3D(W, i * 50); assert.ok(c.V3.skyHour > 15); W.tick = 360 * 9 + 96; c.skyHour3D(W, 2100); assert.ok(c.V3.skyHour < 11 && c.V3.skyNight === 0, `после загрузки час ${c.V3.skyHour}`); }

// The picture steps down by itself (62-light-passes3d): cost = [ms a frame at level 0, 1, 2]
const passes = readFileSync(new URL('../src/ui/62-light-passes3d.js', import.meta.url), 'utf8');
function play(cost) {
  let ratio = 2; const c = vm.createContext({ V3: { ren: { getPixelRatio: () => ratio, setPixelRatio: r => { ratio = r; } } }, size3D() {}, document: { hidden: false }, window: {}, Math }); vm.runInContext(passes, c);
  for (let now = 1; now < 120000;) { c.watchPicture3D(now); now += cost[c.V3.picture]; } return [c.V3.picture, ratio];
}
assert.deepEqual(play([16, 16, 17]), [2, 2], 'быстрой машине картинку не трогают');
assert.deepEqual(play([15, 18, 40]), [1, 1.5], 'хватило одной ступени');
assert.deepEqual(play([20, 38, 40]), [0, 1.2], 'первая ступень не помогла, помогла вторая');
assert.deepEqual(play([50, 60, 80]), [0, 1.2], 'медленной машине остаётся самое лёгкое');
assert.deepEqual(play([33, 33, 33]), [2, 2], 'ступени ничего не дали: всё вернулось');
console.log('season-light-check: ok');
