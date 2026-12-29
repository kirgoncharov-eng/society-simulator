/* ---------- «Строю сам»: the forms of what the hero raises, and of its frame as it grows ---------- */
// One hand with the rest of the village (18-yard-forms): round logs, boards, turf, straw. Each form is painted twice:
// whole (RAISE_FORMS) — for the ghost under the pointer and for the building that stands, and unfinished
// (paintRaiseSite3D) — pegs and a cord, turned earth, a heap of logs that melts as the walls grow.
const RAISE_FORMS = {
  // two pairs of poles, a beam as thick as a thigh; the seat hangs apart and moves (raiseSwings3D)
  swing(p, o = {}) {
    const W = YARD_WOOD, up = 6.5, n = o.frames ?? 2;
    for (const s of [-1, 1].slice(0, n)) { for (const q of [-1, 1]) p.log([s * 3.3, -0.4, q * 1.75], [s * 2.9, up + 0.5, q * -0.24], 0.23, W.log, { seg: 8 }); p.log([s * 3.18, 2.4, -1.25], [s * 3.18, 2.4, 1.25], 0.14, W.dark, { seg: 7 }); p.loft([[[s * 2.93, up - 0.12, 0], 0.36], [[s * 2.93, up + 0.22, 0], 0.36]], 'withe', 0xc0a070, { seg: 8 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; p.ball(s * 3.3 + Math.cos(a) * 0.5, 0.02, (i % 2 ? 1 : -1) * 1.7 + Math.sin(a) * 0.35, 0.3, 0.2, 0.26, 'stone', p.vary(0x9d968a, 0.14), { seg: 6, ring: 4 }); } }
    if (n > 1 && o.beam !== false) p.log([-3.75, up + 0.12, 0], [3.75, up + 0.12, 0], 0.27, W.dark, { seg: 9 });
    if (o.seat !== false && n > 1) p.at(0, up, 0, 0, () => raiseSeat3D(p, up));
    if (o.ribbon !== false && n > 1) for (const [x, c] of [[-2.2, 0xa8473a], [-1.75, 0xd2b45a], [2.15, 0x5f7f92]]) p.quad([x - 0.09, up - 0.15, 0.3], [x + 0.09, up - 0.15, 0.3], [x + 0.16, up - 1.25, 0.42], [x - 0.02, up - 1.2, 0.38], 'cloth', c, { both: true });
  },
  // a small bath of thick logs, black at the smoke hole; brooms by the door, a bench to sit red and happy
  bath(p, o = {}) {
    const W = YARD_WOOD, k = 0.6, w = 5.0, d = 3.7, H = 2.45, c = p.paintWall || new THREE.Color(0x9a7f5c);
    paintCabin3D(p, { w, d, H, k, wall: c, roof: 'turf', roofCol: new THREE.Color(FORM_BASE.turf), door: true, plainDoor: true, doorW: 0.72, doorH: 2.05, windows: false, stones: true, loft: false, over: 0.7, gable: 0.6, lite: true });
    if (p.far) return;
    const z = d / 2;
    p.box(1.55, 1.55, z + 0.16, 0.62, 0.34, 0.2, 'dark', 0x9c8a78); p.board([1.18, 1.32, z + 0.24], [1.92, 1.32, z + 0.24], [0, 1, 0], 0.14, 0.14, W.board);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { const a = i * 1.257 + j, x = -1.35, y = H + 0.75 + j * 0.34, r = 0.42 - j * 0.03; p.ball(x + Math.cos(a) * r, y + 0.25, -0.75 + Math.sin(a) * r, 0.27, 0.22, 0.27, 'stone', p.vary(0x6e665e, 0.16), { seg: 6, ring: 4 }); }
    p.at(1.55, 0, z + 0.75, 0, () => YARD_THINGS.bench(p, 1.75));
    p.at(-1.5, 0, z + 0.8, 0, () => YARD_THINGS.tub(p, 0.52));
    for (const x of [-0.98, -1.28]) { p.rod([x, 2.1, z + 0.3], [x, 1.72, z + 0.34], 0.05, 'withe', 0x8a6a40, { seg: 5 }); for (let i = 0; i < 11; i++) p.leaf([x, 1.76, z + 0.36], i * 0.571, 0.62, 0.15, -1.15, 0.4, 'leaf', p.vary(0x6f8a45, 0.16)); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) p.log([-w / 2 - 0.62, 0.17 + r * 0.29, -1.35 + (i + r * 0.5) * 0.34], [-w / 2 - 1.5, 0.17 + r * 0.29, -1.35 + (i + r * 0.5) * 0.34], 0.15, i % 3 ? 0x8a6a48 : 0xffffff, { seg: 6, bend: 0 });
  },
  // a store on legs: the mice cannot climb over the flat stones
  larder(p, o = {}) {
    const W = YARD_WOOD, w = 4.7, d = 4.3, up = 1.5, k = 0.6, H = 2.75;
    raiseLegs3D(p, w, d, up);
    p.at(0, up + 0.2, 0, 0, () => paintCabin3D(p, { w, d, H, k, wall: new THREE.Color(0xa58a63), roof: 'shingle', roofCol: new THREE.Color(FORM_BASE.shingle).multiplyScalar(0.94), door: true, plainDoor: true, doorW: 0.74, doorH: 2.05, windows: false, stones: false, loft: true, over: 0.95, gable: 0.85, lite: true }));
    if (p.far) return;
    const z = d / 2; p.board([-1.15, up + 0.12, z + 0.75], [1.15, up + 0.12, z + 0.75], [0, 0, 1], 1.05, 0.13, W.board);
    for (const q of [-1, 1]) p.log([q * 1.0, -0.05, z + 1.1], [q * 1.0, up + 0.05, z + 1.1], 0.12, W.dark, { seg: 6 });
    for (const q of [-1, 1]) p.rod([q * 0.5, 0, z + 2.35], [q * 0.42, up + 0.25, z + 1.3], 0.085, 'log1', W.dark, { seg: 6 }); for (let i = 1; i < 5; i++) { const t = i / 5; p.rod([-0.52, t * (up + 0.2), z + 2.35 - t * 1.05], [0.52, t * (up + 0.2), z + 2.35 - t * 1.05], 0.065, 'log0', W.board, { seg: 5 }); }
    p.at(1.75, 0, z + 0.7, 0.3, () => YARD_THINGS.sack(p, 0.42)); p.at(2.35, 0, z + 0.25, 1, () => YARD_THINGS.sack(p, 0.36)); p.box(0.52, up + 1.35, z + 0.32, 0.3, 0.26, 0.16, 'stone', W.iron);
  },
  well(p, o = {}) { VILLAGE_FORMS.well(p, o.wet !== false); },
  // two rows of stalls under striped cloth, scales, sacks and pots: everything one village has too much of
  market(p, o = {}) {
    const W = YARD_WOOD, dye = [0xa8473a, 0xd9b45c, 0x5f7f92, 0x7d8a4a, 0xb4693c, 0x8a5a6c];
    for (let i = 0; i < 4; i++) p.at([-5.2, 0, 5.2, -2.7][i], 0, [-2.6, -2.8, -2.6, 2.9][i], [0, 0, 0, Math.PI][i], () => {
      for (const x of [-1.9, 1.9]) for (const z of [-1.05, 1.05]) p.log([x, -0.2, z], [x, z < 0 ? 3.5 : 2.85, z], 0.11, W.dark, { seg: 6 });
      for (const z of [-1.05, 1.05]) p.log([-2.2, z < 0 ? 3.5 : 2.85, z], [2.2, z < 0 ? 3.5 : 2.85, z], 0.09, W.dark, { seg: 6 });
      for (let j = 0; j < 7; j++) { const x = -2.25 + j * 0.643, c = j % 2 ? 0xeadfc6 : dye[(i * 2) % 6], y = 0.10 * Math.sin(j * 1.9 + i); p.quad([x, 2.72 + y, 1.55], [x + 0.65, 2.72 - y, 1.55], [x + 0.65, 3.62, -1.3], [x, 3.62, -1.3], 'cloth', p.vary(c, 0.05), { both: true }); p.quad([x, 2.72 + y, 1.55], [x + 0.65, 2.72 - y, 1.55], [x + 0.6, 2.32, 1.62], [x + 0.05, 2.32, 1.62], 'cloth', p.vary(c, 0.05), { both: true }); }
      for (let j = 0; j < 3; j++) p.board([-2.0, 1.12, 0.05 + j * 0.38], [2.0, 1.12, 0.05 + j * 0.38], [0, 0, 1], 0.37, 0.1, p.vary(W.board)); for (const x of [-1.6, 1.6]) p.log([x, 0, 0.45], [x, 1.1, 0.45], 0.12, W.dark, { seg: 6 });
      if (p.far) return;
      if (i === 0) for (let j = 0; j < 6; j++) p.at(-1.55 + j * 0.62, 1.17, 0.25 + (j % 2) * 0.36, j, () => YARD_THINGS.pot(p, 0.24 + (j % 3) * 0.05, p.pick([0xb0603c, 0xc08050, 0x94543a])));
      else if (i === 1) for (let j = 0; j < 5; j++) p.box(-1.5 + j * 0.74, 1.3, 0.45, 0.6, 0.26 + (j % 2) * 0.16, 0.7, 'cloth', p.vary(dye[(j + 2) % 6], 0.08));
      else if (i === 2) { for (let j = 0; j < 3; j++) p.at(-1.3 + j * 1.1, 1.17, 0.45, j, () => YARD_THINGS.basket(p, 0.34)); for (let j = 0; j < 9; j++) p.ball(-1.3 + (j % 3) * 1.1 + Math.cos(j) * 0.14, 1.6, 0.45 + Math.sin(j) * 0.14, 0.15, 0.14, 0.15, 'plain', p.pick([0xc65b3a, 0xd9a53e, 0x9aa24a]), { seg: 6, ring: 4 }); }
      else for (let j = 0; j < 4; j++) p.at(-1.4 + j * 0.9, 1.17, 0.4, j * 2, () => YARD_THINGS.tub(p, 0.26, false));
      for (let j = 0; j < 2; j++) p.at(1.2 - j * 0.8, 0, 1.95 + j * 0.2, j, () => YARD_THINGS.sack(p, 0.42));
    });
    p.at(3.6, 0, 2.6, 0.5, () => YARD_THINGS.cart(p, 3));
    p.log([0.8, 0, 3.2], [0.8, 5.6, 3.2], 0.14, W.dark, { seg: 7 }); p.quad([0.85, 5.5, 3.2], [2.7, 5.2, 3.3], [2.5, 4.3, 3.4], [0.85, 4.4, 3.2], 'cloth', 0xa8473a, { both: true });
  },
  thing(p) { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.35; p.at(Math.cos(a) * 5.2, 0, Math.sin(a) * 5.2, a + 1.57, () => p.loft([[-0.3, 0.66, 0.46], [0.4, 0.7, 0.48], [1.2, 0.56, 0.4], [1.8 + (i % 3) * 0.3, 0.3, 0.24], [1.9 + (i % 3) * 0.3, 0.02, 0.02]].map(([y, r, q]) => [[0, y, 0], r, q]), 'rock', p.vary(0xffffff, 0.08), { seg: 8, around: true, round: true, turn: 0.3 })); } p.ball(0, 0.02, 0, 1.3, 0.42, 1.05, 'rock', 0xf2eee6, { seg: 10 }); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.9; p.at(Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2, -a - 1.57, () => YARD_THINGS.bench(p, 2.2)); } },
  granary(p) { VILLAGE_FORMS.granary(p); }, workshop(p) { VILLAGE_FORMS.workshop(p); }, tower(p) { VILLAGE_FORMS.tower(p); }, shrine(p) { VILLAGE_FORMS.idol(p); for (let i = 0; i < 10; i++) { const a = i * 0.628; p.ball(Math.cos(a) * 3.3, 0.1, Math.sin(a) * 3.3, 0.5, 0.42, 0.46, 'stone', p.vary(0x9d968a, 0.14), { seg: 7, ring: 4 }); } },
  bridge(p) { const W = YARD_WOOD; for (const z of [-1.9, 1.9]) p.log([-9, 1.0, z], [9, 1.0, z], 0.3, W.dark, { seg: 7 }); for (let i = 0; i < 26; i++) p.board([-8.8 + i * 0.7, 1.36, -2.3], [-8.8 + i * 0.7, 1.36, 2.3], [1, 0, 0], 0.66, 0.14, p.vary(W.board)); for (let i = -2; i <= 2; i++) for (const z of [-2.2, 2.2]) { p.log([i * 3.9, -1.6, z], [i * 3.9, 2.7, z], 0.2, W.log, { seg: 7 }); } for (const z of [-2.2, 2.2]) p.log([-8.6, 2.55, z], [8.6, 2.55, z], 0.12, W.log, { seg: 6 }); },
  palisade(p) { const W = YARD_WOOD; for (let i = 0; i < 24; i++) { const x = -7 + i * 0.61, h = 4.1 + (i % 3) * 0.2; if (i > 9 && i < 14) continue; p.log([x, -0.3, 0], [x, h, 0], 0.3, W.log, { seg: 7 }); p.rod([x, h, 0], [x, h + 0.75, 0], 0.29, 'log1', W.cut, { seg: 7, r2: 0.03 }); } for (const x of [-1.2, 1.7]) p.log([x, -0.3, 0.1], [x, 5.4, 0.1], 0.36, W.dark, { seg: 8 }); p.log([-1.6, 5.2, 0.1], [2.1, 5.2, 0.1], 0.3, W.dark, { seg: 8 }); for (const y of [1.2, 3.1]) p.log([-7.2, y, -0.4], [7.2, y, -0.4], 0.15, W.dark, { seg: 6 }); }
};
const RAISE_SCALE = { swing: 1, bath: 1.1, larder: 1.06, well: 1.18, tower: 1.18 };
function raiseSeat3D(p, up) { for (const s of [-1, 1]) p.rod([s * 1.0, -0.1, 0], [s * 0.86, -up + 1.42, 0], 0.045, 'withe', 0xcab07c, { seg: 5 }); p.board([-1.12, -up + 1.36, 0], [1.12, -up + 1.36, 0], [0, 0, 1], 0.62, 0.13, YARD_WOOD.board); for (const s of [-1, 1]) p.ball(s * 0.86, -up + 1.27, 0, 0.13, 0.11, 0.13, 'withe', 0xb79a68, { seg: 6, ring: 4 }); }
function raiseLegs3D(p, w, d, up, n = 6) { let i = 0; for (const z of [-1, 1]) for (const x of [-1, 0, 1]) { if (i++ >= n) return; const X = x * (w / 2 - 0.3), Z = z * (d / 2 - 0.3); p.log([X, -0.4, Z], [X, up - 0.2, Z], 0.24, YARD_WOOD.dark, { seg: 7 }); p.loft([[[X, up - 0.22, Z], 0.5, 0.46], [[X, up - 0.02, Z], 0.55, 0.5], [[X, up, Z], 0.02]], 'stone', p.vary(0x9d968a, 0.12), { seg: 8 }); } }
// a crib of logs, only so high as it has got
function raiseCrib3D(p, w, d, H, k, f, wall, doorW) {
  const n = Math.max(4, Math.round(H / (0.62 * k))), step = H / n, R = step * 0.57, A = w / 2, F = d / 2, e = 0.42;
  for (let i = 0; i < Math.round(n * f); i++) { const y = (i + 0.5) * step, c = p.vary(wall, 0.12); for (const s of [-1, 1]) { if (s > 0 && y < 2.05) { p.log([-A - e, y, F], [-doorW, y, F], R, c, { seg: 7, bend: 0 }); p.log([doorW, y, F], [A + e, y, F], R, c, { seg: 7, bend: 0 }); } else p.log([-A - e, y, s * F], [A + e, y, s * F], R, c, { seg: 7, bend: 0 }); p.log([s * A, y + step / 2, -F - e], [s * A, y + step / 2, F + e], R, c, { seg: 7, bend: 0 }); } }
}
function raiseRafters3D(p, w, d, H, over, n = 5) { const W = YARD_WOOD, top = H + d / 2 * 1.06; for (let i = 0; i < n; i++) { const x = -w / 2 + i * w / (n - 1); for (const s of [-1, 1]) p.rod([x, H - 0.05 - over * 0.6, s * (d / 2 + over)], [x, top + 0.1, 0], 0.12, 'log2', W.log, { seg: 6 }); } p.log([-w / 2 - 0.5, top + 0.15, 0], [w / 2 + 0.5, top + 0.15, 0], 0.15, W.dark, { seg: 7 }); }
// st: { kind, prog, need, got, wood, footprint }
function paintRaiseSite3D(p, st) {
  const f = Math.min(1, st.prog / st.need), W = YARD_WOOD, w = st.footprint.width, d = st.footprint.depth, A = w / 2, F = d / 2, fresh = 0xc9a673, s = RAISE_SCALE[st.kind] || 1;
  // pegs with a cord round them, till the walls hide them
  if (f < 0.5) { const at = [[-A, -F], [A, -F], [A, F], [-A, F]]; at.forEach(([x, z], i) => { p.rod([x, -0.25, z], [x + 0.04, 1.05, z], 0.085, 'log1', fresh, { seg: 6 }); const [u, v] = at[(i + 1) % 4]; p.rod([x, 0.85, z], [(x + u) / 2, 0.74, (z + v) / 2], 0.024, 'withe', 0xe2d2a4, { seg: 4 }); p.rod([(x + u) / 2, 0.74, (z + v) / 2], [u, 0.85, v], 0.024, 'withe', 0xe2d2a4, { seg: 4 }); }); }
  const g = Math.min(1, f / 0.2), earth = 0x86674a;
  if (st.kind === 'well') {
    const deep = Math.min(1, f / 0.68);
    if (f > 0) { p.quad([-1.7, 0.10, -1.7], [1.7, 0.10, -1.7], [1.7, 0.10, 1.7], [-1.7, 0.10, 1.7], 'dark', deep > 0.3 ? 0x5a4a3c : 0xb09478, { n: [0, 1, 0] }); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, r = 2.1 + (i % 3) * 0.25; p.ball(Math.cos(a) * r, 0.02, Math.sin(a) * r, 0.62, 0.22 + deep * 0.3, 0.58, 'earth', p.vary(earth, 0.14), { seg: 7, ring: 4 }); } p.ball(A - 1.0, 0.1, -F + 1.2, 1.2 + deep * 0.9, 0.35 + deep * 1.35, 1.1 + deep * 0.7, 'earth', p.vary(earth, 0.08), { seg: 10, ring: 5 }); }
    if (f > 0.12 && f < 0.93) { for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; p.log([Math.cos(a) * 2.3, 0, Math.sin(a) * 2.3], [0.1, 5.2, 0], 0.13, fresh, { seg: 6 }); } p.rod([0.1, 5.0, 0], [0.1, 0.4, 0], 0.035, 'withe', 0xcab07c, { seg: 4 }); p.at(0.1, 0.9 + (st.prog * 7 % 3) * 0.5, 0, 0, () => YARD_THINGS.tub(p, 0.3)); }
    if (f > 0.68) for (let i = 0; i < Math.ceil((f - 0.68) / 0.24 * 5); i++) { const y = 0.2 + i * 0.38; for (const q of [-1, 1]) { p.log([-2.0, y, q * 1.55], [2.0, y, q * 1.55], 0.21, fresh, { seg: 7 }); p.log([q * 1.55, y + 0.19, -2.0], [q * 1.55, y + 0.19, 2.0], 0.21, fresh, { seg: 7 }); } }
  } else {
    if (f > 0 && f < 0.72) for (let i = 0; i < 12; i++) { const t = i / 12 * 6.283; p.ball(Math.cos(t) * A * 0.86, 0, Math.sin(t) * F * 0.86, 0.5, 0.10 + 0.14 * g, 0.42, 'earth', p.vary(earth, 0.14), { seg: 6, ring: 4 }); }
    if (st.kind === 'swing') { if (f >= 0.22) p.at(0, 0, 0, 0, () => RAISE_FORMS.swing(p, { frames: f > 0.5 ? 2 : 1, beam: f > 0.74, seat: false, ribbon: false }), s); }
    else if (st.kind === 'bath') p.at(0, 0, 0, 0, () => { const u = Math.max(0, (f - 0.16) / 0.52); raiseCrib3D(p, 5.0, 3.7, 2.45, 0.6, Math.min(1, u), fresh, 0.72); if (f > 0.68) raiseRafters3D(p, 5.0, 3.7, 2.45, 0.6, f > 0.8 ? 6 : 3); if (f > 0.86) for (let i = 0; i < 9; i++) p.board([-2.9 + i * 0.72, 2.2, 2.35], [-2.9 + i * 0.72, 4.3, 0.12], [1, 0, 0], 0.7, 0.1, p.vary(fresh, 0.1)); }, s);
    else if (st.kind === 'larder') p.at(0, 0, 0, 0, () => { raiseLegs3D(p, 4.7, 4.3, 1.5, f < 0.08 ? 0 : f < 0.16 ? 3 : 6); if (f > 0.24) for (const q of [-1, 0, 1]) p.log([-2.6, 1.62, q * 1.8], [2.6, 1.62, q * 1.8], 0.2, fresh, { seg: 7 }); p.at(0, 1.7, 0, 0, () => { raiseCrib3D(p, 4.7, 4.3, 2.75, 0.6, Math.min(1, Math.max(0, (f - 0.28) / 0.42)), fresh, 0.74); if (f > 0.7) raiseRafters3D(p, 4.7, 4.3, 2.75, 0.8, f > 0.82 ? 6 : 3); if (f > 0.88) for (let i = 0; i < 8; i++) p.board([-2.7 + i * 0.77, 2.4, 2.8], [-2.7 + i * 0.77, 5.0, 0.12], [1, 0, 0], 0.76, 0.1, p.vary(fresh, 0.1)); }); }, s);
  }
  // the timber that lies ready, beside the frame: brought, less what the walls have taken
  const left = Math.max(0, Math.round((st.got - st.wood * f) * 3)); let n = 0;
  for (let r = 0; r < 4 && n < left; r++) for (let i = 0; i < 5 - r && n < left; i++, n++) p.log([-A - 1.2 - (i + r * 0.5) * 0.56, 0.26 + r * 0.48, -F + 0.2], [-A - 1.2 - (i + r * 0.5) * 0.56, 0.26 + r * 0.48, F + 0.4], 0.26, p.vary(i % 2 ? 0xa88458 : 0x8d6d48, 0.1), { seg: 7, bend: 0.05 });
  if (f > 0.05) { p.at(A + 1.6, 0, F + 0.4, 0.5, () => { for (const q of [-0.8, 0.8]) for (const e of [-1, 1]) p.rod([q, 0, e * 0.55], [q, 1.35, -e * 0.28], 0.09, 'log0', W.dark, { seg: 6 }); p.log([-1.5, 1.15, 0], [1.5, 1.15, 0], 0.22, fresh, { seg: 7 }); }); p.at(A + 0.9, 0, F + 1.6, 0, () => YARD_THINGS.chips(p, 26, () => 0)); }
}
function raiseGeo3D(kind, st, look) {
  const p = yardPaint3D(THREE, formRoll3D('raise ' + kind));
  if (st) paintRaiseSite3D(p, st); else p.at(0, 0, 0, 0, () => (RAISE_FORMS[kind] || RAISE_FORMS.larder)(p, look), RAISE_SCALE[kind] || 1); // a kind added elsewhere without a form of its own is still a house, not an error
  return p.finish();
}

// what stands: from the shared pools, like every building of the village
function raiseBuild3D(B, bd, state, P) {
  if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, bd.footprint?.width || 6, bd.footprint?.depth || 5, state, P); return; }
  const s = RAISE_SCALE[bd.kind] || 1;
  putForm3D(B, 'raised ' + bd.kind, p => RAISE_FORMS[bd.kind](p, { seat: false }), { s, worn: state === 'worn' });
  if (bd.kind === 'bath') B.smoke(-1.5, 4.6, -0.8, 0.5);
}
function raiseDraw2D(c, bd, state, { px }, col) { const w = bd.footprint?.width || 6, d = bd.footprint?.depth || 5; if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; } c.fillStyle = col; c.fillRect(-w / 2, -d / 2, w, d); c.strokeStyle = C.dark ? '#4d3a24' : '#6c5232'; c.lineWidth = px(0.9); c.strokeRect(-w / 2, -d / 2, w, d); }
registerBuildingKind('swing', { label: 'качели', fp: { width: 8, depth: 4 }, minZoom2D: 1.4, build3D(B, bd, state, { P }) { raiseBuild3D(B, bd, state, P); }, draw2D(c, bd, state, o) { c.lineWidth = o.px(1.6); c.strokeStyle = C.dark ? '#c9a873' : '#7b582c'; c.beginPath(); c.moveTo(-3.6, 0); c.lineTo(3.6, 0); for (const s of [-3, 3]) { c.moveTo(s, -1.8); c.lineTo(s, 1.8); } c.stroke(); } });
registerBuildingKind('market', { label: 'торговый ряд', fp: { width: 16, depth: 10 }, minZoom2D: 1.2, build3D(B, bd, state, { P }) { if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, 14, 8, state, P); return; } putForm3D(B, 'market', p => RAISE_FORMS.market(p), { worn: state === 'worn' }); }, draw2D(c, bd, state, o) { raiseDraw2D(c, bd, state, o, C.dark ? '#a06a4a' : '#c08a62'); } });
registerBuildingKind('larder', { label: 'свой амбар', fp: { width: 6, depth: 6 }, minZoom2D: 1.4, build3D(B, bd, state, { P }) { raiseBuild3D(B, bd, state, P); }, draw2D(c, bd, state, o) { raiseDraw2D(c, bd, state, o, C.dark ? '#8e7454' : '#b2935f'); } });
