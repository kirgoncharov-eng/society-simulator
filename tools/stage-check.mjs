// A question of the campaign is played in the village (src/ui/49-stage.js, docs/HERO.md): a neighbour comes to the hero's
// door, says his words, the card stands aside; the answer passes the night and the same people show what came of it while the
// days already run on: a small plaque that goes by itself, no second stop, no «Дальше» (Фаза А). The card with «Дальше» is
// left for a turn of life: somebody is driven out (checked on the phone), a raid (stage-war-check). Checked on a Mac and an iPad in 3D: everyone is seen and stands near, nothing covers anybody,
// the camera and the panels come back; «Решить позже» takes the stage away and loses nothing; on a phone the card opens as
// before, and what came of the answer is told on the same card (49-came). A moment of the family (a wedding) is played the same way; who says yes to a proposal sees the wedding at once,
// and no second card tells of it.
// node tools/stage-check.mjs [папка для снимков] [--dev=mac,ipad,phone]   (около минуты; нужен playwright)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { boardClean } from './winter-board.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv.slice(2).find(v => !v.startsWith('--')), ONLY = (process.argv.find(v => v.startsWith('--dev=')) || '').slice(6).split(',').filter(Boolean), browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), T0 = Date.now();
// a village that has lived three winters, a hero, and his neighbours' quarrel two or three days on (place and hero are those of scene.mjs)
const DEV = {
  mac: { opt: { viewport: { width: 1440, height: 900 } }, place: 0, id: 55, stage: true },
  ipad: { opt: { viewport: { width: 1180, height: 820 }, hasTouch: true }, place: 1, id: 46, stage: true },
  phone: { opt: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, place: 0, id: 55, stage: false },
};
// somebody of the village proposes to the hero, both free: the question and the day
// (on the sixth day of a month the world weds people itself, and whoever was freed for the question would be taken by the morning: that day is let pass)
const proposal = async page => { for (let i = 0; i < 6 && await page.evaluate(() => [4, 5].includes(window.__lab().tick % 30)); i++) await page.evaluate(async () => { window.__labPause(); window.__lab().hero.asks = []; window.__labWorker.reset(); document.getElementById('focus').hidden = true; try { await window.__labAdvance(1); } catch (e) { /* a day of its own */ } }); return page.evaluate(() => {
  window.__labPause(); const S = window.__lab(), H = S.hero, me = S._a.get(H.id), free = a => { const s = a.spouse && S._a.get(a.spouse); if (s) s.spouse = null; a.spouse = null; return a; }, o = free(S._g.get(me.group).members.map(i => S._a.get(i)).find(a => a.sex !== me.sex && a.age >= 18 && a.age < 50 && !(a.mother && a.mother === me.mother) && !(a.father && a.father === me.father) && a.mother !== me.id && a.father !== me.id && me.mother !== a.id && me.father !== a.id)); free(me); if (H.woo) H.woo.ph = 'end';
  H.askId = (H.askId || 0) + 1; const f = me.sex === 'f' ? me : o, m = f === me ? o : me; H.asks = [{ id: H.askId, k: 'wed', t: S.tick, until: S.tick + 15, who: o.id, f: f.id, m: m.id, def: 'yes', title: me.sex === 'f' ? `${o.name} сватается к вам` : `${o.name} хочет пойти за вас`, why: [`${o.age | 0} лет`], opts: [['yes', 'Согласиться', 'Свадьба, общий двор.'], ['no', 'Отказать', 'Обидится.']] }];
  window.__labChoice.open = null; document.getElementById('focus').hidden = true; window.__labWorker.reset(); return { id: H.askId, who: o.id, day: S.tick, shown: window.__labLife.shown().length };
}); };
// the hero is the chief, and the people want a man driven out
const exile = page => page.evaluate(() => {
  window.__labPause(); const S = window.__lab(), H = S.hero, me = S._a.get(H.id), g = S._g.get(me.group), o = g.members.map(i => S._a.get(i)).find(a => a.id !== me.id && a.id !== me.spouse && a.age > 20 && a.mother !== me.id && a.father !== me.id && me.mother !== a.id && me.father !== a.id); g.leader = me.id; me.role = 'leader';
  H.askId = (H.askId || 0) + 1; H.asks = [{ id: H.askId, k: 'exile', t: S.tick, until: S.tick + 8, who: o.id, def: 'a', title: `${o.name}: люди требуют изгнать`, why: ['так решил сход'], opts: [['a', 'Изгнать', 'Он уйдёт'], ['b', 'Оставить', 'Останется']] }];
  window.__labChoice.open = null; document.getElementById('focus').hidden = true; window.__labWorker.reset(); return H.askId;
});
// Фаза Б: a window in the middle that opens right after an answer is not covered by the plaque of what came of it: the plaque
// goes the same moment, and comes back when the window closes if it has hardly been seen
async function under(page, name, shot) {
  const press = id => page.evaluate(id => { const e = document.createElement('button'); e.dataset.askOpen = id; document.body.appendChild(e); e.click(); e.remove(); }, id), seen = () => page.evaluate(() => { const c = document.getElementById('cameSoft'), q = window.__labCame.soft(), f = document.getElementById('focus'); return { q: !!q, late: window.__labCame.late(), plaque: !!c && !c.hidden, card: !f.hidden && !f.classList.contains('dock-side') }; });
  const w = await proposal(page); await press(w.id); await page.locator(`#focus [data-ask-opt="${w.id}:no"]`).click(); await page.waitForFunction(() => { const c = document.getElementById('cameSoft'); return window.__labCame.soft() && c && !c.hidden; });
  const v = await proposal(page); await press(v.id); await page.waitForFunction(() => !document.getElementById('focus').hidden); const a = await seen(); assert.ok(a.card && !a.plaque, `${name}: плашка итога лежит поверх окна`); await shot('under');
  if (a.late) { await page.waitForTimeout(400); assert.ok(!(await seen()).plaque); await page.locator('#focus [data-cm-close]').first().click(); await page.waitForFunction(() => { const c = document.getElementById('cameSoft'); return document.getElementById('focus').hidden && window.__labCame.soft() && !c.hidden; }); }
  await page.evaluate(() => { window.__lab().hero.asks = []; window.__labChoice.open = null; document.getElementById('focus').hidden = true; }); await page.waitForFunction(() => !window.__labCame.soft(), null, { timeout: 12000 });
}
async function run(name, { opt, place, id, stage }) {
  const page = await (await browser.newContext(opt)).newPage(), errs = []; page.on('pageerror', e => errs.push(e.stack.slice(0, 300))); page.setDefaultTimeout(45000); if (process.env.TRACE) page.on('console', m => console.log(name, m.text().slice(0, 200)));
  await page.addInitScript(f => { window.__noSea = 1; window.__winterFast = f; localStorage.setItem('sto-zim.called', '["x"]'); }, shots ? 'full' : 'rough');
  await page.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url))); await page.keyboard.press('Shift');
  let n = 0; const shot = async k => { if (shots) { await page.waitForTimeout(900); await page.screenshot({ path: `${shots}/${name}-${n++}-${k}.png` }); } };
  await page.waitForSelector('[data-ts=winter]', { state: 'visible' }); if (stage) await page.waitForFunction(() => window.__v3().ready);
  await page.evaluate(i => window.__labWinter.start(i), place); await page.waitForFunction(() => window.__labWinter.stage() === 'who');
  await page.evaluate(i => { window.__labWinter.leave(); document.body.classList.add('drawer-closed'); document.body.classList.remove('camp-setup'); window.__labHero(i); }, id); await page.waitForTimeout(300);
  const st = () => page.evaluate(() => window.__labStage()), cam = () => page.evaluate(() => { const V = window.__v3(); return V.cam ? [...V.cam.position.toArray(), ...V.ctl.target.toArray()].map(v => Math.round(v)) : []; });
  const ask = () => page.evaluate(() => (window.__lab().hero.asks || []).filter(x => x.k === 'scene').map(x => ({ id: x.id, title: x.title, who: x.who }))[0]);
  // the camera is measured when it stands: right after the page opens it may still be flying to the village
  const still = async () => { let a = await cam(); for (let i = 0; i < 30; i++) { await page.waitForTimeout(250); const b = await cam(); if (String(a) === String(b)) break; a = b; } return a; };
  // the winter against the chief may call meanwhile: not now
  const calm = async () => { for (let i = 0; i < 6; i++) { await page.evaluate(() => { if (document.body.classList.contains('winter-on')) document.querySelector('[data-wn=later]')?.click(); document.getElementById('focus').hidden = true; }); await page.waitForTimeout(150); } };
  // the days pass until somebody comes (the first months belong to the hero's own work, and no silence is longer than 130 days: tools/pace-check.mjs)
  let x; for (let i = 0; i < 130 && !(x = await ask()); i++) await page.evaluate(async () => { document.getElementById('focus').hidden = true; try { await window.__labAdvance(1); } catch (e) { /* a day of its own */ } });
  assert.ok(x, `${name}: за сто тридцать дней никто не пришёл`);
  const open = () => page.evaluate(id => { const e = document.createElement('button'); e.dataset.askOpen = id; document.body.appendChild(e); e.click(); e.remove(); }, x.id);
  await calm(); const before = await still(), day = await page.evaluate(() => window.__lab().tick);
  await open(); await page.waitForSelector('#focus .sc-modal', { state: 'visible' });
  if (!stage) {
    await page.waitForTimeout(700); assert.equal((await st()).on, false, `${name}: на телефоне сцена не разыгрывается`); assert.ok(await page.locator('#focus .sc-face').count(), `${name}: на карточке нет лиц`); await shot('card');
    // the outcome is told there too: at once, in «вы», with those who changed their mind; it closes by itself and the time goes on
    const d0 = await page.evaluate(() => window.__lab().tick);
    await page.locator('#focus [data-ask-opt]').first().click(); // (the card is read the moment it opens: it closes by itself)
    const o = await (await page.waitForFunction(() => { const q = window.__labCame.soft(), c = document.getElementById('cameSoft'); if (!q || !c || c.hidden) return false; const S = window.__lab(), r = c.getBoundingClientRect(); return { day: q.day, text: c.querySelector('p').textContent, me: S._a.get(S.hero.id).name, card: !document.getElementById('focus').hidden, run: window.__labTempo.state().playing, box: [r.left, r.right, r.top, r.bottom], w: innerWidth, h: innerHeight }; })).jsonValue(); await shot('end');
    assert.ok(o.day - d0 <= 2 && o.day > d0, `${name}: итог опоздал: ${o.day - d0}`); assert.ok(o.text.length > 12 && !o.text.includes(o.me), `${name}: итог не для игрока: ${o.text}`);
    assert.ok(o.run && !o.card, `${name}: обычный итог остановил время или закрыл экран`); assert.ok(o.box[0] >= 0 && o.box[1] <= o.w && o.box[2] >= 0 && o.box[3] <= o.h * 0.6, `${name}: плашка не помещается: ${o.box}`);
    await page.waitForFunction(() => !window.__labCame.soft(), null, { timeout: 9000 }); await page.waitForFunction(d => window.__lab().tick > d || !document.getElementById('focus').hidden || document.body.classList.contains('winter-on'), o.day);
    // the words for a change of mind: a turn is said whole, a weak tie is not
    const ph = await page.evaluate(() => { const p = window.__labCame.phrase; return [p('Ваша соперница', 'Обязана вам', true, 1), p('Ваш друг', 'Ваш враг', false, -1), p('Ваш враг', 'Из вашей общины', false, 1), p('Из вашей общины', 'Доверяет вам', true, 1), p('Вы в долгу', 'Из соседей', false, 0), p('Обязан вам', 'Вы в долгу', false, 0)]; });
    assert.deepEqual(ph, ['была вашей соперницей, теперь обязана вам', 'был вашим другом, теперь ваш враг', 'больше вам не враг', 'теперь доверяет вам', '— вы больше ничего не должны', '— теперь вы в долгу']);
    // «сватается к вам» — «да»: the card of the outcome tells of the wedding, and the chronicle's card does not tell it again
    await calm(); const w = await proposal(page); await page.evaluate(id => { const e = document.createElement('button'); e.dataset.askOpen = id; document.body.appendChild(e); e.click(); e.remove(); }, w.id);
    await page.locator(`#focus [data-ask-opt="${w.id}:yes"]`).click(); await page.waitForFunction(() => /свадьбу/.test((window.__labCame.soft() || {}).text || '')); await shot('yes');
    await page.waitForFunction(() => !window.__labCame.soft(), null, { timeout: 30000 }); for (let i = 0; i < 8; i++) { await page.waitForTimeout(200); assert.ok(!(await page.evaluate(n => window.__labLife.shown().slice(n), w.shown)).some(e => e.type === 'marriage'), `${name}: о свадьбе сказано дважды`); }
    await calm(); await under(page, name, shot);
    // a turn of life holds the clock: the chief drives a man out of the village, and the card waits for «Дальше»
    await calm(); const ex = await exile(page); await page.evaluate(id => { const e = document.createElement('button'); e.dataset.askOpen = id; document.body.appendChild(e); e.click(); e.remove(); }, ex); const h0 = await page.evaluate(() => window.__labCame.count().hard);
    await page.locator(`#focus [data-ask-opt="${ex}:a"]`).click(); await page.waitForFunction(() => window.__labCame.open() && document.querySelector('#focus .sg-end [data-came-next]')); await shot('turn');
    assert.deepEqual(await page.evaluate(() => [window.__labCame.count().hard, window.__labTempo.state().playing]), [h0 + 1, false], `${name}: изгнание не остановило время`); await page.locator('#focus [data-came-next]').click(); await page.waitForFunction(() => !window.__labCame.open());
    assert.deepEqual(errs, [], name); console.log(`${name}: карточка и итог плашкой («${o.text.slice(0, 60)}…»); ${Math.round((Date.now() - T0) / 1000)} с`); return;
  }
  // the people themselves, from head to foot, not only their portraits
  const seen = async where => assert.deepEqual(await page.evaluate(() => {
    const S = window.__lab(), V = window.__v3(), f = document.getElementById('focus').getBoundingClientRect(), out = [];
    for (const id of [S.hero.id, ...window.__labStage().cast]) { const a = V.actors.get(id); if (!a) { out.push(id + ' нет'); continue; } for (const up of [0.2, 3.6]) { const p = V.cam.position.clone().set(a.x, Math.max(-0.5, window.__labCam().gh(a.x, a.z)) + up, a.z).project(V.cam), x = (p.x + 1) / 2 * innerWidth, y = (1 - p.y) / 2 * innerHeight; if (x < 0 || x > innerWidth || y < 0 || y > innerHeight || x > f.left && x < f.right && y > f.top && y < f.bottom) out.push(`${S._a.get(id).name}: ${Math.round(x)},${Math.round(y)}`); } }
    return out;
  }), [], `${where}: человек за краем или под карточкой`);
  const live = ph => page.waitForFunction(ph => { const s = window.__labStage(); return s.on && s.live && s.phase === ph; }, ph);
  await live('ask'); await page.waitForFunction(() => !document.getElementById('focus').getAnimations().length); await shot('ask');
  const s = await page.evaluate(() => { const S = window.__lab(), V = window.__v3(), me = V.actors.get(S.hero.id), f = document.getElementById('focus').getBoundingClientRect(), q = document.querySelector('.sg-say'); return { cast: window.__labStage().cast, far: window.__labStage().cast.map(id => { const a = V.actors.get(id); return a ? Math.round(Math.hypot(a.x - me.x, a.z - me.z)) : 999; }), card: [f.left, f.right, f.top, f.bottom], w: innerWidth, h: innerHeight, say: q && q.textContent, hud: getComputedStyle(document.getElementById('campHud')).visibility }; });
  assert.ok(s.cast.includes(x.who) && s.far.every(d => d >= 3 && d <= 16), `${name}: собеседники стоят в ${s.far} шагах`);
  assert.ok(s.card[0] > s.w * 0.5 && s.card[1] <= s.w && s.card[2] >= 0 && s.card[3] <= s.h, `${name}: карточка не сбоку: ${s.card}`); assert.equal(s.hud, 'hidden', `${name}: панели поверх сцены`);
  const quote = (x.title.match(/«([^«»]{6,}[?!. ][^«»]*)»/) || [])[1]; if (quote) assert.equal(s.say, quote, `${name}: слова не над головой`);
  await boardClean(page, name, s.cast.length + 1, ['#focus']);
  await seen(`${name}, вопрос`);
  // «Решить позже»: everything as it was, the question waits
  await page.locator('#focus [data-cm-close]').first().click(); await page.waitForFunction(() => !window.__labStage().on && !document.body.classList.contains('stage-on'));
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('campHud')).visibility), 'visible', `${name}: панели не вернулись`); assert.ok(await ask(), `${name}: отложенный вопрос пропал`);
  // (the map itself may move over to the village of the question, as it does for any card: 49-scene)
  const back = await still(), far = c => Math.hypot(c[0] - c[3], c[1] - c[4], c[2] - c[5]); assert.ok(Math.abs(far(back) / far(before) - 1) < 0.25 && Math.hypot(back[3] - before[3], back[5] - before[5]) < 200, `${name}: камера не вернулась: ${before} → ${back}`);
  // the answer: the night passes, and the same people show what came of it while the days run on
  await open(); await live('ask'); await page.locator('#focus [data-ask-opt]').first().click(); await live('soft'); await shot('end');
  const e = await page.evaluate(() => { const q = window.__labCame.soft(), r = document.getElementById('cameSoft').getBoundingClientRect(); return { day: q.day, text: q.text, card: !document.getElementById('focus').hidden, run: window.__labTempo.state().playing, toks: document.querySelectorAll('#stage .wn-tok').length, box: [r.left, r.right, r.top, r.bottom], w: innerWidth, h: innerHeight, hud: getComputedStyle(document.getElementById('campHud')).visibility }; });
  assert.ok(e.day >= day + 1 && e.day <= day + 3, `${name}: прошло дней: ${e.day - day}`); assert.ok(e.text.length > 12, `${name}: нечего сказать об итоге`); assert.ok(e.run && !e.card, `${name}: обычный итог остановил время`); assert.equal(e.hud, 'visible', `${name}: панели спрятаны, пока идёт время`);
  assert.ok(e.box[0] >= e.w * 0.5 && e.box[1] <= e.w && e.box[2] >= 0 && e.box[3] <= e.h, `${name}: плашка не сбоку: ${e.box}`); if (shots) await seen(`${name}, итог`);
  // a mouse that moves over it holds it (one that has answered and rests there does not); then it goes by itself, and the village comes back
  if (name === 'mac') { const mx = (e.box[0] + e.box[1]) / 2, my = (e.box[2] + e.box[3]) / 2; await page.mouse.move(mx, my); assert.ok(!(await page.evaluate(() => window.__labCame.soft()))?.hold, 'mac: плашку держит мышь, которая просто лежит под ней'); await page.mouse.move(mx + 14, my + 3); await page.waitForTimeout(300); if (await page.evaluate(() => !!window.__labCame.soft())) { assert.ok((await page.evaluate(() => window.__labCame.soft())).hold, 'mac: мышь не держит плашку'); await page.waitForTimeout(5200); assert.ok(await page.evaluate(() => !!window.__labCame.soft() || !document.getElementById('focus').hidden), 'mac: плашка ушла из-под мыши'); } await page.mouse.move(300, 400); }
  await page.waitForFunction(() => !window.__labCame.soft() && window.__labStage().phase !== 'soft', null, { timeout: 12000 }); assert.equal(await page.evaluate(() => window.__labCame.count().hard), 0, `${name}: обычный ответ остановил время второй раз`);
  // the clock runs again without a click, unless the next question has already come
  await page.waitForFunction(d => window.__lab().tick > d || !document.getElementById('focus').hidden || document.body.classList.contains('winter-on'), day + 1);
  await shot('after');
  // a wedding of his own is seen the same way: by the fire, with the village round it (49-life gives the moment, the stage plays it)
  if (name === 'mac') {
    await page.evaluate(() => { window.__labPause(); const S = window.__lab(), H = S.hero, me = S._a.get(H.id), o = S._g.get(me.group).members.map(i => S._a.get(i)).find(a => a.id !== me.id && a.age > 16); H.asks = []; window.__labChoice.open = null; document.getElementById('focus').hidden = true; H.mem = H.mem || {}; H.lifeId = (H.lifeId || 0) - 1; H.mem[H.lifeId] = { id: H.lifeId, t: S.tick, type: 'marriage', text: `${me.name} и ${o.name} сыграли свадьбу`, who: [me.id, o.id], gs: [me.group] }; });
    await page.waitForFunction(() => { const s = window.__labStage(); return s.on && s.live && s.key === 'life.marriage'; }); await page.waitForFunction(() => !document.getElementById('focus').getAnimations().length); await shot('wedding');
    await boardClean(page, 'mac, свадьба', 2, ['#focus']); await page.locator('#focus #go').click(); await page.waitForFunction(() => !window.__labStage().on && !document.body.classList.contains('stage-on'));
  }
  // «сватается к вам» — «да»: the morning is the wedding by the fire; the chronicle's card does not come after it
  if (name === 'ipad') {
    await calm(); const w = await proposal(page);
    await page.evaluate(id => { const e = document.createElement('button'); e.dataset.askOpen = id; document.body.appendChild(e); e.click(); e.remove(); }, w.id); await live('ask'); await shot('proposal');
    await page.locator(`#focus [data-ask-opt="${w.id}:yes"]`).click(); await live('soft'); await shot('yes'); const q = await st();
    assert.equal(q.key, 'life.marriage', 'после «да» — свадьба у костра'); assert.ok(q.cast.includes(w.who), 'на своей свадьбе нет пары'); assert.match(await page.locator('#cameSoft p').textContent(), /свадьбу/); await boardClean(page, 'ipad, свадьба после «да»', await page.locator('#stage .wn-tok').count(), ['#focus']);
    await page.waitForFunction(() => window.__labStage().phase !== 'soft'); for (let i = 0; i < 8; i++) { await page.waitForTimeout(200); assert.ok(!(await page.evaluate(n => window.__labLife.shown().slice(n), w.shown)).some(e => e.type === 'marriage'), 'о свадьбе сказано дважды'); }
  }
  await calm(); await under(page, name, shot);
  assert.deepEqual(errs, [], name);
  console.log(`${name}: «${x.title}» — ${e.text} ${Math.round((Date.now() - T0) / 1000)} с`);
}
await Promise.all(Object.entries(DEV).filter(([k]) => !ONLY.length || ONLY.includes(k)).map(([k, v]) => run(k, v)));
await browser.close(); console.log('stage-check: ok');
