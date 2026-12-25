/* ---------- Камера живёт у двора ---------- */
// С высоты, где видна вся округа, деревня — пятнышко, а люди — точки. Поэтому в кампании камера стоит низко у двора
// героя, лицом к деревне: двор ближе к зрителю, за ним соседние избы, поля и дорога. Весь остров — по кнопке.
// Только показ: S и S.rng здесь не меняются.
const HV_NEAR = 122;                 // двор и соседи в кадре, люди — фигуры, а не точки
const HV_BAND = 152;                 // ватага без деревни: виден берег, по которому она идёт
const HV_EL = 0.60;                  // высота взгляда над землёй, радианы (около 34°)
const HV_TURN = [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6, 0.8, -0.8, 1, -1]; // север остаётся вверху: поворот не больше 57°
const HV = { key: '', world: null, kept: false, hand: null, turned: false, x: 0, y: 0, dx: 0, dy: 0, yaw: 0, dist: HV_NEAR };

// a narrow window needs a step back to hold the same yard and its neighbours
function heroViewDist(kind) {
  const wide = V3.cam ? V3.cam.aspect : 1.6;
  return (kind === 'band' ? HV_BAND : HV_NEAR) * Math.min(1.6, Math.max(1, Math.sqrt(1.5 / wide)));
}
// what of the village stands behind the yard when we look from this side, and what stands before it
function heroViewSide(at, spots, trees, yaw, dist) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), half = Math.tan(V3.cam.fov * Math.PI / 360) * V3.cam.aspect * 0.8;
  let seen = 0, ahead = 0, side = 0;
  for (const p of spots) {
    const dx = p.x - at.x, dz = p.y - at.y, f = dx * fx + dz * fz, s = dx * fz - dz * fx;
    if (f < -30 || f > 170 || Math.abs(s) > (dist * 0.85 + f) * half) continue;
    const w = 1 - Math.max(0, f) / 230; seen += w; ahead += w * f; side += w * s;
  }
  let shut = 0;
  const y0 = Math.max(0, gh(at.x, at.y)), rise = Math.tan(HV_EL);
  for (let r = 10; r < dist * 0.85; r += 8) if (gh(at.x - fx * r, at.y - fz * r) > y0 + r * rise - 2) shut += 1;
  for (const t of trees) {
    const dx = t.x - at.x, dz = t.z - at.y, r = -(dx * fx + dz * fz);
    if (r > 5 && r < 30 && Math.abs(dx * fz - dz * fx) < 7) shut += 0.35;
  }
  return { yaw, seen, ahead: seen ? ahead / seen : 0, side: seen ? side / seen : 0,
    score: (spots.length ? 5 * seen / spots.length : 0) - Math.min(4, shut) - Math.abs(yaw) * 1.1 };
}
// where the camera looks and from which side; counted once for a yard, again when the village has grown
function heroView(at) {
  const g = at.gid != null && S._g ? S._g.get(at.gid) : null, band = at.kind === 'band' || !g;
  const houses = band ? [] : (g.houses || []).filter(h => !h.ruined), wide = V3.cam.aspect.toFixed(1);
  const key = band ? `band/${S.hero.id}/${wide}` : [g.id, at.kind, at.hid ?? at.sid ?? '', Math.ceil(houses.length / 3), wide].join('/');
  if (HV.world !== S.seed || HV.key !== key) {
    const dist = heroViewDist(at.kind);
    HV.world = S.seed; HV.key = key; HV.dist = dist; HV.dx = HV.dy = HV.yaw = 0;
    if (!band && V3.heights) {
      const near = p => Math.hypot(p.x - at.x, p.y - at.y) < 190;
      const spots = houses.filter(h => h.id !== at.hid && near(h)).concat((g.builds || []).filter(b => b.state !== 'ruin' && near(b)));
      const trees = (V3.treeSpots || []).filter(t => !t.isStump && Math.hypot(t.x - at.x, t.z - at.y) < 32);
      let best = null;
      for (const yaw of HV_TURN) { const v = heroViewSide(at, spots, trees, yaw, dist); if (!best || v.score > best.score + 0.05) best = v; }
      const cut = (v, a, b) => Math.max(a, Math.min(b, v));
      const f = cut(best.ahead * 0.5, 8, dist * 0.2), s = cut(best.side * 0.35, -dist * 0.1, dist * 0.1);
      const fx = -Math.sin(best.yaw), fz = -Math.cos(best.yaw);
      HV.yaw = best.yaw; HV.dx = fx * f + fz * s; HV.dy = fz * f - fx * s;
    }
  }
  HV.x = at.x + HV.dx; HV.y = at.y + HV.dy;
  return HV;
}
// the camera's place for a flight of 60-view3d: a unit vector from the target to the eye
function heroViewEye(v = HV) {
  return { x: Math.sin(v.yaw) * Math.cos(HV_EL), y: Math.sin(HV_EL), z: Math.cos(v.yaw) * Math.cos(HV_EL) };
}
function heroViewFly(at, now) {
  const v = heroView(at);
  fly3D(v.x, v.y, now, v.dist, false, heroViewEye(v));
  HV.kept = true; HV.turned = false;
}
// The player's hand on the view: turning and coming nearer are done round the yard and keep it; the map moved aside
// lets the yard go, and the view stays where it was put.
const HV_PAN = [2, 4, 5]; // OrbitControls: pan, touch pan, two fingers
function heroViewHand(down) {
  const t = V3.ctl.target;
  if (down) { if (!HV.hand) HV.hand = { x: t.x, z: t.z }; if (!HV_PAN.includes(V3.ctl.state)) HV.turned = true; return; }
  const was = HV.hand; HV.hand = null;
  const glide = V3.ctl._panOffset || { x: 0, z: 0 }; // with damping the rest of the way is still to come
  if (was && Math.hypot(t.x + glide.x - was.x, t.z + glide.z - was.z) > V3.cam.position.distanceTo(t) * 0.05) { follow = false; HV.kept = false; }
}
// The camera stays at the yard until the player looks elsewhere himself. A new house, or a village that has grown,
// moves it; the player's own zoom is left as it is.
function heroViewPlace() {
  if (!HV.kept || !V3.on || !V3.ready || dayWatch || typeof heroOn !== 'function' || !heroOn() || followVillage != null) return null;
  if (follow && sel != null && sel !== S.hero.id) return null;
  const at = heroYardTarget(S);
  if (!at) return null;
  const was = HV.key, far = V3.cam.position.distanceTo(V3.ctl.target), own = HV.turned || Math.abs(far - HV.dist) > HV.dist * 0.15;
  const v = heroView(at);
  if (v.key !== was && !own) heroViewFly(at);
  return { x: v.x, y: v.y };
}
// «Остров» ⇄ «Двор»: one button and the key M
function heroViewHome() {
  return V3.on ? HV.kept : follow && !!S && !!S.hero && sel === S.hero.id;
}
function toggleHeroView() {
  if (typeof heroOn !== 'function' || !heroOn()) return;
  if (heroViewHome()) islandCamera(); else focusHeroYard({ force: true });
}
/* --- the trees between the eye and the yard bend out of the way --- */
// While the camera stands at home, a tree that would hide the yard (or the band in the wood) sinks into the ground and
// rises again when the view has left. The wood itself is untouched: only the instances drawn this moment.
const HVT = { cut: new Map(), at: 0, last: 0 };
function heroViewTrees(now) {
  if (!V3.ready || !S || typeof townWoods !== 'function' || WTN.on || (typeof STG !== 'undefined' && STG.on)) return;
  const home = HV.kept && !dayWatch && typeof heroOn === 'function' && heroOn();
  if (!home && !HVT.cut.size) return;
  const dt = Math.min(0.2, Math.max(0, (now - HVT.last) / 1000)); HVT.last = now;
  if (now - HVT.at > 250) {
    HVT.at = now;
    for (const c of HVT.cut.values()) c.to = 1;
    const at = home && heroYardTarget(S), p = V3.cam.position, d = at ? Math.hypot(p.x - at.x, p.z - at.y) : 0;
    if (d > 20 && d < 260) {
      const ux = (p.x - at.x) / d, uy = (p.z - at.y) / d, band = at.kind === 'band' || at.kind === 'village';
      const rise = Math.max(0.2, (p.y - Math.max(0, gh(at.x, at.y))) / d), reach = Math.min(40, 14 / rise + 3), back = band ? -5 : 4, half = band ? 11 : 8;
      for (const [mi, m] of townWoods().entries()) {
        const A = m.instanceMatrix.array;
        for (let i = 0; i < m.count; i++) {
          const k = i * 16, x = A[k + 12] - at.x, y = A[k + 14] - at.y, a = x * ux + y * uy;
          if (a < back || a > reach || Math.abs(y * ux - x * uy) > half) continue;
          const id = mi * 1e6 + i, c = HVT.cut.get(id);
          if (c) c.to = 0.02; else if (A[k + 5]) HVT.cut.set(id, { m, k, was: A.slice(k, k + 12), y: A[k + 5], s: 1, to: 0.02 });
        }
      }
    }
  }
  const wet = new Set(), step = reduce ? 1 : dt * 3;
  for (const [id, c] of HVT.cut) {
    const A = c.m.instanceMatrix.array;
    if (Math.abs(A[c.k + 5] - c.y) > 1e-4) { HVT.cut.delete(id); continue; } // the wood was drawn anew: this is another tree
    if (c.s === c.to) continue;
    c.s = c.to < c.s ? Math.max(c.to, c.s - step) : Math.min(c.to, c.s + step);
    for (let q = 0; q < 12; q++) A[c.k + q] = c.was[q] * c.s;
    c.y = A[c.k + 5]; wet.add(c.m);
    if (c.s === 1 && c.to === 1) HVT.cut.delete(id);
  }
  for (const m of wet) m.instanceMatrix.needsUpdate = true;
}
