/* ---------- «Против вас»: whom to visit tonight, and how they stood up at the gathering (58-mut, docs/HERO.md) ---------- */
// Two things here are seen, not read: the choice of the evening is a choice of people, so each answer has a face and the
// colour of the side he is on; and the count at the gathering is not a number but people rising one by one, each with his
// reason, the score beside him — the last one decides. Everything else is the usual card of a question.
const MUTV = { shown: '', from: 0, rows: [] };
const MUT_STEP = 1.7; // seconds between two who rise
const mutPort = id => { const p = S._a.get(id); return p ? `<span class="wn-por">${typeof winPort === 'function' ? winPort(id, 'm') : ''}</span>` : ''; };
// a face beside the answer: {class, html}; null — an ordinary answer
function mutOptFace(sc, k) {
  if (!sc || sc.key !== 'mut.go' || typeof SIM.mutGoFace !== 'function') return null;
  const f = SIM.mutGoFace(S, sc.id, k); return f && S._a.has(f.id) ? { cls: ` mu-opt${f.tone ? ` is-${f.tone}` : ''}`, html: mutPort(f.id) } : null;
}
// the gathering: shown once, on the card of what came of the answer
function mutVoteHtml() {
  const T = typeof SIM.mutSides === 'function' ? SIM.mutSides(S) : null; if (!T || !T.fresh) return null;
  const key = `${S.seed}:${T.t}`; if (MUTV.shown === key) return null; MUTV.shown = key;
  let me = T.base[0], him = T.base[1]; const step = MUT_STEP, row = (r, i) => { if (r.side > 0) me += r.n; else him += r.n; return `<li class="${r.side > 0 ? 'yes' : 'no'}" style="--at:${(1.2 + i * step).toFixed(1)}s">${mutPort(r.id)}<span><b>${esc(r.name)}</b>${r.n > 1 ? ` <small>и ещё ${r.n - 1}</small>` : ''}<q>${esc(r.say)}</q>${r.lied ? `<small class="no">${esc(r.lied)}</small>` : ''}</span><em>${me} : ${him}</em></li>`; };
  const rows = T.rows.map(row).join(''), end = 1.2 + T.rows.length * step;
  MUTV.from = performance.now(); MUTV.rows = T.rows.map((r, i) => ({ ...r, at: (1.2 + i * step) * 1000 }));
  for (const r of MUTV.rows) setTimeout(() => { if (STG.on && STG.phase === 'end') stageDraw(); }, r.at + 60); // by the fire they rise at the same time as on the card
  return { end, ms: Math.round((end + 6) * 1000), html: `<div class="mu-vote" aria-live="polite"><p class="mu-head"><span class="yes">За вас</span><span class="no">За ${esc(T.himAcc)}</span></p><p class="mu-base">Вы и ваша родня: ${T.base[0]}. ${esc(T.him)} и родня: ${T.base[1]}. Остальные встают по одному.</p><ol>${rows}</ol><p class="mu-end ${T.win ? 'yes' : 'no'}" style="--at:${end.toFixed(1)}s"><b>${T.me} : ${T.R}</b> ${T.me === T.R ? 'Поровну. Вы остаётесь вождём' : T.win ? 'Вы остаётесь вождём' : `Вождём теперь ${esc(T.him)}`}</p></div>` };
}
// by the fire: who has not risen yet keeps the word he had, and the one who has just risen says his reason aloud
const mutRisen = () => MUTV.rows.filter(r => performance.now() - MUTV.from >= r.at);
const mutVoting = () => STG.on && STG.phase === 'end' && STG.set && STG.set.key === 'mut.meet' && MUTV.rows.length > 0;
const mutSeated = id => mutVoting() && MUTV.rows.some(r => r.id === id) && !mutRisen().some(r => r.id === id);
const mutSaying = () => (mutVoting() ? mutRisen().pop() || { id: null, say: '' } : null);
