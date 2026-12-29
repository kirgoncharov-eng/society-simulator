// «Тайны зимы» (58-scenes-secret): what the player found out in the winter against the chief comes back in the year after.
// node tools/secret-check.mjs [островов=6]
//   1. Real winters are played to the end: what is remembered is what the winter showed (nothing told aloud at the well,
//      nothing to one who gave up), and in the year after two or more of these stories come by themselves.
//   2. Every story is set in living villages, for a chief and for a neighbour, and every answer of it is given in a copy of
//      the world: grain is only moved, who «уйдёт» lives elsewhere, who «останется» stays, a wedding is a wedding, the
//      innocent pays only where the button says so; reading a question changes nothing; the texts are whole.
//   3. The informer's word is sometimes true and sometimes a lie, and the signs beside it are facts of the world.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { winterPlayers, die } from './winter-players.mjs';
const SIM = createRequire(import.meta.url)('../dist/sim.cjs'), N = +process.argv[2] || 6, BAD = /undefined|NaN|\[object|\{|\}|\?\||null| {2}|[а-яё]\(|\.\.|„[^“]*$/;
let n = 0, bad = 0, slipped = 0; const { play } = winterPlayers(SIM, s => { bad++; console.log('  ОШИБКА', s); }), seen = {}, voices = {}, tot = { winters: 0, known: 0, came: {}, years: 0, word: [0, 0] };
const copy = S => SIM.restore(SIM.serialize(S)), me = S => S._a.get(S.hero.id), vil = S => S._g.get(me(S).group), num = t => +t.replace(',', '.'), key = (S, x) => (SIM.heroScenes(S).open.find(s => s.id === x.scene) || {}).key || '';
const open = (S, k = 'secret.') => SIM.heroAsks(S).asks.find(x => x.k === 'scene' && key(S, x).startsWith(k));
const send = (S, x, opt) => { const id = `k${++n}`; assert.ok(SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind: 'answer', args: { ask: x.id, opt } })); return id; };
const say = (S, q, opt) => { const id = send(S, q, opt); SIM.step(S); const r = S.intentResults[id]; assert.ok(r && r.result && r.result.ok !== false, `ответ не принят: ${r && r.result && r.result.why}`); return S.hero.last1 && S.hero.last1.txt || r.result.said || r.result.text || ''; };
const live = (S, days, stop) => { for (let d = 0; d < days; d++) { const q = stop && stop(S); if (q) return q; for (const x of SIM.heroAsks(S).asks) send(S, x, x.def); SIM.step(S); if (S.hero.dead) return null; } return null; };
const grain = S => S.agents.reduce((s, a) => s + a.wealth, 0) + S.groups.reduce((s, g) => s + (g.dead ? 0 : g.treasury), 0);
const texts = q => [q.title, q.about, ...q.why, ...q.opts.flatMap(o => [o[1], o[2], ...(o[3] ? [...o[3].now, ...o[3].win, ...o[3].lose].map(x => x[0]) : [])])];
// the hero himself: «Лейол», but not «Лейол Младший», who is another man (58-nick), and not «Лейола»
const named = (S, t) => new RegExp(`(^|[^А-ЯЁа-яё])${me(S).name}(?![а-яё]| (Пришл|Младш|Старш|Тих|Горд|Упрям|Добр|Умел|Богат|Дальн|Друг)[а-я])`).test(t);
function look(S, q, at) {
  const w = SIM.serialize(S); SIM.heroAsks(S); SIM.heroScenes(S); assert.equal(SIM.serialize(S), w, `${at}: чтение вопроса изменило мир`);
  for (const t of texts(q)) assert.ok(t && !BAD.test(t), `${at}: «${t}»`);
  assert.ok(q.about && q.why.length >= 2 && q.opts.length >= 3, `${at}: мало сказано`); assert.ok(!q.why.some(t => named(S, t)), `${at}: о герое по имени`);
}
function answer(S0, q, opt, at) {
  const S = copy(S0), sc = SIM.heroScenes(S).open.find(s => s.id === q.scene), k = sc.key, o = q.opts.find(x => x[0] === opt), id = r => (sc.cast.find(c => c.role === r) || {}).id, g0 = vil(S).id, at2 = `${at} ${k}:${opt}`, m0 = S._a.get(id('m')), was = m0 && { w: m0.wealth };
  const before = copy(S0); SIM.step(before); if (SIM.heroScenes(before).done.some(x => x.id === sc.id && x.st === 'gone')) { slipped++; return before; } /* he left the village that very night: nobody to answer */ const drift = grain(before) - grain(S0), said = say(S, q, opt), m = S._a.get(id('m')), done = SIM.heroScenes(S).done.find(x => x.id === sc.id);
  assert.ok(said && !BAD.test(said) && !named(S, said), `${at2}: «${said}»`);
  const roll = done.roll, all = [...(o[3] ? o[3].now : []), ...(roll ? o[3][roll.win ? 'win' : 'lose'] : [])].map(x => x[0]), tag = opt + (roll ? (roll.win ? '+' : '-') : ''); (seen[k] || (seen[k] = {}))[tag] = ((seen[k] || {})[tag] || 0) + 1; (voices[k] || (voices[k] = new Set())).add(said);
  const wed = k === 'secret.affair' && (opt === 'e' || opt === 'f'); assert.ok(wed ? grain(S) - grain(S0) - drift < 1 && grain(S) - grain(S0) - drift > -14 : Math.abs(grain(S) - grain(S0) - drift) < 3.5, /* a wedding is eaten and drunk */ `${at2}: зерно появилось или пропало: ${(grain(S) - grain(S0) - drift).toFixed(1)}`);
  const gone = m && m.group !== g0; if (all.some(t => /уйд(ёт|ут) из деревни/.test(t))) assert.ok(gone && S._g.get(m.group), `${at2}: обещано «уйдёт», а живёт здесь`); else if (k !== 'secret.affair') assert.ok(!gone, `${at2}: ушёл, а на кнопке об этом ни слова`);
  const b = p => { const x = S._a.get(p); return x && x.bonds && x.bonds[S.hero.id] && x.bonds[S.hero.id][0]; }, by = t => sc.cast.find(c => c.name && t.startsWith(c.name) && !/[а-яё]/.test(t[c.name.length] || '')); // Армир is not Армирям
  for (const t of all) { const c = by(t); if (!c) continue; if (/станет врагом/.test(t)) assert.equal(b(c.id), 'enemy', `${at2}: ${t}`); if (/будет у вас в долгу/.test(t)) assert.equal(b(c.id), 'debt', `${at2}: ${t}`); if (/станет вам (другом|подругой)/.test(t)) assert.equal(b(c.id), 'friend', `${at2}: ${t}`); }
  const inn = all.map(t => t.match(/^в общий запас \+([\d,]+)/)).find(Boolean); if (inn) assert.ok(Math.abs(S._g.get(g0).treasury - before._g.get(g0).treasury - num(inn[1])) < 1.5, `${at2}: «${inn[0]}», а стало ${(S._g.get(g0).treasury - before._g.get(g0).treasury).toFixed(1)}`);
  if (/сыграют|поженятся/.test(o[2]) && (!roll || roll.win)) assert.equal(m.spouse, id('x'), `${at2}: свадьбы не было`);
  if (k === 'secret.leave' && (opt === 'c' || opt === 'a' && roll.win)) { live(S, 60); const z = S._a.get(m.id); assert.ok(!z || z.group === g0 || (z.bio || []).some(b => b[1] === 'marry' && S.tick - b[0] <= 61), `${at2}: остался, а через два месяца его нет`); }
  return S;
}
/* 1. real winters */
for (const seed of [6, 27, 1234, 900, 31, 555, 77, 4999].slice(0, N + 2)) {
  const S = SIM.newWorld(seed, {}); while (S.tick < 360 * 3 || S.tick % 360 !== (S.climate === 'north' ? 22 : 3)) SIM.step(S); const str = SIM.serialize(S);
  for (const g of S.groups.filter(x => x.home && !x.dead).slice(0, 3)) {
    const a = g.members.map(i => S._a.get(i)).filter(m => m && m.id !== g.leader && m.age >= 18 && m.age < 45).sort((p, q) => q.status - p.status)[0]; if (!a) continue;
    const T = SIM.restore(str); SIM.setHero(T, a.id); T.hero.decide = true; const c = SIM.winterCan(T); if (!c || !c.ok) continue;
    const v = play(T, { camp: 1 }, 'clever', die(seed + g.id), true); if (!v || !['win', 'loss'].includes(v.end.how)) continue;
    const K = T.hero.known || []; tot.winters++; tot.known += K.length; const P = T.hero.winter.P;
    assert.ok(K.some(q => q.k === 'ear') || P[T.hero.winter.ear].sUsed === 'told' || P[T.hero.winter.ear].lock, `${seed}/${g.id}: доносчик забыт`);
    for (const q of K) { assert.equal(P[q.m].sec.k, q.k, `${seed}/${g.id}: чужая тайна`); assert.ok(P[q.m].sUsed !== 'told', `${seed}/${g.id}: рассказанное при всех осталось тайной`); assert.equal(!!q.own, !!P[q.m].kS); }
    const t0 = T.tick; let came = 0; while (T.tick - t0 < 400 && !T.hero.dead) { const q = live(T, 400 - (T.tick - t0), open); if (!q) break; const k = key(T, q); look(T, q, `${seed}/${g.id} год после`); tot.came[k] = (tot.came[k] || 0) + 1; came++; say(T, q, q.opts[(T.tick + came) % q.opts.length][0]); if (T.hero.dead) break; }
    tot.years += came;
  }
}
console.log(`secret-check: зим ${tot.winters}, тайн запомнено ${tot.known}, историй в год после ${tot.years}: ${Object.entries(tot.came).map(([k, v]) => `${k.slice(7)} ${v}`).join(', ')}`);
assert.ok(tot.winters >= 6 && tot.years >= tot.winters * 1.2, 'после зимы тайны почти не возвращаются');
/* 2. every story, every answer */
const KINDS = ['leave', 'ear', 'word', 'theft', 'fire', 'hoard', 'affair'];
for (let i = 0, isl = 0; isl < N && i < N * 5; i++) {
  const seed = 5000 + 7919 * i, S0 = SIM.newWorld(seed, {}); for (let d = 0; d < 760; d++) SIM.step(S0);
  const g = S0.groups.filter(x => x.home && !x.dead && x.members.length >= 9 && x.leader).sort((p, q) => q.members.length - p.members.length)[0]; if (!g) continue; isl++;
  const folk = g.members.map(id => S0._a.get(id)).filter(a => a && a.age >= 18 && a.age < 50 && !a.captive && !a.thrall), L = S0._a.get(g.leader), other = folk.filter(a => a !== L).sort((p, q) => q.status - p.status || p.id - q.id);
  for (const lead of [1, 0]) for (const k of KINDS) for (const pass of [0, 1]) {
    if (k === 'word' && !lead) continue;
    const S = copy(S0), h = lead ? L.id : other[0].id; SIM.setHero(S, h); S.hero.decide = true; const a = S._a.get(h), G = S._g.get(g.id), cand = folk.map(m => S._a.get(m.id)).filter(m => m.id !== h && m.id !== L.id && m.id !== a.spouse).sort((p, q) => k === 'hoard' ? q.wealth - p.wealth || p.id - q.id : p.id - q.id); if (cand.length < 3) continue;
    let m = cand[pass % cand.length], x = 0;
    if (k === 'affair') { const free = m => !m.spouse, pair = cand.flatMap(p => cand.map(q => [p, q])).find(([p, q]) => p.sex !== q.sex && p.spouse !== q.id && !(p.mother && p.mother === q.mother) && (pass ? free(p) && free(q) : !free(p) && p.spouse !== h)); if (!pair && !pass) continue; if (pair) m = pair[0]; if (pair) x = pair[1].id; }
    if (k === 'affair' && pass) { const u = cand.slice(0, 40), p = u.find(z => z.sex === 'm'), q = u.find(z => z.sex === 'f' && !(z.mother && z.mother === (p || {}).mother)); if (!p || !q) continue; m = p; x = q.id; for (const z of [p, q]) { const w = z.spouse && S._a.get(z.spouse); if (w) w.spouse = null; z.spouse = null; } }
    if (k === 'theft') G.treasury = Math.max(G.treasury, 30); if (k === 'hoard') { m.wealth = Math.max(m.wealth, 14); const p = cand.find(o => o !== m && o.spouse !== m.id); if (p) p.wealth = 0.4; } if (k === 'fire') { for (const p of cand) p.wealth = Math.max(p.wealth, 4); }
    if (k === 'leave' && !pass) { const w = m.spouse && S._a.get(m.spouse); if (w) w.spouse = null; m.spouse = null; }
    a.wealth = pass && k === 'hoard' ? 4 : Math.max(a.wealth, 9); m.trust[h] = pass ? 0.5 : -0.1;
    if (k === 'word') { cand.forEach((p, j) => { if (p !== m) p.trust[h] = j % 2 ? 0.4 : -0.3; }); }
    S.hero.known = [{ k, m: m.id, x, own: pass, used: pass ? 'keep' : '', L: lead ? other[0].id : L.id, g: g.id, turned: pass, yes: pass, t0: S.tick + pass, due: S.tick, st: '' }];
    const q = live(S, 40, s => open(s, `secret.${k}`)); if (!q) continue; const at = `${seed} ${lead ? 'вождь' : 'сосед'} ${pass}`; look(S, q, `${at} ${k}`); assert.equal(S.hero.known[0].st, 'asked');
    const sc = S.scenes.open.find(s => s.key === `secret.${k}`);
    if (k === 'word') { tot.word[sc.c.true]++; const y = S._a.get(sc.cast.y); assert.equal((y.trust[h] || 0) < 0, !!sc.c.true, `${at}: донос и правда разошлись`); if (/тепло/.test(sc.c.mood)) assert.ok((y.trust[h] || 0) >= 0.3); if (/старый счёт/.test(sc.c.tie)) assert.ok(S._a.get(m.id).bonds[y.id]); }
    for (const o of q.opts) { const T = answer(S, q, o[0], at); if (k === 'ear' && o[0] === 'a') { assert.ok(T.hero.known.some(z => z.k === 'word'), `${at}: нанят, а новостей не ждать`); const q2 = live(T, 140, s => open(s, 'secret.word')); if (q2) { look(T, q2, `${at} новость`); tot.came.word2 = (tot.came.word2 || 0) + 1; } } }
  }
}
assert.ok(slipped <= 12, `уходят, не дождавшись ответа: ${slipped}`);
for (const k of KINDS) console.log(`  secret.${k}: ${Object.entries(seen[`secret.${k}`] || {}).map(([o, c]) => `${o} ${c}`).join(', ')}`);
console.log(`  донос: правда ${tot.word[1]}, ложь ${tot.word[0]}; нанятый доносчик вернулся с новостью ${tot.came.word2 || 0} раз`);
const WANT = { leave: 'a+ a- b c d', ear: 'a b+ b- c+ c- d e', word: 'a b c d e', theft: 'a b c+ c- d e f', fire: 'a b+ b- c d', hoard: 'a b c d e', affair: 'a b+ b- c+ c- d e f+ f-' };
for (const k in WANT) for (const t of WANT[k].split(' ')) if (N >= 6) assert.ok((seen[`secret.${k}`] || {})[t], `secret.${k}: ответ «${t}» ни разу не сыгран`);
if (N >= 6) assert.ok(tot.word[0] && tot.word[1], 'донос всегда одинаков'); assert.ok(tot.came.word2 > 0, 'нанятый доносчик не вернулся');
assert.equal(bad, 0); console.log('secret-check: ok');
