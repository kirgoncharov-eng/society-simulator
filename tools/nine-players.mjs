// Players of «Девять дней» (used by nine-check and nine-ui-check). They see only what the page shows (SIM.nineView).
//   careful  weighs the marks, checks what does not fit, looks the guilty one in the eyes before the ninth day
//   marks    trusts the marks alone: gathers them and names whoever fits best, never talks to him
//   hasty    calls the people together as soon as it may be done
//   trusting believes what the friend says and what is found under a porch
//   rough    goes from one to another and presses everyone
//   random   anything
export const NINE_WAY = { 'робк': 'firm', 'горд': 'soft', 'расч': 'deal', 'упря': 'firm', 'болт': 'bluff', 'сове': 'soft' };
export const way = p => NINE_WAY[p.temper.slice(0, 4)];
const has = (l, op) => l.some(a => a.op === op), rank = p => p.marks.reduce((s, m) => s + m.fit, 0) + (p.was === 'no' ? 1.2 : p.was === 'ok' ? -5 : 0) + (p.eyes === 'slip' ? 9 : p.eyes === 'red' || p.eyes === 'clean' ? -9 : 0);
export function nineMove(v, name, R) {
  const L = v.people.filter(p => !p.gone), best = v.people.slice().sort((p, q) => rank(q) - rank(p) || p.id - q.id), top = best[0], S = v.signs, any = l => l[Math.floor(R() * l.length)], O = o => ({ op: o, to: 0 });
  if (v.ph === 'ask') {
    const k = v.ask.id; if (name === 'random') return O(any(v.ask.opts).op);
    if (name === 'rough') return O({ self: 'a0', chief: 'a0', boy: 'a0', mob: 'a1', gift: 'a0', pal: 'a1' }[k]); if (name === 'trusting' || name === 'hasty') return O({ self: 'a1', chief: 'a1', boy: 'a0', mob: 'a1', gift: 'a1', pal: 'a0' }[k]);
    return O({ self: 'a2', chief: v.bel < 3 ? 'a1' : 'a2', boy: 'a0', mob: 'a0', gift: 'a1', pal: 'a0' }[k]);
  }
  if (v.ph === 'name') {
    if (name === 'random') return { op: 'name', to: R() < 0.1 ? 0 : any(v.people).id };
    if (v.people.some(p => p.eyes === 'tried') && name !== 'rough') return { op: 'name', to: 0 };
    if (name === 'trusting') { const s = v.people.find(p => p.sack); if (s && v.sackK !== 'no') return { op: 'name', to: s.id }; }
    return { op: 'name', to: top.id };
  }
  if (v.ph === 'talk') {
    const o = v.talk.opts.filter(x => !x.off), id = v.people.find(p => p.id === v.talk.who); if (name === 'random') return O(R() < 0.15 && !v.talk.hit ? 'hush' : o.length ? any(o).op : 'hush');
    if (v.talk.hit) return O(has(o, 'sure') ? 'sure' : name === 'rough' || (name === 'careful' && v.bel + (has(v.people, 'x') ? 0 : 1) < v.need - 1) ? 'shout' : 'own');
    const fit = i => id.marks[i].fit > 0, marks = [0, 1, 2].filter(i => has(o, `s${i}`) && fit(i)).sort((a, b) => S[b].sure - S[a].sure);
    const pick = v.talk.r === 0 ? ['was', 'help', 'own'].find(k => has(o, k)) : v.talk.r === 1 ? (name === 'trusting' && has(o, 'sack') && id.sack ? 'sack' : id.sack && v.sackK === 'ok' ? 'sack' : marks.length ? `s${marks[0]}` : 0) : has(o, 'why') ? 'why' : 0;
    return O(pick || ['own', 'why', 'help', 'was'].find(k => has(o, k)) || 'hush');
  }
  if (v.ph === 'judge') { const l = v.judge.opts; if (name === 'random') return O(any(l).op); if (!v.judge.yes) return O(name === 'rough' ? 'night' : 'bow'); return O(name === 'rough' ? l.find(o => o.op === 'blood') ? 'blood' : 'exile' : name === 'trusting' ? 'spare' : has(l, 'vira') ? 'vira' : 'exile'); }
  // a day
  const acts = [...v.place.map(a => ['place', a]), ...v.home.map(a => ['home', a]), ...v.wit.acts.map(a => [v.wit.id, a]), ...L.flatMap(p => p.acts.map(a => [p.id, a]))].map(([to, a]) => ({ op: a.op, to })), can = (op, to) => acts.find(a => a.op === op && (to === undefined || a.to === to));
  if (name === 'random') return R() < 0.05 && v.early ? O('early') : any(acts);
  if (name === 'rough') { const p = L.find(q => q.acts.some(a => a.op === 'firm')); return p ? { op: 'firm', to: p.id } : v.early ? O('early') : can('guard'); }
  const slip = v.people.find(p => p.eyes === 'slip' || p.eyes === 'tried'), k = v.plan ? v.plan.k : '';
  if (name === 'hasty') return v.early ? O('early') : can('look') || can('ask') || (top.was ? null : can('was', top.id)) || can('old') || can('guard');
  if (k === 'run') { const need = v.need - v.bel, got = (slip.was === 'no' ? 2 : 1) + Math.max(...S.map((s, i) => s.got && slip.marks[i].fit > 0 ? s.sure ? 2 : 1 : 0)) + slip.known; return got > need || v.day >= 8 ? O('early') : can('hold') || O('early'); }
  if (slip && slip.eyes === 'slip' && v.early) { const need = v.need - v.bel, got = (slip.was === 'no' ? 2 : 1) + Math.max(...S.map((s, i) => s.got && slip.marks[i].fit > 0 ? s.sure ? 2 : 1 : 0)) + slip.known; if (got > need || k === 'run' && v.day > 7) return O('early'); } // one voice to spare: he will strike back
  if (k === 'rumor' && can('well') && v.bel < 4) return can('well');
  if (k === 'snow' && can('look')) return can('look'); if (k === 'hush' && !v.wit.mute && v.wit.acts.length) return can('ask') || can('chk2') || can('old') || can('sit');
  if (can('look')) return can('look'); if (can('ask')) return can('ask');
  if (name === 'marks' || name === 'trusting') return S.find(s => s.got && !s.sure && top.marks[s.i].fit > 0 && can(`chk${s.i}`)) && name === 'marks' ? can(`chk${S.find(s => s.got && !s.sure && top.marks[s.i].fit > 0 && can(`chk${s.i}`)).i}`) : !top.was && can('was', top.id) || !top.known && can('old') || can('guard');
  if (v.clash) { // somebody lies: the sign the friend doubted first, else the one a shaky witness gave
    const s = S.filter(x => x.got && !x.sure).sort((a, b) => (b.tip && !b.tip.ok ? 1 : 0) - (a.tip && !a.tip.ok ? 1 : 0) || b.i - a.i)[0]; if (s && can(`chk${s.i}`)) return can(`chk${s.i}`);
  }
  if (!slip) { if (top.temper.startsWith('упря') && !top.was && can('was', top.id)) return can('was', top.id); if (!top.eyes && can(way(top), top.id)) return can(way(top), top.id); }
  if (k === 'run' && can('hold') && !top.was) return can('was', top.id) || can('hold');
  if (!top.was && can('was', top.id)) return can('was', top.id); if (!top.known && can('old')) return can('old');
  const s = S.find(x => x.got && !x.sure && top.marks[x.i].fit > 0 && can(`chk${x.i}`)); if (s) return can(`chk${s.i}`); if (can('chks')) return can('chks'); return v.early ? O('early') : can('guard');
}
export const die = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
// one whole search on a given world; look(o) sees every view and every answer of the engine
export function ninePlay(SIM, S, name, R, look = () => {}, fail = m => { throw new Error(m); }) {
  for (let i = 0; i < 60; i++) {
    const v = SIM.nineView(S); look(v); if (v.ph === 'end') return v;
    if (v.ph === 'over') { SIM.step(S); const q = SIM.nineNext(S); look(q); continue; }
    const m = nineMove(v, name, R); if (!m) { fail(`${name}: нет хода в «${v.ph}», день ${v.day}`); return null; }
    const r = SIM.nineAct(S, m); look(r); if (!r.ok) { fail(`${name}: ${JSON.stringify(m)} — ${r.why} (${v.ph}, день ${v.day})`); return null; }
  }
  fail(`${name}: не кончилось`); return null;
}
