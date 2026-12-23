/* ---------- В8 «Сказы» (движок — Ш8, SIM.heroTales(S), только чтение) ---------- */
// Pure read-only UI layer for multi-part tales and echoes («годы спустя»).
// Reads ONLY SIM.heroTales(S), ask/scene.tale, visibleEvent(ev), S._a, S._g.
// Never exposes internal service fields `end` or `role`. Never opens extra HUD popups (respects 49-now.js).

const TALE_UI = {
  cacheKey: '',
  cacheVal: null,
  paneOpen: false,
  hoverTaleId: null,   // tale.id hovered in list or on map -> highlights its living people on 2D/3D map
  pinBox: null,
  pins: new Map(),     // `t:${id}` -> village pin, `p:${id}` -> hovered person pin
  hoverIds: new Set()  // cached Set<personId> for currently hovered tale
};

function resetTalesUi() {
  TALE_UI.cacheKey = '';
  TALE_UI.cacheVal = null;
  TALE_UI.hoverTaleId = null;
  TALE_UI.hoverIds.clear();
  for (const el of TALE_UI.pins.values()) el.remove();
  TALE_UI.pins.clear();
}

function talesView() {
  if (!S || typeof heroOn !== 'function' || !heroOn() || typeof SIM.heroTales !== 'function') return null;
  const T0 = S.tales;
  const k = `${S.seed}|${S.tick}|${S.hero?.id}:${S.hero?.dead || 0}|${T0 ? `${T0.id}:${T0.open?.length || 0}:${T0.done?.length || 0}:${T0.open?.[0]?.part || 0}:${T0.open?.[0]?.log?.length || 0}` : '0'}|${S.evId || 0}`;
  if (TALE_UI.cacheKey === k && TALE_UI.cacheVal) return TALE_UI.cacheVal;
  TALE_UI.cacheKey = k;
  TALE_UI.cacheVal = SIM.heroTales(S);
  return TALE_UI.cacheVal;
}

function talesRenderKey() {
  const V = talesView();
  if (!V) return '';
  return `${V.open.map(t => `${t.id}:${t.part}:${t.log.length}`).join(',')}|${V.done.map(t => t.id).join(',')}|${V.past.map(t => t.id).join(',')}`;
}

/* ----- 1. Scene card eyebrow («Тать в амбаре · часть 3» or «Тать в амбаре · годы спустя») ----- */
function taleEyebrowText(tale) {
  if (!tale || !tale.name) return '';
  if (tale.echo) return `${tale.name} · годы спустя`;
  return tale.part != null ? `${tale.name} · часть ${tale.part}` : tale.name;
}

function taleEyebrowHtml(x, sc) {
  const tl = (x && x.tale) || (sc && sc.tale) || null;
  const txt = taleEyebrowText(tl);
  if (!txt) return '';
  return `<div class="tale-eyebrow${tl.echo ? ' is-echo' : ''}" data-tale-id="${tl.id != null ? esc(tl.id) : ''}">
    <span class="tale-ey-ico" aria-hidden="true">${tl.echo ? '❖' : '❦'}</span>
    <span>${esc(txt)}</span>
  </div>`;
}

/* ----- 2. Shared Tale Card HTML (never displays `end` or `role`!) ----- */
function taleEvLinkHtml(evId) {
  if (!evId || !S) return '';
  const ok = typeof visibleEvent === 'function' ? !!visibleEvent(evId) : (typeof SIM.eventById === 'function' && !!SIM.eventById(S, evId));
  return ok ? ` <button type="button" class="evlink tale-ev-btn" data-ev="${evId}" title="Открыть событие">↗</button>` : '';
}

function taleCardHtml(t, isOpen) {
  const when = t.t0 != null && typeof SIM.date === 'function' ? SIM.date(t.t0, S.climate) : '';
  const endWhen = !isOpen && t.endT != null && typeof SIM.date === 'function' ? SIM.date(t.endT, S.climate) : '';
  const peopleHtml = (t.people || []).map(p => {
    const alive = p.alive && S._a && S._a.has(p.id);
    if (alive && typeof personBtn === 'function') return personBtn(p.id);
    return `<span class="tale-dead">${esc(p.name)}</span>`;
  }).join(', ');

  const logHtml = (t.log || []).map(row => {
    const dt = row.t != null && typeof SIM.date === 'function' ? SIM.date(row.t, S.climate) : '';
    const me = !!row.me;
    return `<li class="tale-log-row${me ? ' is-me' : ''}">
      <div class="tale-log-meta">${me ? '<span class="tale-me-tag">Ваш выбор</span>' : ''}${dt ? `<time>${esc(dt)}</time>` : ''}${taleEvLinkHtml(row.ev)}</div>
      <p class="tale-log-txt">${esc(row.text)}</p>
    </li>`;
  }).join('');

  const placeBtn = t.x != null && t.y != null
    ? `<button type="button" class="tale-loc-btn" data-tale-focus="${t.id}" title="Показать на карте">⌖ ${esc(t.gname ? `«${t.gname}»` : 'На карте')}</button>`
    : (t.gname ? `<span class="tale-loc-txt">«${esc(t.gname)}»</span>` : '');

  const statusTag = isOpen
    ? `<span class="tale-st is-open">Идёт · часть ${esc(t.part || 1)}</span>`
    : `<span class="tale-st is-done">Завершён${endWhen ? ` · ${esc(endWhen)}` : ''}</span>`;

  return `<article class="tale-card${isOpen ? ' is-open' : ' is-done'}" data-tale-hover="${t.id}">
    <header class="tale-head">
      <div class="tale-title-wrap">
        <b class="tale-name">${esc(t.name)}</b>
        ${statusTag}
      </div>
      <div class="tale-head-sub">
        ${placeBtn}
        ${when ? `<small class="tale-since">с ${esc(when)}</small>` : ''}
      </div>
    </header>
    ${peopleHtml ? `<div class="tale-people"><span>Люди:</span> ${peopleHtml}</div>` : ''}
    ${logHtml ? `<ol class="tale-log">${logHtml}</ol>` : ''}
    ${t.word ? `<p class="tale-word">${esc(t.word)}</p>` : ''}
  </article>`;
}

function talePastRowHtml(p) {
  const endWhen = p.endT != null && typeof SIM.date === 'function' ? SIM.date(p.endT, S.climate) : (p.t0 != null && typeof SIM.date === 'function' ? SIM.date(p.t0, S.climate) : '');
  const loc = p.x != null && p.y != null
    ? `<button type="button" class="evlink" data-tale-past="${Math.round(p.x)}:${Math.round(p.y)}" title="Показать деревню на карте">«${esc(p.gname || 'Деревня')}»</button>`
    : (p.gname ? `«${esc(p.gname)}»` : '');
  return `<li class="tale-past-row">
    <div class="tale-past-top"><b>${esc(p.name)}</b>${loc ? ` · ${loc}` : ''}${endWhen ? ` <small>${esc(endWhen)}</small>` : ''}</div>
    ${p.word ? `<p class="tale-past-word">${esc(p.word)}</p>` : ''}
  </li>`;
}

function talesBodyHtml(V) {
  if (!V || (!V.open.length && !V.done.length && !V.past.length)) return '';
  const openHtml = V.open.length
    ? `<div class="tale-sec"><div class="tale-kicker">Идут сейчас · ${V.open.length}</div>${V.open.map(t => taleCardHtml(t, true)).join('')}</div>`
    : '';
  const doneHtml = V.done.length
    ? `<div class="tale-sec"><div class="tale-kicker">Завершённые · ${V.done.length}</div>${V.done.map(t => taleCardHtml(t, false)).join('')}</div>`
    : '';
  const pastHtml = V.past.length
    ? `<div class="tale-sec tale-past-sec"><div class="tale-kicker">Слышали о чужих краях · ${V.past.length}</div><ul class="tale-past-list">${V.past.map(talePastRowHtml).join('')}</ul></div>`
    : '';
  return `<div class="tale-wrap">${openHtml}${doneHtml}${pastHtml}</div>`;
}

/* ----- 3. Hero Pane section + «Моя история» (Chronicle tab) section ----- */
function heroTalesHtml() {
  const V = talesView();
  if (!V || (!V.open.length && !V.done.length && !V.past.length)) return '';
  const bits = [];
  if (V.open.length) bits.push(`идёт: ${V.open.length}`);
  if (V.done.length) bits.push(`завершено: ${V.done.length}`);
  if (V.past.length) bits.push(`слухи: ${V.past.length}`);
  return `<details class="rel hero-tales"${TALE_UI.paneOpen || V.open.length ? ' open' : ''}>
    <summary><b>Сказы</b> <small class="note">${esc(bits.join(' · '))}</small></summary>
    ${talesBodyHtml(V)}
  </details>`;
}

// Rendered at the top of «Моя история» (#lf3 in 40-panels.js) when viewing the hero's own story
function storyTalesHtml() {
  if (!S || typeof heroOn !== 'function' || !heroOn()) return '';
  if (typeof sel !== 'undefined' && sel != null && S.hero && sel !== S.hero.id) return '';
  const V = talesView();
  if (!V || (!V.open.length && !V.done.length && !V.past.length)) return '';
  return `<li class="tale-story-li"><div class="tale-story-box"><h4 class="tale-story-h">Сказы</h4>${talesBodyHtml(V)}</div></li>`;
}

/* ----- 4. Map markers for open tales + hover highlighting of their living people ----- */
function taleSetHover(taleId) {
  const next = taleId == null ? null : +taleId;
  if (TALE_UI.hoverTaleId === next) return;
  TALE_UI.hoverTaleId = next;
  TALE_UI.hoverIds.clear();
  if (next != null) {
    const V = talesView();
    const t = V && ([...V.open, ...V.done].find(x => x.id === next));
    if (t && Array.isArray(t.people)) {
      for (const p of t.people) {
        if (p.alive && S && S._a && S._a.has(p.id)) TALE_UI.hoverIds.add(p.id);
      }
    }
  }
}

function taleSpot(t) {
  if (!t || !S) return null;
  const g = t.g != null && S._g ? S._g.get(t.g) : null;
  const x = g && g.home ? g.home.x : t.x;
  const y = g && g.home ? g.home.y : t.y;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y, g };
}

function drawTales2D(c, W0, { k, ox, oy, dpr, now }) {
  const V = talesView();
  if (!V) return;
  const t = (now || performance.now()) * 0.001;
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
  c.save();

  // 1. Mark each village with an open tale
  for (const tl of V.open || []) {
    const sp = taleSpot(tl);
    if (!sp) continue;
    const sx = sp.x * k + ox, sy = sp.y * k + oy;
    const isHov = TALE_UI.hoverTaleId === tl.id;
    const baseR = (isHov ? 20 : 15) * dpr;
    const r = baseR + 3 * pulse * dpr;
    c.strokeStyle = isHov ? `rgba(196, 134, 34, ${(0.75 + 0.2 * pulse).toFixed(2)})` : `rgba(116, 86, 152, ${(0.55 + 0.25 * pulse).toFixed(2)})`;
    c.lineWidth = (isHov ? 2.6 : 1.9) * dpr;
    c.setLineDash([5 * dpr, 4 * dpr]);
    c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
  }

  // 2. Highlight living people of the hovered tale on the 2D map
  if (TALE_UI.hoverIds.size) {
    c.textAlign = 'center';
    c.font = `600 ${11 * dpr}px Inter, system-ui, sans-serif`;
    for (const id of TALE_UI.hoverIds) {
      const a = W0._a && W0._a.get(id);
      if (!a) continue;
      const d = (typeof D !== 'undefined' && D.get(id)) || a;
      const sx = d.x * k + ox, sy = d.y * k + oy;
      const pr = (9 + 3 * pulse) * dpr;
      c.fillStyle = 'rgba(218, 156, 48, 0.26)';
      c.beginPath(); c.arc(sx, sy, pr, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#b47818';
      c.lineWidth = 2 * dpr;
      c.beginPath(); c.arc(sx, sy, pr, 0, Math.PI * 2); c.stroke();
      // Name pill right above person
      const tw = c.measureText(a.name).width + 10 * dpr, th = 16 * dpr;
      const px = sx - tw / 2, py = sy - pr - th - 3 * dpr;
      if (typeof drawPillRect === 'function') drawPillRect(c, px, py, tw, th, 6 * dpr);
      else { c.beginPath(); c.rect(px, py, tw, th); }
      c.fillStyle = 'rgba(253, 246, 228, 0.96)';
      c.fill();
      c.strokeStyle = '#b47818';
      c.lineWidth = 1.2 * dpr;
      c.stroke();
      c.fillStyle = '#251a0d';
      c.fillText(a.name, sx, py + 11.5 * dpr);
    }
  }
  c.restore();
}

function taleProjectPoint(x, y, yOff3d, yOff2d) {
  if (typeof V3 !== 'undefined' && V3.on && V3.cam) {
    const v = new THREE.Vector3(x, Math.max(0, gh(x, y)) + yOff3d, y).project(V3.cam);
    if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return null;
    return { sx: (v.x + 1) / 2 * plate.clientWidth, sy: (1 - v.y) / 2 * plate.clientHeight };
  }
  if (typeof cv !== 'undefined' && typeof T !== 'undefined') {
    const r = cv.getBoundingClientRect(), k = cv.width / Math.max(1, r.width);
    return { sx: (x * T.k + T.ox) / k, sy: (y * T.k + T.oy) / k - yOff2d };
  }
  return null;
}

function talePinsFrame() {
  requestAnimationFrame(talePinsFrame);
  if (typeof plate === 'undefined' || !plate) return;
  const V = talesView();
  const hide = !V ||
    (typeof titleActiveNow === 'function' && titleActiveNow()) ||
    document.body.classList.contains('talk') ||
    ($('focus') && !$('focus').hidden) ||
    (typeof effectiveMode !== 'undefined' && effectiveMode === 'centuries');

  const want = [];
  if (!hide) {
    for (const tl of V.open || []) {
      const sp = taleSpot(tl);
      if (sp) want.push({ key: `t:${tl.id}`, kind: 'tale', tl, x: sp.x, y: sp.y });
    }
    if (TALE_UI.hoverIds.size) {
      for (const id of TALE_UI.hoverIds) {
        const a = S && S._a && S._a.get(id);
        if (!a) continue;
        const d = (typeof D !== 'undefined' && D.get(id)) || a;
        want.push({ key: `p:${id}`, kind: 'person', a, x: d.x, y: d.y });
      }
    }
  }

  if (!want.length && !TALE_UI.pins.size) return;
  if (!TALE_UI.pinBox) {
    TALE_UI.pinBox = document.createElement('div');
    TALE_UI.pinBox.className = 'tale-pins';
    TALE_UI.pinBox.setAttribute('aria-label', 'Открытые сказы на карте');
    plate.appendChild(TALE_UI.pinBox);
  }
  const keep = new Set(want.map(w => w.key));
  for (const [k, el] of TALE_UI.pins) {
    if (!keep.has(k)) { el.remove(); TALE_UI.pins.delete(k); }
  }

  for (const w of want) {
    let el = TALE_UI.pins.get(w.key);
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.className = w.kind === 'tale' ? 'tale-pin' : 'tale-person-pin';
      TALE_UI.pinBox.appendChild(el);
      TALE_UI.pins.set(w.key, el);
    }
    if (w.kind === 'tale') {
      const lbl = `${w.tl.name} · ч.${w.tl.part || 1}`;
      el.dataset.talePin = String(w.tl.id);
      el.dataset.taleHover = String(w.tl.id);
      el.classList.toggle('is-hov', TALE_UI.hoverTaleId === w.tl.id);
      if (el.dataset.lbl !== lbl) {
        el.dataset.lbl = lbl;
        el.innerHTML = `<span class="tale-pin-ico" aria-hidden="true">❦</span><span class="tale-pin-txt">${esc(lbl)}</span>`;
        el.title = `Открытый сказ «${w.tl.name}»${w.tl.gname ? ` («${w.tl.gname}»)` : ''}`;
      }
    } else {
      const lbl = w.a.name;
      el.dataset.person = String(w.a.id);
      if (el.dataset.lbl !== lbl) {
        el.dataset.lbl = lbl;
        el.innerHTML = `<span class="tale-pp-halo" aria-hidden="true"></span><span class="tale-pp-name">${esc(lbl)}</span>`;
        el.title = `Участник сказа: ${lbl}`;
      }
    }

    const pt = taleProjectPoint(w.x, w.y, w.kind === 'tale' ? 18 : 11, w.kind === 'tale' ? 30 : 18);
    if (!pt || pt.sx < 16 || pt.sx > plate.clientWidth - 16 || pt.sy < 16 || pt.sy > plate.clientHeight - 16) {
      el.style.visibility = 'hidden';
      continue;
    }
    el.style.visibility = '';
    el.style.left = `${Math.round(pt.sx)}px`;
    el.style.top = `${Math.round(pt.sy)}px`;
  }
}
requestAnimationFrame(talePinsFrame);

/* ----- 5. Event listeners (hover highlight + click focus) ----- */
document.addEventListener('toggle', e => {
  const el = e.target;
  if (el && el.classList && el.classList.contains('hero-tales')) TALE_UI.paneOpen = el.open;
}, true);

document.addEventListener('pointerover', e => {
  const el = e.target && e.target.closest && e.target.closest('[data-tale-hover]');
  if (el) taleSetHover(el.dataset.taleHover);
});

document.addEventListener('pointerout', e => {
  const el = e.target && e.target.closest && e.target.closest('[data-tale-hover]');
  if (!el) return;
  const rel = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('[data-tale-hover]');
  if (rel && rel.dataset.taleHover === el.dataset.taleHover) return;
  taleSetHover(rel ? rel.dataset.taleHover : null);
});

document.addEventListener('click', e => {
  const t = e.target && e.target.closest && e.target.closest('[data-tale-focus],[data-tale-pin],[data-tale-past]');
  if (!t || !S) return;
  if (t.dataset.talePast) {
    const [xs, ys] = t.dataset.talePast.split(':').map(Number);
    if (Number.isFinite(xs) && Number.isFinite(ys)) {
      if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
      const z = Math.max(typeof view !== 'undefined' ? view.z : 1.8, 2.0);
      if (typeof vt !== 'undefined') vt = { x: xs, y: ys, z };
      if (typeof fly3D === 'function') fly3D(xs, ys, false, 240);
    }
    return;
  }
  const id = Number(t.dataset.taleFocus || t.dataset.talePin);
  const V = talesView();
  const tl = V && [...V.open, ...V.done].find(x => x.id === id);
  if (!tl) return;
  const sp = taleSpot(tl);
  if (sp) {
    if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
    const z = Math.max(typeof view !== 'undefined' ? view.z : 1.8, 2.2);
    if (typeof vt !== 'undefined') vt = { x: sp.x, y: sp.y, z };
    if (typeof fly3D === 'function') fly3D(sp.x, sp.y, false, 240);
  }
  taleSetHover(tl.id);
  if (t.dataset.talePin && typeof openHeroPane === 'function') {
    TALE_UI.paneOpen = true;
    openHeroPane();
  }
});
