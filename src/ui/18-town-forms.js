/* ---------- «Строю сам»: what the chief raises for all (движок — 58-town-works, 58-town-spirit) ---------- */
// The same hand as 18-raise-forms. What is new: cloth. A village has a colour and a pattern of its own (57-culture), and
// they are seen here: on the loom, on the line, over the door of the long house.
const RAISE_DYE = { ochre: 0xc8913a, blue: 0x4a74ae, green: 0x5d8f52, white: 0xe8e2d2, red: 0xb1483a, black: 0x3c3836 };
const raiseMark = c => c === 'white' || c === 'ochre' ? 0x8a3f30 : c === 'black' ? 0xd8b46a : 0xefe4c8;
const RAISE_LOOK0 = { color: 'red', pattern: 'stripes' };
// what a building shows of its village: the sign it wears
function raiseLook(g) { const c = g && g.cult; return c ? { color: c.color, pattern: c.pattern, day: c.day, n: 5 } : RAISE_LOOK0; }
// a length of cloth between four corners (top left, top right, bottom right, bottom left) with the village's pattern on it
function raiseCloth3D(p, a, b, c, d, o, rows = 4) {
  const dye = RAISE_DYE[o.color] || RAISE_DYE.red, ink = raiseMark(o.color), sub = (q, r) => q.map((v, i) => v - r[i]), at = (u, v, up = 0) => { const s = a.map((x, i) => (x + (b[i] - x) * u) * (1 - v) + (d[i] + (c[i] - d[i]) * u) * v); return s.map((x, i) => x + nn[i] * up); };
  const e1 = sub(b, a), e2 = sub(d, a), n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n) || 1, nn = n.map(v => v / l);
  p.quad(a, b, c, d, 'cloth', p.vary(dye, 0.05), { both: true }); if (p.far) return;
  const spot = (u, v, w, h, turn) => { for (const s of [1, -1]) { const P = turn ? [[u, v - h], [u + w, v], [u, v + h], [u - w, v]] : [[u - w, v - h], [u + w, v - h], [u + w, v + h], [u - w, v + h]]; p.quad(...P.map(([x, y]) => at(x, y, s * 0.025)), 'cloth', ink, { both: true }); } };
  for (let i = 0; i < rows; i++) { const v = (i + 0.5) / rows, h = 0.5 / rows;
    if (o.pattern === 'stripes') spot(0.5, v, 0.5, h * 0.36);
    else if (o.pattern === 'cross') for (const u of [0.25, 0.75]) { spot(u, v, 0.03, h * 0.62); spot(u, v, 0.11, h * 0.17); }
    else if (o.pattern === 'zigzag') for (let j = 0; j < 4; j++) { const u = j / 4, y = [v - h * 0.45, v + h * 0.45], q = j % 2 ? y : [y[1], y[0]]; for (const s of [1, -1]) p.quad(at(u, q[0] - h * 0.2, s * 0.025), at(u + 0.25, q[1] - h * 0.2, s * 0.025), at(u + 0.25, q[1] + h * 0.2, s * 0.025), at(u, q[0] + h * 0.2, s * 0.025), 'cloth', ink, { both: true }); }
    else if (o.pattern === 'circles') for (const u of [0.25, 0.75]) { spot(u, v, 0.13, h * 0.66, true); p.quad(...[[u, v - h * 0.3], [u + 0.06, v], [u, v + h * 0.3], [u - 0.06, v]].map(([x, y]) => at(x, y, 0.045)), 'cloth', dye, { both: true }); }
    else for (const u of i % 2 ? [0.2, 0.5, 0.8] : [0.35, 0.65]) spot(u, v, 0.045, h * 0.3, true);
  }
}
function raiseSheaf3D(p, h, c = 0xe0bb62) { // a sheaf tied at the waist, ears up
  p.loft([[0, 0.30], [0.30, 0.20], [0.46, 0.15], [0.66, 0.24], [0.9, 0.34], [1, 0.20]].map(([t, r]) => [[0, t * h, 0], r * h * 0.62]), 'thatch', p.vary(c, 0.08), { seg: 8, turn: 0, round: true }); p.loft([[[0, h * 0.43, 0], 0.115 * h], [[0, h * 0.50, 0], 0.115 * h]], 'withe', 0x9a7a40, { seg: 7 });
  for (let i = 0; i < 12; i++) { const a = i * 2.4; p.leaf([Math.cos(a) * 0.12 * h, h * 0.86, Math.sin(a) * 0.12 * h], a, 0.32 * h, 0.045, 0.7, 0.7, 'blade', p.vary(0xe8c878, 0.12)); }
}
function raiseFish3D(p, x, y, z, s = 1) { p.loft([[[x, y, z], 0.02 * s], [[x, y - 0.12 * s, z], 0.085 * s, 0.05 * s], [[x, y - 0.3 * s, z], 0.10 * s, 0.055 * s], [[x, y - 0.52 * s, z], 0.03 * s], [[x, y - 0.62 * s, z], 0.09 * s, 0.02 * s]], 'plain', p.vary(p.pick([0xa87f4e, 0x94683c, 0xb99058]), 0.1), { seg: 6 }); }
Object.assign(RAISE_FORMS, {
  // the crib over a pit of fire: a stone mouth below, straw above, sheaves waiting; the clay floor before it is beaten hard
  drybarn(p) {
    const W = YARD_WOOD; p.at(-0.9, 0.55, -0.7, 0, () => paintCabin3D(p, { w: 5.4, d: 4.4, H: 3.7, k: 0.66, wall: new THREE.Color(0x86694a), roof: 'thatch', roofCol: new THREE.Color(0xd8b060), door: true, plainDoor: true, doorW: 0.7, doorH: 1.9, windows: false, stones: false, loft: true, over: 0.95, gable: 0.7, lite: true, pitch: 1.2 }));
    for (let i = 0; i < 34; i++) { const s = i % 4, t = ((i * 13) % 34) / 34 * 2 - 1, y = 0.12 + (i % 3) * 0.24; p.ball(-0.9 + (s < 2 ? t * 2.75 : (s - 2.5) * 2 * 2.75), y, -0.7 + (s < 2 ? (s - 0.5) * 2 * 2.25 : t * 2.25), 0.42, 0.27, 0.40, 'stone', p.vary(0x9a9184, 0.14), { seg: 7, ring: 4 }); }
    // the stoke hole on the side, black with years of smoke, embers in it
    p.at(2.35, 0, -0.7, 0, () => { for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI; p.ball(-0.1, 0.25 + Math.sin(a) * 1.05, Math.cos(a) * 0.95, 0.40, 0.30, 0.32, 'stone', p.vary(0x7d756b, 0.14), { seg: 7, ring: 4 }); } p.box(-0.22, 0.6, 0, 0.3, 1.2, 1.5, 'dark', 0x6a5a50); for (let i = 0; i < 6; i++) p.ball(0.12, 0.1, -0.45 + i * 0.18, 0.14, 0.09, 0.13, 'plain', p.pick([0xe0662a, 0xf0a040, 0x6a3a28]), { seg: 5, ring: 3 }); });
    p.at(1.3, 5.3, -0.7, 0, () => { p.box(0, 0, 0, 0.9, 0.12, 0.8, 'plank1', W.dark); });
    // the threshing floor
    p.loft([[[0.4, -0.12, 2.5], 1.35, 2.9], [[0.4, 0.07, 2.5], 1.25, 2.75]], 'earth', 0xc7a67c, { seg: 18 }); p.quad([-2.1, 0.09, 1.45], [2.9, 0.09, 1.45], [2.9, 0.09, 3.5], [-2.1, 0.09, 3.5], 'earth', 0xcdb088, { n: [0, 1, 0] });
    if (p.far) return;
    for (let i = 0; i < 5; i++) p.at(-3.9 + (i % 2) * 0.55, 0, 0.6 - i * 0.62, i * 1.3, () => raiseSheaf3D(p, 1.65)); for (let i = 0; i < 4; i++) p.at(-1.4 + i * 0.95, 0.1, 2.0 + (i % 2) * 0.5, i, () => { const t = 1.5; p.at(0, 0.28, 0, 0, () => p.loft([[[-t / 2, 0, 0], 0.30], [[-0.1, 0.02, 0], 0.16], [[t / 2, 0.02, 0], 0.32]], 'thatch', p.vary(0xe4c069, 0.08), { seg: 8, ends: 'end0', endColor: 0xd8b058 })); });
    p.rod([2.3, 0.1, 2.9], [2.7, 2.1, 1.75], 0.05, 'log0', W.board, { seg: 5 }); p.rod([2.7, 2.1, 1.75], [2.95, 1.35, 1.95], 0.065, 'log1', W.dark, { seg: 5 }); p.at(3.3, 0, 2.6, 0, () => YARD_THINGS.basket(p, 0.42)); p.at(3.6, 0, 1.6, 1, () => YARD_THINGS.sack(p, 0.44));
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4 - r; i++) p.log([2.7, 0.18 + r * 0.31, -3.2 + (i + r * 0.5) * 0.36], [4.1, 0.18 + r * 0.31, -3.2 + (i + r * 0.5) * 0.36], 0.16, i % 3 ? 0x8a6a48 : 0xe8e0d0, { seg: 6, bend: 0 });
  },
  // women's house: a bright gable, a warp-weighted loom under the eaves, new cloth in the village's colour on the line
  loom(p, o = RAISE_LOOK0) {
    const W = YARD_WOOD; p.at(-0.9, 0, -0.9, 0, () => { paintCabin3D(p, { w: 7.0, d: 4.6, H: 3.3, k: 0.7, wall: new THREE.Color(0xb0956c), roof: 'plank', roofCol: new THREE.Color(FORM_BASE.plank).multiplyScalar(1.08), door: true, doorW: 0.8, windows: true, stones: true, over: 0.8, gable: 0.7, lite: true }); paintFlue3D(p, 2.0, 4.9, -1.1, 1.9, 0.5); });
    // the lean-to along the front
    for (const x of [-4.2, -1.9, 1.0, 2.5]) p.log([x, -0.1, 3.0], [x, 2.75, 3.0], 0.13, W.dark, { seg: 7 }); p.log([-4.5, 2.8, 3.0], [2.8, 2.8, 3.0], 0.14, W.dark, { seg: 7 }); for (let i = 0; i < 11; i++) p.board([-4.35 + i * 0.68, 2.72 + (i % 2) * 0.06, 3.35], [-4.35 + i * 0.68, 3.5 + (i % 2) * 0.06, 1.55], [1, 0, 0], 0.7, 0.09, p.vary(W.grey, 0.13));
    // the loom: two posts, a beam, half a cloth woven, the warp hanging with clay weights
    p.at(-3.05, 0, 2.55, 0, () => { for (const x of [-0.95, 0.95]) p.log([x, 0, 0.3], [x, 2.35, -0.15], 0.085, W.log, { seg: 6 }); p.log([-1.2, 2.3, -0.14], [1.2, 2.3, -0.14], 0.11, W.dark, { seg: 7 }); raiseCloth3D(p, [-0.78, 2.22, -0.02], [0.78, 2.22, -0.02], [0.78, 1.25, 0.17], [-0.78, 1.25, 0.17], o, 3); p.log([-1.1, 1.15, 0.22], [1.1, 1.15, 0.22], 0.045, W.board, { seg: 5 }); for (let i = 0; i < 12; i++) { const x = -0.72 + i * 0.131; p.rod([x, 1.25, 0.18], [x, 0.38, 0.3], 0.012, 'withe', 0xeae0c8, { seg: 4 }); if (i % 2) p.ball(x, 0.3, 0.3, 0.085, 0.10, 0.06, 'plain', p.vary(0xb0744e, 0.1), { seg: 6, ring: 4 }); } });
    p.at(-1.0, 0, 2.2, 0, () => YARD_THINGS.bench(p, 1.4));
    // the line: today's work dries
    for (const x of [3.6, 4.75]) for (const z of [-2.9, 2.9]) if ((x > 4) === (z > 0)) p.log([x, -0.2, z], [x, 3.1, z], 0.1, W.dark, { seg: 6 }); const L = t => [3.6 + 1.15 * t, 2.95 - Math.sin(t * Math.PI) * 0.24, -2.9 + 5.8 * t]; for (let i = 0; i < 8; i++) p.rod(L(i / 8), L((i + 1) / 8), 0.022, 'withe', 0xcab07c, { seg: 4 });
    for (let i = 0; i < 3; i++) { const t0 = 0.08 + i * 0.31, t1 = t0 + 0.24, a = L(t0), b = L(t1), low = 1.75 + (i % 2) * 0.35, sway = 0.18 * (i % 2 ? 1 : -1); const q = i === 1 ? { ...o, color: 'white', pattern: o.pattern } : o; raiseCloth3D(p, a, b, [b[0] + sway, b[1] - low, b[2]], [a[0] + sway, a[1] - low, a[2]], q, 5); }
    if (p.far) return;
    p.at(1.75, 0, 3.1, 0, () => { YARD_THINGS.tub(p, 0.5, false); p.ball(0, 1.12, 0, 0.44, 0.06, 0.44, 'water', RAISE_DYE[o.color], { seg: 9, ring: 3, lump: 0 }); }); p.at(3.1, 0, 3.0, 0, () => { YARD_THINGS.basket(p, 0.42); for (let i = 0; i < 7; i++) p.ball(Math.cos(i * 2.4) * 0.22, 0.55 + (i % 3) * 0.12, Math.sin(i * 2.4) * 0.22, 0.2, 0.17, 0.2, 'fur', p.vary(0xf0e8d8, 0.06), { seg: 6, ring: 4 }); }); p.at(-4.6, 0, -2.2, 0, () => YARD_THINGS.sack(p, 0.5)); p.at(-4.9, 0, -1.3, 2, () => YARD_THINGS.sack(p, 0.44));
  },
  // a tall narrow crib black with smoke, a rack of fish before the door
  smokehouse(p) {
    const W = YARD_WOOD; p.at(-0.5, 0, -0.9, 0, () => paintCabin3D(p, { w: 3.5, d: 3.2, H: 3.6, k: 0.58, wall: new THREE.Color(0x6f5941), roof: 'shingle', roofCol: new THREE.Color(FORM_BASE.shingle).multiplyScalar(0.72), door: true, plainDoor: true, doorW: 0.6, doorH: 1.95, windows: false, stones: true, loft: true, over: 0.6, gable: 0.55, lite: true, pitch: 1.5 }));
    p.at(-0.5, 6.0, -0.9, 0, () => { for (const x of [-0.42, 0.42]) p.board([x, -0.35, 0], [x, 0.35, 0], [0, 0, 1], 0.7, 0.09, W.dark); for (const s of [-1, 1]) p.board([-0.62, 0.32, s * 0.36], [0.62, 0.32, s * 0.36], [0, 0.6, -s], 0.62, 0.08, p.vary(W.dark)); });
    for (const x of [-2.3, 2.3]) { for (const q of [-1, 1]) p.log([x, -0.1, 2.1 + q * 0.5], [x, 2.45, 2.1 - q * 0.06], 0.085, W.log, { seg: 6 }); } for (const [y, z] of [[2.35, 2.1], [1.55, 2.38]]) p.log([-2.55, y, z], [2.55, y, z], 0.06, W.dark, { seg: 6 });
    if (p.far) return; for (let i = 0; i < 15; i++) { raiseFish3D(p, -2.0 + i * 0.285, 2.29, 2.1, 1.05); if (i % 2) raiseFish3D(p, -2.0 + i * 0.285, 1.49, 2.38, 0.95); }
    p.at(1.9, 0, -0.4, 0.3, () => { YARD_THINGS.block(p, true); YARD_THINGS.chips(p, 14, () => 0); }); for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) p.log([-2.95, 0.16 + r * 0.28, -2.2 + (i + r * 0.5) * 0.33], [-2.35, 0.16 + r * 0.28, -2.2 + (i + r * 0.5) * 0.33], 0.15, i % 3 ? 0x8a6a48 : 0x6f5842, { seg: 6, bend: 0 }); p.at(1.55, 0, 0.75, 0, () => YARD_THINGS.tub(p, 0.42)); p.at(-2.4, 0, 1.0, 1, () => YARD_THINGS.basket(p, 0.36));
  },
  // twenty steps of one roof, sagging a little in the middle like an old horse; carved posts, the village's cloth by the door
  longhall(p, o = RAISE_LOOK0) {
    const W = YARD_WOOD, A = 9.6, F = 3.4; const r = paintCabin3D(p, { w: A * 2, d: F * 2, H: 4.3, k: 0.86, wall: new THREE.Color(0x9a7c56), roof: 'thatch', roofCol: new THREE.Color(0xe0b765), door: true, doorW: 1.3, doorH: 2.9, windows: false, stones: true, loft: true, over: 0.95, gable: 1.3, lite: true, pitch: 1.0, sag: 0.2 });
    // buttress posts along the walls, as long houses have them
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const x = -A + 0.9 + i * (2 * A - 1.8) / 6; if (s > 0 && Math.abs(x) < 2.2) continue; p.log([x, -0.2, s * (F + 1.35)], [x, 3.3, s * (F + 0.35)], 0.17, W.dark, { seg: 7 }); }
    // beasts' heads on the gables
    for (const x of [-1, 1]) for (const s of [-1, 1]) { const X = x * (A + 1.4), y = r.top + 0.95, z = s * 0.95; p.loft([[[X, y - 0.5, z * 0.5], 0.20, 0.13], [[X, y + 0.25, z], 0.24, 0.14], [[X, y + 0.75, z * 1.5], 0.26, 0.15], [[X, y + 0.72, z * 2.25], 0.10, 0.09]], 'log1', W.dark, { seg: 7 }); p.rod([X, y + 0.85, z * 1.35], [X, y + 1.25, z * 1.1], 0.05, 'log0', W.dark, { seg: 5, r2: 0.02 }); }
    // the porch: two carved posts with bands of the village's colour, cloths on both sides
    const Z = F + 2.0; for (const x of [-1.75, 1.75]) { p.log([x, -0.2, Z], [x, 4.0, Z], 0.26, W.log, { seg: 9 }); for (const y of [0.9, 1.9, 2.9]) p.loft([[[x, y, Z], 0.275], [[x, y + 0.26, Z], 0.275]], 'cloth', RAISE_DYE[o.color], { seg: 9 }); p.loft([[[x, 3.95, Z], 0.26], [[x, 4.2, Z], 0.38], [[x, 4.45, Z], 0.12]], 'log1', W.dark, { seg: 9 }); }
    p.log([-2.3, 3.75, Z], [2.3, 3.75, Z], 0.18, W.dark, { seg: 7 }); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) p.board([s * 2.45, 3.7, Z + 0.35 - i * 0.5], [s * 0.02, 5.1, Z + 0.35 - i * 0.5], [0, 0, 1], 0.52, 0.1, p.vary(W.grey, 0.13));
    for (const s of [-1, 1]) for (const X of [3.9, 7.2]) { const x = s * X, z = F + 1.25; p.log([x - 0.95, 3.35, z - 0.05], [x + 0.95, 3.35, z - 0.05], 0.07, W.dark, { seg: 5 }); raiseCloth3D(p, [x - 0.7, 3.3, z], [x + 0.7, 3.3, z], [x + 0.7, 0.95, z + 0.12], [x - 0.7, 0.95, z + 0.12], X > 5 ? { ...o, color: 'white' } : o, 5); }
    if (p.far) return;
    p.at(-6.8, 0, F + 1.9, 0, () => YARD_THINGS.bench(p, 2.8)); p.at(6.8, 0, F + 1.9, 0, () => YARD_THINGS.bench(p, 2.8)); p.at(8.7, 0, F + 1.7, 0, () => YARD_THINGS.tub(p, 0.6)); p.at(-8.9, 0, F + 1.6, 0, () => YARD_THINGS.tub(p, 0.5, false)); for (let q = 0; q < 3; q++) for (let i = 0; i < 6 - q; i++) p.log([-A - 1.9, 0.18 + q * 0.31, -2.4 + (i + q * 0.5) * 0.38], [-A - 0.9, 0.18 + q * 0.31, -2.4 + (i + q * 0.5) * 0.38], 0.17, i % 3 ? 0x8a6a48 : 0xe8e0d0, { seg: 6, bend: 0 });
  }
});
// where many feet have been: [x, z, radius] from the middle of the building, before its door
const RAISE_TROD = { drybarn: [[0.4, 2.7, 4.6], [-2.2, 0, 4]], loom: [[-0.6, 3.4, 4.6]], smokehouse: [[0, 2.4, 4]], longhall: [[0, 6, 6], [-6, 5.4, 4.6], [6, 5.4, 4.6]], market: [[-3.6, 0, 6.5], [3.6, 0, 6.5]] };
function raiseTrod2D(t, b, winter) {
  const c = Math.cos(b.angle || 0), s = Math.sin(b.angle || 0);
  for (const [u, v, r] of RAISE_TROD[b.kind] || []) { const x = b.x + u * c - v * s, y = b.y + u * s + v * c, g = t.createRadialGradient(x, y, r * 0.3, x, y, r), a = winter ? '126,118,106' : '166,136,92'; g.addColorStop(0, `rgba(${a},0.72)`); g.addColorStop(0.7, `rgba(${a},0.5)`); g.addColorStop(1, `rgba(${a},0)`); t.fillStyle = g; t.beginPath(); t.arc(x, y, r, 0, 6.2832); t.fill(); }
}
const RAISE_WEARS = new Set(['loom', 'longhall']); // these show the village's colour
function raiseTownBuild3D(kind, smoke) {
  return (B, bd, state, { P }) => {
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, (bd.footprint?.width || 8) * 0.85, (bd.footprint?.depth || 6) * 0.85, state, P); return; }
    const o = RAISE_WEARS.has(kind) ? raiseLook(S && S._g && bd.owner && S._g.get(bd.owner.id)) : {};
    putForm3D(B, `town ${kind}${o.color ? ` ${o.color} ${o.pattern}` : ''}`, p => RAISE_FORMS[kind](p, o), { worn: state === 'worn' }); for (const s of smoke || []) B.smoke(...s);
  };
}
for (const [k, label, w, d, day, night, smoke] of [
  ['drybarn', 'овин', 9, 7, '#c7a35c', '#97793f', [[1.3, 5.6, -0.7, 0.5]]], ['loom', 'ткацкая изба', 10, 7, '#b9a077', '#8c7552', [[1.1, 6.1, -2.0, 0.35]]],
  ['smokehouse', 'коптильня', 6, 6, '#7d6850', '#5d4c3a', [[-0.5, 6.6, -0.9, 0.95]]], ['longhall', 'длинный дом', 22, 9, '#d0a858', '#96763c', [[-4.6, 7.6, 0, 0.6], [4.6, 7.6, 0, 0.6]]]
]) registerBuildingKind(k, { label, fp: { width: w, depth: d }, minZoom2D: 1.1, build3D: raiseTownBuild3D(k, smoke), draw2D(c, bd, state, o) { raiseDraw2D(c, bd, state, o, C.dark ? night : day); } });
