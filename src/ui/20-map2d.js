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
const GOOD_RU = { food: 'зерно', wood: 'лес', stone: 'камень', tools: 'орудия' };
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
function drawLife(c, W0, now) {
  // gardens behind houses
  c.fillStyle = C.dark ? 'rgba(90,140,70,.55)' : 'rgba(120,170,90,.6)';
  for (const g of W0.groups) { if (!g.home) continue; const P = g.plan; for (const h of g.houses) { if (h.ruined) continue; let ox = 0, oy = 7; if (P) { const side = Math.sign((h.x - g.home.x) * -P.uy + (h.y - g.home.y) * P.ux) || 1; ox = -P.uy * side * 9; oy = P.ux * side * 9; } c.fillRect(h.x + ox - 4, h.y + oy - 3, 8, 6); } }
  // goats
  for (const g of W0.groups) { if (!g.goats || !g.pasture) continue; const k = Math.min(g.goats, 24); for (let i = 0; i < k; i++) { const a = i * 2.4 + g.id, r = 6 + (i * 7) % 22, gx = g.pasture.x + Math.cos(a + now / 9000) * r, gy = g.pasture.y + Math.sin(a + now / 9000) * r * 0.7; c.fillStyle = C.dark ? '#e8e4da' : '#f7f5ef'; c.beginPath(); c.ellipse(gx, gy, 3.2, 2.2, a, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 0.6; c.stroke(); } }
  // fishing boats at sea
  for (const b of fishBoats(W0, now)) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.fillStyle = C.dark ? '#a07a50' : '#7a5530'; c.beginPath(); c.moveTo(-9, -3); c.lineTo(7, -3); c.lineTo(11, 0); c.lineTo(7, 3); c.lineTo(-9, 3); c.closePath(); c.fill(); c.restore(); }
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
// Б9 (Б1 & Б3а): footprints, house kinds (hut/house/long/hall), yard outbuildings, wattle fences, aging/ruins and sites in 2D
function houseFootprint(h) {
  if (h && h.footprint && h.footprint.width && h.footprint.depth) return h.footprint;
  const k = (h && h.kind && SIM.HOUSE_KIND && SIM.HOUSE_KIND[h.kind]) || (SIM.HOUSE_KIND && SIM.HOUSE_KIND.house);
  const fp = k ? k.fp : [10, 10];
  return { width: fp[0], depth: fp[1] + ((h && h.ext) || 0) * 4 };
}
function houseAngle2D(h, g) {
  if (h && h.angle !== undefined) return h.angle;
  if (g && g.plan) return Math.atan2(g.plan.uy || 0, g.plan.ux || 1);
  return 0;
}
function yardBackDir(h) {
  const f = h && (h.frontage || h.entrance);
  if (f) { const dx = h.x - f.x, dy = h.y - f.y, l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l }; }
  const a = (h && h.angle) || 0;
  return { x: -Math.sin(a), y: Math.cos(a) };
}
function drawBuildingSite(st, px, g) {
  if (!st || st.kind === 'palisade' || st.kind === 'field') return;
  const ang = st.angle || 0;
  const { width, depth } = st.footprint || { width: 10, depth: 10 };
  const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
  ctx.save();
  ctx.strokeStyle = C.dark ? '#e4c58e' : '#7b582c';
  ctx.lineWidth = px(1.6);
  ctx.setLineDash(st.phase === 'ground' || st.phase === 'dig' ? [px(3), px(2)] : [px(4), px(2)]);
  if (st.kind === 'bridge' && st.approaches) {
    const [a, b] = st.approaches;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  } else if (st.kind === 'rebuild' && h) {
    const d = yardBackDir(h), side = { x: -d.y, y: d.x }, dir = ((h.gen || 0) + 1) % 2 ? 3.5 : -3.5;
    ctx.translate(h.x + side.x * dir, h.y + side.y * dir); ctx.rotate(houseAngle2D(h, g));
    ctx.fillStyle = C.dark ? 'rgba(222,179,102,.18)' : 'rgba(180,126,52,.18)';
    ctx.fillRect(-width / 2, -depth / 2, width, depth);
    ctx.strokeRect(-width / 2, -depth / 2, width, depth);
  } else if (st.kind === 'mend' && h) {
    const fp = houseFootprint(h);
    ctx.translate(h.x, h.y); ctx.rotate(houseAngle2D(h, g));
    ctx.setLineDash([]);
    // scaffolding along walls & bright roof patch
    ctx.strokeStyle = C.dark ? '#e8cc94' : '#9c6e32'; ctx.lineWidth = px(1.4);
    ctx.strokeRect(-fp.width / 2 - 1.4, -fp.depth / 2 - 1.4, fp.width + 2.8, fp.depth + 2.8);
    ctx.fillStyle = C.dark ? 'rgba(232,200,130,.75)' : 'rgba(218,176,96,.85)';
    ctx.fillRect(-fp.width * 0.25, -fp.depth * 0.22, fp.width * 0.5, fp.depth * 0.36);
  } else if (st.kind === 'extend' && h) {
    const fp = houseFootprint(h), d = yardBackDir(h);
    const ex = h.x + d.x * (fp.depth / 2 + 2), ey = h.y + d.y * (fp.depth / 2 + 2);
    ctx.translate(ex, ey); ctx.rotate(houseAngle2D(h, g));
    ctx.fillStyle = C.dark ? 'rgba(222,179,102,.2)' : 'rgba(180,126,52,.2)';
    ctx.fillRect(-fp.width / 2, -2, fp.width, 4);
    ctx.strokeRect(-fp.width / 2, -2, fp.width, 4);
  } else if (st.kind === 'yardOut' && h && typeof SIM.yardLayout === 'function') {
    const lay = SIM.yardLayout({ ...h, out: { ...(h.out || {}), [st.part]: 1 } });
    if (st.part === 'fence' && lay && lay.fence) {
      ctx.beginPath();
      lay.fence.forEach((pt, i) => i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y));
      ctx.closePath(); ctx.stroke();
    } else {
      const ob = lay && lay.out.find(o => o.kind === st.part);
      if (ob) {
        ctx.translate(ob.x, ob.y); ctx.rotate(ob.angle || 0);
        ctx.strokeRect(-ob.width / 2, -ob.depth / 2, ob.width, ob.depth);
      }
    }
  } else {
    ctx.translate(st.x, st.y); ctx.rotate(ang);
    ctx.fillStyle = C.dark ? 'rgba(222,179,102,.12)' : 'rgba(180,126,52,.12)';
    ctx.fillRect(-width / 2, -depth / 2, width, depth);
    ctx.strokeRect(-width / 2, -depth / 2, width, depth);
  }
  ctx.restore();
  ctx.setLineDash([]);
}
function drawHouse2D(h, g, fill, roof, px) {
  const kind = h.kind || 'house';
  const { width: w, depth: d } = houseFootprint(h);
  const ang = houseAngle2D(h, g);
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.rotate(ang);
  if (h.ruined) {
    if (h.rotted) {
      // collapsed from age: weathered grey-brown timbers
      ctx.fillStyle = C.dark ? 'rgba(118,108,94,.52)' : 'rgba(130,118,100,.48)';
      ctx.fillRect(-w / 2, -d / 2, w, d);
      ctx.strokeStyle = C.dark ? 'rgba(165,152,132,.75)' : 'rgba(105,94,78,.8)';
      ctx.lineWidth = px(1.1); ctx.setLineDash([px(2.5), px(2)]);
      ctx.strokeRect(-w / 2, -d / 2, w, d); ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(-w * 0.36, -d * 0.34); ctx.lineTo(w * 0.36, d * 0.34);
      ctx.moveTo(w * 0.36, -d * 0.34); ctx.lineTo(-w * 0.36, d * 0.34);
      ctx.stroke();
    } else {
      // burned ruin: charred dark shell
      ctx.fillStyle = C.dark ? 'rgba(30,26,24,.82)' : 'rgba(46,40,36,.72)';
      ctx.fillRect(-w / 2, -d / 2, w, d);
      ctx.strokeStyle = C.dark ? 'rgba(110,92,82,.65)' : 'rgba(65,52,44,.8)';
      ctx.lineWidth = px(1.2);
      ctx.strokeRect(-w / 2, -d / 2, w, d);
    }
    ctx.restore();
    return;
  }
  const rot = !!h.rot;
  if (kind === 'hut') {
    // dugout: compact low turf/thatch roof
    ctx.fillStyle = rot ? (C.dark ? '#5a4e3e' : '#736553') : (C.dark ? '#6f6548' : '#8a7e5c');
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.54, d * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.dark ? 'rgba(28,24,18,.75)' : 'rgba(55,46,32,.7)';
    ctx.lineWidth = px(1); ctx.stroke();
    ctx.strokeStyle = C.dark ? 'rgba(195,180,140,.55)' : 'rgba(60,52,38,.55)';
    ctx.beginPath(); ctx.moveTo(-w * 0.32, 0); ctx.lineTo(w * 0.32, 0); ctx.stroke();
  } else if (kind === 'long') {
    // longhouse: gable end facing the street, ridge along depth (Y)
    const baseCol = rot ? (C.dark ? '#544739' : '#6c5c4b') : roof;
    const litCol = rot ? (C.dark ? '#665748' : '#7f6e5b') : fill;
    ctx.fillStyle = baseCol; ctx.fillRect(-w / 2, -d / 2, w, d);
    ctx.fillStyle = litCol; ctx.globalAlpha *= 0.38; ctx.fillRect(-w / 2, -d / 2, w / 2, d); ctx.globalAlpha = 1;
    ctx.strokeStyle = C.dark ? 'rgba(15,18,24,.8)' : 'rgba(42,32,20,.65)';
    ctx.lineWidth = px(1.1); ctx.strokeRect(-w / 2, -d / 2, w, d);
    // central longitudinal ridge along Y
    ctx.strokeStyle = rot ? 'rgba(40,32,24,.7)' : (C.dark ? 'rgba(240,224,190,.72)' : 'rgba(255,248,232,.78)');
    ctx.lineWidth = px(1.4); ctx.beginPath(); ctx.moveTo(0, -d / 2 + 1); ctx.lineTo(0, d / 2 - 1); ctx.stroke();
    // extension joints if extended
    if (h.ext) {
      ctx.strokeStyle = 'rgba(0,0,0,.32)'; ctx.lineWidth = px(0.9);
      for (let e = 1; e <= h.ext; e++) {
        const yy = d / 2 - e * 4;
        ctx.beginPath(); ctx.moveTo(-w / 2, yy); ctx.lineTo(w / 2, yy); ctx.stroke();
      }
    }
  } else if (kind === 'hall') {
    // chieftain's hall: grand prominent building with brass/gold ridge & double eaves
    const baseCol = rot ? (C.dark ? '#5d4d3c' : '#74614d') : roof;
    ctx.fillStyle = baseCol; ctx.fillRect(-w / 2, -d / 2, w, d);
    ctx.fillStyle = fill; ctx.globalAlpha *= 0.45; ctx.fillRect(-w / 2, -d / 2, w / 2, d); ctx.globalAlpha = 1;
    ctx.strokeStyle = rot ? '#8c7556' : (C.dark ? '#e8c468' : '#a87c1e');
    ctx.lineWidth = px(1.9); ctx.strokeRect(-w / 2, -d / 2, w, d);
    // bright gilded ridge along Y + cross-beams
    ctx.strokeStyle = rot ? '#9c8664' : (C.dark ? '#f6da8a' : '#d6a42b');
    ctx.lineWidth = px(2.1); ctx.beginPath(); ctx.moveTo(0, -d / 2 + 1.2); ctx.lineTo(0, d / 2 - 1.2); ctx.stroke();
    ctx.lineWidth = px(1); ctx.beginPath();
    ctx.moveTo(-w * 0.35, -d * 0.25); ctx.lineTo(w * 0.35, -d * 0.25);
    ctx.moveTo(-w * 0.35, d * 0.25); ctx.lineTo(w * 0.35, d * 0.25);
    ctx.stroke();
  } else {
    // cottage (house) or daub cottage (earth)
    const wallCol = rot ? (C.dark ? '#584b3d' : '#736352') : (h.earth ? (C.dark ? '#a7926e' : '#c4ae82') : fill);
    const roofCol = rot ? (C.dark ? '#4c4034' : '#635546') : (h.earth ? (C.dark ? '#8d7956' : '#a58f64') : roof);
    ctx.fillStyle = roofCol; ctx.fillRect(-w / 2, -d / 2, w, d);
    ctx.fillStyle = wallCol; ctx.globalAlpha *= 0.45; ctx.fillRect(-w / 2, -d / 2, w, d / 2); ctx.globalAlpha = 1;
    ctx.strokeStyle = C.dark ? 'rgba(15,18,24,.75)' : 'rgba(42,32,20,.6)';
    ctx.lineWidth = px(1); ctx.strokeRect(-w / 2, -d / 2, w, d);
    ctx.strokeStyle = rot ? 'rgba(38,30,22,.7)' : (C.dark ? 'rgba(240,224,190,.65)' : 'rgba(255,248,232,.75)');
    ctx.lineWidth = px(1.2); ctx.beginPath(); ctx.moveTo(-w / 2 + 1, 0); ctx.lineTo(w / 2 - 1, 0); ctx.stroke();
  }
  if (rot) {
    // sagging dark crack across roof
    ctx.strokeStyle = C.dark ? 'rgba(18,14,10,.85)' : 'rgba(40,30,20,.8)';
    ctx.lineWidth = px(1.1); ctx.setLineDash([px(2), px(1.5)]);
    ctx.beginPath(); ctx.moveTo(-w * 0.38, -d * 0.28); ctx.lineTo(w * 0.34, d * 0.32); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}
function drawYardDetails2D(h, px, now) {
  if (!h || h.ruined || !h.out || typeof SIM.yardLayout !== 'function') return;
  const lay = SIM.yardLayout(h);
  if (!lay) return;
  // Wattle fence with front street gate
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
  // Outbuildings: store (клеть), barn (хлев), brew (пивоварня)
  for (const o of lay.out || []) {
    ctx.save();
    ctx.translate(o.x, o.y); ctx.rotate(o.angle || 0);
    const w = o.width || 5, d = o.depth || 5;
    if (o.kind === 'store') {
      ctx.fillStyle = C.dark ? '#b6905e' : '#c69e66';
      ctx.fillRect(-w / 2, -d / 2, w, d);
      ctx.strokeStyle = C.dark ? '#4d371e' : '#6c4d29'; ctx.lineWidth = px(0.9);
      ctx.strokeRect(-w / 2, -d / 2, w, d);
      ctx.beginPath(); ctx.moveTo(-w / 2, -d / 2); ctx.lineTo(w / 2, d / 2); ctx.moveTo(w / 2, -d / 2); ctx.lineTo(-w / 2, d / 2); ctx.stroke();
    } else if (o.kind === 'barn') {
      ctx.fillStyle = C.dark ? '#9b8754' : '#bfa76a';
      ctx.fillRect(-w / 2, -d / 2, w, d);
      ctx.strokeStyle = C.dark ? '#4a3d24' : '#6e5c35'; ctx.lineWidth = px(0.9);
      ctx.strokeRect(-w / 2, -d / 2, w, d);
      ctx.beginPath(); ctx.moveTo(-w / 2 + 0.8, 0); ctx.lineTo(w / 2 - 0.8, 0); ctx.stroke();
    } else if (o.kind === 'brew') {
      // brewhouse: warm copper-amber roof, chimney dot, two oak barrels & animated wisps of smoke
      ctx.fillStyle = C.dark ? '#c9783e' : '#b86228';
      ctx.fillRect(-w / 2, -d / 2, w, d);
      ctx.strokeStyle = C.dark ? '#f0c47a' : '#5e2e10'; ctx.lineWidth = px(1.0);
      ctx.strokeRect(-w / 2, -d / 2, w, d);
      // chimney
      ctx.fillStyle = '#3b332e'; ctx.beginPath(); ctx.arc(w * 0.24, -d * 0.22, 1.1, 0, 7); ctx.fill();
      // two barrels outside the front edge
      ctx.fillStyle = C.dark ? '#d9a452' : '#8a541d';
      ctx.beginPath(); ctx.arc(-1.1, -d / 2 - 1.1, 0.9, 0, 7); ctx.arc(1.1, -d / 2 - 1.1, 0.9, 0, 7); ctx.fill();
      // subtle animated smoke puff
      const tt = reduce ? 0 : now / 1200;
      for (let i = 0; i < 2; i++) {
        const p = (tt + i * 0.5 + o.x * 0.03) % 1;
        ctx.fillStyle = rgba(C.dark ? 'rgb(225,215,195)' : 'rgb(110,105,95)', 0.45 * (1 - p));
        ctx.beginPath(); ctx.arc(w * 0.24 + p * 2.5, -d * 0.22 - p * 5, 0.9 + p * 1.4, 0, 7); ctx.fill();
      }
    }
    ctx.restore();
  }
}
function houseGlyph(x, y, sz, fill, roof, dashed, px) {
  ctx.beginPath(); ctx.rect(x - sz / 2, y - sz * .2, sz, sz * .7);
  ctx.moveTo(x - sz * .65, y - sz * .15); ctx.lineTo(x, y - sz * .8); ctx.lineTo(x + sz * .65, y - sz * .15); ctx.closePath();
  if (dashed) { ctx.setLineDash([px(2), px(2)]); ctx.strokeStyle = roof; ctx.lineWidth = px(1); ctx.stroke(); ctx.setLineDash([]); return; }
  ctx.fillStyle = fill; ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - sz * .65, y - sz * .15); ctx.lineTo(x, y - sz * .8); ctx.lineTo(x + sz * .65, y - sz * .15); ctx.closePath(); ctx.fillStyle = roof; ctx.fill();
}
function workshopGlyph(x0, y0, fill, roof, dashed, smoke, px, now) {
  ctx.save(); ctx.translate(x0, y0); ctx.scale(1.3, 1.3); const x = 0, y = 0;
  const done = () => ctx.restore();
  ctx.beginPath(); ctx.rect(x - 9, y - 4, 18, 10); ctx.rect(x + 4, y - 12, 3.5, 7);
  if (dashed) { ctx.setLineDash([px(2), px(2)]); ctx.strokeStyle = roof; ctx.lineWidth = px(1); ctx.stroke(); ctx.setLineDash([]); done(); return; }
  ctx.fillStyle = roof; ctx.fill();
  ctx.fillStyle = fill; ctx.fillRect(x - 7, y - 2, 14, 7);
  ctx.fillStyle = roof; ctx.fillRect(x - 2, y + 1, 4, 5);
  if (smoke) { const t = reduce ? 0 : now / 900; for (let i = 0; i < 3; i++) { const p = (t + i / 3) % 1; ctx.fillStyle = rgba(C.muted, .45 * (1 - p)); ctx.beginPath(); ctx.arc(x + 5.7 + Math.sin(p * 6 + i) * 2, y - 13 - p * 12, 2 + p * 3, 0, 7); ctx.fill(); } }
  done();
}
function granaryGlyph(x0, y0, fill, roof, dashed, px) {
  ctx.save(); ctx.translate(x0, y0); ctx.scale(1.3, 1.3); const x = 0, y = 0;
  ctx.beginPath(); ctx.rect(x - 5, y - 4, 10, 10); ctx.moveTo(x - 6.5, y - 4); ctx.lineTo(x, y - 11); ctx.lineTo(x + 6.5, y - 4); ctx.closePath();
  if (dashed) { ctx.setLineDash([px(2), px(2)]); ctx.strokeStyle = roof; ctx.lineWidth = px(1); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); return; }
  ctx.fillStyle = fill; ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 6.5, y - 4); ctx.lineTo(x, y - 11); ctx.lineTo(x + 6.5, y - 4); ctx.closePath(); ctx.fillStyle = roof; ctx.fill();
  ctx.strokeStyle = roof; ctx.lineWidth = px(1); ctx.beginPath(); ctx.moveTo(x - 5, y + 1); ctx.lineTo(x + 5, y + 1); ctx.stroke();
  ctx.restore();
}
function quarryGlyph(x, y, px) {
  const c1 = C.dark ? '#6b6a60' : '#a39d8f', c2 = C.dark ? '#8a887c' : '#c4beb0';
  for (const [dx, dy, r, c] of [[-5, 3, 4.5, c1], [3, 4, 3.8, c2], [0, -2, 4, c2], [6, -3, 3, c1]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, 7); ctx.fill(); }
  ctx.strokeStyle = rgba(C.ink, .4); ctx.lineWidth = px(1); ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.stroke();
}
function fieldGlyph(f, col, edge, winter, px) {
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
  if (tracked && !directedCamera()) { vt.x = tracked.x; vt.y = tracked.y; vt.z = Math.max(vt.z, 2.2); }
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
  drawWater(ctx, S); drawNet(ctx, S, 1, true); drawBoats(ctx, S); drawLife(ctx, S, now);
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
    if (g.site && g.site.kind === 'field') { ctx.setLineDash([px(3), px(2)]); ctx.strokeStyle = hueC(g.hue, .9); ctx.lineWidth = px(1.2); ctx.strokeRect(g.site.x - 9, g.site.y - 7, 18, 14); ctx.setLineDash([]); }
    ctx.globalAlpha = 1;
  }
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
    const fill = hueC(g.hue, 1, C.dark ? -6 : 12), roof = hueC(g.hue, 1, C.dark ? -22 : -14);
    if (g.stoneCell !== null && g.stoneCell !== undefined && (g.workshop || g.stone > 0.5)) quarryGlyph((g.stoneCell % 50) * 20 + 10, Math.floor(g.stoneCell / 50) * 20 + 10, px);
    if (showYards) for (const hh of g.houses) drawYardDetails2D(hh, px, now);
    for (const hh of g.houses) drawHouse2D(hh, g, fill, roof, px);
    if (g.granary) granaryGlyph(g.granary.x, g.granary.y, fill, roof, false, px);
    if (g.shrine) { const f = S.faiths && S.faiths[g.faith], fc = f ? hueC(f.hue, 1, -4) : roof, x0 = g.shrine.x, y0 = g.shrine.y; ctx.fillStyle = fc; ctx.beginPath(); ctx.moveTo(x0 - 7, y0 + 5); ctx.lineTo(x0 + 7, y0 + 5); ctx.lineTo(x0 + 4, y0 - 1); ctx.lineTo(x0 + 2, y0 - 1); ctx.lineTo(x0, y0 - 9); ctx.lineTo(x0 - 2, y0 - 1); ctx.lineTo(x0 - 4, y0 - 1); ctx.closePath(); ctx.fill(); }
    if (g.workshop) workshopGlyph(g.workshop.x, g.workshop.y, fill, roof, false, g.members.some(id => { const m = S._a.get(id); return m && m.job === 'craft'; }), px, now);
    ctx.globalAlpha = 1;
  }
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
  // small children play by their parents' house
  for (const k of !detailed || dailyNight > 0.85 ? [] : S.kids || []) {
    const c = S._a.get(k.mo) || S._a.get(k.fa), g = c && c.group && S._g.get(c.group);
    const h = g && g.home && c.house && g.houses.find(x => x.id === c.house); if (!h) continue;
    const s = (k.t * 7 + (k.mo || 0)) % 17, ox = (s % 9) - 4, oy = 7 + (s % 4);
    ctx.globalAlpha = who ? .3 : .9; ctx.fillStyle = hueC(g.hue, 1, 12);
    ctx.beginPath(); ctx.arc(h.x + ox, h.y + oy, px(base * .55), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const selA = detailed && sel && S._a.get(sel);
  const selBondTags = selA ? drawSelectedBonds(ctx, S, selA, px, mapLens === 'bonds') : [];
  for (const a of people) {
    const d = D.get(a.id), g = a.group && S._g.get(a.group), r = px(base * (1 + 1.3 * a.status / (a.status + 10)));
    ctx.globalAlpha = who && !who.has(a.id) ? .3 : 1;
    ctx.fillStyle = g ? hueC(g.hue, 1, (a.energy - .5) * 16) : rgba(C.muted, .85);
    ctx.beginPath(); ctx.arc(d.x, d.y, r, 0, 7); ctx.fill();
    if (a.res > .6) { ctx.strokeStyle = C.red; ctx.lineWidth = px(1); ctx.stroke(); }
    if (a.job === 'water' && a.wc) { ctx.fillStyle = C.dark ? '#6ab0e0' : '#3d86c6'; ctx.fillRect(d.x - px(2.5), d.y - r - px(6), px(5), px(4)); }
    if (a.load > 0.3) { ctx.fillStyle = a.lk === 'wood' ? (C.dark ? '#b07a45' : '#8a5a2b') : a.lk === 'stone' ? (C.dark ? '#a8adb5' : '#7d8590') : (C.dark ? '#d6b04e' : '#c79a2e'); ctx.fillRect(d.x - px(2.5), d.y - r - px(6), px(5), px(4)); }
    if (a.bond) { const q = r + px(2.2); ctx.strokeStyle = C.ink; ctx.lineWidth = px(1.2); ctx.strokeRect(d.x - q, d.y - q, q * 2, q * 2); }
    if (a.role === 'leader') { ctx.strokeStyle = C.ink; ctx.lineWidth = px(1.3); ctx.beginPath(); ctx.arc(d.x, d.y, r + px(2.6), 0, 7); ctx.stroke(); }
    if (who && who.has(a.id)) { const p = reduce ? .5 : (Math.sin(now / 260) + 1) / 2; ctx.strokeStyle = typeColor(focusEv.type, .9); ctx.lineWidth = px(2); ctx.beginPath(); ctx.arc(d.x, d.y, r + px(5 + 4 * p), 0, 7); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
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
    ctx.fillStyle = GC[a.car.phase === 'go' ? a.car.x : a.car.y]; ctx.fillRect(cx - 4.5, cy - 6.5, 9, 3.5);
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
      c.strokeRect(f.x - 9.5, f.y - 7.5, 19, 15);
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

