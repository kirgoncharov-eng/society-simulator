// A war of the hero's village is seen in the village (src/ui/49-stage-war.js, docs/HERO.md). The battles are the engine's
// own: a band is brought to the houses and the world decides. Checked in 3D: the band comes, the lines meet, one side
// runs, and only then the card opens; «Пропустить» ends the show; nobody is named who was not there; the fallen are as many
// as in the chronicle; the world is not touched (no stand-ins among the people, the war is still in its list); the camera
// and the panels come back. A chief is asked before armed messengers, pays, and is not told of it twice. On a phone the
// card opens as before and names the fallen.
// node tools/stage-war-check.mjs [папка для снимков]   (около минуты; нужен playwright)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { boardClean } from './winter-board.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv[2], browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), T0 = Date.now();
const DEV = {
  mac: { opt: { viewport: { width: 1440, height: 900 } }, place: 0, id: 55, war: 'home' }, // they come to his houses
  ipad: { opt: { viewport: { width: 1180, height: 820 }, hasTouch: true }, place: 1, id: 46, war: 'away' }, // he goes himself
  chief: { opt: { viewport: { width: 1280, height: 800 } }, place: 1, id: 49, war: 'ask' }, // he is the chief and is asked
  phone: { opt: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, place: 0, id: 55, war: 'home', flat: true }
};
async function run(name, { opt, place, id, war, flat }) {
  const page = await (await browser.newContext(opt)).newPage(), errs = []; page.on('pageerror', e => errs.push(e.stack.slice(0, 300))); page.setDefaultTimeout(45000);
  await page.addInitScript(f => { window.__noSea = 1; window.__winterFast = f; localStorage.setItem('sto-zim.called', '["x"]'); }, shots ? 'full' : 'rough');
  await page.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url))); await page.keyboard.press('Shift');
  let n = 0; const shot = async k => { if (shots) { await page.waitForTimeout(700); await page.screenshot({ path: `${shots}/${name}-${n++}-${k}.png` }); } };
  await page.waitForSelector('[data-ts=winter]', { state: 'visible' }); if (!flat) await page.waitForFunction(() => window.__v3().ready);
  await page.evaluate(i => window.__labWinter.start(i), place); await page.waitForFunction(() => window.__labWinter.stage() === 'who');
  await page.evaluate(i => { window.__labWinter.leave(); document.body.classList.add('drawer-closed'); document.body.classList.remove('camp-setup'); window.__labHero(i); window.__labPause(); }, id); await page.waitForTimeout(300);
  const st = () => page.evaluate(() => window.__labStage()), cam = () => page.evaluate(() => { const V = window.__v3(); return V.cam ? [V.cam.near, ...V.ctl.target.toArray()].map(v => Math.round(v)) : []; });
  // other cards step aside, but not the one of the war
  const calm = () => page.evaluate(() => { if (document.body.classList.contains('winter-on')) document.querySelector('[data-wn=later]')?.click(); const f = document.getElementById('focus'); if (!f.querySelector('.life-moment')) { f.hidden = true; window.__labChoice.open = null; } });
  await calm(); const before = await cam();
  // the nearest neighbours with a band
  const sides = await page.evaluate(war => {
    const S = window.__lab(), H = S.hero, me = S._a.get(H.id), g = S._g.get(me.group), d = q => Math.hypot(q.home.x - g.home.x, q.home.y - g.home.y), O = S.groups.filter(q => q !== g && q.home && !q.dead && q.members.length >= 5).sort((p, q) => d(p) - d(q))[0]; H.asks = [];
    if (war === 'ask') {
      S.truce = {}; g.treasury = Math.max(g.treasury, 120); H.decide = true; H.askId = (H.askId || 0) + 1;
      H.asks.push({ id: H.askId, k: 'threat', t: S.tick, until: S.tick + 15, g2: O.id, def: 'a', title: `«${O.name}» собирает войско на вас`, why: ['отбиться будет трудно'], opts: [['a', 'Откупиться: около 13 мер', 'Три года мира.'], ['b', 'Биться', 'Их войско придёт к вашим домам.']] });
    } else {
      const A = war === 'home' ? O : g, B = war === 'home' ? g : O, band = A.members.map(i => S._a.get(i)).filter(m => m && m.age >= 17 && !m.car).slice(0, 6); if (war === 'away' && !band.includes(me)) band[0] = me;
      const w = { id: S.warId++, att: A.id, def: B.id, phase: 'march', t: S.tick, fighters: band.map(m => m.id), pa: 1, pd: 1, oddsE: 0.6, oddsR: 0.6 }; for (const m of band) { m.war = w.id; m.job = 'war'; m.x = B.home.x + 3; m.y = B.home.y + 3; } S.wars.push(w);
    }
    window.__labWorker.reset(); return { me: g.name, they: O.name, ask: H.askId };
  }, war);
  if (war === 'ask') {
    await page.evaluate(id => { const e = document.createElement('button'); e.dataset.askOpen = id; document.body.appendChild(e); e.click(); e.remove(); }, sides.ask);
    const live = ph => page.waitForFunction(ph => { const s = window.__labStage(); return s.on && s.live && s.phase === ph; }, ph); await live('ask'); const s = await st(); await shot('ask');
    assert.equal(s.key, 'war.threat'); assert.ok(s.extra >= 3, `${name}: гонцов не видно`); assert.ok((await page.locator('#stage .sg-tag').textContent()).includes(sides.they), `${name}: не сказано, чьи гонцы`); await boardClean(page, `${name}, вопрос`, s.cast.length + 2, ['#focus']);
    await page.locator('#focus [data-ask-opt$=":a"]').click(); await live('end');
    await page.evaluate(() => document.querySelector('.sg-next').getAnimations({ subtree: true }).forEach(a => a.pause())); // the card goes by itself; its clock stands while the check looks at it
    await shot('end'); const text = await page.locator('.sg-out').textContent(); assert.ok(/откупил|вече/i.test(text), `${name}: ${text}`);
    await page.locator('[data-stage-next]').click(); await page.waitForFunction(() => !window.__labStage().on);
    for (let i = 0; i < 6; i++) { await calm(); await page.waitForTimeout(250); assert.ok(!(await page.evaluate(() => window.__labLife.shown())).some(e => e.type === 'ransom'), `${name}: об откупе сказано дважды`); }
    assert.deepEqual(errs, [], name); console.log(`${name}: ${text} ${Math.round((Date.now() - T0) / 1000)} с`); return;
  }
  const fought = () => page.evaluate(() => { const S = window.__lab(), e = S.events.find(e => e.type === 'battle' && !e.causes); return e && S.tick - e.t < 3 && window.__labLife.shown().some(x => x.id === e.id) ? { id: e.id, t: e.t, text: e.text, why: e.why } : null; });
  if (!flat) await page.evaluate(() => { window.__winterFast = 'film'; });
  let e; for (let i = 0; i < 12 && !(e = await fought()); i++) { await calm(); await page.evaluate(async () => { try { await window.__labAdvance(1); } catch (x) { /* a day of its own */ } }); await page.waitForTimeout(200); }
  assert.ok(e, `${name}: битвы не вышло`); const dead = [...e.why.matchAll(/погибли: у нападавших (\d+), у защитников (\d+)/g)].flatMap(m => [+m[1], +m[2]]);
  const own = await page.evaluate(t => { const S = window.__lab(), g = S._g.get(S._a.get(S.hero.id).group); return Object.values(S.shades || {}).filter(q => q.why === 'war' && q.died === t && q.group === g.name).map(q => q.name); }, e.t);
  assert.equal(own.length, dead[war === 'home' ? 1 : 0], `${name}: погибших своих ${own.length}, а в летописи ${dead}`);
  if (flat) {
    await page.waitForTimeout(500); assert.equal((await st()).on, false, `${name}: на телефоне сцена не разыгрывается`); const you = await page.locator('#focus .life-you').textContent(); for (const q of own) assert.ok(you.includes(q), `${name}: ${q} не назван среди павших`); await shot('card');
  } else {
    await page.waitForFunction(() => { const s = window.__labStage(); return s.on && s.live && s.film && s.film.i > 0; }, null, { timeout: 25000 }).catch(async () => { throw new Error(`${name}: битва не показана: ${await page.evaluate(() => JSON.stringify({ stage: window.__labStage(), body: document.body.className, card: document.getElementById('focus').hidden ? '' : document.getElementById('focus').innerText.slice(0, 120), life: !!document.querySelector('#focus .life-moment'), ask: window.__labChoice.open, winter: window.__labWinter.stage() }))}`); }); const s = await st(), W = s.war;
    assert.equal(s.key, 'war.battle'); assert.deepEqual([W.fellA, W.fellB], dead, `${name}: павших на поле не столько, сколько в летописи`);
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('focus')).visibility), 'hidden', `${name}: исход виден раньше битвы`);
    assert.ok((await page.locator('.sg-cap b').textContent()).length > 8, `${name}: не сказано, что происходит`); await shot('come');
    const world = await page.evaluate(() => { const S = window.__lab(); return [S.agents.filter(a => a.id < 0).length, S.wars.length, S.tick]; }); assert.deepEqual([world[0], world[1], world[2]], [0, 1, e.t], `${name}: сцена тронула мир`);
    // the lines meet, and after that the player has seen enough
    // (looked at and pressed in one frame: the film has its own clock and may end while the check is on its way to the button)
    const met = await page.waitForFunction(() => {
      const V = window.__v3(), F = window.__labStage(), W = F.war; if (!F.film || F.film.i < 3) return null;
      const mid = L => { const P = L.map(i => V.actors.get(i)).filter(Boolean); return [P.reduce((s, a) => s + a.x, 0) / P.length, P.reduce((s, a) => s + a.z, 0) / P.length]; }, a = mid(W.band), b = mid(W.def);
      const q = document.querySelector('[data-stage-skip]'), r = q && q.getBoundingClientRect(), hit = !!q && q.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); if (q) q.click();
      return { lines: Math.hypot(a[0] - b[0], a[1] - b[1]), hit, done: F.film.done, i: F.film.i };
    }, null, { timeout: 25000 }).then(h => h.jsonValue()).catch(async () => { throw new Error(`${name}: строи не сошлись: ${await page.evaluate(() => JSON.stringify({ stage: window.__labStage(), body: document.body.className, cap: document.querySelector('.sg-cap')?.innerText, card: document.getElementById('focus').hidden ? '' : document.getElementById('focus').innerText.slice(0, 120), ask: window.__labChoice.open, winter: window.__labWinter.stage(), hidden: document.hidden }))}`); }); await shot('clash');
    assert.ok(met.lines > 1.5 && met.lines < 16, `${name}: строи разошлись на ${met.lines}`); assert.ok(met.hit && !met.done, `${name}: «Пропустить» не под пальцем: ${JSON.stringify(met)}`);
    await page.waitForFunction(() => window.__labStage().film.done && !document.body.classList.contains('stage-film') && !document.getElementById('focus').getAnimations().length);
    await page.waitForTimeout(shots ? 2500 : 1500); await shot('end'); const card = await page.locator('#focus').innerText(); assert.ok(card.includes(e.text.slice(0, 30)), `${name}: на карточке другое: ${card.slice(0, 120)}`); for (const q of own) assert.ok(card.toUpperCase().includes(q.toUpperCase()), `${name}: ${q} не назван среди павших`);
    // who has run into a house has no portrait any more; the chiefs stay in sight
    const hid = await page.evaluate(() => { const W = window.__labStage().war, out = []; for (const e of document.querySelectorAll('#stage .wn-tok')) if (e.style.visibility === 'hidden') { out.push(+e.dataset.tok); e.remove(); } return out.filter(i => [W.LA, W.LB, window.__lab().hero.id].includes(i)); }); assert.deepEqual(hid, [], `${name}: вождей не видно`);
    await boardClean(page, `${name}, итог`, await page.locator('#stage .wn-tok').count(), ['#focus']);
    if (war === 'away') assert.ok(await page.locator('#stage .wn-me').count(), `${name}: героя нет в строю`);
    await page.locator('#focus #go').first().click(); await page.waitForFunction(() => !window.__labStage().on && !document.body.classList.contains('stage-on')); const back = await cam(), at = await page.evaluate(id => { const S = window.__lab(), e = S.events.find(e => e.id === id), g = S._g.get(S._a.get(S.hero.id).group); return [e.x, e.y, g.home.x, g.home.y]; }, e.id);
    // the camera of the map: where the player had it, or over the place of the event, as any card of the chronicle has it
    assert.ok(back[0] === before[0] && [[before[1], before[3]], [at[0], at[1]], [at[2], at[3]]].some(p => Math.hypot(back[1] - p[0], back[3] - p[1]) < 200), `${name}: камера не вернулась: ${before} → ${back}, битва у ${at}`); 
    const hud = () => page.evaluate(() => [getComputedStyle(document.getElementById('campHud')).visibility, document.body.className]); let h; for (let i = 0; i < 8 && (h = await hud())[0] !== 'visible'; i++) { await calm(); await page.waitForTimeout(250); } // the winter against the chief may call at once
    assert.equal(h[0], 'visible', `${name}: панели не вернулись: ${h[1]}`);
  }
  assert.deepEqual(errs, [], name); console.log(`${name}: ${e.text}; погибли ${dead.join(' и ')}${own.length ? ` (свои: ${own.join(', ')})` : ''}. ${Math.round((Date.now() - T0) / 1000)} с`);
}
try { await Promise.all(Object.entries(DEV).filter(([k]) => !process.env.DEV || process.env.DEV.split(',').includes(k)).map(([k, v]) => run(k, v))); console.log('stage-war-check: ok'); } finally { await browser.close(); }
