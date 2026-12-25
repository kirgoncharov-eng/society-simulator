/* ---------- Package 1: Fortifications (Б6) — tower, rampart, hillfort, castle ---------- */
// Pure view layer reading g.builds, g.site, g.fortifications and SIM.fortView(S, g).
// All 3D geometry uses Package 0 shared instanced pools (0 new draw calls).

function fortEventMatch(e) {
  if (!e || !e.text) return null;
  if (e.type === 'revolt' && /штурмуют и жгут замок|горит замок/i.test(e.text)) {
    return { name: 'flame', label: 'Штурм замка', tone: 'danger' };
  }
  if (e.type === 'tech') {
    if (/замок на насыпи|достраивает замок/i.test(e.text)) return { name: 'castle', label: 'Деревянный замок', tone: 'accent' };
    if (/городище/i.test(e.text)) return { name: 'hillfort', label: 'Городище', tone: 'accent' };
    if (/вал и копает ров|вал и ров/i.test(e.text)) return { name: 'rampart', label: 'Вал и ров', tone: 'accent' };
    if (/дозорную вышку/i.test(e.text)) return { name: 'tower', label: 'Дозорная вышка', tone: 'accent' };
  }
  return null;
}

if (typeof EVENT_ICON_RULES !== 'undefined') EVENT_ICON_RULES.push(fortEventMatch);

// Smooth map navigation for any [data-goto="x,y"] button across cards and village history
function gotoMapPoint(x, y, zoom2d = 2.6, dist3d = 260) {
  if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
  follow = false; followVillage = directed = null;
  vt = { x, y, z: zoom2d };
  if (!V3.on) $('camZoom').value = Math.round(100 * Math.log(zoom2d) / Math.log(5));
  if (typeof fly3D === 'function' && V3.on) fly3D(x, y, false, dist3d);
  plate.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
}

document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('[data-goto]');
  if (!b) return;
  const parts = String(b.dataset.goto || '').split(',').map(Number);
  if (parts.length < 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return;
  ev.preventDefault(); ev.stopPropagation();
  const vh = $('vhist'); if (vh && b.closest('#vhist')) vh.hidden = true;
  gotoMapPoint(parts[0], parts[1], +(b.dataset.zoom || 2.6), +(b.dataset.dist || 260));
});

/* ---------- Geometry helpers for rampart along outer face of palisade ---------- */
function rampartOuterSegments(g) {
  const walls = g && g.fortifications || [];
  const cx = g && g.home ? g.home.x : 500, cy = g && g.home ? g.home.y : 500;
  const out = [];
  for (const w of walls) {
    const gates = w.gates || [];
    for (const seg of w.segments || []) {
      const dx = seg.b.x - seg.a.x, dy = seg.b.y - seg.a.y;
      const len = Math.hypot(dx, dy);
      if (len < 2) continue;
      const ux = dx / len, uy = dy / len;
      const mx = (seg.a.x + seg.b.x) * 0.5, my = (seg.a.y + seg.b.y) * 0.5;
      let nx = -uy, ny = ux;
      if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; }
      // Split segment cleanly around any gate that lies on it
      const cuts = [[0, len]];
      for (const gt of gates) {
        const t = (gt.x - seg.a.x) * ux + (gt.y - seg.a.y) * uy;
        const perp = Math.abs((gt.x - seg.a.x) * -uy + (gt.y - seg.a.y) * ux);
        const halfW = ((gt.width || 6) * 0.5) + 2.2;
        if (perp > 6 || t + halfW <= 0 || t - halfW >= len) continue;
        const next = [];
        for (const [s0, s1] of cuts) {
          if (t + halfW <= s0 || t - halfW >= s1) { next.push([s0, s1]); continue; }
          if (t - halfW > s0 + 1.5) next.push([s0, t - halfW]);
          if (t + halfW < s1 - 1.5) next.push([t + halfW, s1]);
        }
        cuts.length = 0; cuts.push(...next);
      }
      const yaw = Math.atan2(dy, dx);
      for (const [s0, s1] of cuts) {
        const l = s1 - s0;
        if (l < 1.8) continue;
        const ax = seg.a.x + ux * s0, ay = seg.a.y + uy * s0;
        const bx = seg.a.x + ux * s1, by = seg.a.y + uy * s1;
        out.push({ ax, ay, bx, by, mx: (ax + bx) * 0.5, my: (ay + by) * 0.5, len: l, ux, uy, nx, ny, yaw });
      }
    }
  }
  return out;
}

/* ---------- 1. Watchtower (tower, 5x5) ---------- */
registerBuildingKind('tower', {
  label: 'дозорная вышка', fp: { width: 5, depth: 5 }, minZoom2D: 1.25,
  build3D(B, bd, state, { P, bannerCol }) {
    if (state === 'burned') {
      B.put('charBox', 0, 0.7, 0, 5.2, 1.4, 5.2, P.burnt);
      for (const [sx, sz, h] of [[-1.9, -1.9, 5.5], [1.9, -1.9, 3.8], [-1.9, 1.9, 4.4], [1.9, 1.9, 2.7]]) {
        B.put('charCyl', sx, h * 0.5, sz, 0.95, h, 0.95, P.burnt);
      }
      return;
    }
    if (state === 'ruin') {
      B.put('wornBox', 0, 1.1, 0, 5.6, 2.2, 5.6, P.rubble, 0.25);
      B.put('wornBox', 1.4, 0.9, 0.4, 8.5, 0.9, 0.9, P.rot, 0.4, 0, 0.18);
      return;
    }
    const worn = state === 'worn', hs = worn ? 0.88 : 1;
    if (B.kit.pools.tower) {
      const tint = worn ? new B.kit.T.Color(0xa29686) : null;
      B.put('tower', 0, 0, 0, 1, hs, 1, tint, 0, worn ? 0.04 : 0, worn ? -0.06 : 0);
      if (!worn && bannerCol) {
        B.put('woodCyl', 0, 23.4, 0, 0.35, 3.6, 0.35, P.palisade);
        B.put('accentBox', 1.1, 24.4, 0, 2.2, 1.3, 0.2, bannerCol);
      }
      return;
    }
    const wCol = worn ? P.rot : P.logWall;
    const rCol = worn ? P.rot : P.tesDark;
    const h = 14.5 * hs;
    const postPool = worn ? 'wornBox' : 'woodCyl';
    for (const dx of [-1.9, 1.9]) for (const dz of [-1.9, 1.9]) {
      B.put(postPool, dx, h * 0.5, dz, 1.05, h, 1.05, wCol, 0, worn ? 0.05 : 0, worn ? -0.05 : 0);
    }
    // Cross-bracing mid-level
    B.put(worn ? 'wornBox' : 'woodBox', 0, h * 0.48, 0, 4.2, 0.7, 4.2, P.darkWood || P.longWall);
    // Watch platform + parapet rails
    B.put(worn ? 'wornBox' : 'woodBox', 0, h, 0, 6.4, 1.0, 6.4, wCol);
    B.put(worn ? 'wornBox' : 'woodBox', 0, h + 1.5, -2.9, 6.4, 1.6, 0.65, wCol);
    B.put(worn ? 'wornBox' : 'woodBox', 0, h + 1.5, 2.9, 6.4, 1.6, 0.65, wCol);
    B.put(worn ? 'wornBox' : 'woodBox', -2.9, h + 1.5, 0, 0.65, 1.6, 5.6, wCol);
    B.put(worn ? 'wornBox' : 'woodBox', 2.9, h + 1.5, 0, 0.65, 1.6, 5.6, wCol);
    // Roof shelter posts & cap
    for (const dx of [-2.3, 2.3]) for (const dz of [-2.3, 2.3]) {
      B.put('woodCyl', dx, h + 2.8, dz, 0.55, 3.8, 0.55, wCol);
    }
    if (worn) B.put('wornRoof', 0, h + 4.4, 0, 7.2, 3.2, 7.2, rCol, 0, 0.06, 0.14);
    else {
      B.put('roofCone', 0, h + 6.2, 0, 8.8, 4.2, 8.8, rCol, Math.PI / 4);
      if (bannerCol) {
        B.put('woodCyl', 0, h + 9.6, 0, 0.35, 3.8, 0.35, P.palisade);
        B.put('accentBox', 1.1, h + 10.6, 0, 2.2, 1.3, 0.2, bannerCol);
      }
    }
  },
  site3D(B, st, { P }) {
    const frac = Math.max(0.08, Math.min(1, (st.prog || 0) / Math.max(1, st.need || 25)));
    const h = 4 + frac * 11;
    B.put('earthBox', 0, 0.2, 0, 5.8, 0.4, 5.8, P.siteTimber);
    for (const dx of [-1.9, 1.9]) for (const dz of [-1.9, 1.9]) {
      B.put('woodCyl', dx, h * 0.5, dz, 0.95, h, 0.95, P.siteTimber);
    }
    if (st.phase === 'roof' || st.phase === 'finish' || frac > 0.6) {
      B.put('woodBox', 0, h, 0, 6.2, 0.9, 6.2, P.sitePatch);
    }
  },
  draw2D(c, bd, state, { px, roof }) {
    const s = 3.6;
    if (state === 'burned' || state === 'ruin') {
      drawHouseRuin2D(c, 6.5, 6.5, state, px);
      return;
    }
    c.fillStyle = state === 'worn' ? (C.dark ? '#5c5043' : '#766858') : (C.dark ? '#9c784a' : '#b28650');
    c.fillRect(-s, -s, s * 2, s * 2);
    c.strokeStyle = C.dark ? '#f0d290' : '#4a3216';
    c.lineWidth = px(1.3);
    c.strokeRect(-s, -s, s * 2, s * 2);
    // Diagonal roof cross
    c.beginPath();
    c.moveTo(-s, -s); c.lineTo(s, s);
    c.moveTo(s, -s); c.lineTo(-s, s);
    c.stroke();
    c.fillStyle = roof || (C.dark ? '#e6c268' : '#7a5220');
    c.beginPath(); c.arc(0, 0, 1.4, 0, 7); c.fill();
  },
  site2D(c, st, { px }) {
    c.strokeRect(-3.4, -3.4, 6.8, 6.8);
    c.beginPath(); c.moveTo(-3.4, -3.4); c.lineTo(3.4, 3.4); c.stroke();
  }
});

/* ---------- 2. Rampart & Ditch along outer side of palisade (rampart) ---------- */
registerBuildingKind('rampart', {
  label: 'вал и ров', fp: { width: 40, depth: 4 }, minZoom2D: 1.25, worldCoords2D: true, worldSite2D: true,
  build3D(B, bd, state, { g, P }) {
    const segs = rampartOuterSegments(g);
    if (!segs.length) return;
    const worn = state === 'worn', ruined = state === 'ruin' || state === 'burned';
    const bankH = ruined ? 1.5 : worn ? 2.6 : 4.0;
    const bankPool = state === 'burned' ? 'charBox' : 'earthBox';
    const bankCol = state === 'burned' ? P.burnt : worn ? P.rot : P.earth;
    for (const s of segs) {
      // Earthen bank immediately outside palisade
      const bx = s.mx + s.nx * 3.2, bz = s.my + s.ny * 3.2;
      B.kit.pools[bankPool].add(bx, gh(bx, bz) + bankH * 0.45, bz, s.len + 0.8, bankH, 4.4, -s.yaw, bankCol);
      // Sloped crest crown
      if (!ruined) {
        B.kit.pools[bankPool].add(bx, gh(bx, bz) + bankH * 0.92, bz, s.len, bankH * 0.35, 2.2, -s.yaw, bankCol);
      }
      // Dark ditch right outside the bank
      const dx = s.mx + s.nx * 7.2, dz = s.my + s.ny * 7.2;
      B.kit.pools.earthBox.add(dx, gh(dx, dz) + 0.15, dz, s.len + 1.0, 0.55, 3.6, -s.yaw, P.ditch);
    }
  },
  site3D(B, st, { g, P }) {
    const segs = rampartOuterSegments(g);
    if (!segs.length) { defaultSite3D(B, st, { P }); return; }
    const frac = Math.max(0.05, Math.min(1, (st.prog || 0) / Math.max(1, st.need || 140)));
    const phase = st.phase || 'dig';
    const bankGrow = phase === 'dig' ? 0 : phase === 'bank' ? Math.min(1, (frac - 0.55) / 0.4) : 1;
    for (const s of segs) {
      const dx = s.mx + s.nx * 7.2, dz = s.my + s.ny * 7.2;
      const digFrac = phase === 'dig' ? Math.min(1, frac / 0.6) : 1;
      B.kit.pools.earthBox.add(dx, gh(dx, dz) + 0.15, dz, Math.max(1, s.len * digFrac), 0.5, 3.4, -s.yaw, P.ditch);
      if (bankGrow > 0.04) {
        const bx = s.mx + s.nx * 3.2, bz = s.my + s.ny * 3.2, bh = 0.8 + 3.2 * bankGrow;
        B.kit.pools.earthBox.add(bx, gh(bx, bz) + bh * 0.45, bz, s.len, bh, 4.2, -s.yaw, P.earth);
      }
    }
  },
  draw2D(c, bd, state, { g, px }) {
    const segs = rampartOuterSegments(g);
    if (!segs.length) return;
    const ruined = state === 'ruin' || state === 'burned';
    c.lineCap = 'butt';
    // Outer ditch line
    c.strokeStyle = C.dark ? 'rgba(28,24,18,.88)' : 'rgba(62,52,38,.72)';
    c.lineWidth = px(2.4);
    c.beginPath();
    for (const s of segs) {
      c.moveTo(s.ax + s.nx * 6.8, s.ay + s.ny * 6.8);
      c.lineTo(s.bx + s.nx * 6.8, s.by + s.ny * 6.8);
    }
    c.stroke();
    // Inner earth bank line
    c.strokeStyle = ruined ? (C.dark ? '#5a5046' : '#73685c') : (C.dark ? '#a88c60' : '#9c7d4e');
    c.lineWidth = px(ruined ? 1.8 : 3.2);
    c.beginPath();
    for (const s of segs) {
      c.moveTo(s.ax + s.nx * 3.2, s.ay + s.ny * 3.2);
      c.lineTo(s.bx + s.nx * 3.2, s.by + s.ny * 3.2);
    }
    c.stroke();
  },
  site2D(c, st, { g, px }) {
    const segs = rampartOuterSegments(g);
    if (!segs.length) return;
    c.strokeStyle = C.dark ? '#c7a772' : '#856436';
    c.lineWidth = px(2.2);
    c.beginPath();
    for (const s of segs) {
      c.moveTo(s.ax + s.nx * 5.2, s.ay + s.ny * 5.2);
      c.lineTo(s.bx + s.nx * 5.2, s.by + s.ny * 5.2);
    }
    c.stroke();
  }
});

/* ---------- 3. Ring Hillfort (hillfort, 40x40, visible from overview) ---------- */
registerBuildingKind('hillfort', {
  label: 'городище', fp: { width: 40, depth: 40 }, minZoom2D: 0, seatEach: true,
  build3D(B, bd, state, { P, roofC }) {
    const rad = 18.5, segs = 20, step = (Math.PI * 2) / segs;
    const worn = state === 'worn', burned = state === 'burned', ruined = state === 'ruin' || burned;
    const bankH = ruined ? 2.2 : worn ? 3.8 : 5.4;
    const bankPool = burned ? 'charBox' : 'earthBox';
    const bankCol = burned ? P.burnt : worn ? P.rot : P.earth;
    const postPool = burned ? 'charCyl' : 'woodCyl';
    const postCol = burned ? P.burnt : worn ? P.rot : P.palisade;

    for (let i = 0; i < segs; i++) {
      // Leave two clear entrance gates on opposite sides (i=0 and i=10)
      if (i === 0 || i === 10) {
        const ga = i * step, gx = Math.cos(ga) * rad, gz = Math.sin(ga) * rad;
        const tx = -Math.sin(ga), tz = Math.cos(ga);
        if (!ruined) {
          for (const side of [-2.4, 2.4]) {
            B.put('woodCyl', gx + tx * side, 4.4, gz + tz * side, 1.9, 8.8, 1.9, postCol, 0, 0, 0, true);
          }
          B.put('woodBox', gx, 8.6, gz, 5.8, 1.3, 1.7, postCol, -ga + Math.PI / 2, 0, 0, true);
        } else {
          B.put(postPool, gx + tx * 2.4, 2.0, gz + tz * 2.4, 1.6, 4.0, 1.6, postCol, 0, 0, 0, true);
        }
        continue;
      }
      const a0 = (i - 0.5) * step, a1 = (i + 0.5) * step, am = i * step;
      const chord = 2 * rad * Math.sin(step * 0.5) + 1.4;
      const yaw = am + Math.PI / 2;
      // Earthen ring rampart
      B.put(bankPool, Math.cos(am) * rad, bankH * 0.45, Math.sin(am) * rad, chord, bankH, 5.4, bankCol, yaw, 0, 0, true);
      // Outer ditch segment
      B.put('earthBox', Math.cos(am) * (rad + 4.0), 0.2, Math.sin(am) * (rad + 4.0), chord + 1.4, 0.55, 3.6, P.ditch, yaw, 0, 0, true);
      // Timber palisade posts along crest
      const posts = ruined ? 2 : 4;
      for (let p = 0; p < posts; p++) {
        const pa = a0 + ((p + 0.5) / posts) * (a1 - a0);
        const px = Math.cos(pa) * rad, pz = Math.sin(pa) * rad;
        const ph = ruined ? (1.8 + (p % 2) * 1.4) : worn ? 3.4 : 4.6;
        B.put(postPool, px, bankH + ph * 0.42, pz, 1.35, ph, 1.35, postCol, 0, 0, 0, true);
        if (!ruined) B.put('woodCone', px, bankH + ph * 0.92 + 0.4, pz, 1.35, 0.95, 1.35, postCol, 0, 0, 0, true);
      }
    }
    // Interior refuge sheds (2 notched-log timber shelters inside the ring on house.glb)
    if (!ruined) {
      const rCol = worn ? P.rot : P.thatch;
      for (const [sx, sz, rot] of [[-5.5, -5.2, 0.25], [5.2, 5.5, -0.3]]) {
        putLogBuilding3D(B, sx, 0, sz, 7.2, 3.4, 4.4, worn ? P.rot : P.barnWall, rCol, 'thatch', rot, worn, true, P);
      }
    } else if (burned) {
      B.put('charBox', -5.2, 0.8, -4.8, 6.2, 1.5, 3.8, P.burnt, 0.2, 0, 0, true);
    }
  },
  site3D(B, st, { P }) {
    const rad = 18.5, segs = 20, step = (Math.PI * 2) / segs;
    const frac = Math.max(0.05, Math.min(1, (st.prog || 0) / Math.max(1, st.need || 220)));
    const phase = st.phase || 'dig';
    const digN = phase === 'dig' ? Math.max(3, Math.round(segs * Math.min(1, frac / 0.45))) : segs;
    const bankGrow = phase === 'dig' ? 0 : phase === 'bank' ? Math.min(1, (frac - 0.42) / 0.38) : 1;
    const postN = phase === 'posts' ? Math.round(segs * Math.min(1, (frac - 0.78) / 0.22)) : 0;
    for (let i = 0; i < segs; i++) {
      if (i === 0 || i === 10) continue;
      const am = i * step, yaw = am + Math.PI / 2, chord = 2 * rad * Math.sin(step * 0.5) + 1.2;
      if (i < digN) B.put('earthBox', Math.cos(am) * (rad + 4.0), 0.2, Math.sin(am) * (rad + 4.0), chord + 1.2, 0.5, 3.4, P.ditch, yaw, 0, 0, true);
      if (bankGrow > 0.04) {
        const bh = 1.0 + 4.2 * bankGrow;
        B.put('earthBox', Math.cos(am) * rad, bh * 0.45, Math.sin(am) * rad, chord, bh, 5.2, P.earth, yaw, 0, 0, true);
      }
      if (i < postN) {
        const px = Math.cos(am) * rad, pz = Math.sin(am) * rad;
        B.put('woodCyl', px, 5.2 + 2.1, pz, 1.3, 4.2, 1.3, P.siteTimber, 0, 0, 0, true);
      }
    }
  },
  draw2D(c, bd, state, { px, roof }) {
    const rad = 18.5, burned = state === 'burned', ruined = state === 'ruin' || burned;
    // Outer ditch ring (2 gaps at 0 and PI)
    const drawArcRing = (r, stroke, lw, dash = []) => {
      c.strokeStyle = stroke; c.lineWidth = lw; c.setLineDash(dash);
      for (const [a0, a1] of [[0.2, Math.PI - 0.2], [Math.PI + 0.2, Math.PI * 2 - 0.2]]) {
        c.beginPath(); c.arc(0, 0, r, a0, a1); c.stroke();
      }
      c.setLineDash([]);
    };
    drawArcRing(rad + 3.2, C.dark ? 'rgba(22,19,15,.85)' : 'rgba(56,48,36,.68)', Math.max(2.0, px(2.2)));
    drawArcRing(rad, burned ? (C.dark ? '#382f2c' : '#4a3d38') : (C.dark ? '#b29362' : '#9c7c4a'), Math.max(3.4, px(3.8)));
    if (!ruined) {
      drawArcRing(rad, C.dark ? '#e6cca0' : '#5e401d', Math.max(1.2, px(1.4)), [px(2.4), px(2.0)]);
      // Subtle interior shelters
      c.fillStyle = roof || (C.dark ? '#8d6e46' : '#a88454');
      c.fillRect(-8, -7, 6, 4); c.fillRect(3, 4, 6, 4);
    }
  },
  site2D(c, st, { px }) {
    c.beginPath(); c.arc(0, 0, 18.5, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(0, 0, 21.8, 0, Math.PI * 2); c.stroke();
  }
});

/* ---------- 4. Wooden Motte-and-Bailey Castle (castle, 24x24, landmark from overview) ---------- */
registerBuildingKind('castle', {
  label: 'деревянный замок на насыпи', fp: { width: 24, depth: 24 }, minZoom2D: 0,
  build3D(B, bd, state, { g, P, roofC }) {
    const burned = state === 'burned', ruined = state === 'ruin' || burned, worn = state === 'worn';
    const mx = -5.5, mz = 0; // motte center
    const bx = 7.0, bz = 0, bw = 13.5, bd0 = 15.5; // bailey courtyard center & size
    const lordCol = g ? hsl3(g.hue, C.dark ? 4 : -4) : P.gold;

    // 1. Motte mound (tall steep circular cone)
    const motteH = burned ? 9.4 : worn ? 10.6 : 11.8;
    const motteCol = burned ? P.burnt : P.earth;
    B.put('earthCone', mx, motteH * 0.5, mz, 18.5, motteH, 18.5, motteCol);

    // Ditch ring around motte base
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      if (Math.cos(a) > 0.65) continue; // open toward bailey ramp
      B.put('earthBox', mx + Math.cos(a) * 10.6, 0.2, mz + Math.sin(a) * 10.6, 5.6, 0.55, 2.8, P.ditch, a + Math.PI / 2, 0, 0, true);
    }

    if (burned) {
      // Stormed & burned castle: scorched motte with NO tower, jagged charred posts & blackened ash
      B.put('charBox', mx, motteH + 0.55, mz, 7.4, 1.3, 7.4, P.burnt);
      for (const [dx, dz, h] of [[-2.9, -2.9, 5.0], [2.9, -2.9, 3.2], [-2.9, 2.9, 3.9], [2.9, 2.9, 2.4], [0.4, -1.2, 2.2]]) {
        B.put('charCyl', mx + dx, motteH + h * 0.45, mz + dz, 1.1, h, 1.1, P.burnt);
      }
      // Charred palisade stubs around motte rim
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        if (i % 3 === 0) continue;
        const ph = 1.6 + (i % 3) * 0.9;
        B.put('charCyl', mx + Math.cos(a) * 5.6, motteH + ph * 0.4, mz + Math.sin(a) * 5.6, 1.0, ph, 1.0, P.burnt);
      }
      // Charred bailey enclosure & burned barracks shell
      B.put('charBox', bx, 0.9, bz, 6.4, 1.8, 8.2, P.burnt);
      for (let i = -2; i <= 2; i++) {
        B.put('charCyl', bx + bw * 0.5, 1.6 + (Math.abs(i) % 2), bz + i * 3.1, 1.1, 3.2, 1.1, P.burnt, 0, 0, 0, true);
        B.put('charCyl', bx + i * 2.8, 1.4, bz - bd0 * 0.5, 1.1, 2.8, 1.1, P.burnt, 0, 0, 0, true);
        B.put('charCyl', bx + i * 2.8, 1.7, bz + bd0 * 0.5, 1.1, 3.4, 1.1, P.burnt, 0, 0, 0, true);
      }
      return;
    }

    // 2. Motte rim palisade crown
    const postPool = worn ? 'wornBox' : 'woodCyl';
    const postCol = worn ? P.rot : P.palisade;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      if (Math.abs(a) < 0.35) continue; // gap for bridge ramp
      const rx = mx + Math.cos(a) * 5.8, rz = mz + Math.sin(a) * 5.8;
      B.put(postPool, rx, motteH + 1.9, rz, 1.15, 3.8, 1.15, postCol);
      if (!worn) B.put('woodCone', rx, motteH + 4.2, rz, 1.1, 0.85, 1.1, postCol);
    }

    // 3. Keep / Donjon tower atop the motte (sculpted castle.glb keep + lord's pennant)
    const kh = ruined ? 2.6 : worn ? 8.6 : 10.8;
    const kCol = ruined ? P.rubble : worn ? P.rot : P.stone;
    const rCol = worn ? P.rot : P.tesDark;
    if (!ruined && B.kit.pools.castle) {
      const sy = worn ? 0.88 : 1.0;
      const tint = worn ? new B.kit.T.Color(0xa69b8a) : null;
      B.put('castle', mx, motteH - 0.4, mz, 1, sy, 1, tint, 0, 0, worn ? 0.05 : 0);
      if (!worn) {
        B.put('woodCyl', mx, motteH + 20.4, mz, 0.52, 5.2, 0.52, P.palisade);
        B.put('accentCone', mx + 1.4, motteH + 21.8, mz, 3.6, 5.8, 1.2, lordCol, 0, 0, -Math.PI / 2);
      }
    } else {
      B.put(worn || ruined ? 'wornBox' : 'stoneBox', mx, motteH + kh * 0.48, mz, 7.6, kh, 7.6, kCol);
      if (!ruined) {
        B.put(worn ? 'wornBox' : 'woodBox', mx, motteH + kh + 0.9, mz, 9.0, 2.3, 9.0, worn ? P.rot : P.hallWall);
        B.put(worn ? 'wornRoof' : 'shingleX', mx, motteH + kh + 2.0, mz, 9.4, 5.2, 9.4, rCol, 0, worn ? 0.05 : 0, worn ? 0.12 : 0);
        if (!worn) {
          B.put('woodCyl', mx, motteH + kh + 9.2, mz, 0.55, 5.5, 0.55, P.palisade);
          B.put('accentCone', mx + 1.4, motteH + kh + 10.8, mz, 3.6, 5.8, 1.2, lordCol, 0, 0, -Math.PI / 2);
        }
      }
    }

    // 4. Sloped wooden ramp bridge from bailey up to motte crest
    B.put(worn ? 'wornBox' : 'woodBox', 0.8, motteH * 0.54, 0, 7.8, 0.9, 2.8, worn ? P.rot : P.logWall, 0, 0, 0.68);

    // 5. Bailey courtyard: earth berm + ditch + palisade wall + gatehouse + inner hall
    const addBaileyEdge = (x0, z0, x1, z1, hasGate) => {
      const len = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(z1 - z0, x1 - x0);
      const cx0 = (x0 + x1) * 0.5, cz0 = (z0 + z1) * 0.5;
      const nx = -(z1 - z0) / len, nz = (x1 - x0) / len;
      const outSgn = (cx0 - bx) * nx + (cz0 - bz) * nz < 0 ? -1 : 1;
      B.put('earthBox', cx0 + nx * outSgn * 2.2, 0.2, cz0 + nz * outSgn * 2.2, len + 2.4, 0.5, 2.6, P.ditch, yaw, 0, 0, true);
      const cnt = Math.max(3, Math.round(len / 2.2));
      for (let i = 0; i < cnt; i++) {
        const t = (i + 0.5) / cnt;
        if (hasGate && Math.abs(t - 0.5) < 0.2) continue;
        const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
        B.put(postPool, px, 2.7, pz, 1.25, 5.4, 1.25, postCol, 0, 0, 0, true);
        if (!worn) B.put('woodCone', px, 5.8, pz, 1.25, 0.85, 1.25, postCol, 0, 0, 0, true);
      }
      if (hasGate) {
        for (const sgn of [-2.2, 2.2]) {
          const px = cx0 + ((x1 - x0) / len) * sgn, pz = cz0 + ((z1 - z0) / len) * sgn;
          B.put('woodCyl', px, 3.8, pz, 1.7, 7.6, 1.7, postCol, 0, 0, 0, true);
        }
        B.put('woodBox', cx0, 7.6, cz0, 5.6, 1.4, 1.6, postCol, yaw, 0, 0, true);
      }
    };
    const xL = bx - bw * 0.45, xR = bx + bw * 0.5, zT = bz - bd0 * 0.5, zB = bz + bd0 * 0.5;
    addBaileyEdge(xL, zT, xR, zT, false);
    addBaileyEdge(xR, zT, xR, zB, true);
    addBaileyEdge(xR, zB, xL, zB, false);

    // Timber hall / barracks inside the bailey (notched-log house.glb, 0 new draw calls)
    if (!ruined) {
      putLogBuilding3D(B, bx + 0.5, 0, bz, 8.6, 4.3, 6.2, worn ? P.rot : P.longWall, rCol, 'shingle', Math.PI / 2, worn, true, P);
    }
  },
  site3D(B, st, { P }) {
    const frac = Math.max(0.05, Math.min(1, (st.prog || 0) / Math.max(1, st.need || 420)));
    const phase = st.phase || 'motte';
    const mx = -5.5, mz = 0, bx = 7.0, bz = 0, bw = 13.5, bd0 = 15.5;
    const motteFrac = phase === 'motte' ? Math.min(1, frac / 0.5) : 1;
    const mh = 1.6 + 10.2 * motteFrac;
    B.put('earthCone', mx, mh * 0.5, mz, 13.0 + 5.5 * motteFrac, mh, 13.0 + 5.5 * motteFrac, P.earth);
    // Earth piles & timber basket props around motte base
    B.put('earthCone', mx + 9.5, 1.0, mz + 5.5, 4.5, 2.0, 4.5, P.earth);
    B.put('earthCone', mx + 8.5, 0.8, mz - 6.0, 3.8, 1.6, 3.8, P.earth);
    if (phase === 'bailey' || phase === 'tower') {
      const bFrac = phase === 'bailey' ? Math.min(1, (frac - 0.5) / 0.3) : 1;
      const xL = bx - bw * 0.45, xR = bx + bw * 0.5, zT = bz - bd0 * 0.5, zB = bz + bd0 * 0.5;
      const nPosts = Math.max(2, Math.round(7 * bFrac));
      for (let i = 0; i < nPosts; i++) {
        const t = (i + 0.5) / 7;
        B.put('woodCyl', xL + (xR - xL) * t, 2.5, zT, 1.2, 5.0, 1.2, P.siteTimber, 0, 0, 0, true);
        B.put('woodCyl', xL + (xR - xL) * t, 2.5, zB, 1.2, 5.0, 1.2, P.siteTimber, 0, 0, 0, true);
        B.put('woodCyl', xR, 2.5, zT + (zB - zT) * t, 1.2, 5.0, 1.2, P.siteTimber, 0, 0, 0, true);
      }
      B.put('woodBox', 0.8, mh * 0.52, 0, 7.6, 0.8, 2.6, P.siteTimber, 0, 0, 0.65);
    }
    if (phase === 'tower') {
      const tFrac = Math.min(1, (frac - 0.8) / 0.2);
      const th = 2.5 + 8.0 * tFrac;
      for (const dx of [-3.3, 3.3]) for (const dz of [-3.3, 3.3]) {
        B.put('woodBox', mx + dx, mh + th * 0.5, mz + dz, 0.9, th, 0.9, P.siteTimber);
      }
      if (tFrac > 0.45) B.put('woodBox', mx, mh + th, mz, 8.2, 1.0, 8.2, P.sitePatch);
    }
  },
  draw2D(c, bd, state, { g, px, roof }) {
    const burned = state === 'burned', worn = state === 'worn';
    const mx = -5.5, my = 0, bx = 6.5, by = 0;
    // Bailey courtyard (square/rect with outer ditch & palisade)
    c.fillStyle = burned ? (C.dark ? 'rgba(34,28,26,.72)' : 'rgba(54,46,42,.56)') : (C.dark ? 'rgba(128,106,74,.42)' : 'rgba(176,146,98,.42)');
    c.fillRect(bx - 6.5, by - 7.5, 13, 15);
    c.strokeStyle = C.dark ? 'rgba(20,18,14,.85)' : 'rgba(55,46,34,.75)';
    c.lineWidth = Math.max(2.2, px(2.4));
    c.strokeRect(bx - 7.8, by - 8.8, 15.6, 17.6);
    c.strokeStyle = burned ? (C.dark ? '#4d413b' : '#5e4f48') : (C.dark ? '#d2b076' : '#6e4c24');
    c.lineWidth = Math.max(1.4, px(1.5));
    c.strokeRect(bx - 6.5, by - 7.5, 13, 15);
    if (!burned) {
      // Ramp connecting bailey to motte
      c.fillStyle = C.dark ? '#c7a46c' : '#8f6938';
      c.fillRect(-1.5, -1.6, 5.2, 3.2);
    }
    // Motte circle (mound with concentric hill slope)
    c.beginPath(); c.arc(mx, my, 9.6, 0, Math.PI * 2);
    c.fillStyle = burned ? (C.dark ? '#2d2624' : '#433834') : (C.dark ? '#8d754e' : '#b29262');
    c.fill();
    c.strokeStyle = C.dark ? 'rgba(18,15,12,.9)' : 'rgba(52,42,30,.82)';
    c.lineWidth = Math.max(2.0, px(2.2));
    c.stroke();
    c.beginPath(); c.arc(mx, my, 6.2, 0, Math.PI * 2);
    c.fillStyle = burned ? (C.dark ? '#211b19' : '#352b28') : (C.dark ? '#a58a5c' : '#c9aa76');
    c.fill();
    if (burned) {
      // Charred ash X — no tower
      c.strokeStyle = C.dark ? '#8c7264' : '#261e1b';
      c.lineWidth = Math.max(1.4, px(1.6));
      c.beginPath();
      c.moveTo(mx - 4, my - 4); c.lineTo(mx + 4, my + 4);
      c.moveTo(mx + 4, my - 4); c.lineTo(mx - 4, my + 4);
      c.stroke();
    } else {
      // Keep tower atop the motte + gold/lord crown rim
      c.fillStyle = worn ? (C.dark ? '#5f5244' : '#786856') : (roof || (C.dark ? '#c28f48' : '#9c6828'));
      c.fillRect(mx - 4.2, my - 4.2, 8.4, 8.4);
      c.strokeStyle = worn ? '#968268' : (C.dark ? '#f5d682' : '#5e3c12');
      c.lineWidth = Math.max(1.5, px(1.8));
      c.strokeRect(mx - 4.2, my - 4.2, 8.4, 8.4);
      if (g && !worn) {
        c.fillStyle = hueC(g.hue, 1, C.dark ? 12 : -6);
        c.beginPath(); c.arc(mx, my, 2.0, 0, 7); c.fill();
      }
    }
  },
  site2D(c, st, { px }) {
    const frac = Math.max(0.1, Math.min(1, (st.prog || 0) / Math.max(1, st.need || 420)));
    c.beginPath(); c.arc(-5.5, 0, 5.5 + 4.0 * frac, 0, Math.PI * 2);
    c.fillStyle = C.dark ? 'rgba(170,140,90,.28)' : 'rgba(160,124,68,.28)';
    c.fill(); c.stroke();
    if (st.phase === 'bailey' || st.phase === 'tower') c.strokeRect(0, -7.5, 13, 15);
    if (st.phase === 'tower') c.strokeRect(-9.2, -3.7, 7.4, 7.4);
  }
});

/* ---------- Corvée labourers carrying earth baskets around a castle under construction ---------- */
function drawCastleCorvee2D(c, W0, px, now) {
  const t = reduce ? 0 : now / 2200;
  for (const g of W0.groups || []) {
    const st = g.site;
    if (!st || st.kind !== 'castle' || !st.corvee || !st.corvee.length) continue;
    const ang = st.angle || 0, ca = Math.cos(ang), sa = Math.sin(ang);
    const nWorkers = Math.min(8, st.corvee.length * 3);
    for (let i = 0; i < nWorkers; i++) {
      const vg = W0._g && W0._g.get(st.corvee[i % st.corvee.length]);
      const p = (t + i / nWorkers) % 1;
      const walk = p < 0.5 ? p * 2 : (1 - p) * 2; // climb up motte with earth, return empty
      const lx = 4.5 - walk * 9.0, lz = (i % 2 ? 1 : -1) * (1.8 + (i % 3) * 1.4) * (1 - walk * 0.55);
      const wx = st.x + lx * ca - lz * sa, wy = st.y + lx * sa + lz * ca;
      c.fillStyle = vg ? hueC(vg.hue, 0.95) : (C.dark ? '#c7b89c' : '#6c5a44');
      c.beginPath(); c.arc(wx, wy, px(2.3), 0, 7); c.fill();
      if (p < 0.5) {
        // Carrying earth basket on shoulder
        c.fillStyle = C.dark ? '#b6925e' : '#7a5a32';
        c.fillRect(wx - px(1.8), wy - px(4.6), px(3.6), px(2.4));
      }
    }
  }
}

function appendCastleCorvee3D(W0, now, startBodyIdx, startCargoIdx) {
  let bi = startBodyIdx, ci = startCargoIdx;
  const t = reduce ? 0 : now / 2400;
  for (const g of W0.groups || []) {
    const st = g.site;
    if (!st || st.kind !== 'castle' || !st.corvee || !st.corvee.length) continue;
    const ang = st.angle || 0, ca = Math.cos(ang), sa = Math.sin(ang);
    const frac = Math.max(0.1, Math.min(1, (st.prog || 0) / Math.max(1, st.need || 420)));
    const mh = st.phase === 'motte' ? 1.6 + 10.2 * Math.min(1, frac / 0.5) : 11.8;
    const nWorkers = Math.min(8, st.corvee.length * 3);
    for (let i = 0; i < nWorkers && bi < V3.bodies.instanceMatrix.count; i++) {
      const vg = W0._g && W0._g.get(st.corvee[i % st.corvee.length]);
      const p = (t + i / nWorkers) % 1;
      const climb = p < 0.5 ? p * 2 : (1 - p) * 2;
      const lx = 4.5 - climb * 8.6, lz = (i % 2 ? 1 : -1) * (1.8 + (i % 3) * 1.4) * (1 - climb * 0.55);
      const wx = st.x + lx * ca - lz * sa, wz = st.y + lx * sa + lz * ca;
      const wy = gh(wx, wz) + climb * mh * 0.85;
      const col = vg ? hsl3(vg.hue, 0) : new THREE.Color(0x9a8870);
      const glbVil = typeof GLB3D !== 'undefined' && !!GLB3D.villager?.body;
      const sc = 0.64;
      if (PEOPLE3.data && (V3.lod ?? 2) >= 2 && PEOPLE3.n < PEOPLE3.rows) {
        const who = { id: 9001 + i * 7 + st.corvee[i % st.corvee.length] * 13, age: 24 + i * 3 % 20, sex: 'm', job: 'build' };
        drawVillager3D(who, vg, { yaw: -ang + (p < 0.5 ? -Math.PI / 2 : Math.PI / 2), phase: t * 40 + i }, { x: wx, y: wy, z: wz, s: sc * 0.8, cargo: p < 0.5 ? 'stone' : null, walk: 0.8, season: SIM.seasonOf(W0.tick, W0.climate), now: performance.now() }, 1); continue;
      }
      setInst3(V3.bodies, bi, wx, wy + (glbVil ? 0 : 2.7 * sc), wz, sc, sc, sc, -ang);
      setInst3(V3.heads, bi, wx, wy + (glbVil ? 6.15 : 6.4) * sc, wz, sc, sc, sc, -ang);
      V3.bodies.setColorAt(bi, col);
      V3.heads.setColorAt(bi, new THREE.Color(0xe6b890));
      bi++;
      if (p < 0.5 && ci < V3.cargoS.instanceMatrix.count) {
        setInst(V3.cargoS, ci++, wx + Math.sin(-ang) * 1.1, wy + 3.5, wz + Math.cos(-ang) * 1.1, 0.72, -ang);
      }
    }
  }
  return [bi, ci];
}

/* ---------- Village Cards: «Укрепления» from SIM.fortView(S, g) ---------- */
const FORT_PHASE_RU = {
  motte: 'насыпают курган',
  bailey: 'ставят двор и частокол',
  tower: 'ставят башню',
  dig: 'копают ров',
  bank: 'насыпают вал',
  posts: 'ставят колья',
  finish: 'заканчивают работу'
};

function findRefugeOwner(S, refuge) {
  if (!refuge) return null;
  for (const o of S.groups || []) {
    if ((o.builds || []).some(b => b.kind === 'hillfort' && b.state !== 'ruin' && Math.abs(b.x - refuge.x) < 1 && Math.abs(b.y - refuge.y) < 1)) {
      return o;
    }
  }
  return null;
}

function fortCardData(g) {
  if (!g || typeof SIM.fortView !== 'function') return null;
  const fv = SIM.fortView(S, g);
  if (!fv) return null;
  const standing = [];
  const burnedCastle = (g.builds || []).find(b => b.kind === 'castle' && b.state === 'ruin');
  if (fv.castle) standing.push({ kind: 'castle', text: 'деревянный замок на насыпи', corvee: fv.castle.corvee || [] });
  else if (burnedCastle) standing.push({ kind: 'castleRuin', text: 'пепелище сожжённого замка', x: burnedCastle.x, y: burnedCastle.y });
  if (fv.hillfort) standing.push({ kind: 'hillfort', text: 'городище' });
  if (fv.rampart) standing.push({ kind: 'rampart', text: 'вал и ров за частоколом' });
  if (fv.tower) standing.push({ kind: 'tower', text: 'дозорная вышка' });
  const hasPalisade = (g.fortifications || []).length > 0;
  if (hasPalisade) standing.push({ kind: 'palisade', text: `частокол (${g.fortifications.length} ${g.fortifications.length === 1 ? 'участок' : g.fortifications.length < 5 ? 'участка' : 'участков'})` });

  let siteTxt = '';
  if (fv.building && g.site) {
    const label = BUILD_LABEL[fv.building] || fv.building;
    const ph = FORT_PHASE_RU[g.site.phase] || BUILD_PHASE_LABEL[g.site.phase] || 'в работе';
    const pctDone = Math.floor(100 * (g.site.prog || 0) / Math.max(1, g.site.need || 1));
    const corv = (g.site.corvee || []).map(id => (S._g.get(id) || {}).name).filter(Boolean);
    siteTxt = `Строится: ${label} (${ph}, ${pctDone}%)${corv.length ? ` — на барщине данники: ${corv.map(n => `«${n}»`).join(', ')}` : ''}.`;
  }

  let refugeInfo = null;
  if (fv.refuge) {
    const owner = findRefugeOwner(S, fv.refuge);
    const own = owner && owner.id === g.id;
    refugeInfo = { x: fv.refuge.x, y: fv.refuge.y, own, ownerName: owner ? owner.name : null };
  }
  return { fv, standing, siteTxt, refugeInfo };
}

function vhForts(gid) {
  const g = S._g.get(gid);
  const d = fortCardData(g);
  if (!d) return '';
  if (!d.standing.length && !d.siteTxt && !d.refugeInfo) return '';
  const parts = [];
  if (d.standing.length) {
    parts.push(`<p><b>Стоят:</b> ${d.standing.map(s => {
      let t = esc(s.text);
      if (s.kind === 'castle' && s.corvee.length) t += ` <small>(строили на барщине: ${s.corvee.map(n => `«${esc(n)}»`).join(', ')})</small>`;
      else if (s.kind === 'castleRuin') t += ` <button type="button" class="evlink" data-goto="${s.x.toFixed(1)},${s.y.toFixed(1)}">на карте</button>`;
      return t;
    }).join('; ')}.</p>`);
  }
  if (d.siteTxt) parts.push(`<p>${esc(d.siteTxt)}</p>`);
  if (d.refugeInfo) {
    const r = d.refugeInfo;
    const who = r.own ? 'своё городище' : r.ownerName ? `городище деревни «${esc(r.ownerName)}»` : 'соседнее городище';
    parts.push(`<p><b>Убежище в набег:</b> деревню прикрывает ${who}. <button type="button" class="evlink" data-goto="${r.x.toFixed(1)},${r.y.toFixed(1)}">на карте</button></p>`);
  }
  return `<h4>${uiIcon('castle', 'card-ico')}Укрепления</h4><div class="vh-forts">${parts.join('')}</div>`;
}

function portraitFortsLine(g) {
  const d = fortCardData(g);
  if (!d) return '';
  const bits = [];
  if (d.standing.length) {
    bits.push(d.standing.map(s => s.kind === 'castle' && s.corvee.length ? `${s.text} (барщина: ${s.corvee.join(', ')})` : s.text).join(', '));
  }
  if (d.siteTxt) bits.push(d.siteTxt.replace(/\.$/, ''));
  if (d.refugeInfo && !d.refugeInfo.own) {
    bits.push(`прикрывает городище ${d.refugeInfo.ownerName ? `«${d.refugeInfo.ownerName}»` : 'соседей'}`);
  }
  if (!bits.length) return '';
  const rBtn = d.refugeInfo ? ` <span class="evlink" role="button" tabindex="0" data-goto="${d.refugeInfo.x.toFixed(1)},${d.refugeInfo.y.toFixed(1)}">на карте</span>` : '';
  return `Укрепления: ${esc(bits.join('; '))}.${rBtn}`;
}
