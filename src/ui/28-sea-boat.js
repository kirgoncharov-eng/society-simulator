/* ---------- «За морем»: the boat that goes there (engine — 58-sea.js, the page — 49-sea.js) ---------- */
// One boat on the island, built before the player's eyes: logs on the sand, a keel on blocks, ribs, strake after strake,
// the mast; then she lies in the water under a rolled sail. The same boat carries him over the sea and lies at the other
// shore while he is there. Clinker planks, a curl on the stem, a striped sail: own geometry, a handful of draw calls.
const SEAB = { g: null, at: 0, cache: null };
const seaTwo = P => { const n = Math.hypot(P.dx, P.dy) || 1; return [-1, 1].map(sd => ({ x: P.x - P.dy / n * sd * 12, y: P.y + P.dx / n * sd * 12, dx: P.dx, dy: P.dy })); }; // the berths of two boats that came at once
const seaBoatsAt = W0 => (W0.sea ? [W0.sea.guest ? W0.sea.at : W0.sea.boat, ...(!W0.sea.sail ? [] : W0.sea.sail.with ? [W0.sea.sail.at, ...seaTwo(W0.sea.sail.at)] : [W0.sea.sail.at])].filter(Boolean) : []); // where she lies, where others land: nothing grows there
const SEAB_HALF = 8.6, SEAB_STRAKES = 6;
// places on board, in the boat's own frame: [forward, aside, height, seated]; the first is the helmsman
const SEAB_SEAT = [[-5.6, 0, 0.95, 0], [-2.7, 1, 1, 1], [-2.7, -1, 1, 1], [2.4, 1, 1, 1], [2.4, -1, 1, 1], [5, 0.5, 1, 1], [-4.2, -0.9, 0.95, 1]], SEAB_K = 0.86;
const seabHalf = u => 2.35 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.5)), 0.72);
const seabTop = u => 1.55 + 2.1 * Math.pow(Math.abs(u), 3.2), seabKeel = u => -0.85 + 1.5 * Math.pow(Math.abs(u), 5);
const seabEdge = (u, s) => ({ x: u * SEAB_HALF, y: seabKeel(u) + (seabTop(u) - seabKeel(u)) * Math.pow(s, 1.25), z: seabHalf(u) * Math.pow(Math.sin(s * Math.PI / 2), 0.7) });
// a little builder: boxes, bars and tubes melted into one coloured mesh
function seabMelt(T) {
  const P = [], N = [], K = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), s = new T.Vector3(), c = new T.Color(), up = new T.Vector3(0, 1, 0);
  const take = (geo, mat, color) => { const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(mat), p = g.attributes.position, n = g.attributes.normal; c.set(color); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); K.push(c.r, c.g, c.b); } };
  const box = new T.BoxGeometry(1, 1, 1), rod = new T.CylinderGeometry(1, 1, 1, 7), ball = new T.IcosahedronGeometry(1, 1);
  const o = {
    box: (x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) => { take(box, m.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s.set(sx, sy, sz)), color); return o; },
    ball: (x, y, z, sx, sy, sz, color) => { take(ball, m.compose(v.set(x, y, z), q.identity(), s.set(sx, sy, sz)), color); return o; },
    bar: (a, b, r, color) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), l = d.length() || 1e-3; q.setFromUnitVectors(up, d.normalize()); take(rod, m.compose(A.add(B).multiplyScalar(0.5), q, s.set(r, l * 1.02, r)), color); return o; },
    line: (pts, r, color, end = r) => { for (let i = 1; i < pts.length; i++) o.bar(pts[i - 1], pts[i], r + (end - r) * i / pts.length, color); return o; },
    mesh: mat => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); const x = new T.Mesh(g, mat); x.castShadow = x.receiveShadow = true; return x; }
  };
  return o;
}
function seaBoatMake(T) {
  const G = new T.Group(), mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), M = {}, put = (k, m) => { M[k] = m; G.add(m); return m; }, wood = 0x9a7147, dark = 0x5c4028, pale = 0xb98e5c, rope = 0xc9b48a;
  // the hull: strake after strake from the keel up, so that it can be shown half built
  const P = [], K = [], c = new T.Color(), tone = [0x6d4c30, 0x7c5938, 0x71502f, 0x83603c, 0x76532f, 0xa3512f], n = 30, quad = (a, b, d, e, col) => { c.set(col); for (const p of [a, b, d, b, e, d]) { P.push(p.x, p.y, p.z); K.push(c.r, c.g, c.b); } };
  for (let k = 0; k < SEAB_STRAKES; k++) for (const side of [1, -1]) for (let i = 0; i < n; i++) {
    const u0 = i / n * 2 - 1, u1 = (i + 1) / n * 2 - 1, lap = 0.09, at = (u, s, out) => { const p = seabEdge(u, s), w = seabHalf(u) > 0.05 ? out : 0; return { x: p.x, y: p.y, z: (p.z + w) * side }; }, low = Math.max(0, k / SEAB_STRAKES - 0.04), a = at(u0, low, lap), b = at(u1, low, lap), d = at(u0, (k + 1) / SEAB_STRAKES, 0), e = at(u1, (k + 1) / SEAB_STRAKES, 0);
    if (side > 0) quad(a, b, d, e, tone[k]); else quad(b, a, e, d, tone[k]);
  }
  const hg = new T.BufferGeometry(); hg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); hg.setAttribute('color', new T.Float32BufferAttribute(K, 3)); hg.computeVertexNormals(); put('hull', new T.Mesh(hg, mat)); M.hull.castShadow = M.hull.receiveShadow = true; M.hull.userData.row = P.length / 3 / SEAB_STRAKES;
  { // a side that has been on fire: the upper strakes are coal from the mast to the bow, ragged at the edges
    const Q = [], C = [], t = new T.Color(), put3 = (p, z, o) => Q.push(p.x, p.y, (p.z + 0.22) * z); for (const z of [1, -1]) for (let k = 2; k < SEAB_STRAKES; k++) for (let i = 0; i < 16; i++) { const from = -0.2 - k * 0.055, u0 = from + i * 0.062, u1 = u0 + 0.062; if ((i < 2 || i > 13) && (i + k) % 2 || k === 2 && i % 5 === 0) continue; const a = seabEdge(u0, k / SEAB_STRAKES), b = seabEdge(u1, k / SEAB_STRAKES), d = seabEdge(u0, (k + 1) / SEAB_STRAKES), e = seabEdge(u1, (k + 1) / SEAB_STRAKES); t.set([0x5a3a1e, 0x6a4626, 0x4a2e18][(i * 5 + k * 3) % 7 % 3]); for (const p of z > 0 ? [a, b, d, b, e, d] : [b, a, e, a, d, e]) { put3(p, z); C.push(t.r, t.g, t.b); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(Q, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); put('char', new T.Mesh(g, mat));
  }
  { // keel, stem and stern: they rise into a curl
    const b = seabMelt(T), curl = sg => { const pts = [[sg * 7.2, -0.35, 0], [sg * 8.1, 0.25, 0], [sg * 8.7, 1.5, 0], [sg * 9.1, 3.1, 0], [sg * 9.3, 4.5, 0]], tip = sg > 0 ? 1 : 0.75; for (let i = 0; i <= 7; i++) { const w = i * 0.62; pts.push([sg * (9.3 - tip * (1 - Math.cos(w)) * (0.62 - i * 0.045)), 4.5 + tip * Math.sin(w) * (0.72 - i * 0.05), 0]); } return pts; };
    b.box(0, -0.98, 0, 14.6, 0.34, 0.34, dark); b.line(curl(1), 0.21, 0x7a4a2a, 0.12); b.line(curl(-1), 0.2, 0x7a4a2a, 0.12); put('keel', b.mesh(mat));
  }
  { const b = seabMelt(T); for (let i = -4; i <= 4; i++) { const u = i * 0.19; for (const sd of [1, -1]) { const pts = []; for (let k = 0; k <= 6; k++) { const p = seabEdge(u, k / 6); pts.push([p.x, p.y + 0.05 + (k === 6 ? 0.12 : 0), Math.max(0, p.z - 0.12) * sd]); } b.line(pts, 0.1, pale); } } put('ribs', b.mesh(mat)); }
  { // floor above the water line (the sea is not seen through her), benches, a rail, the steering oar
    const b = seabMelt(T); for (let i = -7; i <= 7; i++) { const u = i * 0.115, w = Math.max(0.2, seabHalf(u) * 0.9); b.box(u * SEAB_HALF, 0.2, 0, 0.95, 0.09, w * 2, i % 2 ? wood : 0x8e683f); }
    for (const x of [-2.7, 2.4, 5]) b.box(x, 0.98, 0, 0.62, 0.12, seabHalf(x / SEAB_HALF) * 1.92, pale); for (const sd of [1, -1]) { const pts = []; for (let i = -12; i <= 12; i++) { const p = seabEdge(i / 12.6, 1); pts.push([p.x, p.y + 0.06, (p.z + 0.03) * sd]); } b.line(pts, 0.12, 0x5f3a22); }
    b.box(-5.7, 0.78, 0, 2.3, 0.14, 2.7, 0x8e683f); // the helmsman's boards
    b.bar([-7.1, 2.9, 1.15], [-8.5, -1.4, 1.55], 0.1, pale).box(-8.45, -1.1, 1.53, 0.62, 1.5, 0.1, pale, 0, 0, 0.32).bar([-7.1, 2.8, 1.2], [-6.2, 3, 0.5], 0.08, wood); put('fit', b.mesh(mat));
  }
  { const b = seabMelt(T); b.bar([0.5, 0.1, 0], [0.5, 11.4, 0], 0.19, 0x8a6238).ball(0.5, 11.5, 0, 0.3, 0.34, 0.3, 0xa3512f); for (const [x, z] of [[8.6, 0], [-7.9, 0], [-1.6, 2.1], [-1.6, -2.1]]) b.bar([0.5, 11, 0], [x, x > 8 ? 3.4 : x < -7 ? 2.8 : 1.6, z], 0.035, rope); b.bar([0.75, 9.7, -4.5], [0.75, 9.7, 4.5], 0.13, 0x8a6238); put('mast', b.mesh(mat)); }
  { const b = seabMelt(T); for (let i = -6; i <= 6; i++) b.ball(0.78, 9.35 - (i % 2 ? 0.05 : 0), i * 0.66, 0.36, 0.34, 0.46, i % 3 ? 0xe9dcbd : 0xb4523a); put('furl', b.mesh(mat)); }
  { // the sail: eight cloths, two of them red, with a belly of wind
    const nx = 16, ny = 9, w = 8.6, h = 7.2, P2 = [], K2 = [], at = (i, j) => { const z = (i / nx - 0.5), y = j / ny, belly = Math.cos(z * Math.PI) * Math.sin(Math.min(1, y * 0.86 + 0.14) * Math.PI) * 1.75; return [0.9 + belly, 9.6 - y * h, z * w * (1 - 0.06 * Math.sin(y * Math.PI))]; };
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { c.set([2, 3, 6, 7, 10, 11].includes(i) && [2, 3, 10, 11].includes(i) ? 0xb4523a : 0xeee2c4); if (j === ny - 1) c.multiplyScalar(0.9); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) { P2.push(...at(i + a, j + b)); K2.push(c.r, c.g, c.b); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P2, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K2, 3)); g.computeVertexNormals(); put('sail', new T.Mesh(g, mat)); M.sail.castShadow = true;
  }
  { const b = seabMelt(T), sack = (x, z, y) => b.ball(x, 0.62 + y, z, 0.58, 0.45, 0.5, 0xcdb88c).ball(x, 1.05 + y, z, 0.16, 0.14, 0.16, 0xb9a273); sack(-0.6, 0.6, 0); sack(-0.7, -0.6, 0); sack(-0.6, 0, 0.55); b.box(1.25, 0.6, 0.45, 0.8, 0.62, 0.9, 0x7c5a38).box(1.25, 0.94, 0.45, 0.86, 0.1, 0.96, 0x6a4a2c); put('load', b.mesh(mat)); }
  for (const sd of [1, -1]) { const b = seabMelt(T); for (const x of [-1.7, 3.4]) b.bar([x, 1.75, sd * 1.1], [x - 0.5, -0.9, sd * 6.4], 0.085, pale).box(x - 0.46, -0.62, sd * 5.9, 0.42, 0.08, 1.5, pale, sd * 0.45); put(sd > 0 ? 'oarR' : 'oarL', b.mesh(mat)); }
  { const b = seabMelt(T); for (const x of [-4.6, 0, 4.6]) b.box(x, -1.55, 0, 0.6, 0.85, 2.6, dark); for (const [x, z] of [[-3, 2.7], [3, 2.7], [-3, -2.7], [3, -2.7]]) b.bar([x, -1.9, z * 1.25], [x, 0.9, z * 0.86], 0.12, wood); put('stocks', b.mesh(mat)); }
  { const b = seabMelt(T); [[0, 0], [0.9, 0], [0.45, 0.72]].forEach(([y, h], i) => b.bar([-3.8 + i * 0.3, -1.5 + h, 6 + y], [4.4 - i * 0.4, -1.5 + h, 6.3 + y], 0.4, i % 2 ? 0x8a6540 : 0x7b5836)); for (let i = 0; i < 9; i++) b.box(-3 + i * 0.8, -1.82, 4.2 + (i * 7 % 5) * 0.3, 0.3, 0.05, 0.16, 0xd6b98a, 0, i, 0); put('logs', b.mesh(mat)); }
  { // the wake: two arms of foam behind her
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const x = cv.getContext('2d'); for (const s of [-1, 1]) for (let i = 0; i < 150; i++) { const y = i * 1.7, w = 6 + y * 0.2, a = 0.5 * (1 - y / 256) * (0.55 + 0.45 * Math.sin(i * 1.7)); x.fillStyle = `rgba(250,253,250,${Math.max(0, a)})`; x.beginPath(); x.ellipse(64 + s * w * 0.95, y, 2.2 + y * 0.028, 1.8, s * 0.5, 0, 7); x.fill(); } const g = x.createLinearGradient(0, 0, 0, 200); g.addColorStop(0, 'rgba(250,253,250,.5)'); g.addColorStop(1, 'rgba(250,253,250,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(58, 0); x.lineTo(70, 0); x.lineTo(84, 200); x.lineTo(44, 200); x.fill();
    const t = new T.CanvasTexture(cv), m = new T.Mesh(new T.PlaneGeometry(15, 30).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(-20, 0, 0), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); put('wake', m); m.renderOrder = 3;
  }
  G.userData.M = M; G.visible = false; G.scale.setScalar(SEAB_K); V3.scene.add(G); return SEAB.g = G;
}
// true when the whole hull footprint (bow, stern, beam) sits over genuine open water, clear of banks/bluffs
function seaHullWet(x, y, ux, uy) {
  const lim = WATER_Y - 0.55;
  return gh(x, y) <= lim
    && gh(x + ux * 7.6, y + uy * 7.6) <= lim
    && gh(x - ux * 7.6, y - uy * 7.6) <= lim
    && gh(x - uy * 3.2, y + ux * 3.2) <= lim
    && gh(x + uy * 3.2, y - ux * 3.2) <= lim;
}
// how the boat of this world lies today: on the stocks, or in the water by the beach
function seaBoatRest(B, p) {
  if (!B) return null;
  const key = `${B.x},${B.y},${B.dx},${B.dy},${p >= 1}`;
  const C = SEAB.cache && SEAB.cache.h === V3.heights ? SEAB.cache : (SEAB.cache = { h: V3.heights });
  if (C[key]) return { ...C[key], p };
  const n = Math.hypot(B.dx, B.dy) || 1;
  let ux = B.dx / n, uy = B.dy / n, r = 0;
  // Find true shoreline along (ux, uy) up to 120 units
  while (r < 120 && gh(B.x + ux * r, B.y + uy * r) > WATER_Y + 0.15) r += 1;
  // Fallback if the stored direction did not reach water (e.g. steep headland): scan 8 directions for nearest water
  if (r >= 120 && gh(B.x + ux * r, B.y + uy * r) > WATER_Y + 0.15) {
    let bestR = 121, bestUx = ux, bestUy = uy;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, dx = Math.cos(a), dy = Math.sin(a);
      let d = 0;
      while (d < bestR && gh(B.x + dx * d, B.y + dy * d) > WATER_Y + 0.15) d += 2;
      if (d < bestR) { bestR = d; bestUx = dx; bestUy = dy; }
    }
    if (bestR <= 120) { r = bestR; ux = bestUx; uy = bestUy; }
  }
  let out = p >= 1 ? r + 8.5 : Math.max(-6, r - 13);
  if (p >= 1) {
    // Push smoothly seaward until the entire hull clears steep banks & shallows
    while (out < r + 42 && !seaHullWet(B.x + ux * out, B.y + uy * out, ux, uy)) out += 1.5;
  }
  const x = B.x + ux * out, y = B.y + uy * out;
  let dry = 0, slope = 0;
  if (p < 1) {
    const h0 = gh(x, y), hF = gh(x + ux * 4.5, y + uy * 4.5), hB = gh(x - ux * 4.5, y - uy * 4.5);
    dry = Math.max(WATER_Y + 0.4, Math.min(h0, (hF + hB) * 0.5)) + 1.45;
    slope = Math.max(-0.18, Math.min(0.18, Math.atan2(hF - hB, 9) * 0.65));
  }
  C[key] = { x, y, ang: Math.atan2(uy, ux), edge: r, afloat: p >= 1, dry, slope };
  return { ...C[key], p };
}
// she rides the water: her place, her roll and pitch at this moment; by a storm they come from the waves under her
function seaBoatPlace(P, now, G = SEAB.g || seaBoatMake(THREE)) {
  const p = P.p ?? 1, done = p >= 1, wild = P.wild ?? (S && S.weather && S.weather.kind === 'storm' ? 0.6 : 0.25), t = reduce ? 0 : now / 1000, W = done && SEAW.k > 0.02;
  let px = P.x, pz = P.y, y = P.dry, rz = P.slope || 0, rx = 0;
  G.rotation.order = 'YXZ';
  if (W) {
    const c = Math.cos(P.ang), s = Math.sin(P.ang), h = (f, a) => seaWaveH(px + f * c - a * s, pz + f * s + a * c, t), b = h(-6, 0), f = h(6, 0), l = h(0, -3), r = h(0, 3);
    y = WATER_Y + 0.35 + (b + f + l + r) / 4; rz = Math.atan2(f - b, 12) * 0.9; rx = -Math.atan2(r - l, 6) * 0.8;
  } else if (done) {
    // Safety slide off steep shore/shallow bank if an afloat boat pose lands over dry ground
    if (V3.heights && gh(px, pz) > WATER_Y - 0.35) {
      const gx = gh(px + 2, pz) - gh(px - 2, pz), gz = gh(px, pz + 2) - gh(px, pz - 2);
      const gl = Math.hypot(gx, gz);
      const sx = gl > 0.01 ? -gx / gl : Math.cos(P.ang), sz = gl > 0.01 ? -gz / gl : Math.sin(P.ang);
      for (let step = 0; step < 20 && gh(px, pz) > WATER_Y - 0.45; step++) { px += sx * 2; pz += sz * 2; }
    }
    y = WATER_Y + 0.08 + Math.sin(t * 1.25) * 0.14 * (1 + wild * 1.8);
    rz = Math.sin(t * 1.05 + 0.6) * (0.02 + wild * 0.08);
    rx = Math.sin(t * 0.83) * (0.025 + wild * 0.08);
  }
  G.position.set(px, y, pz); G.rotation.set(rx, -P.ang, rz); G.updateMatrixWorld(true); return G;
}
/* --- the sea that has risen: a surface of its own round the boat, only for the scenes of a storm --- */
const SEAW = { k: 0, want: 0, m: null, x: 0, z: 0, a: 0 };
const SEAW_D = [[0, 78, 0.62, 5.2], [0.7, 41, 0.24, 4.1], [-0.9, 27, 0.14, 3.4]]; // turn from the main wind, length, share, speed
function seaWaveH(x, z, t, n) {
  let h = 0, gx = 0, gz = 0; const A = 7.4 * SEAW.k;
  for (const [turn, len, part, v] of SEAW_D) { const a = SEAW.a + turn, c = Math.cos(a), s = Math.sin(a), k = Math.PI * 2 / len, q = (x * c + z * s) * k - t * v * k * 1.6, sn = Math.sin(q), up = (sn + 1) / 2, sh = up * up * (3 - 2 * up) * 0.35 + up * up * 0.65; h += (sh * 2 - 0.86) * part; if (n) { const d = (0.35 * (6 * up - 6 * up * up) + 1.3 * up) * Math.cos(q) * k * part; gx += d * c; gz += d * s; } }
  if (n) { n.x = -gx * A; n.z = -gz * A; } return h * A + 3 * SEAW.k; // the lowest trough stays over the bottom
}
function seaWaves(now) {
  if (!SEAW.want && SEAW.k < 0.02) { SEAW.k = 0; if (SEAW.m && SEAW.m.visible) { SEAW.m.visible = false; if (V3.water) V3.water.visible = true; } return; }
  const T = THREE, NA = 120, NR = 74, t = reduce ? 0 : now / 1000; SEAW.k += (SEAW.want - SEAW.k) * (window.__winterFast || SEAW.cut ? 1 : 0.025); SEAW.cut = false;
  if (!SEAW.m) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 512); let r = 7; const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 520; i++) { const a = R() * 512, b = R() * 512, l = 20 + R() * 76, up = R() < 0.42; x.strokeStyle = up ? `rgba(255,255,255,${0.35 + R() * 0.4})` : `rgba(${60 + R() * 40 | 0},${92 + R() * 40 | 0},${104 + R() * 30 | 0},${0.12 + R() * 0.25})`; x.lineWidth = 1 + R() * (up ? 2.4 : 5); for (const o of [0, -512, 512]) { x.beginPath(); x.moveTo(a + o, b); x.quadraticCurveTo(a + o + l / 2, b - 5 - R() * 7, a + o + l, b + R() * 5); x.stroke(); } }
    const map = new T.CanvasTexture(cv); map.wrapS = map.wrapT = T.RepeatWrapping; const g = new T.BufferGeometry(), n = (NA + 1) * NR, ix = []; for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
    for (let i = 0; i + 1 < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } g.setIndex(ix); SEAW.m = new T.Mesh(g, new T.MeshLambertMaterial({ map, vertexColors: true })); SEAW.m.frustumCulled = false; SEAW.m.receiveShadow = true; V3.scene.add(SEAW.m);
  }
  const g = SEAW.m.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, K = g.attributes.color.array, U = g.attributes.uv.array, n = { x: 0, z: 0 }; let q = 0; SEAW.m.visible = true; if (V3.water) V3.water.visible = false;
  for (let i = 0; i < NR; i++) {
    const r = i < 56 ? 1 + i * 3.4 : 188 * Math.pow(1.235, i - 55), fade = r < 190 ? 1 : Math.max(0, 1 - (r - 190) / 420), far = Math.min(1, r / 500);
    for (let j = 0; j <= NA; j++, q++) {
      const a = j / NA * Math.PI * 2, x = SEAW.x + Math.cos(a) * r, z = SEAW.z + Math.sin(a) * r; let h = 0; n.x = n.z = 0; if (fade > 0) h = seaWaveH(x, z, t, n) * fade;
      P[q * 3] = x; P[q * 3 + 1] = WATER_Y + h; P[q * 3 + 2] = z; const l = 1 / Math.hypot(n.x * fade, 1, n.z * fade); N[q * 3] = n.x * fade * l; N[q * 3 + 1] = l; N[q * 3 + 2] = n.z * fade * l;
      const e = Math.max(-1, Math.min(1, (h - 3 * SEAW.k) / 6)), foam = Math.max(0, e - 0.48 + 0.16 * Math.sin(x * 0.31 + z * 0.17) + 0.1 * Math.sin(z * 0.73 - x * 0.4)) * 2.1 * (1 - far), lit = 0.5 + e * 0.24; K[q * 3] = Math.min(1, 0.33 * lit * 1.5 + foam * 0.62); K[q * 3 + 1] = Math.min(1, 0.52 * lit * 1.5 + foam * 0.52); K[q * 3 + 2] = Math.min(1, 0.56 * lit * 1.5 + foam * 0.5);
      U[q * 2] = x / 46 + t * 0.03; U[q * 2 + 1] = z / 46;
    }
  }
  for (const k of ['position', 'normal', 'color', 'uv']) g.attributes[k].needsUpdate = true;
}
// the boat of the page: SEA.pose while the sea is on the screen, her berth at all other times
function seaBoatDraw(W0, now) {
  seaBoatTwins(W0, now);
  const Z = W0 && W0.sea; let P = null; if (SEA.on && SEA.pose) P = SEA.pose; else if (Z && Z.guest) P = seaBoatRest(Z.at, 1); else if (Z && Z.boat && !(Z.trip && Z.st !== 'ready')) P = seaBoatRest(Z.boat, Z.boat.p / Z.boat.need);
  if (!P) { if (SEAB.g) SEAB.g.visible = false; return; }
  seaBoatDress(seaBoatPlace(P, now), P, now);
}
// what of her is seen today: half built, under sail, on oars, laden
function seaBoatDress(G, P, now) {
  const M = G.userData.M, p = P.p ?? 1, done = p >= 1, t = reduce ? 0 : now / 1000, far = !SEA.on && Math.hypot(V3.cam.position.x - P.x, V3.cam.position.z - P.y) > 900;
  G.visible = !far; if (far) return;
  M.keel.visible = p > 0.1; M.ribs.visible = p > 0.3; { const k = p >= 0.75 ? SEAB_STRAKES : Math.max(0, Math.floor((p - 0.33) / 0.42 * SEAB_STRAKES)); M.hull.visible = k > 0; M.hull.geometry.setDrawRange(0, k * M.hull.userData.row); }
  M.fit.visible = p > 0.76; M.mast.visible = p > 0.88 && !P.nomast; M.furl.visible = done && !P.sail && !P.nomast; M.sail.visible = done && !!P.sail && !P.nomast; if (M.sail.visible) M.sail.scale.x = (P.slack ? 0.25 : 1) * (1 + Math.sin(t * 2.1) * 0.06);
  M.char.visible = done && !!P.burnt; M.load.visible = done && !!P.load; M.stocks.visible = !done; M.logs.visible = !done; M.wake.visible = done && !!P.go && SEAW.k < 0.1; if (M.wake.visible) { M.wake.position.y = (WATER_Y + 0.12 - G.position.y) / SEAB_K; M.wake.material.opacity = 0.55 + Math.sin(t * 3) * 0.08; }
  for (const k of ['oarR', 'oarL']) { M[k].visible = done && !!P.row; if (P.row) { M[k].rotation.y = Math.sin(t * 1.9) * 0.22 * (k === 'oarR' ? 1 : -1); M[k].rotation.x = Math.cos(t * 1.9) * 0.1 * (k === 'oarR' ? 1 : -1); } }
}
// where a person on board is now: the place, the height of the deck, which way he looks
// their boats (49-sea-sails): the same hull under a striped sail
function seaBoatTwin(i) {
  const L = SEAB.twins || (SEAB.twins = []); if (L[i]) return L[i]; const A = SEAB.g || seaBoatMake(THREE), G = A.clone(), M = {}; for (const k in A.userData.M) M[k] = G.children[A.children.indexOf(A.userData.M[k])]; G.userData = { M };
  const g = M.sail.geometry.clone(), K = g.attributes.color, P = g.attributes.position, c = new THREE.Color(); for (let j = 0; j < K.count; j++) { const band = Math.floor((P.getZ(j - j % 3) + 40) / 1.5) % 2; c.set(band ? 0x9c3b2a : 0xe6d3a6); K.setXYZ(j, c.r, c.g, c.b); } M.sail.geometry = g; G.visible = false; V3.scene.add(G); return L[i] = G;
}
function seaBoatTwins(W0, now) {
  const V = W0 && W0.sea && !W0.sea.guest && W0.sea.sail, L = SEA.on ? SEA.sails || [] : V ? sailPoses(V, 0) : []; L.forEach((P, i) => seaBoatDress(seaBoatPlace(P, now, seaBoatTwin(i)), P, now)); (SEAB.twins || []).forEach((G, i) => { if (i >= L.length) G.visible = false; });
}
function seaBoatSeat(P, i, G = SEAB.g) {
  const [fx, sz, h, sit] = SEAB_SEAT[i % SEAB_SEAT.length], c = Math.cos(P.ang), s = Math.sin(P.ang), v = (SEAB.v || (SEAB.v = new THREE.Vector3())).set(fx, h, sz).applyMatrix4(G.matrixWorld);
  return { x: v.x, y: v.z, up: v.y, pose: sit ? 'sit' : '', look: { x: P.x + (fx + 40) * c, y: P.y + (fx + 40) * s } };
}
