/* ---------- world drawing ---------- */
const tc = k => TC[k][C.dark ? 1 : 0];
function paintTerrain(res, W0 = S, out = terr) {
  out.width = out.height = res;
  const t = out.getContext('2d'), q = res / 1000;
  t.setTransform(q, 0, 0, q, 0, 0);
  let sd = 7;
  const rr = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  for (let c = 0; c < 2500; c++) {
    const k = W0.ter[c], x = (c % 50) * 20, y = Math.floor(c / 50) * 20;
    t.fillStyle = tc(k === 'w' ? 'r' : k); t.fillRect(x - .5, y - .5, 21, 21);
  }
  const tree = C.dark ? ['#244332', '#2d523c'] : ['#93b583', '#a7c495'];
  for (let c = 0; c < 2500; c++) {
    const k = W0.ter[c], x = (c % 50) * 20, y = Math.floor(c / 50) * 20;
    if (k === 'f') {
      const n = Math.round(1 + 3 * Math.min(1, W0.wood[c] / 60));
      for (let i = 0; i < n; i++) { const px = x + 3 + rr() * 14, py = y + 3 + rr() * 14, r = 3 + rr() * 3.5; t.fillStyle = tree[i % 2]; t.beginPath(); t.arc(px, py, r, 0, 7); t.fill(); }
    } else if (k === 'h') {
      t.strokeStyle = C.dark ? '#3c3c31' : '#c9bfa8'; t.lineWidth = 1.2;
      t.beginPath(); const px = x + 4 + rr() * 8, py = y + 12 + rr() * 4; t.moveTo(px, py); t.quadraticCurveTo(px + 5, py - 8, px + 10, py); t.stroke();
    } else if (k === 'm') {
      const px = x + 4 + rr() * 8, py = y + 7 + rr() * 7;
      t.strokeStyle = C.dark ? '#426052' : '#768d78'; t.lineWidth = 1;
      t.beginPath(); t.moveTo(px - 3, py - 5); t.lineTo(px, py); t.lineTo(px + 2, py - 7); t.stroke();
    } else if (k === 's' && rr() < .35) {
      t.strokeStyle = C.dark ? 'rgba(120,170,200,.25)' : 'rgba(255,255,255,.55)'; t.lineWidth = 1; t.beginPath(); const px = x + rr() * 12, py = y + 6 + rr() * 8; t.moveTo(px, py); t.quadraticCurveTo(px + 3, py - 3, px + 6, py); t.quadraticCurveTo(px + 9, py + 3, px + 12, py); t.stroke();
    } else if (k === 'r' && rr() < .25) {
      t.fillStyle = C.dark ? '#24382a' : '#bcd49c'; t.fillRect(x + rr() * 16, y + rr() * 16, 3, 1.5);
    }
  }
  const rv = W0.river || [];
  t.lineCap = 'round'; t.lineJoin = 'round';
  for (const [w, col] of [[34, tc('w')], [12, C.dark ? '#26516a' : '#c3dcea']]) {
    t.strokeStyle = col; t.lineWidth = w; t.beginPath();
    let on = false; rv.forEach(p => { if (p[0] < -1000) { on = false; return; } if (on) t.lineTo(p[0], p[1]); else { t.moveTo(p[0], p[1]); on = true; } }); t.stroke();
  }
}
/* ---------- И2: map lenses, organic territory borders, bond arcs and heraldic banners ---------- */
let mapLens = 'world'; // 'world' | 'water' | 'realm' | 'trade' | 'bonds'
const BOND_STYLE = {
  enemy: { col: '#e56156', label: 'враг', w: 2.1, dash: [] },
  love: { col: '#e67ea3', label: 'любовь', w: 2.2, dash: [] },
  sworn: { col: '#59b3cf', label: 'побратим', w: 2.1, dash: [] },
  rival: { col: '#e2a34f', label: 'соперник', w: 1.7, dash: [5, 4] },
  debt: { col: '#deb366', label: 'долг', w: 1.7, dash: [3, 3] },
  friend: { col: '#7ac087', label: 'друг', w: 1.7, dash: [] },
  mentor: { col: '#a894d8', label: 'наставник', w: 1.5, dash: [4, 3] },
  pupil: { col: '#a894d8', label: 'ученик', w: 1.5, dash: [4, 3] }
};
const GOOD_RU = { food: 'зерно', wood: 'лес', stone: 'камень', tools: 'орудия', iron: 'железо', ironTools: 'железные орудия', salt: 'соль', pots: 'горшки', hay: 'сено' };
// deterministic subtle organic warp for grid boundary vertices — shared by adjacent cells so borders stay watertight
function warpGridPt(vx, vy) {
  if (vx <= 0 || vx >= 1000 || vy <= 0 || vy >= 1000) return [vx, vy];
  const a = Math.sin(vx * 0.137 + vy * 0.071) * 3.4 + Math.cos(vx * 0.053 - vy * 0.119) * 1.8;
  const b = Math.cos(vx * 0.097 + vy * 0.143) * 3.4 - Math.sin(vx * 0.067 - vy * 0.089) * 1.8;
  return [vx + a, vy + b];
}
// trace closed loops from directed grid boundary edges and smooth corners with quadratic curves through edge midpoints
function traceOrganicLoops(edges) {
  const adj = new Map();
  for (const [u, v] of edges) {
    let list = adj.get(u);
    if (!list) { list = []; adj.set(u, list); }
    list.push(v);
  }
  const used = new Set(), loops = [];
  for (const [u0, v0] of edges) {
    const k0 = u0 * 2601 + v0;
    if (used.has(k0)) continue;
    const pts = [];
    let u = u0, v = v0, guard = 0;
    while (guard++ < 3000) {
      used.add(u * 2601 + v);
      const vx = (u % 51) * 20, vy = Math.floor(u / 51) * 20;
      pts.push(warpGridPt(vx, vy));
      if (v === u0) break;
      const nexts = (adj.get(v) || []).filter(w => !used.has(v * 2601 + w));
      if (!nexts.length) break;
      let chosen = nexts[0];
      if (nexts.length > 1) {
        // prefer right turn at diagonal cell kisses to keep loops simple
        const dx1 = (v % 51) - (u % 51), dy1 = Math.floor(v / 51) - Math.floor(u / 51);
        for (const w of nexts) {
          const dx2 = (w % 51) - (v % 51), dy2 = Math.floor(w / 51) - Math.floor(v / 51);
          if (dx1 * dy2 - dy1 * dx2 > 0) { chosen = w; break; }
        }
      }
      u = v; v = chosen;
    }
    if (pts.length >= 3) loops.push(pts);
  }
  const path = new Path2D();
  for (const pts of loops) {
    const n = pts.length;
    const pLast = pts[n - 1], p0 = pts[0];
    path.moveTo((pLast[0] + p0[0]) * 0.5, (pLast[1] + p0[1]) * 0.5);
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      path.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5);
    }
    path.closePath();
  }
  return path;
}
function buildOwnEdges(own, keyFn) {
  const byKey = new Map();
  const pushEdge = (k, u, v) => {
    let arr = byKey.get(k);
    if (!arr) { arr = []; byKey.set(k, arr); }
    arr.push([u, v]);
  };
  for (let c = 0; c < own.length; c++) {
    const k = keyFn(own[c]);
    if (!k) continue;
    const i = c % 50, j = (c / 50) | 0;
    const tl = j * 51 + i, tr = tl + 1, bl = tl + 51, br = bl + 1;
    if (j === 0 || keyFn(own[c - 50]) !== k) pushEdge(k, tl, tr);
    if (i === 49 || keyFn(own[c + 1]) !== k) pushEdge(k, tr, br);
    if (j === 49 || keyFn(own[c + 50]) !== k) pushEdge(k, br, bl);
    if (i === 0 || keyFn(own[c - 1]) !== k) pushEdge(k, bl, tl);
  }
  const paths = new Map();
  for (const [k, edges] of byKey) paths.set(k, traceOrganicLoops(edges));
  return paths;
}
function paintOwn(W0, out, res, lens = 'world') {
  out.width = out.height = res;
  const t = out.getContext('2d'), q = res / 1000; t.setTransform(q, 0, 0, q, 0, 0);
  const own = W0.own; if (!own) return;
  const hue = new Map(W0.groups.map(g => [g.id, g.hue]));
  const sid = new Map(W0.groups.map(g => [g.id, g.state || null]));
  const shue = new Map((W0.states || []).map(s2 => [s2.id, s2.hue]));
  for (const g of W0.groups) if (g.state && shue.has(g.state)) hue.set(g.id, shue.get(g.state));
  const realm = lens === 'realm', quiet = lens === 'water' || lens === 'trade' || lens === 'bonds';
  const fillA = realm ? (C.dark ? .23 : .20) : quiet ? (C.dark ? .06 : .05) : (C.dark ? .11 : .10);
  const rimA = realm ? .36 : quiet ? .12 : .22;
  const edgeA = realm ? .92 : quiet ? .38 : .76;

  // 1. Organic territory polygons per village with soft watercolor fill + inner rim glow
  const vPaths = buildOwnEdges(own, o => (o && hue.has(o)) ? o : 0);
  t.lineJoin = 'round'; t.lineCap = 'round';
  for (const [o, path] of vPaths) {
    const h = hue.get(o), inSt = !!sid.get(o);
    t.save();
    t.clip(path);
    t.fillStyle = hueC(h, fillA * (inSt ? 1.25 : 1));
    t.fill(path);
    // soft inner border rim clipped strictly inside the territory
    t.strokeStyle = hueC(h, rimA, C.dark ? 4 : -10);
    t.lineWidth = realm ? 12 : 9;
    t.stroke(path);
    t.strokeStyle = hueC(h, edgeA, C.dark ? 8 : -16);
    t.lineWidth = inSt ? 1.4 : (realm ? 2.6 : 2.0);
    t.stroke(path);
    t.restore();
  }

  // 2. Unified organic borders for multi-village states (bold outer + inner rim)
  const sPaths = buildOwnEdges(own, o => (o && sid.get(o) && shue.has(sid.get(o))) ? sid.get(o) : 0);
  for (const [st, path] of sPaths) {
    const h = shue.get(st);
    t.save();
    t.clip(path);
    t.strokeStyle = hueC(h, realm ? .42 : .28, C.dark ? 8 : -12);
    t.lineWidth = realm ? 15 : 11;
    t.stroke(path);
    t.restore();
    t.strokeStyle = hueC(h, quiet ? .5 : .95, C.dark ? 10 : -18);
    t.lineWidth = realm ? 3.4 : 2.6;
    t.stroke(path);
  }

  // 3. Contested borders (two different independent owners touching) & subtle inner state borders
  const hot = new Path2D(), inner = new Path2D();
  const addSeg = (p, vx1, vy1, vx2, vy2) => {
    const [x1, y1] = warpGridPt(vx1, vy1), [x2, y2] = warpGridPt(vx2, vy2);
    p.moveTo(x1, y1); p.lineTo(x2, y2);
  };
  for (let c = 0; c < own.length; c++) {
    const o = own[c], i = c % 50, j = (c / 50) | 0, x = i * 20, y = j * 20;
    for (const [qIdx, x1, y1, x2, y2] of [
      [i < 49 ? c + 1 : -1, x + 20, y, x + 20, y + 20],
      [j < 49 ? c + 50 : -1, x, y + 20, x + 20, y + 20]
    ]) {
      if (qIdx < 0) continue;
      const p = own[qIdx];
      if (!o || !p || o === p || !hue.has(o) || !hue.has(p)) continue;
      const so = sid.get(o), sp = sid.get(p);
      if (so && so === sp) addSeg(inner, x1, y1, x2, y2);
      else addSeg(hot, x1, y1, x2, y2);
    }
  }
  t.strokeStyle = rgba(C.bg, quiet ? .25 : .48); t.lineWidth = 1.1; t.setLineDash([3, 4]); t.stroke(inner);
  if (!quiet) {
    t.strokeStyle = rgba(C.red, realm ? .92 : .72); t.lineWidth = realm ? 2.5 : 1.9; t.setLineDash([6, 4]); t.stroke(hot);
  }
  t.setLineDash([]);
}
function stateCenters(W0) {
  const own = W0.own, res = []; if (!own || !W0.states) return res;
  for (const st of W0.states) {
    const set = new Set(st.members); let sx = 0, sy = 0, n = 0;
    for (let c = 0; c < own.length; c++) if (set.has(own[c])) { sx += (c % 50) * 20 + 10; sy += Math.floor(c / 50) * 20 + 10; n++; }
    if (n) res.push({ st, x: sx / n, y: sy / n });
  }
  return res;
}
let ownCv = document.createElement('canvas'), ownKey = '';
const LANDING_LABEL = 'Первая высадка';
function firstLanding(W0) {
  const boat = W0.boats?.[0];
  return W0.tick < 360 && boat?.t === 0 && !boat.out ? boat : null;
}
function firstWreck(W0) {
  const origin = W0.homelands?.[0]?.origin;
  return !origin || origin === 'traders' || origin === 'fishers' ? firstLanding(W0) : null;
}
function wreckTimbers(boat) {
  const angle = Math.atan2(boat.y1 - boat.y0, boat.x1 - boat.x0);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return [[-23, -14, 0.3], [-11, 17, -0.55], [12, 21, 0.75]].map(([along, across, turn]) => ({
    x: boat.x1 + along * cos - across * sin,
    y: boat.y1 + along * sin + across * cos,
    angle: angle + turn
  }));
}
function boatPos(b, tick) {
  const age = tick - b.t;
  if (b.out && age > 70) return null;
  if (!b.out && age > 360 * 4) return null;
  const k = b.t === 0 && !b.out ? 1 : Math.min(1, age / 50);
  const e = k * k * (3 - 2 * k);
  return { x: b.x0 + (b.x1 - b.x0) * e, y: b.y0 + (b.y1 - b.y0) * e, a: Math.atan2(b.y1 - b.y0, b.x1 - b.x0), moving: k < 1, beached: !b.out && k >= 1, fade: b.out ? 1 - Math.max(0, (age - 50) / 20) : 1 };
}
function fishBoats(W0, now) {
  const out = []; if (!W0.isle) return out;
  for (const g of W0.groups) {
    if (!g.landing || !g.fboats) continue;
    const at = g.members.filter(id => { const m = W0._a.get(id); return m && m.job === 'fish' && Math.hypot(m.x - g.landing.x, m.y - g.landing.y) < 30; }).length;
    const nb = Math.min(g.fboats, Math.ceil(at / 2)); if (!nb) continue;
    const d = Math.hypot(g.landing.x - W0.isle.x, g.landing.y - W0.isle.y) || 1, ux = (g.landing.x - W0.isle.x) / d, uy = (g.landing.y - W0.isle.y) / d;
    for (let i = 0; i < nb; i++) { const r = 45 + i * 22 + Math.sin(now / 1700 + i + g.id) * 6, sx = -uy * (i - (nb - 1) / 2) * 26; out.push({ x: g.landing.x + ux * r + sx, y: g.landing.y + uy * r - ux * (i - (nb - 1) / 2) * 26, a: Math.atan2(uy, ux) + 1.57 + Math.sin(now / 900 + i) * 0.15 }); }
  }
  return out;
}
function drawLife(c, W0, now, px = v => v) {
  // gardens behind houses (respects Ж4 entrance/frontage so gardens never spill into the street!)
  c.fillStyle = C.dark ? 'rgba(90,140,70,.55)' : 'rgba(120,170,90,.6)';
  for (const g of W0.groups) {
    if (!g.home) continue;
    const P = g.plan;
    for (const h of g.houses) {
      if (h.ruined) continue;
      let ox = 0, oy = 7;
      if ((h.entrance || h.frontage) && typeof yardBackDir === 'function') {
        const bd = yardBackDir(h), fp = typeof houseFootprint === 'function' ? houseFootprint(h) : { depth: 10 };
        const dist = fp.depth * 0.5 + 4.5;
        ox = bd.x * dist; oy = bd.y * dist;
      } else if (P) {
        const side = Math.sign((h.x - g.home.x) * -P.uy + (h.y - g.home.y) * P.ux) || 1;
        ox = -P.uy * side * 9; oy = P.ux * side * 9;
      }
      c.fillRect(h.x + ox - 4, h.y + oy - 3, 8, 6);
    }
  }
  // Package 5: meadows, haystacks, summer pasture vs autumn forest pig foraging & clustered herds
  if (typeof drawLivestock2D === 'function') drawLivestock2D(c, W0, now, px);
  else for (const g of W0.groups) { if (!g.goats || !g.pasture) continue; const k = Math.min(g.goats, 24); for (let i = 0; i < k; i++) { const a = i * 2.4 + g.id, r = 6 + (i * 7) % 22, gx = g.pasture.x + Math.cos(a + now / 9000) * r, gy = g.pasture.y + Math.sin(a + now / 9000) * r * 0.7; c.fillStyle = C.dark ? '#e8e4da' : '#f7f5ef'; c.beginPath(); c.ellipse(gx, gy, 3.2, 2.2, a, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 0.6; c.stroke(); } }
  // Package 6: quiet river fishing bank landmarks & water ripples
  if (typeof drawRiverFishingSpots2D === 'function') drawRiverFishingSpots2D(c, W0, now, px);
  // Package 7: real sea fishing boats (with crew & catch unload) & overseas trading ships
  if (typeof drawSeaVessels2D === 'function') drawSeaVessels2D(c, W0, now, px);
  else for (const b of fishBoats(W0, now)) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.fillStyle = C.dark ? '#a07a50' : '#7a5530'; c.beginPath(); c.moveTo(-9, -3); c.lineTo(7, -3); c.lineTo(11, 0); c.lineTo(7, 3); c.lineTo(-9, 3); c.closePath(); c.fill(); c.restore(); }
}
function drawBoats(c, W0) {
  const landing = firstWreck(W0);
  if (landing) {
    c.fillStyle = C.dark ? '#b78b60' : '#805537';
    for (const plank of wreckTimbers(landing)) {
      c.save();
      c.translate(plank.x, plank.y);
      c.rotate(plank.angle);
      c.fillRect(-7, -1.5, 14, 3);
      c.restore();
    }
  }
  for (const b of W0.boats || []) {
    const p = boatPos(b, W0.tick); if (!p) continue;
    c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.globalAlpha *= p.fade;
    c.fillStyle = C.dark ? '#a07a50' : '#7a5530'; c.beginPath(); c.moveTo(-14, -5); c.lineTo(10, -5); c.lineTo(16, 0); c.lineTo(10, 5); c.lineTo(-14, 5); c.closePath(); c.fill();
    if (!p.beached) { c.fillStyle = C.dark ? '#e8e0d0' : '#fbf7ee'; c.beginPath(); c.moveTo(-2, -2); c.lineTo(-2, -20); c.lineTo(9, -3); c.closePath(); c.fill(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 0.8; c.stroke(); }
    else if (b.t === 0) {
      c.fillStyle = C.dark ? '#d5af7e' : '#d9b488';
      for (const seat of [-7, 2, 8]) c.fillRect(seat, -3, 2, 6);
    }
    c.restore();
  }
}
function drawWater(c, W0) {
  if (!W0.ter) return;
  if (W0.frozen) { c.fillStyle = C.dark ? 'rgba(200,215,230,.38)' : 'rgba(240,247,252,.82)'; for (let cc = 0; cc < 2500; cc++) if (W0.ter[cc] === 'w') c.fillRect((cc % 50) * 20 - 1, ((cc / 50) | 0) * 20 - 1, 22, 22); }
  for (const sp of W0.springs || []) { c.beginPath(); c.arc(sp.x, sp.y, sp.big ? 9 : 7, 0, 7); c.fillStyle = sp.dry ? (C.dark ? 'rgba(120,100,70,.6)' : 'rgba(170,140,100,.55)') : (C.dark ? 'rgba(90,160,210,.85)' : 'rgba(80,150,205,.85)'); c.fill(); c.lineWidth = 1.2; c.strokeStyle = C.dark ? 'rgba(200,230,255,.6)' : 'rgba(255,255,255,.9)'; c.stroke(); }
  for (const g of W0.groups) if (g.well) { c.beginPath(); c.arc(g.well.x, g.well.y, 5, 0, 7); c.fillStyle = g.well.dry ? '#a08060' : (C.dark ? '#5aa0d0' : '#4a90c8'); c.fill(); c.lineWidth = 2.2; c.strokeStyle = C.dark ? '#9a9a90' : '#7d7a70'; c.stroke(); }
  c.fillStyle = C.dark ? 'rgba(170,170,160,.7)' : 'rgba(120,115,105,.65)';
  for (const k in W0.ford || {}) { const cc = +k, x = (cc % 50) * 20, y = ((cc / 50) | 0) * 20; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x + 3 + i * 5, y + 10 + (i % 2 ? 3 : -3), 2.1, 0, 7); c.fill(); } }
}
function drawNet(c, W0, k = 1, isMain = false) {
  const drewTrails = typeof drawTrailsAndWays === 'function' && drawTrailsAndWays(c, W0, k, isMain);
  const R0 = W0.road;
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (!drewTrails && R0) {
    for (const lvl of [1, 2]) {
      c.strokeStyle = lvl === 2 ? (C.dark ? 'rgba(175,148,105,.9)' : 'rgba(150,112,64,.9)') : (C.dark ? 'rgba(145,122,88,.75)' : 'rgba(165,132,85,.75)');
      c.lineWidth = (lvl === 2 ? 5.5 : 3.2) * k; c.beginPath();
      for (let cc = 0; cc < 2500; cc++) {
        if (R0[cc] < lvl) continue; const cx = cc % 50, cy = (cc / 50) | 0, x = cx * 20 + 10, y = cy * 20 + 10;
        for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
          const nx = cx + dx, ny = cy + dy; if (nx < 0 || nx >= 50 || ny >= 50) continue; const q = ny * 50 + nx; if (R0[q] < lvl) continue;
          if (dx && dy && (R0[cy * 50 + nx] >= lvl || R0[ny * 50 + cx] >= lvl)) continue;
          c.moveTo(x, y); c.lineTo(nx * 20 + 10, ny * 20 + 10);
        }
      }
      c.stroke();
    }
  }
  for (const g of W0.groups) {
    const street = g.plan?.street;
    if (!g.home || !street || !g.houses.length) continue;
    let lo = -8, hi = 8;
    for (const h of [...g.houses, ...(g.fortifications || []).flatMap(w => w.gates)]) {
      const x = h.x - g.home.x, y = h.y - g.home.y;
      if (Math.abs(y * g.plan.ux - x * g.plan.uy) > 22) continue;
      const t = x * g.plan.ux + y * g.plan.uy;
      lo = Math.min(lo, t - 8); hi = Math.max(hi, t + 8);
    }
    lo = Math.max(lo, -Math.hypot(street.a.x - g.home.x, street.a.y - g.home.y));
    hi = Math.min(hi, Math.hypot(street.b.x - g.home.x, street.b.y - g.home.y));
    c.strokeStyle = C.dark ? 'rgba(150,125,90,.75)' : 'rgba(168,134,88,.75)';
    c.lineWidth = street.width * 0.55 * k; c.beginPath();
    c.moveTo(g.home.x + lo * g.plan.ux, g.home.y + lo * g.plan.uy);
    c.lineTo(g.home.x + hi * g.plan.ux, g.home.y + hi * g.plan.uy); c.stroke();
  }
  for (const { a, b } of bridgeSpans(W0)) {
    c.fillStyle = C.dark ? '#8a6a44' : '#9b7445';
    c.fillRect(a.x, a.y - 5, b.x - a.x, 10);
    c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 0.9;
    c.strokeRect(a.x, a.y - 5, b.x - a.x, 10);
    c.beginPath();
    for (let x = a.x + 4; x < b.x; x += 4) { c.moveTo(x, a.y - 5); c.lineTo(x, a.y + 5); }
    c.stroke();
  }
  c.lineCap = 'butt';
}
function bridgeSpans(W0) {
  const spans = (W0.bridgePlans || []).map(p => ({ a: p.approaches[0], b: p.approaches[1] }));
  const saved = new Set((W0.bridgePlans || []).flatMap(p => p.cells));
  const rows = new Map();
  for (const key in W0.bridge || {}) {
    const cell = +key;
    if (saved.has(cell)) continue;
    const row = Math.floor(cell / 50), x = (cell % 50) * 20 + 10;
    const span = rows.get(row) || { a: { x: x - 20, y: row * 20 + 10 }, b: { x: x + 20, y: row * 20 + 10 } };
    span.a.x = Math.min(span.a.x, x - 20); span.b.x = Math.max(span.b.x, x + 20);
    rows.set(row, span);
  }
  return spans.concat([...rows.values()]);
}
function drawWall(g, px) {
  const site = g.site?.kind === 'palisade' ? g.site : null;
  for (const [walls, pending] of [[g.fortifications || [], false], [site ? [site.layout] : [], true]]) {
    if (!walls.length) continue;
    ctx.strokeStyle = pending ? C.muted : C.dark ? '#7a5a36' : '#8a6234';
    ctx.lineWidth = px(pending ? 2 : 3);
    ctx.setLineDash(pending ? [px(3), px(3)] : []);
    ctx.beginPath();
    for (const wall of walls) for (const { a, b } of wall.segments) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    ctx.stroke();
  }
  ctx.setLineDash([]);
}
// Package 0: houses (Б1), yards (Б1/Б3а), public buildings (Б0) and construction sites delegate to MODEL_REGISTRY
function drawBuildingSite(st, px, g) {
  renderSite2D(ctx, st, g, S, { px });
}
function drawHouse2D(h, g, fill, roof, px) {
  renderBuilding2D(ctx, h, g, S, { fill, roof, px, zoom: view.z });
}
function drawYardDetails2D(h, px, now) {
  if (!h || h.ruined || !h.out || typeof SIM.yardLayout !== 'function') return;
  const lay = SIM.yardLayout(h);
  if (!lay) return;
  if (lay.fence && lay.fence.length === 4) {
    const [p0, p1, p2, p3] = lay.fence, g0 = lay.gate;
    ctx.save();
    ctx.strokeStyle = C.dark ? 'rgba(182,150,104,.78)' : 'rgba(122,92,54,.82)';
    ctx.lineWidth = px(1.25); ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p0.x, p0.y);
    if (g0) {
      const dx = p1.x - p0.x, dy = p1.y - p0.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, gap = Math.min(2.2, l * 0.22);
      ctx.moveTo(p0.x, p0.y); ctx.lineTo(g0.x - ux * gap, g0.y - uy * gap);
      ctx.moveTo(g0.x + ux * gap, g0.y + uy * gap); ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
      ctx.fillStyle = C.dark ? '#d6b47a' : '#7b582c';
      for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.arc(g0.x + ux * gap * sgn, g0.y + uy * gap * sgn, px(1.3), 0, 7); ctx.fill(); }
    } else {
      ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
  }
  for (const o of lay.out || []) renderBuilding2D(ctx, o, null, S, { px, now, zoom: view.z });
}
function houseGlyph(x, y, sz, fill, roof, dashed, px) {
  ctx.beginPath(); ctx.rect(x - sz / 2, y - sz * .2, sz, sz * .7);
  ctx.moveTo(x - sz * .65, y - sz * .15); ctx.lineTo(x, y - sz * .8); ctx.lineTo(x + sz * .65, y - sz * .15); ctx.closePath();
  if (dashed) { ctx.setLineDash([px(2), px(2)]); ctx.strokeStyle = roof; ctx.lineWidth = px(1); ctx.stroke(); ctx.setLineDash([]); return; }
  ctx.fillStyle = fill; ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - sz * .65, y - sz * .15); ctx.lineTo(x, y - sz * .8); ctx.lineTo(x + sz * .65, y - sz * .15); ctx.closePath(); ctx.fillStyle = roof; ctx.fill();
}
function workshopGlyph(x0, y0, fill, roof, dashed, smoke, px, now) {
  if (dashed) {
    ctx.save(); ctx.translate(x0, y0); ctx.scale(1.3, 1.3);
    ctx.beginPath(); ctx.rect(-9, -4, 18, 10); ctx.rect(4, -12, 3.5, 7);
    ctx.setLineDash([px(2), px(2)]); ctx.strokeStyle = roof; ctx.lineWidth = px(1); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore(); return;
  }
  renderBuilding2D(ctx, { kind: 'workshop', x: x0, y: y0, angle: 0 }, null, S, { fill, roof, px, now, hasCrafter: smoke, angle: 0 });
}
function granaryGlyph(x0, y0, fill, roof, dashed, px) {
  if (dashed) {
    ctx.save(); ctx.translate(x0, y0); ctx.scale(1.3, 1.3);
    ctx.beginPath(); ctx.rect(-5, -4, 10, 10); ctx.moveTo(-6.5, -4); ctx.lineTo(0, -11); ctx.lineTo(6.5, -4); ctx.closePath();
    ctx.setLineDash([px(2), px(2)]); ctx.strokeStyle = roof; ctx.lineWidth = px(1); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore(); return;
  }
  renderBuilding2D(ctx, { kind: 'granary', x: x0, y: y0, angle: 0 }, null, S, { fill, roof, px, angle: 0 });
}
function quarryGlyph(x, y, px) {
  const c1 = C.dark ? '#6b6a60' : '#a39d8f', c2 = C.dark ? '#8a887c' : '#c4beb0';
  for (const [dx, dy, r, c] of [[-5, 3, 4.5, c1], [3, 4, 3.8, c2], [0, -2, 4, c2], [6, -3, 3, c1]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, 7); ctx.fill(); }
  ctx.strokeStyle = rgba(C.ink, .4); ctx.lineWidth = px(1); ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.stroke();
}
function drawTownStreets2D(c, W0, winter) {
  if (typeof SIM.planGeometry !== 'function') return;
  const sqCol = winter ? (C.dark ? 'rgba(136,132,126,.45)' : 'rgba(182,176,166,.52)') : (C.dark ? 'rgba(148,126,90,.42)' : 'rgba(196,170,124,.56)');
  const stCol = winter ? (C.dark ? 'rgba(148,144,136,.52)' : 'rgba(176,170,158,.62)') : (C.dark ? 'rgba(164,138,98,.58)' : 'rgba(184,154,104,.72)');
  const lnCol = winter ? (C.dark ? 'rgba(132,128,120,.42)' : 'rgba(166,160,150,.50)') : (C.dark ? 'rgba(144,122,88,.48)' : 'rgba(172,144,98,.58)');
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const g of W0.groups || []) {
    if (!g.home) continue;
    const pg = SIM.planGeometry(W0, g);
    if (!pg) continue;
    if (pg.common) {
      c.fillStyle = sqCol;
      c.beginPath(); c.arc(pg.common.x, pg.common.y, pg.common.radius, 0, Math.PI * 2); c.fill();
    }
    for (const p of pg.paths || []) {
      if (!p.points || p.points.length < 2) continue;
      c.strokeStyle = p.kind === 'street' ? stCol : lnCol;
      c.lineWidth = p.kind === 'street' ? Math.max(4.2, p.width || 6) : p.kind === 'yard' ? Math.max(1.6, p.width || 2) : Math.max(3.0, p.width || 4.5);
      c.beginPath();
      c.moveTo(p.points[0].x, p.points[0].y);
      for (let i = 1; i < p.points.length; i++) c.lineTo(p.points[i].x, p.points[i].y);
      c.stroke();
    }
  }
  c.restore();
}
function fieldGlyph(f, col, edge, winter, px) {
  const pts = typeof fieldStripPoints === 'function' ? fieldStripPoints(f) : null;
  if (pts && pts.length >= 3) {
    const ang = (f.strip?.angle ?? f.angle) || 0;
    const halfL = ((f.strip?.length || 18) * 0.58) + 2;
    const halfW = ((f.strip?.width || 14) * 0.55) + 2;
    ctx.save();
    traceFieldPoly(ctx, pts, f.x, f.y, 0);
    ctx.fillStyle = col; ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.translate(f.x, f.y);
    if (ang) ctx.rotate(ang);
    ctx.strokeStyle = winter ? rgba(C.muted, .32) : 'rgba(54,38,14,.20)';
    ctx.lineWidth = px(0.95);
    ctx.beginPath();
    for (let y = -halfW; y <= halfW; y += 2.6) { ctx.moveTo(-halfL, y); ctx.lineTo(halfL, y); }
    ctx.stroke();
    ctx.restore();
    if (edge) {
      traceFieldPoly(ctx, pts, f.x, f.y, 0);
      ctx.strokeStyle = edge; ctx.lineWidth = px(1.1); ctx.stroke();
    }
    ctx.restore();
    return;
  }
  ctx.fillStyle = col; ctx.fillRect(f.x - 9, f.y - 7, 18, 14);
  ctx.strokeStyle = winter ? rgba(C.muted, .35) : 'rgba(0,0,0,.12)'; ctx.lineWidth = px(1);
  ctx.beginPath(); for (let i = -6; i <= 6; i += 3) { ctx.moveTo(f.x - 8, f.y + i); ctx.lineTo(f.x + 8, f.y + i); } ctx.stroke();
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = px(1.2); ctx.strokeRect(f.x - 9, f.y - 7, 18, 14); }
}

function draw(now) {
  const W = cv.width, H = cv.height, s = Math.min(W, H) / 1000, dpr = W / Math.max(1, plate.clientWidth);
  const detailed = effectiveMode !== 'centuries', people = detailed ? S.agents : [];
  const t = reduce ? 0 : now, L = reduce ? 1 : 0.12;
  const tracked = followedPlace();
  if (typeof stepVillageOrbit2D === 'function' && stepVillageOrbit2D(now)) {
    // smooth orbit drives vt.x/vt.y
  } else if (tracked && !directedCamera()) {
    vt.x = tracked.x; vt.y = tracked.y;
  }
  view.z += (vt.z - view.z) * L; view.x += (vt.x - view.x) * L; view.y += (vt.y - view.y) * L;
  const half = 500 / view.z; view.x = Math.max(half, Math.min(1000 - half, view.x)); view.y = Math.max(half, Math.min(1000 - half, view.y));
  const k = s * view.z, ox = W / 2 - view.x * k, oy = H / 2 - view.y * k; T = { k, ox, oy };
  const px = v => v * dpr / k;
  const who = focusEv && focusEv.who ? new Set(focusEv.who) : null;
  const fgs = focusEv && focusEv.gs ? new Set(focusEv.gs) : null;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = C.plate; ctx.fillRect(0, 0, W, H);
  const res = Math.min(2400, Math.round(W * 1.6)), tk = `${res}|${C.dark}|${S.seed}`;
  if (S.ter && (tk !== terrKey || now - terrAt > 4000)) { paintTerrain(res); terrKey = tk; terrAt = now; }
  ctx.setTransform(k, 0, 0, k, ox, oy);
  if (S.ter) ctx.drawImage(terr, 0, 0, 1000, 1000);
  const season = SIM.seasonOf(S.tick, S.climate), winter = season === 0;
  if (winter) {
    const north = S.climate === 'north';
    const day = (S.tick + S.minute / SIM.DAY_MINUTES + (north ? 12 : 0)) % 360;
    const cover = Math.max(0, Math.min(1, day / 8, ((north ? 126 : 90) - day) / 8));
    ctx.fillStyle = C.dark ? `rgba(190,215,240,${0.07 * cover})` : `rgba(255,255,255,${0.38 * cover})`;
    ctx.fillRect(0, 0, 1000, 1000);
  }
  const ok2 = `${res}|${C.dark}|${mapLens}|${Math.floor(S.tick / 30)}|${S.seed}|${S.groups.length}|${(S.states || []).map(s2 => s2.id + s2.members.length).join(',')}`;
  if (ok2 !== ownKey) { paintOwn(S, ownCv, res, mapLens); ownKey = ok2; }
  if (S.own) ctx.drawImage(ownCv, 0, 0, 1000, 1000);
  const lod = view.z < 1.35 ? 1 : view.z < 2.6 ? 2 : 3;
  if (mapLens === 'bonds' || mapLens === 'water' || mapLens === 'trade') {
    ctx.fillStyle = mapLens === 'bonds' ? 'rgba(8,14,22,.42)' : mapLens === 'water' ? 'rgba(8,18,30,.28)' : 'rgba(12,16,22,.24)';
    ctx.fillRect(0, 0, 1000, 1000);
  }
  const wheat = winter ? (C.dark ? '#4a3d2c' : '#c9b392') : season === 1 ? (C.dark ? '#3e5a2c' : '#b9d28b') : (C.dark ? '#8a7434' : '#ddbb5c');
  drawWater(ctx, S); drawNet(ctx, S, 1, true); drawTownStreets2D(ctx, S, winter); drawBoats(ctx, S); drawLife(ctx, S, now, px);
  for (const r of S.ruins || []) {
    const fade = Math.max(.15, 1 - (S.tick - r.t) / (360 * 40));
    ctx.globalAlpha = .65 * fade;
    for (const f of r.fields) fieldGlyph(f, rgba(C.muted, .35), null, true, px);
    for (const hh of r.houses) drawHouse2D({ ...hh, ruined: true }, null, rgba(C.muted, .5), rgba(C.muted, .8), px);
    ctx.globalAlpha = 1;
  }
  for (const g of S.groups) {
    if (!g.home) continue;
    const dim = fgs && !fgs.has(g.id) ? .45 : 1;
    ctx.globalAlpha = dim;
    for (const f of g.fields) fieldGlyph(f, wheat, hueC(g.hue, .8), winter, px);
    if (g.site && g.site.kind === 'field') {
      ctx.setLineDash([px(3), px(2)]); ctx.strokeStyle = hueC(g.hue, .9); ctx.lineWidth = px(1.2);
      if (g.site.strip?.points?.length >= 3 && typeof traceFieldPoly === 'function') {
        traceFieldPoly(ctx, g.site.strip.points, g.site.x, g.site.y, 0); ctx.stroke();
      } else ctx.strokeRect(g.site.x - 9, g.site.y - 7, 18, 14);
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
  }
  if (typeof drawPlantings2D === 'function') drawPlantings2D(ctx, S, px, view.z, season);
  drawCampfires(px);
  const bush = C.dark ? '#2f5a3c' : '#6f9a5c', berry = C.dark ? '#e0607a' : '#c8264a';
  for (const n of S.nodes) {
    const full = n.amt / n.cap;
    if (n.kind === 'fish') {
      ctx.setLineDash([px(3), px(3)]); ctx.strokeStyle = rgba(C.ink, .3); ctx.lineWidth = px(1); ctx.beginPath(); ctx.arc(n.x, n.y, 26, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      const nf = 1 + Math.round(full * 4);
      for (let i = 0; i < nf; i++) { const a = i * 1.3 + n.id + now / 2600, fx = n.x + Math.cos(a) * 15, fy = n.y + Math.sin(a) * 11; ctx.fillStyle = C.dark ? '#9cc8e4' : '#4a7fa8'; ctx.beginPath(); ctx.ellipse(fx, fy, 5, 2.4, a + 1.57, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(fx + Math.cos(a + 1.57) * 5, fy + Math.sin(a + 1.57) * 5); ctx.lineTo(fx + Math.cos(a + 1.3) * 8, fy + Math.sin(a + 1.3) * 8); ctx.lineTo(fx + Math.cos(a + 1.84) * 8, fy + Math.sin(a + 1.84) * 8); ctx.fill(); }
      continue;
    }
    ctx.setLineDash([px(3), px(3)]); ctx.strokeStyle = rgba(C.ink, .35); ctx.lineWidth = px(1);
    ctx.beginPath(); ctx.arc(n.x, n.y, 26, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.8976 + n.id, r = i === 0 ? 0 : 14, bx = n.x + Math.cos(a) * r, by = n.y + Math.sin(a) * r;
      ctx.fillStyle = bush; ctx.beginPath(); ctx.arc(bx, by, 6, 0, 7); ctx.fill();
      const nb = Math.round(full * 4);
      ctx.fillStyle = berry;
      for (let b = 0; b < nb; b++) { const ba = b * 1.7 + i; ctx.beginPath(); ctx.arc(bx + Math.cos(ba) * 3, by + Math.sin(ba) * 3, 1.6, 0, 7); ctx.fill(); }
    }
  }
  const cen = new Map();
  for (const g of S.groups) {
    let sx = 0, sy = 0; const ps = g.members.map(id => D.get(id)).filter(Boolean);
    if (!ps.length) continue;
    for (const p of ps) { sx += p.x; sy += p.y; }
    let cx = sx / ps.length, cy = sy / ps.length;
    let md = 0;
    if (g.home) { cx = g.home.x; cy = g.home.y; for (const o of g.houses.concat(g.fields, [g.workshop, g.granary].filter(Boolean))) md = Math.max(md, Math.hypot(o.x - cx, o.y - cy) + 8); md = Math.max(md, 14); }
    else for (const p of ps) md = Math.max(md, Math.hypot(p.x - cx, p.y - cy));
    cen.set(g.id, { x: cx, y: cy });
    if (g.home && S.own) continue;
    const R = Math.min(md, 260) + 16, amp = .04 + .11 * Math.min(g.entropy, 2.5), dim = fgs && !fgs.has(g.id) ? .35 : 1;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const th = i / 40 * Math.PI * 2;
      const nz = Math.sin(th * 3 + t * .0011 + g.id) * .5 + Math.sin(th * 7 - t * .0019 + g.id * 2) * .33 + Math.sin(th * 13 + t * .0037 + g.id) * .17;
      const r = R * (1 + amp * nz), x = cx + Math.cos(th) * r, y = cy + Math.sin(th) * r;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.fillStyle = hueC(g.hue, (C.dark ? .1 : .09) * dim); ctx.fill();
    ctx.strokeStyle = hueC(g.hue, .55 * dim); ctx.lineWidth = px(fgs && fgs.has(g.id) ? 2 : 1); ctx.stroke();
  }
  const showYards = view.z >= 1.35;
  for (const g of S.groups) {
    if (!g.home) continue;
    ctx.globalAlpha = fgs && !fgs.has(g.id) ? .45 : 1;
    const gHue = g.monastery && typeof faithHueOf === 'function' ? faithHueOf(g, null, S) : g.hue;
    const fill = hueC(gHue, 1, C.dark ? -6 : 12), roof = hueC(gHue, 1, C.dark ? -22 : -14);
    if (g.stoneCell !== null && g.stoneCell !== undefined && (g.workshop || g.stone > 0.5)) quarryGlyph((g.stoneCell % 50) * 20 + 10, Math.floor(g.stoneCell / 50) * 20 + 10, px);
    if (showYards) for (const hh of g.houses) drawYardDetails2D(hh, px, now);
    for (const hh of g.houses) {
      drawHouse2D(hh, g, fill, roof, px);
      if (typeof selHouse !== 'undefined' && selHouse && selHouse.gid === g.id && selHouse.hid === hh.id) {
        const fp = typeof houseFootprint === 'function' ? houseFootprint(hh) : { width: 10, depth: 10 };
        const ang = typeof houseAngle2D === 'function' ? houseAngle2D(hh, g) : (hh.angle || 0);
        ctx.save();
        ctx.translate(hh.x, hh.y); ctx.rotate(ang);
        ctx.strokeStyle = '#f6d56c'; ctx.lineWidth = px(2.4);
        ctx.strokeRect(-fp.width * 0.5 - 1.2, -fp.depth * 0.5 - 1.2, fp.width + 2.4, fp.depth + 2.4);
        ctx.restore();
      }
    }
    const hasCrafter = g.members.some(id => { const m = S._a.get(id); return m && m.job === 'craft'; });
    for (const bd of publicBuildsOf(g)) {
      if (bd.kind === 'well' && g.well && bd.x === g.well.x && bd.y === g.well.y) continue; // primary well already drawn in drawWater
      renderBuilding2D(ctx, bd, g, S, { fill, roof, px, now, hasCrafter, zoom: view.z, angle: bd.kind === 'workshop' || bd.kind === 'granary' || bd.kind === 'shrine' ? 0 : bd.angle });
    }
    ctx.globalAlpha = 1;
  }
  if (typeof drawSketes2D === 'function') drawSketes2D(ctx, S, px);
  const showPolitics = mapLens === 'world' || mapLens === 'realm';
  for (const g of S.groups) {
    if (!g.home) continue;
    drawWall(g, px);
    drawBuildingSite(g.site, px, g);
    const lord = g.lord && S._g.get(g.lord);
    if (showPolitics && lord && lord.home) {
      ctx.strokeStyle = hueC(lord.hue, mapLens === 'realm' ? .95 : .85); ctx.lineWidth = px(mapLens === 'realm' ? 2.5 : 2); ctx.setLineDash([px(2), px(4)]); ctx.lineCap = 'round';
      drawQuadArc(ctx, g.home.x, g.home.y, lord.home.x, lord.home.y, 0.14);
      ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
      ctx.strokeStyle = hueC(lord.hue, .85); ctx.lineWidth = px(2.5); ctx.beginPath(); ctx.arc(g.home.x, g.home.y, 12, 0, 7); ctx.stroke();
    }
  }
  if (typeof drawCastleCorvee2D === 'function') drawCastleCorvee2D(ctx, S, px, now);
  if (showPolitics) {
    for (const w of S.wars || []) {
      const A = S._g.get(w.att), B = S._g.get(w.def); if (!A || !B || !A.home || !B.home) continue;
      const from = w.phase === 'march' ? A.home : B.home, to = w.phase === 'march' ? B.home : A.home;
      const col = w.phase === 'march' ? rgba(C.red, .85) : rgba(C.muted, .7);
      ctx.strokeStyle = col; ctx.lineWidth = px(2.2); ctx.setLineDash([px(7), px(5)]);
      ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke(); ctx.setLineDash([]);
      const ang = Math.atan2(to.y - from.y, to.x - from.x), hx = to.x - Math.cos(ang) * 18, hy = to.y - Math.sin(ang) * 18;
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(hx + Math.cos(ang) * 9, hy + Math.sin(ang) * 9); ctx.lineTo(hx + Math.cos(ang + 2.5) * 9, hy + Math.sin(ang + 2.5) * 9); ctx.lineTo(hx + Math.cos(ang - 2.5) * 9, hy + Math.sin(ang - 2.5) * 9); ctx.closePath(); ctx.fill();
    }
    for (const al of S.alliances) {
      const a = cen.get(al.a), b = cen.get(al.b); if (!a || !b) continue;
      ctx.setLineDash([px(5), px(4)]); ctx.strokeStyle = C.slate; ctx.lineWidth = px(mapLens === 'realm' ? 2 : 1.5);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
    }
    for (const key in S.hostility) {
      const h = S.hostility[key]; if (h < .45) continue;
      const [p, q] = key.split('|'), a = cen.get(+p), b = cen.get(+q); if (!a || !b) continue;
      ctx.strokeStyle = rgba(C.red, Math.min(.8, h * (mapLens === 'realm' ? .6 : .45))); ctx.lineWidth = px(.8 + h);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  if (mapLens === 'water') drawWaterLensWorld(ctx, S, px, now, lod, people);
  else if (mapLens === 'trade') drawTradeLensWorld(ctx, S, px, now, lod, cen, people);
  else if (mapLens === 'realm' && lod >= 2) drawRealmDetailsWorld(ctx, S, px);
  else if (mapLens === 'bonds') drawBondsLensWorld(ctx, S, px, lod, cen, people, detailed && sel && S._a.get(sel));
  ctx.lineWidth = px(1);
  for (const g of S.groups) if (g.sick > 0 && g.home) { const pr = 0.5 + 0.5 * Math.sin(now / 400); ctx.beginPath(); ctx.arc(g.home.x, g.home.y, 50 + pr * 8, 0, 7); ctx.fillStyle = C.dark ? `rgba(150,175,120,${0.16 + pr * 0.08})` : `rgba(60,80,40,${0.14 + pr * 0.08})`; ctx.fill(); ctx.font = `600 ${px(12)}px Inter, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = C.dark ? '#c8d8b0' : '#3c5028'; ctx.fillText('мор', g.home.x, g.home.y - 62); }
  for (const a of people) {
    if (!a.group || !a.boss) continue;
    const b = D.get(a.boss), d = D.get(a.id), g = S._g.get(a.group); if (!b || !d || !g) continue;
    ctx.strokeStyle = hueC(g.hue, fgs && !fgs.has(g.id) ? .1 : g.home ? .16 : .45); ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.stroke();
  }
  const base = Math.max(2, Math.min(3.4, Math.min(plate.clientWidth, plate.clientHeight) / 220)) * Math.sqrt(view.z);
  // burial grounds: rows of small stones, one per grave (up to 24); a gathering ring where a rite is going on
  for (const g of S.groups) {
    const c = g.home && g.cemetery; if (!c || !c.graves) continue;
    const k = Math.min(24, c.graves), cols = 6;
    ctx.fillStyle = C.dark ? 'rgba(190,195,205,.75)' : 'rgba(110,115,125,.75)';
    for (let i = 0; i < k; i++) { const x = c.x - 9 + (i % cols) * 3.6, y = c.y - 5 + Math.floor(i / cols) * 3.6; ctx.fillRect(x - px(.9), y - px(1.3), px(1.8), px(2.6)); }
    ctx.strokeStyle = C.dark ? 'rgba(190,195,205,.35)' : 'rgba(110,115,125,.35)'; ctx.lineWidth = px(1); ctx.strokeRect(c.x - 12, c.y - 8, 24, 16);
  }
  // К1: monuments — a mound, a mass grave, a stone
  for (const p of S.places || []) {
    if (!p.mon) continue;
    ctx.fillStyle = C.dark ? 'rgba(200,190,160,.8)' : 'rgba(120,105,70,.8)'; ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = px(1.2);
    if (p.sacred) { ctx.save(); ctx.strokeStyle = C.dark ? 'rgba(240,200,90,.9)' : 'rgba(190,140,20,.9)'; ctx.lineWidth = px(1.6); ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, 7); ctx.stroke(); ctx.restore(); } // В2: a holy place
    if (p.mon === 'mound') { ctx.beginPath(); ctx.ellipse(p.x, p.y, 7, 4.5, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); }
    else if (p.mon === 'massgrave') { ctx.strokeRect(p.x - 6, p.y - 4, 12, 8); ctx.beginPath(); ctx.moveTo(p.x, p.y - 3); ctx.lineTo(p.x, p.y + 3); ctx.moveTo(p.x - 2.5, p.y - 1); ctx.lineTo(p.x + 2.5, p.y - 1); ctx.stroke(); }
    else { ctx.fillRect(p.x - px(1.6), p.y - px(3.4), px(3.2), px(6)); }
  }
  for (const r of S.rites || []) {
    if (S.tick >= r.until) continue;
    const col = r.kind === 'funeral' ? (C.dark ? 'rgba(200,205,215,.55)' : 'rgba(80,85,95,.5)') : (C.dark ? 'rgba(240,200,110,.6)' : 'rgba(200,140,40,.55)');
    ctx.strokeStyle = col; ctx.lineWidth = px(1.6); ctx.setLineDash([px(3), px(3)]); ctx.beginPath(); ctx.arc(r.x, r.y, r.kind === 'feast' ? 26 : 12, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
  // Ж3: village children from daily plans in scene/days mode (excluding 'carried' & 'inside'), fallback in years mode
  const useKidPlans = detailed && (dayWatch || effectiveMode === 'days') && hasDailyView() && typeof collectDailyKids === 'function';
  if (useKidPlans) {
    const kids = collectDailyKids(S);
    for (let i = 0; i < kids.length; i++) {
      const kd = kids[i], age = kd.kid.age || 0;
      const rad = px(base * (age < 6 ? 0.48 : age < 12 ? 0.58 : 0.72));
      let kx = kd.x, ky = kd.y;
      if (kd.pose === 'play' && !reduce) {
        const ang = now * 0.0022 + kd.kid.born * 0.13 + i * 2.1;
        kx += Math.cos(ang) * 1.3; ky += Math.sin(ang) * 1.3;
      }
      ctx.globalAlpha = who ? .3 : .92;
      ctx.fillStyle = kd.g ? hueC(kd.g.hue, 1, 14) : rgba(C.muted, .85);
      ctx.beginPath(); ctx.arc(kx, ky, rad, 0, 7); ctx.fill();
      if (kd.pose === 'sit' && view.z >= 1.5) {
        ctx.strokeStyle = C.dark ? 'rgba(230,210,170,.6)' : 'rgba(60,48,32,.6)';
        ctx.lineWidth = px(1);
        ctx.beginPath(); ctx.moveTo(kx - rad * 1.2, ky + rad * 1.15); ctx.lineTo(kx + rad * 1.2, ky + rad * 1.15); ctx.stroke();
      }
    }
  } else {
    for (const k of !detailed || dailyNight > 0.85 ? [] : S.kids || []) {
      const c = S._a.get(k.mo) || S._a.get(k.fa), g = c && c.group && S._g.get(c.group);
      const h = g && g.home && c.house && g.houses.find(x => x.id === c.house); if (!h) continue;
      const s = (k.t * 7 + (k.mo || 0)) % 17, ox = (s % 9) - 4, oy = 7 + (s % 4);
      ctx.globalAlpha = who ? .3 : .9; ctx.fillStyle = hueC(g.hue, 1, 12);
      ctx.beginPath(); ctx.arc(h.x + ox, h.y + oy, px(base * .55), 0, 7); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  const selA = detailed && sel && S._a.get(sel);
  const selBondTags = selA ? drawSelectedBonds(ctx, S, selA, px, mapLens === 'bonds') : [];
  for (const a of people) {
    const plan = (dayWatch || effectiveMode === 'days') && hasDailyView() && dailyRoutes.get(a.id);
    const life = plan && typeof agentLifeState === 'function' ? agentLifeState(plan, S.minute) : { doing: null, pose: 'stand' };
    if (life.pose === 'inside') continue;
    const d = D.get(a.id), g = a.group && S._g.get(a.group), r = px(base * (1 + 1.3 * a.status / (a.status + 10)));
    ctx.globalAlpha = who && !who.has(a.id) ? .3 : 1;
    ctx.fillStyle = a.thrall ? (C.dark ? '#7e838a' : '#787c82') : a.captive ? (C.dark ? '#9c7864' : '#805a48') : g ? hueC(g.hue, 1, (a.energy - .5) * 16) : rgba(C.muted, .85);
    ctx.beginPath(); ctx.arc(d.x, d.y, life.pose === 'sit' ? r * 0.92 : r, 0, 7); ctx.fill();
    if (life.pose === 'sit' && view.z >= 1.5) {
      ctx.strokeStyle = C.dark ? 'rgba(230,210,170,.7)' : 'rgba(60,48,32,.7)';
      ctx.lineWidth = px(1.2);
      ctx.beginPath(); ctx.moveTo(d.x - r * 1.25, d.y + r * 1.15); ctx.lineTo(d.x + r * 1.25, d.y + r * 1.15); ctx.stroke();
    }
    if (a.thrall) { ctx.strokeStyle = C.dark ? '#2b2f36' : '#2c3036'; ctx.lineWidth = px(1.2); ctx.beginPath(); ctx.arc(d.x, d.y, r + px(1.2), 0, 7); ctx.stroke(); }
    if (a.captive) { ctx.strokeStyle = C.dark ? '#d8c2a8' : '#3a2a20'; ctx.lineWidth = px(1.1); ctx.beginPath(); ctx.moveTo(d.x - r, d.y + r + px(1.5)); ctx.lineTo(d.x + r, d.y + r + px(1.5)); ctx.stroke(); }
    if (a.res > .6) { ctx.strokeStyle = C.red; ctx.lineWidth = px(1); ctx.stroke(); }
    if ((a.job === 'water' && a.wc) || life.doing === 'water') { ctx.fillStyle = C.dark ? '#6ab0e0' : '#3d86c6'; ctx.fillRect(d.x - px(2.5), d.y - r - px(6), px(5), px(4)); }
    if (a.load > 0.3) { ctx.fillStyle = a.lk === 'wood' ? (C.dark ? '#b07a45' : '#8a5a2b') : a.lk === 'stone' ? (C.dark ? '#a8adb5' : '#7d8590') : (C.dark ? '#d6b04e' : '#c79a2e'); ctx.fillRect(d.x - px(2.5), d.y - r - px(6), px(5), px(4)); }
    if (a.bond) { const q = r + px(2.2); ctx.strokeStyle = C.ink; ctx.lineWidth = px(1.2); ctx.strokeRect(d.x - q, d.y - q, q * 2, q * 2); }
    if (a.role === 'leader') { ctx.strokeStyle = C.ink; ctx.lineWidth = px(1.3); ctx.beginPath(); ctx.arc(d.x, d.y, r + px(2.6), 0, 7); ctx.stroke(); }
    if (who && who.has(a.id)) { const p = reduce ? .5 : (Math.sin(now / 260) + 1) / 2; ctx.strokeStyle = typeColor(focusEv.type, .9); ctx.lineWidth = px(2); ctx.beginPath(); ctx.arc(d.x, d.y, r + px(5 + 4 * p), 0, 7); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
  if (detailed && typeof drawRiverFishingActors2D === 'function') drawRiverFishingActors2D(ctx, S, now, px, base);
  for (const a of people) {
    if (!a.war && a.job !== 'guard') continue;
    const d = D.get(a.id); if (!d) continue;
    ctx.strokeStyle = a.war ? C.red : C.ink; ctx.lineWidth = px(1.4);
    ctx.beginPath(); ctx.moveTo(d.x + 3, d.y + 4); ctx.lineTo(d.x + 7, d.y - 7); ctx.stroke();
  }
  for (const w of detailed ? S.wars || [] : []) {
    const band = (w.fighters || []).map(id => D.get(id)).filter(Boolean), A = S._g.get(w.att); if (!band.length || !A) continue;
    let fx = 0, fy = 0; for (const p of band) { fx += p.x; fy += p.y; } fx /= band.length; fy /= band.length;
    ctx.strokeStyle = C.ink; ctx.lineWidth = px(1.5); ctx.beginPath(); ctx.moveTo(fx, fy - 4); ctx.lineTo(fx, fy - 26); ctx.stroke();
    ctx.fillStyle = hueC(A.hue, 1); ctx.beginPath(); ctx.moveTo(fx, fy - 26); ctx.lineTo(fx + 13, fy - 21.5); ctx.lineTo(fx, fy - 17); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = C.red; ctx.lineWidth = px(1); ctx.stroke();
  }
  const GC = { food: C.dark ? '#d6b04e' : '#c79a2e', wood: C.dark ? '#b07a45' : '#8a5a2b', stone: C.dark ? '#a8adb5' : '#7d8590', tools: C.slate };
  for (const a of people) {
    if (!a.car) continue;
    const d = D.get(a.id), g = S._g.get(a.group); if (!d || !g) continue;
    const cx = d.x + 7, cy = d.y + 2;
    ctx.fillStyle = hueC(g.hue, 1, C.dark ? -10 : -6); ctx.fillRect(cx - 6, cy - 4, 12, 7);
    const carGood = a.car.phase === 'go' ? a.car.x : a.car.y;
    if (typeof drawCaravanCargo2D === 'function') drawCaravanCargo2D(ctx, cx, cy, carGood, px);
    else { ctx.fillStyle = GC[carGood] || GC.food; ctx.fillRect(cx - 4.5, cy - 6.5, 9, 3.5); }
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(cx - 3.5, cy + 3.5, 1.8, 0, 7); ctx.arc(cx + 3.5, cy + 3.5, 1.8, 0, 7); ctx.fill();
  }
  if (selA) { const d = D.get(selA.id); ctx.strokeStyle = C.ink; ctx.lineWidth = px(2); ctx.beginPath(); ctx.arc(d.x, d.y, px(base * 4), 0, 7); ctx.stroke(); }
  for (const f of F) {
    const p = (now - f.born) / 1400;
    ctx.strokeStyle = typeColor(f.type, 1 - p, f.hue); ctx.lineWidth = px(2);
    ctx.beginPath(); ctx.arc(f.x, f.y, 8 + 44 * p + px(4), 0, 7); ctx.stroke();
  }
  // labels & heraldic banners in screen space
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const placed = []; // { x1, y1, x2, y2 }
  const hitPlaced = (x1, y1, x2, y2, pad = 4 * dpr) => placed.some(p => x1 - pad < p.x2 && x2 + pad > p.x1 && y1 - pad < p.y2 && y2 + pad > p.y1);
  const landing = firstLanding(S);
  if (landing) {
    const x = landing.x1 * k + ox, y = landing.y1 * k + oy - 13 * dpr;
    ctx.font = `600 ${13 * dpr}px Inter, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    const w = ctx.measureText(LANDING_LABEL).width;
    if (x > w / 2 && x < W - w / 2 && y > 20 * dpr && y < H) {
      ctx.strokeStyle = C.plate; ctx.lineWidth = 4 * dpr; ctx.strokeText(LANDING_LABEL, x, y);
      ctx.fillStyle = C.ink; ctx.fillText(LANDING_LABEL, x, y);
      placed.push({ x1: x - w / 2, y1: y - 12 * dpr, x2: x + w / 2, y2: y + 4 * dpr });
    }
  }
  if (now - (draw.scAt || 0) > 2000 || draw.scTick !== S.tick) { draw.sc = stateCenters(S); draw.scAt = now; draw.scTick = S.tick; }
  ctx.textAlign = 'center';
  for (const c of draw.sc || []) {
    const sx = c.x * k + ox, sy = c.y * k + oy + 26 * dpr; if (sx < 0 || sx > W || sy < 0 || sy > H) continue;
    ctx.font = `600 ${(mapLens === 'realm' ? 18 : 15.5) * dpr}px "Source Serif 4", Georgia, serif`;
    const tw = ctx.measureText(c.st.name).width;
    placed.push({ x1: sx - tw / 2, y1: sy - 16 * dpr, x2: sx + tw / 2, y2: sy + 6 * dpr });
    ctx.strokeStyle = C.plate; ctx.lineWidth = 5 * dpr; ctx.strokeText(c.st.name, sx, sy);
    ctx.fillStyle = hueC(c.st.hue, 1, C.dark ? 14 : -22); ctx.fillText(c.st.name, sx, sy);
  }
  drawVillageBanners(ctx, S, { W, H, k, ox, oy, dpr, lod, fgs, selA, placed, hitPlaced });
  if (typeof drawPersonLabels2D === 'function') drawPersonLabels2D(ctx, S, { W, H, k, ox, oy, dpr, people, placed, hitPlaced });
  if (typeof drawWayLabels2D === 'function') drawWayLabels2D(ctx, S, { W, H, k, ox, oy, dpr, lod, placed, hitPlaced });
  if (mapLens === 'water') drawWaterLensLabels(ctx, S, { W, H, k, ox, oy, dpr, lod, placed, hitPlaced });
  else if (mapLens === 'trade' && lod >= 2) drawTradeLensLabels(ctx, S, { W, H, k, ox, oy, dpr, people, placed, hitPlaced });
  if (selBondTags.length && (lod >= 2 || mapLens === 'bonds')) {
    ctx.font = `600 ${10.5 * dpr}px Inter, system-ui, sans-serif`; ctx.textAlign = 'center';
    for (const tag of selBondTags) {
      const sx = tag.x * k + ox, sy = tag.y * k + oy - 8 * dpr;
      if (sx < 24 * dpr || sx > W - 24 * dpr || sy < 20 * dpr || sy > H - 20 * dpr) continue;
      const tw = ctx.measureText(tag.text).width + 10 * dpr, th = 16 * dpr;
      const x1 = sx - tw / 2, y1 = sy - th / 2, x2 = sx + tw / 2, y2 = sy + th / 2;
      if (hitPlaced(x1, y1, x2, y2, 2 * dpr)) continue;
      placed.push({ x1, y1, x2, y2 });
      drawPillRect(ctx, x1, y1, tw, th, 6 * dpr);
      ctx.fillStyle = 'rgba(12,19,30,.88)'; ctx.fill();
      ctx.strokeStyle = tag.col; ctx.lineWidth = 1 * dpr; ctx.stroke();
      ctx.fillStyle = '#f5eee2'; ctx.fillText(tag.text, sx, sy + 3.5 * dpr);
    }
  }
  // К1: names of places, in italics, when the map is close enough to read them
  ctx.font = `italic 400 ${11.5 * dpr}px "Source Serif 4", Georgia, serif`; ctx.textAlign = 'center';
  for (const p of view.z >= 1.4 || (typeof loreShowPlaces !== 'undefined' && loreShowPlaces) ? S.places || [] : []) {
    const sx = p.x * k + ox, sy = p.y * k + oy + 14 * dpr; if (sx < 0 || sx > W || sy < 0 || sy > H) continue;
    const tw = ctx.measureText(p.name).width;
    if (hitPlaced(sx - tw / 2, sy - 11 * dpr, sx + tw / 2, sy + 3 * dpr, 3 * dpr)) continue;
    placed.push({ x1: sx - tw / 2, y1: sy - 11 * dpr, x2: sx + tw / 2, y2: sy + 3 * dpr });
    ctx.strokeStyle = C.plate; ctx.lineWidth = 3.5 * dpr; ctx.strokeText(p.name, sx, sy);
    ctx.fillStyle = p.forgot ? C.muted : C.ink; ctx.fillText(p.name, sx, sy);
  }
  // Resource node labels: shown in Trade lens or when zoomed in (keeps Island view clean)
  if (mapLens === 'trade' || view.z >= 1.55) {
    ctx.font = `400 ${11 * dpr}px Inter, system-ui, sans-serif`; ctx.textAlign = 'center';
    for (const n of S.nodes) {
      const sx = n.x * k + ox, sy = (n.y + 26) * k + oy + 13 * dpr;
      if (sx < 0 || sx > W || sy < 0 || sy > H) continue;
      const label = `${n.kind === 'fish' ? 'рыба' : 'угодья'} · ${Math.round(n.amt / n.cap * 100)}%`, tw = ctx.measureText(label).width;
      if (hitPlaced(sx - tw / 2, sy - 10 * dpr, sx + tw / 2, sy + 3 * dpr, 3 * dpr)) continue;
      placed.push({ x1: sx - tw / 2, y1: sy - 10 * dpr, x2: sx + tw / 2, y2: sy + 3 * dpr });
      ctx.strokeStyle = C.plate; ctx.lineWidth = 3.5 * dpr; ctx.strokeText(label, sx, sy);
      ctx.fillStyle = mapLens === 'trade' ? '#deb366' : C.muted; ctx.fillText(label, sx, sy);
    }
  }
}

/* ---------- И2 helpers: curved arcs, 5 lenses, bond arcs and heraldic banners ---------- */
function drawQuadArc(c, x1, y1, x2, y2, bend = 0.16) {
  const mx = (x1 + x2) * 0.5, my = (y1 + y2) * 0.5;
  const dx = x2 - x1, dy = y2 - y1;
  const cx = mx - dy * bend, cy = my + dx * bend;
  c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(cx, cy, x2, y2);
  return { cx: 0.25 * x1 + 0.5 * cx + 0.25 * x2, cy: 0.25 * y1 + 0.5 * cy + 0.25 * y2 };
}
function drawPillRect(c, x, y, w, h, r) {
  const rr = Math.min(r, h / 2, w / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.arcTo(x + w, y, x + w, y + h, rr);
  c.arcTo(x + w, y + h, x, y + h, rr);
  c.arcTo(x, y + h, x, y, rr);
  c.arcTo(x, y, x + w, y, rr);
  c.closePath();
}
function drawWaterLensWorld(c, W0, px, now, lod, people) {
  const pulse = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(now / 520);
  const rv = W0.river || [];
  if (rv.length) {
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = W0.frozen ? 'rgba(185,225,248,.65)' : 'rgba(89,179,207,.55)';
    c.lineWidth = 22; c.beginPath();
    let on = false;
    for (const p of rv) { if (p[0] < -1000) { on = false; continue; } if (on) c.lineTo(p[0], p[1]); else { c.moveTo(p[0], p[1]); on = true; } }
    c.stroke(); c.restore();
  }
  for (const sp of W0.springs || []) {
    const r = (sp.big ? 15 : 11) + (sp.dry ? 0 : pulse * 4);
    c.beginPath(); c.arc(sp.x, sp.y, r, 0, 7);
    c.fillStyle = sp.dry ? 'rgba(229,97,86,.22)' : 'rgba(89,179,207,.24)'; c.fill();
    c.strokeStyle = sp.dry ? '#e56156' : '#59b3cf'; c.lineWidth = px(1.8); c.stroke();
  }
  for (const fk in W0.ford || {}) {
    const cc = +fk, fx = (cc % 50) * 20 + 10, fy = ((cc / 50) | 0) * 20 + 10;
    c.strokeStyle = 'rgba(130,210,235,.85)'; c.lineWidth = px(1.5);
    c.beginPath(); c.arc(fx, fy, 9, 0, 7); c.stroke();
  }
  for (const { a, b } of bridgeSpans(W0)) {
    c.strokeStyle = '#deb366'; c.lineWidth = px(2.4);
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
  }
  for (const g of W0.groups) {
    if (!g.home) continue;
    if (!g.wsrc || g.thirst) {
      c.strokeStyle = `rgba(229,97,86,${0.6 + 0.35 * pulse})`; c.lineWidth = px(2.6);
      c.beginPath(); c.arc(g.home.x, g.home.y, 18 + pulse * 8, 0, 7); c.stroke();
      continue;
    }
    const bad = g.dirty > 0.35 || g.wd > 120;
    const col = bad ? '#e2a34f' : '#59b3cf';
    c.strokeStyle = col; c.lineWidth = px(2.2); c.setLineDash([px(6), px(4)]);
    drawQuadArc(c, g.home.x, g.home.y, g.wsrc.x, g.wsrc.y, 0.12);
    c.stroke(); c.setLineDash([]);
    c.fillStyle = col; c.beginPath(); c.arc(g.wsrc.x, g.wsrc.y, px(4), 0, 7); c.fill();
    if (g.well) {
      c.strokeStyle = g.well.dry ? '#e56156' : '#78d0ea'; c.lineWidth = px(2);
      c.beginPath(); c.arc(g.well.x, g.well.y, 9, 0, 7); c.stroke();
    }
  }
  if (lod >= 2) {
    for (const a of people) {
      if (a.job !== 'water') continue;
      const d = D.get(a.id); if (!d) continue;
      c.strokeStyle = a.wc ? '#78d0ea' : 'rgba(89,179,207,.65)'; c.lineWidth = px(1.8);
      c.beginPath(); c.arc(d.x, d.y, px(6), 0, 7); c.stroke();
    }
  }
}
function drawWaterLensLabels(c, W0, { W, H, k, ox, oy, dpr, lod, placed, hitPlaced }) {
  c.font = `600 ${10.5 * dpr}px Inter, system-ui, sans-serif`; c.textAlign = 'center';
  for (const g of W0.groups) {
    if (!g.home) continue;
    const sx = g.home.x * k + ox, sy = g.home.y * k + oy + 16 * dpr;
    if (sx < 30 * dpr || sx > W - 30 * dpr || sy < 20 * dpr || sy > H - 20 * dpr) continue;
    let txt, col;
    if (!g.wsrc || g.thirst) { txt = 'нет воды'; col = '#e56156'; }
    else if (g.dirty > 0.35) { txt = `грязная вода${lod >= 2 ? ` · ${Math.round(g.wd)} ш.` : ''}`; col = '#e2a34f'; }
    else {
      const knd = g.wsrc.kind === 'well' ? 'колодец' : g.wsrc.kind === 'spring' ? 'родник' : 'река';
      txt = lod >= 2 ? `${knd} · ${Math.round(g.wd)} ш.${g.wNeed ? ` · носят ${g.wNeed}` : ''}` : knd;
      col = g.wd > 120 ? '#e2a34f' : '#59b3cf';
    }
    const tw = c.measureText(txt).width + 10 * dpr, th = 16 * dpr;
    const x1 = sx - tw / 2, y1 = sy - th / 2, x2 = sx + tw / 2, y2 = sy + th / 2;
    if (hitPlaced(x1, y1, x2, y2, 2 * dpr)) continue;
    placed.push({ x1, y1, x2, y2 });
    drawPillRect(c, x1, y1, tw, th, 6 * dpr);
    c.fillStyle = 'rgba(10,20,32,.86)'; c.fill();
    c.strokeStyle = col; c.lineWidth = 1 * dpr; c.stroke();
    c.fillStyle = col; c.fillText(txt, sx, sy + 3.5 * dpr);
  }
}
function drawTradeLensWorld(c, W0, px, now, lod, cen, people) {
  const offset = reduce ? 0 : -(now / 70) % 24;
  for (const r of Object.values(W0.routes || {})) {
    const A = W0._g.get(r.a), B = W0._g.get(r.b);
    const p1 = (A && A.home) || { x: r.x1, y: r.y1 }, p2 = (B && B.home) || { x: r.x2, y: r.y2 };
    if (!p1 || !p2) continue;
    const w = Math.min(5.2, 1.4 + Math.log2(1 + (r.n || 1)) * 0.9);
    c.strokeStyle = 'rgba(222,179,102,.28)'; c.lineWidth = px(w + 3.2); c.lineCap = 'round';
    drawQuadArc(c, p1.x, p1.y, p2.x, p2.y, 0.14); c.stroke();
    c.strokeStyle = '#deb366'; c.lineWidth = px(w);
    c.setLineDash([px(8), px(6)]); c.lineDashOffset = px(offset);
    drawQuadArc(c, p1.x, p1.y, p2.x, p2.y, 0.14); c.stroke();
    c.setLineDash([]); c.lineDashOffset = 0;
  }
  for (const g of W0.groups) {
    if (!g.home) continue;
    if (g.coin) {
      c.strokeStyle = 'rgba(227,194,90,.85)'; c.lineWidth = px(2.2);
      c.beginPath(); c.arc(g.home.x, g.home.y, 17, 0, 7); c.stroke();
    }
    if (lod >= 2 && g.workshop) {
      c.strokeStyle = '#7ac087'; c.lineWidth = px(1.8);
      c.beginPath(); c.arc(g.workshop.x, g.workshop.y, 13, 0, 7); c.stroke();
    }
  }
  for (const a of people) {
    if (!a.car) continue;
    const d = D.get(a.id), g = W0._g.get(a.group), toG = W0._g.get(a.car.to);
    const dest = a.car.phase === 'go' ? (toG && toG.home) : (g && g.home);
    if (!d) continue;
    if (dest) {
      c.strokeStyle = 'rgba(122,192,135,.8)'; c.lineWidth = px(1.6); c.setLineDash([px(4), px(4)]);
      c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(dest.x, dest.y); c.stroke(); c.setLineDash([]);
    }
    c.strokeStyle = '#f5eee2'; c.lineWidth = px(2);
    c.beginPath(); c.arc(d.x, d.y, px(8), 0, 7); c.stroke();
  }
}
function drawTradeLensLabels(c, W0, { W, H, k, ox, oy, dpr, people, placed, hitPlaced }) {
  c.font = `600 ${10 * dpr}px Inter, system-ui, sans-serif`; c.textAlign = 'center';
  for (const a of people) {
    if (!a.car) continue;
    const d = D.get(a.id); if (!d) continue;
    const sx = d.x * k + ox, sy = d.y * k + oy - 12 * dpr;
    if (sx < 24 * dpr || sx > W - 24 * dpr || sy < 18 * dpr || sy > H - 18 * dpr) continue;
    const good = GOOD_RU[a.car.phase === 'go' ? a.car.x : a.car.y] || 'груз';
    const txt = `караван · ${good}`, tw = c.measureText(txt).width + 10 * dpr, th = 15 * dpr;
    const x1 = sx - tw / 2, y1 = sy - th / 2, x2 = sx + tw / 2, y2 = sy + th / 2;
    if (hitPlaced(x1, y1, x2, y2, 2 * dpr)) continue;
    placed.push({ x1, y1, x2, y2 });
    drawPillRect(c, x1, y1, tw, th, 6 * dpr);
    c.fillStyle = 'rgba(12,19,30,.88)'; c.fill();
    c.strokeStyle = '#7ac087'; c.lineWidth = 1 * dpr; c.stroke();
    c.fillStyle = '#f5eee2'; c.fillText(txt, sx, sy + 3.5 * dpr);
  }
}
function drawRealmDetailsWorld(c, W0, px) {
  for (const g of W0.groups) {
    if (!g.home || g.land !== 'private') continue;
    for (const f of g.fields || []) {
      if (!f.owner) continue;
      const ownA = W0._a.get(f.owner);
      const lh = ownA && ownA.lin ? (ownA.lin * 67) % 360 : g.hue;
      c.strokeStyle = hueC(lh, .95, 10); c.lineWidth = px(2);
      if (f.strip?.points?.length >= 3 && typeof traceFieldPoly === 'function') {
        traceFieldPoly(c, f.strip.points, f.x, f.y, -0.5); c.stroke();
      } else c.strokeRect(f.x - 9.5, f.y - 7.5, 19, 15);
    }
  }
}
function drawBondsLensWorld(c, W0, px, lod, cen, people, selA) {
  if (!selA && lod === 1) {
    for (const [kStr, n] of Object.entries(W0.kinTies || {})) {
      if (!n) continue;
      const [p, q] = kStr.split('|'), a = cen.get(+p), b = cen.get(+q); if (!a || !b) continue;
      c.strokeStyle = `rgba(222,179,102,${Math.min(.85, .28 + n * .12)})`;
      c.lineWidth = px(Math.min(4.2, 1.1 + n * 0.45));
      drawQuadArc(c, a.x, a.y, b.x, b.y, -0.15); c.stroke();
    }
    for (const al of W0.alliances || []) {
      const a = cen.get(al.a), b = cen.get(al.b); if (!a || !b) continue;
      c.strokeStyle = 'rgba(89,179,207,.88)'; c.lineWidth = px(2.4);
      drawQuadArc(c, a.x, a.y, b.x, b.y, 0.15); c.stroke();
    }
    for (const [kStr, h] of Object.entries(W0.hostility || {})) {
      if (h < 0.35) continue;
      const [p, q] = kStr.split('|'), a = cen.get(+p), b = cen.get(+q); if (!a || !b) continue;
      c.strokeStyle = `rgba(229,97,86,${Math.min(.92, .35 + h * .55)})`;
      c.lineWidth = px(1.3 + h * 1.6);
      drawQuadArc(c, a.x, a.y, b.x, b.y, 0.24); c.stroke();
    }
    for (const g of W0.groups) {
      const lord = g.lord && W0._g.get(g.lord);
      if (!g.home || !lord || !lord.home) continue;
      c.strokeStyle = 'rgba(245,238,226,.7)'; c.lineWidth = px(1.8); c.setLineDash([px(3), px(4)]);
      drawQuadArc(c, g.home.x, g.home.y, lord.home.x, lord.home.y, -0.22); c.stroke(); c.setLineDash([]);
    }
    return;
  }
  if (!selA && lod >= 2) {
    const half = 520 / view.z, x0 = view.x - half, x1 = view.x + half, y0 = view.y - half, y1 = view.y + half;
    const seen = new Set(), pairs = [];
    for (const a of people) {
      if (!a.bonds) continue;
      const d1 = D.get(a.id); if (!d1 || d1.x < x0 || d1.x > x1 || d1.y < y0 || d1.y > y1) continue;
      for (const [oidStr, b] of Object.entries(a.bonds)) {
        const oid = +oidStr, lo = Math.min(a.id, oid), hi = Math.max(a.id, oid), pk = lo * 1e6 + hi;
        if (seen.has(pk)) continue;
        const d2 = D.get(oid); if (!d2) continue;
        seen.add(pk);
        pairs.push({ d1, d2, kind: b[0], w: b[2] || 0.5 });
      }
    }
    pairs.sort((x, y) => y.w - x.w);
    for (const p of pairs.slice(0, 60)) {
      const st = BOND_STYLE[p.kind] || { col: '#59b3cf', w: 1.5, dash: [] };
      c.strokeStyle = st.col; c.globalAlpha = 0.78; c.lineWidth = px(st.w);
      c.setLineDash(st.dash.map(v => px(v)));
      drawQuadArc(c, p.d1.x, p.d1.y, p.d2.x, p.d2.y, (p.kind === 'enemy' || p.kind === 'rival') ? -0.18 : 0.16);
      c.stroke();
    }
    c.setLineDash([]); c.globalAlpha = 1;
  }
}
function drawSelectedBonds(c, W0, a, px, strong) {
  const d = D.get(a.id); if (!d) return [];
  const drawn = new Set(), tags = [];
  const drawTie = (oid, col, w, dash, bend, label) => {
    const o = D.get(oid); if (!o || drawn.has(oid)) return;
    drawn.add(oid);
    c.save();
    c.strokeStyle = col; c.globalAlpha = strong ? 0.94 : 0.76;
    c.lineWidth = px(w * (strong ? 1.25 : 1));
    if (dash.length) c.setLineDash(dash.map(v => px(v)));
    const mid = drawQuadArc(c, d.x, d.y, o.x, o.y, bend);
    c.stroke();
    c.setLineDash([]);
    c.beginPath(); c.arc(o.x, o.y, px(5.5), 0, 7); c.lineWidth = px(1.6); c.stroke();
    c.restore();
    if (label) tags.push({ x: o.x, y: o.y, text: label, col, mx: mid.cx, my: mid.cy });
  };
  let idx = 0;
  for (const [oidStr, b] of Object.entries(a.bonds || {})) {
    const oid = +oidStr, other = W0._a.get(oid), st = BOND_STYLE[b[0]] || { col: '#59b3cf', label: 'связь', w: 1.7, dash: [] };
    const bend = (idx++ % 2 === 0 ? 1 : -1) * (0.16 + (idx % 3) * 0.05);
    const lbl = other ? `${SIM.bondLabel ? SIM.bondLabel(a, other, b[0]) : st.label}` : st.label;
    drawTie(oid, st.col, st.w, st.dash, bend, lbl);
  }
  if (a.spouse) { const sp = W0._a.get(a.spouse); drawTie(a.spouse, '#e67ea3', 2.0, [], 0.14, sp && sp.sex === 'f' ? 'жена' : 'муж'); }
  if (a.mother) drawTie(a.mother, '#deb366', 1.5, [3, 3], -0.18, 'мать');
  if (a.father) drawTie(a.father, '#deb366', 1.5, [3, 3], 0.18, 'отец');
  for (const o of W0.agents) if ((o.mother === a.id || o.father === a.id) && drawn.size < 14) drawTie(o.id, '#deb366', 1.4, [3, 3], 0.15, o.sex === 'f' ? 'дочь' : 'сын');
  const rel = Object.entries(a.trust || {}).filter(([id]) => D.has(+id) && !drawn.has(+id)).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, strong ? 8 : 5);
  for (const [oidStr, v] of rel) {
    if (Math.abs(v) < 0.22) continue;
    const col = v > 0 ? '#59b3cf' : '#e56156';
    drawTie(+oidStr, col, 1.1 + Math.abs(v) * 1.4, [4, 4], v > 0 ? 0.12 : -0.14, strong ? (v > 0 ? 'доверяет' : 'вражда') : '');
  }
  return tags;
}
function drawCrest(c, cx, cy, sz, col, pattern, dpr) {
  const hw = sz * 0.48, hh = sz * 0.56;
  c.save();
  c.beginPath();
  c.moveTo(cx - hw, cy - hh * 0.85);
  c.lineTo(cx + hw, cy - hh * 0.85);
  c.lineTo(cx + hw, cy + hh * 0.1);
  c.quadraticCurveTo(cx + hw, cy + hh * 0.78, cx, cy + hh);
  c.quadraticCurveTo(cx - hw, cy + hh * 0.78, cx - hw, cy + hh * 0.1);
  c.closePath();
  c.fillStyle = col; c.fill();
  c.save(); c.clip();
  c.fillStyle = 'rgba(245,238,226,.78)'; c.strokeStyle = 'rgba(245,238,226,.78)'; c.lineWidth = 1.2 * dpr;
  if (pattern === 'stripes') {
    c.fillRect(cx - hw, cy - hh * 0.25, hw * 2, hh * 0.24);
    c.fillRect(cx - hw, cy + hh * 0.22, hw * 2, hh * 0.22);
  } else if (pattern === 'circles') {
    c.beginPath(); c.arc(cx, cy - hh * 0.05, hw * 0.45, 0, 7); c.stroke();
  } else if (pattern === 'zigzag') {
    c.beginPath(); c.moveTo(cx - hw, cy + hh * 0.1); c.lineTo(cx - hw * 0.35, cy - hh * 0.25); c.lineTo(cx + hw * 0.35, cy + hh * 0.2); c.lineTo(cx + hw, cy - hh * 0.15); c.stroke();
  } else if (pattern === 'cross') {
    c.fillRect(cx - hw * 0.18, cy - hh, hw * 0.36, hh * 2);
    c.fillRect(cx - hw, cy - hh * 0.2, hw * 2, hh * 0.32);
  } else if (pattern === 'dots') {
    for (const [dx, dy] of [[-0.35, -0.25], [0.35, -0.25], [0, 0.28]]) {
      c.beginPath(); c.arc(cx + hw * dx, cy + hh * dy, 1.3 * dpr, 0, 7); c.fill();
    }
  }
  c.restore();
  c.strokeStyle = 'rgba(222,179,102,.9)'; c.lineWidth = 1.1 * dpr; c.stroke();
  c.restore();
}
function drawVillageBanners(c, W0, { W, H, k, ox, oy, dpr, lod, fgs, selA, placed, hitPlaced }) {
  const capitals = new Set((W0.states || []).map(st => st.capital).filter(Boolean));
  const ranked = W0.groups.slice().sort((a, b) => {
    const fa = (fgs && fgs.has(a.id)) ? 1 : 0, fb = (fgs && fgs.has(b.id)) ? 1 : 0;
    if (fa !== fb) return fb - fa;
    const sa = (selA && selA.group === a.id) || followVillage === a.id ? 1 : 0;
    const sb = (selA && selA.group === b.id) || followVillage === b.id ? 1 : 0;
    if (sa !== sb) return sb - sa;
    const ca = capitals.has(a.id) ? 1 : 0, cb = capitals.has(b.id) ? 1 : 0;
    if (ca !== cb) return cb - ca;
    const ha = a.home ? 1 : 0, hb = b.home ? 1 : 0;
    if (ha !== hb) return hb - ha;
    return b.members.length - a.members.length;
  });
  const narrow = plate.clientWidth < 500;
  const fullLimit = lod >= 2 ? 16 : (narrow ? 3 : 6);
  const compactLimit = lod >= 2 ? 24 : (narrow ? 5 : 11);
  let idx = 0;
  for (const g of ranked) {
    const anchor = g.home ? { x: g.home.x, y: g.home.y } : D.get(g.leader);
    if (!anchor) continue;
    const ax = anchor.x * k + ox, ay = anchor.y * k + oy;
    if (ax < -20 * dpr || ax > W + 20 * dpr || ay < -20 * dpr || ay > H + 20 * dpr) continue;
    const col = (g.cult && SIM.COLOR_HEX[g.cult.color]) || hueC(g.hue, 1);
    const pat = (g.cult && g.cult.pattern) || 'circles';
    const isFocus = (fgs && fgs.has(g.id)) || (selA && selA.group === g.id) || followVillage === g.id;
    const rt = g.home && g.members.length >= 5 && RC.get(g.id) ? SHORT[RC.get(g.id).type] || '' : '';
    const wantFull = (idx < fullLimit || isFocus) && (g.home || isFocus);
    const wantCompact = !wantFull && (idx < compactLimit || lod >= 2);
    idx++;

    const drawPin = () => {
      c.save();
      c.beginPath(); c.arc(ax, ay, 5 * dpr, 0, 7);
      c.fillStyle = col; c.fill();
      c.strokeStyle = '#deb366'; c.lineWidth = 1.5 * dpr; c.stroke();
      c.restore();
    };
    if (!wantFull && !wantCompact) { drawPin(); continue; }

    const crestSz = (wantFull ? 14 : 10.5) * dpr;
    const nameFont = wantFull ? `600 ${12 * dpr}px "Source Serif 4", Georgia, serif` : `500 ${11 * dpr}px "Source Serif 4", Georgia, serif`;
    const subFont = `400 ${9.8 * dpr}px Inter, system-ui, sans-serif`;
    c.font = nameFont;
    const nameW = c.measureText(g.name).width;
    const subTxt = wantFull ? [rt, `${g.members.length}`].filter(Boolean).join(' · ') : '';
    c.font = subFont;
    const subW = subTxt ? c.measureText(subTxt).width : 0;
    const fObj = g.faith && W0.faiths && W0.faiths[g.faith];
    const rightIconsW = (g.coin ? 11 : 0) + (g.dynasty ? 11 : 0) + (fObj ? 9 : 0);
    const padX = (wantFull ? 8 : 6) * dpr;
    const bw = Math.max(nameW, subW) + crestSz + padX * 2.4 + rightIconsW * dpr;
    const bh = (wantFull && subTxt ? 30 : 21) * dpr;

    const baseY = ay - (g.home ? 18 : 14) * dpr - bh / 2;
    const tries = [
      [ax, baseY],
      [ax, baseY - bh - 4 * dpr],
      [ax, ay + 16 * dpr + bh / 2],
      [ax - bw * 0.55, baseY],
      [ax + bw * 0.55, baseY]
    ];
    let chosen = null;
    for (const [cx, cy] of tries) {
      const x1 = cx - bw / 2, y1 = cy - bh / 2, x2 = cx + bw / 2, y2 = cy + bh / 2;
      if (x1 < 8 * dpr || x2 > W - 8 * dpr || y1 < 56 * dpr || y2 > H - 72 * dpr) continue;
      if (!hitPlaced(x1, y1, x2, y2, 4 * dpr)) { chosen = { cx, cy, x1, y1, x2, y2 }; break; }
    }
    if (!chosen) { drawPin(); continue; }
    placed.push({ x1: chosen.x1, y1: chosen.y1, x2: chosen.x2, y2: chosen.y2 });

    if (Math.hypot(chosen.cx - ax, chosen.cy - ay) > bh * 0.7) {
      c.strokeStyle = 'rgba(222,179,102,.48)'; c.lineWidth = 1 * dpr;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(chosen.cx, chosen.y2 > ay ? chosen.y1 : chosen.y2); c.stroke();
    }
    drawPillRect(c, chosen.x1, chosen.y1, bw, bh, (wantFull ? 8 : 7) * dpr);
    c.fillStyle = isFocus ? 'rgba(24,38,56,.95)' : (C.dark ? 'rgba(13,22,34,.88)' : 'rgba(248,243,234,.92)');
    c.fill();
    c.strokeStyle = isFocus ? '#deb366' : (capitals.has(g.id) ? 'rgba(222,179,102,.88)' : 'rgba(201,163,97,.48)');
    c.lineWidth = (isFocus || capitals.has(g.id) ? 1.5 : 1) * dpr;
    c.stroke();

    const crestX = chosen.x1 + padX + crestSz * 0.46;
    drawCrest(c, crestX, chosen.cy, crestSz, col, pat, dpr);

    const tx = crestX + crestSz * 0.56 + 5 * dpr;
    c.textAlign = 'left';
    c.font = nameFont;
    c.fillStyle = C.dark ? '#f5eee2' : '#1b1d1c';
    c.fillText(g.name, tx, subTxt ? chosen.cy - 2 * dpr : chosen.cy + 4 * dpr);
    if (subTxt) {
      c.font = subFont;
      c.fillStyle = C.dark ? '#b6aa95' : '#6b675e';
      c.fillText(subTxt, tx, chosen.cy + 10.5 * dpr);
    }

    let rx = chosen.x2 - padX * 0.7;
    const ry = chosen.cy;
    if (fObj) {
      c.fillStyle = hueC(fObj.hue, 1);
      c.beginPath(); c.arc(rx - 3 * dpr, ry, 3 * dpr, 0, 7); c.fill();
      rx -= 9 * dpr;
    }
    if (g.coin) {
      c.fillStyle = '#e3c25a';
      c.beginPath(); c.arc(rx - 4 * dpr, ry, 3.8 * dpr, 0, 7); c.fill();
      c.strokeStyle = '#7c5d14'; c.lineWidth = 0.9 * dpr;
      c.beginPath(); c.arc(rx - 4 * dpr, ry, 2 * dpr, 0, 7); c.stroke();
      rx -= 11 * dpr;
    }
    if (g.dynasty) {
      const q = dpr * 0.85, cx = rx - 4 * dpr;
      c.fillStyle = '#e3c25a';
      c.beginPath();
      c.moveTo(cx - 4.5 * q, ry + 3.5 * q); c.lineTo(cx - 4.5 * q, ry - 2.5 * q);
      c.lineTo(cx - 2 * q, ry); c.lineTo(cx, ry - 3.8 * q);
      c.lineTo(cx + 2 * q, ry); c.lineTo(cx + 4.5 * q, ry - 2.5 * q);
      c.lineTo(cx + 4.5 * q, ry + 3.5 * q); c.closePath(); c.fill();
    }
  }
}

