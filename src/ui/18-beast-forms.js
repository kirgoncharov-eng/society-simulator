/* ---------- Beasts and birds: painted from the same sheet, with legs that step and necks that bend ---------- */
// One picture and one material for all. Every vertex knows what it belongs to (aPart: leg, neck, tail, wing and its joint), every
// animal says how it stands now (aGait: step, how wide the step is, head to the grass, how low it lies). The bending is done by the
// graphics card, the engine and the walk (61-actors3d) are as they were. Size in steps of the world: a cow is about 3.3 at the back.

const BEASTS3 = { set: new Map(), time: { value: 0 }, near: null };

function beastPaint3D(T, name, far) {
  const p = yardPaint3D(T, formRoll3D('beast ' + name), far), marks = [];
  // kind: 1 leg (k = its place in the step), 2 neck and head (k = how far it bends down), 3 tail, 4 wing; poll: [y, z, a] the joint of the head
  const part = (kind, y, z, k, f, poll = null) => { const a = p.verts(); f(); marks.push([a, p.verts(), kind, y, z, k, poll]); };
  const form = { spine: null }; BEAST_FORMS[name](p, part, form);
  const G = p.finish(), n = G.attributes.position.count, P = G.attributes.position, A = new Float32Array(n * 4), B = new Float32Array(n * 3);
  for (const [a, b, kind, y, z, k, poll] of marks) for (let i = a; i < b; i++) { A.set([kind, y, z, typeof k === 'function' ? k(P.getX(i), P.getY(i), P.getZ(i)) : k], i * 4); if (poll) B.set(poll, i * 3); }
  G.setAttribute('aPart', new T.BufferAttribute(A, 4)); G.setAttribute('aPoll', new T.BufferAttribute(B, 3)); return G;
}

// the four legs: [x, hip, z front, z hind, thickness]; a thigh, a hock that looks back, a hoof
function beastLegs3D(p, part, o) {
  for (const s of [-1, 1]) for (const hind of [0, 1]) {
    const x = s * o.x, z = hind ? o.hind : o.front, H = o.hip, r = o.r, c = o.col, sock = o.sock || c;
    part(1, H, z, (hind ? 0 : Math.PI) + (s > 0 ? Math.PI : 0) + (hind ? 0.5 : 0), () => { const a0 = p.verts();
      const up = hind ? [[[x * 0.70, H * 1.34, z + r * 0.6], r * 0.9, r * 0.5], [[x * 0.88, H * 1.14, z + 0.02], r * 2.5, r * 1.6], [[x, H * 0.76, z + r * 0.9], r * 1.75, r * 1.35], [[x, H * 0.50, z - r * 1.3], r * 1.0, r * 0.95], [[x, H * 0.44, z - r * 1.35], r * 0.95, r * 0.9]] : [[[x * 0.68, H * 1.32, z - r * 0.4], r * 0.7, r * 0.5], [[x * 0.88, H * 1.10, z], r * 2.0, r * 1.5], [[x, H * 0.74, z + r * 0.1], r * 1.45, r * 1.25], [[x, H * 0.50, z + r * 0.15], r * 1.0, r * 1.0], [[x, H * 0.44, z + r * 0.2], r * 1.05, r * 1.0]];
      p.loft(up, 'fur', c, { seg: 7, around: true, turn: 0, round: true }); const [q] = up[4]; if (o.paint) p.repaint(a0, o.paint);
      p.loft([[q, r * 0.95, r * 0.95], [[x, H * 0.16, z - r * (hind ? 0.5 : 0.1)], r * 0.62, r * 0.62], [[x, H * 0.09, z], r * 0.82, r * 0.78]], 'fur', sock, { seg: 6, around: true, turn: 0 });
      p.loft([[[x, H * 0.09, z + r * 0.1], r * 0.86, r * 0.80], [[x, 0, z + r * 0.35], r * 1.10, r * 0.95]], 'plain', 0x3a2c24, { seg: 6, turn: 0 });
    });
  }
}
const beastEyes3D = (p, x, y, z, r = 0.07) => { for (const s of [-1, 1]) p.ball(s * x, y, z, r * 0.6, r, r * 1.05, 'eye', 0xffffff, { seg: 6, ring: 4, lump: 0 }); };
const beastEar3D = (p, s, a, b, w, c, inner) => { const [x, y, z] = a, [X, Y, Z] = b, m = [(x * 2 + X * 3) / 5, (y * 2 + Y * 3) / 5, (z * 2 + Z * 3) / 5]; for (const [k, tone] of [[1, inner], [-1, c]]) p.quad([s * x, y, z + k * 0.01], [s * m[0], m[1] - w, m[2] + k * 0.03], [s * X, Y, Z + k * 0.01], [s * m[0], m[1] + w, m[2] + k * 0.03], 'fur', tone, { n: [0, 0.2, k] }); };
const beastHorn3D = (p, s, pts, r, tile, c) => p.loft(pts.map(([x, y, z], i) => [[s * x, y, z], r * (1 - 0.86 * i / (pts.length - 1))]), tile, c, { seg: 5, turn: 0 });
// darker along the back, lighter under the belly, a little uneven: as a brush does it
const beastCoat3D = (p, from, y0, y1, dark = 0.80, light = 1.22) => p.repaint(from, (q, n, c) => { const t = Math.max(0, Math.min(1, (q[1] - y0) / (y1 - y0))), k = (light + (dark - light) * t) * (1 + 0.06 * Math.sin(q[0] * 5 + q[2] * 3.7)); c[0] *= k; c[1] *= k; c[2] *= k * (1 + (1 - t) * 0.06); });

const BEAST_FORMS = {
  deer(p, part, form, stag = true) {
    const coat = 0xb8977a, a = p.verts(), k = stag ? 1 : 0.9;
    p.loft([[-1.80, 3.02, 0.05, 0.05], [-1.68, 2.98, 0.36, 0.42], [-1.25, 2.92, 0.58, 0.66], [-0.5, 2.84, 0.60, 0.66], [0.3, 2.84, 0.62, 0.74], [0.95, 2.94, 0.56, 0.78], [1.40, 3.10, 0.40, 0.58], [1.58, 3.20, 0.06, 0.08]].map(([z, y, r, q]) => [[0, y, z], r * k, q]), 'fur', coat, { seg: 10, around: true, round: true, turn: 0 });
    beastCoat3D(p, a, 2.2, 3.5); p.repaint(a, (q, n, c) => { if (q[2] < -1.45) { c[0] = 0.86; c[1] = 0.70; c[2] = 0.48; } }); // the light mirror behind
    beastLegs3D(p, part, { x: 0.34, hip: 2.55, front: 0.92, hind: -1.28, r: 0.155, col: 0xa88a70, sock: 0x7a6250 });
    part(3, 3.15, -1.72, 1, () => p.loft([[[0, 3.20, -1.72], 0.13], [[0, 2.95, -1.92], 0.12], [[0, 2.70, -1.94], 0.03]], 'fur', 0xe8d2a8, { seg: 5, turn: 0 }));
    const N = [3.12, 1.10], poll = [4.55, 1.95, -0.85], bend = 2.05;
    part(2, N[0], N[1], (x, y) => bend * Math.max(0, Math.min(1, (y - 2.9) / 1.3)), () => { const b = p.verts(); p.loft([[[0, 3.02, 0.88], 0.40, 0.62], [[0, 3.45, 1.32], stag ? 0.36 : 0.27, stag ? 0.50 : 0.40], [[0, 4.02, 1.68], stag ? 0.29 : 0.21, stag ? 0.38 : 0.29], [[0, 4.58, 1.92], 0.22, 0.24]], 'fur', stag ? 0x947660 : coat, { seg: 8, around: true, round: true, turn: 0 }); beastCoat3D(p, b, 2.9, 4.6, 1.1, 0.95); });
    part(2, N[0], N[1], bend, () => {
      p.loft([[[0, 4.66, 1.72], 0.05], [[0, 4.66, 1.88], 0.23, 0.24], [[0, 4.56, 2.24], 0.23, 0.24], [[0, 4.40, 2.58], 0.175, 0.185], [[0, 4.29, 2.86], 0.155, 0.15], [[0, 4.25, 2.97], 0.10, 0.10], [[0, 4.25, 2.99], 0.02]], 'fur', 0xbc9c80, { seg: 8, around: true, round: true, turn: 0 }); p.ball(0, 4.33, 2.95, 0.105, 0.085, 0.07, 'dark', 0x8a6a58, { seg: 6, ring: 4, lump: 0 }); beastEyes3D(p, 0.225, 4.64, 2.20, 0.072);
      for (const s of [-1, 1]) { beastEar3D(p, s, [0.16, 4.78, 1.84], [0.74, stag ? 4.92 : 5.12, 1.70], 0.15, 0x9a7c62, 0xe4ccb0); if (stag) { const c = 0xc8aa7c, h = (pts, r) => beastHorn3D(p, s, pts, r, 'log0', c); h([[0.11, 4.84, 1.90], [0.34, 5.24, 1.58], [0.66, 5.72, 1.44], [0.72, 6.22, 1.58], [0.56, 6.62, 1.80]], 0.088); h([[0.15, 4.96, 1.84], [0.28, 5.02, 2.20], [0.30, 5.30, 2.46]], 0.058); h([[0.46, 5.44, 1.52], [0.62, 5.56, 1.90], [0.60, 5.86, 2.08]], 0.052); h([[0.71, 6.08, 1.54], [0.98, 6.36, 1.50], [1.04, 6.62, 1.58]], 0.046); h([[0.70, 6.30, 1.62], [0.78, 6.60, 1.44], [0.74, 6.82, 1.42]], 0.040); } }
    }, poll);
  },
  doe(p, part, form) { BEAST_FORMS.deer(p, part, form, false); },
  cow(p, part) {
    const a = p.verts(), coat = 0xffffff, spot = (q, c) => { const m = Math.sin(q[0] * 1.9 + q[2] * 1.55 + 0.6) + Math.sin(q[2] * 2.7 - q[1] * 2.1 + q[0]) * 0.75, f = Math.max(0, Math.min(1, (m + 0.42) * 3.2)), t = Math.max(0, Math.min(1, (q[1] - 1.5) / 1.8)), k = 1.08 - 0.20 * t; c[0] = (0.93 + (0.36 - 0.93) * f) * k; c[1] = (0.86 + (0.21 - 0.86) * f) * k; c[2] = (0.76 + (0.125 - 0.76) * f) * k; };
    p.loft([[-2.04, 2.78, 0.06, 0.06], [-1.94, 2.74, 0.48, 0.44], [-1.50, 2.52, 0.80, 0.84], [-0.6, 2.30, 0.90, 0.98], [0.3, 2.30, 0.88, 0.98], [1.0, 2.46, 0.74, 0.92], [1.45, 2.62, 0.48, 0.62], [1.64, 2.68, 0.08, 0.10]].map(([z, y, r, q]) => [[0, y, z], r, q]), 'fur', coat, { seg: 12, around: true, round: true, turn: 0 });
    p.repaint(a, (q, n, c) => spot(q, c)); p.ball(0, 1.42, -0.98, 0.36, 0.30, 0.42, 'skin', 0xe8b496, { seg: 7, ring: 4, lump: 0.05 });
    beastLegs3D(p, part, { x: 0.50, hip: 2.05, front: 0.96, hind: -1.50, r: 0.20, col: 0xffffff, sock: 0xeadcc6, paint: (q, n, c) => spot(q, c) });
    part(3, 2.9, -2.0, 1, () => { p.loft([[[0, 3.02, -1.92], 0.10], [[0, 2.70, -2.18], 0.07], [[0, 1.75, -2.24], 0.045], [[0, 1.50, -2.24], 0.05]], 'fur', 0x9c7862, { seg: 5, turn: 0 }); p.loft([[[0, 1.55, -2.24], 0.06], [[0, 1.25, -2.24], 0.12], [[0, 0.92, -2.22], 0.02]], 'fur', 0x4a3024, { seg: 6, turn: 0 }); });
    const N = [2.62, 1.20], poll = [3.10, 2.20, -0.42], bend = 1.36;
    part(2, N[0], N[1], (x, y, z) => bend * Math.max(0, Math.min(1, (z - 0.95) / 1.1)), () => { const b = p.verts(); p.loft([[[0, 2.56, 0.92], 0.50, 0.72], [[0, 2.76, 1.50], 0.38, 0.62], [[0, 3.02, 2.02], 0.29, 0.44], [[0, 3.14, 2.24], 0.26, 0.32]], 'fur', coat, { seg: 9, around: true, round: true, turn: 0 }); p.repaint(b, (q, n, c) => spot(q, c)); });
    part(2, N[0], N[1], bend, () => {
      p.loft([[[0, 3.44, 2.04], 0.06], [[0, 3.40, 2.18], 0.33, 0.30], [[0, 3.22, 2.52], 0.34, 0.33], [[0, 2.98, 2.90], 0.25, 0.27], [[0, 2.84, 3.14], 0.23, 0.22]], 'fur', 0x9c7862, { seg: 9, around: true, round: true, turn: 0 }); p.loft([[[0, 2.86, 3.10], 0.235, 0.225], [[0, 2.76, 3.32], 0.27, 0.215], [[0, 2.70, 3.44], 0.17, 0.13], [[0, 2.69, 3.47], 0.02]], 'skin', 0xe2b89c, { seg: 9, around: true, round: true, turn: 0 }); p.quad([-0.09, 3.58, 2.42], [0.09, 3.58, 2.42], [0.12, 3.17, 3.02], [-0.12, 3.17, 3.02], 'fur', 0xf4e8d4, { n: [0, 0.9, 0.5] }); beastEyes3D(p, 0.325, 3.30, 2.62, 0.082); for (const s of [-1, 1]) p.ball(s * 0.11, 2.80, 3.43, 0.045, 0.05, 0.03, 'dark', 0x80604e, { seg: 5, ring: 3, lump: 0 });
      for (const s of [-1, 1]) { beastEar3D(p, s, [0.28, 3.42, 2.20], [0.90, 3.30, 2.12], 0.17, 0x8a6a54, 0xe8c4ac); beastHorn3D(p, s, [[0.20, 3.58, 2.22], [0.58, 3.70, 2.26], [0.80, 3.92, 2.42], [0.78, 4.20, 2.54]], 0.095, 'plain', 0xe6d8b8); }
    }, poll);
  },
  sheep(p, part) {
    const wool = 0xf4ecdc, a = p.verts();
    p.loft([[-1.12, 1.52, 0.10, 0.10], [-1.00, 1.50, 0.42, 0.42], [-0.62, 1.46, 0.62, 0.62], [0.0, 1.44, 0.66, 0.66], [0.55, 1.50, 0.60, 0.62], [0.90, 1.58, 0.42, 0.46], [1.02, 1.62, 0.08, 0.08]].map(([z, y, r, q], i) => [[0, y, z], r * (i % 2 ? 1.05 : 0.98), q * (i % 2 ? 1.05 : 0.98)]), 'wool', wool, { seg: 10, around: true, round: true, turn: 0 });
    if (!p.far) for (let i = 0; i < 13; i++) { const z = -0.86 + (i % 5) * 0.42, t = (i * 0.77 + (i % 2)) % 2.6 - 1.3; p.ball(Math.sin(t) * 0.52, 1.46 + Math.cos(t) * 0.50, z, 0.24, 0.20, 0.26, 'wool', p.vary(wool, 0.05), { seg: 6, ring: 4, lump: 0.2 }); }
    beastCoat3D(p, a, 0.9, 2.1, 1.05, 0.80);
    beastLegs3D(p, part, { x: 0.29, hip: 1.02, front: 0.55, hind: -0.66, r: 0.092, col: 0xd8ccb8, sock: 0x5a4638 });
    part(3, 1.6, -1.08, 0.5, () => p.ball(0, 1.42, -1.14, 0.14, 0.24, 0.12, 'wool', wool, { seg: 6, ring: 4 }));
    const N = [1.60, 0.80], poll = [2.06, 1.30, -0.35], bend = 1.55;
    part(2, N[0], N[1], (x, y, z) => bend * Math.max(0, Math.min(1, (z - 0.62) / 0.6)), () => p.loft([[[0, 1.56, 0.62], 0.44, 0.48], [[0, 1.80, 0.98], 0.33, 0.36], [[0, 2.04, 1.24], 0.24, 0.26]], 'wool', wool, { seg: 8, around: true, round: true, turn: 0 }));
    part(2, N[0], N[1], bend, () => { p.loft([[[0, 2.20, 1.12], 0.05], [[0, 2.18, 1.22], 0.21, 0.20], [[0, 2.06, 1.46], 0.19, 0.19], [[0, 1.92, 1.70], 0.145, 0.145], [[0, 1.87, 1.82], 0.125, 0.115], [[0, 1.86, 1.87], 0.02]], 'fur', 0x806a5a, { seg: 8, around: true, round: true, turn: 0 }); p.ball(0, 2.30, 1.22, 0.22, 0.15, 0.20, 'wool', wool, { seg: 7, ring: 4 }); beastEyes3D(p, 0.185, 2.10, 1.50, 0.052); for (const s of [-1, 1]) beastEar3D(p, s, [0.16, 2.16, 1.24], [0.52, 2.06, 1.18], 0.09, 0x5a4638, 0xc89c86); }, poll);
  },
  goat(p, part, form) {
    const coat = 0xe4d8c0, a = p.verts();
    p.loft([[-1.22, 2.02, 0.05, 0.05], [-1.12, 1.98, 0.30, 0.34], [-0.72, 1.86, 0.44, 0.52], [0.0, 1.80, 0.47, 0.54], [0.55, 1.88, 0.42, 0.56], [0.92, 2.02, 0.27, 0.40], [1.04, 2.08, 0.05, 0.06]].map(([z, y, r, q]) => [[0, y, z], r, q]), 'fur', coat, { seg: 9, around: true, round: true, turn: 0 });
    p.repaint(a, (q, n, c) => { const f = Math.max(0, Math.min(1, (Math.sin(q[2] * 2.6 + q[1] * 1.7 + 1.2) + 0.25) * 3)); c[0] *= 1 - 0.48 * f; c[1] *= 1 - 0.54 * f; c[2] *= 1 - 0.56 * f; });
    beastLegs3D(p, part, { x: 0.25, hip: 1.58, front: 0.60, hind: -0.82, r: 0.105, col: 0xb89a78, sock: 0x5c4434 });
    part(3, 2.15, -1.15, 0.5, () => p.loft([[[0, 2.12, -1.14], 0.09], [[0, 2.42, -1.34], 0.08], [[0, 2.52, -1.30], 0.02]], 'fur', 0x7a5a40, { seg: 5, turn: 0 }));
    const N = [2.02, 0.74], poll = [2.86, 1.30, -0.75], bend = 1.95;
    part(2, N[0], N[1], (x, y) => bend * Math.max(0, Math.min(1, (y - 1.85) / 0.85)), () => p.loft([[[0, 1.98, 0.62], 0.27, 0.42], [[0, 2.36, 0.98], 0.19, 0.28], [[0, 2.86, 1.26], 0.15, 0.18]], 'fur', 0xc8ae8c, { seg: 7, around: true, round: true, turn: 0 }));
    part(2, N[0], N[1], bend, () => { p.loft([[[0, 2.98, 1.10], 0.04], [[0, 2.98, 1.22], 0.18, 0.18], [[0, 2.88, 1.50], 0.175, 0.185], [[0, 2.72, 1.78], 0.135, 0.135], [[0, 2.67, 1.92], 0.115, 0.105], [[0, 2.66, 1.96], 0.02]], 'fur', 0xe0d0b4, { seg: 7, around: true, round: true, turn: 0 }); p.loft([[[0, 2.62, 1.80], 0.08], [[0, 2.40, 1.82], 0.06], [[0, 2.12, 1.78], 0.01]], 'fur', 0xd8c8a8, { seg: 5, turn: 0 }); beastEyes3D(p, 0.165, 2.94, 1.52, 0.05); for (const s of [-1, 1]) { beastEar3D(p, s, [0.14, 2.98, 1.24], [0.54, 2.92, 1.16], 0.09, 0x9a7a5a, 0xe0b8a0); beastHorn3D(p, s, [[0.09, 3.12, 1.28], [0.17, 3.42, 1.14], [0.26, 3.60, 0.84], [0.34, 3.58, 0.54]], 0.075, 'log0', 0x9c8a70); } }, poll);
  },
  pig(p, part) {
    const coat = 0xb89c8a, a = p.verts();
    p.loft([[-1.48, 1.52, 0.06, 0.06], [-1.38, 1.48, 0.36, 0.38], [-0.95, 1.38, 0.54, 0.60], [-0.2, 1.32, 0.58, 0.62], [0.55, 1.42, 0.54, 0.64], [1.0, 1.48, 0.42, 0.52], [1.18, 1.48, 0.10, 0.12]].map(([z, y, r, q]) => [[0, y, z], r, q]), 'fur', coat, { seg: 10, around: true, round: true, turn: 0 });
    p.repaint(a, (q, n, c) => { const f = Math.sin(q[2] * 2.3 + q[0] * 3.1 + 0.4) + Math.sin(q[1] * 3 - q[2]) > 0.95 ? 0.52 : 1, t = Math.max(0, Math.min(1, (q[1] - 0.9) / 1.1)), k = f * (1.18 - 0.36 * t); c[0] *= k; c[1] *= k; c[2] *= k; });
    if (!p.far) for (let i = 0; i < 24; i++) { const z = -1.2 + i * 0.10, y = 1.98 + Math.sin((z + 1.4) * 1.1) * 0.06; p.quad([-0.05, y - 0.12, z], [0.05, y - 0.12, z + 0.05], [0.02, y + 0.16 + (i % 3) * 0.04, z - 0.14], [-0.02, y + 0.16 + (i % 3) * 0.04, z - 0.16], 'fur', 0x5a3c2c, { n: [i % 2 ? 0.7 : -0.7, 0.6, 0], both: true }); }
    beastLegs3D(p, part, { x: 0.33, hip: 1.02, front: 0.66, hind: -0.98, r: 0.118, col: 0xa88c7a, sock: 0x80685a });
    part(3, 1.7, -1.45, 0.8, () => p.loft([[[0, 1.66, -1.44], 0.045], [[0.10, 1.76, -1.60], 0.035], [[0.02, 1.62, -1.70], 0.03], [[-0.08, 1.72, -1.78], 0.012]], 'skin', 0xc89078, { seg: 5, turn: 0 }));
    const N = [1.46, 0.80], bend = 0.62;
    part(2, N[0], N[1], (x, y, z) => bend * Math.max(0, Math.min(1, (z - 0.7) / 0.6)), () => p.loft([[[0, 1.46, 0.70], 0.44, 0.54], [[0, 1.46, 1.14], 0.40, 0.46], [[0, 1.36, 1.48], 0.31, 0.33], [[0, 1.20, 1.74], 0.205, 0.21], [[0, 1.12, 1.92], 0.18, 0.175], [[0, 1.10, 1.98], 0.19, 0.18]], 'fur', coat, { seg: 9, around: true, round: true, turn: 0 }));
    part(2, N[0], N[1], bend, () => { p.ball(0, 1.10, 1.975, 0.18, 0.17, 0.05, 'skin', 0xd89c84, { seg: 7, ring: 4, lump: 0 }); for (const s of [-1, 1]) { p.ball(s * 0.065, 1.11, 2.02, 0.028, 0.038, 0.014, 'dark', 0x7a5a4a, { seg: 5, ring: 3, lump: 0 }); beastEar3D(p, s, [0.20, 1.82, 1.18], [0.42, 1.86, 1.56], 0.15, 0x94786a, 0xdcb4a4); beastHorn3D(p, s, [[0.16, 1.12, 1.78], [0.23, 1.18, 1.84], [0.23, 1.30, 1.84]], 0.03, 'plain', 0xf0e6cc); } beastEyes3D(p, 0.235, 1.50, 1.58, 0.045); });
  },
  bird(p, part) {
    const white = 0xf6f2e8;
    p.loft([[[0, 0.02, -1.15], 0.05, 0.03], [[0, 0, -0.75], 0.16, 0.12], [[0, 0, -0.1], 0.27, 0.24], [[0, 0.04, 0.5], 0.21, 0.20], [[0, 0.12, 0.84], 0.155, 0.155], [[0, 0.12, 1.02], 0.09, 0.09], [[0, 0.10, 1.08], 0.03]], 'feather', white, { seg: 7, around: true, round: true, turn: 0 }); p.loft([[[0, 0.10, 1.04], 0.05], [[0, 0.05, 1.32], 0.012]], 'plain', 0xe0a040, { seg: 5, turn: 0 }); beastEyes3D(p, 0.12, 0.17, 0.92, 0.035);
    p.quad([-0.10, 0.02, -0.8], [0.10, 0.02, -0.8], [0.32, 0.02, -1.62], [-0.32, 0.02, -1.62], 'feather', white, { n: [0, 1, 0], both: true });
    for (const s of [-1, 1]) part(4, 0, 0, s, () => { const X = [0.10, 0.75, 1.45, 2.15, 2.75], F = [0.42, 0.56, 0.46, 0.12, -0.42], B = [-0.42, -0.40, -0.42, -0.50, -0.66]; for (let i = 0; i < 4; i++) p.quad([s * X[i], 0.06, F[i]], [s * X[i + 1], 0.06, F[i + 1]], [s * X[i + 1], 0.05, B[i + 1]], [s * X[i], 0.05, B[i]], 'feather', [0xd8dade, 0xb8bec6, 0xa8b0ba, 0x4a4a50][i], { n: [0, 1, 0], both: true }); });
  }
};

function beastShader3D(s, deep) {
  s.uniforms.uBeast = BEASTS3.time;
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aPart; attribute vec3 aPoll; attribute vec4 aGait; uniform float uBeast;
vec2 turnB(vec2 v, float a) { float c = cos(a), q = sin(a); return vec2(v.x * c - v.y * q, v.x * q + v.y * c); }
void bendB(inout vec3 p, inout vec3 n) {
  float kind = aPart.x; vec2 j = aPart.yz;
  if (kind > 0.5 && kind < 1.5) { // a leg swings from the hip, lifts its hoof on the way forward, folds when the animal lies down
    float w = aGait.x + aPart.w, a = -sin(w) * aGait.y, low = clamp((j.x - p.y) / j.x, 0.0, 1.0); vec2 r = p.yz - j;
    r = turnB(r, a); n.yz = turnB(n.yz, a); r.x += low * low * max(0.0, cos(w)) * aGait.y * j.x * 0.42; r.y -= low * low * max(0.0, cos(w)) * aGait.y * j.x * 0.30;
    r.y += low * (1.0 - low) * aGait.w * 1.1; p.yz = r + j; p.y = p.y < j.x ? p.y * (1.0 - aGait.w / j.x) : p.y - aGait.w;
  } else if (kind > 1.5 && kind < 2.5) { // the head turns back against the neck, the neck goes down to the grass and reaches out
    float h = aGait.z; if (aPoll.x > 0.0) { p.yz = turnB(p.yz - aPoll.xy, aPoll.z * h) + aPoll.xy; n.yz = turnB(n.yz, aPoll.z * h); }
    vec2 r = turnB(p.yz - j, aPart.w * h); n.yz = turnB(n.yz, aPart.w * h); p.yz = r * (1.0 + 0.22 * max(h, 0.0) * clamp(aPart.w, 0.0, 1.0)) + j;
  } else if (kind > 2.5 && kind < 3.5) { // a tail
    float a = sin(uBeast * 2.1 + aGait.x * 0.7 + aGait.z * 3.0) * 0.34 * aPart.w; p.xy = turnB(p.xy - vec2(0.0, j.x), a) + vec2(0.0, j.x);
  } else if (kind > 3.5) { float x = abs(p.x), f = sin(aGait.x - x * 0.5); p.y += pow(x, 1.35) * (aGait.y * f + 0.10); n.x -= aPart.w * aGait.y * f * 0.6; }
  if (kind < 0.5 || kind > 1.5) p.y -= aGait.w;
}`);
  if (deep) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = vec3(position); vec3 beastN = vec3(0.0, 1.0, 0.0); bendB(transformed, beastN);');
  else s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(normal); vec3 beastP = vec3(position); bendB(beastP, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = beastP;');
}

function initBeasts3D(T, scene, mobile = false) {
  const opt = { map: yardSheet3D(T), vertexColors: true, side: T.DoubleSide }, mat = mobile ? new T.MeshLambertMaterial(opt) : new T.MeshStandardMaterial({ ...opt, roughness: 0.95, metalness: 0, envMapIntensity: 0.32 });
  mat.onBeforeCompile = s => beastShader3D(s, false); mat.customProgramCacheKey = () => 'beast3d';
  const deep = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); deep.onBeforeCompile = s => beastShader3D(s, true); deep.customProgramCacheKey = () => 'beast3dDeep';
  for (const [name, cap] of [['deer', 90], ['doe', 90], ['cow', 240], ['sheep', 300], ['goat', 240], ['pig', 240], ['bird', 32]]) {
    const far = beastPaint3D(T, name, true), near = mobile ? far : beastPaint3D(T, name, false), gait = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4); gait.setUsage(T.DynamicDrawUsage); near.setAttribute('aGait', gait); far.setAttribute('aGait', gait);
    const m = new T.InstancedMesh(far, mat, cap); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.customDepthMaterial = deep; m.castShadow = !mobile && name !== 'bird'; m.receiveShadow = false; m.frustumCulled = false; m.count = 0; m.visible = false; m.name = 'beast-' + name; scene.add(m);
    BEASTS3.set.set(name, { m, near, far, gait, cap, n: 0 });
  }
  return true;
}
// names: which kinds are laid out anew now; then put them one by one, then close
function beastsBegin3D(names) { for (const k of names) { const b = BEASTS3.set.get(k); if (b) { b.n = 0; b.ear = Infinity; b.at ||= { x: 0, z: 0 }; } } }
function putBeast3D(kind, x, y, z, s, yaw, col, stride = 0, step = 0, head = 0, lie = 0, rx = 0, rz = 0) {
  const b = BEASTS3.set.get(kind); if (!b || b.n >= b.cap) return;
  // the ear takes the nearest of each kind (65-village-sound); the eye only those in the view and by its edge, whose shade may fall into it
  const t = V3.ctl.target, d = Math.hypot(x - t.x, z - t.z); if (d < b.ear) { b.ear = d; b.at.x = x; b.at.z = z; }
  if (V3.frustum && V3.pt) { const q = BEASTS3.ball ||= new THREE.Sphere(); q.center.set(x, y + 3, z); q.radius = 16; if (!V3.frustum.intersectsSphere(q)) return; }
  const i = b.n++;
  setInst3(b.m, i, x, y, z, s, s, s, yaw, rx, rz); b.m.setColorAt(i, col); b.gait.setXYZW(i, stride, step, head, lie);
}
function beastsEnd3D(names) {
  BEASTS3.time.value = typeof reduce !== 'undefined' && reduce ? 0 : performance.now() / 1000 % 3600; const close = (V3.lod ?? 2) > 1;
  for (const k of names) { const b = BEASTS3.set.get(k); if (!b) continue; b.m.geometry = close ? b.near : b.far; b.m.count = b.n; b.m.visible = b.n > 0; if (b.n) { b.m.instanceMatrix.needsUpdate = true; b.m.instanceColor.needsUpdate = true; b.gait.needsUpdate = true; } }
}
