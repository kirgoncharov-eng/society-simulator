// ИВ7 «Смена поколения связывает жизни»: node tools/line-check.mjs [островов=4] [лет=30] [--old=путь-к-sim.cjs] [--page]
// The islands 5000 + 7919·i. On each, the hero is a married parent of 40–60 with children (the oldest such). He answers
// every question with its default and lives till he dies (at most the given years). Checked:
// 1. While he lives, every season the family card (SIM.lineAhead): each small child has the one who would raise him,
//    and it is the one the world would choose (the other parent, else guardianSee: a named guardian, kin, the village);
//    the grain, the house and the ряды are said by the rules removeAgent and householdsMonth use. Nothing undefined.
// 2. At his death (SIM.lineView): every child has a card; every line is a real record — its event is in the feed, the
//    archive or the hero's memory (the parent who raises a small one is today's fact); the people named are alive; the
//    one said to have taken an orphan in is the one raising him; the heir said to get the house gets it.
// 3. The forecast comes true: the guardian named in the family card the day before the death is the one who takes the
//    child in (or the other parent raises him).
//    «Закончить сагу» (the order end) is kept by the world: on a copy, the day after it the saga is over.
// 4. Reading changes nothing: the world after it is byte for byte the same; with --old, the world besides the hero's
//    own layer is the previous build's, with a hero and without one.
// 5. With --page (needs a browser, so not in npm test): the real page with a hero near his death; his family card shows
//    «Если вы умрёте»; at the death the screen shows, for an heir, who decided his lot, the parent's deed and what he
//    starts with, with links, and not the last three lines of the life.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const oldArg = process.argv.find(x => x.startsWith('--old='));
const OLD = oldArg ? require(resolve(oldArg.slice(6))) : null;
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number);
const ISL = nums[0] || 4, YEARS = nums[1] || 30;
const worldHash = (M, S) => { const o = JSON.parse(M.serialize(S)); delete o.hero; return createHash('md5').update(JSON.stringify(o)).digest('hex'); };
const BAD = /undefined|NaN|null|\[object/;
const evOk = (S, id) => !!(SIM.eventById(S, id) || (S.hero.mem && S.hero.mem[id]));

// a parent of 40–60 with children; on the odd islands one with small children and no spouse first (then the guardian matters)
function pickParent(S, lone) {
  const kidsOf = a => S.agents.filter(o => o.mother === a.id || o.father === a.id).length + (S.kids || []).filter(k => k.mo === a.id || k.fa === a.id).length;
  const smallOf = a => (S.kids || []).filter(k => k.mo === a.id || k.fa === a.id).length;
  const all = S.agents.filter(a => a.group && a.age >= 40 && a.age < 60 && kidsOf(a)).sort((a, b) => b.age - a.age || a.id - b.id);
  return (lone && all.find(a => !a.spouse && smallOf(a))) || all.find(a => a.spouse) || all[0];
}
function play(M, seed, years, hero, chk, tot, lone) {
  const S = M.newWorld(seed, {});
  let n = 0, h = null;
  const q = (k, args) => assert.ok(M.queueDayIntent(S, { id: 'l' + ++n, day: S.tick, revision: 1, kind: k, args }));
  const seen = new Set();
  let last = null;
  while (S.tick < years * 360) {
    if (hero && !h && S.tick >= 360 * 6 && S.tick % 30 === 0 && (h = pickParent(S, lone)) && lone && h.spouse && S.tick < 360 * 16) h = null; // a lone parent is waited for
    if (hero && h && !S.hero) { M.setHero(S, h.id); q("decide", { on: true });
      // a parent of small children names a guardian, as the family card advises: the one of the village who trusts him most
      const g = S._g.get(h.group), small = (S.kids || []).some(k => k.mo === h.id || k.fa === h.id);
      const o = small && lone && g && g.members.map(id => S._a.get(id)).filter(m => m && m !== h && m.id !== h.spouse && m.age >= 20 && m.age < 60).sort((x, y) => (y.trust[h.id] || 0) - (x.trust[h.id] || 0) || x.id - y.id)[0];
      if (o) q("guardian", { by: h.id, to: o.id }); }
    const a = h && !S.hero.dead && S._a.get(S.hero.id);
    if (a) {
      for (const x of M.heroAsks(S).asks) { if (seen.has(x.id)) continue; seen.add(x.id); q('answer', { ask: x.id, opt: x.def }); }
      if (chk) { last = M.lineAhead(S); if (S.tick % 90 === 45) chk.ahead(S, a, seed, tot, last); }
    }
    if (h && S.hero.dead) { if (chk) chk.after(S, seed, tot, last); break; }
    M.step(S);
  }
  return { S, h };
}
const chk = {
  ahead(S, a, seed, tot, A) {
    const before = worldHash(SIM, S), at = `${seed} д${S.tick}`;
    assert.ok(A, `${at}: no family card for a living hero`);
    const all = [...A.raise.map(x => x.text), ...A.gets.map(x => x.text)].join(' · ');
    assert.ok(!BAD.test(all), `${at}: «${all}»`);
    const small = (S.kids || []).filter(k => k.mo === a.id || k.fa === a.id || k.mo0 === a.id || k.fa0 === a.id);
    assert.equal(A.raise.length, small.length, `${at}: ${small.length} small children, ${A.raise.length} said who raises them`);
    for (const x of A.raise) if (x.who != null) assert.ok(S._a.has(x.who) && x.who !== a.id, `${at}: «${x.text}» names one who cannot raise`);
    tot.ahead++; tot.raise += A.raise.length;
    for (const x of A.raise) tot.how[x.how] = (tot.how[x.how] || 0) + 1;
    if (tot.aheadLines.length < 3 && A.gets.length) tot.aheadLines.push(`${at} ${a.name}: ${A.raise.map(x => `${x.sex === 'f' ? 'дочь' : 'сын'} — ${x.text}`).join('; ') || 'малых нет'} | ${A.gets.map(x => x.text).join(' | ')}`);
    assert.equal(worldHash(SIM, S), before, `${at}: reading the family card changed the world`);
  },
  after(S, seed, tot, ahead) {
    const before = worldHash(SIM, S), V = SIM.lineView(S), at = `${seed} д${S.tick}`;
    assert.equal(worldHash(SIM, S), before, `${at}: reading the heir screen changed the world`);
    assert.ok(V, `${at}: no heir screen after the hero's death`);
    tot.deaths++;
    const W = S.hero.will;
    const grown = S.agents.filter(o => o.mother === W.id || o.father === W.id || (o.parents && o.parents.includes(W.id))).length;
    const small = (S.kids || []).filter(k => k.mo === W.id || k.fa === W.id || k.mo0 === W.id || k.fa0 === W.id).length;
    assert.equal(V.heirs.length, grown + small, `${at}: ${grown + small} children, ${V.heirs.length} cards`);
    for (const x of V.heirs) {
      const lines = ['fate', 'deed', 'start'].map(k => x[k]).filter(Boolean);
      tot.cards++; tot.lines += lines.length; if (lines.length >= 2) tot.two++;
      for (const k of ['fate', 'deed', 'start']) if (x[k]) tot.kinds[`${k}:${x[k].k}`] = (tot.kinds[`${k}:${x[k].k}`] || 0) + 1;
      for (const L of lines) {
        assert.ok(!BAD.test(L.text), `${at}: «${L.text}»`);
        assert.ok(L.ev ? evOk(S, L.ev) : L.k === 'parent', `${at}: «${L.text}» is not a record with its event`);
        if (L.who != null) assert.ok(S._a.has(L.who), `${at}: «${L.text}» names the dead ${L.who}`);
      }
      if (x.small && x.fate && x.fate.k === 'ward') {
        const k = S.kids.find(y => y.t === x.t && y.sex === x.sex && (y.mo0 === W.id || y.fa0 === W.id || y.mo === W.id || y.fa === W.id));
        if (k && k.mo0 !== undefined) assert.equal(k.mo, x.fate.who, `${at}: «${x.fate.text}», but ${k.mo} raises the child`);
      }
      if (x.deed && x.deed.k === 'house' && x.deed.who != null && /досталась/.test(x.deed.text)) {
        const g = S._g.get(W.house.g), h = g && g.houses.find(y => y.id === W.house.h);
        assert.equal(h.owner, x.deed.who, `${at}: «${x.deed.text}», the owner is ${h.owner}`);
      }
      if (tot.lines2.length < 8 && lines.length) tot.lines2.push(`${at} ${x.small ? `малый ${x.sex === 'f' ? 'дочь' : 'сын'}` : x.name}: ${lines.map(L => `${L.text}${L.ev ? ' ↗' : ''}`).join(' | ')}`);
    }
    // ИВ8: «Закончить сагу» is an order the world keeps (on a copy: the run goes on as it was)
    { const T = SIM.restore(SIM.serialize(S));
      assert.ok(SIM.queueDayIntent(T, { id: 'end1', day: T.tick, revision: 1, kind: 'end', args: { how: 'stop' } }), `${at}: the end order was refused`);
      SIM.step(T); assert.equal(T.hero.ended, 'сага окончена по вашей воле', `${at}: the saga did not end by the order`); tot.ended++; }
    // 3. the forecast of the day before comes true (the small ones the world has taken in by now)
    if (ahead) for (const r of ahead.raise) {
      if (r.how === 'none' || r.who == null) continue;
      const k = (S.kids || []).find(y => y.t === r.t && y.sex === r.sex && (y.mo0 === W.id || y.fa0 === W.id || y.mo === W.id || y.fa === W.id));
      if (!k) continue; // died, or grew up
      const carer = S._a.has(k.mo) ? k.mo : S._a.has(k.fa) ? k.fa : null;
      if (carer == null || carer === W.id) continue; // not yet taken in: the world does it on its next round
      tot.forecast++;
      if (carer === r.who) tot.forecastOk++; else tot.forecastMiss.push(`${at}: сказано «${r.text}», растит ${S._a.get(carer).name}`);
    }
  }
};

const tot = { ended: 0, deaths: 0, ahead: 0, raise: 0, how: {}, cards: 0, lines: 0, two: 0, kinds: {}, forecast: 0, forecastOk: 0, forecastMiss: [], aheadLines: [], lines2: [] };
// (every hero of the first islands may live to the last day: then the next islands are played, until a death is seen)
for (let i = 0; i < ISL || (i < ISL + 6 && tot.deaths < Math.ceil(ISL / 2)); i++) {
  const seed = 5000 + 7919 * i;
  play(SIM, seed, YEARS, true, chk, tot, i % 2 === 1);
  if (OLD && i < ISL) for (const hero of [false, true]) {
    const a = play(SIM, seed, Math.min(YEARS, 14), hero), b = play(OLD, seed, Math.min(YEARS, 14), hero);
    assert.equal(worldHash(SIM, a.S), worldHash(OLD, b.S), `${seed}: the world ${hero ? 'with' : 'without'} a hero differs from the old build`);
  }
}
assert.ok(tot.deaths >= Math.ceil(ISL / 2), `only ${tot.deaths} heroes died in ${YEARS} years`);
assert.equal(tot.ended, tot.deaths, 'not every saga could be ended');
assert.ok(!tot.forecastMiss.length, `the family card was wrong: ${tot.forecastMiss.join('; ')}`);
console.log(`line: ${tot.deaths} смертей героя; карточек наследников ${tot.cards}, строк ${tot.lines} (с двумя и больше — ${tot.two}); ${Object.entries(tot.kinds).map(([k, n]) => `${k} ${n}`).join(', ')}`);
console.log(`  при жизни: карточек семьи ${tot.ahead}, малых ${tot.raise} (${Object.entries(tot.how).map(([k, n]) => `${k} ${n}`).join(', ')}); прогноз опекуна сбылся ${tot.forecastOk} из ${tot.forecast}${OLD ? '; мир побайтно как в старой сборке' : ''}`);
for (const l of tot.aheadLines) console.log(`  ${l}`);
for (const l of tot.lines2) console.log(`  ${l}`);

// 5. the page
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
    await p.evaluate(() => window.__labTempo.dayMs(30));
    const go = () => p.evaluate(() => { const b = document.querySelector('#focus [data-ask-opt]'); if (b) b.click(); else document.getElementById('focus').hidden = true; window.__labTempo.play(); });
    // live till some parent of small children has grown children too, and become him
    let id = null;
    for (let k = 0; k < 900 && id == null; k++) {
      const st = await p.evaluate(() => window.__labTempo.state());
      if (st.tick > 360 * 3 && st.tick % 5 === 0) id = await p.evaluate(() => window.__labLine.parent());
      if (id == null) { if (!st.playing) await go(); await p.waitForTimeout(120); }
    }
    assert.ok(id != null, 'no parent of small children in the first years');
    await p.evaluate(id => window.__labHero(id), id); await p.waitForTimeout(1500);
    await p.evaluate(() => window.__labPause()); await p.waitForTimeout(400);
    const ahead = await p.evaluate(() => window.__labLine.ahead());
    assert.ok(ahead && /Если вы умрёте/.test(ahead), `the family card has no «Если вы умрёте»: ${ahead}`);
    await p.evaluate(() => window.__labLine.old());
    let scr = null;
    for (let k = 0; k < 1200 && !scr; k++) {
      scr = await p.evaluate(() => window.__labLine.screen());
      if (!scr) { const st = await p.evaluate(() => window.__labTempo.state()); if (!st.playing) { await p.evaluate(() => window.__labLine.old()); await go(); } await p.waitForTimeout(120); }
    }
    assert.ok(scr, 'the hero did not die, or no screen of the heir');
    assert.ok(!scr.ribbon, 'the screen still shows the last three lines of the life');
    assert.ok(scr.end && scr.heirs > 0, `the screen offers to go on and to finish: ${JSON.stringify(scr)}`);
    const vLines = scr.view ? scr.view.heirs.reduce((n, x) => n + ['fate', 'deed', 'start'].filter(k => x[k]).length, 0) : 0;
    assert.equal(scr.lines.length, vLines, `the screen shows ${scr.lines.length} lines, the view has ${vLines}`);
    // разбор 2: a link on the screen (a cause) puts it away; once that is closed, the screen comes back, and the hero pane
    // does not say the line is broken while a child is left
    if (scr.links) {
      await p.evaluate(() => document.querySelector('#focus .cm-dynasty .cm-hline .evlink').click()); await p.waitForTimeout(400);
      assert.ok(!(await p.evaluate(() => window.__labLine.screen())), 'the cause did not open over the heir screen');
      await p.evaluate(() => { document.getElementById('focus').hidden = true; }); await p.waitForTimeout(1500);
      const back = await p.evaluate(() => window.__labLine.screen());
      assert.ok(back && back.heirs > 0, 'the heir screen did not come back after the cause was closed');
      const pane = await p.evaluate(() => document.getElementById('heroPane') ? document.getElementById('heroPane').innerText : '');
      assert.ok(!/род прервался/.test(pane), `the hero pane says the line is broken while a child is left: ${pane.slice(0, 200)}`);
    }
    // разбор 3: «На титульный экран» (in the menu, and on the screen when the line is broken) leaves the saga: the title
    // stays, the heir screen does not come back over it (it did, pushed the title away and stayed over the bare lab)
    await p.evaluate(() => { const b = document.createElement('button'); b.dataset.camp = 'title'; document.body.appendChild(b); b.click(); b.remove(); });
    await p.waitForTimeout(2500);
    const ttl = await p.evaluate(() => { const t = document.getElementById('titleScreen'); return { title: !!t && !t.hidden && getComputedStyle(t).display !== 'none', screen: !!window.__labLine.screen() }; });
    assert.ok(ttl.title && !ttl.screen, `after «На титульный экран» the title is gone or the heir screen is back: ${JSON.stringify(ttl)}`);
    // back to the unfinished choice, as the player who left it would find it on the next load
    await p.evaluate(() => window.__labLine.again());
    for (let k = 0; k < 40 && !(await p.evaluate(() => window.__labLine.screen())); k++) await p.waitForTimeout(150);
    assert.ok(await p.evaluate(() => window.__labLine.screen()), 'the heir screen did not come back for the end of the check');
    // ending the saga: the screen goes, and the world goes on
    await p.evaluate(() => document.querySelector('#focus [data-hero-end="stop"]').click()); await p.waitForTimeout(800);
    const t0 = (await p.evaluate(() => window.__labTempo.state())).tick;
    await p.evaluate(() => window.__labTempo.play()); await p.waitForTimeout(4000);
    const t1 = (await p.evaluate(() => window.__labTempo.state())).tick;
    assert.ok(!(await p.evaluate(() => window.__labLine.screen())), 'the heir screen came back after the saga was ended');
    assert.ok(t1 > t0, `the world stands after the saga was ended: ${t0} → ${t1}`);
    assert.deepEqual(errors, []);
    console.log(`  страница: «Если вы умрёте» — ${ahead.replace(/\s+/g, ' ').slice(0, 160)}…; экран наследника: ${scr.lines.length} строк, ссылок ${scr.links}, выбор «продолжить» ${scr.heirs} и «закончить»`);
    for (const l of scr.lines.slice(0, 6)) console.log(`    ${l.replace(/\s+/g, ' ')}`);
  } finally { await browser.close(); }
}
