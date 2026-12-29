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
import { mapOrder } from './by-map.mjs';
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
const orderOf = (x, a, S) => x.cmd === 'place' ? { kind: 'raise', args: mapOrder(SIM, S, x.arg) } : x.k === 'share' ? { kind: 'share', args: { by: a.id, lvl: x.lvl } } : x.k !== 'cmd' ? null : { kind: x.cmd, args: { by: a.id, ...(x.cmd === 'chief' ? { k: x.arg } : x.cmd === 'give' ? { v: x.arg } : x.arg != null ? { to: x.arg } : {}) } };
function tryOrder(S, o, id = 'chieftry') {
  const C = SIM.restore(SIM.serialize(S));
  if (!SIM.queueDayIntent(C, { id, day: C.tick, revision: 1, ...o })) return { ok: false, why: 'не принято в очередь' };
  const a0 = C._a.get(o.args.by), w0 = a0.wealth, g0 = C._g.get(a0.group), t0 = g0.treasury;
  SIM.step(C);
  const r = C.intentResults && C.intentResults[id];
  return { ok: !!r && r.status === 'submitted', why: r && r.result && r.result.why, v: r && r.result && r.result.v, r: r && r.result || {}, C, w0, t0 };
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
      const gr = A.block.match(/в общем (?:амбаре|запасе) ([\d,]+) мер/);
      if (gr) assert.equal(gr[1], fmt(g.treasury), `${at}: «${gr[0]}» vs ${g.treasury}`);
      for (const x of A.acts) { const w = x.label.match(/брёвен (\d+) из (\d+)/); if (w) assert.equal(+w[1], Math.floor(g.wood), `${at}: «${x.label}» vs wood ${g.wood}`); }
      tot.cards++; if (!A.acts.length) tot.none++;
      if (tot.lines.length < 10 && !tot.seen.has(A.block.slice(0, 18))) { tot.seen.add(A.block.slice(0, 18)); tot.lines.push(`${at}: ${A.block} → ${A.acts.map(x => x.label).join(' | ') || A.note}`); }
      // 2. every deed takes and does what it says
      for (const x of A.acts) {
        const o = orderOf(x, a, S); if (!o) continue;
        if (x.cmd === 'place') { tot.place = (tot.place || 0) + 1; if (!o.args) { tot.nospot = (tot.nospot || 0) + 1; continue; } } // no spot found by itself: the page shows the ghost in red, he looks himself
        const r = tryOrder(S, o); tot.acts++;
        assert.ok(r.ok, `${at}: «${x.label}» was refused: ${r.why}`);
        const T = r.C.hero.task;
        if (x.cmd === 'chief') {
          assert.ok(!BUILDS.includes(x.arg), `${at}: «${x.label}»: a building is ordered on the map, not by a word`);
          assert.equal(T.k, x.arg, `${at}: «${x.label}» → ${T.k}`);
        }
        // the village's building waits on the very spot, and his work of the season stays what it was
        if (x.cmd === 'place' && r.r.tone !== 0) { const B = r.C.hero.build; assert.ok(B && B.k === x.arg, `${at}: «${x.label}» → ${JSON.stringify(B)}`); if (B.at) assert.ok(Math.hypot(B.at.x - o.args.x, B.at.y - o.args.y) < 25, `${at}: «${x.label}» → не там`); assert.equal(T && T.k, S.hero.task && S.hero.task.k, `${at}: a building took his season`); }
        if (x.cmd === 'home') {
          assert.ok(r.C.hero.home && r.C.hero.home.g === g.id, `${at}: «${x.label}» → no order`);
          const k = SIM.heroRoof(r.C) && SIM.heroRoof(r.C).build; assert.ok(k && (k.stage === 'ordered' || k.stage === 'frame' || k.stage === 'ready'), `${at}: «${x.label}» → roof ${JSON.stringify(k)}`);
          const sk = x.label.match(/очередь была за (\S+)/); if (sk) assert.ok(r.C.hero.home.skip != null, `${at}: «${x.label}» names a family, the order skipped none`);
          if (r.C.hero.home.skip != null) { const m = r.C._a.get(r.C.hero.home.skip); assert.ok((m.trust[a.id] || 0) < (S._a.get(m.id).trust[a.id] || 0), `${at}: the skipped family does not mind`); }
        }
        if (x.k === 'share') assert.equal(r.C.hero.share, x.lvl, `${at}: «${x.label}» → share ${r.C.hero.share}`);
        if (x.cmd === 'haul') assert.ok(r.C.hero.haul && r.C.hero.haul.g === g.id, `${at}: «${x.label}» → no order`);
        if (x.cmd === 'give') {
          const v = +x.label.match(/([\d,]+) мер/)[1].replace(',', '.');
          assert.equal(r.v, v, `${at}: «${x.label}» gave ${r.v}`);
          assert.ok(Math.abs((r.w0 - r.C._a.get(a.id).wealth) - v) < 0.6, `${at}: «${x.label}»: the hero's store ${r.w0} → ${r.C._a.get(a.id).wealth}`);
        }
      }
      // 4. the player follows the card once a month: its first deed
      const x = A.acts.find(y => y.cmd === 'place' && mapOrder(SIM, S, y.arg) || y.cmd === 'chief' || y.cmd === 'give' || y.cmd === 'feast' || y.k === 'share');
      if (x) {
        const o = orderOf(x, a, S); q(o.kind, o.args); tot.orders++; if (x.k === 'share') tot.share++;
        if (x.cmd === 'place') tot.builds[x.arg] = (tot.builds[x.arg] || 0) + 1;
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
// 6. сваты вождя: a chief whom no free one of his years lives near sends matchmakers; the bride comes to his village
//    (the islands where the check of разбор 3 found a chief single for years); reading the card changes nothing
const sv = { n: 0, wed: 0 };
for (const seed of [52514, 84190]) {
  const S = SIM.newWorld(seed, {});
  for (let d = 0; d < 30; d++) SIM.step(S);
  const L = S.agents.filter(a => a.group && S._g.get(a.group).home && S._g.get(a.group).leader === a.id && !a.spouse && a.age >= 18).sort((x, y) => x.id - y.id)[0];
  SIM.setHero(S, L.id); SIM.queueDayIntent(S, { id: 'sv0', day: S.tick, revision: 1, kind: 'decide', args: { on: true } });
  for (let t = 0; t < 360 * 3 && !L.spouse; t++) {
    if (S.tick % 30 === 10) {
      const h0 = hash(SIM, S), A = SIM.heroAim(S, 'spouse'), g = S._g.get(L.group);
      assert.equal(hash(SIM, S), h0, `${seed} д${S.tick}: reading «Жена» changed the world`);
      const x = A.acts.find(y => y.cmd === 'svaty');
      if (x) {
        assert.ok(!BAD.test(A.block + x.label) && /сватов|Сватам/.test(A.block), `${seed}: «${A.block}» → «${x.label}»`);
        const b0 = S._a.get(x.arg), w0 = L.wealth, gift = /дары — 2 меры/.test(x.label);
        const r = tryOrder(S, { kind: 'svaty', args: { by: L.id, to: x.arg } }); sv.n++;
        assert.ok(r.ok, `${seed}: «${x.label}» was refused: ${r.why}`);
        const a2 = r.C._a.get(L.id), b2 = r.C._a.get(x.arg);
        assert.equal(a2.spouse, x.arg, `${seed}: «${x.label}» → no wedding`);
        assert.equal(b2.group, g.id, `${seed}: the bride stays in «${S._g.get(b0.group).name}»`);
        if (gift) assert.ok(w0 - a2.wealth >= 1.9, `${seed}: the gifts did not leave the hero's store (${w0} → ${a2.wealth})`);
        sv.wed++; if (tot.lines.length < 12) tot.lines.push(`${seed} д${S.tick}: ${A.block} → ${x.label}`);
        break;
      }
    }
    SIM.step(S);
  }
}
assert.ok(sv.n >= 2 && sv.wed === sv.n, `сваты: ${sv.n} offered, ${sv.wed} wed`);
// 6б. сваты жителя (разбор 5): a single villager with no free one near had «move to another village» as his only deed
//     for years (up to 8 years in the measure), leaving his house; now he sends matchmakers too and the bride comes to
//     him. Without a chief's honour: the matchmakers close the distance, the gifts weigh. A planted case: the free women
//     of his village are taken out of reach (made vowed) so the card has none near.
const svv = { n: 0, wed: 0 };
for (const seed of [20838, 28757, 44595]) {
  const S = SIM.newWorld(seed, {});
  for (let d = 0; d < 30; d++) SIM.step(S);
  const V = S.agents.filter(a => a.sex === 'm' && !a.spouse && a.age >= 18 && a.age < 30 && a.group && S._g.get(a.group).home && S._g.get(a.group).leader !== a.id).sort((x, y) => x.id - y.id)[0];
  if (!V) continue;
  const g = S._g.get(V.group); V.wealth = Math.max(V.wealth, 3);
  for (const id of g.members) { const m = S._a.get(id); if (m && m.sex === 'f' && !m.spouse) m.vow = true; }
  SIM.setHero(S, V.id); SIM.queueDayIntent(S, { id: 'vs0', day: S.tick, revision: 1, kind: 'decide', args: { on: true } }); SIM.step(S);
  const h0 = hash(SIM, S), A = SIM.heroAim(S, 'spouse'), x = A.acts.find(y => y.cmd === 'svaty');
  assert.equal(hash(SIM, S), h0, `${seed}: reading «Жена» changed the world`);
  if (!x) { assert.ok(/Свободных/.test(A.block), `${seed}: «${A.block}»`); continue; }
  assert.ok(!BAD.test(A.block + x.label) && /Можно и не уходить: послать сватов|Сватам/.test(A.block) && !/вождя|главой/.test(A.block + x.label), `${seed}: «${A.block}» → «${x.label}»`);
  assert.equal(A.acts[0], x, `${seed}: the matchmakers are not the first deed: ${A.acts.map(y => y.label).join(' | ')}`);
  const r = tryOrder(S, { kind: 'svaty', args: { by: V.id, to: x.arg } }, 'svvtry'); svv.n++;
  assert.ok(r.ok, `${seed}: «${x.label}» was refused: ${r.why}`);
  assert.equal(r.C._a.get(V.id).spouse, x.arg, `${seed}: «${x.label}» → no wedding`);
  // who moves is what the label says (52-people wedMover: to a bride with a house of her own, he goes)
  const goes = /вы переедете/.test(x.label), home = goes ? S._a.get(x.arg).group : g.id;
  assert.equal(r.C._a.get(x.arg).group, home, `${seed}: «${x.label}», and the bride lives in «${r.C._g.get(r.C._a.get(x.arg).group).name}»`);
  assert.equal(r.C._a.get(V.id).group, home, `${seed}: «${x.label}», and the villager lives in «${r.C._g.get(r.C._a.get(V.id).group).name}»`);
  svv.wed++; tot.lines.push(`${seed} житель: ${A.block} → ${x.label}`);
}
assert.ok(svv.n >= 1 && svv.wed === svv.n, `сваты жителя: ${svv.n} offered, ${svv.wed} wed`);
// 7. враги вождя: a man of his village swears blood against him — the card names him and whether he can strike;
//    blood money by the custom of wergild is taken and ends the feud; under blood for blood the card says he won't take it
{
  const S = SIM.newWorld(5000, {});
  for (let d = 0; d < 60; d++) SIM.step(S);
  const L = S.agents.filter(a => a.group && S._g.get(a.group).home && S._g.get(a.group).leader === a.id).sort((x, y) => x.id - y.id)[0];
  SIM.setHero(S, L.id); SIM.queueDayIntent(S, { id: 'f0', day: S.tick, revision: 1, kind: 'decide', args: { on: true } }); SIM.step(S);
  const g = S._g.get(L.group), o = g.members.map(id => S._a.get(id)).find(m => m !== L && m.age > 18 && m.sex === 'm' && !m.feud);
  o.ambition = 0.7;
  o.feud = { g: g.id, gname: g.name, L: L.id, Lname: L.name, t: S.tick, v: 'Ана', rel: 'жену', personal: L.id };
  L.wealth = Math.max(L.wealth, 10);
  for (const [cu, take] of [['wergild', true], ['revenge', false]]) {
    const C = SIM.restore(SIM.serialize(S)), gc = C._g.get(g.id); (gc.customs = gc.customs || {}).blood = cu;
    const A = SIM.heroAim(C, 'chief'), x = A.acts.find(y => y.cmd === 'vira');
    assert.ok(A.block.includes(`Кровник: ${o.name} мстит вам за жену Ану — живёт в вашей деревне и может убить вас.`), `${cu}: «${A.block}»`);
    assert.ok(A.who.includes(o.id), `${cu}: the avenger is not among the card's people`);
    if (!take) { assert.ok(!x && /Виру он не возьмёт: в «[^»]+» обычай: кровь за кровь/.test(A.block), `${cu}: «${A.block}» → ${x && x.label}`); continue; }
    assert.ok(x && x.label === `Предложить виру ${SIM.nameCase(o, 'dative')}: 4 меры из вашего запаса — он согласится`, `${cu}: «${x && x.label}»`);
    const w0 = C._a.get(L.id).wealth, r = tryOrder(C, { kind: 'vira', args: { by: L.id, to: o.id } }, 'viratry');
    assert.ok(r.ok, `${cu}: «${x.label}» was refused: ${r.why}`);
    const o2 = r.C._a.get(o.id);
    assert.ok(o2.feud.done && o2.feud.settled, `${cu}: the feud goes on after blood money`);
    assert.ok(Math.abs(w0 - r.C._a.get(L.id).wealth - 4) < 0.6, `${cu}: the hero paid ${w0 - r.C._a.get(L.id).wealth}`);
    assert.ok(!/Кровник/.test(SIM.heroAim(r.C, 'chief').block), `${cu}: the card still names the avenger after blood money`);
    tot.lines.push(`враг: ${A.block.match(/Кровник[^]*$/)[0]} → ${x.label}`);
  }
}
// 8. брёвна для велённого (разбор 4): a chief ordered a building, the common timber is gone and every hand is in the
//    field — the card says so, and «Велеть возить брёвна» puts two on the timber at once (in the browser a chief's granary
//    and his own house waited years «ждёт брёвен: 0 из 8, возить некому»)
const hl = { n: 0, hands: 0 };
for (const seed of [5000, 12919, 20838, 28757]) {
  if (hl.n) break;
  const S = SIM.newWorld(seed, {});
  for (let d = 0; d < 30; d++) SIM.step(S);
  const L = S.agents.filter(a => a.group && S._g.get(a.group).home && S._g.get(a.group).leader === a.id).sort((x, y) => x.id - y.id)[0];
  SIM.setHero(S, L.id); SIM.queueDayIntent(S, { id: 'h0', day: S.tick, revision: 1, kind: 'decide', args: { on: true } });
  for (let d = 0; d < 400 && !hl.n; d++) {
    SIM.step(S);
    const a = S._a.get(S.hero.id), g = a && S._g.get(a.group);
    if (!g || g.leader !== a.id || S.tick % 30 !== 20 || g.woodCell == null || SIM.seasonOf(S.tick, S.climate) === 0 || (S.tick % 360 >= 290 && S.tick % 360 <= 335)) continue;
    const b = mapOrder(SIM, S, ['granary', 'tower', 'workshop', 'bath', 'thing', 'market']); if (!b) continue;
    const wood = g.wood; g.wood = 0; const r = tryOrder(S, { kind: 'raise', args: b }); g.wood = wood; if (!r.ok || !r.C.hero.build || r.C.hero.build.begun) continue;
    const C = r.C, gc = C._g.get(g.id), idle = () => { gc.wood = 0; for (const id of gc.members) { const m = C._a.get(id); if (m && m.id !== gc.leader && m.job === 'wood') m.job = 'farm'; } };
    idle(); SIM.step(C); idle(); // the journal says why a day later
    const A = SIM.heroAim(C, 'chief'), x = A.acts.find(y => y.cmd === 'haul');
    assert.ok(/ждёт брёвен: 0 из \d+, возить (некому: [^;.]+|неоткуда)/.test(A.block), `${seed}: the card does not say why nobody hauls: «${A.block}»`);
    assert.ok(x, `${seed}: no «Велеть возить брёвна» on «${A.block}» → ${A.acts.map(y => y.label).join(' | ')}`);
    const r2 = tryOrder(C, { kind: 'haul', args: { by: a.id } }, 'haultry'); hl.n++; // a second order on the copy: its own id, or the queue takes it for the first
    assert.ok(r2.ok, `${seed}: «${x.label}» was refused: ${r2.why}`);
    hl.hands = r2.C._g.get(g.id).members.filter(id => { const m = r2.C._a.get(id); return m && m.job === 'wood' && !m.firewood; }).length;
    assert.ok(hl.hands >= 2, `${seed}: «${x.label}», and the next day ${hl.hands} haul timber`);
    tot.lines.push(`${seed} д${C.tick}: ${A.block.match(/велено ставить[^;]*|[^;:]*ждёт брёвен[^;]*/)[0]} → ${x.label}; назавтра возят ${hl.hands}`);
  }
}
assert.ok(hl.n === 1, 'no island gave a chief\'s order to try the timber on');
// 9. жрец фанатичной веры (разбор 4): pass 11 lost the rule to the priest with nothing on the card. A planted priest of a
// fanatic faith, as heavy as the world needs to depose (57-faith priestMonth), is named on «Дело вождя», with why
// sooner when the chief forgot the gods; the same priest of a warm faith is not; reading changes nothing.
{
  const S = SIM.newWorld(5000, {});
  for (let d = 0; d < 60; d++) SIM.step(S);
  const L = S.agents.filter(a => a.group && S._g.get(a.group).home && S._g.get(a.group).leader === a.id && S._g.get(a.group).faith).sort((x, y) => x.id - y.id)[0];
  SIM.setHero(S, L.id); SIM.queueDayIntent(S, { id: 'p0', day: S.tick, revision: 1, kind: 'decide', args: { on: true } }); SIM.step(S);
  const g = S._g.get(L.group), P = g.members.map(id => S._a.get(id)).find(m => m && m.id !== L.id && m.age >= 20);
  P.job = 'pray'; P.status = L.status; L.piety = 0.2; L.faith = g.faith; S.faiths[g.faith].zeal = 'fanatic';
  const h0 = hash(SIM, S), A = SIM.heroAim(S, 'chief');
  assert.ok(new RegExp(`Жрец ${P.name}: .*фанатичная.*низложить вас, и тем скорее, что, по .* слову, вы забыли богов`).test(A.block), `the fanatic priest is not on the card: «${A.block}»`);
  assert.ok(A.who.includes(P.id), 'the priest is not among the people of the card');
  assert.equal(hash(SIM, S), h0, 'reading the card about the priest changed the world');
  S.faiths[g.faith].zeal = 'warm'; assert.ok(!/Жрец/.test(SIM.heroAim(S, 'chief').block), 'a warm faith\'s priest is named as a threat');
  console.log(`  жрец: ${A.block.match(/Жрец [^.]*\./)[0]}`);
}
for (const l of tot.lines) console.log(`  ${l}`);
console.log(`chief: сваты — предложены ${sv.n}, свадеб ${sv.wed}; сваты жителя — ${svv.wed} из ${svv.n}; кровник на карточке и вира проверены; «возить брёвна» — возят ${hl.hands}`);
const bs = Object.entries(tot.builds).map(([k, v]) => `${k} ${v}`).join(', ');
const md = tot.homeDays.sort((p, q) => p - q)[tot.homeDays.length >> 1];
console.log(`chief: изба вождю — велено ${tot.home}, изба есть ${tot.homeGot}${tot.homeDays.length ? ` (за ${md} дн. в середине)` : ''}, ушла с властью ${tot.homeLost.length}${tot.homeLost.length ? ` [${tot.homeLost.join('; ')}]` : ''}, ждёт дольше двух лет ${tot.homeLong.length}${tot.homeLong.length ? ` [${tot.homeLong.join('; ')}]` : ''}`);
assert.equal(tot.homeLong.length, 0, 'a chief\'s ordered house waits more than two years');
console.log(`chief: карточек ${tot.cards} (без дел ${tot.none}); дел проверено ${tot.acts}; игрок последовал ${tot.orders} раз: стройки (${bs}), набег ${tot.raids}, мир ${tot.peace}, раздачи ${tot.giveN}, убавить долю ${tot.share}; в журнале начато строек ${tot.begun}, закончено ${tot.done}; раздач в летописи ${tot.given}${OLD ? '; мир без героя побайтно как в старой сборке' : ''}`);
assert.ok(tot.cards >= 20 && tot.acts >= 20, 'too few cards to check');
assert.ok(tot.begun >= 2 && tot.done >= 1, 'the buildings the card ordered were never begun or finished');
console.log('chief: ok');
