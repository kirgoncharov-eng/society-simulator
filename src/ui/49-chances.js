/* ---------- В4 «На уме» и карта (движок — src/engine/58-chance.js, Codex PR #276) ---------- */
// Pure UI layer reading only SIM.heroChances(S), SIM.dayIntentView(S, id), S.dayIntents, S._a, S._g.
// Never polls SIM.heroChances(S) in requestAnimationFrame; re-reads only on day/hero/load/intent change or on click.
// Never pauses time, never obscures scenes (#focus) or talks (body.talk), and never reveals unvisited map place names for 'look'.

const CHANCE_UI = {
  rev: 0,
  cacheKey: '',
  rows: [],
  min: false,          // HUD widget collapsed state
  paneOpen: true,      // <details> in Hero pane
  confirmId: null,     // currently open inline confirmation row.id
  confirmSnap: null,   // snapshot of row when user clicked to compare freshness
  confirmNote: '',     // notice if row changed/expired on re-check
  focusWhere: null,    // { id, x, y, g, label, k, untilT } highlighted on map
  last: null,          // { id, rowId, title, t } last queued intent for feedback
  box: null,
  domKey: '',
  pinBox: null,
  pins: new Map()
};

function resetChancesUi() {
  CHANCE_UI.cacheKey = '';
  CHANCE_UI.rows = [];
  CHANCE_UI.confirmId = null;
  CHANCE_UI.confirmSnap = null;
  CHANCE_UI.confirmNote = '';
  CHANCE_UI.focusWhere = null;
  CHANCE_UI.last = null;
  CHANCE_UI.domKey = '';
  if (CHANCE_UI.box) CHANCE_UI.box.hidden = true;
  for (const el of CHANCE_UI.pins.values()) el.remove();
  CHANCE_UI.pins.clear();
}

function chanceCacheKey() {
  if (!S || typeof heroOn !== 'function' || !heroOn()) return '';
  const H = S.hero, a = typeof heroA === 'function' ? heroA() : null;
  const drafts = (S.dayIntents || []).filter(d => d.status === 'draft').map(d => d.id).join(',');
  return `${S.seed}|${S.tick}|${H.id}:${H.dead || 0}:${H.decide ? 1 : 0}|${a ? Math.round((a.wealth || 0) * 10) : 0}|${H.logs || 0}|${H.task ? H.task.k : ''}|${drafts}|${S.evId || 0}|${CHANCE_UI.rev}`;
}

function chanceRows(force) {
  if (!S || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroChances !== 'function') {
    CHANCE_UI.rows = [];
    CHANCE_UI.cacheKey = '';
    return [];
  }
  const k = chanceCacheKey();
  if (!force && CHANCE_UI.cacheKey === k) return CHANCE_UI.rows;
  CHANCE_UI.cacheKey = k;
  const raw = SIM.heroChances(S);
  CHANCE_UI.rows = Array.isArray(raw) ? raw.slice(0, 6) : [];
  return CHANCE_UI.rows;
}

function chanceSig(r) {
  return JSON.stringify([r.id, r.k, r.title, r.why, r.risk, r.until, r.who, r.rival, r.where, r.cmd]);
}

function chanceDraftFor(row) {
  if (!row || !row.cmd || !S) return null;
  const want = JSON.stringify(row.cmd.args || {});
  return (S.dayIntents || []).find(d => d.status === 'draft' && d.kind === row.cmd.kind && JSON.stringify(d.args || {}) === want) || null;
}

function chanceLastFeedback() {
  const L = CHANCE_UI.last;
  if (!L || !S) return null;
  const view = typeof SIM.dayIntentView === 'function'
    ? SIM.dayIntentView(S, L.id)
    : ((S.intentResults && S.intentResults[L.id]) || (S.dayIntents || []).find(d => d.id === L.id) || null);
  if (!view) return null;
  if (view.status === 'draft') {
    return { tone: 'wait', text: `Ждёт рассвета: ${L.title}.`, id: L.id, draft: true };
  }
  if (view.status === 'cancelled' || !view.result) {
    return { tone: 'neutral', text: 'Отменено.' };
  }
  if (!view.result.ok) {
    return { tone: 'bad', text: view.result.why || 'Сейчас это не сделать.' };
  }
  if (view.result.won === false) {
    return { tone: 'neutral', text: view.result.said || 'Торги выиграл сосед.' };
  }
  return { tone: 'good', text: `Исполнено: ${L.title}.` };
}

function chanceUntilText(until) {
  if (until == null || !S) return '';
  const dStr = typeof SIM.date === 'function' ? SIM.date(until, S.climate) : '';
  const left = until - S.tick; // inclusive: until === S.tick means today is the last day
  if (left <= 0) return `сегодня последний день (${dStr})`;
  const days = left + 1;
  const dw = typeof dayWord === 'function' ? dayWord(days) : `${days} дн.`;
  return `до ${dStr} включ. (${dw})`;
}

// Consequences summary shown BEFORE confirmation (leaving village, switching work, grain price)
function chanceConfirmLines(row) {
  const lines = [];
  const a = typeof heroA === 'function' ? heroA() : null;
  const g = a && a.group != null && S._g ? S._g.get(a.group) : null;

  if (row.k === 'guide' && !(row.risk && /покинете/i.test(row.risk))) {
    lines.push({
      tone: 'warn',
      text: g
        ? `Вы покинете общину «${g.name}» ради стана проводника.`
        : 'Вы встанете на стан проводника.'
    });
  }
  if (row.cmd && row.cmd.kind === 'work') {
    lines.push({ tone: 'info', text: 'Это сменит ваше текущее дело на этот сезон.' });
  } else if (row.cmd && row.cmd.kind === 'answer' && ['roof', 'field', 'learn', 'canvass'].includes(row.k)) {
    lines.push({ tone: 'info', text: 'Это закроет вопрос выбора дела на сезон.' });
  }
  // Highlight grain price / spend before confirming
  const grainKinds = new Set(['word', 'feast', 'dole', 'wed', 'kinbread', 'favor', 'business']);
  const mentionsGrain = grainKinds.has(row.k) || /зерн|мер|хлеб/i.test(`${row.title || ''} ${row.why || ''} ${row.risk || ''}`);
  if (mentionsGrain && a) {
    const stockTxt = typeof measW === 'function' ? measW(a.wealth) : `${Math.round(a.wealth * 10) / 10} мер`;
    const priceMatch = `${row.title || ''} ${row.why || ''}`.match(/(\d+(?:[.,]\d+)?\s*(?:мер[аы]?|доли?))/i);
    if (priceMatch) {
      lines.push({ tone: 'cost', text: `Расход зерном: ${priceMatch[1]} (у вас сейчас ${stockTxt}).` });
    } else if (row.k === 'word' || row.k === 'feast' || row.k === 'dole' || row.k === 'wed' || row.k === 'kinbread' || row.k === 'business') {
      lines.push({ tone: 'cost', text: `Требуется зерно (у вас сейчас ${stockTxt}).` });
    }
  }
  if (row.risk) {
    lines.push({ tone: 'warn', text: row.risk });
  }
  return lines;
}

function chanceRowHtml(row, inPane) {
  const who = row.who != null && S._a ? S._a.get(row.who) : null;
  const rival = row.rival != null && S._a ? S._a.get(row.rival) : null;
  const g = row.where && row.where.g != null && S._g ? S._g.get(row.where.g) : null;
  const untilStr = chanceUntilText(row.until);
  const draft = chanceDraftFor(row);
  const isConfirm = CHANCE_UI.confirmId === row.id;
  const isFocused = CHANCE_UI.focusWhere && CHANCE_UI.focusWhere.id === row.id;

  // Map link: for 'look' NEVER reveal unvisited place name — keep hero's own text!
  let whereBtn = '';
  if (row.where) {
    const lbl = row.k === 'look'
      ? 'На карте'
      : g ? `«${g.name}»` : 'Место на карте';
    whereBtn = `<button type="button" class="ch-link${isFocused ? ' is-on' : ''}" data-ch-where="${esc(row.id)}" title="${row.k === 'look' ? 'Показать направление на карте' : 'Показать на карте'}">⌖ ${esc(lbl)}</button>`;
  }

  const links = [];
  if (who) links.push(`<span class="ch-ref"><span>Кто:</span> ${typeof personBtn === 'function' ? personBtn(who.id) : esc(who.name)}</span>`);
  if (rival) links.push(`<span class="ch-ref is-rival"><span>Соперник:</span> ${typeof personBtn === 'function' ? personBtn(rival.id) : esc(rival.name)}</span>`);
  if (whereBtn) links.push(whereBtn);

  let confirmHtml = '';
  if (isConfirm) {
    const cLines = chanceConfirmLines(row);
    confirmHtml = `<div class="ch-confirm">
      ${CHANCE_UI.confirmNote ? `<p class="ch-cnote">${esc(CHANCE_UI.confirmNote)}</p>` : ''}
      ${cLines.length ? `<ul class="ch-clines">${cLines.map(l => `<li class="tone-${l.tone}">${esc(l.text)}</li>`).join('')}</ul>` : ''}
      <div class="ch-cacts">
        <button type="button" class="ch-btn is-main" data-ch-send="${esc(row.id)}">Подтвердить</button>
        <button type="button" class="ch-btn is-ghost" data-ch-cancel>Отмена</button>
      </div>
    </div>`;
  }

  const actBtn = draft
    ? `<span class="ch-pending">ждёт рассвета <button type="button" class="evlink" data-hero-cancel="${esc(draft.id)}">отменить</button></span>`
    : isConfirm
      ? ''
      : `<button type="button" class="ch-btn is-pick" data-ch-pick="${esc(row.id)}">${row.k === 'business' ? 'Подробнее' : 'Выбрать'}</button>`;

  return `<li class="ch-row${isConfirm ? ' is-confirm' : ''}${draft ? ' is-draft' : ''}" data-ch-id="${esc(row.id)}" data-ch-k="${esc(row.k)}">
    <div class="ch-top">
      <span class="ch-src">${esc(row.source || 'На уме')}</span>
      ${untilStr ? `<span class="ch-until">${esc(untilStr)}</span>` : ''}
    </div>
    <div class="ch-title">${esc(row.title)}</div>
    <p class="ch-why">${esc(row.why)}</p>
    ${row.risk && !isConfirm ? `<p class="ch-risk">${esc(row.risk)}</p>` : ''}
    <div class="ch-foot">
      <div class="ch-links">${links.join('')}</div>
      <div class="ch-act">${actBtn}</div>
    </div>
    ${confirmHtml}
  </li>`;
}

function chanceListHtml(rows, inPane) {
  const fb = chanceLastFeedback();
  return `${fb ? `<div class="ch-fb tone-${fb.tone}">${esc(fb.text)}${fb.draft ? ` <button type="button" class="evlink" data-hero-cancel="${esc(fb.id)}">отменить</button>` : ''}</div>` : ''}
    ${CHANCE_UI.confirmNote && !CHANCE_UI.confirmId ? `<div class="ch-fb tone-neutral">${esc(CHANCE_UI.confirmNote)}</div>` : ''}
    <ul class="ch-list">${rows.map(r => chanceRowHtml(r, inPane)).join('')}</ul>`;
}

/* ----- 1. Hero pane section (when Hero drawer is open) ----- */
function chanceRenderKey() {
  if (!S || typeof heroOn !== 'function' || !heroOn()) return '';
  const rows = chanceRows(false);
  const fb = chanceLastFeedback();
  return `${CHANCE_UI.cacheKey}|${rows.map(r => r.id).join(',')}|${CHANCE_UI.confirmId || ''}|${CHANCE_UI.confirmNote}|${fb ? fb.tone + ':' + fb.text : ''}|${CHANCE_UI.focusWhere ? CHANCE_UI.focusWhere.id : ''}`;
}

function heroChancesHtml() {
  const rows = chanceRows(false);
  if (!rows.length) return '';
  return `<details class="rel hero-chances"${CHANCE_UI.paneOpen ? ' open' : ''}>
    <summary><b>На уме</b> <small class="note">${rows.length}</small></summary>
    <div class="ch-pane-box">${chanceListHtml(rows, true)}</div>
  </details>`;
}

// The left column is shared: «На уме» on top, then the letter of news (#campNote), then waiting questions (#campAsks) and
// the hero's card. The list gives up its lower rows, so nothing covers a button and its upper rows never move.
function chancesRoom(box) {
  const seen = el => !!(el && !el.hidden && el.getClientRects().length), note = $('campNote');
  const low = [$('campAsks'), $('campHeroCard')].filter(seen).map(el => el.getBoundingClientRect().top);
  return Math.min(innerHeight, ...low) - 8 - (seen(note) ? note.offsetHeight + 8 : 0) - box.offsetTop;
}
function chancesPlace(box) {
  const seen = el => !!(el && !el.hidden && el.getClientRects().length), px = v => `${Math.round(v)}px`;
  const note = $('campNote'), on = seen(box), letter = seen(note);
  let top = '';
  if (on) {
    const y = box.offsetTop, room = chancesRoom(box);
    const was = box.style.getPropertyValue('--ch-room'), now = px(Math.max(150, room));
    if (was !== now) box.style.setProperty('--ch-room', now);
    if (letter) top = px(y + box.offsetHeight + 8);
  }
  if (note && note.style.top !== top) note.style.top = top;
}

/* ----- 2. Non-blocking HUD widget (#campChances, hidden when empty / drawer open / scene or talk active) ----- */
function chancesTick() {
  let box = CHANCE_UI.box || $('campChances');
  if (!S || typeof heroOn !== 'function' || !heroOn()) {
    if (box) box.hidden = true;
    CHANCE_UI.rows = [];
    return;
  }
  const rows = chanceRows(false);
  // If user had a confirmation open for a row that disappeared on a new day, clear it quietly
  if (CHANCE_UI.confirmId && !rows.some(r => r.id === CHANCE_UI.confirmId)) {
    CHANCE_UI.confirmId = null;
    CHANCE_UI.confirmSnap = null;
  }
  if (CHANCE_UI.focusWhere && !rows.some(r => r.id === CHANCE_UI.focusWhere.id)) {
    CHANCE_UI.focusWhere = null;
  }

  const focusOpen = $('focus') && !$('focus').hidden;
  const talkOpen = document.body.classList.contains('talk');
  const titleOpen = document.body.classList.contains('title-screen');
  const hide = !rows.length || focusOpen || talkOpen || titleOpen;

  if (hide) {
    if (box) box.hidden = true;
    chancesPlace(box);
    return;
  }
  if (!box) {
    box = document.createElement('section');
    box.id = 'campChances';
    box.className = 'camp-chances';
    box.setAttribute('aria-label', 'На уме');
    document.body.appendChild(box);
    CHANCE_UI.box = box;
  }
  box.hidden = false;
  // review 8: with a letter and two questions below, one cut line was left of the list — then it folds to its header
  const tight = chancesRoom(box) < 200; if (!tight) CHANCE_UI.open = false;
  const min = CHANCE_UI.shut = !!CHANCE_UI.min || (tight && !CHANCE_UI.open);
  const domKey = `${chanceRenderKey()}|min:${min ? 1 : 0}`;
  box.classList.toggle('is-min', min);
  if (CHANCE_UI.domKey !== domKey) {
    CHANCE_UI.domKey = domKey;
    box.innerHTML = `<header class="ch-head">
        <div class="ch-htitle"><em title="Что ваш герой может сделать прямо сейчас. Ничего из этого делать не обязательно">На уме</em><small class="ch-sub">можно сделать сейчас</small><span class="ch-cnt">${rows.length}</span></div>
        <button type="button" class="ch-min-btn" data-ch-min title="${min ? 'Развернуть' : 'Свернуть'}" aria-label="${min ? 'Развернуть' : 'Свернуть'}">${min ? '+' : '−'}</button>
      </header>
      ${min ? '' : `<div class="ch-body">${chanceListHtml(rows, false)}</div>`}`;
  }
  chancesPlace(box);
}

/* ----- 3. Map focus & pins for 'where' (uses ONLY cached CHANCE_UI.rows — never polls SIM in rAF!) ----- */
function chanceFocusPoint(row) {
  if (!row || !row.where) return;
  const { x, y, g } = row.where;
  const grp = g != null && S && S._g ? S._g.get(g) : null;
  // For 'look', NEVER reveal any place name from S.places — keep hero's own title text!
  const label = row.k === 'look' ? row.title : (grp ? `«${grp.name}»` : row.title);
  CHANCE_UI.focusWhere = { id: row.id, x, y, g: g ?? null, k: row.k, label };
  CHANCE_UI.rev++;

  if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
  const z = Math.max(typeof view !== 'undefined' ? view.z : 1.8, 2.0);
  if (typeof vt !== 'undefined') vt = { x, y, z };
  if (typeof V3 !== 'undefined' && !V3.on && $('camZoom')) {
    $('camZoom').value = Math.round(100 * Math.log(z) / Math.log(5));
  }
  if (typeof fly3D === 'function') fly3D(x, y, false, 240);
  chancesTick();
  if (typeof heroRender === 'function') heroRender(true);
}

function chanceMapTargets() {
  // Show outdoor/focused map pins only from already-cached rows (never call SIM.heroChances here!)
  const rows = CHANCE_UI.rows || [];
  if (!rows.length) return [];
  const out = [];
  const seen = new Set();
  // Always include user-focused point first, plus distinct outdoor/non-home spots (look, dig, guide)
  if (CHANCE_UI.focusWhere) {
    out.push({ ...CHANCE_UI.focusWhere, active: true });
    seen.add(CHANCE_UI.focusWhere.id);
  }
  for (const r of rows) {
    if (seen.has(r.id) || !r.where) continue;
    if (r.k === 'look' || r.k === 'dig' || r.k === 'guide') {
      // For 'look', use ONLY hero's own title text, never S.places name
      out.push({ id: r.id, x: r.where.x, y: r.where.y, g: r.where.g ?? null, k: r.k, label: r.title, active: false });
      seen.add(r.id);
    }
  }
  return out;
}

function chancePinsFrame() {
  requestAnimationFrame(chancePinsFrame);
  if (typeof plate === 'undefined' || !plate) return;
  const hide = !S || typeof heroOn !== 'function' || !heroOn() ||
    (typeof titleActiveNow === 'function' && titleActiveNow()) ||
    document.body.classList.contains('talk') ||
    ($('focus') && !$('focus').hidden) ||
    (typeof effectiveMode !== 'undefined' && effectiveMode === 'centuries');
  const want = hide ? [] : chanceMapTargets();

  if (!want.length && !CHANCE_UI.pins.size) return;
  if (!CHANCE_UI.pinBox) {
    CHANCE_UI.pinBox = document.createElement('div');
    CHANCE_UI.pinBox.className = 'chance-pins';
    CHANCE_UI.pinBox.setAttribute('aria-label', 'Точки «На уме» на карте');
    plate.appendChild(CHANCE_UI.pinBox);
  }
  const keep = new Set(want.map(w => w.id));
  for (const [k, el] of CHANCE_UI.pins) {
    if (!keep.has(k)) { el.remove(); CHANCE_UI.pins.delete(k); }
  }
  for (const w of want) {
    let el = CHANCE_UI.pins.get(w.id);
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.className = 'chance-pin';
      CHANCE_UI.pinBox.appendChild(el);
      CHANCE_UI.pins.set(w.id, el);
    }
    el.dataset.chPin = w.id;
    el.classList.toggle('is-active', !!w.active);
    const shortLbl = w.label.length > 34 ? w.label.slice(0, 33) + '…' : w.label;
    if (el.dataset.lbl !== shortLbl) {
      el.dataset.lbl = shortLbl;
      el.innerHTML = `<span class="chance-pin-dot" aria-hidden="true"></span><span class="chance-pin-pill">${esc(shortLbl)}</span>`;
      el.title = w.label;
    }
    let sx, sy;
    if (typeof V3 !== 'undefined' && V3.on && V3.cam) {
      const v = new THREE.Vector3(w.x, Math.max(0, gh(w.x, w.y)) + 12, w.y).project(V3.cam);
      if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) { el.style.visibility = 'hidden'; continue; }
      sx = (v.x + 1) / 2 * plate.clientWidth;
      sy = (1 - v.y) / 2 * plate.clientHeight;
    } else if (typeof cv !== 'undefined' && typeof T !== 'undefined') {
      const r = cv.getBoundingClientRect(), k = cv.width / Math.max(1, r.width);
      sx = (w.x * T.k + T.ox) / k;
      sy = (w.y * T.k + T.oy) / k - 18;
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
    el.style.top = `${Math.round(sy)}px`;
  }
}
requestAnimationFrame(chancePinsFrame);

/* ----- 4. Click handlers: fresh re-check, confirmation, queue day intent ----- */
document.addEventListener('toggle', e => {
  const el = e.target;
  if (el && el.classList && el.classList.contains('hero-chances')) CHANCE_UI.paneOpen = el.open;
}, true);

document.addEventListener('click', async e => {
  const t = e.target && e.target.closest && e.target.closest('[data-ch-min],[data-ch-where],[data-ch-pick],[data-ch-send],[data-ch-cancel],[data-ch-pin]');
  if (!t || !S || typeof heroOn !== 'function' || !heroOn()) return;

  if (t.dataset.chMin !== undefined) {
    CHANCE_UI.min = !CHANCE_UI.shut; CHANCE_UI.open = !!CHANCE_UI.shut;
    CHANCE_UI.domKey = '';
    chancesTick();
    return;
  }

  if (t.dataset.chCancel !== undefined) {
    CHANCE_UI.confirmId = null;
    CHANCE_UI.confirmSnap = null;
    CHANCE_UI.confirmNote = '';
    CHANCE_UI.rev++;
    chancesTick();
    if (typeof heroRender === 'function') heroRender(true);
    return;
  }

  if (t.dataset.chWhere) {
    const id = t.dataset.chWhere;
    const rows = chanceRows(true);
    const row = rows.find(r => r.id === id);
    if (row && row.where) chanceFocusPoint(row);
    return;
  }

  if (t.dataset.chPin) {
    const id = t.dataset.chPin;
    const rows = chanceRows(true);
    const row = rows.find(r => r.id === id);
    if (!row) { chancesTick(); return; }
    CHANCE_UI.min = false;
    if (row.k === 'business' && typeof businessOpenOffer === 'function') {
      businessOpenOffer(row);
      return;
    }
    CHANCE_UI.confirmId = row.id;
    CHANCE_UI.confirmSnap = chanceSig(row);
    CHANCE_UI.confirmNote = '';
    CHANCE_UI.rev++;
    chancesTick();
    if (typeof heroRender === 'function') heroRender(true);
    const rowEl = document.querySelector(`#campChances .ch-row[data-ch-id="${CSS.escape(row.id)}"]`);
    if (rowEl && rowEl.scrollIntoView) rowEl.scrollIntoView({ block: 'nearest' });
    return;
  }

  // Step 1: User clicked "Выбрать" -> re-read SIM.heroChances(S), verify freshness, open confirmation
  if (t.dataset.chPick) {
    const id = t.dataset.chPick;
    const prev = (CHANCE_UI.rows || []).find(r => r.id === id);
    const freshRows = chanceRows(true);
    const fresh = freshRows.find(r => r.id === id);

    if (!fresh) {
      CHANCE_UI.confirmId = null;
      CHANCE_UI.confirmSnap = null;
      CHANCE_UI.confirmNote = 'Предложение уже устарело.';
      CHANCE_UI.rev++;
      chancesTick();
      if (typeof heroRender === 'function') heroRender(true);
      return;
    }
    // Extension hook for В6 («Своё дело»): open full business offer sheet instead of generic confirm
    if (fresh.k === 'business' && typeof businessOpenOffer === 'function') {
      if (fresh.where) chanceFocusPoint(fresh);
      businessOpenOffer(fresh);
      return;
    }
    const changed = prev && chanceSig(prev) !== chanceSig(fresh);
    CHANCE_UI.confirmId = fresh.id;
    CHANCE_UI.confirmSnap = chanceSig(fresh);
    CHANCE_UI.confirmNote = changed ? 'Условия изменились — проверьте обновлённый вариант перед согласием.' : '';
    if (fresh.where && fresh.k !== 'word' && fresh.k !== 'feast' && fresh.k !== 'dole') {
      // Gently focus map if it's a spatial chance (look/dig/guide)
      if (fresh.k === 'look' || fresh.k === 'dig' || fresh.k === 'guide') chanceFocusPoint(fresh);
    }
    CHANCE_UI.rev++;
    chancesTick();
    if (typeof heroRender === 'function') heroRender(true);
    const rowEl = document.querySelector(`#campChances .ch-row[data-ch-id="${CSS.escape(fresh.id)}"]`);
    if (rowEl && rowEl.scrollIntoView) rowEl.scrollIntoView({ block: 'nearest' });
    return;
  }

  // Step 2: User clicked "Подтвердить" -> re-verify one more time, then send row.cmd via ordinary day queue
  if (t.dataset.chSend) {
    const id = t.dataset.chSend;
    const freshRows = chanceRows(true);
    const fresh = freshRows.find(r => r.id === id);

    if (!fresh) {
      CHANCE_UI.confirmId = null;
      CHANCE_UI.confirmSnap = null;
      CHANCE_UI.confirmNote = 'Предложение уже устарело и не отправлено.';
      CHANCE_UI.rev++;
      chancesTick();
      if (typeof heroRender === 'function') heroRender(true);
      return;
    }
    if (CHANCE_UI.confirmSnap && chanceSig(fresh) !== CHANCE_UI.confirmSnap) {
      CHANCE_UI.confirmSnap = chanceSig(fresh);
      CHANCE_UI.confirmNote = 'Условия изменились за это время — подтвердите новый вариант.';
      CHANCE_UI.rev++;
      chancesTick();
      if (typeof heroRender === 'function') heroRender(true);
      return;
    }

    const intentId = `h${S.tick}-${++HERO_UI.cmd}-${(S.evId || 0) % 997}`;
    const view = await mainRunner.queueIntent({ id: intentId, day: S.tick, revision: 1, ...fresh.cmd });
    CHANCE_UI.confirmId = null;
    CHANCE_UI.confirmSnap = null;
    CHANCE_UI.confirmNote = '';
    CHANCE_UI.last = { id: intentId, rowId: fresh.id, title: fresh.title, t: S.tick };
    CHANCE_UI.rev++;
    if (view) {
      (S.heroOrders || (S.heroOrders = [])).push([intentId, fresh.title]);
      if (S.heroOrders.length > 40) S.heroOrders.shift();
      HERO_UI.msg = `Записано: ${fresh.title}. Решится на рассвете.`;
      HERO_UI.msgT = S.tick;
    } else {
      HERO_UI.msg = 'Это сейчас не сделать.';
      HERO_UI.msgT = S.tick;
    }
    chanceRows(true);
    chancesTick();
    if (typeof heroRender === 'function') heroRender(true);
    if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.update) CAMP_HUD.update(true);
  }
});
