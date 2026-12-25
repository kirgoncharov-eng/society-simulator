/* ---------- Corn, reeds, boats, bridges, carts and loads, drawn with the same brush as the yard ---------- */
// Only shapes: the pools and their places stay in 60-view3d, 18-nature-g6 and 28-sea-fishing.

// Two painted cut-outs: on the left a sheaf of standing corn, on the right a reed bed with cattails. White paint, the tint comes from the season.
let STALK_SHEET = null;
function stalkSheet3D(T) {
  if (STALK_SHEET) return STALK_SHEET;
  const N = 512, cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true }), r = formRoll3D('stalks'); cv.width = N * 2; cv.height = N; g.lineCap = g.lineJoin = 'round';
  const line = (P, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(P[0][0], P[0][1]); g.quadraticCurveTo(P[1][0], P[1][1], P[2][0], P[2][1]); g.stroke(); }, grey = (v, a = 1) => `rgba(${v},${v - 4},${v - 16},${a})`;
  // corn: the back rows are higher and darker, every ear is a plait of grains with awns
  for (let row = 0; row < 3; row++) for (let i = 0; i < 17; i++) {
    const x = 26 + (i + r() * 0.8) / 17 * 460, top = 58 + row * 40 + r() * 120, lean = (r() - 0.42) * 62, v = 200 + row * 18 + r() * 18, X = x + lean; if (X < 24 || X > N - 24) continue;
    line([[x, N + 8], [x + lean * 0.2, N * 0.52], [X, top + 66]], 8, 'rgba(120,82,40,.62)'); line([[x, N + 8], [x + lean * 0.2, N * 0.52], [X, top + 66]], 5.4, grey(v));
    if (i % 3 === row) { const y = 300 + r() * 90, s = r() < 0.5 ? -1 : 1; line([[x, y], [x + s * 26, y - 40], [x + s * 44, y + 6]], 8, 'rgba(120,82,40,.55)'); line([[x, y], [x + s * 26, y - 40], [x + s * 44, y + 6]], 5.5, grey(v)); }
    const a = lean * 0.006 + (r() - 0.5) * 0.3; g.save(); g.translate(X, top + 70); g.rotate(a);
    for (const s of [-1, 0, 1]) line([[s * 6, -58], [s * 9, -84], [s * 15, -104 - r() * 14]], 2, 'rgba(176,132,70,.8)');
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { const y = -4 - k * 11, w = 9.5 - k * 0.7; g.fillStyle = 'rgba(170,122,62,.55)'; g.beginPath(); g.ellipse(s * w * 0.72, y, w, 9, s * -0.5, 0, 7); g.fill(); g.fillStyle = grey(Math.min(255, v + 26) | 0); g.beginPath(); g.ellipse(s * w * 0.72 - 0.6, y - 0.8, w - 1.5, 7.6, s * -0.5, 0, 7); g.fill(); }
    g.fillStyle = grey(Math.min(255, v + 20) | 0); g.beginPath(); g.ellipse(0, -70, 4.5, 9, 0, 0, 7); g.fill(); g.restore();
  }
  const G = g.createLinearGradient(0, N * 0.42, 0, N); G.addColorStop(0, 'rgba(120,78,32,0)'); G.addColorStop(1, 'rgba(140,92,40,.34)'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = G; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'source-over';
  // reeds: long blades that bend over, a few brown cattails among them
  const blade = (x, y1, bend, w, v) => { const P = k => { g.beginPath(); g.moveTo(x - w - k, N + 6); g.quadraticCurveTo(x - w * 0.8 - k + bend * 0.1, (N + y1) * 0.52, x + bend, y1 - k); g.quadraticCurveTo(x + w * 0.9 + k + bend * 0.2, (N + y1) * 0.54, x + w + k, N + 6); g.closePath(); g.fill(); }; g.fillStyle = 'rgba(70,74,44,.8)'; P(1.7); g.fillStyle = grey(v); P(0); line([[x, N], [x + bend * 0.14, (N + y1) * 0.53], [x + bend * 0.9, y1 + 14]], 1.6, 'rgba(70,74,44,.55)'); };
  g.save(); g.translate(N, 0); g.beginPath(); g.rect(0, 0, N, N); g.clip();
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 9; i++) { const x = 60 + (i + r()) / 9 * 392, y1 = 60 + row * 62 + r() * 96, bend = (r() - 0.5) * 150 + (x - N / 2) * 0.16; blade(x, y1, Math.max(24 - x, Math.min(N - 24 - x, bend)), 7 + r() * 5, 192 + row * 20 + r() * 20 | 0); }
    if (row < 2) for (let i = 0; i < 3; i++) { const x = 90 + (i + r() * 0.8) / 3 * 330, y1 = 64 + r() * 90 + row * 30, d = (r() - 0.5) * 40; line([[x, N], [x + d * 0.2, 300], [x + d, y1]], 7.5, 'rgba(52,54,30,.85)'); line([[x, N], [x + d * 0.2, 300], [x + d, y1]], 4, grey(196)); g.save(); g.translate(x + d, y1 + 30); g.rotate(d * 0.004); g.fillStyle = '#3a2416'; g.beginPath(); g.roundRect(-11, -36, 22, 74, 11); g.fill(); g.fillStyle = '#a0653a'; g.beginPath(); g.roundRect(-8, -33, 16, 68, 8); g.fill(); g.fillStyle = 'rgba(255,226,180,.5)'; g.fillRect(-5, -26, 4, 52); g.restore(); line([[x + d, y1 - 4], [x + d, y1 - 14], [x + d + 2, y1 - 26]], 3.4, '#6b4a2c'); }
  }
  g.restore();
  const D = g.getImageData(0, 0, N * 2, N), d = D.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = 170; d[i + 1] = 156; d[i + 2] = 118; d[i + 3] = 0; } g.putImageData(D, 0, 0); // no dark rim from afar
  const t = STALK_SHEET = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

// Cards that cross; each leans a little outwards and is lit from above, so a field is one soft wash and not a row of boards
function stalkCards3D(T, right, { n = 6, w = 3.4, h = 1, out = 0.9, lean = 0.12, foot = 0.62, part = 1 } = {}) { // part: how much of the sheet one card shows
  const m = leafMesh3D(T), r = formRoll3D(right ? 'reeds' : 'corn'), up = new T.Vector3(0, 1, 0), white = new T.Color(0xffffff);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r() * 0.6, yaw = r() * Math.PI, d = out * Math.sqrt((i + 0.5) / n), W = w * (0.82 + r() * 0.36) / 2, H = h * (0.80 + r() * 0.36), c = new T.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d), s = new T.Vector3(Math.cos(yaw), 0, Math.sin(yaw)), o = new T.Vector3(Math.cos(a), 0, Math.sin(a)), from = r() * (1 - part), flip = r() < 0.5, tone = 0.88 + r() * 0.24;
    const at = (x, t) => m.vert(c.clone().addScaledVector(s, x * W).addScaledVector(o, lean * h * t * t * 2.4).setY((right ? -0.30 : -0.16) * h + H * (right ? 1.22 : 1.1) * t), up.clone().addScaledVector(o, 0.35).normalize(), white, tone * (foot + (1 - foot) * Math.min(1, t * 1.5)), (right ? 0.505 : 0.005) + 0.49 * (from + part * ((x < 0) !== flip ? 0 : 1)), 0.004 + t * 0.992);
    const q = [[-1, 0], [1, 0], [-1, 0.55], [1, 0.55], [-1, 1], [1, 1]].map(([x, t]) => at(x, t)); for (const k of [0, 2]) { m.both(q[k], q[k + 1], q[k + 3]); m.both(q[k], q[k + 3], q[k + 2]); }
  }
  return m.done(T);
}
const cornClump3D = T => stalkCards3D(T, false, { n: 10, w: 2.1, h: 0.66, out: 2.3, lean: 0.10, foot: 0.80, part: 0.42 }), reedClump3D = T => stalkCards3D(T, true, { n: 5, w: 3.0, h: 4.1, out: 1.0, lean: 0.12, foot: 0.8, part: 0.8 });

const LAND_FORMS = {
  // an open boat of overlapping planks, the bow towards +x; it is nine long each way and floats on y = 0
  hull(p) {
    const W = YARD_WOOD, L = 9, B = t => 2.35 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.5)), 0.8) + 0.06, K = t => -0.55 + 1.5 * Math.pow(Math.abs(t), 3.4), G = t => 1.55 + 2.0 * Math.pow(Math.abs(t), 2.8), n = 10, q = 5;
    const S = (t, s, z, up = 0) => { const a = s * Math.PI / 2; return [t * L, K(t) + (G(t) - K(t)) * (1 - Math.cos(a)) + up, z * B(t) * Math.pow(Math.sin(a), 0.82)]; };
    for (const z of [-1, 1]) for (let j = 0; j < q; j++) { const c = p.vary(0xb08a5c, 0.12), dim = c.map(v => v * 0.62), y0 = j / q, y1 = (j + 1) / q, lap = 0.07;
      for (let i = 0; i < n; i++) { const t0 = i / n * 2 - 1, t1 = (i + 1) / n * 2 - 1, w = (s, t) => { const P = S(t, s, z); return [P[0], P[1], P[2] + z * (s === y0 ? lap : 0)]; }, N = [0, 0.15 + (1 - y1) * -0.8, z], uv = [[i / n, 0.98], [(i + 1) / n, 0.98], [(i + 1) / n, 0.02], [i / n, 0.02]];
        p.quad(w(y0, t0), w(y0, t1), w(y1, t1), w(y1, t0), 'plank' + j % 3, c, { n: N, uv }); const v = (s, t) => { const P = S(t, s, z); return [P[0] * 0.99, P[1] + 0.05, P[2] * 0.94]; }; p.quad(v(y0, t0), v(y0, t1), v(y1, t1), v(y1, t0), 'plank' + (j + 1) % 3, dim, { n: [0, 0.6, -z * 0.8], uv }); } }
    for (const z of [-1, 1]) p.loft([-1, -0.8, -0.5, 0, 0.5, 0.8, 1].map(t => [S(t, 1, z, 0.06), 0.15]), 'log1', W.dark, { seg: 6 });
    for (const e of [-1, 1]) p.loft([[[e * L * 0.80, K(0.80) - 0.12, 0], 0.16], [[e * (L - 0.1), K(1) + 0.3, 0], 0.20], [[e * (L + 0.55), G(1) - 0.1, 0], 0.19], [[e * (L + 0.65), G(1) + 0.9, 0], 0.15], [[e * (L + 0.30), G(1) + 1.45, 0], 0.09]], 'log2', W.dark, { seg: 7, ends: 'end0', endColor: W.cut });
    for (let i = -3; i <= 3; i++) { const t = i * 0.235; for (const z of [-1, 1]) p.loft([0.06, 0.4, 0.72, 1].map(s => { const P = S(t, s, z); return [[P[0], P[1] + 0.12, P[2] * 0.92], 0.085]; }), 'log0', p.vary(W.dark, 0.08), { seg: 5 }); }
    for (const t of [-0.62, -0.30, 0.04, 0.40]) { const y = 0.86 + Math.abs(t) * 0.5, z = B(t) * 0.92; p.board([t * L, y, -z], [t * L, y, z], [1, 0, 0], 0.85, 0.12, p.vary(W.board, 0.12)); }
    for (const [z, d] of [[0.75, 0.1], [-0.6, -0.16]]) { p.rod([-4.6, 1.32, z], [3.4, 1.42, z + d], 0.075, 'log0', 0xc2a375, { seg: 5 }); p.board([3.3, 1.42, z + d], [5.0, 1.46, z + d * 1.2], [0, 0, 1], 0.42, 0.07, 0xc2a375); }
    for (let i = 0; i < 3; i++) p.loft([[[6.1, 1.05 + i * 0.13, 0], 0.55 - i * 0.05], [[6.1, 1.16 + i * 0.13, 0], 0.53 - i * 0.05]], 'withe', p.vary(0xcbb084), { seg: 10 });
  },
  // mast, yard and a square sail filled from behind; the same zero as the hull
  sail(p) {
    const W = YARD_WOOD, n = 8, m = 5, w = 4.4, top = 11.6, low = 3.4, at = (u, v) => { const b = Math.sin((u * 0.5 + 0.5) * Math.PI) * 0.75 + 0.25, a = Math.sin(Math.min(1, v * 1.12) * Math.PI * 0.92); return [0.55 + 2.0 * a * b, top - (top - low) * v + (u * u) * 0.35 * v, u * w * (0.94 + 0.10 * v)]; };
    p.loft([[[0.35, -0.3, 0], 0.24], [[0.35, 6, 0], 0.21], [[0.35, 12.9, 0], 0.13]], 'log1', W.dark, { seg: 7, ends: 'end0', endColor: W.cut }); p.rod([0.55, top + 0.1, -w - 0.5], [0.55, top + 0.1, w + 0.5], 0.15, 'log0', W.dark, { seg: 6 });
    for (let i = 0; i < n; i++) { const c = p.vary(i % 2 ? 0xc98a62 : 0xf2e6cc, 0.04); for (let j = 0; j < m; j++) { const u0 = i / n * 2 - 1, u1 = (i + 1) / n * 2 - 1, v0 = j / m, v1 = (j + 1) / m; for (const s of [1, -1]) p.quad(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1), 'cloth', s > 0 ? c : c.map(v => v * 0.8), { n: [s, 0.25 * s - 0.35 * (v0 - 0.4), (u0 + u1) * 0.35 * s], uv: [[0, v0], [1, v0], [1, v1], [0, v1]] }); } }
    for (const z of [-1, 1]) { p.rod([0.35, 12.4, 0], [-4.6, 1.8, z * 1.9], 0.045, 'withe', 0xcbb084, { seg: 4 }); p.rod(at(z, 1), [-3.6, 1.7, z * 2.0], 0.045, 'withe', 0xcbb084, { seg: 4 }); } p.rod([0.35, 12.4, 0], [8.8, 3.6, 0], 0.045, 'withe', 0xcbb084, { seg: 4 });
  },
  // an arched bridge of logs on piles, twenty four long; the banks are at y = 0
  bridge(p) {
    const W = YARD_WOOD, L = 13, D = 4.7, Y = x => 0.35 + 2.15 * (1 - (x / L) ** 2);
    for (const z of [-3.6, 0, 3.6]) p.loft([-1, -0.6, -0.2, 0.2, 0.6, 1].map(t => [[t * L, Y(t * L) - 0.55, z], 0.34]), 'log1', W.dark, { seg: 7, ends: 'end0', endColor: W.cut });
    for (const x of [-7.4, -2.6, 2.6, 7.4]) { for (const z of [-3.9, 3.9]) p.log([x + (x > 0 ? 0.3 : -0.3), -7.4, z * 1.08], [x, Y(x) - 0.4, z], 0.36, W.dark, { seg: 7 }); p.log([x, Y(x) - 1.0, -4.6], [x, Y(x) - 1.0, 4.6], 0.26, W.dark, { seg: 6 }); p.rod([x, -3.6, -4.0], [x, Y(x) - 1.2, 3.8], 0.13, 'log0', W.dark, { seg: 5 }); }
    for (let i = 0; i < 37; i++) { const x = -L + 0.35 + i * (2 * L - 0.7) / 36, s = ((i * 7) % 5 - 2) * 0.09; p.log([x, Y(x) - 0.06 + (i % 3) * 0.03, -D - 0.15 + s], [x + ((i * 3) % 5 - 2) * 0.03, Y(x) - 0.06 + (i % 2) * 0.03, D + 0.15 + s], 0.36, i % 7 ? 0xb49468 : W.grey, { seg: 6, bend: 0 }); }
    for (const z of [-1, 1]) { const Z = z * (D - 0.35), xs = [-11.6, -7.6, -3.7, 0, 3.7, 7.6, 11.6]; for (const x of xs) p.log([x, Y(x) - 0.5, Z], [x + 0.03, Y(x) + 2.55, Z + z * 0.05], 0.21, W.dark, { seg: 6 }); p.loft(xs.map(x => [[x * 1.05, Y(x) + 2.42, Z], 0.17]), 'log2', p.vary(W.log), { seg: 6, ends: 'end1', endColor: W.cut }); p.loft(xs.map(x => [[x * 1.03, Y(x) + 1.35, Z], 0.12]), 'log0', p.vary(W.log), { seg: 5 });
      for (const x of [-L, L]) { p.ball(x, 0.1, z * (D + 0.5), 1.0, 0.75, 0.9, 'stone', p.vary(0x9d968a, 0.12)); p.ball(x * 0.95, -0.4, z * (D - 0.6), 0.8, 0.7, 0.8, 'stone', p.vary(0x958e82, 0.12)); } }
  },
  cart(p) { p.at(0, 0, 0, 0, () => YARD_THINGS.cart(p, 2), 2.05); },
  // what is carried: a bundle of poles, a hewn stone, a sack
  bundle(p) { const W = YARD_WOOD; for (const [y, z, r, d] of [[-0.42, -0.38, 0.27, 0.1], [-0.44, 0.22, 0.29, -0.12], [0.02, -0.55, 0.24, -0.05], [0.06, -0.04, 0.30, 0.15], [0.02, 0.50, 0.25, 0.02], [0.46, -0.26, 0.25, -0.15], [0.46, 0.26, 0.26, 0.08]]) p.log([-2.1 + d, y, z], [2.1 + d, y + 0.03, z - 0.02], r, W.log, { seg: 7 }); for (const x of [-1.15, 1.15]) for (const k of [-0.07, 0.07]) p.loft([[[x + k - 0.05, 0.02, 0], 0.80, 0.84], [[x + k + 0.05, 0.02, 0], 0.80, 0.84]], 'withe', 0xcbb084, { seg: 12 }); },
  block(p) { p.ball(0, 0, 0, 0.86, 0.66, 0.80, 'stone', 0xa8a196, { seg: 7, ring: 5, lump: 0.22 }); },
  sack(p) { p.loft([[[0, -1.05, 0], 0.30], [[0, -0.92, 0], 0.72, 0.62], [[0.02, -0.35, 0], 0.86, 0.74], [[0, 0.35, 0.02], 0.76, 0.66], [[-0.02, 0.85, 0], 0.42, 0.38], [[0, 1.02, 0], 0.20], [[0.02, 1.25, 0], 0.34, 0.28], [[0.04, 1.5, 0], 0.26, 0.20]], 'cloth', 0xcdb487, { seg: 10, round: true }); p.loft([[[0, 0.94, 0], 0.27], [[0, 1.08, 0], 0.26]], 'withe', 0x9a7b4c, { seg: 8 }); p.quad([-0.3, -0.2, 0.75], [0.25, -0.24, 0.76], [0.28, 0.24, 0.70], [-0.26, 0.28, 0.69], 'cloth', 0xb08a5a, { n: [0, 0.1, 1] }); },
  // a man seen from far off: a round shield on the left arm and a spear in the right hand; a cloak; a cap
  gear(p) { const S = [-1.78, 3.2, 0.55]; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.2832, b = a + 0.7854; for (const s of [-1, 1]) { const at = (q, r) => [S[0] + s * 0.07 + (s < 0 ? -0.16 * (1 - r) : 0), S[1] + Math.sin(q) * 1.45 * r, S[2] + Math.cos(q) * 1.45 * r]; p.quad(at(0, 0), at(a, 1), at(b, 1), at(0, 0), 'plank' + k % 3, k % 2 ? 0xb4553a : 0xe6d3a8, { n: [s, 0.1, 0], uv: [[0.5, 0], [0.4, 1], [0.6, 1], [0.5, 0]] }); } } p.ball(S[0] - 0.2, S[1], S[2], 0.22, 0.36, 0.36, 'clay', 0x9a9894, { seg: 7, ring: 4, lump: 0 }); p.rod([1.5, 0.3, 0.7], [1.72, 7.9, 0.95], 0.085, 'log0', 0xa88a62, { seg: 5 }); p.loft([[[1.72, 7.8, 0.95], 0.10, 0.10], [[1.74, 8.25, 0.97], 0.06, 0.24], [[1.77, 9.1, 1.0], 0.01, 0.02]], 'clay', 0xb4b6b8, { seg: 6 }); },
  cloak(p) { p.loft([[[0, 5.05, -0.18], 0.62, 0.56], [[0, 4.6, -0.22], 1.12, 0.78], [[0, 3.0, -0.36], 1.34, 0.96], [[0, 1.25, -0.5], 1.62, 1.16]], 'cloth', 0xffffff, { seg: 10 }); p.loft([[[0, 4.72, -0.12], 0.94, 0.76], [[0, 5.12, -0.12], 0.66, 0.62]], 'fur', 0xd8c8b0, { seg: 9 }); },
  cap(p) { p.loft([[[0, 0.30, 0], 1.12, 1.18], [[0, 0.62, 0], 1.16, 1.22]], 'fur', 0xe4d6c0, { seg: 10 }); p.loft([[[0, 0.60, 0], 1.02, 1.08], [[0, 1.05, -0.02], 0.90, 0.96], [[0, 1.42, -0.06], 0.55, 0.60], [[0, 1.66, -0.10], 0.12, 0.12]], 'cloth', 0xffffff, { seg: 9, round: true }); },
  // a spring: a pool in a ring of stones; the water itself is a flat round piece
  spring(p, water = 0x7fb0b8) { p.loft([[[0, -2.2, 0], 6.5], [[0, 0.22, 0], 5.8]], 'masonry', 0xa39c90, { seg: 18 }); const c = p.vary(water, 0.02); for (let k = 0; k < 18; k++) { const a = k / 18 * 6.2832, b = (k + 1) / 18 * 6.2832; for (const [r0, r1, m] of [[0, 3.0, 0.82], [3.0, 5.6, 1.12]]) p.quad([Math.cos(a) * r0, 0.34, Math.sin(a) * r0], [Math.cos(b) * r0, 0.34, Math.sin(b) * r0], [Math.cos(b) * r1, 0.34, Math.sin(b) * r1], [Math.cos(a) * r1, 0.34, Math.sin(a) * r1], 'water', c.map(v => v * m), { n: [0, 1, 0], uv: [[Math.cos(a) * r0, Math.sin(a) * r0], [Math.cos(b) * r0, Math.sin(b) * r0], [Math.cos(b) * r1, Math.sin(b) * r1], [Math.cos(a) * r1, Math.sin(a) * r1]].map(([x, y]) => [0.5 + x / 11.4, 0.5 + y / 11.4]) }); }
    for (let i = 0; i < 19; i++) { const a = i / 19 * 6.2832 + (p.pick([0, 0.08, -0.08])), r = 5.85 + (i * 7 % 5) * 0.12, s = 0.62 + (i * 5 % 4) * 0.15; p.ball(Math.cos(a) * r, 0.24, Math.sin(a) * r, s * 1.12, s * 0.72, s, 'stone', p.vary(i % 4 ? 0xa39c90 : 0x8f9a72, 0.12), { seg: 7, ring: 4 }); } },
  // a ring on the water
  ripple(p) { for (const [r, w] of [[6.2, 0.55], [3.9, 0.4]]) for (let k = 0; k < 28; k++) { const a = k / 28 * 6.2832, b = (k + 1) / 28 * 6.2832, P = (q, R) => [Math.cos(q) * R, 0, Math.sin(q) * R], e = q => w * Math.max(0, Math.sin(q * 1.5 + r)) ** 0.6; if (e(a) + e(b) < 0.1) continue; p.quad(P(a, r - e(a)), P(b, r - e(b)), P(b, r), P(a, r), 'plain', 0xf4efe2, { n: [0, 1, 0] }); } },
  spruceTrunk(p) { p.loft([[[0, -0.5, 0], 1.55, 1.45], [[0.03, 0.5, 0], 1.12, 1.08], [[0, 2.4, 0.03], 0.98, 0.96], [[0, 4.6, 0], 0.82, 0.80]], 'log3', 0x97816a, { seg: 8 }); for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.4; p.rod([Math.cos(a) * 0.8, 0.35, Math.sin(a) * 0.8], [Math.cos(a) * 1.8, -0.35, Math.sin(a) * 1.8], 0.32, 'log2', p.vary(0x8a755f), { r2: 0.08, seg: 5 }); } },
  bucket(p) { p.loft([[[0, -0.68, 0], 0.55], [[0, 0.68, 0], 0.74]], 'staves', 0xb39468, { seg: 10 }); p.loft([[[0, -0.42, 0], 0.62], [[0, -0.28, 0], 0.64]], 'withe', 0x9a7b4c, { seg: 10 }); p.loft([[[0, 0.62, 0], 0.66], [[0, 0.60, 0], 0.02]], 'water', 0x86b0b8, { seg: 10 }); p.rod([-0.7, 0.6, 0], [0, 1.5, 0], 0.05, 'withe', 0x9a7b4c, { seg: 4 }); p.rod([0.7, 0.6, 0], [0, 1.5, 0], 0.05, 'withe', 0x9a7b4c, { seg: 4 }); },
  // a wreck: three ribs and torn planks half in the sand
  wreck(p) { const W = YARD_WOOD; for (const [z, d] of [[-1.2, 0.3], [0.1, -0.2], [1.3, 0.1]]) p.board([-6.6 + d * 3, 0.1 + d, z], [6.2 - d * 4, 0.7 - d, z + d], [0, 0.25, 1], 1.15, 0.2, p.vary(W.grey, 0.14)); for (const x of [-3.2, 0.4, 3.6]) p.loft([[[x, -0.8, -2.0], 0.2], [[x + 0.1, 1.6, -2.3], 0.18], [[x + 0.3, 3.0 - Math.abs(x) * 0.2, -1.6], 0.1]], 'log3', W.dark, { seg: 6 }); }
};
const landForm3D = (T, k) => { const p = yardPaint3D(T, formRoll3D(k)); LAND_FORMS[k](p); return p.finish(); };
