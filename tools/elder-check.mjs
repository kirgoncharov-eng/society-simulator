// «Старший на острове»: node tools/elder-check.mjs [islands=6] [--print]
// Heads of villages call the chiefs of the island and go round them in three ways: by the hints on the buttons, at random, not at all.
// 1. The circle ends in 60 to 75 days, whatever is answered; one who sits at home loses, one who reads the buttons mostly wins.
// 2. A button tells the truth: where a voice will stand after an answer (both ways of a risk) is where it stands the next day,
//    and the grain that leaves the common store is the grain that comes to the other village.
// 3. In one circle two chiefs do not ask the same; at the gathering no two of them give one reason in the same words.
// 4. The hero does walk there and back; while he is away nobody asks him anything else; nobody is left on the road afterwards.
// 5. The rival's next road is told beforehand, and he goes where it was told.
// 6. What was promised comes due: grain «after the gathering» stands in the register of words and is asked for.
// 7. A saved world goes on the same way; no text has a hole in it; one who is not a chief cannot call anybody.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs');
const N = +(process.argv.slice(2).find(x => /^\d+$/.test(x)) || 6), PRINT = process.argv.includes('--print');
const BAD = /undefined|NaN|\[object|[{}]|\?\||null| {2}|[а-яё]\(|:[^«»:]*:[^«»:]*:/, WAYS = ['wise', 'random', 'idle'], T = {}, seenKeys = {}; let truths = 0, walks = 0, grain = 0, debts = 0, paid = 0, moves = 0, stops = 0, talks = 0, circles = 0;
const roll = (S, k) => SIM.dramaRoll(S, `check:${k}`), texts = x => [x.title, x.about, ...x.why, ...x.opts.flatMap(o => [o[1], o[2], ...(o[3] ? [...o[3].now, ...o[3].win, ...o[3].lose].map(y => y[0]).concat(o[3].odds || []) : [])])];
const worth = o => { const g = o[3]; if (!g) return 0; const v = l => l.reduce((s, [t]) => s + (/: твёрдо за вас|старшим станете вы/.test(t) ? 2 : /: за вас|старших будет двое/.test(t) ? 1.2 : /: ещё не решил/.test(t) ? 0.4 : /склоняется к|: твёрдо за|старшим станет /.test(t) ? -2 : 0), 0);
  const p = /почти наверняка не/.test(g.odds) ? 0.08 : /почти наверняка/.test(g.odds) ? 0.92 : /скорее не/.test(g.odds) ? 0.3 : /скорее/.test(g.odds) ? 0.7 : 0.5; return v(g.now) + (g.odds ? p * v(g.win) + (1 - p) * v(g.lose) : 0); };
function chief(i) {
  const S = SIM.newWorld(5000 + 7919 * i, {}); while (S.tick < 720) SIM.step(S);
  const g = S.groups.filter(g => g.home && !g.dead && S._a.has(g.leader) && S._a.get(g.leader).age < 55).sort((x, y) => y.members.length - x.members.length || x.id - y.id)[0];
  if (!g) return null; SIM.setHero(S, g.leader); let n = 0;
  const send = (T, kind, args) => { const id = `e${++n}`; SIM.queueDayIntent(T, { id, day: T.tick, revision: 1, kind, args }); return id; };
  send(S, 'decide', { on: true }); SIM.step(S); return { S, send, g };
}
// where every voice stands, by the name of the chief
const stand = S => new Map(S.hero.elder.V.map(v => [SIM.personOf(S, v.id).name, SIM.elderLvl(S, S.hero.elder, v)]));
const total = S => S.groups.reduce((s, g) => s + (g.dead ? 0 : g.treasury), 0) + S.agents.reduce((s, a) => s + a.wealth, 0);
let lone = 0;
for (let i = 0; i < N; i++) {
  const first = chief(i); if (!first) continue; const { S: S0, send: send0 } = first;
  // nobody but a chief may call them
  { const Q = SIM.restore(SIM.serialize(S0)), b = Q.agents.find(a => a.group && a.age > 20 && a.id !== Q._g.get(a.group).leader && Q._g.get(a.group).home); if (b) { SIM.setHero(Q, b.id); send0(Q, 'decide', { on: true }); SIM.step(Q); const id = send0(Q, 'elder', { by: b.id }); SIM.step(Q); assert.equal(Q.intentResults[id].result.ok, false, `${S0.seed}: созвал не вождь`); } }
  let can = null; for (let d = 0; d < 700 && S0._a.has(S0.hero.id); d++) { can = SIM.elderCan(S0); if (can && can.ok) break; for (const x of SIM.heroAsks(S0).asks) send0(S0, 'answer', { ask: x.id, opt: x.def }); SIM.step(S0); }
  if (!can || !can.ok || !S0._a.has(S0.hero.id)) { lone++; continue; }
  const W0 = SIM.serialize(S0);
  for (const way of WAYS) {
    let S = SIM.restore(W0), n = 0; const send = (Q, kind, args) => { const id = `w${++n}`; SIM.queueDayIntent(Q, { id, day: Q.tick, revision: 1, kind, args }); return id; }, hero = S.hero.id, tag = `${S.seed} ${way}`;
    const idc = send(S, 'elder', { by: hero }); SIM.step(S); assert.ok(S.intentResults[idc].result.ok, `${tag}: ${S.intentResults[idc].result.why}`); const C0 = S.hero.elder, t0 = S.tick; circles++;
    const wants = C0.V.map(v => v.want); assert.equal(new Set(wants).size, wants.length, `${tag}: два вождя хотят одного: ${wants}`);
    assert.ok(C0.V.length >= 2 && C0.V.length <= 5 && !C0.V.some(v => v.g === C0.rg || v.g === C0.g)); if (way === WAYS[0] && PRINT) console.log('———', S.seed, wants.join(' '));
    const seen = new Set(); let told = null, saved = false, ok = true, lastTalk = -1, bothAt = -1;
    while (S.hero.elder.st !== 'end') {
      if (!S._a.has(hero) || S._g.get(S._a.get(hero).group)?.leader !== hero) { ok = false; break; }
      assert.ok(S.tick - t0 <= 75, `${tag}: сход тянется ${S.tick - t0} дней`);
      const a = S._a.get(hero), C = S.hero.elder, away = !!a.visit; let truth = null;
      for (const x of SIM.heroAsks(S).asks) {
        if (seen.has(x.id)) continue; seen.add(x.id); const z = SIM.heroScenes(S).open.find(s => s.id === x.scene), el = z && z.key.startsWith('elder.');
        assert.ok(!(away && z && !el), `${tag}: герой в дороге, а его спрашивают «${x.title}»`);
        if (!el) { send(S, 'answer', { ask: x.id, opt: x.def }); continue; }
        if (z.key !== 'elder.go' && z.g !== C.g && a.visit) { assert.ok(a.visit.t0 !== lastTalk || z.key === 'elder.both' || bothAt === a.visit.t0, `${tag}: второй разговор за один приход: ${x.title}`); lastTalk = a.visit.t0; if (z.key === 'elder.both') bothAt = a.visit.t0; }
        stops++; seenKeys[z.key] = (seenKeys[z.key] || 0) + 1; for (const s of texts(x)) assert.ok(typeof s === 'string' && s && !BAD.test(s), `${tag} ${z.key}: «${s}»`);
        const ks = x.opts.map(o => o[0]); let opt = x.def;
        if (z.key === 'elder.go') {
          const to = S.scenes.open.find(q => q.id === x.scene).c.to, w = to.map((r, k) => { const v = C.V.find(v => v.g === r.g); return [way === 'random' ? roll(S, `go${S.tick}:${r.g}`) : [1, 2.5, 3, 2, 0][v.lvl + 2] + (v.seen === undefined ? 1.5 : 0), k]; }).sort((p, q) => q[0] - p[0])[0];
          opt = way === 'idle' ? 'h' : 'abcde'[w[1]];
        } else if (way !== 'idle') { talks++; opt = way === 'random' ? ks[Math.floor(roll(S, x.id) * ks.length)] : x.opts.map(o => [worth(o), o[0]]).sort((p, q) => q[0] - p[0])[0][1]; }
        const o = x.opts.find(q => q[0] === opt); if (PRINT && way === 'wise') console.log(S.tick, z.key, x.title, '→', o[1]);
        truth = { key: z.key, o, id: send(S, 'answer', { ask: x.id, opt }), P: way === 'idle' ? null : SIM.restore(SIM.serialize(S)), x };
      }
      // the same day without the answer, on a copy: what is different is what the answer has done
      const nx = C.next && C.next.g, mv = S.hero.lifeId || 0; SIM.step(S); if (S.hero.elder.st === 'end' && !truth) break;
      if (truth) {
        const r = S.intentResults[truth.id].result; assert.ok(r && r.ok && !BAD.test(r.said), `${tag} ${truth.key}: ${r && (r.said || r.why)}`);
        const sc = S.scenes.done.find(q => q.ask === truth.x.id), g3 = truth.o[3];
        if (g3 && !['elder.meet', 'elder.turn', 'elder.tie', 'elder.won', 'elder.lost'].includes(truth.key)) {
          const now = stand(S), said = [...g3.now, ...(sc && sc.roll ? (sc.roll.win ? g3.win : g3.lose) : [])];
          for (const [t] of said) { const m = t.match(/^([А-ЯЁ][а-яё-]+): (.+)$/); if (m && now.has(m[1])) { truths++; const v = now.get(m[1]), rival = S.hero.elder.V.find(v => SIM.personOf(S, v.id).name === m[1]).by.some(b => b.t === S.tick || b.t === S.tick - 1); assert.ok(v === m[2] || rival, `${tag} ${truth.key} ${truth.o[0]}: обещано «${t}», а стало «${v}»`); } }
        }
        if (truth.P) { const P = truth.P; P.dayIntents = (P.dayIntents || []).filter(d => d.id !== truth.id); SIM.step(P); const spend = g3 && g3.now.find(([t]) => /^из общего запаса −/.test(t)); assert.ok(Math.abs(total(S) - total(P)) < 0.6, `${tag} ${truth.key}: зерна в мире стало на ${(total(S) - total(P)).toFixed(1)}`);
          if (spend) { grain++; const v = parseFloat(spend[0].match(/−([\d,]+)/)[1].replace(',', '.')), d = P._g.get(C0.g).treasury - S._g.get(C0.g).treasury; assert.ok(Math.abs(d - v) < 0.6, `${tag} ${truth.key}: сказано −${v}, ушло ${d.toFixed(1)}`); } }
        if (truth.key === 'elder.won' || truth.key === 'elder.lost') { const L = truth.x.why.filter(w => /: «/.test(w)).map(w => w.replace(/^[^:]+: /, '')); assert.equal(new Set(L).size, L.length, `${tag}: двое сказали одно и то же: ${L.join(' | ')}`); }
      }
      for (let id = mv - 1; id >= (S.hero.lifeId || 0); id--) { const m = S.hero.mem[id]; assert.ok(!BAD.test(m.you || m.text), m.you); if (/ (вышел|вышла) в «/.test(m.you || '')) { moves++; const q = S._g.get(nx); assert.ok(q && m.you.includes(`«${q.name}»`), `${tag}: соперник пошёл не туда, куда собирался: ${m.you}`); } }
      const b = S._a.get(hero); if (b && b.visit && b.visit.at === S.tick) { walks++; const q = S._g.get(b.visit.g); assert.ok(Math.hypot(b.x - q.home.x, b.y - q.home.y) < 60, `${tag}: «в гостях», а сам в другом месте`); }
      if (way === 'wise' && !saved && S.tick - t0 > 25) { saved = true; const A = SIM.restore(SIM.serialize(S)); told = A; }
      if (told && told.tick < S.tick && way === 'wise' && S.tick - t0 < 40) { /* the copy lives its own days below */ }
    }
    if (told) { const A = told, B = SIM.restore(SIM.serialize(told)); for (let d = 0; d < 20; d++) { SIM.step(A); SIM.step(B); } assert.equal(SIM.serialize(A), SIM.serialize(B), `${tag}: после загрузки мир пошёл иначе`); }
    if (!ok) { (T[way] || (T[way] = {})).lostSeat = (T[way].lostSeat || 0) + 1; continue; }
    const C = S.hero.elder, how = C.how; (T[way] || (T[way] = {}))[how] = (T[way][how] || 0) + 1; if (PRINT) console.log(tag, how, C.res);
    assert.ok(how === 'off' || S.tick - t0 >= 58, `${tag}: сход раньше срока`); if (how !== 'off' && how !== 'none') assert.equal(S.hero.head.who, how);
    const L = C.debts.filter(d => d.o); debts += L.length; for (const d of L) assert.ok(S.oaths.some(o => o.id === d.o && o.k === 'barn' && o.st === 'open'), `${tag}: обещанное зерно не записано`);
    // the years after: everybody is at home again, and what was promised is asked for
    for (let d = 0; d < 60 && S._a.has(hero); d++) { for (const x of SIM.heroAsks(S).asks) if (!seen.has(x.id)) { seen.add(x.id); const z = SIM.heroScenes(S).open.find(s => s.id === x.scene); if (z && z.key.startsWith('elder.')) for (const s of texts(x)) assert.ok(typeof s === 'string' && s && !BAD.test(s), `${tag} ${z.key}: «${s}»`); if (z && z.key === 'elder.debt') paid++; send(S, 'answer', { ask: x.id, opt: z && z.key === 'elder.debt' ? x.opts[0][0] : x.def }); } SIM.step(S); if (d === 30) assert.ok(!(S.visits || []).length, `${tag}: через месяц после схода кто-то ещё в дороге`); }
  }
}
const share = (w, ks) => { const t = T[w] || {}, all = Object.values(t).reduce((s, x) => s + x, 0) - (t.lostSeat || 0) - (t.off || 0); return all ? ks.reduce((s, k) => s + (t[k] || 0), 0) / all : 0; };
console.log(`elder: сходов ${circles} (островов без схода ${lone}); по подсказкам ${JSON.stringify(T.wise)}, наугад ${JSON.stringify(T.random)}, сидя дома ${JSON.stringify(T.idle)}; сверено обещаний на кнопках ${truths}, отдач зерна ${grain}, дорог ${walks}, выходов соперника ${moves}, обещаний зерна ${debts} (спрошено ${paid}); остановок на сход ${(stops / Math.max(1, circles)).toFixed(1)}`);
if (PRINT) console.log(seenKeys);
assert.ok(share('wise', ['me', 'both']) >= 0.6, 'по подсказкам на кнопках старшим почти не стать'); assert.ok(share('idle', ['me', 'both']) <= 0.25, 'старшим становятся, сидя дома'); assert.ok(share('wise', ['me', 'both']) > share('random', ['me']) || N < 5, 'думать не выгоднее, чем отвечать наугад');
assert.ok(truths > 10 && walks > 10 && moves > 5 && grain > 1, 'проверено слишком мало');
