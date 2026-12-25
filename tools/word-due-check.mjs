// «Срок слова» (58-oaths-due): node tools/word-due-check.mjs
// Слово героя не нарушается молча: за два дня до срока игра останавливает время и спрашивает. Проверяем слово отдать
// зерно (при людях и с глазу на глаз, соседу и своей жене или мужу) и обеты при всех (зерно в общий амбар, своя изба),
// когда зерна хватает и когда нет: вопрос приходит, каждый ответ делает обещанное, отсрочка одна, свои не становятся врагами.
// Пока открыт отдельный экран («Девять дней»), вопрос прийти не может, поэтому срок ждёт его конца.
// А если деревни, которой обещано зерно, больше нет, слово теряет силу: ни вопроса, ни обиды, ни худой славы.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), T = { asked: 0, keep: 0, delay: 0, part: 0, break: 0, late: 0 };
const clean = (s, w) => { assert.ok(s && !/undefined|NaN|null|[{}|]|  |\.\./.test(s), `${w}: «${s}»`); return s; };
for (const seed of [5000, 12919, 28757]) {
  const S0 = SIM.newWorld(seed, {}); for (let d = 0; d < 300; d++) SIM.step(S0);
  const h = S0.agents.filter(a => a.age > 20 && a.age < 45 && a.group && a.spouse && S0._a.get(a.spouse).group === a.group && S0._g.get(a.group).home).sort((p, q) => p.id - q.id)[0]; if (!h) continue;
  SIM.setHero(S0, h.id); SIM.queueDayIntent(S0, { id: 'd', day: S0.tick, revision: 1, kind: 'decide', args: { on: true } }); SIM.step(S0); const base = SIM.serialize(S0);
  for (const kind of ['open', 'alone', 'store', 'house']) for (const v of [3, 40]) for (const own of [0, 1]) for (const opt of ['keep', 'delay', 'part', 'break', null]) {
    const w = `${seed} ${kind} ${v} ${own ? 'дома' : 'соседу'} ${opt}`, S = SIM.restore(base), a = S._a.get(h.id); a.wealth = 9; if (kind === 'house') a.house = null;
    const b = own ? S._a.get(a.spouse) : S.agents.find(m => m.group === a.group && m !== a && m.age > 20 && ![a.spouse, a.mother, a.father].includes(m.id) && m.mother !== a.id && m.father !== a.id); if (!b) continue;
    SIM.queueDayIntent(S, { id: 'w', day: S.tick, revision: 1, kind: 'oath', args: { by: a.id, to: b.id, k: 'grain', v, days: 9, open: kind !== 'alone' } }); SIM.step(S);
    const o = (S.oaths || []).find(o => o.by === a.id); assert.ok(o, `${w}: слово не дано`); if (kind === 'store' || kind === 'house') { o.k = 'vow'; o.inh = 'none'; o.what = kind === 'store' ? { do: 'grain', v, g: a.group } : { do: 'house' }; }
    const due = o.due; let x = null; while (!x && S.tick <= due) { a.wealth = S.tick < due - 3 ? v + 6 : 9; /* the store runs dry at the very end */ x = SIM.heroAsks(S).asks.find(x => x.k === 'oath'); if (!x) { for (const y of SIM.heroAsks(S).asks) SIM.queueDayIntent(S, { id: `z${y.id}`, day: S.tick, revision: 1, kind: 'answer', args: { ask: y.id, opt: y.def } }); SIM.step(S); if (o.st !== 'open') break; } }
    if (!x && S.scenes && S.scenes.mem[`oath.short:${o.id}`]) continue; // the scene «ждёт обещанного зерна» came first, and there he chose to say nothing
    if (!x) { assert.equal(kind, 'house', `${w}: срок прошёл молча (${o.st})`); continue; } // the house was raised in time
    T.asked++; assert.ok(!x.side, `${w}: вопрос не остановит время`); [x.title, x.about, ...x.why, ...x.opts.flatMap(p => p.slice(1))].forEach(t => clean(t, w));
    const has = k => x.opts.some(p => p[0] === k); assert.equal(has('keep'), kind !== 'house' && v === 3, `${w}: сдержать предлагают не тогда`); assert.equal(has('part'), v === 40 && (kind === 'open' || kind === 'alone'), `${w}: часть`);
    if (opt && !has(opt)) continue; if (opt) SIM.queueDayIntent(S, { id: 'q', day: S.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt } });
    const g = S._g.get(a.group), store = g.treasury; for (let i = 0; i < (opt ? 1 : 3) && !(S.hero.last1 && S.hero.last1.k === 'oath'); i++) SIM.step(S);
    const L = S.hero.last1; assert.ok(L && L.k === 'oath', `${w}: нет ответа`); clean(L.txt, w); const did = opt || x.def; T[opt || 'late']++;
    if (did === 'keep') { assert.equal(o.st, 'kept', w); assert.ok(a.wealth < 6.6, `${w}: зерно осталось: ${a.wealth}`); if (kind === 'store') assert.ok(g.treasury > store + 1.5, `${w}: амбар не вырос`); }
    if (did === 'delay') { assert.equal(o.st, 'open', w); assert.ok(o.due - due >= 30, w); }
    if (did === 'part') { assert.equal(o.st, 'open', w); assert.ok(o.what.v < v - 6, w); }
    if (did === 'break') { assert.equal(o.st, 'broken', w); const q = b.bonds && b.bonds[a.id]; if (own) assert.ok(!q || q[0] !== 'rival', `${w}: жена или муж стали соперником`); else assert.ok(q, w); }
    if (did === 'delay') { let y = null; while (!y && S.tick <= o.due && o.st === 'open') { a.wealth = 9; y = SIM.heroAsks(S).asks.find(y => y.k === 'oath' && y.id !== x.id); if (!y) SIM.step(S); } assert.ok(y || kind === 'house' || o.st === 'kept' || (S.scenes && S.scenes.mem[`oath.short:${o.id}`]), `${w}: второй срок прошёл молча (${o.st})`); if (y) assert.ok(!y.opts.some(p => p[0] === 'delay'), `${w}: отсрочка без конца`); }
  }
}
// the village the grain was vowed to is no more: the word loses its force, nobody asks and nobody blames the hero
for (const when of ['until', 'atask']) {
  const S = SIM.newWorld(5000, {}); for (let d = 0; d < 300; d++) SIM.step(S);
  const a = S.agents.filter(a => a.age > 20 && a.age < 45 && a.group && S._g.get(a.group).home).sort((p, q) => p.id - q.id)[0], b = S.agents.find(m => m.group === a.group && m !== a && m.age > 20 && m.id !== a.spouse && m.mother !== a.id && m.father !== a.id && ![a.mother, a.father].includes(m.id));
  const go = (kind, args) => { SIM.queueDayIntent(S, { id: `${kind}${S.tick}${args.ask || ''}`, day: S.tick, revision: 1, kind, args }); }, ask = () => SIM.heroAsks(S).asks.find(x => x.k === 'oath');
  SIM.setHero(S, a.id); go('decide', { on: true }); SIM.step(S); a.wealth = 20; go('oath', { by: a.id, to: b.id, k: 'grain', v: 4, days: 12, open: true }); SIM.step(S);
  const o = S.oaths.find(o => o.by === a.id), rep = a.rep || 0; assert.ok(o, 'слово не дано'); o.k = 'vow'; o.inh = 'none'; o.what = { do: 'grain', v: 4, g: a.group, gn: S._g.get(a.group).name };
  if (when === 'until') o.what.g = 987654;
  while (o.st === 'open' && S.tick <= o.due + 1) { const x = ask(); if (x) { assert.equal(when, 'atask', 'спросили о слове деревне, которой нет'); o.what.g = 987654; go('answer', { ask: x.id, opt: 'keep' }); } for (const y of SIM.heroAsks(S).asks) if (y !== x && y.k !== 'oath') go('answer', { ask: y.id, opt: y.def }); a.wealth = 20; SIM.step(S); }
  assert.equal(o.st, 'void', `${when}: слово исчезнувшей деревне: ${o.st}, ${o.why}`); assert.ok(!(b.bonds && b.bonds[a.id] && b.bonds[a.id][0] === 'rival'), `${when}: обида ни за что`); assert.ok((a.rep || 0) > rep - 0.05, `${when}: худая слава ни за что`); assert.ok(!a.oathsBroken, when);
}
// while a table of his is open (here «Девять дней») no question can reach him: the term waits, and the word is asked about when it closes
let waited = 0;
for (const seed of [5000, 12919, 28757]) for (const end of ['quit', 'lapse']) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 300; d++) SIM.step(S); const w = `${seed} за столом ${end}`;
  const a = S.agents.filter(a => a.age > 20 && a.age < 45 && a.group && S._g.get(a.group).home).sort((p, q) => p.id - q.id).find(a => { const Z = SIM.restore(SIM.serialize(S)); SIM.setHero(Z, a.id); Z.hero.decide = 1; Z._a.get(a.id).wealth = 20; return SIM.nineCan(Z); }); if (!a) continue;
  SIM.setHero(S, a.id); S.hero.decide = 1; a.wealth = 30; const b = S.agents.find(m => m.group === a.group && m !== a && m.age > 20 && m.id !== a.spouse && m.mother !== a.id && m.father !== a.id); if (!b) continue;
  SIM.queueDayIntent(S, { id: 'w', day: S.tick, revision: 1, kind: 'oath', args: { by: a.id, to: b.id, k: 'grain', v: 3, days: 9, open: true } }); SIM.step(S);
  const o = S.oaths.find(o => o.by === a.id); assert.ok(o, `${w}: слово не дано`); assert.ok(SIM.nineBegin(S, { kind: 'barn' }).ok, `${w}: поиск не начался`);
  for (let d = 0; d < 15; d++) SIM.step(S); assert.ok(SIM.nineOn(S), `${w}: стол закрылся сам`); assert.equal(o.st, 'open', `${w}: слово кончилось, пока вопрос не мог прийти: ${o.why}`);
  if (end === 'quit') SIM.nineQuit(S); let x = null; for (let d = 0; d < 25 && !x && o.st === 'open'; d++) { SIM.step(S); x = SIM.heroAsks(S).asks.find(x => x.k === 'oath'); }
  if (!x && (S._a.get(a.id) === undefined || o.st === 'void')) continue; assert.ok(x, `${w}: после стола о слове не спросили (${o.st}, ${o.why})`); waited++;
}
assert.ok(waited >= 4, `слово ждало конца стола ${waited} раз`);
for (const [k, n] of Object.entries(T)) assert.ok(n > 3, `${k}: ${n}`);
console.log(`word-due: вопросов ${T.asked}; сдержано ${T.keep}, отсрочено ${T.delay}, по частям ${T.part}, нарушено ${T.break}, без ответа ${T.late}`); console.log('word-due-check: ok');
