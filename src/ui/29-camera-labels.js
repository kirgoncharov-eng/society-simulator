/* ---------- Package 8: Smooth Follow, Village Orbit & Overlap-Free Labels (Этап 2.2) ---------- */
// Pure view/camera layer — never mutates S or forces time speed.

let villageOrbit = null;

function villageMainLandmark(g) {
  if (!g || !g.home) return null;
  const bs = g.builds || [];
  const pick = (kind, label) => {
    const b = bs.find(x => x.kind === kind && x.state !== 'ruin');
    return b ? { x: b.x, y: b.y, label } : null;
  };
  const hall = (g.houses || []).find(h => !h.ruined && h.kind === 'hall');
  return pick('castle', 'замка')
    || pick('cloister', 'монастыря')
    || pick('temple', 'храма')
    || pick('hillfort', 'городища')
    || (hall ? { x: hall.x, y: hall.y, label: 'зала вождя' } : null)
    || pick('shrine', 'святилища')
    || { x: g.home.x, y: g.home.y, label: 'центра деревни' };
}

function syncOrbitBadge() {
  let el = $('orbitBadge');
  if (!villageOrbit) {
    if (el) el.hidden = true;
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'orbitBadge';
    el.className = 'orbit-badge';
    plate.appendChild(el);
  }
  el.innerHTML = `${uiIcon('compass', 'card-ico')}<span>Облёт «${esc(villageOrbit.name)}» · у ${esc(villageOrbit.landmarkLabel)}</span><button type="button" id="orbitStop" aria-label="Остановить облёт">×</button>`;
  el.hidden = false;
  const stopBtn = $('orbitStop');
  if (stopBtn) stopBtn.onclick = () => stopVillageOrbit();
}

function stopVillageOrbit() {
  if (!villageOrbit) return;
  villageOrbit = null;
  syncOrbitBadge();
}

function startVillageOrbit(gid) {
  const g = S && S._g && S._g.get(gid);
  if (!g || !g.home) return;
  const lm = villageMainLandmark(g) || { x: g.home.x, y: g.home.y, label: 'центра деревни' };
  follow = false; followVillage = null; directed = null;
  if (V3 && V3.fly) V3.fly = null;
  const startAngle = Math.atan2(lm.y - g.home.y, lm.x - g.home.x) + Math.PI * 0.72;
  const pauseAngle = Math.atan2(g.home.y - lm.y, g.home.x - lm.x);
  villageOrbit = {
    gid: g.id, name: g.name,
    cx: g.home.x, cy: g.home.y,
    lx: lm.x, ly: lm.y, landmarkLabel: lm.label,
    angle: startAngle, pauseAngle,
    pauseUntil: 0, lapPaused: false,
    lastNow: performance.now()
  };
  if (!V3.on) {
    vt.z = Math.max(vt.z, 2.5);
    $('camZoom').value = Math.round(100 * Math.log(vt.z) / Math.log(5));
  }
  syncOrbitBadge();
}

function normAngleDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function stepVillageOrbit3D(now) {
  if (!villageOrbit || !V3.on || !V3.ready) return false;
  const o = villageOrbit;
  const dt = Math.min(0.1, Math.max(0.004, (now - o.lastNow) / 1000));
  o.lastNow = now;
  const pausing = o.pauseUntil > now;
  if (!pausing && !reduce) {
    o.angle += dt * 0.19;
    const diff = Math.abs(normAngleDiff(o.angle, o.pauseAngle));
    if (diff < 0.08 && !o.lapPaused) {
      o.pauseUntil = now + 2400;
      o.lapPaused = true;
    } else if (diff > 0.6) {
      o.lapPaused = false;
    }
  }
  // Smoothly pan target slightly toward the main landmark during its spotlight pause
  const focusK = pausing ? 0.65 : 0.2;
  const tx = o.cx + (o.lx - o.cx) * focusK;
  const tz = o.cy + (o.ly - o.cy) * focusK;
  const ty = Math.max(2, gh(tx, tz) + 7);
  const rad = 128;
  const px = tx + Math.cos(o.angle) * rad;
  const pz = tz + Math.sin(o.angle) * rad;
  const py = ty + 68;
  const f = reduce ? 1 : 0.055;
  V3.ctl.target.x += (tx - V3.ctl.target.x) * f;
  V3.ctl.target.y += (ty - V3.ctl.target.y) * f;
  V3.ctl.target.z += (tz - V3.ctl.target.z) * f;
  V3.cam.position.x += (px - V3.cam.position.x) * f;
  V3.cam.position.y += (py - V3.cam.position.y) * f;
  V3.cam.position.z += (pz - V3.cam.position.z) * f;
  return true;
}

function stepVillageOrbit2D(now) {
  if (!villageOrbit || V3.on) return false;
  const o = villageOrbit;
  const dt = Math.min(0.1, Math.max(0.004, (now - o.lastNow) / 1000));
  o.lastNow = now;
  const pausing = o.pauseUntil > now;
  if (!pausing && !reduce) {
    o.angle += dt * 0.22;
    const diff = Math.abs(normAngleDiff(o.angle, o.pauseAngle));
    if (diff < 0.1 && !o.lapPaused) {
      o.pauseUntil = now + 2400;
      o.lapPaused = true;
    } else if (diff > 0.6) {
      o.lapPaused = false;
    }
  }
  if (pausing) {
    vt.x = o.lx; vt.y = o.ly;
  } else {
    vt.x = o.cx + Math.cos(o.angle) * 34;
    vt.y = o.cy + Math.sin(o.angle) * 26;
  }
  return true;
}

// ИВ4 «Камера у героя»: в 3D камеру ставит 29-hero-view.js, здесь масштаб плоской карты
const HERO_CAM_2D_Z = 2.5;

// a hero without a village (58-alone): the hut he has raised by his fire, or null
function loneHut(W0 = S) {
  const A = W0 && W0.hero && !W0.hero.dead ? W0.hero.alone : null;
  return A && A.stan === 1 && A.at ? { id: 'lone', kind: 'shelter', x: A.at.x, y: A.at.y, angle: ((W0.hero.id * 37) % 13 - 6) / 10 } : null;
}
// where his fire burns these days: not in the winter he spends in another's house
function loneFire(W0 = S) { const A = W0 && W0.hero && !W0.hero.dead ? W0.hero.alone : null; return A && A.now && !A.host ? A.now : null; }
const loneSig = W0 => { const h = loneHut(W0), f = loneFire(W0); return h || f ? `|lone:${h ? `${Math.round(h.x)},${Math.round(h.y)}` : ''}:${f ? `${Math.round(f.x)},${Math.round(f.y)}` : ''}` : ''; };
// Pure read of S (never mutates world or rng): hero's yard (own house, lodger house, shelter, village home, or roaming band)
function heroYardTarget(W0 = S) {
  if (!W0 || !W0.hero || W0.hero.dead) return null;
  const a = W0._a && W0._a.get(W0.hero.id);
  if (!a) return null;
  const g = a.group != null && W0._g ? W0._g.get(a.group) : null;
  if (g && g.home) {
    if (a.house != null) {
      const h = (g.houses || []).find(x => x && x.id === a.house && !x.ruined);
      if (h && Number.isFinite(h.x) && Number.isFinite(h.y)) {
        return { x: h.x, y: h.y, kind: a.lodger ? 'lodge' : 'house', gid: g.id, hid: h.id };
      }
    }
    if (a.shelter != null) {
      const sh = (g.shelters || []).find(x => x && x.id === a.shelter);
      if (sh && Number.isFinite(sh.x) && Number.isFinite(sh.y)) {
        return { x: sh.x, y: sh.y, kind: 'shelter', gid: g.id, sid: sh.id };
      }
    }
    if (Number.isFinite(g.home.x) && Number.isFinite(g.home.y)) {
      return { x: g.home.x, y: g.home.y, kind: 'village', gid: g.id };
    }
  }
  const camp = !g && W0.hero.alone && W0.hero.alone.now;
  if (camp && Math.hypot(a.x - camp.x, a.y - camp.y) < 40) return { x: camp.x, y: camp.y, kind: 'shelter' }; // his fire: the view stands still while he goes round it
  const act = typeof V3 !== 'undefined' && V3.on && V3.actors ? V3.actors.get(a.id) : null;
  if (act && !act.hidden && Number.isFinite(act.x) && Number.isFinite(act.z)) {
    return { x: act.x, y: act.z, kind: 'band' };
  }
  const d = typeof D !== 'undefined' ? D.get(a.id) : null;
  if (d && Number.isFinite(d.x) && Number.isFinite(d.y)) {
    return { x: d.x, y: d.y, kind: 'band' };
  }
  if (Number.isFinite(a.x) && Number.isFinite(a.y)) {
    return { x: a.x, y: a.y, kind: 'band' };
  }
  return null;
}

// ИВ4: return camera cleanly to the hero's yard in both 3D and 2D (never alters pause/play or S)
function focusHeroYard(opts = {}) {
  const { force = false, now = false, showCard = false } = opts;
  if (!S || typeof heroOn !== 'function' || !heroOn()) return false;
  if (!force && typeof directedCamera === 'function' && directedCamera()) return false;
  const a = heroA();
  const at = heroYardTarget(S);
  if (!a || !at) return false;
  if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
  sel = a.id;
  follow = true;
  followVillage = null;
  if (force) directed = null;
  vt = { x: at.x, y: at.y, z: HERO_CAM_2D_Z };
  if (now || reduce) view = { ...vt };
  if (V3.on && V3.ready && V3.ctl) {
    heroViewFly(at, now);
  } else if ($('camZoom')) {
    $('camZoom').value = Math.round(100 * Math.log(vt.z) / Math.log(5));
  }
  if (typeof considerDirection === 'function') {
    considerDirection(projection?.events.find(e => watchedEvent(e, watchTarget())));
  }
  if (showCard && typeof card === 'function') card();
  return true;
}

// Smooth person follow: never overrides time speed or user's chosen zoom level
function startPersonFollow(id) {
  if (typeof heroOn === 'function' && heroOn() && S.hero && id === S.hero.id && !dayWatch) {
    focusHeroYard({ force: true, showCard: true });
    return;
  }
  const a = S && S._a && S._a.get(id);
  if (!a) return;
  stopVillageOrbit();
  sel = id;
  follow = true;
  followVillage = null;
  directed = null;
  const pos = (typeof D !== 'undefined' && D.get(id)) || a;
  if (V3.on && V3.ready) {
    const curDist = V3.cam.position.distanceTo(V3.ctl.target);
    // Only bring closer if currently at wide island overview; otherwise preserve user's zoom!
    const targetDist = curDist > 580 ? 280 : curDist;
    fly3D(pos.x, pos.y, false, targetDist);
  } else if (vt.z < 1.8) {
    vt.z = 2.4;
    $('camZoom').value = Math.round(100 * Math.log(vt.z) / Math.log(5));
  }
  considerDirection(projection?.events.find(e => watchedEvent(e, watchTarget())));
  card();
}

// Click handler for [data-orbit="gid"] buttons (in village history & person card)
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-orbit]');
  if (!b) return;
  ev.preventDefault(); ev.stopPropagation();
  const vh = $('vhist'); if (vh && b.closest('#vhist')) vh.hidden = true;
  startVillageOrbit(+b.dataset.orbit);
});

/* ---------- Overlap-Free Person Name Labels (2D & 3D) ---------- */
function drawPersonLabels2D(c, W0, { W, H, k, ox, oy, dpr, people, placed, hitPlaced }) {
  if (!W0 || !people || !people.length) return;
  const selA = sel && W0._a.get(sel);
  const dsPinned = typeof DAY_SCENE !== 'undefined' && DAY_SCENE.pinnedPersonIds ? DAY_SCENE.pinnedPersonIds() : null;
  const showAll = view.z >= 2.2;
  if (!showAll && !(selA && follow)) return;

  c.save();
  c.textAlign = 'center';
  c.lineJoin = 'round';

  // 1. Always render followed / selected person's name first (highest priority, never hidden unless #dayScenePins already draws their pill)
  if (selA && !(dsPinned && dsPinned.has(selA.id))) {
    const d = D.get(selA.id) || selA;
    const sx = d.x * k + ox, sy = d.y * k + oy - 12 * dpr;
    if (sx > 20 * dpr && sx < W - 20 * dpr && sy > 18 * dpr && sy < H - 18 * dpr) {
      c.font = `600 ${11.5 * dpr}px Inter, system-ui, sans-serif`;
      const tw = c.measureText(selA.name).width + 12 * dpr, th = 17 * dpr;
      const x1 = sx - tw / 2, y1 = sy - th, x2 = sx + tw / 2, y2 = sy;
      placed.push({ x1, y1, x2, y2 });
      drawPillRect(c, x1, y1, tw, th, 6 * dpr);
      c.fillStyle = C.dark ? 'rgba(13,20,30,.92)' : 'rgba(250,245,235,.94)';
      c.fill();
      c.strokeStyle = C.dark ? '#e4c272' : '#9c6e18';
      c.lineWidth = 1.2 * dpr; c.stroke();
      c.fillStyle = C.dark ? '#f8eed8' : '#241e16';
      c.fillText(selA.name, sx, sy - 4.5 * dpr);
    }
  }

  // 2. Nearby villagers' names at close zoom (strictly non-overlapping)
  if (showAll) {
    c.font = `500 ${10.5 * dpr}px Inter, system-ui, sans-serif`;
    const cx = W / 2, cy = H / 2;
    const cands = [];
    for (const a of people) {
      if (a.id === sel || (dsPinned && dsPinned.has(a.id))) continue;
      const d = D.get(a.id); if (!d) continue;
      const sx = d.x * k + ox, sy = d.y * k + oy - 9 * dpr;
      if (sx < 24 * dpr || sx > W - 24 * dpr || sy < 20 * dpr || sy > H - 20 * dpr) continue;
      const prio = (a.role === 'leader' ? 0 : a.role === 'lt' ? 1 : 2) * 1e6 + Math.hypot(sx - cx, sy - cy);
      cands.push({ a, sx, sy, prio });
    }
    cands.sort((x, y) => x.prio - y.prio);
    let count = 0;
    for (const item of cands) {
      if (count >= 24) break;
      const tw = c.measureText(item.a.name).width + 6 * dpr, th = 13 * dpr;
      const x1 = item.sx - tw / 2, y1 = item.sy - th, x2 = item.sx + tw / 2, y2 = item.sy;
      if (hitPlaced(x1, y1, x2, y2, 3 * dpr)) continue;
      placed.push({ x1, y1, x2, y2 });
      c.strokeStyle = C.plate; c.lineWidth = 3 * dpr;
      c.strokeText(item.a.name, item.sx, item.sy - 2 * dpr);
      c.fillStyle = C.dark ? 'rgba(236,228,214,.86)' : 'rgba(34,36,34,.86)';
      c.fillText(item.a.name, item.sx, item.sy - 2 * dpr);
      count++;
    }
  }
  c.restore();
}

function appendPersonLabels3D(W0, w, h, placed3D, out, hit3D) {
  if (!W0 || effectiveMode === 'centuries') return;
  const dist = V3.cam.position.distanceTo(V3.ctl.target);
  const v = new THREE.Vector3();
  const selA = sel && W0._a.get(sel);
  const dsPinned = typeof DAY_SCENE !== 'undefined' && DAY_SCENE.pinnedPersonIds ? DAY_SCENE.pinnedPersonIds() : null;

  const posOf = id => {
    const act = V3.actors && V3.actors.get(id);
    if (act) return { x: act.x, y: act.z, hidden: act.hidden };
    const d = D.get(id);
    return d ? { x: d.x, y: d.y, hidden: false } : null;
  };

  // 1. Followed / selected person label ALWAYS visible (unless #dayScenePins already displays their pill)
  if (selA && !(dsPinned && dsPinned.has(selA.id))) {
    const d = posOf(selA.id) || selA;
    const y = Math.max(-0.5, gh(d.x, d.y)) + 6.6;
    v.set(d.x, y, d.y).project(V3.cam);
    if (v.z <= 1 && Math.abs(v.x) <= 1.0 && Math.abs(v.y) <= 1.0) {
      const sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h;
      if (sy >= 58 && sy <= h - 54) {
        const bw = Math.max(46, selA.name.length * 7.5 + 16), bh = 20;
        placed3D.push({ x1: sx - bw * 0.5, y1: sy - bh, x2: sx + bw * 0.5, y2: sy + 2 });
        out.push(`<span class="l3person is-sel" style="left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px">${esc(selA.name)}</span>`);
      }
    }
  }

  // 2. Nearby people's names only at intimate yard close-up (keeps street/village view clean; selected person ALWAYS visible)
  if (dist >= 105) return;
  const tg = V3.ctl.target;
  const cands = [];
  for (const a of W0.agents) {
    if (a.id === sel || (dsPinned && dsPinned.has(a.id))) continue;
    const d = posOf(a.id); if (!d || d.hidden) continue;
    const dist2 = (d.x - tg.x) * (d.x - tg.x) + (d.y - tg.z) * (d.y - tg.z);
    if (dist2 > 110 * 110) continue;
    cands.push({ a, d, dist2 });
  }
  cands.sort((x, y) => x.dist2 - y.dist2);
  let shown = 0;
  for (const { a, d } of cands) {
    if (shown >= 5) break;
    const y = Math.max(-0.5, gh(d.x, d.y)) + 6.0;
    v.set(d.x, y, d.y).project(V3.cam);
    if (v.z > 1 || Math.abs(v.x) > 0.96 || Math.abs(v.y) > 0.96) continue;
    const sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h;
    if (sy < 62 || sy > h - 56) continue;
    const bw = Math.max(38, a.name.length * 6.8 + 8), bh = 16;
    const x1 = sx - bw * 0.5, y1 = sy - bh, x2 = sx + bw * 0.5, y2 = sy + 2;
    if (hit3D(x1, y1, x2, y2, 6)) continue;
    placed3D.push({ x1, y1, x2, y2 });
    out.push(`<span class="l3person" style="left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px">${esc(a.name)}</span>`);
    shown++;
  }
}

/* ---------- Unified 2D Screen-Space Pin De-Conflicter (Фаза А) ---------- */
// Keeps Вы > urgent pins > neighbors/oaths/notices > passive 3D labels separated from each other
// and out of HUD panels (#campTop, #campTopRight, #campHeroCard, #campAim, #campTimeDock, #drawerShell).
// Uses CSS `translate` (independent of `left`/`top` and `transform`) with jitter-free base rect tracking.
const PIN_LAYOUT = (() => {
  const HUD_SEL = ['#campTop', '#campTopRight', '#campHeroCard', '#campTimeDock', '#campAim', '#campNow', '#campAsks.now-open', '#campNote.now-open', '#campChances.now-open', '#campSeasonReport.now-open', '#campChronVoice.now-open', '#drawerShell', '#cardbox'];
  let hudCache = { t: 0, rects: [] };

  function hudRects(pad = 6) {
    const now = performance.now();
    if (now - hudCache.t < 110) return hudCache.rects;
    const out = [];
    if (typeof plate === 'undefined' || !plate) return out;
    const pr = plate.getBoundingClientRect();
    if (!pr.width || !pr.height) return out;
    const drawerClosed = document.body.classList.contains('drawer-closed');
    for (const sel of HUD_SEL) {
      if (sel === '#drawerShell' && drawerClosed) continue;
      const el = document.querySelector(sel);
      if (!el || el.hidden) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') continue;
      out.push({
        x1: r.left - pr.left - pad,
        y1: r.top - pr.top - pad,
        x2: r.right - pr.left + pad,
        y2: r.bottom - pr.top + pad
      });
    }
    hudCache = { t: now, rects: out };
    return out;
  }

  function overlaps(a, b, pad = 4) {
    return a.x1 - pad < b.x2 && a.x2 + pad > b.x1 && a.y1 - pad < b.y2 && a.y2 + pad > b.y1;
  }

  function pinPrio(el) {
    const cl = el.classList;
    if (cl.contains('is-hero')) return 0; // Вы — always highest
    if (cl.contains('scene-pin') || (cl.contains('oath-pin') && cl.contains('is-urgent'))
      || (cl.contains('vm-tag') && cl.contains('is-last'))
      || cl.contains('is-hot') || cl.contains('is-active') || cl.contains('is-need') || cl.contains('is-rival')) return 1;
    if (cl.contains('ds-pin') || cl.contains('vm-tag') || cl.contains('oath-pin')
      || cl.contains('chance-pin') || cl.contains('ds-yard-tag') || cl.contains('ds-wood-tag')) return 2;
    return 3; // passive 3D labels (l3landing, l3person, l3, l3old)
  }

  const SLOTS = [
    [0, 0], [0, -32], [0, 32], [-44, -26], [44, -26], [0, -62], [0, 62],
    [-58, 24], [58, 24], [-86, 0], [86, 0], [0, -92], [0, 92], [-72, -56], [72, -56]
  ];

  let lastResolve = 0;
  function resolve(force) {
    if (typeof plate === 'undefined' || !plate) return;
    if (document.body.classList.contains('stage-on') || document.body.classList.contains('stroll-on')
      || document.body.classList.contains('winter-on') || document.body.classList.contains('woo-town')
      || document.body.classList.contains('title-screen')) return;
    const now = performance.now();
    if (!force && now - lastResolve < 90) return;
    lastResolve = now;

    const pr = plate.getBoundingClientRect();
    const pw = pr.width, ph = pr.height;
    if (pw < 100 || ph < 100) return;

    const nodes = plate.querySelectorAll('#dayScenePins:not([hidden]) > *, .vm-box:not([hidden]) > .vm-tag:not([hidden]), .oath-pins > .oath-pin, .scene-pins > .scene-pin, .chance-pins > .chance-pin, #v3lab:not([hidden]) > .l3landing, #v3lab:not([hidden]) > .l3person, #v3lab:not([hidden]) > .l3old');
    if (!nodes.length) return;

    const items = [];
    for (const el of nodes) {
      if (el.hidden || el.style.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const prevDx = el._pinDx || 0, prevDy = el._pinDy || 0;
      const bx1 = r.left - pr.left - prevDx, by1 = r.top - pr.top - prevDy;
      items.push({
        el, prio: pinPrio(el),
        bx1, by1, bw: r.width, bh: r.height
      });
    }
    if (!items.length) return;

    items.sort((a, b) => a.prio - b.prio || a.by1 - b.by1);
    const placed = hudRects(6).slice();

    for (const it of items) {
      const { el, prio, bx1, by1, bw, bh } = it;
      let chosen = null;
      const slots = prio === 3 ? SLOTS.slice(0, 3) : SLOTS;
      for (const [ox, oy] of slots) {
        const x1 = bx1 + ox, y1 = by1 + oy, x2 = x1 + bw, y2 = y1 + bh;
        if (x1 < 6 || x2 > pw - 6 || y1 < 6 || y2 > ph - 6) continue;
        const box = { x1, y1, x2, y2 };
        if (!placed.some(p => overlaps(box, p, 4))) {
          chosen = { ox, oy, box };
          break;
        }
      }

      if (chosen) {
        el._pinDx = chosen.ox;
        el._pinDy = chosen.oy;
        el.style.translate = (chosen.ox || chosen.oy) ? `${chosen.ox}px ${chosen.oy}px` : '';
        if (el.dataset.pinHide === '1') { el.style.opacity = ''; el.dataset.pinHide = ''; }
        placed.push(chosen.box);
      } else if (prio === 3) {
        // Passive marker blocked by higher-priority pins/HUD: hide cleanly rather than overlapping
        el._pinDx = 0; el._pinDy = 0;
        el.style.translate = '';
        el.style.opacity = '0';
        el.dataset.pinHide = '1';
      } else if (prio === 0) {
        // Hero pin always stays visible at its base spot
        el._pinDx = 0; el._pinDy = 0;
        el.style.translate = '';
        placed.push({ x1: bx1, y1: by1, x2: bx1 + bw, y2: by1 + bh });
      } else {
        // Fallback: pick slot with minimum overlap area
        let best = { ox: 0, oy: 0, area: Infinity, box: { x1: bx1, y1: by1, x2: bx1 + bw, y2: by1 + bh } };
        for (const [ox, oy] of SLOTS.slice(0, 9)) {
          const x1 = Math.max(6, Math.min(pw - bw - 6, bx1 + ox));
          const y1 = Math.max(6, Math.min(ph - bh - 6, by1 + oy));
          const box = { x1, y1, x2: x1 + bw, y2: y1 + bh };
          let area = 0;
          for (const p of placed) {
            const ix = Math.min(box.x2, p.x2) - Math.max(box.x1, p.x1);
            const iy = Math.min(box.y2, p.y2) - Math.max(box.y1, p.y1);
            if (ix > 0 && iy > 0) area += ix * iy;
          }
          if (area < best.area) best = { ox: Math.round(x1 - bx1), oy: Math.round(y1 - by1), area, box };
        }
        el._pinDx = best.ox;
        el._pinDy = best.oy;
        el.style.translate = (best.ox || best.oy) ? `${best.ox}px ${best.oy}px` : '';
        placed.push(best.box);
      }
    }
  }

  setInterval(() => resolve(false), 140);
  return { hudRects, resolve };
})();
