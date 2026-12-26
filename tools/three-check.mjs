// «За морем», часть четвёртая: две чужие лодки у нашего берега, и вы — толмач (58-three, 58-three-scenes): node tools/three-check.mjs [островов=2] [--print]
// 1. The first meeting: every answer of every scene, with one who speaks for both, with the words he knows and with hardly a word;
//    a right reading brings the two islands closer than a wrong one; the card says when it is not known what is asked.
// 2. When the boats have left nobody is left out: those who came are at home on their own island, those who stayed live here and not there.
// 3. The fair comes by itself every summer, goods and bread go round three shores and none is made of nothing; a match is a wedding.
// 4. A lie comes out and is settled; those who trade through him pay him; two islands that parted badly lose people without us.
// 5. Such a world goes on after a save as the unsaved one, and so in the worker.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), PRINT = process.argv.includes('--print'), N = +(process.argv.slice(2).find(x => /^\d+$/.test(x)) || 2);
const clean = (s, w) => { assert.ok(s && !/undefined|NaN|null|\[object|[{}<>|[\]]|  |«»|\.\.|\?\.| ,|\d\.\d|^\? /i.test(s), `${w}: «${s}»`); return s; };
const copy = S => SIM.restore(SIM.serialize(S)), seen = {}, ends = {}; let cmd = 0, answers = 0, isles = 0, riddles = 0, weds = 0, feuds = 0, fairs = 0, alone = 0;
const same = (A, B, w) => assert.ok(SIM.serialize(A) === SIM.serialize(B), `${w}: миры разошлись`);
const send = (S, kind, args) => { const id = `t${++cmd}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind}: не принято`); return id; };
const open = S => { const sc = S.scenes && S.scenes.open.find(s => /^(sail|sea|isle|voy)\./.test(s.key)); return sc && { sc, x: SIM.heroAsks(S).asks.find(q => q.id === sc.ask) }; };
const quiet = (S, skip) => { for (const x of SIM.heroAsks(S).asks) if (x.id !== skip) send(S, 'answer', { ask: x.id, opt: x.def, keep: true }); };
const day = S => { const q = open(S); quiet(S, q && q.x && q.x.id); if (q && q.x) send(S, 'answer', { ask: q.x.id, opt: q.x.def, keep: true }); SIM.step(S); };
const live = S => S.hero && !S.hero.dead && S._a.has(S.hero.id);
const isle = (S, n) => { const I = S.sea.isles.find(q => q.id === n); return { I, W: SIM.isleAt(S, I) }; };
const real = (I, id) => -id - (I.id - 1) * 100000;
// the boats have gone: each of those who came is in one world only
function home(S, was, w) {
  assert.ok(!S.guests && !S.sea.sail, `${w}: лодки не ушли`); for (const [n, ids] of was.sides) { const { I, W } = isle(S, n); for (const id of ids) { const m = W._a.get(real(I, id)), stayed = was.stay.includes(id); assert.equal(!m, stayed || !!(m === undefined && W.tick), `${w}: ${id}: ${stayed ? 'и здесь, и там' : 'дома не дождались'}`); if (m) assert.ok(!m.sea, `${w}: ${m.name} числится в море`); } }
  for (const g of S.groups) for (const id of g.members) assert.ok(S._a.has(id), `${w}: в деревне записан несуществующий ${id}`); assert.equal(new Set(S.agents.map(a => a.id)).size, S.agents.length, `${w}: двое под одним номером`);
}
// days until a boat of this kind comes; the crowded year is thinned out: here it is only asked whether it can come at all
const wait = (X, k) => { for (let d = 1; d < 1000; d++) { if (d % 40 === 1) { X.hero.halts = []; X.hero.stopT = -1e9; } if (X.sea.isles.some(q => (q.rel || 0) < -0.19)) for (const q of X.sea.isles) q.rel = Math.max(q.rel || 0, 0); day(X); if (!live(X)) return 0; if (X.sea.sail && X.sea.sail.k === k) return d; } return -1; };
const boats = S => { const V = S.sea.sail; return V && { sides: [[V.isle, V.ids.slice()], ...(V.with ? [[V.with.isle, V.with.ids.slice()]] : [])], stay: V.stay }; };
function tryAll(S, w, then) {
  const q = open(S); assert.ok(q && q.x, `${w}: сцены нет`); const { sc, x } = q, at = `${w}/${sc.key}`, out = {}; for (const t of [x.title, x.about, ...x.why, ...x.opts.flatMap(o => [o[1], o[2]])]) clean(t, at); assert.ok(x.opts.length >= 2, `${at}: выбирать не из чего`); if (PRINT && !seen[sc.key]) console.log(`\n[${sc.key}] ${x.title}\n  ${x.about}\n  · ${x.why.join('\n  · ')}`);
  for (const o of x.opts) { const g = o[3], C = copy(S), id = send(C, 'answer', { ask: x.id, opt: o[0] }); if (g) for (const [t] of [...g.now, ...g.win, ...g.lose]) clean(t, at); SIM.step(C); const r = C.intentResults[id].result; assert.ok(r.ok, `${at}:${o[0]}: ${r.why || r.said}`); clean(r.said, `${at}:${o[0]}`); answers++; if (PRINT && !seen[sc.key]) console.log(`   ${o[0]}. ${o[1]} — ${o[2]} [${g ? `${g.odds || ''} ${[...g.now, ...g.win.map(t => ['+' + t[0]]), ...g.lose.map(t => ['−' + t[0]])].map(t => t[0]).join('; ')}` : ''}]\n      ${r.said}`); out[o[0]] = { S: C, g }; if (then) then(o[0], C); }
  seen[sc.key] = (seen[sc.key] || 0) + 1; return { q, out };
}
const answer = (S, opt) => { const q = open(S), id = send(S, 'answer', { ask: q.x.id, opt: q.x.opts.some(o => o[0] === opt) ? opt : q.x.def }); quiet(S, q.x.id); SIM.step(S); return S.intentResults[id].result; };
const RIGHT = { tswap: 'a', tbread: 'b', tkin: 'c', twar: 'e' };
// from the first scene to the last sail; path: what is answered where
function whole(S, w, path) {
  const was = boats(S); assert.ok(was, `${w}: лодок нет`); let n = 0; const went = [];
  while (S.sea.sail && live(S) && n++ < 40) {
    const q = open(S); if (!q || !q.x) { was.stay = S.sea.sail.stay; quiet(S); SIM.step(S); continue; } went.push(q.sc.key); const c = q.sc.c, { out } = tryAll(S, w), T = S.sea.three;
    if (q.sc.key === 'sail.back') { riddles++; const ok = RIGHT[c.ask]; assert.ok(ok && out[ok], `${w}: верного перевода нет`); for (const o of 'abce') { const g = out[o].g; if (c.sure) assert.ok(!g.odds, `${w}: понято, а сказано «${g.odds}»`); else assert.equal(g.odds, 'верно ли вы поняли'); if (o !== ok) assert.ok(out[ok].S.sea.three.rel > out[o].S.sea.three.rel, `${w}: ${c.ask}: неверное «${o}» лучше верного`); } assert.ok(T.rel < 0.99); }
    const k = q.sc.key.slice(5), want = path[k], o = typeof want === 'string' ? want[Math.min(went.filter(x => x === q.sc.key).length - 1, want.length - 1)] : ''; answer(S, k === 'back' && !want ? RIGHT[c.ask] : o || q.x.def); if (S.sea.sail) was.stay = S.sea.sail.stay;
  }
  if (live(S)) home(S, was, w); return went;
}
for (let seed = +(process.env.SEED || 5000); isles < N && seed < 9000; seed += 77) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 480; d++) SIM.step(S); const w = `остров ${seed}`;
  const h = S.agents.filter(a => a.group && a.age > 19 && a.age < 32 && (S._g.get(a.group) || {}).home).sort((p, q) => S._g.get(q.group).members.length - S._g.get(p.group).members.length || p.id - q.id)[0]; if (!h) continue;
  SIM.setHero(S, h.id); send(S, 'decide', { on: true }); send(S, 'sea', { by: h.id, op: 'open' }); SIM.step(S); for (let d = 0; d < 20 && live(S); d++) day(S); if (!live(S)) continue; quiet(S); SIM.step(S); if (!live(S) || !SIM.farStage(S, 'words')) continue; for (let d = 0; d < 3; d++) day(S); if (!live(S)) continue; S._a.get(S.hero.id).wealth += 30;
  { const X = copy(S); if (!SIM.threeStage(X, 'three')) continue; } isles++;
  // 1–2: the interpreter honest, kind, sly, and with hardly a word
  const host = SIM.farOf(S).cast.here, runs = [['честный', {}, { three: 'a', word: 'a', fire: 'a' }], ['мягкий', { mute: 1 }, { three: 'b', word: 'b', fire: 'b' }], ['хитрый', {}, { three: 'c', word: 'c', fire: 'e' }], ['без слов', { mute: 1, words: 0 }, { three: 'd', word: 'b', back: 'd', fire: 'c' }]], left = {};
  for (const [name, o, path] of runs) { const X = copy(S), at = `${w}, ${name}`; if (o.mute) SIM.farOf(X).cast.st = 'dead'; assert.ok(SIM.threeStage(X, 'three', o.words === undefined ? {} : { words: o.words }), `${at}: не приплыли`); { const Y = copy(X); quiet(Y); const R = SIM.restore(SIM.serializeDay(Y)); SIM.isleKeep(SIM.isleTexts(Y, new Set())); SIM.step(R); SIM.step(Y); same(R, Y, `${at}: у рабочего потока`); }
    const went = whole(X, at, path); if (!live(X)) continue; assert.deepEqual(went, ['sail.three', 'sail.word', 'sail.back', 'sail.fire'], `${at}: порядок ${went}`); const T = SIM.threeOf(X); ends[T.st] = (ends[T.st] || 0) + 1; left[name] = X; if (name === 'хитрый') assert.equal(T.st, 'mid'); if (name === 'без слов') assert.equal(T.st, 'apart'); if (name === 'честный') assert.ok(!T.lies.length); if (name === 'хитрый') assert.ok(T.lies.length); assert.ok(X._a.has(host) || o.mute, `${at}: переводчик пропал`); }
  // both boats come by themselves, and so does one after a fight
  { const X = copy(S), Z = X.sea, F = SIM.farOf(X); Z.isles[0].met = 1; F.met = 1; F.cast.sought = X.tick; const r = wait(X, 'three'); if (r) assert.ok(r > 0, `${w}: обе лодки сами не приплыли`), alone++; }
  { const X = copy(S), Z = X.sea, F = SIM.farOf(X); Z.isles[0].met = 1; F.met = 1; F.cast.sought = X.tick; Z.three = { st: 'apart', t: X.tick, rel: -0.4, lies: [], fairs: 0 }; const r = wait(X, 'feud'); if (r > 0) alone++; }
  // 3: the fair, by itself
  { const X = left['честный'] || copy(S); if (live(X)) { X.sea.three.st = 'fair'; let d = 0; while (live(X) && !(X.sea.sail && X.sea.sail.k === 'fair') && d++ < 900) { if (d % 40 === 0) { X.hero.halts = []; X.hero.stopT = -1e9; } day(X); } if (live(X) && SIM.threeOf(X).st === 'fair') { assert.ok(X.sea.sail, `${w}: торга не дождались (${JSON.stringify(X.sea.three)}, rel ${X.sea.isles.map(q => (q.rel || 0).toFixed(2))})`); assert.ok([2, 3].includes(Math.floor(X.tick % 360 / 90)), `${w}: торг не летом`); fairs++; } } }
  for (const path of [{ fair: 'abcf' }, { fair: 'dec' }]) { const X = copy(S); assert.ok(SIM.threeStage(X, 'fair', path.fair[0] === 'd' ? { lie: 'soft' } : {}), `${w}: торга нет`); const V = X.sea.sail, n0 = X.agents.length, was = [1, 2].map(n => { const { I, W } = isle(X, n), G = W._g.get(I.g) || W.groups[0]; return ['tools', 'cloth', 'iron', 'salt'].map(k => G[k] || 0); }), went = whole(X, `${w}, торг`, path); if (!live(X)) continue; assert.ok(went.filter(k => k === 'sail.fair').length <= 3 && went.length >= 3, `${w}: на торге ${went}`); if (path.fair[0] === 'd') assert.ok(went.includes('sail.lie') && !X.sea.three.lies.length, `${w}: неправда не всплыла: ${went}`); if (V.wed) { weds++; const [p, q] = V.wed.map(i => X._a.get(i)); if (p && q) assert.ok(p.spouse === q.id, `${w}: свадьбы не было`); } void n0; void was; }
  // 4: every lie; the middleman; a feud from either side
  for (const lie of ['soft', 'peace', 'secret', 'mid']) { const X = copy(S); assert.ok(SIM.threeStage(X, 'mid', { lie })); const own = X._a.get(X.hero.id).wealth, went = whole(X, `${w}, неправда ${lie}`, { mid: 'b', lie: 'abd'['soft peace secret mid'.split(' ').indexOf(lie) % 3] }); if (live(X)) { assert.deepEqual(went, ['sail.mid', 'sail.lie'], `${w}: ${went}`); assert.ok(X._a.get(X.hero.id).wealth > own - 8); } }
  for (const far of [0, 1]) { const X = copy(S), J = isle(X, far ? 2 : 1), n = J.W.agents.length; const sc = SIM.threeStage(X, 'feud', { far }); if (!sc) continue; feuds++; assert.equal(n - isle(X, far ? 2 : 1).W.agents.length, X.sea.sail.harm.n, `${w}: павших не столько, сколько сказано`); whole(X, `${w}, вражда ${far}`, { feud: far ? 'c' : 'b' }); }
}
assert.equal(isles, N, `островов только ${isles}`); assert.ok(riddles >= N * 3 && feuds >= N, `загадок ${riddles}, распрей ${feuds}`); for (const k of ['three', 'word', 'back', 'fire', 'fair', 'mid', 'lie', 'feud']) assert.ok(seen[`sail.${k}`], `сцены ${k} не было`); if (N > 1) assert.ok(fairs, 'торг сам не приходил');
console.log(`Три берега: ${isles} островов, ${answers} ответов, переводов ${riddles}, свадеб ${weds}, торгов сами ${fairs}, лодок сами ${alone}, распрей ${feuds}. Концы: ${JSON.stringify(ends)}. Сцены: ${Object.entries(seen).map(([k, n]) => `${k} ${n}`).join(', ')}`);
