// ИВ6 «Действия на людях»: node tools/deeds-check.mjs [островов=3] [лет=6] [--old=путь-к-sim.cjs] [--page]
// The islands 5000 + 7919·i. On each, two heroes in turn: the first unmarried grown-up (18–29, not a chief) and the
// chief. The hero answers every question with its default. Every second month the card of every grown-up of the
// hero's village (and of the suitors courtChoices names) is read: SIM.personDeeds. Checked:
// 1. The card is whole: what he wants is a line or nothing, at most three deeds, each with a label and either a way to
//    do it or the reason it cannot be done; no «undefined», «NaN» or «null»; the deeds that can be done come first.
// 2. What he wants is known to the hero: a road of his own (a goal) is told only when the hero knows the event that
//    opened it; his need is the one heroFavors shows; his side at the gathering is heroGathering's.
// 3. Every deed that can be done is an order the engine takes: on a copy of the world it is queued and on the next dawn
//    it is 'submitted', not 'rejected' (a ряд opens the form of the sheet, so it is not tried).
// 4. Reading the cards and the map changes nothing: the world after it is byte for byte the same; with --old, the
//    world besides the hero's own layer is the previous build's, with a hero and without one.
// 5. The map: SIM.deedPeople names only the living, never the hero, and the people of the aim card are among them.
// 6. With --page (needs a browser, so not in npm test): the real page, «Новая сага»; a neighbour's card opens with
//    «Чего хочет» and «Ваши дела», the hero's sheet has no feast, challenge or courting buttons, the thresholds and the
//    rule for a broken word are under «Настройки», and a deed clicked on a card goes out as the hero's order.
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
const ISL = nums[0] || 3, YEARS = nums[1] || 6;
const worldHash = (M, S) => { const o = JSON.parse(M.serialize(S)); delete o.hero; return createHash('md5').update(JSON.stringify(o)).digest('hex'); };
const BAD = /undefined|NaN|null|\[object/;

function pickHero(S, kind) {
  const ok = a => a.group && S._g.get(a.group);
  return kind === 'chief' ? S.agents.filter(a => ok(a) && a.role === 'leader' && S._g.get(a.group).leader === a.id).sort((a, b) => a.id - b.id)[0]
    : S.agents.filter(a => ok(a) && a.age >= 18 && a.age < 30 && a.role !== 'leader' && !a.spouse).sort((a, b) => a.id - b.id)[0];
}
function tryOrder(S, o) {
  const C = SIM.restore(SIM.serialize(S)), id = 'deedtry';
  if (!SIM.queueDayIntent(C, { id, day: C.tick, revision: 1, ...o })) return { ok: false, why: 'не принято в очередь' };
  SIM.step(C);
  const r = C.intentResults && C.intentResults[id];
  return { ok: !!r && r.status === 'submitted', why: r && r.result && r.result.why };
}
// a deed as the page sends it: the same kind and arguments as heroOrder
const orderOf = (x, a) => x.k === 'deal' ? null : { kind: x.cmd, args: x.to != null ? { by: a.id, to: x.to } : { by: a.id } };

function check(S, a, seed, tot) {
  const g = a.group && S._g.get(a.group); if (!g || !g.home) return;
  const before = worldHash(SIM, S), at = `${seed} д${S.tick}`;
  const ids = new Set(g.members.filter(id => id !== a.id && (S._a.get(id)?.age || 0) >= 16));
  for (const c of SIM.courtChoices(S, a.id, 6)) ids.add(c.id);
  const F = SIM.heroFavors(S), G = SIM.heroGathering(S), map = SIM.deedPeople(S), aim = SIM.heroAim(S, S.hero.aim);
  // 5. the map
  assert.ok(map, `${at}: no map marks for a living hero`);
  for (const id of Object.keys(map.ids)) { assert.ok(S._a.has(+id), `${at}: the map marks the dead ${id}`); assert.notEqual(+id, a.id, `${at}: the map marks the hero`); }
  for (const id of (aim && aim.who) || []) if (id !== a.id) assert.ok(map.ids[id], `${at}: ${id} of the aim card is not marked on the map`);
  tot.marked += Object.keys(map.ids).length; tot.maps++;
  for (const id of ids) {
    const m = S._a.get(id), D = SIM.personDeeds(S, id);
    if (!m) continue;
    assert.ok(D, `${at}: no card for ${m.name}`);
    tot.cards++;
    // 1. whole
    const all = [D.want && D.want.text, ...D.acts.flatMap(x => [x.label, x.sub, x.why])].filter(x => x != null).join(' · ');
    assert.ok(!BAD.test(all), `${at} ${m.name}: «${all}»`);
    assert.ok(D.acts.length <= 3, `${at} ${m.name}: ${D.acts.length} deeds`);
    for (const x of D.acts) assert.ok(x.label && (x.ok || x.why), `${at} ${m.name}: «${x.label}» has no reason it cannot be done`);
    for (let i = 1; i < D.acts.length; i++) assert.ok(D.acts[i - 1].ok || !D.acts[i].ok, `${at} ${m.name}: a deed that can be done comes after one that cannot`);
    if (D.want) tot.want++; if (D.acts.some(x => x.ok)) tot.acts++; if (D.link) tot.linked++;
    tot.wantK[D.want ? D.want.k : '—'] = (tot.wantK[D.want ? D.want.k : '—'] || 0) + 1;
    // 2. what he wants is known
    if (D.want && D.want.k === 'goal') {
      const x = (m.goals || []).find(y => !y.end && y.txt === D.want.text);
      assert.ok(x && x.ev && SIM.knowsEv(S, x.ev), `${at} ${m.name}: a goal the hero does not know: «${D.want.text}»`);
    }
    if (D.want && D.want.k === 'need') assert.ok(F && F.list.some(y => y.id === id && y.need && y.need.text === D.want.text), `${at} ${m.name}: a need heroFavors does not show`);
    if (D.want && D.want.k === 'waver') assert.ok(G && G.list.some(y => y.id === id && y.side === 'waver'), `${at} ${m.name}: wavers, but not at the gathering`);
    // 3. every deed that can be done is taken
    for (const x of D.acts) {
      tot.kinds[x.cmd || x.deal || x.k] = (tot.kinds[x.cmd || x.deal || x.k] || 0) + 1;
      if (x.k === 'winter') { const W = SIM.restore(SIM.serialize(S)), q = SIM.winterBegin(W); assert.ok(!x.ok || q.ok, `${at} ${m.name}: «${x.label}», but the winter does not begin: ${q.why}`); continue; } // 58-winter-camp: no order, its own table
      const o = x.ok && orderOf(x, a);
      if (!o) continue;
      const r = tryOrder(S, o);
      assert.ok(r.ok, `${at} ${m.name}: «${x.label}» was refused: ${r.why}`);
      tot.orders++;
    }
    if (tot.lines.length < 10 && (D.want || D.acts.length) && !tot.seen.has(D.want ? D.want.k : 'none')) {
      tot.seen.add(D.want ? D.want.k : 'none');
      tot.lines.push(`${at} ${m.name}: ${D.want ? D.want.text : '—'} → ${D.acts.map(x => `${x.label}${x.ok ? '' : ` (нельзя: ${x.why})`}`).join(' | ') || '—'}${D.link ? ` [на карте: ${D.link}]` : ''}`);
    }
  }
  // 4. reading changes nothing
  assert.equal(worldHash(SIM, S), before, `${at}: reading the cards changed the world`);
}
function play(M, seed, years, kind, chk, tot) {
  const S = M.newWorld(seed, {});
  let h = null, n = 0;
  if (kind) { h = pickHero(S, kind); if (!h) return { S, h }; M.setHero(S, h.id); }
  const q = (k, args) => assert.ok(M.queueDayIntent(S, { id: 'a' + ++n, day: S.tick, revision: 1, kind: k, args }));
  if (kind) q('decide', { on: true });
  const seen = new Set();
  while (S.tick < years * 360) {
    const a = h && !S.hero.dead && S._a.get(S.hero.id);
    if (a) for (const x of M.heroAsks(S).asks) { if (seen.has(x.id)) continue; seen.add(x.id); q('answer', { ask: x.id, opt: x.def }); }
    if (chk && a && S.tick % 60 === 20) chk(S, a, seed, tot);
    M.step(S);
  }
  return { S, h };
}

const tot = { heroes: 0, cards: 0, want: 0, acts: 0, linked: 0, orders: 0, maps: 0, marked: 0, wantK: {}, kinds: {}, lines: [], seen: new Set() };
for (let i = 0; i < ISL; i++) {
  const seed = 5000 + 7919 * i;
  for (const kind of ['young', 'chief']) {
    const { h } = play(SIM, seed, kind === 'chief' ? Math.min(YEARS, 4) : YEARS, kind, check, tot);
    if (h) tot.heroes++;
  }
  if (OLD) for (const kind of [null, 'young']) {
    const a = play(SIM, seed, YEARS, kind), b = play(OLD, seed, YEARS, kind);
    assert.equal(worldHash(SIM, a.S), worldHash(OLD, b.S), `${seed}: the world ${kind ? 'with' : 'without'} a hero differs from the old build`);
  }
}
assert.ok(tot.cards >= 50, `too few cards: ${tot.cards}`);
assert.ok(tot.want / tot.cards >= 0.5, `what he wants is told on ${Math.round(100 * tot.want / tot.cards)} % of cards`);
const P = n => Math.round(100 * n / Math.max(1, tot.cards));
console.log(`deeds: ${tot.heroes} героев; карточек ${tot.cards}: «чего хочет» ${P(tot.want)} %, есть что сделать ${P(tot.acts)} %, связаны с делом ${P(tot.linked)} %; дел отдано на пробу ${tot.orders}; на карте в среднем ${Math.round(10 * tot.marked / Math.max(1, tot.maps)) / 10} чел.${OLD ? '; мир побайтно как в старой сборке' : ''}`);
console.log(`  хочет: ${Object.entries(tot.wantK).map(([k, n]) => `${k} ${n}`).join(', ')}; дела: ${Object.entries(tot.kinds).map(([k, n]) => `${k} ${n}`).join(', ')}`);
for (const l of tot.lines) console.log(`  ${l}`);

// 6. the page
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
    // live till the village stands and a neighbour has a deed that can be done
    let id = null;
    for (let k = 0; k < 400 && id == null; k++) {
      const st = await p.evaluate(() => window.__labTempo.state());
      if (st.tick > 20) id = await p.evaluate(() => window.__labDeeds.pick());
      if (id == null) { if (!st.playing) await go(); await p.waitForTimeout(250); }
    }
    assert.ok(id != null, 'no neighbour with a deed in the first months');
    await p.evaluate(() => window.__labPause()); await p.waitForTimeout(500);
    const sheet = await p.evaluate(() => window.__labDeeds.sheet());
    assert.ok(!sheet.feast && !sheet.challenge && !sheet.court, `the hero's sheet still has deeds with people: ${JSON.stringify(sheet)}`);
    assert.ok(sheet.settings, 'the thresholds and the rule are not under «Настройки»');
    const card = await p.evaluate(() => window.__labDeeds.card());
    assert.ok(card && card.want && card.acts, `a neighbour's card: ${JSON.stringify(card)}`);
    assert.ok(card.order < card.facts, `«Ваши дела» come after what is known: ${JSON.stringify(card)}`);
    const sent = await p.evaluate(() => window.__labDeeds.click());
    assert.ok(sent && sent.ok, `a deed clicked on a card: ${JSON.stringify(sent)}`);
    assert.ok(/Записано/.test(sent.msg), `the card did not answer the deed: ${JSON.stringify(sent)}`);
    assert.deepEqual(errors, []);
    console.log(`  страница: карточка «${card.name}» — хочет «${card.wantText}», дел ${card.n}; нажато «${sent.label}» → приказ ${sent.kind}; на карточке: «${sent.msg}»`);
  } finally { await browser.close(); }
}
