// «Выйти в деревню» (58-stroll): node tools/stroll-check.mjs [островов=4] [--print]
// 1. Everyone in the hero's village can be come up to; every act on offer is done and does what it says: grain and timber
//    go from hand to hand, the named onlookers really changed, a refusal takes nothing, the minutes go only forward.
// 2. Words wear out: a second talk with the same person within two weeks changes nothing. Nine people do not say one thing.
// 3. Reading changes nothing; the texts are clean; no love talk with one under eighteen; a world without a hero refuses.
// 4. The same record of deeds gives the same world.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const N = +(process.argv.slice(2).find(x => /^\d+$/.test(x)) || 4), PRINT = process.argv.includes('--print');
const clean = (s, w) => { assert.ok(typeof s === 'string' && !/undefined|NaN|null|\[object|[{}<>|]|  |«»|\?\.[^.]| ,|%/.test(s), `${w}: «${s}»`); return s; };
const copy = S => SIM.restore(SIM.serialize(S)), sum = S => S.agents.reduce((n, a) => n + a.wealth, 0);
const seen = {}, count = k => { seen[k] = (seen[k] || 0) + 1; };
let isles = 0, spoken = 0, varied = 0, topics = 0;
{ const S = SIM.newWorld(5000, {}); for (let i = 0; i < 400; i++) SIM.step(S); assert.equal(SIM.strollCan(S).ok, false); assert.equal(SIM.strollCmd(S, { by: 1, to: 2, op: 'talk', minute: 600 }).ok, false); assert.equal(SIM.strollView(S, 2), null); }
for (let seed = 5000; isles < N && seed < 9000; seed += 131) {
  const S = SIM.newWorld(seed, {}); const days = [40, 900, 2200, 3700][isles % 4]; while (S.tick < days) SIM.step(S);
  const chief = isles % 3 === 2, h = S.agents.filter(a => a.group && a.age >= 18 && a.age < 45 && (S._g.get(a.group).leader === a.id) === chief && S._g.get(a.group).members.length >= 7 && !SIM.strollCan({ ...S, hero: null }).ok).sort((p, q) => S._g.get(q.group).members.length - S._g.get(p.group).members.length || p.id - q.id)[0];
  if (!h) continue; SIM.setHero(S, h.id); SIM.queueDayIntent(S, { id: 'd1', day: S.tick, revision: 1, kind: 'decide', args: { on: true } }); SIM.step(S);
  if (!SIM.strollCan(S).ok) continue; isles++;
  const a = S._a.get(h.id), g = S._g.get(a.group), own = new Set([a.name, ...['genitive', 'dative', 'accusative', 'instrumental'].map(k => SIM.nameCase(a, k))]); a.wealth = 5; S.hero.logs = 2;
  const mark = SIM.serialize(S); SIM.strollCalls(S); for (const id of g.members) SIM.strollView(S, id); assert.equal(SIM.serialize(S), mark, 'чтение изменило мир');
  for (const c of SIM.strollCalls(S)) { assert.ok(S._a.has(c.id)); clean(c.why, 'зов'); }
  // what the village says to one who goes from door to door
  const used = {}, heard = []; for (const id of g.members) { const m = S._a.get(id); if (!SIM.strollView(S, id)) continue; const c = SIM.strollMind(S, a, m, used)[0]; used[c.topic] = (used[c.topic] || 0) + 1; heard.push(c.text); }
  varied += new Set(heard).size; spoken += heard.length;
  for (const id of g.members) {
    const V = SIM.strollView(S, id); if (!V) continue; const m = S._a.get(id), w0 = `${seed}/${id}`; clean(V.hail.text, w0); clean(V.mind.text, w0); assert.ok(!V.mind.text.split(/[^А-Яа-яЁё]+/).some(x => own.has(x)), `${w0}: говорит герою о нём самом по имени: «${V.mind.text}»`);
    if (V.mind.topic === 'fond') assert.ok(a.age >= 18 && m.age >= 18, `${w0}: разговор о любви с подростком`);
    if (PRINT && isles <= 4) console.log(`\n${m.name} [${m.job}] «${V.hail.text}» → «${V.mind.text}» (${V.mind.why})\n   ${V.acts.map(x => `${x.label} — ${x.sub}${x.ok ? '' : ` [нет: ${x.why}]`}`).join('\n   ')}`);
    const near = g.members.filter(i => i !== id && i !== a.id).slice(0, 5);
    for (const x of V.acts) {
      clean(x.label, w0); clean(x.sub, w0); clean(x.why, w0);
      const B = copy(S), r = SIM.strollCmd(B, { by: a.id, to: id, op: x.op, minute: 600, near }), w = `${w0}:${x.op}`;
      if (!x.ok) { assert.equal(r.ok, false, `${w}: закрытое дело сделалось`); continue; }
      assert.ok(r.ok, `${w}: ${r.why}`); clean(r.say, w); if (r.said) clean(r.said, w); assert.ok(r.min > 600); count(x.op + (r.no ? ':нет' : ''));
      assert.equal(SIM.strollCmd(B, { by: a.id, to: id, op: 'talk', minute: 590 }).ok, false, `${w}: время пошло назад`);
      const C = copy(S); assert.deepEqual(SIM.strollCmd(C, { by: a.id, to: id, op: x.op, minute: 600, near }), r); assert.equal(SIM.serialize(C), SIM.serialize(B), `${w}: мир разошёлся`);
      const gain = sum(B) - sum(S); assert.ok(x.op === 'help' ? gain >= -1e-9 && gain < 0.06 : Math.abs(gain) < 1e-6, `${w}: зерно взялось из ничего: ${gain}`);
      const move = r.moves.find(q => q.id === id); if (x.op === 'spat') assert.ok(move && move.d < 0, `${w}: ссора никого не задела`); if (x.op === 'help') assert.ok(move ? move.d > 0 : m.trust[a.id] > 0.8, `${w}: помощь не заметили`);
      for (const q of r.moves) if (q.id !== id && /замолвил/.test(r.said || '')) assert.ok(r.said.includes(B._a.get(q.id).name), `${w}: не названы, кто послушал`);
      if (x.op === 'ask' && r.no) assert.ok(!r.moves.length && Math.abs(B._a.get(a.id).wealth - a.wealth) < 1e-9, `${w}: отказ что-то взял`);
      if (PRINT && isles <= 4) console.log(`     ${x.label}: «${r.say}» ${r.said || ''}`);
      if (x.op === 'talk') { topics++;
        for (const o of r.opts) {
          clean(o.label, w); clean(o.sub, w); const E = copy(B), rr = SIM.strollCmd(E, { by: a.id, to: id, op: 'reply', topic: r.topic, k: o.k, minute: r.min, near }), ww = `${w}:${r.topic}.${o.k}`;
          if (!o.ok) { assert.equal(rr.ok, false, `${ww}: закрытый ответ принят`); continue; } assert.ok(rr.ok, `${ww}: ${rr.why}`); clean(rr.say, ww); if (rr.said) clean(rr.said, ww); count('ответ.' + o.k);
          const A = E._a.get(a.id), M = E._a.get(id); assert.ok(Math.abs(sum(E) - sum(B)) < 1e-6, `${ww}: зерно не сошлось`);
          if (o.k === 'grain') assert.ok(Math.abs(a.wealth - A.wealth - 1) < 1e-9 && Math.abs(M.wealth - B._a.get(id).wealth - 1) < 1e-9, ww); if (o.k === 'logs') assert.ok(Math.abs(E.hero.logs - 1) < 1e-9 && Math.abs(E._g.get(g.id).wood - B._g.get(g.id).wood - 1) < 1e-9, ww);
          if (/узнал|передали/.test(rr.said || '') && !/не узнает/.test(rr.said)) assert.ok(rr.moves.some(q => q.id !== id), `${ww}: сказано, что узнали, а ничего не изменилось`);
          assert.equal(SIM.strollCmd(E, { by: a.id, to: id, op: 'reply', topic: r.topic, k: o.k, minute: rr.min, near }).ok, false, `${ww}: ответил дважды`);
          if (PRINT && isles <= 4) console.log(`        → ${o.label}: «${rr.say}» ${rr.said || ''}`);
          for (let i = 0; i < 2; i++) SIM.step(E); assert.ok(E.agents.every(x => Number.isFinite(x.wealth)));
        }
        const t0 = B._a.get(id).trust[a.id]; SIM.strollCmd(B, { by: a.id, to: id, op: 'talk', minute: r.min, near }); assert.equal(B._a.get(id).trust[a.id], t0, `${w}: второй разговор подряд что-то дал`);
      }
    }
  }
}
assert.equal(isles, N, 'мало деревень для проверки'); assert.ok(varied / spoken > 0.6, `люди говорят одно и то же: ${varied} из ${spoken}`);
for (const k of ['talk', 'help', 'ask', 'spat', 'ответ.hear']) assert.ok(seen[k], `ни разу не сыграно: ${k}`);
console.log(`stroll ok: ${isles} деревень, разных слов ${varied} из ${spoken}; ${Object.entries(seen).map(([k, v]) => `${k} ${v}`).join(', ')}`);
