/* ---------- КМ11.3 Тайны на местности: на странице ---------- */
// The hero pane: what you have found (newest first) and what lies near that you have not seen, with «Сходить
// посмотреть». A letter when a walk or a day brings a new place. The map names a place only once you have been there.
const FIND_UI = { n: null };
function heroFindHtml(a) {
  if (typeof SIM.findView !== 'function') return '';
  const V = SIM.findView(S, 6), near = SIM.findNear(S, 4);
  if (!V.list.length && !near.length) return '';
  const li = f => `<li class="hf-card">
    <div class="hf-card-top"><b>${esc(f.name)}</b><span class="hf-tag">${esc(f.word)}</span></div>
    <div class="hf-card-meta">${esc(SIM.date(f.t))}${f.x != null ? ` · <button type="button" class="evlink" data-goto="${Math.round(f.x)},${Math.round(f.y)}">на карте</button>` : ''}</div>
    <p class="hf-card-txt">${esc(f.lines.join(' '))}</p>
  </li>`;
  const nl = x => `<li class="hf-near-card">
    <div class="hf-near-info">
      <b>${x.heard ? `«${esc(x.heard)}»` : x.ruin ? 'Заброшенное селище' : 'Неведомое место'}</b>
      <span>${String(x.km).replace('.', ',')} км ${esc(x.dir)}${x.heard ? ' · слышали, но не видели' : ''}</span>
    </div>
    ${x.can
      ? `<button type="button" class="hf-go-btn" data-hero-look="${Math.round(x.x)},${Math.round(x.y)}" title="День пути туда и обратно: вернётесь усталым">Сходить посмотреть</button>`
      : V.away ? '' : '<small class="hf-far">за день не дойти</small>'}
  </li>`;
  return `<details class="rel hero-find hf-panel"${V.list.length ? '' : ' open'}><summary><b>Тайны на местности</b> <span class="hf-count">найдено ${V.total} из ${V.all}</span></summary>
    <div class="hf-body">
      ${V.list.length ? `<ul class="hf-list">${V.list.map(li).join('')}</ul>` : '<p class="note">Пока вы знаете только то, что видно от дома. Что за холмом — узнаешь, только придя.</p>'}
      ${near.length ? `<div class="hf-subhead">Рядом, но не видели</div>${V.away ? `<p class="note">Вы сами ${esc(V.away)}: что попадётся по пути, узнаете; сходить к месту нарочно можно, когда вернётесь.</p>` : ''}<ul class="hf-near-list">${near.map(nl).join('')}</ul>` : ''}
    </div></details>`;
}
// the card of a place the hero has not been to: only that it is there, which way, and the road
function unfoundPlaceHtml(p) {
  if (typeof heroOn !== 'function' || !heroOn() || !SIM.placeFound || SIM.placeFound(S, p.id)) return '';
  const st = typeof SIM.heroStones === 'function' ? SIM.heroStones(S) : null;
  if (st && st.known && st.place && st.place.id === p.id) return '';
  const x = SIM.findNear(S, 999).find(z => z.key === 'p' + p.id), V = SIM.findView(S, 0);
  const how = x ? `${String(x.km).replace('.', ',')} км ${x.dir}` : '';
  const art = typeof CHRONICLE_ART !== 'undefined' && CHRONICLE_ART.sceneSvg
    ? `<div class="hf-unfound-art">${CHRONICLE_ART.sceneSvg('omen', 'Место, где вы не бывали')}</div>` : '';
  return `<div class="ci-wrap ci-place hero-unfound">${art}<div class="ci-phead"><h3 class="ci-name">Место, где вы не бывали</h3></div>
    <p class="note">${x && x.heard ? `Вы слышали о «${esc(x.heard)}», но своими глазами не видели. ` : 'Что здесь — узнаешь, только придя. '}${how ? `Отсюда ${esc(how)}.` : ''}</p>
    ${V.away ? `<p class="note">Вы сами ${esc(V.away)}: сходить можно, когда вернётесь.</p>` : x && x.can ? `<div class="fbtn"><button type="button" class="hf-go-btn" data-hero-look="${Math.round(p.x)},${Math.round(p.y)}" title="День пути туда и обратно: вернётесь усталым">Сходить посмотреть</button></div>` : '<p class="note">За день туда и обратно не обернуться.</p>'}</div>`;
}
// a letter for each new find (once; the first day's view from home is not news)
function findTick() {
  if (!heroOn() || typeof SIM.findView !== 'function') return;
  const H = S.hero, n = (H.finds || []).length, last = n ? H.finds[n - 1] : null, mark = last ? last.key + ':' + last.t : '';
  if (FIND_UI.n === null || FIND_UI.id !== H.id) { FIND_UI.n = mark; FIND_UI.id = H.id; return; }
  if (mark === FIND_UI.n) return;
  FIND_UI.n = mark;
  const me = heroA(), home = me && me.group && S._g.get(me.group); if (home && !home.home) return; // still looking for a shore: the list keeps it
  const V = SIM.findView(S, 8), low = k => k === 'ore' || k === 'salt' ? 2 : k === 'ruin' ? 1 : 0, fresh = V.list.filter(f => f.t === last.t).sort((x, y) => low(x.kind) - low(y.kind));
  if (!fresh.length) return;
  const f = fresh[0];
  const art = typeof CHRONICLE_ART !== 'undefined' && CHRONICLE_ART.sceneSvg
    ? `<div class="cn-art">${CHRONICLE_ART.sceneSvg(f.kind === 'old' ? 'omen' : 'summer', f.name)}</div>` : '';
  const gotoBtn = f.x != null ? `<button type="button" data-goto="${Math.round(f.x)},${Math.round(f.y)}">На карте</button>` : '';
  campNote(`${art}<em>Вы нашли новое место · ${esc(SIM.date(S.tick))}</em><p><b>${esc(f.name)}</b> — ${esc(f.word)}. ${esc(f.lines.join(' '))}</p>${fresh.length > 1 ? `<p class="note">И ещё: ${esc(fresh.slice(1).map(x => x.name).join(', '))}.</p>` : ''}<div class="fbtn">${gotoBtn}<button type="button" data-note-find>Все находки</button></div>`, 20000);
}
document.addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-hero-look],[data-note-find]');
  if (!t) return;
  if (t.dataset.noteFind !== undefined) { const el = $('campNote'); if (el) el.hidden = true; if (typeof openHeroPane === 'function') openHeroPane(); return; }
  const a = heroA(); if (!a) return;
  const [x, y] = t.dataset.heroLook.split(',').map(Number);
  heroOrder('look', { by: a.id, x, y }, 'сходить посмотреть');
});
