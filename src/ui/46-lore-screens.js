/* ---------- Лор на экране: Год Нулевой, век острова, Старый Круг, знамения, эпитафии ---------- */
// The lore fields of docs/LORE.md (ЛМ1–ЛМ7) shown to the player. Only reads SIM views; nothing here changes the world.
function landingHtml() {
  const L = SIM.landingView ? SIM.landingView(S) : null;
  if (!L) return '';
  const boats = (L.boats || []).map(b => `<div class="lore-boat"><b>${esc(b.title)}</b><small>${esc(b.kind)} с родины ${esc(b.name)}${b.shore ? `, ${esc(b.shore)}` : ''}</small><p>${esc(b.text)}</p></div>`).join('');
  return `<em>${esc(L.year0.title)}</em><strong>Первая высадка</strong><p>${esc(L.year0.text)}</p><p class="lore-saw">«${esc(L.year0.saying)}»</p>${boats}${L.tension ? `<p class="lore-tension">${esc(L.tension)}</p>` : ''}`;
}
function loreAgeHtml() {
  const v = SIM.ageView ? SIM.ageView(S) : null;
  if (!v || !v.now) return '';
  const past = v.ages.map(a => `<li><b>${esc(a.name)}</b> — с ${a.year}-го года${a.signs && a.signs.length ? `: ${esc(a.signs.join('; '))}` : ''}</li>`).join('');
  const next = v.next ? `<p class="rel">До «${esc(v.next.name)}» не хватает: ${esc(v.next.signs.join('; '))} (нужно признаков: ${v.next.need}).</p>` : '';
  return `<section><h3>${esc(v.now.name)}</h3><p class="lore-q">${esc(v.now.question)}</p><ul>${past}</ul>${next}</section>`;
}
function loreCircleHtml() {
  const c = SIM.circleView ? SIM.circleView(S) : [];
  if (!c.length) return '';
  return `<section><h3>За морем: Старый Круг</h3><ul>${c.map(x => `<li><b>${esc(x.name)}</b> — ${esc(x.word)} (с ${x.since}-го года): ${esc(x.news)}.</li>`).join('')}</ul></section>`;
}
function loreOmensHtml() {
  const o = SIM.omenView ? SIM.omenView(S).slice(-6).reverse() : [];
  if (!o.length) return '';
  const ev = id => { const e = id && visibleEvent(id); return e ? `${esc(e.text)}${evLink(id)}` : ''; };
  return `<section><h3>Знамения</h3><ul>${o.map(x => `<li>${x.year}-й год: ${ev(x.ev) || `знак ${esc(x.word)}`}</li>`).join('')}</ul></section>`;
}
function loreEpitaphsHtml() {
  const ls = (S.legends || []).slice(-6).reverse();
  if (!ls.length || !SIM.epitaph) return '';
  const rows = ls.map(l => { const e = SIM.epitaph(S, l.id); return e && e.text ? `<li>${esc(e.text)}</li>` : ''; }).filter(Boolean);
  return rows.length ? `<section><h3>Память ушедших</h3><ul class="lore-epi">${rows.join('')}</ul></section>` : '';
}
// the lore tab opens with the island's age, the old shores, the signs and the dead
function loreTopHtml() { return loreAgeHtml() + loreCircleHtml() + loreOmensHtml() + loreEpitaphsHtml(); }
// a person who is gone: the card keeps their epitaph
function goneCardHtml(id) {
  const e = SIM.epitaph && SIM.epitaph(S, id);
  const p = SIM.personOf && SIM.personOf(S, id);
  if (!e || !e.text) return '';
  return `<h3>${esc(p ? p.name : '')}</h3><p class="role">${p && p.sex === 'f' ? 'Её' : 'Его'} больше нет на острове.</p><div class="say-card"><q>${esc(e.text)}</q><p class="say-why">Эпитафия рода</p></div>`;
}
