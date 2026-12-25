/* ---------- 3D view (Stage 2.1 — sunlit diorama, shadows, living water, Л1 forest, weather & village life) ---------- */
const V3 = {
  on: false, ready: false, loading: false, texAt: 0, texKey: '', terrBaseKey: '', objAt: 0, objKey: '', treeKey: '', wallsKey: '',
  objBuilds: 0, texBuilds: 0, terrBaseBuilds: 0,
  heights: null, seed: null, shHalf: 0, prevPos: new Map(), lastRender: 0
};
async function loadThree3D() {
  if (window.THREE && window.THREE.OrbitControls && window.THREE.GLTFLoader) return window.THREE;
  const [T, { OrbitControls }, { GLTFLoader }, { RoomEnvironment }] = await Promise.all([
    import('three'),
    import('three/addons/controls/OrbitControls.js'),
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/environments/RoomEnvironment.js')
  ]);
  window.THREE = Object.assign({ OrbitControls, GLTFLoader, RoomEnvironment }, T);
  return window.THREE;
}
function set3D(on) {
  $('v2d').classList.toggle('on', !on); $('v3d').classList.toggle('on', on);
  $('v2d').setAttribute('aria-pressed', String(!on)); $('v3d').setAttribute('aria-pressed', String(on));
  document.body.classList.toggle('flat', !on);
  V3.wanted = on;
  if (typeof hideWayTip === 'function') hideWayTip(true);
  if (!on) { V3.on = false; if (typeof hideHoverTip3D === 'function') hideHoverTip3D(); $('camZoom').value = Math.round(100 * Math.log(vt.z) / Math.log(5)); cv.style.visibility = ''; if (V3.ren) V3.ren.domElement.style.display = 'none'; $('v3lab').hidden = true; $('v3msg').hidden = true; return; }
  if (V3.ready) { $('v3msg').hidden = true; V3.on = true; cv.style.visibility = 'hidden'; V3.ren.domElement.style.display = ''; $('v3lab').hidden = false; size3D(); syncCameraZoom(); return; }
  if (V3.loading) return;
  V3.loading = true; $('v3msg').hidden = false; $('v3msg').textContent = 'Загружаю 3D…';
  (async () => {
    try {
      await loadThree3D();
      if (typeof loadEmbeddedModels3D === 'function') V3.glb = await loadEmbeddedModels3D(window.THREE);
      if (V3.wanted) {
        init3D();
        if (S) rebuildStatic(S, performance.now());
        V3.ready = true;
        set3D(true);
      }
    } catch (e) {
      $('v3msg').textContent = 'Не удалось загрузить 3D-библиотеку. Проверьте интернет и нажмите «3D» ещё раз.';
    } finally {
      V3.loading = false;
    }
  })();
}
const WATER_Y = -3.6;
const HEIGHT_N = 151;
function cellH(t) { return t === 's' ? -7.6 : t === 'b' ? 3.2 : t === 'h' ? 38.5 : t === 'f' ? 7.4 : t === 'w' ? -7.6 : t === 'r' ? 4.2 : t === 'm' ? 3.5 : 5.3; }
function buildHeights(W0) {
  const n = HEIGHT_N, step = 1000 / (n - 1), H = new Float32Array(n * n);
  const inv2Sig2 = 1 / (2 * 9.8 * 9.8);
  const r = W0.river;
  const sculpted = W0.islandType === 'bays' && W0.relief;
  const sd = ((W0.seed || 1) % 997) * 0.17;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i * step, z = j * step;
    const ownCi = Math.min(49, Math.max(0, Math.floor(x / 20))), ownCj = Math.min(49, Math.max(0, Math.floor(z / 20)));
    let s = 0, w = 0, landW = 0;
    // Isotropic 5x5 Gaussian kernel eliminates 20-unit staircase edges while preserving crisp bluffs & valleys
    for (let dj = -2; dj <= 2; dj++) {
      const cj = ownCj + dj;
      if (cj < 0 || cj > 49) continue;
      const cz = cj * 20 + 10, dz = cz - z;
      for (let di = -2; di <= 2; di++) {
        const ci = ownCi + di;
        if (ci < 0 || ci > 49) continue;
        const cx = ci * 20 + 10, dx = cx - x;
        const ww = Math.exp(-(dx * dx + dz * dz) * inv2Sig2);
        const cell = cj * 50 + ci, ct = W0.ter[cell];
        let height = cellH(ct);
        if (sculpted && ct !== 's' && ct !== 'w' && ct !== 'b') {
          const rise = Math.max(0, (sculpted[cell] - 285) / 635);
          height = 3.8 + 21 * rise + 100 * rise * rise;
        }
        s += height * ww;
        if (ct !== 's' && ct !== 'w') landW += ww;
        w += ww;
      }
    }
    let h = s / (w || 1);
    const inland = Math.max(0, Math.min(1, (landW / (w || 1) - 0.55) / 0.45));
    // Expressive rolling northern island swells + sculpted craggy mountain ridges (never a flat pancake!)
    const swell = Math.sin(x * 0.014 + sd) * Math.cos(z * 0.013 - sd * 0.7) * 2.9
      + Math.sin((x + z) * 0.022 - sd) * 1.45;
    const ridge = Math.sin(x * 0.033 + z * 0.019 + sd) * 0.95 + Math.cos(z * 0.029 - x * 0.015) * 0.95;
    const coastCurve = Math.sin(x * 0.055 + z * 0.037) * 0.35 + Math.cos(x * 0.031 - z * 0.061) * 0.30;
    if (sculpted && h > WATER_Y + 0.6) {
      const rock = Math.max(0, Math.min(1, (h - 25) / 65));
      const folds = Math.sin(x * 0.035 + z * 0.051 + 2 * Math.sin(z * 0.021 - sd))
        + 0.55 * Math.cos(x * 0.072 - z * 0.044 + sd);
      const strata = Math.sin(h * 0.34 + x * 0.058 - z * 0.034 + folds);
      h = Math.max(WATER_Y + 0.55, h + ((swell * 0.23 + ridge * 0.34) +
        rock * (folds * 9.0 + strata * 2.6)) * inland);
    } else if (h > 9.5) {
      const hillK = Math.min(1, (h - 9.5) / 24);
      const crag1 = 1 - Math.abs(Math.sin(x * 0.044 - z * 0.031 + sd) * Math.cos(z * 0.039 + x * 0.027));
      const crag2 = Math.sin(x * 0.088 + z * 0.071) * Math.cos(z * 0.082 - x * 0.063);
      h += swell * 0.8 + ridge * (1.1 + hillK * 1.9) + (crag1 * 6.5 + crag2 * 2.6) * hillK;
    } else if (h > WATER_Y + 0.6) {
      h += Math.max(-1.6, swell * inland) + ridge * (0.45 + 0.45 * inland) + coastCurve;
      if (h < WATER_Y + 0.55) h = WATER_Y + 0.55;
    } else {
      h += coastCurve * 0.7;
    }
    // Smooth linearly interpolated river channel with sculpted mossy banks
    if (r && r.length > 1) {
      const rk = Math.min(r.length - 1.001, Math.max(0, (z + 20) / 20));
      const k0 = Math.floor(rk), k1 = Math.min(r.length - 1, k0 + 1), tf = rk - k0;
      const rx0 = r[k0][0], nextX = r[k1][0];
      // One last span meets the sea below the mouth cell.
      const rx1 = sculpted && nextX < -1000 ? rx0 : nextX;
      if (rx0 > -1000 && rx1 > -1000) {
        const rx = rx0 + (rx1 - rx0) * tf;
        const d = Math.abs(x - rx);
        if (d < 16.0) {
          const u = d / 16.0;
          const sm = u * u * (3 - 2 * u);
          h = Math.min(h, -8.8 * (1 - sm) + h * sm);
        }
      }
    }
    H[j * n + i] = h;
  }
  return H;
}
function sampleHGrid(H, x, z) {
  const n = HEIGHT_N, maxIdx = n - 1.0001;
  const fx = Math.min(maxIdx, Math.max(0, x / 1000 * (n - 1))), fz = Math.min(maxIdx, Math.max(0, z / 1000 * (n - 1)));
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  return H[j * n + i] * (1 - u) * (1 - v) + H[j * n + i + 1] * u * (1 - v) + H[(j + 1) * n + i] * (1 - u) * v + H[(j + 1) * n + i + 1] * u * v;
}
function collectBuildingPads(W0) {
  const pads = [];
  for (const sp of W0.springs || []) {
    if (!sp.dry) pads.push({ x: sp.x, z: sp.y, rIn: 6.8, rOut: 14.5 });
  }
  for (const g of W0.groups || []) {
    if (!g.home) continue;
    for (const hh of g.houses || []) {
      if (hh.ruined) continue;
      const fp = typeof houseFootprint === 'function' ? houseFootprint(hh) : { width: 10, depth: 10 };
      const rH = Math.max(fp.width, fp.depth) * 0.64 + 2.4;
      pads.push({ x: hh.x, z: hh.y, rIn: rH, rOut: rH + 10.5 });
      if (hh.out && typeof SIM.yardLayout === 'function') {
        const lay = SIM.yardLayout(hh);
        for (const o of (lay && lay.out) || []) {
          pads.push({ x: o.x, z: o.y, rIn: 4.8, rOut: 11.5 });
        }
        if (lay && lay.fence && lay.fence.length === 4) {
          const cx = (lay.fence[0].x + lay.fence[1].x + lay.fence[2].x + lay.fence[3].x) * 0.25;
          const cz = (lay.fence[0].y + lay.fence[1].y + lay.fence[2].y + lay.fence[3].y) * 0.25;
          pads.push({ x: cx, z: cz, rIn: 9.5, rOut: 18.5, targetX: hh.x, targetZ: hh.y });
        }
      }
    }
    for (const bd of publicBuildsOf(g)) {
      if (bd.state === 'ruin' || bd.state === 'burned') continue;
      if (bd.kind === 'pier' || bd.kind === 'bridge' || bd.kind === 'rampart' || bd.kind === 'hillfort' || bd.kind === 'castle') continue;
      const fp = typeof buildFootprint === 'function' ? buildFootprint(bd) : { width: 10, depth: 10 };
      const rad = bd.kind === 'well' ? 6.2 : Math.max(fp.width, fp.depth) * 0.60 + 2.2;
      pads.push({ x: bd.x, z: bd.y, rIn: rad, rOut: rad + 9.5 });
    }
  }
  if (typeof appendTracePads3D === 'function') appendTracePads3D(W0, pads);
  return pads;
}
function terraceHeights(W0, baseH) {
  // Visual micro-terracing under standing buildings, yards, wells & springs -> dead-level pads on hillsides!
  const n = HEIGHT_N, step = 1000 / (n - 1);
  const H = new Float32Array(baseH);
  const pads = collectBuildingPads(W0);
  if (!pads.length) return H;
  const sumW = new Float32Array(n * n);
  const sumH = new Float32Array(n * n);
  const maxW = new Float32Array(n * n);
  for (const p of pads) {
    const th = sampleHGrid(baseH, p.targetX !== undefined ? p.targetX : p.x, p.targetZ !== undefined ? p.targetZ : p.z);
    if (th < WATER_Y + 0.65) continue;
    const i0 = Math.max(0, Math.floor((p.x - p.rOut) / step));
    const i1 = Math.min(n - 1, Math.ceil((p.x + p.rOut) / step));
    const j0 = Math.max(0, Math.floor((p.z - p.rOut) / step));
    const j1 = Math.min(n - 1, Math.ceil((p.z + p.rOut) / step));
    for (let j = j0; j <= j1; j++) {
      const dz = j * step - p.z;
      for (let i = i0; i <= i1; i++) {
        const dx = i * step - p.x;
        const d = Math.hypot(dx, dz);
        if (d >= p.rOut) continue;
        const idx = j * n + i;
        if (baseH[idx] < WATER_Y + 0.35) continue; // never raise seabed/riverbed!
        let w = 1;
        if (d > p.rIn) {
          const u = (d - p.rIn) / (p.rOut - p.rIn);
          w = 0.5 * (1 + Math.cos(Math.PI * u));
        }
        sumW[idx] += w;
        sumH[idx] += th * w;
        if (w > maxW[idx]) maxW[idx] = w;
      }
    }
  }
  for (let idx = 0; idx < H.length; idx++) {
    const sw = sumW[idx];
    if (sw > 0.001) {
      const a = Math.min(1, maxW[idx]);
      const leveled = sumH[idx] / sw;
      H[idx] = Math.max(WATER_Y + 0.55, baseH[idx] * (1 - a) + leveled * a);
    }
  }
  return H;
}
function buildClearingCheck(W0) {
  // Fast spatial clearing mask so trees NEVER poke through houses, yards, streets, inter-village roads, springs, or fields!
  const circles = [];
  for (const g of W0.groups || []) {
    if (!g.home) continue;
    circles.push({ x: g.home.x, z: g.home.y, r: 11.5 });
    for (const hh of g.houses || []) {
      if (hh.ruined) continue;
      const fp = typeof houseFootprint === 'function' ? houseFootprint(hh) : { width: 10, depth: 10 };
      circles.push({ x: hh.x, z: hh.y, r: Math.max(fp.width, fp.depth) * 0.66 + 7.2 });
      if (hh.out && typeof SIM.yardLayout === 'function') {
        const lay = SIM.yardLayout(hh);
        for (const o of (lay && lay.out) || []) circles.push({ x: o.x, z: o.y, r: 7.5 });
      }
    }
    for (const sh of g.shelters || []) {
      circles.push({ x: sh.x, z: sh.y, r: 7.8 });
    }
    for (const bd of publicBuildsOf(g)) {
      if (bd.state === 'ruin' || bd.state === 'burned') continue;
      if (bd.kind === 'shrine' && bd.form === 'grove') continue;
      const fp = typeof buildFootprint === 'function' ? buildFootprint(bd) : { width: 10, depth: 10 };
      circles.push({ x: bd.x, z: bd.y, r: Math.max(fp.width, fp.depth) * 0.66 + 6.5 });
    }
    if (g.site && g.site.x != null) circles.push({ x: g.site.x, z: g.site.y, r: 11.5 });
    for (const f of g.fields || []) circles.push({ x: f.x, z: f.y, r: Math.max(f.strip?.length || 18, f.strip?.width || 14) * 0.56 });
    if (g.plan?.street && g.plan.street.a && g.plan.street.b) {
      const a = g.plan.street.a, b = g.plan.street.b, len = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, Math.ceil(len / 8));
      const sr = (g.plan.street.width || 8) * 0.55 + 4.5;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        circles.push({ x: a.x + (b.x - a.x) * t, z: a.y + (b.y - a.y) * t, r: sr });
      }
    }
    if (typeof SIM.planGeometry === 'function') {
      const pg = SIM.planGeometry(W0, g);
      if (pg && pg.square) circles.push({ x: pg.square.x, z: pg.square.y, r: (pg.square.r || 12) + 3 });
      for (const p of (pg && pg.paths) || []) {
        if (!p.points || p.points.length < 2) continue;
        for (let k = 0; k < p.points.length - 1; k++) {
          const a = p.points[k], b = p.points[k + 1], len = Math.hypot(b.x - a.x, b.y - a.y);
          const steps = Math.max(1, Math.ceil(len / 8));
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            circles.push({ x: a.x + (b.x - a.x) * t, z: a.y + (b.y - a.y) * t, r: p.kind === 'yard' ? 5.2 : 7.5 });
          }
        }
      }
    }
  }
  // Р1: Clear inter-village trails & roads (SIM.trailView + W0.road) so trees NEVER grow in the middle of roads!
  if (typeof SIM.trailView === 'function') {
    const tv = SIM.trailView(W0);
    for (const tr of (tv && tv.trails) || []) {
      if (tr.trace || !tr.pts || tr.pts.length < 2) continue;
      const rad = tr.level === 'road' ? 8.0 : tr.level === 'track' ? 6.5 : 4.5;
      for (let k = 0; k < tr.pts.length - 1; k++) {
        const a = tr.pts[k], b = tr.pts[k + 1], len = Math.hypot(b.x - a.x, b.y - a.y);
        const steps = Math.max(1, Math.ceil(len / 8));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          circles.push({ x: a.x + (b.x - a.x) * t, z: a.y + (b.y - a.y) * t, r: rad });
        }
      }
    }
  }
  if (W0.road && W0.road.length === 2500) {
    const R0 = W0.road;
    for (let cc = 0; cc < 2500; cc++) {
      if (R0[cc] < 1) continue;
      const cx = cc % 50, cy = (cc / 50) | 0, x = cx * 20 + 10, z = cy * 20 + 10;
      const rad = R0[cc] >= 2 ? 7.8 : 6.0;
      circles.push({ x, z, r: rad });
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || nx >= 50 || ny < 0 || ny >= 50) continue;
        if (R0[ny * 50 + nx] >= 1) {
          circles.push({ x: x + dx * 10, z: z + dy * 10, r: rad });
        }
      }
    }
  }
  for (const sp of W0.springs || []) {
    if (!sp.dry) circles.push({ x: sp.x, z: sp.y, r: sp.big ? 9.5 : 8.0 });
  }
  for (const { a, b } of bridgeSpans(W0)) {
    circles.push({ x: (a.x + b.x) * 0.5, z: a.y, r: Math.abs(b.x - a.x) * 0.55 + 6 });
  }
  if (typeof appendTraceClearings3D === 'function') appendTraceClearings3D(W0, circles);
  // Spatial bucket (25x25 cells of 40 units) for O(1) lookup!
  const B = 25, buckets = Array.from({ length: B * B }, () => []);
  for (const c of circles) {
    const r = c.r + 12;
    const x0 = Math.max(0, Math.floor((c.x - r) / 40)), x1 = Math.min(B - 1, Math.floor((c.x + r) / 40));
    const z0 = Math.max(0, Math.floor((c.z - r) / 40)), z1 = Math.min(B - 1, Math.floor((c.z + r) / 40));
    for (let bz = z0; bz <= z1; bz++) for (let bx = x0; bx <= x1; bx++) buckets[bz * B + bx].push(c);
  }
  return (x, z, pad = 0) => {
    const bx = Math.min(B - 1, Math.max(0, Math.floor(x / 40)));
    const bz = Math.min(B - 1, Math.max(0, Math.floor(z / 40)));
    let minGap = 999;
    for (const c of buckets[bz * B + bx]) {
      const gap = Math.hypot(x - c.x, z - c.z) - (c.r + pad);
      if (gap < minGap) minGap = gap;
    }
    return minGap; // < 0 means inside cleared zone; 0..4 means freshly cleared edge (good for stumps!)
  };
}
function gh(x, z) {
  const H = V3.heights; if (!H) return 0;
  return sampleHGrid(H, x, z);
}
function makeGrainTex(T, vertical = false, strength = 18) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, 128, 128);
  let seed = vertical ? 9137 : 4219;
  const rnd0 = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 64; i++) {
    const v = 236 - Math.floor(rnd0() * strength);
    g.fillStyle = `rgb(${v},${v - 2},${v - 5})`;
    if (vertical) g.fillRect(Math.floor(rnd0() * 128), 0, 1 + Math.floor(rnd0() * 3), 128);
    else g.fillRect(0, Math.floor(rnd0() * 128), 128, 1 + Math.floor(rnd0() * 3));
  }
  g.fillStyle = 'rgba(70,52,32,0.12)';
  for (let p = 0; p < 128; p += 16) {
    if (vertical) g.fillRect(p, 0, 1, 128);
    else g.fillRect(0, p, 128, 1);
  }
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
function makeSmokeTex(T) {
  // Soft multi-lobe cloud wisp texture for billboarded chimney smoke (zero hard sphere edges)
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  const puffs = [[32, 32, 26, 0.72], [24, 28, 18, 0.45], [40, 30, 17, 0.42], [31, 40, 18, 0.38], [34, 23, 15, 0.35]];
  for (const [cx, cy, r, a] of puffs) {
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    gr.addColorStop(0, `rgba(255,252,246,${a})`);
    gr.addColorStop(0.5, `rgba(246,242,236,${a * 0.45})`);
    gr.addColorStop(1, 'rgba(240,238,234,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  }
  const tex = new T.CanvasTexture(c);
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
function buildWaterDepthTex(T) {
  const res = 256, data = new Uint8Array(res * res * 4);
  for (let j = 0; j < res; j++) {
    const wz = (j + 0.5) / res * 1000;
    for (let i = 0; i < res; i++) {
      const wx = (i + 0.5) / res * 1000;
      const h = gh(wx, wz);
      const depth = Math.max(0, Math.min(1, (WATER_Y - h) / 3.6));
      const idx = (j * res + i) * 4;
      data[idx] = Math.round(depth * 255);
      data[idx + 1] = h > WATER_Y - 0.3 ? 255 : 0;
      data[idx + 2] = 0;
      data[idx + 3] = 255;
    }
  }
  const tex = new T.DataTexture(data, res, res, T.RGBAFormat);
  tex.magFilter = T.LinearFilter; tex.minFilter = T.LinearFilter;
  tex.wrapS = T.ClampToEdgeWrapping; tex.wrapT = T.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}
function makeWaterShaderMat(T) {
  const empty = new T.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1, T.RGBAFormat);
  empty.needsUpdate = true;
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uWind: { value: new T.Vector2(0.7, 0.4) },
      uDrift: { value: new T.Vector2() },
      uDepth: { value: empty },
      uDeepCol: { value: new T.Color(0x163d58) },
      uMidCol: { value: new T.Color(0x286783) },
      uShallowCol: { value: new T.Color(0x5ea9ad) },
      uSkyCol: { value: new T.Color(0xb8d4e8) },
      uSunCol: { value: new T.Color(0xffe4b2) },
      uSunDir: { value: new T.Vector3(-0.6, 0.42, 0.45).normalize() },
      uFogCol: { value: new T.Color(0x1e3547) },
      uFogNear: { value: 1250 },
      uFogFar: { value: 3400 },
      uFrozen: { value: 0 },
      uNight: { value: 0 },
      uDusk: { value: 0 },
      uSimple: { value: 0 }
    },
    vertexShader: `
      varying vec3 vWorld;
      varying float vDist;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime, uFogNear, uFogFar, uFrozen, uNight, uDusk, uSimple;
      uniform vec2 uWind;
      uniform vec2 uDrift;
      uniform sampler2D uDepth;
      uniform vec3 uDeepCol, uMidCol, uShallowCol, uSkyCol, uSunCol, uSunDir, uFogCol;
      varying vec3 vWorld;
      varying float vDist;
      float wh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1.0, 0.0)), f.x), mix(wh(i + vec2(0.0, 1.0)), wh(i + vec2(1.0)), f.x), f.y); }
      void main() {
        vec2 uv = vWorld.xz / 1000.0;
        float inMap = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        float depth = mix(1.0, texture2D(uDepth, clamp(uv, 0.004, 0.996)).r, inMap);
        if (depth <= 0.002) discard;

        // Mobile fallback: clean lightweight depth-ramp water (30 FPS budget without cutting desktop quality)
        if (uSimple > 0.5) {
          vec3 scol = mix(uShallowCol, uMidCol, smoothstep(0.03, 0.32, depth));
          scol = mix(scol, uDeepCol, smoothstep(0.28, 0.84, depth));
          float edgeRim = (1.0 - smoothstep(0.0, 0.05, depth)) * inMap * (1.0 - uFrozen * 0.75);
          scol = mix(scol, vec3(0.78, 0.85, 0.88), edgeRim * 0.52);
          scol = mix(scol, mix(vec3(0.54, 0.68, 0.78), vec3(0.08, 0.14, 0.22), uNight * 0.75), uFrozen * 0.86);
          float sa = clamp(mix(smoothstep(0.002, 0.055, depth) * 0.93 + smoothstep(0.35, 0.72, depth) * 0.07, 0.98, uFrozen), 0.0, 1.0);
          scol = mix(scol, uFogCol, smoothstep(uFogNear, uFogFar, vDist));
          gl_FragColor = vec4(scol, sa);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }

        // Smooth domain-warped organic watercolor wavelets (delicate fine gouache shimmer, zero thick zebra stripes!)
        float distFade = 1.0 - smoothstep(260.0, 1140.0, vDist);
        vec2 p = vWorld.xz * 0.082;
        vec2 wDir = normalize(uWind + vec2(0.001));
        vec2 wPerp = vec2(-wDir.y, wDir.x);
        vec2 pFlow = vec2(dot(p, wDir) * 2.1 - uTime * 0.36, dot(p, wPerp) * 5.2);
        vec2 drift = uDrift;
        float warp = sin(p.x * 0.53 + p.y * 0.71 + uTime * 0.32) * 1.15 + cos(p.x * 0.69 - p.y * 0.47 - uTime * 0.26) * 0.95;
        float w1 = sin(p.x * 1.23 + p.y * 0.49 + warp - drift.x * 1.2 + uTime * 0.68);
        float w2 = cos(p.x * 0.61 - p.y * 1.39 - warp * 0.8 + drift.y * 1.05 + uTime * 0.88);
        float w3 = sin(p.x * 2.37 - p.y * 1.93 + warp * 0.5 + uTime * 1.25) * 0.45;
        float w4 = cos(p.x * 3.81 + p.y * 3.13 - uTime * 1.65) * 0.24;
        float patchMask = smoothstep(0.18, 0.78, sin(p.x * 0.92 - p.y * 1.08 + uTime * 0.16) * 0.55 + cos(p.x * 1.28 + p.y * 0.76 - uTime * 0.13) * 0.45);
        float stroke2 = sin(pFlow.y * 2.85 - cos(pFlow.x * 2.15 - warp * 0.7) * 1.35 - uTime * 0.98);
        vec2 wq = vec2(dot(vWorld.xz, wDir), dot(vWorld.xz, wPerp)) + vec2(warp * 0.9, warp * 0.5);
        float dab1 = wn(wq * vec2(0.46, 0.105) + vec2(-uTime * 0.42, 3.0)), dab2 = wn(wq * vec2(1.25, 0.30) + vec2(-uTime * 0.80, 11.0)), dab3 = wn(wq * vec2(2.7, 0.72) + vec2(-uTime * 1.3, 23.0));
        float dabs = dab1 * 0.26 + dab2 * 0.42 + dab3 * 0.32;
        float rippleRibbon = smoothstep(0.55, 0.80, dabs) * (0.45 + 0.55 * patchMask) * (0.10 + 0.90 * distFade);
        float rippleTrough = smoothstep(0.52, 0.78, 1.0 - dabs) * (0.35 + 0.65 * patchMask) * (0.10 + 0.90 * distFade);
        float waveH = (w1 + w2 + w3 + w4) * (1.0 - uFrozen);
        float nAmp = (0.044 * (0.25 + 0.75 * distFade)) * (1.0 - uFrozen * 0.85);
        vec2 chop = wDir * ((dab2 - 0.5) * 0.16 + (dab3 - 0.5) * 0.14) * (0.25 + 0.75 * distFade) * (1.0 - uFrozen);
        vec3 N = normalize(vec3(
          (w1 * 0.6 + w3 * 1.1 - w4 * 0.9) * nAmp + chop.x,
          1.0,
          (w2 * 0.6 - w3 * 0.9 + w4 * 1.1) * nAmp + chop.y
        ));

        vec3 V = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), mix(118.0, 28.0, uFrozen)) * (1.0 - uNight * 0.85);

        // Depth ramp (linear RGB): warm sunlit sandy shoal -> luminous Nordic turquoise shallows -> cerulean-slate deep sea
        vec3 sandShoal = mix(vec3(0.54, 0.56, 0.47), vec3(0.14, 0.19, 0.24), uNight * 0.78);
        vec3 col = mix(sandShoal, uShallowCol, smoothstep(0.008, 0.085, depth));
        col = mix(col, uMidCol, smoothstep(0.06, 0.32, depth));
        col = mix(col, uDeepCol, smoothstep(0.28, 0.84, depth));
        // Subtle painterly watercolor wavelet highlights & troughs (serene Nordic water, zero harsh stripes!)
        col *= 0.97 + waveH * 0.026 * (0.25 + 0.75 * distFade);
        vec3 crestTint = mix(uSkyCol * 1.06, vec3(0.26, 0.34, 0.44), uNight * 0.75);
        col = mix(col, crestTint, rippleRibbon * 0.13 * (1.0 - uFrozen * 0.88));
        col = mix(col, uDeepCol * 0.72, rippleTrough * 0.30 * (1.0 - uFrozen * 0.88));
        col = mix(col, uSkyCol, fres * mix(0.34, 0.50, uFrozen));
        // Crisp warm golden sun sparkle dancing across wave ripples (like concept-3d-village.jpg & 01-explore-clean.jpg!)
        float glint = pow(max(dot(N, H), 0.0), mix(78.0, 24.0, uFrozen)) * (1.0 - uNight * 0.85);
        col += uSunCol * (spec * 0.62 + glint * 0.52 + rippleRibbon * 0.05 * (1.0 - uNight)) * mix(0.42 + 0.58 * distFade, 0.30, uFrozen);

        // Crisp multi-band animated warm paper-cream surf foam + delicate shoreline wash contour (concept-v2)
        float shoreZone = (1.0 - smoothstep(0.006, 0.26, depth)) * inMap;
        float edgeRim = smoothstep(0.004, 0.022, depth) * (1.0 - smoothstep(0.022, 0.068, depth)) * inMap;
        float inkBank = smoothstep(0.014, 0.042, depth) * (1.0 - smoothstep(0.042, 0.098, depth)) * inMap * distFade;
        float surf1 = sin(depth * 44.0 - uTime * 1.85 + w1 * 1.7 + warp * 0.9);
        float surf2 = sin(depth * 24.0 - uTime * 1.15 - w2 * 1.4 + warp * 0.6);
        float surfCrest = (smoothstep(0.32, 0.85, surf1) * 0.56 + smoothstep(0.48, 0.92, surf2) * 0.32) * shoreZone * smoothstep(0.015, 0.055, depth);
        float foam = clamp((edgeRim * 0.68 + surfCrest) * (1.0 - uFrozen * 0.72), 0.0, 0.86);
        vec3 foamCol = mix(vec3(0.95, 0.93, 0.87), vec3(0.24, 0.29, 0.38), uNight * 0.75);
        col = mix(col, col * 0.88, inkBank * 0.22 * (1.0 - uFrozen));
        col = mix(col, foamCol, foam);

        // Frozen winter sea/river ice blend with soft snowdrifts & crisp pale ice veins
        float driftMask = smoothstep(-0.25, 0.75, w1 * 0.55 + w2 * 0.45);
        float iceVein = smoothstep(0.045, 0.0, abs(wn(vWorld.xz * 0.045 + 3.0) - 0.5)) * smoothstep(0.35, 0.6, wn(vWorld.xz * 0.021)) * distFade;
        vec3 iceBase = mix(vec3(0.56, 0.69, 0.80), vec3(0.76, 0.83, 0.89), driftMask * 0.65);
        iceBase = mix(iceBase, vec3(0.88, 0.93, 0.97), iceVein * 0.42);
        vec3 iceCol = mix(iceBase, vec3(0.08, 0.14, 0.22), uNight * 0.75);
        col = mix(col, iceCol, uFrozen * 0.88);

        col *= mix(vec3(1.0), vec3(0.30, 0.37, 0.56), uDusk); // the lamp of the scene does not reach this card by itself
        float alpha = mix(max(smoothstep(0.002, 0.055, depth) * 0.93 + smoothstep(0.35, 0.72, depth) * 0.07, foam * 0.92), 0.98, uFrozen);
        alpha = clamp(alpha, 0.0, 1.0);

        float fogF = smoothstep(uFogNear, uFogFar, vDist);
        col = mix(col, uFogCol, fogF);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}
function makeSkyDome(T) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uHorizon: { value: new T.Color(0x9ab8cc) },
      uMidSky: { value: new T.Color(0x5b82a6) },
      uZenith: { value: new T.Color(0x27476c) },
      uSunCol: { value: new T.Color(0xffe1a8) },
      uSunDir: { value: new T.Vector3(-0.6, 0.35, 0.45).normalize() },
      uSunGlow: { value: 0.45 },
      uComet: { value: 0.0 },
      uCometDir: { value: new T.Vector3(0.42, 0.38, -0.82).normalize() }
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uHorizon, uMidSky, uZenith, uSunCol, uSunDir, uCometDir;
      uniform float uSunGlow, uComet;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.24, h));
        col = mix(col, uZenith, smoothstep(0.20, 0.78, h));
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunCol * (pow(sunAmt, 14.0) * 0.38 + pow(sunAmt, 96.0) * 0.55) * uSunGlow;
        if (uComet > 0.01) {
          vec3 cDir = normalize(uCometDir);
          float cCore = pow(max(dot(d, cDir), 0.0), 420.0);
          float cHalo = pow(max(dot(d, cDir), 0.0), 64.0) * 0.38;
          vec3 tAxis = normalize(vec3(-0.36, 0.52, -0.77));
          vec3 rel = d - cDir;
          float along = dot(rel, tAxis);
          float perp = length(rel - tAxis * along);
          float tailMask = smoothstep(0.0, 0.03, along) * (1.0 - smoothstep(0.04, 0.28, along));
          float tailWidth = mix(0.008, 0.036, clamp(along / 0.26, 0.0, 1.0));
          float tail = tailMask * exp(-pow(perp / tailWidth, 2.0)) * 0.55;
          col += vec3(1.0, 0.92, 0.74) * (cCore * 1.4 + cHalo + tail) * uComet;
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new T.Mesh(new T.SphereGeometry(3500, 24, 14), mat);
  mesh.position.set(500, 0, 500);
  mesh.frustumCulled = false;
  return { mesh, mat };
}
function makeSmokeSystem(T, maxPts = 560) {
  const pos = new Float32Array(maxPts * 3);
  const sizes = new Float32Array(maxPts);
  const alphas = new Float32Array(maxPts);
  const darks = new Float32Array(maxPts);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new T.BufferAttribute(sizes, 1));
  geo.setAttribute('aAlpha', new T.BufferAttribute(alphas, 1));
  geo.setAttribute('aDark', new T.BufferAttribute(darks, 1));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: makeSmokeTex(T) },
      uColor: { value: new T.Color(0xede6da) }
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aDark;
      varying float vAlpha;
      varying float vDark;
      void main() {
        vAlpha = aAlpha;
        vDark = aDark;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * (520.0 / max(18.0, -mv.z)), 1.5, 96.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      varying float vAlpha;
      varying float vDark;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float a = tex.a * vAlpha;
        if (a < 0.008) discard;
        vec3 baseCol = mix(uColor, vec3(0.14, 0.12, 0.11), vDark);
        gl_FragColor = vec4(baseCol * tex.rgb, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const pts = new T.Points(geo, mat);
  pts.frustumCulled = false;
  return { pts, geo, mat, pos, sizes, alphas, darks, max: maxPts };
}
function makeEmberSystem(T, maxPts = 320) {
  // Glowing rising sparks & flames for active raids/fires, ceremonial bonfires (S.rites) & working smithy forges (+1 call only when active)
  const pos = new Float32Array(maxPts * 3);
  const sizes = new Float32Array(maxPts);
  const alphas = new Float32Array(maxPts);
  const heat = new Float32Array(maxPts);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new T.BufferAttribute(sizes, 1));
  geo.setAttribute('aAlpha', new T.BufferAttribute(alphas, 1));
  geo.setAttribute('aHeat', new T.BufferAttribute(heat, 1));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      uMap: { value: makeParticleTex(T) }
    },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aHeat;
      varying float vAlpha;
      varying float vHeat;
      void main() {
        vAlpha = aAlpha;
        vHeat = aHeat;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * (520.0 / max(18.0, -mv.z)), 2.0, 68.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying float vAlpha;
      varying float vHeat;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float a = tex.a * vAlpha;
        if (a < 0.01) discard;
        vec3 col = mix(vec3(1.0, 0.34, 0.08), vec3(1.0, 0.86, 0.42), vHeat);
        gl_FragColor = vec4(col * 1.15, a);
      }
    `
  });
  const pts = new T.Points(geo, mat);
  pts.frustumCulled = false;
  pts.visible = false;
  return { pts, geo, mat, pos, sizes, alphas, heat, max: maxPts };
}
function makePennantGeo(T, village = false) {
  // Segmented medieval swallowtail war pennant pinned at x=0 for GPU cloth wave animation
  const segs = 6, len = 13.5, h0 = 6.4;
  const pos = [], uvs = [], cols = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = u * len;
    const halfH = h0 * 0.5 * (1 - u * (village ? 0.08 : 0.36));
    const notch = !village && i === segs ? -2.8 : 0;
    // Top, middle, bottom vertices so last column forms a clean swallowtail notch
    pos.push(x, halfH, 0, x + notch, 0, 0, x, -halfH, 0);
    uvs.push(u, 1, u, 0.5, u, 0);
    // Warm gilded/crimson trim along borders & swallowtail tips, bright heraldic cloth center
    const tip = u > 0.7 ? 0.85 : 1.0;
    cols.push(1.0, 0.72 * tip, 0.58 * tip, 1.0, 1.0, 1.0, 1.0, 0.72 * tip, 0.58 * tip);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 3, b = (i + 1) * 3;
    // Upper ribbon strip
    idx.push(a, a + 1, b, b, a + 1, b + 1);
    // Lower ribbon strip
    idx.push(a + 1, a + 2, b + 1, b + 1, a + 2, b + 2);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uvs), 2));
  g.setAttribute('color', new T.BufferAttribute(new Float32Array(cols), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function makeParticleTex(T) {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 1, 16, 16, 15);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.55, 'rgba(255,255,255,0.65)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const tex = new T.CanvasTexture(c);
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
function gableRoofGeo(T, ridgeAlongZ, overX = 0.08, overZ = 0.12) {
  const hx = 0.5 + overX, hz = 0.5 + overZ;
  const tris = [], uvs = [];
  const tri = (a, b, c, ua, ub, uc) => {
    tris.push(...a, ...b, ...c);
    uvs.push(...ua, ...ub, ...uc);
  };
  const quad = (a, b, c, d) => {
    tri(a, b, c, [0, 0], [1, 0], [1, 1]);
    tri(a, c, d, [0, 0], [1, 1], [0, 1]);
  };
  if (ridgeAlongZ) {
    const fl = [-hx, 0, hz], fr = [hx, 0, hz], bl = [-hx, 0, -hz], br = [hx, 0, -hz];
    const tf = [0, 1, hz], tb = [0, 1, -hz];
    quad(bl, fl, tf, tb);
    quad(fr, br, tb, tf);
    tri(fl, fr, tf, [0, 0], [1, 0], [0.5, 1]);
    tri(br, bl, tb, [0, 0], [1, 0], [0.5, 1]);
    quad(bl, br, fr, fl);
  } else {
    const fl = [-hx, 0, hz], fr = [hx, 0, hz], bl = [-hx, 0, -hz], br = [hx, 0, -hz];
    const tl = [-hx, 1, 0], tr = [hx, 1, 0];
    quad(fl, fr, tr, tl);
    quad(br, bl, tl, tr);
    tri(bl, fl, tl, [0, 0], [1, 0], [0.5, 1]);
    tri(fr, br, tr, [0, 0], [1, 0], [0.5, 1]);
    quad(bl, br, fr, fl);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(tris), 3));
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uvs), 2));
  g.computeVertexNormals();
  return g;
}
function makeGardenBedGeo(T) {
  // Sculpted medieval furrowed kitchen garden (low split-log frame + 4 tilled loam soil ridges + leafy cabbage/herb clusters, snow-ready!)
  const pos = [], norm = [], col = [];
  const pushBox = (cx, cy, cz, sx, sy, sz, cr, cg, cb) => {
    const g0 = new T.BoxGeometry(sx, sy, sz);
    const nonIdx = g0.index ? g0.toNonIndexed() : g0;
    const pa = nonIdx.attributes.position, na = nonIdx.attributes.normal;
    for (let i = 0; i < pa.count; i++) {
      pos.push(pa.getX(i) + cx, pa.getY(i) + cy, pa.getZ(i) + cz);
      norm.push(na.getX(i), na.getY(i), na.getZ(i));
      const shade = na.getY(i) > 0.5 ? 1.06 : 0.82;
      col.push(cr * shade, cg * shade, cb * shade);
    }
    if (nonIdx !== g0) nonIdx.dispose();
    g0.dispose();
  };
  // Low weathered split-log edging around 7.2 x 5.0 plot
  pushBox(0, 0.14, -2.45, 7.3, 0.28, 0.26, 0.26, 0.18, 0.11);
  pushBox(0, 0.14,  2.45, 7.3, 0.28, 0.26, 0.26, 0.18, 0.11);
  pushBox(-3.55, 0.14, 0, 0.26, 0.28, 5.1, 0.26, 0.18, 0.11);
  pushBox( 3.55, 0.14, 0, 0.26, 0.28, 5.1, 0.26, 0.18, 0.11);
  // Tilled dark-loam base + 4 raised soil ridges
  pushBox(0, 0.05, 0, 7.0, 0.12, 4.7, 0.14, 0.095, 0.058);
  for (let r = 0; r < 4; r++) {
    const rz = -1.62 + r * 1.08;
    pushBox(0, 0.16, rz, 6.4, 0.18, 0.58, 0.18, 0.125, 0.075);
    // Clustered kitchen herbs / cabbages nestled along the furrow
    for (let k = 0; k < 5; k++) {
      const kx = -2.45 + k * 1.22 + ((r % 2) * 0.28 - 0.14);
      const sz = 0.44 + ((r * 3 + k) % 3) * 0.09;
      const gVar = ((r + k) % 2) ? [0.16, 0.28, 0.09] : [0.21, 0.33, 0.11];
      pushBox(kx, 0.30, rz, sz, sz * 0.52, sz * 0.92, gVar[0], gVar[1], gVar[2]);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(norm), 3));
  geo.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3));
  return geo;
}
function wheatGeo(T) {
  // Cluster of 4 slender tapered wheat stalks (1 InstancedMesh draw call for all fields!)
  const tris = [];
  const addStalk = (ox, oz, r, h, leanX, leanZ) => {
    const seg = 4;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const x0 = ox + Math.cos(a0) * r, z0 = oz + Math.sin(a0) * r;
      const x1 = ox + Math.cos(a1) * r, z1 = oz + Math.sin(a1) * r;
      tris.push(x1, 0, z1, x0, 0, z0, ox + leanX, h, oz + leanZ);
    }
  };
  addStalk(-0.9, -0.8, 0.72, 1.0, -0.22, -0.14);
  addStalk(0.95, -0.7, 0.68, 0.92, 0.2, -0.18);
  addStalk(-0.7, 0.95, 0.7, 0.96, -0.16, 0.24);
  addStalk(0.85, 0.85, 0.74, 1.05, 0.22, 0.16);
  addStalk(0, 0, 0.78, 1.08, 0.05, -0.05);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(tris), 3));
  g.computeVertexNormals();
  return g;
}
function init3D() {
  const T = THREE;
  V3.scene = new T.Scene();
  // Г2: MacBook & iPad (including iPad Pro 11 portrait 834x1194) run full Style V; only narrow phone viewports use fallback mode.
  const isMob3 = Math.min(plate.clientWidth || window.innerWidth, window.innerHeight || 9999) < 600;
  V3.isMob = isMob3;
  V3.cam = new T.PerspectiveCamera(42, 1, 2, 6200);
  V3.cam.position.set(500, 640, 1180);
  V3.ren = new T.WebGLRenderer({ antialias: !isMob3, powerPreference: 'high-performance' });
  // Г2: full Retina DPR up to 2.0 on MacBook & iPad; compact 1.25 cap on phone fallback.
  V3.ren.setPixelRatio(window.__winterFast === 'rough' ? 0.4 : Math.min(isMob3 ? 1.25 : 2, devicePixelRatio || 1));
  if (T.SRGBColorSpace) V3.ren.outputColorSpace = T.SRGBColorSpace;
  V3.ren.shadowMap.enabled = !isMob3;
  V3.ren.shadowMap.type = T.PCFSoftShadowMap;
  V3.ren.toneMapping = T.ACESFilmicToneMapping;
  V3.ren.toneMappingExposure = 1.04;
  V3.ren.domElement.className = 'v3c'; V3.ren.domElement.style.touchAction = 'none';
  V3.ctxLost = false;
  V3.ren.domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    V3.ctxLost = true;
  }, false);
  V3.ren.domElement.addEventListener('webglcontextrestored', () => {
    V3.ctxLost = false;
    V3.texKey = ''; V3.terrBaseKey = ''; V3.treeKey = ''; V3.objKey = ''; V3.atmoKey = '';
    if (V3.tex) V3.tex.needsUpdate = true;
    if (V3.depthTex) V3.depthTex.needsUpdate = true;
    if (V3.wallTex) V3.wallTex.needsUpdate = true;
    if (V3.roofTex) V3.roofTex.needsUpdate = true;
    if (V3.paperTex) V3.paperTex.needsUpdate = true;
  }, false);
  plate.insertBefore(V3.ren.domElement, $('v3lab'));
  V3.ctl = new T.OrbitControls(V3.cam, V3.ren.domElement);
  V3.ctl.target.set(500, 0, 520); V3.ctl.enableDamping = true; V3.ctl.dampingFactor = 0.08;
  V3.ctl.maxPolarAngle = 1.34; V3.ctl.minDistance = 22; V3.ctl.maxDistance = 3200; V3.ctl.update();
  V3.ctl.addEventListener('start', () => {
    if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
    if (V3.dragging) { follow = false; V3.fly = null; }
  });
  V3.ctl.addEventListener('end', syncCameraZoom);

  // Subtle neutral IBL bounce on desktop so shadows under eaves & streets stay rich, never muddy black
  if (!isMob3 && T.PMREMGenerator && T.RoomEnvironment) {
    const pmrem = new T.PMREMGenerator(V3.ren);
    const room = new T.RoomEnvironment();
    V3.envRT = pmrem.fromScene(room, 0.04);
    V3.scene.environment = V3.envRT.texture;
    if ('environmentIntensity' in V3.scene) V3.scene.environmentIntensity = 0.24;
    room.dispose();
    pmrem.dispose();
  }

  // Three-point physically-based lighting rig (three.js r170 units) with camera-tracked soft shadows
  V3.hemi = new T.HemisphereLight(0xc6e2ff, 0x7a6a4c, 1.32); V3.scene.add(V3.hemi);
  V3.sun = new T.DirectionalLight(0xffeed2, 2.65);
  V3.sun.position.set(160, 320, 760);
  V3.sun.castShadow = !isMob3;
  V3.sun.shadow.mapSize.set(2048, 2048);
  V3.sun.shadow.camera.near = 40;
  V3.sun.shadow.camera.far = 1750;
  V3.sun.shadow.bias = -0.0004;
  V3.sun.shadow.normalBias = 0.45;
  V3.scene.add(V3.sun);
  V3.scene.add(V3.sun.target);
  V3.fillLight = new T.DirectionalLight(0x8cb8e4, 0.52);
  V3.fillHome = [850, 320, 120]; V3.fillLight.position.set(...V3.fillHome);
  V3.scene.add(V3.fillLight);

  // Atmospheric gradient sky dome (+1 draw call, melts horizon seamlessly into sea fog)
  V3.sky = makeSkyDome(T);
  V3.scene.add(V3.sky.mesh);

  V3.texCv = document.createElement('canvas'); V3.texCv.width = V3.texCv.height = 2048;
  V3.terrCv = document.createElement('canvas'); V3.ownCv = document.createElement('canvas');
  V3.tex = new T.CanvasTexture(V3.texCv); V3.tex.anisotropy = 4;
  if (T.SRGBColorSpace) V3.tex.colorSpace = T.SRGBColorSpace;
  V3.wallTex = makeGrainTex(T, false, 18);
  V3.roofTex = makeGrainTex(T, true, 24);

  const lam = (c, opts = {}, rough = 0.90) => isMob3
    ? new T.MeshLambertMaterial({ color: c, ...opts })
    : new T.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0.0, envMapIntensity: 0.32, ...opts });
  const hasVC = geo => !!(geo && geo.attributes && geo.attributes.color);

  V3.groundGeo = new T.PlaneGeometry(1000, 1000, 150, 150); V3.groundGeo.rotateX(-Math.PI / 2); V3.groundGeo.translate(500, 0, 500);
  const groundMat = lam(0xffffff, { map: V3.tex }, 0.94);
  V3.cloudUniform = { value: 0 };
  V3.wetUniform = { value: 0 };
  V3.autumnUniform = { value: 0 };
  if (!isMob3) {
    // High-frequency watercolor ground brushwork + granite cliffs + rain-slick muddy wheel ruts + cloud shadows (0 extra draw calls!)
    groundMat.onBeforeCompile = shader => {
      shader.uniforms.uSoilBrush = { value: V3.kit.mats.earth.map };
      shader.uniforms.uCloudTime = V3.cloudUniform;
      shader.uniforms.uRainWet = V3.wetUniform;
      shader.uniforms.uAutumn = V3.autumnUniform;
      shader.uniforms.uSnowG = V3.kit.snowUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGndWPos;\nvarying vec3 vGndWNorm;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGndWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvGndWNorm = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
uniform sampler2D uSoilBrush;
uniform float uCloudTime;
uniform float uRainWet;
uniform float uAutumn, uSnowG;
varying vec3 vGndWPos;
varying vec3 vGndWNorm;
float gHash2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
float gNoise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(gHash2(i),gHash2(i+vec2(1.0,0.0)),f.x),mix(gHash2(i+vec2(0.0,1.0)),gHash2(i+vec2(1.0,1.0)),f.x),f.y);}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
vec2 gWP = vGndWPos.xz;
// Trodden snow is grey, not yellow: clay hardly shows through it
if (uSnowG > 0.01) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.32, 0.56, 0.12))) * vec3(0.95, 1.00, 1.07), 0.72 * uSnowG);
float gSlope = 1.0 - clamp(vGndWNorm.y, 0.0, 1.0);
// Smooth multi-octave northern granite-slate rock on genuinely steep cliff faces (zero zebra banding!)
float cliffK = smoothstep(0.16, 0.42, gSlope) * smoothstep(-1.5, 4.5, vGndWPos.y);
if (cliffK > 0.005) {
  float r1 = gNoise2(gWP * 0.16 + vec2(vGndWPos.y * 0.22, -vGndWPos.y * 0.14));
  float r2 = gNoise2(gWP * 0.58 + vec2(11.3, vGndWPos.y * 0.48));
  float r3 = gNoise2(gWP * 1.9 + vec2(4.1, 19.7));
  float grain = r1 * 0.52 + r2 * 0.32 + r3 * 0.16;
  vec3 granite = mix(vec3(0.28, 0.27, 0.24), vec3(0.50, 0.47, 0.41), grain);
  diffuseColor.rgb = mix(diffuseColor.rgb, granite, cliffK * 0.70);
}
// Close-up watercolor meadow, dirt-track grit & autumn fallen leaf flecks (eliminates flat plastic ground!)
float gCamD = length(cameraPosition - vGndWPos);
float gDetF = 1.0 - smoothstep(95.0, 560.0, gCamD);
// Detect warm sandy dirt roads, dark muddy wheel ruts & packed earth pads (higher red than green)
float earthMask = clamp((diffuseColor.r - diffuseColor.g) * 6.2 - 0.04, 0.0, 1.0) * smoothstep(0.025, 0.14, diffuseColor.r) * (1.0 - cliffK);
if (gDetF > 0.005) {
  // Keep broken strokes attached to the terrain even while orbiting.
  vec3 soil = texture2D(uSoilBrush, gWP / 24.0).rgb;
  float tooth = dot(soil, vec3(0.3,0.6,0.1)) - 0.51;
  diffuseColor.rgb *= 1.0 + tooth * (0.60 + 0.25 * earthMask) * gDetF;
  float nLo = gNoise2(gWP * 0.14) - 0.5;
  float nMid = gNoise2(gWP * 0.68 + vec2(17.3, 9.1)) - 0.5;
  float nHi = gNoise2(gWP * 2.55 + vec2(4.7, 31.4)) - 0.5;
  float micro = nLo * 0.44 + nMid * 0.36 + nHi * 0.20;
  diffuseColor.rgb *= 1.0 + micro * 0.36 * gDetF;
  diffuseColor.rgb += vec3(0.024, 0.018, 0.004) * max(0.0, nLo * 0.5 + nMid + nHi * 0.5) * gDetF;
  // Scattered dry rusty/golden fallen leaf specks across autumn verges & grass (concept-v2)
  if (uAutumn > 0.01 && vGndWPos.y > -2.5) {
    float lf1 = gNoise2(gWP * 1.55 + vec2(3.7, 14.2));
    float lf2 = gNoise2(gWP * 4.40 + vec2(21.1, 8.3));
    float leafPatch = smoothstep(0.60, 0.85, lf1 * 0.55 + lf2 * 0.45) * (1.0 - cliffK) * gDetF * uAutumn;
    vec3 leafTint = mix(vec3(0.56, 0.28, 0.08), vec3(0.78, 0.50, 0.14), smoothstep(0.35, 0.72, lf2));
    diffuseColor.rgb = mix(diffuseColor.rgb, leafTint, leafPatch * mix(0.30, 0.48, earthMask));
  }
}
// Rain-darkened wet earth & glistening rainwater-filled muddy wheel tracks (мокрая колея после дождя!)
if (uRainWet > 0.01 && vGndWPos.y > -3.2) {
  float p1 = gNoise2(gWP * 0.28 + vec2(9.2, 4.1));
  float p2 = gNoise2(gWP * 1.10 + vec2(18.7, 27.3));
  float rutDarkness = 1.0 - smoothstep(0.08, 0.32, diffuseColor.r);
  float puddleK = clamp((smoothstep(0.40, 0.72, p1 * 0.62 + p2 * 0.38) * 0.85 + rutDarkness * 0.55) * earthMask, 0.0, 1.0) * uRainWet;
  // Darken soaked mud on roads/yards sharply; soften damp meadow grass
  float mudDark = mix(0.16, 0.56, earthMask) * uRainWet;
  diffuseColor.rgb *= (1.0 - mudDark);
  // Subtle glossy overcast-sky reflection shimmering inside rainwater puddles in the ruts!
  vec3 vDir = normalize(cameraPosition - vGndWPos);
  float fresW = pow(1.0 - max(vDir.y, 0.0), 2.2);
  vec3 skySheen = mix(vec3(0.28, 0.34, 0.38), vec3(0.58, 0.65, 0.69), fresW);
  diffuseColor.rgb = mix(diffuseColor.rgb, skySheen, puddleK * (0.48 + fresW * 0.42));
}
// Soft slow-drifting cloud shadows gliding gently across the island!
vec2 cUV = gWP * 0.0055 + vec2(uCloudTime * 0.016, uCloudTime * 0.009);
float c1 = gNoise2(cUV);
float c2 = gNoise2(cUV * 2.15 + vec2(5.3, -2.7));
float cloudShade = smoothstep(0.48, 0.84, c1 * 0.65 + c2 * 0.35);
// Broad washes of drier and juicier meadow, seen best from above
float wide = gNoise2(gWP * 0.013 + 40.0) * 0.6 + gNoise2(gWP * 0.036 + 7.0) * 0.4;
diffuseColor.rgb *= mix(vec3(0.80, 0.86, 0.84), vec3(1.10, 1.05, 0.98), smoothstep(0.25, 0.75, wide));
float farK = smoothstep(260.0, 900.0, gCamD) * (1.0 - cliffK);
if (farK > 0.0) { float spot = gNoise2(gWP * 0.10) * 0.45 + gNoise2(gWP * 0.24 + 9.0) * 0.35 + gNoise2(gWP * 0.55 + 3.0) * 0.20; diffuseColor.rgb *= 1.0 + (spot - 0.56) * 0.62 * farK * (1.0 - uSnowG * 0.6); }
diffuseColor.rgb *= 1.03 - cloudShade * 0.14;`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
float gRDet = 1.0 - smoothstep(85.0, 420.0, length(cameraPosition - vGndWPos));
if (gRDet > 0.005) {
  float rn = gNoise2(vGndWPos.xz * 1.35 + vec2(8.1, 22.4)) - 0.5;
  roughnessFactor = clamp(roughnessFactor - rn * 0.16 * gRDet, 0.70, 0.99);
}
if (uRainWet > 0.01 && vGndWPos.y > -3.2) {
  float eW = clamp((diffuseColor.r - diffuseColor.g) * 6.0 - 0.05, 0.0, 1.0);
  float pn = gNoise2(vGndWPos.xz * 0.32 + vec2(9.2, 4.1)) * 0.65 + gNoise2(vGndWPos.xz * 1.15 + vec2(18.7, 27.3)) * 0.35;
  float mudGloss = mix(0.60, 0.14, smoothstep(0.38, 0.76, pn) * (0.35 + 0.65 * eW));
  roughnessFactor = mix(roughnessFactor, mudGloss, uRainWet * (0.55 + 0.45 * eW));
}`);
    };
  }
  V3.ground = new T.Mesh(V3.groundGeo, groundMat);
  V3.ground.receiveShadow = true;
  V3.scene.add(V3.ground);

  // Seamless seabed under outer ocean so ground bounds never show through translucent water
  V3.seabedMat = new T.MeshLambertMaterial({ color: 0x225676 });
  V3.seabed = new T.Mesh(new T.PlaneGeometry(13000, 13000).rotateX(-Math.PI / 2).translate(500, -16.2, 500), V3.seabedMat);
  V3.scene.add(V3.seabed);

  // Custom depth-aware animated water shader (full waves/foam on laptop; clean lightweight depth ramp on mobile)
  V3.waterMat = makeWaterShaderMat(T);
  if (isMob3 && V3.waterMat.uniforms?.uSimple) V3.waterMat.uniforms.uSimple.value = 1.0;
  V3.water = new T.Mesh(new T.PlaneGeometry(13000, 13000).rotateX(-Math.PI / 2).translate(500, WATER_Y, 500), V3.waterMat);
  V3.scene.add(V3.water);

  const mk = (geo, mat, n, cast = false, recv = false) => {
    const m = new T.InstancedMesh(geo, mat, n);
    m.count = 0; m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = recv;
    V3.scene.add(m); return m;
  };

  // Living forest (Л1 + Г6: multi-tier spruces, slender birches, multi-cluster broadleaves, rowans with autumn berries)
  const hasGLB = typeof GLB3D !== 'undefined';
  const pineGeoG = needleSpruce3D(T);
  const trunkGeoG = (hasGLB && GLB3D.pine?.trunk) || new T.CylinderGeometry(0.95, 1.4, 4.6, 5);
  V3.trees = mk(pineGeoG, lam(0xffffff, { vertexColors: hasVC(pineGeoG), map: leafSheet3D(T), alphaTest: 0.30 }, 0.91), 3000, true, true);
  V3.trunks = mk(trunkGeoG, lam(0xffffff, { vertexColors: hasVC(trunkGeoG) }, 0.94), 3200, true, false);
  const bushGeo = typeof makeBroadleafCrownGeo3D === 'function' ? makeBroadleafCrownGeo3D(T) : ((hasGLB && GLB3D.bush?.foliage) || (() => {
    const g0 = typeof makeLeafClusterGeo === 'function' ? makeLeafClusterGeo(T) : new T.DodecahedronGeometry(0.5, 0);
    g0.scale(7.8, 7.6, 7.8); return g0;
  })());
  V3.bushes = mk(bushGeo, lam(0xffffff, { vertexColors: hasVC(bushGeo), ...(typeof makeBroadleafCrownGeo3D === 'function' ? { map: leafSheet3D(T), alphaTest: 0.30 } : {}) }, 0.92), 2800, true, true);
  V3.stumps = mk(cutStump3D(T), lam(0xffffff, {vertexColors:true}, 0.94), 2600, false, true);
  const rockGeoG = (hasGLB && GLB3D.shoreRock?.rock) || new T.DodecahedronGeometry(4.4, 0);
  V3.hills = mk(rockGeoG, lam(0xffffff, { vertexColors: hasVC(rockGeoG) }, 0.84), 1400, true, true);
  // Stage C1b: Meadow wildflowers/ferns (flora.glb), riverbank reeds/cattails (reeds.glb) & soaring birds (bird.glb)
  if (hasGLB && GLB3D.flora?.tuft) V3.flora = mk(makeWildflowerTuftGeo3D(T).scale(1.3, 1.25, 1.3), lam(0xffffff, { vertexColors: true }, 0.94), 2600, false, true);
  if (hasGLB && GLB3D.reeds?.reeds) V3.reeds = mk(GLB3D.reeds.reeds, lam(0xffffff, { vertexColors: true }, 0.92), 950, false, true);
  if (hasGLB && GLB3D.bird?.bird) V3.birds = mk(GLB3D.bird.bird, lam(0xffffff, { vertexColors: true }, 0.86), 32, false, false);

  // Package 0 + Stage B2/B3/C2: Unified Building Model Kit (shared PBR bump materials + snow shader + embedded CC0 GLB pools)
  const roofXGeo = gableRoofGeo(T, false, 0.08, 0.12);
  const roofZGeo = gableRoofGeo(T, true, 0.12, 0.06);
  V3.kit = createBuildKit3D(T, V3.scene, V3.wallTex, V3.roofTex, roofXGeo, roofZGeo, isMob3);
  V3.g6 = typeof initNatureG6Pools3D === 'function' ? initNatureG6Pools3D(T, V3.scene, V3.kit, isMob3) : null;
  initMeadow3D(T);
  initGlowPools3D(T);
  V3.villageYards = {props: V3.kit.yardProps, leaf:[null,new T.Color(0xdbefaa),new T.Color(0xfffcde),new T.Color(0xffcd8a)]};
  V3.brewSmokes = [];
  V3.forges = [];
  if (V3.kit.applySnowShader) {
    V3.kit.applySnowShader(V3.trees.material, 0.80, 0.14, 0.0, 2.2, 0.85, true);
    V3.kit.applySnowShader(V3.bushes.material, 0.62, 0.10, -0.4, 1.4, 0.95, true);
    if (V3.kit.pools?.foliage?.mesh?.material) {
      V3.kit.applySnowShader(V3.kit.pools.foliage.mesh.material, 0.60, 0.08, -0.3, 1.3, 0.9, true);
    }
  }
  if (V3.kit.applyWindShader) {
    if (V3.flora) V3.kit.applyWindShader(V3.flora.material, 0.16, 0.02, 0.75, 1.25, false);
    if (V3.reeds) V3.kit.applyWindShader(V3.reeds.material, 0.30, 0.04, 1.4, 1.32, false);
  }
  // Warm reusable village hearth PointLights for cozy dusk/evening glow around hero's yard & village (+0 draw calls!)
  V3.nightLights = [];
  if (!isMob3) {
    for (let i = 0; i < 4; i++) {
      const pl = new T.PointLight(0xffa452, 0, 42, 1.75);
      pl.visible = false;
      V3.scene.add(pl);
      V3.nightLights.push(pl);
    }
  }

  // Villagers & children (villager.glb — multi-color medieval tunic, belt, boots, hair cap & warm face)
  const vilBodyG = (hasGLB && GLB3D.villager?.body) || new T.CylinderGeometry(1.05, 1.65, 5.6, 7);
  const vilHeadG = (hasGLB && GLB3D.villager?.head) || new T.SphereGeometry(1.45, 8, 6);
  V3.bodies = mk(vilBodyG, lam(0xffffff, { vertexColors: hasVC(vilBodyG) }, 0.88), 1600, true, false);
  V3.heads = mk(vilHeadG, lam(0xffffff, { vertexColors: hasVC(vilHeadG) }, 0.84), 1600, true, false);
  // Р3: Articulated arms (sleeve + hand, shoulder-pivoted) and legs (trouser + leather boot, hip-pivoted) (+2 draw calls total!)
  {
    const mkLimbGeo = (parts) => {
      const geoms = parts.map(([w, h, d, cx, cy, cz, hex]) => {
        const g0 = new T.BoxGeometry(w, h, d);
        g0.translate(cx, cy, cz);
        const non = g0.index ? g0.toNonIndexed() : g0;
        const cnt = non.attributes.position.count, col = new Float32Array(cnt * 3), c0 = new T.Color(hex);
        for (let i = 0; i < cnt; i++) { col[i * 3] = c0.r; col[i * 3 + 1] = c0.g; col[i * 3 + 2] = c0.b; }
        non.setAttribute('color', new T.BufferAttribute(col, 3));
        if (non !== g0) g0.dispose();
        return non;
      });
      const total = geoms.reduce((n, g) => n + g.attributes.position.count, 0);
      const pos = new Float32Array(total * 3), norm = new Float32Array(total * 3), col = new Float32Array(total * 3);
      let off = 0;
      for (const g of geoms) {
        const n = g.attributes.position.count;
        pos.set(g.attributes.position.array, off * 3);
        norm.set(g.attributes.normal.array, off * 3);
        col.set(g.attributes.color.array, off * 3);
        off += n; g.dispose();
      }
      const outG = new T.BufferGeometry();
      outG.setAttribute('position', new T.BufferAttribute(pos, 3));
      outG.setAttribute('normal', new T.BufferAttribute(norm, 3));
      outG.setAttribute('color', new T.BufferAttribute(col, 3));
      return outG;
    };
    const armGeo = mkLimbGeo([
      [0.54, 1.72, 0.56, 0, -0.86, 0, 0xffffff], // tunic sleeve (tinted per-villager via instanceColor)
      [0.44, 0.58, 0.46, 0, -1.96, 0.04, 0xf6dfc6] // warm hand
    ]);
    const legGeo = mkLimbGeo([
      [0.56, 1.32, 0.60, 0, -0.66, 0, 0x62503e], // wool trousers
      [0.62, 0.84, 0.88, 0, -1.72, 0.14, 0x35271c] // leather boot with forward toe
    ]);
    V3.arms = mk(armGeo, lam(0xffffff, { vertexColors: true }, 0.86), 3200, false, false);
    V3.legs = mk(legGeo, lam(0xffffff, { vertexColors: true }, 0.90), 3200, false, false);
  }
  // Stage C2: Distinct role silhouettes (warrior shield+spear, leader/priest/merchant cloaks, helmets & winter caps)
  if (hasGLB && GLB3D.props?.warriorGear) V3.wGear = mk(GLB3D.props.warriorGear, lam(0xffffff, { vertexColors: true }, 0.82), 400, true, false);
  if (hasGLB && GLB3D.props?.roleCloak) V3.cloaks = mk(GLB3D.props.roleCloak, lam(0xffffff, { vertexColors: true }, 0.90), 260, true, false);
  if (hasGLB && GLB3D.props?.headgear) V3.hats = mk(GLB3D.props.headgear, lam(0xffffff, { vertexColors: true }, 0.84), 900, true, false);
  V3.frustum = new T.Frustum(); V3.projMat = new T.Matrix4(); V3.pt = new T.Vector3(); V3.lod = 1;
  V3.selRing = new T.Mesh(
    new T.RingGeometry(1.7, 4.0, 48, 8).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffd766, vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false })
  );
  { const q = V3.selRing.geometry.attributes.position, c = []; for (let i = 0; i < q.count; i++) { const d = Math.abs(Math.hypot(q.getX(i), q.getZ(i)) - 2.85) / 1.15; c.push(1, 1, 1 - d * 0.5, Math.max(0, 1 - d) ** 1.5); } V3.selRing.geometry.setAttribute('color', new T.Float32BufferAttribute(c, 4)); }
  V3.selRing.visible = false; V3.scene.add(V3.selRing);
  // Glowing 3D relationship arcs above the selected villager (teal = kin/friend, crimson = enemy/rival; 0 draw calls when unselected!)
  V3.bondArcs = new T.Group();
  V3.bondArcs.visible = false;
  V3.bondArcKey = '';
  V3.scene.add(V3.bondArcs);

  const cartG = (hasGLB && GLB3D.cart?.cart) || new T.BoxGeometry(7, 4, 10);
  V3.cartGLB = !!(hasGLB && GLB3D.cart?.cart);
  V3.carts = mk(cartG, lam(V3.cartGLB ? 0xffffff : 0x8a5a2b, { vertexColors: hasVC(cartG) }, 0.88), 80, true, false);
  // Stage Д1: Segmented double-sided swallowtail war pennant waving in the wind (+0 draw calls, replaces cone)
  const flagMat = lam(0xffffff, { vertexColors: true, side: T.DoubleSide }, 0.82);
  if (V3.kit.applyWindShader) V3.kit.applyWindShader(flagMat, 1.15, 0.0, 11.5, 1.0, true);
  V3.flags = mk(makePennantGeo(T), flagMat, 24, true, false);
  V3.villageCloth = mk(makePennantGeo(T, true), flagMat, 256);
  V3.villagePoles = [];
  V3.poles = mk(new T.CylinderGeometry(0.32, 0.42, 26, 5), lam(0x523c26, {}, 0.88), 24, true, false);
  // Stage Д1: Ceremonial 3D rite rings (wedding/feast gold ring, funeral silver-slate ring; +1 draw call ONLY when S.rites active!)
  const riteRingMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.48, side: T.DoubleSide, depthWrite: false, toneMapped: false });
  V3.riteRings = mk(new T.RingGeometry(0.89, 1.0, 36).rotateX(-Math.PI / 2), riteRingMat, 16, false, false);

  // Sculpted carried loads (tied firewood bundle, burlap grain sack, hewn stone block, wooden pail)
  const logG = (hasGLB && GLB3D.props?.bundleWood) || (() => { const g0 = new T.CylinderGeometry(1, 1, 8, 6); g0.rotateZ(Math.PI / 2); return g0; })();
  const stoneG = (hasGLB && GLB3D.props?.stoneBlock) || new T.DodecahedronGeometry(0.92, 0);
  const sackG = (hasGLB && GLB3D.props?.grainSack) || new T.DodecahedronGeometry(0.95, 1);
  V3.propsGLB = !!(hasGLB && GLB3D.props?.grainSack);
  V3.cargoW = mk(logG, lam(V3.propsGLB ? 0xffffff : 0x7c532c, { vertexColors: hasVC(logG) }, 0.90), 600);
  V3.cargoS = mk(stoneG, lam(V3.propsGLB ? 0xffffff : 0x8d887e, { vertexColors: hasVC(stoneG) }, 0.86), 600);
  V3.cargoF = mk(sackG, lam(V3.propsGLB ? 0xffffff : 0xc6ae80, { vertexColors: hasVC(sackG) }, 0.92), 600);
  const bridgeG = (hasGLB && GLB3D.bridge?.bridge) || new T.BoxGeometry(24, 2.2, 11);
  V3.bridgeGLB = !!(hasGLB && GLB3D.bridge?.bridge);
  const bridgeMat = lam(V3.bridgeGLB ? 0xffffff : 0x8a653e, V3.bridgeGLB ? { vertexColors: hasVC(bridgeG) } : { map: V3.wallTex }, 0.88);
  if (V3.kit.applySnowShader) V3.kit.applySnowShader(bridgeMat, 0.78);
  V3.bridges = mk(bridgeG, bridgeMat, 80, true, true);
  V3.rails = V3.bridgeGLB ? null : mk(new T.BoxGeometry(24, 2.2, 0.7), lam(0x664628), 160, true, false);
  const wheatG = (hasGLB && (GLB3D.wheat?.stalks || GLB3D.wheat?.sheaf)) || wheatGeo(T);
  const wheatMat = lam(0xffffff, { vertexColors: hasVC(wheatG) }, 0.94);
  if (V3.kit.applyWindShader) V3.kit.applyWindShader(wheatMat, 0.42, 0.05, 0.95, 1.15, false);
  if (!isMob3) softPen3D(wheatMat, 0.34);
  V3.crops = mk(wheatG, wheatMat, 4800, false, true);
  // Soft billboarded chimney, campfire & dark raid smoke wisps (1 draw call, per-particle tint) + additive sparks/flames (1 draw call only when active)
  V3.smokeSys = makeSmokeSystem(T, 720);
  V3.scene.add(V3.smokeSys.pts);
  V3.emberSys = makeEmberSystem(T, 320);
  V3.scene.add(V3.emberSys.pts);
  V3.bucket = mk(new T.CylinderGeometry(0.72, 0.55, 1.35, 8), lam(0x765638), 200);
  // С1.5-UI: 3D felling axe (wooden haft + steel head merged into 1 draw call) & flying wood chips (+1 draw call only when chopping)
  {
    const mkColBox = (w, h, d, cx, cy, cz, hex) => {
      const g0 = new T.BoxGeometry(w, h, d);
      g0.translate(cx, cy, cz);
      const non = g0.index ? g0.toNonIndexed() : g0;
      const cnt = non.attributes.position.count, col = new Float32Array(cnt * 3), c0 = new T.Color(hex);
      for (let i = 0; i < cnt; i++) { col[i * 3] = c0.r; col[i * 3 + 1] = c0.g; col[i * 3 + 2] = c0.b; }
      non.setAttribute('color', new T.BufferAttribute(col, 3));
      if (non !== g0) g0.dispose();
      return non;
    };
    const haft = mkColBox(0.30, 3.9, 0.30, 0, 1.85, 0, 0x9c6a38);
    const head = mkColBox(0.26, 1.18, 1.45, 0, 3.45, 0.52, 0xd8e2ec);
    const edge = mkColBox(0.18, 1.12, 0.32, 0, 3.45, 1.28, 0xf2f7fc);
    const parts = [haft, head, edge];
    const total = parts.reduce((n, g) => n + g.attributes.position.count, 0);
    const pos = new Float32Array(total * 3), norm = new Float32Array(total * 3), col = new Float32Array(total * 3);
    let off = 0;
    for (const g of parts) {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, off * 3);
      norm.set(g.attributes.normal.array, off * 3);
      col.set(g.attributes.color.array, off * 3);
      off += n; g.dispose();
    }
    const axeGeo = new T.BufferGeometry();
    axeGeo.setAttribute('position', new T.BufferAttribute(pos, 3));
    axeGeo.setAttribute('normal', new T.BufferAttribute(norm, 3));
    axeGeo.setAttribute('color', new T.BufferAttribute(col, 3));
    V3.axe = mk(axeGeo, lam(0xffffff, { vertexColors: true }, 0.62), 64, true, false);
    V3.chips = mk(new T.BoxGeometry(0.62, 0.22, 0.32), lam(0xf2dca4, {}, 0.88), 160, false, false);
    // Р2: Merged wooden hoe / mattock for field & construction site workers (+1 draw call only when digging/tilling)
    const hoeHaft = mkColBox(0.24, 4.3, 0.24, 0, 2.05, 0, 0x8f6236);
    const hoeBlade = mkColBox(1.15, 0.22, 0.95, 0, 3.95, 0.55, 0x8a95a0);
    const hoeEdge = mkColBox(1.12, 0.16, 0.26, 0, 3.92, 1.05, 0xd8e0e8);
    const hParts = [hoeHaft, hoeBlade, hoeEdge];
    const hTot = hParts.reduce((n, g) => n + g.attributes.position.count, 0);
    const hPos = new Float32Array(hTot * 3), hNorm = new Float32Array(hTot * 3), hCol = new Float32Array(hTot * 3);
    let hOff = 0;
    for (const g of hParts) {
      const n = g.attributes.position.count;
      hPos.set(g.attributes.position.array, hOff * 3);
      hNorm.set(g.attributes.normal.array, hOff * 3);
      hCol.set(g.attributes.color.array, hOff * 3);
      hOff += n; g.dispose();
    }
    const hoeGeo = new T.BufferGeometry();
    hoeGeo.setAttribute('position', new T.BufferAttribute(hPos, 3));
    hoeGeo.setAttribute('normal', new T.BufferAttribute(hNorm, 3));
    hoeGeo.setAttribute('color', new T.BufferAttribute(hCol, 3));
    V3.hoe = mk(hoeGeo, lam(0xffffff, { vertexColors: true }, 0.72), 96, true, false);
  }
  V3.springM = mk(new T.CylinderGeometry(6.5, 6.5, 0.6, 16), lam(0x529dc8), 64, false, true);
  const hullG = (hasGLB && GLB3D.boat?.hull) || new T.BoxGeometry(26, 5, 10);
  const sailG = (hasGLB && GLB3D.boat?.sail) || new T.BoxGeometry(1, 18, 12);
  const goatG = (hasGLB && GLB3D.livestock?.animal) || new T.BoxGeometry(3.4, 2.6, 2);
  const deerG = (hasGLB && GLB3D.deer?.deer) || new T.BoxGeometry(2.8, 3, 6.5);
  V3.hull = mk(hullG, lam(0xffffff, { vertexColors: hasVC(hullG) }, 0.84), 80, true, false);
  V3.sail = mk(sailG, lam(0xffffff, { vertexColors: hasVC(sailG) }, 0.92), 80, true, false);
  V3.goat = mk(goatG, lam(0xffffff, { vertexColors: hasVC(goatG) }, 0.90), 400, true, false);
  if (hasGLB && GLB3D.cow?.cow) V3.cow = mk(GLB3D.cow.cow, lam(0xffffff, { vertexColors: true }, 0.88), 240, true, false);
  if (hasGLB && GLB3D.sheep?.sheep) V3.sheep = mk(GLB3D.sheep.sheep, lam(0xffffff, { vertexColors: true }, 0.94), 300, true, false);
  V3.garden = mk(makeGardenBedGeo(T), lam(0xffffff, { vertexColors: true }, 0.95), 900, false, true);
  if (V3.kit && V3.kit.applySnowShader) V3.kit.applySnowShader(V3.garden.material, 0.88);
  V3.wreckWood = mk(new T.BoxGeometry(14, 2.4, 3.6), lam(0x946641), 3, true, true);
  V3.deer = mk(deerG, lam(0xffffff, { vertexColors: hasVC(deerG) }, 0.88), 90, true, false);
  V3.deerGLB = !!(hasGLB && GLB3D.deer?.deer);
  V3.deerH = V3.deerGLB ? null : mk(new T.BoxGeometry(1.8, 2.4, 2.2), lam(0x8a5a32), 80, true, false);

  // Weather precipitation: crisp slanted rain streaks (LineSegments) + soft winter snowflakes (Points)
  const pCount = 900, pPos = new Float32Array(pCount * 3);
  V3.precipSeeds = new Float32Array(pCount * 4);
  for (let i = 0; i < pCount; i++) {
    V3.precipSeeds[i * 4] = ((i * 733) % 1000) / 1000 - 0.5;
    V3.precipSeeds[i * 4 + 1] = ((i * 389) % 1000) / 1000;
    V3.precipSeeds[i * 4 + 2] = ((i * 919) % 1000) / 1000 - 0.5;
    V3.precipSeeds[i * 4 + 3] = ((i * 197) % 1000) / 1000 * Math.PI * 2;
  }
  const pGeo = new T.BufferGeometry();
  pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
  V3.precipMat = new T.PointsMaterial({
    map: makeParticleTex(T), color: 0xf2f7fc, size: 3.1,
    transparent: true, opacity: 0.76, depthWrite: false, sizeAttenuation: true
  });
  V3.precip = new T.Points(pGeo, V3.precipMat);
  V3.precip.frustumCulled = false;
  V3.precip.visible = false;
  V3.scene.add(V3.precip);

  const rCount = 520, rPos = new Float32Array(rCount * 6);
  const rGeo = new T.BufferGeometry();
  rGeo.setAttribute('position', new T.BufferAttribute(rPos, 3));
  V3.rainMat = new T.LineBasicMaterial({ color: 0xb8d4ee, transparent: true, opacity: 0.48, depthWrite: false });
  V3.rainLines = new T.LineSegments(rGeo, V3.rainMat);
  V3.rainLines.frustumCulled = false;
  V3.rainLines.visible = false;
  V3.scene.add(V3.rainLines);

  // Р5: Tactile 3D world hover ground ring (+0 draw calls idle, +1 ONLY while hovering a clickable person/building/monument/forest)
  const hrGeo = new T.RingGeometry(0.84, 1.0, 36).rotateX(-Math.PI / 2);
  V3.hoverRingMat = new T.MeshBasicMaterial({ color: 0xe6be68, transparent: true, opacity: 0.78, side: T.DoubleSide, depthWrite: false, toneMapped: false });
  V3.hoverRing = new T.Mesh(hrGeo, V3.hoverRingMat);
  V3.hoverRing.frustumCulled = false;
  V3.hoverRing.visible = false;
  V3.hoverRingBaseR = 4;
  V3.hoverAt = 0;
  V3.scene.add(V3.hoverRing);

  V3.dummy = new T.Object3D(); V3.col = new T.Color();
  for (const m of [V3.trees, V3.trunks, V3.bushes, V3.hills, V3.bodies, V3.heads, V3.cloaks, V3.hats, V3.flags, V3.riteRings, V3.crops, V3.goat, V3.cow, V3.sheep, V3.deer, V3.flora, V3.reeds, V3.birds, V3.hull, V3.sail]) {
    if (m) m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3).fill(1), 3);
  }
  setupVillageFade3D(T);
  initPeople3D(T, V3.scene, isMob3);
  V3.atmoKey = '';
  V3.ray = new T.Raycaster(); V3.ptr = new T.Vector2();
  let down = null;
  V3.dragging = false;
  V3.ren.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; V3.dragging = true; });
  window.addEventListener('pointerup', () => { V3.dragging = false; });
  window.addEventListener('pointercancel', () => { V3.dragging = false; });
  V3.ren.domElement.addEventListener('pointermove', e => {
    if (typeof handle3DWayHover === 'function') handle3DWayHover(e);
    if (typeof DAY_SCENE !== 'undefined') DAY_SCENE.onHover3D(e);
    updateHoverRing3D(e);
  });
  V3.ren.domElement.addEventListener('pointerleave', () => {
    if (typeof scheduleHideWayTip === 'function') scheduleHideWayTip();
    if (typeof DAY_SCENE !== 'undefined') DAY_SCENE.onLeave();
    if (V3.hoverRing) V3.hoverRing.visible = false;
    if (V3.ren && V3.ren.domElement) V3.ren.domElement.style.cursor = '';
  });
  V3.ren.domElement.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = V3.ren.domElement.getBoundingClientRect();
    V3.ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    V3.ray.setFromCamera(V3.ptr, V3.cam);
    const hit = V3.ray.intersectObjects([V3.bodies, V3.heads])[0];
    const hitG = V3.ground && V3.ray.intersectObject(V3.ground)[0];
    let person = hit && V3.ids && V3.ids[hit.instanceId] != null ? S._a.get(V3.ids[hit.instanceId]) : null;
    // Живой мир: people are small from afar, so a press near one on the ground counts too
    const camDist = hitG ? V3.cam.position.distanceTo(hitG.point) : 400;
    if (!person && hitG && typeof pickPersonNear === 'function') person = pickPersonNear(hitG.point.x, hitG.point.z, Math.max(3, Math.min(14, camDist * 0.012)));
    if (typeof heroWalkClick === 'function' && heroWalkClick(hitG, person, e)) return;
    if (typeof clickWorld === 'function' && (person || hitG) && clickWorld(hitG ? hitG.point.x : 0, hitG ? hitG.point.z : 0, Math.max(2, Math.min(18, camDist * 0.01)), person)) return;
    if (hitG && typeof DAY_SCENE !== 'undefined') {
      if (DAY_SCENE.onSiteClickAt && DAY_SCENE.onSiteClickAt(hitG.point.x, hitG.point.z)) return;
      const rSpot = typeof pickRiverSpotAt === 'function' ? pickRiverSpotAt(S, hitG.point.x, hitG.point.z, 22) : null;
      if (rSpot && DAY_SCENE.onRiverSpotClick && DAY_SCENE.onRiverSpotClick(rSpot)) return;
    }
    if (typeof DAY_SCENE !== 'undefined' && DAY_SCENE.onForestClick) {
      const treeTargets = [V3.trees, V3.trunks, V3.g6?.birchTrunks, V3.g6?.birchCrowns].filter(Boolean);
      const hitTree = treeTargets.length ? V3.ray.intersectObjects(treeTargets)[0] : null;
      const pt = hitTree ? hitTree.point : (hitG ? hitG.point : null);
      if (pt && DAY_SCENE.onForestClick(pt.x, pt.z, !!hitTree)) return;
    }
    if (typeof handle3DWayClick === 'function') handle3DWayClick(e);
  });
  if (typeof initPainterly3D === 'function') initPainterly3D(T);
  new ResizeObserver(size3D).observe(plate);
  size3D();
  const landing = introOpen && firstLanding(S);
  if (typeof heroOn === 'function' && heroOn() && typeof focusHeroYard === 'function') focusHeroYard({ now: true });
  else if (landing) fly3D(landing.x1, landing.y1, true);
  else islandCamera(true);
}
function overviewDistance() {
  const vertical = V3.cam.fov * Math.PI / 360;
  return Math.max(1350, 510 / Math.sin(Math.min(vertical, Math.atan(Math.tan(vertical) * V3.cam.aspect))));
}
function syncCameraZoom() {
  if (!V3.on || !V3.ctl) return;
  const max = overviewDistance(), range = $('camZoom');
  const distance = V3.cam.position.distanceTo(V3.ctl.target);
  range.value = Math.round(Math.max(0, Math.min(100, 100 * Math.log(max / distance) / Math.log(max / V3.ctl.minDistance))));
}
function fly3D(x, z, now, distance = 420, overview = false, reframe = false) {
  if (!V3.ctl) return;
  V3.fly = { x, z, distance, overview, reframe };
  if (now || reduce) {
    const ty = overview ? 0 : Math.max(0, V3.heights ? gh(x, z) : 0);
    const cx = x + distance * 0.07, cz = z + distance * 0.68;
    const floorY = V3.heights ? Math.max(WATER_Y + 8, gh(cx, cz) + 14) : 14;
    V3.ctl.target.set(x, ty, z);
    V3.cam.position.set(cx, Math.max(ty + distance * 0.73, floorY), cz);
    V3.ctl.update(); V3.fly = null; syncCameraZoom();
  }
}
function islandCamera(now) {
  if (typeof stopVillageOrbit === 'function') stopVillageOrbit();
  follow = false;
  vt = { x: 500, y: 500, z: 1 };
  if (now || reduce) view = { ...vt };
  $('camZoom').value = 0;
  if (V3.ctl) fly3D(S.isle?.x ?? 500, S.isle?.y ?? 500, now, overviewDistance(), true);
}
function size3D() {
  if (!V3.ren) return;
  const w = plate.clientWidth, h = plate.clientHeight;
  V3.ren.setSize(w, h, false); V3.ren.domElement.style.width = w + 'px'; V3.ren.domElement.style.height = h + 'px';
  V3.cam.aspect = Math.max(1, w) / Math.max(1, h); V3.cam.updateProjectionMatrix();
  V3.ctl.maxDistance = Math.max(3200, overviewDistance());
  if (typeof sizePainterly3D === 'function') sizePainterly3D(w, h);
}
function hexOf(css) { V3.col.setStyle(css); return V3.col; }
function hsl3(h, dl = 0) { return new THREE.Color().setHSL(((h % 360) + 360) % 360 / 360, 0.58, ((C.dark ? 58 : 44) + dl) / 100); }
function paint3DGroundBase(W0, out, season) {
  // Smooth 256x256 per-pixel biome + directional hillshade + shoreline moisture base (upscaled smoothly to 2048x2048)
  const N = 256;
  out.width = out.height = N;
  const ctx = out.getContext('2d');
  const img = ctx.createImageData(N, N);
  const d = img.data;
  const winter = season === 0, spring = season === 1, autumn = season === 3;
  const ter = W0.ter;
  const mountainIsland = W0.islandType === 'bays';
  const cellT = (ci, cj) => ter[Math.min(49, Math.max(0, cj)) * 50 + Math.min(49, Math.max(0, ci))];
  // Natural sunlit watercolor northern island palette (warm golden-sage autumn meadows, dusty pine floor — concept-v2)
  const dk = C.dark ? 0.95 : 1.0;
  const grassRGB = winter ? [188, 198, 200] : autumn ? [164, 152, 92] : spring ? [122, 144, 82] : [116, 134, 78];
  const warmMeadowRGB = winter ? [180, 190, 194] : autumn ? [190, 169, 102] : spring ? [144, 156, 90] : [142, 147, 86];
  const forestRGB = winter ? [118, 134, 132] : autumn ? [98, 96, 62] : [68, 92, 58];
  const marshRGB = winter ? [146, 158, 156] : autumn ? [104, 114, 78] : [84, 110, 78];
  const hillRGB = winter ? [168, 176, 184] : autumn ? [156, 132, 92] : [138, 130, 94];
  const heatherRGB = winter ? [154, 162, 170] : autumn ? [146, 108, 80] : [126, 116, 92];
  const rockRGB = winter ? [138, 146, 154] : [122, 118, 110];
  const bankMossRGB = winter ? [128, 140, 140] : autumn ? [104, 118, 70] : [82, 114, 68];
  const sandRGB = winter ? [184, 182, 174] : [220, 201, 160];
  const wetSandRGB = winter ? [136, 140, 138] : [162, 144, 108];
  const bedShallowRGB = [146, 168, 162];
  const bedDeepRGB = [56, 98, 120];

  // Sun direction for terrain hillshade matching our golden-hour sun
  const lx = -0.72, ly = 0.52, lz = 0.46;
  for (let py = 0; py < N; py++) {
    const wz = (py + 0.5) / N * 1000;
    const fz = wz / 20 - 0.5, j0 = Math.floor(fz), tz = fz - j0;
    for (let px = 0; px < N; px++) {
      const wx = (px + 0.5) / N * 1000;
      const fx = wx / 20 - 0.5, i0 = Math.floor(fx), tx = fx - i0;
      const h = gh(wx, wz);

      // Finite-difference slope for directional hillshade (sculpted mountain ridges & cool valleys)
      const hx = (gh(wx + 4, wz) - gh(wx - 4, wz)) * 0.125;
      const hz = (gh(wx, wz + 4) - gh(wx, wz - 4)) * 0.125;
      const invLen = 1 / Math.hypot(-hx, 1, -hz);
      const ndl = (-hx * lx + ly - hz * lz) * invLen;
      const hillBoost = h > 8 ? Math.min(1, (h - 8) / 20) : 0;
      const shade = (0.70 - hillBoost * 0.20) + Math.max(0, Math.min(1, ndl)) * (0.48 + hillBoost * 0.28);

      // Subtle deterministic multi-octave organic pasture/soil mottling
      const n1 = Math.sin(wx * 0.045 + wz * 0.031) * Math.cos(wz * 0.039 - wx * 0.023);
      const n2 = Math.sin(wx * 0.115 - wz * 0.087) * 0.5;
      const mottle = 1 + (n1 * 0.068 + n2 * 0.036);

      let r, g, b;
      if (h < WATER_Y) {
        // Underwater seabed: warm sandy shoals fading smoothly into deep sea
        const dp = Math.min(1, (WATER_Y - h) / 13.5);
        r = bedShallowRGB[0] * (1 - dp) + bedDeepRGB[0] * dp;
        g = bedShallowRGB[1] * (1 - dp) + bedDeepRGB[1] * dp;
        b = bedShallowRGB[2] * (1 - dp) + bedDeepRGB[2] * dp;
      } else {
        // Bilinear biome blend strictly reflecting S.forest stages (5=mature woodland, 4=young trees, 3=light scrub)
        const hasF = Array.isArray(W0.forest) && W0.forest.length === 2500;
        const w00 = (1 - tx) * (1 - tz), w10 = tx * (1 - tz), w01 = (1 - tx) * tz, w11 = tx * tz;
        let wF = 0, wH = 0, wM = 0, wB = 0, wG = 0;
        const acc = (ci, cj, ww) => {
          const idx = Math.min(49, Math.max(0, cj)) * 50 + Math.min(49, Math.max(0, ci));
          const t = ter[idx];
          const fs = hasF ? W0.forest[idx] : (t === 'f' ? 5 : 0);
          if (fs >= 5) wF += ww;
          else if (fs === 4) { wF += ww * 0.45; wG += ww * 0.55; }
          else if (fs === 3) { wF += ww * 0.14; wG += ww * 0.86; }
          else if (t === 'h') wH += ww;
          else if (t === 'm') wM += ww;
          else if (t === 'b') wB += ww;
          else if (t !== 's' && t !== 'w') wG += ww;
        };
        acc(i0, j0, w00); acc(i0 + 1, j0, w10);
        acc(i0, j0 + 1, w01); acc(i0 + 1, j0 + 1, w11);
        const wSum = wF + wH + wM + wB + wG || 1;
        wF /= wSum; wH /= wSum; wM /= wSum; wB /= wSum; wG /= wSum;

        // Blend base land biomes + organic sunlit golden-meadow watercolor blooms
        const meadowBloom = Math.max(0, Math.min(1, 0.5 + n1 * 0.52 + n2 * 0.35)) * wG;
        const gR = grassRGB[0] * (1 - meadowBloom * 0.55) + warmMeadowRGB[0] * (meadowBloom * 0.55);
        const gG = grassRGB[1] * (1 - meadowBloom * 0.55) + warmMeadowRGB[1] * (meadowBloom * 0.55);
        const gB = grassRGB[2] * (1 - meadowBloom * 0.55) + warmMeadowRGB[2] * (meadowBloom * 0.55);
        r = gR * wG + forestRGB[0] * wF + marshRGB[0] * wM + hillRGB[0] * wH + sandRGB[0] * wB;
        g = gG * wG + forestRGB[1] * wF + marshRGB[1] * wM + hillRGB[1] * wH + sandRGB[1] * wB;
        b = gB * wG + forestRGB[2] * wF + marshRGB[2] * wM + hillRGB[2] * wH + sandRGB[2] * wB;

        // Highland heather & moss patches on upland shoulders (h > 14)
        const heathK = Math.max(0, Math.min(0.55, (h - 14) * 0.032)) * (0.55 + 0.45 * n1);
        if (heathK > 0.01) {
          r = r * (1 - heathK) + heatherRGB[0] * heathK;
          g = g * (1 - heathK) + heatherRGB[1] * heathK;
          b = b * (1 - heathK) + heatherRGB[2] * heathK;
        }

        // Exposed northern granite-slate cliff faces on steep slopes & high mountain crests!
        const slope = Math.hypot(hx, hz);
        const rockK = Math.max(0, Math.min(0.84, (slope - 0.24) * 1.45 + Math.max(0, h - 26) * 0.030));
        if (rockK > 0.01) {
          r = r * (1 - rockK) + rockRGB[0] * rockK;
          g = g * (1 - rockK) + rockRGB[1] * rockK;
          b = b * (1 - rockK) + rockRGB[2] * rockK;
        }

        if (mountainIsland && h > 14) {
          const slopeCover = Math.max(0, Math.min(1, (slope - 0.32) * 1.3));
          const heightCover = Math.max(0, Math.min(1, (h - 25) / 75));
          const layer = Math.sin(h * 0.40 + wx * 0.061 - wz * 0.047 + n1 * 2.4);
          const fissure = Math.max(0, layer * 0.72 + n2 * 0.53 - 0.39);
          const ochre = Math.max(0, n1 * 0.73 + layer * 0.32 + 0.18);
          const cover = Math.min(0.84, slopeCover * 0.56 + heightCover * 0.58);
          const frost = winter ? 29 : 0;
          // Blue-grey rock, dark seams and ochre lichen follow the same slopes seen in the scene.
          r += (93 + frost + ochre * 60 - fissure * 43 - r) * cover;
          g += (107 + frost + ochre * 29 - fissure * 43 - g) * cover;
          b += (115 + frost - ochre * 20 - fissure * 39 - b) * cover;
        }

        // Smooth natural sandy shore & lush mossy riverbanks hugging exact waterline gh(x,z) >= WATER_Y
        const above = h - WATER_Y;
        if (above < 4.2) {
          const shoreK = Math.max(0, Math.min(1, 1 - (above - 0.85) / 2.75));
          const wetK = Math.max(0, Math.min(1, 1 - above / 1.25));
          const mossK = Math.max(0, Math.min(0.45, (1 - Math.abs(above - 2.6) / 1.6) * (1 - wB)));
          const sr = sandRGB[0] * (1 - wetK) + wetSandRGB[0] * wetK;
          const sg = sandRGB[1] * (1 - wetK) + wetSandRGB[1] * wetK;
          const sb = sandRGB[2] * (1 - wetK) + wetSandRGB[2] * wetK;
          r = r * (1 - shoreK) + sr * shoreK;
          g = g * (1 - shoreK) + sg * shoreK;
          b = b * (1 - shoreK) + sb * shoreK;
          if (mossK > 0.01) {
            r = r * (1 - mossK) + bankMossRGB[0] * mossK;
            g = g * (1 - mossK) + bankMossRGB[1] * mossK;
            b = b * (1 - mossK) + bankMossRGB[2] * mossK;
          }
        }

        r *= shade * mottle * dk;
        g *= shade * mottle * dk;
        b *= shade * mottle * dk;
      }
      const idx = (py * N + px) * 4;
      d[idx] = Math.max(0, Math.min(255, Math.round(r)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      d[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}
function paint3DTexture(W0) {
  const res = 2048, t = V3.texCv.getContext('2d'), season = SIM.seasonOf(W0.tick, W0.climate), winter = season === 0;
  const fBucket = Math.floor(W0.tick / 120);
  const tbKey = `${W0.seed}|${season}|${C.dark ? 1 : 0}|${V3.padKey || ''}|${fBucket}`;
  if (V3.terrBaseKey !== tbKey || !V3.terrCv.width) {
    V3.terrBaseKey = tbKey;
    V3.terrBaseBuilds = (V3.terrBaseBuilds || 0) + 1;
    paint3DGroundBase(W0, V3.terrCv, season);
  }
  V3.texBuilds = (V3.texBuilds || 0) + 1;
  t.setTransform(1, 0, 0, 1, 0, 0);
  t.imageSmoothingEnabled = true;
  t.imageSmoothingQuality = 'high';
  t.drawImage(V3.terrCv, 0, 0, res, res);

  // Subtle earthy micro-grain texture so close-up terrain looks organic, not smooth plastic
  if (!V3.groundGrain) {
    const gc = document.createElement('canvas'); gc.width = gc.height = 128;
    const gg = gc.getContext('2d');
    let sd = 1337;
    const r0 = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    for (let i = 0; i < 1400; i++) {
      const dark0 = r0() < 0.5;
      gg.fillStyle = dark0 ? 'rgba(30,24,14,0.06)' : 'rgba(255,248,225,0.05)';
      gg.fillRect(Math.floor(r0() * 128), Math.floor(r0() * 128), 2, 2);
    }
    V3.groundGrain = t.createPattern(gc, 'repeat');
  }
  if (V3.groundGrain) {
    t.fillStyle = V3.groundGrain;
    t.fillRect(0, 0, res, res);
  }

  // Condition 1: territory faction colors ONLY in the «Владения» lens; normal «Мир» 3D stays pure living island!
  if (typeof mapLens !== 'undefined' && mapLens === 'realm') {
    paintOwn(W0, V3.ownCv, 1400, 'realm');
    t.save(); t.globalAlpha = 0.62; t.drawImage(V3.ownCv, 0, 0, res, res); t.restore();
  }

  const q = res / 1000; t.setTransform(q, 0, 0, q, 0, 0);
  t.lineCap = 'round'; t.lineJoin = 'round';

  drawWater(t, W0);
  // Subtle natural early-medieval dirt/corduroy road width (0.72 instead of oversized 1.25)
  drawNet(t, W0, 0.72);

  // Soft packed-earth village pads, warm sandy-ochre rutted dirt lanes & autumn fallen-leaf verges (concept-v2)
  t.lineCap = 'round'; t.lineJoin = 'round';
  const autumn = season === 3;
  const earthCol = winter ? 'rgba(156,148,136,0.44)' : autumn ? 'rgba(176,148,104,0.66)' : 'rgba(164,138,96,0.60)';
  const greenCol = winter ? 'rgba(176,188,190,0.40)' : autumn ? 'rgba(154,142,84,0.48)' : 'rgba(114,140,78,0.48)';
  const laneCol = winter ? 'rgba(168,160,146,0.46)' : autumn ? 'rgba(184,154,108,0.78)' : 'rgba(174,146,100,0.72)';
  const laneRim = winter ? 'rgba(146,138,126,0.22)' : autumn ? 'rgba(128,100,62,0.38)' : 'rgba(126,104,68,0.34)';
  const rutCol = winter ? 'rgba(110,104,96,0.38)' : autumn ? 'rgba(94,64,36,0.58)' : 'rgba(98,74,44,0.50)';
  for (const g of W0.groups) {
    if (!g.home) continue;
    // Soft earthen yard pads + warm contact-shadow darkening directly under houses so cabins sit planted in earth
    for (const h of g.houses || []) {
      if (h.ruined) continue;
      const rad = h.kind === 'hall' ? 16 : h.kind === 'long' ? 13 : 10.5;
      const gr = t.createRadialGradient(h.x, h.y, rad * 0.18, h.x, h.y, rad);
      gr.addColorStop(0, winter ? 'rgba(84,78,72,0.44)' : 'rgba(72,56,36,0.46)');
      gr.addColorStop(0.45, winter ? 'rgba(140,132,120,0.48)' : 'rgba(166,138,96,0.56)');
      gr.addColorStop(1, 'rgba(166,138,96,0)');
      t.fillStyle = gr;
      t.beginPath(); t.arc(h.x, h.y, rad, 0, Math.PI * 2); t.fill();
    }
    // Soft trampled-earth & hearth-ash pads beneath temporary lean-to shelters so camps sit grounded (Р5)
    for (const sh of g.shelters || []) {
      const rad = 7.2;
      const gr = t.createRadialGradient(sh.x, sh.y, rad * 0.18, sh.x, sh.y, rad);
      gr.addColorStop(0, winter ? 'rgba(96,88,78,0.42)' : 'rgba(88,68,44,0.44)');
      gr.addColorStop(0.52, winter ? 'rgba(148,140,128,0.34)' : 'rgba(164,136,92,0.42)');
      gr.addColorStop(1, 'rgba(164,136,92,0)');
      t.fillStyle = gr;
      t.beginPath(); t.arc(sh.x, sh.y, rad, 0, Math.PI * 2); t.fill();
      // Small darkened hearth spot in front of the shelter door
      const ang = sh.angle || 0;
      const fx = sh.x - Math.sin(ang) * 3.36, fy = sh.y + Math.cos(ang) * 3.36;
      const fg = t.createRadialGradient(fx, fy, 0.3, fx, fy, 2.2);
      fg.addColorStop(0, 'rgba(42,32,22,0.52)');
      fg.addColorStop(0.55, 'rgba(98,78,52,0.28)');
      fg.addColorStop(1, 'rgba(98,78,52,0)');
      t.fillStyle = fg;
      t.beginPath(); t.arc(fx, fy, 2.2, 0, Math.PI * 2); t.fill();
    }
    for (const b of publicBuildsOf(g)) {
      if (b.state === 'ruin' || b.state === 'burned' || b.kind === 'pier') continue;
      const rad = b.kind === 'castle' ? 18 : 11;
      const gr = t.createRadialGradient(b.x, b.y, rad * 0.2, b.x, b.y, rad);
      gr.addColorStop(0, winter ? 'rgba(76,72,68,0.40)' : 'rgba(68,54,36,0.42)');
      gr.addColorStop(0.55, winter ? 'rgba(144,136,124,0.40)' : 'rgba(162,136,94,0.46)');
      gr.addColorStop(1, 'rgba(162,136,94,0)');
      t.fillStyle = gr;
      t.beginPath(); t.arc(b.x, b.y, rad, 0, Math.PI * 2); t.fill();
    }
    if (typeof SIM.planGeometry === 'function') {
      const pg = SIM.planGeometry(W0, g);
      if (!pg) continue;
      if (pg.common) {
        const gr = t.createRadialGradient(pg.common.x, pg.common.y, pg.common.radius * 0.2, pg.common.x, pg.common.y, pg.common.radius + 4);
        gr.addColorStop(0, earthCol);
        gr.addColorStop(0.65, greenCol);
        gr.addColorStop(1, 'rgba(154,142,84,0)');
        t.fillStyle = gr;
        t.beginPath(); t.arc(pg.common.x, pg.common.y, pg.common.radius + 4, 0, Math.PI * 2); t.fill();
      }
      // Р5: Organic hand-painted watercolor dirt lanes with smooth curve meander & tapered soft endpoints (no blunt planks!)
      const sampleLane = (pts, wobble, sideOff = 0) => {
        const out = [];
        let total = 0;
        const segLens = [];
        for (let i = 0; i < pts.length - 1; i++) {
          const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
          segLens.push(l); total += l;
        }
        let acc = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1], len = segLens[i];
          const dx = b.x - a.x, dy = b.y - a.y;
          const nx = len > 0.01 ? -dy / len : 0, ny = len > 0.01 ? dx / len : 0;
          const steps = Math.min(14, Math.max(3, Math.round(len / 5.5)));
          for (let s = (i === 0 ? 0 : 1); s <= steps; s++) {
            const u = s / steps;
            const px = a.x + dx * u, py = a.y + dy * u;
            const gU = total > 0.1 ? (acc + len * u) / total : 0.5;
            const env = Math.sin(gU * Math.PI);
            const curve = (Math.sin(px * 0.095 + py * 0.078) * 0.68 + Math.cos(px * 0.19 - py * 0.15) * 0.32) * wobble * env;
            const off = curve + sideOff * Math.min(1, env * 2.4);
            out.push({ x: px + nx * off, y: py + ny * off, u: gU });
          }
          acc += len;
        }
        return out;
      };
      const strokeTaperedLane = (samples, maxW, col, trimEnds = 0) => {
        if (samples.length < 2) return;
        t.strokeStyle = col;
        for (let i = 0; i < samples.length - 1; i++) {
          const p0 = samples[i], p1 = samples[i + 1];
          const uMid = (p0.u + p1.u) * 0.5;
          if (trimEnds > 0 && (uMid < trimEnds || uMid > 1 - trimEnds)) continue;
          const edgeU = Math.min(uMid, 1 - uMid);
          const taper = trimEnds > 0
            ? Math.min(1, Math.max(0.18, (edgeU - trimEnds) / 0.16))
            : Math.min(1, 0.26 + Math.pow(Math.min(1, edgeU / 0.22), 0.72) * 0.74);
          t.lineWidth = Math.max(0.65, maxW * taper);
          t.beginPath();
          t.moveTo(p0.x, p0.y);
          t.lineTo(p1.x, p1.y);
          t.stroke();
        }
      };
      const matureK = Math.min(1, 0.52 + (g.houses?.length || 0) * 0.085);
      const trackCenter = winter ? 'rgba(182,176,166,0.34)' : 'rgba(222,198,150,0.44)';
      for (const p of pg.paths || []) {
        if (!p.points || p.points.length < 2) continue;
        // Ж4 + Р5 Style V: Organic main street, parallel lanes & yard paths tapering gently into grass/snow
        const isMain = p.kind === 'street';
        const isYard = p.kind === 'yard';
        if (isYard && W0.trailGround?.wear?.length) continue;
        const rawW = isMain ? Math.max(4.4, p.width || 5.6) * matureK : isYard ? Math.max(1.6, p.width || 2.1) : Math.max(2.9, p.width || 4.2) * Math.max(0.75, matureK);
        const wob = isYard ? 0.35 : isMain ? 1.55 : 1.05;
        const centerSamples = sampleLane(p.points, wob, 0);
        // Soft wide grass-earth verge wash (feathered outer transition)
        strokeTaperedLane(centerSamples, rawW * (isMain ? 1.52 : 1.38), laneRim, 0);
        // Core packed-earth path
        strokeTaperedLane(centerSamples, rawW * (isMain ? 0.94 : 0.86), isYard ? earthCol : laneCol, 0.03);
        if (!isYard) {
          // Twin parallel wagon-wheel ruts (fading cleanly before tapered ends!)
          const rutOff = rawW * 0.24;
          const rutW = Math.max(0.65, rawW * 0.14);
          strokeTaperedLane(sampleLane(p.points, wob, rutOff), rutW, rutCol, 0.08);
          strokeTaperedLane(sampleLane(p.points, wob, -rutOff), rutW, rutCol, 0.08);
          // Warm sunlit sandy crown strip down the middle
          strokeTaperedLane(centerSamples, rawW * 0.24, trackCenter, 0.06);
          // In autumn, scatter warm golden & rusty fallen leaves along the grassy lane verges
          if (autumn) {
            const leafCols = ['rgba(196,126,44,0.52)', 'rgba(166,88,36,0.48)', 'rgba(214,162,62,0.50)', 'rgba(132,72,34,0.44)'];
            for (let i = 0; i < centerSamples.length - 1; i++) {
              const a = centerSamples[i], b = centerSamples[i + 1];
              const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
              if (len < 1.5) continue;
              const nx = -dy / len, ny = dx / len;
              const nDot = Math.min(6, Math.max(1, Math.round(len / 2.8)));
              for (let k = 0; k < nDot; k++) {
                const h0 = Math.abs(Math.round((a.x + k * 7.3) * 31 + (a.y + i * 11.1) * 17));
                const u = (k + (h0 % 5) * 0.17) / nDot;
                const side = (h0 & 1) ? 1 : -1;
                const dist = rawW * (0.46 + ((h0 >> 2) % 7) * 0.08);
                const lx = a.x + dx * u + nx * side * dist;
                const ly = a.y + dy * u + ny * side * dist;
                t.fillStyle = leafCols[h0 % leafCols.length];
                t.beginPath();
                t.arc(lx, ly, 0.55 + (h0 % 3) * 0.35, 0, Math.PI * 2);
                t.fill();
              }
            }
          }
        }
      }
      paintYardWalks3D(t,W0,g,pg,winter,sampleLane);
    }
  }

  // Ф3: Seasonal fields strictly along their 6-point contour strips (f.strip.points) with parallel furrows along strip.angle
  const fieldPal = winter
    ? ['#b8b2a2', '#ada899', '#c2bcb0']
    : season === 1
      ? ['#889c4e', '#7e9448', '#92a355']
      : season === 2
        ? ['#b8a44a', '#a89b44', '#c5ae52']
        : ['#d4ae4c', '#c69d42', '#deb958'];
  const edgeSoil = winter ? 'rgba(138,132,120,0.45)' : 'rgba(112,92,58,0.44)';
  for (const g of W0.groups) {
    for (const f of g.fields || []) {
      const fi = Math.abs(Math.round(f.x * 7 + f.y * 13)) % fieldPal.length;
      const pts = typeof fieldStripPoints === 'function' ? fieldStripPoints(f) : null;
      const ang = (f.strip?.angle ?? f.angle) || 0;
      t.save();
      if (pts && pts.length >= 3 && typeof traceFieldPoly === 'function') {
        const halfL = ((f.strip?.length || 18) * 0.56) + 2;
        const halfW = ((f.strip?.width || 14) * 0.56) + 2;
        // Soft tilled soil border just outside strip
        traceFieldPoly(t, pts, f.x, f.y, -0.55);
        t.fillStyle = edgeSoil; t.fill();
        // Main contour strip fill + clipped parallel furrows along slope contour (strip.angle)
        traceFieldPoly(t, pts, f.x, f.y, 0.25);
        t.fillStyle = fieldPal[fi]; t.fill();
        t.save();
        t.clip();
        t.translate(f.x, f.y);
        if (ang) t.rotate(ang);
        t.strokeStyle = winter ? 'rgba(255,255,255,0.14)' : 'rgba(72,52,22,0.24)'; t.lineWidth = 0.80;
        t.beginPath(); for (let i = -halfW; i <= halfW; i += 1.65) { t.moveTo(-halfL, i); t.lineTo(halfL, i); } t.stroke();
        t.strokeStyle = winter ? 'rgba(220,226,232,0.12)' : 'rgba(248,224,142,0.16)'; t.lineWidth = 0.50;
        t.beginPath(); for (let i = -halfW + 0.8; i <= halfW; i += 1.65) { t.moveTo(-halfL, i); t.lineTo(halfL, i); } t.stroke();
        t.restore();
      } else {
        t.translate(f.x, f.y);
        if (ang) t.rotate(ang);
        t.fillStyle = edgeSoil;
        t.beginPath(); t.roundRect(-9.0, -7.0, 18.0, 14.0, 3.0); t.fill();
        t.fillStyle = fieldPal[fi];
        t.beginPath(); t.roundRect(-8.2, -6.2, 16.4, 12.4, 2.2); t.fill();
        t.strokeStyle = winter ? 'rgba(255,255,255,0.14)' : 'rgba(72,52,22,0.24)'; t.lineWidth = 0.85;
        t.beginPath(); for (let i = -5.2; i <= 5.2; i += 1.75) { t.moveTo(-7.6, i); t.lineTo(7.6, i); } t.stroke();
      }
      t.restore();
    }
    // Р2: Active field clearing/plowing site — ALWAYS show freshly turned soil & furrows even at 0% progress!
    if (g.site && g.site.kind === 'field') {
      const frac = Math.max(0.18, Math.min(1, (g.site.prog || 0) / Math.max(1, g.site.need || 40)));
      t.save();
      if (g.site.strip?.points?.length >= 3 && typeof traceFieldPoly === 'function') {
        traceFieldPoly(t, g.site.strip.points, g.site.x, g.site.y, 0.2);
        t.fillStyle = winter ? 'rgba(148,142,130,0.45)' : 'rgba(116,86,48,0.68)';
        t.fill();
        t.clip();
        const ang = (g.site.strip.angle ?? g.site.angle) || 0;
        t.translate(g.site.x, g.site.y); t.rotate(ang);
        t.strokeStyle = winter ? 'rgba(255,255,255,0.22)' : 'rgba(62,42,20,0.46)';
        t.lineWidth = 1.05;
        t.beginPath();
        const fRows = Math.max(3, Math.round(7 * frac));
        for (let r = -fRows; r <= fRows; r++) {
          const y0 = r * 1.55;
          t.moveTo(-10, y0); t.lineTo(10, y0);
        }
        t.stroke();
      } else {
        const sx = g.site.x, sy = g.site.y;
        const w0 = 9.5 + frac * 6.5, h0 = 7.0 + frac * 4.5;
        t.translate(sx, sy);
        t.fillStyle = winter ? 'rgba(142,136,124,0.52)' : 'rgba(114,84,48,0.72)';
        t.beginPath();
        t.ellipse(0, 0, w0 * 0.62, h0 * 0.62, 0.22, 0, Math.PI * 2);
        t.fill();
        t.strokeStyle = winter ? 'rgba(255,255,255,0.22)' : 'rgba(58,38,18,0.52)';
        t.lineWidth = 0.95;
        t.beginPath();
        for (let fy = -h0 * 0.36; fy <= h0 * 0.36; fy += 1.45) {
          t.moveTo(-w0 * 0.42, fy); t.lineTo(w0 * 0.42, fy);
        }
        t.stroke();
      }
      t.restore();
    }
  }

  // Soft mossy grove beds under berry/game nodes
  for (const n of W0.nodes) {
    if (n.kind === 'fish') continue;
    const gr = t.createRadialGradient(n.x, n.y, 2, n.x, n.y, 17);
    gr.addColorStop(0, winter ? 'rgba(138,154,150,0.22)' : 'rgba(62,98,52,0.34)');
    gr.addColorStop(1, 'rgba(62,98,52,0)');
    t.fillStyle = gr;
    t.beginPath(); t.arc(n.x, n.y, 17, 0, Math.PI * 2); t.fill();
  }

  // Scorched ash patches ONLY under genuinely burned castles & buildings (not natural old-age wear >= 1 ruins!)
  for (const g of W0.groups) {
    for (const b of publicBuildsOf(g)) {
      if (normalizeBuildState(b) === 'burned') {
        const rad = b.kind === 'castle' ? 22 : 11;
        const gr = t.createRadialGradient(b.x, b.y, rad * 0.2, b.x, b.y, rad);
        gr.addColorStop(0, 'rgba(34,29,26,0.58)');
        gr.addColorStop(0.6, 'rgba(48,41,36,0.30)');
        gr.addColorStop(1, 'rgba(48,41,36,0)');
        t.fillStyle = gr;
        t.beginPath(); t.arc(b.x, b.y, rad, 0, Math.PI * 2); t.fill();
      }
    }
  }

  for (const g of W0.groups) {
    for (const h of g.houses || []) if (!h.ruined) paintFoundation3D(t, h, g, winter);
  }
  V3.tex.needsUpdate = true;
}
// Keep depth testing between body parts, but blend transitions against
// the already drawn opaque scene. Dither holes acquired a dark ink outline
// at each discarded pixel in the painterly pass.
function setupVillageFade3D(T) {
  V3.personFade = 1;
  V3.fadePools = [];
  for (const mesh of [V3.bodies, V3.heads, V3.legs, V3.arms, V3.hats, V3.cloaks, V3.axe,
    V3.chips, V3.hoe, V3.bucket, V3.cargoF, V3.cargoW, V3.cargoS]) {
    if (!mesh) continue;
    const attr = new T.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count).fill(1), 1);
    mesh.geometry.setAttribute('personFade', attr);
    mesh.userData.fade = attr;
    V3.fadePools.push(attr);
    mesh.renderOrder = -1;
    mesh.material.transparent = true;
    mesh.material.onBeforeCompile = shader => {
      shader.vertexShader = 'attribute float personFade; varying float vFade;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFade = personFade;');
      shader.fragmentShader = 'varying float vFade;\n' + shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        if (vFade < 0.04) discard;
        diffuseColor.a *= smoothstep(0.04, 1.0, vFade);
      `);
    };
  }
}
function setInst(mesh, i, x, y, z, s = 1, ry = 0, sy) { if (mesh.userData.fade) mesh.userData.fade.setX(i, V3.personFade); const d = V3.dummy; d.position.set(x, y, z); d.rotation.set(0, ry, 0); d.scale.set(s, sy || s, s); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); }
function setInst3(mesh, i, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
  if (mesh.userData.fade) mesh.userData.fade.setX(i, V3.personFade);
  const d = V3.dummy; d.position.set(x, y, z); d.rotation.set(rx, ry, rz); d.scale.set(sx, sy, sz); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
}
function rebuildStatic(W0, now) {
  let padSig = '';
  for (const g of W0.groups || []) {
    if (!g.home) continue;
    let hc = 0, bc = 0;
    for (const h of g.houses || []) if (!h.ruined) hc++;
    for (const b of g.builds || []) if (b.state !== 'ruin' && b.state !== 'burned') bc++;
    padSig += `${g.id}:${hc}:${bc}|`;
  }
  const seedChanged = V3.seed !== W0.seed;
  if (seedChanged) {
    V3.seed = W0.seed;
    V3.baseHeights = buildHeights(W0);
    V3.padKey = '';
  }
  if (seedChanged || V3.padKey !== padSig) {
    V3.padKey = padSig;
    V3.heights = terraceHeights(W0, V3.baseHeights);
    const pos = V3.groundGeo.attributes.position;
    for (let k = 0; k < pos.count; k++) pos.setY(k, gh(pos.getX(k), pos.getZ(k)));
    pos.needsUpdate = true; V3.groundGeo.computeVertexNormals();
    if (seedChanged) {
      if (V3.depthTex) V3.depthTex.dispose();
      V3.depthTex = buildWaterDepthTex(THREE);
      if (V3.waterMat?.uniforms?.uDepth) V3.waterMat.uniforms.uDepth.value = V3.depthTex;
    }
    V3.texKey = ''; V3.terrBaseKey = ''; V3.treeKey = ''; V3.objKey = '';
  }

  // Living forest (Л1 stages: stumps=2, scrub=3, young=4, mature=5) + clean village clearings + birches + boulders + flora + reeds!
  const season = SIM.seasonOf(W0.tick, W0.climate), winter = season === 0;
  V3.air = villageAir3D(V3.air, W0, now, winter, playing, reduce);
  if (V3.fireWorld !== W0 || V3.fireTick !== W0.tick) {
    V3.fireWorld = W0;
    V3.fireTick = W0.tick;
    V3.hearths = villageHearths3D(W0);
  }
  const coppiceCells = typeof coppiceCellSet === 'function' ? coppiceCellSet(W0) : null;
  const tk = `${Math.floor(W0.tick / 120)}|${season}|${C.dark}|${W0.navV || 0}|${W0.trailV || 0}|${coppiceCells ? coppiceCells.size : 0}|${V3.padKey}`;
  if (tk !== V3.treeKey) {
    V3.treeKey = tk;
    const clearGap = buildClearingCheck(W0);
    const treeSpots = [];

    // 1. Rugged mountain crags, cliff outcrops, coastal granite boulders & mossy riverbank stones (V3.hills, +0 draw calls!)
    let hi = 0;
    const rockBase = new THREE.Color();
    const glbRock = typeof GLB3D !== 'undefined' && !!GLB3D.shoreRock?.rock;
    for (let c = 0; c < 2500 && hi < 1400; c++) {
      const hh = (c * 2246822519) >>> 0;
      const t0 = W0.ter[c], ci = c % 50, cj = Math.floor(c / 50);
      if (t0 === 'h' && ((c * 2654435761) >>> 0) % 3 === 0) {
        // Natural northern granite outcrops & ridge boulders (never oversized white blocks!)
        const nCrag = ((hh >>> 4) % 2) + 1;
        for (let k = 0; k < nCrag && hi < 1400; k++) {
          const h2 = (hh ^ (k * 1597334677)) >>> 0;
          const x = ci * 20 + 2 + (h2 % 16), z = cj * 20 + 2 + ((h2 >>> 8) % 16);
          if (clearGap(x, z, 3.5) < 0) continue;
          const s = (glbRock ? 0.68 : 0.65) + ((h2 >>> 16) % 6) * 0.11;
          setInst3(V3.hills, hi, x, gh(x, z) - 0.55, z, s * 1.18, s * (0.68 + (k % 2) * 0.24), s * 0.96, (h2 % 628) / 100);
          const shade = 0.34 + ((h2 >>> 20) % 12) / 100;
          rockBase.setRGB(shade * 0.94, shade * 0.95, shade * 0.92);
          V3.hills.setColorAt(hi++, rockBase);
        }
      } else if (glbRock && (t0 === 'b' || t0 === 'r') && ((c * 1597334677) >>> 0) % 2 === 0) {
        // Coastal granite boulders & mossy riverbank stones
        const nearSea = (ci > 0 && W0.ter[c - 1] === 's') || (ci < 49 && W0.ter[c + 1] === 's') || (cj > 0 && W0.ter[c - 50] === 's') || (cj < 49 && W0.ter[c + 50] === 's');
        if (nearSea || t0 === 'r') {
          const x = ci * 20 + 3 + (hh % 14), z = cj * 20 + 3 + ((hh >>> 8) % 14), h0 = gh(x, z);
          if (h0 > WATER_Y - 0.1 && h0 < WATER_Y + 4.8 && clearGap(x, z, 1.5) >= 0) {
            const s = (t0 === 'r' ? 0.52 : 0.78) + ((hh >>> 16) % 5) * 0.18;
            setInst3(V3.hills, hi, x, h0 - 0.35, z, s * 1.15, s * 0.72, s * 0.95, (hh % 628) / 100);
            const shade = 0.48 + ((hh >>> 20) % 16) / 100;
            if (t0 === 'r') rockBase.setRGB(shade * 0.86, shade * 0.94, shade * 0.82); // mossy river rock!
            else rockBase.setRGB(shade * 0.96, shade * 0.95, shade * 0.93);
            V3.hills.setColorAt(hi++, rockBase);
          }
        }
      } else if (glbRock && t0 !== 's' && t0 !== 'w' && ((c * 1103515245) >>> 0) % 17 === 0) {
        // Occasional mossy glacial erratics in forest clearings & hills
        const x = ci * 20 + 4 + (hh % 12), z = cj * 20 + 4 + ((hh >>> 8) % 12), h0 = gh(x, z);
        if (h0 > WATER_Y + 1.8 && clearGap(x, z, 2.0) >= 0) {
          const s = 0.62 + ((hh >>> 16) % 4) * 0.18;
          setInst3(V3.hills, hi, x, h0 - 0.3, z, s * 1.1, s * 0.7, s * 0.95, (hh % 628) / 100);
          const shade = 0.52 + ((hh >>> 20) % 14) / 100;
          rockBase.setRGB(shade * 0.88, shade * 0.94, shade * 0.84);
          V3.hills.setColorAt(hi++, rockBase);
        }
      }
    }
    V3.hills.count = hi; V3.hills.visible = hi > 0;
    if (hi > 0) { V3.hills.instanceMatrix.needsUpdate = true; V3.hills.instanceColor.needsUpdate = true; }

    // 2. Forests with automatic clearings around houses/streets + Г6 slender birches, jagged spruces, multi-cluster broadleaves & rowans!
    let ti = 0, trI = 0, bi0 = 0, st0 = 0, brT = 0, brC = 0;
    const tc = new THREE.Color();
    const barkPine = new THREE.Color(0x5c432d), barkBirch = new THREE.Color(0xffffff), barkOak = new THREE.Color(0x6b5038);
    // Muted smoky northern pine-olive & dusty evergreen spruces (zero plastic emerald!)
    const pinePal = winter
      ? [0x38524d, 0x415c56, 0x4c6760, 0x314a46]
      : season === 3
        ? [0x3b5239, 0x475e41, 0x304630, 0x4f613f]
        : [0x2f5334, 0x3b613d, 0x466d45, 0x27482c];
    // Hand-tinted watercolor autumn foliage: burnished honey-ochre, rusty sienna, copper-red, amber, moss-gold (concept-v2!)
    const leafPal = winter
      ? [0x829399, 0x92a1a7, 0x728289]
      : season === 3
        ? [0xc68230, 0xb85826, 0xd49a38, 0xa24424, 0x8b833b, 0xc96c2a]
        : season === 1
          ? [0x5d8844, 0x6f994f, 0x4f783a]
          : [0x4b703a, 0x5c7f43, 0x416432];
    // Golden birch crowns (золото берёз — luminous honey-gold & amber over slender white birch-bark trunks!)
    const birchPal = winter
      ? [0x92a0a6, 0x9eaab0]
      : season === 3
        ? [0xe0a638, 0xd48e2c, 0xe8ba4a, 0xca7e2a]
        : season === 1
          ? [0x78ac52, 0x8abb5e]
          : [0x689846, 0x7aa650];
    const scrubPal = winter
      ? [0x5e6e6a, 0x707f7b]
      : season === 3
        ? [0x9a753c, 0x826234, 0x6e733b]
        : [0x446438, 0x527240, 0x3a5830];
    const hasForest = Array.isArray(W0.forest) && W0.forest.length === 2500;
    const useG6Trees = !!V3.g6;
    for (let c = 0; c < 2500; c++) {
      if (coppiceCells && coppiceCells.has(c)) continue;
      const stage = hasForest ? W0.forest[c] : (W0.ter[c] === 'f' ? (W0.wood[c] > 0 ? 5 : 2) : 0);
      if (stage < 2) continue;
      if (stage === 2) {
        for (let i = 0; i < 2 && st0 < 2600; i++) {
          const x = (c % 50) * 20 + 4 + ((c * 31 + i * 47) % 12), z = Math.floor(c / 50) * 20 + 4 + ((c * 17 + i * 29) % 12);
          if (clearGap(x, z, -1.5) < 0) continue;
          setInst(V3.stumps, st0++, x, gh(x, z) + 0.9, z, 0.85 + ((c + i) % 3) * 0.15, (c + i) * 1.1);
          treeSpots.push({ x, z, r: 1.25, isStump: true, cell: c });
        }
      } else if (stage === 3) {
        for (let i = 0; i < 2 && bi0 < 2800; i++) {
          const x = (c % 50) * 20 + 4 + ((c * 29 + i * 41) % 12), z = Math.floor(c / 50) * 20 + 4 + ((c * 19 + i * 37) % 12);
          if (clearGap(x, z, 0.5) < 0) continue;
          const s = 0.44 + ((c * 7 + i) % 4) * 0.06;
          setInst3(V3.bushes, bi0, x, gh(x, z) - 0.15, z, s * 0.92, s * 0.62, s * 0.90, (c + i) * 1.4);
          tc.setHex(scrubPal[(c + i) % scrubPal.length]);
          if (!C.dark) tc.offsetHSL(0, 0.02, 0.03);
          V3.bushes.setColorAt(bi0++, tc);
        }
      } else {
        const glbPine = typeof GLB3D !== 'undefined' && !!GLB3D.pine?.foliage;
        const mature = stage >= 5;
        const maxStock = mature ? 60 : 26;
        const maxTrees = mature ? 3 : 2;
        const cnt = Math.max(1, Math.round(maxTrees * Math.min(1, (W0.wood[c] || 1) / maxStock)));
        for (let i = 0; i < maxTrees; i++) {
          const x = (c % 50) * 20 + 3 + ((c * 31 + i * 47) % 14), z = Math.floor(c / 50) * 20 + 3 + ((c * 17 + i * 29) % 14);
          const gap = clearGap(x, z, 1.8);
          const h0 = gh(x, z), var0 = ((c * 13 + i * 7) % 5) * 0.10;
          if (gap < 0) {
            if (gap > -3.5 && st0 < 2600 && ((c + i) % 2 === 0)) {
              setInst(V3.stumps, st0++, x, h0 + 0.85, z, 0.8 + var0 * 0.3, (c + i));
              treeSpots.push({ x, z, r: 1.25, isStump: true, cell: c });
            }
            continue;
          }
          if (i < cnt) {
            // Rich northern birch + mixed broadleaf edge near clearings/riverbanks & young woods (concept-v2!)
            const edgeWood = gap < 26;
            const isLeaf = mature
              ? (((c * 17 + i * 11) % (edgeWood ? 2 : 4)) === 0)
              : (edgeWood && ((c * 19 + i * 7) % 2 === 0));
            const isBirch = isLeaf && (edgeWood ? ((c * 23 + i * 13) % 3 !== 0) : ((c * 23 + i * 13) % 2 === 0));
            if (isBirch && useG6Trees && brT < 1400) {
              // Slender white-bark birch with hand-painted lenticels & airy cascading golden/green canopy!
              const s = (mature ? 0.90 : 0.72) + var0 * (mature ? 0.72 : 0.45);
              const yaw = ((c * 17 + i * 31) % 628) / 100;
              setInst3(V3.g6.birchTrunks, brT, x, h0, z, s, s * (0.95 + ((c + i) % 3) * 0.08), s, yaw);
              V3.g6.birchTrunks.setColorAt(brT++, barkBirch);
              treeSpots.push({ x, z, r: 1.35, isStump: false, cell: c });
              if (!winter && brC < 1400) {
                setInst3(V3.g6.birchCrowns, brC, x, h0, z, s * 1.05, s * (0.96 + ((c + i) % 3) * 0.08), s * 1.05, yaw);
                tc.setHex(birchPal[(c + i) % birchPal.length]);
                if (!C.dark) tc.offsetHSL(0, 0.01, 0.03);
                V3.g6.birchCrowns.setColorAt(brC++, tc);
              }
            } else if (isLeaf && bi0 < 2800 && trI < 3200) {
              const s = (mature ? 0.90 : 0.70) + var0 * (mature ? 0.85 : 0.50);
              // Proportional slender trunk under multi-cluster broadleaf crown (zero telephone-pole trunks!)
              setInst3(V3.trunks, trI, x, h0 + (glbPine ? 0 : 2.8 * s), z, s * 0.56, s * 1.32, s * 0.56, (c + i));
              V3.trunks.setColorAt(trI++, barkOak);
              treeSpots.push({ x, z, r: 1.45, isStump: false, cell: c });
              setInst3(V3.bushes, bi0, x, h0 + 5.2 * s, z, s * 1.12, s * 1.18, s * 1.08, (c + i) * 0.9);
              tc.setHex(leafPal[(c + i) % leafPal.length]);
              if (!C.dark) tc.offsetHSL(0, 0.01, 0.03);
              V3.bushes.setColorAt(bi0++, tc);
            } else if (ti < 3000 && trI < 3200) {
              const s = mature ? (0.92 + var0 * 0.98) : (0.54 + var0 * 0.42);
              setInst3(V3.trunks, trI, x, h0 + (glbPine ? 0 : 1.6 * s), z, s * 0.64, s * 0.92, s * 0.64, (c + i));
              V3.trunks.setColorAt(trI++, barkPine);
              treeSpots.push({ x, z, r: 1.55, isStump: false, cell: c });
              setInst3(V3.trees, ti, x, h0 + 1.5 * s, z, s * 0.98, s * (1.02 + ((c + i) % 3) * 0.10), s * 0.98, (c + i) * 1.3);
              tc.setHex(pinePal[(c + i) % pinePal.length]);
              if (!C.dark) tc.offsetHSL(0, 0.01, 0.03);
              V3.trees.setColorAt(ti++, tc);
            }
          } else if (st0 < 2600) {
            setInst(V3.stumps, st0++, x, h0 + 0.9, z, 0.85 + var0 * 0.4, (c + i));
            treeSpots.push({ x, z, r: 1.25, isStump: true, cell: c });
          }
        }
      }
    }
    // Berry & hunting groves (W0.nodes) as clustered 3D orchard/shrub trees (respecting village clearings)
    for (const nd of W0.nodes || []) {
      if (nd.kind === 'fish') continue;
      for (let i = 0; i < 6 && bi0 < 2800; i++) {
        const a = i * 1.047 + nd.id, r = i ? 12.5 : 0;
        const bx = nd.x + Math.cos(a) * r, bz = nd.y + Math.sin(a) * r, s = i ? 0.55 : 0.72;
        if (clearGap(bx, bz, 0.5) < 0) continue;
        setInst3(V3.bushes, bi0, bx, gh(bx, bz) + 0.2 * s, bz, s * 0.95, s * 0.82, s * 0.95, a);
        tc.setHex(winter ? 0x7c8f88 : season === 3 ? 0xb86636 : 0x4b8744);
        if (!C.dark) tc.offsetHSL(0, 0.04, 0.06);
        V3.bushes.setColorAt(bi0++, tc);
      }
    }
    V3.trees.count = ti; V3.trunks.count = trI; V3.bushes.count = bi0; V3.stumps.count = st0;
    V3.treeSpots = treeSpots;
    if (typeof rebuildObstacles3D === 'function') rebuildObstacles3D(W0);
    for (const m of [V3.trees, V3.trunks, V3.bushes, V3.stumps]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    if (V3.g6) {
      commitG6Pool(V3.g6.birchTrunks, brT, V3.lod ?? 2);
      commitG6Pool(V3.g6.birchCrowns, brC, V3.lod ?? 2);
      buildNatureG6Static3D(W0, season, clearGap);
    }

    // 3. Meadow wildflowers, grass tufts & woodland ferns (V3.flora -> flora.glb, +1 draw call!)
    if (V3.flora) {
      let fi = 0;
      const flCol = new THREE.Color();
      const meadowPal = winter
        ? [0x9aa4a2, 0x8b9694]
        : season === 3
          ? [0xc89a44, 0xae7c3a, 0x948c44]
          : season === 1
            ? [0x8ec458, 0xb8d46e, 0xd8d688, 0x72aa4a]
            : [0x7eb24e, 0xc8be5c, 0xd4d098, 0x6c9c44];
      const heatherPal = winter ? [0x8d959a] : season === 3 ? [0x9e6a56, 0x8c5a4c] : [0x9c7ea6, 0x8a7498, 0x8c965c];
      for (let c = 0; c < 2500 && fi < 2600; c++) {
        const t0 = W0.ter[c];
        if (t0 === 's' || t0 === 'w') continue;
        const hh = (c * 1664525 + 1013904223) >>> 0;
        const ci = c % 50, cj = Math.floor(c / 50);
        const density = t0 === 'b' ? 1 : t0 === 'h' ? 2 : 3;
        for (let k = 0; k < density && fi < 2600; k++) {
          const h2 = (hh ^ ((k + 1) * 2654435761)) >>> 0;
          const x = ci * 20 + 2 + (h2 % 16), z = cj * 20 + 2 + ((h2 >>> 8) % 16);
          const h0 = gh(x, z);
          if (h0 < WATER_Y + 1.4 || h0 > 32) continue;
          // Skip steep cliff faces & cleared village interiors/fields/streets
          const sl = Math.hypot(gh(x + 3, z) - gh(x - 3, z), gh(x, z + 3) - gh(x, z - 3)) / 6;
          if (sl > 0.34 || clearGap(x, z, -1.2) < 0) continue;
          const s = (winter ? 0.65 : 0.85) + ((h2 >>> 16) % 6) * 0.14;
          setInst3(V3.flora, fi, x, h0, z, s, s * (0.85 + ((h2 >>> 20) % 4) * 0.12), s, (h2 % 628) / 100);
          const pal = h0 > 13.5 ? heatherPal : meadowPal;
          flCol.setHex(pal[(h2 >>> 4) % pal.length]);
          V3.flora.setColorAt(fi++, flCol);
        }
      }
      V3.flora.userData.fullCount = fi;
      V3.flora.count = (V3.lod ?? 2) >= 1 ? fi : 0;
      V3.flora.visible = V3.flora.count > 0;
      if (fi > 0) { V3.flora.instanceMatrix.needsUpdate = true; V3.flora.instanceColor.needsUpdate = true; }
    }

    // 4. Riverbank & cove reeds/cattails (superseded by lush Г6 shoreline+riverbank reeds when V3.g6 is present)
    if (V3.reeds && V3.g6?.shoreReeds) {
      V3.reeds.userData.fullCount = 0;
      V3.reeds.count = 0;
      V3.reeds.visible = false;
    } else if (V3.reeds) {
      let ri0 = 0;
      const rdCol = new THREE.Color();
      const rdPal = winter ? [0x8c8a78, 0x7c7a6c] : season === 3 ? [0xb8964c, 0x9c8644] : [0x8cb25c, 0xa2be66, 0x789e4e];
      // Line both riverbanks smoothly along W0.river!
      const rv = W0.river;
      if (rv && rv.length > 1) {
        for (let k = 0; k < rv.length - 1 && ri0 < 950; k++) {
          const rx0 = rv[k][0], rx1 = rv[k + 1][0];
          if (rx0 < -900 || rx1 < -900) continue;
          for (let sub = 0; sub < 4 && ri0 < 950; sub++) {
            const tf = (sub + 0.25) / 4;
            const rz = (k + tf) * 20 - 20;
            const rx = rx0 + (rx1 - rx0) * tf;
            for (const side of [-1, 1]) {
              if (ri0 >= 950) break;
              const h2 = ((k * 31 + sub * 17 + (side > 0 ? 7 : 13)) * 2654435761) >>> 0;
              if ((h2 % 4) === 0) continue; // natural gaps
              const x = rx + side * (11.2 + (h2 % 6) * 0.95), z = rz + (((h2 >>> 8) % 5) - 2) * 1.4;
              if (x < 8 || x > 992 || z < 8 || z > 992) continue;
              const h0 = gh(x, z);
              if (h0 < WATER_Y - 0.55 || h0 > WATER_Y + 3.4 || clearGap(x, z, -0.5) < 0) continue;
              const s = 0.82 + ((h2 >>> 16) % 5) * 0.14;
              setInst3(V3.reeds, ri0, x, h0, z, s, s * (0.9 + ((h2 >>> 20) % 3) * 0.15), s, (h2 % 628) / 100);
              rdCol.setHex(rdPal[h2 % rdPal.length]);
              V3.reeds.setColorAt(ri0++, rdCol);
            }
          }
        }
      }
      // Plus marsh & sheltered cove reed clumps
      for (let c = 0; c < 2500 && ri0 < 950; c++) {
        const t0 = W0.ter[c];
        if (t0 !== 'm' && t0 !== 'b') continue;
        const hh = (c * 2246822519) >>> 0;
        if (t0 === 'b' && (hh % 4) !== 0) continue;
        const ci = c % 50, cj = Math.floor(c / 50);
        const x = ci * 20 + 3 + (hh % 14), z = cj * 20 + 3 + ((hh >>> 8) % 14), h0 = gh(x, z);
        if (h0 < WATER_Y - 0.15 || h0 > WATER_Y + 2.1 || clearGap(x, z, 0.5) < 0) continue;
        const s = 0.85 + ((hh >>> 16) % 5) * 0.14;
        setInst3(V3.reeds, ri0, x, h0, z, s, s, s, (hh % 628) / 100);
        rdCol.setHex(rdPal[hh % rdPal.length]);
        V3.reeds.setColorAt(ri0++, rdCol);
      }
      V3.reeds.userData.fullCount = ri0;
      V3.reeds.count = (V3.lod ?? 2) >= 1 ? ri0 : 0;
      V3.reeds.visible = V3.reeds.count > 0;
      if (ri0 > 0) { V3.reeds.instanceMatrix.needsUpdate = true; V3.reeds.instanceColor.needsUpdate = true; }
    }
  }

  const curLens = typeof mapLens !== 'undefined' ? mapLens : 'world';
  let fieldTotal = 0, fortTotal = 0, wearTotal = 0, siteSig = '', hasFieldSite = 0;
  for (const g of W0.groups) {
    if (!g.home) continue;
    fieldTotal += (g.fields || []).length;
    fortTotal += (g.fortifications || []).length;
    for (const hh of g.houses || []) if (hh.ruined || hh.rot || hh.ext) wearTotal += (hh.ruined ? 1 : 0) + (hh.rot ? 3 : 0) + (hh.ext || 0) * 5;
    for (const bd of g.builds || []) if (bd.state === 'worn' || bd.state === 'ruin' || bd.state === 'burned') wearTotal += 7;
    if (g.site) {
      const p8 = Math.floor(((g.site.prog || 0) / Math.max(1, g.site.need || 1)) * 8);
      siteSig += `${g.id}:${g.site.kind}:${p8};`;
      if (g.site.kind === 'field') hasFieldSite++;
    }
  }
  const bridgeCnt = Object.keys(W0.bridge || {}).length;
  const xk = `${W0.seed}|${Math.floor(W0.tick / 30)}|${season}|${C.dark ? 1 : 0}|${curLens}|${V3.padKey}|${fieldTotal}|${hasFieldSite}|${(W0.states || []).length}|${W0.frozen ? 1 : 0}|${W0.roadV}|${W0.trailV || 0}|${typeof wayStateSig === 'function' ? wayStateSig(W0) : ''}|${bridgeCnt}`;
  const texAge = now - (V3.texAt || 0);
  const lod = V3.lod ?? 2;
  const lightNow = typeof SIM.daylightHours === 'function' ? SIM.daylightHours(W0.tick) : { sunrise: 6, sunset: 18 };
  const hourNow = V3.skyLive ? V3.skyHour : 12;
  // Warm hearth windows turn on smoothly at dusk/evening (1.35h before sunset) and early dawn!
  const nightGlow = V3.skyLive && (V3.skyNight > 0.04 || hourNow >= lightNow.sunset - 1.35 || hourNow <= lightNow.sunrise + 0.35);
  const hayBucket = (season === 2 || season === 3) ? Math.floor(W0.tick / 15) : 0;
  const wreck = firstWreck(W0);
  const activeRites = (W0.rites || []).filter(r => W0.tick < r.until);
  const riteSig = activeRites.map(r => `${r.kind}:${Math.round(r.x)},${Math.round(r.y)}`).join(';');
  const shSig = (W0.groups || []).map(g => (g.shelters || []).map(sh => `${sh.id}:${Math.round(sh.x)},${Math.round(sh.y)}`).join(',')).filter(Boolean).join(';');
  const placeSig = (W0.places || []).filter(p => p.old || p.mon).map(p => `${p.id}:${p.sacred ? 1 : 0}${p.defiled ? 2 : 0}${p.seal?.st || ''}`).join(',');
  const shoreSig = typeof shoreEvolutionSig3D === 'function' ? shoreEvolutionSig3D(W0) : '';
  const ageBucket = Math.floor((W0.tick || 0) / (360 * 3));
  const yardKey = heroYardKey3D(W0, season, lod);
  const fires = nightGlow ? [...V3.hearths].join(',') : '';
  const objSig = `${fires}|${yardKey}|${W0.seed}|${season}|${C.dark ? 1 : 0}|${lod}|${nightGlow ? 1 : 0}|${V3.padKey}|${fieldTotal}|${fortTotal}|${wearTotal}|${siteSig}|${(W0.ruins || []).length}|${(W0.states || []).length}|${(W0.sketes || []).length}|${bridgeCnt}|${hayBucket}|${wreck ? 1 : 0}|${riteSig}|${shSig}|${placeSig}|${shoreSig}|${ageBucket}`;
  // Match the foundation wash and chimney smoke to the same fitted houses
  // as the meshes, including the first render after loading a different save.
  if (objSig !== V3.objKey) rebuildObstacles3D(W0);
  if (!V3.texKey || (xk !== V3.texKey && (texAge >= 250 || curLens !== V3._lastLens))) {
    V3.texKey = xk; V3._lastLens = curLens; V3.texAt = now;
    paint3DTexture(W0);
  }

  if (objSig === V3.objKey) return;
  V3.objKey = objSig;
  V3.objBuilds = (V3.objBuilds || 0) + 1;
  const forges = [];
  const bonfires = []; V3.flameAt = [];
  V3.villagePoles.length = 0;

  // Package 0: rebuild all buildings, yards, B0 structures, sites and palisades via MODEL_REGISTRY + shared instanced pools
  const kit = V3.kit;
  const P = kit.pal(C.dark);
  kit.reset();

  let cr = 0;
  const sh = [0, 0.42, 0.96, 1.28][season];
  const ccol = season === 3
    ? new THREE.Color(C.dark ? 0xe4b848 : 0xf2c856)
    : season === 2
      ? new THREE.Color(C.dark ? 0xd2b44e : 0xe4c65a)
      : new THREE.Color(C.dark ? 0x6fa048 : 0x88bc54);

  const stateHue = new Map((W0.states || []).map(st => [st.id, st.hue]));
  for (const g of W0.groups) {
    if (!g.home) continue;
    const gHue = g.monastery && typeof faithHueOf === 'function' ? faithHueOf(g, null, W0) : (g.state && stateHue.has(g.state) ? stateHue.get(g.state) : g.hue);
    const fill = hsl3(gHue, C.dark ? -4 : 12), roofC = hsl3(gHue, C.dark ? -18 : -12);
    // Belonging carried by village banners & heraldic shields (not neon roofs!)
    const bannerCol = new THREE.Color().setHSL(((gHue % 360) + 360) % 360 / 360, 0.56, 0.48);
    const hasCrafter = g.members.some(id => { const m = W0._a.get(id); return m && m.job === 'craft'; });
    const medW = typeof villageMedianWealth === 'function' ? villageMedianWealth(g, W0) : 4;
    let hasBannerAnchor = false;
    for (const hh of g.houses) {
      if (!hh.ruined && hh.kind === 'hall') hasBannerAnchor = true;
      const fit = !hh.ruined && V3.houseFit ? V3.houseFit.get(`${g.id}:${hh.id}`) : null;
      renderBuilding3D(kit, hh, g, W0, { fill, roofC, bannerCol, nightGlow: nightGlow && V3.hearths.has(hh.id), medW, lod, fit });
    }
    // Stage Д2: Temporary family lean-to shelters (m74, g.shelters) with cozy hearth glow/sparks at dusk or winter
    for (const sh of g.shelters || []) {
      renderBuilding3D(kit, { kind: 'shelter', ...sh }, g, W0, { fill, roofC, bannerCol, nightGlow, winter: season === 0, lod });
      if ((nightGlow || season === 0) && lod >= 1) {
        const ang = sh.angle || 0, fx = sh.x - Math.sin(ang) * 3.36, fz = sh.y + Math.cos(ang) * 3.36;
        bonfires.push([fx, gh(fx, fz) + 0.75, fz, 0.44]);
      }
    }
    for (const bd of publicBuildsOf(g)) {
      if (bd.state !== 'ruin' && (bd.kind === 'castle' || bd.kind === 'tower')) hasBannerAnchor = true;
      renderBuilding3D(kit, bd, g, W0, { fill, roofC, bannerCol, hasCrafter, nightGlow, lod });
      const plotScale=kit.plotSizes.get(bd) ?? 1;
      if (hasCrafter && bd.state !== 'ruin' && bd.state !== 'burned' && (bd.kind === 'smithy' || bd.kind === 'workshop' || bd.kind === 'furnace')) {
        forges.push([bd.x, gh(bd.x, bd.y) + plotScale*(bd.kind === 'furnace' ? 6.5 : 8.5), bd.y]);
      }
      // Warm night lantern / window glow on taverns, inns, temples & castles (+0 draw calls!)
      if (nightGlow && lod >= 1 && bd.state !== 'ruin' && bd.state !== 'burned') {
        if (bd.kind === 'tavern' || bd.kind === 'inn' || bd.kind === 'hostel' || bd.kind === 'castle' || bd.kind === 'temple') {
          const by0 = gh(bd.x, bd.y);
          const wy = by0 + plotScale*(bd.kind === 'castle' ? 7.2 : 3.6);
          const oxW = bd.kind === 'inn' ? 6.4 : 5.4, ozW = bd.kind === 'inn' ? 5.6 : 5.4;
          const angle=houseAngle2D(bd,g), c=Math.cos(angle)*plotScale, s=Math.sin(angle)*plotScale;
          for (const sign of [-1,1]) {
            kit.pools.glowBox.add(bd.x-sign*ozW*s,wy,bd.y+sign*ozW*c,2*plotScale,1.35*plotScale,0.45*plotScale,-angle);
            kit.pools.glowBox.add(bd.x+sign*oxW*c,wy,bd.y+sign*oxW*s,0.45*plotScale,1.35*plotScale,2*plotScale,-angle);
          }
        }
      }
    }
    // Warm village evening hearth / bonfire near village square at dusk & night (+0 draw calls!)
    if (nightGlow && lod >= 1 && g.members.length >= 2) {
      const fx = g.home.x - 4.2, fz = g.home.y + 3.6, fy = gh(fx, fz);
      if (fy >= WATER_Y + 0.6 && (!isPointInsideBuilding3D || !isPointInsideBuilding3D(fx, fz, 1.2))) {
        for (let i = 0; i < 9; i++) {
          const a = i * 2 * Math.PI / 9, u = fx + Math.cos(a), v = fz + Math.sin(a);
          kit.pools.stoneBox.add(u, gh(u,v) + 0.15, v, 0.53, 0.4 + (i%3)*0.08, 0.62, -a, i%2 ? P.stone : P.chimney);
        }
        for (const sign of [-1,1]) kit.pools.woodBox.add(fx, fy + 0.31, fz, 1.85, 0.32, 0.32, sign * 0.72, P.darkTimber);
        fireAt3D(fx, fy + 0.42, fz, 0.85);
        kit.smokes.push([fx, fy + 1.8, fz, 0.68]);
        bonfires.push([fx, fy + 1.1, fz, 0.72]);
      }
    }
    // Village banner pole near village green/center when there is no hall/castle/tower carrying the pennant
    if (!hasBannerAnchor && g.houses.length > 0 && lod >= 1) {
      const bx = g.home.x + 5.5, bz = g.home.y + 4.5, by = gh(bx, bz);
      kit.pools.woodCyl.add(bx, by + 5.6, bz, 0.42, 11.2, 0.42, 0, P.palisade);
      V3.villagePoles.push({bx,by,bz,bannerCol});
    }
    if (g.site) {
      renderSite3D(kit, g.site, g, W0, { fill, roofC, lod });
      // Р2: Visible corner survey stakes & turned earth mounds on active communal field clearing (+0 draw calls!)
      if (g.site.kind === 'field' && lod >= 1) {
        const sx = g.site.x, sz = g.site.y;
        const corners = [[-6.2, -4.6], [6.2, -4.6], [6.2, 4.6], [-6.2, 4.6]];
        for (const [ox, oz] of corners) {
          const px0 = sx + ox, pz0 = sz + oz, py0 = gh(px0, pz0);
          if (py0 >= WATER_Y + 0.4) {
            kit.pools.woodCyl.add(px0, py0 + 1.05, pz0, 0.24, 2.2, 0.24, 0, P.palisade);
          }
        }
        const m0y = gh(sx - 4.5, sz - 2.2);
        if (m0y >= WATER_Y + 0.4) {
          kit.pools.earthBox.add(sx - 4.5, m0y + 0.35, sz - 2.2, 2.4, 0.75, 1.8, 0.35, P.earth || P.rot);
          kit.pools.woodCyl.add(sx + 4.4, gh(sx + 4.4, sz + 2.4) + 0.35, sz + 2.4, 0.42, 3.2, 0.42, 1.1, P.logWall);
        }
      }
    }
    if (sh > 0 && lod >= 1) for (const f of g.fields) {
      const ang = (f.strip?.angle ?? f.angle) || 0;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const pts = f.strip?.points?.length >= 3 ? f.strip.points : null;
      const len = f.strip?.length || 16.4, wid = f.strip?.width || 12.4;
      const nCols = Math.max(3, Math.min(7, Math.round(len / 3.2)));
      const nRows = Math.max(2, Math.min(4, Math.round(wid / 3.2)));
      // Lush dense golden wheat carpet strictly inside Ф3 contour strip (f.strip.points), 0 extra draw calls!
      let idx = 0;
      for (let rI = 0; rI < nRows && cr < 4800; rI++) {
        for (let cI = 0; cI < nCols && cr < 4800; cI++) {
          const h0 = Math.abs(Math.round(f.x * 11 + f.y * 17 + (idx++) * 31));
          const u = nCols > 1 ? (cI / (nCols - 1) - 0.5) : 0;
          const v = nRows > 1 ? (rI / (nRows - 1) - 0.5) : 0;
          const jx = ((h0 % 9) / 8 - 0.5) * 1.1, jz = (((h0 >> 3) % 9) / 8 - 0.5) * 0.9;
          const lx = u * (len * 0.78) + jx, lz = v * (wid * 0.72) + jz;
          const fx = f.x + lx * ca - lz * sa, fz = f.y + lx * sa + lz * ca;
          if (pts && typeof pointInPoly2D === 'function' && !pointInPoly2D(fx, fz, pts)) continue;
          const jitter = 0.86 + (h0 % 5) * 0.085;
          const tScale = Math.min(1.06, Math.max(0.68, wid / 10.5)) * (0.94 + ((h0 >> 5) % 4) * 0.06);
          setInst(V3.crops, cr, fx, gh(fx, fz) - 0.05, fz, tScale, -ang + (h0 % 628) / 100, sh * 4.0 * jitter);
          const wc = ccol.clone();
          wc.offsetHSL((((h0 % 5) - 2) * 0.008), (((h0 >> 2) % 3) - 1) * 0.03, (((h0 >> 4) % 5) - 2) * 0.028);
          V3.crops.setColorAt(cr++, wc);
        }
      }
    }
  }
  for (const r of W0.ruins || []) {
    for (const hh of r.houses) renderBuilding3D(kit, { ...hh, ruined: true }, null, W0, { fill: P.rubble, roofC: P.rot, lod });
  }
  buildPalisades3D(kit, W0, P);
  if (typeof buildPlantings3D === 'function') buildPlantings3D(kit, W0, season, P, lod);
  if (typeof buildLivestock3D === 'function') buildLivestock3D(kit, W0, season, P, lod);
  if (typeof buildRiverFishing3D === 'function') buildRiverFishing3D(kit, W0, season, P, lod);
  if (typeof buildSketes3D === 'function') buildSketes3D(kit, W0, P);
  if (typeof buildTracesAndMonuments3D === 'function') buildTracesAndMonuments3D(kit, W0, season, P, lod, nightGlow, bonfires);
  if (typeof buildLandingShore3D === 'function') buildLandingShore3D(kit, W0, season, P, lod, nightGlow, bonfires);
  // Stage Д1: Ceremonial rite bonfire & perimeter torches for active feasts/weddings/assemblies (S.rites, +0 draw calls)
  for (const r of activeRites) {
    // Place ceremonial bonfire beside any central well/building so it never clips inside a well!
    let fx = r.x, fz = r.y;
    if (typeof isPointInsideBuilding3D === 'function' && isPointInsideBuilding3D(fx, fz, 2.6)) {
      for (const [ox, oz] of [[6.8, 4.6], [-6.8, 4.6], [6.8, -4.6], [-6.8, -4.6], [0, 8.2]]) {
        if (!isPointInsideBuilding3D(r.x + ox, r.y + oz, 2.2) && gh(r.x + ox, r.y + oz) >= WATER_Y + 0.6) {
          fx = r.x + ox; fz = r.y + oz; break;
        }
      }
    }
    const ry = gh(fx, fz);
    if (ry < WATER_Y + 0.5) continue;
    if (r.kind === 'funeral') {
      kit.pools.stoneBox.add(fx, ry + 0.3, fz, 2.2, 0.6, 2.2, 0.2, P.stone);
      fireAt3D(fx, ry + 0.6, fz, 0.9);
    } else {
      // Feast / wedding / harvest ceremonial bonfire + 4 perimeter torches
      for (let i = 0; i < 11; i++) { const a = i * 2 * Math.PI / 11, u = fx + Math.cos(a) * 1.9, v = fz + Math.sin(a) * 1.9; kit.pools.stoneBox.add(u, gh(u, v) + 0.2, v, 0.7, 0.55 + (i % 3) * 0.12, 0.85, -a, i % 2 ? P.stone : P.chimney); }
      for (let i = 0; i < 3; i++) kit.pools.woodCyl.add(fx, ry + 0.4 + i * 0.16, fz, 0.42, 3.1, 0.42, i * 1.05 + 0.3, P.darkTimber, 0, Math.PI / 2);
      fireAt3D(fx, ry + 0.55, fz, 1.9);
      const tRad = r.kind === 'feast' ? 14 : 9.5;
      for (let ti = 0; ti < 4; ti++) {
        const ang = ti * Math.PI * 0.5 + 0.4;
        const tx = r.x + Math.cos(ang) * tRad, tz = r.y + Math.sin(ang) * tRad, ty = gh(tx, tz);
        if (ty < WATER_Y + 0.5) continue;
        if (typeof isPointInsideBuilding3D === 'function' && isPointInsideBuilding3D(tx, tz, 1.0)) continue;
        kit.pools.woodCyl.add(tx, ty + 2.6, tz, 0.36, 5.2, 0.36, 0, P.palisade);
        fireAt3D(tx, ty + 5.1, tz, 0.72);
      }
    }
  }
  kit.commit();
  V3.brewSmokes = kit.smokes;
  V3.forges = forges;
  V3.bonfires = bonfires;

  let bi = 0, ri = 0;
  for (const { a, b: b0 } of bridgeSpans(W0)) {
    if (bi >= 80) break;
    const len = (b0.x - a.x) / 24, x = (a.x + b0.x) / 2, z = a.y;
    const y = V3.bridgeGLB
      ? Math.max(gh(a.x, z), gh(b0.x, z), WATER_Y + 0.6)
      : (Math.max(gh(a.x, z), gh(b0.x, z), 0) + 1.5);
    V3.bridges.setMatrixAt(bi++, V3.dummy.matrix.compose(V3.dummy.position.set(x, y, z), V3.dummy.quaternion.identity(), V3.dummy.scale.set(len, 1, 1)));
    if (V3.rails && ri < 158) for (const dz of [-5, 5]) V3.rails.setMatrixAt(ri++, V3.dummy.matrix.compose(V3.dummy.position.set(x, y + 2.2, z + dz), V3.dummy.quaternion.identity(), V3.dummy.scale.set(len, 1, 1)));
  }
  V3.bridges.count = bi; V3.bridges.visible = bi > 0;
  if (bi > 0) V3.bridges.instanceMatrix.needsUpdate = true;
  if (V3.rails) {
    V3.rails.count = ri; V3.rails.visible = ri > 0;
    if (ri > 0) V3.rails.instanceMatrix.needsUpdate = true;
  }
  V3.crops.count = cr; V3.crops.visible = cr > 0;
  if (cr > 0) { V3.crops.instanceMatrix.needsUpdate = true; V3.crops.instanceColor.needsUpdate = true; }

  // Static kitchen gardens & landing shipwreck timbers (rebuilt only when objKey changes, not 60x/sec!)
  let gd = 0;
  if (lod === 1) {
    // Р5: Seasonal kitchen gardens — flattened frosted furrows in winter (zero neon-green boxes under snow!), tender sprouts in spring, lush summer, ochre autumn
    const gSy = season === 0 ? 0.28 : season === 1 ? 0.72 : season === 3 ? 0.85 : 1.0;
    const gTint = season === 0 ? 0xbab6ae : season === 1 ? 0xb4c68c : season === 3 ? 0xd8b67c : 0xffffff;
    if (V3.garden.material?.color) V3.garden.material.color.setHex(gTint);
    for (const g of W0.groups) {
      if (!g.home) continue;
      const P0 = g.plan;
      for (const h of g.houses) {
        if (h.ruined || gd >= 900) continue;
        let ox = 0, oz = 7;
        if ((h.entrance || h.frontage) && typeof yardBackDir === 'function') {
          const bd = yardBackDir(h), fp = typeof houseFootprint === 'function' ? houseFootprint(h) : { depth: 10 };
          const dist = fp.depth * 0.5 + 4.5;
          ox = bd.x * dist; oz = bd.y * dist;
        } else if (P0) {
          const side = Math.sign((h.x - g.home.x) * -P0.uy + (h.y - g.home.y) * P0.ux) || 1;
          ox = -P0.uy * side * 9; oz = P0.ux * side * 9;
        }
        const gx = h.x + ox, gz = h.y + oz, gy = gh(gx, gz);
        if (gy < WATER_Y + 0.4) continue;
        if (typeof isPointInsideBuilding3D === 'function' && isPointInsideBuilding3D(gx, gz, 2.2)) continue;
        const gAng = typeof houseAngle2D === 'function' ? -houseAngle2D(h, g) : 0;
        setInst3(V3.garden, gd++, gx, gy + 0.05, gz, 1, gSy, 1, gAng, 0, 0);
      }
    }
  }
  V3.garden.count = gd; V3.garden.visible = gd > 0;
  if (gd > 0) V3.garden.instanceMatrix.needsUpdate = true;

  let wreckCount = 0;
  if (wreck) {
    for (const plank of wreckTimbers(wreck)) {
      setInst(V3.wreckWood, wreckCount++, plank.x, Math.max(-2, gh(plank.x, plank.y)) + 1, plank.y, 1, -plank.angle);
    }
  }
  V3.wreckWood.count = wreckCount; V3.wreckWood.visible = wreckCount > 0;
  if (wreckCount > 0) V3.wreckWood.instanceMatrix.needsUpdate = true;
}
function buildPalisades3D(kit, W0, P) {
  const active = W0.groups.filter(g => g.site?.kind === 'palisade').map(g => g.site);
  const built = [...W0.groups, ...(W0.ruins || [])].flatMap(g => g.fortifications || []);
  const { woodCyl, woodCone, woodBox, earthBox } = kit.pools;
  for (const [layout, site] of [...built.map(w => [w, null]), ...active.map(st => [st.layout, st])]) {
    let remaining = site ? Math.max(0, Math.min(1, (site.prog / site.need - .32) / .56)) * layout.posts : Infinity;
    for (const { a, b } of layout.segments) {
      const len = Math.hypot(b.x - a.x, b.y - a.y), yaw = Math.atan2(b.y - a.y, b.x - a.x);
      const count = Math.ceil(len / (layout.posts ? 1.55 : 1.8)), height = layout.height;
      for (let i = 0; i < count; i++) {
        const t = (i + .5) / count, x = a.x + (b.x - a.x) * t, z = a.y + (b.y - a.y) * t;
        const y = gh(x, z);
        if (site && remaining-- < 1) {
          const dug = Math.min(1, site.prog / site.need / .32);
          if (t > dug) continue;
          earthBox.add(x, y + .15, z, len / count, .35, 1.6, -yaw, P.trench);
        } else {
          woodCyl.add(x, y + height / 2, z, 1.65, height, 1.65, 0, P.palisade);
          woodCone.add(x, y + height + .43, z, 1.6, .86, 1.6, 0, P.palisade);
        }
      }
    }
    if (!site || site.phase === 'finish') for (const gate of layout.gates) {
      if (gate.angle === undefined) continue;
      const x0 = gate.x, z0 = gate.y, height = layout.height;
      for (const side of [-1, 1]) {
        const x = x0 + Math.cos(gate.angle) * side * gate.width / 2;
        const z = z0 + Math.sin(gate.angle) * side * gate.width / 2;
        woodCyl.add(x, gh(x, z) + height / 2, z, 2.3, height, 2.3, 0, P.palisade);
      }
      woodBox.add(x0, gh(x0, z0) + height, z0, gate.width + 1.1, 1.05, 1.6, -gate.angle, P.palisade);
    }
  }
}
function updateAtmosphere3D(W0, now) {
  const season = SIM.seasonOf(W0.tick, W0.climate), winter = season === 0, autumn = season === 3;
  const { cloud: rain, storm, drought, wet: rainWet, x: windX, z: windZ, drops, snow } = V3.air;
  const light = typeof SIM.daylightHours === 'function' ? SIM.daylightHours(W0.tick) : { sunrise: 6, sunset: 18 };
  const live = V3.skyLive, sunHour = V3.skyHour, night = V3.skyNight; // 61-season-light3d
  // Distinct, readable morning & evening golden arcs strictly anchored to real seasonal sunrise/sunset!
  const morningK = live ? Math.max(0, 1 - Math.abs(sunHour - (light.sunrise + 0.85)) / 2.15) : 0;
  const eveningK = live ? Math.max(0, 1 - Math.abs(sunHour - (light.sunset - 0.55)) / 2.25) : (autumn ? 0.32 : 0.18);
  const golden = Math.max(morningK, eveningK);
  V3.atmoMood = { night, winter, autumn, rain: rain * 0.82 + storm * 0.18, morning: morningK, evening: eveningK };

  // Sunlit creamy-parchment chronicle horizon & watercolor sky dome (concept-v2)
  const hor = new THREE.Color(winter ? 0xb4c6d4 : autumn ? 0xebe0c8 : 0xc8dce6);
  const mid = new THREE.Color(winter ? 0x7696ae : autumn ? 0x8daec0 : 0x6ea0c0);
  const zen = new THREE.Color(winter ? 0x3b5c78 : autumn ? 0x486e8a : 0x38668c);
  if (C.dark) { hor.lerp(new THREE.Color(0x889ca6), 0.16); mid.lerp(new THREE.Color(0x52748a), 0.16); zen.lerp(new THREE.Color(0x2c4a64), 0.20); }
  if (morningK > 0.05) {
    // Pale pearlescent golden-ivory dawn mist
    hor.lerp(new THREE.Color(0xf2e6cc), morningK * 0.58);
    mid.lerp(new THREE.Color(0xaec0cc), morningK * 0.42);
  }
  if (eveningK > 0.05 && !winter) {
    // Warm apricot-amber autumn sunset fading into dusty slate-indigo twilight
    hor.lerp(new THREE.Color(0xe6ad74), eveningK * 0.68);
    mid.lerp(new THREE.Color(0x7c768e), eveningK * 0.52);
    zen.lerp(new THREE.Color(0x2f3b58), eveningK * 0.56);
  }
  if (eveningK > 0.05 && winter) {
    // Short winter evening: a rose strip over the sea, violet above
    hor.lerp(new THREE.Color(0xdcae9f), eveningK * 0.62);
    mid.lerp(new THREE.Color(0x8d86ad), eveningK * 0.60);
    zen.lerp(new THREE.Color(0x35406c), eveningK * 0.60);
  }
  if (rain) {
    const rk = rain * 0.64 + storm * 0.14;
    hor.lerp(new THREE.Color(0x9ea7a6), rk); mid.lerp(new THREE.Color(0x727f84), rk); zen.lerp(new THREE.Color(0x47535b), rk);
  }
  if (drought) {
    hor.lerp(new THREE.Color(0xead6ac), drought * 0.38);
  }
  if (night > 0.05) {
    hor.lerp(new THREE.Color(0x1b273b), night * 0.80);
    mid.lerp(new THREE.Color(0x121d30), night * 0.84);
    zen.lerp(new THREE.Color(0x0a111f), night * 0.88);
  }
  V3.scene.background = hor;
  if (!V3.scene.fog) V3.scene.fog = new THREE.Fog(hor.clone(), 900, 3200);
  V3.scene.fog.color.copy(hor);
  // Subtle watercolor distance mist: crisp at noon, misty at dawn & rain!
  V3.scene.fog.near = (880 - morningK * 460 - eveningK * 340) * (1 - rain) + rain * 360 - storm * 100;
  V3.scene.fog.far = (3200 - morningK * 1050) * (1 - rain) + rain * 1850 - storm * 400;
  { const high = Math.max(0, V3.cam.position.distanceTo(V3.ctl.target) - 420); V3.scene.fog.far = Math.min(5900, V3.scene.fog.far + high * 1.35); V3.scene.fog.near = Math.min(V3.scene.fog.far - 1400, V3.scene.fog.near + high * 1.15); } // the whole island is seen clearly from above

  // Sunlit chronicle 3-point lighting rig: crisp low-sun morning mist, bright noon, deep cozy twilight evening, slate rain!
  const sunCol = new THREE.Color(winter ? 0xf4f8ff : autumn ? 0xfff0d2 : 0xfff1d6);
  if (morningK > 0.05 && !winter) sunCol.lerp(new THREE.Color(0xffc986), morningK * 0.72);
  if (eveningK > 0.05 && !winter) sunCol.lerp(new THREE.Color(0xff8e3a), eveningK * 0.85);
  if (winter) sunCol.lerp(new THREE.Color(0xffb487), Math.max(morningK * 0.45, eveningK * 0.80));
  if (rain) sunCol.lerp(new THREE.Color(0xcad4dc), rain * 0.62 + storm * 0.16);
  V3.sun.color.copy(sunCol);
  const duskDim = Math.max(0.22, 1 - night * 0.84);
  const baseSun = (C.dark ? 2.65 : 2.80) * (1 - rain * 0.56 - storm * 0.14) * duskDim * (1 - morningK * 0.12) * (winter ? 0.86 : 1);
  V3.sun.intensity = baseSun;

  // Cool slate-lavender shadow fill vs warm ochre bounce (signature of 01-explore-clean.jpg!)
  const hemiSky = new THREE.Color(winter ? 0xdcecf8 : autumn ? 0xc8daea : 0xc2e0f6);
  if (morningK > 0.1) hemiSky.lerp(new THREE.Color(0xb2c8e8), morningK * 0.68);
  if (eveningK > 0.1) hemiSky.lerp(new THREE.Color(0x6c7cb2), eveningK * 0.74);
  V3.hemi.color.copy(hemiSky.lerp(new THREE.Color(0xb0bcc2), rain));
  const hemiGnd = new THREE.Color(winter ? 0x6c7a82 : autumn ? 0xa68c5e : 0x8e7c56);
  hemiGnd.lerp(new THREE.Color(0x5a625c), rain * 0.52);
  if (morningK > 0.1) hemiGnd.lerp(new THREE.Color(0x8c8a78), morningK * 0.35);
  if (eveningK > 0.1) hemiGnd.lerp(new THREE.Color(0x584644), eveningK * 0.62);
  V3.hemi.groundColor.copy(hemiGnd);
  V3.hemi.intensity = (C.dark ? 1.24 : 1.36) * (1 - rain * 0.02 - storm * 0.10) * (1 - night * 0.64);
  V3.fillLight.color.setHex(eveningK > 0.25 ? 0x6078b0 : morningK > 0.25 ? 0x98bae8 : 0x94b8d8);
  V3.fillLight.intensity = (C.dark ? 0.44 : 0.50) * (1 - rain * 0.25) * (1 - night * 0.70);
  if ('environmentIntensity' in V3.scene) {
    V3.scene.environmentIntensity = (C.dark ? 0.24 : 0.28) * (1 - rain * 0.28) * (1 - night * 0.70);
  }

  // Keep directional shadow box centered on camera target and snapped to texels (zero shimmer)
  const tg = V3.ctl.target;
  const dist = V3.cam.position.distanceTo(tg);
  const half = Math.max(58, Math.min(620, dist * 0.58));
  if (Math.abs(half - V3.shHalf) > 8) {
    V3.shHalf = half;
    const sc = V3.sun.shadow.camera;
    sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half;
    sc.updateProjectionMatrix();
  }
  const texel = (V3.shHalf * 2) / 2048;
  const sx = Math.round(tg.x / texel) * texel, sz = Math.round(tg.z / texel) * texel;
  // Real sun arc across the autumn sky: low dramatic morning sun (E), sculptural diagonal noon, low golden sunset (W)!
  const dayFrac = Math.max(0, Math.min(1, (sunHour - light.sunrise) / Math.max(4, light.sunset - light.sunrise)));
  const sunArc = (dayFrac - 0.5) * Math.PI * 0.90;
  const ox = live ? -Math.sin(sunArc) * 560 - 50 : -410;
  const oy = live ? (62 + Math.cos(sunArc) * (dayWatch ? 265 : 205)) : 230;
  const oz = live ? (245 + Math.cos(sunArc) * 105) : 300;
  { // Close to a yard the picture is a page of gouache: the shade is thin, and a soft light comes from behind the painter's shoulder
    const page = (1 - Math.max(0, Math.min(1, (dist - 40) / 110))) * (1 - night) * (1 - eveningK * 0.6);
    (V3.pageUniform ||= { value: 0 }).value = page; if (V3.ground) V3.ground.material.color.setRGB(1 - 0.13 * page * (winter ? 0 : 1), 1 - 0.12 * page * (winter ? 0 : 1), 1 - 0.27 * page * (winter ? 0 : 1));
    V3.sun.shadow.intensity = 1 - 0.42 * page; V3.hemi.intensity *= 1 + 0.30 * page;
    V3.fillLight.color.lerp(new THREE.Color(0xffedd2), page); V3.fillLight.intensity += 1.05 * page * (1 - rain * 0.4);
    const cp = V3.cam.position; if (page > 0.01) V3.fillLight.position.set(cp.x - tg.x + (cp.z - tg.z) * 0.5, (cp.y - tg.y) * 0.45 + dist * 0.1, cp.z - tg.z - (cp.x - tg.x) * 0.5); else V3.fillLight.position.set(...V3.fillHome);
  }
  V3.sun.target.position.set(sx, 0, sz);
  V3.sun.position.set(sx + ox, oy, sz + oz);
  V3.sun.target.updateMatrixWorld();

  const sunDir = new THREE.Vector3(ox, oy, oz).normalize();
  if (V3.sky) {
    const su = V3.sky.mat.uniforms;
    su.uHorizon.value.copy(hor);
    su.uMidSky.value.copy(mid);
    su.uZenith.value.copy(zen);
    su.uSunCol.value.copy(sunCol);
    su.uSunDir.value.copy(sunDir);
    su.uSunGlow.value = (rain * 0.08 + (1 - rain) * (0.45 + golden * 0.35)) * (1 - night * 0.85);
    if (su.uComet) {
      const comet = (W0.omens || []).find(o => o && o.k === 'comet' && W0.tick >= o.t && W0.tick - o.t <= 40);
      if (comet) {
        const ageF = 1 - Math.max(0, (W0.tick - comet.t) / 40);
        const visK = (1 - rain * 0.78) * (0.28 + 0.72 * Math.max(night, eveningK * 0.85));
        su.uComet.value = Math.min(1, ageF * visK * 1.25);
      } else {
        su.uComet.value = 0;
      }
    }
  }

  // Update animated water shader, seasonal snow, rain wetness, GPU foliage/wheat wind & warm fire/forge/hearth lights
  if (V3.cloudUniform) V3.cloudUniform.value = reduce ? 4.2 : now * 0.001;
  if (V3.wetUniform) V3.wetUniform.value = rainWet;
  if (V3.autumnUniform) V3.autumnUniform.value = autumn ? 1.0 : 0.0;
  if (V3.kit?.wetUniform) V3.kit.wetUniform.value = rainWet;
  if (V3.kit?.windUniform) {
    const wStr = reduce ? 0 : 0.62 + rain * 0.60 + storm * 0.83 - drought * 0.20;
    V3.kit.windUniform.value.set(reduce ? 0 : now * 0.001, windX, windZ, wStr);
  }
  if (V3.kit?.snowUniform) {
    const doy = W0.tick % 360;
    let snowK = winter ? 1.0 : 0.0;
    if (season === 1 && doy < 120) snowK = Math.max(0, 0.38 * (1 - (doy - 90) / 30));
    else if (season === 3 && doy > 340 && W0.weather?.kind === 'frost') snowK = 0.28;
    V3.kit.snowUniform.value = snowK;
  }
  if (V3.kit?.mats?.glow) {
    const flicker = reduce ? 1 : (0.94 + Math.sin(now * 0.0065) * 0.06);
    const duskBoost = 1.0 + Math.max(night * 1.5, eveningK * 0.7) * 1.25;
    V3.kit.mats.glow.color.setRGB(1.12 * flicker * duskBoost, 0.72 * flicker * duskBoost, 0.26 * flicker * duskBoost);
  }
  if (V3.kit?.mats?.glowVC) {
    // Active smithy forge bellows breathing (warm orange-amber glow pulse, +0 draw calls!)
    const fPulse = reduce ? 1.0 : (0.86 + Math.sin(now * 0.0052) * 0.14 + Math.sin(now * 0.0137) * 0.06);
    V3.kit.mats.glowVC.color.setRGB(1.12 * fPulse, 0.78 * fPulse, 0.44 * fPulse);
  }
  if (V3.nightLights && V3.nightLights.length) {
    const flick = reduce ? 1 : (0.92 + Math.sin(now * 0.0073) * 0.08);
    const hotSpots = [];
    // 1. Active raids / fresh fires & active ceremonial feast bonfires emit warm orange light even at dusk/day!
    for (const r of W0.rites || []) {
      if (W0.tick >= r.until || r.kind === 'funeral') continue;
      hotSpots.push({ x: r.x, z: r.y, yOff: 12, pwr: (260 + night * 220) * flick, prio: 0 });
    }
    for (const r of W0.ruins || []) {
      if (r.cause !== 'burnt' || W0.tick - r.t >= 35) continue;
      hotSpots.push({ x: r.x, z: r.y, yOff: 13, pwr: (320 + night * 240) * flick, prio: 0 });
    }
    // Light only the actual fire pits and thresholds. Keep the source
    // below the eaves so the roof remains in the cool skylight.
    const hearthK = live ? Math.max(night, eveningK * 0.62) : 0;
    if (hearthK > 0.01) {
      for (const [x,y,z,k] of [...V3.bonfires, ...(V3.lamps || [])]) { // lamps: the candles of a table (49-woo-town)
        hotSpots.push({ x, z, yOff: y - gh(x,z) + 1.6, pwr: hearthK * 88 * k * flick, prio: 1 });
      }
      if (dist < 280) for (const id of V3.hearths) {
        const front = V3.kit.flues.get(id)?.front;
        if (!front || !front.lit) continue;
        const {x,z} = front, d2 = (x-tg.x)**2 + (z-tg.z)**2;
        if (d2 > 65**2) continue;
        const pulse = reduce ? 1 : 0.94 + 0.06 * Math.sin(now * 0.006 + x * 1.7);
        hotSpots.push({x,z,yOff: 2.7, pwr: hearthK * 27 * pulse, prio: 1});
      }
    }
    // 3. Close-up working smithy forge glow
    if (dist < 280) {
      for (const fg of V3.forges || []) {
        hotSpots.push({ x: fg[0], z: fg[2], yOff: 8.5, pwr: (75 + night * 65) * flick, prio: 2 });
      }
    }
    hotSpots.sort((a, b) => a.prio - b.prio || ((a.x - tg.x) ** 2 + (a.z - tg.z) ** 2) - ((b.x - tg.x) ** 2 + (b.z - tg.z) ** 2));
    for (let i = 0; i < V3.nightLights.length; i++) {
      const pl = V3.nightLights[i], pick = hotSpots[i];
      if (pick) {
        pl.position.set(pick.x, gh(pick.x, pick.z) + pick.yOff, pick.z);
        pl.intensity = pick.pwr;
        pl.visible = true;
      } else {
        pl.visible = false; pl.intensity = 0;
      }
    }
  }
  if (V3.waterMat?.uniforms) {
    const wu = V3.waterMat.uniforms;
    wu.uTime.value = reduce ? 1.5 : now * 0.001;
    wu.uWind.value.set(windX, windZ);
    wu.uDrift.value.set(V3.air.driftX, V3.air.driftZ);
    wu.uSunDir.value.copy(sunDir);
    wu.uSunCol.value.copy(sunCol);
    wu.uSkyCol.value.copy(hor);
    wu.uFogCol.value.copy(hor);
    wu.uFogNear.value = V3.scene.fog.near;
    wu.uFogFar.value = V3.scene.fog.far;
    wu.uFrozen.value = W0.frozen ? 1.0 : 0.0;
    wu.uNight.value = night;
    wu.uDusk.value = Math.max(night, eveningK * (winter ? 0.55 : 0.22), morningK * (winter ? 0.34 : 0.10));
    // Northern slate-cerulean watercolor wash matching 00-isleborn-title.jpg & 01-explore-clean.jpg (zero swimming-pool cyan!)
    if (C.dark) {
      wu.uDeepCol.value.setHex(0x3a6276); wu.uMidCol.value.setHex(0x558094); wu.uShallowCol.value.setHex(0x84a8b0);
    } else {
      wu.uDeepCol.value.setHex(0x356379); wu.uMidCol.value.setHex(0x55879a); wu.uShallowCol.value.setHex(0x8db8b6);
    }
    if (rain) {
      wu.uDeepCol.value.lerp(new THREE.Color(0x384a54), rain * 0.45);
      wu.uMidCol.value.lerp(new THREE.Color(0x536670), rain * 0.45);
      wu.uShallowCol.value.lerp(new THREE.Color(0x76888e), rain * 0.42);
    }
    if (eveningK > 0.15) {
      wu.uShallowCol.value.lerp(new THREE.Color(0x9ea29e), (1 - rain) * eveningK * 0.35);
    }
    if (night > 0.05) {
      wu.uDeepCol.value.lerp(new THREE.Color(0x132234), night * 0.75);
      wu.uMidCol.value.lerp(new THREE.Color(0x1d3448), night * 0.75);
      wu.uShallowCol.value.lerp(new THREE.Color(0x2c4a5c), night * 0.75);
    }
  }
  if (V3.smokeSys) {
    const smCol = new THREE.Color(winter ? 0xf5f2eb : 0xf4eee0)
      .lerp(new THREE.Color(0xd2d6d4), rain).lerp(new THREE.Color(0x838ca2), night);
    if (eveningK > 0.2) smCol.lerp(new THREE.Color(0xf6d8b4), eveningK * 0.48);
    V3.smokeSys.mat.uniforms.uColor.value.copy(smCol);
  }

  V3.seabedMat.color.set(C.dark ? 0x355c70 : 0x426c80);

  // 3D weather precipitation: slanted watercolor rain streaks (non-winter rain/storm) vs drifting snowflakes (winter)
  const showSnow = snow > 0.01 && dist < 1150;
  const showRain = drops > 0.01 && dist < 1150;
  V3.precip.visible = showSnow;
  V3.rainLines.visible = showRain;
  if (showSnow) {
    V3.precipMat.color.setHex(0xf2f7fc);
    V3.precipMat.size = 3.1;
    V3.precipMat.opacity = snow * 0.76;
    const span = Math.max(180, Math.min(720, dist * 1.15)), topH = 145;
    const wx = windX * 12, wz = windZ * 12;
    const t0 = reduce ? 0 : now * 0.001;
    const pos = V3.precip.geometry.attributes.position.array, sd = V3.precipSeeds;
    for (let i = 0; i < 900; i++) {
      const k = i * 4, p = (sd[k + 1] - t0 * 0.018) % 1;
      const frac = p < 0 ? p + 1 : p;
      const drift = 1 - frac, sway = Math.sin(t0 * 1.8 + sd[k + 3]) * 4.5;
      pos[i * 3] = tg.x + sd[k] * span + wx * drift + sway;
      pos[i * 3 + 1] = frac * topH;
      pos[i * 3 + 2] = tg.z + sd[k + 2] * span + wz * drift;
    }
    V3.precip.geometry.attributes.position.needsUpdate = true;
  }
  if (showRain) {
    V3.rainMat.color.setHex(C.dark ? 0xc8d2d8 : 0x768690);
    V3.rainMat.opacity = drops * (0.30 + storm * 0.13);
    const span = Math.max(150, Math.min(620, dist * 1.02)), topH = 135;
    const wx = windX * (22 + storm * 20), wz = windZ * (22 + storm * 20);
    const streakLen = Math.min(4.5, dist * 0.036) * (1 + storm * 0.32);
    const pos = V3.rainLines.geometry.attributes.position.array, sd = V3.precipSeeds;
    for (let i = 0; i < 520; i++) {
      const k = i * 4, p = (sd[k + 1] - V3.air.fall) % 1;
      const frac = p < 0 ? p + 1 : p;
      const drift = 1 - frac;
      const x0 = tg.x + sd[k] * span + wx * drift, y0 = frac * topH, z0 = tg.z + sd[k + 2] * span + wz * drift;
      const j = i * 6;
      // Cap foreground streaks by distance to the lens. The direction
      // follows the actual drop velocity across the precipitation volume.
      const len = Math.min(streakLen, V3.cam.position.distanceTo(V3.pt.set(x0,y0,z0))*0.035) *
        (0.53 + 0.46 * (sd[k]+0.5));
      pos[j] = x0; pos[j + 1] = y0 + len; pos[j + 2] = z0;
      pos[j + 3] = x0 + wx * len/topH; pos[j + 4] = y0; pos[j + 5] = z0 + wz * len/topH;
    }
    V3.rainLines.geometry.attributes.position.needsUpdate = true;
  }
}
function render3D(now) {
  if (V3.ctxLost) return;
  const W0 = S;
  if (typeof heroWalkApply === 'function') heroWalkApply(now); // the hero the player leads by hand (63-hero-walk)
  const camDist = V3.cam.position.distanceTo(V3.ctl.target);
  const lod = camDist > 920 ? 0 : camDist > 460 ? 1 : 2;
  if (lod !== V3.lod) {
    V3.lod = lod; V3.objKey = '';
    if (V3.flora) { V3.flora.count = lod >= 1 ? (V3.flora.userData.fullCount || 0) : 0; V3.flora.visible = V3.flora.count > 0; }
    if (V3.reeds) { V3.reeds.count = lod >= 1 ? (V3.reeds.userData.fullCount || 0) : 0; V3.reeds.visible = V3.reeds.count > 0; }
    if (typeof syncNatureG6Lod3D === 'function') syncNatureG6Lod3D(lod);
  }
  const curSeason3D = SIM.seasonOf(W0.tick, W0.climate);
  watchPicture3D(now);
  skyHour3D(W0, now);
  rebuildStatic(W0, now); flames3D(now);
  updateVillageYards3D(W0, curSeason3D);
  if (typeof updateNatureG6Weather3D === 'function') updateNatureG6Weather3D(W0, curSeason3D);
  updateAtmosphere3D(W0, now);
  meadow3D();
  glowPools3D(now);

  V3.cam.updateMatrixWorld();
  V3.projMat.multiplyMatrices(V3.cam.projectionMatrix, V3.cam.matrixWorldInverse);
  V3.frustum.setFromProjectionMatrix(V3.projMat);

  const dt = Math.min(0.1, Math.max(0.004, (now - (V3.lastRender || now)) / 1000));
  V3.lastRender = now;

  const maxB = V3.bodies ? V3.bodies.instanceMatrix.count : 1600;
  const n = effectiveMode === 'centuries' ? 0 : Math.min(maxB, W0.agents.length); V3.ids = [];
  peopleBegin3D(); const sewn = !!PEOPLE3.data && lod >= 2 && camDist < (V3.sewnOn ? 250 : 235); V3.sewnOn = sewn; let rough = 0; // near: people of 61-people3d; from afar the old simple figures
  let vi = 0, c = 0, f = 0, cw = 0, cs = 0, cf = 0, bk = 0, wg = 0, cl = 0, ht = 0, ax = 0, ho = 0, chp = 0, ar = 0, lg = 0, selFound = false;
  const useFrustum = lod >= 1;
  // At an entrance a standing adult fits under the lintel. Keep the larger
  // silhouettes at village scale, with a continuous transition on zoom.
  const figureScale = 0.41 + 0.27*Math.max(0,Math.min(1,(camDist-48)/128));
  const ringSize = 0.36 + 0.79 * Math.max(0, Math.min(1, (camDist - 40) / 90)); // close by it is a thin ring of light round his feet
  const glbVil = typeof GLB3D !== 'undefined' && !!GLB3D.villager?.body;
  const useDaily3 = (dayWatch || effectiveMode === 'days') && hasDailyView();
  const seasonNow = SIM.seasonOf(W0.tick, W0.climate), winterNow = seasonNow === 0;
  const colSteelHelm = new THREE.Color(0xa6b0bc);
  const colLeaderCloak = new THREE.Color(0x9e322e);
  const colLeaderHat = new THREE.Color(0x7c3e2c);
  const colPriestCloak = new THREE.Color(0xe6dfd0);
  const colMerchantCloak = new THREE.Color(0x3a6e4c);
  const colWinterHats = [new THREE.Color(0x6c543c), new THREE.Color(0x52463c), new THREE.Color(0x8a6c4c), new THREE.Color(0x4a5a4e), new THREE.Color(0x7c4a3e)];

  // Pass 1: Step all visual villager actors, then resolve pairwise person-to-person separation (Р1: zero d=0 fusions!)
  const stepped = [];
  for (let i = 0; i < n; i++) {
    const a = W0.agents[i], d = D.get(a.id); if (!d) continue;
    const g = a.group && W0._g.get(a.group);
    const plan = useDaily3 && !(typeof heroWalkLed === 'function' && heroWalkLed(a.id)) && dailyRoutes.get(a.id);
    const life = d.stop || agentLifeState(plan, S.minute);
    const aboard = plan && plan.kind === 'seaFish' && plan.sea && S.minute >= plan.sea.sail && S.minute <= plan.sea.land;
    let rawX = d.x, rawZ = d.y;
    if (aboard && plan.sea.crew && plan.sea.crew.length > 1) {
      const slot = plan.sea.crew.indexOf(a.id);
      rawX += (slot === 0 ? -2.2 : 2.2);
    }
    const act = typeof stepVillagerActor3D === 'function'
      ? stepVillagerActor3D(W0, a, rawX, rawZ, plan, life, aboard, dt, now)
      : { x: rawX, z: rawZ, yaw: 0, phase: 0, walkMix: 0, hidden: !aboard && life.pose === 'inside' };
    stepped.push({ a, g, plan, life, aboard, act });
  }
  if (typeof separateVillagerActors3D === 'function') separateVillagerActors3D(stepped, dt);

  // Pass 2: Emit instanced villager meshes, tools (axe/hoe), wood chips & carried loads
  V3.dummy.rotation.order = 'YXZ'; // a lean and a swing go where the person looks, not always to one side of the world
  for (let i = 0; i < stepped.length && vi < maxB; i++) {
    const { a, g, plan, life, aboard, act } = stepped[i];
    const s = (a.role === 'leader' ? 1.14 : 1) * figureScale;
    // a set scene of war (49-stage-war): a thrust of the spear, raised arms, one who has fallen
    const war = !!(a.war || life.arm), fight = life.pose === 'fight', cheer = life.pose === 'cheer';
    const hit = !fight ? 0 : reduce ? 0.35 : Math.max(0, Math.sin(now * 0.0056 + a.id * 2.4)) ** 3;
    const px3 = act.x + Math.sin(act.yaw) * hit * 1.5 * s, pz3 = act.z + Math.cos(act.yaw) * hit * 1.5 * s;
    const y = aboard ? WATER_Y + 0.65 : gh(px3, pz3);

    if (act.hidden) {
      if (a.id === sel) {
        selFound = true;
        V3.selRing.visible = true;
        V3.selRing.position.set(px3, y + 0.45, pz3);
        const pulse = reduce ? 1 : 1 + Math.sin(now / 260) * 0.08;
        V3.selRing.scale.set(pulse * ringSize, 1, pulse * ringSize);
      }
      continue;
    }
    if (useFrustum && a.id !== sel && !V3.frustum.containsPoint(V3.pt.set(px3, y + 3, pz3))) continue;

    const fade = life.alpha ?? 1, neat = sewn && PEOPLE3.n < PEOPLE3.rows; // the simple body stays under a sewn one, unseen, for the pointer to find
    V3.personFade = neat ? 0 : fade; if (!neat) rough++;
    const eyeGap = neat ? Math.hypot(V3.cam.position.x - px3, V3.cam.position.y - y, V3.cam.position.z - pz3) : 0, near = eyeGap < 85 || a.id === sel && eyeGap < 140;
    if (neat && life.pose === 'fallen') {
      const q = 1.46, sx = Math.sin(act.yaw), sz = Math.cos(act.yaw); setInst3(V3.bodies, vi, act.x, y + 0.85 * s, act.z, s, s, s, act.yaw, q, 0); setInst3(V3.heads, vi, act.x + sx * 6.1 * s, y + 0.85 * s, act.z + sz * 6.1 * s, s, s, s, act.yaw, q, 0); V3.ids[vi++] = a.id;
      drawVillager3D(a, g, act, { x: act.x, y, z: act.z, s, war: !!(a.war || life.arm), fallen: true, near, season: seasonNow, still: true, now }, fade); continue;
    }
    if (life.pose === 'fallen') { // lies where he fell, face down
      const w = act.yaw, sx = Math.sin(w), sz = Math.cos(w), q = 1.46, g3 = g ? g.hue : 0, c3 = new THREE.Color([0xb27b4b, 0x7c6044, 0xc49c62, 0x5c744c, 0x9c5644, 0x6a7c8c, 0xd0be9c][Math.abs(a.id) % 7]).lerp(new THREE.Color().setHSL(((g3 % 360) + 360) % 360 / 360, 0.4, 0.34), 0.5), at = (up, side) => [act.x + sx * up * s + sz * side * s, y + 0.85 * s, act.z + sz * up * s - sx * side * s];
      setInst3(V3.bodies, vi, ...at(0, 0), s, s, s, w, q, 0); setInst3(V3.heads, vi, ...at(6.1, 0.3), s, s, s, w + 0.5, q, 0); V3.bodies.setColorAt(vi, c3); V3.heads.setColorAt(vi, new THREE.Color(0xe6b890)); V3.ids[vi] = a.id; vi++;
      if (V3.arms && V3.legs) { for (const [d, k] of [[-1, 2.6], [1, 0.4]]) { setInst3(V3.arms, ar, ...at(4.6, 1.24 * d), s, s, s, w, q - k, 0.5 * d); V3.arms.setColorAt(ar++, c3); setInst3(V3.legs, lg++, ...at(2.15, 0.6 * d), s, s, s, w, q, 0.16 * d); } }
      continue;
    }
    const seated = !aboard && life.pose === 'sit';
    const chopping = !seated && !aboard && !!act.chopping;
    const digging = !seated && !aboard && !chopping && !!act.digging;
    const chop = chopping && typeof chopStrikePose === 'function' ? chopStrikePose(act.chopPhase || 0.62) : null;
    const dig = digging && typeof workStrikePose === 'function' ? workStrikePose(act.workPhase || 0.45) : null;
    const wMix = reduce || seated || chopping || digging ? 0 : (act.walkMix || 0);
    const bob = wMix > 0.02 ? Math.abs(Math.sin(act.phase)) * 0.18 * s * wMix : 0;
    const sway = wMix > 0.02 ? Math.sin(act.phase) * 0.042 * wMix : 0;
    const bodyPitch = chop ? chop.bodyPitch : dig ? dig.bodyPitch : fight ? 0.08 + hit * 0.3 : 0;
    const yaw = act.yaw;
    // A short glance, an answer, then stillness. Keep the head and hat
    // together. The presentation clock never advances a paused visit.
    const domestic = !aboard && !chopping && !digging && !act.fishing && !act.crafting && wMix < 0.08 &&
      (stepped[i].look || seated || life.doing === 'yard' || life.doing === 'home');
    const gesture = householdGesture3D(act, a.id, domestic, !!stepped[i].look, life.doing, dt, playing, reduce);
    const headYaw = yaw + gesture.turn, nod = gesture.nod;

    if (seated) {
      // Ж3 seated pose (bench at gate, kin visit, tavern/inn, spinning bee, field lunch)
      setInst3(V3.bodies, vi, px3, y + (glbVil ? -0.15 : 1.85) * s, pz3, s * 1.06, s * 0.68, s * 1.12, yaw, 0.08, 0);
      setInst3(V3.heads, vi, px3, y + (glbVil ? 4.30 : 4.85) * s, pz3, s, s, s, headYaw, 0.04 + nod, 0);
    } else {
      setInst3(V3.bodies, vi, px3, y + (glbVil ? 0 : 2.9 * s) + bob, pz3, s, s, s, yaw, bodyPitch, sway);
      const headFwd = bodyPitch * 2.2 * s;
      setInst3(V3.heads, vi, px3 + Math.sin(yaw) * headFwd, y + (glbVil ? 6.15 : 6.9) * s + bob * 1.04 - Math.abs(bodyPitch) * 0.45 * s, pz3 + Math.cos(yaw) * headFwd, s, s, s, headYaw, bodyPitch * 0.7 + nod, sway * 0.5);
    }
    const gHue = g && g.monastery && typeof faithHueOf === 'function' ? faithHueOf(g, null, W0) : (g ? g.hue : 0);
    // Warm natural medieval clothing dyes (unbleached linen, russet, ochre, moss, madder, woad) — multiplied with baked belt/trousers/boots!
    const woolHex = [0xb27b4b, 0x7c6044, 0xc49c62, 0x5c744c, 0x9c5644, 0x6a7c8c, 0xd0be9c][a.id % 7];
    const col = a.thrall
      ? new THREE.Color(0x787c82)
      : a.captive
        ? new THREE.Color(0x746254)
        : g
          ? new THREE.Color(woolHex).lerp(new THREE.Color().setHSL(((gHue % 360) + 360) % 360 / 360, war ? 0.48 : 0.34, war ? 0.38 : 0.46), war ? 0.58 : 0.26)
          : new THREE.Color(woolHex);
    V3.bodies.setColorAt(vi, col);
    // Warm skin tone (contrasts naturally with baked chestnut hair cap in villager.glb!)
    V3.heads.setColorAt(vi, a.war && !life.arm ? new THREE.Color(0xb84638) : new THREE.Color(0xe6b890).lerp(col, 0.04)); // from afar a war band is seen by its red heads; close by they are people
    if (a.id === sel) {
      selFound = true;
      V3.selRing.visible = true;
      V3.selRing.position.set(px3, y + 0.45, pz3);
      const pulse = reduce ? 1 : 1 + Math.sin(now / 260) * 0.08;
      V3.selRing.scale.set(pulse * ringSize, 1, pulse * ringSize);
    }
    V3.ids[vi] = a.id;
    vi++;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    // Stage C2: Distinct role silhouettes (warriors/guards with round shield & spear, leader/priest/merchant cloaks, helmets & winter fur caps!)
    const isWar = war || a.job === 'guard';
    const isLeader = a.role === 'leader';
    const isPriest = a.job === 'pray';
    const isMerchant = !!(a.car || a.job === 'trade');
    if (!neat && lod >= 1 && !seated && !aboard && !(life.load && !war)) {
      if (isWar && V3.wGear && wg < 400) {
        setInst3(V3.wGear, wg++, px3, y + bob + (cheer ? 1.1 * s : 0), pz3, s, s, s, yaw, fight ? 0.12 + hit * 0.42 : 0, sway);
      }
      if ((isLeader || isPriest || isMerchant) && V3.cloaks && cl < 260) {
        setInst3(V3.cloaks, cl, px3, y + bob, pz3, s, s, s, yaw, 0, sway * 0.8);
        const clCol = isLeader ? colLeaderCloak : isPriest ? colPriestCloak : colMerchantCloak;
        V3.cloaks.setColorAt(cl++, clCol);
      }
    }
    if (!neat && lod >= 1 && V3.hats && ht < 900 && (isWar || isLeader || isPriest || winterNow)) {
      const headY = seated ? y + (glbVil ? 4.30 : 4.85) * s : y + (glbVil ? 6.15 : 6.9) * s + bob * 1.04 - Math.abs(bodyPitch) * 0.45 * s;
      const headFwd = seated ? 0 : bodyPitch * 2.2 * s;
      setInst3(V3.hats, ht, px3 + fx * headFwd, headY, pz3 + fz * headFwd, s, s, s, headYaw, (seated ? 0.04 : bodyPitch * 0.7) + nod, seated ? 0 : sway * 0.5);
      const hCol = isWar ? colSteelHelm : isLeader ? colLeaderHat : isPriest ? colPriestCloak : colWinterHats[a.id % colWinterHats.length];
      V3.hats.setColorAt(ht++, hCol);
    }
    if (chopping && chop && V3.axe && ax < 64) {
      const axX = px3 + rx * 1.45 * s + fx * (0.95 + bodyPitch * 1.55) * s;
      const axZ = pz3 + rz * 1.45 * s + fz * (0.95 + bodyPitch * 1.55) * s;
      const axY = y + (3.45 + (chop.lift || 0) * 1.55 - Math.max(0, bodyPitch) * 0.75) * s;
      if (!neat) setInst3(V3.axe, ax++, axX, axY, axZ, s * 1.15, s * 1.15, s * 1.15, yaw, chop.axePitch, -0.22);
      if (lod >= 1 && chop.chipBurst > 0.02 && V3.chips) {
        const ct = act.chopTarget;
        const hitX = ct ? (ct.x - fx * (ct.r || 1.2)) : (px3 + fx * 3.2 * s);
        const hitZ = ct ? (ct.z - fz * (ct.r || 1.2)) : (pz3 + fz * 3.2 * s);
        const hitY = (ct ? gh(ct.x, ct.z) : y) + 2.2 * s;
        const tB = 1 - chop.chipBurst;
        V3.personFade = fade;
        for (let ci2 = 0; ci2 < 6 && chp < 160; ci2++) {
          const side = ci2 % 2 === 0 ? 1 : -1;
          const ang = yaw + Math.PI + side * (0.55 + Math.floor(ci2 / 2) * 0.38);
          const dist = (0.7 + tB * 3.6) * s;
          const arcY = hitY + (tB * 3.2 - tB * tB * 3.8) * s + (ci2 % 3) * 0.4 * s;
          const scC = (0.85 + chop.chipBurst * 0.65) * s;
          setInst3(V3.chips, chp++, hitX + Math.sin(ang) * dist, Math.max(y + 0.2, arcY), hitZ + Math.cos(ang) * dist, scC, scC, scC, ang + tB * 5, tB * 6 + ci2, ci2);
        }
      }
    }
    if (!neat && digging && dig) {
      const hoX = px3 + rx * 1.25 * s + fx * (1.0 + bodyPitch * 1.4) * s;
      const hoZ = pz3 + rz * 1.25 * s + fz * (1.0 + bodyPitch * 1.4) * s;
      const hoY = y + (3.0 + (dig.lift || 0) * 1.25 - Math.max(0, bodyPitch) * 0.65) * s;
      if (act.carpentry && V3.axe && ax < 64) {
        setInst3(V3.axe, ax++, hoX, hoY + 0.3 * s, hoZ, s * 1.08, s * 1.08, s * 1.08, yaw, dig.toolPitch, -0.20);
      } else if (V3.hoe && ho < 96) {
        setInst3(V3.hoe, ho++, hoX, hoY, hoZ, s * 1.08, s * 1.08, s * 1.08, yaw, dig.toolPitch, -0.14);
      }
    }
    if (a.car && c < 80) {
      if (V3.cartGLB) {
        const cx3 = px3 - fx * 4.4, cz3 = pz3 - fz * 4.4;
        setInst3(V3.carts, c++, cx3, gh(cx3, cz3), cz3, 0.88, 0.88, 0.88, yaw, 0, 0);
      } else {
        setInst(V3.carts, c++, px3 + 6, y + 3, pz3, 1, yaw);
      }
    }
    const carryBucket = lod >= 1 && ((a.job === 'water' && a.wc) || life.doing === 'water');
    if (!neat && carryBucket && bk < 200) {
      setInst(V3.bucket, bk++, px3 + rx * 1.35 * s, y + 2.1 * s + bob, pz3 + rz * 1.35 * s, s * 1.05);
    }
    let cargo = null;
    if (lod >= 1 && !seated && !chopping && !digging && !act.fishing) {
      const delivering = typeof isDeliveringWood === 'function' && isDeliveringWood(plan, S.minute);
      const carryingFish = typeof isCarryingFish === 'function' && isCarryingFish(plan, S.minute);
      cargo = life.load !== undefined ? life.load : delivering ? 'wood' : carryingFish ? 'food' : (a.load > 0.3 ? a.lk : a.job === 'build' && a.siteTrip?.id === g?.site?.id ? a.siteTrip?.kind : null);
      if (neat); // he holds it himself
      else if (cargo === 'wood' && cw < 600) {
        if (V3.propsGLB) setInst3(V3.cargoW, cw++, px3 + rx * 1.05 * s, y + 4.45 * s + bob, pz3 + rz * 1.05 * s, 0.92 * s, 0.92 * s, 0.92 * s, yaw + 1.48, 0, 0.14);
        else setInst3(V3.cargoW, cw++, px3 + rx * 0.95 * s, y + 4.3 * s + bob, pz3 + rz * 0.95 * s, 0.55 * s, 0.48 * s, 0.48 * s, yaw + 1.45, 0, 0.16);
      } else if (cargo === 'stone' && cs < 600) {
        setInst3(V3.cargoS, cs++, px3 + fx * 1.25 * s, y + 3.45 * s + bob, pz3 + fz * 1.25 * s, 1.08 * s, 0.86 * s, 0.98 * s, yaw);
      } else if (cargo && cf < 600) {
        // Sculpted tied burlap grain sack carried on the shoulder (like concept-3d-village.jpg!)
        if (V3.propsGLB) setInst3(V3.cargoF, cf++, px3 - fx * 1.15 * s, y + 4.15 * s + bob, pz3 - fz * 1.15 * s, 1.05 * s, 1.08 * s, 1.02 * s, yaw, 0.18, 0);
        else setInst3(V3.cargoF, cf++, px3 - fx * 1.15 * s, y + 4.1 * s + bob, pz3 - fz * 1.15 * s, 1.05 * s, 1.38 * s, 0.88 * s, yaw, 0.18, 0);
      }
    }
    if (neat) {
      drawVillager3D(a, g, act, { x: px3, y, z: pz3, s, war, fight, cheer, hit, seated, aboard, chopping, digging, cargo, bucket: carryBucket, gesture: domestic || gesture.turn || gesture.nod ? gesture : null, walk: wMix, near, season: seasonNow, still: reduce, now }, fade); continue;
    }
    // Р3: Articulated left & right arms (shoulder-pivoted) and legs (hip-pivoted) for natural stride, tool grip & carry!
    if (lod >= 1 && !aboard && V3.arms && V3.legs && ar + 2 <= 3200 && lg + 2 <= 3200) {
      const stride = wMix > 0.02 ? Math.sin(act.phase) * wMix : 0;
      const shFwd = bodyPitch * 1.35 * s;
      const shY = y + (seated ? 3.05 : 4.65) * s + bob - Math.abs(bodyPitch) * 0.3 * s;
      const shSide = 1.24 * s;
      let lArmP = -0.10 + stride * 0.64, rArmP = -0.10 - stride * 0.64;
      let lArmR = -0.08, rArmR = 0.08;
      if (chopping && chop) {
        const swingP = chop.axePitch - 1.55;
        rArmP = swingP;
        lArmP = swingP + 0.10;
        rArmR = -0.18;
        lArmR = 0.32;
      } else if (digging && dig) {
        const digP = dig.toolPitch - 1.42;
        rArmP = digP;
        lArmP = digP + 0.08;
        rArmR = -0.16;
        lArmR = 0.28;
      } else if (act.fishing) {
        const rodBob = reduce ? 0 : Math.sin(now * 0.0024 + a.id * 1.3) * 0.09;
        lArmP = -1.04 + rodBob; rArmP = -1.16 + rodBob;
        lArmR = 0.24; rArmR = -0.22;
      } else if (act.crafting) {
        const whittle = reduce ? 0 : Math.sin(now * 0.009 + a.id) * 0.22;
        lArmP = -0.95; rArmP = -1.05 + whittle;
        lArmR = 0.28; rArmR = -0.26;
      } else if (cargo === 'wood' || cargo === 'food') {
        rArmP = -2.05; rArmR = 0.14;
        lArmP = -0.18 + stride * 0.42;
      } else if (cargo === 'stone') {
        lArmP = -1.05; rArmP = -1.05;
        lArmR = 0.24; rArmR = -0.24;
      } else if (carryBucket) {
        rArmP = -0.22; rArmR = 0.24;
      } else if (cheer) {
        const up = reduce ? 0 : Math.sin(now * 0.008 + a.id) * 0.16; lArmP = -2.7 + up; rArmP = -2.8 - up;
      } else if (fight) {
        lArmP = -1.05; rArmP = -0.8 - hit * 0.7; lArmR = 0.2;
      } else if (domestic) {
        const rest = seated ? -0.62 : -0.10;
        lArmP = rest - gesture.left;
        rArmP = rest - gesture.right;
        lArmR += gesture.left * 0.36;
        rArmR -= gesture.right * 0.31;
      } else if (seated) {
        lArmP = -0.62; rArmP = -0.62;
      }
      setInst3(V3.arms, ar, px3 - rx * shSide + fx * shFwd, shY, pz3 - rz * shSide + fz * shFwd, s, s, s, yaw, lArmP, lArmR);
      V3.arms.setColorAt(ar++, col);
      setInst3(V3.arms, ar, px3 + rx * shSide + fx * shFwd, shY, pz3 + rz * shSide + fz * shFwd, s, s, s, yaw, rArmP, rArmR);
      V3.arms.setColorAt(ar++, col);

      const hipY = y + (seated ? 1.55 : 2.15) * s + bob * 0.35;
      const hipSide = 0.56 * s;
      let lLegP = -stride * 0.72, rLegP = stride * 0.72;
      if (seated) { lLegP = -1.25; rLegP = -1.25; }
      else if (chopping || digging) { lLegP = 0.22; rLegP = -0.24; }
      setInst3(V3.legs, lg++, px3 - rx * hipSide, hipY, pz3 - rz * hipSide, s, s, s, yaw, lLegP, 0);
      setInst3(V3.legs, lg++, px3 + rx * hipSide, hipY, pz3 + rz * hipSide, s, s, s, yaw, rLegP, 0);
    }
  }
  // Ж3: village children from daily plans (SIM.kidPlanKeys(end)), excluding 'carried' & 'inside' (+0 draw calls)
  if (effectiveMode !== 'centuries' && typeof collectDailyKids === 'function') {
    const kids = collectDailyKids(W0, now);
    for (let i = 0; i < kids.length && vi < maxB; i++) {
      const kd = kids[i], age = kd.kid.age || 0;
      const fade = kd.alpha ?? 1, neat = sewn && PEOPLE3.n < PEOPLE3.rows; V3.personFade = neat ? 0 : fade; if (!neat) rough++;
      const s = (age < 6 ? 0.52 : age < 12 ? 0.64 : 0.78) * figureScale;
      const kAct = typeof stepKidActor3D === 'function'
        ? stepKidActor3D(W0, kd, i, dt, now)
        : { x: kd.x, z: kd.y, yaw: 0, phase: 0, walkMix: 0 };
      const kx = kAct.x, kz = kAct.z, yaw = kAct.yaw;
      const wMix = reduce || kd.pose === 'sit' ? 0 : (kAct.walkMix || 0);
      const hop = wMix > 0.02 ? Math.abs(Math.sin(kAct.phase)) * (kd.pose === 'play' ? 0.72 : 0.58) * s * wMix : 0;
      const tilt = wMix > 0.02 ? Math.sin(kAct.phase) * (kd.pose === 'play' ? 0.10 : 0.08) * wMix : 0;
      const ky = gh(kx, kz);
      if (useFrustum && !V3.frustum.containsPoint(V3.pt.set(kx, ky + 2.5, kz))) continue;
      if (neat) drawKid3D(kd, i, kAct, { x: kx, y: ky + hop * 0.5, z: kz, s: s * 1.04, walk: wMix, near: Math.hypot(V3.cam.position.x - kx, V3.cam.position.y - ky, V3.cam.position.z - kz) < 80, season: seasonNow, still: reduce, now }, fade);
      if (kd.pose === 'sit') {
        setInst3(V3.bodies, vi, kx, ky + (glbVil ? -0.15 : 1.85) * s, kz, s * 1.06, s * 0.68, s * 1.1, yaw, 0.07, 0);
        setInst3(V3.heads, vi, kx, ky + (glbVil ? 4.30 : 4.85) * s, kz, s, s, s, yaw, 0.04, 0);
      } else {
        setInst3(V3.bodies, vi, kx, ky + (glbVil ? 0 : 2.9 * s) + hop, kz, s, s, s, yaw, 0, tilt);
        setInst3(V3.heads, vi, kx, ky + (glbVil ? 6.15 : 6.9) * s + hop * 1.04, kz, s, s, s, yaw, 0, tilt * 0.5);
      }
      const g = kd.g;
      const woolHex = [0xc2925a, 0xa26c48, 0x6e8858, 0xb89a5c, 0x9a6452, 0xd4c2a0][i % 6];
      const col = g
        ? new THREE.Color(woolHex).lerp(new THREE.Color().setHSL(((g.hue % 360) + 360) % 360 / 360, 0.34, 0.50), 0.24)
        : new THREE.Color(woolHex);
      V3.bodies.setColorAt(vi, col);
      V3.heads.setColorAt(vi, new THREE.Color(0xebbf98).lerp(col, 0.04));
      V3.ids[vi] = null;
      vi++;
    }
  }
  V3.dummy.rotation.order = 'XYZ';
  V3.personFade = 1;
  for (const attr of V3.fadePools) attr.needsUpdate = true;
  if (!selFound) {
    const shObj = typeof selectedHouseObj === 'function' ? selectedHouseObj() : null;
    if (shObj) {
      const fp = typeof houseFootprint === 'function' ? houseFootprint(shObj.h) : { width: 10, depth: 10 };
      const rad = Math.max(fp.width, fp.depth) * 0.24;
      const pulse = reduce ? 1 : 1 + Math.sin(now / 320) * 0.04;
      V3.selRing.visible = true;
      V3.selRing.position.set(shObj.h.x, gh(shObj.h.x, shObj.h.y) + 0.55, shObj.h.y);
      V3.selRing.scale.set(rad * pulse, 1, rad * pulse);
    } else {
      V3.selRing.visible = false;
    }
  }
  // Glowing 3D relationship arcs above the selected villager (concept-3d-village.jpg; 0 draw calls when unselected!)
  if (V3.bondArcs) {
    const selA = sel != null ? W0._a.get(sel) : null;
    const selAct = selA && V3.actors ? V3.actors.get(selA.id) : null;
    const selD = selAct ? { x: selAct.x, y: selAct.z } : (selA ? D.get(selA.id) : null);
    if (!selA || !selD || effectiveMode === 'centuries' || camDist < 85) { // in the yard the bonds are seen in the people, not in ribbons over their heads
      V3.bondArcs.visible = false;
      V3.bondArcKey = '';
    } else {
      const aKey = `${selA.id}|${Math.round(selD.x)}|${Math.round(selD.y)}|${Math.floor(W0.tick / 20)}`;
      if (aKey !== V3.bondArcKey) {
        V3.bondArcKey = aKey;
        while (V3.bondArcs.children.length) {
          const ch = V3.bondArcs.children.pop();
          if (ch.geometry) ch.geometry.dispose();
          if (ch.material) ch.material.dispose();
        }
        const links = [];
        const addLink = (otherId, colHex, dashed) => {
          if (!otherId || otherId === selA.id || links.some(l => l.id === otherId)) return;
          const oAct = V3.actors && V3.actors.get(otherId);
          const od = oAct ? { x: oAct.x, y: oAct.z } : D.get(otherId);
          if (!od) return;
          const dd = Math.hypot(od.x - selD.x, od.y - selD.y);
          if (dd < 3 || dd > 180) return;
          links.push({ id: otherId, x: od.x, z: od.y, dd, colHex, dashed });
        };
        if (selA.sp) addLink(selA.sp, 0x52e5d2, false);
        for (const [oidStr, b] of Object.entries(selA.bonds || {})) {
          const bk = Array.isArray(b) ? b[0] : b?.kind;
          const host = bk === 'enemy' || bk === 'rival' || bk === 'feud' || bk === 'blood';
          addLink(+oidStr, host ? 0xe8644c : 0x4cdcc8, host);
          if (links.length >= 4) break;
        }
        const y0 = gh(selD.x, selD.y) + 3.2;
        for (const lk of links) {
          const y1 = gh(lk.x, lk.z) + 3.2;
          const mx = (selD.x + lk.x) * 0.5, mz = (selD.y + lk.z) * 0.5;
          const archH = Math.max(y0, y1) + Math.min(28, 7 + lk.dd * 0.28);
          const curve = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(selD.x, y0, selD.y),
            new THREE.Vector3(mx, archH, mz),
            new THREE.Vector3(lk.x, y1, lk.z)
          );
          if (lk.dashed) {
            const pts = curve.getPoints(28);
            const gL = new THREE.BufferGeometry().setFromPoints(pts);
            const line = new THREE.Line(gL, new THREE.LineDashedMaterial({ color: lk.colHex, dashSize: 2.2, gapSize: 1.4, transparent: true, opacity: 0.85 }));
            line.computeLineDistances();
            V3.bondArcs.add(line);
          } else {
            const tubeG = new THREE.TubeGeometry(curve, 24, 0.32, 6, false);
            const tubeM = new THREE.MeshBasicMaterial({ color: lk.colHex, transparent: true, opacity: 0.62, depthWrite: false });
            V3.bondArcs.add(new THREE.Mesh(tubeG, tubeM));
          }
        }
      }
      V3.bondArcs.visible = V3.bondArcs.children.length > 0;
    }
  }

  // Soft billboarded chimney & dark raid smoke wisps + additive sparks/flames (S.wars, S.rites, S.ruins, smithies)
  const activeRitesNow = effectiveMode === 'centuries' ? [] : (W0.rites || []).filter(r => W0.tick < r.until);
  const fireSites = [];
  if (effectiveMode !== 'centuries') {
    for (const r of W0.ruins || []) {
      if (r.cause === 'burnt' && W0.tick - r.t < 45) fireSites.push({ x: r.x, z: r.y, k: 1.25 });
    }
    for (const g of W0.groups || []) {
      if (!g.home) continue;
      if (g.burnedAt && W0.tick - g.burnedAt < 24) fireSites.push({ x: g.home.x, z: g.home.y, k: 1.15 });
      for (const bd of g.builds || []) {
        if (bd.state === 'burned' && (!bd.t || W0.tick - bd.t < 60)) fireSites.push({ x: bd.x, z: bd.y, k: 1.1 });
      }
    }
    for (const w of W0.wars || []) {
      if (w.phase === 'fight' || w.phase === 'raid') {
        const B = W0._g.get(w.def);
        if (B?.home) fireSites.push({ x: B.home.x, z: B.home.y, k: 1.3 });
      }
    }
  }
  if (V3.smokeSys) {
    const ss = V3.smokeSys, pos = ss.pos, sizes = ss.sizes, alphas = ss.alphas, darks = ss.darks;
    let sm = 0;
    const winter = SIM.seasonOf(W0.tick, W0.climate) === 0, tt = reduce ? 0.35 : now / 2400;
    const gust = 8 + V3.air.storm * 7;
    const wx = V3.air.x * gust, wz = V3.air.z * gust;
    const emitWisp = (cx, cy, cz, k, salt, rise, puffs = 5, darkK = 0, alphaK = 0.34) => {
      for (let i = 0; i < puffs && sm < ss.max; i++) {
        const p = (tt * (0.45 + 0.055 * Math.sin(salt * 7)) + i / puffs + salt) % 1;
        const curl = Math.sin(p * 8.1 + salt * 11 - tt * 1.75) * p * (2.7 - p);
        const drift = p*p * (1.8 - p * 0.7);
        pos[sm * 3] = cx + wx * drift - V3.air.z * curl;
        pos[sm * 3 + 1] = cy + p * (1.2 - 0.2 * p) * rise;
        pos[sm * 3 + 2] = cz + wz * drift + V3.air.x * curl;
        sizes[sm] = (3.6 + p * 13.4) * k;
        alphas[sm] = Math.min(1, p * 10) * (1 - p*p) * alphaK * (1 - p * 0.42);
        darks[sm] = darkK;
        sm++;
      }
    };
    for (const fs of fireSites.slice(0, 8)) {
      emitWisp(fs.x, gh(fs.x, fs.z) + 4.5, fs.z, 1.35 * fs.k, fs.x * 0.023, 36, lod === 0 ? 5 : 8, 0.92, 0.56);
    }
    for (const r of activeRitesNow.slice(0, 6)) {
      const isFun = r.kind === 'funeral';
      emitWisp(r.x, gh(r.x, r.y) + 2.4, r.y, isFun ? 0.75 : 1.05, r.x * 0.017, isFun ? 20 : 28, lod === 0 ? 3 : 6, isFun ? 0.35 : 0.12, isFun ? 0.28 : 0.38);
    }
    const mood = V3.atmoMood, cool = Math.max(mood.morning, mood.evening, mood.rain, mood.night);
    // The engine supplies village heat, not a per-house fuel ledger.
    // A particular household's cooking rhythm is a visual interpretation.
    for (const g of W0.groups) {
      if (!g.home || !g.heat) continue;
      for (const h of g.houses) {
        if (!V3.hearths.has(h.id)) continue;
        const flue = V3.kit.flues.get(h.id);
        if (!flue || !V3.frustum.containsPoint(V3.pt.set(flue.x, flue.y+4, flue.z))) continue;
        const salt = h.x * 0.037 + h.y * 0.017;
        const cooking = (0.5 + 0.5 * Math.sin(salt * 18 + tt * 0.92)) ** 2;
        const warmth = winter ? 0.38 : (mood.autumn ? 0.19 : 0.115) + cool * 0.10 + cooking * 0.25;
        const soot = g.hearthSmoke || 0;
        emitWisp(flue.x, flue.y, flue.z, h.kind === 'hall' ? 1.08 : 0.84, salt,
          winter ? 20 : 16, lod === 0 ? 4 : 12, soot * 0.50, (warmth + soot * 0.09) * g.heat);
      }
    }
    // Shelter fires already register once via B.smoke, with the same
    // placement and hours as the coals in their fire rings.
    for (const [x, y, z, k] of V3.brewSmokes || []) {
      emitWisp(x, y, z, k * 0.88, x * 0.019 + z * 0.007, 19, lod === 0 ? 3 : 5, 0, 0.34);
    }
    ss.geo.setDrawRange(0, sm);
    ss.pts.visible = sm > 0;
    if (sm > 0) {
      ss.geo.attributes.position.needsUpdate = true;
      ss.geo.attributes.aSize.needsUpdate = true;
      ss.geo.attributes.aAlpha.needsUpdate = true;
      ss.geo.attributes.aDark.needsUpdate = true;
    }
  }
  if (V3.emberSys) {
    const es = V3.emberSys, pos = es.pos, sizes = es.sizes, alphas = es.alphas, heat = es.heat;
    let em = 0;
    const tEm = reduce ? 0.32 : now / 1150;
    const wx = V3.air.x * 4.5, wz = V3.air.z * 4.5;
    const near = Math.max(0.16, Math.min(1, camDist / 190)); // sized for a village seen from afar; from a few steps away a spark is a spark, not a lamp
    const emitSparks = (cx, cy, cz, spread, rise, sz, count, salt) => {
      for (let i = 0; i < count && em < es.max; i++) {
        const p = (tEm * (0.85 + (i % 3) * 0.18) + i / count + salt) % 1;
        const ang = i * 2.399 + salt * 7 + p * 3.8;
        const rad = spread * (0.25 + p * 0.9);
        pos[em * 3] = cx + Math.cos(ang) * rad + wx * p * Math.min(0.55, rise * 0.05);
        pos[em * 3 + 1] = cy + p * rise;
        pos[em * 3 + 2] = cz + Math.sin(ang) * rad + wz * p * Math.min(0.55, rise * 0.05);
        sizes[em] = sz * (1.15 - p * 0.72) * near;
        alphas[em] = Math.sin(p * Math.PI) * 0.92;
        heat[em] = Math.max(0, 1 - p * 1.15);
        em++;
      }
    };
    for (const fs of fireSites.slice(0, 6)) {
      emitSparks(fs.x, gh(fs.x, fs.z) + 2.2, fs.z, 4.2, 22, 5.2 * fs.k, lod === 0 ? 8 : 16, fs.x * 0.031);
    }
    for (const r of activeRitesNow.slice(0, 6)) {
      const isFun = r.kind === 'funeral';
      emitSparks(r.x, gh(r.x, r.y) + 1.6, r.y, isFun ? 1.4 : 2.8, isFun ? 9 : 16, isFun ? 3.2 : 4.6, isFun ? 4 : 12, r.x * 0.043);
    }
    if (lod >= 1) {
      for (const [bx, by, bz, k] of (V3.bonfires || []).slice(0, 8)) {
        emitSparks(bx, by - 0.58, bz, 0.44, 2.65 * k, 3.3 * k, 10, bx * 0.027);
        emitSparks(bx, by, bz, 0.82, 8, 0.83 * k, 5, bz * 0.051);
      }
      for (const [fx, fy, fz] of (V3.forges || []).slice(0, 10)) {
        emitSparks(fx, fy, fz, 1.5, 10, 2.9, 5, fx * 0.053);
      }
    }
    es.geo.setDrawRange(0, em);
    es.pts.visible = em > 0;
    if (em > 0) {
      es.geo.attributes.position.needsUpdate = true;
      es.geo.attributes.aSize.needsUpdate = true;
      es.geo.attributes.aAlpha.needsUpdate = true;
      es.geo.attributes.aHeat.needsUpdate = true;
    }
  }
  if (V3.riteRings) {
    let rr = 0;
    const goldCol = new THREE.Color(0xf4c864), funCol = new THREE.Color(0x9fb2c8);
    const rPulse = reduce ? 1 : (0.97 + Math.sin(now * 0.0038) * 0.03);
    for (const r of activeRitesNow) {
      if (rr >= 16) break;
      const rad = (r.kind === 'feast' ? 20 : 12) * rPulse;
      setInst3(V3.riteRings, rr, r.x, gh(r.x, r.y) + 0.55, r.y, rad, 1, rad, 0);
      V3.riteRings.setColorAt(rr++, r.kind === 'funeral' ? funCol : goldCol);
    }
    V3.riteRings.count = rr; V3.riteRings.visible = rr > 0;
    if (rr > 0) { V3.riteRings.instanceMatrix.needsUpdate = true; V3.riteRings.instanceColor.needsUpdate = true; }
  }

  if (typeof renderSeaVessels3D === 'function') renderSeaVessels3D(W0, now);
  if (typeof updatePlaceStakes3D === 'function') updatePlaceStakes3D(W0, now);
  if (typeof updateHerds3D === 'function') updateHerds3D(W0, now, SIM.seasonOf(W0.tick, W0.climate), dt);
  const dr = typeof updateDeerActors3D === 'function' ? updateDeerActors3D(W0, now, dt, lod) : 0;
  if (typeof pruneActors3D === 'function') pruneActors3D(now);
  // Soaring coastal gulls & woodland birds (bird.glb — gentle thermal arcs over bays, hills & fields!)
  if (V3.birds) {
    let biB = 0;
    const tSec = reduce ? 16.0 : now * 0.001;
    const isNight = dayWatch && dailyNight > 0.45;
    const birdWhite = new THREE.Color(0xf6f8fa), birdDark = new THREE.Color(0x6e7680);
    const nBirds = isNight ? 0 : (lod === 0 ? 14 : 24);
    for (let i = 0; i < nBirds && biB < 32; i++) {
      const grp = i % 4;
      const cx = (grp === 0 ? 280 : grp === 1 ? 720 : grp === 2 ? 420 : 620) + Math.sin(i * 1.7) * 90;
      const cz = (grp === 0 ? 220 : grp === 1 ? 310 : grp === 2 ? 700 : 540) + Math.cos(i * 2.1) * 90;
      const rad = 65 + (i % 5) * 28;
      const spd = (0.14 + (i % 4) * 0.03) * (i % 2 ? 1 : -1);
      const a = tSec * spd + i * 1.37;
      const bx = cx + Math.cos(a) * rad, bz = cz + Math.sin(a) * rad * 0.78;
      const vx = -Math.sin(a) * rad * spd, vz = Math.cos(a) * rad * 0.78 * spd;
      const by = Math.max(58, gh(bx, bz) + 52) + Math.sin(tSec * 0.55 + i) * 7.5;
      const yaw = Math.atan2(vx, vz);
      const bank = (spd > 0 ? -0.22 : 0.22) + Math.sin(tSec * 2.6 + i) * 0.07;
      const sc = 0.42 + (i % 3) * 0.08;
      setInst3(V3.birds, biB, bx, by, bz, sc, sc, sc, yaw, Math.cos(tSec * 0.55 + i) * 0.08, bank);
      V3.birds.setColorAt(biB++, i % 3 === 0 ? birdDark : birdWhite);
    }
    V3.birds.count = biB; V3.birds.visible = biB > 0;
    if (biB > 0) { V3.birds.instanceMatrix.needsUpdate = true; V3.birds.instanceColor.needsUpdate = true; }
  }
  { V3.springM.material.color.setHex(W0.frozen ? 0xb4c8d4 : 0x529dc8); let si2 = 0; for (const sp of W0.springs || []) if (!sp.dry && si2 < 20) setInst(V3.springM, si2++, sp.x, gh(sp.x, sp.y) + 0.6, sp.y, sp.big ? 1.25 : 1); if (lod >= 1 && typeof appendRiverRipples3D === 'function') si2 = appendRiverRipples3D(W0, now, si2); V3.springM.count = si2; V3.springM.visible = si2 > 0; if (si2 > 0) V3.springM.instanceMatrix.needsUpdate = true; }
  let bodyCount = vi; const simple = vi;
  if (effectiveMode !== 'centuries' && typeof appendCastleCorvee3D === 'function') {
    [bodyCount, cs] = appendCastleCorvee3D(W0, now, bodyCount, cs);
  }
  if (effectiveMode !== 'centuries' && typeof appendRiverFishing3D === 'function') {
    [bodyCount, cw] = appendRiverFishing3D(W0, now, bodyCount, cw);
  }
  if (effectiveMode !== 'centuries' && typeof DAY_SCENE !== 'undefined' && DAY_SCENE.appendHeroLogStack3D) {
    cw = DAY_SCENE.appendHeroLogStack3D(W0, cw);
  }
  for (const [m, k] of [[V3.bucket, bk], [V3.cargoW, cw], [V3.cargoS, cs], [V3.cargoF, cf], [V3.wGear, wg], [V3.cloaks, cl], [V3.hats, ht], [V3.deer, dr], [V3.deerH, dr], [V3.axe, ax], [V3.hoe, ho], [V3.chips, chp], [V3.arms, ar], [V3.legs, lg]]) {
    if (!m) continue;
    const cnt = Math.min(k, m.instanceMatrix.count); m.count = cnt; m.visible = cnt > 0;
    if (cnt > 0) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  const orbiting = typeof stepVillageOrbit3D === 'function' && stepVillageOrbit3D(now);
  const tracked = !orbiting ? ((typeof heroWalkPlace3D === 'function' && heroWalkPlace3D()) || followedPlace()) : null;
  if (tracked && !directedCamera()) {
    if (V3.fly && V3.fly.distance !== undefined) { V3.fly.x = tracked.x; V3.fly.z = tracked.y; }
    else V3.fly = { x: tracked.x, z: tracked.y };
  }
  if (!orbiting && V3.fly) {
    const { x, z, distance, overview, reframe } = V3.fly, tg = V3.ctl.target, pos = V3.cam.position;
    const targetY = overview ? 0 : Math.max(0, gh(x, z));
    const dx = x - tg.x, dz = z - tg.z, dy = targetY - tg.y, f0 = reduce ? 1 : 0.10;
    const current = pos.distanceTo(tg), range = distance ?? current;
    tg.x += dx * f0; tg.y += dy * f0; tg.z += dz * f0;
    let error;
    if (overview || reframe) {
      const gx = x + range * 0.07, gz = z + range * 0.68;
      const baseY = overview ? range * 0.73 : targetY + range * 0.73;
      const floorY = !overview && V3.heights ? Math.max(WATER_Y + 8, gh(gx, gz) + 14) : 0;
      const gy = Math.max(baseY, floorY);
      pos.x += (gx - pos.x) * f0;
      pos.y += (gy - pos.y) * f0;
      pos.z += (gz - pos.z) * f0;
      error = Math.hypot(gx - pos.x, gy - pos.y, gz - pos.z);
    } else {
      pos.x += dx * f0; pos.y += dy * f0; pos.z += dz * f0;
      pos.sub(tg).multiplyScalar((current + (range - current) * f0) / current).add(tg);
      error = Math.abs(range - current);
    }
    if (Math.hypot(dx, dy, dz) < 2 && error < 3) { V3.fly = null; syncCameraZoom(); }
  }
  const windYaw = -V3.air.angle;
  const cloth = V3.villageCloth;
  cloth.count = Math.min(V3.villagePoles.length, cloth.instanceMatrix.count);
  cloth.visible = cloth.count > 0;
  for (let i = 0; i < cloth.count; i++) {
    const {bx,by,bz,bannerCol} = V3.villagePoles[i];
    setInst3(cloth, i, bx, by+10.1, bz, 0.26, 0.29, 0.39, windYaw);
    cloth.setColorAt(i, bannerCol);
  }
  if (cloth.visible) {
    cloth.instanceMatrix.needsUpdate = true;
    cloth.instanceColor.needsUpdate = true;
  }
  for (const w of effectiveMode === 'centuries' ? [] : W0.wars || []) {
    if (f >= 24) break;
    const band = (w.fighters || []).map(id => {
      const act = V3.actors && V3.actors.get(id);
      return act ? { x: act.x, y: act.z } : D.get(id);
    }).filter(Boolean);
    const A = W0._g.get(w.att); if (!band.length || !A) continue;
    let fx = 0, fz = 0; for (const p of band) { fx += p.x; fz += p.y; } fx /= band.length; fz /= band.length;
    const y = gh(fx, fz);
    const swayP = reduce ? 0 : Math.sin(now * 0.004 + w.id) * 0.04;
    setInst3(V3.poles, f, fx, y + 13, fz, 1, 1, 1, 0, swayP, 0);
    setInst3(V3.flags, f, fx, y + 22.8, fz, 1, 1, 1, windYaw, 0, swayP);
    V3.flags.setColorAt(f, hsl3(A.hue, 4));
    f++;
  }
  for (const [m, k] of [[V3.bodies, bodyCount], [V3.heads, bodyCount], [V3.carts, c], [V3.flags, f], [V3.poles, f]]) {
    m.count = k; m.visible = k > 0 && !(rough + bodyCount - simple === 0 && (m === V3.bodies || m === V3.heads)); // the pointer finds them unseen as well
    if (k > 0) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  yardLife3D(now, V3.skyNight, reduce);
  peopleEnd3D();
  V3.ctl.update();
  // Terrain collision floor: camera can NEVER clip underneath a hillside/mountain and expose the seabed!
  if (V3.heights) {
    const camFloor = Math.max(WATER_Y + 8, gh(V3.cam.position.x, V3.cam.position.z) + Math.max(6, Math.min(14, V3.cam.position.distanceTo(V3.ctl.target) * 0.24))); // close to a yard the eye may come down
    if (V3.cam.position.y < camFloor) {
      V3.cam.position.y = camFloor;
      V3.cam.lookAt(V3.ctl.target);
    }
  }
  if (V3.hoverRing && V3.hoverRing.visible) {
    const pulse = reduce ? 1 : (1 + Math.sin(now * 0.0052) * 0.045);
    const sc = (V3.hoverRingBaseR || 4) * pulse;
    V3.hoverRing.scale.set(sc, 1, sc);
  }
  cullVillageInstances3D();
  if (typeof DAY_SCENE !== 'undefined') DAY_SCENE.render3D(W0, now);
  if (typeof renderPainterlyFrame3D === 'function') {
    renderPainterlyFrame3D(V3.skyNight, SIM.seasonOf(W0.tick, W0.climate) === 0, V3.atmoMood);
  } else {
    V3.ren.render(V3.scene, V3.cam);
  }
  if (!V3.lf || now - V3.lf > 60) { labels3D(W0); V3.lf = now; }
}
function labels3D(W0) {
  const el = $('v3lab'), w = plate.clientWidth, h = plate.clientHeight, v = new THREE.Vector3(), out = [], placed3D = [];
  const hit3D = (x1, y1, x2, y2, pad = 4) => placed3D.some(p => x1 - pad < p.x2 && x2 + pad > p.x1 && y1 - pad < p.y2 && y2 + pad > p.y1);
  // the marks a player presses («Сцена», «На уме») come first: names give way to them instead of lying under them
  for (const pin of plate.querySelectorAll('.scene-pin,.chance-pin')) if (pin.style.visibility !== 'hidden') {
    const px = parseFloat(pin.style.left), py = parseFloat(pin.style.top), pw = pin.offsetWidth / 2;
    if (pw) placed3D.push({ x1: px - pw, y1: py - pin.offsetHeight, x2: px + pw, y2: py });
  }
  const put = (x, y, z, html, cls, bw = 80, bh = 24, force = false) => {
    v.set(x, y, z).project(V3.cam);
    if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return;
    const sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h;
    if (!force && (sy < 62 || sy > h - 56)) return;
    const x1 = sx - bw * 0.5, y1 = sy - bh, x2 = sx + bw * 0.5, y2 = sy + 4;
    if (!force && hit3D(x1, y1, x2, y2, 3)) return;
    placed3D.push({ x1, y1, x2, y2 });
    out.push(`<span class="${cls}" style="left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px">${html}</span>`);
  };
  const sceneFocus = document.body.classList.contains('day-scene-focus');
  const heroNow = typeof heroA === 'function' ? heroA() : null;
  const focusGroup = sceneFocus && heroNow ? heroNow.group : null;
  const campOn = typeof heroOn === 'function' && heroOn();
  const camDistLbl = V3.cam && V3.ctl ? V3.cam.position.distanceTo(V3.ctl.target) : 400;
  if (!sceneFocus && typeof appendPersonLabels3D === 'function') appendPersonLabels3D(W0, w, h, placed3D, out, hit3D);
  if (!V3.sc || performance.now() - V3.scAt > 2000) { V3.sc = stateCenters(W0); V3.scAt = performance.now(); }
  const landing = !sceneFocus && firstLanding(W0);
  if (landing) put(landing.x1, Math.max(0, gh(landing.x1, landing.y1)) + 22, landing.y1, LANDING_LABEL, 'l3landing', 110, 26, true);
  for (const item of F) put(item.x, gh(item.x, item.y) + 32, item.y,
    `<i style="color:${typeColor(item.type, 1, item.hue)}">●</i>`, 'l3', 18, 18, true);
  if (!sceneFocus) for (const c of V3.sc) put(c.x, gh(c.x, c.y) + 30, c.y, esc(c.st.name), 'l3s', Math.max(80, c.st.name.length * 10), 26);
  const stHue3 = new Map((W0.states || []).map(st => [st.id, st.hue]));
  for (const g of W0.groups.filter(g => g.home && (g.members.length >= 4 || g.sick > 0 || elderMark(W0, g)) && (!sceneFocus || g.id === focusGroup)).sort((a, b) => (b.sick > 0) - (a.sick > 0) || b.members.length - a.members.length).slice(0, 9)) {
    // Р5: At intimate yard close-up in campaign mode, hide village plaques right behind the hero's yard (#campRibbon already shows the village!)
    if (campOn && (camDistLbl < 155 || (heroNow && g.id === heroNow.group && camDistLbl < 220))) continue;
    const r = RC.get(g.id);
    const ghue = g.state && stHue3.has(g.state) ? stHue3.get(g.state) : g.hue;
    const shCol = hueC(ghue, 1, C.dark ? 4 : -6);
    const pop = g.members.length;
    const mark = elderMark(W0, g), sub = mark ? `<small class="el is-${mark.tone}">${esc(mark.label)}</small>` : g.sick > 0 ? '<small class="sick">мор</small>' : r && pop >= 5 ? `<small>${esc(SHORT[r.type] || '')}</small>` : '';
    const html = `<span class="l3plaque" data-vcard="${g.id}" title="О деревне"><i class="l3sh" style="background:${shCol}"></i><b>${esc(g.name)}</b><em class="l3pop">${pop}</em></span>${sub}`;
    put(g.home.x, gh(g.home.x, g.home.y) + 27, g.home.y, html, 'l3', Math.max(88, g.name.length * 8 + 34), 32);
  }
  if (!sceneFocus && typeof wayLabels3D === 'function') out.push(...wayLabels3D(W0, w, h, placed3D));
  if (!sceneFocus && typeof appendOldTraceLabels3D === 'function') appendOldTraceLabels3D(W0, w, h, placed3D, out, hit3D);
  if (!sceneFocus && typeof appendHeroLandmarkLabels3D === 'function') appendHeroLandmarkLabels3D(W0, w, h, placed3D, out, hit3D);
  if (!sceneFocus && typeof appendRiverSpotLabels3D === 'function') appendRiverSpotLabels3D(W0, w, h, placed3D, out, hit3D);
  el.innerHTML = out.join('');
}
function updateHoverRing3D(e) {
  if (!V3.on || !V3.ready || !V3.hoverRing || !S) return;
  if (V3.dragging) { V3.hoverRing.visible = false; if (typeof hideHoverTip3D === 'function') hideHoverTip3D(); return; }
  const now = performance.now();
  if (now - (V3.hoverAt || 0) < 42) return;
  V3.hoverAt = now;
  const dom = V3.ren && V3.ren.domElement;
  if (!dom) return;
  const r = dom.getBoundingClientRect();
  if (!r.width || !r.height) return;
  V3.ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  V3.ray.setFromCamera(V3.ptr, V3.cam);
  const hitG = V3.ground && V3.ray.intersectObject(V3.ground)[0];
  const camDist = hitG ? V3.cam.position.distanceTo(hitG.point) : 500;
  let tx = null, tz = null, rad = 4, hex = 0xe6be68, tipHit = null;
  // 1. Villager directly under pointer
  const hitP = V3.ray.intersectObjects([V3.bodies, V3.heads])[0];
  let person = hitP && V3.ids && V3.ids[hitP.instanceId] != null ? S._a.get(V3.ids[hitP.instanceId]) : null;
  if (!person && hitG && camDist < 420 && typeof pickPersonNear === 'function') {
    person = pickPersonNear(hitG.point.x, hitG.point.z, Math.max(2.6, Math.min(8.5, camDist * 0.011)));
  }
  if (person) {
    const p3 = V3.actors && V3.actors.get(person.id);
    const dp = p3 ? { x: p3.x, y: p3.z } : (D.get(person.id) || person);
    tx = dp.x; tz = dp.y; rad = 2.6; hex = 0xecd078;
  } else if (hitG && camDist < 540) {
    const wx = hitG.point.x, wz = hitG.point.z;
    // 2. House / yard
    const hitH = typeof pickHouseAt === 'function' ? pickHouseAt(wx, wz) : null;
    if (hitH && hitH.h) {
      const fp = typeof houseFootprint === 'function' ? houseFootprint(hitH.h) : { width: 10, depth: 10 };
      tx = hitH.h.x; tz = hitH.h.y; rad = Math.max(fp.width, fp.depth) * 0.64; hex = 0xd9ad54;
      tipHit = { kind: 'house', gid: hitH.gid, hid: hitH.hid };
    } else if (typeof pickWorld === 'function') {
      // 3. Public building / ancient monument / ruin / active construction site / landing shore
      const hw = pickWorld(wx, wz, Math.max(2, Math.min(12, camDist * 0.01)));
      if (hw && hw.kind === 'build') {
        const g0 = S._g.get(hw.gid);
        const b0 = g0 && (g0.builds || []).find(b => b.id === hw.bid);
        if (b0) { tx = b0.x; tz = b0.y; rad = 7.4; hex = 0xd9ad54; tipHit = { kind: 'build', gid: hw.gid, bid: hw.bid }; }
      } else if (hw && hw.kind === 'place') {
        const p0 = (S.places || []).find(p => p.id === hw.id);
        if (p0) { tx = p0.x; tz = p0.y; rad = 8.6; hex = 0xd9ad54; tipHit = { kind: 'place', id: hw.id }; }
      } else if (hw && hw.kind === 'ruin' && S.ruins && S.ruins[hw.i]) {
        const r0 = S.ruins[hw.i];
        tx = r0.x; tz = r0.y; rad = 9.0; hex = 0xc99c58;
      }
      if (tx == null) {
        for (const g0 of S.groups || []) {
          if (g0 && g0.site && Math.hypot(g0.site.x - wx, g0.site.y - wz) < 11) {
            tx = g0.site.x; tz = g0.site.y; rad = 7.8; hex = 0xd9ad54; tipHit = { kind: 'site', gid: g0.id }; break;
          }
        }
      }
      if (tx == null && typeof firstLandingOrigin3D === 'function') {
        const l0 = firstLandingOrigin3D(S);
        if (l0 && Math.hypot(l0.x1 - wx, l0.y1 - wz) < 15) {
          tx = l0.x1; tz = l0.y1; rad = 10.5; hex = 0xc9a25e; tipHit = { kind: 'landing' };
        }
      }
      if (tx == null && typeof heroOn === 'function' && heroOn() && typeof pickRiverSpotAt === 'function') {
        const rs = pickRiverSpotAt(S, wx, wz, 22);
        if (rs) {
          tx = rs.x; tz = rs.y; rad = 7.2; hex = 0x3d8ca8; tipHit = { kind: 'fishSpot', spot: rs };
        }
      }
    }
    // 4. Forest tree in campaign mode (signals clickable «Лесосека»)
    if (tx == null && typeof heroOn === 'function' && heroOn() && camDist < 480) {
      const treeTargets = [V3.trees, V3.trunks, V3.g6?.birchTrunks, V3.g6?.birchCrowns].filter(Boolean);
      const hitT = treeTargets.length ? V3.ray.intersectObjects(treeTargets)[0] : null;
      if (hitT) { tx = hitT.point.x; tz = hitT.point.z; rad = 5.4; hex = 0x6ea052; }
    }
  }
  if (tx != null && tz != null) {
    V3.hoverRing.position.set(tx, Math.max(WATER_Y + 0.15, gh(tx, tz)) + 0.42, tz);
    V3.hoverRingBaseR = rad;
    V3.hoverRing.scale.set(rad, 1, rad);
    V3.hoverRingMat.color.setHex(hex);
    V3.hoverRing.visible = true;
    dom.style.cursor = 'pointer';
    if (tipHit && typeof buildHoverTipHtml3D === 'function' && typeof updateHoverTip3D === 'function') {
      updateHoverTip3D(buildHoverTipHtml3D(S, tipHit), e.clientX, e.clientY);
    } else if (typeof hideHoverTip3D === 'function') {
      hideHoverTip3D();
    }
  } else {
    V3.hoverRing.visible = false;
    dom.style.cursor = '';
    if (typeof hideHoverTip3D === 'function') hideHoverTip3D();
  }
}
$('v2d').addEventListener('click', () => set3D(false));
$('v3d').addEventListener('click', () => set3D(true));
