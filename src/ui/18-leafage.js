/* ---------- Leaves, needles, straw and woven switches: silhouettes that are not balloons and boxes ---------- */
// Only shapes. They stand in the pools of 18-nature-g6 and 18-model-registry, so not one extra draw call.

function leafRandom3D(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function leafMesh3D(T) {
  const pos = [], norm = [], rgb = [], uv = [], idx = [], c = new T.Color();
  return {
    vert(p, n, col, k, u = 0.5, v = 0.5) { pos.push(p.x, p.y, p.z); norm.push(n.x, n.y, n.z); rgb.push(Math.min(1, col.r * k), Math.min(1, col.g * k), Math.min(1, col.b * k)); uv.push(u, v); return pos.length / 3 - 1; },
    // the side of a triangle is chosen by the normal it should answer to
    face(a, b, d, n) {
      const g = i => new T.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), A = g(a);
      const f = g(b).sub(A).cross(g(d).sub(A));
      if (f.dot(n) >= 0) idx.push(a, b, d); else idx.push(a, d, b);
    },
    both(a, b, d) { idx.push(a, b, d, a, d, b); },
    solid(geo, x, y, z, sx, sy, sz, hex, shade) {
      const p = geo.attributes.position, base = pos.length / 3; c.set(hex);
      for (let i = 0; i < p.count; i++) {
        const v = new T.Vector3(p.getX(i), p.getY(i), p.getZ(i)), n = v.clone().normalize();
        this.vert(new T.Vector3(x + v.x * sx, y + v.y * sy, z + v.z * sz), n, c, shade(n.y));
        idx.push(base + i);
      }
    },
    solidUv(u, v) { for (let i = 0; i < uv.length; i += 2) { uv[i] = u; uv[i + 1] = v; } }, // what is not a sprig takes one full point of the sheet
    done(T) {
      const g = new T.BufferGeometry();
      for (const [k, a, n] of [['position', pos, 3], ['normal', norm, 3], ['uv', uv, 2], ['color', rgb, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n));
      g.setIndex(idx); g.computeBoundingSphere(); return g;
    }
  };
}

// Two painted cut-outs: on the left a sprig of leaves, on the right a bough of a spruce (its root below, its tip above).
// White paint: the tint comes from the tree itself. The middle of each is solid, there the dark hearts take their colour.
let LEAF_SHEET = null;
function leafSheet3D(T) {
  if (LEAF_SHEET) return LEAF_SHEET;
  const N = 512, cv = document.createElement('canvas'), g = cv.getContext('2d'), r = leafRandom3D(4242); cv.width = N * 2; cv.height = N; g.lineCap = g.lineJoin = 'round';
  const leaf = (x, y, a, l, w, tone) => { g.save(); g.translate(x, y); g.rotate(a); const p = () => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.22, -w, l * 0.70, -w * 0.86, l, 0); g.bezierCurveTo(l * 0.70, w * 0.86, l * 0.22, w, 0, 0); }; const G = g.createLinearGradient(0, -w, 0, w); G.addColorStop(0, `rgb(${tone + 12},${tone + 10},${tone})`); G.addColorStop(1, `rgb(${tone - 22},${tone - 24},${tone - 32})`); g.fillStyle = G; p(); g.fill(); g.strokeStyle = 'rgba(62,46,30,.50)'; g.lineWidth = 2.8; p(); g.stroke(); g.lineWidth = 2.2; g.strokeStyle = 'rgba(70,56,38,.45)'; g.beginPath(); g.moveTo(l * 0.05, 0); g.lineTo(l * 0.9, 0); g.stroke(); g.restore(); };
  // the sprig: leaves go out from the middle, the nearer lie over the farther
  for (let ring = 2; ring >= 0; ring--) { const n = [6, 11, 17][ring]; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * 0.5 + ring, d = [4, 82, 152][ring] * (0.86 + r() * 0.24), l = 92 + r() * 34; leaf(N / 2 + Math.cos(a) * d, N / 2 + Math.sin(a) * d, a + (r() - 0.5) * 0.9, l, l * 0.29, 222 + r() * 32 - ring * 7); } }
  g.fillStyle = '#e8e6da'; g.beginPath(); g.arc(N / 2, N / 2, 12, 0, 7); g.fill();
  // the bough: a stalk, and on both sides twigs with needles that hang towards the tip
  g.save(); g.translate(N, 0); g.beginPath(); g.rect(0, 0, N, N); g.clip();
  for (let i = 0; i < 26; i++) { const t = i / 25, y = N - 14 - t * (N - 46), half = (t < 0.58 ? 0.16 + t * 1.34 : 0.94 * (1 - (t - 0.58) / 0.42) + 0.06) * N * 0.49;
    for (const s of [-1, 1]) { const x1 = N / 2 + s * half * (0.90 + r() * 0.16), y1 = y - half * 0.42 - r() * 12, tone = 196 + r() * 54; g.strokeStyle = `rgb(${tone - 30},${tone - 26},${tone - 36})`; g.lineWidth = 15; g.beginPath(); g.moveTo(N / 2, y); g.quadraticCurveTo(N / 2 + s * half * 0.5, y - half * 0.10, x1, y1); g.stroke();
      const m = Math.max(5, Math.round(half / 8)); for (let k = 1; k <= m; k++) { const u = k / m, px = N / 2 + s * half * u * 0.98, py = y - half * 0.42 * u * u - half * 0.05 * u; for (const q of [-1, 1]) { g.strokeStyle = r() < 0.24 ? 'rgba(48,46,36,.62)' : `rgb(${tone + 8},${tone + 10},${tone - 4})`; g.lineWidth = 3.4 + r() * 2.6; g.beginPath(); g.moveTo(px, py); g.lineTo(px + s * (8 + r() * 12), py + q * (13 + r() * 10) - 7); g.stroke(); } } } }
  g.fillStyle = '#dcdcd0'; g.fillRect(N / 2 - 14, N * 0.42, 28, N * 0.26); g.strokeStyle = 'rgba(66,52,36,.7)'; g.lineWidth = 5; g.beginPath(); g.moveTo(N / 2, N - 4); g.lineTo(N / 2, 40); g.stroke(); g.restore();
  // the colour of the paint goes on under the edge, so no dark rim appears from afar
  const D = g.getImageData(0, 0, N * 2, N), d = D.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = d[i + 1] = 190; d[i + 2] = 178; d[i + 3] = 0; } g.putImageData(D, 0, 0);
  const t = LEAF_SHEET = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

// A crown: dark hearts of a few lobes and hundreds of dabs over them. Every dab is lit as a part of the round
// crown, not as a flat chip, so light lies softly and only the outline is ragged.
function leafyCrown3D(T, lobes, { leaves = 300, size = 0.8, core = 0.84, droop = 0.25, seed = 7, card = false } = {}) { // card: every dab is a sprig of painted leaves (leafSheet3D)
  const r = leafRandom3D(seed), m = leafMesh3D(T), heart = new T.IcosahedronGeometry(1, 0), col = new T.Color();
  let lo = 1e9, hi = -1e9, area = 0; const mid = new T.Vector3();
  for (const l of lobes) { lo = Math.min(lo, l[1] - l[4]); hi = Math.max(hi, l[1] + l[4]); mid.add(new T.Vector3(l[0], l[1], l[2])); area += l[3] * l[4] + l[4] * l[5]; }
  mid.multiplyScalar(1 / lobes.length);
  for (const [x, y, z, rx, ry, rz, hex] of lobes) m.solid(heart, x, y, z, rx * core, ry * core, rz * core, hex, ny => (card ? 0.52 : 0.50) + 0.14 * ny);
  if (card) m.solidUv(0.25, 0.5);
  heart.dispose();
  const up = new T.Vector3(0, 1, 0);
  for (const lobe of lobes) {
    const [x, y, z, rx, ry, rz, hex] = lobe, n = Math.round(leaves * (rx * ry + ry * rz) / area);
    for (let i = 0; i < n; i++) {
      const v = 1 - 2 * (i + 0.5) / n, a = i * 2.399963 + r() * 0.7, s = Math.sqrt(1 - v * v), d = new T.Vector3(Math.cos(a) * s, v, Math.sin(a) * s), out = 0.88 + r() * 0.22;
      const p = new T.Vector3(x + d.x * rx * out, y + d.y * ry * out, z + d.z * rz * out);
      if (lobes.some(q => q !== lobe && ((p.x - q[0]) / q[3]) ** 2 + ((p.y - q[1]) / q[4]) ** 2 + ((p.z - q[2]) / q[5]) ** 2 < 0.66)) continue;
      if (d.y < -0.72 && r() < 0.6) continue; // nobody looks from below
      const nn = d.clone().multiplyScalar(0.8).add(p.clone().sub(mid).normalize().multiplyScalar(0.55)).addScaledVector(up, 0.18).normalize();
      const long = new T.Vector3(r() - 0.5, r() - 0.5 - droop, r() - 0.5).normalize(); long.addScaledVector(d, 0.30 - long.dot(d) * 0.75).normalize();
      const wide = new T.Vector3().crossVectors(d, long).normalize(), len = size * (0.66 + r() * 0.62), w = len * (card ? 0.46 + r() * 0.08 : 0.30 + r() * 0.10), U = card ? [[0.01, 0.01], [0.49, 0.01], [0.49, 0.99], [0.01, 0.99]] : null, uv = i => U ? U[i] : [0.5, 0.5];
      const tall = (p.y - lo) / Math.max(0.01, hi - lo), k = (0.70 + tall * 0.24 + (r() - 0.5) * 0.26 + Math.max(0, d.y) * 0.08) * (card ? 1.2 : 1);
      col.set(hex); if (r() < 0.3) { col.r = Math.min(1, col.r * 1.07); col.b *= 0.84; }
      const A = m.vert(p.clone().addScaledVector(long, -len * 0.5), nn, col, k * 0.80, ...uv(0)), B = m.vert(p.clone().addScaledVector(wide, w).addScaledVector(d, len * 0.07), nn, col, k, ...uv(1)),
        C2 = m.vert(p.clone().addScaledVector(long, len * 0.55), nn, col, k * 1.12, ...uv(2)), D2 = m.vert(p.clone().addScaledVector(wide, -w).addScaledVector(d, len * 0.07), nn, col, k * 0.96, ...uv(3));
      m.face(A, B, C2, d); m.face(A, C2, D2, d);
    }
  }
  return m.done(T);
}

// The common garden tree and the bush: the same size as the ready-made crown it replaces.
function leafyBush3D(T) {
  return leafyCrown3D(T, [
    [0, 0.17, 0, 0.30, 0.27, 0.30, 0xffffff], [0.25, 0.03, 0.12, 0.23, 0.21, 0.23, 0xf4efe0], [-0.24, 0.05, -0.12, 0.24, 0.22, 0.23, 0xf1ebda],
    [-0.08, 0.00, 0.25, 0.22, 0.20, 0.21, 0xede6d2], [0.07, -0.01, -0.26, 0.21, 0.20, 0.21, 0xe9e2cd], [0.03, 0.32, 0.02, 0.19, 0.16, 0.19, 0xffffff]
  ], { leaves: 250, size: 0.155, droop: 0.2, seed: 31 });
}

// A spruce of drooping boughs: each bough is a folded blade, dark at the trunk and light at the tip.
function needleSpruce3D(T) {
  const r = leafRandom3D(91), m = leafMesh3D(T), col = new T.Color(0xffffff), up = new T.Vector3(0, 1, 0), tiers = 9;
  const heart = new T.ConeGeometry(1, 1, 7, 1, true).toNonIndexed();
  { const p = heart.attributes.position, c = new T.Color(0xffffff);
    const ids = []; for (let i = 0; i < p.count; i++) { const v = new T.Vector3(p.getX(i) * 2.5, p.getY(i) * 13.6 + 8.2, p.getZ(i) * 2.5); ids.push(m.vert(v, new T.Vector3(p.getX(i), 0.35, p.getZ(i)).normalize(), c, 0.46)); }
    for (let i = 0; i < ids.length; i += 3) m.face(ids[i], ids[i + 1], ids[i + 2], new T.Vector3(p.getX(i) + p.getX(i + 1), 0.2, p.getZ(i) + p.getZ(i + 1))); }
  heart.dispose(); m.solidUv(0.75, 0.42);
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1), y = 2.6 + f * 11.6, reach = 4.55 * (1 - f * 0.80), n = Math.round(13 - f * 6);
    for (let i = 0; i < n; i++) {
      const a = (i + (t % 2) * 0.5) / n * Math.PI * 2 + (r() - 0.5) * 0.26, len = reach * (0.84 + r() * 0.30), dir = new T.Vector3(Math.cos(a), 0, Math.sin(a)), side = new T.Vector3(-dir.z, 0, dir.x);
      const w = len * 0.34 + 0.22, drop = len * (0.36 + r() * 0.14), nn = dir.clone().multiplyScalar(0.95).addScaledVector(up, 0.62).normalize(), k = 0.86 + (r() - 0.5) * 0.22 + f * 0.10;
      const root = m.vert(dir.clone().multiplyScalar(0.12).setY(y + 0.75), new T.Vector3(dir.x, 0.22, dir.z).normalize(), col, k * 0.55, 0.75, 0.01);
      const ridge = m.vert(dir.clone().multiplyScalar(len * 0.56).setY(y + 0.36 - drop * 0.36), nn, col, k * 0.94, 0.75, 0.56);
      const l = m.vert(dir.clone().multiplyScalar(len * 0.60).addScaledVector(side, w).setY(y - 0.10 - drop * 0.62), new T.Vector3(dir.x + side.x * 0.7, 0.22, dir.z + side.z * 0.7).normalize(), col, k * 0.80, 0.51, 0.60);
      const q = m.vert(dir.clone().multiplyScalar(len * 0.60).addScaledVector(side, -w).setY(y - 0.10 - drop * 0.62), new T.Vector3(dir.x - side.x * 0.7, 0.22, dir.z - side.z * 0.7).normalize(), col, k * 0.76, 0.99, 0.60);
      const tip = m.vert(dir.clone().multiplyScalar(len).setY(y - drop), new T.Vector3(dir.x, 0.42, dir.z).normalize(), col, k * 1.16, 0.75, 0.99);
      m.face(root, l, ridge, up); m.face(root, ridge, q, up); m.face(ridge, l, tip, up); m.face(ridge, tip, q, up);
    }
  }
  const top = m.vert(new T.Vector3(0, 17.0, 0), up, col, 1.1, 0.75, 0.42);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, b = (i + 1) / 5 * Math.PI * 2, p = x => new T.Vector3(Math.cos(x) * 0.72, 14.2, Math.sin(x) * 0.72), d = new T.Vector3(Math.cos((a + b) / 2), 0.3, Math.sin((a + b) / 2)); m.face(m.vert(p(a), d, col, 0.8, 0.75, 0.42), m.vert(p(b), d, col, 0.8, 0.75, 0.42), top, d); }
  return m.done(T);
}

// Straw over a ready roof: sheaves lie in rows with their ends sticking out, the eaves hang ragged.
// In the house space of house.glb; the grain is taken from the same reed picture.
function strawRoof3D(T, roof) {
  const g0 = roof.index ? roof.toNonIndexed() : roof, top = slopeUnder3D(g0);
  roof.computeBoundingBox();
  const { min, max } = roof.boundingBox, r = leafRandom3D(57), m = leafMesh3D(T), col = new T.Color(), ex = max.x, ez = max.z;
  const straw = (x, z0, z1, w, lift, k, hang = 0) => {
    const s = Math.sign(z0) || 1, y0 = top(Math.max(-ex + 0.01, Math.min(ex - 0.01, x)), z0), zi = Math.min(Math.abs(z1), ez - 0.012) * s, y1 = top(Math.max(-ex + 0.01, Math.min(ex - 0.01, x)), zi);
    if (y0 < 0 || y1 < 0) return;
    const over = Math.abs(z1) - Math.abs(zi), lean = (r() - 0.5) * w * 1.6, n = new T.Vector3(0, 0.55, 0.85 * s).normalize();
    col.setRGB(1, 0.97 + r() * 0.03, 0.88 + r() * 0.12);
    const uv = (X, Z) => [X * 0.77 + 0.5, 1 - Math.abs(Z) * 1.6];
    const a = m.vert(new T.Vector3(x - w / 2, y0 + 0.004, z0), n, col, k * 0.66, ...uv(x - w / 2, z0)), b = m.vert(new T.Vector3(x + w / 2, y0 + 0.004, z0), n, col, k * 0.66, ...uv(x + w / 2, z0));
    const Y = y1 + lift - over * 1.5 - hang, c = m.vert(new T.Vector3(x + lean + w * 0.30, Y, z1), n, col, k * 1.1, ...uv(x + w * 0.3, z1)), d = m.vert(new T.Vector3(x + lean - w * 0.30, Y - r() * 0.02, z1), n, col, k, ...uv(x - w * 0.3, z1));
    m.face(a, b, c, n); m.face(a, c, d, n);
  };
  for (const s of [-1, 1]) {
    for (let row = 0; row < 8; row++) {
      const from = 0.012 + row * ez * 0.118;
      for (let i = 0; i < 40; i++) { const x = -ex + (i + r()) / 40 * ex * 2, z0 = from + (r() - 0.5) * ez * 0.09; straw(x, s * Math.max(0.01, z0), s * Math.min(ez + 0.01, z0 + ez * (0.13 + r() * 0.17)), 0.016 + r() * 0.026, 0.010 + r() * 0.030, 0.74 + r() * 0.40); }
    }
    for (let i = 0; i < 46; i++) { const x = -ex + (i + r()) / 46 * ex * 2; straw(x, s * ez * 0.80, s * (ez + 0.006 + r() * 0.036), 0.024 + r() * 0.022, 0.004, 0.60 + r() * 0.42, r() * 0.055); }
    // the ends of the reeds at the gables
    for (const e of [-1, 1]) for (let i = 0; i < 15; i++) {
      const z = s * (0.02 + (i + r()) / 15 * (ez - 0.05)), x = e * (ex - 0.03), y = top(x, z); if (y < 0) continue;
      const n = new T.Vector3(e * 0.6, 0.6, 0.45 * s).normalize(), k = 0.62 + r() * 0.44, w = 0.026 + r() * 0.02, L = 0.05 + r() * 0.05; col.setRGB(1, 0.98, 0.92);
      const a = m.vert(new T.Vector3(x, y + 0.012, z - w), n, col, k * 0.8, 0.2, 1 - Math.abs(z) * 1.6), b = m.vert(new T.Vector3(x, y - 0.012, z + w), n, col, k * 0.8, 0.24, 1 - Math.abs(z) * 1.6), c = m.vert(new T.Vector3(x + e * L, y - 0.03 - r() * 0.03, z + (r() - 0.5) * 0.04), n, col, k * 1.1, 0.22, 0.9 - Math.abs(z) * 1.6);
      m.both(a, b, c);
    }
  }
  return withStraw3D(T, g0, m.done(T));
}

function slopeUnder3D(g) { // the height of the slope under a point
  const P = g.attributes.position, tri = [];
  for (let i = 0; i < P.count; i += 3) tri.push([0, 1, 2].map(k => [P.getX(i + k), P.getY(i + k), P.getZ(i + k)]));
  return (x, z, at) => {
    let y = -1e9;
    tri.forEach(([a, b, c], i) => { const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-7) return;
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
      if (u > -0.001 && v > -0.001 && u + v < 1.001) { const h = u * a[1] + v * b[1] + (1 - u - v) * c[1]; if (h > y) { y = h; if (at) at.i = i * 3; } } });
    return y;
  };
}

// The round cap of a granary: the same sheaves, laid from the top knot down in rings.
function strawCap3D(T, body) {
  const g0 = body.index ? body.toNonIndexed() : body, top = slopeUnder3D(g0), r = leafRandom3D(73), m = leafMesh3D(T), col = new T.Color(), C0 = g0.attributes.color, U = g0.attributes.uv, at = { i: 0 };
  const edge = a => { let R = 1; for (; R < 12; R += 0.1) if (top(Math.cos(a) * R, Math.sin(a) * R) < 4) break; return R - 0.12; };
  const eaves = Array.from({ length: 24 }, (_, i) => edge(i / 24 * Math.PI * 2)), rows = 7;
  for (let row = 0; row < rows; row++) { const n = 14 + row * 11;
    for (let i = 0; i < n; i++) {
      const a = (i + r()) / n * Math.PI * 2, R = eaves[Math.floor(a / Math.PI / 2 * 24) % 24], last = row === rows - 1, r0 = R * (0.10 + row / rows * 0.90), r1 = last ? R + 0.10 + r() * 0.26 : Math.min(R, r0 + R * (0.15 + r() * 0.13));
      const c = Math.cos(a), s = Math.sin(a), y0 = top(c * r0, s * r0, at), y1 = top(c * Math.min(r1, R), s * Math.min(r1, R)); if (y0 < 4 || y1 < 4) continue;
      col.setRGB(C0.getX(at.i), C0.getY(at.i), C0.getZ(at.i));
      const w = 0.18 + r() * 0.16 + r0 * 0.012, n3 = new T.Vector3(c * 0.75, 0.66, s * 0.75).normalize(), k = 0.70 + r() * 0.42, Y = y1 + 0.10 + r() * 0.12 - (last ? 0.20 + r() * 0.40 : 0), u = U.getX(at.i), v = U.getY(at.i), sl = (r() - 0.5) * 0.3;
      const p = (rad, side, y) => new T.Vector3(c * rad - s * side, y, s * rad + c * side);
      const A = m.vert(p(r0, -w, y0 + 0.03), n3, col, k * 0.62, u, v), B = m.vert(p(r0, w, y0 + 0.03), n3, col, k * 0.62, u + 0.02, v), C = m.vert(p(r1, w * 0.6 + sl, Y), n3, col, k * 1.12, u + 0.02, v + 0.03), D2 = m.vert(p(r1, -w * 0.6 + sl, Y - r() * 0.1), n3, col, k, u, v + 0.03);
      m.face(A, B, C, n3); m.face(A, C, D2, n3);
    } }
  return withStraw3D(T, g0, m.done(T));
}

function withStraw3D(T, src, add) {
  const out = new T.BufferGeometry();
  for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
    const A = add.attributes[k], I = add.index, B = src.attributes[k], arr = new Float32Array(B.count * n + I.count * n);
    for (let i = 0; i < B.count; i++) { arr[i * n] = B.getX(i); arr[i * n + 1] = B.getY(i); if (n > 2) arr[i * n + 2] = B.getZ(i); }
    for (let i = 0; i < I.count; i++) for (let j = 0; j < n; j++) arr[(B.count + i) * n + j] = A.array[I.getX(i) * n + j];
    out.setAttribute(k, new T.BufferAttribute(arr, n));
  }
  add.dispose(); return out;
}

// A panel of a wattle fence in a unit box: switches go round the stakes, the stakes stick out above them.
function wovenWattle3D(T) {
  const r = leafRandom3D(12), m = leafMesh3D(T), col = new T.Color(), rows = 6, seg = 8, stakes = 4, white = v => (col.setRGB(v, v * 0.95, v * 0.87), col);
  for (let j = 0; j < rows; j++) {
    const y0 = -0.44 + j * 0.158 + (r() - 0.5) * 0.02, h = 0.105 + r() * 0.03, tone = 0.80 + r() * 0.36, ph = j % 2 ? Math.PI : 0; let last = null;
    for (let i = 0; i <= seg; i++) {
      const x = -0.5 + i / seg, z = Math.sin(x * Math.PI * stakes + ph) * 0.62, y = y0 + Math.sin(x * 7 + j * 2) * 0.012, c = white(tone * (0.92 + r() * 0.16)), v = 0.06 + j * 0.13;
      const ring = [[y + h / 2, z, 0, 1, 0, 1.12], [y, z + 0.52, 0, 0.35, 1, 0.94], [y - h / 2, z, 0, -1, 0.2, 0.6], [y, z - 0.52, 0, 0.35, -1, 0.94]].map(([Y, Z, nx, ny, nz, k]) => m.vert(new T.Vector3(x, Y, Z), new T.Vector3(nx, ny, nz).normalize(), c, k, x + 0.5, v));
      if (last) for (const [q, w, n] of [[0, 1, new T.Vector3(0, 1, 1)], [3, 0, new T.Vector3(0, 1, -1)]].concat(i % 2 ? [] : [])) { m.face(last[q], last[w], ring[w], n); m.face(last[q], ring[w], ring[q], n); }
      last = ring;
    }
  }
  for (let i = 0; i < stakes; i++) {
    const x = -0.5 + (i + 0.5) / stakes, top = 0.56 + r() * 0.16, w = 0.011, lean = (r() - 0.5) * 0.02, c = white(0.86 + r() * 0.2).clone();
    for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const n = new T.Vector3(nx, 0.15, nz).normalize(), dx = nz ? w : 0, dz = nx ? 0.36 : 0, ox = nx * w, oz = nz * 0.36;
      const a = m.vert(new T.Vector3(x - dx + ox, -0.6, -dz + oz), n, c, 0.55, 0.3, 0.1), b = m.vert(new T.Vector3(x + dx + ox, -0.6, dz + oz), n, c, 0.55, 0.32, 0.1), d = m.vert(new T.Vector3(x + dx + ox + lean, top, dz + oz), n, c, 1.1, 0.32, 0.5), e = m.vert(new T.Vector3(x - dx + ox + lean, top, -dz + oz), n, c, 1.1, 0.3, 0.5);
      m.face(a, b, d, n); m.face(a, d, e, n);
    }
  }
  return m.done(T);
}
