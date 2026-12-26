/* ---------- ИВ2 «Моё дело на главном экране» ---------- */
// One card on the right of the campaign screen: the aim the player is after, what stands in the way now (people and
// numbers), 2–3 deeds that move it, and the village's threats only with a deed against them. The engine builds it
// (SIM.heroAim); here it is drawn and its buttons are wired to the orders the hero already has. The player's choice of
// aim is kept in the hero layer (S.hero.aim): it changes nothing in the world. The background worker sends a new world
// every day, and the choice went with the old one: a chief's tab «Жена» sprang back to «Дело вождя» (разбор 4). So the
// page keeps it too (AIM.pick, for the hero AIM.of) and lays it on every world it gets (aimKeep, from 01-world-runner).
const AIM = { key: '', min: false, more: false, pick: null, of: null };
function aimKeep(W) { if (W && W.hero && AIM.pick && AIM.of === W.hero.id) W.hero.aim = AIM.pick; }
// a name in the text becomes a link to the person (the first time it is named)
function aimText(s, who) {
  let h = esc(s || '');
  for (const id of who || []) {
    const p = S._a.get(id); if (!p) continue;
    const n = esc(p.name), i = h.indexOf(n);
    if (i >= 0) h = h.slice(0, i) + personBtn(id) + h.slice(i + n.length);
  }
  return h;
}
function aimActHtml(x, main) {
  const cls = `ca-opt${main ? ' is-main' : ''}`, l = esc(x.label);
  if (x.k === 'work') return `<button type="button" class="${cls}" data-aim-work="${x.opt}" title="Сменить дело сезона">${l}</button>`;
  if (x.k === 'cmd') return `<button type="button" class="${cls}" data-hero-cmd="${x.cmd}${x.arg != null ? `:${x.arg}` : ''}"${x.tip ? ` title="${esc(x.tip)}"` : ''}>${l}</button>`;
  if (x.k === 'form') return `<button type="button" class="${cls}" data-hero-form="${x.form}">${l}</button>`;
  if (x.k === 'share') return `<button type="button" class="${cls}" data-hero-share="${x.lvl}">${l}</button>`;
  if (x.k === 'pick') return `<button type="button" class="${cls}" data-aim-pick="${x.pick}">${l}</button>`;
  if (x.k === 'winter') return `<button type="button" class="${cls}" data-winter-open>${l}</button>`; // «Зима против вождя» (49-winter)
  if (x.k === 'oath') return `<button type="button" class="${cls}" data-oath-keep="${x.id}"${x.tip ? ` title="${esc(x.tip)}"` : ''}>${l}</button>`;
  if (x.k === 'forest') return `<button type="button" class="${cls}" data-camp="pickforest">${l}</button>`;
  if (x.k === 'sure') return heroTwoStep(x.cmd, x.label, x.tip || '').replace('<button type="button"', `<button type="button" class="${cls}"`).replace('class="main"', '');
  return `<button type="button" class="${cls}" data-hero-open>${l}</button>`;
}
// a chief on the way to the choice of the elder (58-elder): who, where he stands, what is known, and the road there
const aimRowHtml = r => `<li class="aim-row${r.tone ? ` is-${r.tone}` : ''}"><p>${personBtn(r.id)}${r.place ? `, «${esc(r.place)}»` : ''}${r.tail ? ` (${esc(r.tail)})` : ''}: <b>${esc(r.word)}</b></p>${r.hint ? `<small>${esc(r.hint)}</small>` : ''}${r.act ? aimActHtml(r.act, false) : r.no ? `<small class="aim-no">${esc(r.no[0].toUpperCase() + r.no.slice(1))}</small>` : ''}</li>`;
// on the map, under the name of a village: whom its chief is for (while the chiefs are choosing the elder)
const elderMark = (W, g) => (W && W.hero && typeof SIM.elderOn === 'function' && g.home && SIM.elderOn(W) ? SIM.elderWord(W, g.leader) : null);
// folded by the player, or for the time a window is open on a phone (49-now): there «+» folds that window away
const aimFolded = () => AIM.min || (typeof NOW !== 'undefined' && !!NOW.tight);
function aimRender() {
  const hud = $('campHud');
  let el = $('campAim');
  const on = heroOn() && hud && typeof SIM.heroAim === 'function';
  // ИВ6: while the card of another person is on screen it is the deed in hand: «Моё дело» steps aside
  // (В6: so does the long card of a business, with its price and its orders)
  const ci = on && (sel != null && sel !== S.hero.id && $('card')?.querySelector('.ci-wrap') || $('card')?.querySelector('.biz-sec'));
  document.body.classList.toggle('ci-person', !!(ci && ci.getClientRects().length));
  if (!on) { if (el) { el.hidden = true; AIM.key = ''; } return; }
  const a = heroA(), H = S.hero;
  const k = [S.tick, H.id, H.aim || '', (S.dayIntents || []).filter(d => d.status === 'draft').length, Math.round((a.wealth || 0) * 10), Math.round((H.logs || 0) * 10),
    H.task ? `${H.task.k}:${H.task.t}` : '', HERO_UI.sure || '', aimFolded(), AIM.more].join('|');
  if (el && AIM.key === k) return;
  AIM.key = k;
  const A = SIM.heroAim(S, H.aim || null);
  if (!el) { el = document.createElement('section'); el.id = 'campAim'; el.className = 'camp-aim'; el.setAttribute('aria-label', 'Моё дело'); hud.appendChild(el); }
  el.hidden = !A;
  if (!A) return;
  el.dataset.aim = A.key;
  el.classList.toggle('is-min', aimFolded());
  const tabs = A.open && A.open.length > 1 ? `<div class="aim-tabs" role="tablist">${A.open.map(o => `<button type="button" role="tab" class="aim-tab${o.key === A.key ? ' on' : ''}" aria-selected="${o.key === A.key}" data-aim-key="${o.key}">${esc(o.title)}</button>`).join('')}</div>` : '';
  const rest = A.acts.length - 1, acts = A.bread ? '' : A.acts.length ? `<div class="ca-opts aim-acts${AIM.more ? ' is-all' : ''}">${A.acts.slice(0, AIM.more ? 9 : 1).map((x, i) => aimActHtml(x, i === 0 && !x.no)).join('')}${rest > 0 ? `<button type="button" class="aim-more" data-aim-more aria-expanded="${AIM.more}">${AIM.more ? 'Свернуть' : `Другие шаги · ${rest}`}</button>` : ''}</div>` : '';
  const threat = t => `<div class="aim-threat"><span class="aim-warn">${esc(t.text)}</span>${t.act ? aimActHtml(t.act, false) + (t.act.k === 'oath' && t.act.tip ? `<small class="aim-tip">${esc(t.act.tip)}</small>` : '') : ''}</div>`;
  // a promise with a term and a button of its own is said before the deeds of the season: it is what people came for
  const due = (A.threats || []).filter(t => t.act && t.act.k === 'oath').map(threat).join(''), threats = (A.threats || []).filter(t => !(t.act && t.act.k === 'oath')).map(threat).join('');
  // разбор 2: the card was rebuilt every day even when nothing in it changed, so a press that spanned the dawn was lost
  // (the button under the mouse was a new one by the time it was let go): the same text keeps the same buttons
  const html = `<header class="aim-head"><em title="К чему вы идёте, что мешает и что с этим сделать. Другую цель можно выбрать внизу">Моё дело <small>к чему идёте</small></em><button type="button" class="aim-min" data-aim-min title="${aimFolded() ? 'Развернуть' : 'Свернуть'}" aria-label="${aimFolded() ? 'Развернуть' : 'Свернуть'}">${aimFolded() ? '+' : '−'}</button></header>
    <strong class="aim-title">${esc(A.title)}</strong>
    <div class="aim-body">${A.goal && A.goal !== A.title ? `<p class="aim-goal">${esc(A.goal)}</p>` : ''}
    ${due ? `<div class="aim-threats aim-due">${due}</div>` : ''}
    ${A.bread ? hungryBarHtml(A.bread) : ''}
    ${A.block ? `<p class="aim-block">${/^Сейчас: /.test(A.block) ? '' : '<b>Мешает:</b> '}${aimText(A.block, A.who)}</p>` : ''}
    ${A.rows ? `<ul class="aim-rows">${A.rows.map(aimRowHtml).join('')}</ul>` : ''}
    ${A.note ? `<p class="aim-note">${esc(A.note)}</p>` : ''}
    ${acts}${threats ? `<div class="aim-threats">${threats}</div>` : ''}${tabs}</div>`;
  if (AIM.html !== html || AIM.el !== el || !el.firstChild) { el.innerHTML = html; AIM.html = html; AIM.el = el; }
}
document.addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-aim-work],[data-aim-pick],[data-aim-key],[data-aim-min],[data-aim-more]');
  if (!t || !S || !heroOn()) return;
  const ds = t.dataset, a = heroA(), g = a && a.group && S._g.get(a.group);
  if (ds.aimMore !== undefined) { AIM.more = !AIM.more; aimRender(); return; }
  if (ds.aimMin !== undefined) { if (aimFolded() && !AIM.min) nowPick('-'); else { AIM.min = !AIM.min; if (!AIM.min && NOW.tight) nowPick('-'); } aimRender(); return; }
  if (ds.aimKey) { S.hero.aim = AIM.pick = ds.aimKey; AIM.of = S.hero.id; if (ds.aimKey === 'power' && typeof winCampPicked === 'function') winCampPicked(); aimRender(); return; }
  if (ds.aimPick) {
    if (playing) { playing = false; clockCredit = 0; if (mainRunner.busy) mainRunner.reset(); syncPlay(); }
    HERO_UI.pick = ds.aimPick; HERO_UI.form = null; HERO_UI.pickList = g ? pickList(ds.aimPick, a, g) : ''; openHeroPane(); return;
  }
  if (ds.aimWork) {
    const v = SIM.heroWork(S), p = v.opts.find(x => x.opt === ds.aimWork);
    if (p) heroOrder('work', { by: a.id, since: v.since, opt: p.opt, who: p.who }, p.label);
  }
});
window.__labAim = () => { const el = $('campAim'); return { aim: S && heroOn() ? SIM.heroAim(S, S.hero.aim || null) : null, shown: !!el && !el.hidden && getComputedStyle(el).display !== 'none', html: el ? el.innerText : '' }; };
