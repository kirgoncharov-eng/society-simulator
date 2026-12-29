// «Цена выбора вождя» и гибнущая деревня: node tools/price-check.mjs [--old=путь-к-sim.cjs]
// 1. The price on the chief's card is true. The island 12919 (and 20838): the chief of the first village is the hero
//    from the start, answers every question by its default; once a month every deed of «Дело вождя» that names a price
//    is ordered on a copy of the world and followed:
//    - «избу семье X отложат» / «начнут только после»: the next building the village begins is the ordered one, not
//      that family's house; «на неё останется N брёвен, а нужно M»: N is the timber left after the building, M that
//      house's timber;
//    - «в общем амбаре останется X»: the common granary less the gifts;
//    - «своё дело сезона — … — бросите»: the season's work is the order now, his own is gone.
// 1б. The chief's season council comes only with a price not weighed within the year (or his own roof in question); in
//    other seasons he rules on, and nothing he could choose then has a fresh price.
// 2. A thinning village is named, and the chief can lead it to a neighbour. The island 12919: the hero is the chief of
//    the smallest village. When the card says «деревня редеет», its numbers are the village's roll of a year ago against
//    today's; «Увести всех в «X»» on a copy moves every one of them there, the old village is gone, the hero is no chief.
//    Reading the card changes nothing.
// 3. With --old: the world without a hero is the previous build's, byte for byte.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mapOrder } from './by-map.mjs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const oldArg = process.argv.find(x => x.startsWith('--old='));
const OLD = oldArg ? require(resolve(oldArg.slice(6))) : null;
const hash = (M, S) => createHash('md5').update(M.serialize(S)).digest('hex');
const fmt = v => String(Math.round(v * 10) / 10).replace('.', ',');
const BUILDS = ['granary', 'palisade', 'tower', 'fboat', 'workshop', 'bath', 'shrine'];

function play(seed, pick, days, each) {
  const S = SIM.newWorld(seed, {});
  for (let d = 0; d < (pick === 'small' ? 400 : 30); d++) SIM.step(S);
  const vs = S.groups.filter(g => g.home && !g.dead && S._a.get(g.leader));
  const g0 = pick === 'small' ? vs.sort((p, q) => p.members.length - q.members.length || p.id - q.id)[0] : vs.sort((p, q) => p.leader - q.leader)[0];
  SIM.setHero(S, g0.leader);
  let n = 0; const q = (kind, args) => assert.ok(SIM.queueDayIntent(S, { id: 'p' + ++n, day: S.tick, revision: 1, kind, args }), kind);
  q('decide', { on: true });
  const asked = new Set();
  while (S.tick < days && !S.hero.dead) {
    const a = S._a.get(S.hero.id), g = a && a.group && S._g.get(a.group); if (!a) break;
    for (const x of SIM.heroAsks(S).asks) { if (asked.has(x.id)) continue; asked.add(x.id); q('answer', x.k === 'season' ? { ask: x.id, opt: x.def, keep: true } : { ask: x.id, opt: x.def }); }
    if (S.tick % 30 === 10 && g && g.home && g.leader === a.id && each(S, a, g) === false) break;
    SIM.step(S);
  }
  return S;
}
function order(S, kind, args) {
  const C = SIM.restore(SIM.serialize(S));
  assert.ok(SIM.queueDayIntent(C, { id: 'o', day: C.tick, revision: 1, kind, args }));
  SIM.step(C);
  const r = C.intentResults.o; return { C, ok: r && r.status === 'submitted' && r.result && r.result.ok, why: r && r.result && r.result.why };
}

// the gifts by the rule (58-chief chiefGift), from the store the card has read: a cart that comes that very night adds to both
const gifts = v => Math.round(Math.min(4, Math.max(1, v * 0.08), Math.max(0, v) * 0.3) * 10) / 10;
// 1. the price
const T = { cards: 0, priced: 0, house: 0, after: 0, peace: 0, own: 0, both: 0 }, lines = [];
for (const seed of [5000, 12919, 20838, 68352]) {
  play(seed, 'first', 6 * 360, (S, a, g) => {
    const h0 = hash(SIM, S), A = SIM.heroAim(S, 'chief'); T.cards++;
    assert.equal(hash(SIM, S), h0, `${seed} д${S.tick}: reading the card changed the world`);
    for (const x of A.acts) {
      if (x.cmd !== 'chief' && x.cmd !== 'place') continue;
      const at = `${seed} д${S.tick} «${x.label}»`, wood = Math.floor(g.wood || 0), tre = g.treasury, oldK = S.hero.task && S.hero.task.k;
      const fam = x.label.match(/избу семье (\S+) (отложат|начнут только после)/), left = x.label.match(/на неё останется (\d+) \S+, а нужно (\d+)/);
      const peace = x.label.match(/в общем (?:амбаре|запасе) останется ([\d,]+) \S+ на (\d+)/), own = /своё дело сезона — .* — бросите/.test(x.label);
      if (!fam && !peace && !own && !/брёвен вместе не хватит/.test(x.label)) continue;
      T.priced++; if (lines.length < 6) lines.push(at);
      const spot = x.cmd === 'place' && mapOrder(SIM, S, x.arg); if (x.cmd === 'place' && !spot) continue;
      const r = spot ? order(S, 'raise', spot) : order(S, 'chief', { by: a.id, k: x.arg }); assert.ok(r.ok, `${at}: refused: ${r.why}`); if (spot && !r.C.hero.build) continue; // the veche said no
      if (own) { assert.notEqual(r.C.hero.task.k, oldK, `${at}: his own work goes on`); T.own++; }
      if (peace) { assert.equal(peace[1], fmt(Math.max(0, tre - gifts(tre))), `${at}: the granary after the gifts`); T.peace++; }
      if (fam && BUILDS.includes(x.arg)) {
        // the next building begun is the ordered one, not the family's house
        const C = r.C, gc = C._g.get(g.id), was = g.site && g.site.id; // ordered on the map it may begin the very same day
        let site = gc.site && gc.site.id !== was ? gc.site : null;
        for (let d = 0; d < 200 && !site; d++) { SIM.step(C); if (gc.site && gc.site.id !== was) site = gc.site; }
        if (!site) continue; // not begun in time (winter, harvest): nothing to compare
        assert.notEqual(site.kind, 'house', `${at}: the family's house was begun first`);
        T.house++; if (fam[2] === 'начнут только после') T.after++;
      }
      const both = x.label.match(/на (?:него|неё|них) и на (?:избу семье \S+|вашу избу) брёвен вместе не хватит: нужно (\d+) и (\d+), в общине (\d+)/);
      if (both) {
        T.both++; assert.equal(+both[1], SIM.buildNeed(g, x.arg), `${at}: the building's timber`); assert.equal(+both[3], wood, `${at}: the store`);
        assert.ok(wood - +both[1] < +both[2], `${at}: there is timber for both`);
      }
      if (left) {
        // the numbers: the timber the building takes out of today's store, and the family's house's timber
        const need = SIM.buildNeed(g, x.arg);
        assert.equal(+left[1], wood - need, `${at}: left ${left[1]}, store ${wood}, need ${need}`);
        assert.equal(+left[2], SIM.yardNextWood(g), `${at}: the house's timber`);
      }
    }
  });
}
console.log(`price: карточек ${T.cards}, дел с ценой ${T.priced}: изба семьи ждёт ${T.house} (из них «начнут только после» ${T.after}), дары ${T.peace}, своё дело ${T.own}, брёвен на двоих ${T.both}`);
for (const l of lines) console.log(`  ${l}`);
assert.ok(T.priced >= 3 && T.house >= 1, 'too few priced deeds to check');

// 1б. совет при цене: the chief's season council comes only with a price he has not weighed within the year (or his own
// roof); in every other season he rules on without it. Answers without «keep», so no habit stands in for the council.
const K = { asked: 0, quiet: 0 };
for (const seed of [5000, 12919, 20838]) {
  const S = SIM.newWorld(seed, {});
  for (let d = 0; d < 30; d++) SIM.step(S);
  const g0 = S.groups.filter(g => g.home && !g.dead && S._a.get(g.leader)).sort((p, q) => p.leader - q.leader)[0];
  SIM.setHero(S, g0.leader);
  let n = 0; const q = (kind, args) => assert.ok(SIM.queueDayIntent(S, { id: 'k' + ++n, day: S.tick, revision: 1, kind, args }), kind);
  q('decide', { on: true });
  const asked = new Set(); let prev = null, task = null;
  while (S.tick < 6 * 360 && !S.hero.dead) {
    const a = S._a.get(S.hero.id), g = a && a.group && S._g.get(a.group); if (!a) break;
    const chief = g && g.home && g.leader === a.id, H = S.hero;
    for (const x of SIM.heroAsks(S).asks) {
      if (asked.has(x.id)) continue; asked.add(x.id);
      if (x.k === 'season' && chief) {
        const at = `${seed} д${S.tick}`, fresh = (x.priced || []).filter(id => !(prev && S.tick - prev.t < 360 && prev.ids.includes(id)));
        assert.ok(fresh.length || x.opts.some(o => o[0] === 'roof') || x.stayDeal != null, `${at}: a council with nothing to weigh: ${x.opts.map(o => o[0]).join(', ')}`);
        for (const o of x.opts) if (['build', 'build2', 'raid', 'peace'].includes(o[0]) && /Цена:/.test(o[2])) {
          const id = o[0] === 'raid' ? 'raid:' + x.raid : o[0] === 'peace' ? 'peace:' + x.peace : 'b:' + x.build[o[0] === 'build2' ? 1 : 0];
          assert.ok((x.priced || []).includes(id), `${at}: «${o[1]}» says a price the council does not count`);
        }
        prev = { t: S.tick, ids: (x.priced || []).slice() }; K.asked++;
      }
      q('answer', { ask: x.id, opt: x.def });
    }
    SIM.step(S);
    const T = S.hero.task;
    if (T && T !== task && T.quiet) {
      // the day the season turned without the council: nothing he could choose has a price not weighed within the year
      // (a site's place found while reading counts in the town's stats, 33-town: the world itself must not change)
      const core = () => { const o = JSON.parse(SIM.serialize(S)); delete o.stats; return createHash('md5').update(JSON.stringify(o)).digest('hex'); };
      const a2 = S._a.get(S.hero.id), g2 = S._g.get(a2.group), at = `${seed} д${S.tick}`, h0 = core();
      const O = SIM.seasonOptions(S, a2, g2);
      assert.equal(core(), h0, `${at}: reading the council changed the world`);
      const C = S.hero.council && S.tick - S.hero.council.t < 360 ? S.hero.council.ids : [];
      const left = (O.data.priced || []).filter(id => !C.includes(id));
      // whom one could raid turns on both stores: the day's own bread may open a raid the council did not have before it in the morning
      if (left.length === 1 && left[0].startsWith('raid:') && !K.dayRaid) K.dayRaid = at; else assert.deepEqual(left, [], `${at}: a quiet season with a price to weigh`);
      assert.ok(!O.opts.some(o => o[0] === 'roof'), `${at}: a quiet season while his own roof is in question`);
      assert.equal(T.k, 'rule', `${at}: the quiet season is not the rule`); K.quiet++;
    }
    task = T;
  }
}
console.log(`council: советов ${K.asked}, тихих сезонов ${K.quiet}`);
assert.ok(K.asked >= 3 && K.quiet >= 6, 'too few councils or quiet seasons to check');

// 2. the thinning village
const F = { fade: 0, folded: 0 };
for (const seed of [115866, 76271, 12919, 20838, 5000, 28757, 36676, 44595, 52514, 60433]) { // the first island where a village thins and is led away is enough
  if (F.folded) break;
  play(seed, 'small', 4 * 360, (S, a, g) => {
    const h0 = hash(SIM, S), A = SIM.heroAim(S, 'chief');
    assert.equal(hash(SIM, S), h0, `${seed} д${S.tick}: reading the card changed the world`);
    const m = A.block.match(/деревня редеет: за год ([^—]*)— взрослых (\d+) из (\d+)/); if (!m) return;
    F.fade++;
    const at = `${seed} д${S.tick}`, snap = S.hero.vill.snaps[0], was = snap.slice(1), now = new Set(g.members);
    assert.equal(+m[2], g.members.length, `${at}: «${m[0]}» now`); assert.equal(+m[3], was.length, `${at}: «${m[0]}» a year ago`);
    assert.ok(S.tick - snap[0] >= 300 && S.tick - snap[0] <= 400, `${at}: the roll is ${S.tick - snap[0]} days old`);
    const leftN = was.filter(id => !now.has(id) && S._a.has(id)).length, goneN = was.filter(id => !S._a.has(id)).length;
    const l = m[1].match(/ушли (\d+)/), gn = m[1].match(/не стало (\d+)/);
    assert.equal(l ? +l[1] : 0, leftN, `${at}: «${m[1]}» left`); assert.equal(gn ? +gn[1] : 0, goneN, `${at}: «${m[1]}» gone`);
    console.log(`fade: ${at} «${g.name}»: ${m[0]}`);
    const x = A.acts.find(y => y.cmd === 'fold'); if (!x) return;
    console.log(`fade: дело «${x.label}»`);
    const mem = g.members.slice(), r = order(S, 'fold', { by: a.id, to: x.arg });
    assert.ok(r.ok, `${at}: «${x.label}» refused: ${r.why}`);
    const b = r.C._a.get(a.id), host = r.C._g.get(x.arg);
    assert.ok(!r.C._g.get(g.id), `${at}: the old village is still there`);
    assert.equal(b.group, host.id, `${at}: the hero is not in «${host.name}»`); assert.notEqual(host.leader, b.id, `${at}: the hero leads «${host.name}»`);
    for (const id of mem) { const o = r.C._a.get(id); if (o) assert.equal(o.group, host.id, `${at}: ${o.name} did not go`); }
    assert.ok(r.C.events.some(e => e.type === 'merge' && /уводит/.test(e.text) && e.why), `${at}: no chronicle entry`);
    F.folded++; return false;
  });
}
console.log(`fade: карточек «деревня редеет» ${F.fade}, увели деревню ${F.folded}`);
assert.ok(F.fade >= 1 && F.folded >= 1, 'no thinning village to lead away');

// 3. the world without a hero
if (OLD) for (const seed of [12919, 20838]) {
  const A = SIM.newWorld(seed, {}), B = OLD.newWorld(seed, {});
  for (let d = 0; d < 3 * 360; d++) { SIM.step(A); OLD.step(B); }
  assert.equal(hash(SIM, A), hash(OLD, B), `${seed}: the world without a hero differs`);
}
console.log('price-check: ok');
