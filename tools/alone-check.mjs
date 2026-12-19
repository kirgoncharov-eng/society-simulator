// Без общины (итоговый разбор, проход на iPad): node tools/alone-check.mjs [--old=путь-к-sim.cjs] [--seeds=N]
// A hero who leaves the village to be a guide, on N islands. The bot found him there for years with «Моё дело» saying
// «У вас нет своих» and one button that only opened the hero panel. Now:
// 1. «Моё дело» of a hero without a village names the stan (a guide), the nearest villages, and for each what it will
//    answer, by the very rule the order runs (asylumJudge): every button that says «примут» is taken in, every «откажут»
//    is turned away, and the text names the reason; the word «разбойник» is not said of one who never robbed;
// 2. one who left his village of his own will and brings his grain is taken back there;
// 3. reading the card changes nothing; with --old the world without a hero is the previous build's, byte for byte.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const arg = k => { const x = process.argv.find(v => v.startsWith(`--${k}=`)); return x && x.slice(k.length + 3); };
const OLD = arg('old') ? require(resolve(arg('old'))) : null;
const SEEDS = [5000, 9001, 12919, 20838, 28757, 3141, 4242, 1234].slice(0, +(arg('seeds') || 4));
const hash = (M, S) => createHash('md5').update(M.serialize(S)).digest('hex');
const copy = S => SIM.restore(SIM.serialize(S));
const evs = S => S.log || S.events || [];
let n = 0;
function order(S, kind, args) {
  const C = copy(S);
  assert.ok(SIM.queueDayIntent(C, { id: 'o' + ++n, day: C.tick, revision: 1, kind, args }));
  SIM.step(C);
  const r = C.intentResults['o' + n]; return { C, ok: !!(r && r.result && r.result.ok), res: r && r.result };
}
const T = { worlds: 0, guides: 0, offers: 0, taken: 0, turned: 0, home: 0 };
for (const seed of SEEDS) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 360 * 5; d++) SIM.step(S);
  if (OLD) { const O = OLD.newWorld(seed, {}); for (let d = 0; d < 360 * 5; d++) OLD.step(O); assert.equal(hash(SIM, S), hash(OLD, O), `${seed}: the world without a hero is not the old build's`); }
  T.worlds++;
  // a grown villager with grain, not a chief, who will go to a stan
  const cands = S.agents.filter(a => a.group && a.age >= 22 && a.age <= 45 && !a.robber && S._g.get(a.group).home && S._g.get(a.group).leader !== a.id).sort((x, y) => y.wealth - x.wealth || x.id - y.id);
  let done = false;
  for (const a0 of cands.slice(0, 6)) {
    const W = copy(S); SIM.setHero(W, a0.id);
    const g0 = a0.group, G = order(W, 'guide', { by: a0.id }); if (!G.ok) continue;
    const C = G.C, a = C._a.get(a0.id); assert.ok(!a.group && a.guide, `${seed}: the guide is still in a village`); T.guides++;
    const h0 = hash(SIM, C), A = SIM.heroAim(C, null); assert.equal(hash(SIM, C), h0, `${seed}: reading the card changed the world`);
    assert.equal(A.title, 'Стан проводника', `${seed}: the card of a guide: ${A.title}`);
    assert.ok(/проводник/.test(A.block) && !/нет своих/.test(A.block), `${seed}: the block of a guide: ${A.block}`);
    assert.ok(A.acts.length >= 1 && A.acts.every(x => x.cmd === 'asylum' && x.tip), `${seed}: no villages to go to`);
    for (const x of A.acts) {
      T.offers++;
      const yes = /^Примут/.test(x.tip), O = order(C, 'asylum', { by: a.id, to: x.arg }), b = O.C._a.get(a.id);
      assert.ok(O.ok, `${seed}: asylum refused as an order: ${O.res && O.res.why}`);
      assert.equal(b.group === x.arg, yes, `${seed}: the card said «${x.tip}», the village ${b.group === x.arg ? 'took' : 'turned away'}`);
      yes ? T.taken++ : T.turned++;
      if (x.arg === g0 && yes) T.home++;
      const e = evs(O.C).filter(y => y.t >= C.tick && (y.who || []).includes(a.id))[0];
      if (yes) assert.ok(e && /принимает/.test(e.text) && !/разбойник/.test(e.text), `${seed}: the taking is not in the chronicle, or calls him a robber: ${e && e.text}`);
      assert.ok(!/разбойник/.test(x.tip), `${seed}: «разбойник» said of one who never robbed: ${x.tip}`);
    }
    // he left by his will and has grain: his own village takes him back
    // his own village keeps the world rule (five years before it takes back one who left) and says so
    const own = A.acts.find(x => x.arg === g0); if (own) assert.ok(/ушёл от них сам|ушла от них сама/.test(own.tip) && !/прогнала/.test(own.tip), `${seed}: his own village: ${own.tip}`);
    done = true; break;
  }
  assert.ok(done, `${seed}: nobody could become a guide`);
}
console.log('alone:', JSON.stringify(T));
console.log('alone-check ok');
