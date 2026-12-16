/* ---------- КМ11.4 Узнать построенное: на странице ---------- */
// A building's card says who it is to the hero («Ваш амбар: поставлен по вашему слову в 12-м году»); a village's card
// lays out how the hero saw it, year by year, and what of it is his.
function builtLineHtml(gid, bid, house) {
  if (typeof heroOn !== 'function' || !heroOn()) return '';
  const v = house ? SIM.builtHouseView && SIM.builtHouseView(S, gid, bid) : SIM.builtView && SIM.builtView(S, gid, bid);
  if (!v || !v.line) return '';
  return `<p class="hero-built${v.mine ? ' mine' : ''}">${esc(v.line)}.</p>`;
}
const peopleW = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'человек' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? 'человека' : 'человек'}`;
const housesW = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'изба' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? 'избы' : 'изб'}`;
function seenHtml(gid) {
  if (typeof heroOn !== 'function' || !heroOn() || typeof SIM.seenView !== 'function') return '';
  const V = SIM.seenView(S, gid);
  if (!V) return '<p class="note hero-seen hs-empty">Вы здесь не бывали: какой была эта деревня прежде, вы не знаете.</p>';
  // the first year, at most two between, and now
  const ys = V.years, pick = ys.length <= 4 ? ys : [ys[0], ys[Math.floor(ys.length / 3)], ys[Math.floor(2 * ys.length / 3)], ys[ys.length - 1]];
  const row = (s, now) => `<li class="hs-step${now ? ' is-now' : ''}">
    <span class="hs-yr">${now ? 'Теперь' : `${s.y}-й год`}</span>
    <div class="hs-step-body">
      <b>${peopleW(s.n)} · ${housesW(s.houses)}</b>${s.wall ? ' <span class="hs-badge">частокол</span>' : ''}${s.leader ? ` <span class="hs-lead">глава ${esc(s.leader)}</span>` : ''}
      ${s.works.length ? `<div class="hs-works">${esc(s.works.join(', '))}</div>` : ''}
    </div>
  </li>`;
  const rows = pick.filter(s => s.y !== V.now.y).map(s => row(s)).join('') + row(V.now, true);
  const diffHtml = (V.fresh.length || V.gone.length) ? `<div class="hs-diffs">
    ${V.fresh.length ? `<div class="hs-diff is-fresh"><b>+ с ${V.first}-го года:</b> ${V.fresh.map(w => `<span class="hs-chip is-add">${esc(w)}</span>`).join('')}</div>` : ''}
    ${V.gone.length ? `<div class="hs-diff is-gone"><b>− не стало:</b> ${V.gone.map(w => `<span class="hs-chip is-lost">${esc(w)}</span>`).join('')}</div>` : ''}
  </div>` : '';
  const mineHtml = V.mine.length ? `<div class="hero-built mine hs-mine"><b>★ Ваше здесь:</b> ${esc(V.mine.slice(0, 6).join('; '))}${V.mine.length > 6 ? ` и ещё ${V.mine.length - 6}` : ''}.</div>` : '';
  return `<details class="hero-seen hs-panel" open><summary><b>Какой вы её видели</b> <span class="hf-count">с ${V.first}-го года</span></summary>
    <div class="hs-body"><ul class="hs-timeline">${rows}</ul>${diffHtml}${mineHtml}</div></details>`;
}
