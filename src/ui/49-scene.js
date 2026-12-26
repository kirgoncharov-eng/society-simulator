/* ---------- В2 «Сцена» (движок — src/engine/58-scene.js, данные — 58-scenes-*.js, 58-secret.js) ---------- */
// Pure UI enrichment over the existing «Решать вам» card (49-choice.js + 99-campaign-modals.js).
// Reads only SIM.heroScenes(S), SIM.knowsEv(S, ev), visibleEvent(ev), S._a, S._g. Never mutates S,
// never exposes roll.p (only outcome win/lose), and displays dropped scenes (st: 'gone') quietly as «не случилось: <why>».
const SCENE_UI = {
  cacheKey: '',
  cacheVal: null,
  evCacheKey: '',
  evCacheSet: null,
  seenGone: new Set(),
  seenWorld: null,
  quietNote: null,    // { id, text, where, t }
  quietTimer: null,
  pinBox: null,
  pins: new Map()
};

const SCENE_ROLE_RU = {
  to: 'кому дано слово',
  debtor: 'должник',
  creditor: 'кому должны',
  heir: 'наследник',
  borrower: 'просит в долг',
  head: 'глава',
  host: 'хозяин пира',
  boaster: 'хвастун',
  rival: 'соперник',
  kin: 'родня',
  wit: 'свидетель',
  lender: 'сосед с зерном',
  young: 'молодой',
  other: 'супруг',
  inlaw: 'родня со стороны',
  neighbor: 'сосед',
  visitor: 'гость за дверью',
  listener: 'слушатель'
};

function sceneRoleWord(role, person) {
  if (role === 'young' && person) return person.sex === 'f' ? 'невеста' : 'жених';
  if (role === 'other' && person) return person.sex === 'f' ? 'невеста' : 'жених';
  if (role === 'neighbor' && person) return person.sex === 'f' ? 'соседка' : 'сосед';
  if (role === 'debtor' && person) return person.sex === 'f' ? 'должница' : 'должник';
  if (role === 'heir' && person) return person.sex === 'f' ? 'наследница' : 'наследник';
  if (role === 'rival' && person) return person.sex === 'f' ? 'соперница' : 'соперник';
  return SCENE_ROLE_RU[role] || '';
}

function sceneHeroView() {
  if (!S || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroScenes !== 'function') return null;
  const Z = S.scenes;
  const k = `${S.tick}|${S.hero?.id}|${Z ? `${Z.id}:${Z.open.length}:${Z.done.length}:${Z.done[0]?.id || 0}:${Z.done[0]?.st || ''}` : '0'}|${S.evId || 0}`;
  if (SCENE_UI.cacheKey === k && SCENE_UI.cacheVal) return SCENE_UI.cacheVal;
  SCENE_UI.cacheKey = k;
  SCENE_UI.cacheVal = SIM.heroScenes(S);
  return SCENE_UI.cacheVal;
}

function sceneForAsk(x) {
  if (!x || x.k !== 'scene') return null;
  const V = sceneHeroView();
  if (!V || !V.open.length) return null;
  return V.open.find(sc => sc.id === x.scene || sc.ask === x.id) || V.open[0] || null;
}

function sceneVillageOf(sc) {
  if (!sc || sc.g == null || !S || !S._g) return null;
  return S._g.get(sc.g) || null;
}

function sceneEventIds() {
  const V = sceneHeroView();
  if (!V) return null;
  const k = SCENE_UI.cacheKey;
  if (SCENE_UI.evCacheKey === k && SCENE_UI.evCacheSet) return SCENE_UI.evCacheSet;
  const set = new Set();
  for (const sc of V.done || []) if (sc.ev) set.add(sc.ev);
  SCENE_UI.evCacheKey = k;
  SCENE_UI.evCacheSet = set;
  return set;
}

function isSceneEvent(e) {
  if (!e || !e.id) return false;
  const ids = sceneEventIds();
  return !!(ids && ids.has(e.id));
}

function sceneCanKnowEv(evId) {
  if (!evId || !S) return false;
  if (typeof SIM.knowsEv === 'function' && !SIM.knowsEv(S, evId)) return false;
  return typeof visibleEvent === 'function' ? !!visibleEvent(evId) : true;
}

function sceneCauseEvent(e) {
  if (!e || !Array.isArray(e.causes) || !e.causes.length) return null;
  for (const cid of e.causes) {
    if (!sceneCanKnowEv(cid)) continue;
    const ce = typeof visibleEvent === 'function' ? visibleEvent(cid) : SIM.eventById(S, cid);
    if (ce) return ce;
  }
  return null;
}

// Chronicle inline link to a scene's inciting cause (causes), gated strictly by SIM.knowsEv
function sceneCauseLinkHtml(e) {
  if (!isSceneEvent(e)) return '';
  const c = sceneCauseEvent(e);
  if (!c) return '';
  const tip = `Завязка: ${c.text} (${typeof eventDate === 'function' ? eventDate(c) : ''})`;
  return ` <button type="button" class="ann-cause" data-ev="${c.id}" title="${esc(tip)}">завязка ↗</button>`;
}

/* ----- 1. Scene card enrichment: faces of cast + village place + cause link ----- */
function scenePlaceBarHtml(x, sc) {
  if (!sc) return '';
  const g = sceneVillageOf(sc);
  const gName = g ? g.name : '';
  const causeEv = x && x.ev && sceneCanKnowEv(x.ev) ? visibleEvent(x.ev) : null;
  return `<div class="sc-meta-bar" data-scene-id="${sc.id}"${sc.g != null ? ` data-scene-g="${sc.g}"` : ''}>
    <div class="sc-place-info">
      <span class="sc-place-dot" aria-hidden="true"></span>
      <span>${gName ? `Место: <b>«${esc(gName)}»</b>` : 'Место на карте'}</span>
      ${g && g.home ? '<em class="sc-map-flag">подсвечено на карте</em>' : ''}
    </div>
    <div class="sc-meta-acts">
      ${g && g.home ? `<button type="button" class="sc-meta-btn" data-scene-village="${g.id}" title="Показать деревню «${esc(gName)}» на карте">Показать на карте</button>` : ''}
      ${causeEv ? `<button type="button" class="sc-meta-btn" data-ev="${causeEv.id}" title="${esc(causeEv.text)}">Завязка ↗</button>` : ''}
    </div>
  </div>`;
}

function sceneCastStripHtml(x, sc) {
  if (!sc || !Array.isArray(sc.cast) || !sc.cast.length) return '';
  const chips = sc.cast.map(c => {
    const p = (S._a && S._a.get(c.id)) || (typeof SIM.personOf === 'function' ? SIM.personOf(S, c.id) : null);
    const nm = c.name || (p && p.name) || 'Житель';
    const roleTxt = sceneRoleWord(c.role, p);
    const port = p && typeof CAMP_HUD !== 'undefined' && CAMP_HUD.portraitSvg
      ? CAMP_HUD.portraitSvg(p, { tag: `sc_${sc.id}_${c.id}` })
      : '';
    const alive = !!(S._a && S._a.has(c.id));
    const attr = alive ? `data-cm-peek="${c.id}"` : '';
    return `<button type="button" class="sc-cast-chip${x && x.who === c.id ? ' is-lead' : ''}" ${attr}${alive ? '' : ' disabled'} title="${alive ? `Показать ${esc(nm)} на карте` : esc(nm)}">
      ${port ? `<span class="sc-cast-port">${port}</span>` : ''}
      <span class="sc-cast-txt"><b>${esc(nm)}</b>${roleTxt ? `<small>${esc(roleTxt)}</small>` : ''}</span>
    </button>`;
  }).join('');
  return `<div class="sc-cast-wrap">
    <span class="cm-kicker">Участники сцены · ${sc.cast.length}</span>
    <div class="sc-cast-strip">${chips}</div>
  </div>`;
}

/* ----- The scene's card: what is going on first, then the people, then what every answer gives and takes ----- */
const SC_TONE = { pay: 'pay', gain: 'gain', good: 'good', bad: 'bad', word: 'word' };
const scGiveChips = L => L.map(([t, tone]) => `<span class="sc-give tone-${SC_TONE[tone] || 'plain'}">${esc(t)}</span>`).join('');
function sceneGivesHtml(g) {
  if (!g) return '';
  const now = g.now && g.now.length ? `<span class="sc-gives">${scGiveChips(g.now)}</span>` : '';
  if (!g.odds) return now;
  const cap = w => w[0].toUpperCase() + w.slice(1), side = (word, L) => (L && L.length ? `<span class="sc-odds-row"><em>${word}</em>${scGiveChips(L)}</span>` : '');
  return `${now}<span class="sc-odds"><span class="sc-odds-top">Риск: ${esc(g.odds)}</span>${side(cap(g.yes || 'получится'), g.win && g.win.length ? g.win : g.lose && g.lose.length ? [[/^н/.test(g.yes || '') ? 'обойдётся' : 'увидите сами', '']] : [])}${side(cap(g.no || 'не получится'), g.lose)}</span>`;
}
function sceneModalHtml(x, h, rel, o) {
  SCENE_UI.rel = rel; // the stage asks the same (49-stage)
  const sc = sceneForAsk(x), g = sceneVillageOf(sc || {}), all = sc && Array.isArray(sc.cast) ? sc.cast.filter(c => !c.far) : [...new Set([x.who, x.w2, x.A, x.B])].filter(id => id != null).map(id => ({ id })), cast = all.filter(c => (!h || c.id !== h.id) && !(sc && sc.key === 'mut.go')); // there every answer has a face of its own
  const face = c => {
    const p = S._a && S._a.get(c.id); if (!p) return '';
    const r = rel(p), port = typeof CAMP_HUD !== 'undefined' ? CAMP_HUD.portraitSvg(p, { tag: `sm_${x.id}_${c.id}`, mood: r.mood }) : '';
    return `<button type="button" class="sc-face" data-person="${p.id}" title="Открыть карточку: ${esc(p.name)}"><span class="sc-face-port">${port}</span><span class="sc-face-txt"><b>${esc(p.name)}</b><small>${esc(o.role(p))}</small><i class="ci-rel tone-${r.tone}">${esc(r.label)}</i></span></button>`;
  };
  const have = o.have && /зерн|мер[аыу]?(?![а-яё])/.test(JSON.stringify(x.opts)), why = (x.why || []).filter(w => w && !(have && /^ваш запас — [\d,]+ мер[аы]?$/.test(w))), opts = x.opts.map(([k, label, then, gives]) => { const f = mutOptFace(sc, k); return `<button type="button" class="cm-opt-row sc-opt${k === x.def ? ' is-def' : ''}${f ? f.cls : ''}" data-ask-opt="${x.id}:${k}">${f ? f.html : ''}
      <span class="cm-opt-top"><b>${esc(label)}</b></span>${then ? `<span class="cm-opt-sub">${esc(then)}</span>` : ''}${sceneGivesHtml(gives)}</button>`; }).join('');
  const cause = x.ev && sceneCanKnowEv(x.ev) ? visibleEvent(x.ev) : null;
  return `<div class="cm-modal cm-dialogue cm-ornate ${sc ? 'cm-is-scene ' : ''}sc-modal${x.urgent ? ' cm-is-urgent' : ''}" data-scene-id="${sc ? sc.id : ''}"${sc && sc.g != null ? ` data-scene-g="${sc.g}"` : ''}>
    ${o.corners}
    <button type="button" class="cm-x" id="go" aria-label="Решить позже" title="Решить позже">×</button>
    <div class="cm-title-orn">${typeof taleEyebrowHtml === 'function' ? taleEyebrowHtml(x, sc) : ''}<h3>${o.title}</h3></div>
    ${x.about ? `<p class="sc-about">${esc(x.about)}</p>` : ''}
    ${cast.length ? `<div class="sc-faces">${cast.map(face).join('')}</div>` : ''}
    ${why.length ? `<ul class="sc-notes">${why.map(w => `<li>${esc(w.charAt(0).toUpperCase() + w.slice(1))}</li>`).join('')}</ul>` : ''}
    ${have ? `<p class="sc-have">${S.sea && S.sea.guest ? `<b>В лодке:</b> ${esc(measW(S.sea.grain))} зерна` : `<b>У вас:</b> ${esc(o.have)}`}</p>` : ''}
    <div class="cm-ans"><span class="cm-kicker">Что вы сделаете?</span><div class="cm-opt-stack">${opts}</div></div>
    <div class="cm-foot"><span>${o.foot}</span><span class="sc-foot-acts">${g && g.home ? `<button type="button" class="cm-link" data-scene-village="${g.id}">Где это: «${esc(g.name)}»</button>` : ''}${cause ? `<button type="button" class="cm-link" data-ev="${cause.id}" title="${esc(cause.text)}">С чего началось</button>` : ''}<button type="button" class="cm-link" data-cm-close>Решить позже</button></span></div>
  </div>`;
}

function sceneCardContextHtml(x) {
  const sc = sceneForAsk(x);
  if (!sc) return '';
  return `<div class="sc-card-ctx">${scenePlaceBarHtml(x, sc)}${sceneCastStripHtml(x, sc)}</div>`;
}

function sceneFocusVillage(gid, closeCard) {
  if (!S || !S._g) return;
  const g = S._g.get(gid);
  if (!g || !g.home) return;
  if (closeCard) {
    const box = $('focus');
    if (box && !box.hidden) {
      box.hidden = true;
      box.classList.remove('cm-wide', 'dock-side');
      if (typeof CHOICE !== 'undefined') CHOICE.open = null;
    }
  }
  if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
  const z = Math.max(typeof view !== 'undefined' ? view.z : 1.8, 2.0);
  if (typeof vt !== 'undefined') vt = { x: g.home.x, y: g.home.y, z };
  if (typeof V3 !== 'undefined' && !V3.on && $('camZoom')) {
    $('camZoom').value = Math.round(100 * Math.log(z) / Math.log(5));
  }
  if (typeof fly3D === 'function') fly3D(g.home.x, g.home.y, false, 240);
}

function sceneOnCardOpen(x) {
  const sc = sceneForAsk(x);
  if (!sc || sc.g == null) return;
  const g = sceneVillageOf(sc);
  if (!g || !g.home) return;
  // Gently center the map on the scene's village without hiding the card
  if (typeof vt !== 'undefined') {
    const dist = Math.hypot((vt.x || 500) - g.home.x, (vt.y || 500) - g.home.y);
    if (dist > 140) sceneFocusVillage(g.id, false);
  }
}

/* ----- 2. Quiet dropped-scene handling & Hero pane «Сцены» list ----- */
function sceneRenderKey() {
  if (!S || !heroOn()) return '';
  const Z = S.scenes;
  return Z ? `${Z.id}:${Z.open.length}:${Z.done.length}:${Z.done[0]?.id || 0}:${Z.done[0]?.st || ''}` : '0';
}

function showSceneQuietNotice(sc) {
  if (!sc || sc.st !== 'gone') return;
  const g = sceneVillageOf(sc);
  const names = (sc.cast || []).map(c => c.name).filter(Boolean).slice(0, 2).join(', ');
  const where = [g ? `«${g.name}»` : '', names].filter(Boolean).join(' · ');
  let el = $('sceneGoneNotice');
  if (!el) {
    el = document.createElement('div');
    el.id = 'sceneGoneNotice';
    el.className = 'sc-quiet-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.innerHTML = `<div class="sc-qt-body">
    <span class="sc-qt-kicker">Не случилось${where ? ` · ${esc(where)}` : ''}</span>
    <p class="sc-qt-txt">не случилось: ${esc(sc.why || 'обстоятельства изменились')}</p>
  </div><button type="button" class="sc-qt-x" data-scene-qt-close aria-label="Скрыть">×</button>`;
  el.hidden = false;
  clearTimeout(SCENE_UI.quietTimer);
  SCENE_UI.quietTimer = setTimeout(() => { if (el) el.hidden = true; }, 12000);
}

function sceneTick() {
  const V = sceneHeroView();
  if (!V) {
    const el = $('sceneGoneNotice');
    if (el) el.hidden = true;
    return;
  }
  const worldKey = `${S.seed}:${S.hero?.id}:${S.hero?.since || 0}`;
  const isInit = SCENE_UI.seenWorld !== worldKey;
  if (isInit) {
    SCENE_UI.seenWorld = worldKey;
    SCENE_UI.seenGone.clear();
    for (const sc of V.done || []) if (sc.st === 'gone') SCENE_UI.seenGone.add(sc.id);
    return;
  }
  for (const sc of V.done || []) {
    if (sc.st === 'gone' && !SCENE_UI.seenGone.has(sc.id)) {
      SCENE_UI.seenGone.add(sc.id);
      showSceneQuietNotice(sc);
    }
  }
}

function sceneResetUi() {
  SCENE_UI.cacheKey = '';
  SCENE_UI.evCacheKey = '';
  SCENE_UI.seenWorld = null;
  SCENE_UI.seenGone.clear();
  const el = $('sceneGoneNotice');
  if (el) el.hidden = true;
}

function heroScenesHtml() {
  const V = sceneHeroView();
  if (!V || (!V.open.length && !V.done.length)) return '';

  const openRows = V.open.map(sc => {
    const g = sceneVillageOf(sc);
    const ask = typeof choiceAsks === 'function' ? choiceAsks().find(x => x.id === sc.ask || x.scene === sc.id) : null;
    const names = (sc.cast || []).map(c => c.id && S._a.has(c.id) && typeof personBtn === 'function' ? personBtn(c.id) : esc(c.name || '?')).join(', ');
    return `<li class="sc-row is-open">
      <div class="sc-row-top">
        <span class="sc-tag is-open">Идёт сейчас</span>
        ${g ? `<button type="button" class="sc-loc-btn" data-scene-village="${g.id}">«${esc(g.name)}»</button>` : ''}
      </div>
      <p class="sc-row-txt">${esc(ask ? ask.title : 'Сцена ждёт вашего слова')}</p>
      ${names ? `<div class="sc-row-meta">Участники: ${names}</div>` : ''}
      ${ask ? `<div class="sc-row-acts"><button type="button" class="sc-open-btn" data-ask-open="${ask.id}">Открыть сцену</button></div>` : ''}
    </li>`;
  }).join('');

  const doneRows = (V.done || []).slice(0, 8).map(sc => {
    const g = sceneVillageOf(sc);
    const names = (sc.cast || []).map(c => c.name).filter(Boolean).join(', ');
    if (sc.st === 'gone') {
      return `<li class="sc-row is-gone" data-scene-gone="${sc.id}">
        <p class="sc-gone-line">не случилось: ${esc(sc.why || 'обстоятельства изменились')}</p>
        <div class="sc-row-meta">${[g ? `«${esc(g.name)}»` : '', names ? esc(names) : '', esc(SIM.date(sc.t, S.climate))].filter(Boolean).join(' · ')}</div>
      </li>`;
    }
    const ev = sc.ev && sceneCanKnowEv(sc.ev) ? visibleEvent(sc.ev) : null;
    const cause = ev ? sceneCauseEvent(ev) : null;
    // IMPORTANT: roll shows ONLY outcome (win/lose), NEVER probability p!
    const rollWord = sc.roll ? (sc.roll.win ? 'удалось' : 'не вышло') : '';
    return `<li class="sc-row is-done" data-scene-done="${sc.id}">
      <div class="sc-row-top">
        <span class="sc-tag">${g ? `«${esc(g.name)}»` : 'Сцена'}</span>
        ${rollWord ? `<span class="sc-roll-res ${sc.roll.win ? 'is-win' : 'is-lose'}">${rollWord}</span>` : ''}
      </div>
      <p class="sc-row-txt">${esc(ev ? ev.text : (names ? `Разговор с ${names}` : 'Сцена завершена'))}</p>
      <div class="sc-row-meta">${[names ? esc(names) : '', esc(SIM.date(sc.t, S.climate))].filter(Boolean).join(' · ')}</div>
      ${ev || cause ? `<div class="sc-row-acts">
        ${ev ? `<button type="button" class="sc-link-btn" data-ev="${ev.id}">В летописи ↗</button>` : ''}
        ${cause ? `<button type="button" class="sc-link-btn" data-ev="${cause.id}" title="${esc(cause.text)}">Завязка ↗</button>` : ''}
      </div>` : ''}
    </li>`;
  }).join('');

  return `<section class="rel hero-scenes-panel" id="heroScenesPanel" aria-label="Сцены">
    <div class="sc-panel-head">
      <h4>Сцены</h4>
      <span class="sc-panel-sub">${V.open.length ? `открыта ${V.open.length}` : 'недавние события'}</span>
    </div>
    <ul class="sc-list">${openRows}${doneRows}</ul>
  </section>`;
}

/* ----- 3. Map highlight of scene village g (2D canvas ring + 2D/3D glowing beacon pin) ----- */
function drawSceneHighlight2D(c, W0, { k, ox, oy, dpr, now }) {
  const V = sceneHeroView();
  if (!V || !V.open.length || !W0 || !W0._g) return;
  const pulse = 0.5 + 0.5 * Math.sin((now || performance.now()) * 0.0045);
  c.save();
  for (const sc of V.open) {
    const g = W0._g.get(sc.g);
    if (!g || !g.home) continue;
    const sx = g.home.x * k + ox, sy = g.home.y * k + oy;
    const baseR = Math.max(24 * dpr, 38 * k);
    const outerR = baseR + (8 + 8 * pulse) * dpr;

    const grad = c.createRadialGradient(sx, sy, baseR * 0.2, sx, sy, outerR);
    grad.addColorStop(0, 'rgba(230, 174, 72, 0.24)');
    grad.addColorStop(0.7, 'rgba(214, 152, 52, 0.14)');
    grad.addColorStop(1, 'rgba(214, 152, 52, 0)');
    c.fillStyle = grad;
    c.beginPath();
    c.arc(sx, sy, outerR, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = `rgba(212, 146, 44, ${(0.62 + 0.3 * pulse).toFixed(2)})`;
    c.lineWidth = 2.6 * dpr;
    c.beginPath();
    c.arc(sx, sy, baseR + 2 * pulse * dpr, 0, Math.PI * 2);
    c.stroke();

    c.setLineDash([6 * dpr, 5 * dpr]);
    c.strokeStyle = `rgba(255, 241, 206, ${(0.55 + 0.3 * pulse).toFixed(2)})`;
    c.lineWidth = 1.6 * dpr;
    c.beginPath();
    c.arc(sx, sy, outerR - 3 * dpr, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
  }
  c.restore();
}

function scenePinsFrame() {
  requestAnimationFrame(scenePinsFrame);
  if (typeof plate === 'undefined' || !plate) return;
  const V = sceneHeroView();
  const hide = !V || !V.open.length || (typeof titleActiveNow === 'function' && titleActiveNow()) || (typeof effectiveMode !== 'undefined' && effectiveMode === 'centuries');
  const want = hide ? [] : V.open.filter(sc => { const g = sceneVillageOf(sc); return !!(g && g.home); });

  if (!want.length && !SCENE_UI.pins.size) return;
  if (!SCENE_UI.pinBox) {
    SCENE_UI.pinBox = document.createElement('div');
    SCENE_UI.pinBox.className = 'scene-pins';
    SCENE_UI.pinBox.setAttribute('aria-label', 'Место сцены на карте');
    plate.appendChild(SCENE_UI.pinBox);
  }
  const keep = new Set(want.map(sc => sc.id));
  for (const [k, el] of SCENE_UI.pins) {
    if (!keep.has(k)) { el.remove(); SCENE_UI.pins.delete(k); }
  }
  for (const sc of want) {
    const g = sceneVillageOf(sc);
    if (!g || !g.home) continue;
    let el = SCENE_UI.pins.get(sc.id);
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.className = 'scene-pin';
      SCENE_UI.pinBox.appendChild(el);
      SCENE_UI.pins.set(sc.id, el);
    }
    el.dataset.askOpen = String(sc.ask);
    el.dataset.sceneVillagePin = String(g.id);
    // the mark names the person who waits, as the card at the left does, not the village the player already sees
    const askRow = (S.hero.asks || []).find(x => x.id === sc.ask), waits = askRow && askRow.who != null && askRow.who !== S.hero.id && S._a.get(askRow.who);
    const lbl = waits ? `Ждёт решения · ${waits.name}` : 'Ждёт решения';
    if (el.dataset.lbl !== lbl) {
      el.dataset.lbl = lbl;
      el.innerHTML = `<span class="scene-pin-halo" aria-hidden="true"></span><span class="scene-pin-pill"><b>✦</b><span>${esc(lbl)}</span></span>`;
      el.title = `${lbl}: «${g.name}» — открыть`;
    }
    let sx, sy;
    if (typeof V3 !== 'undefined' && V3.on && V3.cam) {
      const v = new THREE.Vector3(g.home.x, Math.max(0, gh(g.home.x, g.home.y)) + 16, g.home.y).project(V3.cam);
      if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) { el.style.visibility = 'hidden'; continue; }
      sx = (v.x + 1) / 2 * plate.clientWidth;
      sy = (1 - v.y) / 2 * plate.clientHeight;
    } else if (typeof cv !== 'undefined' && typeof T !== 'undefined') {
      const r = cv.getBoundingClientRect(), k = cv.width / Math.max(1, r.width);
      sx = (g.home.x * T.k + T.ox) / k;
      sy = (g.home.y * T.k + T.oy) / k - 26;
    } else {
      el.style.visibility = 'hidden';
      continue;
    }
    if (sx < 16 || sx > plate.clientWidth - 16 || sy < 16 || sy > plate.clientHeight - 16) {
      el.style.visibility = 'hidden';
      continue;
    }
    el.style.visibility = '';
    el.style.left = `${Math.round(sx)}px`;
    el.style.top = `${Math.round(sy - scenePinLift(el, sx, sy))}px`;
  }
}
// the mark stands above the hero's own name and yard, never on them; the page is measured a few times a second, not at every frame
function scenePinLift(el, sx, sy) {
  const now = performance.now(); if (el._liftT && now - el._liftT < 180) return el._lift || 0;
  el._liftT = now; const w = el.offsetWidth / 2 + 4, h = el.offsetHeight; if (!h) return el._lift || 0;
  const P = plate.getBoundingClientRect(), own = [...plate.querySelectorAll('.ds-pin.is-hero,.ds-yard-tag')].map(p => p.getBoundingClientRect()).filter(r => r.width && r.right - P.left > sx - w && r.left - P.left < sx + w).sort((p, q) => q.bottom - p.bottom);
  let y = sy; for (const r of own) if (r.bottom - P.top > y - h - 4 && r.top - P.top < y + 4) y = r.top - P.top - 6;
  if (!own.length) y = sy - 26; // from afar the hero's name is drawn on the map itself
  return (el._lift = Math.max(0, Math.min(sy - y, sy - h - 60)));
}
requestAnimationFrame(scenePinsFrame);

/* ----- Click delegation for В2 controls ----- */
document.addEventListener('click', ev => {
  const t = ev.target.closest && ev.target.closest('[data-scene-village],[data-scene-qt-close]');
  if (!t) return;
  if (t.dataset.sceneQtClose !== undefined) {
    const el = $('sceneGoneNotice');
    if (el) el.hidden = true;
    return;
  }
  if (t.dataset.sceneVillage) {
    const gid = +t.dataset.sceneVillage;
    const fromModal = !!t.closest('#focus');
    sceneFocusVillage(gid, fromModal);
  }
});
