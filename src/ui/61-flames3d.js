/* ---------- Living fire (3D) ---------- */
// Every open fire of the village: the pit by the banner, a camp of the first years, the bonfire of a feast, torches on
// poles. Tongues of flame that sway, two draw calls for all of them; without fires nothing is drawn.
// V3.flameAt is filled when the static things are built (60-view3d, 29b, 31): [x, the foot of the flame, z, size].
const FLAME_MAX = 48, FLAME_LICKS = [[0, 0, 1, 1], [0.34, 0.12, 0.62, 0.74], [-0.3, 0.22, 0.58, 0.8], [0.02, -0.34, 0.6, 0.66]];
function fireAt3D(x, y, z, s) { (V3.flameAt || (V3.flameAt = [])).push([x, y, z, s]); }
function flames3D(now) {
  const at = V3.flameAt || [], F = V3.flames;
  if (!at.length) { if (F) F.outer.visible = F.inner.visible = false; return; }
  if (!F) {
    const T = THREE, geo = new T.ConeGeometry(0.5, 1, 7, 3), p = geo.attributes.position;
    // a tongue: narrow at the foot, full a third of the way up, a thin tip bent aside
    for (let i = 0; i < p.count; i++) { const h = p.getY(i) + 0.5, r = h < 0.02 ? 0.62 : h < 0.5 ? 1.18 : 1; p.setXYZ(i, p.getX(i) * r + h * h * 0.16, h, p.getZ(i) * r); }
    const mk = (color, opacity, order) => { const m = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false, toneMapped: false }), FLAME_MAX * FLAME_LICKS.length); m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.renderOrder = order; V3.scene.add(m); return m; };
    V3.flames = { outer: mk(new T.Color(0.86, 0.2, 0.03), 0.78, 6), inner: mk(new T.Color(1, 0.55, 0.1), 0.92, 7), d: new T.Object3D() };
    return flames3D(now);
  }
  let n = 0; const t = reduce ? 0 : now * 0.001;
  for (const [x, y, z, s] of at.slice(0, FLAME_MAX)) FLAME_LICKS.forEach(([ox, oz, w, h], i) => {
    const q = x * 1.7 + z * 0.9 + i * 2.1, k = 1 + 0.16 * Math.sin(t * 7.3 + q) + 0.1 * Math.sin(t * 12.7 + q * 1.9), lean = 0.1 * Math.sin(t * 3.1 + q), d = F.d;
    d.position.set(x + ox * s, y, z + oz * s); d.rotation.set(lean, q + 0.5 * Math.sin(t * 1.7 + q), lean * 0.7);
    d.scale.set(s * w * 1.15, s * h * 2.1 * k, s * w * 1.15); d.updateMatrix(); F.outer.setMatrixAt(n, d.matrix);
    d.position.y = y + 0.02; d.scale.set(s * w * 0.62, s * h * 1.25 * (2 - k), s * w * 0.62); d.updateMatrix(); F.inner.setMatrixAt(n, d.matrix); n++;
  });
  for (const m of [F.outer, F.inner]) { m.count = n; m.visible = true; m.instanceMatrix.needsUpdate = true; }
}
