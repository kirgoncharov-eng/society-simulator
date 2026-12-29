// КМ1.3 acceptance check: what the hero knows, and the register of rights.
// 1. A hero who only looks does not change the world: with and without SIM.setHero the world runs the same.
// 2. Two worlds that differ only by a hidden secret give the hero the same knowledge until the news reaches him;
//    once someone tells him, he knows it, from that day, and how.
// 3. A standing right keeps its basis in the chronicle when nothing else remembers it: after the feed overflows, the
//    yearly archive cleaning and save/load. A right that has ended does not.
// Usage: node tools/know-check.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 16);
const run = (S, days) => { for (let i = 0; i < days; i++) SIM.step(S); };
const clone = S => SIM.restore(SIM.serialize(S));
const worldOnly = S => { const o = JSON.parse(SIM.serialize(S)); delete o.hero; return JSON.stringify(o); };
// knowledge by what is known, not by event numbers (a hidden event shifts the numbering of all later ones)
const known = S => JSON.stringify(SIM.heroKnowledge(S, 1e9).map(k => [k.learned, k.how, k.t, k.type, k.text]));

const base = SIM.newWorld(28757, {}); run(base, 360 * 10);
// the scene (КМ2: picked by the rule, not by names, since people of the world now make deals of their own): the thief
// is one whose head would take his contribution to a mill; the hero lives in another village
let isan, thief;
for (const g of base.groups) if (!thief && g.home && !g.dead) for (const id of g.members) {
  const a = base._a.get(id); if (!a || a.id === g.leader || a.wealth < 12) continue;
  if (SIM.judgeDeal(base, { from: a.id, to: g.id, kind: 'mill', grain: 10, days: 30, rent: 5, years: 4, until: base.tick + 360 }).ok) { isan = g; thief = a; break; }
}
const olro = base.groups.filter(g => g.home && !g.dead && g !== isan).sort((x, y) => Math.hypot(x.home.x - isan.home.x, x.home.y - isan.home.y) - Math.hypot(y.home.x - isan.home.x, y.home.y - isan.home.y))[0]; // the nearest: he sees and hears of it
const roin = olro && base.agents.find(a => a.group === olro.id && a.id !== olro.leader && a.age >= 18);
assert.ok(roin && thief, 'the scene has changed');

// 1. the hero does not change the world
{
  const A = clone(base), B = clone(base);
  assert.equal(SIM.setHero(B, roin.id).ok, true);
  run(A, 720); run(B, 720);
  assert.equal(hash(worldOnly(A)), hash(worldOnly(B)), 'a hero who only looks changed the world');
  const K = SIM.heroKnowledge(B, 1e9), by = h => K.filter(k => k.how === h).length;
  assert.ok(by('home') && by('heard') && by('saw'), 'the hero knows his community, what he saw and news from afar');
  console.log(`2 years: the world is the same with a hero; he knows ${K.length} events (сам ${by('self')}, своя община ${by('home')}, видел ${by('saw')}, вести ${by('heard')}, рассказали ${by('told')})`);
}

// 2. a hidden secret
{
  const A = clone(base), B = clone(base), C = clone(base);
  for (const W of [A, B, C]) SIM.setHero(W, roin.id);
  // the same theft in B and C, as the world opens one (openSecret): known in B only to the thief; in C the thief
  // also tells the hero at once
  const secret = (W, know) => {
    W.evId++;
    const ev = { id: W.evId, t: W.tick, type: 'secret', text: `${thief.name} крадёт зерно из амбара «${olro.name}»`, x: thief.x, y: thief.y, hue: olro.hue, quiet: true, secret: 'theft', guilty: [thief.id], know, who: [thief.id], victimG: olro.id, amount: 2 };
    (W.evArch || (W.evArch = {}))[ev.id] = ev; (W.secrets || (W.secrets = [])).push(ev.id);
    return ev.id;
  };
  secret(B, [thief.id]); const told = secret(C, [thief.id, roin.id]);
  for (let day = 1; day <= 360; day++) {
    SIM.step(A); SIM.step(B); SIM.step(C);
    assert.equal(known(A), known(B), `day ${day}: a secret the hero was never told changed what he knows`);
  }
  assert.ok(!SIM.heroKnowledge(B, 1e9).some(k => k.type === 'secret'), 'the hero does not know the hidden theft');
  const k = SIM.heroKnowledge(C, 1e9).find(x => x.type === 'secret');
  assert.ok(k && k.how === 'told' && k.learned === base.tick + 1 && SIM.knowsEv(C, told), 'the hero told of the theft knows it from that day');
  console.log(`a year: the hidden theft leaves the hero's knowledge the same; told of it, he knows it from day ${k.learned} (${k.howWord})`);
}

// 3. the register of rights
{
  // Find a village where a resident's mill gets built. Until m96 the scene used fixed names on the observer's island
  // (Олха, «Дело Севи»); the world shuffles with every model change, so it looks for them, on islands of its own. On m96
  // the mill is built on seed 147542 in year 10; if no village builds it, try another year or island.
  const RIGHT_SCENES = process.env.RIGHT_SCENES ? JSON.parse(process.env.RIGHT_SCENES) : [[28757, 5], [147542, 10], [28757, 10]];
  let S, contributor, host, r;
  for (const [seed, y0] of RIGHT_SCENES) {
    if (S) break;
    const W = SIM.newWorld(seed, {}); run(W, 360 * y0);
    for (const g of W.groups) {
      if (S || !g.home || g.dead) continue;
      for (const id of g.members) {
        const b = W._a.get(id);
        if (S || !b || b.age < 18 || b.id === g.leader || b.wealth < 12) continue;
        const T = clone(W), a = T._a.get(id), h = T.groups.find(x => x.id === g.id);
        SIM.setHero(T, a.id);
        const p = SIM.propose(T, { from: a.id, to: h.id, kind: 'mill', grain: 10, days: 30, rent: 5, years: 4, until: T.tick + 720 });
        if (!p.ok) continue;
        for (let i = 0; i < 760 && /^(offer|open)$/.test(SIM.dealView(T, p.id).state); i++) SIM.step(T);
        if (SIM.dealView(T, p.id).state === 'paying') { S = T; contributor = a; host = h; r = p; }
      }
    }
  }
  assert.ok(S, 'no village on the island builds a mill for a resident');
  const d = SIM.dealView(S, r.id);
  assert.equal(d.state, 'paying', 'the mill is built');
  const right = SIM.rightsOf(S, contributor.id).find(x => x.what === 'rent');
  assert.ok(right && right.what === 'rent' && right.basis === d.builtEv && right.basisText, 'the right is registered with its basis in the chronicle');
  assert.ok(SIM.heroKnowledge(S, 1e9).some(k => k.how === 'deal' && k.text === right.basisText), 'the hero knows his own deal');
  // nothing but the register remembers the basis: the deal record, biographies and other events forget it
  const forget = (W, ended) => {
    const o = JSON.parse(SIM.serialize(W)), b = right.basis;
    for (const x of o.deals) for (const k of ['ev', 'builtEv', 'endEv']) if (x[k] === b) delete x[k];
    for (const a of o.agents) { a.bio = (a.bio || []).filter(e => e[3] !== b); for (const id in a.bonds || {}) if (a.bonds[id][5] === b) a.bonds[id].length = 5; }
    for (const e of [...o.events, ...Object.values(o.evArch || {})]) if (e.causes) e.causes = e.causes.filter(c => c !== b);
    o.events = o.events.filter(e => e.id !== b);
    if (ended) for (const x of o.rights) x.end = o.tick;
    return SIM.restore(JSON.stringify(o));
  };
  const keep = forget(S, false), lose = forget(S, true);
  run(keep, 720); run(lose, 720);
  const K2 = SIM.restore(SIM.serialize(keep));
  assert.ok(SIM.eventById(K2, right.basis), 'a standing right keeps its basis after the feed, two archive cleanings and save/load');
  assert.equal(SIM.rightsOf(K2, contributor.id).find(x => x.what === 'rent').basisText, right.basisText);
  assert.ok(!SIM.eventById(lose, right.basis), 'control: once the right has ended and nothing remembers its basis, the archive drops it');
  console.log(`right: ${right.word} from «${right.ofName}», since day ${right.since}, basis «${right.basisText}» — kept 2 years with nothing else remembering it`);
}
console.log('know: ok');
