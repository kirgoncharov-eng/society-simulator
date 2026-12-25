/* ---------- People near the camera: joints, poses, clothes ---------- */
// 18-people-forms sews the shapes; here every person gets a pose (where the hands and feet are, how the back leans), the
// arms and legs reach there by themselves, and the joints go to the shader through one small texture: a row a person.
// The look is the look of his portrait on the card (portraitLook): the same beard, scarf, hair and cloak.

const PEOPLE3 = { rows: 384, width: PEOPLE_BONES * 3 + PEOPLE_SLOTS + 1, n: 0, parts: new Map(), data: null, tex: null };

/* --- small arithmetic: a rotation is nine numbers, a joint is a rotation and a place --- */
const rotYXZ = (y, x, z) => { const cy = Math.cos(y), sy = Math.sin(y), cx = Math.cos(x), sx = Math.sin(x), cz = Math.cos(z), sz = Math.sin(z); return [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx, cx * sz, cx * cz, -sx, -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx]; };
const mul3 = (a, b) => [a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8], a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8], a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8]];
const rot3 = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const v3 = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], k: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]), x: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] };
// a frame out of a direction along the bone and the axis of its hinge
const boneFrame = (p, h) => { const c = v3.x(h, p); return [h[0], p[0], c[0], h[1], p[1], c[1], h[2], p[2], c[2]]; };
const turned = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const PEOPLE_BIND = new Map();
function limbBind(rig, a, b, c, back) { // how a straight arm or leg lies in the sewn figure
  const out = back => (A, B) => { const p = v3.n(v3.sub(B, A)), o = v3.n(v3.sub(back, v3.k(p, v3.dot(back, p)))); return turned(boneFrame(p, v3.x(p, o))); };
  const f = out(back); return { l1: v3.len(v3.sub(b, a)), l2: v3.len(v3.sub(c, b)), f1: f(a, b), f2: f(b, c), a, b, c };
}
function peopleBind(sex) {
  let B = PEOPLE_BIND.get(sex); if (B) return B; const r = PEOPLE_RIG[sex], R = v => [-v[0], v[1], v[2]];
  B = { rig: r, arms: [limbBind(r, R(r.shoulder), R(r.elbow), R(r.wrist), [0, 0, -1]), limbBind(r, r.shoulder, r.elbow, r.wrist, [0, 0, -1])], legs: [limbBind(r, R(r.hip), R(r.knee), R(r.ankle), [0, 0, 1]), limbBind(r, r.hip, r.knee, r.ankle, [0, 0, 1])] };
  PEOPLE_BIND.set(sex, B); return B;
}
// two bones from J to the target, the middle joint towards the pole
function reach3(L, J, T, pole) {
  let d = v3.sub(T, J), D = v3.len(d); const most = (L.l1 + L.l2) * 0.998, least = Math.abs(L.l1 - L.l2) + 0.05, n = v3.k(d, 1 / (D || 1)); D = Math.max(least, Math.min(most, D));
  const o = v3.n(v3.sub(pole, v3.k(n, v3.dot(pole, n)))), a = (L.l1 * L.l1 - L.l2 * L.l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, L.l1 * L.l1 - a * a)), E = v3.add(J, v3.add(v3.k(n, a), v3.k(o, h))), W = v3.add(J, v3.k(n, D)), hinge = v3.n(v3.x(n, o));
  return { E, W, R1: mul3(boneFrame(v3.n(v3.sub(E, J)), hinge), L.f1), R2: mul3(boneFrame(v3.n(v3.sub(W, E)), hinge), L.f2) };
}

/* --- the pose becomes joints --- */
// P: hips {y, z, yaw, pitch, roll}, back {yaw, pitch, roll}, head {yaw, pitch, roll}, hands [right, left], feet [right, left],
// poles for the elbows, heel (how far each foot is tipped), cloak (how far it trails), toolA/toolB {p, r}; all in the figure's own units
function peopleJoints(sex, P, out, at) {
  const B = peopleBind(sex), r = B.rig, put = (b, R, bind, J) => { const t = v3.sub(J, rot3(R, bind)), i = at + b * 12; out[i] = R[0]; out[i + 1] = R[1]; out[i + 2] = R[2]; out[i + 3] = t[0]; out[i + 4] = R[3]; out[i + 5] = R[4]; out[i + 6] = R[5]; out[i + 7] = t[1]; out[i + 8] = R[6]; out[i + 9] = R[7]; out[i + 10] = R[8]; out[i + 11] = t[2]; };
  const H = P.hips || {}, hb = [0, r.hip[1], 0], hj = [H.x || 0, r.hip[1] + (H.y || 0), H.z || 0], RH = rotYXZ(H.yaw || 0, H.pitch || 0, H.roll || 0); put(PB.pelvis, RH, hb, hj);
  const C = P.back || {}, wj = v3.add(hj, rot3(RH, v3.sub(r.waist, hb))), RC = mul3(RH, rotYXZ(C.yaw || 0, C.pitch || 0, C.roll || 0)), chest = v => v3.add(wj, rot3(RC, v3.sub(v, r.waist))); put(PB.chest, RC, r.waist, wj);
  const Q = P.head || {}, RQ = mul3(RC, rotYXZ(Q.yaw || 0, Q.pitch || 0, Q.roll || 0)), k = P.headK || 1; put(PB.head, k === 1 ? RQ : RQ.map(v => v * k), r.neck, chest(r.neck));
  const S = [], hands = P.hands;
  for (const i of [0, 1]) { const L = B.arms[i], J = chest(L.a), s = i ? 1 : -1, T = P.free ? hands[i] : hands[i], q = reach3(L, J, T, (P.poles && P.poles[i]) || [s * 0.55, -0.35, -1]); put(i ? PB.armL : PB.armR, q.R1, L.a, J); put(i ? PB.foreL : PB.foreR, q.R2, L.b, q.E); S.push(q); }
  for (const i of [0, 1]) { const L = B.legs[i], J = v3.add(hj, rot3(RH, v3.sub(L.a, hb))), s = i ? 1 : -1, q = reach3(L, J, P.feet[i], (P.knees && P.knees[i]) || [s * 0.22, 0, 1]); put(i ? PB.thighL : PB.thighR, q.R1, L.a, J); put(i ? PB.shinL : PB.shinR, q.R2, L.b, q.E); put(i ? PB.footL : PB.footR, rotYXZ(((P.toe && P.toe[i]) ?? s * 0.20) + (H.yaw || 0) * 0.6, (P.heel && P.heel[i]) || 0, 0), L.c, q.W); }
  put(PB.cloak, mul3(RC, rotYXZ(0, (P.cloak || 0) - (C.pitch || 0) * 0.7, P.cloakRoll || 0)), r.cloak, chest(r.cloak));
  const O = [0, 0, 0], ID = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  put(PB.toolA, P.toolA?.r || ID, O, P.toolA?.p || S[0].W); put(PB.toolB, P.toolB?.r || ID, O, P.toolB?.p || S[1].W); return S;
}

/* --- poses --- */
const standFeet = (w = 0.5, z = 0) => [[-w, 0.36, z - 0.02], [w, 0.36, z + 0.06]];
// a handle from the grip along a direction, the blade towards `face`
function toolAlong(p, dir, face) { const y = v3.n(dir), x = v3.n(v3.x(y, face)), z = v3.x(x, y); return { p, r: [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]] }; }
function peoplePose(o) {
  // o: sex, kind, id, t (seconds), walk 0…1, phase, stride, look {yaw, nod}, left/right (gesture 0…1), u (phase of the stroke), hit, still
  const f = o.sex === 'f', q = f ? 0.92 : 1, t = o.still ? 0 : o.t, id = o.id || 0, breath = Math.sin(t * 1.5 + id) * 0.012, sit = o.kind === 'sit', P = { hips: { y: -0.05 }, back: { pitch: 0.03 + breath }, head: { yaw: (o.look?.yaw || 0) * 0.8, pitch: 0.02 + (o.look?.nod || 0) }, feet: standFeet(f ? 0.36 : 0.52), headK: o.headK || 1, cloak: 0.03 };
  if (o.old) { P.back.pitch += 0.13; P.head.pitch -= 0.08; } P.back.yaw = (o.look?.yaw || 0) * 0.2; const hang = [[-1.22 * q, 3.42, 0.24], [1.22 * q, 3.42, 0.24]]; P.hands = hang;
  const w = o.walk || 0;
  if (w > 0.02 && !sit) {
    const A = Math.min(f ? 0.92 : 1.12, o.stride || 0.9) * w, s = Math.sin(o.phase), c = Math.cos(o.phase), foot = (s, c, x) => [x, 0.36 + 0.46 * Math.max(0, c) * w, A * s];
    P.feet = [foot(-s, -c, f ? -0.27 : -0.36), foot(s, c, f ? 0.27 : 0.36)]; P.heel = [0.75 * Math.max(0, s) * w - 0.28 * Math.max(0, -s) * w, 0.75 * Math.max(0, -s) * w - 0.28 * Math.max(0, s) * w]; P.toe = [-0.08, 0.08];
    P.hips = { y: -0.10 * w - 0.07 * w * Math.abs(s), yaw: 0.13 * s * w, roll: 0.035 * c * w }; P.back = { pitch: 0.07 * w, yaw: -0.24 * s * w + (o.look?.yaw || 0) * 0.2, roll: -0.03 * c * w }; P.head.yaw += 0.10 * s * w;
    P.hands = [[-1.20 * q, 3.50 + 0.30 * Math.max(0, s) * w, 0.20 + 1.05 * s * w], [1.20 * q, 3.50 + 0.30 * Math.max(0, -s) * w, 0.20 - 1.05 * s * w]]; P.cloak = 0.10 * w + 0.03 * Math.abs(c) * w; P.cloakRoll = 0.03 * s * w;
  } else if (!sit) { // the weight on one leg, and a habit of the hands of his own
    const side = id % 2 ? 1 : -1, sway = Math.sin(t * 0.5 + id * 1.7) * 0.02; P.hips = { y: -0.07, x: 0.09 * side + sway, roll: -0.045 * side, yaw: 0.10 * side }; P.back.roll = 0.055 * side; P.back.yaw -= 0.07 * side; P.feet = side > 0 ? [[-0.60 * q, 0.36, 0.22], [0.46 * q, 0.36, -0.04]] : [[-0.46 * q, 0.36, -0.04], [0.60 * q, 0.36, 0.22]];
    const habit = (id * 7 + 3) % 5;
    if (habit === 1) P.hands = side > 0 ? [[-0.72 * q, f ? 4.30 : 4.16, 0.50], hang[1]] : [hang[0], [0.72 * q, f ? 4.30 : 4.16, 0.50]]; // a thumb in the belt
    else if (habit === 2 || f && habit === 4) P.hands = [[-0.14, f ? 4.05 : 3.86, 0.86], [0.18, f ? 4.12 : 3.94, 0.92]]; // hands folded in front
    else if (habit === 3 && !f) { P.hands = [[0.42, 4.82, 0.80], [-0.42, 4.95, 0.88]]; P.poles = [[-1, -0.7, 0.2], [1, -0.7, 0.2]]; } // arms crossed
  }
  const mixHand = (i, to, k) => { P.hands = P.hands.slice(); P.hands[i] = v3.mix(P.hands[i], to, Math.max(0, Math.min(1, k))); };
  if (o.right) mixHand(0, [-1.05, 4.75 + 0.12 * Math.sin(t * 5), 1.25], o.right * 1.6); if (o.left) mixHand(1, [1.05, 4.75 + 0.12 * Math.sin(t * 5 + 1), 1.25], o.left * 1.6);
  switch (o.kind) {
    case 'sit': { const y = o.seat ?? 1.55; P.hips = { y: y - PEOPLE_RIG[f ? 'f' : 'm'].hip[1] + 0.38, z: -0.55 }; P.back.pitch = 0.10 + breath; P.feet = [[-0.42, 0.36, 0.95], [0.46, 0.36, 0.82]]; P.hands = [[-0.52, y + 0.95, 0.42], [0.52, y + 0.95, 0.46]]; if (o.right) mixHand(0, [-0.75, y + 2.3, 0.95], o.right * 1.6); if (o.left) mixHand(1, [0.75, y + 2.3, 0.95], o.left * 1.6); P.cloak = 0.12; break; }
    case 'logs': { P.back.pitch -= 0.10; const y = 4.02, z = 0.98; P.hands = [[-0.62, y - 0.02, z + 0.02], [0.62, y - 0.02, z + 0.02]]; P.poles = [[-0.9, -0.6, -0.8], [0.9, -0.6, -0.8]]; P.toolA = { p: [0, y + 0.14, z - 0.06], r: rotYXZ(0.10, 0, 0.14) }; break; }
    case 'sack': { P.back.pitch += 0.20; P.back.roll = 0.06; P.head.pitch -= 0.06; P.hands = [[-0.86, 6.05, 0.10], w > 0.05 ? P.hands[1] : [0.95, 3.7, 0.5]]; P.poles = [[-0.8, 0.1, 0.9], [0.5, -0.3, -1]]; P.toolA = { p: [-0.62, 6.36, -0.42], r: rotYXZ(0.15, -0.25, 1.32) }; break; }
    case 'stone': { P.back.pitch -= 0.08; P.hands = [[-0.60, 3.72, 0.86], [0.60, 3.72, 0.86]]; P.poles = [[-0.9, -0.4, -0.9], [0.9, -0.4, -0.9]]; P.toolA = { p: [0, 3.86, 1.0], r: rotYXZ(0.2, 0, 0) }; break; }
    case 'bucket': { P.hands = P.hands.slice(); P.hands[0] = [-1.30, 3.36, 0.10]; P.back.roll = (P.back.roll || 0) - 0.07; P.toolA = { p: [-1.32, 2.10, 0.12], r: rotYXZ(1.3, 0.05 * Math.sin(o.phase || 0) * w, 0) }; break; }
    case 'yoke': { P.back.pitch += 0.05; const y = f ? 5.92 : 6.08; P.hands = [[-1.42, y - 0.30, 0.44], [1.42, y - 0.30, 0.44]]; P.poles = [[-0.7, -1, 0.1], [0.7, -1, 0.1]]; const l = 0.04 * Math.sin((o.phase || t) * 2) * w; P.toolA = { p: [0, y, -0.06], r: rotYXZ(0, 0, l) }; P.toolB = { p: [0, y - 0.05, -0.06], r: rotYXZ(0, 0.10 * Math.sin(o.phase || 0) * w, 0) }; break; }
    case 'basket': { P.hands = P.hands.slice(); P.hands[1] = [0.98, 4.06, 0.52]; P.toolA = { p: [1.02, 3.86, 0.34], r: rotYXZ(0.5, 0, 0) }; break; }
    case 'feed': { // grain out of the apron: the hand goes out over the hens
      const u = (t * 0.42 + id * 0.37) % 1, k = u < 0.35 ? psmooth(0, 0.35, u) : 1 - psmooth(0.55, 1, u); P.back.pitch = 0.12 + 0.10 * k; P.head.pitch = 0.26; P.hands = [v3.mix([-0.28, 4.05, 0.72], [-1.15, 3.95, 1.55], k), [0.24, 3.96, 0.74]]; break; }
    case 'chop': { // the axe goes up behind the shoulder and comes down in front
      const u = o.u, up = u < 0.54 ? psmooth(0, 0.54, u) : u < 0.72 ? 1 - ((u - 0.54) / 0.18) ** 2 : 0, rest = u >= 0.72 ? psmooth(0.72, 1, u) : u < 0.1 ? 1 - u * 4 : 0, a = o.aim || 0; // aim 0: a trunk before him; 1: a log on the block
      P.feet = [[-0.74, 0.36, -0.42], [0.62, 0.36, 0.58]]; P.toe = [-0.5, 0.05]; P.hips = { y: -0.24 - 0.18 * (1 - up), yaw: -0.34 * up, pitch: 0.12 * (1 - up) }; P.back = { pitch: 0.46 - 0.62 * up - 0.14 * rest, yaw: -0.38 * up + 0.12 * (1 - up), roll: 0.04 }; P.head.pitch = 0.12 + 0.18 * up; P.head.yaw = 0.4 * up;
      const g = v3.mix([-0.05, 3.72, 1.42], [-0.62, 6.55, 0.34], up), d = v3.n(v3.mix([0.10, a ? -0.42 : 0.12, 1], [-0.45, 0.62, -0.85], up)); P.toolA = toolAlong(g, d, v3.n([0, -1, up > 0.5 ? 0.6 : 0.2])); P.hands = [v3.add(g, v3.k(d, 0.34 + 0.4 * up)), v3.add(g, v3.k(d, -0.30))]; P.poles = [[-1, -0.5, -0.3], [1, -0.6, 0.1]]; P.cloak = 0.1; break; }
    case 'dig': { const u = o.u, up = u < 0.5 ? psmooth(0, 0.5, u) : 1 - psmooth(0.5, 0.75, u); // the hoe is lifted and drawn back through the earth
      P.feet = [[-0.62, 0.36, -0.50], [0.56, 0.36, 0.66]]; P.hips = { y: -0.30, z: -0.10, pitch: 0.16, yaw: -0.12 }; P.back = { pitch: 0.46 - 0.24 * up, yaw: -0.10 }; P.head.pitch = 0.05; const g = v3.mix([-0.20, 3.55, 0.92], [-0.34, 4.35, 0.62], up), d = v3.n(v3.mix([0.10, -0.80, 1], [0.05, 0.05, 1], up)); P.toolA = toolAlong(g, d, [0, -1, -0.25]); P.hands = [g, v3.add(g, v3.k(d, 1.05))]; P.poles = [[-1, -0.3, -0.7], [1, -0.4, -0.3]]; break; }
    case 'fish': { const b = Math.sin(t * 2.4 + id * 1.3) * 0.05, g = [-0.30, 4.30, 1.05], d = [0.02, 0.50 + b, 1]; P.toolA = toolAlong(g, d, [0, 1, -1]); P.hands = [g, v3.add(g, v3.k(v3.n(d), 0.62))]; P.poles = [[-1, -0.7, -0.4], [1, -0.7, -0.4]]; break; }
    case 'craft': { const k = Math.sin(t * 9 + id) * 0.10; P.head.pitch = 0.32; P.back.pitch = 0.14; P.hands = [[-0.18 + k, 4.32, 0.92], [0.34, 4.18, 0.86]]; P.toolA = toolAlong([-0.12 + k, 4.32, 1.0], [0.9, 0.15, 0.3], [0, -1, 0]); break; }
    case 'cart': { P.back.pitch = 0.24; P.hands = [[-0.98, 3.52, -0.10], [0.98, 3.52, -0.10]]; break; }
    case 'cheer': { const b = Math.sin(t * 8 + id) * 0.22; P.hands = [[-1.35, 7.35 + b, 0.35], [1.30, 7.10 - b, 0.35]]; P.poles = [[-1, 0.1, 0.4], [1, 0.1, 0.4]]; P.head.pitch = -0.16; break; }
    case 'guard': { P.hands = [[-1.30, 4.55, 0.62], [0.80, 4.60, 0.78]]; P.poles = [[-0.8, -0.8, -0.6], [0.9, -0.8, -0.2]]; P.toolA = toolAlong([-1.32, 3.35, 0.66], [-0.03, 1, 0.02], [0, 0, 1]); P.toolB = { p: [0.86, 4.62, 0.96], r: rotYXZ(0.30, 0, 0) }; break; }
    case 'fight': { const h = o.hit || 0; P.feet = [[-0.66, 0.36, -0.70], [0.56, 0.36, 0.76 + 0.3 * h]]; P.hips = { y: -0.38, z: 0.25 * h, yaw: -0.42 }; P.back = { pitch: 0.16 + 0.14 * h, yaw: -0.10 + 0.52 * h }; P.head.yaw = 0.42 - 0.3 * h; const g = [-0.98 + 0.4 * h, 4.75, 0.16 + 1.5 * h]; P.toolA = toolAlong(g, [0.10, -0.05, 1], [0, 1, 0]); P.hands = [g, [0.86, 4.75, 1.10]]; P.poles = [[-0.8, 0.1, -1], [0.9, -0.8, -0.1]]; P.toolB = { p: [0.82, 4.72, 1.32], r: rotYXZ(0.12, 0, 0) }; break; }
    case 'staff': { P.back.pitch += 0.10; P.hands = P.hands.slice(); const z = 0.72 + (w > 0.02 ? 0.5 * Math.sin(o.phase || 0) * w : 0); P.hands[0] = [-1.02, 4.30, z]; P.toolA = toolAlong([-1.04, 3.42, z + 0.06], [0.02, 1, 0.05], [0, 0, 1]); break; }
    case 'play': { const b = Math.sin(t * 7 + id); P.hands = [[-1.3, 5.4 + 0.5 * b, 0.5], [1.3, 5.4 - 0.5 * b, 0.5]]; P.head.pitch = -0.1; break; }
    case 'fallen': { P.hips = { y: 0 }; P.back = { pitch: 0.05, roll: 0.12 }; P.head = { yaw: 0.9, pitch: 0.1 }; P.feet = [[-0.75, 0.36, 0], [0.55, 0.5, 0.4]]; P.hands = [[-1.7, 6.6, 0.3], [1.3, 3.6, 0.5]]; P.poles = [[-1, 0, 0.3], [1, 0, 0.3]]; break; }
  }
  return P;
}

/* --- the sheet, the joints and the meshes --- */
function peopleShader3D(shader, deep) { // deep: the pass that only casts the shadow
  shader.uniforms.uJoints = { value: PEOPLE3.tex };
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
attribute float aRow; attribute vec4 aSkin; uniform highp sampler2D uJoints; varying vec4 vDye;
mat4 jointOf(float b) { int x = int(b + 0.5) * 3, y = int(aRow + 0.5); vec4 a = texelFetch(uJoints, ivec2(x, y), 0), c = texelFetch(uJoints, ivec2(x + 1, y), 0), d = texelFetch(uJoints, ivec2(x + 2, y), 0); return mat4(a.x, c.x, d.x, 0.0, a.y, c.y, d.y, 0.0, a.z, c.z, d.z, 0.0, a.w, c.w, d.w, 1.0); }`)
    .replace(deep ? '#none' : '#include <beginnormal_vertex>', `mat4 jointM = jointOf(aSkin.x); if (aSkin.z > 0.001) jointM = jointM * (1.0 - aSkin.z) + jointOf(aSkin.y) * aSkin.z;
vDye = texelFetch(uJoints, ivec2(${PEOPLE_BONES * 3} + int(aSkin.w + 0.5), int(aRow + 0.5)), 0);
vec3 objectNormal = normalize(mat3(jointM) * normal);`)
    .replace('#include <uv_vertex>', deep ? '#include <uv_vertex>' : `#include <uv_vertex>
if (aSkin.w > ${PS.face}.0 - 0.5) vMapUv.x += texelFetch(uJoints, ivec2(${PEOPLE_BONES * 3 + PEOPLE_SLOTS}, int(aRow + 0.5)), 0).x;`)
    .replace('#include <begin_vertex>', `${!deep ? '' : 'mat4 jointM = jointOf(aSkin.x); if (aSkin.z > 0.001) jointM = jointM * (1.0 - aSkin.z) + jointOf(aSkin.y) * aSkin.z; vDye = vec4(1.0);'}
vec3 transformed = (jointM * vec4(position, 1.0)).xyz;`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vDye;')
    .replace('#include <map_fragment>', '#include <map_fragment>\nif (vDye.a < 0.04) discard; diffuseColor.rgb *= vDye.rgb; diffuseColor.a *= smoothstep(0.04, 1.0, vDye.a);');
}
function initPeople3D(T, scene, mobile = false) {
  if (!V3.ren.capabilities.isWebGL2) return false; const Q = PEOPLE3;
  Q.data = new Float32Array(Q.width * Q.rows * 4); Q.tex = new T.DataTexture(Q.data, Q.width, Q.rows, T.RGBAFormat, T.FloatType); Q.tex.needsUpdate = true;
  const map = peopleSheet3D(T), opt = { map, side: T.DoubleSide, transparent: true }, mat = mobile ? new T.MeshLambertMaterial(opt) : new T.MeshStandardMaterial({ ...opt, roughness: 0.92, metalness: 0, envMapIntensity: 0.32 }); mat.onBeforeCompile = s => peopleShader3D(s, false); mat.customProgramCacheKey = () => 'people3d';
  const deep = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); deep.onBeforeCompile = s => peopleShader3D(s, true); deep.customProgramCacheKey = () => 'people3dDeep';
  const small = new Set(['beard', 'beardLong', 'bag', 'knife', 'apron', 'rod']);
  for (const [name, sew] of Object.entries(PEOPLE_PARTS)) {
    const make = k => { const m = new T.InstancedMesh(sew(k).done(T), mat, Q.rows); m.geometry.setAttribute('aRow', new T.InstancedBufferAttribute(new Float32Array(Q.rows), 1)); m.count = 0; m.frustumCulled = false; m.castShadow = !small.has(name); m.receiveShadow = !mobile; m.customDepthMaterial = deep; m.name = 'people-' + name; m.renderOrder = -1; scene.add(m); return m; };
    Q.parts.set(name, { near: mobile ? null : make(1), far: make(0.5) });
  }
  return true;
}
function peopleBegin3D() { PEOPLE3.n = 0; for (const p of PEOPLE3.parts.values()) { if (p.near) p.near.count = 0; p.far.count = 0; } }
// one person: where he stands, his pose, his colours and what he wears; false when there is no room left
function putPerson3D(x, y, z, yaw, s, sex, P, look, parts, near, fade = 1, tip = 0, face = sex === 'f' ? 1 : 0, girth = 1) {
  const Q = PEOPLE3; if (!Q.data || Q.n >= Q.rows) return false; const row = Q.n++, at = row * Q.width * 4; peopleJoints(sex, P, Q.data, at);
  for (let i = 0; i < PEOPLE_SLOTS; i++) { const c = look[i], j = at + (PEOPLE_BONES * 3 + i) * 4; Q.data[j] = c[0]; Q.data[j + 1] = c[1]; Q.data[j + 2] = c[2]; Q.data[j + 3] = fade; }
  Q.data[at + (PEOPLE_BONES * 3 + PEOPLE_SLOTS) * 4] = face * PEOPLE_SHEET.face;
  const d = V3.dummy; d.position.set(x, y, z); d.rotation.set(tip, yaw, 0, 'YXZ'); d.scale.set(s * girth, s, s * girth); d.updateMatrix();
  for (const name of parts) { const p = Q.parts.get(name), m = near && p.near ? p.near : p.far, i = m.count++; m.setMatrixAt(i, d.matrix); m.geometry.attributes.aRow.setX(i, row); }
  return true;
}
function peopleEnd3D() { const Q = PEOPLE3; if (!Q.tex) return; if (Q.n) Q.tex.needsUpdate = true; for (const p of Q.parts.values()) for (const m of [p.near, p.far]) if (m) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aRow.needsUpdate = true; } } }

/* --- the look: one for the card and for the yard --- */
const dyeOf = (() => { const memo = new Map(); return hex => { let c = memo.get(hex); if (!c) { const t = new THREE.Color(hex); memo.set(hex, c = [t.r, t.g, t.b]); } return c; }; })();
const dyeMix = (a, b, t) => { const x = dyeOf(a), y = dyeOf(b); return [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]; };
const LOOKS3 = new Map();
function peopleLook3D(a, g, war, season) {
  const age = Math.floor(a.age || 25), key = `${age}|${a.role}|${a.job}|${a.spouse ? 1 : 0}|${a.thrall ? 1 : 0}${a.captive ? 1 : 0}|${war ? 1 : 0}|${season}|${g ? g.hue : ''}|${(a.wealth || 0) >= 8 ? 1 : 0}`, had = LOOKS3.get(a.id); if (had && had.key === key) return had;
  if (LOOKS3.size > 6000) LOOKS3.clear();
  const p = CAMP_HUD.portraitLook(a), h = p.h, f = p.female, unfree = a.thrall || a.captive, hue = '#' + new THREE.Color().setHSL(((((g ? g.hue : 30) % 360) + 360) % 360) / 360, 0.52, 0.36).getHexString();
  const cold = season === 0, chief = p.isLeader, priest = p.isPriest || a.job === 'pray', robed = (chief || priest || p.isRetainer && !war) || cold && !unfree;
  // the free wear dyed wool, the unfree wool as it came off the sheep; under a cloak the shirt of the card shows
  const wool = unfree ? '#8b8172' : p.cloak, cloth = war ? dyeMix(wool, hue, 0.5) : chief ? dyeMix(p.tunic, '#7d7443', 0.62) : priest ? dyeMix(p.tunic, '#a89a78', 0.35) : robed && !f ? dyeMix(p.tunic, wool, 0.55) : g ? dyeMix(wool, hue, 0.10) : dyeOf(wool), cloak = cold && !chief && !priest ? dyeMix(p.cloak, '#4a3b2c', 0.45) : dyeOf(p.cloak);
  const legs = ['#6b6a58', '#5d5a4e', '#75664f', '#5a6262'][(h >>> 10) & 3], wrap = ['#8d7d5e', '#7c6f58', '#96876a', '#6f624c'][(h >>> 13) & 3], leather = unfree ? '#6b563f' : '#54392a', skin = dyeMix(p.skin, '#c98f62', 0.30), belt = f ? ['#7c4a38', '#5d4a36', '#8a6a3c', '#54604e'][(h >>> 11) & 3] : '#6b4632';
  const sun = (c, k) => [c[0] + (0.62 - c[0]) * k, c[1] + (0.44 - c[1]) * k, c[2] + (0.24 - c[2]) * k]; // wool worn in the sun: lighter and warmer than on the card
  const dyes = []; dyes[PS.skin] = dyes[PS.face] = skin; dyes[PS.hair] = sun(dyeOf(p.hair), 0.10); dyes[PS.cloth] = sun(cloth, war ? 0.08 : 0.22); dyes[PS.linen] = dyeMix(f ? '#e6dcc4' : p.tunic, '#ffffff', 0.12); dyes[PS.legs] = dyeOf(legs); dyes[PS.leather] = sun(dyeOf(leather), 0.10); dyes[PS.cloak] = sun(cloak, 0.10); dyes[PS.trim] = war ? dyeOf(hue) : dyeOf(belt); dyes[PS.wood] = dyeOf('#8a6540'); dyes[PS.iron] = dyeOf('#8f979c'); dyes[PS.wrap] = dyeOf(wrap); dyes[PS.scarf] = dyeMix(p.scarfColor, '#efe8d6', cold ? 0 : 0.18);
  const parts = [f ? 'woman' : 'man'], long = !unfree && (chief || priest || (h >>> 21) % 5 < 2);
  if (f) parts.push(p.hasHeadscarf || cold ? 'scarf' : 'braid'); else { if (!(cold && !war)) parts.push(long ? 'hairLong' : 'hairShort'); else parts.push(long ? 'hairLong' : 'hairShort', 'cap'); if (p.hasBeard) parts.push(age >= 50 || priest || p.fullBeard && (h >>> 23) % 4 === 0 ? 'beardLong' : 'beard'); }
  if (f && (p.hasHeadscarf || unfree) && !robed) parts.push('apron');
  const look = { key, dyes, parts, cloak: robed ? (f ? 'cloakF' : 'cloak') : null, collar: p.hasFurCollar && !unfree && !war, helmet: war && (chief || p.isRetainer || a.job === 'guard' || (a.wealth || 0) >= 8 || h % 3 === 0), old: age >= 58, face: age >= 50 ? 2 : f ? 1 : 0, girth: 0.95 + ((h >>> 5) % 9) * 0.014 + ((a.wealth || 0) >= 8 && age > 35 ? 0.05 : 0), tall: 0.965 + ((h >>> 14) % 8) * 0.01 };
  if (!f && look.old && !p.hasBeard) look.parts.push('beard'); LOOKS3.set(a.id, look); return look;
}
function kidLook3D(kid, i, g, season) {
  const h = (Math.imul((kid.born | 0) + 7919, 2654435761) ^ Math.imul((kid.mother || i) + 31, 1597334677)) >>> 0, key = `k${kid.born}|${kid.mother || 0}|${i}`, girl = kid.sex ? kid.sex === 'f' : !!(h & 1), age = kid.age || 0, tag = `${season}|${Math.floor(age / 3)}|${g ? g.hue : ''}`; const had = LOOKS3.get(key); if (had && had.key === tag) return had;
  const bare = season === 2, skin = dyeMix(['#ecd0b2', '#e5c3a1', '#f0d6bc', '#ddb793', '#e8c7a6'][h % 5], '#c98f62', 0.2), dyes = []; for (let k = 0; k < PEOPLE_SLOTS; k++) dyes[k] = skin;
  dyes[PS.hair] = dyeOf(['#8c5a32', '#a87a45', '#6d4b2d', '#b98f55', '#5c3c28'][(h >>> 4) % 5]); dyes[PS.cloth] = dyeOf(['#a8854f', '#8f6a4c', '#76845c', '#a58d5a', '#8d6354', '#b3a27c'][(h >>> 8) % 6]); dyes[PS.linen] = dyeOf('#e0d6bd'); dyes[PS.legs] = dyeOf('#7a705c'); if (!bare) { dyes[PS.leather] = dyeOf('#5d4431'); dyes[PS.wrap] = dyeOf('#8d7d5e'); } dyes[PS.trim] = dyeOf('#8a5a3c'); dyes[PS.cloak] = dyeOf('#5d5142'); dyes[PS.scarf] = dyeOf('#d9ccb0'); dyes[PS.wood] = dyeOf('#8a6540'); dyes[PS.iron] = dyeOf('#8f979c');
  const look = { key: tag, dyes, sex: girl ? 'f' : 'm', parts: girl ? ['woman', season === 0 ? 'scarf' : 'braid'] : season === 0 ? ['man', 'hairShort', 'cap'] : ['man', 'hairShort'] }; LOOKS3.set(key, look); return look;
}

/* --- a villager of today: what he does decides how he stands and what he holds --- */
// act: 61-actors3d; how: { x, y, z, s, war, fight, cheer, fallen, hit, seated, aboard, chopping, digging, cargo, bucket, gesture, walk, near, season, still, now }
function drawVillager3D(a, g, act, how, fade) {
  const look = peopleLook3D(a, g, how.war, how.season), f = a.sex === 'f', s = how.s * look.tall, parts = look.parts.slice(), o = { sex: f ? 'f' : 'm', id: a.id, t: how.now / 1000, still: how.still, walk: how.walk, phase: act.phase * 1.7, stride: 1.12, old: look.old, look: how.gesture && { yaw: how.gesture.turn, nod: how.gesture.nod }, left: how.gesture?.left, right: how.gesture?.right };
  let y = how.y, tip = 0, cloak = look.cloak; const drop = n => { const i = parts.indexOf(n); if (i >= 0) parts.splice(i, 1); };
  if (how.fallen) { o.kind = 'fallen'; tip = 1.50; y += 0.62 * s; cloak = null; }
  else if (how.aboard) { o.kind = 'sit'; o.seat = 1.2; y -= 0.55 * s; }
  else if (how.seated) { o.kind = 'sit'; o.seat = 1.45; }
  else if (how.chopping) { o.kind = 'chop'; o.u = act.chopPhase ?? 0.62; parts.push('axe'); cloak = null; }
  else if (how.digging) { if (act.carpentry) { o.kind = 'chop'; o.aim = 1; o.u = act.workPhase ?? 0.45; parts.push('axe'); } else { o.kind = 'dig'; o.u = act.workPhase ?? 0.45; parts.push('hoe'); if (!f && how.season === 2 && a.id % 3) parts.push('strawHat'); } cloak = null; }
  else if (act.fishing) { o.kind = 'fish'; parts.push('rod'); }
  else if (act.crafting) { o.kind = 'craft'; parts.push('knife'); }
  else if (how.fight) { o.kind = 'fight'; o.hit = how.hit; parts.push('spear', 'shield'); cloak = null; }
  else if (how.cheer) { o.kind = 'cheer'; }
  else if (how.cargo === 'wood') { o.kind = 'logs'; parts.push('logs'); }
  else if (how.cargo === 'stone') { o.kind = 'stone'; parts.push('stone'); }
  else if (how.cargo) { o.kind = 'sack'; parts.push('sack'); cloak = null; }
  else if (how.bucket) { o.kind = 'yoke'; parts.push('yoke'); cloak = null; }
  else if (how.war || a.job === 'guard') { o.kind = 'guard'; parts.push('spear', 'shield'); }
  else if (a.car) o.kind = 'cart';
  else if (look.old && !f) { o.kind = 'staff'; parts.push('staff'); }
  else if (a.job === 'trade') parts.push('bag');
  if (!o.kind && f && !how.war && (how.walk || 0) < 0.05 && feedsHens3D(a, how.x, how.z, how.now)) { o.kind = 'feed'; cloak = null; V3.yardFeed = { id: a.id, at: how.now, x: how.x + Math.sin(act.yaw) * 1.9, z: how.z + Math.cos(act.yaw) * 1.9 }; }
  if (a.car && !parts.includes('bag') && !how.war) parts.push('bag');
  if (how.war && look.helmet) { drop('cap'); parts.push('helmet'); }
  if (cloak) { parts.push(cloak); if (look.collar && !f) parts.push('collar'); }
  return putPerson3D(how.x, y, how.z, act.yaw, s, o.sex, peoplePose(o), look.dyes, parts, how.near, fade, tip, look.face, look.girth);
}
function drawKid3D(kd, i, act, how, fade) {
  const look = kidLook3D(kd.kid, i, kd.g, how.season), age = kd.kid.age || 0, parts = look.parts.slice(), o = { sex: look.sex, id: (kd.kid.born || 0) + i, t: how.now / 1000, still: how.still, walk: how.walk, phase: act.phase * 1.4, stride: 1.05, headK: age < 6 ? 1.34 : age < 12 ? 1.22 : 1.10, kind: kd.pose === 'sit' ? 'sit' : kd.pose === 'play' && how.walk > 0.05 ? 'play' : 'stand', seat: 0.7 };
  if (how.rod) { o.kind = 'fish'; parts.push('rod'); }
  return putPerson3D(how.x, how.y - (o.kind === 'sit' ? 0.3 * how.s : 0), how.z, act.yaw, how.s, look.sex, peoplePose(o), look.dyes, parts, how.near, fade, 0, 3);
}
// How high over the ground a name hangs: close by it lies right above the head, from afar it keeps clear of the roofs.
function headLift3D(far) {
  const d = V3.ready && V3.cam && V3.ctl ? V3.cam.position.distanceTo(V3.ctl.target) : 999;
  return 4.0 + (far - 4.0) * Math.max(0, Math.min(1, (d - 32) / 120));
}
