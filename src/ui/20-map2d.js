/* ---------- Stage Г: Royal Cartographic 2D Atlas (concept-2d-atlas.jpg) ---------- */
const tc = k => TC[k][C.dark ? 1 : 0];
let atlasH2D = null, atlasHSeed = null, atlasBaseCache = new Map();

function getAtlasHeights2D(W0) {
  if (atlasHSeed === W0.seed && atlasH2D) return atlasH2D;
  if (typeof buildHeights === 'function') {
    atlasH2D = buildHeights(W0);
    atlasHSeed = W0.seed;
    return atlasH2D;
  }
  return null;
}

function drawCompassRose2D(c, cx, cy, R, alpha = 0.72) {
  c.save();
  c.translate(cx, cy);
  c.globalAlpha = alpha;
  const goldHi = C.dark ? '#e5c178' : '#9c742c';
  const goldLo = C.dark ? '#7a5d28' : '#634718';
  const ringCol = C.dark ? 'rgba(222,179,102,.32)' : 'rgba(130,96,38,.36)';

  // Outer & inner graduated brass circles
  c.strokeStyle = ringCol;
  c.lineWidth = Math.max(1, R * 0.025);
  c.beginPath(); c.arc(0, 0, R * 0.62, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.arc(0, 0, R * 0.54, 0, Math.PI * 2); c.stroke();

  // Minor diagonal points (NE, SE, SW, NW)
  const drawStar = (angles, len, wid) => {
    for (const a of angles) {
      c.save(); c.rotate(a);
      // Light half
      c.beginPath(); c.moveTo(0, -len); c.lineTo(wid, 0); c.lineTo(0, 0); c.closePath();
      c.fillStyle = goldHi; c.fill();
      // Shaded half
      c.beginPath(); c.moveTo(0, -len); c.lineTo(-wid, 0); c.lineTo(0, 0); c.closePath();
      c.fillStyle = goldLo; c.fill();
      c.restore();
    }
  };
  drawStar([Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75], R * 0.66, R * 0.11);
  drawStar([0, Math.PI * 0.5, Math.PI, Math.PI * 1.5], R, R * 0.16);

  // Subtle North fleur tip & brass center pin
  c.beginPath(); c.arc(0, -R * 1.12, R * 0.055, 0, Math.PI * 2);
  c.fillStyle = goldHi; c.fill();
  c.beginPath(); c.arc(0, 0, R * 0.09, 0, Math.PI * 2);
  c.fillStyle = C.dark ? '#112236' : '#f4ecd8'; c.fill();
  c.strokeStyle = goldHi; c.lineWidth = Math.max(1, R * 0.03); c.stroke();
  c.restore();
}

function drawOceanBackdrop2D(c, W, H, k, ox, oy, dpr) {
  // Deep royal sapphire ocean filling the entire widescreen viewport seamlessly (no square border!)
  const gr = c.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.12, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
  if (C.dark) {
    gr.addColorStop(0, '#164266');
    gr.addColorStop(0.52, '#10314e');
    gr.addColorStop(1, '#091b2e');
  } else {
    gr.addColorStop(0, '#c8dfec');
    gr.addColorStop(0.6, '#b0cde0');
    gr.addColorStop(1, '#93b6cc');
  }
  c.fillStyle = gr;
  c.fillRect(0, 0, W, H);

  // Subtle golden portolan rhumb lines radiating from open-sea cartographic hubs (concept-2d-atlas.jpg)
  const hubs = [
    [ox + 95 * k, oy + 760 * k],
    [ox + 95 * k, oy + 220 * k],
    [ox + 915 * k, oy + 280 * k]
  ];
  c.save();
  c.strokeStyle = C.dark ? 'rgba(222,179,102,.105)' : 'rgba(128,96,42,.13)';
  c.lineWidth = 1 * dpr;
  const maxR = Math.hypot(W, H) * 1.25;
  for (let h = 0; h < 2; h++) {
    const [hx, hy] = hubs[h];
    const nRays = h === 0 ? 16 : 8;
    c.beginPath();
    for (let i = 0; i < nRays; i++) {
      const a = (i / nRays) * Math.PI * 2;
      c.moveTo(hx, hy);
      c.lineTo(hx + Math.cos(a) * maxR, hy + Math.sin(a) * maxR);
    }
    c.stroke();
  }
  c.restore();
}

function drawAtlasTree2D(c, x, y, sc, isLeaf, season, winter, shadowCol) {
  // Hand-illustrated miniature medieval conifer / deciduous tree with soft SE drop shadow!
  const h = sc * (isLeaf ? 6.8 : 9.2);
  const w = sc * (isLeaf ? 4.4 : 4.2);
  // Soft ground shadow to south-east
  c.fillStyle = shadowCol;
  c.beginPath();
  c.ellipse(x + w * 0.42, y + 0.6, w * 0.85, w * 0.42, 0.25, 0, Math.PI * 2);
  c.fill();

  if (isLeaf) {
    const cLit = winter ? '#cfdbe2' : season === 3 ? '#d8a63c' : season === 1 ? '#78a848' : '#658c3c';
    const cShd = winter ? '#8ca0ae' : season === 3 ? '#9a6424' : season === 1 ? '#4a722c' : '#3d5e26';
    c.fillStyle = '#4e3a24';
    c.fillRect(x - sc * 0.45, y - h * 0.35, sc * 0.9, h * 0.40);
    c.fillStyle = cShd;
    c.beginPath(); c.arc(x + w * 0.14, y - h * 0.56, w * 0.78, 0, Math.PI * 2); c.fill();
    c.fillStyle = cLit;
    c.beginPath(); c.arc(x - w * 0.16, y - h * 0.64, w * 0.72, 0, Math.PI * 2); c.fill();
  } else {
    const cLit = winter ? '#94b2bc' : season === 3 ? '#3b6a38' : '#3c6e38';
    const cShd = winter ? '#53707c' : season === 3 ? '#224626' : '#1f4424';
    // Trunk
    c.fillStyle = '#483420';
    c.fillRect(x - sc * 0.4, y - h * 0.22, sc * 0.8, h * 0.28);
    // Two-tier layered northern pine silhouette (sunlit NW half + shaded SE half!)
    for (let tier = 0; tier < 2; tier++) {
      const ty0 = y - h * (0.16 + tier * 0.32);
      const tyTop = y - h * (0.68 + tier * 0.34);
      const tw = w * (tier === 0 ? 1.0 : 0.76);
      // Left (sunlit NW) half
      c.fillStyle = cLit;
      c.beginPath(); c.moveTo(x, tyTop); c.lineTo(x - tw, ty0); c.lineTo(x, ty0 + 0.5); c.closePath(); c.fill();
      // Right (shaded SE) half
      c.fillStyle = cShd;
      c.beginPath(); c.moveTo(x, tyTop); c.lineTo(x + tw, ty0); c.lineTo(x, ty0 + 0.5); c.closePath(); c.fill();
    }
    if (winter) {
      c.fillStyle = 'rgba(232,240,246,.82)';
      c.beginPath(); c.moveTo(x, y - h * 1.02); c.lineTo(x - w * 0.48, y - h * 0.68); c.lineTo(x + w * 0.42, y - h * 0.68); c.closePath(); c.fill();
    }
  }
}

function paintTerrain(res, W0 = S, out = terr) {
  out.width = out.height = res;
  const t = out.getContext('2d');
  const season = SIM.seasonOf(W0.tick, W0.climate), winter = season === 0, spring = season === 1, autumn = season === 3;
  const Hgrid = getAtlasHeights2D(W0);
  const wy = typeof WATER_Y === 'number' ? WATER_Y : -3.6;
  const ter = W0.ter;
  const hasF = Array.isArray(W0.forest) && W0.forest.length === 2500;

  const hAt = (x, z) => {
    if (Hgrid && typeof sampleHGrid === 'function') return sampleHGrid(Hgrid, x, z);
    const ci = Math.min(49, Math.max(0, Math.floor(x / 20))), cj = Math.min(49, Math.max(0, Math.floor(z / 20)));
    const tt = ter[cj * 50 + ci];
    return tt === 's' || tt === 'w' ? -7.6 : tt === 'h' ? 28 : 5;
  };

  // 1. Cached cartographic relief & sunlit hillshade base (224x224 per seed/theme/season -> ~0.3ms on season switch!)
  const baseKey = `${W0.seed}|${C.dark ? 1 : 0}|${season}`;
  let baseCv = atlasBaseCache.get(baseKey);
  if (!baseCv) {
    if (atlasBaseCache.size >= 8) atlasBaseCache.clear();
    const N = 224;
    baseCv = document.createElement('canvas');
    baseCv.width = baseCv.height = N;
    const bctx = baseCv.getContext('2d');
    const img = bctx.createImageData(N, N);
    const d = img.data;

    // Rich royal atlas palette matching concept-2d-atlas.jpg (sunlit warm olive-ochre island in sapphire ocean!)
    const grassRGB = winter ? [206, 218, 224] : autumn ? [168, 152, 86] : spring ? [136, 168, 86] : [132, 158, 82];
    const forestRGB = winter ? [136, 156, 162] : autumn ? [92, 104, 60] : [76, 108, 60];
    const marshRGB = winter ? [162, 176, 180] : [98, 126, 86];
    const hillRGB = winter ? [184, 196, 206] : autumn ? [182, 154, 98] : [178, 158, 104];
    const crestRGB = winter ? [216, 224, 232] : [198, 182, 136];
    const sandRGB = winter ? [200, 202, 196] : [224, 202, 150];
    const shallowRGB = C.dark ? [94, 174, 182] : [138, 198, 208];
    const midSeaRGB = C.dark ? [34, 96, 136] : [156, 198, 218];
    const deepSeaRGB = C.dark ? [18, 56, 88] : [174, 206, 224];
    const foamRGB = C.dark ? [224, 240, 244] : [250, 253, 255];

    // NW directional sun for classical cartographic relief shading
    const lx = -0.74, ly = 0.48, lz = -0.47;
    for (let py = 0; py < N; py++) {
      const wz = (py + 0.5) / N * 1000;
      const fz = wz / 20 - 0.5, j0 = Math.floor(fz), tz = fz - j0;
      for (let px = 0; px < N; px++) {
        const wx = (px + 0.5) / N * 1000;
        const fx = wx / 20 - 0.5, i0 = Math.floor(fx), tx = fx - i0;
        const h = hAt(wx, wz);
        const above = h - wy;

        let r, g, b, a = 255;
        if (above < 0) {
          const dp = Math.min(1, -above / 6.2);
          const dp2 = Math.min(1, Math.max(0, (-above - 2.2) / 5.5));
          r = shallowRGB[0] * (1 - dp) + midSeaRGB[0] * dp;
          g = shallowRGB[1] * (1 - dp) + midSeaRGB[1] * dp;
          b = shallowRGB[2] * (1 - dp) + midSeaRGB[2] * dp;
          r = r * (1 - dp2) + deepSeaRGB[0] * dp2;
          g = g * (1 - dp2) + deepSeaRGB[1] * dp2;
          b = b * (1 - dp2) + deepSeaRGB[2] * dp2;

          if (above > -0.75) {
            const fk = Math.max(0, Math.min(1, 1 - (-above) / 0.75));
            const wave = 0.72 + 0.28 * Math.sin(wx * 0.14 + wz * 0.11);
            const fMix = fk * fk * 0.85 * wave;
            r = r * (1 - fMix) + foamRGB[0] * fMix;
            g = g * (1 - fMix) + foamRGB[1] * fMix;
            b = b * (1 - fMix) + foamRGB[2] * fMix;
          } else if (above > -2.35 && above < -1.85) {
            const ringK = 0.26 * (1 - Math.abs(above + 2.1) / 0.25);
            r = r * (1 - ringK) + foamRGB[0] * ringK;
            g = g * (1 - ringK) + foamRGB[1] * ringK;
            b = b * (1 - ringK) + foamRGB[2] * ringK;
          }
          // Coastal turquoise shoals melt seamlessly to 0 alpha in open sea — zero square canvas seam!
          const edgeD = Math.min(wx, 1000 - wx, wz, 1000 - wz);
          const shelf = Math.max(0, 1 - Math.max(0, (-above - 0.8) / 3.8));
          const edgeFade = Math.min(1, edgeD / 36);
          a = Math.round(255 * Math.pow(shelf, 1.35) * edgeFade);
        } else {
          const w00 = (1 - tx) * (1 - tz), w10 = tx * (1 - tz), w01 = (1 - tx) * tz, w11 = tx * tz;
          let wF = 0, wH = 0, wM = 0, wB = 0, wG = 0;
          const acc = (ci, cj, ww) => {
            const idx = Math.min(49, Math.max(0, cj)) * 50 + Math.min(49, Math.max(0, ci));
            const tt = ter[idx];
            const fs = hasF ? W0.forest[idx] : (tt === 'f' ? 5 : 0);
            if (fs >= 5) wF += ww;
            else if (fs === 4) { wF += ww * 0.45; wG += ww * 0.55; }
            else if (fs === 3) { wF += ww * 0.14; wG += ww * 0.86; }
            else if (tt === 'h') wH += ww;
            else if (tt === 'm') wM += ww;
            else if (tt === 'b') wB += ww;
            else if (tt !== 's' && tt !== 'w') wG += ww;
          };
          acc(i0, j0, w00); acc(i0 + 1, j0, w10); acc(i0, j0 + 1, w01); acc(i0 + 1, j0 + 1, w11);
          const wSum = wF + wH + wM + wB + wG || 1;
          wF /= wSum; wH /= wSum; wM /= wSum; wB /= wSum; wG /= wSum;

          r = grassRGB[0] * wG + forestRGB[0] * wF + marshRGB[0] * wM + hillRGB[0] * wH + sandRGB[0] * wB;
          g = grassRGB[1] * wG + forestRGB[1] * wF + marshRGB[1] * wM + hillRGB[1] * wH + sandRGB[1] * wB;
          b = grassRGB[2] * wG + forestRGB[2] * wF + marshRGB[2] * wM + hillRGB[2] * wH + sandRGB[2] * wB;

          if (h > 10) {
            const hk = Math.min(0.75, (h - 10) / 18);
            r = r * (1 - hk) + hillRGB[0] * hk;
            g = g * (1 - hk) + hillRGB[1] * hk;
            b = b * (1 - hk) + hillRGB[2] * hk;
          }
          if (h > 22) {
            const ck = Math.min(0.65, (h - 22) / 16);
            r = r * (1 - ck) + crestRGB[0] * ck;
            g = g * (1 - ck) + crestRGB[1] * ck;
            b = b * (1 - ck) + crestRGB[2] * ck;
          }
          if (above < 3.4) {
            const sk = Math.max(0, Math.min(1, 1 - (above - 0.5) / 2.9));
            r = r * (1 - sk) + sandRGB[0] * sk;
            g = g * (1 - sk) + sandRGB[1] * sk;
            b = b * (1 - sk) + sandRGB[2] * sk;
          }

          const hx = (hAt(wx + 3.5, wz) - hAt(wx - 3.5, wz)) / 7.0;
          const hz = (hAt(wx, wz + 3.5) - hAt(wx, wz - 3.5)) / 7.0;
          const invL = 1 / Math.hypot(-hx, 1, -hz);
          const ndl = (-hx * lx + ly - hz * lz) * invL;
          const reliefBoost = h > 9 ? Math.min(1, (h - 9) / 18) : 0;
          const shade = (0.72 - reliefBoost * 0.24) + Math.max(0, Math.min(1, ndl)) * (0.46 + reliefBoost * 0.42);
          const mottle = 1 + Math.sin(wx * 0.05 + wz * 0.037) * Math.cos(wz * 0.043 - wx * 0.029) * 0.045;
          r *= shade * mottle;
          g *= shade * mottle;
          b *= shade * mottle;

          if (h > 8.5) {
            const band = ((h - 3) % 7 + 7) % 7;
            if (band < 0.42) {
              const lk = 0.20 * (1 - band / 0.42);
              r *= 1 - lk; g *= 1 - lk; b *= 1 - lk;
            }
          }
          if (above < 0.45) {
            const rim = 0.22 * (1 - above / 0.45);
            r *= 1 - rim; g *= 1 - rim; b *= 1 - rim;
          }
        }

        const idx = (py * N + px) * 4;
        d[idx] = Math.max(0, Math.min(255, Math.round(r)));
        d[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
        d[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
        d[idx + 3] = a;
      }
    }
    bctx.putImageData(img, 0, 0);
    atlasBaseCache.set(baseKey, baseCv);
  }

  t.setTransform(1, 0, 0, 1, 0, 0);
  t.clearRect(0, 0, res, res);
  t.imageSmoothingEnabled = true;
  t.imageSmoothingQuality = 'high';
  t.drawImage(baseCv, 0, 0, res, res);

  // 2. Crisp painted river channel with banks, turquoise depth & light current sheen
  const q = res / 1000;
  t.setTransform(q, 0, 0, q, 0, 0);
  const rv = W0.river || [];
  if (rv.length > 1) {
    t.lineCap = 'round'; t.lineJoin = 'round';
    const traceRiver = () => {
      t.beginPath();
      let on = false;
      for (const p of rv) {
        if (p[0] < -1000) { on = false; continue; }
        if (on) t.lineTo(p[0], p[1]); else { t.moveTo(p[0], p[1]); on = true; }
      }
    };
    const riverLayers = W0.frozen
      ? [[28, 'rgba(130,156,174,.55)'], [22, '#bfd8e6'], [11, '#dcebf4'], [3.5, 'rgba(255,255,255,.72)']]
      : [[28, 'rgba(72,96,74,.38)'], [23, '#4492b0'], [15, '#58acc4'], [4.2, 'rgba(196,238,246,.52)']];
    for (const [rw, col] of riverLayers) {
      traceRiver(); t.strokeStyle = col; t.lineWidth = rw; t.stroke();
    }
  }

  // 3. Hand-illustrated miniature trees & groves strictly reflecting S.forest stages (concept-2d-atlas.jpg!)
  const clearGap = typeof buildClearingCheck === 'function' ? buildClearingCheck(W0) : null;
  const shadowCol = winter ? 'rgba(42,60,78,.22)' : 'rgba(22,36,18,.28)';
  const treesToDraw = [];
  for (let c = 0; c < 2500; c++) {
    const stage = hasF ? W0.forest[c] : (ter[c] === 'f' ? (W0.wood[c] > 0 ? 5 : 2) : 0);
    if (stage < 2) continue;
    const cx = (c % 50) * 20, cy = Math.floor(c / 50) * 20;
    if (stage === 2) {
      // Logged stumps
      for (let i = 0; i < 2; i++) {
        const px = cx + 4 + ((c * 31 + i * 47) % 12), py = cy + 4 + ((c * 17 + i * 29) % 12);
        if (clearGap && clearGap(px, py, -1.5) < 0) continue;
        t.fillStyle = '#6c4f32'; t.beginPath(); t.arc(px, py, 1.35, 0, Math.PI * 2); t.fill();
      }
      continue;
    }
    if (stage === 3) {
      // Young scrub bushes
      for (let i = 0; i < 2; i++) {
        const px = cx + 4 + ((c * 29 + i * 41) % 12), py = cy + 4 + ((c * 19 + i * 37) % 12);
        if (clearGap && clearGap(px, py, 0.5) < 0) continue;
        t.fillStyle = winter ? '#94a8b0' : autumn ? '#8e7838' : '#588240';
        t.beginPath(); t.arc(px, py, 2.3 + ((c + i) % 3) * 0.5, 0, Math.PI * 2); t.fill();
      }
      continue;
    }
    const mature = stage >= 5;
    const maxN = mature ? 4 : 2;
    const cnt = Math.max(1, Math.round(maxN * Math.min(1, (W0.wood[c] || 1) / (mature ? 60 : 26))));
    for (let i = 0; i < cnt; i++) {
      const px = cx + 2.5 + ((c * 31 + i * 47) % 15), py = cy + 2.5 + ((c * 17 + i * 29) % 15);
      if (hAt(px, py) < wy + 1.0) continue;
      if (clearGap && clearGap(px, py, 1.2) < 0) continue;
      const sc = mature ? (0.92 + ((c + i * 3) % 5) * 0.11) : (0.58 + ((c + i) % 4) * 0.08);
      const isLeaf = mature && ((c * 17 + i * 11) % 4 === 0);
      treesToDraw.push({ x: px, y: py, sc, isLeaf });
    }
  }
  // Depth-sort trees north -> south so conifer canopies overlap naturally like concept-2d-atlas.jpg!
  treesToDraw.sort((a, b) => a.y - b.y);
  for (let i = 0; i < treesToDraw.length; i++) {
    const tr = treesToDraw[i];
    drawAtlasTree2D(t, tr.x, tr.y, tr.sc, tr.isLeaf, season, winter, shadowCol);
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
  const fillA = realm ? (C.dark ? .21 : .19) : quiet ? (C.dark ? .03 : .03) : (C.dark ? .045 : .045);
  const rimA = realm ? .36 : quiet ? .08 : .12;
  const edgeA = realm ? .92 : quiet ? .28 : .44;

  // 1. Organic territory polygons per village with soft watercolor fill + inner rim glow
  const vPaths = buildOwnEdges(own, o => (o && hue.has(o)) ? o : 0);
  t.lineJoin = 'round'; t.lineCap = 'round';
  for (const [o, path] of vPaths) {
    const h = hue.get(o), inSt = !!sid.get(o);
    t.save();
    t.clip(path);
    t.fillStyle = hueC(h, fillA * (inSt ? 1.15 : 1));
    t.fill(path);
    // soft inner border rim clipped strictly inside the territory
    t.strokeStyle = hueC(h, rimA, C.dark ? 4 : -10);
    t.lineWidth = realm ? 12 : 7;
    t.stroke(path);
    t.strokeStyle = hueC(h, edgeA, C.dark ? 8 : -16);
    t.lineWidth = inSt ? 1.15 : (realm ? 2.6 : 1.5);
    t.stroke(path);
    t.restore();
  }

  // 2. Unified organic borders for multi-village states (bold in Realm lens, refined in World atlas)
  const sPaths = buildOwnEdges(own, o => (o && sid.get(o) && shue.has(sid.get(o))) ? sid.get(o) : 0);
  for (const [st, path] of sPaths) {
    const h = shue.get(st);
    t.save();
    t.clip(path);
    t.strokeStyle = hueC(h, realm ? .40 : quiet ? .12 : .17, C.dark ? 8 : -12);
    t.lineWidth = realm ? 14 : 8.5;
    t.stroke(path);
    t.restore();
    t.strokeStyle = hueC(h, realm ? .94 : quiet ? .36 : .58, C.dark ? 10 : -18);
    t.lineWidth = realm ? 3.2 : 2.0;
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
function drawWater(c, W0, ground = false) { // ground: the picture that lies under the 3D village, where wells and springs stand as things
  if (!W0.ter) return;
  for (const sp of W0.springs || []) { c.beginPath(); c.arc(sp.x, sp.y, sp.big ? 8 : 6, 0, 7); c.fillStyle = sp.dry || ground ? 'rgba(150,126,90,.65)' : 'rgba(84,186,214,.92)'; c.fill(); if (ground) continue; c.lineWidth = 1.4; c.strokeStyle = 'rgba(232,250,255,.82)'; c.stroke(); }
  for (const g of W0.groups) if (g.well) { c.beginPath(); c.arc(g.well.x, g.well.y, 4.8, 0, 7); c.fillStyle = g.well.dry || ground ? '#a08060' : '#4fa6cf'; c.fill(); if (ground) continue; c.lineWidth = 2.0; c.strokeStyle = '#7c766c'; c.stroke(); }
  c.fillStyle = 'rgba(145,140,128,.78)';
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
  const sqCol = winter ? 'rgba(182,178,170,.54)' : 'rgba(206,178,124,.58)';
  const stCol = winter ? 'rgba(174,170,162,.62)' : 'rgba(196,164,110,.74)';
  const lnCol = winter ? 'rgba(164,160,152,.50)' : 'rgba(184,154,104,.58)';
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
  const season = SIM.seasonOf(S.tick, S.climate), winter = season === 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawOceanBackdrop2D(ctx, W, H, k, ox, oy, dpr);
  const res = Math.min(1440, Math.round(Math.min(W, H) * 1.25));
  const fastCenturies = effectiveMode === 'centuries';
  const tk = fastCenturies
    ? `${res}|${C.dark}|${S.seed}|cent`
    : `${res}|${C.dark}|${S.seed}|${season}|${S.frozen ? 1 : 0}|${Math.floor(S.tick / 120)}`;
  if (S.ter && tk !== terrKey && (!fastCenturies || !terrKey.startsWith(`${res}|${C.dark}|${S.seed}|`) || now - terrAt > 2500)) {
    paintTerrain(res); terrKey = tk; terrAt = now;
  }
  ctx.setTransform(k, 0, 0, k, ox, oy);
  if (S.ter) ctx.drawImage(terr, 0, 0, 1000, 1000);
  const ownRes = Math.min(1024, res);
  const ok2 = `${ownRes}|${C.dark}|${mapLens}|${Math.floor(S.tick / (fastCenturies ? 180 : 30))}|${S.seed}|${S.groups.length}|${(S.states || []).map(s2 => s2.id + s2.members.length).join(',')}`;
  if (ok2 !== ownKey) { paintOwn(S, ownCv, ownRes, mapLens); ownKey = ok2; }
  if (S.own) ctx.drawImage(ownCv, 0, 0, 1000, 1000);
  const lod = view.z < 1.35 ? 1 : view.z < 2.6 ? 2 : 3;
  if (mapLens === 'bonds' || mapLens === 'water' || mapLens === 'trade') {
    ctx.fillStyle = mapLens === 'bonds' ? 'rgba(8,14,24,.36)' : mapLens === 'water' ? 'rgba(8,18,30,.24)' : 'rgba(10,16,24,.20)';
    ctx.fillRect(0, 0, 1000, 1000);
  }
  const wheat = winter ? '#cfc5b4' : season === 1 ? '#b2cc6a' : '#e6c258';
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
  if (typeof DAY_SCENE !== 'undefined') DAY_SCENE.draw2D(ctx, px);
  const bush = '#4c7a44', berry = '#c8485a';
  const nodeRingA = view.z < 1.35 ? .16 : .30;
  for (const n of S.nodes) {
    const full = n.amt / n.cap;
    if (n.kind === 'fish') {
      ctx.setLineDash([px(3), px(3)]); ctx.strokeStyle = rgba(C.ink, nodeRingA); ctx.lineWidth = px(1); ctx.beginPath(); ctx.arc(n.x, n.y, 26, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      const nf = 1 + Math.round(full * 4);
      for (let i = 0; i < nf; i++) { const a = i * 1.3 + n.id + now / 2600, fx = n.x + Math.cos(a) * 15, fy = n.y + Math.sin(a) * 11; ctx.fillStyle = C.dark ? '#9cc8e4' : '#4a7fa8'; ctx.beginPath(); ctx.ellipse(fx, fy, 5, 2.4, a + 1.57, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(fx + Math.cos(a + 1.57) * 5, fy + Math.sin(a + 1.57) * 5); ctx.lineTo(fx + Math.cos(a + 1.3) * 8, fy + Math.sin(a + 1.3) * 8); ctx.lineTo(fx + Math.cos(a + 1.84) * 8, fy + Math.sin(a + 1.84) * 8); ctx.fill(); }
      continue;
    }
    ctx.setLineDash([px(3), px(3)]); ctx.strokeStyle = rgba(C.ink, nodeRingA); ctx.lineWidth = px(1);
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
    for (const sh of g.shelters || []) {
      renderBuilding2D(ctx, { kind: 'shelter', ...sh }, g, S, { fill, roof, px, now, zoom: view.z, angle: sh.angle || 0 });
    }
    const hasCrafter = g.members.some(id => { const m = S._a.get(id); return m && m.job === 'craft'; });
    for (const bd of publicBuildsOf(g)) {
      if (bd.kind === 'well' && g.well && bd.x === g.well.x && bd.y === g.well.y) continue; // primary well already drawn in drawWater
      renderBuilding2D(ctx, bd, g, S, { fill, roof, px, now, hasCrafter, zoom: view.z, angle: bd.kind === 'workshop' || bd.kind === 'granary' || bd.kind === 'shrine' ? 0 : bd.angle });
    }
    ctx.globalAlpha = 1;
  }
  if (typeof drawSketes2D === 'function') drawSketes2D(ctx, S, px);
  const hut = loneHut(S); if (hut) renderBuilding2D(ctx, hut, null, S, { px, now, zoom: view.z, angle: hut.angle });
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
      strokeGlowArc(ctx, a.x, a.y, b.x, b.y, 0.14, '#59b3cf', mapLens === 'realm' ? 2.2 : 1.7, px, [5, 4], 0.84);
    }
    for (const key in S.hostility) {
      const h = S.hostility[key]; if (h < .45) continue;
      const [p, q] = key.split('|'), a = cen.get(+p), b = cen.get(+q); if (!a || !b) continue;
      strokeGlowArc(ctx, a.x, a.y, b.x, b.y, -0.18, '#e56156', 1.0 + h * 1.1, px, [], Math.min(.86, h * (mapLens === 'realm' ? .68 : .52)));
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
  // ЛМ4: traces of the Former (stone ring, ancient barrows, old stone ford)
  if (typeof drawOldTraces2D === 'function') drawOldTraces2D(ctx, S, px, view.z);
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
    const kids = collectDailyKids(S, now);
    for (let i = 0; i < kids.length; i++) {
      const kd = kids[i], age = kd.kid.age || 0;
      const rad = px(base * (age < 6 ? 0.48 : age < 12 ? 0.58 : 0.72));
      let kx = kd.x, ky = kd.y;
      if (kd.pose === 'play' && !reduce && playing) {
        const ang = now * 0.0022 + kd.kid.born * 0.13 + i * 2.1;
        kx += Math.cos(ang) * 1.3; ky += Math.sin(ang) * 1.3;
      }
      ctx.globalAlpha = (who ? .3 : .92) * (kd.alpha ?? 1);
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
    const life = D.get(a.id)?.stop || agentLifeState(plan, S.minute);
    if (life.pose === 'inside') continue;
    const d = D.get(a.id), g = a.group && S._g.get(a.group), r = px(base * (1 + 1.3 * a.status / (a.status + 10)));
    ctx.globalAlpha = (who && !who.has(a.id) ? .3 : 1) * (life.alpha ?? 1);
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
    const chopping2D = typeof isChoppingWood === 'function' && isChoppingWood(a, plan, life, life.minute ?? S.minute);
    const delivering2D = typeof isDeliveringWood === 'function' && isDeliveringWood(plan, S.minute);
    if ((a.job === 'water' && a.wc) || life.doing === 'water') { ctx.fillStyle = C.dark ? '#6ab0e0' : '#3d86c6'; ctx.fillRect(d.x - px(2.5), d.y - r - px(6), px(5), px(4)); }
    if (delivering2D || (!chopping2D && a.load > 0.3)) {
      const lk2 = delivering2D ? 'wood' : a.lk;
      ctx.fillStyle = lk2 === 'wood' ? (C.dark ? '#b07a45' : '#8a5a2b') : lk2 === 'stone' ? (C.dark ? '#a8adb5' : '#7d8590') : (C.dark ? '#d6b04e' : '#c79a2e');
      ctx.fillRect(d.x - px(3), d.y - r - px(6.5), px(6), px(4));
    }
    if (chopping2D && view.z >= 1.35) {
      const ph = playing && !reduce ? ((now * 0.00115 + a.id * 0.17) % 1) : 0.65;
      const pose2 = typeof chopStrikePose === 'function' ? chopStrikePose(ph) : { axePitch: 0.4, chipBurst: 0 };
      const ang = -0.7 + pose2.axePitch * 0.85;
      const hx = d.x + r * 0.8, hy = d.y - r * 0.2;
      const tx = hx + Math.cos(ang) * px(7.5), ty = hy + Math.sin(ang) * px(7.5);
      ctx.strokeStyle = '#7e532b'; ctx.lineWidth = px(1.6);
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.fillStyle = '#d4dce4';
      ctx.beginPath(); ctx.arc(tx, ty, px(1.8), 0, 7); ctx.fill();
      if (pose2.chipBurst > 0.15) {
        ctx.fillStyle = '#f0d696';
        ctx.fillRect(tx + px(1.5), ty - px(2.2), px(1.8), px(1.4));
        ctx.fillRect(tx + px(2.8), ty + px(0.6), px(1.6), px(1.4));
      }
    }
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
  // labels, compass rose & heraldic banners in screen space
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (view.z < 1.65 && S.ter) {
    // Draw brushed-brass compass rose in open ocean water (never overlapping land or left drawer)
    const rosePts = [
      { wx: 95, wy: 760, r: 44, a: 0.72 },
      { wx: 95, wy: 220, r: 22, a: 0.44 }
    ];
    const minLeft = plate.clientWidth > 900 && !document.body.classList.contains('drawer-closed') ? 368 * dpr : 36 * dpr;
    for (const rp of rosePts) {
      const ci = Math.floor(rp.wy / 20) * 50 + Math.floor(rp.wx / 20);
      if (S.ter[ci] !== 's') continue;
      const rx = rp.wx * k + ox, ry = rp.wy * k + oy;
      if (rx < minLeft + rp.r * dpr || rx > W - 56 * dpr || ry < 80 * dpr || ry > H - 108 * dpr) continue;
      drawCompassRose2D(ctx, rx, ry, rp.r * dpr * Math.max(0.75, Math.min(1.15, view.z)), rp.a);
    }
  }
  const placed = []; // { x1, y1, x2, y2 }
  const hitPlaced = (x1, y1, x2, y2, pad = 4 * dpr) => placed.some(p => x1 - pad < p.x2 && x2 + pad > p.x1 && y1 - pad < p.y2 && y2 + pad > p.y1);
  const landing = firstLanding(S);
  if (landing) {
    const x = landing.x1 * k + ox, y = landing.y1 * k + oy - 13 * dpr;
    ctx.font = `600 ${13 * dpr}px Inter, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    const w = ctx.measureText(LANDING_LABEL).width;
    if (x > w / 2 && x < W - w / 2 && y > 20 * dpr && y < H) {
      ctx.strokeStyle = C.dark ? 'rgba(9,18,30,.78)' : 'rgba(248,242,230,.88)'; ctx.lineWidth = 4 * dpr; ctx.strokeText(LANDING_LABEL, x, y);
      ctx.fillStyle = C.dark ? '#f5eee2' : '#1b1d1c'; ctx.fillText(LANDING_LABEL, x, y);
      placed.push({ x1: x - w / 2, y1: y - 12 * dpr, x2: x + w / 2, y2: y + 4 * dpr });
    }
  }
  if (now - (draw.scAt || 0) > 2000 || draw.scTick !== S.tick) { draw.sc = stateCenters(S); draw.scAt = now; draw.scTick = S.tick; }
  ctx.textAlign = 'center';
  for (const c of draw.sc || []) {
    const sx = c.x * k + ox, sy = c.y * k + oy + 26 * dpr; if (sx < 0 || sx > W || sy < 0 || sy > H) continue;
    ctx.font = `600 ${(mapLens === 'realm' ? 18.5 : 16) * dpr}px "Source Serif 4", Georgia, serif`;
    const tw = ctx.measureText(c.st.name).width;
    placed.push({ x1: sx - tw / 2, y1: sy - 16 * dpr, x2: sx + tw / 2, y2: sy + 6 * dpr });
    ctx.lineJoin = 'round';
    ctx.strokeStyle = C.dark ? 'rgba(8,16,28,.82)' : 'rgba(248,242,230,.88)'; ctx.lineWidth = 4.6 * dpr; ctx.strokeText(c.st.name, sx, sy);
    ctx.fillStyle = mapLens === 'realm' ? hueC(c.st.hue, 1, C.dark ? 18 : -20) : (C.dark ? '#f5e8cc' : '#2c2214');
    ctx.fillText(c.st.name, sx, sy);
  }
  if (typeof drawSceneHighlight2D === 'function') drawSceneHighlight2D(ctx, S, { k, ox, oy, dpr, now });
  if (typeof drawSwan2D === 'function') drawSwan2D(ctx, S, { k, ox, oy, dpr, now });
  if (typeof drawTales2D === 'function') drawTales2D(ctx, S, { k, ox, oy, dpr, now });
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
    const seen = typeof heroOn !== 'function' || !heroOn() || !SIM.placeFound || SIM.placeFound(S, p.id), nm = seen ? p.name : '?'; // КМ11.3: a place is named once the hero has been there
    const tw = ctx.measureText(nm).width;
    if (hitPlaced(sx - tw / 2, sy - 11 * dpr, sx + tw / 2, sy + 3 * dpr, 3 * dpr)) continue;
    placed.push({ x1: sx - tw / 2, y1: sy - 11 * dpr, x2: sx + tw / 2, y2: sy + 3 * dpr });
    ctx.strokeStyle = C.plate; ctx.lineWidth = 3.5 * dpr; ctx.strokeText(nm, sx, sy);
    ctx.fillStyle = p.forgot || !seen ? C.muted : C.ink; ctx.fillText(nm, sx, sy);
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

/* ---------- И2 helpers: luminous curved arcs, 5 lenses, bond arcs and pointed heraldic banners ---------- */
function drawQuadArc(c, x1, y1, x2, y2, bend = 0.16) {
  const mx = (x1 + x2) * 0.5, my = (y1 + y2) * 0.5;
  const dx = x2 - x1, dy = y2 - y1;
  const cx = mx - dy * bend, cy = my + dx * bend;
  c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(cx, cy, x2, y2);
  return { cx: 0.25 * x1 + 0.5 * cx + 0.25 * x2, cy: 0.25 * y1 + 0.5 * cy + 0.25 * y2 };
}
function strokeGlowArc(c, x1, y1, x2, y2, bend, col, coreW, px, dash = [], alpha = 0.88) {
  c.save();
  c.lineCap = 'round';
  // Soft luminous outer halo (concept-2d-atlas.jpg teal & coral relationship arcs)
  c.strokeStyle = col;
  c.globalAlpha = alpha * 0.24;
  c.lineWidth = px(coreW + 4.4);
  c.setLineDash([]);
  drawQuadArc(c, x1, y1, x2, y2, bend);
  c.stroke();
  // Crisp inner glowing strand
  c.globalAlpha = alpha;
  c.lineWidth = px(coreW);
  if (dash.length) c.setLineDash(dash.map(v => px(v)));
  const mid = drawQuadArc(c, x1, y1, x2, y2, bend);
  c.stroke();
  c.restore();
  return mid;
}
function drawAtlasBannerPath(c, x, y, w, h, tip) {
  const t = Math.min(tip, h * 0.48, w * 0.14);
  const my = y + h * 0.5;
  c.beginPath();
  c.moveTo(x + t, y);
  c.lineTo(x + w - t, y);
  c.lineTo(x + w, my);
  c.lineTo(x + w - t, y + h);
  c.lineTo(x + t, y + h);
  c.lineTo(x, my);
  c.closePath();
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
      strokeGlowArc(c, a.x, a.y, b.x, b.y, -0.15, '#deb366', Math.min(3.8, 1.2 + n * 0.42), px, [], Math.min(.9, .38 + n * .12));
    }
    for (const al of W0.alliances || []) {
      const a = cen.get(al.a), b = cen.get(al.b); if (!a || !b) continue;
      strokeGlowArc(c, a.x, a.y, b.x, b.y, 0.15, '#59b3cf', 2.4, px, [], 0.92);
    }
    for (const [kStr, h] of Object.entries(W0.hostility || {})) {
      if (h < 0.35) continue;
      const [p, q] = kStr.split('|'), a = cen.get(+p), b = cen.get(+q); if (!a || !b) continue;
      strokeGlowArc(c, a.x, a.y, b.x, b.y, 0.24, '#e56156', 1.4 + h * 1.5, px, [], Math.min(.94, .42 + h * .5));
    }
    for (const g of W0.groups) {
      const lord = g.lord && W0._g.get(g.lord);
      if (!g.home || !lord || !lord.home) continue;
      strokeGlowArc(c, g.home.x, g.home.y, lord.home.x, lord.home.y, -0.22, '#f5eee2', 1.8, px, [3, 4], 0.78);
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
      strokeGlowArc(c, p.d1.x, p.d1.y, p.d2.x, p.d2.y, (p.kind === 'enemy' || p.kind === 'rival') ? -0.18 : 0.16, st.col, st.w, px, st.dash, 0.84);
    }
  }
}
function drawSelectedBonds(c, W0, a, px, strong) {
  const d = D.get(a.id); if (!d) return [];
  const drawn = new Set(), tags = [];
  const drawTie = (oid, col, w, dash, bend, label) => {
    const o = D.get(oid); if (!o || drawn.has(oid)) return;
    drawn.add(oid);
    const mid = strokeGlowArc(c, d.x, d.y, o.x, o.y, bend, col, w * (strong ? 1.25 : 1.05), px, dash, strong ? 0.96 : 0.84);
    c.save();
    c.strokeStyle = col; c.globalAlpha = strong ? 0.95 : 0.82;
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

    const crestSz = (wantFull ? 13.5 : 10.5) * dpr;
    const nameFont = wantFull ? `600 ${12 * dpr}px "Source Serif 4", Georgia, serif` : `500 ${11 * dpr}px "Source Serif 4", Georgia, serif`;
    const popFont = `600 ${11 * dpr}px Inter, system-ui, sans-serif`;
    const subFont = `400 ${9.6 * dpr}px Inter, system-ui, sans-serif`;
    const popTxt = ` · ${g.members.length}`;
    c.font = nameFont;
    const nameW = c.measureText(g.name).width;
    c.font = popFont;
    const popW = wantFull ? c.measureText(popTxt).width : 0;
    // Keep Island overview sleek (single-line "Название · 58" like concept-2d-atlas.jpg); reveal regime subtitle on close-up or focus!
    const mark = elderMark(W0, g), subTxt = mark && wantFull ? mark.label : wantFull && (lod >= 2 || isFocus) && rt ? rt : ''; // while the chiefs choose the elder, a village tells whom its chief is for
    c.font = subFont;
    const subW = subTxt ? c.measureText(subTxt).width : 0;
    const fObj = g.faith && W0.faiths && W0.faiths[g.faith];
    const rightIconsW = (g.coin ? 11 : 0) + (g.dynasty ? 11 : 0) + (fObj ? 9 : 0);
    const tip = (wantFull ? 8.5 : 6.5) * dpr;
    const padX = (wantFull ? 11 : 8.5) * dpr;
    const bw = Math.max(nameW + popW, subW) + crestSz + padX * 2 + rightIconsW * dpr + 6 * dpr;
    const bh = (subTxt ? 31 : (wantFull ? 24 : 20)) * dpr;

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
      c.strokeStyle = 'rgba(222,179,102,.52)'; c.lineWidth = 1.1 * dpr;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(chosen.cx, chosen.y2 > ay ? chosen.y1 : chosen.y2); c.stroke();
    }
    // Pointed obsidian-brass heraldic ribbon banner (concept-2d-atlas.jpg)
    c.save();
    c.shadowColor = C.dark ? 'rgba(3,8,16,.58)' : 'rgba(26,32,38,.24)';
    c.shadowBlur = 10 * dpr;
    c.shadowOffsetY = 3 * dpr;
    drawAtlasBannerPath(c, chosen.x1, chosen.y1, bw, bh, tip);
    c.fillStyle = isFocus ? 'rgba(22,36,54,.96)' : (C.dark ? 'rgba(11,20,32,.91)' : 'rgba(249,244,234,.94)');
    c.fill();
    c.restore();

    drawAtlasBannerPath(c, chosen.x1, chosen.y1, bw, bh, tip);
    c.strokeStyle = isFocus ? '#f4d28b' : (capitals.has(g.id) ? 'rgba(232,192,114,.92)' : 'rgba(216,174,98,.64)');
    c.lineWidth = (isFocus || capitals.has(g.id) ? 1.55 : 1.1) * dpr;
    c.stroke();
    // Subtle inner hairline frame
    drawAtlasBannerPath(c, chosen.x1 + 2.2 * dpr, chosen.y1 + 2.2 * dpr, bw - 4.4 * dpr, bh - 4.4 * dpr, Math.max(3 * dpr, tip - 2 * dpr));
    c.strokeStyle = C.dark ? 'rgba(222,179,102,.18)' : 'rgba(136,96,28,.16)';
    c.lineWidth = 0.75 * dpr;
    c.stroke();

    const crestX = chosen.x1 + padX + crestSz * 0.45;
    drawCrest(c, crestX, chosen.cy, crestSz, col, pat, dpr);

    const tx = crestX + crestSz * 0.56 + 5 * dpr;
    const titleY = subTxt ? chosen.cy - 2.2 * dpr : chosen.cy + 4 * dpr;
    c.textAlign = 'left';
    c.font = nameFont;
    c.fillStyle = C.dark ? '#f6efe2' : '#1b1d1c';
    c.fillText(g.name, tx, titleY);
    if (wantFull) {
      c.font = popFont;
      c.fillStyle = C.dark ? '#deb366' : '#8d641f';
      c.fillText(popTxt, tx + nameW, titleY);
    }
    if (subTxt) {
      c.font = subFont;
      c.fillStyle = C.dark ? '#a9b6c4' : '#656057';
      c.fillText(subTxt, tx, chosen.cy + 10.5 * dpr);
    }

    let rx = chosen.x2 - padX * 0.82;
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

