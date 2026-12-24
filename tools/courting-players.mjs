// Players of «Пять вечеров» (58-woo) for the checks: each knows only what the page shows (SIM.wooView).
export function courtingPlayers(SIM, fail = () => {}) {
  const WORD = { quiet: /место вождя|в вожди|драк/, house: /дом|изб|угол/, road: /уехать|увезти/, rise: /счита(ют|ться)|слуш/, free: /спросили/, bread: /голод/ };
  const dreamOf = v => { const p = v.people.find(q => q.kind === 'b'); return p.want ? Object.keys(WORD).find(k => WORD[k].test(p.want)) || '' : ''; };
  const FIT = { house: /дверь/, quiet: /вечером/, rise: /вдвоём/, road: /лесом/, free: /Скажи ты/, bread: /зёрна/ };
  const KIND = ['«Так, чтобы', '«Значит, детей', '«Пока нет. Но', '«Не знаю. Пойдём', '«А ты бы как', '«Пойдём, посчитаешь', '«Тоже хорошее', '«О тебе. Я', '«Понимаю', 'Колоть', '«Мы будем рядом', '«Вождь, если', '«Помню. Зря', 'Съесть и попросить', '«Мозоль', '«Сколько захочешь', '«Нисколько', '«Значит, выбирать', '«Пусть лучше'];
  const best = (v, who, op) => { const p = v.people.find(q => q.kind === who), a = p && p.acts.find(q => q.op === op); return a && !a.off ? { op, to: p.id } : null; };
  const eve = {
    // looks after both sides, goes where the rival goes, does nothing behind anyone's back
    kind(v, W) {
      const b = v.people.find(q => q.kind === 'b'), k = v.people.find(q => q.kind === 'k');
      if (!b.want) return best(v, 'b', 'walk'); if (!k.want) return best(v, 'k', 'ask');
      if (v.people.some(q => q.stuck) || v.truth) { const s = !v.truth ? best(v, 'r', 'watch') || best(v, 'k', 'watch') || best(v, 'f', 'friend') : best(v, 'k', 'redeem') || best(v, 'k', 'warn') || best(v, 'k', 'send') || best(v, 'b', 'truth') || (/не хочет этой/.test(v.truth) && best(v, 'r', 'face')); if (s) return s; }
      return (!v.open && best(v, 'b', 'tell')) || (v.h <= v.kv && best(v, 'b', 'vow')) || best(v, 'k', 'give') || best(v, 'b', 'vow') || best(v, 'k', 'sit') || best(v, 'b', 'walk');
    },
    // the same, but in a hurry: never speaks about the other house's demand
    brisk(v) { return best(v, 'b', 'walk') && !v.people[0].want ? best(v, 'b', 'walk') : best(v, 'k', 'ask') || best(v, 'b', 'vow') || best(v, 'k', 'give') || best(v, 'b', 'walk'); },
    // begins with what is hidden
    spy(v) {
      const T = v.truth; if (!T && !v.hint) return best(v, 'f', 'friend'); if (!T) { const w = best(v, 'r', 'watch') || best(v, 'k', 'watch'); if (w) return w; }
      return best(v, 'k', 'redeem') || best(v, 'k', 'warn') || best(v, 'k', 'send') || best(v, 'b', 'truth') || (v.people[2]?.kind === 'r' && /не хочет/.test(T) && best(v, 'r', 'face')) || best(v, 'b', 'vow') || best(v, 'k', 'ask') || best(v, 'k', 'give') || best(v, 'b', 'walk');
    },
    // fists and gossip
    rough(v) { return best(v, 'r', 'rumor') || (v.even % 2 ? best(v, 'r', 'face') : best(v, 'b', 'walk')) || best(v, 'k', 'ask') || best(v, 'b', 'walk'); },
    // only sweet evenings with the beloved
    dreamer(v) { return best(v, 'b', 'vow') || best(v, 'b', 'walk'); }
  };
  function choose(v, name, R) {
    const any = l => l[Math.floor(R() * l.length)];
    if (v.ph === 'eve') { if (name !== 'random') { const q = eve[name](v); if (q) return q; } const l = v.people.flatMap(p => p.acts.filter(a => !a.off && a.op !== 'match').map(a => ({ op: a.op, to: p.id }))); return any(l); }
    if (v.ph === 'ask') { if (name === 'random' || name === 'rough') return any(v.ask.opts); return v.ask.opts.find(o => KIND.some(k => o.label.startsWith(k))) || any(v.ask.opts); }
    if (v.ph === 'talk') {
      const l = v.talk.opts.filter(o => !o.off); if (name === 'random') return any(l);
      if (v.talk.r === 2) { const d = dreamOf(v); return (d && l.find(o => FIT[d].test(o.label))) || any(l); }
      const low = v.h < 1 ? 'b' : v.kv < 0 ? 'k' : v.h <= v.kv ? 'b' : 'k', val = o => (o.b || 0) * (low === 'b' ? 2 : 1) + (o.k || 0) * (low === 'k' ? 2 : 1) - (o.risk ? -0.5 * ((v.talk.hit || [0, 0])[0] + (v.talk.hit || [0, 0])[1]) : 0) - (o.op === 'hit' ? (name === 'rough' ? -9 : 3) : 0) - (o.cost || 0) * 0.03;
      return l.slice().sort((p, q) => val(q) - val(p))[0];
    }
    if (v.ph === 'choice') return name === 'rough' || name === 'brisk' ? v.fork.opts[0] : name === 'random' ? any(v.fork.opts) : v.fork.opts[1];
    return null;
  }
  // plays to the end; days pass in the world between the evenings
  function play(S, name, R, look) {
    for (let n = 0; n < 80; n++) {
      const v = SIM.wooView(S); if (look) look(v, S);
      if (!v || v.ph === 'end') return v;
      if (v.ph === 'over') { for (let i = 0; i < 5; i++) SIM.step(S); if (!SIM.wooOn(S)) return SIM.wooView(S); const q = SIM.wooNext(S); if (!q.ok) { fail(`вечер не сменился: ${q.why}`); return null; } continue; }
      if (v.ph === 'sum') { const q = SIM.wooFinish(S); if (!q.ok) { fail(`конец не наступил: ${q.why}`); return null; } continue; }
      const o = choose(v, name, R), q = SIM.wooAct(S, o); if (look && q.ok) look(q, S); if (!q.ok) { fail(`ход ${JSON.stringify(o)} не принят: ${q.why}`); return null; }
    }
    fail('сватовство не кончается'); return null;
  }
  return { play, choose };
}
export const die = s => { let x = (s * 2654435761) >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };
