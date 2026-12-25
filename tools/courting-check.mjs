// «Пять вечеров» (58-woo, docs/COURTING.md): the courting by the loop of «Одна зима».
// Singles of several worlds and years go courting by six manners. Checked: a refusal says why; asking changes nothing in
// the world; what the page promises is what happens; what is hidden stays hidden till the end tells it; the harvest does
// not feel the dice of the evenings; a saved evening goes on the same; every end is real (a wedding, a flight, a year of
// waiting, a stranger's wedding); promises are words with a term; care wins more often than luck, and no manner always wins.
// Usage: node tools/courting-check.mjs [seeds]   (about a minute)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { courtingPlayers, die } from './courting-players.mjs';
const SIM = createRequire(import.meta.url)(fileURLToPath(new URL('../dist/sim.cjs', import.meta.url)));
const SEEDS = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [6, 27, 555, 5000, 41, 99], NAMES = ['kind', 'brisk', 'spy', 'rough', 'dreamer', 'random'];
let bad = 0, at = ''; const fail = s => { if (bad++ < 12) console.log('  ОШИБКА', at, s); };
const { play, choose } = courtingPlayers(SIM, fail), broken = t => /undefined|NaN|\[object|[{\[<][^{}\[\]<>«»"]*\||\|[^{}\[\]<>"]*[}\]>]/.test(t);
const rate = {}, truth = {}, ends = {}, no = {}, add = (m, k, win) => { const x = m[k] || (m[k] = [0, 0]); x[0]++; x[1] += win; };
let n = 0, vows = 0, words = 0, kept = 0, stuck = 0, promised = 0;
// one courting, watched from the outside
function one(T, name, seed, id) {
  const seen = [], c = SIM.wooCan(T, id), rng = T.rng; let v0 = null;
  const q = SIM.wooBegin(T, id); if (!q.ok) { fail(`можно, а не началось: ${q.why}`); return null; }
  v0 = SIM.wooView(T); const K = v0.people.find(p => p.kind === 'k'), R = v0.people.find(p => p.kind === 'r');
  if (v0.h !== c.h || v0.kv !== c.kv || K.id !== c.k || (R ? R.id : 0) !== (c.r || 0)) fail('на странице одно, а началось другое');
  if (T.rng !== rng) fail('начало сватовства тронуло кость мира');
  const v = play(T, name, die(seed), (o, S) => {
    const t = JSON.stringify(o); if (broken(t)) fail(`сломанная строка: ${t.match(/.{0,50}(undefined|NaN|\|).{0,50}/)?.[0]}`);
    if (o.ph && o.ph !== 'end') {
      seen.push(t);
      for (const p of o.people) for (const a of p.acts) if (a.off && !SIM.wooAct(SIM.restore(SIM.serialize(S)), { op: a.op, to: p.id }).why) fail(`запрещённое дело «${a.label}» прошло`);
    }
  });
  if (!v || !v.end) return null;
  for (const h of v.end.hid) { const s = JSON.stringify(h.replace(/\.$/, '')).slice(1, -1); if (seen.some(t => t.includes(s))) fail(`«${s}» было видно раньше, чем узнали`); }
  return v;
}
for (const seed of SEEDS) {
  const S = SIM.newWorld(seed, {});
  for (const day of [800, 1700, 2600]) {
    while (S.tick < day) SIM.step(S); const str = SIM.serialize(S);
    const L = S.agents.filter(a => !a.spouse && a.age >= 18 && a.age < 40 && a.group && S._g.get(a.group)?.home && !a.captive && !a.vow).slice(0, 9);
    for (const a of L) {
      at = `${seed}/${a.id}, день ${day}:`; const T0 = SIM.restore(str); SIM.setHero(T0, a.id); T0.hero.decide = true;
      const was = SIM.serialize(T0), C = SIM.courtChoices(T0, a.id, 6).map(x => SIM.wooCan(T0, x.id)); if (SIM.serialize(T0) !== was) fail('вопрос «можно ли?» изменил мир');
      for (const c of C) if (c && !c.ok) { if (!c.why) fail('отказ без причины'); else no[c.why.replace(/[А-ЯЁ][а-яё]+/g, '…').replace(/\d+/g, 'N')] = 1; }
      const c = C.find(q => q && q.ok); if (!c) continue; if (broken(JSON.stringify(c))) fail('сломанная строка на странице');
      for (const name of [NAMES[(a.id + day) % 6], NAMES[(a.id + day + 2) % 6], NAMES[(a.id + day + 3) % 6]]) {
        const T = SIM.restore(was), v = one(T, name, seed * 7 + a.id * 13 + day, c.id); if (!v) continue; n++;
        const e = v.end, me = T._a.get(a.id), b = T._a.get(c.id), W = T.hero.woo, win = e.how === 'wed' ? 1 : 0; add(rate, name, win); if (!['rough', 'random', 'dreamer'].includes(name)) add(truth, W.twist, win); ends[e.how] = (ends[e.how] || 0) + 1;
        if (['wed', 'cold', 'rule', 'run'].includes(e.how) !== !!(me && b && me.spouse === b.id)) fail(`конец «${e.how}», а в мире иначе`);
        if (e.how === 'run' && me.group && c.k && T._a.get(c.k)?.group === me.group) fail('ушли ночью, а живут там же');
        if (e.how === 'match' && b.spouse !== W.t) fail('помог им, а они не вместе');
        if (e.how === 'wait' && !(b.wooed > T.tick + 300)) fail('обещали ждать, а ждать некому');
        if (T.hero.woos.at(-1).how !== e.how) fail('сватовство не записано в жизни героя');
        const w = (T.oaths || []).filter(o => o.k === 'bride'); if (w.length !== e.prom.length) fail(`обещано ${e.prom.length}, а слов ${w.length}`); words += w.length;
        if (broken(JSON.stringify(SIM.heroOaths(T)))) fail('сломанное слово');
        if (w.length && promised < 24) { promised++; const due = () => Math.max(...w.map(o => o.due)), top = due() + 60; /* the term waits while another table of his is open */ while (T.tick <= Math.min(due(), top) + 2 && T._a.has(a.id)) SIM.step(T); if (T._a.has(a.id)) for (const o of w) { if (o.st === 'open') fail(`срок обещания «${o.what.w}» прошёл, а оно висит`); if (o.st === 'kept') kept++; } }
      }
    }
  }
}
// the same evening after a save; the page left for a month; thinking better of it; the question «выйдете за меня?»
{ at = 'сохранение:'; const S = SIM.newWorld(27, {}); while (S.tick < 800) SIM.step(S); const l = []; for (const a of S.agents) { if (a.spouse || a.age < 18 || !a.group || a.captive) continue; const T = SIM.restore(SIM.serialize(S)); SIM.setHero(T, a.id); T.hero.decide = true; const c = SIM.courtChoices(T, a.id, 6).map(x => SIM.wooCan(T, x.id)).find(q => q && q.ok && q.rname); if (c) { l.push([T, c]); if (l.length > 2) break; } }
  if (!l.length) fail('не с кем проверить');
  for (const [T, c] of l) {
    const st = SIM.serialize(T); SIM.wooBegin(T, c.id); const R1 = die(5), go = (Q, R) => { const m = choose(SIM.wooView(Q), 'kind', R); return SIM.wooAct(Q, m); }; go(T, R1); const mid = SIM.serialize(T), A = SIM.restore(mid), B = SIM.restore(mid), x = play(A, 'kind', die(9)), y = play(B, 'kind', die(9)); if (JSON.stringify(x) !== JSON.stringify(y) || SIM.serialize(A) !== SIM.serialize(B)) fail('один и тот же вечер пошёл по-разному');
    const M = SIM.restore(mid); for (let i = 0; i < 32; i++) SIM.step(M); if (SIM.wooOn(M) || M.hero.woo.end.how !== 'quit') fail('брошенное сватовство не кончилось само');
    const Z = SIM.restore(mid), q = SIM.wooQuit(Z); if (!q.ok || SIM.wooView(Z).end.how !== 'quit' || Z._a.get(Z.hero.id).spouse) fail('отступиться не вышло'); if (SIM.wooQuit(Z).ok) fail('отступился дважды');
    // a promise to stay out of the chief's place: the page of the winter reminds of it, and beginning breaks the word
    const N = SIM.restore(mid); SIM.wooQuit(N); for (let y = N.tick; N.tick < y + 420 && !(SIM.winterCan(N) || {}).ok;) { N.hero.asks = []; SIM.step(N); }
    if ((SIM.winterCan(N) || {}).ok) { (N.oaths ||= []).push({ id: N.oathId = (N.oathId || 0) + 1, k: 'bride', by: N.hero.id, to: c.id, what: { w: 'quiet', g: 0, m: c.id }, wit: [], t: N.tick, due: N.tick + 500, st: 'open', inh: 'none' }); if (N._a.has(c.id) && !SIM.winterCan(N).vow) fail('страница зимы молчит об обещании не лезть в вожди'); vows++; }
    const again = SIM.wooCan(Z, c.id); if (!again || again.ok || !again.why) fail('после отказа можно начать тут же снова');
    // the asked one may look closer first: the question goes away, and the evenings begin nearer; when something else waits
    // for an answer, this question is not lost
    const Q = SIM.restore(st), a = Q._a.get(Q.hero.id), b = Q._a.get(c.id), day = i => { SIM.queueDayIntent(Q, { id: `look${i}`, day: Q.tick, revision: 1, kind: 'answer', args: { ask: 7001, opt: 'look' } }); SIM.step(Q); };
    const wed = { id: 7001, k: 'wed', t: Q.tick, until: Q.tick + 5, title: 'Свадьба?', who: b.id, f: a.sex === 'f' ? a.id : b.id, m: a.sex === 'f' ? b.id : a.id, why: [], def: 'no', opts: [['yes', 'Да', ''], ['look', 'Сначала присмотреться', ''], ['no', 'Нет', '']] };
    SIM.step(Q); const other = { id: 7002, k: 'case', t: Q.tick, until: Q.tick + 9, title: 'Проверка', why: [], def: 'a', opts: [['a', 'Да', ''], ['b', 'Нет', '']] };
    Q.hero.asks = [other, wed]; day(1); if (SIM.wooOn(Q) || !(Q.hero.asks || []).some(z => z.id === 7001)) fail('пока ждал другой вопрос, вопрос о свадьбе пропал');
    Q.hero.asks = Q.hero.asks.filter(z => z.k === 'wed'); day(2); const v = SIM.wooView(Q); if (!v || v.h < 2 || (Q.hero.asks || []).some(z => z.k === 'wed')) fail(`«сначала присмотреться» не начало пяти вечеров: ${JSON.stringify(Q.hero.last1)}`);
  } }
const pc = o => Object.entries(o).map(([k, [m, w]]) => `${k} ${Math.round(100 * w / m)}% из ${m}`).join(' · '), R = k => rate[k][1] / rate[k][0]; at = 'в целом:';
console.log(`сватовств ${n}; свадьбой кончились: ${pc(rate)}\n  по тайне (внимательные): ${pc(truth)}\n  концы: ${JSON.stringify(ends)}; обещаний ${words}, проверено до срока ${promised}, сдержано само ${kept}; зимой напомнили: ${vows}\n  отказы: ${Object.keys(no).join(' | ')}`);
if (process.argv.length < 3) {
  const care = (rate.kind[1] + rate.spy[1]) / (rate.kind[0] + rate.spy[0]), luck = (rate.random[1] + rate.rough[1]) / (rate.random[0] + rate.rough[0]);
  if (care < 0.4 || care > 0.85) fail(`внимательные побеждают в ${Math.round(care * 100)}% случаев`); if (luck > care - 0.2) fail(`наугад выходит почти так же хорошо: ${Math.round(luck * 100)}% против ${Math.round(care * 100)}%`);
  if (Object.keys(truth).length < 5) fail('встретились не все тайны'); if (Object.keys(ends).length < 5) fail('концы однообразны');
}
if (bad) { console.log(`courting-check: ошибок ${bad}`); process.exit(1); } console.log('courting-check: ok');
