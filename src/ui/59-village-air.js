// Presentation clock only. On fast-forward a shower can last less than a
// second. Clouds gather before the ground darkens and puddles outlast rain.
function villageAir3D(prev, world, now, winter, running, still) {
  const kind = world.weather?.kind, storm = +(kind === 'storm');
  const rain = +(kind === 'rain' || storm), frost = +(kind === 'frost');
  const dt = prev ? (now - prev.now) / 1000 : 0;
  const reset = !prev || prev.seed !== world.seed || prev.tick > world.tick ||
    prev.tick === world.tick && prev.world !== world || dt < 0 || dt > 2;
  const snap = reset || !running || still;
  const mix = (key, target, seconds) => snap ? target :
    target + (prev[key] - target) * Math.exp(-Math.min(dt, 0.12) / seconds);
  const wet = mix('wet', winter ? 0 : rain * 0.86 + storm * 0.14, rain && !winter ? 1.05 : 3.2);
  const snow = mix('snow', winter ? Math.max(frost, rain) : 0, 0.82);
  const thunder = mix('storm', storm, 0.85);
  const wind = Math.atan2(world.wind?.y ?? 0.4, world.wind?.x ?? 0.7);
  // Use the short arc so that opposite winds never produce a zero normal.
  const diff = reset ? 0 : wind - prev.angle;
  const angle = snap ? wind : mix('angle', prev.angle + Math.atan2(Math.sin(diff), Math.cos(diff)), 2.4);
  const x = Math.cos(angle), z = Math.sin(angle);
  const step = reset || still ? 0 : Math.min(dt, 0.12);
  return {
    seed: world.seed, tick: world.tick, world, now, angle, x, z, storm: thunder, wet, snow,
    cloud: mix('cloud', rain, rain ? 0.86 : 1.25),
    drought: mix('drought', +(kind === 'drought'), 1.25),
    drops: mix('drops', winter ? 0 : rain, rain ? 0.65 : 0.42),
    puddles: !winter && wet > (!snap && prev.puddles ? 0.19 : 0.48),
    // Integrate varying velocities. Multiplying elapsed time by today's
    // wind or storm speed would teleport every ripple and raindrop.
    fall: ((reset ? 0 : prev.fall) + step * (0.15 + thunder * 0.07)) % 1,
    driftX: (reset ? 0 : prev.driftX) + x * step * 0.42,
    driftZ: (reset ? 0 : prev.driftZ) + z * step * 0.42
  };
}

function villageHearths3D(world) {
  const occupied = new Set(), lit = new Set();
  for (const g of world.groups) {
    if (!g.home) continue;
    for (const id of g.members) {
      const a = world._a.get(id);
      if (a?.house != null) occupied.add(a.house);
    }
    if (!(g.heat >= 0.05)) continue;
    for (const h of g.houses) {
      if (occupied.has(h.id) && h.kind !== 'hut' && !h.ruined && normalizeBuildState(h) === 'standing') lit.add(h.id);
    }
  }
  return lit;
}

// Poses decorate the visit or chore already assigned by the day plan.
const QUIET_POSE_3D = {turn:0, nod:0, left:0, right:0};
function householdGesture3D(actor, id, domestic, paired, doing, dt, running, still) {
  if (still || !domestic) return QUIET_POSE_3D;
  if (!actor.gesture) actor.gesture = {...QUIET_POSE_3D, time:(id * 2.39) % 25};
  const pose = actor.gesture;
  if (!running) return pose;
  const t = pose.time += dt * (0.92 + id % 7 * 0.035);
  const beat = Math.max(0, Math.sin(t * 0.94)) ** 3;
  const thread = doing === 'spin';
  const working = doing === 'meal' || thread;
  pose.turn = Math.sin(t * 1.7) * beat * (paired ? 0.14 : 0.44);
  pose.nod = working ? 0.18 : beat * (0.09 + Math.sin(t * 6.2) * 0.12);
  pose.left = thread ? 0.47 + Math.sin(4*t)*0.15 : 0;
  pose.right = thread ? 0.54 - Math.sin(4*t)*0.24 :
    beat * (working ? 0.94 : paired ? 0.81 : 0.24);
  return pose;
}
