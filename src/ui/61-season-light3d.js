/* ---------- A season passes like one long day ---------- */
// In the campaign a season takes a minute and a half. Its light goes with it: the season opens in the low
// morning sun and ends in blue dusk with lit windows — the hour when the player sits down to decide.
// The clock of the live day (dayWatch) keeps its own true hour. Only light: people and the world know nothing of it.

const SKY3 = { hour: null, tick: -1, seed: null, part: 0.5, at: 0, day: 0, world: null };

function seasonPart3D(W0) { // how much of the season has gone, 0…1
  if (SKY3.tick === W0.tick && SKY3.seed === W0.seed) return SKY3.part;
  const s = SIM.seasonOf(W0.tick, W0.climate); let a = 0, b = 0;
  while (a < 200 && W0.tick - a - 1 >= 0 && SIM.seasonOf(W0.tick - a - 1, W0.climate) === s) a++;
  while (b < 200 && SIM.seasonOf(W0.tick + b + 1, W0.climate) === s) b++;
  SKY3.tick = W0.tick; SKY3.seed = W0.seed;
  return SKY3.part = a / Math.max(1, a + b);
}

function skyHour3D(W0, now) {
  const light = SIM.daylightHours(W0.tick), rise = light.sunrise, set = light.sunset, still = SIM.seasonOf(W0.tick, W0.climate) === 3 ? 15.8 : 15.2;
  const dt = Math.min(0.2, Math.max(0, (now - SKY3.at) / 1000)); SKY3.at = now;
  V3.skyLive = dayWatch || effectiveMode === 'days';
  if (dayWatch) { V3.skyHour = SKY3.hour = W0.minute / 60; V3.skyNight = dailyNight; return; }
  let want = still;
  if (V3.hourHold != null) want = V3.hourHold; // a still for a picture
  else if (V3.skyLive && !reduce) {
    const p = seasonPart3D(W0);
    want = p < 0.10 ? rise + 0.7 + p / 0.10 * 2.0 : p < 0.66 ? rise + 2.7 + (p - 0.10) / 0.56 * (set - 2.9 - rise - 2.7) : p < 0.90 ? set - 2.9 + (p - 0.66) / 0.24 * 2.5 : set - 0.4 + Math.min(1, (p - 0.90) / 0.07) * 0.5;
  }
  if (SKY3.world !== W0.seed || Math.abs(W0.tick - SKY3.day) > 40) SKY3.hour = null; // another world or a save has been opened: its own hour at once
  SKY3.world = W0.seed; SKY3.day = W0.tick;
  if (SKY3.hour == null || V3.hourHold != null) SKY3.hour = want;
  // From dusk to the next morning the hour goes on through the night, it never runs back.
  const ahead = SKY3.hour - want > 5 ? want + 24 : want, d = ahead - SKY3.hour;
  SKY3.hour += Math.sign(d) * Math.min(Math.abs(d), (Math.abs(d) > 5 ? 5.2 : 0.25 + Math.abs(d) * 0.9) * dt);
  if (SKY3.hour >= 24) SKY3.hour -= 24;
  V3.skyHour = SKY3.hour;
  V3.skyNight = V3.skyLive ? Math.max(0, Math.min(0.62, Math.max(rise - V3.skyHour, V3.skyHour - set) + 0.5)) : 0;
}

/* ---------- Light that falls out of doors and fires ---------- */
function initGlowPools3D(T) {
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.min(1, Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2)), k = (1 - d) ** 2 * (1 - d * 0.35); data.set([255, 255, 255, Math.round(k * 255)], (y * n + x) * 4); }
  const tex = new T.DataTexture(data, n, n, T.RGBAFormat); tex.magFilter = tex.minFilter = T.LinearFilter; tex.needsUpdate = true;
  const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  V3.glowPools = new T.InstancedMesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat, 96);
  V3.glowPools.frustumCulled = false; V3.glowPools.count = 0; V3.glowPools.renderOrder = 2; V3.scene.add(V3.glowPools);
}

function glowPools3D(now) {
  const m = V3.glowPools; if (!m) return;
  const dusk = V3.skyLive ? Math.max(V3.skyNight, V3.atmoMood.evening * 0.42) : 0; m.count = 0; m.visible = dusk > 0.05; if (!m.visible) return;
  const o = V3.glowDummy ||= new THREE.Object3D(), c = V3.col, winter = V3.atmoMood.winter ? 1.25 : 1; let i = 0;
  const put = (x, z, r, k) => {
    if (i >= 96) return; const e = r * 0.5, y = gh(x, z);
    o.position.set(x, Math.max(y, WATER_Y) + 0.16, z); o.rotation.set(Math.atan2(gh(x, z + e) - gh(x, z - e), 2 * e) * -1, 0, Math.atan2(gh(x + e, z) - gh(x - e, z), 2 * e)); o.scale.set(r, 1, r); o.updateMatrix();
    m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setRGB(1.0 * k, 0.50 * k, 0.17 * k)); i++;
  };
  for (const id of V3.hearths || []) { const f = V3.kit.flues.get(id), q = f?.front; if (!q || !q.lit) continue; const dx = q.x - f.x, dz = q.z - f.z, l = Math.hypot(dx, dz) || 1, wave = reduce ? 1 : 0.93 + 0.07 * Math.sin(now * 0.005 + q.x); put(q.x + dx / l * 1.6, q.z + dz / l * 1.6, 7.5, dusk * 0.95 * wave * winter); }
  for (const [x, , z, k] of V3.bonfires || []) put(x, z, 15 * Math.sqrt(k || 1), dusk * 1.15 * winter * (reduce ? 1 : 0.92 + 0.08 * Math.sin(now * 0.009 + z)));
  m.count = i; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
}
