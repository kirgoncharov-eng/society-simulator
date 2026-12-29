// ЛМ acceptance check: the lore of ISLEBORN in the world (docs/LORE.md).
// 1. With --old <sim.cjs>: on three seeds the yearly snapshots match the old engine in everything but text and the
//    record of ages (S.ages). ЛМ1–ЛМ3 passed it against m75 (commit f901e64); since ЛМ4 the world changes on purpose,
//    so the option is kept for later read-only lore and compares only engines of the same model.
// 2. ЛМ1: every homeland is named by its shore of the Old Circle; the landing sheet has the story of each first boat
//    and the line of tension when two or three homelands land.
// 3. ЛМ2: the ages come in order, each with its signs, never sooner than the gap after the previous one; they survive
//    serialize/restore.
// ЛМ4–ЛМ7: see the comments at each part below.
// 4. ЛМ3: an epitaph is made of the life's own lines; no forbidden words (AGENTS.md rule 8).
// Usage: node tools/lore-check.mjs [--old path/to/old/sim.cjs] [years=40]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const args = process.argv.slice(2), oi = args.indexOf('--old');
const OLD = oi >= 0 ? require(resolve(args[oi + 1])) : null;
const rest = args.filter((x, i) => oi < 0 || (i !== oi && i !== oi + 1)), YEARS = +(rest[0] || 40);
const strip = v => Array.isArray(v) ? v.map(strip) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'ages').map(([k, x]) => [k, strip(x)])) : typeof v === 'string' ? '' : v;
const shape = s => createHash('sha256').update(JSON.stringify(strip(JSON.parse(s)))).digest('hex').slice(0, 16);
const BAD = /агент|модификатор|фракци|ресурс|экономик|эффективн|инфраструктур|энтропи|мана|эльф|избранный герой|%/i;

const SEEDS = [5000, 12919, 20838];
for (const seed of SEEDS) {
  const S = SIM.newWorld(seed, {}), O = OLD && OLD.newWorld(seed, {}), swore = new Set(); // where an oath tale was told: the village that made the place holy may be gone by the last year
  for (let y = 1; y <= YEARS; y++) {
    for (let i = 0; i < 360; i++) { SIM.step(S); if (O) OLD.step(O); }
    for (const p of S.places) if (p.sacred && p.hero === 'Прежних' && S.groups.some(g => g.oldTales && g.oldTales[p.id] && g.oldTales[p.id].v === 'oath')) swore.add(p.id);
    if (O) assert.equal(shape(SIM.serialize(S)), shape(OLD.serialize(O)), `seed ${seed}, year ${y}: the lore changed the world`);
  }
  // ЛМ1
  const L = SIM.landingView(S);
  assert.ok(L.boats.length >= 1 && L.boats.length <= 3, `seed ${seed}: first homelands`);
  for (const h of L.boats.concat(L.later)) { assert.ok(h.shore && SIM.SHORES[h.shoreKey], `seed ${seed}: homeland ${h.name} has no shore`); assert.ok(h.title && h.text, `seed ${seed}: homeland ${h.name} has no story`); }
  assert.equal(!!L.tension, L.boats.length > 1, `seed ${seed}: the line of tension`);
  const firstBio = S.agents.concat(S.legends || []).find(a => a.bio && a.bio[0] && /Родина —/.test(a.bio[0][2]));
  assert.ok(!O || firstBio || !S.agents.some(a => a.bio[0][0] === 0), `seed ${seed}: the shore is in the life chronicle`);
  // ЛМ2
  const A = SIM.ageView(S), ks = SIM.AGES.map(x => x.k);
  assert.equal(A.ages[0].k, 'huts');
  for (let i = 1; i < A.ages.length; i++) {
    assert.equal(ks.indexOf(A.ages[i].k), i, `seed ${seed}: ages out of order`);
    assert.ok(A.ages[i].year - A.ages[i - 1].year >= SIM.AGES[i].after, `seed ${seed}: age ${A.ages[i].k} too soon`);
    assert.ok(A.ages[i].signs.length >= SIM.AGES[i].need, `seed ${seed}: age ${A.ages[i].k} without its signs`);
  }
  const R = SIM.restore(SIM.serialize(S)); assert.deepEqual(SIM.ageView(R), A, `seed ${seed}: ages lost on restore`);
  // ЛМ4: traces of the Former from year 0, on land; every tale has a version; a holy trace was made so by an oath tale
  const olds = SIM.oldView(S).filter(p => p.old !== 'spring'); // КМ3's sealed spring is checked in own-check
  assert.ok(olds.length >= 2 && olds.length <= 4, `seed ${seed}: ${olds.length} traces of the Former`);
  for (const p of olds) {
    const P = S.places.find(q => q.id === p.id);
    assert.ok(P.t === 0 && P.ev, `seed ${seed}: ${p.name} not from year 0`);
    assert.ok(p.old === 'ford' ? S.ford[P.c] : !'sw'.includes(S.ter[P.c]), `seed ${seed}: ${p.name} in the water`);
    for (const t of p.tales) assert.ok(Object.values(SIM.OLD_TALE).includes(t.tale), `seed ${seed}: a tale without a version`);
    if (p.sacred && P.hero === 'Прежних') assert.ok(swore.has(p.id), `seed ${seed}: ${p.name} holy without an oath tale`);
  }
  // ЛМ5: the three shores have a state each; a later boat's reason is its shore's news; ships bring news to a village
  const C = SIM.circleView(S);
  assert.equal(C.length, 3, `seed ${seed}: three shores`);
  for (const c of C) assert.ok(c.word && c.news, `seed ${seed}: shore ${c.name} without a state`);
  const ships = S.events.filter(e => /пристаёт заморский корабль\. (Кормчий|Кормчий удивился)/.test(e.text));
  for (const e of ships) assert.ok(e.gs && e.gs.length === 1, `seed ${seed}: a news ship lands nowhere`);
  // ЛМ6: every reading of a sign in the chronicle leads to its sign
  const omenIds = new Set((S.omens || []).map(o => o.ev));
  for (const e of S.events.filter(e => /видит в беде кару|беду предрекали|вот и пришла беда/.test(e.text))) assert.ok(e.causes && e.causes.some(c => omenIds.has(c)), `seed ${seed}: «${e.text}» without its sign`);
  // ЛМ7: every saying is one of the catalogue and was taught by something (a memory, a deal, a ruin), or came from a mother
  for (const g of S.groups) for (const x of g.sayings || []) {
    assert.ok(SIM.SAYINGS[x.k], `seed ${seed}: unknown saying ${x.k}`);
    assert.ok(x.from || x.sev, `seed ${seed}: «${g.name}» says «${SIM.SAYINGS[x.k].text}» with no cause`);
  }
  // ЛМ3
  const people = S.agents.filter(a => a.age >= 30).slice(0, 20).concat((S.legends || []).slice(-10));
  let n = 0;
  for (const p of people) {
    const e = SIM.epitaph(S, p.id); if (!e) continue; n++;
    assert.ok(!BAD.test(e.text), `seed ${seed}: forbidden word in «${e.text}»`);
    for (const r of e.refs) if (r.line) assert.ok(p.bio.includes(r.line) || p.bio.some(l => l[0] === r.line[0] && l[1] === r.line[1]), `seed ${seed}: «${r.what}» is not in the life of ${p.name}`);
  }
  assert.ok(n >= 5, `seed ${seed}: too few epitaphs`);
  console.log(`seed ${seed}: ${O ? YEARS + ' years same world; ' : ''}${olds.map(p => p.name + (p.sacred ? ' (святое)' : '') + ': ' + p.tales.length).join(', ')}; ${L.boats.map(h => h.name + ' (' + h.shore + ')').join(', ')}; ${A.ages.map(x => x.name + ' с ' + x.year).join(' → ')}; «${SIM.epitaph(S, people[0].id).text}»`);
}
console.log('lore-check: ok');
