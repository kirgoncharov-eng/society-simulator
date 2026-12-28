// «Зима против вождя» (58-winter-camp, docs/ONE_WINTER.md): the scheme of «Одна зима» in the lives of the campaign.
// Random neighbours of random chiefs in several worlds and years play it by different manners. Checked: a refusal says why;
// asking changes nothing in the world; what the page promises is what the winter begins with; it can be won and lost in
// every kind of winter; the kinds change; the end is real: the winner is the chief and his promises are words with a term
// that can be kept, the loser with friends founds a village that stands, a hopeless loser is driven out, a quitter is not.
// Usage: node tools/winter-camp-check.mjs [seeds]   (about a minute)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { winterPlayers, die } from './winter-players.mjs';
const SIM = createRequire(import.meta.url)(fileURLToPath(new URL('../dist/sim.cjs', import.meta.url)));
const SEEDS = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [6, 27, 12910, 555, 1234, 4999, 77, 31, 900], NAMES = ['clever', 'honest', 'tongue', 'liar'];
let bad = 0; const fail = s => { if (bad++ < 12) console.log('  ОШИБКА', s); };
const { play } = winterPlayers(SIM, fail), broken = t => /undefined|NaN|\{[а-яA-Z]|\[[а-яА-Я]+\||<[а-я]+\|/.test(t);
const run = (S, n) => { for (let i = 0; i < n; i++) SIM.step(S); }, spring = (S, st) => (S.oaths || []).filter(o => o.k === 'spring' && (!st || o.st === st));
const rate = {}, kinds = {}, no = {}, end = {}, add = (m, k, win) => { const x = m[k] || (m[k] = [0, 0]); x[0]++; x[1] += win; };
let said = 0, tried = 0, held = 0, kept = 0, homes = 0, splits = 0, wins = 0, words = 0;
for (const seed of SEEDS) {
  const S = SIM.newWorld(seed, {});
  while (S.tick < 360 * 9) {
    SIM.step(S); if (S.tick % 360 !== (S.climate === 'north' ? 22 : 3) || S.tick < 360) continue;
    const y = Math.floor(S.tick / 360), str = SIM.serialize(S);
    for (const g of S.groups) {
      if (!g.home || g.dead) continue;
      const can = g.members.map(i => S._a.get(i)).filter(m => m && m.id !== g.leader && m.age >= 16 && m.age < 55); if (!can.length || (g.id + y) % 3 === 0) continue;
      const a = can[(seed + g.id + y) % can.length], T = SIM.restore(str), name = NAMES[(g.id + y) % 4], at = `${seed}/${g.id}/${a.id}, год ${y}`;
      SIM.setHero(T, a.id); T.hero.decide = true;
      const was = SIM.serialize(T), c = SIM.winterCan(T); if (!c) { fail(`${at}: о зиме нечего сказать`); continue; }
      if (SIM.serialize(T) !== was) fail(`${at}: вопрос «можно ли?» изменил мир`);
      if (broken(JSON.stringify(c))) fail(`${at}: сломанная строка на странице: ${JSON.stringify(c).slice(0, 300)}`);
      if (!c.ok) { if (!c.why) fail(`${at}: отказ без причины`); if (SIM.winterBegin(T).ok) fail(`${at}: зима началась, хотя нельзя`); const k = c.why.replace(/[А-ЯЁ][а-яё]+/g, 'Х').replace(/\d+/g, 'N'); no[k] = (no[k] || 0) + 1; continue; }
      // another word of his with a near term must not be broken by a winter he cannot leave
      if ((g.id + y) % 5 === 0) { const b = can.find(m => m !== a); if (b) { T.oaths = [{ id: 1, k: 'grain', by: a.id, to: b.id, what: { v: 1 }, wit: [], t: T.tick, due: T.tick + 12, st: 'open', inh: 'heir' }]; T.oathId = 1; } }
      // a neighbour's question that waits aside does not hold the winter up and is still there after it
      const other = can.find(m => m !== a), ASK = { id: 900001, k: 'lodge', side: true, t: T.tick, until: T.tick + 9, title: 'Проверка: просьба сбоку', why: [], def: 'b', opts: [['a', 'Да', ''], ['b', 'Нет', '']], who: (other || a).id };
      { const Q = SIM.restore(SIM.serialize(T)); (Q.hero.asks ||= []).push({ ...ASK }); if (!SIM.winterBegin(Q).ok) fail(`${at}: просьба сбоку не пустила зиму`); else { if ((Q.hero.asks || []).length) fail(`${at}: просьбы не убраны на время зимы`); SIM.winterQuit(Q); const b = (Q.hero.asks || []).find(x => x.id === ASK.id); if (!b || b.until <= Q.tick) fail(`${at}: просьба сбоку пропала за зиму`); else held++; } }
      // «Хлеба мало» is said only where the bread of the whole village does not last till the warm days, counted by mouths
      if (c.kind.key === 'hungry') { const q = T._g.get(g.id), ms = q.members.map(i => T._a.get(i)).filter(Boolean), have = q.treasury + ms.reduce((s, m) => s + Math.max(0, m.wealth), 0); if (have > ms.length * 0.033 * 200) fail(`${at}: «хлеба мало», а его ${Math.round(have)} мер на ${ms.length}`); }
      const P = SIM.restore(SIM.serialize(T)); SIM.winterBegin(P); const v0 = SIM.winterView(P);
      if (v0.need !== c.need || v0.of !== c.of || v0.for !== c.start || v0.grain !== c.grain || v0.kind.key !== c.kind.key) fail(`${at}: на странице одно, а зима другая`);
      const v = play(T, { camp: 1 }, name, die(seed * 31 + g.id * 7 + y), true); if (!v) continue;
      const e = v.end, me = T._a.get(a.id), G = me && T._g.get(me.group), win = e.how === 'win'; add(rate, name, win); add(kinds, c.kind.key, win); end[e.split ? 'loss, увести' : e.exiled ? 'loss, изгнан' : e.how] = (end[e.split ? 'loss, увести' : e.exiled ? 'loss, изгнан' : e.how] || 0) + 1;
      if ((T.oaths || []).some(o => o.k === 'grain' && o.id === 1 && o.st === 'broken')) fail(`${at}: за зиму нарушилось другое слово героя`);
      if (T.hero.winters.at(-1).how !== e.how) fail(`${at}: зима не записана в жизни героя`);
      if (e.how === 'dead' || e.how === 'gone') continue;
      if (win) {
        wins++; if (!G || G.leader !== a.id) fail(`${at}: победил, а вождь другой`);
        const w = spring(T, 'open'); words += w.length; const lent = (T.oaths || []).filter(o => o.k === 'grain' && o.t === T.tick && o.by === a.id).length; if (w.length + lent !== e.promised.length || lent !== (e.loans || []).length) fail(`${at}: обещано ${e.promised.length}, а слов ${w.length} и займов ${lent}`);
        for (const o of w) { if (broken(SIM.heroOaths(T).given ? JSON.stringify(SIM.heroOaths(T)) : '')) fail(`${at}: сломанное слово`); if (!['seat', 'land'].includes(o.what.w)) continue; SIM.queueDayIntent(T, { id: `k${o.id}`, day: T.tick, revision: 1, kind: 'oathkeep', args: { by: a.id, to: o.to, id: o.id } }); SIM.step(T); if (o.st === 'kept') kept++; else if (!/занято/.test(JSON.stringify(T.intentResults[`k${o.id}`]))) fail(`${at}: обещание ${o.what.w} не исполняется: ${JSON.stringify(T.intentResults[`k${o.id}`])}`); }
        // what is not kept by the term is broken, and peace is kept by itself
        if (w.length) { run(T, 95); for (const o of w) if (o.st === 'open') fail(`${at}: срок обещания прошёл, а оно висит`); }
      } else if (e.how === 'loss') {
        if (G && G.leader === a.id) fail(`${at}: проиграл, а вождь`);
        // what the great gathering has decided is not undone by one button in the same spring, however many stand with him
        if (G && !e.exiled) { const Q = SIM.restore(SIM.serialize(T)); for (const i of G.members) if (i !== a.id && i !== G.leader) { const m = Q._a.get(i); m.trust[a.id] = 1; m.trust[G.leader] = -1; m.patron = null; }
          const A = SIM.heroAim(Q, 'power'), P1 = SIM.heroPower(Q); tried++; if (P1.frac > P1.need) said++; if (!P1.cool || !/сход уже решил/.test(P1.coolWhy)) fail(`${at}: проиграл сход, а спор за место открыт`);
          if (A.acts.some(x => x.cmd === 'challenge') || /можно и не ждать/.test(A.note || '')) fail(`${at}: проиграл сход, а «Моё дело» зовёт выйти против вождя`);
          SIM.queueDayIntent(Q, { id: 'again', day: Q.tick, revision: 1, kind: 'challenge', args: { by: a.id } }); SIM.step(Q); const r = (Q.intentResults.again || {}).result; if (!r || r.ok) fail(`${at}: проиграл сход и сверг вождя кнопкой`);
          const w = Q.hero.winters.at(-1); Q.tick = w.t + 331; if (/сход уже решил/.test((SIM.heroPower(Q) || {}).coolWhy || '')) fail(`${at}: через год сход всё ещё «уже решил»`); }
        if (e.split) { splits++; const q = SIM.winterSplit(T); if (!q.ok) { fail(`${at}: увести своих не вышло: ${q.why}`); continue; } if (SIM.winterSplit(T).ok) fail(`${at}: увёл дважды`); if (splits % 3 === 0) { run(T, 75); const o = T._g.get(q.g); homes += !!(o && o.home); } else homes++; }
        else if (e.exiled && G) fail(`${at}: изгнан, а живёт в деревне`);
      }
    }
  }
}
// thinking better of it
{ const S = SIM.newWorld(6, {}); run(S, 1111); const T = S; SIM.setHero(T, 37); T.hero.decide = true; const q = SIM.winterBegin(T); if (!q.ok) fail(`зима не началась: ${q.why}`); const L = SIM.winterView(T).L, r = SIM.winterQuit(T), g = T._g.get(T._a.get(37).group);
  if (!r.ok || SIM.winterView(T).end.how !== 'quit' || g.leader !== L) fail('отступиться не вышло'); if (SIM.winterQuit(T).ok) fail('отступился дважды');
  if (SIM.winterView(T).end.hid.length) fail('отступился — и узнал чужие тайны'); if (SIM.winterBegin(T).ok || !/уже пробовали/.test(SIM.winterCan(T).why)) fail('две зимы за одну зиму');
  run(T, 330); const c = SIM.winterCan(T); if (c && c.kind && c.kind.key === T.hero.winters[0].kind) fail('две одинаковые зимы подряд'); }
// the insult remembers what was between them: a friend, an old foe, a debt, a night by the river; the page and the table say the same
{ const S = SIM.newWorld(6, {}); run(S, 1111); SIM.setHero(S, 37); S.hero.decide = true; const str = SIM.serialize(S), told = new Set();
  const calm = T => { const g = T._g.get(T._a.get(T.hero.id).group); g.take = 0.1; g.tyr = null; g.lostT = 0; g.lord = null; g.treasury += 400; for (const id of g.members) T._a.get(id).res = 0; };
  const put = (p, q, k) => { p.bonds = p.bonds || {}; if (k) p.bonds[q.id] = [k, 1000, 0.6]; else delete p.bonds[q.id]; };
  for (const [key, mine, his, river] of [['friend', 'friend', 'friend'], ['foe', '', 'enemy'], ['owe', 'debt', ''], ['debt', '', 'debt'], ['river', '', 'friend', 1]]) for (const [x, y] of ['mf', 'fm']) {
    const T = SIM.restore(str), a = T._a.get(37), L = T._a.get(T._g.get(a.group).leader); a.sex = x; L.sex = y; put(a, L, mine); put(L, a, his); if (river) T.hero.river = { by: a.id, id: L.id, t: T.tick - 300 };
    if (key === 'friend') calm(T);
    const c = SIM.winterCan(T); if (!c || c.wkey !== key) { fail(`повод «${key}»: выбран «${c && c.wkey}»`); continue; } if (broken(c.told) || !c.told.includes(L.name.slice(0, 3))) fail(`повод «${key}»: ${c.told}`); told.add(c.told);
    const r = SIM.winterBegin(T); if (!r.ok || SIM.winterView(T).why !== c.told) fail(`повод «${key}» на столе другой`);
  }
  if (told.size !== 10) fail(`поводы повторяются: ${told.size} из 10`); }
// the cause is never made up: whoever presses the button is told only what is so in his village that very day; a strip by
// the brook, a seat by the fire or a raid nobody has heard of are the short game's, not his. What the chief offered he gives
{ const why = {}, share = [0, 0]; for (const seed of [6, 27, 555, 77, 900, 1234]) { const S = SIM.newWorld(seed, {}); for (const day of [743, 1463, 2543]) { run(S, day - S.tick); const str = SIM.serialize(S); for (const g0 of S.groups) { if (!g0.home || g0.dead) continue; for (const id of g0.members.filter(i => i !== g0.leader && S._a.get(i).age > 20).slice(0, 3)) {
  const T = SIM.restore(str); SIM.setHero(T, id); T.hero.decide = true; const c = SIM.winterCan(T); if (!c || !c.told) continue; const g = T._g.get(g0.id), a = T._a.get(id), L = T._a.get(g.leader), at = `${seed}/${g.id}/${id} д${day}`, k = c.wkey, b = (p, q) => ((p.bonds || {})[q.id] || [])[0], ill = x => x === 'enemy' || x === 'rival'; why[k] = (why[k] || 0) + 1;
    if (broken(c.told) || /полос|набег|меня\b/.test(c.told)) fail(`${at}: повод выдуман: ${c.told}`);
    const so = { foe: ill(b(a, L)) || ill(b(L, a)), owe: b(a, L) === 'debt', debt: b(L, a) === 'debt', friend: ['friend', 'sworn'].some(q => q === b(a, L) || q === b(L, a)), river: !!T.hero.river, gone: true, tyr: g.tyr && g.tyr.L === L.id, share: g.take > 0.18 && c.told.includes(['', '', 'две', 'три', 'четыре', 'пять', 'шесть'][Math.min(6, Math.max(2, Math.round(g.take * 10)))]),
      sore: g.members.map(i => T._a.get(i)).filter(m => m && m !== a && m !== L && m.res > 0.55).filter(m => c.told.includes(m.name)).length >= 2, lost: g.lostT && T.tick - g.lostT < 1080 && (g.since || 0) < g.lostT, lord: g.lord && c.told.includes(T._g.get(g.lord).name), lean: c.kind.key === 'hungry' || /Хлеба до весны/.test(c.told), own: !ill(b(a, L)) && !(g.take > 0.18) }[k];
    if (!so) fail(`${at}: повод «${k}» не из жизни: ${c.told}`);
    if (k === 'share' && c.ok && share[0] < 6) { SIM.winterBegin(T); const W = T.hero.winter, t0 = g.take; W.ev = { k: 'offer', who: 0 }; W.ph = 'event'; const r = SIM.winterAct(T, { op: 'sell' }); share[0]++; if (r.ok && g.take < t0 * 0.7 + 0.01) share[1]++; }
  } } } }
  console.log(`поводы: ${JSON.stringify(why)}; уступил и убавил долю ${share[1]} из ${share[0]}`); if (Object.keys(why).length < 4 || !why.own) fail('поводы не проверены'); if (share[1] !== share[0]) fail('обещал убавить долю и не убавил'); }
// grain borrowed in a hungry winter is owed in spring, whoever won
{ let owed = 0; for (const seed of [6, 27, 555]) { const S = SIM.newWorld(seed, {}); run(S, 1111); for (const g of S.groups) { const id = g.home && !g.dead && g.members.find(i => i !== g.leader && S._a.get(i).age > 20); if (!id) continue;
  const T = SIM.restore(SIM.serialize(S)); SIM.setHero(T, id); T.hero.decide = true; const c = SIM.winterCan(T); if (!c || !c.ok) continue; SIM.winterBegin(T); T.hero.winter.kind = 'hungry';
  const p = SIM.winterView(T).people.find(x => x.acts.some(q => q.op === 'lend')); if (!p) continue; const r = SIM.winterAct(T, { op: 'lend', to: p.id }); if (!r.ok) { fail(`заём: ${r.why}`); continue; }
  SIM.winterQuit(T); const o = (T.oaths || []).filter(q => q.k === 'grain' && q.by === id && q.to === p.id && q.st === 'open'); if (o.length !== 1 || !(o[0].due > T.tick)) fail(`${seed}: занятое зимой зерно забыто`); if (!SIM.winterView(T).end.promised.some(t => t.startsWith(p.name))) fail(`${seed}: о долге не сказано в конце зимы`); owed++; } }
  if (!owed) fail('заём не проверен'); }
// people are what they are: the temper shown at one table is the same at the next, though others sit there; who says he has
// no bread till spring has none, or hides it; the rich, the debtor and the wronged ask for their own; the chief offers
// what the quarrel was about
{ const C = { men: 0, again: 0, bread: 0, full: 0, liar: 0, just: 0, foe: 0, offer: 0 };
  for (const seed of [6, 27, 555, 77, 900]) { const S = SIM.newWorld(seed, {}); run(S, 1111); for (const g of S.groups) { const id = g.home && !g.dead && g.members.find(i => i !== g.leader && S._a.get(i).age > 20); if (!id) continue;
    const T = SIM.restore(SIM.serialize(S)); SIM.setHero(T, id); T.hero.decide = true; const at = `${seed}/${g.id}`; const nine = SIM.nineBegin(T, {}).ok ? Object.fromEntries(SIM.nineView(T).people.map(p => [p.id, p.temper])) : {}; if (T.hero.nine) SIM.nineQuit(T);
    const c = SIM.winterCan(T); if (!c || !c.ok) continue; SIM.winterBegin(T); const W = T.hero.winter, V = SIM.winterView(T);
    for (const p of V.people) { C.men++; if (nine[p.id]) { C.again++; if (nine[p.id] !== p.temper) fail(`${at}: ${p.name} был «${nine[p.id]}», стал «${p.temper}»`); } }
    for (const i in W.P) { const p = W.P[i], m = T._a.get(+i), hid = p.sec && p.sec.k === 'hoard'; if (p.lock) continue; if (hid && m.wealth < 8) fail(`${at}: ${m.name} прячет шесть мешков, а зерна ${m.wealth.toFixed(1)}`);
      if (p.w === 'bread') { C.bread++; if (p.full) C.full++; else if (hid) C.liar++; else if (m.wealth >= 8) fail(`${at}: ${m.name} жалуется на голод, а зерна ${m.wealth.toFixed(1)}`); if (Object.values(W.P).some(q => !q.lock && q.w !== 'bread' && q !== p && T._a.get(+Object.keys(W.P).find(k => W.P[k] === q)).wealth < m.wealth - 0.01 && !(T._a.get(+Object.keys(W.P).find(k => W.P[k] === q)).debt > 0))) fail(`${at}: хлеба просит не самый бедный: ${m.name}`); }
      if (p.w === 'just') { C.just++; const e = (m.bonds || {})[p.wx]; if (e && ['enemy', 'rival'].includes(e[0])) C.foe++; if (p.wx === +i || !p.wx) fail(`${at}: обидчик не назван`); } }
    W.ev = { k: 'offer', who: 0 }; W.ph = 'event'; const t = SIM.winterView(T).event.text, want = { foe: 'Старое забудем', friend: 'друзья', owe: 'Место у огня', debt: 'Место у огня', river: 'Место у огня', gone: 'кто ушёл', share: 'долю я убавлю', tyr: 'В голод', sore: 'помирюсь', lost: 'Про войну', lord: 'Насчёт дани', lean: 'Хлеб будем делить', own: 'будут слушать' }[W.why]; C.offer++; if (!t.includes(want)) fail(`${at}: повод «${W.why}», а вождь предлагает: ${t}`); } }
  console.log(`люди: ${JSON.stringify(C)}`); if (C.again < 6 || !C.full || !C.bread) fail('нрав и желания не проверены'); }
const show = m => Object.entries(m).map(([k, [n, w]]) => `${k} ${Math.round(100 * w / n)}% (${n})`).join(', '), N = Object.values(rate).reduce((s, x) => s + x[0], 0), W = Object.values(rate).reduce((s, x) => s + x[1], 0);
console.log(`зим ${N}, побед ${Math.round(100 * W / N)}%: ${show(rate)}`); console.log(`по видам: ${show(kinds)}`);
console.log(`концы: ${Object.entries(end).map(([k, n]) => `${k} ${n}`).join(', ')}; обещаний у ${wins} победителей ${words}, исполнено ${kept}; увели своих ${splits}, осели ${homes}; просьб дождались конца зимы ${held}`);
console.log('отказы: ' + Object.entries(no).sort((p, q) => q[1] - p[1]).slice(0, 6).map(([k, n]) => `${k} ${n}`).join(' | '));
console.log(`после проигранного схода: пробовали выйти ${tried}, из них с большинством ${said}, вышло 0`); if (said < 10) fail('выход после проигранного схода не проверен');
if (held < 50) fail('просьбы сбоку почти не проверены'); if (N < 100) fail('зим слишком мало для вывода'); if (W / N < 0.35 || W / N > 0.75) fail('думающий игрок побеждает слишком редко или слишком часто');
{ // the chief's place is nobody's aim until he has reached for it: a neighbour at peace with the chief is not called, and it is his last tab
  let calm = 0, foe = 0; for (const seed of [6, 27, 555]) { const S = SIM.newWorld(seed, {}); run(S, 1111); const str = SIM.serialize(S);
    for (const g of S.groups) { const id = g.home && !g.dead && g.members.find(i => i !== g.leader && S._a.get(i).age > 20 && S._a.get(i).spouse !== g.leader); if (!id) continue; const T = SIM.restore(str); SIM.setHero(T, id); T.hero.decide = true; const a = T._a.get(id), L = T._a.get(g.leader), at = `${seed}/${g.id}/${id}`;
      if (a.bonds) delete a.bonds[L.id]; if (L.bonds) delete L.bonds[id]; const c = SIM.winterCan(T); if (!c || !c.fit || !('call' in c) || c.wkey === 'gone') continue; calm++; if (c.call) fail(`${at}: мирного соседа зовут против вождя`);
      const A = SIM.heroAim(T); if (A.key === 'power') fail(`${at}: место вождя стоит целью, хотя игрок его не выбирал`); if (A.open.at(-1).key !== 'power') fail(`${at}: до места вождя не добраться: ${A.open.map(o => o.key)}`); if (SIM.heroAim(T, 'power').key !== 'power') fail(`${at}: вкладка «Место вождя» не открывается`);
      T.hero.aim = 'power'; if (!SIM.winterCan(T).call || SIM.heroAim(T, 'power').key !== 'power') fail(`${at}: выбрал место вождя, а игра не зовёт`); delete T.hero.aim;
      (L.bonds ||= {})[id] = ['enemy', 1000, 0.6]; if (!SIM.winterCan(T).call) fail(`${at}: вождь ему враг, а зима не зовёт`); else foe++; } }
  console.log(`не рвались к власти: ${calm}, со ссорой позвали ${foe}`); if (calm < 5) fail('мирные соседи не проверены'); }
{ // unasked, the page waits three months after another decision; but no decision, whenever it came, takes the whole winter away
  const S = SIM.newWorld(5000, {}); while (S.tick < 400) SIM.step(S); const h = S.agents.find(m => { if (!m.group || m.age < 18 || m.age > 40) return 0; const g = S._g.get(m.group); if (!g.home || g.leader === m.id) return 0; const T = SIM.restore(SIM.serialize(S)); SIM.setHero(T, m.id); T.hero.decide = true; const c = SIM.winterCan(T); return c && c.fit; }); SIM.setHero(S, h.id); S.hero.decide = true;
  const wait = t => { const was = S.tick; S.tick = t; const c = SIM.winterCan(S); S.tick = was; return c.wait; }, gap = (t, w) => { const was = S.tick; S.tick = t; S.hero.stopW = w; const c = SIM.winterCan(S); S.tick = was; delete S.hero.stopW; return c.gap; }; let from = S.tick; while (!wait(from)) from++; from += wait(from); let to = from; while (!wait(to)) to++;
  for (let w = from - 100; w < to; w += 3) {
    let first = 0; for (let t = Math.max(from, w); t < to && !first; t++) if (!gap(t, w)) first = t;
    if (!first && to - 1 - w >= 30) fail(`решение за ${from - w} дн. до зимы отняло всю зиму`); if (first && first - w < 30) fail(`зима пришла через ${first - w} дн. после решения`); if (first && first - w < 90 && to - first > 10) fail(`зима поторопилась: ${first - w} дн. после решения, а до конца срока ещё ${to - first}`);
    for (const t of [from - 40, from, from + 9]) if (t >= w && first && gap(t, w) && Math.max(t, t + gap(t, w)) !== first && t + gap(t, w) >= from) fail(`обещан ${t + gap(t, w)}-й день, а зима пришла на ${first}-й`);
  }
}
for (const [k, [n, w]] of Object.entries(kinds)) if (n >= 25 && (w / n < 0.2 || w / n > 0.88)) fail(`${k}: побед ${Math.round(100 * w / n)}%`);
if (Object.keys(kinds).length < 5) fail('видов зим меньше пяти'); if (homes < splits) fail(`своя деревня не встала: ${splits - homes} из ${splits}`);
if (bad) { console.log(`winter-camp-check: ошибок ${bad}`); process.exit(1); }
console.log('winter-camp-check: ok');
