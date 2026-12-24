// ИВ1 «Вы в летописи»: node tools/life-check.mjs [островов=4] [лет=12] [--old=путь-к-sim.cjs] [--page]
// The islands 5000 + 7919·i. On each the hero is the first unmarried grown-up (18–29, not a chief); he answers every
// question with its default. Checked:
// 1. Every birth, every death of a small child and the death of a husband or a wife that the hero's biography records has
//    its page in the hero's memory (negative id), with a reason and the people; a grown child's death has one too.
// 2. «Моя история» (SIM.storyOf for the hero) holds every page, newest first by time.
// 3. A save in the middle and a load give the same pages to the end.
// 4. With --old, the world besides the hero's own layer is the previous build's, byte for byte (the pages are memory,
//    not the world), with a hero and without one.
// 5. With --page (needs a browser, so not in npm test): the real page, «Новая сага», then a mother due within a month
//    becomes the hero; at the birth the clock stops and the card «Почему + участники» opens with «Ваш ребёнок», the
//    reason, the people and an answer («Назвать опекуна»); the birth is in «Моя история».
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
const ISL = nums[0] || 4, YEARS = nums[1] || 12;

function play(M, seed, years, hero, cut) {
  const S0 = M.newWorld(seed, {});
  let S = S0, h = null, n = 0;
  if (hero) { h = S.agents.filter(a => a.age >= 18 && a.age < 30 && a.group && a.role !== 'leader' && !a.spouse).sort((a, b) => a.id - b.id)[0]; M.setHero(S, h.id); }
  const q = (kind, args) => assert.ok(M.queueDayIntent(S, { id: 'l' + ++n, day: S.tick, revision: 1, kind, args }));
  if (hero) q('decide', { on: true });
  const seen = new Set(), bio = new Set(), T = { births: 0, kidDied: 0, spouseDied: 0 };
  while (S.tick < years * 360) {
    if (cut && S.tick === cut) S = M.restore(M.serialize(S));
    const a = h && S._a.get(h.id);
    if (a && !S.hero.dead) for (const x of M.heroAsks(S).asks) { if (seen.has(x.id)) continue; seen.add(x.id); q('answer', { ask: x.id, opt: x.def }); }
    M.step(S);
    const b = h && S._a.get(h.id);
    if (b) for (const e of b.bio || []) {
      const k = `${e[0]}|${e[1]}|${e[2]}`; if (bio.has(k)) continue; bio.add(k);
      if (e[1] === 'child' && /^Рождается/.test(e[2])) T.births++;
      else if (e[1] === 'childDied') T.kidDied++;
      else if (e[1] === 'spouseDied') T.spouseDied++;
    }
  }
  return { S, h, T };
}
const pagesOf = S => Object.keys((S.hero && S.hero.mem) || {}).filter(k => +k < 0).map(k => ({ id: +k, ...S.hero.mem[k] })).sort((x, y) => y.id - x.id);
const worldHash = (M, S) => { const o = JSON.parse(M.serialize(S)); delete o.hero; return createHash('md5').update(JSON.stringify(o)).digest('hex'); };

const tot = { heroes: 0, births: 0, kidDied: 0, spouseDied: 0, grownDied: 0, pages: 0 }, lines = [];
for (let i = 0; i < ISL; i++) {
  const seed = 5000 + 7919 * i;
  const { S, h, T } = play(SIM, seed, YEARS, true);
  if (!h) continue;
  tot.heroes++;
  const P = pagesOf(S);
  const births = P.filter(p => p.type === 'birth'), kid = P.filter(p => p.type === 'death' && p.kid), spouse = P.filter(p => p.rel === 'spouse'), grown = P.filter(p => p.rel === 'child');
  // 1. a page for every family moment of the biography, with its reason and its people
  assert.equal(births.length, T.births, `${seed}: births in the biography ${T.births}, pages ${births.length}`);
  assert.equal(kid.length, T.kidDied, `${seed}: small children dead ${T.kidDied}, pages ${kid.length}`);
  assert.equal(spouse.length, T.spouseDied, `${seed}: a husband or a wife dead ${T.spouseDied}, pages ${spouse.length}`);
  for (const p of P) {
    assert.ok(p.why && p.why.length > 5, `${seed}: page «${p.text}» has no reason`);
    assert.ok(p.who && p.who.length, `${seed}: page «${p.text}» names no one`);
    assert.ok(S.hero.ev[p.id], `${seed}: the hero does not know his own page «${p.text}»`);
  }
  // 2. «Моя история» holds them all, by time
  const story = SIM.storyOf(S, h.id, 100000);
  for (const p of P) assert.ok(story.some(x => x.ev.id === p.id), `${seed}: «${p.text}» is missing from «Моя история»`);
  for (let k = 1; k < story.length; k++) assert.ok(story[k - 1].ev.t >= story[k].ev.t, `${seed}: «Моя история» is out of order`);
  // 3. a save and a load in the middle change nothing
  const R = play(SIM, seed, YEARS, true, 360 * Math.floor(YEARS / 2) + 17);
  assert.deepEqual(pagesOf(R.S), P, `${seed}: the pages differ after a save and a load`);
  // 4. the pages are memory: the world is the old build's
  if (OLD) for (const hero of [false, true]) {
    const a = play(SIM, seed, YEARS, hero), b = play(OLD, seed, YEARS, hero);
    assert.equal(worldHash(SIM, a.S), worldHash(OLD, b.S), `${seed}: the world ${hero ? 'with' : 'without'} a hero differs from the old build`);
  }
  Object.assign(tot, { births: tot.births + births.length, kidDied: tot.kidDied + kid.length, spouseDied: tot.spouseDied + spouse.length, grownDied: tot.grownDied + grown.length, pages: tot.pages + P.length });
  for (const p of P.slice(-2)) if (lines.length < 6) lines.push(`${seed}, ${SIM.date(p.t, S.climate)}: ${p.text}. ${p.why}`);
}
console.log(`life: ${tot.heroes} героев × ${YEARS} лет; страниц ${tot.pages}: рождений ${tot.births}, смертей малых детей ${tot.kidDied}, вдовства ${tot.spouseDied}, смертей взрослых детей ${tot.grownDied}${OLD ? '; мир побайтно как в старой сборке' : ''}`);
for (const l of lines) console.log(`  ${l}`);
assert.ok(tot.births >= 2 && tot.kidDied + tot.spouseDied >= 1, 'too few family moments to check');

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
    let mother = null;
    for (let k = 0; k < 400 && !mother; k++) { mother = await p.evaluate(() => window.__labLife.due(2, 30)); if (!mother) { await go(); await p.waitForTimeout(250); } }
    assert.ok(mother, 'no mother due within a month');
    await p.evaluate(id => window.__labHero(id), mother); await p.waitForTimeout(1500);
    let v = null;
    for (let k = 0; k < 600; k++) {
      v = await p.evaluate(() => ({ st: window.__labTempo.state(), shown: window.__labLife.shown(), card: document.getElementById('focus').hidden ? '' : document.getElementById('focus').innerText.replace(/\s+/g, ' ') }));
      if (v.shown.length) break;
      if (!v.st.playing) await go();
      await p.waitForTimeout(250);
    }
    assert.ok(v.shown.length, 'the birth opened no card');
    assert.equal(v.shown[0].type, 'birth');
    await p.waitForTimeout(1500);
    const st = await p.evaluate(() => window.__labTempo.state());
    assert.ok(!st.playing && st.tick === v.st.tick, 'the clock goes on under the card');
    assert.match(v.card, /ваш ребёнок/i); assert.match(v.card, /Участники/); assert.match(v.card, /Дет(ей|и) у вас теперь|первый ребёнок/); assert.match(v.card, /зовут [А-ЯЁ]/, 'the newborn has no name'); assert.match(v.card, /Можно назвать (его|её) иначе|Назвать опекуна/);
    const story = await p.evaluate(() => window.__labLife.story());
    assert.ok(story.includes(v.shown[0].text), 'the birth is not in «Моя история»');
    assert.deepEqual(errors, []);
    console.log(`life page: день ${v.st.tick}, время стоит; карточка: ${v.card.slice(0, 160)}`);
  } finally { await browser.close(); }
}
console.log('life: ok');
