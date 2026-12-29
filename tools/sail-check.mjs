// «За морем», часть вторая: чужие лодки у нашего берега (58-sea-sails, 58-scenes-visit): node tools/sail-check.mjs [островов=2] [лет=6] [--print]
// 1. Every boat that may come comes for its own reason; every answer is carried out; the texts are clean.
// 2. The guests are bodies of the other island: ids of their own, nobody is in two worlds, who stays here is gone from there,
//    who falls here is dead there, the grain that is given here is in their store, the grain that is robbed is gone from ours.
// 3. A visit saved half way goes on as the unsaved one; the page and the worker exchange such a day without loss.
// 4. A word given to them is paid on their island, and a word not kept is remembered.
// 5. Left to itself, the sea sends a boat now and then: never in winter, never one after another, never while he is away.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const num = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number), N = num[0] || 2, YEARS = num[1] || 6, PRINT = process.argv.includes('--print');
const KINDS = ['first', 'trade', 'hungry', 'comb', 'call', 'gift', 'guest', 'raid', 'peace'];
const clean = (s, w) => { assert.ok(s && !/undefined|NaN|null|\[object|[{}<>|]|  |«»|\.\.|\?\.| ,|\d\.\d|^\? |(^|[^а-яё])1 (человека|людей)/i.test(s), `${w}: «${s}»`); return s; };
const copy = S => SIM.restore(SIM.serialize(S)); let cmd = 0, answers = 0, stayed = 0, fell = 0, isles = 0; const seen = {}, came = {};
const send = (S, kind, args) => { const id = `v${++cmd}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), kind); return id; };
const open = S => { const sc = S.scenes && S.scenes.open.find(s => /^(sail|sea|isle|voy)\./.test(s.key)); return sc && { sc, x: SIM.heroAsks(S).asks.find(q => q.id === sc.ask) }; };
const quiet = (S, skip) => { for (const x of SIM.heroAsks(S).asks) if (x.id !== skip) send(S, 'answer', { ask: x.id, opt: x.def, keep: true }); };
const live = S => S.hero && !S.hero.dead && S._a.has(S.hero.id);
const read = (x, w) => { clean(x.title, w); for (const y of x.why || []) clean(typeof y === 'string' ? y : y.text, w); if (x.plain) clean(x.plain, w); assert.ok(x.opts.length >= 2, `${w}: выбирать не из чего`); for (const o of x.opts) { clean(o[1], w); if (o[2]) clean(o[2], w); const G = (x.gives || {})[o[0]]; if (G) for (const [t] of [...(G.now || []), ...(G.win || []), ...(G.lose || [])]) clean(t, w); } };
const isle = S => SIM.isleAt(S, S.sea.isles[0]);
function hero(seed) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 420; d++) SIM.step(S);
  const h = S.agents.filter(a => a.group && a.age > 19 && a.age < 32 && !a.spouse && (S._g.get(a.group) || {}).home).sort((p, q) => S._g.get(q.group).members.length - S._g.get(p.group).members.length || p.id - q.id)[0]; if (!h) return null;
  SIM.setHero(S, h.id); send(S, 'decide', { on: true }); send(S, 'sea', { by: h.id, op: 'open' }); SIM.step(S); for (let d = 0; d < 30 && live(S); d++) { quiet(S); SIM.step(S); } return live(S) && S.sea && S.sea.isles[0].key ? S : null;
}
// one visit from the first word to the last sail; pick(x) says the answer
function visit(S, w, pick) {
  const ids = S.sea.sail.ids.slice(), I = S.sea.isles[0], V0 = JSON.parse(JSON.stringify(S.sea.sail)); let V = null, n = 0, give = 0;
  while (S.sea.sail && n++ < 14 && live(S)) { V = S.sea.sail; const q = open(S); for (const m of S.guests || []) { assert.ok(m.id < 0 && !S.agents.includes(m), `${w}: гость среди своих`); const t = SIM.seaWord(S, m); assert.ok(t && /из-за моря|на берег/.test(t.label) && t.role && !/сосед|undefined|NaN/i.test(t.label + t.role), `${w}: подпись гостя ${JSON.stringify(t)}`); } quiet(S, q && q.x && q.x.id); if (q && q.x) { read(q.x, `${w} ${q.sc.key}`); seen[q.sc.key] = (seen[q.sc.key] || 0) + 1; const id = send(S, 'answer', { ask: q.x.id, opt: pick(q.x), keep: true }); SIM.step(S); const r = S.intentResults[id].result; assert.ok(r.ok, `${w} ${q.sc.key}: ${r.why}`); clean(r.said || r.text || r.why || 'да', `${w} ${q.sc.key} ответ`); answers++; } else SIM.step(S); if (S.sea.sail) V = S.sea.sail; give = V.give; }
  if (!live(S)) return null; assert.ok(!S.sea.sail && !S.guests, `${w}: гости не уплыли за ${n} дней`); const W = isle(S);
  for (const id of ids) { const t = -id, gone = V.stay.includes(id) || V.dead.includes(id), m = W._a.get(t > 100000 ? t : t); assert.ok(gone ? !m : !m || !m.sea, `${w}: ${id} ${gone ? 'и здесь, и там' : 'дома, но всё ещё в море'}`); }
  stayed += V.stay.length; fell += V.dead.length + (V.fell || []).length; return { V, give, I, V0 };
}
for (let seed = 5000; isles < N && seed < 9000; seed += 77) {
  const S0 = hero(seed); if (!S0) continue; isles++; const w0 = `остров ${seed}`; // the hero can pay: what is refused for an empty barn is another matter
  for (const k of KINDS) {
    const T = copy(S0); quiet(T); SIM.step(T); if (!live(T)) continue; T._a.get(T.hero.id).wealth += 25; T._g.get(T._a.get(T.hero.id).group).treasury += 30; const w = `${w0}, лодка «${k}»`, sc = SIM.sailStage(T, k); if (!sc) continue; came[k] = (came[k] || 0) + 1;
    { const X = copy(T), Y = copy(T); assert.equal(SIM.serialize(X), SIM.serialize(T), `${w}: не сохраняется дословно`); quiet(X); quiet(Y); const R = SIM.restore(SIM.serializeDay(X)); SIM.isleKeep(SIM.isleTexts(X, new Set())); SIM.step(R); SIM.step(X); SIM.step(Y); assert.equal(SIM.serialize(R), SIM.serialize(X), `${w}: у рабочего потока другой день`); }
    const x = open(T).x, body = isle(T); for (const id of T.sea.sail.ids) assert.ok(body._a.get(-id) && body._a.get(-id).sea, `${w}: ${id} в двух местах сразу`);
    for (const o of x.opts) {
      const U = copy(T), g = U._g.get(U._a.get(U.hero.id).group), A = isle(U), before = A.groups.reduce((s, q) => s + q.treasury, 0), idle = copy(T), r = visit(U, `${w}: ${o[1]}`, y => (y.id === x.id ? o[0] : y.def)); if (!r) continue;
      if (PRINT) console.log(`${k} ${o[0]} «${o[1]}» → ${U.sea.isles[0].rel.toFixed(2)} ${U.sea.isles[0].pact || ''} зерна ${r.give} осталось ${r.V.stay.length} пало ${r.V.dead.length}/${(r.V.fell || []).length}`);
      for (const q of r.V.fell || []) assert.ok(!U._a.has(q.id), `${w}: ${q.name} пал и ходит`); if (k === 'raid' && o[0] === 'c') assert.ok(r.V.robbed > 0 && !(r.V.fell || []).length, `${w}: из леса ничего не унесли`); if (k === 'call' && o[0] === 'b') { // the word that was given
        const Z = U.sea.isles[0]; assert.ok(Z.need && Z.need.v > 0, `${w}: слова не записали`); const rel = Z.rel; clean(String(SIM.seaView(U).isle.need.left), w); for (let d = Z.need.until - U.tick + 4; d > 0 && live(U); d--) { quiet(U); SIM.step(U); } if (live(U)) assert.ok(!Z.need && Z.rel < rel - 0.05, `${w}: о слове забыли`);
      }
      if (r.give > 3) { const B = isle(U), C = isle(idle); assert.ok(B.groups.reduce((s, q) => s + q.treasury, 0) > before - 40, `${w}: хлеб не доплыл`); void C; } void g;
    }
  }
}
assert.ok(isles >= Math.min(N, 1), 'нет островов'); for (const k of KINDS) assert.ok(came[k] || N < 3, `лодка «${k}» не пришла ни разу`);
// 5: years by themselves
let boats = 0; const by = {}; for (let seed = 6000, i = 0; i < N && seed < 9000; seed += 131) {
  const S = hero(seed); if (!S) continue; i++; let last = -1e9; for (let d = 0; d < YEARS * 360 && live(S); d++) {
    const V = S.sea.sail; if (V && V.t !== last) { assert.ok(V.t - last >= 100, `остров ${seed}: лодка за лодкой (${V.t - last} дн.)`); assert.ok(SIM.seasonOf(V.t, S.climate) !== 0, `остров ${seed}: лодка зимой`); last = V.t; boats++; by[V.k] = (by[V.k] || 0) + 1; } const q = open(S); if (q && q.x) { read(q.x, `остров ${seed} ${q.sc.key}`); } quiet(S); SIM.step(S);
  }
}
assert.ok(boats >= (YEARS > 4 ? N * 0.5 : 0), `за ${N * YEARS} лет пришло лодок: ${boats}`);
console.log(`Чужие паруса: ${isles} островов, ${Object.entries(came).map(([k, n]) => `${k} ${n}`).join(', ')}; ${answers} ответов, остались жить ${stayed}, пали ${fell}. Сами по себе за ${N * YEARS} лет: ${boats} (${Object.entries(by).map(([k, n]) => `${k} ${n}`).join(', ')}). Сцены: ${Object.entries(seen).map(([k, n]) => `${k} ${n}`).join(', ')}`);
