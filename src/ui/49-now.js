/* ---------- «Сейчас»: одно окно вместо пяти (разбор 8) ---------- */
// By the sixth year five windows stood on the campaign screen at once: the waiting questions, a letter, the season's
// result, the chronicler and «На уме», each choosing its own place. Now they share ONE place above the hero's card, and
// one of them is open: a question first, then the news, then «На уме». The rest are buttons under it with a count.
// The windows themselves are drawn where they were (49-choice, 49-daylife, 49-chronicle, 49-chances); this module only
// chooses which of them is seen, and keeps the queue of letters: one letter used to wipe out another unread.
const NOW = { pick: null, open: '', asks: '', taught: null, bar: null, key: '', live: null, liveCount: 0, openedAt: 0 };

/* --- the letters (Q2: unread letters never auto-expire and are never truncated to 6) --- */
const NOTES = [];
function campNote(html, ms = 0, data = {}) {
  // Freshest letter comes first; if the player is actively reading one (>600ms open), slip new ones right behind it
  const N = { html, data, seed: S && S.seed, t: S ? S.tick : 0 };
  const reading = NOTES.length && NOW.live === NOTES[0] && NOW.open === 'news' && NOW.openedAt > 0 && (performance.now() - NOW.openedAt) > 600 && N.t - NOW.live.t < 7;
  if (reading) NOTES.splice(1, 0, N); else NOTES.unshift(N);
  if (NOW.pick === '-') NOW.pick = null; // what was folded away was the old news
  noteDraw(); nowTick();
}
function noteDone() { NOTES.shift(); NOW.openedAt = 0; noteDraw(); nowTick(); }
function noteDraw() {
  // Only drop letters from another saga or from a future day (after loading an earlier save)
  for (let i = NOTES.length - 1; i >= 0; i--) if (!S || NOTES[i].seed !== S.seed || NOTES[i].t > S.tick) NOTES.splice(i, 1);
  let el = $('campNote');
  const N = NOTES[0];
  if (!el) {
    if (!N) return;
    el = document.createElement('div');
    el.id = 'campNote'; el.className = 'camp-note'; el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  const nTot = NOTES.length;
  if (NOW.live !== (N || null) || NOW.liveCount !== nTot) {
    if (NOW.live !== (N || null)) NOW.openedAt = N ? performance.now() : 0;
    NOW.live = N || null; NOW.liveCount = nTot;
    if (N) {
      const cnt = nTot > 1 ? `<span class="cn-cnt" title="Непрочитанные вести не исчезают сами">1 из ${nTot}</span>` : '';
      el.innerHTML = `${cnt}<button type="button" class="cn-x" data-note-x aria-label="Прочитано, закрыть" title="Прочитано (убрать из вестей)">×</button>${N.html}`;
    }
  }
  el.hidden = !N;
}

/* --- who has something to say --- */
const nowEl = { ask: () => $('campAsks'), note: () => $('campNote'), report: () => $('campSeasonReport'), voice: () => $('campChronVoice'), mind: () => $('campChances') };
const nowHas = k => { const e = nowEl[k](); return !!(e && !e.hidden); };
const nowCampaign = () => document.body.classList.contains('campaign') && !document.body.classList.contains('full-ui');
function nowPick(k) { NOW.pick = k; nowTick(); }
function nowTick() {
  const on = S && typeof heroOn === 'function' && heroOn() && nowCampaign();
  document.body.classList.toggle('now-on', !!on);
  if (!on) { if (NOW.bar) NOW.bar.hidden = true; NOW.open = ''; return; }
  if (NOW.live && (NOW.live !== NOTES[0] || NOW.live.seed !== S.seed)) noteDraw();
  const news = ['note', 'report', 'voice'].filter(nowHas), nNews = NOTES.length + (nowHas('report') ? 1 : 0) + (nowHas('voice') ? 1 : 0);
  const has = { ask: nowHas('ask'), news: news.length > 0, mind: nowHas('mind') };
  // a question that was not here before opens itself, whatever the player was reading
  const ids = has.ask ? $('campAsks').dataset.ids || '' : '', old = new Set(NOW.asks.split(','));
  if (ids !== NOW.asks) { if (ids && ids.split(',').some(i => !old.has(i))) NOW.pick = null; NOW.asks = ids; }
  if (NOW.pick && NOW.pick !== '-' && !has[NOW.pick]) NOW.pick = null;
  // in a new saga «На уме» shows itself till it has been read for a while (or folded), so that the player knows what stands behind the button
  const life = `${S.seed}`;
  let open = NOW.pick === '-' ? '' : NOW.pick || (has.ask ? 'ask' : has.news ? 'news' : has.mind && NOW.taught !== life ? 'mind' : '');
  if (open === 'mind' && NOW.pick || NOW.pick === '-' && NOW.open === 'mind') NOW.taught = life;
  NOW.open = open;
  document.body.dataset.now = open;
  const tight = !!open && innerWidth <= 900 && innerHeight <= 960; // a phone has room for one window: «Моё дело» keeps its title
  if (NOW.tight !== tight) { NOW.tight = tight; if (typeof aimRender === 'function') aimRender(); }
  const pane = !document.body.classList.contains('drawer-closed'); // the drawer covers the windows: no button is «open»
  const seen = open === 'news' ? news[0] : open;
  for (const k of Object.keys(nowEl)) { const e = nowEl[k](); if (e) e.classList.toggle('now-open', k === seen); }
  nowBar(has, { ask: has.ask ? ids.split(',').length : 0, news: nNews, mind: has.mind ? (CHANCE_UI.rows || []).length : 0 }, pane ? '' : open);
}
function nowBar(has, n, open) {
  let el = NOW.bar;
  if (!el) {
    el = NOW.bar = document.createElement('nav'); el.id = 'campNow'; el.className = 'camp-now'; el.setAttribute('aria-label', 'Что сейчас');
    document.body.appendChild(el);
  }
  const urg = has.ask && $('campAsks').dataset.urg === '1';
  let askDue = '';
  if (has.ask && typeof choiceWaiting === 'function') {
    const w = choiceWaiting().filter(x => x.side || (typeof CHOICE !== 'undefined' && CHOICE.shown.has(x.id) && CHOICE.open !== x.id));
    if (w.length) {
      const minLeft = Math.min(...w.map(x => Math.max(1, Math.round(x.left || 1))));
      askDue = minLeft <= 1 ? 'сегодня' : `${minLeft} дн.`;
    }
  }
  const chips = [
    ['ask', 'Ждут ответа', askDue ? `Ждут вашего ответа (ближайший срок: ${askDue}). Не ответите — решится без вас` : 'Просьбы и сцены со сроком. Не ответите в срок — решится без вас', askDue],
    ['mind', 'Можно сделать', 'Необязательные дела и возможности рядом. Можно сделать прямо сейчас', ''],
    ['news', 'Вести', 'Непрочитанные письма и события. Не исчезают сами — прочитанное остаётся в летописи', '']
  ].filter(c => has[c[0]]);
  const key = chips.map(c => `${c[0]}${n[c[0]]}:${c[3]}`).join() + open + urg;
  el.hidden = !chips.length;
  if (NOW.key !== key) {
    NOW.key = key;
    el.innerHTML = chips.map(([k, w, tip, due]) => `<button type="button" class="now-chip is-${k}${open === k ? ' on' : ''}${k === 'ask' && urg ? ' is-urg' : ''}" data-now="${k}" aria-expanded="${open === k}" title="${open === k ? 'Свернуть' : tip}"><span>${w}</span>${due ? `<small class="now-due">${esc(due)}</small>` : ''}<b>${n[k]}</b></button>`).join('');
  }
  nowSit(el, chips.length);
}
// above the hero's card, whatever its height
function nowSit(el, n) {
  const card = $('campHeroCard'), r = card && card.getBoundingClientRect(), h0 = r && r.height ? Math.round(innerHeight - r.top) : 16;
  // on a narrow screen the clock's buttons lie on the hero's card too: first they, then the windows
  const dock = innerWidth <= 900 && $('campTimeDock'), h = h0 + (dock && dock.offsetHeight ? dock.offsetHeight + 8 : 0), d = `${h0 + 8}px`;
  const a = `${h + 8}px`, b = `${h + 8 + (n ? el.offsetHeight + 8 : 0)}px`, ht = `${h0 + 10}px`, st = document.body.style;
  if (st.getPropertyValue('--now-a') !== a) st.setProperty('--now-a', a);
  if (st.getPropertyValue('--now-b') !== b) st.setProperty('--now-b', b);
  if (st.getPropertyValue('--dock-a') !== d) st.setProperty('--dock-a', d);
  if (st.getPropertyValue('--hero-top') !== ht) st.setProperty('--hero-top', ht);
  // …and «Моё дело» stands under the village's name and what is written below it
  if (innerWidth <= 900 && $('campTop')) {
    const t = `${Math.round($('campTop').getBoundingClientRect().bottom) + 6}px`;
    if (st.getPropertyValue('--top-b') !== t) st.setProperty('--top-b', t);
    const aim = $('campAim'), ab = aim && aim.getClientRects().length ? aim.getBoundingClientRect().bottom : $('campTop').getBoundingClientRect().bottom, m = `${Math.round(ab) + 8}px`;
    if (st.getPropertyValue('--aim-b') !== m) st.setProperty('--aim-b', m);
  }
  // the village's name and the line of a finished deed stand in the middle, as wide as the clock on the right lets them
  if (innerWidth > 900 && $('campTopRight') && $('campTopRight').offsetWidth) { const c = `${$('campTopRight').offsetWidth + 26}px`; if (st.getPropertyValue('--clock-w') !== c) st.setProperty('--clock-w', c); }
  const l = `${Math.round(Math.max(r ? r.right : 0, 396)) + 12}px`;
  if (st.getPropertyValue('--now-l') !== l) st.setProperty('--now-l', l);
  // the card grows and shrinks with the hero's day, the clock's buttons and «Моё дело» change their words: whoever stands
  // above or below them moves in the same frame, not at the next look a quarter of a second later
  if (typeof ResizeObserver === 'undefined') return;
  NOW.sizes ??= new ResizeObserver(() => { nowSit(NOW.bar, NOW.bar.hidden ? 0 : 1); }); NOW.sized ??= new WeakSet();
  for (const e of [card, el, $('campTimeDock'), $('campTop'), $('campTopRight'), $('campAim'), $('campEconomy')]) if (e && !NOW.sized.has(e)) { NOW.sized.add(e); NOW.sizes.observe(e); }
}
// Keep «Сейчас» in sync with DOM/world state; unread letters never expire on a timer (Q2)
setInterval(() => {
  nowTick();
  if (NOW.open === 'mind' && nowEl.mind().getClientRects().length && (NOW.mindFor = (NOW.mindFor || 0) + 250) >= 12000) { NOW.taught = `${S.seed}`; NOW.mindFor = 0; }
}, 250);
document.addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-now],[data-now-fold]');
  if (!t || t === document.body) return;
  if (!document.body.classList.contains('drawer-closed')) { document.body.classList.add('drawer-closed'); if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true); nowPick(t.dataset.now); return; }
  nowPick(t.dataset.nowFold !== undefined || NOW.open === t.dataset.now ? '-' : t.dataset.now);
});
window.__labNow = () => ({ waits: S && heroOn() ? sideAsks().filter(x => !CHOICE.sent.has(x.id)).map(x => ({ id: x.id, title: x.title })) : [], open: NOW.open, pick: NOW.pick, notes: NOTES.length, letters: NOTES.map(n => n.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)) });
