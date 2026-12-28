// A life lived by one button (49-choice, 01-world-runner): «До следующей сцены» steps a month at a time, and nothing the
// player would want to answer may slip past it. Found by hand on 2026-12-24: a wedding settled behind the player's back,
// its card eighteen days late, and the winter against the chief never came: the run leapt over the month it can begin in.
// Here every question is put off («Подумать потом») and only the button is pressed; checked for each world:
// - a question of one's own (not one that waits aside) and every scene, aside or not, comes back on its last day before the
//   rule answers it;
// - an event opened over a question gives the question back when it is closed; «Esc» leaves the question in «На уме»;
// - the hero's own wedding opens its card within two days;
// - the winter against the chief calls in the first winter it can be begun one who has chosen the chief's place for his aim.
// node tools/fast-run-check.mjs   (около минуты; нужен playwright)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch(), T0 = Date.now(), url = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url)), SEEDS = [118785, 308841, 166299];
async function life(seed) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errs = []; await page.addInitScript(() => { window.__noSea = 1; }); page.on('pageerror', e => errs.push(e.message)); page.setDefaultTimeout(90000);
  await page.goto(`${url}?seed=${seed}`); await page.waitForFunction(s => window.__labHero && window.__lab() && window.__lab().seed === s, seed); await page.waitForTimeout(800);
  const id = await page.evaluate(() => { const S = window.__lab(), a = S.agents.filter(x => x.age >= 18 && x.age < 27 && !x.spouse && x.group && S._g.get(x.group).leader !== x.id).sort((p, q) => S._g.get(q.group).members.length - S._g.get(p.group).members.length || q.age - p.age || p.id - q.id)[0]; document.body.classList.remove('camp-setup', 'title-screen'); document.body.classList.add('drawer-closed'); document.getElementById('v2d')?.click(); window.__labHero(a.id); return a.id; });
  await page.waitForTimeout(500); await page.evaluate(() => { document.getElementById('focus').hidden = true; });
  const seen = new Map(), out = { seed, asked: 0, back: 0, wed: null, winter: 0, stops: 0, end: 0 };
  const look = () => page.evaluate(() => { const S = window.__lab(), C = window.__labChoice, H = S.hero, f = document.getElementById('focus'), a = S._a.get(H.id); return { t: S.tick, dead: !a, open: f.hidden ? null : C.open, focus: !f.hidden, ff: C.ff, text: f.hidden ? '' : f.innerText.slice(0, 90), asks: (H.asks || []).map(x => ({ id: x.id, k: x.k, side: !!x.side, until: x.until })), last: H.last1 && { t: H.last1.t, k: H.last1.k, late: H.last1.late, title: H.last1.title }, wed: (a && a.bio || []).filter(b => b[1] === 'marry').map(b => b[0])[0], win: window.__labWinter.stage(), on: document.body.classList.contains('winter-on') }; });
  let late = null, idle = 0, t = -1;
  for (let i = 0; i < 700; i++) {
    const q = await look(); if (q.dead) break; out.end = q.t;
    if (!out.aim && !q.focus) out.aim = await page.evaluate(() => { const b = document.querySelector('[data-aim-key=power]'); if (b) b.click(); return b ? window.__lab().tick : 0; }); // nobody is called who has not chosen it
    for (const x of q.asks) if (!seen.has(x.id)) seen.set(x.id, { ...x, last: 0 });
    if (q.open != null) { const x = seen.get(q.open); if (x) { x.at = x.at ?? q.t; if (x.until - q.t <= 1) x.last = 1; } }
    // the rule has answered a question of one's own: had it come back?
    if (q.last && q.last.late && late !== q.last.t) { late = q.last.t; const x = [...seen.values()].find(x => !x.done && (!x.side || x.k === 'scene') && x.k === q.last.k && Math.abs(x.until - q.last.t) <= 1); if (x) { x.done = 1; out.asked++; if (x.last || x.at !== undefined && x.until - x.at <= 1) out.back++; else assert.fail(`мир ${seed}: «${q.last.title}» решилось на ${q.last.t}-й день, а в последний день игрока не спросили`); } }
    if (q.wed && !out.wed) { out.wed = q.wed; assert.ok(q.t - q.wed <= 2, `мир ${seed}: свадьба на ${q.wed}-й день, а игрок увидел мир только на ${q.t}-й`); }
    if (q.on) { out.winter = q.t; break; } if (q.t > 460) break;
    if (q.focus) out.stops++;
    await page.evaluate(() => document.querySelector('[data-nd="act:leave:0"], [data-nd=live], [data-wo=live]')?.click()); // the page of another story (a search, a courtship): this player lets it go, and the life goes on
    if (q.open != null && (!out.over || !out.esc) && q.asks.some(x => x.id === q.open && x.k !== 'season')) {
      const over = !out.over && await page.evaluate(async () => { const f = document.getElementById('focus'), e = document.querySelector('.ann[data-event]'); if (!e) return null; e.click(); await new Promise(r => setTimeout(r, 200)); const ev = !f.querySelector('[data-ask-opt]'); document.getElementById('go')?.click(); await new Promise(r => setTimeout(r, 300)); return { ev, open: f.hidden ? null : window.__labChoice.open, opts: f.querySelectorAll('[data-ask-opt]').length }; });
      if (over && over.ev) { out.over = 1; assert.ok(over.open === q.open && over.opts > 1, `мир ${seed}: событие летописи закрыло вопрос на ${q.t}-й день, и он не вернулся: ${JSON.stringify(over)}`); }
      for (let k = 0; k < 3 && !await page.evaluate(() => document.getElementById('focus').hidden); k++) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); } out.esc = 1; // the first «Esc» may take away a hint over the map
      const esc = await page.evaluate(async id => { for (let i = 0; i < 20 && !(document.getElementById('campAsks')?.dataset.ids || '').split(',').includes(String(id)); i++) await new Promise(r => setTimeout(r, 150)); return { day: window.__lab().tick, asks: window.__lab().hero.asks.map(x => x.id), hidden: document.getElementById('focus').hidden, open: window.__labChoice.open, ids: (document.getElementById('campAsks')?.dataset.ids || '').split(',').map(Number) }; }, q.open);
      assert.ok(esc.hidden && esc.open == null && esc.ids.includes(q.open), `мир ${seed}: «Esc» закрыл вопрос на ${q.t}-й день, и он пропал: ${JSON.stringify(esc)}`);
    }
    if (!q.ff || q.focus) await page.evaluate(() => { const f = document.getElementById('focus'), go = document.getElementById('go'); if (!f.hidden && window.__labChoice.open == null && go) go.click(); f.hidden = true; window.__labChoice.open = null; document.querySelector('[data-camp=ff]').click(); });
    if (q.t === t) { if (++idle > 160) assert.fail(`мир ${seed}: время встало на ${q.t}-м дне: ${JSON.stringify(q).slice(0, 300)}`); } else { idle = 0; t = q.t; }
    await page.waitForTimeout(110);
  }
  if (!out.winter && out.end > 460) { const c = await page.evaluate(() => { const c = SIM.winterCan(window.__lab()); return c && { fit: c.fit, why: c.why }; }).catch(() => null); out.why = c ? c.why : 'он сам вождь или ушёл из деревни'; assert.ok(!c || !c.fit, `мир ${seed}: зима прошла, а игрока не позвали: ${c && c.why}`); }
  assert.deepEqual(errs, []); await page.close(); return out;
}
try {
  const L = await Promise.all(SEEDS.map(life)); for (const o of L) console.log(JSON.stringify(o));
  assert.ok(L.some(o => o.over) && L.some(o => o.esc), 'ни разу не вышло закрыть вопрос событием или клавишей');
  assert.ok(L.some(o => o.winter), 'ни в одном мире зима не позвала'); assert.ok(L.some(o => o.wed), 'ни в одном мире не было свадьбы'); assert.ok(L.reduce((s, o) => s + o.asked, 0) >= 2, 'слишком мало вопросов решилось без игрока, проверять не на чем');
  console.log(`fast-run-check: ok, ${Math.round((Date.now() - T0) / 1000)} с`);
} finally { await browser.close(); }
