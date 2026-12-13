/* ---------- КМ9.1 Судьба приказа: журнал распоряжений главы (движок — src/engine/58-orders.js) ---------- */
// The hero tab lists what the hero ordered as chief — a building, his share of the common grain, a raid, peace, a
// retinue, his answers on war, exile, heredity and wanderers — with the state of each and why, in words, and how it went.
// The goal bar carries one line: the order whose state changed last, or one that has just ended.
const ORD_CLASS = { wait: 'ho-wait', work: 'ho-work', done: 'ho-done', off: 'ho-off' };
function chiefOrdersView() { return heroOn() && typeof SIM.heroOrders === 'function' ? SIM.heroOrders(S) : null; }
const ordDate = t => (typeof SIM.date === 'function' ? SIM.date(t, S.climate) : `день ${t}`);
const ordCap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
function chiefOrderLi(O) {
  const hist = O.h.length > 1 ? `<details class="ho-hist"><summary>как шло</summary><ol>${O.h.map(x => `<li><small>${esc(ordDate(x.t))}:</small> ${esc(x.why)}</li>`).join('')}</ol></details>` : '';
  const when = O.end != null ? `${ordDate(O.t)} — ${ordDate(O.end)}` : `с ${ordDate(O.t)}`;
  return `<li class="${ORD_CLASS[O.st] || ''}"><b>${esc(ordCap(O.what))}</b>${O.at ? ` <small class="note">(место ${O.at.n}: ${esc(O.at.word)})</small>` : ''}${O.hands || O.boss ? ` <small class="note">(${[O.hands ? (O.hands === 'c' ? 'все свободные руки' : 'больше рук') : '', O.boss ? `старший ${esc(O.boss)}` : ''].filter(Boolean).join(', ')})</small>` : ''} <i>${esc(O.stWord)}</i> — ${esc(O.why)}${O.late ? ' <small class="note">(решено без вас: срок вышел)</small>' : ''}${O.rep ? ` <small class="note">(повторено ${O.rep})</small>` : ''}
    <small class="note"> · ${esc(when)}</small>${hist}</li>`;
}
// the «Герой» tab
function chiefOrdersHtml() {
  const v = chiefOrdersView(); if (!v || (!v.open.length && !v.closed.length)) return '';
  const open = v.open.length ? `<ul class="ho-list">${v.open.map(chiefOrderLi).join('')}</ul>` : '<p class="note">Сейчас ничего не ждёт вашего слова.</p>';
  const closed = v.closed.length ? `<details class="ho-closed"${v.open.length ? '' : ' open'}><summary>Прежние приказы (${v.closed.length})</summary><ul class="ho-list">${v.closed.map(chiefOrderLi).join('')}</ul></details>` : '';
  return `<div class="rel hero-orders"><b>Приказы главы</b> <small class="note">что стало с каждым</small>${open}${closed}</div>`;
}
// the goal bar
function chiefOrderLine() { const v = chiefOrdersView(); return v && v.line && v.top !== v.cur ? v.line : ''; }
function chiefOrderBar() { const l = chiefOrderLine(); return l ? `<p class="hg-order"><b>Ваш приказ:</b> ${esc(l)}.</p>` : ''; }
/* ---------- КМ9.4 Права главы: что вправе вождь при этом укладе и что сказал сход (движок — src/engine/58-assent.js) ---------- */
const VOTE_KIND = { build: 'стройка', raid: 'набег', pay: 'откуп', ally: 'союз' };
function chiefRightsHtml() {
  if (!heroOn() || typeof SIM.chiefRights !== 'function') return '';
  const a = S._a.get(S.hero.id), g = a && a.group != null && S._g.get(a.group);
  if (!g || g.leader !== a.id) return '';
  const R = SIM.chiefRights(S, g, true);
  const votes = R.votes.slice(0, 4).map(v => `<li class="${v.pass ? 'ho-done' : 'ho-off'}"><b>${esc(ordCap(VOTE_KIND[v.kind] || v.kind))}: ${esc(v.what)}</b> — ${v.gov === 'veche' ? (v.pass ? 'вече за' : 'вече против') : v.over ? 'вы решили сами, хотя большинство против' : 'вы решили, большинство за'}: за ${v.yes}, против ${v.no} <small class="note">· ${esc(ordDate(v.t))}</small>${v.agW && v.agW.length ? `<br><small class="note">против: ${esc(v.agW.map(([w, c]) => `${w} (${c})`).join('; '))}</small>` : ''}${v.forW && v.forW.length ? `<br><small class="note">за: ${esc(v.forW.map(([w, c]) => `${w} (${c})`).join('; '))}</small>` : ''}</li>`).join('');
  const cus = (R.customs || []).map(c => `<li><b>${esc(ordCap(c.label))}</b>${c.by ? ` <small class="note">· ${c.byYou ? 'объявили вы' : `объявил${''} ${esc(c.by)}`}</small>` : ''}${c.broke ? ` <small class="note">· нарушен ${c.broke} раз: ещё раз — и его забудут</small>` : ''}</li>`).join('');
  return `<div class="rel hero-orders"><b>Права главы</b> <small class="note">${R.gov === 'veche' ? 'в деревне вече' : 'вы правите один'}</small><ul class="ho-list">${R.lines.map(l => `<li>${esc(ordCap(l))}</li>`).join('')}</ul>${votes ? `<details class="ho-closed" open><summary>Последние сходы</summary><ul class="ho-list">${votes}</ul></details>` : ''}${cus ? `<details class="ho-closed"><summary>Обычаи деревни (${(R.customs || []).length})</summary><ul class="ho-list">${cus}</ul><small class="note">По обычаю судят и вас: решите против него себе в пользу — деревня запомнит.</small></details>` : ''}</div>`;
}
