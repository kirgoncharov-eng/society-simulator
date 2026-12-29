// ИВ2 «Моё дело на главном экране»: node tools/aim-check.mjs [островов=4] [лет=8] [--old=путь-к-sim.cjs] [--page]
// The islands 5000 + 7919·i. On each, two heroes in turn: the first unmarried grown-up (18–29, not a chief) and the
// chief. The hero answers every question with its default. Each month the card «Моё дело» (SIM.heroAim) is read for
// every aim open to the hero. Checked:
// 1. The card is whole: a title, what stands in the way (or why nothing can be done now), at most three deeds, no
//    «undefined», «NaN» or «null» in it; the people it names are alive.
// 2. Its numbers are the engine's own: the votes are heroGathering's, the logs the hero's, the suitors courtChoices'.
// 3. Every deed is an order the engine takes: on a copy of the world it is queued and on the next dawn it is
//    'submitted', not 'rejected' (a work of the season, a command, a challenge). Forms and the map are the sheet's.
// 4. Reading the card changes nothing: the world after it is byte for byte the same; with --old, the world besides the
//    hero's own layer is the previous build's, with a hero and without one.
// 5. With --page (needs a browser, so not in npm test): the real page, «Новая сага»; the card is on the main screen with
//    an aim, what stands in the way and its deeds; «Угли» are not among the alerts; a deed clicked becomes the hero's;
//    a tab of «Моё дело» chosen while the days run stays chosen (with the background worker).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mapOrder } from './by-map.mjs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const oldArg = process.argv.find(x => x.startsWith('--old='));
const OLD = oldArg ? require(resolve(oldArg.slice(6))) : null;
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number);
const ISL = nums[0] || 4, YEARS = nums[1] || 8;
const worldHash = (M, S) => { const o = JSON.parse(M.serialize(S)); delete o.hero; return createHash('md5').update(JSON.stringify(o)).digest('hex'); };
const fmt = v => String(Math.round(v * 10) / 10).replace('.', ',');

function pickHero(S, kind) {
  const ok = a => a.group && S._g.get(a.group);
  return kind === 'chief' ? S.agents.filter(a => ok(a) && a.role === 'leader' && S._g.get(a.group).leader === a.id).sort((a, b) => a.id - b.id)[0]
    : S.agents.filter(a => ok(a) && a.age >= 18 && a.age < 30 && a.role !== 'leader' && !a.spouse).sort((a, b) => a.id - b.id)[0];
}
// a deed as the page sends it: the same kind and arguments as heroOrder
function orderOf(S, x, a) {
  if (x.k === 'work') { const W = SIM.heroWork(S), p = W.opts.find(o => o.opt === x.opt); return p && { kind: 'work', args: { by: a.id, since: W.since, opt: p.opt, who: p.who } }; }
  if (x.cmd === 'shop') { const r = SIM.businessCanFound(S).find(r => r.kind === x.arg); return r && r.cmd; } // «Своё дело» on the map
  if (x.cmd === 'place') { const args = mapOrder(SIM, S, x.arg); return args && { kind: 'raise', args }; } // «Строить» on the map
  if (x.k === 'cmd') { const args = { by: a.id }; if (x.arg === 'stop') args.stop = true; else if (x.cmd === 'promise' || x.cmd === 'chief') args.k = x.arg; else if (x.cmd === 'give') args.v = x.arg; else if (x.arg != null) args.to = x.arg; if (x.need) args.need = x.need; return { kind: x.cmd, args }; }
  if (x.k === 'share') return { kind: 'share', args: { by: a.id, lvl: x.lvl } };
  if (x.k === 'sure') return { kind: x.cmd, args: { by: a.id } };
  if (x.k === 'oath') return { kind: 'oathkeep', args: { by: a.id, id: x.id, to: (S.oaths || []).find(o => o.id === x.id).to } }; // a promise of the winter
  return null; // a form, the forest on the map, the hero's sheet
}
function tryOrder(S, o) {
  const C = SIM.restore(SIM.serialize(S)), id = 'aimtry';
  if (!SIM.queueDayIntent(C, { id, day: C.tick, revision: 1, ...o })) return { ok: false, why: 'не принято в очередь' };
  SIM.step(C);
  const r = C.intentResults && C.intentResults[id];
  const ok = !!r && r.status === 'submitted';
  // a work offered today can be gone by the dawn: the last free girl wed in the night. That is the world, not the card.
  const drift = !ok && o.kind === 'work' && !SIM.heroWork(C, true).opts.some(p => p.opt === o.args.opt);
  return { ok, drift, why: r && r.result && r.result.why };
}
function play(M, seed, years, kind, check, tot) {
  const S = M.newWorld(seed, {});
  let h = null, n = 0;
  if (kind) { h = pickHero(S, kind); if (!h) return { S, h }; M.setHero(S, h.id); }
  const q = (k, args) => assert.ok(M.queueDayIntent(S, { id: 'a' + ++n, day: S.tick, revision: 1, kind: k, args }));
  if (kind) q('decide', { on: true });
  const seen = new Set();
  while (S.tick < years * 360) {
    const a = h && !S.hero.dead && S._a.get(S.hero.id);
    if (a) for (const x of M.heroAsks(S).asks) { if (seen.has(x.id)) continue; seen.add(x.id); q('answer', { ask: x.id, opt: x.def }); }
    if (check && a && S.tick % 30 === 15) check(S, a, seed, tot);
    M.step(S);
  }
  return { S, h };
}
const BAD = /undefined|NaN|null|\[object/;
function check(S, a, seed, tot) {
  const before = worldHash(SIM, S), first = SIM.heroAim(S, null);
  assert.ok(first, `${seed}: no card for a living hero`);
  const cards = [first];
  for (const o of first.open || []) if (o.key !== first.key) cards.push(SIM.heroAim(S, o.key));
  assert.equal(worldHash(SIM, S), before, `${seed}: reading the card changed the world`);
  const H = S.hero, g = a.group && S._g.get(a.group), at = `${seed} д${S.tick}`;
  for (const A of cards) {
    tot.cards++; tot.keys[A.key] = (tot.keys[A.key] || 0) + 1;
    const all = [A.title, A.goal, A.block, A.note, ...A.acts.map(x => x.label), ...(A.threats || []).flatMap(t => [t.text, t.act && t.act.label])].filter(x => x != null).join(' · ');
    // 1. the card is whole
    assert.ok(A.title, `${at}: a card without a title`);
    assert.ok(!BAD.test(all), `${at} ${A.key}: «${all}»`);
    assert.ok(A.acts.length <= 3, `${at} ${A.key}: ${A.acts.length} deeds`);
    assert.ok(A.block || A.note || A.key === 'free', `${at} ${A.key}: nothing stands in the way and no reason`);
    if (A.key === 'elder') tot.one = (tot.one || 0) + 1; // one deed by design: to call the chiefs; the road to each of them is asked by a question (elder-check)
    else if (!A.acts.length) tot.none++; else if (A.acts.length >= 2) tot.two++;
    for (const id of A.who || []) assert.ok(S._a.has(id), `${at} ${A.key}: names the dead ${id}`);
    if (A.key !== 'road' && A.key !== 'free') assert.ok(A.open.some(o => o.key === A.key), `${at}: «${A.key}» is not among the open aims`);
    // 2. the numbers are the engine's
    if (A.key === 'power' && !/переворота|сход уже решил/.test(A.block)) {
      const G = SIM.heroGathering(S), C = SIM.winterCan(S);
      // «Зима против вождя»: where the place is won in winter the card speaks of it — with the very numbers its page will show
      if (C && C.fit) {
        if (C.ok) assert.ok(A.block.includes(`встать ${C.need} из ${C.of}`) && A.acts[0].k === 'winter', `${at}: the winter may be begun, but «${A.block}» / ${A.acts.map(x => x.label)}`);
        else assert.ok(A.block.includes(C.why) && A.note.includes(`На вашей стороне ${C.friends} из ${C.of}`) && !A.acts.some(x => x.k === 'winter'), `${at}: «${A.block}» / «${A.note}» vs winter ${JSON.stringify(C)}`);
        tot.winter = (tot.winter || 0) + 1;
      } else
      // Разбор 1: enough votes is no obstacle — the aim says so in a note
      if (G.win) assert.ok(!A.block && A.note.includes(`нужно ${G.needN} из ${G.of}, за вас ${G.n}`), `${at}: enough votes, but «${A.block}» / «${A.note}»`);
      else assert.ok(A.block.includes(`Нужно ${G.needN} `) && A.block.includes(`из ${G.of}, у вас ${G.n}.`), `${at}: «${A.block}» vs gathering ${G.n}/${G.needN} of ${G.of}`);
      tot.power++;
    }
    if (A.key === 'roof' && /^Брёвен/.test(A.block)) { assert.ok(A.block.startsWith(`Брёвен ${fmt(H.logs || 0)} из `), `${at}: «${A.block}» vs logs ${H.logs}`); tot.roof++; }
    if (A.key === 'spouse' && !/траура/.test(A.block)) {
      const C = SIM.courtChoices(S, a.id, 8);
      assert.ok(C.length ? A.block.startsWith(`Свободных поблизости — ${C.length}.`) : /нет/.test(A.block), `${at}: «${A.block}» vs ${C.length} suitors`);
      tot.spouse++;
    }
    // Разбор 2: «Хлеб семье» names the hero's own store, and only a chief with a family below the line gets it
    if (A.key === 'bread') {
      assert.ok(a.wealth < 3 && (a.spouse || SIM.kidsOf(S, a)), `${at}: bread with a store of ${a.wealth}`);
      assert.ok(A.block.startsWith(`У вас ${fmt(a.wealth)} `), `${at}: «${A.block}» vs store ${a.wealth}`);
      tot.bread = (tot.bread || 0) + 1;
    }
    if (A.key === 'heir') {
      const wf = SIM.wardFoe(S, a);
      assert.ok(!wf || (A.block.includes(SIM.nameCase(wf, 'accusative')) && A.acts.some(x => x.form === 'guardian')), `${at}: the guardian ${wf && wf.name} is against the hero, but «${A.block}»`);
    }
    if (A.key === 'spouse' && /Вождь не уходит/.test(A.block)) assert.equal(S._g.get(a.group).leader, a.id, `${at}: «${A.block}» for one who is no chief`);
    // 3. every deed is an order the engine takes
    for (const x of [...A.acts, ...(A.threats || []).map(t => t.act).filter(Boolean)]) {
      if (x.k === 'winter') { const W = SIM.restore(SIM.serialize(S)), q = SIM.winterBegin(W); assert.ok(q.ok, `${at}: «${x.label}», but the winter does not begin: ${q.why}`); continue; } // 58-winter-camp: no order, its own table
      const o = orderOf(S, x, a);
      if (!o) { assert.ok(['form', 'pick', 'forest', 'open'].includes(x.k), `${at}: a deed of no kind ${x.k}`); continue; }
      const r = tryOrder(S, o);
      if (r.drift) { tot.drift++; continue; }
      assert.ok(r.ok, `${at} ${A.key}: «${x.label}» was refused: ${r.why}`);
      tot.orders++;
    }
    tot.threats += (A.threats || []).length;
    if (tot.lines.length < 8 && !tot.shownKey.has(A.key)) { tot.shownKey.add(A.key); tot.lines.push(`${at} «${A.title}»: ${A.block || A.note} → ${A.acts.map(x => x.label).join(' | ') || '—'}`); }
  }
}

const tot = { heroes: 0, cards: 0, two: 0, none: 0, orders: 0, drift: 0, threats: 0, power: 0, roof: 0, spouse: 0, keys: {}, lines: [], shownKey: new Set() };
for (let i = 0; i < ISL; i++) {
  const seed = 5000 + 7919 * i;
  for (const kind of ['young', 'chief']) {
    const { h } = play(SIM, seed, kind === 'chief' ? Math.min(YEARS, 4) : YEARS, kind, check, tot);
    if (h) tot.heroes++;
  }
  // 4. with --old: the world is the previous build's
  if (OLD) for (const kind of [null, 'young']) {
    const a = play(SIM, seed, YEARS, kind), b = play(OLD, seed, YEARS, kind);
    assert.equal(worldHash(SIM, a.S), worldHash(OLD, b.S), `${seed}: the world ${kind ? 'with' : 'without'} a hero differs from the old build`);
  }
}
// Разбор 2 on one family made poor and with a guardian turned foe: «Хлеб семье» comes before the children, and «Вырастить
// детей» names the guardian who is now against the hero and offers another
{
  const S = SIM.newWorld(5000, {});
  for (let d = 0; d < 360 * 4; d++) SIM.step(S);
  const a = S.agents.filter(x => x.group && S._g.get(x.group).home && x.spouse && SIM.kidsOf(S, x) && S._g.get(x.group).leader !== x.id).sort((x, y) => x.id - y.id)[0];
  assert.ok(a, 'no parent to make poor');
  SIM.setHero(S, a.id); a.wealth = 1.2;
  const A = SIM.heroAim(S);
  assert.ok(A.open.some(o => o.key === 'bread') && A.open.findIndex(o => o.key === 'bread') < A.open.findIndex(o => o.key === 'heir'), `bread is not before the children: ${A.open.map(o => o.key)}`);
  const B = SIM.heroAim(S, 'bread');
  assert.ok(B.block.startsWith('У вас 1,2 меры — меньше 3 мер'), `bread: «${B.block}»`);
  const g = S._g.get(a.group), m = g.members.map(id => S._a.get(id)).filter(o => o && o.id !== a.id && o.id !== a.spouse && o.age >= 20 && o.age < 60 && SIM.kin(a, o)).concat(
    g.members.map(id => S._a.get(id)).filter(o => o && o.id !== a.id && o.id !== a.spouse && o.age >= 20 && o.age < 60))[0];
  m.trust[a.id] = 0.5;
  assert.ok(SIM.queueDayIntent(S, { id: 'wardtry', day: S.tick, revision: 1, kind: 'guardian', args: { by: a.id, to: m.id } })); SIM.step(S);
  assert.ok((S.rights || []).some(r => r.what === 'ward' && r.of === a.id && r.who === m.id && r.end === undefined), 'the guardian was not named');
  assert.equal(SIM.wardFoe(S, a), null, 'a friendly guardian taken for a foe');
  m.trust[a.id] = -0.5;
  assert.equal(SIM.wardFoe(S, a), m, 'a guardian with no trust left is not a foe');
  const H = SIM.heroAim(S, 'heir');
  assert.ok(H.block.includes(`теперь против вас`) && H.acts.some(x => x.form === 'guardian' && /другого/.test(x.label)), `heir: «${H.block}» ${JSON.stringify(H.acts)}`);
  console.log(`  разбор 2: «${B.title}»: ${B.block} → ${B.acts.map(x => x.label).join(' | ') || B.note}`);
  console.log(`  разбор 2: «${H.title}»: ${H.block}`);
}
const keys = Object.entries(tot.keys).map(([k, n]) => `${k} ${n}`).join(', ');
console.log(`aim: ${tot.heroes} героев; карточек ${tot.cards} (${keys}); с 2–3 делами ${Math.round(100 * tot.two / (tot.cards - (tot.one || 0)))} %, без дел ${tot.none}; дел отдано на пробу ${tot.orders} (ушло за ночь ${tot.drift}), угроз с делом ${tot.threats}; числа сверены: сход ${tot.power}, брёвна ${tot.roof}, сватовство ${tot.spouse}, хлеб ${tot.bread || 0}${OLD ? '; мир побайтно как в старой сборке' : ''}`);
for (const l of tot.lines) console.log(`  ${l}`);
assert.ok(tot.keys.roof && tot.keys.power && tot.keys.spouse, 'too few aims to check');
assert.ok(tot.drift <= tot.orders * 0.05, `${tot.drift} deeds of ${tot.orders} were gone by the dawn`);
// half the cards or a little less on three islands (46 % on m98, 49 % on m99): the guardian, the order for one's own house and the first timber are one deed by nature
assert.ok(tot.two / (tot.cards - (tot.one || 0)) >= 0.4, `only ${Math.round(100 * tot.two / (tot.cards - (tot.one || 0)))} % of the cards have two deeds or more`);

if (process.argv.includes('--page')) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, offline: true });
    await ctx.addInitScript('window.Worker = undefined');
    const p = await ctx.newPage(), errors = [];
    p.on('pageerror', e => errors.push(String(e)));
    await p.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url)));
    await p.waitForTimeout(2500);
    await p.getByText('Новая сага', { exact: true }).click(); await p.waitForTimeout(800);
    await p.locator('button.hero-pick').nth(1).click(); await p.waitForTimeout(1500);
    await p.getByText('Начать жить').click();
    await p.evaluate(() => window.__labTempo.dayMs(60));
    const go = () => p.evaluate(() => { const b = document.querySelector('#focus [data-ask-opt]'); if (b) b.click(); else document.getElementById('focus').hidden = true; window.__labTempo.play(); });
    let v = null;
    for (let k = 0; k < 400; k++) {
      v = await p.evaluate(() => ({ st: window.__labTempo.state(), aim: window.__labAim() }));
      if (v.aim.shown && v.aim.aim && v.aim.aim.acts.some(x => x.k === 'work' || x.k === 'cmd') && v.st.tick > 20) break;
      if (!v.st.playing) await go();
      await p.waitForTimeout(250);
    }
    assert.ok(v.aim.shown, 'the card «Моё дело» is not on the main screen');
    const A = v.aim.aim, text = v.aim.html.replace(/\s+/g, ' ');
    assert.match(text, /Моё дело/i); assert.ok(text.includes(A.title), 'no aim on the card');
    if (A.block) assert.ok(/^Сейчас: /.test(A.block) ? !/Мешает:/.test(text) : /Мешает:/.test(text), `«Мешает:» on «${A.title}»`); // «Дело вождя» tells what is going on, not what is in the way
    const alerts = await p.evaluate(() => document.getElementById('campAlerts')?.innerText || '');
    assert.ok(!/Угли/.test(alerts), '«Угли» are still among the alerts');
    // the day may have turned while pausing: the deed is the one on the card as it stands now, found by what it sends
    // (разбор 2: the card of the morning before could be gone, and the test then waited for a button that was no more)
    let x = null, sel = null;
    for (let k = 0; k < 40 && !x; k++) {
      await p.evaluate(() => window.__labPause()); await p.waitForTimeout(400);
      const A2 = await p.evaluate(() => window.__labAim().aim);
      x = A2 && A2.acts.find(y => y.k === 'work' || y.k === 'cmd');
      if (x) sel = x.k === 'work' ? `#campAim [data-aim-work="${x.opt}"]` : `#campAim [data-hero-cmd="${x.cmd}${x.arg != null ? `:${x.arg}` : ''}"]`;
      else { await go(); await p.waitForTimeout(600); }
    }
    assert.ok(x, 'no deed to try');
    await p.locator(sel).first().click({ timeout: 30000 });
    await p.waitForTimeout(500);
    const t0 = (await p.evaluate(() => window.__labTempo.state())).tick;
    for (let k = 0; k < 120; k++) {
      const st = await p.evaluate(() => window.__labTempo.state());
      if (st.tick >= t0 + 2) break;
      if (!st.playing) await go();
      await p.waitForTimeout(250);
    }
    await p.evaluate(() => window.__labPause()); await p.waitForTimeout(500);
    const after = await p.evaluate(() => window.__labAim().aim);
    const again = after && after.key === A.key && after.acts.some(y => y.label === x.label);
    assert.ok(!again || x.k === 'cmd', `the deed «${x.label}» did not take`);
    assert.deepEqual(errors, []);
    console.log(`aim page: «${A.title}» — ${A.block}; нажато «${x.label}», через два дня: ${after ? after.acts.map(y => y.label).join(' | ') : '—'}`);
    // 6. a tab chosen while the days run stays chosen, with the real background worker: it sends a new world every day,
    //    and the choice went with the old one — a chief's «Жена» sprang back to «Дело вождя» in a second (разбор 4)
    await ctx.close();
    const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 }, offline: true }), q = await ctx2.newPage(), err2 = [];
    q.on('pageerror', e => err2.push(String(e)));
    await q.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url))); await q.waitForTimeout(2500);
    await q.getByText('Новая сага', { exact: true }).click({ timeout: 90000 }); await q.waitForTimeout(800);
    await q.locator('button.hero-pick').nth(2).click(); await q.waitForTimeout(1500);
    await q.getByText('Начать жить').click(); await q.evaluate(() => window.__labTempo.dayMs(150));
    const tabs = () => q.evaluate(() => [...document.querySelectorAll('#campAim [data-aim-key]')].map(b => ({ k: b.dataset.aimKey, on: b.classList.contains('on') })));
    const run = () => q.evaluate(() => { const f = document.getElementById('focus'); if (f && !f.hidden) { const b = f.querySelector('[data-ask-opt].def, [data-ask-opt], [data-hero-heir], #go, .cm-btn-main, .cm-cta, button.primary'); if (b) b.click(); else f.hidden = true; } window.__labTempo.play(); return { f: !f.hidden, ...window.__labTempo.state() }; });
    let T = [], st = null;
    for (let k = 0; k < 300; k++) { st = await run(); T = await tabs(); if (T.length > 1 && st.playing && !st.f && st.tick > 15) break; await q.waitForTimeout(300); }
    assert.ok(T.length > 1, `the chief's card has no tabs: ${JSON.stringify(T)}`);
    const want = T.find(t => !t.on).k, pt = await q.evaluate(k => { const r = document.querySelector(`#campAim [data-aim-key="${k}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, want);
    await q.mouse.click(pt.x, pt.y);
    const t1 = (await q.evaluate(() => window.__labTempo.state())).tick;
    for (let k = 0; k < 60; k++) { const s2 = await run(); if (s2.tick >= t1 + 10) break; await q.waitForTimeout(250); }
    const T2 = await tabs(), t2 = (await q.evaluate(() => window.__labTempo.state())).tick;
    assert.ok(t2 >= t1 + 5, `the days did not run after the click (${t1} → ${t2})`);
    assert.ok(T2.some(t => t.k === want && t.on), `the tab «${want}» chosen on day ${t1} is gone by day ${t2}: ${JSON.stringify(T2)}`);
    assert.deepEqual(err2, []);
    console.log(`aim page: вкладка «${want}» выбрана на ходу в день ${t1} и держится в день ${t2}`);
  } finally { await browser.close(); }
}
console.log('aim: ok');
