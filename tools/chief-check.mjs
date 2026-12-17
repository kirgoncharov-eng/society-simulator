// «Дело вождя»: node tools/chief-check.mjs [островов=4] [лет=6] [--old=путь-к-sim.cjs]
// The islands 5000 + 7919·i. The hero is the chief of the first village from the start; every question is answered by
// its default, and once a month the hero does the first deed of the card «Дело вождя», as a player who follows it would.
// Checked:
// 1. The card is whole: a title, what is now and what the village waits for, at most three deeds, no «undefined»;
//    its numbers are the engine's: the discontented, the grain in the common granary, the timber.
// 2. Every deed is an order the engine takes on a copy of the world, and does what it says: «Затеять амбар» makes the
//    season's work the granary, «Готовить набег» a raid, «Отдать в общий амбар 3 меры» moves exactly that grain.
// 3. Reading the card — and the hero's sheet of works (heroWork) — changes nothing: the world after it is byte for byte
//    the same (before, the offers of a chief's buildings were shuffled by the world's dice).
// 4. Followed for years, the card leads somewhere: buildings ordered are begun and finished, grain is given.
// 5. With --old: the world without a hero is the previous build's.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const oldArg = process.argv.find(x => x.startsWith('--old='));
const OLD = oldArg ? require(resolve(oldArg.slice(6))) : null;
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number);
const ISL = nums[0] || 4, YEARS = nums[1] || 6;
const hash = (M, S) => createHash('md5').update(M.serialize(S)).digest('hex');
const fmt = v => String(Math.round(v * 10) / 10).replace('.', ',');
const BAD = /undefined|NaN|null|\[object/;
const BUILDS = ['field', 'granary', 'palisade', 'tower', 'fboat', 'workshop', 'bath', 'shrine'];
const unhappy = (S, g) => g.members.reduce((n, id) => { const m = S._a.get(id); return n + (m && m.id !== g.leader && m.age >= 16 && m.res > 0.45 ? 1 : 0); }, 0);
const orderOf = (x, a) => x.k === 'share' ? { kind: 'share', args: { by: a.id, lvl: x.lvl } } : x.k !== 'cmd' ? null : { kind: x.cmd, args: { by: a.id, ...(x.cmd === 'chief' ? { k: x.arg } : x.cmd === 'give' ? { v: x.arg } : x.arg != null ? { to: x.arg } : {}) } };
function tryOrder(S, o) {
  const C = SIM.restore(SIM.serialize(S)), id = 'chieftry';
  if (!SIM.queueDayIntent(C, { id, day: C.tick, revision: 1, ...o })) return { ok: false, why: 'не принято в очередь' };
  const a0 = C._a.get(o.args.by), w0 = a0.wealth, g0 = C._g.get(a0.group), t0 = g0.treasury;
  SIM.step(C);
  const r = C.intentResults && C.intentResults[id];
  return { ok: !!r && r.status === 'submitted', why: r && r.result && r.result.why, v: r && r.result && r.result.v, C, w0, t0 };
}

const tot = { cards: 0, acts: 0, orders: 0, builds: {}, begun: 0, done: 0, given: 0, giveN: 0, raids: 0, peace: 0, share: 0, home: 0, homeGot: 0, homeDays: [], homeLost: [], homeLong: [], none: 0, lines: [], seen: new Set() };
for (let i = 0; i < ISL; i++) {
  const seed = 5000 + 7919 * i, S = SIM.newWorld(seed, {});
  for (let d = 0; d < 30; d++) SIM.step(S);
  const L = S.agents.filter(a => a.group && S._g.get(a.group).home && S._g.get(a.group).leader === a.id).sort((x, y) => x.id - y.id)[0];
  if (!L) continue;
  SIM.setHero(S, L.id);
  let n = 0, homeAt = null;
  const q = (kind, args) => assert.ok(SIM.queueDayIntent(S, { id: 'c' + ++n, day: S.tick, revision: 1, kind, args }), kind);
  q('decide', { on: true });
  const seen = new Set();
  while (S.tick < YEARS * 360 && !S.hero.dead) {
    const a = S._a.get(S.hero.id), g = a && a.group && S._g.get(a.group);
    if (!a) break;
    for (const x of SIM.heroAsks(S).asks) { if (seen.has(x.id)) continue; seen.add(x.id); q('answer', x.k === 'season' ? { ask: x.id, opt: x.def, keep: true } : { ask: x.id, opt: x.def }); }
    if (S.tick % 30 === 10 && g && g.home && g.leader === a.id) {
      const at = `${seed} д${S.tick}`, h0 = hash(SIM, S);
      const A = SIM.heroAim(S, 'chief'); SIM.heroWork(S); SIM.chiefCan(S, a, g); SIM.chiefNeeds(S, a, g);
      assert.equal(hash(SIM, S), h0, `${at}: reading «Дело вождя» or the works changed the world`);
      assert.ok(SIM.heroAim(S).open.some(o => o.key === 'chief'), `${at}: a chief without «Дело вождя»`);
      // 1. whole, and the engine's numbers
      const all = [A.title, A.goal, A.block, A.note, ...A.acts.map(x => x.label)].join(' ');
      assert.equal(A.key, 'chief'); assert.equal(A.title, 'Дело вождя');
      assert.ok(!BAD.test(all), `${at}: «${all}»`);
      assert.ok(A.block.startsWith('Сейчас: '), `${at}: «${A.block}»`);
      assert.ok(A.acts.length <= 3 && (A.acts.length || A.note), `${at}: ${A.acts.length} deeds, note «${A.note}»`);
      const un = A.block.match(/правите, недовольных (\d+) из (\d+)/);
      if (un) assert.deepEqual([+un[1], +un[2]], [unhappy(S, g), g.members.length - 1], `${at}: «${un[0]}»`);
      const gr = A.block.match(/в общем амбаре ([\d,]+) мер/);
      if (gr) assert.equal(gr[1], fmt(g.treasury), `${at}: «${gr[0]}» vs ${g.treasury}`);
      for (const x of A.acts) { const w = x.label.match(/брёвен (\d+) из (\d+)/); if (w) assert.equal(+w[1], Math.floor(g.wood), `${at}: «${x.label}» vs wood ${g.wood}`); }
      tot.cards++; if (!A.acts.length) tot.none++;
      if (tot.lines.length < 10 && !tot.seen.has(A.block.slice(0, 18))) { tot.seen.add(A.block.slice(0, 18)); tot.lines.push(`${at}: ${A.block} → ${A.acts.map(x => x.label).join(' | ') || A.note}`); }
      // 2. every deed takes and does what it says
      for (const x of A.acts) {
        const o = orderOf(x, a); if (!o) continue;
        const r = tryOrder(S, o); tot.acts++;
        assert.ok(r.ok, `${at}: «${x.label}» was refused: ${r.why}`);
        const T = r.C.hero.task;
        if (x.cmd === 'chief') {
          if (BUILDS.includes(x.arg)) assert.ok(T.k === 'build' && T.bk === x.arg && r.C.hero.build.k === x.arg, `${at}: «${x.label}» → ${T.k}/${T.bk}`);
          else assert.equal(T.k, x.arg, `${at}: «${x.label}» → ${T.k}`);
        }
        if (x.cmd === 'home') {
          assert.ok(r.C.hero.home && r.C.hero.home.g === g.id, `${at}: «${x.label}» → no order`);
          const k = SIM.heroRoof(r.C) && SIM.heroRoof(r.C).build; assert.ok(k && (k.stage === 'ordered' || k.stage === 'frame' || k.stage === 'ready'), `${at}: «${x.label}» → roof ${JSON.stringify(k)}`);
          const sk = x.label.match(/очередь была за (\S+)/); if (sk) assert.ok(r.C.hero.home.skip != null, `${at}: «${x.label}» names a family, the order skipped none`);
          if (r.C.hero.home.skip != null) { const m = r.C._a.get(r.C.hero.home.skip); assert.ok((m.trust[a.id] || 0) < (S._a.get(m.id).trust[a.id] || 0), `${at}: the skipped family does not mind`); }
        }
        if (x.k === 'share') assert.equal(r.C.hero.share, x.lvl, `${at}: «${x.label}» → share ${r.C.hero.share}`);
        if (x.cmd === 'give') {
          const v = +x.label.match(/([\d,]+) мер/)[1].replace(',', '.');
          assert.equal(r.v, v, `${at}: «${x.label}» gave ${r.v}`);
          assert.ok(Math.abs((r.w0 - r.C._a.get(a.id).wealth) - v) < 0.6, `${at}: «${x.label}»: the hero's store ${r.w0} → ${r.C._a.get(a.id).wealth}`);
        }
      }
      // 4. the player follows the card once a month: its first deed
      const x = A.acts.find(y => y.cmd === 'chief' || y.cmd === 'give' || y.cmd === 'feast' || y.k === 'share');
      if (x) {
        const o = orderOf(x, a); q(o.kind, o.args); tot.orders++; if (x.k === 'share') tot.share++;
        if (x.cmd === 'chief' && BUILDS.includes(x.arg)) tot.builds[x.arg] = (tot.builds[x.arg] || 0) + 1;
        if (x.cmd === 'chief' && x.arg === 'raid') tot.raids++;
        if (x.cmd === 'chief' && x.arg === 'peace') tot.peace++;
        if (x.cmd === 'give') tot.giveN++;
      }
      // изба вождю: the player takes it when offered, and the house comes (or the order ends with his place)
      const hm = A.acts.find(y => y.cmd === 'home');
      if (hm && hm !== x) { q('home', { by: a.id }); }
      if (hm) { tot.home++; homeAt = S.tick; }
    }
    SIM.step(S);
    if (homeAt != null && S.hero.home == null) {
      const a2 = S._a.get(S.hero.id), g2 = a2 && a2.group && S._g.get(a2.group), r2 = a2 && SIM.heroRoof(S);
      if (r2 && r2.live === 'own') { tot.homeGot++; tot.homeDays.push(S.tick - homeAt); }
      else tot.homeLost.push(`${seed} д${S.tick}: ${!g2 ? 'без деревни' : g2.leader !== a2.id ? 'уже не глава' : 'без избы'}`);
      homeAt = null;
    }
    if (homeAt != null && S.tick - homeAt > 720) { { const g3 = S._g.get(S._a.get(S.hero.id).group); tot.homeLong.push(`${seed} д${homeAt}: ${JSON.stringify(SIM.heroRoof(S).build)} houses ${g3.houses.length} live ${g3.houses.filter(h => !h.ruined).length} want ${g3.wantH} site ${g3.site && g3.site.kind} next ${JSON.stringify(g3.yardNext)}`); }; homeAt = null; }
  }
  for (const O of S.hero.orders || []) if (O.k === 'build') { if (O.begun) tot.begun++; if (O.st === 'done') tot.done++; }
  tot.given += (S.events || []).filter(e => e.type === 'aid' && / в общий амбар /.test(e.text)).length;
  // 5. the world without a hero is the previous build's
  if (OLD) {
    const A = SIM.newWorld(seed, {}), B = OLD.newWorld(seed, {});
    for (let d = 0; d < 360 * 3; d++) { SIM.step(A); OLD.step(B); }
    assert.equal(hash(SIM, A), hash(OLD, B), `${seed}: the world without a hero differs from the old build`);
  }
}
for (const l of tot.lines) console.log(`  ${l}`);
const bs = Object.entries(tot.builds).map(([k, v]) => `${k} ${v}`).join(', ');
const md = tot.homeDays.sort((p, q) => p - q)[tot.homeDays.length >> 1];
console.log(`chief: изба вождю — велено ${tot.home}, изба есть ${tot.homeGot}${tot.homeDays.length ? ` (за ${md} дн. в середине)` : ''}, ушла с властью ${tot.homeLost.length}${tot.homeLost.length ? ` [${tot.homeLost.join('; ')}]` : ''}, ждёт дольше двух лет ${tot.homeLong.length}${tot.homeLong.length ? ` [${tot.homeLong.join('; ')}]` : ''}`);
assert.equal(tot.homeLong.length, 0, 'a chief\'s ordered house waits more than two years');
console.log(`chief: карточек ${tot.cards} (без дел ${tot.none}); дел проверено ${tot.acts}; игрок последовал ${tot.orders} раз: стройки (${bs}), набег ${tot.raids}, мир ${tot.peace}, раздачи ${tot.giveN}, убавить долю ${tot.share}; в журнале начато строек ${tot.begun}, закончено ${tot.done}; раздач в летописи ${tot.given}${OLD ? '; мир без героя побайтно как в старой сборке' : ''}`);
assert.ok(tot.cards >= 20 && tot.acts >= 20, 'too few cards to check');
assert.ok(tot.begun >= 2 && tot.done >= 1, 'the buildings the card ordered were never begun or finished');
console.log('chief: ok');
