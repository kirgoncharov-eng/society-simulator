// «За морем», часть третья: чужой остров и чужой язык (58-tongue, 58-scenes-yonder): node tools/tongue-check.mjs [островов=2] [--print]
// 1. The tongue: a word for each of ours, no two alike, none like a name; what is known is heard in ours, what is not in theirs.
// 2. The one whom the sea has thrown out: every answer is carried out; he is one man, in one world; those who mourn him are there.
// 3. He teaches: a word now and then, and one evening he can say where he is from: the second shore is on the map.
// 4. The strangers' shore, with him in the boat and without him: every place, every answer, clean texts. The right answer is
//    better than a wrong one; the card says what is asked only when it has been understood.
// 5. He may stay there: then he is there and not here, and next time he comes out to meet the hero. They may come for him.
// 6. Such a world goes on after a save as the unsaved one; the page and the worker part and meet without loss.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), PRINT = process.argv.includes('--print'), N = +(process.argv.slice(2).find(x => /^\d+$/.test(x)) || 2);
const clean = (s, w) => { assert.ok(s && !/undefined|NaN|null|\[object|[{}<>|[\]]|  |«»|\.\.|\?\.| ,|\d\.\d|^\? /i.test(s), `${w}: «${s}»`); return s; };
const copy = S => SIM.restore(SIM.serialize(S)), seen = {}, places = {}; let cmd = 0, answers = 0, isles = 0, right = 0, home = 0, sought = 0, missed = 0;
// two worlds must be one to the last letter; if not, say where they part
const same = (A, B, w) => { const a = SIM.serialize(A), b = SIM.serialize(B); if (a === b) return; const at = (p, q, path) => { if (JSON.stringify(p) === JSON.stringify(q)) return ''; if (p && q && typeof p === 'object' && typeof q === 'object') for (const k of new Set([...Object.keys(p), ...Object.keys(q)])) { const r = at(p[k], q[k], `${path}.${k}`); if (r) return r; } return `${path}: ${JSON.stringify(p)?.slice(0, 90)} ≠ ${JSON.stringify(q)?.slice(0, 90)}`; }; assert.fail(`${w} — ${at(JSON.parse(a), JSON.parse(b), '') || 'другой порядок'}`); };
const send = (S, kind, args) => { const id = `t${++cmd}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }), `${kind}: не принято`); return id; };
const order = (S, args) => { const id = send(S, 'sea', { by: S.hero.id, ...args }); SIM.step(S); return S.intentResults[id].result; };
const open = S => { const sc = S.scenes && S.scenes.open.find(s => /^(sail|sea|isle|voy)\./.test(s.key)); return sc && { sc, x: SIM.heroAsks(S).asks.find(q => q.id === sc.ask) }; };
const quiet = (S, skip) => { for (const x of SIM.heroAsks(S).asks) if (x.id !== skip) send(S, 'answer', { ask: x.id, opt: x.def, keep: true }); };
const day = S => { const q = open(S); quiet(S, q && q.x && q.x.id); if (q && q.x) send(S, 'answer', { ask: q.x.id, opt: q.x.def, keep: true }); SIM.step(S); };
const live = S => S.hero && !S.hero.dead && S._a.has(S.hero.id), sober = S => { for (const g of S.groups) for (const id of g.members) assert.ok(S._a.has(id), `в деревне ${g.id} записан несуществующий ${id}`); assert.equal(new Set(S.agents.map(a => a.id)).size, S.agents.length, 'двое под одним номером'); };
// an open scene: every answer on a copy; → what each has come to
function tryAll(S, w, then) {
  const q = open(S); assert.ok(q && q.x, `${w}: сцены нет`); const { sc, x } = q, at = `${w}/${sc.key}`, out = {}; for (const t of [x.title, x.about, ...x.why, ...x.opts.flatMap(o => [o[1], o[2]])]) clean(t, at); assert.ok(x.opts.length >= 2, `${at}: выбирать не из чего`); if (PRINT && !seen[sc.key]) console.log(`\n[${sc.key}] ${x.title}\n  ${x.why.join('\n  ')}`); seen[sc.key] = (seen[sc.key] || 0) + 1;
  for (const o of x.opts) { const g = o[3], C = copy(S), id = send(C, 'answer', { ask: x.id, opt: o[0] }); if (g) for (const [t] of [...g.now, ...g.win, ...g.lose]) clean(t, at); SIM.step(C); const r = C.intentResults[id].result; assert.ok(r.ok, `${at}:${o[0]}: ${r.why || r.said}`); clean(r.said, `${at}:${o[0]}`); sober(C); answers++; if (PRINT && seen[sc.key] === 1) console.log(`   ${o[0]}. ${o[1]} [${g ? g.odds : ''}] → ${r.said}`); out[o[0]] = { S: C, g, said: r.said }; if (then) then(o[0], C, g); }
  return { q, out };
}
const answer = (S, opt) => { const q = open(S), id = send(S, 'answer', { ask: q.x.id, opt: q.x.opts.some(o => o[0] === opt) ? opt : q.x.def }); quiet(S, q.x.id); SIM.step(S); return S.intentResults[id].result; };
const RIGHT = { who: 'a', what: 'b', arms: 'c', sit: 'a', bread: 'b', swap: 'c', go: 'd', name: 'a', feed: 'b', hush: 'c' };
const RIDDLE = { 'isle.sand': 'abc', 'isle.hall': 'abcd', 'isle.rite': 'abc' }; // the other answers do not hang on the words
// the shore, place by place; → the world as he leaves it
function shore(S, w, tol, take) {
  S = SIM.seaCross(S); assert.ok(S && S.sea.far, `${w}: берега нет`); same(copy(S), S, `${w}: чужой берег не сохраняется дословно`); let n = 0; const been = new Set();
  while (S.sea.st !== 'leaving' && n++ < 60) {
    const q = open(S); if (q) {
      const c = q.sc.c; if (process.env.PB && c.pb !== undefined && q.sc.key === 'isle.hearth' && c.inb) console.log('pb', c.pb.toFixed(2), 'wed', c.wed, c.kin); const { out } = tryAll(S, w), ok = RIGHT[c.ask], x = q.x; if (ok && out[ok] && out[ok].g && /^isle\.(sand|hall|rite)$/.test(q.sc.key)) {
        const sure = tol || c.sure; for (const o of x.opts) if (RIDDLE[q.sc.key].includes(o[0])) { const g = o[3]; if (sure) assert.ok(!g.odds, `${w}/${q.sc.key}:${o[0]}: понято, а сказано «${g.odds}»`); else assert.equal(g.odds, 'верно ли вы поняли', `${w}/${q.sc.key}:${o[0]}`); if (o[0] !== ok && out[o[0]].S.sea.guest) assert.ok(out[ok].S.sea.rel > out[o[0]].S.sea.rel || out[ok].S.sea.rel > 0.98, `${w}/${q.sc.key}: «${c.ask}»: верный ответ не лучше ${o[0]}`); }
        right++; if (c.tr) assert.ok(x.why.some(t => t.includes(c.tr)), `${w}/${q.sc.key}: переводчик молчит`); }
      answer(S, take[q.sc.key] || (q.sc.key === 'isle.part' ? 'a' : ok || x.opts[n % x.opts.length][0])); continue;
    }
    const V = SIM.seaView(S); assert.ok(V.far && V.words.n >= 0 && V.words.list.length === V.words.n, `${w}: слова`); for (const p of V.places) { clean(p.text, w); places[p.k] = (places[p.k] || 0) + 1; assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), `${w}: у места ${p.k} нет места`); }
    // (somebody may have died or gone that very night: then it is said in words)
    S.sea.left = Math.max(S.sea.left, 1); const p = V.places.find(p => !been.has(p.scene)); if (p) { been.add(p.scene); const r = order(S, { op: 'go', k: p.k }); if (!r.ok) { clean(r.why, w); assert.ok(++missed < 2 + isles, `${w}: ${p.k}: ${r.why}`); } else assert.ok(open(S), `${w}: ${p.k}: никто не вышел`); } else { S.sea.left = 0; order(S, { op: 'home' }); }
    if (n === 6) { const X = copy(S); quiet(X); const R = SIM.restore(SIM.serializeDay(X)); SIM.isleKeep(SIM.isleTexts(X, new Set())); SIM.step(R); SIM.step(X); same(R, X, `${w}: у рабочего потока другой день`); }
  }
  assert.equal(S.sea.st, 'leaving', `${w}: не отплыл`); const back = SIM.seaReturn(S); sober(back); assert.ok(!back.sea.guest); return back;
}
function sail(S, w, host) {
  SIM.seaStage(S, 'ready'); for (let d = 0; d < 400 && live(S); d++) { const v = SIM.seaView(S); if (!open(S) && !v.wait && (!v.no || /рук|од(ин|на|но)|пар/.test(v.no))) break; day(S); } if (!live(S)) return null; const a = S._a.get(S.hero.id), C = SIM.farOf(S).cast; a.wealth += 40; quiet(S); SIM.step(S); if (!live(S)) return null;
  const L = SIM.seaMates(S, a).filter(m => m.ok), h = L.find(m => C && m.id === C.here); if (host && !h) return null; if (host) assert.match(h.why, /дом/, `${w}: свой берег не зовёт`); const crew = [...(host ? [h] : []), ...L.filter(m => m !== h)].slice(0, 2); if (crew.length < 1) return null; for (const m of crew) order(S, { op: 'crew', id: m.id });
  const r = order(S, { op: 'sail', v: 18, to: 2 }); if (!r.ok) { clean(r.why, w); return null; } assert.equal(S.sea.trip.isle, 2, `${w}: не туда`); assert.equal(S.sea.trip.days, 4); let d = 0; while (live(S) && S.sea.st !== 'landing' && d++ < 24) day(S); return live(S) && S.sea.st === 'landing' ? S : null;
}
const land = S => { let d = 0; while (live(S) && S.sea.st !== 'calm' && !(open(S) && open(S).sc.key === 'sea.home') && d++ < 20) day(S); return live(S); };

for (let seed = +(process.env.SEED || 5000); isles < N && seed < 9000; seed += 77) {
  const S = SIM.newWorld(seed, {}); for (let d = 0; d < 480; d++) SIM.step(S); const w = `остров ${seed}`;
  const h = S.agents.filter(a => a.group && a.age > 19 && a.age < 32 && (S._g.get(a.group) || {}).home).sort((p, q) => S._g.get(q.group).members.length - S._g.get(p.group).members.length || p.id - q.id)[0]; if (!h) continue;
  SIM.setHero(S, h.id); send(S, 'decide', { on: true }); send(S, 'sea', { by: h.id, op: 'open' }); SIM.step(S); for (let d = 0; d < 20 && live(S); d++) day(S); if (!live(S)) continue; quiet(S); SIM.step(S);
  if (!SIM.farStage(S, 'cast')) continue; const I = SIM.farOf(S), C = I.cast, L = I.lang; isles++;
  { // 1
    const T = SIM.FAR_BOOK.map(q => SIM.farWord(L, q)), names = new Set([...S.agents, ...SIM.isleAt(S, I).agents].map(a => a.name.toLowerCase())); assert.equal(new Set(T).size, T.length, `${w}: два слова на одно лицо`); for (const t of T) { assert.match(t, /^[а-яё]{3,9}$/, `${w}: «${t}»`); assert.ok(!SIM.FAR_BOOK.includes(t) && !names.has(t), `${w}: «${t}» уже занято`); }
    const raw = '[дай|Дай] [хлеб|хлеба]. [друг|Друг]'; assert.ok(!/[Дд]ай|хлеб|[Дд]руг/.test(SIM.farHear({ ...L, words: {} }, raw)), 'чужое слышно по-нашему'); assert.equal(SIM.farHear({ ...L, words: { дай: 1, хлеб: 1, друг: 1 } }, raw), 'Дай хлеба. Друг'); assert.match(SIM.farHear({ ...L, words: { хлеб: 1 } }, raw), /^[А-ЯЁ][а-яё]+ хлеба\. [А-ЯЁ]/);
    for (const q of C.fam) assert.ok(SIM.isleAt(S, I)._a.has(q.id), `${w}: ждать некому`);
  }
  const at = id => SIM.isleAt(S, I)._a.has(id); assert.ok(at(C.id), `${w}: человек ещё не пропал дома`); // (he is taken from there when it is decided)
  const { out } = tryAll(S, w, (o, T) => { for (let d = 0; d < 3; d++) day(T); if (!live(T)) return; const J = SIM.farOf(T), q = J.cast, there = SIM.isleAt(T, J)._a.has(q.id), here = q.here && T._a.get(q.here); assert.ok(!T.guests && !T.sea.sail, `${w}:${o}: лодка без лодки не ушла`); assert.ok(!there, `${w}:${o}: он и здесь, и там`); if (o === 'd') assert.ok(q.st === 'lost' && !here); else if (here) { assert.equal(here.name, q.name); assert.equal(here.group === T._a.get(T.hero.id).group, o !== 'c', `${w}:${o}: живёт не там`); } });
  let T = out.a.S; for (let d = 0; d < 3; d++) day(T); assert.ok(SIM.farKnown(SIM.farOf(T).lang) >= 3, `${w}: ни слова`);
  { let d = 0, told = 0; const n0 = SIM.farKnown(SIM.farOf(T).lang); while (live(T) && !SIM.farOf(T).known && SIM.farOf(T).cast.st === 'here' && d++ < 420) { const q = open(T); if (q && q.sc.key === 'sea.tell') { told = 1; tryAll(T, w, (o, U) => assert.ok(SIM.farOf(U).known, `${w}: рассказал, а острова нет`)); answer(T, 'a'); assert.ok(SIM.farOf(T).vow); } else day(T); } if (!live(T) || SIM.farOf(T).cast.st !== 'here') { isles--; continue; } if (told) assert.ok(SIM.farKnown(SIM.farOf(T).lang) > n0 + 3, `${w}: не учит`); }
  assert.equal(SIM.seaView(T).isles.length, 2, `${w}: на карте не два берега`); const base = copy(T);
  { // 4–5: with him; he stays there
    const A = sail(copy(base), w, 1); if (A) { const cid = SIM.farOf(A).cast.here, H = shore(A, `${w}, с переводчиком`, 1, { 'isle.sand': 'g', 'isle.hearth': 'a', 'isle.hall': 'c' }), J = SIM.farOf(H), W = SIM.isleAt(H, J); assert.ok(J.visits === 1 && J.map.length > 100, `${w}: карта не нарисована`);
      if (J.cast.st === 'back') { home++; assert.ok(!H._a.has(cid), `${w}: остался там и вернулся сюда`); const boat = H.sea.trip.folk.some(p => p.id === J.cast.id); assert.equal(W._a.has(J.cast.id), !boat, `${w}: его нет ни дома, ни в лодке`); } else assert.ok(H._a.has(cid), `${w}: не остался и не вернулся`);
      if (land(H)) { const q = open(H); if (q) { tryAll(H, w); answer(H, q.x.def); } if (live(H) && J.cast.st === 'here') assert.ok(H._a.has(J.cast.here), `${w}: вернулся, но его нет`); if (live(H) && J.cast.st === 'back') { const B = sail(H, w, 0); if (B) shore(B, `${w}, второй раз`, 1, {}); } } }
  }
  { const A = sail(copy(base), w, 0); if (A) { const L2 = SIM.farOf(A).lang; L2.words = { вода: 1, хлеб: 1, имя: 1 }; const H = shore(A, `${w}, без переводчика`, 0, { 'isle.hearth': 'd' }); assert.ok(SIM.farKnown(SIM.farOf(H).lang) > 3, `${w}: ничему не научились`); if (land(H)) { quiet(H); const X = copy(H); SIM.step(X); SIM.step(H); same(X, H, `${w}: после сохранения всё пошло иначе`); } } }
  { const A = copy(base); quiet(A); SIM.step(A); if (live(A) && SIM.sailStage(A, 'seek')) { sought++; const host = SIM.farOf(A).cast.here; tryAll(A, w, (o, U) => { for (let d = 0; d < 4 && live(U); d++) day(U); if (!live(U)) return; const J = SIM.farOf(U), W = SIM.isleAt(U, J); assert.ok(!U.sea.sail && !U.guests, `${w}: ищущие не уплыли`); if (J.cast.st === 'back') assert.ok(!U._a.has(host) && W._a.has(J.cast.id), `${w}:${o}: уплыл не весь`); else assert.ok(U._a.has(host) || J.cast.st === 'dead', `${w}:${o}: пропал`); }); } }
}
assert.equal(isles, N, `островов только ${isles}`); assert.ok(right >= N * 2, `угадывать не давали: ${right}`); if (N > 1) for (const k of ['sail.drift', 'sea.tell', 'isle.sand', 'isle.hall', 'isle.hearth', 'isle.rite', 'isle.mute', 'isle.part', 'sail.seek']) assert.ok(seen[k], `сцены ${k} не было`);
console.log(`Чужой язык: ${isles} островов, ${answers} ответов, загадок ${right}, остались дома ${home}, искали ${sought}. Места: ${Object.entries(places).map(([k, n]) => `${k} ${n}`).join(', ')}. Сцены: ${Object.entries(seen).map(([k, n]) => `${k} ${n}`).join(', ')}`);
