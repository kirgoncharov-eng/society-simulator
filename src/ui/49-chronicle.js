/* ---------- В5 «Летописец и чёрные лебеди» (движок — src/engine/58-chronicler.js, Ш6, Claude) ---------- */
// Read-only UI layer reading ONLY SIM.heroChronicle(S), S._g, and visibleEvent(ev).
// Never mutates S, never pauses time, respects priority: scenes (#focus) > season summary (В3) > quiet voice slip.

const CHRON_UI = {
  cacheKey: '',
  cacheVal: null,
  paneOpen: false,
  seenKey: null,       // `${heroId}:${line.sk}` — already shown once for this hero
  dismissedKey: null,  // `${heroId}:${line.sk}` — closed by user
  voiceBox: null,
  voiceDomKey: '',
  pinBox: null,
  pinEl: null,
  pinKey: ''
};

const CHRON_SEASON_RU = ['Зима', 'Весна', 'Лето', 'Осень'];

function resetChronicleUi() {
  CHRON_UI.cacheKey = '';
  CHRON_UI.cacheVal = null;
  CHRON_UI.seenKey = null;
  CHRON_UI.dismissedKey = null;
  CHRON_UI.voiceDomKey = '';
  if (CHRON_UI.voiceBox) CHRON_UI.voiceBox.hidden = true;
  if (CHRON_UI.pinEl) { CHRON_UI.pinEl.remove(); CHRON_UI.pinEl = null; CHRON_UI.pinKey = ''; }
}

function chronicleView() {
  if (!S || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroChronicle !== 'function') return null;
  const C = S.chron;
  const k = `${S.seed}|${S.tick}|${S.hero?.id}:${S.hero?.dead || 0}|${C ? `${C.sk}:${C.lines?.length || 0}:${C.lines?.[0]?.t || 0}:${C.swan?.k || ''}:${C.swans?.length || 0}:${C.heavy || 0}` : 'none'}`;
  if (CHRON_UI.cacheKey === k && CHRON_UI.cacheVal) return CHRON_UI.cacheVal;
  CHRON_UI.cacheKey = k;
  CHRON_UI.cacheVal = SIM.heroChronicle(S);
  return CHRON_UI.cacheVal;
}

function chronicleDateLabel(l) {
  const sName = CHRON_SEASON_RU[l.season] || '';
  const yr = Math.floor(Math.max(0, (l.t || 0) - 1) / 360);
  return sName ? `${sName}, г. ${yr}` : `г. ${yr}`;
}

function chronicleEvOpenable(evId) {
  if (!evId || !S) return false;
  if (typeof visibleEvent === 'function') return !!visibleEvent(evId);
  return typeof SIM.eventById === 'function' ? !!SIM.eventById(S, evId) : false;
}

/* ----- 1. Extension hook inside В3 Season Summary Card (#campSeasonReport) ----- */
function chronicleSeasonFooterHtml(season) {
  const V = chronicleView();
  if (!V || !V.lines || !V.lines.length) return '';
  const line = V.lines[0];
  if (!line || !line.text) return '';
  const grief = line.kind === 'grief';
  const hasEv = chronicleEvOpenable(line.ev);
  return `<div class="dl-rep-sec chr-in-report${grief ? ' is-grief' : ''}">
    <div class="dl-rep-kicker">${grief ? 'Запись сезона' : 'Голос летописца'}</div>
    <p class="chr-text">${esc(line.text)}</p>
    ${line.hint ? `<p class="chr-hint">${esc(line.hint)}</p>` : ''}
    ${hasEv ? `<div class="chr-meta"><button type="button" class="evlink" data-ev="${line.ev}">Почему ↗</button></div>` : ''}
  </div>`;
}

/* ----- 2. Hero pane: quiet breath note + chronicle scroll (newest first, up to 40) ----- */
function chronicleRenderKey() {
  const V = chronicleView();
  if (!V) return '';
  const first = V.lines[0];
  return `${V.lines.length}:${first ? `${first.sk}:${first.t}` : ''}:${V.pace?.hold || ''}:${V.quietWhy || ''}:${V.swan ? V.swan.k : ''}`;
}

function heroChronicleHtml() {
  const V = chronicleView();
  if (!V) return '';
  const quietNote = V.pace && V.pace.hold === 'quiet' && V.quietWhy
    ? `<p class="chr-quiet-note">Деревня даёт вам передышку: ${esc(V.quietWhy)}.</p>`
    : '';
  const lines = (V.lines || []).slice(0, 40);
  if (!lines.length && !quietNote) return '';

  const rowsHtml = lines.map(l => {
    const grief = l.kind === 'grief';
    const hasEv = chronicleEvOpenable(l.ev);
    const dt = chronicleDateLabel(l);
    return `<li class="chr-row${grief ? ' is-grief' : ''}">
      <div class="chr-row-head">
        <time class="chr-dt">${esc(dt)}</time>
        ${hasEv ? `<button type="button" class="evlink chr-why-btn" data-ev="${l.ev}" title="Открыть причины">Почему ↗</button>` : ''}
      </div>
      <p class="chr-text">${esc(l.text)}</p>
      ${l.hint ? `<p class="chr-hint">${esc(l.hint)}</p>` : ''}
    </li>`;
  }).join('');

  return `${quietNote}${lines.length ? `<details class="rel hero-chronicle"${CHRON_UI.paneOpen ? ' open' : ''}>
    <summary><b>Свиток летописца</b> <small class="note">${lines.length}</small></summary>
    <ul class="chr-list">${rowsHtml}</ul>
  </details>` : ''}`;
}

/* ----- 3. Quiet non-blocking season voice caption (when В3 season summary card is NOT shown) ----- */
function chronicleTick() {
  let box = CHRON_UI.voiceBox || $('campChronVoice');
  const V = chronicleView();
  const line = V && V.lines && V.lines[0];
  if (!V || !line || !line.text) {
    if (box) box.hidden = true;
    return;
  }
  const h = typeof heroA === 'function' ? heroA() : null;
  const tag = `${h ? h.id : (S.hero?.id || 0)}:${line.sk}`;
  if (CHRON_UI.seenKey !== tag) {
    CHRON_UI.seenKey = tag;
  }
  // Priority: scenes (#focus) and В3 season summary (#campSeasonReport) are higher
  const focusOpen = $('focus') && !$('focus').hidden;
  const reportOpen = $('campSeasonReport') && !$('campSeasonReport').hidden;
  const talkOpen = document.body.classList.contains('talk');
  const titleOpen = document.body.classList.contains('title-screen');
  // If В3 season summary card is visible, the line is already shown inside it as its closing signature
  if (reportOpen) CHRON_UI.dismissedKey = tag;
  const shouldShow = CHRON_UI.dismissedKey !== tag && !focusOpen && !reportOpen && !talkOpen && !titleOpen;
  if (!shouldShow) {
    if (box) box.hidden = true;
    return;
  }
  if (!box) {
    box = document.createElement('aside');
    box.id = 'campChronVoice';
    box.className = 'camp-chron-voice';
    box.setAttribute('aria-label', 'Голос летописца');
    document.body.appendChild(box);
    CHRON_UI.voiceBox = box;
  }
  const grief = line.kind === 'grief';
  const hasEv = chronicleEvOpenable(line.ev);
  const dt = chronicleDateLabel(line);
  const domKey = `${tag}|${grief ? 1 : 0}|${hasEv ? 1 : 0}`;
  box.hidden = false;
  box.classList.toggle('is-grief', grief);
  if (CHRON_UI.voiceDomKey !== domKey) {
    CHRON_UI.voiceDomKey = domKey;
    box.innerHTML = `<div class="chr-v-top">
        <span class="chr-v-kicker">${grief ? esc(dt) : `Летописец · ${esc(dt)}`}</span>
        <div class="chr-v-acts">
          ${hasEv ? `<button type="button" class="evlink" data-ev="${line.ev}">Почему ↗</button>` : ''}
          <button type="button" class="chr-v-x" data-chr-close aria-label="Скрыть">×</button>
        </div>
      </div>
      <p class="chr-text">${esc(line.text)}</p>
      ${line.hint ? `<p class="chr-hint">${esc(line.hint)}</p>` : ''}`;
  }
}

/* ----- 4. Black swan map signs (fire: smoke on burnt house; whale: shore carcass; murrain: barns sign; hoard: nothing) ----- */
function swanMapSpot() {
  const V = chronicleView();
  if (!V || !V.swan) return null;
  const k = V.swan.k;
  if (k === 'hoard') return null; // hoard: hero found it alone — nothing on the map!
  const sw = (V.swans || []).find(w => w.end == null && w.k === k) || (V.swans && V.swans[0]);
  const g = sw && sw.g != null && S._g ? S._g.get(sw.g) : null;
  if (!g || !g.home) return null;

  if (k === 'fire') {
    const burnt = (g.houses || []).filter(h => h.ruin === 'burnt').sort((a, b) => (b.ruinT || 0) - (a.ruinT || 0))[0];
    const x = burnt ? burnt.x : g.home.x;
    const y = burnt ? burnt.y : g.home.y;
    return { k, g, x, y, label: `Пожар в «${g.name}»`, say: V.swan.say || 'сгорел дом' };
  }
  if (k === 'whale') {
    const shore = g.shoreAt || g.landing || g.home;
    return { k, g, x: shore.x, y: shore.y, label: `Кит на отмели у «${g.name}»`, say: V.swan.say || 'выбросило кита' };
  }
  if (k === 'murrain') {
    const barn = (g.builds || []).find(b => b.k === 'barn' || b.k === 'pasture' || b.k === 'byre');
    const x = barn && barn.x != null ? barn.x : g.home.x + 8;
    const y = barn && barn.y != null ? barn.y : g.home.y + 6;
    return { k, g, x, y, label: `Падёж скота в «${g.name}»`, say: V.swan.say || 'падёж в стадах' };
  }
  return null;
}

// 2D map overlay called from 20-map2d.js
function drawSwan2D(c, W0, { k, ox, oy, dpr, now }) {
  const spot = swanMapSpot();
  if (!spot) return;
  const sx = spot.x * k + ox;
  const sy = spot.y * k + oy;
  const t = (now || performance.now()) * 0.001;
  c.save();
  if (spot.k === 'fire') {
    // Rising drifting smoke puffs above the burnt house + ember glow
    const glowR = (10 + 2 * Math.sin(t * 3.2)) * dpr;
    const grad = c.createRadialGradient(sx, sy, 1 * dpr, sx, sy, glowR);
    grad.addColorStop(0, 'rgba(218, 92, 34, 0.55)');
    grad.addColorStop(1, 'rgba(218, 92, 34, 0)');
    c.fillStyle = grad;
    c.beginPath(); c.arc(sx, sy, glowR, 0, Math.PI * 2); c.fill();
    for (let i = 0; i < 4; i++) {
      const ph = (t * 0.45 + i * 0.25) % 1;
      const px = sx + Math.sin(t * 1.4 + i * 1.8) * 4 * dpr + ph * 9 * dpr;
      const py = sy - (4 + ph * 26) * dpr;
      const pr = (4 + ph * 7) * dpr;
      c.fillStyle = `rgba(54, 48, 44, ${((1 - ph) * 0.48).toFixed(2)})`;
      c.beginPath(); c.arc(px, py, pr, 0, Math.PI * 2); c.fill();
    }
  } else if (spot.k === 'whale') {
    // Dark whale carcass silhouette on the shoreline with gentle surf ring
    const wave = (14 + 3 * Math.sin(t * 1.8)) * dpr;
    c.strokeStyle = 'rgba(232, 240, 244, 0.55)';
    c.lineWidth = 1.6 * dpr;
    c.beginPath(); c.ellipse(sx, sy, wave, wave * 0.55, -0.25, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#384652';
    c.beginPath(); c.ellipse(sx, sy, 9.5 * dpr, 4.2 * dpr, -0.25, 0, Math.PI * 2); c.fill();
    // Tail fluke
    c.beginPath();
    c.moveTo(sx + 8 * dpr, sy - 2 * dpr);
    c.lineTo(sx + 14 * dpr, sy - 6 * dpr);
    c.lineTo(sx + 13 * dpr, sy + 1 * dpr);
    c.closePath();
    c.fill();
  } else if (spot.k === 'murrain') {
    // Pulsing dark crimson warning halo over the barns
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.8);
    const r = (12 + 4 * pulse) * dpr;
    c.strokeStyle = `rgba(148, 38, 28, ${(0.55 + 0.35 * pulse).toFixed(2)})`;
    c.lineWidth = 2.2 * dpr;
    c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(148, 38, 28, 0.16)';
    c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

// 2D & 3D map pin for active black swan (fire / whale / murrain; never hoard)
function swanPinsFrame() {
  requestAnimationFrame(swanPinsFrame);
  if (typeof plate === 'undefined' || !plate) return;
  const hide = (typeof titleActiveNow === 'function' && titleActiveNow()) ||
    (typeof effectiveMode !== 'undefined' && effectiveMode === 'centuries');
  const spot = hide ? null : swanMapSpot();

  if (!spot) {
    if (CHRON_UI.pinEl) { CHRON_UI.pinEl.remove(); CHRON_UI.pinEl = null; CHRON_UI.pinKey = ''; }
    return;
  }
  if (!CHRON_UI.pinBox) {
    CHRON_UI.pinBox = document.createElement('div');
    CHRON_UI.pinBox.className = 'swan-pins';
    CHRON_UI.pinBox.setAttribute('aria-label', 'Знак события на карте');
    plate.appendChild(CHRON_UI.pinBox);
  }
  const key = `${spot.k}:${spot.g.id}:${Math.round(spot.x)}:${Math.round(spot.y)}`;
  if (!CHRON_UI.pinEl) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'swan-pin';
    CHRON_UI.pinBox.appendChild(el);
    CHRON_UI.pinEl = el;
  }
  const el = CHRON_UI.pinEl;
  if (CHRON_UI.pinKey !== key) {
    CHRON_UI.pinKey = key;
    const icon = spot.k === 'fire' ? '🔥' : spot.k === 'whale' ? '〰' : '✕';
    el.dataset.swanFocus = `${spot.x}:${spot.y}`;
    el.className = `swan-pin is-${spot.k}`;
    el.innerHTML = `<span class="swan-pin-badge" aria-hidden="true">${icon}</span><span class="swan-pin-txt">${esc(spot.label)}</span>`;
    el.title = spot.say;
  }
  let sx, sy;
  if (typeof V3 !== 'undefined' && V3.on && V3.cam) {
    const v = new THREE.Vector3(spot.x, Math.max(0, gh(spot.x, spot.y)) + 15, spot.y).project(V3.cam);
    if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) { el.style.visibility = 'hidden'; return; }
    sx = (v.x + 1) / 2 * plate.clientWidth;
    sy = (1 - v.y) / 2 * plate.clientHeight;
  } else if (typeof cv !== 'undefined' && typeof T !== 'undefined') {
    const r = cv.getBoundingClientRect(), k = cv.width / Math.max(1, r.width);
    sx = (spot.x * T.k + T.ox) / k;
    sy = (spot.y * T.k + T.oy) / k - 24;
  } else {
    el.style.visibility = 'hidden';
    return;
  }
  if (sx < 16 || sx > plate.clientWidth - 16 || sy < 16 || sy > plate.clientHeight - 16) {
    el.style.visibility = 'hidden';
    return;
  }
  el.style.visibility = '';
  el.style.left = `${Math.round(sx)}px`;
  el.style.top = `${Math.round(sy)}px`;
}
requestAnimationFrame(swanPinsFrame);

/* ----- 5. Event listeners ----- */
document.addEventListener('toggle', e => {
  const el = e.target;
  if (el && el.classList && el.classList.contains('hero-chronicle')) CHRON_UI.paneOpen = el.open;
}, true);

document.addEventListener('click', e => {
  const t = e.target && e.target.closest && e.target.closest('[data-chr-close],[data-swan-focus]');
  if (!t) return;
  if (t.dataset.chrClose !== undefined) {
    const V = chronicleView();
    const line = V && V.lines && V.lines[0];
    if (line && S && S.hero) CHRON_UI.dismissedKey = `${S.hero.id}:${line.sk}`;
    if (CHRON_UI.voiceBox) CHRON_UI.voiceBox.hidden = true;
    return;
  }
  if (t.dataset.swanFocus) {
    const [xs, ys] = t.dataset.swanFocus.split(':').map(Number);
    if (Number.isFinite(xs) && Number.isFinite(ys)) {
      if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
      const z = Math.max(typeof view !== 'undefined' ? view.z : 1.8, 2.2);
      if (typeof vt !== 'undefined') vt = { x: xs, y: ys, z };
      if (typeof fly3D === 'function') fly3D(xs, ys, false, 240);
    }
  }
});
