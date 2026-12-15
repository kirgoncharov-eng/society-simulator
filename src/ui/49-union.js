/* ---------- КМ12.1 Договор союза: на странице ---------- */
// The hero pane, under the chief's orders: the treaty (who is in it, what each put in and got, what each would take back
// on leaving, what the alliance gives besides) and the allies one could still ask in, with their chief's answer known
// beforehand. A letter when the store feeds a village or a village leaves.
const UNION_UI = { n: null };
const unionM = v => String(Math.round(v * 10) / 10).replace('.', ',');
const unionPl = (n, a, b, c) => { const k = Math.abs(n) % 100, j = k % 10; return k > 10 && k < 20 ? c : j === 1 ? a : j > 1 && j < 5 ? b : c; };
const unionMer = v => { const r = Math.round(v * 10) / 10; return `${unionM(r)} ${r !== Math.round(r) ? 'меры' : unionPl(r, 'мера', 'меры', 'мер')}`; };
function heroUnionHtml(a) {
  if (typeof SIM.unionView !== 'function') return '';
  const V = SIM.unionView(S); if (!V) return '';
  if (!V.members && !(V.offers || []).length && !V.ended && !V.notes.length) return V.chief ? '<div class="rel hero-union"><b>Договор союза</b> <p class="note">Союзников нет. Договор заключают с теми, с кем уже в союзе: сначала «Звать в союз» на совете сезона.</p></div>' : '';
  const will = w => w ? `<span class="${w.ok ? 'hu-yes' : 'hu-no'}">${w.ok ? 'согласятся' : 'откажут'}: ${esc(w.why.join('; '))}</span>` : '';
  const mem = m => `<li><b>«${esc(m.name)}»</b>${m.self ? ' <small>(ваша)</small>' : m.lead ? ` <small>глава ${esc(m.lead)}</small>` : ''}${m.hungry ? ' <small class="hu-no">голодают</small>' : ''}<br>
    <span class="note">положила ${unionM(m.paid)}, получила ${unionM(m.got)}; выйдет — заберёт ${unionM(m.rest)}; в амбаре ${unionM(m.perHead)} на едока, в этот сбор положит ${unionM(m.next)}${m.gain.length ? `. Выгода: ${esc(m.gain.join('; '))}` : ''}</span>
    ${V.can && !m.self ? ` <button type="button" data-pact="leave:${m.g}" title="«${esc(m.name)}» заберёт из сбора своё: ${unionM(m.rest)} меры. Их глава вам этого не забудет">Отказать в договоре</button>` : ''}</li>`;
  const offer = o => `<li><b>«${esc(o.name)}»</b> <small>${o.n} чел., глава ${esc(o.lead)}</small>${o.hungry ? ' <small>недавно голодали</small>' : ''}<br>
    <span class="note">${V.members ? `в сбор положат ${unionM(o.pay[V.share])} за сезон` : `малый вклад: они ${unionM(o.pay.low)}, вы ${unionM(o.mine.low)} за сезон; большой: они ${unionM(o.pay.high)}, вы ${unionM(o.mine.high)}`}${o.gain.length ? `. Выгода: ${esc(o.gain.join('; '))}` : ''}</span><br>
    ${V.members ? will(o.will[V.share]) : `малый — ${will(o.will.low)}<br>большой — ${will(o.will.high)}`}${o.no ? `<br><small class="note">В этом сезоне уже отказали: ${esc(o.no)}</small>` : ''}
    ${V.can ? `<div class="fbtn">${V.members ? `<button type="button" data-pact="join:${o.g}:${V.share}">Звать в договор</button>` : `<button type="button" data-pact="join:${o.g}:low" title="Каждый сезон каждая деревня кладёт 3 доли из ста своего амбара">Договор: малый вклад</button><button type="button" data-pact="join:${o.g}:high" title="Каждый сезон каждая деревня кладёт 8 долей из ста своего амбара">Договор: большой вклад</button>`}</div>` : ''}</li>`;
  const head = V.members ? `<p class="note">С ${esc(SIM.date(V.since))}, ${esc(V.shareWord)}: в начале каждого сезона каждая деревня кладёт ${V.rate} ${unionPl(V.rate, 'долю', 'доли', 'долей')} из ста своего амбара. Голодный амбар (меньше 1,2 меры на едока) кормит сбор. Кто выйдет, заберёт то, что положил и не получил назад.</p>
    <p><b>Общий сбор: ${unionMer(V.pot)}</b> <small class="note">полон при ${unionMer(V.full)}; следующий сбор через ${V.nextLevy} ${V.nextLevy % 10 === 1 && V.nextLevy % 100 !== 11 ? 'день' : 'дней'}</small></p>
    <ul>${V.members.map(mem).join('')}</ul>
    ${V.can ? `<div class="fbtn"><button type="button" data-pact="leave:${V.home}" title="Каждая деревня заберёт своё, остаток сбора — вам">Выйти из договора</button></div>` : V.why ? `<p class="note">${esc(V.why)}.</p>` : ''}`
    : V.ended ? `<p class="note">Договор кончился ${esc(SIM.date(V.ended.t))}: ${esc(V.ended.why)}.</p>` : `<p class="note">Договор — это условия союза: каждый сезон деревни кладут долю амбара в общий сбор; голодную кормит сбор; выйти может каждая и забрать своё.</p>`;
  const offers = (V.offers || []).length ? `<p class="rel"><b>${V.members ? 'Союзники вне договора' : 'С кем можно заключить'}</b></p><ul>${V.offers.map(offer).join('')}</ul>` : '';
  const notes = V.notes.length ? `<details class="hu-notes"><summary>Что было по договору</summary><ul>${V.notes.map(x => `<li><small>${esc(SIM.date(x.t))}</small> ${esc(x.text)}</li>`).join('')}</ul></details>` : '';
  return `<div class="rel hero-union"><b>Договор союза</b>${V.members ? ` <small class="note">${V.members.map(m => '«' + esc(m.name) + '»').join(', ')}</small>` : ''}${head}${offers}${notes}</div>`;
}
// a letter when the store feeds a village or a village leaves the treaty
function unionTick() {
  if (!heroOn() || !S.hero.union) return;
  const U = S.hero.union, last = U.notes[U.notes.length - 1], mark = last ? last.t + ':' + U.notes.length + ':' + last.text.length : '';
  if (UNION_UI.n === null || UNION_UI.id !== S.hero.id) { UNION_UI.n = mark; UNION_UI.id = S.hero.id; return; }
  if (mark === UNION_UI.n) return;
  UNION_UI.n = mark;
  if (!last || !['help', 'out', 'end'].includes(last.k)) return;
  campNote(`<em>Договор союза · ${esc(SIM.date(S.tick))}</em><p>${esc(last.text)}.</p><div class="fbtn"><button type="button" data-note-union>К договору</button></div>`, 16000);
}
document.addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-pact],[data-note-union]');
  if (!t) return;
  if (t.dataset.noteUnion !== undefined) { const el = $('campNote'); if (el) el.hidden = true; if (typeof openHeroPane === 'function') openHeroPane(); return; }
  const a = heroA(); if (!a) return;
  const [op, g, share] = t.dataset.pact.split(':');
  heroOrder('pact', { by: a.id, op, g: +g, ...(share && { share }) }, op === 'join' ? 'звать в договор союза' : 'выйти из договора');
});
