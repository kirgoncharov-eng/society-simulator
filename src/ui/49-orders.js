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
