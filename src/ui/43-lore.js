/* ---------- К4: the «Предания» tab — peoples, the island's legends next to the truth, places of memory ---------- */
// Everything here is read from the world (К1–К3): S.peoples, g.cult, g.myths, g.mem, S.places. Nothing is decided here.
let loreKey = '', loreShowPlaces = false, loreCmp = [null, null];
const LORE_KIND = { origin: 'основание', blood: 'битва', war: 'Великая война', woe: 'беда', power: 'власть', name: 'имя места' };
const PLACE_KIND = { battle: 'место битвы', sea: 'память о море', plague: 'моровая яма', origin: 'камень основания', mound: 'курган' };
const villagesNow = () => S.groups.filter(g => g.home && !g.dead);
function lorePeoples() {
  const ps = S.peoples || [];
  if (!ps.length) return '<p class="empty">Народов пока нет: деревни ещё не сошлись в общих знаках и обычаях.</p>';
  return ps.map(p => {
    const vs = p.villages.map(id => S._g.get(id)).filter(Boolean), c = vs[0] && vs[0].cult;
    const shared = c ? Object.keys(SIM.CULT).filter(k => k !== 'color' && k !== 'pattern' && vs.every(v => v.cult && v.cult[k] === c[k])).map(k => SIM.cultWord(k, c[k])) : [];
    const myths = vs.reduce((s, v) => s + (v.myths || []).length, 0), pop = vs.reduce((s, v) => s + v.members.length, 0);
    return `<article class="lore-card"><h4><i class="lore-sw" style="background:${SIM.COLOR_HEX[p.color] || '#999'}"></i>${esc(p.self)} <small>— соседи зовут их ${esc(p.exo)}</small></h4>
      <p>${vs.map(v => `<button class="evlink" data-vh="${v.id}">«${esc(v.name)}»</button>`).join(' ')} · ${pop} чел. · с г.${Math.floor(p.born / 360)}</p>
      <p class="who">Знак: ${esc(SIM.cultWord('color', p.color))}, ${esc(SIM.cultWord('pattern', p.pattern))}${shared.length ? `. Общее: ${esc(shared.join('; '))}` : ''}. Преданий у народа: ${myths}.</p></article>`;
  }).join('') + (() => { const lone = villagesNow().filter(g => !g.people); return lone.length ? `<p class="who">Вне народов: ${lone.map(g => `«${esc(g.name)}»`).join(', ')}.</p>` : ''; })();
}
// compare two villages side by side: people, customs, legends, memories
function loreCompare() {
  const vs = villagesNow(); if (vs.length < 2) return '';
  const [a, b] = loreCmp.map((id, i) => S._g.get(id) || vs[i]);
  const opt = sel => vs.map(v => `<option value="${v.id}"${v === sel ? ' selected' : ''}>${esc(v.name)}</option>`).join('');
  const peopleName = g => { const p = g.people && (S.peoples || []).find(x => x.id === g.people); return p ? `${p.self} (${p.exo})` : 'вне народов'; };
  const row = (label, f) => { const x = f(a), y = f(b); return `<tr${x === y ? '' : ' class="lore-diff"'}><th>${label}</th><td>${esc(x)}</td><td>${esc(y)}</td></tr>`; };
  const ck = k => g => g.cult ? (k === 'sign' ? `${SIM.cultWord('color', g.cult.color)}, ${SIM.cultWord('pattern', g.cult.pattern)}` : SIM.cultWord(k, g.cult[k])) : '—';
  return `<div class="lore-cmp"><label>Сравнить <select data-cmp="0">${opt(a)}</select></label> <label>и <select data-cmp="1">${opt(b)}</select></label>
    <table class="vh-table"><thead><tr><th></th><th>«${esc(a.name)}»</th><th>«${esc(b.name)}»</th></tr></thead><tbody>
    ${row('народ', peopleName)}${row('знак', ck('sign'))}${Object.keys(SIM.CULT).filter(k => k !== 'color' && k !== 'pattern').map(k => row(SIM.CULT[k].name.toLowerCase(), ck(k))).join('')}
    ${row('строй', g => (RC.get(g.id) || {}).type || '—')}${row('преданий', g => String((g.myths || []).length))}${row('помнят событий', g => String((g.mem || []).length))}
    </tbody></table><p class="who">Выделены строки, где деревни расходятся.</p></div>`;
}
// all legends of the island; the tellings of one event stand together
function loreMyths() {
  const byEv = new Map();
  for (const g of villagesNow()) for (const y of g.myths || []) { const k = y.ev; if (!byEv.has(k)) byEv.set(k, []); byEv.get(k).push([g, y]); }
  if (!byEv.size) return '<p class="empty">Преданий пока нет: память о прошлом ещё жива у свидетелей.</p>';
  const versions = l => new Set(l.map(([, y]) => y.text)).size;
  const groups = [...byEv.values()].sort((p, q) => versions(q) - versions(p) || p[0][1].src.t - q[0][1].src.t);
  return groups.map(list => {
    const [g0, y0] = list[0], truth = visibleEvent(y0.ev);
    // the same words told in several villages are one telling; only different words are different versions
    const byText = new Map(); for (const [g, y] of list) { if (!byText.has(y.text)) byText.set(y.text, { y, who: [] }); byText.get(y.text).who.push(`«${esc(g.name)}»${y.version === 'old' ? ' (свергнутый род)' : ''}`); }
    const tellings = [...byText.values()].map(({ y, who }) => `<li><b>${who.length > 1 ? `Так рассказывают в ${who.slice(0, -1).join(', ')} и ${who[who.length - 1]}` : who[0]}</b>${y.carried ? ` <small>принесено из «${esc(y.carried)}»</small>` : ''}: «${esc(y.text)}»${y.diff.length ? `<br><small>чем отличается: ${esc(y.diff.join('; '))}</small>` : ''}</li>`).join('');
    const nv = byText.size;
    return `<article class="lore-card"><h4>${LORE_KIND[y0.kind] || 'предание'}${nv > 1 ? ` · ${nv} ${nv < 5 ? 'версии' : 'версий'}` : ''}</h4>
      <ul class="vh-turns">${tellings}</ul>
      <p class="who">Как было: ${truth ? `<button class="evlink" data-ev="${y0.ev}">${esc(truth.text)}</button> (г.${Math.floor(truth.t / 360)})` : 'событие утрачено'}</p></article>`;
  }).join('');
}
// places of memory: name, what happened there, whether it is still remembered or haunted; a button shows it on the map
function lorePlaces() {
  const ps = (S.places || []).slice().sort((p, q) => q.t - p.t);
  if (!ps.length) return '<p class="empty">Мест с именами пока нет.</p>';
  return `<ul class="vh-turns">${ps.slice(0, 60).map(p => { const g = S._g.get(p.g), state = p.sacred ? `святое место веры ${esc((S.faiths[p.sacred] || {}).name || '')}: здесь почитают ${esc(p.hero || '')}, сюда ходят паломники` : p.cursed ? 'проклятое место — туда не ходят' : p.forgot ? 'имя осталось, а почему так зовут, уже не помнят' : 'помнят'; return `<li><b>${esc(p.name)}</b> <small>${PLACE_KIND[p.kind] || ''}, г.${Math.floor(p.t / 360)}${g ? `, «${esc(g.name)}»` : ''} — ${state}</small> <button class="evlink" data-place="${p.id}">на карте</button>${p.ev ? ` <button class="evlink" data-ev="${p.ev}" aria-label="Открыть событие">↗</button>` : ''}</li>`; }).join('')}</ul>${ps.length > 60 ? `<p class="who">И ещё ${ps.length - 60}.</p>` : ''}`;
}
function lore(force) {
  const box = $('lore'); if (!box || $('p-lore').hidden) return;
  const k = `${Math.floor(S.tick / 360)}:${(S.peoples || []).length}:${(S.places || []).length}:${loreCmp.join(',')}:${loreShowPlaces}`;
  if (!force && k === loreKey) return; loreKey = k;
  box.innerHTML = `<section><h3>Народы</h3>${lorePeoples()}${loreCompare()}</section>
    <section><h3>Предания острова</h3>${loreMyths()}</section>
    <section><h3>Места памяти</h3><label class="chk"><input type="checkbox" id="loreShow"${loreShowPlaces ? ' checked' : ''}> показывать имена мест на карте при любом приближении</label>${lorePlaces()}</section>`;
}
document.addEventListener('change', ev => {
  const s = ev.target.closest && ev.target.closest('[data-cmp]'); if (s) { loreCmp[+s.dataset.cmp] = +s.value; lore(true); return; }
  if (ev.target.id === 'loreShow') { loreShowPlaces = ev.target.checked; lore(true); }
});
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-place]'); if (!b) return;
  const p = (S.places || []).find(x => x.id === +b.dataset.place); if (!p) return;
  vt = { x: p.x, y: p.y, z: 2.6 }; if (typeof fly3D === 'function' && V3.on) fly3D(p.x, p.y);
  plate.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
});
