// The players of «Одна зима» for the checks (winter-check, winter-camp-check): each plays by a manner of his own.
// winterPlayers(SIM, fail) gives play(world, options, name, die, step): one winter from the first week to the end, with the
// checks every game must pass (a forecast is what happens, nothing hidden is seen, no broken line). fail(text) is called on a fault.
// a small die of the check's own, for the players' whims
export const die = seed => { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };

const cap = (v, d) => Math.max(-3, Math.min(3, v + d));
// how much a move is worth to one who counts sides: crossing zero is what matters
const worth = (side, d) => { const to = cap(side, d); return (to > 0) - (side > 0) + 0.3 * (to - side) * (side > 1 ? 0.2 : side < -1 ? 0.6 : 1); };
const flat = v => [...v.free.map(a => ({ a, p: null })), ...v.people.flatMap(p => p.acts.map(a => ({ a, p })))].filter(x => !x.a.off);
const target = (v, id) => v.chief.some(c => c.to === id);
export const PLAYERS = {
  // presses whatever comes to hand
  random: (v, r) => { const l = flat(v).filter(x => x.a.op !== 'call'); return l[Math.floor(r() * l.length)]; },
  // honest: talks, helps, promises once, keeps others' secrets, never presses and never whispers
  honest: (v, r) => best(v, r, x => ({ press: -9, rumor: -9, fool: -1 })[x.a.op] || (x.a.op === 'promise' && x.a.bad ? -9 : 0)),
  // a player who looks at what he is told and takes the best
  clever: (v, r) => best(v, r, () => 0),
  // fear: looks for secrets and presses
  fear: (v, r) => best(v, r, x => ({ press: 2, trail: 0.8, keep: -2, give: -0.6, promise: -0.6 })[x.a.op] || 0),
  // whispers and proofs
  tongue: (v, r) => best(v, r, x => ({ rumor: 1, watch: 0.9, clue: 0.6, keep: -1, press: -2, give: -0.5 })[x.a.op] || 0),
  // promises everything to everybody
  liar: (v, r) => best(v, r, x => ({ promise: 1.5, trail: -1 })[x.a.op] || 0),
  // a miser: gives no grain all winter and opens the barn at the gathering
  hoard: (v, r) => best(v, r, x => (['gift', 'give', 'feast'].includes(x.a.op) ? -9 : 0)),
  // only pleasant things by day, sleeps at night
  timid: (v, r) => best(v, r, x => (['trail', 'press', 'keep', 'rumor', 'watch'].includes(x.a.op) ? -9 : 0)),
};
function best(v, r, taste) {
  let top = null, val = -99;
  for (const x of flat(v)) {
    const { a, p } = x; let s = taste(x) + r() * 0.25;
    if (a.op === 'call') s += v.firm > v.need ? 5 : -9;
    else if (a.op === 'talk') s += (p.want ? 0.1 : p.side >= 2 ? 0.1 : 0.75 - 0.15 * Math.abs(p.side)) + worth(p.side, a.gain);
    else if (a.op === 'feast') s += v.people.reduce((t, q) => t + (!q.lock && Math.abs(q.side) <= 1 ? worth(q.side, 1) : 0), 0) * 0.7;
    else if (a.op === 'face') s += v.for < v.need - 1 ? 2.4 - 0.4 * a.risk : v.for < v.need ? 1.2 - 0.3 * a.risk : -1;
    else if (a.op === 'watch') s += 0.8 - 0.2 * (a.risk || 0) + 0.15 * v.week * 0;
    else if (a.op === 'trail') s += p.side >= 2 ? 0 : 0.75 - 0.1 * (a.risk || 0) + 0.3 * p.hot;
    else if (a.op === 'sleep') s += v.sus >= 6 ? 1.2 : v.sus >= 4 ? 0.7 : v.sus ? 0.15 : 0;
    else if (a.op === 'rumor') s += a.hears.reduce((t, [id, g]) => t + worth(v.people.find(q => q.id === id).side, g), 0) * 0.8 - 0.15 * (a.risk || 0);
    else if (a.op === 'test') s += p.hot ? 0.5 + 0.2 * p.hot : -1;
    else if (a.op === 'fool') s += 0.8;
    else if (a.op === 'home') s -= 1;
    else if (a.op === 'lend') s += v.grain < 3 && p.side > 1 ? 1 : v.grain < 3 ? 0.2 : -1;
    else if (a.op === 'sit') s += p.side > 0 ? 0.2 - worth(p.side, -2) * 0.7 : 0;
    else s += worth(p.side, a.gain) - (a.cost || 0) * 0.04 - (a.bad && a.op === 'promise' ? 0.5 : 0);
    if (p && target(v, p.id) && v.ph === 'day' && a.gain >= 0) s += 0.6;
    if (s > val) { val = s; top = x; }
  }
  return top;
}
const EVENT = { random: (v, r) => v.event.opts.filter(o => !o.off && o.op !== 'sell')[0], any: (v, r, name) => {
  const l = v.event.opts.filter(o => !o.off && o.op !== 'sell'), want = name === 'honest' || name === 'timid' ? ['no', 'save', 'give', 'warm', 'pay', 'ok', 'dare'] : name === 'fear' ? ['back', 'cheat', 'call', 'show', 'dare', 'ok'] : ['save', 'give', 'know', 'warm', 'truth', 'back', 'no', 'pay', 'dare', 'ok'];
  return l.find(o => want.includes(o.op) && want.indexOf(o.op) === Math.min(...l.map(q => want.indexOf(q.op)).filter(i => i >= 0))) || l[0]; } };
function reply(v, r, name) {
  const l = v.gather.replies; if (name === 'hoard' && l.some(a => a.op === 'grain')) return l.find(a => a.op === 'grain'); if (name === 'random') return l[Math.floor(r() * l.length)];
  const by = new Map(v.people.map(p => [p.id, p])); let top = l[0], val = -99;
  for (const a of l) { const d = new Map(a.fx); for (const [id, x] of a.hits) d.set(id, (d.get(id) || 0) + x); let s = r() * 0.05; for (const [id, x] of d) s += worth(by.get(id).side, x); if (a.risk) s *= 0.4; if (s > val) { val = s; top = a; } }
  return top;
}
// the next move of a player of this manner, whatever the table asks; the same in the engine's checks and in the browser's
export function move(v, r, name) {
  if (v.ph === 'event') return { op: (name === 'random' ? EVENT.random : EVENT.any)(v, r, name).op, to: 0 };
  if (v.ph === 'gather') return { op: reply(v, r, name).op, to: 0 };
  const x = PLAYERS[name](v, r); return { op: x.a.op, to: x.p ? x.p.id : 0, x };
}
export function winterPlayers(SIM, fail) {
  // nothing the player has not found out may be in the view
  function leakCheck(S, v) {
    const W = S.hero.winter, text = JSON.stringify(v);
    if (v.ph === 'end' || v.ph === 'vote') return;
    if (/"ear"/.test(text) && !W.P[W.ear].kS) fail(`${S.seed}/${W.deal}: доносчик виден до срока`);
    if (W.P[W.ear].kS && v.people.some(p => p.hot || p.acts.some(a => a.op === 'test'))) fail(`${S.seed}/${W.deal}: доносчик уже известен, а подозревают других`);
    if (v.ph === 'gather' && Object.keys(W.P).some(id => { const m = S._a.get(+id); return m && !m.captive && !m.thrall && m.group && !v.people.some(p => p.id === +id); })) fail(`${S.seed}/${W.deal}: живой сосед не дождался схода`);
    for (const p of v.people) { const q = W.P[p.id]; if (p.secret && !q.kS) fail('тайна видна до срока'); if (p.want && !q.kW) fail('желание видно до срока'); if (q.clue && !q.fear && p.side > 0 && p.tkey !== 'coward' && !p.ties.includes('правда')) fail('показали правду, а она не держит'); }
    if (/undefined|NaN|null,|\{[а-я]+\||\[[а-яА-Я]+\||<[а-я]+\|/.test(text.replace(/"\w+":null/g, ''))) fail(`${S.seed}/${W.deal} неделя ${v.week}: сломанная строка ${(text.match(/.{60}(undefined|NaN|\{[а-я]+\||\[[а-яА-Я]+\||<[а-я]+\|).{40}/) || [''])[0]}`);
  }
  // a rival who does nothing, or tries again what cannot work, is a dull one: weeks from the sixth on
  const rival = {};
  function rivalWeek(W) { if (W.week < 6) return; const R = rival[W.kind] || (rival[W.kind] = [0, 0]); R[0]++; if (!W.chief.some(c => !(c.k === 'threat' && W.P[c.to].t === 'proud'))) R[1]++; }
  function play(S, o, name, r, step) {
    const st = o.camp ? SIM.winterBegin(S) : SIM.winterStart(S, o); if (!st.ok) { fail(st.why); return null; }
    let v = SIM.winterView(S), n = 0, week = 0;
    while (v.ph !== 'end' && n++ < 80) {
      if (v.ph === 'day' && v.week !== week) { week = v.week; if (name !== 'random' && name !== 'timid') rivalWeek(S.hero.winter); }
      leakCheck(S, v);
      let q;
      // a knock at the door is a choice: never one live answer among the grey ones (a warning alone is only read)
      if (v.ph === 'event' && v.event.k !== 'hint' && v.event.opts.filter(o => !o.off).length < 2) fail(`${S.seed}/${o.deal}: «${v.event.title}»: выбирать не из чего`);
      if (v.ph === 'event') q = SIM.winterAct(S, move(v, r, name));
      else if (v.ph === 'day' || v.ph === 'night') {
        const { x, ...m } = move(v, r, name), was = x.p && x.p.side; q = SIM.winterAct(S, m);
        if (x.a.op === 'watch' && q.ok && S.hero.winter.chief.some(c => c.k === 'away' || c.k === 'fooled') && /кричит во сне|Через стену/.test(q.text)) fail(`${S.seed}/${o.deal}: вождя дома нет, а его слышно`);
        if (q.ok && x.p && x.a.gain && x.p.id !== 0) { const f = (q.fx || []).find(e => e.id === x.p.id); if (cap(was, x.a.gain) !== was && (!f || f.to !== cap(was, x.a.gain))) fail(`обещано ${x.a.gain}, вышло иначе: ${x.a.op}`); }
        if (q.ok && !q.gather && /undefined|NaN|\{[а-я]+\||\[[а-яА-Я]+\||<[а-я]+\|/.test(JSON.stringify(q))) fail('сломанная строка в итоге: ' + JSON.stringify(q).slice(0, 300));
      } else if (v.ph === 'over') { if (step) for (let i = 0; i < 7; i++) SIM.step(S); q = SIM.winterWeek(S); }
      else if (v.ph === 'gather') q = SIM.winterAct(S, move(v, r, name));
      else if (v.ph === 'vote') q = SIM.winterFinish(S);
      if (!q || !q.ok) { fail(`${name}: ход не принят в «${v.ph}»: ${q && q.why}`); return null; }
      v = SIM.winterView(S);
    }
    if (v.ph !== 'end') { fail('игра не кончилась'); return null; }
    if (/undefined|NaN/.test(JSON.stringify(v))) fail('сломанная строка в конце: ' + (JSON.stringify(v).match(/.{80}(undefined|NaN).{40}/) || [''])[0]);
    return v;
  }
  return { play, rival };
}
