// «Предложить деревне»: node tools/propose-check.mjs [островов=6] [лет=4] [--print]
// One who is not the chief brings a common building to the gathering, with its place and with what he puts in
// (src/engine/58-propose.js, docs/HERO.md, Фаза А). A young villager lives on every island and speaks up now and then.
// 1. To look is not to touch: the sheet, the test of a place and the counting of voices leave the world byte for byte.
// 2. Before he speaks he sees who is for and who is against, each with a reason, and the chief's own words; what he puts
//    in never loses him a voice, and over all islands it wins some.
// 3. A refusal costs nothing: his timber and grain stay with him, the reason is said aloud, the matter rests.
// 4. Agreed: exactly what he offered goes from him to the village, the order has his spot, and the building stands there.
//    Everybody knows whose thought it was: the building, his biography, the journal, the people at the fire.
// 5. Taken back before the work began, or built by the village without him: what he gave comes home.
// 6. Save and load in the middle: the same world. A chief does not ask, a child is not heard, a tower is not for him.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const nums = process.argv.slice(2).filter(x => /^\d+$/.test(x)).map(Number), ISL = nums[0] || 6, YEARS = nums[1] || 4, PRINT = process.argv.includes('--print');
const KINDS = new Set(['well', 'granary', 'drybarn', 'smokehouse', 'loom', 'workshop', 'market', 'bridge', 'bath']), bad = t => !t || /undefined|NaN|\[object|null|\{|\}/.test(t);
let n = 0; const queue = (S, kind, args) => { const id = `p${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind} ${JSON.stringify(args)}`); return id; };
const order = (S, args) => { const id = queue(S, 'raise', { by: S.hero.id, common: true, ...args }); SIM.step(S); return S.intentResults[id].result; };
const copy = S => SIM.restore(SIM.serialize(S)), day = S => { for (const x of SIM.heroAsks(S).asks) queue(S, 'answer', { ask: x.id, opt: x.def }); SIM.step(S); };
const C = { isles: 0, looks: 0, could: 0, tot: 0, p0: 0, p1: 0, won: 0, yes: 0, no: 0, spot: 0, off: 0, back: 0, beaten: 0, fire: 0, kinds: {}, words: new Set(), why: new Set() };
for (let i = 0; i < ISL; i++) {
  const seed = 5000 + 7919 * i, S = SIM.newWorld(seed, {}); for (let d = 0; d < 30; d++) SIM.step(S);
  const a0 = S.agents.filter(a => a.age >= 20 && a.age < 30 && a.group && S._g.get(a.group).home && S._g.get(a.group).leader !== a.id && S._g.get(a.group).members.length >= 6).sort((p, q) => p.id - q.id)[0]; if (!a0) continue; C.isles++;
  SIM.setHero(S, a0.id); queue(S, 'decide', { on: true }); SIM.step(S); const me = a0.id, A = () => S._a.get(me); let sent = -400, open = null, said = false;
  while (S.tick < YEARS * 360 && S._a.has(me) && !S.hero.dead) {
    const V = S.tick % 30 === 5 ? SIM.heroRaise(S) : null, c = V && V.common; if (!c || !c.folk || c.order) { day(S); if (open) check(S); continue; }
    const w0 = SIM.serialize(S), g = S._g.get(A().group), L = []; C.looks++;
    assert.ok(!bad(c.who) && c.have.logs >= 0 && c.have.grain >= 0, `${seed}: лист предложений`);
    for (const x of c.kinds) {
      assert.ok(KINDS.has(x.k), `${seed}: жителю предлагают ${x.k}`); assert.ok(!bad(x.word) && !bad(x.give) && !bad(x.cost) && x.feed > 0 && !/undefined|NaN/.test(`${x.ask}${x.no}`), JSON.stringify(x)); if (x.no) { C.why.add(x.no.replace(/\d+/g, '#')); continue; }
      const p = SIM.raiseSpot(S, x.k, true); if (!p) continue; const v0 = SIM.proposeVoice(S, x.k, p.x, p.y, p.angle, {}), v1 = SIM.proposeVoice(S, x.k, p.x, p.y, p.angle, { logs: x.wood, grain: x.feed });
      for (const v of [v0, v1]) { assert.ok(!bad(v.word), v.word); C.words.add(v.word.replace(/^\S+ /, '')); for (const s of [v.for, v.against]) for (const w of s) assert.ok(!bad(w.why) && w.n === w.ids.length && w.names.length === Math.min(3, w.n) && !w.ids.includes(me), JSON.stringify(w)); assert.equal(v.for.reduce((q, w) => q + w.n, 0), v.yes); assert.equal(v.against.reduce((q, w) => q + w.n, 0), v.no); if (!v.veche) assert.equal(v.pass, v.chief.ok, `${seed}: решает вождь, а вышло иначе`); }
      const no0 = new Set(v0.against.flatMap(w => w.ids)); for (const id of v1.against.flatMap(w => w.ids)) assert.ok(no0.has(id) || id === g.leader, `${seed}: ${x.k}: вклад отнял голос`);
      C.tot++; if (v0.pass) C.p0++; if (v1.pass) C.p1++; if (v1.pass && !v0.pass) C.won++; assert.ok(!v0.pass || v1.pass, `${seed}: ${x.k}: с вкладом отказали, без него согласились`); L.push({ x, p, v0, v1 });
    }
    assert.equal(SIM.serialize(S), w0, `${seed}: взгляд на сход изменил мир`); if (L.length) C.could++;
    // a refusal, on a copy: nothing is lost, the reason is said, and the matter rests
    const R = L.find(q => !q.v0.pass); if (R && C.no < 12) { const T = copy(S), I = copy(S); SIM.step(I); const r = order(T, { op: 'start', k: R.x.k, x: R.p.x, y: R.p.y, ang: R.p.angle, grain: 1 }); // a grain is offered too, and stays
      if (r.ok && !r.pass) { C.no++; const t = T._a.get(me), w = I._a.get(me); assert.ok(Math.abs((T.hero.logs || 0) - (I.hero.logs || 0)) < 1e-9 && Math.abs(t.wealth - w.wealth) < 1e-9 && !T.hero.build, `${seed}: отказ стоил герою своего`); assert.ok(/«.+»|против/.test(r.said) && !bad(r.said), r.said); const z = SIM.heroRaise(T).common.kinds.find(q => q.k === R.x.k); assert.ok(z && /уже говорили/.test(z.no), `${seed}: тот же разговор на другой день`); } }
    if (S.tick - sent < 200 || !L.length) { day(S); continue; }
    // his word: as much as is needed, no more than he has (some timber is given to him: this is about what becomes of it)
    const q = L.find(q => q.x.ask && q.v0.pass) || L.find(q => q.v0.pass) || L.find(q => q.v1.pass) || L[0]; sent = S.tick; if (C.yes % 2) S.hero.logs = Math.max(S.hero.logs || 0, 4); A().wealth = Math.max(A().wealth, 9);
    const T = copy(S), put = { logs: Math.min(q.x.wood, Math.floor(S.hero.logs || 0)), grain: 2 }, args = { op: 'start', k: q.x.k, x: q.p.x, y: q.p.y, ang: q.p.angle, ...put }; SIM.step(T);
    const r = order(S, args); if (!r.ok || !r.pass) { if (PRINT) console.log(seed, S.tick, q.x.k, r.said || r.why); continue; } C.yes++; C.kinds[q.x.k] = (C.kinds[q.x.k] || 0) + 1; if (PRINT) console.log(seed, S.tick, q.x.k, r.said);
    const B = S.hero.build, O = S.hero.orders.find(o => o.n === B.o); assert.ok(B.folk && O.folk, `${seed}: стройка не по почину`); assert.ok(Math.abs((T.hero.logs || 0) - (S.hero.logs || 0) - put.logs) < 0.05 && Math.abs(T._a.get(me).wealth - A().wealth - put.grain) < 0.05, `${seed}: ушло ${(T.hero.logs || 0) - (S.hero.logs || 0)} брёвен и ${T._a.get(me).wealth - A().wealth} зерна, а обещано ${JSON.stringify(put)}`);
    open = { k: q.x.k, p: q.p, n: O.n, put, line: !B.at }; said = true;
    { const P = copy(S), Q = copy(P); for (let d = 0; d < 12; d++) { SIM.step(P); SIM.step(Q); } assert.equal(SIM.serialize(P), SIM.serialize(Q), `${seed}: сохранение посреди почина`); }
    if (!B.begun) { // he takes his word back; or the village has raised one without him
      const P = copy(S), I = copy(S), l0 = P.hero.logs || 0; SIM.step(I); const z = order(P, { op: 'stop' }); assert.ok(z.ok, z.why); assert.ok(!P.hero.build && (P.hero.logs || 0) - l0 >= put.logs - 0.05, `${seed}: брёвна не вернулись`); assert.ok(P._a.get(me).wealth - I._a.get(me).wealth > put.grain - 0.2, `${seed}: зерно не вернулось`); if (put.logs) assert.ok(/вернули/.test(z.said), z.said); C.back++;
      if (!['well', 'market', 'bridge'].includes(open.k)) { const Q = copy(S), h = Q._g.get(A().group), src = h.builds[0] || Q.groups.flatMap(u => u.builds || [])[0]; if (src) { h.builds.push({ ...JSON.parse(JSON.stringify(src)), id: 'чужой', kind: open.k, state: 'ok', built: Q.tick, owner: { type: 'community' }, x: h.home.x + 90, y: h.home.y }); const l1 = Q.hero.logs || 0; for (let d = 0; d < 40 && Q.hero.build && Q.hero.build.o === O.n; d++) SIM.step(Q); const o2 = (Q.hero.orders || []).find(o => o.n === O.n); if (o2 && /без вас/.test(o2.why)) { C.beaten++; assert.ok((Q.hero.logs || 0) - l1 >= put.logs - 0.05, `${seed}: построили без него, а брёвна не вернули`); } } }
    }
  }
  function check(S) { // the order's end: on the very spot, and under his name
    const O = (S.hero.orders || []).find(o => o.n === open.n); if (!O || O.end == null) return; const g = S._g.get(O.g); if (PRINT) console.log(`   д${S.tick} ${open.k}: ${O.st}, ${O.why}`);
    if (O.st !== 'done') { C.off++; assert.ok(O.why, `${seed}: почин кончился молча`); open = null; return; }
    const b = g && g.builds.find(b => b.kind === open.k && b.folk === me && (open.line || Math.hypot(b.x - open.p.x, b.y - open.p.y) < 0.2)); if (!b) { assert.ok(!g || O.h.some(h => /место пропало/.test(h.why)) || !g.builds.some(b => b.kind === open.k && b.built >= O.begun), `${seed}: ${open.k} готово, а на выбранном месте пусто`); open = null; return; }
    C.spot++; const v = SIM.builtView(S, g.id, b.id); assert.match(v.line, /по вашему почину/, v.line); assert.ok(S._a.get(me).bio.some(x => /почину/.test(x[2])), `${seed}: в жизни героя о почине ни слова`); assert.ok(S.hero.prop.stands.some(x => x.bid === b.id));
    if (S._a.get(me).group === g.id && SIM.heroRaise(S).common?.folk) assert.ok(SIM.heroRaise(S).common.stands.some(x => x.bid === b.id && /по вашему почину/.test(x.line)));
    // the village remembers it at the fire
    if (C.fire < 3 && S._a.get(me).group === g.id) { const T = copy(S); T._a.get(me).age = 96; for (let d = 0; d < 700 && !T.hero.dead; d++) day(T); const f = T.hero.fire && T.hero.fire.lines.find(x => x.k === 'folk'); if (f) { C.fire++; assert.ok(!bad(f.text) && f.tag === 'строили по вашему почину', JSON.stringify(f)); if (PRINT) console.log(`   у костра ${f.name}: ${f.text}`); } }
    open = null;
  }
  // who is not asked: a chief, a child, and nobody for a tower
  { const T = copy(S); if (T._a.has(me) && !T.hero.dead) { const a = T._a.get(me), g = T._g.get(a.group); if (g && g.home) { const p = { x: g.home.x + 24, y: g.home.y, ang: 0 }; T.hero.build = null; const r = order(T, { op: 'start', k: 'tower', ...p }); assert.ok(!r.ok && r.why, 'житель ставит вышку'); T._a.get(me).age = 14; const q = order(T, { op: 'start', k: 'granary', ...p }); assert.ok(!q.ok && q.why, 'ребёнка послушали'); const h = T._g.get(T._a.get(me)?.group); if (h) { h.leader = me; T._a.get(me).age = 30; assert.equal(SIM.proposeVoice(T, 'granary', p.x, p.y), null, 'вождь просит у себя'); } } } }
}
const pc = (p, q) => `${Math.round(100 * p / Math.max(1, q))} %`;
console.log(`propose: островов ${C.isles}; раз в месяц было что предложить в ${pc(C.could, C.looks)}; согласны без вклада ${pc(C.p0, C.tot)}, с вкладом ${pc(C.p1, C.tot)} (переубедил вклад: ${C.won}); согласились ${C.yes} ${JSON.stringify(C.kinds)}, стоит на выбранном месте ${C.spot}, брошено или сорвалось ${C.off}; отказов на копиях ${C.no}, слово взято назад ${C.back}, построили без него ${C.beaten}, вспомнили у костра ${C.fire}`);
if (PRINT) console.log([...C.words].join('\n'), '\n', [...C.why].join('\n'));
assert.ok(C.isles >= Math.ceil(ISL * 0.6) && C.yes >= C.isles && C.spot >= C.isles && C.no >= 3 && C.back >= 2 && C.beaten >= 1 && C.fire >= 1, 'мало что проверено');
assert.ok(C.won > 0 && C.p1 / C.tot < 1 && C.p0 / C.tot > 0.25 && C.p0 / C.tot < 0.8, 'сход соглашается со всем или ни с чем');
console.log('propose: ok');
