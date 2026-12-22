/* ---------- Г6: Земля, вода, деревья (Style V gouache diorama nature kit) ---------- */
// Pure view layer reading S (W0.forest, W0.ter, W0.river, W0.trailGround.wear, W0.weather, g.fboats, SIM.planGeometry).
// Never touches src/engine/ or simulation RNG. All fine details are frustum + distance culled by LOD.

function makeNatureBatch3D(T) {
  const pos = [], norm = [], rgb = [], uv = [], idx = [];
  const v = new T.Vector3(), n = new T.Vector3(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), col = new T.Color();
  const unitBox = new T.BoxGeometry(1, 1, 1);
  // Subdivided organic puff with gentle hand-painted wobble & smooth normals (zero origami crystal facets!)
  const unitIco = new T.IcosahedronGeometry(1, 1);
  {
    const pa = unitIco.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      const w = 1.0 + 0.12 * Math.sin(x * 3.7 + y * 2.9) * Math.cos(z * 3.3 - y * 2.1);
      pa.setXYZ(i, x * w, y * w, z * w);
    }
    unitIco.computeVertexNormals();
  }
  const unitRock = new T.IcosahedronGeometry(1, 0);
  const unitCyl6 = new T.CylinderGeometry(1, 1, 1, 6, 1, false);
  const unitCone5 = new T.ConeGeometry(1, 1, 5, 1, false);
  const unitDisc10 = new T.CylinderGeometry(1, 1, 1, 12, 1, false);

  function addGeo(geo, x, y, z, sx, sy, sz, hex, rotQ, shadeFn, uvFn) {
    const base = pos.length / 3;
    const p = geo.attributes.position, na = geo.attributes.normal, uva = geo.attributes.uv;
    col.set(hex);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).set(v.x * sx, v.y * sy, v.z * sz);
      if (rotQ) v.applyQuaternion(rotQ);
      const wx = x + v.x, wy = y + v.y, wz = z + v.z;
      pos.push(wx, wy, wz);
      n.fromBufferAttribute(na, i).set(n.x / (sx || 1), n.y / (sy || 1), n.z / (sz || 1)).normalize();
      if (rotQ) n.applyQuaternion(rotQ);
      norm.push(n.x, n.y, n.z);
      if (uvFn) {
        const u = uvFn(p.getX(i), p.getY(i), p.getZ(i), wx, wy, wz, uva ? uva.getX(i) : 0, uva ? uva.getY(i) : 0);
        uv.push(u[0], u[1]);
      } else if (uva) {
        uv.push(uva.getX(i), uva.getY(i));
      } else {
        uv.push(0.5, 0.5);
      }
      const k = shadeFn ? shadeFn(wx, wy, wz, n.y) : 1;
      rgb.push(
        Math.max(0, Math.min(1, col.r * k)),
        Math.max(0, Math.min(1, col.g * k)),
        Math.max(0, Math.min(1, col.b * k))
      );
    }
    if (geo.index) {
      for (let i = 0; i < geo.index.count; i++) idx.push(base + geo.index.getX(i));
    } else {
      for (let i = 0; i < p.count; i++) idx.push(base + i);
    }
  }

  function addSegment(x0, y0, z0, x1, y1, z1, r0, r1, hex, sides = 6, v0 = 0, v1 = 1) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.001) return;
    const cyl = new T.CylinderGeometry(r1, r0, len, sides, 1, false);
    q.setFromUnitVectors(up, v.set(dx / len, dy / len, dz / len));
    addGeo(cyl, (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5, 1, 1, 1, hex, q, null,
      (_px, py, _pz, _wx, _wy, _wz, ux) => [ux, v0 + (py / len + 0.5) * (v1 - v0)]);
    cyl.dispose();
  }

  function addLeafPuff(x, y, z, rx, ry, rz, hex, yaw = 0, tilt = 0) {
    q.setFromEuler(new T.Euler(tilt, yaw, tilt * 0.6));
    addGeo(unitIco, x, y, z, rx, ry, rz, hex, q, (_wx, _wy, _wz, ny) => 0.78 + Math.max(-0.22, Math.min(0.28, ny * 0.28)));
  }

  function addRockPuff(x, y, z, rx, ry, rz, hex, yaw = 0, tilt = 0) {
    q.setFromEuler(new T.Euler(tilt, yaw, tilt * 0.6));
    addGeo(unitRock, x, y, z, rx, ry, rz, hex, q, (_wx, _wy, _wz, ny) => 0.74 + Math.max(-0.22, Math.min(0.28, ny * 0.30)));
  }

  function finish() {
    unitBox.dispose(); unitIco.dispose(); unitRock.dispose(); unitCyl6.dispose(); unitCone5.dispose(); unitDisc10.dispose();
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }

  return { addGeo, addSegment, addLeafPuff, addRockPuff, finish, unitBox, unitIco, unitRock, unitCyl6, unitCone5, unitDisc10, q };
}

/* ---------- 1. Trees closer to reference (spruce, birch, broadleaf, rowan + autumn berries) ---------- */

// Multi-tier jagged northern spruce (ель) with drooping feathered boughs & spire tip
function makeSpruceGeo3D(T) {
  const b = makeNatureBatch3D(T);
  const tiers = [
    { y: 2.3, r: 4.5, drop: 1.55, n: 7, boughH: 1.45, tint: 0xd0d6cc },
    { y: 5.0, r: 3.9, drop: 1.38, n: 6, boughH: 1.38, tint: 0xdce2d8 },
    { y: 7.7, r: 3.15, drop: 1.15, n: 6, boughH: 1.30, tint: 0xe8eee4 },
    { y: 10.3, r: 2.35, drop: 0.90, n: 5, boughH: 1.22, tint: 0xf2f6ee },
    { y: 12.6, r: 1.55, drop: 0.62, n: 5, boughH: 1.05, tint: 0xffffff }
  ];
  const eul = new T.Euler();
  const q = new T.Quaternion();
  for (let t = 0; t < tiers.length; t++) {
    const tr = tiers[t];
    // Inner dark bough core cone so silhouette never has hollow gaps
    b.addGeo(b.unitCone5, 0, tr.y + tr.boughH * 0.45, 0, tr.r * 0.70, tr.boughH * 1.9, tr.r * 0.70, tr.tint, null,
      (_wx, _wy, _wz, ny) => 0.74 + ny * 0.22);
    // Individual drooping spruce boughs fanning radially with slight organic jitter
    for (let i = 0; i < tr.n; i++) {
      const ang = (i / tr.n) * Math.PI * 2 + t * 0.72 + ((i * 19 + t * 7) % 5) * 0.06;
      const len = tr.r * (0.94 + ((i + t) % 3) * 0.09);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const bx = ca * len * 0.48, bz = sa * len * 0.48;
      const by = tr.y - tr.drop * 0.34;
      eul.set(0, -ang + Math.PI * 0.5, 0, 'YXZ');
      q.setFromEuler(eul);
      const qPitch = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), 1.18);
      q.multiply(qPitch);
      b.addGeo(b.unitCone5, bx, by, bz, len * 0.34, len * 0.88, len * 0.24, tr.tint, q,
        (_wx, _wy, _wz, ny) => 0.76 + Math.max(-0.2, ny * 0.30));
    }
  }
  // Sharp slender northern spruce spire
  b.addGeo(b.unitCone5, 0, 14.9, 0, 1.05, 3.6, 1.05, 0xffffff, null, (_wx, _wy, _wz, ny) => 0.84 + ny * 0.22);
  return b.finish();
}

// Slender curved white-bark birch trunk with forked upper limbs (UV mapped to makeBirchBarkTex3D)
function makeBirchTrunkGeo3D(T) {
  const b = makeNatureBatch3D(T);
  // Subtle natural lean from root up to crown fork
  b.addSegment(0.0, -0.35, 0.0, 0.16, 3.4, 0.08, 0.48, 0.34, 0xffffff, 7, 0.0, 0.38);
  b.addSegment(0.16, 3.4, 0.08, 0.32, 7.6, 0.02, 0.34, 0.22, 0xffffff, 6, 0.38, 0.78);
  b.addSegment(0.32, 7.6, 0.02, 0.18, 11.4, -0.06, 0.22, 0.10, 0xffffff, 5, 0.78, 1.0);
  // Forked upper white limbs peeking through airy birch foliage
  b.addSegment(0.24, 6.2, 0.05, 1.85, 9.5, 0.85, 0.17, 0.07, 0xf2ece0, 5, 0.55, 0.95);
  b.addSegment(0.28, 7.0, 0.03, -1.55, 10.2, -0.75, 0.15, 0.06, 0xf2ece0, 5, 0.62, 0.96);
  b.addSegment(0.26, 8.2, 0.0, -0.45, 11.2, 1.35, 0.12, 0.05, 0xf2ece0, 5, 0.72, 0.98);
  return b.finish();
}

// Airy cascading multi-cluster birch canopy (never a single heavy sphere!)
function makeBirchCrownGeo3D(T) {
  const b = makeNatureBatch3D(T);
  const puffs = [
    [0.2, 12.6, 0.0, 1.85, 2.15, 1.75, 0xffffff, 0.3],
    [1.6, 10.5, 0.7, 1.95, 2.05, 1.80, 0xf6f0dc, 1.1],
    [-1.5, 10.8, -0.7, 1.85, 1.95, 1.75, 0xf0e8d0, 2.2],
    [-0.5, 11.4, 1.4, 1.75, 1.85, 1.65, 0xfaf5e6, 0.7],
    [0.8, 9.0, -1.4, 1.70, 1.80, 1.60, 0xe8deb8, 1.9],
    [2.1, 8.6, 0.3, 1.45, 1.65, 1.35, 0xe6dcb8, 2.8],
    [-1.9, 8.8, 0.6, 1.50, 1.60, 1.45, 0xe2d8b4, 0.4],
    [0.1, 7.6, 1.6, 1.35, 1.45, 1.30, 0xd8cea8, 1.5],
    [0.0, 14.1, -0.1, 1.25, 1.55, 1.20, 0xffffff, 2.5]
  ];
  for (const [x, y, z, rx, ry, rz, hex, yaw] of puffs) b.addLeafPuff(x, y, z, rx, ry, rz, hex, yaw, 0.18);
  return b.finish();
}

// Painterly multi-cluster broadleaf crown (alder/linden/oak/forest edge — replaces blocky lollipop!)
function makeBroadleafCrownGeo3D(T) {
  const b = makeNatureBatch3D(T);
  const puffs = [
    [0.0, 3.8, 0.0, 3.2, 2.8, 3.1, 0xf4f0e4, 0.2],
    [2.5, 2.4, 0.9, 2.5, 2.1, 2.4, 0xeae4d4, 1.1],
    [-2.4, 2.6, -0.8, 2.6, 2.2, 2.3, 0xe8e2d0, 2.1],
    [0.7, 2.2, -2.4, 2.4, 2.0, 2.3, 0xe2dcc8, 0.8],
    [-0.8, 2.1, 2.3, 2.4, 2.0, 2.2, 0xeee8d8, 1.7],
    [1.6, 4.4, -1.2, 2.1, 1.9, 2.0, 0xffffff, 2.6],
    [-1.4, 4.6, 1.1, 2.0, 1.85, 1.95, 0xfaf6ec, 0.5],
    [0.2, 5.4, 0.1, 1.8, 1.6, 1.75, 0xffffff, 1.3]
  ];
  for (const [x, y, z, rx, ry, rz, hex, yaw] of puffs) b.addLeafPuff(x, y, z, rx, ry, rz, hex, yaw, 0.14);
  return b.finish();
}

// Graceful dark-barked multi-branch rowan tree (рябина)
function makeRowanTrunkGeo3D(T) {
  const b = makeNatureBatch3D(T);
  const bark = 0x5c4b3c, dark = 0x483a2e;
  b.addSegment(0, -0.3, 0, 0.12, 2.8, 0.06, 0.36, 0.24, dark, 6);
  b.addSegment(0.12, 2.8, 0.06, 1.35, 6.2, 0.65, 0.19, 0.08, bark, 5);
  b.addSegment(0.10, 2.6, 0.04, -1.25, 6.4, -0.55, 0.18, 0.08, bark, 5);
  b.addSegment(0.08, 3.0, 0.05, -0.20, 6.8, 1.15, 0.15, 0.07, bark, 5);
  return b.finish();
}

function makeRowanCrownGeo3D(T) {
  const b = makeNatureBatch3D(T);
  const puffs = [
    [0.0, 7.6, 0.1, 2.15, 1.70, 2.05, 0xffffff, 0.4],
    [1.6, 6.4, 0.7, 1.75, 1.35, 1.65, 0xf4e8dc, 1.3],
    [-1.6, 6.5, -0.6, 1.80, 1.40, 1.70, 0xf0e0d2, 2.2],
    [-0.3, 6.7, 1.5, 1.60, 1.30, 1.55, 0xfaf0e4, 0.9],
    [0.7, 6.2, -1.4, 1.55, 1.25, 1.50, 0xe8d6c6, 1.8],
    [0.1, 8.7, 0.0, 1.40, 1.15, 1.35, 0xffffff, 2.7]
  ];
  for (const [x, y, z, rx, ry, rz, hex, yaw] of puffs) b.addLeafPuff(x, y, z, rx, ry, rz, hex, yaw, 0.16);
  return b.finish();
}

// Hanging bright scarlet autumn rowan berry clusters (рябина с ягодами осенью — clear outer clusters!)
function makeRowanBerriesGeo3D(T) {
  const b = makeNatureBatch3D(T);
  const spots = [
    [2.65, 5.75, 1.25], [-2.65, 5.85, -1.05], [-0.45, 5.95, 2.55], [1.25, 5.65, -2.25],
    [1.95, 7.25, -0.95], [-1.85, 7.35, 1.35], [0.75, 8.45, 1.35], [-0.95, 8.15, -1.35],
    [2.85, 6.65, -0.25], [-2.75, 6.75, 0.55], [0.25, 6.25, -2.45], [2.15, 6.15, 1.95],
    [-2.05, 6.45, 1.65], [1.35, 7.75, 1.55], [-1.25, 7.85, -1.45], [0.15, 9.25, 0.55]
  ];
  for (let i = 0; i < spots.length; i++) {
    const [x, y, z] = spots[i];
    const col = i % 3 === 0 ? 0xf2281c : i % 3 === 1 ? 0xd91d16 : 0xf64422;
    // Plump drooping cluster of scarlet rowan berries clearly outside foliage rim
    b.addRockPuff(x, y, z, 0.44, 0.38, 0.44, col, i * 0.7);
    b.addRockPuff(x + 0.24, y - 0.24, z + 0.14, 0.34, 0.32, 0.34, col, i * 1.1);
    b.addRockPuff(x - 0.20, y - 0.28, z - 0.16, 0.32, 0.30, 0.32, col, i * 1.5);
  }
  return b.finish();
}

/* ---------- 2. Ground & Shore Props (shrubs, wildflowers, field stones, puddles, reeds, jetties) ---------- */

// Low organic leafy bush (куст) for fence corners, road verges & clearings
function makeShrubGeo3D(T) {
  const b = makeNatureBatch3D(T);
  // Subtle dark woody twigs at root
  b.addSegment(0, -0.1, 0, 0.4, 0.65, 0.2, 0.10, 0.05, 0x5c4530, 4);
  b.addSegment(0, -0.1, 0, -0.4, 0.60, -0.25, 0.10, 0.05, 0x5c4530, 4);
  const puffs = [
    [0.0, 0.85, 0.0, 1.05, 0.82, 0.98, 0xf2eee2, 0.2],
    [0.72, 0.62, 0.32, 0.76, 0.62, 0.72, 0xe8e4d6, 1.3],
    [-0.68, 0.65, -0.28, 0.78, 0.64, 0.70, 0xe4e0d0, 2.1],
    [0.15, 0.58, -0.66, 0.68, 0.54, 0.66, 0xdedac8, 0.9],
    [-0.22, 0.60, 0.64, 0.70, 0.56, 0.65, 0xede8dc, 1.8]
  ];
  for (const [x, y, z, rx, ry, rz, hex, yaw] of puffs) b.addLeafPuff(x, y, z, rx, ry, rz, hex, yaw, 0.12);
  return b.finish();
}

// Lush meadow grass & wildflower cluster (трава и полевые цветы)
function makeWildflowerTuftGeo3D(T) {
  const b = makeNatureBatch3D(T);
  // 8 curving grass blades fanning outward from root (white/light neutral so instanceColor + blossom hue reads nicely)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + (i % 2) * 0.22;
    const r = 0.25 + (i % 3) * 0.14;
    const h = 0.72 + (i % 3) * 0.26;
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
    const tx = Math.cos(a) * (r + 0.42), tz = Math.sin(a) * (r + 0.42);
    b.addSegment(bx, -0.08, bz, tx, h, tz, 0.075, 0.025, i % 2 === 0 ? 0x9cb462 : 0x7e9a4c, 4);
    // Tiny wildflower blossoms on alternate tall stems (chamomile cream, buttercup gold, meadow white)
    if (i % 2 === 0) {
      const fCol = i === 0 ? 0xfff8e4 : i === 2 ? 0xf6ce4c : i === 4 ? 0xf4eee0 : 0xa6bee8;
      b.addLeafPuff(tx, h + 0.08, tz, 0.16, 0.09, 0.16, fCol, a);
    }
  }
  return b.finish();
}

// Field stone & mossy pebble cluster (камни у троп, плетней, берега)
function makeStoneClusterGeo3D(T) {
  const b = makeNatureBatch3D(T);
  b.addRockPuff(0.0, 0.26, 0.0, 0.92, 0.48, 0.74, 0xe8e4dc, 0.3, 0.08);
  b.addRockPuff(0.95, 0.18, 0.44, 0.56, 0.34, 0.48, 0xdad6ce, 1.4, -0.06);
  b.addRockPuff(-0.78, 0.16, 0.48, 0.46, 0.26, 0.40, 0xc8c6bc, 2.2, 0.05);
  return b.finish();
}

// Rainwater puddle nestled in muddy ruts & gates (грязь и лужи по погоде)
function makeRainPuddleGeo3D(T) {
  const b = makeNatureBatch3D(T);
  // Several uneven pools in a rut, with two broken slivers of sky.
  b.addGeo(b.unitDisc10, -0.36, 0.02, 0.0, 1.64, 0.09, 0.74, 0x756552, null);
  b.addGeo(b.unitDisc10, 1.14, 0.03, 0.21, 0.95, 0.08, 0.58, 0x706256, null);
  b.addGeo(b.unitDisc10, -0.27, 0.071, 0.0, 1.38, 0.032, 0.53, 0x809598, null);
  b.addGeo(b.unitDisc10, 1.12, 0.074, 0.18, 0.76, 0.036, 0.42, 0x889d9f, null);
  b.addGeo(b.unitDisc10, -0.56, 0.10, -0.14, 0.56, 0.016, 0.086, 0xd6ddd7, null);
  b.addGeo(b.unitDisc10, 1.15, 0.11, 0.27, 0.34, 0.016, 0.075, 0xc9dfda, null);
  return b.finish();
}

// Lush riverbank & shore reed/cattail clump (тростник и рогоз)
function makeShoreReedGeo3D(T) {
  const b = makeNatureBatch3D(T);
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2 + (i % 3) * 0.21;
    const rad = 0.26 + (i % 4) * 0.34;
    const h = 2.65 + (i % 4) * 0.68;
    const lean = 0.36 + (i % 3) * 0.24;
    const bx = Math.cos(a) * rad, bz = Math.sin(a) * rad;
    const tx = bx + Math.cos(a) * lean, tz = bz + Math.sin(a) * lean;
    const stemCol = i % 3 === 0 ? 0xcad29e : 0xa6ba7e;
    b.addSegment(bx, -0.45, bz, tx, h, tz, 0.085, 0.032, stemCol, 4);
    // Dark velvet-brown cattail head (рогоз) on 4 tall stalks
    if (i === 1 || i === 4 || i === 7 || i === 10) {
      const cx0 = bx + (tx - bx) * 0.72, cy0 = h * 0.72, cz0 = bz + (tz - bz) * 0.72;
      const cx1 = bx + (tx - bx) * 0.91, cy1 = h * 0.91, cz1 = bz + (tz - bz) * 0.91;
      b.addSegment(cx0, cy0, cz0, cx1, cy1, cz1, 0.18, 0.18, 0x462d1c, 5);
    }
  }
  return b.finish();
}

// Weathered timber wooden fishing jetty / duckboard (мостки у берега, local +Z points into water)
function makeWoodenJettyGeo3D(T) {
  const b = makeNatureBatch3D(T);
  const dark = 0x563922, plankA = 0x9b6e44, plankB = 0x865b36, pale = 0xb88b5a;
  // Two longitudinal stringer beams from bank (z=-1.5) out into shallow water (z=+8.6)
  for (const x of [-1.15, 1.15]) {
    b.addGeo(b.unitBox, x, 0.55, 3.55, 0.26, 0.24, 10.2, dark, null);
  }
  // Driven oak pilings into the lake/river/sea bed
  for (const z of [-0.4, 2.8, 5.8, 8.2]) {
    for (const x of [-1.22, 1.22]) {
      const top = z > 7.5 ? 1.55 : 0.75;
      const h = top + 3.6;
      b.addGeo(b.unitCyl6, x, top - h * 0.5, z, 0.19, h, 0.19, dark, null);
    }
  }
  // Uneven hand-hewn cross planks (rough early-medieval duckboard)
  for (let i = 0; i < 13; i++) {
    const z = -1.2 + i * 0.78;
    const w = 2.95 + ((i * 7) % 3 - 1) * 0.14;
    const col = i % 3 === 0 ? plankA : i % 3 === 1 ? plankB : pale;
    b.addGeo(b.unitBox, ((i % 3) - 1) * 0.05, 0.76 + (i % 2) * 0.02, z, w, 0.14, 0.62, col, null);
  }
  // Mooring cross-bar & small fish tub at landward end
  b.addGeo(b.unitBox, 0, 1.28, 8.2, 2.7, 0.16, 0.18, plankB, null);
  b.addGeo(b.unitCyl6, -0.82, 1.24, 0.2, 0.42, 0.82, 0.42, pale, null);
  return b.finish();
}

/* ---------- 3. Pool initialization ---------- */

function initNatureG6Pools3D(T, scene, kit, isMob) {
  const mkMat = (opts, rough = 0.90) => isMob
    ? new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, ...opts })
    : new T.MeshStandardMaterial({ color: 0xffffff, roughness: rough, metalness: 0.0, envMapIntensity: 0.34, vertexColors: true, ...opts });

  const mkPoolMesh = (geo, mat, cap, cast, recv, maxDist, minLod) => {
    const m = new T.InstancedMesh(geo, mat, cap);
    m.count = 0;
    m.frustumCulled = false;
    m.castShadow = cast;
    m.receiveShadow = recv;
    m.userData.g6MaxDist = maxDist;
    m.userData.g6MinLod = minLod;
    m.userData.fullCount = 0;
    scene.add(m);
    return m;
  };

  const birchBarkTex = makeBirchBarkTex3D(T);
  const birchTrunkMat = mkMat({ map: birchBarkTex }, 0.88);
  const birchCrownMat = mkMat({}, 0.91);
  const rowanTrunkMat = mkMat({}, 0.92);
  const rowanCrownMat = mkMat({}, 0.91);
  const rowanBerryMat = mkMat({}, 0.72);
  const shrubMat = mkMat({}, 0.92);
  const flowerMat = mkMat({}, 0.93);
  const stoneMat = mkMat({}, 0.86);
  const puddleMat = isMob
    ? new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true })
    : new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.18, metalness: 0.14, envMapIntensity: 0.95 });
  puddleMat.transparent = true;
  puddleMat.depthWrite = false;
  const reedMat = mkMat({}, 0.92);
  const jettyMat = mkMat({}, 0.89);

  if (kit?.applySnowShader) {
    kit.applySnowShader(birchCrownMat, 0.56, 0.12, 4.0, 13.0, 0.95, true);
    kit.applySnowShader(rowanCrownMat, 0.58, 0.10, 3.0, 8.5, 0.92, true);
    kit.applySnowShader(shrubMat, 0.64, 0.05, 0.0, 1.2, 1.05, true);
    kit.applySnowShader(stoneMat, 0.68);
    kit.applySnowShader(jettyMat, 0.82);
  }
  if (kit?.applyWindShader) {
    kit.applyWindShader(flowerMat, 0.18, 0.04, 0.85, 1.35, false);
    kit.applyWindShader(reedMat, 0.34, 0.08, 2.4, 1.28, false);
    kit.applyWindShader(rowanBerryMat, 0.10, 3.0, 8.5, 0.92, false);
  }

  return {
    birchBarkTex,
    birchTrunks: mkPoolMesh(makeBirchTrunkGeo3D(T), birchTrunkMat, 1400, true, false, 0, 0),
    birchCrowns: mkPoolMesh(makeBirchCrownGeo3D(T), birchCrownMat, 1400, true, true, 0, 0),
    rowanTrunks: mkPoolMesh(makeRowanTrunkGeo3D(T), rowanTrunkMat, 600, true, false, 780, 1),
    rowanCrowns: mkPoolMesh(makeRowanCrownGeo3D(T), rowanCrownMat, 600, true, true, 780, 1),
    rowanBerries: mkPoolMesh(makeRowanBerriesGeo3D(T), rowanBerryMat, 600, false, false, 290, 2),
    shrubs: mkPoolMesh(makeShrubGeo3D(T), shrubMat, 2400, false, true, 360, 1),
    flowers: mkPoolMesh(makeWildflowerTuftGeo3D(T), flowerMat, 3600, false, true, 245, 2),
    stones: mkPoolMesh(makeStoneClusterGeo3D(T), stoneMat, 1600, false, true, 260, 2),
    puddles: mkPoolMesh(makeRainPuddleGeo3D(T), puddleMat, 900, false, true, 240, 2),
    shoreReeds: mkPoolMesh(makeShoreReedGeo3D(T), reedMat, 2200, false, true, 420, 1),
    jetties: mkPoolMesh(makeWoodenJettyGeo3D(T), jettyMat, 64, true, true, 620, 1),
    weatherKey: '',
    shoreKey: '',
    riverMoorings: []
  };
}

function commitG6Pool(m, count, lod) {
  m.userData.fullCount = count;
  const okLod = (lod ?? 2) >= (m.userData.g6MinLod ?? 0);
  m.count = okLod ? count : 0;
  m.visible = m.count > 0;
  if (count > 0) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
}

/* ---------- 4. Honest Shoreline Jetties & River/Shore Mooring Spots (strictly from g.fboats) ---------- */

function findNearestBankSpot3D(W0, ox, oz, maxR = 135) {
  if (!W0 || !W0.ter) return null;
  const cx = Math.floor(ox / 20), cz = Math.floor(oz / 20);
  const rad = Math.ceil(maxR / 20);
  let best = null, bestD = maxR;
  for (let dz = -rad; dz <= rad; dz++) {
    for (let dx = -rad; dx <= rad; dx++) {
      const ix = cx + dx, iz = cz + dz;
      if (ix < 1 || ix >= 49 || iz < 1 || iz >= 49) continue;
      const t = W0.ter[iz * 50 + ix];
      if (t === 's' || t === 'w') continue;
      // Must touch a river ('w') or sea ('s') cell
      let wDirX = 0, wDirZ = 0, wCnt = 0;
      for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nt = W0.ter[(iz + nz) * 50 + (ix + nx)];
        if (nt === 'w' || nt === 's') { wDirX += nx; wDirZ += nz; wCnt++; }
      }
      if (!wCnt) continue;
      const bx = ix * 20 + 10, bz = iz * 20 + 10;
      const d = Math.hypot(bx - ox, bz - oz);
      if (d < bestD) {
        const len = Math.hypot(wDirX, wDirZ) || 1;
        bestD = d;
        best = { x: bx, y: bz, dx: wDirX / len, dy: wDirZ / len };
      }
    }
  }
  return best;
}

// Walk along water direction to find the exact waterline where gh(x,z) crosses WATER_Y + 0.35
function snapJettyToWaterline3D(x, z, dx, dz) {
  let bx = x, bz = z;
  for (let step = -14; step <= 20; step += 1.5) {
    const tx = x + dx * step, tz = z + dz * step;
    if (tx < 6 || tx > 994 || tz < 6 || tz > 994) continue;
    const h = gh(tx, tz);
    const hNext = gh(tx + dx * 3.5, tz + dz * 3.5);
    if (h >= WATER_Y + 0.15 && h <= WATER_Y + 2.2 && hNext < WATER_Y + 0.1) {
      bx = tx; bz = tz;
      break;
    }
  }
  return { x: bx, z: bz };
}

/* ---------- 5. Static Nature Builder (rowans, shrubs, wildflowers, field stones, shore reeds/rocks, jetties) ---------- */

function buildNatureG6Static3D(W0, season, clearGap) {
  const g6 = V3.g6;
  if (!g6 || !W0) return;
  const winter = season === 0, spring = season === 1, autumn = season === 3;
  const lod = V3.lod ?? 2;
  const col = new THREE.Color();

  // Keep track of jetty/pier positions so reeds & boulders leave a clear boat channel
  const boatClear = [];
  for (const g of W0.groups || []) {
    if (!g.home) continue;
    for (const b of publicBuildsOf(g)) {
      if (b.kind === 'pier' && b.state !== 'ruin' && b.state !== 'burned') boatClear.push({ x: b.x, z: b.y, r: 12 });
    }
    const sea = typeof SIM.seaFishingView === 'function' ? SIM.seaFishingView(W0, g.id) : null;
    if (sea?.launch) boatClear.push({ x: sea.launch.x, z: sea.launch.y, r: (g.fboats || 0) >= 5 ? 19 : 13 });
  }
  const nearLaunch = (x, z) => boatClear.some(c => Math.hypot(x - c.x, z - c.z) < c.r);

  // A. Wooden fishing jetties (мостки) strictly for villages with fboats > 0 that lack a full pier
  let ji = 0;
  g6.riverMoorings = [];
  for (const g of W0.groups || []) {
    if (g.dead || !g.home || !(g.fboats > 0) || ji >= 64) continue;
    const sea = typeof SIM.seaFishingView === 'function' ? SIM.seaFishingView(W0, g.id) : null;
    if (sea?.launch) {
      if (!sea.launch.pier) {
        const dir = typeof seaWaterDir === 'function' ? seaWaterDir(W0, sea.launch) : { x: 1, y: 0 };
        const sn = snapJettyToWaterline3D(sea.launch.x, sea.launch.y, dir.x, dir.y);
        const yaw = Math.atan2(dir.x, dir.y); // local +Z faces water
        setInst3(g6.jetties, ji, sn.x, WATER_Y + 0.15, sn.z, 1.0, 1.0, 1.0, yaw);
        col.setHex(0xffffff);
        g6.jetties.setColorAt(ji++, col);
        boatClear.push({ x: sn.x, z: sn.z, r: 10 });
      }
    } else {
      // River/inland fishing village with fboats > 0: place honest bank jetty if water is close
      const bank = findNearestBankSpot3D(W0, g.home.x, g.home.y, 130);
      if (bank) {
        const sn = snapJettyToWaterline3D(bank.x, bank.y, bank.dx, bank.dy);
        const yaw = Math.atan2(bank.dx, bank.dy);
        setInst3(g6.jetties, ji, sn.x, WATER_Y + 0.15, sn.z, 0.92, 0.95, 0.92, yaw);
        col.setHex(0xffffff);
        g6.jetties.setColorAt(ji++, col);
        boatClear.push({ x: sn.x, z: sn.z, r: 10 });
        g6.riverMoorings.push({ g, x: sn.x, y: sn.z, dx: bank.dx, dy: bank.dy, count: Math.min(6, g.fboats) });
      }
    }
  }
  commitG6Pool(g6.jetties, ji, lod);

  // B. Rowan trees (рябина с ягодами осенью) along village clearings & riverbanks/shores
  let rti = 0, rci = 0, rbi = 0;
  const rowanCrownPal = winter
    ? [0x7e8a8e, 0x8d989c]
    : autumn
      ? [0xc66d2e, 0xb85b28, 0xd48436, 0xa85026]
      : spring
        ? [0x6e9c4a, 0x7ea854, 0x90b464]
        : [0x54803c, 0x628c46, 0x4b7436];
  const usedRowan = [];
  for (const g of W0.groups || []) {
    if (g.dead || !g.home || rti >= 580) continue;
    const h0x = g.home.x, h0z = g.home.y;
    const nCandidates = Math.min(18, 6 + Math.floor((g.houses?.length || 2) * 0.65));
    for (let k = 0; k < nCandidates && rti < 580; k++) {
      const hh = ((g.id * 73856093) ^ ((k + 1) * 19349663)) >>> 0;
      const ang = ((hh % 628) / 100);
      const rad = 22 + ((hh >>> 10) % 42);
      const x = h0x + Math.cos(ang) * rad, z = h0z + Math.sin(ang) * rad;
      if (x < 14 || x > 986 || z < 14 || z > 986) continue;
      const y = gh(x, z);
      if (y < WATER_Y + 1.4 || y > 26) continue;
      const gap = clearGap(x, z, 2.2);
      if (gap < 0.8 || gap > 24) continue;
      if (isPointInsideOtherBuilding3D(x, z, null, 2.8)) continue;
      if (usedRowan.some(p => Math.hypot(p.x - x, p.z - z) < 13)) continue;
      usedRowan.push({ x, z });
      const s = 0.84 + ((hh >>> 18) % 6) * 0.065;
      const yaw = (hh % 628) / 100;
      setInst3(g6.rowanTrunks, rti, x, y, z, s, s, s, yaw);
      col.setHex(0xffffff);
      g6.rowanTrunks.setColorAt(rti++, col);
      if (!winter) {
        setInst3(g6.rowanCrowns, rci, x, y, z, s, s * (0.94 + ((hh >>> 22) % 3) * 0.06), s, yaw);
        col.setHex(rowanCrownPal[(hh >>> 4) % rowanCrownPal.length]);
        if (!C.dark) col.offsetHSL(0, 0.02, 0.03);
        g6.rowanCrowns.setColorAt(rci++, col);
      }
      // Bright scarlet berry clusters visible ONLY in autumn (рябина с ягодами осенью!)
      if (autumn && rbi < 600) {
        setInst3(g6.rowanBerries, rbi, x, y, z, s, s, s, yaw);
        col.setHex(0xffffff);
        g6.rowanBerries.setColorAt(rbi++, col);
      }
    }
  }
  commitG6Pool(g6.rowanTrunks, rti, lod);
  commitG6Pool(g6.rowanCrowns, rci, lod);
  commitG6Pool(g6.rowanBerries, rbi, lod);

  // C. Leafy village & verge shrubs (кусты), wildflowers (полевые цветы), and field stones (камни)
  let shI = 0, flI = 0, stI = 0;
  const shrubPal = winter
    ? [0x6e7b79, 0x7d8a88, 0x5f6d6b]
    : autumn
      ? [0x8c7b38, 0xa87132, 0x6f7438, 0x9c5a2c, 0x5c6d3a]
      : spring
        ? [0x5d8d42, 0x6f9e4e, 0x4f7d38, 0x7eab56]
        : [0x4c7838, 0x5c8842, 0x3f6830, 0x669048];
  const flowerPal = autumn
    ? [0xd0a24c, 0xb8863c, 0xc49448, 0x9c8844]
    : spring
      ? [0xffffff, 0xf6f8e8, 0xe8f4dc, 0xfdf4d8]
      : [0xf6f2dc, 0xeef4d8, 0xfceec4, 0xe2ecd8];
  const stonePal = [0x928e84, 0x848278, 0x7b7e72, 0x9e9788, 0x74766c];

  // C1. Tuck shrubs, wildflowers & field stones naturally along village fence exteriors, lane verges & commons
  for (const g of W0.groups || []) {
    if (g.dead || !g.home) continue;
    // Outer corners of yard fences (softens straight wattle lines into lush ground like 01-explore-clean.jpg!)
    for (const h of g.houses || []) {
      if (h.ruined) continue;
      const lay = typeof visualYard3D === 'function' ? visualYard3D(h) : null;
      const fence = lay?.fence;
      if (!fence || fence.length < 3) continue;
      const gate = lay.gate;
      for (let i = 0; i < fence.length; i++) {
        const p = fence[i], q0 = fence[(i + 1) % fence.length];
        const hh = Math.abs(Math.round(p.x * 37 + p.y * 53 + i * 97)) >>> 0;
        const dx = q0.x - p.x, dz = q0.y - p.y, len = Math.hypot(dx, dz);
        if (len < 2.2) continue;
        // Outward normal from house center
        let nx = -dz / len, nz = dx / len;
        if ((p.x - h.x) * nx + (p.y - h.y) * nz < 0) { nx = -nx; nz = -nz; }
        // Corner bush
        if (shI < 2400 && (hh % 3) !== 0) {
          const sx = p.x + nx * 1.15, sz = p.y + nz * 1.15;
          if (!gate || Math.hypot(sx - gate.x, sz - gate.y) > 3.6) {
            const sy = gh(sx, sz);
            if (sy > WATER_Y + 0.7 && !isPointInsideOtherBuilding3D(sx, sz, null, 0.9)) {
              const sc = 0.78 + (hh % 5) * 0.14;
              setInst3(g6.shrubs, shI, sx, sy - 0.05, sz, sc, sc * (0.82 + ((hh >>> 4) % 4) * 0.10), sc, (hh % 628) / 100);
              col.setHex(shrubPal[(hh >>> 6) % shrubPal.length]);
              g6.shrubs.setColorAt(shI++, col);
            }
          }
        }
        // Wildflowers & occasional field stone along fence side
        const mx = (p.x + q0.x) * 0.5 + nx * 1.35, mz = (p.y + q0.y) * 0.5 + nz * 1.35;
        if (!gate || Math.hypot(mx - gate.x, mz - gate.y) > 3.4) {
          const my = gh(mx, mz);
          if (my > WATER_Y + 0.7 && !isPointInsideOtherBuilding3D(mx, mz, null, 0.7)) {
            if (!winter && flI < 3600) {
              const sc = 0.85 + ((hh >>> 3) % 5) * 0.13;
              setInst3(g6.flowers, flI, mx, my, mz, sc, sc, sc, (hh % 628) / 100);
              col.setHex(flowerPal[(hh >>> 8) % flowerPal.length]);
              g6.flowers.setColorAt(flI++, col);
            }
            if (stI < 1600 && (hh % 5) === 0) {
              const sc = 0.55 + ((hh >>> 7) % 4) * 0.15;
              setInst3(g6.stones, stI, mx + nx * 0.65, my - 0.04, mz + nz * 0.65, sc, sc * 0.85, sc, (hh % 628) / 100);
              col.setHex(stonePal[(hh >>> 11) % stonePal.length]);
              g6.stones.setColorAt(stI++, col);
            }
          }
        }
      }
    }

    // Verge wildflowers, stones & occasional low bushes along village lanes (outside road center!)
    const pg = typeof SIM.planGeometry === 'function' ? SIM.planGeometry(W0, g) : null;
    for (const path of pg?.paths || []) {
      if (path.kind === 'yard' || !path.points || path.points.length < 2) continue;
      const halfW = (path.width || 4.6) * 0.68;
      for (let i = 0; i < path.points.length - 1; i++) {
        const a = path.points[i], b0 = path.points[i + 1];
        const dx = b0.x - a.x, dz = b0.y - a.y, len = Math.hypot(dx, dz);
        if (len < 3.0) continue;
        const nx = -dz / len, nz = dx / len;
        const steps = Math.min(8, Math.max(2, Math.floor(len / 5.2)));
        for (let k = 0; k < steps; k++) {
          const hh = Math.abs(Math.round((a.x + k * 9.3) * 41 + (a.y + i * 13.7) * 29)) >>> 0;
          const u = (k + 0.35 + ((hh % 5) * 0.08)) / steps;
          const side = (hh & 1) ? 1 : -1;
          const off = halfW + 1.1 + ((hh >>> 3) % 5) * 0.55;
          const x = a.x + dx * u + nx * side * off;
          const z = a.y + dz * u + nz * side * off;
          const y = gh(x, z);
          if (y < WATER_Y + 0.8 || isPointInsideOtherBuilding3D(x, z, null, 0.9)) continue;
          if (!winter && flI < 3600) {
            const sc = 0.88 + ((hh >>> 5) % 5) * 0.14;
            setInst3(g6.flowers, flI, x, y, z, sc, sc, sc, (hh % 628) / 100);
            col.setHex(flowerPal[(hh >>> 9) % flowerPal.length]);
            g6.flowers.setColorAt(flI++, col);
          }
          if (stI < 1600 && (hh % 4) === 0) {
            const sc = 0.52 + ((hh >>> 8) % 5) * 0.14;
            setInst3(g6.stones, stI, x + nx * side * 0.7, y - 0.04, z + nz * side * 0.7, sc, sc * 0.80, sc, (hh % 628) / 100);
            col.setHex(stonePal[(hh >>> 12) % stonePal.length]);
            g6.stones.setColorAt(stI++, col);
          }
          if (shI < 2400 && (hh % 7) === 0 && clearGap(x, z, 1.4) >= 0) {
            const sc = 0.72 + ((hh >>> 10) % 4) * 0.16;
            setInst3(g6.shrubs, shI, x + nx * side * 1.1, y - 0.04, z + nz * side * 1.1, sc, sc * 0.88, sc, (hh % 628) / 100);
            col.setHex(shrubPal[(hh >>> 14) % shrubPal.length]);
            g6.shrubs.setColorAt(shI++, col);
          }
        }
      }
    }
  }

  // C2. Open meadow wildflowers, grassy tussocks, scattered field stones & clearing-edge bushes across island
  for (let c = 0; c < 2500; c++) {
    const t0 = W0.ter[c];
    if (t0 === 's' || t0 === 'w') continue;
    const ci = c % 50, cj = Math.floor(c / 50);
    const hh = (c * 2654435761 + 1013904223) >>> 0;
    // Meadow wildflowers in clear grass/plain cells
    if (!winter && flI < 3600 && (t0 === 'p' || t0 === 'r' || t0 === 'g')) {
      const nF = (hh % 2) + 1;
      for (let k = 0; k < nF && flI < 3600; k++) {
        const h2 = (hh ^ ((k + 1) * 1597334677)) >>> 0;
        const x = ci * 20 + 2 + (h2 % 16), z = cj * 20 + 2 + ((h2 >>> 8) % 16);
        const y = gh(x, z);
        if (y < WATER_Y + 1.2 || y > 26) continue;
        const sl = Math.hypot(gh(x + 2, z) - gh(x - 2, z), gh(x, z + 2) - gh(x, z - 2)) / 4;
        if (sl > 0.30 || isPointInsideOtherBuilding3D(x, z, null, 1.2)) continue;
        const sc = 0.85 + ((h2 >>> 16) % 5) * 0.14;
        setInst3(g6.flowers, flI, x, y, z, sc, sc, sc, (h2 % 628) / 100);
        col.setHex(flowerPal[(h2 >>> 4) % flowerPal.length]);
        g6.flowers.setColorAt(flI++, col);
      }
    }
    // Natural bushes along clearings, meadow edges & hillsides
    if (shI < 2400 && (hh % 3) === 0) {
      const x = ci * 20 + 3 + (hh % 14), z = cj * 20 + 3 + ((hh >>> 8) % 14);
      const y = gh(x, z);
      if (y > WATER_Y + 1.5 && y < 28 && clearGap(x, z, 0.8) >= 0) {
        const sc = 0.82 + ((hh >>> 14) % 5) * 0.18;
        setInst3(g6.shrubs, shI, x, y - 0.05, z, sc, sc * 0.88, sc, (hh % 628) / 100);
        col.setHex(shrubPal[(hh >>> 18) % shrubPal.length]);
        g6.shrubs.setColorAt(shI++, col);
      }
    }
    // Scattered mossy field stones & shore pebbles
    if (stI < 1600 && (hh % 4) === 0) {
      const x = ci * 20 + 3 + ((hh >>> 4) % 14), z = cj * 20 + 3 + ((hh >>> 12) % 14);
      const y = gh(x, z);
      if (y > WATER_Y + 0.15 && y < 30 && !isPointInsideOtherBuilding3D(x, z, null, 1.5) && !nearLaunch(x, z)) {
        const nearWater = y < WATER_Y + 2.4;
        const sc = (nearWater ? 0.92 : 0.62) + ((hh >>> 18) % 5) * 0.18;
        setInst3(g6.stones, stI, x, y - 0.08, z, sc * 1.12, sc * 0.78, sc, (hh % 628) / 100);
        col.setHex(nearWater ? 0x6f756a : stonePal[(hh >>> 22) % stonePal.length]);
        g6.stones.setColorAt(stI++, col);
      }
    }
  }

  commitG6Pool(g6.shrubs, shI, lod);
  commitG6Pool(g6.flowers, flI, lod);
  commitG6Pool(g6.stones, stI, lod);

  // D. Shoreline & riverbank reeds + cattails (тростник у воды) + wet waterline rocks (камни)
  // Trace exact waterline contour gh(x,z) === WATER_Y + 0.15 between land and adjacent water cells!
  let rdI = 0;
  const reedPal = winter
    ? [0x9a947c, 0x8a846e]
    : autumn
      ? [0xc8a450, 0xb69044, 0x9e8c46]
      : spring
        ? [0x78ad4e, 0x8ebc5e, 0x669844]
        : [0x689a46, 0x7caa54, 0x58883c];

  for (let c = 0; c < 2500 && rdI < 2200; c++) {
    const t0 = W0.ter[c];
    if (t0 === 's' || t0 === 'w') continue;
    const ci = c % 50, cj = Math.floor(c / 50);
    const dirs = [];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = ci + dx, nz = cj + dz;
      if (nx < 0 || nx >= 50 || nz < 0 || nz >= 50) continue;
      const nt = W0.ter[nz * 50 + nx];
      if (nt === 's' || nt === 'w') dirs.push([dx, dz]);
    }
    if (!dirs.length && t0 !== 'm') continue;
    const hh = (c * 2246822519 + 3266489917) >>> 0;

    for (let dIdx = 0; dIdx < dirs.length && rdI < 2200; dIdx++) {
      const [dx, dz] = dirs[dIdx];
      const px = -dz, pz = dx; // tangent along the coast edge
      // Place 4 organic reed/rock spots along this 20-unit coastal span by walking to exact waterline!
      for (let k = 0; k < 4 && rdI < 2200; k++) {
        const h2 = (hh ^ ((dIdx * 7 + k + 1) * 1664525)) >>> 0;
        const along = -8.2 + k * 5.4 + (((h2 % 7) - 3) * 0.55);
        const cx0 = ci * 20 + 10 + px * along;
        const cz0 = cj * 20 + 10 + pz * along;
        // March from land center toward water cell to locate exact gh === WATER_Y + 0.12
        let wx = -1, wz = -1, wy = WATER_Y;
        for (let step = 0; step <= 26; step += 1.2) {
          const tx = cx0 + dx * step, tz = cz0 + dz * step;
          if (tx < 6 || tx > 994 || tz < 6 || tz > 994) break;
          const h = gh(tx, tz);
          if (h <= WATER_Y + 0.55) {
            wx = tx; wz = tz; wy = h;
            break;
          }
        }
        if (wx < 0 || wy < WATER_Y - 0.65) continue;
        if (nearLaunch(wx, wz) || isPointInsideOtherBuilding3D(wx, wz, null, 1.4)) continue;
        // Small natural coves/gaps (~20% open sand)
        if ((h2 % 5) === 0) {
          // Leave open sand, drop a mossy wet boulder cluster near the water!
          if (stI < 1600) {
            const rsc = 1.15 + ((h2 >>> 16) % 5) * 0.24;
            setInst3(g6.stones, stI, wx - dx * 0.8, Math.max(WATER_Y - 0.25, wy - 0.08), wz - dz * 0.8, rsc * 1.22, rsc * 0.86, rsc, (h2 % 628) / 100);
            col.setHex(0x6e756b);
            g6.stones.setColorAt(stI++, col);
          }
          continue;
        }
        const sc = 0.92 + ((h2 >>> 18) % 6) * 0.14;
        setInst3(g6.shoreReeds, rdI, wx, Math.max(WATER_Y - 0.22, wy - 0.05), wz, sc, sc * (0.92 + ((h2 >>> 22) % 4) * 0.12), sc, (h2 % 628) / 100);
        col.setHex(reedPal[(h2 >>> 5) % reedPal.length]);
        g6.shoreReeds.setColorAt(rdI++, col);
        // Second smaller companion reed tuft slightly shoreward for natural reed-bed depth
        if (rdI < 2200 && (h2 % 2) === 0) {
          const sx = wx - dx * 1.6 + px * 0.9, sz = wz - dz * 1.6 + pz * 0.9;
          const sy = gh(sx, sz);
          if (sy >= WATER_Y - 0.25 && sy <= WATER_Y + 1.8 && !nearLaunch(sx, sz)) {
            const sc2 = sc * 0.78;
            setInst3(g6.shoreReeds, rdI, sx, sy - 0.04, sz, sc2, sc2, sc2, ((h2 + 199) % 628) / 100);
            col.setHex(reedPal[((h2 >>> 5) + 1) % reedPal.length]);
            g6.shoreReeds.setColorAt(rdI++, col);
          }
        }
        // Pair mossy shore stones tucked beside reed beds
        if (stI < 1600 && (h2 % 3) === 1) {
          const bx = wx - dx * 1.1 + px * 1.4, bz = wz - dz * 1.1 + pz * 1.4;
          const by = gh(bx, bz);
          if (by > WATER_Y - 0.45 && by < WATER_Y + 1.8 && !nearLaunch(bx, bz)) {
            const rsc = 1.05 + ((h2 >>> 20) % 5) * 0.24;
            setInst3(g6.stones, stI, bx, by - 0.10, bz, rsc * 1.20, rsc * 0.85, rsc * 0.95, (h2 % 628) / 100);
            col.setHex(0x6d746a);
            g6.stones.setColorAt(stI++, col);
          }
        }
      }
    }
  }
  commitG6Pool(g6.shoreReeds, rdI, lod);
  commitG6Pool(g6.stones, stI, lod);
}

/* ---------- 6. Weather-Driven Mud & Puddles (лужи по погоде: only in rain/storm, non-winter) ---------- */

function updateNatureG6Weather3D(W0, season) {
  const g6 = V3.g6;
  if (!g6 || !W0) return;
  const lod = V3.lod ?? 2;
  // Continuous opacity avoids flashing the entire street on a wet day.
  const wet = season !== 0 && V3.air.wet > 0.15;
  g6.puddles.material.opacity = Math.min(0.63, Math.max(0, V3.air.wet - 0.15));
  const key = `${W0.seed}|${wet ? 1 : 0}|${lod}|${V3.objBuilds || 0}|${V3.padKey || ''}`;
  if (key === g6.weatherKey) return;
  g6.weatherKey = key;

  if (!wet || lod < 2) {
    commitG6Pool(g6.puddles, 0, lod);
    return;
  }

  let pi = 0;
  const col = new THREE.Color(0xffffff);
  const flatEnough = (x, z) => {
    const y = gh(x, z);
    if (y < WATER_Y + 0.65) return false;
    return Math.abs(gh(x + 1.5, z) - gh(x - 1.5, z)) < 0.42 && Math.abs(gh(x, z + 1.5) - gh(x, z - 1.5)) < 0.42;
  };

  for (const g of W0.groups || []) {
    if (g.dead || !g.home || pi >= 900) continue;
    const pg = typeof SIM.planGeometry === 'function' ? SIM.planGeometry(W0, g) : null;

    // 1. Puddles sitting directly in worn village street ruts & lane junctions
    for (const path of pg?.paths || []) {
      if (path.kind === 'yard' || !path.points || path.points.length < 2) continue;
      for (let i = 0; i < path.points.length - 1 && pi < 900; i++) {
        const a = path.points[i], b0 = path.points[i + 1];
        const dx = b0.x - a.x, dz = b0.y - a.y, len = Math.hypot(dx, dz);
        if (len < 3.0) continue;
        const ang = Math.atan2(dz, dx);
        const nx = -dz / len, nz = dx / len;
        const nP = Math.min(5, Math.max(1, Math.floor(len / 7.5)));
        for (let k = 0; k < nP && pi < 900; k++) {
          const hh = Math.abs(Math.round((a.x + k * 7.1) * 53 + (a.y + i * 11.3) * 37)) >>> 0;
          if ((hh % 4) === 0) continue;
          const u = (k + 0.38 + (hh % 3) * 0.14) / nP;
          const rutSide = ((hh & 1) ? 1 : -1) * (path.width || 4.8) * 0.16;
          const x = a.x + dx * u + nx * rutSide;
          const z = a.y + dz * u + nz * rutSide;
          if (!flatEnough(x, z) || isPointInsideOtherBuilding3D(x, z, null, 1.3)) continue;
          const sx = 0.66 + ((hh >>> 4) % 5) * 0.15;
          const sz = 0.82 + ((hh >>> 8) % 4) * 0.15;
          setInst3(g6.puddles, pi, x, gh(x, z) + 0.03, z, sx, 1.0, sz, -ang + (((hh >>> 12) % 5) - 2) * 0.08);
          g6.puddles.setColorAt(pi++, col);
        }
      }
    }

    // 2. Rainwater puddles around village wells, commons & busy yard gates
    for (const b of publicBuildsOf(g)) {
      if (pi >= 900 || b.state === 'ruin' || b.state === 'burned') continue;
      if (b.kind === 'well' || b.kind === 'granary' || b.kind === 'tavern') {
        for (const [ox, oz] of [[4.2, 2.2], [-3.8, 3.2], [1.4, -4.4]]) {
          if (pi >= 900) break;
          const px = b.x + ox, pz = b.y + oz;
          if (flatEnough(px, pz) && !isPointInsideOtherBuilding3D(px, pz, null, 1.0)) {
            setInst3(g6.puddles, pi, px, gh(px, pz) + 0.03, pz, 1.15, 1.0, 0.98, (b.x + ox) * 0.3);
            g6.puddles.setColorAt(pi++, col);
          }
        }
      }
    }
    // 3. Puddles outside worn yard gates along muddy approaches
    for (const h of g.houses || []) {
      if (pi >= 900 || h.ruined) continue;
      const lay = typeof visualYard3D === 'function' ? visualYard3D(h) : null;
      const gate = lay?.gate;
      if (!gate) continue;
      const hh = Math.abs(Math.round(gate.x * 43 + gate.y * 61)) >>> 0;
      if ((hh % 3) !== 0) continue;
      const dx = gate.x - h.x, dz = gate.y - h.y, len = Math.hypot(dx, dz) || 1;
      const px = gate.x + (dx / len) * 2.8, pz = gate.y + (dz / len) * 2.8;
      if (flatEnough(px, pz) && !isPointInsideOtherBuilding3D(px, pz, null, 1.1)) {
        const sc = 0.88 + ((hh >>> 4) % 4) * 0.14;
        setInst3(g6.puddles, pi, px, gh(px, pz) + 0.03, pz, sc, 1.0, sc * 0.82, Math.atan2(dz, dx));
        g6.puddles.setColorAt(pi++, col);
      }
    }
  }
  commitG6Pool(g6.puddles, pi, lod);
}

/* ---------- 7. Apply LOD changes & expose pool list for frustum + distance culling ---------- */

function syncNatureG6Lod3D(lod) {
  const g6 = V3.g6;
  if (!g6) return;
  const pools = [
    g6.birchTrunks, g6.birchCrowns, g6.rowanTrunks, g6.rowanCrowns, g6.rowanBerries,
    g6.shrubs, g6.flowers, g6.stones, g6.puddles, g6.shoreReeds, g6.jetties
  ];
  for (const m of pools) {
    if (!m) continue;
    const ok = lod >= (m.userData.g6MinLod ?? 0);
    m.count = ok ? (m.userData.fullCount || 0) : 0;
    m.visible = m.count > 0;
  }
}

function getNatureG6CullMeshes3D() {
  const g6 = V3.g6;
  if (!g6) return [];
  return [
    g6.birchTrunks, g6.birchCrowns, g6.rowanTrunks, g6.rowanCrowns, g6.rowanBerries,
    g6.shrubs, g6.flowers, g6.stones, g6.puddles, g6.shoreReeds, g6.jetties
  ].filter(Boolean);
}
