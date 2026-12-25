// «Ответ жрецу»: node tools/priest-check.mjs [--old=путь-к-sim.cjs]
// The islands 5000, 12919 (fanatic faith), 1234 (zealous, the chief «forgot the gods») and 777 (zealous, the chief of a
// foreign faith): the world runs without a hero to the first month in which the chief of a village would have the priest
// against him; there the chief becomes the hero.
// 1. The card names the priest, the faith and the cause, offers the deeds with their price, and reading it changes nothing.
// 2. «Принести дар святилищу»: the price leaves his store for the priest's, the chronicle says so, and for a year the
//    priest neither condemns nor deposes him; the card says how long he keeps silent and offers no second gift.
// 3. «Принять веру»: the chief is of the village's faith, no longer godless; his kin of the old faith trust him less.
// 4. «Отставить жреца»: for a year nobody prays at the shrine, the village trusts him less by the price said, the faithful
//    resent it; after the year a priest stands there again.
// 5. Over 6 years a chief who brings the gift each year is not condemned nor deposed by the priest; one who does not, is
//    counted (a measure, not an assertion).
// 6. With --old: the world without a hero is the previous build's, byte for byte.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const oldArg = process.argv.find(x => x.startsWith('--old='));
const OLD = oldArg ? require(resolve(oldArg.slice(6))) : null;
const hash = (M, S) => createHash('md5').update(M.serialize(S)).digest('hex');
const copy = S => SIM.restore(SIM.serialize(S));

function find(seed) {
  const S = SIM.newWorld(seed, {});
  for (let d = 0; d < 360 * 12; d++) {
    SIM.step(S); if (S.tick % 30) continue;
    for (const g of S.groups) {
      if (!g.home || g.dead || !S._a.get(g.leader)) continue;
      const c0 = SIM.chiefPriest(S, S._a.get(g.leader), g); if (!c0 || !c0.threat) continue;
      const C = copy(S), n = { v: 0 }; SIM.setHero(C, g.leader); q(C, n, 'decide', { on: true }); SIM.step(C);
      const c = SIM.chiefPriest(C, C._a.get(g.leader), C._g.get(g.id));
      if (c && c.threat) return { C, n, gid: g.id, hid: g.leader };
    }
  }
  return null;
}
function q(S, n, kind, args) { assert.ok(SIM.queueDayIntent(S, { id: 'p' + ++n.v, day: S.tick, revision: 1, kind, args }), kind); }
function order(S, kind, args) {
  const C = copy(S);
  assert.ok(SIM.queueDayIntent(C, { id: 'o', day: C.tick, revision: 1, kind, args }));
  SIM.step(C);
  const r = C.intentResults.o; return { C, ok: !!(r && r.result && r.result.ok), why: r && r.result && r.result.why };
}
// days run with the default answers; each(S) once a day
function run(S, n, days, each) {
  const asked = new Set(), end = S.tick + days;
  while (S.tick < end && !S.hero.dead) {
    for (const x of SIM.heroAsks(S).asks) { if (asked.has(x.id)) continue; asked.add(x.id); q(S, n, 'answer', x.k === 'season' ? { ask: x.id, opt: x.def, keep: true } : { ask: x.id, opt: x.def }); }
    if (each) each(S);
    SIM.step(S);
  }
}
const evs = S => S.log || S.events || [];
const against = (S, hid, t0) => evs(S).filter(e => e.t >= t0 && /^Жрец .* (осуждает|низлагает) вождя/.test(e.text || '') && (e.who || []).includes(hid));
const R = {};
let isles = 0;
for (const seed of [5000, 12919, 1234, 777, 31, 404, 20838, 9, 77, 902, 28757, 36676]) { // four islands where a priest turns against his chief within twelve years
  if (isles >= 4) break;
  const F = find(seed); if (!F) continue; isles++;
  const { C: S, n, gid, hid } = F, a = S._a.get(hid), g = S._g.get(gid), c = SIM.chiefPriest(S, a, g);
  // 1. the card
  const h0 = hash(SIM, S), A = SIM.heroAim(S, 'chief');
  assert.equal(hash(SIM, S), h0, `${seed}: reading the card changed the world`);
  assert.match(A.block, new RegExp(`Жрец ${c.P.name}: вера «${c.f.name}» (фанатичная|ревностная)`), `${seed}: the card does not name the priest: ${A.block}`);
  if (c.f.zeal === 'zealous') assert.match(A.block, c.alien ? /чужой веры/ : c.cruel ? /хлеб у голодных/ : /забыли богов/, `${seed}: the cause is not said`);
  const gift = A.acts.find(x => x.cmd === 'shrine');
  assert.ok(gift, `${seed}: no gift on the card: ${A.acts.map(x => x.label).join(' | ')}`);
  assert.ok(gift.label.includes(`${String(c.price).replace('.', ',')} мер`), `${seed}: the gift has no price: ${gift.label}`);
  const other = A.acts.find(x => x.cmd === (c.alien ? 'convert' : 'unpriest'));
  assert.ok(other, `${seed}: no ${c.alien ? 'convert' : 'unpriest'} on the card`);
  // 2. the gift
  const w0 = a.wealth, p0 = c.P.wealth, G = order(S, 'shrine', { by: hid });
  assert.ok(G.ok, `${seed}: the gift refused: ${G.why}`);
  const a1 = G.C._a.get(hid), P1 = G.C._a.get(c.P.id), g1 = G.C._g.get(gid);
  const day = copy(S); SIM.step(day); const idle = day._a.get(hid).wealth; // the same day without the gift: he eats and earns either way
  assert.ok(Math.abs(idle - a1.wealth - c.price) < 0.35, `${seed}: the gift did not cost ${c.price}: ${w0} → ${a1.wealth}, without it ${idle}`);
  assert.ok(P1.wealth - p0 >= c.price - 0.5, `${seed}: the priest did not get the gift`);
  assert.ok(evs(G.C).some(e => e.t >= S.tick && /приносит святилищу/.test(e.text || '')), `${seed}: the gift is not in the chronicle`);
  const A1 = SIM.heroAim(G.C, 'chief');
  assert.match(A1.block, /молчит ещё \d+/, `${seed}: the card does not say he keeps silent`);
  assert.ok(!A1.acts.some(x => x.cmd === 'shrine'), `${seed}: a second gift offered within the year`);
  const t0 = G.C.tick; run(G.C, { v: 1000 }, 355);
  assert.equal(against(G.C, hid, t0).length, 0, `${seed}: the priest spoke against the chief within the year of the gift`);
  // 3. the faith
  if (c.alien) {
    const V = order(S, 'convert', { by: hid }), a2 = V.C._a.get(hid);
    assert.ok(V.ok, `${seed}: convert refused: ${V.why}`);
    assert.equal(a2.faith, g.faith); const c2 = SIM.chiefPriest(V.C, a2, V.C._g.get(gid));
    assert.ok(!c2.godless, `${seed}: still godless after the faith`);
    for (const o of c.kin) assert.ok((V.C._a.get(o.id).trust[hid] || 0) < (o.trust[hid] || 0), `${seed}: ${o.name} of the old faith did not turn`);
    assert.ok(evs(V.C).some(e => e.t >= S.tick && /принимает веру/.test(e.text || '')), `${seed}: the faith not in the chronicle`);
    R[seed] = { ...(R[seed] || {}), convert: `kin ${c.kin.length}` };
  } else {
    // 4. the priest set aside
    const L0 = g.legit, U = order(S, 'unpriest', { by: hid });
    assert.ok(U.ok, `${seed}: unpriest refused: ${U.why}`);
    const gU = U.C._g.get(gid), L1 = gU.legit;
    assert.ok(Math.abs((L0 - 0.15) - gU.legit) < 0.05 || gU.legit <= 0.1 + 0.05, `${seed}: the legit did not fall by the price: ${L0} → ${gU.legit}`);
    assert.ok(evs(U.C).some(e => e.t >= S.tick && /отставляет жреца/.test(e.text || '')), `${seed}: not in the chronicle`);
    let prayed = 0; const tU = U.C.tick;
    run(U.C, { v: 2000 }, 350, X => { const gx = X._g.get(gid); if (gx && gx.members.some(id => { const m = X._a.get(id); return m && m.job === 'pray'; }) && X.tick > tU + 31) prayed++; });
    assert.equal(prayed, 0, `${seed}: somebody prayed at the shrine within the year`);
    assert.equal(against(U.C, hid, tU).length, 0, `${seed}: the set-aside priest spoke against the chief`);
    assert.match(SIM.heroAim(U.C, 'chief').block, /нет жреца ещё \d+/, `${seed}: the card does not say the shrine stands empty`);
    run(U.C, { v: 3000 }, 60);
    const gB = U.C._g.get(gid);
    if (gB && !gB.dead && gB.shrine) assert.ok(gB.members.some(id => { const m = U.C._a.get(id); return m && m.job === 'pray'; }), `${seed}: no priest after the year`);
    R[seed] = { ...(R[seed] || {}), unpriest: `вера вождю ${L0.toFixed(2)}→${L1.toFixed(2)}` };
  }
  // 5. six years: a yearly gift against none
  const six = gifts => {
    const X = copy(S), m = { v: 5000 }; let paid = 0, spent = 0;
    run(X, m, 360 * 6, Y => {
      // checked daily: the gift goes the day his year of silence ends, not up to a month later
      if (!gifts) return; const ay = Y._a.get(hid), gy = ay && Y._g.get(ay.group), cy = ay && SIM.chiefPriest(Y, ay, gy);
      if (cy && cy.threat && !cy.poor) { q(Y, m, 'shrine', { by: hid }); paid++; spent += cy.price; }
    });
    const ax = X._a.get(hid), gx = X._g.get(gid);
    return { against: against(X, hid, S.tick).length, chief: !!(ax && gx && gx.leader === hid), paid, spent };
  };
  const no = six(false), yes = six(true);
  assert.equal(yes.against, 0, `${seed}: the priest spoke against a chief who gave every year`);
  R[seed] = { ...(R[seed] || {}), zeal: c.f.zeal, cause: c.alien ? 'чужая вера' : c.godless ? 'забыл богов' : '-', price: c.price, without: `${no.against} против, вождь к концу: ${no.chief}`, with: `${yes.paid} даров, ${yes.spent} мер, вождь к концу: ${yes.chief}` };
}
assert.ok(isles >= 4, `only ${isles} islands with a priest against his chief`);
console.table(R);
// 6. the world without a hero
if (OLD) {
  for (const seed of [5000, 777]) {
    const A = SIM.newWorld(seed, {}), B = OLD.newWorld(seed, {});
    for (let d = 0; d < 360 * 8; d++) { SIM.step(A); OLD.step(B); }
    assert.equal(hash(SIM, A), hash(OLD, B), `${seed}: the world without a hero differs from the old build`);
  }
  console.log('--old: the world without a hero is the same');
}
console.log('priest-check ok');
