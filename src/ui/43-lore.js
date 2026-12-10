/* ---------- К4 & В4: the «Предания» tab — peoples, faiths, the island's legends next to the truth, places of memory ---------- */
// Everything here is read from the world (К1–К3, В1–В3): S.peoples, S.faiths, g.cult, g.myths, g.mem, S.places. Nothing is decided here.
let loreKey = '', loreShowPlaces = false, loreCmp = [null, null];
const LORE_KIND = { origin: 'основание', blood: 'битва', war: 'Великая война', woe: 'беда', power: 'власть', name: 'имя места' };
const PLACE_KIND = { battle: 'место битвы', sea: 'память о море', plague: 'моровая яма', origin: 'камень основания', mound: 'курган' };
const FAITH_LIFE_ZEAL = {
  warm: 'жрец благословляет и советует, вождь правит сам',
  zealous: 'жрец может осудить вождя, иноверцев склоняют к вере',
  fanatic: 'слово жреца выше слова вождя, иноверцам тяжело'
};
const FAITH_LIFE_STANCE = {
  open: 'с иноверцами живут мирно и ищут союзов',
  reserved: 'с иноверцами осторожны',
  hostile: 'на иноверцев идут войной охотнее, осквернения не прощают'
};
const FAITH_HEAD_UI = {
  'вера': { gen: 'веры', dat: 'вере', acc: 'веру', ins: 'верой', pre: 'вере' },
  'культ': { gen: 'культа', dat: 'культу', acc: 'культ', ins: 'культом', pre: 'культе' }
};
const FAITH_BRANCH_RE = / \((истинная|ревнителей|чистая|обновлённая|старая)\)$/;
const villagesNow = () => S.groups.filter(g => g.home && !g.dead);
function faithNameCase(f, c) {
  if (typeof SIM.faithCase === 'function') return SIM.faithCase(f, c);
  const n = (f && f.name) || '';
  const i = n.indexOf(' '), head = i < 0 ? n : n.slice(0, i), forms = FAITH_HEAD_UI[head.toLowerCase()];
  return forms && forms[c] ? forms[c] + (i < 0 ? '' : n.slice(i)) : n;
}
function faithPeopleTxt(n) {
  const w = n % 10 === 1 && n % 100 !== 11 ? 'человек' : (n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14)) ? 'человека' : 'человек';
  return `${n} ${w}`;
}
function faithCharWords(f) {
  if (!f || !f.zeal) return '';
  return [SIM.FAITH_CHAR.zeal.words[f.zeal], SIM.FAITH_CHAR.stance.words[f.stance], SIM.FAITH_CHAR.mode.words[f.mode]].filter(Boolean).join(', ');
}
function faithLifeDesc(f) {
  if (!f || !f.zeal) return '';
  const parts = [FAITH_LIFE_ZEAL[f.zeal], FAITH_LIFE_STANCE[f.stance], f.usury === 'ban' ? 'запрещает проценты по займам' : ''].filter(Boolean);
  return parts.join('; ');
}
function faithParentId(id, f, all) {
  if (f && f.parent && all[f.parent] && f.parent !== id) return f.parent;
  const n = (f && f.name) || '';
  if (!FAITH_BRANCH_RE.test(n)) return null;
  const base = n.replace(FAITH_BRANCH_RE, '');
  for (const [pid, pf] of Object.entries(all)) {
    if (pid !== id && pf && pf.name === base) return pid;
  }
  return null;
}
function faithMentions(hay, forms) {
  if (!hay) return false;
  for (const form of forms) {
    if (!form) continue;
    let idx = hay.indexOf(form);
    while (idx !== -1) {
      const next = hay.slice(idx + form.length, idx + form.length + 2);
      const after = next[0] || '';
      if (next !== ' (' && !/[А-Яа-яЁёA-Za-z0-9]/.test(after)) return true;
      idx = hay.indexOf(form, idx + 1);
    }
  }
  return false;
}
function faithEventsMap(all, sacredByFaith) {
  const now = clockNow(), byId = new Map();
  for (const e of S.events || []) if (e && e.type === 'faith' && SIM.eventTime(e) <= now) byId.set(e.id, e);
  for (const e of Object.values(S.evArch || {})) if (e && e.type === 'faith' && SIM.eventTime(e) <= now) byId.set(e.id, e);
  const allEvs = [...byId.values()].sort((a, b) => SIM.eventTime(b) - SIM.eventTime(a) || b.id - a.id);
  const out = {};
  for (const [id, f] of Object.entries(all)) {
    const forms = [...new Set([f.name, faithNameCase(f, 'gen'), faithNameCase(f, 'acc'), faithNameCase(f, 'dat'), faithNameCase(f, 'ins')].filter(Boolean))];
    const placeNames = (sacredByFaith[id] || []).map(p => p.name).filter(Boolean);
    const list = [];
    for (const e of allEvs) {
      const explicit = e.faith === id || (Array.isArray(e.faiths) && e.faiths.includes(id));
      const hay = `${e.text || ''}\n${e.why || ''}`;
      const hitPlace = placeNames.some(pn => (e.text || '').includes(pn));
      if (explicit || faithMentions(hay, forms) || hitPlace) {
        list.push(e);
        if (list.length >= 3) break;
      }
    }
    out[id] = list;
  }
  return out;
}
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
// В4: living faiths (sorted by believers), their character, village impact, villages, schisms, sacred places, recent events; extinct faiths collapsed
function loreFaiths() {
  const all = S.faiths || {}, entries = Object.entries(all);
  if (!entries.length) return '<p class="empty">Вер на острове пока нет: святилищ ещё не ставили и верований с родины не сохранилось.</p>';
  const counts = {};
  for (const a of S.agents) if (a.faith) counts[a.faith] = (counts[a.faith] || 0) + 1;
  const vsByFaith = {};
  for (const g of villagesNow()) if (g.faith) (vsByFaith[g.faith] || (vsByFaith[g.faith] = [])).push(g);
  for (const list of Object.values(vsByFaith)) list.sort((a, b) => b.members.length - a.members.length);
  const sacredByFaith = {};
  for (const p of S.places || []) if (p.sacred) (sacredByFaith[p.sacred] || (sacredByFaith[p.sacred] = [])).push(p);
  const parentOf = {}, childrenOf = {};
  for (const [id, f] of entries) {
    const pid = faithParentId(id, f, all);
    if (pid) { parentOf[id] = pid; (childrenOf[pid] || (childrenOf[pid] = [])).push([id, f]); }
  }
  const evsByFaith = faithEventsMap(all, sacredByFaith);
  const living = entries.filter(([id]) => (counts[id] || 0) > 0).sort((a, b) => (counts[b[0]] || 0) - (counts[a[0]] || 0) || (a[1].founded || 0) - (b[1].founded || 0));
  const extinct = entries.filter(([id]) => !(counts[id] || 0)).sort((a, b) => (a[1].founded || 0) - (b[1].founded || 0));
  const liveHtml = living.length ? living.map(([id, f]) => {
    const n = counts[id] || 0;
    const ch = faithCharWords(f), life = faithLifeDesc(f);
    const vs = vsByFaith[id] || [];
    const pid = parentOf[id], pf = pid && all[pid];
    const kids = childrenOf[id] || [];
    const sacred = sacredByFaith[id] || [];
    const evs = evsByFaith[id] || [];
    const branchParts = [];
    if (pf) branchParts.push(`Откололась от ${esc(faithNameCase(pf, 'gen'))}${counts[pid] ? '' : ' (угасла)'}`);
    if (kids.length) branchParts.push(`Откололись ветви: ${kids.map(([cid, cf]) => `${esc(cf.name)}${counts[cid] ? ` (${faithPeopleTxt(counts[cid])})` : ' (угасла)'}`).join(', ')}`);
    return `<article class="lore-card faith-card">
      <h4><i class="lore-sw" style="background:${hueC(f.hue)}"></i>${esc(f.name)} <small>· ${faithPeopleTxt(n)}${f.founded !== undefined ? ` · с г.${Math.floor(f.founded / 360)}` : ''}</small></h4>
      ${ch ? `<p class="faith-char">${esc(ch[0].toUpperCase() + ch.slice(1))}.</p>` : ''}
      ${life ? `<p class="faith-life"><b>В жизни деревни:</b> ${esc(life)}.</p>` : ''}
      ${vs.length ? `<p class="faith-meta"><b>Деревни:</b> ${vs.map(v => `<button class="evlink" data-vh="${v.id}">«${esc(v.name)}»</button>${v.priestRule ? ' <small>(правит жрец)</small>' : ''}`).join(' ')}</p>` : '<p class="who">Своих деревень нет — последователи живут среди иноверцев.</p>'}
      ${branchParts.length ? `<p class="who">${branchParts.join('. ')}.</p>` : ''}
      ${sacred.length ? `<div class="faith-sub"><b>Святые места:</b><ul class="vh-turns">${sacred.map(p => `<li><b>${esc(p.name)}</b> <small>— почитают ${esc(p.hero || 'героя')}</small> <button class="evlink" data-place="${p.id}">на карте</button>${evLink(p.cultEv || p.ev)}</li>`).join('')}</ul></div>` : ''}
      ${evs.length ? `<div class="faith-sub"><b>Последние события:</b><ul class="vh-turns">${evs.map(e => `<li><time>г.${Math.floor(e.t / 360)}</time><button class="evlink" data-ev="${e.id}">${esc(e.text)}</button></li>`).join('')}</ul></div>` : ''}
    </article>`;
  }).join('') : '<p class="empty">Живых вер сейчас нет.</p>';
  const extHtml = extinct.length ? `<details class="vh-more faith-extinct"><summary>Угасшие веры (${extinct.length})</summary><ul class="vh-turns">${extinct.map(([id, f]) => {
    const ch = faithCharWords(f), pid = parentOf[id], pf = pid && all[pid], sacred = sacredByFaith[id] || [];
    return `<li><i class="lore-sw" style="background:${hueC(f.hue)}"></i><b>${esc(f.name)}</b> <small>${f.founded !== undefined ? `г.${Math.floor(f.founded / 360)}` : ''}${ch ? ` · ${esc(ch)}` : ''}${pf ? ` · от ${esc(faithNameCase(pf, 'gen'))}` : ''}${sacred.length ? ` · святых мест: ${sacred.length}` : ''}</small></li>`;
  }).join('')}</ul></details>` : '';
  return liveHtml + extHtml;
}
// compare two villages side by side: people, faith, customs, legends, memories
function loreCompare() {
  const vs = villagesNow(); if (vs.length < 2) return '';
  const [a, b] = loreCmp.map((id, i) => S._g.get(id) || vs[i]);
  const opt = sel => vs.map(v => `<option value="${v.id}"${v === sel ? ' selected' : ''}>${esc(v.name)}</option>`).join('');
  const peopleName = g => { const p = g.people && (S.peoples || []).find(x => x.id === g.people); return p ? `${p.self} (${p.exo})` : 'вне народов'; };
  const faithName = g => { const f = g.faith && S.faiths && S.faiths[g.faith]; return f ? f.name : 'нет'; };
  const faithChar = g => { const f = g.faith && S.faiths && S.faiths[g.faith]; return f && f.zeal ? faithCharWords(f) : '—'; };
  const row = (label, f) => { const x = f(a), y = f(b); return `<tr${x === y ? '' : ' class="lore-diff"'}><th>${label}</th><td>${esc(x)}</td><td>${esc(y)}</td></tr>`; };
  const ck = k => g => g.cult ? (k === 'sign' ? `${SIM.cultWord('color', g.cult.color)}, ${SIM.cultWord('pattern', g.cult.pattern)}` : SIM.cultWord(k, g.cult[k])) : '—';
  return `<div class="lore-cmp"><label>Сравнить <select data-cmp="0">${opt(a)}</select></label> <label>и <select data-cmp="1">${opt(b)}</select></label>
    <table class="vh-table"><thead><tr><th></th><th>«${esc(a.name)}»</th><th>«${esc(b.name)}»</th></tr></thead><tbody>
    ${row('народ', peopleName)}${row('вера', faithName)}${row('характер веры', faithChar)}${row('знак', ck('sign'))}${Object.keys(SIM.CULT).filter(k => k !== 'color' && k !== 'pattern').map(k => row(SIM.CULT[k].name.toLowerCase(), ck(k))).join('')}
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
  return `<ul class="vh-turns">${ps.slice(0, 60).map(p => { const g = S._g.get(p.g), state = p.sacred ? `святое место ${esc(faithNameCase(S.faiths && S.faiths[p.sacred], 'gen') || '')}: здесь почитают ${esc(p.hero || '')}, сюда ходят паломники` : p.cursed ? 'проклятое место — туда не ходят' : p.forgot ? 'имя осталось, а почему так зовут, уже не помнят' : 'помнят'; return `<li><b>${esc(p.name)}</b> <small>${PLACE_KIND[p.kind] || ''}, г.${Math.floor(p.t / 360)}${g ? `, «${esc(g.name)}»` : ''} — ${state}</small> <button class="evlink" data-place="${p.id}">на карте</button>${p.ev ? ` <button class="evlink" data-ev="${p.ev}" aria-label="Открыть событие">↗</button>` : ''}</li>`; }).join('')}</ul>${ps.length > 60 ? `<p class="who">И ещё ${ps.length - 60}.</p>` : ''}`;
}
function lore(force) {
  const box = $('lore'); if (!box || $('p-lore').hidden) return;
  const k = `${Math.floor(S.tick / 360)}:${(S.peoples || []).length}:${Object.keys(S.faiths || {}).length}:${(S.places || []).length}:${typeof wayStateSig === 'function' ? wayStateSig(S) : 0}:${S.evId || 0}:${loreCmp.join(',')}:${loreShowPlaces}`;
  if (!force && k === loreKey) return; loreKey = k;
  box.innerHTML = `${typeof loreTopHtml === 'function' ? loreTopHtml() : ''}<section><h3>Народы</h3>${lorePeoples()}${loreCompare()}</section>
    <section><h3>Веры</h3>${loreFaiths()}</section>
    <section><h3>Предания острова</h3>${loreMyths()}</section>
    <section><h3>Места памяти</h3><label class="chk"><input type="checkbox" id="loreShow"${loreShowPlaces ? ' checked' : ''}> показывать имена мест на карте при любом приближении</label>${lorePlaces()}</section>
    <section><h3>Дороги</h3>${typeof loreWays === 'function' ? loreWays() : ''}</section>`;
}
document.addEventListener('change', ev => {
  const s = ev.target.closest && ev.target.closest('[data-cmp]'); if (s) { loreCmp[+s.dataset.cmp] = +s.value; lore(true); return; }
  if (ev.target.id === 'loreShow') { loreShowPlaces = ev.target.checked; lore(true); }
});
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-place]'); if (!b) return;
  const p = (S.places || []).find(x => x.id === +b.dataset.place); if (!p) return;
  if (typeof gotoMapPoint === 'function') gotoMapPoint(p.x, p.y, 2.6, 260);
  else { vt = { x: p.x, y: p.y, z: 2.6 }; if (typeof fly3D === 'function' && V3.on) fly3D(p.x, p.y); }
});
