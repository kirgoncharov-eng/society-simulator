/* ---------- The painted village: every house and every common building from the same sheet as the yard of the hero ---------- */
// A form is made once, when the village first needs it, and then repeated: one draw for all houses of a size and roof.
// A person is about 2.8 high here, a door 2.6. Colours are painted in; the tint of a place only makes it older, darker or fresher.

const FORM_BASE = { wall: 0xb18e66, thatch: 0xf0c878, turf: 0x8f9a5a, shingle: 0xab916e, plank: 0x977c5c, daub: 0xd2c2a2 };
function formRoll3D(name) { let q = 7; for (let i = 0; i < name.length; i++) q = Math.imul(q, 31) + name.charCodeAt(i) | 0; return () => ((q = Math.imul(1664525, q) + 1013904223 | 0) >>> 0) / 4294967296; }
function formPool3D(kit, name, build, cap = 240, far = false) {
  if (far) name += ' far';
  if (!kit.pools[name]) {
    const p = yardPaint3D(kit.T, formRoll3D(name), far); build(p);
    const pool = kit.pools[name] = kit.mkPool(p.finish(), kit.mats.paint, cap);
    V3.villageYards?.meshes?.push(pool.mesh); // 18-village-yards hides what the eye does not see
  }
  return name;
}
// Organic scalloped trampled-earth construction clearing (replaces rectangular earthBox; low winter snow cap so working mud stays readable!)
function formSitePool3D(kit, isStone = false) {
  const name = isStone ? 'trampled site stone' : 'trampled site earth';
  if (!kit.pools[name]) {
    const p = yardPaint3D(kit.T, formRoll3D(name));
    const seg = 22;
    const rim = (i, r0, yBase, amp) => {
      const a = (i / seg) * Math.PI * 2;
      const wob = 1 + amp * (0.58 * Math.sin(a * 3 + 0.7) + 0.34 * Math.cos(a * 5 - 1.1) + 0.18 * Math.sin(a * 2 + 2.1));
      const rx = Math.cos(a) * r0 * wob, rz = Math.sin(a) * r0 * wob;
      const ry = yBase + 0.045 * Math.sin(a * 4 + r0 * 7) * Math.cos(a * 3 - 0.5);
      return [rx, ry, rz];
    };
    const rOut = [], rMid = [], rIn = [];
    for (let i = 0; i < seg; i++) {
      rOut.push(rim(i, 0.56, -0.28, 0.16));
      rMid.push(rim(i, 0.39,  0.09, 0.12));
      rIn.push(rim(i,  0.19,  0.14, 0.08));
    }
    const ctr = [0.02, 0.14, -0.01];
    const baseC = isStone ? 0xa29684 : 0xa88c68;
    const darkC = isStone ? 0x867a6a : 0x846a4c;
    const deepC = isStone ? 0x766c5e : 0x6f573d;
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg, a = ((i + 0.5) / seg) * Math.PI * 2;
      const cRim = p.vary(darkC, 0.12), cMid = p.vary(i % 3 === 0 ? deepC : baseC, 0.10), cIn = p.vary(i % 2 ? baseC : darkC, 0.09);
      p.quad(rOut[i], rOut[j], rMid[j], rMid[i], 'earth', cRim, { n: [Math.cos(a) * 0.55, 0.83, Math.sin(a) * 0.55] });
      p.quad(rMid[i], rMid[j], rIn[j], rIn[i], 'earth', cMid, { n: [Math.cos(a) * 0.16, 0.98, Math.sin(a) * 0.16] });
      p.quad(rIn[i], rIn[j], ctr, ctr, 'earth', cIn, { n: [Math.cos(a) * 0.10, 0.99, Math.sin(a) * 0.10] });
    }
    // Low uneven dug soil clods & wheel-rut humps sculpted directly into the clearing surface
    for (let k = 0; k < 7; k++) {
      const a = k * 2.39 + 0.4, rr = 0.14 + (k % 3) * 0.11;
      p.ball(Math.cos(a) * rr, 0.13, Math.sin(a) * rr, 0.11 + (k % 2) * 0.05, 0.065, 0.09 + (k % 3) * 0.03, 'earth', p.vary(deepC, 0.12), { seg: 7, ring: 4 });
    }
    const mat = kit.mats.siteEarth || kit.mats.paint;
    if (typeof softPen3D === 'function') softPen3D(mat, 0.0);
    const pool = kit.pools[name] = kit.mkPool(p.finish(), mat, 96, false, true, true);
    V3.villageYards?.meshes?.push(pool.mesh);
  }
  return name;
}
// how much a place differs from the common colour of its kind
function formTint3D(col, base, soft = 0.25) {
  const b = new THREE.Color(base), q = (a, c) => { const v = Math.max(0.42, Math.min(1.35, a / Math.max(0.02, c))); return v + (1 - v) * soft; };
  return new THREE.Color(q(col.r, b.r), q(col.g, b.g), q(col.b, b.b));
}

// Straw is laid anew about once a generation: the older the roof, the greyer it is and the more holes there are; new logs are honey, old ones silver
function roofYears3D(h, tick) { return Math.max(0, (tick - (h.roofT ?? h.built ?? tick)) / 360); }
function roofTorn3D(h, tick, winter) { const y = roofYears3D(h, tick); return winter ? 0 : (y > 13) + (y > 20); }
const FORM_AGE = { thatch: [[1.04, 1.0, 0.92], [0.66, 0.62, 0.62]], turf: [[0.95, 1.05, 0.80], [1.12, 0.98, 0.84]], shingle: [[1.16, 0.98, 0.78], [0.84, 0.88, 0.94]], plank: [[1.16, 0.96, 0.76], [0.78, 0.80, 0.86]], wall: [[1.16, 1.0, 0.80], [0.74, 0.70, 0.69]], daub: [[1.08, 1.04, 0.98], [0.92, 0.88, 0.80]] };
function formAge3D(T, kind, years, life, roll) { const [a, b] = FORM_AGE[kind], t = Math.min(1, Math.max(0, years / life + (roll - 0.5) * 0.24)), k = 0.95 + ((roll * 7.3) % 1) * 0.11; return new T.Color(...a.map((v, i) => (v + (b[i] - v) * t) * k)); }

// The common parts of fences, bridges, palisades and frames: a beam, a pole with its rings, a sharpened end, a boulder, a shingled roof
// A person seen from a hill: a tunic, two legs, two arms, a head with hair. Close by they are drawn in 18-people-forms;
// this one also stands unseen under each of them, for the pointer.
function farVillager3D(T) {
  const b = yardPaint3D(T, formRoll3D('far villager')), h = yardPaint3D(T, formRoll3D('far head'));
  b.loft([[1.45, 1.22, 0.92], [2.85, 0.92, 0.70], [4.35, 1.16, 0.80], [5.0, 0.72, 0.58], [5.25, 0.30, 0.30]].map(([y, r, q]) => [[0, y, 0], r, q]), 'cloth', 0xffffff, { seg: 7 }); b.box(0, 2.85, 0, 1.9, 0.22, 1.5, 'plain', 0x8a7560);
  for (const s of [-1, 1]) { b.loft([[[s * 0.46, -0.05, 0.12], 0.36, 0.46], [[s * 0.44, 1.8, 0], 0.42, 0.42]], 'plain', 0x86776a, { seg: 5 }); b.loft([[[s * 1.42, 2.55, 0.30], 0.24], [[s * 1.02, 4.75, 0], 0.36]], 'cloth', 0xe6ded2, { seg: 5 }); }
  h.ball(0, 0.05, 0.10, 0.80, 0.90, 0.80, 'plain', 0xffffff, { seg: 7, ring: 5 }); h.ball(0, 0.34, -0.14, 0.94, 0.88, 0.88, 'plain', 0x9a7a62, { seg: 7, ring: 4 });
  return { body: b.finish(), head: h.finish() };
}

// boulders the ice left behind: one big, two at its side, sunk in the turf, with moss on their shoulders
function boulders3D(T) {
  const p = yardPaint3D(T, formRoll3D('boulders')), lump = (x, z, a, h, b, turn, c) => p.at(x, 0, z, turn, () => {
    p.loft([[-0.35, 0.92, 0.95], [0.10, 1.0, 1.0], [0.48, 0.90, 0.92], [0.78, 0.62, 0.66], [0.95, 0.30, 0.34], [1.0, 0.02, 0.02]].map(([t, q, r], i) => [[(i % 2 ? 0.05 : -0.04) * a, t * h, (i % 3 - 1) * 0.05 * b], q * a, r * b]), 'rock', p.vary(c, 0.05), { seg: 9, turn: 0.4, around: true, round: true });
    p.loft([[0.72, 0.70, 0.74], [0.90, 0.46, 0.50], [1.04, 0.12, 0.14], [1.05, 0.01, 0.01]].map(([t, q, r]) => [[-0.10 * a, t * h, -0.06 * b], q * a * 0.92, r * b * 0.92]), 'turf', 0xb6bd86, { seg: 8, turn: 0.2, around: true, round: true });
  });
  lump(-0.6, -0.2, 3.0, 3.3, 2.5, 0.2, 0xffffff); lump(2.6, 0.9, 1.6, 1.7, 1.5, 0.9, 0xeae4da); lump(1.5, -1.7, 1.15, 1.0, 1.05, 2.0, 0xf2eee6);
  for (let i = 0; i < 12; i++) { const a = i * 0.55; p.leaf([Math.cos(a) * 3.5 - 0.2, -0.1, Math.sin(a) * 2.7], a, 0.9 + (i % 3) * 0.35, 0.13, 1.25, 0.5, 'blade', p.vary(0x8f9a5a, 0.18)); }
  return p.finish();
}

// One stone stays one stone. A long or tall wall is laid of many, course by course; a wide plinth is a ring of them round a slab.
function laidStone3D(pool) {
  const add = pool.add;
  pool.add = (x, y, z, sx, sy, sz, ry = 0, col, rx = 0, rz = 0) => {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, h, v, w, t, d, i) => add(x + u * c + v * s, y + h, z - u * s + v * c, w * (0.94 + (i * 7 % 5) * 0.05), t * (0.94 + (i * 5 % 4) * 0.05), d * (0.94 + (i * 3 % 5) * 0.04), ry + (i % 3 - 1) * 0.09, col, rx, rz);
    const wall = (u, v, l, d, along) => { const big = (V3.lod ?? 2) < 2 ? 1.8 : 1, rows = Math.max(1, Math.round(sy / 1.35 / big)), n = Math.max(1, Math.round(l / Math.max(1.3, Math.min(2.2, d * 1.4)) / big)); for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const t = (i + 0.5 + (j % 2 ? 0.25 : -0.25) * (n > 1)) / n * l - l / 2, h = ((j + 0.5) / rows - 0.5) * sy; if (along) at(u + t, h, v, l / n * 0.98, sy / rows * 1.06, d, i + j * 3); else at(u, h, v + t, d, sy / rows * 1.06, l / n * 0.98, i + j * 3); } };
    const long = Math.max(sx, sz), thin = Math.min(sx, sz);
    if (rx || rz || long < 3 || (long < thin * 2.2 && thin < 4.5)) return add(x, y, z, sx, sy, sz, ry, col, rx, rz);
    if (thin < 4.5) return wall(0, 0, long, thin, sx > sz);
    add(x, y, z, sx * 0.86, sy * 0.96, sz * 0.86, ry, col); for (const k of [-1, 1]) { wall(0, k * (sz / 2 - 0.6), sx, 1.3, true); wall(k * (sx / 2 - 0.6), 0, sz - 2, 1.3, false); }
  };
  return pool;
}

function paintBricks3D(T) {
  const one = build => { const p = yardPaint3D(T, formRoll3D('brick')); build(p); return p.finish(); }, w = 0xffffff;
  return {
    box: one(p => p.box(0, 0, 0, 1, 1, 1, 'plank1', w)),
    charBox: one(p => p.box(0, 0, 0, 1, 1, 1, 'plank1', 0xd6cac2)),
    charPole: one(p => p.loft([[[0, -0.5, 0], 0.52], [[0, 0.42, 0], 0.5], [[0.08, 0.5, 0.05], 0.2]], 'log3', 0xd6cac2, { seg: 7, long: 1 })),
    pole: one(p => p.loft([[[0, -0.5, 0], 0.52], [[0, 0.5, 0], 0.5]], 'log1', w, { seg: 8, long: 1, ends: 'end0', endColor: 0xffe6c4 })),
    point: one(p => p.loft([[[0, -0.5, 0], 0.5], [[0, 0.5, 0], 0.04]], 'log1', 0xffecd0, { seg: 7, long: 1 })),
    stone: one(p => p.loft([[-0.5, 0.56, 0.55], [-0.30, 0.62, 0.60], [0.12, 0.57, 0.56], [0.36, 0.47, 0.49], [0.48, 0.30, 0.33], [0.5, 0.01, 0.01]].map(([y, a, b], i) => [[(i % 2) * 0.02, y, 0], a, b]), 'rock', w, { seg: 8, turn: 0.42, around: true, round: true })),
    mound: one(p => p.loft([[-0.5, 0.60], [-0.42, 0.56], [-0.05, 0.47], [0.30, 0.395], [0.44, 0.355], [0.5, 0.30], [0.5, 0.01]].map(([y, r]) => [[0, y, 0], r]), 'turf', w, { seg: 18, around: true, round: true })),
    bed: one(p => {
      // Softly rounded-corner, gently pillowed organic earth/hay ridge strictly inside [-0.5, 0.5] (no sharp 90deg brick corners!)
      const seg = 16, side = p.vary(0xd8ccbe, 0);
      const pt = (i, rx, rz, y, k) => {
        const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        // Superellipse (n=2.6) gives softly rounded corners while filling strip/berm length cleanly
        const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.76) * rx;
        const sz = Math.sign(sa) * Math.pow(Math.abs(sa), 0.76) * rz;
        const wob = 1 + 0.03 * Math.sin(i * 3.1 + k);
        return [sx * wob, y, sz * wob];
      };
      const r0 = [], r1 = [], r2 = [];
      for (let i = 0; i < seg; i++) {
        r0.push(pt(i, 0.50, 0.50, -0.50, 0.0));
        r1.push(pt(i, 0.45, 0.44,  0.14, 1.3));
        r2.push(pt(i, 0.30, 0.28,  0.46, 2.7));
      }
      const ctr = [0, 0.52, 0];
      for (let i = 0; i < seg; i++) {
        const j = (i + 1) % seg, a = ((i + 0.5) / seg) * Math.PI * 2;
        const nSide = [Math.cos(a) * 0.82, 0.56, Math.sin(a) * 0.82];
        const nTop = [Math.cos(a) * 0.32, 0.94, Math.sin(a) * 0.32];
        p.quad(r0[i], r0[j], r1[j], r1[i], 'earth', side, { n: nSide });
        p.quad(r1[i], r1[j], r2[j], r2[i], 'earth', p.vary(w, 0.04), { n: nTop });
        p.quad(r2[i], r2[j], ctr, ctr, 'earth', w, { n: [0, 1, 0] });
      }
    }),
    rock: one(p => p.loft([[-0.5, 0.52, 0.50], [-0.2, 0.54, 0.51], [0.22, 0.48, 0.50], [0.40, 0.38, 0.41], [0.5, 0.20, 0.24], [0.5, 0.01, 0.01]].map(([y, a, b]) => [[0, y, 0], a, b]), 'rock', w, { seg: 11, around: true, round: true })),
    // dyed cloth, a dyed cord and a spire of dyed shingles: all three take the colour of a faith or a banner
    cloth: one(p => { for (const s of [-1, 1]) p.quad([-0.5 * s, -0.5, s * 0.5], [0.5 * s, -0.5, s * 0.5], [0.5 * s, 0.5, s * 0.5], [-0.5 * s, 0.5, s * 0.5], 'cloth', w); p.box(0, 0, 0, 0.98, 0.98, 0.96, 'plain', 0xe0dcd4); }),
    cord: one(p => p.loft([[[0, -0.5, 0], 0.50], [[0, 0.0, 0], 0.53], [[0, 0.5, 0], 0.50]], 'cloth', w, { seg: 12 })),
    spire: one(p => { for (let s = 0; s < 4; s++) p.at(0, 0, 0, Math.PI / 4 + s * Math.PI / 2, () => { for (let r = 0; r < 5; r++) { const a = r / 5, b = (r + 1) / 5 + 0.02, E = t => 0.37 * Math.max(0, 1 - t); p.quad([-E(a), a - 0.5, E(a) + 0.02], [E(a), a - 0.5, E(a) + 0.02], [E(b), b - 0.5, E(b)], [-E(b), b - 0.5, E(b)], 'shingle', p.vary(w, 0.07), { both: true }); } }); }),
    roof: one(p => { for (const s of [-1, 1]) { for (let r = 0; r < 3; r++) { const a = r / 3, b = (r + 1) / 3 + 0.02, Z = t => s * 0.62 * (1 - t); p.quad([-0.58, a + 0.06, Z(a)], [0.58, a + 0.06, Z(a)], [0.58, b, Z(b)], [-0.58, b, Z(b)], 'shingle', p.vary(w, 0.05), { uv: [[0, 1], [1, 1], [1, 0], [0, 0]], both: true }); } p.quad([s * 0.5, 0, 0.55], [s * 0.5, 0, -0.55], [s * 0.5, 0.92, -0.01], [s * 0.5, 0.92, 0.01], 'plank0', w, { n: [s, 0, 0] }); } })
  };
}

/* --- a house from far off: walls and roof slopes painted whole --- */
function paintFarCabin3D(p, o) {
  const { w, d, H, k } = o, A = w / 2, F = d / 2, walls = o.part !== 'roof', cover = o.part !== 'walls', tile = o.daub ? 'daub' : 'logwall', c = o.wall.clone().multiplyScalar(o.daub ? 1 : 1.32), dim = v => c.clone().multiplyScalar(v);
  const top = H + F * (o.pitch || 1.06), y0 = H + 0.28 * k, ov = o.over ?? 1.2 * k, m = (top - y0) / F, eave = y0 - m * ov, Lx = A + (o.gable ?? 1.1 * k), Z = F + ov, W = YARD_WOOD;
  if (walls) {
    for (const s of [-1, 1]) { p.quad([-A * s, 0, F * s], [A * s, 0, F * s], [A * s, H, F * s], [-A * s, H, F * s], tile, s > 0 ? c : dim(0.92), { uv: [[0, 1], [1, 1], [1, 0], [0, 0]] }); p.quad([A * s, 0, F * s], [A * s, 0, -F * s], [A * s, H, -F * s], [A * s, H, F * s], tile, dim(0.94), { uv: [[0, 1], [1, 1], [1, 0], [0, 0]] }); p.quad([A * s, H, F], [A * s, H, -F], [A * s, top - 0.2, -0.05], [A * s, top - 0.2, 0.05], tile, dim(0.86), { n: [s, 0, 0], uv: [[0, 1], [1, 1], [0.55, 0], [0.45, 0]] }); p.box(A * s, H + (top - H) * 0.36, 0, 0.1, 0.6 * k, 0.9 * k, 'dark', 0x8c7a68); if (!o.daub) for (const t of [-1, 1]) p.box(A * s, H / 2, F * t, 0.95 * k, H, 0.95 * k, tile, vary0(p, c, 1.12)); }
    if (o.door) { const q = o.doorW || 1.12 * k, h = Math.min(H * 0.8, 3.75 * k); p.box(0, h / 2, F, q * 2.3, h + 0.2, 0.5 * k, 'staves', W.board); p.box(0, h + 0.2 * k, F + 0.1, q * 2.9, 0.4 * k, 0.6 * k, 'plank0', W.dark); }
    if (o.windows) for (const s of [-1, 1]) p.box(s * A * 0.62, H * 0.568, F + 0.1, 1.7 * k, 0.75 * k, 0.5 * k, 'dark', 0xffffff);
    if (o.variant === 1) {
      // Far LOD side firewood lean-to awning (compact, inside eaves clearance)
      const x0 = A + 0.05 * k, x1 = A + 1.32 * k, zH = F * 0.58;
      p.quad([x0, H * 0.70, zH], [x1, H * 0.48, zH], [x1, H * 0.48, -zH], [x0, H * 0.70, -zH], 'plank0', W.grey, { n: [0.45, 0.89, 0], both: true });
      for (const s of [-1, 1]) p.box(x1 - 0.14 * k, H * 0.24, s * (zH - 0.18 * k), 0.22 * k, H * 0.48, 0.22 * k, 'plank0', W.dark);
    } else if (o.variant === 2) {
      // Far LOD front porch awning over doorstep
      const pw = 1.62 * k, z0 = F + 0.10 * k, z1 = F + 1.44 * k, hTop = Math.min(H * 0.84, 4.15 * k), hLo = Math.min(H * 0.70, 3.45 * k);
      p.quad([-pw, hLo, z1], [pw, hLo, z1], [pw, hTop, z0], [-pw, hTop, z0], 'plank0', W.grey, { n: [0, 0.88, 0.47], both: true });
      for (const s of [-1, 1]) p.box(s * (pw - 0.16 * k), hLo * 0.5, z1 - 0.16 * k, 0.22 * k, hLo, 0.22 * k, 'plank0', W.dark);
    }
  }
  if (cover) { const rc = o.roofCol, t = o.roof === 'thatch' ? 'thatch' : o.roof === 'turf' ? 'turf' : 'shingle', rows = o.roof === 'thatch' ? 4 : o.roof === 'turf' ? 4 : 5, cols = o.roof === 'turf' ? 3 : 2, th = 0.5 * k, S = (s, f, x, up = 0) => [x, eave + (top - eave) * f + up, s * Z * (1 - f)];
    for (const s of [-1, 1]) for (let r = 0; r < rows; r++) { const a = r / rows, b = (r + 1) / rows, lo = th * (o.roof === 'turf' ? 0.92 : 1.15), hi = th * (o.roof === 'turf' ? 0.54 : 0.6), stagger = o.roof === 'turf' && (r % 2) ? 0.14 : 0; for (let c0 = 0; c0 < cols; c0++) { const u0 = c0 / cols, u1 = (c0 + 1) / cols, x0 = -Lx + 2 * Lx * u0, x1 = -Lx + 2 * Lx * u1, cc = p.vary(rc, o.roof === 'turf' ? 0.08 : 0.07), uv0 = o.roof === 'turf' ? 0.06 + ((c0 * 0.37 + stagger) % 0.42) : 0, uv1 = o.roof === 'turf' ? uv0 + 0.50 : 1; p.quad(S(s, a, x0, lo), S(s, a, x1, lo), S(s, b, x1, hi), S(s, b, x0, hi), t, cc, { uv: [[uv0, 0.94], [uv1, 0.94], [uv1, 0.06], [uv0, 0.06]] }); } p.quad(S(s, a, -Lx, lo), S(s, a, Lx, lo), S(s, a, Lx, 0), S(s, a, -Lx, 0), t, p.vary(rc, 0.05).map(v => v * 0.62), { n: [0, -0.3, s] }); }
    for (const x of [-1, 1]) for (const s of [-1, 1]) p.board(S(s, -0.03, x * (Lx + 0.05), 0.2 * k), [x * (Lx + 0.05), top + 1.2 * k, -s * 0.9 * k], [0, 1, s], 0.62 * k, 0.2 * k, W.dark);
    for (const s of [-1, 1]) p.quad([-Lx, eave + 0.05, s * Z], [Lx, eave + 0.05, s * Z], [Lx, top, 0], [-Lx, top, 0], 'dark', 0xa89478, { n: [0, -1, -s * 0.5] });
    if (o.roof === 'thatch') p.box(0, top + 0.42 * k, 0, Lx * 2, 0.55 * k, 0.75 * k, 'thatch', rc); else p.box(0, top + 0.32 * k, 0, Lx * 2, 0.4 * k, 0.4 * k, 'plank1', W.dark); }
}
const vary0 = (p, c, k) => { const v = p.vary(c, 0.05); return v.map(x => x * k); };
// a tapered square chimney of coursed northern fieldstone with a stepped coping cap and recessed dark flue
function paintFlue3D(p, x, y, z, h, r) {
  const H = h * 0.88, w0 = r * 0.96, w1 = r * 0.72, courses = Math.max(2, Math.min(3, Math.round(H / Math.max(0.7, w0 * 1.9))));
  const sides = [[[ -1, 1], [1, 1], [0, 0, 1]], [[1, 1], [1, -1], [1, 0, 0]], [[1, -1], [-1, -1], [0, 0, -1]], [[-1, -1], [-1, 1], [-1, 0, 0]]];
  for (let c = 0; c < courses; c++) {
    const t0 = c / courses, t1 = (c + 1) / courses;
    const y0 = y + H * t0, y1 = y + H * t1;
    const hw0 = w0 + (w1 - w0) * t0, hw1 = w0 + (w1 - w0) * t1;
    const uvH = Math.min(0.92, Math.max(0.32, (H / courses) / Math.max(0.4, hw0 * 2.1)));
    const v0 = c % 2 ? 0.08 : 0.04;
    for (let si = 0; si < 4; si++) {
      const [a, b, n] = sides[si];
      const uOff = ((c * 0.31 + si * 0.23) % 0.36);
      const shade = si === 0 ? 1.04 : si === 2 ? 0.88 : 0.96;
      const col = p.vary(0xa8a095, 0.07).map(v => v * shade);
      p.quad(
        [x + a[0] * hw0, y0, z + a[1] * hw0],
        [x + b[0] * hw0, y0, z + b[1] * hw0],
        [x + b[0] * hw1, y1, z + b[1] * hw1],
        [x + a[0] * hw1, y1, z + a[1] * hw1],
        'masonry', col, { n, uv: [[uOff, v0 + uvH], [uOff + 0.62, v0 + uvH], [uOff + 0.62, v0], [uOff, v0]] }
      );
    }
  }
  // stepped overhanging stone coping cap with beveled top and recessed soot-lined flue
  const wCap = w1 * 1.18, wIn = w1 * 0.56, capT = r * 0.26, yC0 = y + H - 0.02, yC1 = yC0 + capT, yFlue = yC1 - capT * 0.45;
  for (let si = 0; si < 4; si++) {
    const [a, b, n] = sides[si];
    const capCol = p.vary(0x8c857b, 0.06).map(v => v * (si === 2 ? 0.88 : 1.0));
    p.quad([x + a[0] * wCap, yC0, z + a[1] * wCap], [x + b[0] * wCap, yC0, z + b[1] * wCap], [x + b[0] * wCap, yC1, z + b[1] * wCap], [x + a[0] * wCap, yC1, z + a[1] * wCap], 'stone', capCol, { n });
    p.quad([x + a[0] * w1, yC0, z + a[1] * w1], [x + b[0] * w1, yC0, z + b[1] * w1], [x + b[0] * wCap, yC0, z + b[1] * wCap], [x + a[0] * wCap, yC0, z + a[1] * wCap], 'stone', p.vary(0x70685f, 0.05), { n: [0, -1, 0] });
    p.quad([x + a[0] * wCap, yC1, z + a[1] * wCap], [x + b[0] * wCap, yC1, z + b[1] * wCap], [x + b[0] * wIn, yC1 + capT * 0.14, z + b[1] * wIn], [x + a[0] * wIn, yC1 + capT * 0.14, z + a[1] * wIn], 'stone', p.vary(0x9a9389, 0.06), { n: [n[0] * 0.2, 0.98, n[2] * 0.2] });
    p.quad([x + a[0] * wIn, yC1 + capT * 0.14, z + a[1] * wIn], [x + b[0] * wIn, yC1 + capT * 0.14, z + b[1] * wIn], [x + b[0] * wIn, yFlue, z + b[1] * wIn], [x + a[0] * wIn, yFlue, z + a[1] * wIn], 'dark', 0x52453b, { n: [-n[0], 0, -n[2]] });
  }
  p.quad([x - wIn, yFlue, z + wIn], [x + wIn, yFlue, z + wIn], [x + wIn, yFlue, z - wIn], [x - wIn, yFlue, z - wIn], 'dark', 0x52453b, { n: [0, 1, 0] });
  // snug low flashing stones around the roof penetration (never a vertical stack of spheres)
  for (let j = 0; j < 6; j++) {
    const a = j * 1.047 + 0.32, fr = w0 * 1.02;
    p.ball(x + Math.cos(a) * fr, y + r * 0.14, z + Math.sin(a) * fr, r * 0.36, r * 0.22, r * 0.34, 'stone', p.vary(0x918a80, 0.09), { seg: 6, ring: 3 });
  }
}

// Staggered sod-course turf roof (4 courses × 4–5 strips, zero stretching or tent-mirror seams)
function paintTurfRoof3D(p, o) {
  const { w, d, H, k } = o, A = w / 2, F = d / 2, W = YARD_WOOD, rc = new THREE.Color(o.roofCol).multiply(new THREE.Color(0.95, 0.90, 0.80));
  const top = H + F * (o.pitch || 1.06), y0 = H + 0.28 * k, ov = o.over ?? 1.2 * k, m = (top - y0) / F, eave = y0 - m * ov;
  const Lx = A + (o.gable ?? 1.1 * k), th = Math.atan(m), cs = Math.cos(th), sn = Math.sin(th), Z = F + ov;
  const S = (s, t, x, up = 0) => {
    const sag = Math.cos(x / Lx * Math.PI / 2) * (o.sag ?? 0.12) * k * Math.max(0, Math.min(1, t));
    return [x, eave + (top - eave) * t + up * cs - sag, s * (Z * (1 - t) + up * sn)];
  };
  const rows = 4, cols = Math.max(4, Math.min(5, Math.round(Lx * 2 / (2.4 * k)))), lo = 0.44 * k, hi = 0.24 * k, nS = s => [0, cs, s * sn];
  for (const s of [-1, 1]) {
    // dark roof underside so eaves cast clean interior depth
    p.quad(S(s, 0.01, -Lx, 0.02), S(s, 0.01, Lx, 0.02), S(s, 1, Lx, 0.02), S(s, 1, -Lx, 0.02), 'dark', 0xb8a68e, { n: [0, -cs, -s * sn] });
    for (let r = 0; r < rows; r++) {
      const t0 = r / rows - (r ? 0.025 : 0), t1 = Math.min(1.0, (r + 1) / rows + (r < rows - 1 ? 0.035 : 0));
      const rowShift = (r % 2) ? 0.5 : 0.0;
      const breaks = [-Lx];
      for (let j = 1; j < cols; j++) {
        const bx = -Lx + 2 * Lx * ((j + rowShift) / (cols + rowShift * 0.6));
        if (bx > -Lx + 0.5 && bx < Lx - 0.5) breaks.push(bx);
      }
      breaks.push(Lx);
      for (let j = 0; j < breaks.length - 1; j++) {
        const x0 = breaks[j], x1 = breaks[j + 1];
        const tone = p.vary(rc, 0.08).map(v => v * (0.94 + 0.11 * (((j * 5 + r * 3 + (s > 0 ? 1 : 0)) % 7) / 7)));
        const u0 = 0.06 + ((j * 0.29 + r * 0.19) % 0.30), u1 = Math.min(0.94, u0 + Math.max(0.32, (x1 - x0) / Math.max(1.8, (Z / rows) * 1.15) * 0.52));
        const v0 = 0.10 + ((r * 0.16 + j * 0.10) % 0.14), v1 = Math.min(0.90, v0 + 0.66);
        const h0 = lo * (0.94 + 0.12 * (((j * 3 + r) % 5) / 5));
        const h1 = hi * (0.94 + 0.10 * (((j * 7 + r) % 5) / 5));
        const n = nS(s), lowN = [0, n[1] * 0.85, n[2] + s * 0.25];
        p.quad(S(s, t0, x0, h0), S(s, t0, x1, h0), S(s, t1, x1, h1), S(s, t1, x0, h1), 'turf', tone, { n: lowN, uv: [[u0, v1], [u1, v1], [u1, v0], [u0, v0]] });
        // soft darkened overlap lip along the lower edge of each sod course
        p.quad(S(s, t0, x0, h0), S(s, t0, x1, h0), S(s, t0, x1, 0.02), S(s, t0, x0, 0.02), 'turf', tone.map(v => v * 0.74), { n: [0, -0.32, s] });
      }
      // gable end caps for sod thickness
      const capCol = p.vary(rc, 0.05).map(v => v * 0.64);
      for (const x of [-1, 1]) {
        p.quad(S(s, t0, x * Lx, 0), S(s, t1, x * Lx, 0), S(s, t1, x * Lx, hi), S(s, t0, x * Lx, lo), 'turf', capCol, { n: [x, 0, 0], uv: [[0.06, 0.88], [0.38, 0.88], [0.38, 0.45], [0.06, 0.45]] });
      }
    }
    // weathered turf retaining board at the eave
    p.board(S(s, 0, -Lx, 0.26 * k), S(s, 0, Lx, 0.26 * k), [0, cs, -sn], 0.50 * k, 0.13 * k, p.vary(W.grey, 0.10));
    // organically clustered grass/moss blades along eaves, ridge & course seams (no uniform grid)
    const clusters = 7;
    for (let c = 0; c < clusters; c++) {
      const cx = (-0.82 + 1.64 * ((c + 0.25 + ((c * 13 + (s > 0 ? 3 : 0)) % 7) * 0.08) / clusters)) * Lx;
      const tBase = c % 3 === 0 ? 0.04 : c % 3 === 1 ? 0.90 : ((c * 29) % 73) / 100 * 0.72 + 0.12;
      const tufts = 4 + (c % 3);
      for (let b = 0; b < tufts; b++) {
        const bx = cx + (((c * 17 + b * 31) % 19) / 18 - 0.5) * 1.15 * k;
        const bt = Math.max(0.02, Math.min(0.96, tBase + (((b * 23 + c * 7) % 17) / 16 - 0.5) * 0.10));
        const len = 0.34 + ((b * 11 + c * 5) % 7) * 0.055;
        const yaw = ((b * 43 + c * 19) % 628) / 100;
        const bladeCol = p.vary(rc, 0.16).map((v, i) => v * (i === 1 ? 0.96 : 0.88));
        p.leaf(S(s, bt, Math.max(-Lx + 0.3, Math.min(Lx - 0.3, bx)), 0.30 * k), yaw, len, 0.068, 1.35 + (b % 3) * 0.2, 0.58, 'blade', bladeCol);
      }
    }
  }
  // weathered timber ridge log and crossing gable bargeboards
  p.log([-Lx - 0.05, S(1, 1, 0, 0)[1] + 0.38 * k, 0], [Lx + 0.05, S(1, 1, 0, 0)[1] + 0.38 * k, 0], 0.22 * k, W.dark, { seg: 6, bend: 0 });
  for (const x of [-1, 1]) for (const s of [-1, 1]) {
    const X = x * (Lx + 0.08 * k + (s > 0 ? 0.07 * k : 0)), a = S(s, -0.03, X, 0.24 * k), b = S(s, 1, X, 0.24 * k);
    const l = 1.25 * k / Math.hypot(b[1] - a[1], b[2] - a[2]);
    p.board(a, [X, b[1] + (b[1] - a[1]) * l + 0.2 * k, b[2] + (b[2] - a[2]) * l], [0, cs, s * sn], 0.62 * k, 0.17 * k, p.vary(W.dark, 0.10));
  }
}

/* --- dwellings (3 visual architectural variants in shared pools; engine coords & angles untouched!) --- */
function paintHouseAddons3D(p, o) {
  const { w, d, H, k } = o, A = w / 2, F = d / 2, W = YARD_WOOD, v = o.variant | 0;
  if (v === 1) {
    // Variant 1: Tucked side firewood lean-to awning along +X gable (strictly inside neighbor clearance!)
    const x0 = A + 0.12 * k, x1 = A + 1.48 * k, zH = F * 0.66;
    const yHi = H * 0.74, yLo = H * 0.48;
    for (const s of [-1, 1]) {
      p.log([x1 - 0.12 * k, -0.1, s * (zH - 0.20 * k)], [x1 - 0.12 * k, yLo + 0.08 * k, s * (zH - 0.20 * k)], 0.14 * k, W.dark, { seg: 6, bend: 0 });
    }
    p.log([x1 - 0.12 * k, yLo + 0.06 * k, -zH - 0.14 * k], [x1 - 0.12 * k, yLo + 0.06 * k, zH + 0.14 * k], 0.13 * k, W.dark, { seg: 6, bend: 0 });
    const nB = 7;
    for (let i = 0; i < nB; i++) {
      const z = -zH + (i + 0.5) * (2 * zH) / nB;
      p.board([x0 - 0.10 * k, yHi + (i % 2) * 0.04 * k, z], [x1 + 0.18 * k, yLo - 0.05 * k + (i % 2) * 0.04 * k, z], [0, 0, 1], (2 * zH / nB) * 1.08, 0.10 * k, p.vary(W.grey, 0.13));
    }
    // Stacked split firewood tucked neatly under the lean-to
    for (let r = 0; r < 3; r++) {
      const nLog = 6 - r;
      for (let i = 0; i < nLog; i++) {
        const zl = -(nLog - 1) * 0.24 * k + i * 0.48 * k;
        p.log([x0 + 0.16 * k, 0.22 * k + r * 0.34 * k, zl], [x1 - 0.20 * k, 0.22 * k + r * 0.34 * k, zl], 0.16 * k, p.vary(0x9a764c, 0.14), { seg: 5, bend: 0 });
      }
    }
  } else if (v === 2) {
    // Variant 2: Cozy front timber porch canopy over the doorway (between front windows, flush with eaves!)
    const pw = 1.72 * k, z0 = F + 0.14 * k, z1 = F + 1.56 * k;
    const yHi = Math.min(H * 0.86, 4.30 * k), yLo = Math.min(H * 0.69, 3.48 * k);
    for (const s of [-1, 1]) {
      p.log([s * (pw - 0.14 * k), -0.1, z1 - 0.14 * k], [s * (pw - 0.14 * k), yLo + 0.06 * k, z1 - 0.14 * k], 0.15 * k, W.dark, { seg: 6, bend: 0 });
      p.rod([s * (pw - 0.14 * k), yLo - 0.65 * k, z1 - 0.14 * k], [s * (pw - 0.58 * k), yLo, z1 - 0.14 * k], 0.075 * k, 'log0', W.dark, { seg: 5 });
    }
    p.log([-pw - 0.14 * k, yLo + 0.04 * k, z1 - 0.14 * k], [pw + 0.14 * k, yLo + 0.04 * k, z1 - 0.14 * k], 0.14 * k, W.dark, { seg: 6, bend: 0 });
    const nB = 7;
    for (let i = 0; i < nB; i++) {
      const x = -pw + (i + 0.5) * (2 * pw) / nB;
      p.board([x, yHi + (i % 2) * 0.04 * k, z0], [x, yLo - 0.06 * k + (i % 2) * 0.04 * k, z1 + 0.16 * k], [1, 0, 0], (2 * pw / nB) * 1.10, 0.10 * k, p.vary(W.grey, 0.13));
    }
    // Small weathered water tub tucked beside the porch post
    p.at(pw + 0.52 * k, 0, F + 0.85 * k, 0.3, () => YARD_THINGS.tub(p, 0.44 * k, true));
  }
}
function putHouse3D(B, o) { // o: w, d, H, k, roof, torn, daub, near, variant; s, yaw, rx, rz; wallTint, roofTint
  const T = B.kit.T, v = o.variant | 0;
  const pitch = o.pitch ?? (v === 1 ? 1.14 : v === 2 ? 0.92 : 1.06);
  const over = v === 2 ? 1.34 * o.k : 1.2 * o.k;
  const gable = v === 1 ? 1.22 * o.k : v === 2 ? 1.04 * o.k : 1.1 * o.k;
  const size = [o.w, o.d, o.H, o.k].join('x'), vTag = v ? ` v${v}` : '';
  const base = { w: o.w, d: o.d, H: o.H, k: o.k, wall: new T.Color(o.daub ? FORM_BASE.daub : FORM_BASE.wall).lerp(new T.Color(o.daub ? 0xe0d2b4 : YARD_WOOD.log), o.daub ? 0.4 : 0.72), roof: o.roof, roofCol: new T.Color(FORM_BASE[o.roof]), door: true, windows: true, windowY: Math.min(3.18 * o.k, o.H * 0.62), daub: o.daub, pitch, over, gable, variant: v };
  const wallName = formPool3D(B.kit, `walls ${size}${vTag} ${o.daub ? 'daub ' : ''}${o.near ? 'near' : 'far'}`, p => {
    if (!o.near) return paintFarCabin3D(p, { ...base, part: 'walls' });
    if (o.daub) paintDaub3D(p, base);
    else {
      paintCabin3D(p, { ...base, part: 'walls', lite: true });
      for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) p.ball(x * o.w / 2, 0, z * o.d / 2, 0.62 * o.k, 0.4, 0.6 * o.k, 'stone', p.vary(0x958f85, 0.1), { seg: 7, ring: 4 });
    }
    if (v) paintHouseAddons3D(p, base);
  });
  const roofName = formPool3D(B.kit, `roof ${size}${vTag} ${o.roof}${o.near && o.torn ? ' torn' + o.torn : ''} ${o.near ? 'near' : 'far'}`, p => {
    if (o.near && o.roof === 'turf') paintTurfRoof3D(p, base);
    else if (o.near) paintCabin3D(p, { ...base, part: 'roof', lite: true, torn: o.torn });
    else paintFarCabin3D(p, { ...base, part: 'roof' });
    if (v === 1) {
      // Sculpted northern ridge beam & protruding gable finials (конь-охлупень)
      const topY = o.H + (o.d / 2) * pitch + 0.52 * o.k, rxL = o.w / 2 + gable + 0.58 * o.k;
      p.log([-rxL, topY, 0], [rxL, topY, 0], 0.21 * o.k, YARD_WOOD.dark, { seg: 6, bend: 0 });
    }
    if (o.roof !== 'thatch') paintFlue3D(p, 0.18 * o.w, o.H + o.d * (pitch * 0.27), -0.22 * o.d, o.d * 0.28 + 0.5 * o.k, 0.62 * o.k);
  });
  B.put(wallName, 0, 0, 0, o.s, o.s, o.s, o.wallTint, o.yaw, o.rx, o.rz); B.put(roofName, 0, 0, 0, o.s, o.s, o.s, o.roofTint, o.yaw, o.rx, o.rz);
}
// clay over a wattle frame: posts show at the corners, under the plate and by the door
function paintDaub3D(p, o) { const { w, d, H, k } = o, A = w / 2, F = d / 2, W = YARD_WOOD, q = 5; paintCabin3D(p, { ...o, part: 'walls', lite: true, wall: new THREE.Color(YARD_WOOD.log) });
  for (const s of [-1, 1]) { for (let i = 0; i < q; i++) { const a = -A + i * w / q, b = a + w / q, hole = s > 0 && Math.abs((a + b) / 2) < 1.6 * k; if (!hole) p.quad([a, 0.35, s * (F + 0.42 * k)], [b, 0.35, s * (F + 0.42 * k)], [b, H - 0.15, s * (F + 0.36 * k)], [a, H - 0.15, s * (F + 0.36 * k)], 'daub', p.vary(o.wall, 0.05), { n: [0, 0.1, s] }); } p.quad([s * (A + 0.40 * k), 0.35, -F], [s * (A + 0.40 * k), 0.35, F], [s * (A + 0.36 * k), H - 0.1, F], [s * (A + 0.36 * k), H - 0.1, -F], 'daub', p.vary(o.wall, 0.05), { n: [s, 0.1, 0] }); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.log([x * (A + 0.2 * k), -0.1, z * (F + 0.2 * k)], [x * (A + 0.2 * k), H + 0.1, z * (F + 0.2 * k)], 0.36 * k, W.dark, { seg: 7, bend: 0 }); }

/* --- a dugout: turf comes down almost to the ground, the door looks out of the gable --- */
function paintHut3D(p, w, d) {
  const W = YARD_WOOD, A = w / 2, F = d / 2, top = 3.9, tc = 0x8f9a5a, n = 5;
  p.box(0, 0.8, -0.1, w * 0.52, 1.6, d * 0.84, 'dark', 0xb9a78f);
  for (const s of [-1, 1]) { const cols = 9, rows = []; for (let i = 0; i <= cols; i++) { const z = -F + d * i / cols, row = []; for (let j = 0; j <= 6; j++) { const t = j / 6, x = s * (A * (1 - t) + (j ? 0 : 0.12)), y = 0.10 + top * t + Math.sin(t * Math.PI) * 0.34 + Math.sin(i * 1.7 + j) * 0.05; row.push(p.vert([x, y, z], [s * 0.72, 0.68, 0], i / cols, j < 3 ? 1 - j / 3 : (j - 3) / 3, 'turf', p.vary(tc, 0.05))); } rows.push(row); if (i) for (let j = 0; j < 6; j++) { const a = rows[i - 1][j], b = rows[i - 1][j + 1], c = rows[i][j], e = rows[i][j + 1]; p.tri(a, b, c); p.tri(b, e, c); } } }
  for (let i = 0; i < 60; i++) { const s = i % 2 ? 1 : -1, t = ((i * 37) % 83) / 83, z = -F + d * (((i * 53) % 97) / 97); p.leaf([s * A * (1 - t), 0.1 + top * t + 0.25, z], i * 2.4, 0.5 + (i % 5) * 0.06, 0.07, 1.4, 0.6, 'blade', p.vary(tc, 0.2)); }
  p.log([0, top + 0.18, -F - 0.5], [0, top + 0.18, F + 0.6], 0.26, W.dark, { seg: 7 });
  for (const z of [-F + 0.25, F - 0.25]) { const s = Math.sign(z); for (let i = 0; i < 8; i++) { const y = 0.26 + i * 0.44, h = A * 0.93 * (1 - y / (top + 0.3)); if (h < 0.35) break; if (s > 0 && y < 2.5) { if (h > 1.0) for (const q of [-1, 1]) p.log([q * h, y, z], [q * 0.80, y, z], 0.24, W.log, { seg: 7, bend: 0 }); } else p.log([-h, y, z], [h, y, z], 0.24, W.log, { seg: 7, bend: 0 }); } for (const q of [-1, 1]) p.log([q * (A + 0.35), -0.05, z + s * 0.42], [-q * 0.42, top + 0.85, z + s * 0.42], 0.17, W.dark, { seg: 6 }); }
  for (const q of [-1, 1]) p.board([q * 0.86, -0.1, F + 0.12], [q * 0.86, 2.5, F + 0.12], [1, 0, 0], 0.22, 0.32, W.dark); p.board([-1.05, 2.52, F + 0.12], [1.05, 2.52, F + 0.12], [0, 1, 0], 0.28, 0.36, W.dark); for (let i = 0; i < n; i++) p.board([-0.60 + i * 0.30, 0.1, F + 0.04], [-0.60 + i * 0.30, 2.4, F + 0.04], [1, 0, 0], 0.29, 0.1, p.vary(W.board, 0.13));
  for (let i = 0; i < 7; i++) if (i !== 3) p.ball((i - 3) * 0.9, 0.02, F + 0.3, 0.42, 0.26, 0.34, 'stone', p.vary(0x9b958a, 0.12), { seg: 6, ring: 4 }); p.loft([[[0, top + 0.1, -F * 0.35], 0.42], [[0, top + 0.75, -F * 0.35], 0.34]], 'clay', 0xa8876a, { seg: 8, ends: 'dark', endColor: 0x7c6a5a });
}

/* --- a small or a common log building: one form for walls and roof --- */
function putLogForm3D(B, x, y, z, w, wallH, d, roofType, yaw, worn, seat, daub, rCol) {
  const q = v => Math.max(3, Math.round(v * 2) / 2), W = q(w), D = q(d), small = Math.min(W, D) < 7, k = small ? 0.58 : 0.8, H = Math.round((small ? wallH * 0.74 : wallH * 0.82) * 5) / 5, roof = roofType in FORM_BASE ? roofType : 'thatch', far = (V3.lod ?? 2) < 2, over = small ? 0.62 : 0.9;
  const name = formPool3D(B.kit, `roofed ${W}x${D}x${H} ${roof}${daub ? ' daub' : ''}${far ? ' far' : ''}`, p => { const o = { w: W - over * 2, d: D - over * 2, H, k, wall: new B.kit.T.Color(daub ? 0xd8c8a8 : W * D < 40 ? 0x9f8460 : 0xa88c66), roof, roofCol: new B.kit.T.Color(FORM_BASE[roof]).multiplyScalar(roof === 'thatch' ? 0.86 : 1), door: true, plainDoor: small, doorW: small ? 0.66 : 0.9, doorH: Math.min(H * 0.86, 2.5), windows: !small, stones: true, loft: !small, over, gable: over, daub }; if (far) paintFarCabin3D(p, o); else if (daub) { paintDaub3D(p, o); paintCabin3D(p, { ...o, part: 'roof', lite: true }); } else paintCabin3D(p, { ...o, lite: true }); });
  const t = new B.kit.T.Color(0xffffff); if (worn) t.set(0xa69b8a); else if (rCol) t.lerp(formTint3D(rCol, FORM_BASE[roof], 0.4), 0.3); B.put(name, x, y, z, 1, worn ? 0.88 : 1, 1, t, yaw, 0, worn ? 0.07 : 0, seat); return { H, top: H + (D / 2 - over) * 1.06, front: D / 2 - over };
}

// a building that stands as one painted thing
function putForm3D(B, name, build, o = {}) {
  const s = o.s ?? 1; name = formPool3D(B.kit, name, build, o.cap ?? 64, (V3.lod ?? 2) < 2);
  B.put(name, o.x || 0, o.y || 0, o.z || 0, (o.sx ?? 1) * s, o.sy ?? s, (o.sz ?? 1) * s, new B.kit.T.Color(o.worn ? 0xa69b8a : o.tint ?? 0xffffff), o.yaw || 0, (o.rx || 0) + (o.worn ? 0.02 : 0), (o.rz || 0) + (o.worn ? 0.05 : 0), !!o.seat);
}

/* --- common buildings: what they stand on, who works there and with what --- */
const VILLAGE_FORMS = {
  // a crib of logs, a windlass and a little roof over it
  well(p, wet) { const W = YARD_WOOD, s = 1.35; for (let i = 0; i < 5; i++) { const y = 0.16 + i * 0.33; for (const q of [-1, 1]) { p.log([-s - 0.42, y, q * s], [s + 0.42, y, q * s], 0.19, W.log, { seg: 7 }); p.log([q * s, y + 0.165, -s - 0.42], [q * s, y + 0.165, s + 0.42], 0.19, W.log, { seg: 7 }); } }
    p.box(0, 0.65, 0, s * 1.9, 1.3, s * 1.9, 'dark', 0x8d8074); p.quad([-s, 1.32, -s], [-s, 1.32, s], [s, 1.32, s], [s, 1.32, -s], wet ? 'water' : 'earth', wet ? 0x6f97a6 : 0x86705a, { n: [0, 1, 0] });
    for (const q of [-1, 1]) { p.log([q * (s + 0.62), -0.2, 0], [q * (s + 0.62), 4.4, 0], 0.17, W.dark, { seg: 7 }); p.rod([q * (s + 0.62), 0.1, 0.9], [q * (s + 0.62), 1.9, 0], 0.10, 'log0', W.dark, { seg: 6 }); }
    p.log([-s - 0.95, 2.75, 0], [s + 0.95, 2.75, 0], 0.17, W.board, { seg: 8 }); p.loft([[[-0.55, 2.75, 0], 0.27], [[0.55, 2.75, 0], 0.27]], 'withe', 0xc0a070, { seg: 9 }); p.rod([s + 0.95, 2.75, 0], [s + 0.95, 2.2, 0.35], 0.06, 'log0', W.board, { seg: 5 }); p.rod([0.2, 2.6, 0.2], [0.2, 2.0, 0.2], 0.03, 'withe', 0xb79a68, { seg: 4 }); p.at(0.2, 1.45, 0.2, 0, () => YARD_THINGS.tub(p, 0.27));
    for (const q of [-1, 1]) for (let i = 0; i < 7; i++) p.board([-2.25 + i * 0.75, 3.95 - (i % 2) * 0.05, q * 1.55], [-2.25 + i * 0.75, 5.15, q * -0.06], [1, 0, 0], 0.78, 0.09, p.vary(W.grey, 0.13)); p.log([-2.75, 5.2, 0], [2.75, 5.2, 0], 0.13, W.dark, { seg: 6 });
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; p.ball(Math.cos(a) * 2.35, -0.02, Math.sin(a) * 2.35, 0.42, 0.20, 0.38, 'stone', p.vary(0x9d968a, 0.14), { seg: 7, ring: 4 }); } p.at(2.5, 0, 1.7, 0, () => YARD_THINGS.tub(p, 0.42)); },
  // the potter's oven: a dome of clay on stones, a stoke hole, ware drying on a board under a roof
  kiln(p) { const W = YARD_WOOD, x = -1.5, c = 0xb98d68; for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283; if (Math.sin(a) > 0.86) continue; p.ball(x + Math.cos(a) * 1.72, 0.16, Math.sin(a) * 1.72, 0.5, 0.40, 0.44, 'stone', p.vary(0x9d968a, 0.14), { seg: 7, ring: 4 }); }
    p.loft([[0.1, 1.62], [0.5, 1.72], [1.1, 1.62], [1.7, 1.30], [2.2, 0.86], [2.6, 0.54], [2.95, 0.46]].map(([y, r]) => [[x, y, 0], r]), 'daub', c, { seg: 14, around: true, turn: 0, round: true }); p.loft([[[x, 2.95, 0], 0.46], [[x, 2.9, 0], 0.02]], 'dark', 0x8a7462, { seg: 10 });
    p.loft([[[x, 0.62, 1.2], 0.80, 0.68], [[x, 0.56, 2.15], 0.66, 0.58]], 'daub', c, { seg: 10, turn: 0 }); p.loft([[[x, 0.56, 2.16], 0.66, 0.58], [[x, 0.56, 2.18], 0.48, 0.42]], 'stone', 0x9b8f80, { seg: 10, turn: 0 }); p.loft([[[x, 0.54, 2.17], 0.48, 0.42], [[x, 0.54, 2.16], 0.02]], 'ember', 0xff9d4a, { seg: 10, turn: 0 }); for (let i = 0; i < 5; i++) p.log([x - 1.6 + i * 0.05, 0.18 + (i > 2 ? 0.28 : 0), 2.2 + (i % 3) * 0.3], [x - 2.7, 0.18 + (i > 2 ? 0.28 : 0), 2.5 + (i % 3) * 0.3], 0.13, 0x8a6a48, { seg: 6 });
    for (const X of [0.9, 3.3]) for (const z of [-1.5, 1.5]) p.log([X, -0.1, z], [X, z < 0 ? 2.5 : 3.05, z], 0.12, W.dark, { seg: 6 }); for (let i = 0; i < 6; i++) p.board([0.6 + i * 0.6, 3.25 + (i % 2) * 0.05, 1.95], [0.6 + i * 0.6, 2.55 + (i % 2) * 0.05, -1.95], [1, 0, 0], 0.62, 0.08, p.vary(W.grey, 0.14)); for (const y of [0.8, 1.6]) { p.board([0.75, y, -0.9], [3.45, y, -0.9], [0, 0, 1], 0.85, 0.09, p.vary(W.board)); for (let i = 0; i < 5; i++) p.at(1.0 + i * 0.55, y + 0.05, -0.9, 0, () => YARD_THINGS.pot(p, 0.22 + 0.05 * ((i * 3) % 3), p.pick([0xb4694a, 0xa87452, 0xc48a62]))); }
    p.at(2.1, 0, 0.9, 0, () => { p.loft([[[0, 0, 0], 0.12], [[0, 0.8, 0], 0.12]], 'log0', W.dark, { seg: 6 }); p.loft([[[0, 0.8, 0], 0.45], [[0, 0.92, 0], 0.45]], 'end0', W.cut, { seg: 12, ends: 'end0', endColor: W.cut }); }); p.ball(3.2, 0.1, 1.9, 0.75, 0.42, 0.6, 'daub', 0xa07a5a, { seg: 9 }); },
  // iron from bog ore: a narrow clay stack, bellows of hide, a heap of charcoal and a basket of ore
  bloomery(p) { const W = YARD_WOOD, x = -1.0; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; if (Math.sin(a) > 0.8) continue; p.ball(x + Math.cos(a) * 1.25, 0.15, Math.sin(a) * 1.25, 0.46, 0.44, 0.42, 'stone', p.vary(0x8e877c, 0.14), { seg: 7, ring: 4 }); }
    p.loft([[0, 1.25], [0.8, 1.18], [1.7, 0.98], [2.6, 0.80], [3.4, 0.72], [3.6, 0.78]].map(([y, r]) => [[x, y, 0], r]), 'daub', 0x9d7a60, { seg: 13, around: true, turn: 0, round: true }); p.loft([[[x, 3.6, 0], 0.76], [[x, 3.5, 0], 0.50], [[x, 3.3, 0], 0.02]], 'ember', 0x9a5a34, { seg: 11, turn: 0 }); for (const y of [1.0, 2.2, 3.1]) p.loft([[[x, y - 0.06, 0], 1.18 - y * 0.13], [[x, y + 0.06, 0], 1.17 - y * 0.13]], 'withe', 0x8a7250, { seg: 13 });
    p.loft([[[x, 0.42, 1.08], 0.40, 0.38], [[x, 0.42, 1.30], 0.36, 0.34]], 'stone', 0x7e766c, { seg: 9, turn: 0 }); p.loft([[[x, 0.42, 1.31], 0.35, 0.33], [[x, 0.42, 1.30], 0.02]], 'ember', 0xff8f3c, { seg: 9, turn: 0 }); p.ball(x + 0.1, 0.03, 1.95, 0.65, 0.14, 0.45, 'stone', 0x5c5450, { seg: 8, ring: 4 });
    p.at(x - 2.2, 0, 0.1, 0, () => { p.board([-0.7, 0.62, 0], [0.75, 0.72, 0], [0, 0, 1], 1.0, 0.1, W.board); p.loft([[[-0.65, 0.80, 0], 0.46, 0.14], [[0.0, 0.95, 0], 0.50, 0.30], [[0.75, 0.82, 0], 0.18, 0.12]], 'cloth', 0x8a6244, { seg: 9 }); p.rod([0.75, 0.80, 0], [1.4, 0.72, 0], 0.07, 'stone', W.iron, { seg: 6 }); p.log([-0.4, 0, 0.4], [-0.4, 0.62, 0.4], 0.09, W.dark, { seg: 5 }); p.log([-0.4, 0, -0.4], [-0.4, 0.62, -0.4], 0.09, W.dark, { seg: 5 }); p.rod([-0.6, 1.0, 0], [-1.2, 1.45, 0], 0.05, 'log0', W.board, { seg: 5 }); });
    p.ball(2.4, 0.15, -0.9, 1.35, 0.85, 1.2, 'rock', 0x55504c, { seg: 10, ring: 6, lump: 0.1 }); for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.8 + (i % 5) * 0.18; p.ball(2.4 + Math.cos(a) * r, 0.5 - r * 0.24, -0.9 + Math.sin(a) * r, 0.20, 0.13, 0.17, 'rock', p.vary(0x4a4542, 0.2), { seg: 5, ring: 3 }); } p.at(1.3, 0, 1.6, 0.4, () => { YARD_THINGS.basket(p, 0.42); p.ball(0, 0.5, 0, 0.38, 0.2, 0.38, 'rock', 0x9a5c40, { seg: 8, ring: 4 }); }); p.at(2.8, 0, 1.5, 0, () => YARD_THINGS.tub(p, 0.5)); },
  // the smithy is open to the street: the fire must be seen
  smithy(p) { const W = YARD_WOOD, A = 3.7, F = 2.6, H = 3.3, wall = new THREE.Color(0x8c7252); for (let i = 0; i < 7; i++) { const y = 0.24 + i * 0.46; p.log([-A - 0.35, y, -F], [A + 0.35, y, -F], 0.26, wall, { seg: 7, bend: 0 }); for (const q of [-1, 1]) p.log([q * A, y + 0.23, -F - 0.35], [q * A, y + 0.23, q < 0 ? F + 0.35 : -0.2], 0.26, wall, { seg: 7, bend: 0 }); }
    for (const [x, z] of [[A, F], [0.2, F], [A, 0]]) p.log([x, -0.1, z], [x, H + 0.1, z], 0.20, W.dark, { seg: 7 }); p.log([-A - 0.5, H + 0.15, F], [A + 0.6, H + 0.15, F], 0.2, W.dark, { seg: 7 }); p.log([-A - 0.5, H + 0.15, -F], [A + 0.6, H + 0.15, -F], 0.2, W.dark, { seg: 7 });
    const top = H + 2.5; for (const s of [-1, 1]) { p.quad([-A - 0.6, H + 0.02, s * (F + 0.6)], [A + 0.6, H + 0.02, s * (F + 0.6)], [A + 0.6, top, 0], [-A - 0.6, top, 0], 'dark', 0xb09a80, { n: [0, -1, 0] }); for (let i = 0; i < 13; i++) { const x = -A - 0.4 + (i + 0.5) * (2 * A + 0.8) / 13; p.board([x, H + 0.04 - (i % 3) * 0.04 + (i % 2) * 0.1, s * (F + 0.75)], [x, top + 0.12 + (i % 2) * 0.1, s * -0.05], [1, 0, 0], 0.70, 0.1, p.vary(0x7f6a52, 0.14)); } } p.log([-A - 0.8, top + 0.32, 0], [A + 0.8, top + 0.32, 0], 0.17, W.dark, { seg: 6 }); for (const q of [-1, 1]) p.quad([q * A, H, -F], [q * A, H, F], [q * A, top - 0.1, 0.03], [q * A, top - 0.1, -0.03], 'plank0', 0x7f6a52, { n: [q, 0, 0], both: true });
    p.at(1.8, 0, -1.1, 0, () => { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; for (let j = 0; j < 3; j++) p.ball(Math.cos(a) * 0.95, 0.18 + j * 0.34, Math.sin(a) * 0.75, 0.34, 0.22, 0.30, 'stone', p.vary(0x968e83, 0.15), { seg: 6, ring: 4 }); } p.ball(0, 1.05, 0, 0.72, 0.16, 0.55, 'ember', 0xff9a48, { seg: 9, ring: 4 }); p.loft([[[0, 2.2, -0.35], 0.95, 0.8], [[0, 3.6, -0.3], 0.42, 0.40], [[0, 6.4, -0.2], 0.36, 0.34]], 'daub', 0xa38a72, { seg: 10 }); }); p.at(-0.6, 0, 0.5, 0, () => { p.loft([[[0, 0, 0], 0.48], [[0, 0.95, 0], 0.42]], 'log1', 0x7d6146, { seg: 10, ends: 'end0', endColor: W.cut }); p.box(0.05, 1.1, 0, 0.75, 0.26, 0.34, 'stone', 0x6d6f73); p.loft([[[0.42, 1.12, 0], 0.13], [[0.85, 1.18, 0], 0.03]], 'stone', 0x6d6f73, { seg: 7 }); p.rod([-0.1, 1.28, 0.1], [0.5, 1.4, -0.5], 0.04, 'log0', W.board, { seg: 5 }); p.box(-0.12, 1.30, 0.12, 0.2, 0.16, 0.34, 'stone', 0x55585d); }); p.at(-2.4, 0, 0.9, 0, () => YARD_THINGS.tub(p, 0.5)); p.at(-2.6, 0, -1.4, 0.2, () => YARD_THINGS.bench(p, 1.9)); for (let i = 0; i < 4; i++) p.rod([-2.9 + i * 0.35, 2.4, -F + 0.35], [-2.9 + i * 0.35, 1.5 - (i % 2) * 0.2, -F + 0.36], 0.05, 'stone', W.iron, { seg: 5 }); p.ball(4.4, 0.1, -1.4, 0.75, 0.55, 0.8, 'rock', 0x4f4a47, { seg: 8, ring: 5 }); },
  // hay under a roof on four posts
  haybarn(p) { const W = YARD_WOOD; for (const x of [-2.7, 2.7]) for (const z of [-2.1, 2.1]) { p.log([x, -0.2, z], [x, 3.5, z], 0.17, W.dark, { seg: 7 }); p.rod([x, 2.4, z], [x * 0.68, 3.4, z], 0.08, 'log0', W.dark, { seg: 5 }); } for (const z of [-2.1, 2.1]) p.log([-3.3, 3.5, z], [3.3, 3.5, z], 0.16, W.dark, { seg: 7 }); for (const x of [-2.7, 2.7]) p.log([x, 3.6, -2.4], [x, 3.6, 2.4], 0.14, W.dark, { seg: 7 });
    p.loft([[0.0, 2.35, 1.7], [0.6, 2.5, 1.85], [1.6, 2.4, 1.75], [2.6, 2.0, 1.45], [3.3, 1.2, 0.9], [3.6, 0.1, 0.1]].map(([y, a, b]) => [[0, y, 0], a, b]), 'thatch', 0xd9b863, { seg: 14, around: true, turn: 0, round: true }); for (let i = 0; i < 70; i++) { const a = i * 2.4, y = 0.2 + (i % 11) * 0.27, r = 1.02 - y * 0.10; p.leaf([Math.cos(a) * 2.45 * r, y, Math.sin(a) * 1.82 * r], a, 0.7, 0.07, -0.4 - (i % 5) * 0.2, 0.7, 'blade', p.vary(0xdcbc68, 0.14)); } p.rod([3.0, 0.1, 2.5], [2.6, 2.3, 1.9], 0.05, 'log0', W.board, { seg: 5 });
    p.at(0, 0, 0, 0, () => paintCabin3D(p, { w: 6, d: 4.4, H: 3.5, k: 0.62, part: 'roof', roof: 'thatch', wall: new THREE.Color(W.log), roofCol: new THREE.Color(0xe2b966), over: 0.7, gable: 0.55, lite: true, pitch: 1.02 })); },
  // a hay heap round a pole
  heap(p) { p.loft([[-0.3, 1.75], [0.3, 2.0], [1.1, 1.85], [2.0, 1.35], [2.8, 0.75], [3.3, 0.30], [3.5, 0.02]].map(([y, r]) => [[0, y, 0], r]), 'thatch', 0xffffff, { seg: 13, around: true, turn: 0, round: true }); p.rod([0, 3.2, 0], [0.05, 4.2, 0], 0.07, 'log0', 0x8a6a48, { seg: 5 }); for (let i = 0; i < 44; i++) { const a = i * 2.4, y = 0.1 + (i % 9) * 0.33, r = 2.0 - y * 0.42 - (y > 2 ? (y - 2) * 0.35 : 0); p.leaf([Math.cos(a) * r, y, Math.sin(a) * r], Math.PI / 2 - a, 0.55, 0.06, -0.6, 0.8, 'blade', p.vary(0xffffff, 0.08)); } },
  // the common granary stands on posts with flat stones, so that mice do not get in
  granary(p) { const W = YARD_WOOD, A = 2.9; for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) { if (!x && !z) continue; p.log([x * A * 0.88, -0.2, z * A * 0.88], [x * A * 0.88, 1.35, z * A * 0.88], 0.27, W.dark, { seg: 7 }); p.ball(x * A * 0.88, 1.42, z * A * 0.88, 0.52, 0.13, 0.52, 'stone', p.vary(0xa39c90, 0.1), { seg: 9, ring: 4 }); }
    for (const z of [-1, 0, 1]) p.log([-A - 0.7, 1.72, z * A * 0.88], [A + 0.7, 1.72, z * A * 0.88], 0.24, W.dark, { seg: 7 }); for (let i = 0; i < 9; i++) p.board([-A - 0.6 + i * (2 * A + 1.2) / 8, 2.0, -A - 0.3], [-A - 0.6 + i * (2 * A + 1.2) / 8, 2.0, A + 1.5], [1, 0, 0], 0.82, 0.12, p.vary(W.board, 0.12)); p.at(0, 2.05, 0, 0, () => paintCabin3D(p, { w: A * 2, d: A * 2, H: 3.3, k: 0.72, wall: new THREE.Color(0xa88c66), roof: 'thatch', roofCol: new THREE.Color(0xe2b966), door: true, doorW: 0.72, doorH: 2.3, plainDoor: true, over: 1.25, gable: 0.95, lite: true, pitch: 1.12 }));
    for (const x of [-1, 1]) { p.log([x * (A + 0.45), 2.0, A + 1.35], [x * (A + 0.45), 4.9, A + 1.0], 0.13, W.dark, { seg: 6 }); p.log([x * (A + 0.45), 2.9, A + 1.35], [x * 0.95, 2.9, A + 1.35], 0.09, W.board, { seg: 6 }); p.log([x * 0.95, 2.0, A + 1.35], [x * 0.95, 3.0, A + 1.35], 0.09, W.board, { seg: 6 }); } for (const x of [-0.5, 0.5]) p.log([x, 0, A + 2.75], [x, 2.3, A + 1.45], 0.10, W.board, { seg: 6 }); for (let i = 0; i < 6; i++) { const t = (i + 0.6) / 6.4; p.board([-0.55, 2.2 * t, A + 2.75 - 1.3 * t], [0.55, 2.2 * t, A + 2.75 - 1.3 * t], [0, 0, 1], 0.24, 0.09, p.vary(W.board)); } p.at(-2.1, 2.08, A + 0.75, 0, () => YARD_THINGS.sack(p, 0.42)); p.at(-1.35, 2.08, A + 0.85, 1, () => YARD_THINGS.sack(p, 0.38)); p.at(2.1, 0, A + 1.9, 0, () => YARD_THINGS.basket(p, 0.45)); },
  // a long house with a gallery along the front: tavern, inn and pilgrims' house differ in length, roof and what stands under the eaves
  gallery(p, L, D, roof, what) { const W = YARD_WOOD, H = 4.0, k = 0.76, A = L / 2, F = D / 2, z = -0.9, P = F + 2.1; p.at(0, 0, z, 0, () => { paintCabin3D(p, { w: L, d: D, H, k, wall: new THREE.Color(what === 'inn' ? 0xa68a62 : 0x9c7f5a), roof, roofCol: new THREE.Color(FORM_BASE[roof]).multiplyScalar(0.96), door: true, windows: true, stones: true, over: 0.75, gable: 0.7, lite: true }); paintFlue3D(p, A * 0.56, H + F * 0.5, -F * 0.42, F * 0.62 + 0.4, 0.52);
      const n = Math.max(3, Math.round(L / 2.6)); for (let i = 0; i <= n; i++) { const x = -A + 0.2 + i * (L - 0.4) / n; p.log([x, -0.1, P], [x, 2.95, P], 0.15, W.dark, { seg: 7 }); if (i < n && Math.abs(x + (L - 0.4) / n / 2) > 1.3) { const x1 = x + (L - 0.4) / n; p.log([x, 1.15, P], [x1, 1.15, P], 0.09, W.board, { seg: 6 }); for (let j = 1; j < 5; j++) p.rod([x + (x1 - x) * j / 5, 0.3, P], [x + (x1 - x) * j / 5, 1.15, P], 0.05, 'log0', W.board, { seg: 5 }); } } p.log([-A - 0.3, 3.0, P], [A + 0.3, 3.0, P], 0.16, W.dark, { seg: 7 }); for (let i = 0, m = Math.round(L / 0.62); i < m; i++) { const x = -A - 0.1 + (i + 0.5) * (L + 0.2) / m; p.board([x, 2.92 + (i % 2) * 0.07, P + 0.45], [x, 3.98 + (i % 2) * 0.07, F + 0.5], [1, 0, 0], (L + 0.2) / m * 1.1, 0.09, p.vary(W.grey, 0.14)); } for (let i = 0, m = Math.round(L / 0.9); i < m; i++) p.board([-A + (i + 0.5) * L / m, 0.20, F + 0.3], [-A + (i + 0.5) * L / m, 0.20, P + 0.15], [1, 0, 0], L / m * 0.96, 0.14, p.vary(W.board, 0.12)); });
    const front = z + P - 0.8; p.at(-A * 0.58, 0.27, front - 0.55, 0, () => { YARD_THINGS.bench(p, 2.2); }); p.at(A * 0.80, 0.27, front - 0.4, 0, () => YARD_THINGS.tub(p, 0.46, false)); if (what === 'tavern') { p.at(A * 0.80, 0.27, front - 1.5, 0, () => YARD_THINGS.tub(p, 0.46, false)); p.at(A + 0.9, 0, front - 1.2, 0, () => YARD_THINGS.tub(p, 0.56, false)); p.at(A + 1.1, 0, front + 0.1, 0.3, () => YARD_THINGS.tub(p, 0.5, false)); for (let i = 0; i < 3; i++) p.at(-A * 0.58 - 0.6 + i * 0.5, 1.36, front - 0.55, 0, () => YARD_THINGS.pot(p, 0.17, 0xb4694a)); p.log([1.35, 3.3, z + P + 0.2], [1.35, 3.3, z + P + 1.5], 0.07, W.dark, { seg: 5 }); for (let i = 0; i < 26; i++) { const a = i * 2.4; p.leaf([1.35, 2.75 + (i % 6) * 0.09, z + P + 1.25], a, 0.42, 0.22, 0.2 + (i % 3) * 0.3, 0.6, 'leaf', p.vary(0x7f9a50, 0.14)); } }
    if (what === 'inn') { p.at(-A - 0.2, 0, front + 0.5, 1.2, () => YARD_THINGS.cart(p, 2)); p.at(A * 0.62, 0.27, front - 0.4, 0, () => YARD_THINGS.sack(p, 0.42)); } if (what === 'hostel') for (let i = 0; i < 5; i++) p.rod([A * 0.45 + i * 0.16, 0.27, front - 1.0], [A * 0.48 + i * 0.17, 2.6, front - 1.72], 0.045, 'log0', p.vary(W.board, 0.15), { seg: 5 }); },
  // the workshop: a big log house, an open shed beside it, timber waiting its turn
  workshop(p) { const W = YARD_WOOD; p.at(-2.2, 0, -0.4, 0, () => { paintCabin3D(p, { w: 8.6, d: 7.0, H: 4.3, k: 0.84, wall: new THREE.Color(0x987b56), roof: 'plank', roofCol: new THREE.Color(FORM_BASE.plank), door: true, doorW: 1.3, windows: true, stones: true, over: 0.9, gable: 0.8, lite: true }); paintFlue3D(p, 2.2, 6.3, -1.7, 2.6, 0.62); });
    const x0 = 2.9, x1 = 7.2; for (const x of [x0 + 0.2, x1]) for (const z of [-2.9, 0, 2.9]) p.log([x, -0.1, z], [x, x > 5 ? 2.7 : 3.7, z], 0.18, W.dark, { seg: 7 }); for (const x of [x0 + 0.2, x1]) p.log([x, x > 5 ? 2.75 : 3.75, -3.4], [x, x > 5 ? 2.75 : 3.75, 3.4], 0.17, W.dark, { seg: 7 }); for (let i = 0; i < 11; i++) p.board([x0 - 0.2, 4.0 + (i % 2) * 0.07, -3.3 + i * 0.66], [x1 + 0.6, 2.75 + (i % 2) * 0.07, -3.3 + i * 0.66], [0, 0, 1], 0.70, 0.1, p.vary(W.grey, 0.14));
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) p.log([x0 + 0.9, 0.3 + r * 0.48, -2.5 + i * 0.56 + r * 0.28], [x1 - 0.3, 0.3 + r * 0.48, -2.5 + i * 0.56 + r * 0.28], 0.27, 0x9a7a56, { seg: 8 }); for (let i = 0; i < 6; i++) p.board([x0 + 0.8, 0.2 + i * 0.16, 1.0 + (i % 2) * 0.1], [x1 - 0.2, 0.2 + i * 0.16, 1.0 + (i % 2) * 0.1], [0, 0, 1], 0.95, 0.13, p.vary(0xc9a878, 0.08));
    p.at(5.0, 0, 3.9, 0.2, () => { for (const x of [-1.1, 1.1]) for (const q of [-1, 1]) p.log([x + q * 0.35, 0, q * 0.35], [x - q * 0.18, 1.35, -q * 0.18], 0.08, W.dark, { seg: 5 }); p.log([-1.9, 1.35, 0], [2.0, 1.35, 0], 0.27, 0xb08f64, { seg: 8 }); }); p.at(-0.9, 0, 4.5, 0.4, () => { YARD_THINGS.block(p, true); YARD_THINGS.chips(p, 26, () => 0); }); p.at(-5.8, 0, 3.9, 0, () => YARD_THINGS.tub(p, 0.55)); p.at(-4.4, 0, 4.0, 0, () => YARD_THINGS.basket(p, 0.45)); },
  // the watermill; its wheel is a form of its own, for it turns
  mill(p) { const W = YARD_WOOD; for (let i = 0; i < 46; i++) { const s = i % 4, t = ((i * 29) % 47) / 47 * 2 - 1, y = (i % 3) * 0.42 - 0.5, X = s < 2 ? t * 3.1 : (s === 2 ? -3.2 : 3.2), Z = s < 2 ? (s ? 2.75 : -2.75) : t * 2.7; p.ball(X - 0.6, y, Z, 0.55, 0.33, 0.5, 'stone', p.vary(0xa09a8f, 0.14), { seg: 7, ring: 4 }); } p.box(-0.6, 0, 0, 6.2, 1.5, 5.3, 'masonry', 0x9c948a); p.at(-0.6, 0.8, 0, 0, () => { paintCabin3D(p, { w: 6.0, d: 5.2, H: 4.4, k: 0.74, wall: new THREE.Color(0x9c7f5a), roof: 'plank', roofCol: new THREE.Color(FORM_BASE.plank), door: true, windows: true, over: 0.8, gable: 0.75, lite: true }); });
    p.at(-0.6, 0.8, 2.6, 0, () => { for (const x of [-2.6, 2.6]) p.log([x, -0.9, 1.7], [x, 2.6, 1.7], 0.14, W.dark, { seg: 6 }); p.log([-2.9, 2.65, 1.7], [2.9, 2.65, 1.7], 0.14, W.dark, { seg: 6 }); for (let i = 0; i < 9; i++) p.board([-2.7 + i * 0.68, 2.65 + (i % 2) * 0.06, 2.1], [-2.7 + i * 0.68, 3.6 + (i % 2) * 0.06, 0.2], [1, 0, 0], 0.72, 0.09, p.vary(W.grey, 0.14)); for (let i = 0; i < 7; i++) p.board([-2.6 + i * 0.87, 0.0, 0.2], [-2.6 + i * 0.87, 0.0, 1.9], [1, 0, 0], 0.84, 0.12, p.vary(W.board, 0.12)); p.at(-1.7, 0.05, 0.9, 0, () => YARD_THINGS.sack(p, 0.45)); p.at(-0.9, 0.05, 1.1, 0.8, () => YARD_THINGS.sack(p, 0.42)); p.at(1.9, 0.05, 0.9, 0, () => YARD_THINGS.tub(p, 0.45, false)); });
    for (const z of [-0.7, 0.7]) for (let j = 0; j < 4; j++) p.ball(5.0, -0.9 + j * 0.6, z, 0.55, 0.40, 0.5, 'stone', p.vary(0xa09a8f, 0.14), { seg: 7, ring: 4 }); p.log([2.4, 1.9, 0], [5.3, 1.9, 0], 0.22, W.dark, { seg: 8 }); for (const z of [-0.55, 0.55]) p.board([3.2, 4.5, z - 3.4], [3.2, 4.1, z * 0.6 - 0.9], [1, 0, 0], 0.1, 0.5, W.board); p.board([3.75, 4.35, -4.4], [3.75, 4.0, -0.9], [1, 0, 0], 1.0, 0.1, W.grey); },
  wheel(p) { const W = YARD_WOOD, R = 2.35; for (const x of [-0.42, 0.42]) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, b = (i + 1) / 16 * 6.283, P = (r, t) => [x, Math.sin(t) * r, Math.cos(t) * r]; p.board(P(R - 0.18, a), P(R - 0.18, b), P(1, (a + b) / 2).map((v, q) => q ? v : 0), 0.42, 0.13, p.vary(W.board, 0.1)); if (i % 2 === 0) p.rod(P(0.2, a), P(R - 0.3, a), 0.09, 'log0', p.vary(W.dark, 0.1), { seg: 5 }); } for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; p.board([-0.5, Math.sin(a) * (R - 0.02), Math.cos(a) * (R - 0.02)], [0.5, Math.sin(a) * (R - 0.02), Math.cos(a) * (R - 0.02)], [0, Math.sin(a), Math.cos(a)], 0.66, 0.08, p.vary(W.board, 0.13)); } p.loft([[[-0.7, 0, 0], 0.34], [[0.7, 0, 0], 0.34]], 'log1', W.dark, { seg: 10, ends: 'end0', endColor: W.cut }); },
  // a watch tower of logs with an open top
  tower(p) { const W = YARD_WOOD, wall = new THREE.Color(0x9c7f5a), A = 2.1, H = 9.4; for (let i = 0; i < 20; i++) { const y = 0.24 + i * 0.47, a = A * (1 - i * 0.006); for (const s of [-1, 1]) { p.log([-a - 0.38, y, s * a], [a + 0.38, y, s * a], 0.27, wall, { seg: 7, bend: 0 }); p.log([s * a, y + 0.23, -a - 0.38], [s * a, y + 0.23, a + 0.38], 0.27, wall, { seg: 7, bend: 0 }); } } p.box(0, H / 2, 0, A * 1.8, H, A * 1.8, 'dark', 0xffffff);
    for (const s of [-1, 1]) { p.box(0, 6.6, s * (A + 0.2), 0.35, 1.3, 0.2, 'dark', 0xffffff); p.box(s * (A + 0.2), 4.3, 0, 0.2, 1.3, 0.35, 'dark', 0xffffff); } for (let i = 0; i < 4; i++) p.board([-0.52 + i * 0.35, 0.1, A + 0.32], [-0.52 + i * 0.35, 2.4, A + 0.32], [1, 0, 0], 0.34, 0.12, p.vary(W.board, 0.12)); p.board([-0.95, 2.5, A + 0.36], [0.95, 2.5, A + 0.36], [0, 1, 0], 0.3, 0.3, W.dark);
    const B = 2.9; for (const s of [-1, 1]) for (const t of [-0.8, 0, 0.8]) p.log([t * A, H + 0.15, -B - 0.3], [t * A, H + 0.15, B + 0.3], 0.16, W.dark, { seg: 6 }); for (let i = 0; i < 9; i++) p.board([-B + i * B / 4, H + 0.42, -B], [-B + i * B / 4, H + 0.42, B], [1, 0, 0], B / 4 * 0.96, 0.12, p.vary(W.board, 0.12)); for (const x of [-1, 1]) for (const z of [-1, 1]) p.log([x * B * 0.94, H + 0.3, z * B * 0.94], [x * B * 0.94, H + 3.3, z * B * 0.94], 0.16, W.dark, { seg: 6 }); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { p.board([-B + (i + 0.5) * B / 4, H + 0.4, s * B], [-B + (i + 0.5) * B / 4, H + 1.5 + (i % 2) * 0.08, s * B], [1, 0, 0], B / 4 * 0.95, 0.1, p.vary(W.grey, 0.13)); p.board([s * B, H + 0.4, -B + (i + 0.5) * B / 4], [s * B, H + 1.5 + (i % 2) * 0.08, -B + (i + 0.5) * B / 4], [0, 0, 1], B / 4 * 0.95, 0.1, p.vary(W.grey, 0.13)); }
    const y0 = H + 3.3, top = y0 + 2.7, E = B + 0.6; for (let s = 0; s < 4; s++) p.at(0, 0, 0, s * Math.PI / 2, () => { p.quad([-E, y0 - 0.02, E], [E, y0 - 0.02, E], [0.02, top, 0.02], [-0.02, top, 0.02], 'plank1', 0x6d5640, { both: true }); for (let r = 0; r < 4; r++) { const a = r / 4, b = (r + 1) / 4 + 0.03, e0 = E * (1 - a), e1 = E * Math.max(0, 1 - b), Y = t => y0 + (top - y0) * t; p.quad([-e0, Y(a) + 0.16, e0], [e0, Y(a) + 0.16, e0], [e1, Y(b), e1], [-e1, Y(b), e1], 'shingle', p.vary(FORM_BASE.shingle, 0.08), { uv: [[0, 1], [1, 1], [1 - a * 0.5, 0], [a * 0.5, 0]], both: true }); } }); p.log([0, top - 0.2, 0], [0, top + 1.3, 0], 0.12, W.dark, { seg: 6 }); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; p.ball(Math.cos(a) * 2.75, 0.02, Math.sin(a) * 2.75, 0.55, 0.36, 0.5, 'stone', p.vary(0x9d968a, 0.14), { seg: 7, ring: 4 }); } },
  // the great temple: three log frames one over another on a stone footing, like the old stave churches, but of thick logs
  temple(p) { const W = YARD_WOOD, wall = new THREE.Color(0x967650), box = (A, y0, n) => { p.box(0, y0 + n * 0.25, 0, A * 1.86, n * 0.5, A * 1.86, 'dark', 0xffffff); for (let i = 0; i < n; i++) { const y = y0 + 0.25 + i * 0.5; for (const s of [-1, 1]) { p.log([-A - 0.42, y, s * A], [A + 0.42, y, s * A], 0.29, wall, { seg: 7, bend: 0 }); p.log([s * A, y + 0.25, -A - 0.42], [s * A, y + 0.25, A + 0.42], 0.29, wall, { seg: 7, bend: 0 }); } } }, skirt = (E, I, y0, y1, rows) => { for (let s = 0; s < 4; s++) p.at(0, 0, 0, s * Math.PI / 2, () => { for (let r = 0; r < rows; r++) { const a = r / rows, b = (r + 1) / rows + 0.02, e = t => E + (I - E) * Math.min(1, t), Y = t => y0 + (y1 - y0) * Math.min(1, t); for (const q of [-1, 1]) p.quad([q < 0 ? -e(a) : 0, Y(a) + 0.22, e(a)], [q < 0 ? 0 : e(a), Y(a) + 0.22, e(a)], [q < 0 ? 0 : e(b), Y(b), e(b)], [q < 0 ? -e(b) : 0, Y(b), e(b)], 'shingle', p.vary(0x8d7355, 0.08), { uv: [[0, 1], [1, 1], [1, 0], [0, 0]] }); p.quad([-e(a), Y(a) + 0.22, e(a)], [e(a), Y(a) + 0.22, e(a)], [e(a), Y(a), e(a)], [-e(a), Y(a), e(a)], 'dark', 0xd8c4a8, { n: [0, -0.3, 1] }); } p.quad([-E, y0 + 0.02, E], [E, y0 + 0.02, E], [I, y1 - 0.05, I], [-I, y1 - 0.05, I], 'dark', 0xa89478, { n: [0, -1, -0.4] }); }); };
    p.box(0, 0.35, 0, 11.2, 1.9, 11.2, 'masonry', 0xb0a99d); for (let i = 0; i < 40; i++) { const a = i % 4, t = ((i * 23) % 41) / 41 * 2 - 1; p.ball(a < 2 ? t * 5.6 : (a - 2.5) * 11.3, 1.1 - (i % 3) * 0.55, a < 2 ? (a - 0.5) * 11.3 : t * 5.6, 0.62, 0.36, 0.5, 'stone', p.vary(0xa69f94, 0.13), { seg: 7, ring: 4 }); }
    box(3.9, 1.3, 9); for (let s = 0; s < 4; s++) p.at(0, 0, 0, s * Math.PI / 2, () => { for (const x of [-4.9, -2.4, 2.4, 4.9]) p.log([x, 1.2, 4.95], [x, 3.7, 4.95], 0.18, W.dark, { seg: 7 }); p.log([-5.2, 3.75, 4.95], [5.2, 3.75, 4.95], 0.17, W.dark, { seg: 7 }); }); skirt(5.6, 3.7, 3.7, 5.4, 3); skirt(4.7, 2.5, 6.0, 9.0, 4); box(2.4, 8.4, 6); skirt(3.2, 1.4, 11.5, 14.2, 4); box(1.35, 13.6, 5); skirt(2.0, 1.0, 16.2, 17.6, 2); for (let s = 0; s < 4; s++) p.at(0, 0, 0, s * Math.PI / 2, () => { p.box(0, 14.9, 1.62, 0.5, 1.2, 0.12, 'dark', 0xffffff); for (const q of [-1, 1]) p.board([q * 0.9, 17.3, 1.7], [q * -0.25, 18.9, 1.7], [1, 1, 0], 0.3, 0.12, W.dark); });
    for (let i = 0; i < 6; i++) p.board([-1.0 + i * 0.4, 1.35, 4.25], [-1.0 + i * 0.4, 4.0, 4.25], [1, 0, 0], 0.39, 0.14, p.vary(W.board, 0.12)); for (const q of [-1, 1]) p.board([q * 1.35, 1.25, 4.3], [q * 1.35, 4.4, 4.3], [1, 0, 0], 0.36, 0.36, W.dark); p.board([-1.8, 4.35, 4.34], [1.8, 4.35, 4.34], [0, 1, 0], 0.42, 0.42, W.dark); for (let i = 0; i < 4; i++) p.board([-1.7, 1.15 - i * 0.34, 5.9 + i * 0.5], [1.7, 1.15 - i * 0.34, 5.9 + i * 0.5], [0, 0, 1], 0.56, 0.2, p.vary(W.grey)); },
  // the keep on its mound: a stone foot, a log house above it, a fighting gallery
  keep(p) { const W = YARD_WOOD, wall = new THREE.Color(0x97795a), A = 4.0; for (let s = 0; s < 4; s++) p.at(0, 0, 0, s * Math.PI / 2, () => { for (let r = 0; r < 3; r++) for (const q of [-1, 0]) p.quad([q * 4.5, -1.2 + r * 1.9, 4.5 - r * 0.06], [(q + 1) * 4.5, -1.2 + r * 1.9, 4.5 - r * 0.06], [(q + 1) * 4.5, 0.7 + r * 1.9, 4.44 - r * 0.06], [q * 4.5, 0.7 + r * 1.9, 4.44 - r * 0.06], 'masonry', p.vary(0xaaa397, 0.05)); p.box(s % 2 ? 2 : -2, 2.9, 4.46, 0.3, 1.3, 0.1, 'dark', 0xffffff); });
    p.box(0, 7.4, 0, A * 1.9, 5.6, A * 1.9, 'dark', 0xffffff); for (let i = 0; i < 10; i++) { const y = 4.75 + i * 0.52; for (const s of [-1, 1]) { p.log([-A - 0.45, y, s * A], [A + 0.45, y, s * A], 0.30, wall, { seg: 7, bend: 0 }); p.log([s * A, y + 0.26, -A - 0.45], [s * A, y + 0.26, A + 0.45], 0.30, wall, { seg: 7, bend: 0 }); } } const B = 5.0, H = 9.9; for (let s = 0; s < 4; s++) p.at(0, 0, 0, s * Math.PI / 2, () => { for (const x of [-3, -1, 1, 3]) p.log([x, H - 1.3, A], [x, H + 0.1, B], 0.13, W.dark, { seg: 6 }); for (let i = 0; i < 14; i++) p.board([-B + (i + 0.5) * B / 7, H, B], [-B + (i + 0.5) * B / 7, H + 1.5 + (i % 2) * 0.1, B], [1, 0, 0], B / 7 * 0.96, 0.12, p.vary(W.grey, 0.13)); p.box(0, 7.3, A + 0.24, 0.4, 1.3, 0.12, 'dark', 0xffffff); p.log([B * 0.96, H, B * 0.96], [B * 0.96, H + 3.2, B * 0.96], 0.18, W.dark, { seg: 6 }); p.log([-B, H + 3.2, B * 0.96], [B, H + 3.2, B * 0.96], 0.16, W.dark, { seg: 6 });
      p.quad([-5.7, H + 3.08, 5.7], [5.7, H + 3.08, 5.7], [0.02, H + 7.7, 0.02], [-0.02, H + 7.7, 0.02], 'plank1', 0x6d5640, { both: true }); for (let r = 0; r < 6; r++) { const a = r / 6, b = (r + 1) / 6 + 0.02, E = 5.7, e = t => E * Math.max(0, 1 - t), Y = t => H + 3.1 + 4.6 * t; for (const q of [-1, 1]) p.quad([q < 0 ? -e(a) : 0, Y(a) + 0.2, e(a)], [q < 0 ? 0 : e(a), Y(a) + 0.2, e(a)], [q < 0 ? 0 : e(b), Y(b), e(b)], [q < 0 ? -e(b) : 0, Y(b), e(b)], 'shingle', p.vary(0x86705a, 0.08), { uv: [[0, 1], [1, 1], [1, 0], [0, 0]], both: true }); } }); p.box(0, H, 0, B * 2, 0.2, B * 2, 'plank1', W.board); for (let i = 0; i < 5; i++) p.board([-0.85 + i * 0.42, -1.0, 4.62], [-0.85 + i * 0.42, 2.2, 4.62], [1, 0, 0], 0.41, 0.16, p.vary(W.board, 0.12)); for (const y of [-0.2, 1.5]) p.board([-1.0, y, 4.74], [1.0, y, 4.74], [0, 1, 0], 0.22, 0.08, W.iron, { tile: 'stone' }); p.log([0, H + 7.5, 0], [0, H + 9.1, 0], 0.14, W.dark, { seg: 6 }); },
  // a landing stage: posts driven into the bottom, cross beams, a deck of split boards worn in the middle
  pier(p) { const W = YARD_WOOD; for (const z of [-2.6, 0.9, 4.4, 7.9, 10.8]) { for (const x of [-1.95, 1.95]) p.log([x + 0.12, -5.5, z], [x, z > 10 ? 3.3 : 2.35, z + 0.05], 0.27, W.dark, { seg: 7 }); p.log([-2.35, 1.0, z], [2.35, 1.0, z], 0.20, W.dark, { seg: 7 }); if (z > 0 && z < 10) p.rod([-1.95, -3.4, z], [1.95, 0.8, z], 0.11, 'log0', W.dark, { seg: 5 }); } for (const x of [-1.5, 0, 1.5]) p.log([x, 1.26, -4.1], [x, 1.26, 11.2], 0.17, W.dark, { seg: 6 });
    for (let i = 0; i < 27; i++) { const z = -3.95 + i * 0.57, s = (i * 7 % 5 - 2) * 0.06; p.board([-2.2 + s, 1.50 + (i % 3) * 0.02, z], [2.2 + s, 1.50 + (i % 4) * 0.015, z + (i % 5 - 2) * 0.02], [0, 0, 1], 0.53, 0.12, p.vary(i % 6 ? W.board : W.grey, 0.14)); } for (const x of [-1.95, 1.95]) for (let j = 0; j < 4; j++) p.loft([[[x, 2.2 + j * 0.10, 10.85], 0.33], [[x, 2.28 + j * 0.10, 10.85], 0.33]], 'withe', 0xcbb084, { seg: 9 });
    p.at(-1.45, 1.56, 2.0, 0, () => YARD_THINGS.tub(p, 0.46, false)); p.at(-1.3, 1.56, 3.2, 0.4, () => YARD_THINGS.basket(p, 0.42)); p.at(1.4, 1.56, 7.0, 0, () => { for (let i = 0; i < 4; i++) p.loft([[[0, 0.06 + i * 0.09, 0], 0.46 - i * 0.05], [[0, 0.14 + i * 0.09, 0], 0.45 - i * 0.05]], 'withe', p.vary(0xcbb084, 0.08), { seg: 11 }); }); p.rod([1.9, 1.6, 4.4], [1.75, 4.1, 4.2], 0.06, 'log0', W.board, { seg: 5 }); },
  // a shelter of poles and spruce boughs
  shelter(p) { const W = YARD_WOOD; for (const z of [-1.6, 1.5]) for (const s of [-1, 1]) p.log([s * 1.75, -0.1, z], [-s * 0.22, 2.85, z], 0.10, W.dark, { seg: 6 }); p.log([0, 2.62, -1.9], [0, 2.62, 1.9], 0.10, W.dark, { seg: 6 }); for (const s of [-1, 1]) { p.quad([s * 1.72, 0, -1.6], [s * 1.72, 0, 1.5], [0, 2.55, 1.5], [0, 2.55, -1.6], 'dark', 0xb8a68c, { both: true }); for (let r = 0; r < 4; r++) { const t0 = r / 4, t1 = (r + 1) / 4 + 0.05; for (let j = 0; j < 9; j++) { const z = -1.75 + j * 0.4 + (r % 2) * 0.15, X = t => s * 1.95 * (1 - t), Y = t => 0.05 + 2.7 * t; p.quad([X(t0) + s * 0.12, Y(t0) + 0.10, z - 0.10], [X(t0) + s * 0.12, Y(t0) + 0.08, z + 0.42], [X(t1), Y(t1), z + 0.34], [X(t1), Y(t1), z - 0.02], j % 3 ? 'thatch' : 'turf', p.vary(j % 3 ? 0xc9a562 : 0x7d8a4e, 0.12), { n: [s * 0.8, 0.6, 0], both: true }); } } }
    p.box(0, 0.10, -0.2, 2.2, 0.16, 2.6, 'thatch', 0xd0b070); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; p.ball(Math.cos(a) * 0.62, 0.05, 3.0 + Math.sin(a) * 0.62, 0.22, 0.17, 0.2, 'stone', p.vary(0x958d82, 0.14), { seg: 6, ring: 4 }); } for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; p.rod([Math.cos(a) * 0.45, 0.1, 3.0 + Math.sin(a) * 0.45], [0, 0.42, 3.0], 0.07, 'log2', 0x54443a, { seg: 5 }); } p.at(1.9, 0, 1.4, 0, () => YARD_THINGS.basket(p, 0.3)); },
  // four steps of a wall of field stones, laid dry and capped with slabs
  fieldwall(p) { const L = 4, H = 5, D = 0.85; for (const s of [-1, 1]) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) p.quad([(i * 2 - 2) * s, j * 2.5 - (j ? 0 : 0.8), s * (D - j * 0.07)], [(i * 2) * s, j * 2.5 - (j ? 0 : 0.8), s * (D - j * 0.07)], [(i * 2) * s, j * 2.5 + 2.4, s * (D - 0.07 - j * 0.07)], [(i * 2 - 2) * s, j * 2.5 + 2.4, s * (D - 0.07 - j * 0.07)], 'masonry', p.vary(0xb4ada0, 0.05), { n: [0, 0.05, s], uv: i % 2 ? [[1, 1], [0, 1], [0, 0], [1, 0]] : [[0, 1], [1, 1], [1, 0], [0, 0]] }); for (let i = 0; i < 5; i++) p.ball(-1.6 + i * 0.8, H - 0.08, (i % 2) * 0.1, 0.52, 0.22, 0.98, 'stone', p.vary(0xa8a196, 0.13), { seg: 7, ring: 4 }); for (let i = 0; i < 7; i++) p.ball(-1.8 + i * 0.6, 0.0, (i % 2 ? 1 : -1) * (D + 0.12), 0.36, 0.28, 0.24, 'stone', p.vary(0x9d968a, 0.15), { seg: 6, ring: 4 }); },
  // the old trees of a sacred grove: split trunks, thick boughs, ribbons
  oldOak(p) { const c = 0x86705a; p.loft([[[0, -0.3, 0], 1.25, 1.1], [[0.05, 0.5, 0], 0.82, 0.76], [[0.12, 2.0, 0.05], 0.66, 0.62], [[0.0, 3.6, 0.1], 0.62, 0.60], [[-0.1, 4.6, 0], 0.44, 0.42]], 'log3', c, { seg: 10 }); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, l = 1.6 + (i % 3) * 0.5, y = 3.1 + (i % 3) * 0.5; p.loft([[[0, y, 0], 0.30], [[Math.cos(a) * l * 0.55, y + 0.95, Math.sin(a) * l * 0.55], 0.20], [[Math.cos(a) * l, y + 2.1, Math.sin(a) * l], 0.09]], 'log2', p.vary(c, 0.08), { seg: 6 }); p.rod([Math.cos(a) * 0.6, 0.25, Math.sin(a) * 0.6], [Math.cos(a) * 1.7, -0.15, Math.sin(a) * 1.7], 0.24, 'log3', p.vary(c, 0.08), { r2: 0.07, seg: 6 }); } },
  // a fruit tree: a short trunk that parts low; the leaves come from the common crowns
  apple(p) { const c = 0x8a7258; p.loft([[[0, -0.2, 0], 0.46], [[0.05, 0.5, 0], 0.30], [[0.10, 1.5, 0.05], 0.25], [[0.05, 2.0, 0], 0.22]], 'log2', c, { seg: 8 }); for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4, l = 1.25 + (i % 2) * 0.45; p.loft([[[0.05, 1.7 + (i % 3) * 0.12, 0], 0.17], [[Math.cos(a) * l * 0.5, 2.6, Math.sin(a) * l * 0.5], 0.12], [[Math.cos(a) * l, 3.9 + (i % 2) * 0.5, Math.sin(a) * l], 0.05]], 'log2', p.vary(c, 0.08), { seg: 6 }); p.rod([Math.cos(a) * l * 0.55, 2.7, Math.sin(a) * l * 0.55], [Math.cos(a + 0.7) * l * 1.1, 3.5, Math.sin(a + 0.7) * l * 1.1], 0.06, 'log0', p.vary(c, 0.08), { r2: 0.025, seg: 5 }); } },
  fruit(p) { p.ball(0, 0, 0, 0.5, 0.48, 0.5, 'plain', 0xffffff, { seg: 7, ring: 5 }); },
  // the god of the grove, cut from one trunk
  idol(p) { const W = 0x9a7d58; p.loft([[[0, -0.2, 0], 0.72], [[0, 0.4, 0], 0.60], [[0, 2.2, 0], 0.55], [[0, 2.45, 0], 0.42], [[0, 2.7, 0], 0.55], [[0, 3.6, 0], 0.58], [[0, 3.75, 0], 0.70], [[0, 3.95, 0], 0.60], [[0, 4.5, 0], 0.18]], 'log1', W, { seg: 12, ends: 'end0' }); p.board([-0.38, 3.32, 0.52], [0.38, 3.32, 0.52], [0, 1, 0], 0.13, 0.22, 0x7a6044); p.board([0, 3.3, 0.60], [0, 2.95, 0.62], [1, 0, 0], 0.15, 0.2, 0x8a6e4c); for (const s of [-1, 1]) { p.box(s * 0.2, 3.16, 0.56, 0.15, 0.09, 0.06, 'dark', 0xffffff); p.rod([s * 0.52, 2.0, 0.1], [s * 0.12, 1.35, 0.56], 0.10, 'log0', 0x8a6e4c, { seg: 6 }); } for (let i = 0; i < 5; i++) p.rod([-0.24 + i * 0.12, 2.86, 0.55], [-0.12 + i * 0.06, 2.12, 0.62], 0.06, 'withe', 0x8a6e4c, { seg: 5 }); for (const y of [0.8, 1.1]) p.loft([[[0, y, 0], 0.62], [[0, y + 0.1, 0], 0.62]], 'dark', 0xc8b49a, { seg: 12 }); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; p.ball(Math.cos(a) * 1.35, 0.02, Math.sin(a) * 1.35, 0.36, 0.22, 0.32, 'stone', p.vary(0x9d968a, 0.14), { seg: 6, ring: 4 }); } },
  // a cross of two hewn beams, gilded
  cross(p) { const G = 0xe2b450; p.board([0, -0.3, 0], [0, 3.0, 0], [1, 0, 0], 0.34, 0.24, G); p.board([-0.9, 2.05, 0.03], [0.9, 2.05, 0.03], [0, 1, 0], 0.32, 0.26, G); },
  // a tall stone set on end long ago
  menhir(p, i) { const h = 4.2 + i * 0.7, r = 0.72 + i * 0.1; p.loft([[[0, -0.6, 0], r * 1.05, r * 0.78], [[0.05, h * 0.3, 0], r, r * 0.72], [[0.16 * i, h * 0.7, 0.05], r * 0.82, r * 0.6], [[0.10, h * 0.93, 0], r * 0.55, r * 0.42], [[0.05, h, 0], r * 0.12, r * 0.10]], 'rock', 0xb0aaa0, { seg: 9, around: true, round: true }); for (let j = 0; j < 7; j++) p.leaf([Math.cos(j) * r, -0.02, Math.sin(j) * r * 0.8], j * 0.9, 0.7, 0.09, 1.3, 0.5, 'blade', p.vary(0x8f9a5a, 0.15)); }
};
