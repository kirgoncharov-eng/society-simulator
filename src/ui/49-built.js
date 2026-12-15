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
  if (!V) return '<p class="note hero-seen">Вы здесь не бывали: какой была эта деревня прежде, вы не знаете.</p>';
  // the first year, at most two between, and now
  const ys = V.years, pick = ys.length <= 4 ? ys : [ys[0], ys[Math.floor(ys.length / 3)], ys[Math.floor(2 * ys.length / 3)], ys[ys.length - 1]];
  const row = (s, now) => `<li><b>${now ? 'Теперь' : `${s.y}-й год`}:</b> ${peopleW(s.n)}, ${housesW(s.houses)}${s.works.length ? `; ${esc(s.works.join(', '))}` : ''}${s.wall ? '; частокол' : ''}${s.leader ? ` · глава ${esc(s.leader)}` : ''}</li>`;
  const rows = pick.filter(s => s.y !== V.now.y).map(s => row(s)).join('') + row(V.now, true);
  return `<details class="hero-seen" open><summary>Какой вы её видели</summary><ul>${rows}</ul>
    ${V.fresh.length ? `<p class="note">С ${V.first}-го года появились: ${esc(V.fresh.join(', '))}.</p>` : ''}${V.gone.length ? `<p class="note">Не стало: ${esc(V.gone.join(', '))}.</p>` : ''}
    ${V.mine.length ? `<p class="hero-built mine">Ваше здесь: ${esc(V.mine.slice(0, 6).join('; '))}${V.mine.length > 6 ? ` и ещё ${V.mine.length - 6}` : ''}.</p>` : ''}</details>`;
}
