/* ---------- Package 0: Unified Building Model Registry, Shared Materials & Instanced Pools ---------- */
// Single registry for 2D and 3D buildings, outbuildings, and construction sites.
// New building kinds in Packages 1-7 are added with one registerBuildingKind(kind, def) entry.

const MODEL_REGISTRY = Object.create(null);

function registerBuildingKind(kind, def) {
  MODEL_REGISTRY[kind] = { kind, fp: { width: 10, depth: 10 }, ...def };
  return MODEL_REGISTRY[kind];
}

function normalizeBuildState(item) {
  if (!item) return 'standing';
  if (item.ruined || item.state === 'ruin' || item.state === 'ruined') {
    return item.rotted ? 'ruin' : 'burned';
  }
  if (item.rot || item.state === 'worn') return 'worn';
  return 'standing';
}

function houseFootprint(h) {
  if (h && h.footprint && h.footprint.width && h.footprint.depth) return h.footprint;
  const k = (h && h.kind && SIM.HOUSE_KIND && SIM.HOUSE_KIND[h.kind]) || (SIM.HOUSE_KIND && SIM.HOUSE_KIND.house);
  const fp = k ? k.fp : [10, 10];
  return { width: fp[0], depth: fp[1] + ((h && h.ext) || 0) * 4 };
}

function buildFootprint(item) {
  if (item && item.footprint && item.footprint.width && item.footprint.depth) return item.footprint;
  const kind = (item && item.kind) || 'house';
  if (kind === 'hut' || kind === 'house' || kind === 'long' || kind === 'hall') return houseFootprint(item);
  const def = MODEL_REGISTRY[kind];
  if (def && def.fp) return def.fp;
  return { width: 10, depth: 10 };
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

function publicBuildsOf(g) {
  if (!g) return [];
  if (g.builds && g.builds.length) return g.builds;
  const out = [];
  if (g.workshop) out.push({ kind: 'workshop', ...g.workshop });
  if (g.granary) out.push({ kind: 'granary', ...g.granary });
  if (g.shrine) out.push({ kind: 'shrine', ...g.shrine });
  if (g.well) out.push({ kind: 'well', ...g.well });
  return out;
}

/* ---------- Procedural textures for the 5 shared materials (+ weathered/worn) ---------- */
function makeStoneTex(T) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#e5e2db'; g.fillRect(0, 0, 128, 128);
  let seed = 7717;
  const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let row = 0; row < 8; row++) {
    const y = row * 16, off = (row % 2) * 16;
    for (let col = -1; col < 5; col++) {
      const x = col * 32 + off, v = 212 + Math.floor(r() * 28);
      g.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
      g.fillRect(x + 1, y + 1, 30, 14);
    }
  }
  g.fillStyle = 'rgba(42,38,34,0.16)';
  for (let p = 0; p < 128; p += 16) g.fillRect(0, p, 128, 1.5);
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.anisotropy = 4;
  return tex;
}

function makeEarthTex(T) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#dcd4c2'; g.fillRect(0, 0, 128, 128);
  let seed = 3301;
  const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 180; i++) {
    const v = 186 + Math.floor(r() * 44);
    g.fillStyle = `rgba(${v},${v - 8},${v - 18},0.35)`;
    g.beginPath(); g.arc(r() * 128, r() * 128, 2 + r() * 6, 0, 7); g.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.anisotropy = 4;
  return tex;
}

function makeCharredTex(T) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#3a322e'; g.fillRect(0, 0, 128, 128);
  let seed = 5507;
  const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 110; i++) {
    const v = 22 + Math.floor(r() * 46);
    g.fillStyle = `rgb(${v},${Math.max(16, v - 4)},${Math.max(14, v - 6)})`;
    g.fillRect(Math.floor(r() * 128), Math.floor(r() * 128), 2 + Math.floor(r() * 10), 2 + Math.floor(r() * 6));
  }
  g.strokeStyle = 'rgba(12,10,10,0.65)'; g.lineWidth = 1.4;
  for (let i = 0; i < 18; i++) {
    const x = r() * 128, y = r() * 128;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 26, y + (r() - 0.5) * 26); g.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.anisotropy = 4;
  return tex;
}

function makeWornTex(T) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ccc2b0'; g.fillRect(0, 0, 128, 128);
  let seed = 8849;
  const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 90; i++) {
    const v = 148 + Math.floor(r() * 58);
    g.fillStyle = `rgb(${v},${v - 5},${v - 11})`;
    g.fillRect(0, Math.floor(r() * 128), 128, 1 + Math.floor(r() * 4));
  }
  // Weather cracks and moss patches
  g.fillStyle = 'rgba(72,88,62,0.22)';
  for (let i = 0; i < 24; i++) {
    g.beginPath(); g.arc(r() * 128, r() * 128, 4 + r() * 9, 0, 7); g.fill();
  }
  g.strokeStyle = 'rgba(34,26,18,0.45)'; g.lineWidth = 1.4;
  for (let i = 0; i < 14; i++) {
    const x = r() * 128, y = r() * 128;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 34, y + (r() - 0.5) * 20); g.stroke();
  }
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.anisotropy = 4;
  return tex;
}

/* ---------- Shared 3D Material Kit & Instanced Geometry Pools ---------- */
function createBuildKit3D(T, scene, wallTex, roofTex, roofXGeo, roofZGeo) {
  const stoneTex = makeStoneTex(T);
  const earthTex = makeEarthTex(T);
  const charredTex = makeCharredTex(T);
  const wornTex = makeWornTex(T);

  const lam = (opts = {}) => new T.MeshLambertMaterial({ color: 0xffffff, ...opts });
  const mats = {
    wood: lam({ map: wallTex }),
    thatch: lam({ map: roofTex }),
    stone: lam({ map: stoneTex }),
    earth: lam({ map: earthTex }),
    charred: lam({ map: charredTex }),
    worn: lam({ map: wornTex }),
    accent: lam(),
    glow: new T.MeshBasicMaterial({ color: 0xff9436 })
  };

  const dummy = new T.Object3D();
  const oneCol = new T.Color(0xffffff);
  const mkPool = (geo, mat, cap, cast = true, recv = true, colored = true) => {
    const mesh = new T.InstancedMesh(geo, mat, cap);
    mesh.count = 0; mesh.visible = false;
    mesh.castShadow = cast; mesh.receiveShadow = recv;
    if (colored) mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    scene.add(mesh);
    const pool = {
      mesh, cap, count: 0, colored,
      reset() { pool.count = 0; },
      add(x, y, z, sx, sy, sz, ry = 0, col = oneCol, rx = 0, rz = 0) {
        if (pool.count >= cap) return;
        dummy.position.set(x, y, z);
        dummy.rotation.set(rx, ry, rz);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(pool.count, dummy.matrix);
        if (colored) mesh.setColorAt(pool.count, col || oneCol);
        pool.count++;
      },
      commit() {
        mesh.count = pool.count;
        mesh.visible = pool.count > 0;
        if (pool.count > 0) {
          mesh.instanceMatrix.needsUpdate = true;
          if (colored && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
      }
    };
    return pool;
  };

  const boxG = new T.BoxGeometry(1, 1, 1);
  const cyl8G = new T.CylinderGeometry(0.5, 0.52, 1, 8);
  const cyl12G = new T.CylinderGeometry(0.5, 0.52, 1, 12);
  const cone10G = new T.ConeGeometry(0.5, 1, 10);
  const cone7G = new T.ConeGeometry(0.5, 1, 7);
  const cone4G = new T.ConeGeometry(0.5, 1, 4);
  const frustumG = new T.CylinderGeometry(0.35, 0.56, 1, 12);
  const foliageG = new T.DodecahedronGeometry(0.5, 0);

  const pools = {
    woodBox: mkPool(boxG, mats.wood, 5600, true, true, true),
    roofX: mkPool(roofXGeo, mats.thatch, 1800, true, true, true),
    roofZ: mkPool(roofZGeo, mats.thatch, 800, true, true, true),
    roofCone: mkPool(cone10G, mats.thatch, 360, true, true, true),
    woodCyl: mkPool(cyl8G, mats.wood, 9600, true, true, true),
    woodCone: mkPool(cone7G, mats.wood, 3200, true, false, true),
    stoneBox: mkPool(boxG, mats.stone, 1200, true, true, true),
    stoneCyl: mkPool(cyl12G, mats.stone, 480, true, true, true),
    earthCone: mkPool(frustumG, mats.earth, 480, true, true, true),
    earthBox: mkPool(boxG, mats.earth, 1600, true, true, true),
    wornBox: mkPool(boxG, mats.worn, 1000, true, true, true),
    wornRoof: mkPool(roofXGeo, mats.worn, 800, true, true, true),
    charBox: mkPool(boxG, mats.charred, 600, true, true, true),
    charCyl: mkPool(cyl8G, mats.charred, 600, true, false, true),
    accentBox: mkPool(boxG, mats.accent, 600, true, false, true),
    accentCone: mkPool(cone4G, mats.accent, 240, true, true, true),
    foliage: mkPool(foliageG, mats.accent, 8000, true, true, true),
    glowBox: mkPool(boxG, mats.glow, 160, false, false, false)
  };

  const palCache = { dark: null, light: null };
  function pal(dark) {
    const k = dark ? 'dark' : 'light';
    if (palCache[k]) return palCache[k];
    const col = hex => new T.Color(hex);
    palCache[k] = {
      rot: col(dark ? 0x6f6457 : 0x7c7061),
      burnt: col(dark ? 0x857874 : 0x90827c),
      rubble: col(dark ? 0x94897b : 0xa39788),
      hutWall: col(dark ? 0x574b3b : 0x6f5f4a),
      hutRoof: col(dark ? 0x6f6746 : 0x8b8058),
      logWall: col(dark ? 0xa9855a : 0xbe9868),
      longWall: col(dark ? 0x856848 : 0x997955),
      hallWall: col(dark ? 0xb78f58 : 0xcc9f64),
      daubWall: col(dark ? 0xb8a37e : 0xd2be96),
      daubRoof: col(dark ? 0x8b7756 : 0xa89166),
      storeWall: col(dark ? 0xba9564 : 0xd1ab76),
      storeRoof: col(dark ? 0x70502f : 0x866038),
      barnWall: col(dark ? 0x856b4f : 0x9b7f5e),
      barnRoof: col(dark ? 0xb49c5e : 0xcfb672),
      brewWall: col(dark ? 0x9e673c : 0xb57847),
      brewRoof: col(dark ? 0xc45e2a : 0xd4662c),
      stone: col(dark ? 0x8f8a80 : 0xa49e92),
      earth: col(dark ? 0x7d6d56 : 0x988466),
      ditch: col(dark ? 0x3b352c : 0x544a3c),
      fence: col(dark ? 0x886b45 : 0x98784e),
      palisade: col(dark ? 0x775232 : 0x89603b),
      trench: col(dark ? 0x786852 : 0x8d7b62),
      chimney: col(dark ? 0x686058 : 0x7a7168),
      brewChim: col(dark ? 0x524943 : 0x645a52),
      barrel: col(dark ? 0xb87634 : 0xc7833d),
      gold: col(0xe6c160),
      wellRoof: col(dark ? 0x87633c : 0x9c7448),
      wellWater: col(0x428cc4),
      siteTimber: col(0xd8b98a),
      sitePatch: col(0xe8cd92),
      thatch: col(dark ? 0xb99d5e : 0xd4b672)
    };
    return palCache[k];
  }

  return {
    T, mats, pools, pal, smokes: [],
    reset() {
      for (const k in pools) pools[k].reset();
      this.smokes.length = 0;
    },
    commit() {
      for (const k in pools) pools[k].commit();
    }
  };
}

// Local-coordinate builder helper bound to a building's position, angle, and terrain elevation.
function makeLocalBuilder3D(kit, x, z, angle, seatEach = false) {
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const yBase = gh(x, z);
  const pt = (lx, lz) => {
    const wx = x + lx * ca - lz * sa;
    const wz = z + lx * sa + lz * ca;
    return [wx, wz, seatEach ? gh(wx, wz) : yBase];
  };
  return {
    x, z, y: yBase, angle, ry: -angle, ca, sa, kit, pools: kit.pools,
    pt,
    put(poolName, lx, ly, lz, sx, sy, sz, col, extraRy = 0, rx = 0, rz = 0, useLocalGround = false) {
      const p = kit.pools[poolName]; if (!p) return;
      const wx = x + lx * ca - lz * sa;
      const wz = z + lx * sa + lz * ca;
      const wy = (useLocalGround || seatEach ? gh(wx, wz) : yBase) + ly;
      p.add(wx, wy, wz, sx, sy, sz, -(angle + extraRy), col, rx, rz);
    },
    world(poolName, wx, ly, wz, sx, sy, sz, col, yaw = 0, rx = 0, rz = 0) {
      const p = kit.pools[poolName]; if (!p) return;
      p.add(wx, gh(wx, wz) + ly, wz, sx, sy, sz, -yaw, col, rx, rz);
    },
    smoke(lx, ly, lz, scale = 0.9) {
      const wx = x + lx * ca - lz * sa;
      const wz = z + lx * sa + lz * ca;
      kit.smokes.push([wx, yBase + ly, wz, scale]);
    }
  };
}

/* ---------- Generic state & site fallbacks ---------- */
function buildGenericRuin3D(B, w, d, state, P) {
  if (state === 'burned') {
    // Burned shell in charred material + jagged charred corner posts
    B.put('charBox', 0, 1.0, 0, w * 0.92, 2.0, d * 0.92, P.burnt);
    for (const [lx, lz, h] of [[-w * 0.42, -d * 0.42, 3.2], [w * 0.42, -d * 0.42, 2.5], [-w * 0.42, d * 0.42, 2.8], [w * 0.42, d * 0.42, 1.9]]) {
      B.put('charCyl', lx, h * 0.5, lz, 0.9, h, 0.9, P.burnt);
    }
  } else {
    // Collapsed ruin in weathered material + fallen tilted roof slab
    B.put('wornBox', 0, 0.95, 0, w * 0.94, 1.9, d * 0.94, P.rubble);
    B.put('wornRoof', 0.5, 1.55, 0, w * 0.9, 2.3, d * 0.86, P.rot, 0.16, 0.1, 0.28);
  }
}

function defaultSite3D(B, st, ctx) {
  const { width: w, depth: d } = buildFootprint(st);
  const P = ctx.P;
  const fh = st.kind === 'house' && st.hk === 'hall' ? 9.2 : st.kind === 'house' && st.hk === 'hut' ? 2.4 : 6.0;
  B.put('earthBox', 0, 0.16, 0, w, 0.32, d, P.siteTimber);
  if (st.phase === 'frame' || st.phase === 'roof') {
    for (const dx of [-w * 0.43, w * 0.43]) for (const dz of [-d * 0.43, d * 0.43]) {
      B.put('woodBox', dx, fh * 0.5, dz, 0.8, fh, 0.8, P.siteTimber, 0, 0, 0, true);
    }
  }
  if (st.phase === 'roof') B.put('woodBox', 0, fh, 0, w, 0.8, d, P.sitePatch);
  if (st.phase === 'lining' || st.phase === 'finish') B.put('woodBox', 0, 0.9, 0, w, 1.8, d, P.siteTimber);
  if (st.delivered?.wood) B.put('woodBox', w * 0.8, 0.6, 0, 2.5, 1.2, 5, P.siteTimber);
}

function defaultSite2D(c, st, ctx) {
  const { width: w, depth: d } = buildFootprint(st);
  c.fillStyle = C.dark ? 'rgba(222,179,102,.12)' : 'rgba(180,126,52,.12)';
  c.fillRect(-w / 2, -d / 2, w, d);
  c.strokeRect(-w / 2, -d / 2, w, d);
}

/* ---------- Dispatch helpers (3D & 2D) ---------- */
function renderBuilding3D(kit, item, g, W0, opts = {}) {
  const kind = (item && item.kind) || 'house';
  const def = MODEL_REGISTRY[kind];
  if (!def || !def.build3D) return false;
  const ang = opts.angle !== undefined ? opts.angle : (item.angle !== undefined ? item.angle : houseAngle2D(item, g));
  const B = makeLocalBuilder3D(kit, item.x, item.y, ang, !!def.seatEach);
  const state = normalizeBuildState(item);
  def.build3D(B, item, state, { g, W0, P: kit.pal(C.dark), ...opts });
  return true;
}

function renderSite3D(kit, st, g, W0, opts = {}) {
  if (!st || st.kind === 'field' || st.kind === 'palisade') return false;
  const def = MODEL_REGISTRY[st.kind];
  const B = makeLocalBuilder3D(kit, st.x, st.y, st.angle || 0, false);
  const ctx = { g, W0, P: kit.pal(C.dark), ...opts };
  if (def && def.site3D) def.site3D(B, st, ctx);
  else defaultSite3D(B, st, ctx);
  return true;
}

function renderBuilding2D(c, item, g, W0, opts = {}) {
  const kind = (item && item.kind) || 'house';
  const def = MODEL_REGISTRY[kind];
  if (!def || !def.draw2D) return false;
  if (def.minZoom2D && opts.zoom !== undefined && opts.zoom < def.minZoom2D) return false;
  const ang = opts.angle !== undefined ? opts.angle : (item.angle !== undefined ? item.angle : houseAngle2D(item, g));
  const state = normalizeBuildState(item);
  c.save();
  if (!def.worldCoords2D) { c.translate(item.x, item.y); c.rotate(ang); }
  def.draw2D(c, item, state, { g, W0, ...opts });
  c.restore();
  return true;
}

function renderSite2D(c, st, g, W0, opts = {}) {
  if (!st || st.kind === 'palisade' || st.kind === 'field') return false;
  const def = MODEL_REGISTRY[st.kind];
  const px = opts.px;
  c.save();
  c.strokeStyle = C.dark ? '#e4c58e' : '#7b582c';
  c.lineWidth = px(1.6);
  c.setLineDash(st.phase === 'ground' || st.phase === 'dig' ? [px(3), px(2)] : [px(4), px(2)]);
  if (def && def.site2D) {
    if (!def.worldSite2D) { c.translate(st.x, st.y); c.rotate(st.angle || 0); }
    def.site2D(c, st, { g, W0, ...opts });
  } else {
    c.translate(st.x, st.y); c.rotate(st.angle || 0);
    defaultSite2D(c, st, { g, W0, ...opts });
  }
  c.restore();
  c.setLineDash([]);
  return true;
}

/* ---------- Yard outbuildings & fence (B1 / B3a) ---------- */
function renderYard3D(kit, hh, P) {
  if (!hh || hh.ruined || !hh.out || typeof SIM.yardLayout !== 'function') return;
  const lay = SIM.yardLayout(hh);
  if (!lay) return;
  for (const o of lay.out || []) {
    const def = MODEL_REGISTRY[o.kind];
    if (def && def.build3D) {
      const B = makeLocalBuilder3D(kit, o.x, o.y, o.angle || 0);
      def.build3D(B, o, 'standing', { P });
    }
  }
  if (lay.fence && lay.fence.length === 4) {
    const [p0, p1, p2, p3] = lay.fence, gate = lay.gate;
    const addSeg = (a, b0) => {
      const len = Math.hypot(b0.x - a.x, b0.y - a.y); if (len < 0.8) return;
      const mx = (a.x + b0.x) * 0.5, mz = (a.y + b0.y) * 0.5, fy = Math.atan2(b0.y - a.y, b0.x - a.x);
      kit.pools.woodBox.add(mx, gh(mx, mz) + 1.0, mz, len, 2.0, 0.55, -fy, P.fence);
    };
    addSeg(p1, p2); addSeg(p2, p3); addSeg(p3, p0);
    if (gate) {
      const dx = p1.x - p0.x, dy = p1.y - p0.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, gap = Math.min(2.2, l * 0.22);
      const gL = { x: gate.x - ux * gap, y: gate.y - uy * gap }, gR = { x: gate.x + ux * gap, y: gate.y + uy * gap };
      addSeg(p0, gL); addSeg(gR, p1);
      for (const gp of [gL, gR]) kit.pools.woodBox.add(gp.x, gh(gp.x, gp.y) + 1.4, gp.y, 0.8, 2.8, 0.8, 0, P.fence);
    } else addSeg(p0, p1);
  }
}

/* ---------- Register B1 Houses (hut, house, long, hall) ---------- */
function buildHouseCommon3D(B, hh, state, ctx, spec) {
  const { width: w, depth: d } = houseFootprint(hh);
  const P = ctx.P, fill = ctx.fill, roofC = ctx.roofC;
  if (state === 'ruin' || state === 'burned') {
    buildGenericRuin3D(B, w, d, state, P);
    return;
  }
  const worn = state === 'worn';
  let wallH = spec.wallH, roofH = spec.roofH;
  let wc = spec.wallCol(hh, P, fill);
  let rc = spec.roofCol(hh, P, roofC);
  if (worn) {
    wallH *= 0.76; roofH *= 0.80;
    wc = wc.clone().lerp(P.rot, 0.68);
    rc = rc.clone().lerp(P.rot, 0.68);
  }
  // Worn houses switch to weathered material pool and tilted roof silhouette
  B.put(worn ? 'wornBox' : 'woodBox', 0, wallH * 0.5, 0, w, wallH, d, wc);
  const roofY = spec.isHut ? wallH * 0.72 : wallH - 0.15;
  const tiltX = worn ? -0.07 : 0, tiltZ = worn ? 0.14 : 0;
  if (worn) {
    B.put('wornRoof', 0, roofY, 0, spec.alongZ ? d : w, roofH, spec.alongZ ? w : d, rc, spec.alongZ ? Math.PI / 2 : 0, tiltX, tiltZ);
  } else {
    B.put(spec.alongZ ? 'roofZ' : 'roofX', 0, roofY, 0, w, roofH, d, rc, 0, tiltX, tiltZ);
  }
  if (spec.isHall && !worn) {
    B.put('accentBox', 0, roofY + roofH + 0.4, 0, 1.6, 1.8, d * 1.14, P.gold);
  }
  if (!spec.isHut && !worn) {
    B.put('stoneBox', w * 0.22, roofY + roofH * 0.85 + 0.8, -d * 0.16, 1.5, 3.6, 1.5, P.chimney);
  }
  if ((ctx.lod ?? 2) >= 1) renderYard3D(B.kit, hh, P);
}

function drawHouseRuin2D(c, w, d, state, px) {
  if (state === 'ruin') {
    c.fillStyle = C.dark ? 'rgba(118,108,94,.52)' : 'rgba(130,118,100,.48)';
    c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? 'rgba(165,152,132,.75)' : 'rgba(105,94,78,.8)';
    c.lineWidth = px(1.1); c.setLineDash([px(2.5), px(2)]);
    c.strokeRect(-w / 2, -d / 2, w, d); c.setLineDash([]);
    c.beginPath();
    c.moveTo(-w * 0.36, -d * 0.34); c.lineTo(w * 0.36, d * 0.34);
    c.moveTo(w * 0.36, -d * 0.34); c.lineTo(-w * 0.36, d * 0.34);
    c.stroke();
  } else {
    c.fillStyle = C.dark ? 'rgba(30,26,24,.82)' : 'rgba(46,40,36,.72)';
    c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? 'rgba(110,92,82,.65)' : 'rgba(65,52,44,.8)';
    c.lineWidth = px(1.2);
    c.strokeRect(-w / 2, -d / 2, w, d);
  }
}

function drawWornCrack2D(c, w, d, px) {
  c.strokeStyle = C.dark ? 'rgba(18,14,10,.85)' : 'rgba(40,30,20,.8)';
  c.lineWidth = px(1.1); c.setLineDash([px(2), px(1.5)]);
  c.beginPath(); c.moveTo(-w * 0.38, -d * 0.28); c.lineTo(w * 0.34, d * 0.32); c.stroke();
  c.setLineDash([]);
}

registerBuildingKind('hut', {
  label: 'землянка', fp: { width: 8, depth: 7 },
  build3D(B, hh, state, ctx) {
    buildHouseCommon3D(B, hh, state, ctx, {
      wallH: 1.4, roofH: 3.2, alongZ: false, isHut: true,
      wallCol: (_h, P) => P.hutWall.clone(),
      roofCol: (_h, P, roofC) => P.hutRoof.clone().lerp(roofC, 0.16)
    });
  },
  draw2D(c, hh, state, { px }) {
    const { width: w, depth: d } = houseFootprint(hh);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    const rot = state === 'worn';
    c.fillStyle = rot ? (C.dark ? '#5a4e3e' : '#736553') : (C.dark ? '#6f6548' : '#8a7e5c');
    c.beginPath(); c.ellipse(0, 0, w * 0.54, d * 0.54, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = C.dark ? 'rgba(28,24,18,.75)' : 'rgba(55,46,32,.7)';
    c.lineWidth = px(1); c.stroke();
    c.strokeStyle = C.dark ? 'rgba(195,180,140,.55)' : 'rgba(60,52,38,.55)';
    c.beginPath(); c.moveTo(-w * 0.32, 0); c.lineTo(w * 0.32, 0); c.stroke();
    if (rot) drawWornCrack2D(c, w, d, px);
  }
});

registerBuildingKind('house', {
  label: 'изба', fp: { width: 10, depth: 10 },
  build3D(B, hh, state, ctx) {
    buildHouseCommon3D(B, hh, state, ctx, {
      wallH: 5.6, roofH: 4.5, alongZ: false,
      wallCol: (h, P, fill) => (h.earth ? P.daubWall : P.logWall).clone().lerp(fill, h.earth ? 0.08 : 0.16),
      roofCol: (h, P, roofC) => (h.earth ? P.daubRoof : roofC).clone()
    });
  },
  draw2D(c, hh, state, { fill, roof, px }) {
    const { width: w, depth: d } = houseFootprint(hh);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    const rot = state === 'worn';
    const wallCol = rot ? (C.dark ? '#584b3d' : '#736352') : (hh.earth ? (C.dark ? '#a7926e' : '#c4ae82') : fill);
    const roofCol = rot ? (C.dark ? '#4c4034' : '#635546') : (hh.earth ? (C.dark ? '#8d7956' : '#a58f64') : roof);
    c.fillStyle = roofCol; c.fillRect(-w / 2, -d / 2, w, d);
    c.fillStyle = wallCol; c.globalAlpha *= 0.45; c.fillRect(-w / 2, -d / 2, w, d / 2); c.globalAlpha = 1;
    c.strokeStyle = C.dark ? 'rgba(15,18,24,.75)' : 'rgba(42,32,20,.6)';
    c.lineWidth = px(1); c.strokeRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = rot ? 'rgba(38,30,22,.7)' : (C.dark ? 'rgba(240,224,190,.65)' : 'rgba(255,248,232,.75)');
    c.lineWidth = px(1.2); c.beginPath(); c.moveTo(-w / 2 + 1, 0); c.lineTo(w / 2 - 1, 0); c.stroke();
    if (rot) drawWornCrack2D(c, w, d, px);
  }
});

registerBuildingKind('long', {
  label: 'длинный дом', fp: { width: 10, depth: 18 },
  build3D(B, hh, state, ctx) {
    buildHouseCommon3D(B, hh, state, ctx, {
      wallH: 4.0, roofH: 4.1, alongZ: true,
      wallCol: (_h, P, fill) => P.longWall.clone().lerp(fill, 0.12),
      roofCol: (_h, _P, roofC) => { const c = roofC.clone(); c.offsetHSL(0, -0.08, -0.05); return c; }
    });
  },
  draw2D(c, hh, state, { fill, roof, px }) {
    const { width: w, depth: d } = houseFootprint(hh);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    const rot = state === 'worn';
    const baseCol = rot ? (C.dark ? '#544739' : '#6c5c4b') : roof;
    const litCol = rot ? (C.dark ? '#665748' : '#7f6e5b') : fill;
    c.fillStyle = baseCol; c.fillRect(-w / 2, -d / 2, w, d);
    c.fillStyle = litCol; c.globalAlpha *= 0.38; c.fillRect(-w / 2, -d / 2, w / 2, d); c.globalAlpha = 1;
    c.strokeStyle = C.dark ? 'rgba(15,18,24,.8)' : 'rgba(42,32,20,.65)';
    c.lineWidth = px(1.1); c.strokeRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = rot ? 'rgba(40,32,24,.7)' : (C.dark ? 'rgba(240,224,190,.72)' : 'rgba(255,248,232,.78)');
    c.lineWidth = px(1.4); c.beginPath(); c.moveTo(0, -d / 2 + 1); c.lineTo(0, d / 2 - 1); c.stroke();
    if (hh.ext) {
      c.strokeStyle = 'rgba(0,0,0,.32)'; c.lineWidth = px(0.9);
      for (let e = 1; e <= hh.ext; e++) { const yy = d / 2 - e * 4; c.beginPath(); c.moveTo(-w / 2, yy); c.lineTo(w / 2, yy); c.stroke(); }
    }
    if (rot) drawWornCrack2D(c, w, d, px);
  }
});

registerBuildingKind('hall', {
  label: 'зал вождя', fp: { width: 12, depth: 20 },
  build3D(B, hh, state, ctx) {
    buildHouseCommon3D(B, hh, state, ctx, {
      wallH: 9.0, roofH: 9.2, alongZ: true, isHall: true,
      wallCol: (_h, P, fill) => P.hallWall.clone().lerp(fill, 0.20),
      roofCol: (_h, _P, roofC) => { const c = roofC.clone(); c.offsetHSL(0, 0.05, C.dark ? 0.04 : -0.02); return c; }
    });
  },
  draw2D(c, hh, state, { fill, roof, px }) {
    const { width: w, depth: d } = houseFootprint(hh);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    const rot = state === 'worn';
    const baseCol = rot ? (C.dark ? '#5d4d3c' : '#74614d') : roof;
    c.fillStyle = baseCol; c.fillRect(-w / 2, -d / 2, w, d);
    c.fillStyle = fill; c.globalAlpha *= 0.45; c.fillRect(-w / 2, -d / 2, w / 2, d); c.globalAlpha = 1;
    c.strokeStyle = rot ? '#8c7556' : (C.dark ? '#e8c468' : '#a87c1e');
    c.lineWidth = px(1.9); c.strokeRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = rot ? '#9c8664' : (C.dark ? '#f6da8a' : '#d6a42b');
    c.lineWidth = px(2.1); c.beginPath(); c.moveTo(0, -d / 2 + 1.2); c.lineTo(0, d / 2 - 1.2); c.stroke();
    c.lineWidth = px(1); c.beginPath();
    c.moveTo(-w * 0.35, -d * 0.25); c.lineTo(w * 0.35, -d * 0.25);
    c.moveTo(-w * 0.35, d * 0.25); c.lineTo(w * 0.35, d * 0.25);
    c.stroke();
    if (rot) drawWornCrack2D(c, w, d, px);
  }
});

/* ---------- Register B1/B3a Yard Outbuildings (store, barn, brew) ---------- */
registerBuildingKind('store', {
  label: 'клеть', fp: { width: 5, depth: 5 },
  build3D(B, o, _state, { P }) {
    const w = o.width || 5, d = o.depth || 5;
    B.put('woodBox', 0, 1.9, 0, w, 3.8, d, P.storeWall);
    B.put('roofX', 0, 3.7, 0, w, 2.6, d, P.storeRoof);
  },
  draw2D(c, o, _state, { px }) {
    const w = o.width || 5, d = o.depth || 5;
    c.fillStyle = C.dark ? '#b6905e' : '#c69e66'; c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? '#4d371e' : '#6c4d29'; c.lineWidth = px(0.9); c.strokeRect(-w / 2, -d / 2, w, d);
    c.beginPath(); c.moveTo(-w / 2, -d / 2); c.lineTo(w / 2, d / 2); c.moveTo(w / 2, -d / 2); c.lineTo(-w / 2, d / 2); c.stroke();
  }
});

registerBuildingKind('barn', {
  label: 'хлев', fp: { width: 6, depth: 5 },
  build3D(B, o, _state, { P }) {
    const w = o.width || 6, d = o.depth || 5;
    B.put('woodBox', 0, 1.3, 0, w, 2.6, d, P.barnWall);
    B.put('roofX', 0, 2.5, 0, w, 2.2, d, P.barnRoof);
  },
  draw2D(c, o, _state, { px }) {
    const w = o.width || 6, d = o.depth || 5;
    c.fillStyle = C.dark ? '#9b8754' : '#bfa76a'; c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? '#4a3d24' : '#6e5c35'; c.lineWidth = px(0.9); c.strokeRect(-w / 2, -d / 2, w, d);
    c.beginPath(); c.moveTo(-w / 2 + 0.8, 0); c.lineTo(w / 2 - 0.8, 0); c.stroke();
  }
});

registerBuildingKind('brew', {
  label: 'пивоварня', fp: { width: 6, depth: 5 },
  build3D(B, o, _state, { P }) {
    const w = o.width || 6, d = o.depth || 5;
    B.put('woodBox', 0, 2.2, 0, w, 4.4, d, P.brewWall);
    B.put('roofX', 0, 4.3, 0, w, 3.2, d, P.brewRoof);
    B.put('stoneCyl', w * 0.26, 6.6, -d * 0.2, 2.2, 8.2, 2.2, P.brewChim);
    B.smoke(w * 0.26, 10.8, -d * 0.2, 0.95);
    for (const side of [-1.35, 1.35]) B.put('woodCyl', side, 1.0, -d * 0.5 - 1.35, 2.2, 2.3, 2.2, P.barrel, 0, 0, 0, true);
  },
  draw2D(c, o, _state, { px, now }) {
    const w = o.width || 6, d = o.depth || 5;
    c.fillStyle = C.dark ? '#c9783e' : '#b86228'; c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? '#f0c47a' : '#5e2e10'; c.lineWidth = px(1.0); c.strokeRect(-w / 2, -d / 2, w, d);
    c.fillStyle = '#3b332e'; c.beginPath(); c.arc(w * 0.24, -d * 0.22, 1.1, 0, 7); c.fill();
    c.fillStyle = C.dark ? '#d9a452' : '#8a541d';
    c.beginPath(); c.arc(-1.1, -d / 2 - 1.1, 0.9, 0, 7); c.arc(1.1, -d / 2 - 1.1, 0.9, 0, 7); c.fill();
    const tt = reduce ? 0 : (now || 0) / 1200;
    for (let i = 0; i < 2; i++) {
      const p = (tt + i * 0.5 + o.x * 0.03) % 1;
      c.fillStyle = rgba(C.dark ? 'rgb(225,215,195)' : 'rgb(110,105,95)', 0.45 * (1 - p));
      c.beginPath(); c.arc(w * 0.24 + p * 2.5, -d * 0.22 - p * 5, 0.9 + p * 1.4, 0, 7); c.fill();
    }
  }
});

/* ---------- Register B0 Public Buildings (workshop, granary, shrine, well) ---------- */
registerBuildingKind('workshop', {
  label: 'мастерская', fp: { width: 18, depth: 13 },
  build3D(B, bd, state, { P, roofC, hasCrafter }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, w, d, state, P); return; }
    const worn = state === 'worn', hs = worn ? 0.86 : 1;
    const wCol = P.stone.clone().lerp(P.logWall, 0.35);
    const rCol = roofC.clone().lerp(P.stone, 0.3);
    if (worn) { wCol.lerp(P.rot, 0.55); rCol.lerp(P.rot, 0.55); }
    B.put(worn ? 'wornBox' : 'stoneBox', 0, 4.4 * hs, 0, w, 8.8 * hs, d, wCol);
    B.put('stoneCyl', w * 0.31, 11.5 * hs, 0, 3.5, 10.5, 3.5, P.chimney);
    B.put(worn ? 'wornRoof' : 'roofX', 0, 8.6 * hs, 0, w + 0.4, 5.2 * hs, d + 0.4, rCol, 0, worn ? -0.04 : 0, worn ? 0.09 : 0);
    if (hasCrafter) {
      B.put('glowBox', w * 0.38, 2.2, d * 0.32, 3.4, 2.8, 2.2);
      B.smoke(w * 0.31, 17.5 * hs, 0, 1.2);
    }
  },
  draw2D(c, bd, state, { fill, roof, px, now, hasCrafter }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    c.scale(1.3, 1.3);
    c.beginPath(); c.rect(-9, -4, 18, 10); c.rect(4, -12, 3.5, 7);
    c.fillStyle = state === 'worn' ? (C.dark ? '#5a5046' : '#74685c') : roof; c.fill();
    c.fillStyle = state === 'worn' ? (C.dark ? '#6d6256' : '#897c6e') : fill; c.fillRect(-7, -2, 14, 7);
    c.fillStyle = roof; c.fillRect(-2, 1, 4, 5);
    if (hasCrafter) {
      const t = reduce ? 0 : (now || 0) / 900;
      for (let i = 0; i < 3; i++) {
        const p = (t + i / 3) % 1;
        c.fillStyle = rgba(C.muted, 0.45 * (1 - p));
        c.beginPath(); c.arc(5.7 + Math.sin(p * 6 + i) * 2, -13 - p * 12, 2 + p * 3, 0, 7); c.fill();
      }
    }
  },
  worldCoords2D: false
});

registerBuildingKind('granary', {
  label: 'амбар', fp: { width: 11, depth: 11 },
  build3D(B, bd, state, { P, fill, roofC }) {
    const { width: w, depth: d } = buildFootprint(bd);
    const dia = Math.max(9.5, Math.min(w, d));
    if (state === 'ruin' || state === 'burned') {
      B.put(state === 'burned' ? 'charCyl' : 'wornBox', 0, 1.4, 0, dia * 0.9, 2.8, dia * 0.9, state === 'burned' ? P.burnt : P.rubble);
      return;
    }
    const worn = state === 'worn', hs = worn ? 0.86 : 1;
    const gCol = P.logWall.clone().lerp(fill, 0.2), rCol = roofC.clone();
    if (worn) { gCol.lerp(P.rot, 0.55); rCol.lerp(P.rot, 0.55); }
    B.put(worn ? 'wornBox' : 'woodCyl', 0, 5.0 * hs, 0, dia * (worn ? 0.85 : 1), 10 * hs, dia * (worn ? 0.85 : 1), gCol);
    B.put('roofCone', 0, 12.2 * hs, 0, dia * 1.24, 5.2 * hs, dia * 1.24, rCol, 0, 0, worn ? 0.1 : 0);
  },
  draw2D(c, bd, state, { fill, roof, px }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    c.scale(1.3, 1.3);
    c.beginPath(); c.rect(-5, -4, 10, 10); c.moveTo(-6.5, -4); c.lineTo(0, -11); c.lineTo(6.5, -4); c.closePath();
    c.fillStyle = state === 'worn' ? (C.dark ? '#6d6256' : '#897c6e') : fill; c.fill();
    c.beginPath(); c.moveTo(-6.5, -4); c.lineTo(0, -11); c.lineTo(6.5, -4); c.closePath();
    c.fillStyle = state === 'worn' ? (C.dark ? '#5a5046' : '#74685c') : roof; c.fill();
    c.strokeStyle = roof; c.lineWidth = px(1); c.beginPath(); c.moveTo(-5, 1); c.lineTo(5, 1); c.stroke();
  }
});

registerBuildingKind('shrine', {
  label: 'святилище', fp: { width: 10, depth: 10 },
  build3D(B, bd, state, { P, g, W0 }) {
    const f = W0.faiths && W0.faiths[g?.faith];
    const sCol = hsl3(f ? f.hue : (g ? g.hue : 40), -2);
    if (state === 'ruin' || state === 'burned') {
      B.put(state === 'burned' ? 'charCyl' : 'wornBox', 0, 2.0, 0, 7.2, 4.0, 7.2, state === 'burned' ? P.burnt : P.rubble, 0.2);
      return;
    }
    const worn = state === 'worn';
    if (worn) sCol.lerp(P.rot, 0.52);
    B.put('accentCone', 0, worn ? 9.5 : 11, 0, 10.4, worn ? 19 : 22, 10.4, sCol, 0, 0, worn ? 0.08 : 0);
  },
  draw2D(c, bd, state, { g, W0, roof, px }) {
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, 10, 10, state, px); return; }
    const f = W0.faiths && W0.faiths[g?.faith];
    c.fillStyle = f ? hueC(f.hue, 1, -4) : roof;
    c.beginPath();
    c.moveTo(-7, 5); c.lineTo(7, 5); c.lineTo(4, -1); c.lineTo(2, -1); c.lineTo(0, -9); c.lineTo(-2, -1); c.lineTo(-4, -1);
    c.closePath(); c.fill();
  }
});

registerBuildingKind('well', {
  label: 'колодец', fp: { width: 9, depth: 9 },
  build3D(B, bd, state, { P }) {
    if (state === 'ruin' || state === 'burned') {
      B.put(state === 'burned' ? 'charCyl' : 'stoneCyl', 0, 0.9, 0, 9.0, 1.8, 9.0, state === 'burned' ? P.burnt : P.rubble);
      return;
    }
    const worn = state === 'worn';
    const wCol = P.stone.clone(); if (worn) wCol.lerp(P.rot, 0.45);
    const topCol = P.wellRoof.clone(); if (worn) topCol.lerp(P.rot, 0.5);
    B.put('stoneCyl', 0, 1.9, 0, 9.2, 3.8, 9.2, wCol);
    if (!bd.dry) B.put('accentBox', 0, 2.0, 0, 5.4, 3.9, 5.4, P.wellWater);
    // Canopy posts, crossbeam and gable shelter composed from shared pools (0 extra draw calls)
    B.put(worn ? 'wornBox' : 'woodBox', -3.2, 4.8, 0, 0.85, 6.0, 0.85, topCol);
    B.put(worn ? 'wornBox' : 'woodBox', 3.2, 4.8, 0, 0.85, 6.0, 0.85, topCol);
    B.put('woodBox', 0, 6.4, 0, 6.8, 0.5, 0.5, topCol);
    B.put(worn ? 'wornRoof' : 'roofX', 0, 7.4, 0, 8.4, 2.8, 6.4, topCol, 0, 0, worn ? 0.09 : 0);
  },
  draw2D(c, bd, state, { px }) {
    c.beginPath(); c.arc(0, 0, 5, 0, 7);
    c.fillStyle = state === 'ruin' || state === 'burned' ? '#585048' : bd.dry ? '#a08060' : (C.dark ? '#5aa0d0' : '#4a90c8');
    c.fill();
    c.lineWidth = px ? Math.min(2.4, px(2.2)) : 2.2;
    c.strokeStyle = C.dark ? '#9a9a90' : '#7d7a70'; c.stroke();
  }
});

/* ---------- Register Special Construction Site Kinds (bridge, mend, extend, rebuild, yardOut) ---------- */
registerBuildingKind('bridge', {
  label: 'мост', worldSite2D: true,
  site3D(B, st, { P }) {
    if (!st.approaches) return;
    const [a, b0] = st.approaches;
    for (const p of [a, b0]) B.world('woodBox', p.x, 0.4, p.y, 6, 0.8, 10, P.siteTimber);
    if (st.phase === 'supports' || st.phase === 'deck') {
      const mid = (a.x + b0.x) / 2, top = Math.max(gh(a.x, a.y), gh(b0.x, b0.y)) + 1;
      for (const x of [a.x + (mid - a.x) * 0.6, b0.x + (mid - b0.x) * 0.6]) {
        const base = gh(x, a.y);
        B.kit.pools.woodBox.add(x, (top + base) / 2, a.y, 2.5, top - base, 10, 0, P.siteTimber);
      }
      if (st.phase === 'deck') {
        B.kit.pools.woodBox.add(mid, top, a.y, Math.abs(b0.x - a.x) * (0.3 + 0.7 * (st.prog / st.need - 0.68) / 0.32), 1.2, 9, 0, P.siteTimber);
      }
    }
  },
  site2D(c, st) {
    if (!st.approaches) return;
    const [a, b] = st.approaches;
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
  }
});

registerBuildingKind('mend', {
  label: 'починка дома', worldSite2D: true,
  site3D(B, st, { g, P }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h) { defaultSite3D(B, st, { P }); return; }
    const fp = houseFootprint(h), ha = houseAngle2D(h, g);
    const kh = h.kind === 'hall' ? 9.5 : h.kind === 'hut' ? 2.8 : 6.2;
    const hb = makeLocalBuilder3D(B.kit, h.x, h.y, ha);
    for (const dx of [-fp.width * 0.56, fp.width * 0.56]) for (const dz of [-fp.depth * 0.4, fp.depth * 0.4]) {
      hb.put('woodBox', dx, kh * 0.5, dz, 0.55, kh, 0.55, P.siteTimber, 0, 0, 0, true);
    }
    hb.put('woodBox', 0, kh + 2.2, 0, fp.width * 0.55, 0.7, fp.depth * 0.45, P.sitePatch);
  },
  site2D(c, st, { g, px }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h) return;
    const fp = houseFootprint(h);
    c.translate(h.x, h.y); c.rotate(houseAngle2D(h, g));
    c.setLineDash([]);
    c.strokeStyle = C.dark ? '#e8cc94' : '#9c6e32'; c.lineWidth = px(1.4);
    c.strokeRect(-fp.width / 2 - 1.4, -fp.depth / 2 - 1.4, fp.width + 2.8, fp.depth + 2.8);
    c.fillStyle = C.dark ? 'rgba(232,200,130,.75)' : 'rgba(218,176,96,.85)';
    c.fillRect(-fp.width * 0.25, -fp.depth * 0.22, fp.width * 0.5, fp.depth * 0.36);
  }
});

registerBuildingKind('extend', {
  label: 'прируб к дому', worldSite2D: true,
  site3D(B, st, { g, P }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h) { defaultSite3D(B, st, { P }); return; }
    const fp = houseFootprint(h), ha = houseAngle2D(h, g), bd = yardBackDir(h);
    const ex = h.x + bd.x * (fp.depth / 2 + 2), ez = h.y + bd.y * (fp.depth / 2 + 2);
    const eh = h.kind === 'hall' ? 8.5 : h.kind === 'long' ? 4.8 : 5.8;
    const eb = makeLocalBuilder3D(B.kit, ex, ez, ha);
    eb.put('earthBox', 0, 0.2, 0, fp.width, 0.4, 4, P.siteTimber);
    for (const dx of [-fp.width * 0.44, fp.width * 0.44]) for (const dz of [-1.6, 1.6]) {
      eb.put('woodBox', dx, eh * 0.5, dz, 0.7, eh, 0.7, P.siteTimber, 0, 0, 0, true);
    }
    if (st.phase === 'roof' || st.phase === 'finish') eb.put('woodBox', 0, eh, 0, fp.width, 0.8, 4.2, P.sitePatch);
  },
  site2D(c, st, { g }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h) return;
    const fp = houseFootprint(h), d = yardBackDir(h);
    c.translate(h.x + d.x * (fp.depth / 2 + 2), h.y + d.y * (fp.depth / 2 + 2)); c.rotate(houseAngle2D(h, g));
    c.fillStyle = C.dark ? 'rgba(222,179,102,.2)' : 'rgba(180,126,52,.2)';
    c.fillRect(-fp.width / 2, -2, fp.width, 4); c.strokeRect(-fp.width / 2, -2, fp.width, 4);
  }
});

registerBuildingKind('rebuild', {
  label: 'перестройка дома', worldSite2D: true,
  site3D(B, st, { g, P }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h) { defaultSite3D(B, st, { P }); return; }
    const { width: w, depth: d } = buildFootprint(st);
    const bd = yardBackDir(h), side = { x: -bd.y, y: bd.x }, dir = ((h.gen || 0) + 1) % 2 ? 3.5 : -3.5;
    const rx0 = h.x + side.x * dir, rz0 = h.y + side.y * dir, ha = houseAngle2D(h, g);
    const fh = st.hk === 'hall' ? 9.2 : st.hk === 'hut' ? 2.4 : 6.0;
    const rb = makeLocalBuilder3D(B.kit, rx0, rz0, ha);
    rb.put('earthBox', 0, 0.2, 0, w, 0.4, d, P.siteTimber);
    for (const dx of [-w * 0.44, w * 0.44]) for (const dz of [-d * 0.44, d * 0.44]) {
      rb.put('woodBox', dx, fh * 0.5, dz, 0.8, fh, 0.8, P.siteTimber, 0, 0, 0, true);
    }
    if (st.phase === 'roof' || st.phase === 'finish') rb.put('woodBox', 0, fh, 0, w, 0.9, d, P.sitePatch);
  },
  site2D(c, st, { g }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h) return;
    const { width: w, depth: d } = buildFootprint(st);
    const bd = yardBackDir(h), side = { x: -bd.y, y: bd.x }, dir = ((h.gen || 0) + 1) % 2 ? 3.5 : -3.5;
    c.translate(h.x + side.x * dir, h.y + side.y * dir); c.rotate(houseAngle2D(h, g));
    c.fillStyle = C.dark ? 'rgba(222,179,102,.18)' : 'rgba(180,126,52,.18)';
    c.fillRect(-w / 2, -d / 2, w, d); c.strokeRect(-w / 2, -d / 2, w, d);
  }
});

registerBuildingKind('yardOut', {
  label: 'постройка во дворе', worldSite2D: true,
  site3D(B, st, { g, P }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h || typeof SIM.yardLayout !== 'function') { defaultSite3D(B, st, { P }); return; }
    const lay = SIM.yardLayout({ ...h, out: { ...(h.out || {}), [st.part]: 1 } });
    const ob = lay && lay.out.find(o => o.kind === st.part);
    if (!ob) return;
    const yb = makeLocalBuilder3D(B.kit, ob.x, ob.y, ob.angle || 0);
    yb.put('earthBox', 0, 0.2, 0, ob.width, 0.4, ob.depth, P.siteTimber);
    yb.put('woodBox', 0, 1.8, 0, ob.width * 0.85, 3.0, ob.depth * 0.85, P.sitePatch);
  },
  site2D(c, st, { g }) {
    const h = st.hid && g && (g.houses || []).find(x => x.id === st.hid);
    if (!h || typeof SIM.yardLayout !== 'function') return;
    const lay = SIM.yardLayout({ ...h, out: { ...(h.out || {}), [st.part]: 1 } });
    if (st.part === 'fence' && lay && lay.fence) {
      c.beginPath();
      lay.fence.forEach((pt, i) => i ? c.lineTo(pt.x, pt.y) : c.moveTo(pt.x, pt.y));
      c.closePath(); c.stroke();
    } else {
      const ob = lay && lay.out.find(o => o.kind === st.part);
      if (ob) { c.translate(ob.x, ob.y); c.rotate(ob.angle || 0); c.strokeRect(-ob.width / 2, -ob.depth / 2, ob.width, ob.depth); }
    }
  }
});
