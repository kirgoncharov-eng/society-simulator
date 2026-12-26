/* ---------- Stage В1в: Stateful 3D Visual Actors, Building Obstacle Field & Living Wildlife ---------- */
// Pure visual/presentation layer for 3D mode (never mutates engine state S or S.rng!).
// Solves:
//   1. Wall-clipping & standing inside solid buildings (exact rotated OBB + circular obstacle field)
//   2. Jerky stepping & 180-deg yaw snaps (dt-independent exponential damping + shortest-angle yaw)
//   3. Indoor sleep/shelter vs front-doorstep anchoring (h.entrance)
//   4. Stateless jittering livestock & teleporting spooked deer (stateful steering agents: walk/graze/rest/alert/flee)

const OBS_CELL = 40;
const OBS_N = 25;

function resetActors3D() {
  if (!V3) return;
  if (V3.actors) V3.actors.clear();
  if (V3.kidActors) V3.kidActors.clear();
  if (V3.herdActors) V3.herdActors.clear();
  if (V3.deerActors) V3.deerActors.clear();
  V3.obstacles = [];
  V3.obsGrid = null;
  if (V3.houseById) V3.houseById.clear();
  V3.actorSeed = null;
}

function ensureActorStores3D(W0) {
  if (!V3.actors) V3.actors = new Map();
  if (!V3.kidActors) V3.kidActors = new Map();
  if (!V3.herdActors) V3.herdActors = new Map();
  if (!V3.deerActors) V3.deerActors = new Map();
  if (!V3.houseById) V3.houseById = new Map();
  if (V3.actorSeed !== W0.seed) {
    V3.actors.clear();
    V3.kidActors.clear();
    V3.herdActors.clear();
    V3.deerActors.clear();
    V3.actorSeed = W0.seed;
  }
}

function angleWrap3D(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle3D(cur, target, alpha) {
  return angleWrap3D(cur + angleWrap3D(target - cur) * alpha);
}

// Fast deterministic visual-only PRNG step (integer LCG — never touches S.rng!)
function actorRand3D(st) {
  st.s = (Math.imul(st.s, 1664525) + 1013904223) >>> 0;
  return st.s / 4294967296;
}

/* ---------- 1. Exact Spatial Obstacle Grid (Houses OBB + Public Buildings + Wells) ---------- */
// The engine reserves turned rectangles, including the outbuildings. A
// centre-to-centre push could move a longhouse straight through its own byre.
// Fit the overhang to that reservation, keeping the entrance and yard fixed.
function computeHouseVisualFit3D(W0) {
  const fitMap = new Map();
  for (const g of W0.groups || []) {
    if (!g.home) continue;
    for (const h of g.houses || []) {
      if (h.ruined) continue;
      const scale = houseShellScale3D(V3.kit,h);
      fitMap.set(g.id+':'+h.id,{x:h.x, y:h.y, scale});
    }
  }
  V3.houseFit = fitMap;
  return fitMap;
}

function rebuildObstacles3D(W0) {
  const list = [];
  const grid = new Array(OBS_N * OBS_N);
  const houseMap = new Map();
  const fitMap = computeHouseVisualFit3D(W0);
  V3.yardLayouts = fitYardFences3D(W0);

  const insert = obs => {
    const idx = list.length;
    list.push(obs);
    const rr = obs.boundR + 3.5;
    const minI = Math.max(0, Math.min(OBS_N - 1, Math.floor((obs.x - rr) / OBS_CELL)));
    const maxI = Math.max(0, Math.min(OBS_N - 1, Math.floor((obs.x + rr) / OBS_CELL)));
    const minJ = Math.max(0, Math.min(OBS_N - 1, Math.floor((obs.z - rr) / OBS_CELL)));
    const maxJ = Math.max(0, Math.min(OBS_N - 1, Math.floor((obs.z + rr) / OBS_CELL)));
    for (let j = minJ; j <= maxJ; j++) {
      for (let i = minI; i <= maxI; i++) {
        const c = j * OBS_N + i;
        if (!grid[c]) grid[c] = [idx];
        else grid[c].push(idx);
      }
    }
  };

  for (const g of W0.groups || []) {
    if (!g.home) continue;
    for (const h of g.houses || []) {
      if (h.ruined) continue;
      const fp = typeof houseFootprint === 'function' ? houseFootprint(h) : { width: 10, depth: 10 };
      const fit = fitMap.get(`${g.id}:${h.id}`);
      const fx = fit ? fit.x : h.x, fz = fit ? fit.y : h.y, fsc = fit ? fit.scale : 1;
      const ang = typeof houseAngle2D === 'function' ? houseAngle2D(h, g) : (h.angle || 0);
      // Match the drawn log walls + roof eaves so nobody clips into front wall or porch
      const hw = fp.width * fsc * 0.56;
      const hd = fp.depth * fsc * 0.56;
      const obs = {
        key: `h:${g.id}:${h.id}`,
        kind: 'house',
        gid: g.id,
        hid: h.id,
        x: fx,
        z: fz,
        shape: 'obb',
        hw,
        hd,
        ca: Math.cos(ang),
        sa: Math.sin(ang),
        ang,
        boundR: Math.hypot(hw, hd),
        entrance: h.entrance || h.frontage || null
      };
      insert(obs);
      houseMap.set(`${g.id}:${h.id}`, obs);
      if (h.out && typeof SIM.yardLayout === 'function') {
        const lay = visualYard3D(h);
        for (const o of (lay && lay.out) || []) {
          const a = o.angle ?? 0, hw = o.width/2, hd = o.depth/2;
          insert({
            key: `yo:${g.id}:${h.id}:${Math.round(o.x)}:${Math.round(o.y)}`,
            kind: o.kind || 'yardOut',
            gid: g.id,
            x: o.x,
            z: o.y,
            shape: 'obb', hw, hd, ang: a, ca: Math.cos(a), sa: Math.sin(a),
            boundR: Math.hypot(hw, hd)
          });
        }
      }
    }
    for (const sh of g.shelters || []) {
      const ang = sh.angle || 0;
      const hw = 2.65, hd = 2.45;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      // Open front entrance of the shelter faces +Z in local frame -> world (-sin(ang), cos(ang))
      const obs = {
        key: `sh:${g.id}:${sh.id}`,
        kind: 'shelter',
        gid: g.id,
        sid: sh.id,
        x: sh.x,
        z: sh.y,
        shape: 'obb',
        hw,
        hd,
        ca,
        sa,
        ang,
        boundR: Math.hypot(hw, hd),
        entrance: { x: sh.x - sa * 3.0, y: sh.y + ca * 3.0 }
      };
      insert(obs);
      houseMap.set(`sh:${g.id}:${sh.id}`, obs);
    }
    for (const b of publicBuildsOf(g)) {
      const st = typeof normalizeBuildState === 'function' ? normalizeBuildState(b) : (b.state || 'standing');
      if (st === 'ruin' || st === 'burned' || b.kind === 'pier') continue;
      const fp = typeof buildFootprint === 'function' ? buildFootprint(b) : { width: 10, depth: 10 };
      const isRound = b.kind === 'well' || b.kind === 'mill' || b.kind === 'tower' || b.kind === 'kiln' || b.kind === 'furnace' || b.kind === 'shrine';
      if (isRound) {
        const r = b.kind === 'well' ? 5.0 : b.kind === 'mill' ? 6.0 : b.kind === 'tower' ? 4.8 : Math.max(3.8, Math.max(fp.width, fp.depth) * 0.48);
        insert({
          key: `b:${g.id}:${b.id || b.kind}:${Math.round(b.x)}:${Math.round(b.y)}`,
          kind: b.kind,
          gid: g.id,
          x: b.x,
          z: b.y,
          shape: 'circle',
          r,
          boundR: r
        });
      } else {
        const ang = b.angle ?? houseAngle2D(b,g);
        const hw = Math.max(3.6, fp.width * 0.48);
        const hd = Math.max(3.6, fp.depth * 0.48);
        insert({
          key: `b:${g.id}:${b.id || b.kind}:${Math.round(b.x)}:${Math.round(b.y)}`,
          kind: b.kind,
          gid: g.id,
          x: b.x,
          z: b.y,
          shape: 'obb',
          hw,
          hd,
          ca: Math.cos(ang),
          sa: Math.sin(ang),
          ang,
          boundR: Math.hypot(hw, hd)
        });
      }
    }
  }
  // Р1: Springs (blue water pool), ancient kurgans/rings/monuments (W0.places), and real 3D tree trunks/stumps
  for (const sp of W0.springs || []) {
    if (sp.dry) continue;
    const r = (sp.big ? 6.5 * 1.25 : 6.5) + 0.55;
    insert({ key: `sp:${Math.round(sp.x)}:${Math.round(sp.y)}`, kind: 'spring', x: sp.x, z: sp.y, shape: 'circle', r, boundR: r });
  }
  for (const p of W0.places || []) {
    let r = 0;
    if (p.old === 'mound') r = 10.6;
    else if (p.old === 'ring') r = 7.4;
    else if (p.mon === 'mound') r = 6.6;
    else if (p.mon) r = 2.6;
    if (r > 0) {
      insert({ key: `pl:${Math.round(p.x)}:${Math.round(p.y)}`, kind: p.old || p.mon || 'trace', x: p.x, z: p.y, shape: 'circle', r, boundR: r });
    }
  }
  for (let ti = 0; ti < (V3.treeSpots || []).length; ti++) {
    const ts = V3.treeSpots[ti];
    insert({
      key: ts.isStump ? `st:${ti}` : `tr:${ti}`,
      kind: ts.isStump ? 'stump' : 'trunk',
      x: ts.x,
      z: ts.z,
      shape: 'circle',
      r: ts.r,
      boundR: ts.r
    });
  }
  V3.obstacles = list;
  V3.obsGrid = grid;
  V3.houseById = houseMap;
}

function isInsideObs3D(x, z, obs, pad = 0) {
  const dx = x - obs.x, dz = z - obs.z;
  const maxR = obs.boundR + pad;
  if (dx * dx + dz * dz > maxR * maxR) return false;
  if (obs.shape === 'circle') {
    const r = obs.r + pad;
    return dx * dx + dz * dz < r * r;
  }
  const lx = dx * obs.ca + dz * obs.sa;
  const lz = -dx * obs.sa + dz * obs.ca;
  return Math.abs(lx) < obs.hw + pad && Math.abs(lz) < obs.hd + pad;
}

function isPointInsideBuilding3D(x, z, pad = 0.2) {
  return isPointInsideOtherBuilding3D(x, z, null, pad);
}

function isPointInsideOtherBuilding3D(x, z, skipKey = null, pad = 0.2) {
  const grid = V3.obsGrid, list = V3.obstacles;
  if (!grid || !list || !list.length) return false;
  const ci = Math.max(0, Math.min(OBS_N - 1, Math.floor(x / OBS_CELL)));
  const cj = Math.max(0, Math.min(OBS_N - 1, Math.floor(z / OBS_CELL)));
  const bucket = grid[cj * OBS_N + ci];
  if (!bucket) return false;
  for (let k = 0; k < bucket.length; k++) {
    const obs = list[bucket[k]];
    if (skipKey && obs.key === skipKey) continue;
    if (isInsideObs3D(x, z, obs, pad)) return true;
  }
  return false;
}

function pushOutOfObstacles3D(x, z, pad = 1.35, ignoreKey = null, out = { x: 0, z: 0 }) {
  out.x = x; out.z = z;
  const grid = V3.obsGrid, list = V3.obstacles;
  if (!grid || !list || !list.length) return false;
  let pushed = false;
  for (let pass = 0; pass < 3; pass++) {
    const ci = Math.max(0, Math.min(OBS_N - 1, Math.floor(out.x / OBS_CELL)));
    const cj = Math.max(0, Math.min(OBS_N - 1, Math.floor(out.z / OBS_CELL)));
    const bucket = grid[cj * OBS_N + ci];
    if (!bucket) break;
    let moved = false;
    for (let k = 0; k < bucket.length; k++) {
      const obs = list[bucket[k]];
      if (ignoreKey && obs.key === ignoreKey) continue;
      const dx = out.x - obs.x, dz = out.z - obs.z;
      const maxR = obs.boundR + pad;
      if (dx * dx + dz * dz >= maxR * maxR) continue;
      let nx = out.x, nz = out.z;
      if (obs.shape === 'circle') {
        const d = Math.hypot(dx, dz);
        const minR = obs.r + pad;
        if (d >= minR) continue;
        const ux = d > 0.05 ? dx / d : 1;
        const uz = d > 0.05 ? dz / d : 0;
        nx = obs.x + ux * (minR + 0.12);
        nz = obs.z + uz * (minR + 0.12);
      } else {
        const lx = dx * obs.ca + dz * obs.sa;
        const lz = -dx * obs.sa + dz * obs.ca;
        const ex = obs.hw + pad, ez = obs.hd + pad;
        if (Math.abs(lx) >= ex || Math.abs(lz) >= ez) continue;
        const penX = ex - Math.abs(lx);
        const penZ = ez - Math.abs(lz);
        let nlx = lx, nlz = lz;
        if (penX < penZ) nlx = (lx >= 0 ? 1 : -1) * (ex + 0.12);
        else nlz = (lz >= 0 ? 1 : -1) * (ez + 0.12);
        nx = obs.x + nlx * obs.ca - nlz * obs.sa;
        nz = obs.z + nlx * obs.sa + nlz * obs.ca;
      }
      if (gh(nx, nz) >= WATER_Y + 0.35) {
        out.x = nx; out.z = nz;
        pushed = true; moved = true;
      }
    }
    if (!moved) break;
  }
  return pushed;
}

function houseDoorPoint3D(obs, salt, out) {
  let ux, uz;
  if (obs.entrance) {
    const dx = obs.entrance.x - obs.x, dz = obs.entrance.y - obs.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.3) { ux = dx / d; uz = dz / d; }
  }
  if (ux === undefined) {
    // Front facade is -Z in local house frame (matches yardBackDir + the drawn doorway)
    ux = obs.sa;
    uz = -obs.ca;
  }
  const px = -uz, pz = ux;
  const spread = ((salt % 5) - 2) * 1.55;
  const distOut = (obs.kind === 'house' ? Math.max(obs.hd, obs.hw) + 3.15 : Math.max(obs.hd, obs.hw) + 2.45);
  let tx = obs.x + ux * distOut + px * spread;
  let tz = obs.z + uz * distOut + pz * spread;
  if (gh(tx, tz) < WATER_Y + 0.4) {
    tx = obs.x - ux * distOut + px * spread;
    tz = obs.z - uz * distOut + pz * spread;
  }
  out.x = tx; out.z = tz;
  out.yaw = Math.atan2(ux, uz);
  return out;
}

// Р1: Local tangent steering around blocking obstacle so walking villagers curve smoothly instead of slamming into walls
function steerStepAroundObs3D(x, z, moveX, moveZ, tx, tz, pad = 1.45) {
  const nx = x + moveX, nz = z + moveZ;
  const grid = V3.obsGrid, list = V3.obstacles;
  if (!grid || !list || !list.length) return { x: nx, z: nz };
  const ci = Math.max(0, Math.min(OBS_N - 1, Math.floor(nx / OBS_CELL)));
  const cj = Math.max(0, Math.min(OBS_N - 1, Math.floor(nz / OBS_CELL)));
  const bucket = grid[cj * OBS_N + ci];
  if (!bucket) return { x: nx, z: nz };
  let blocker = null;
  for (let k = 0; k < bucket.length; k++) {
    const obs = list[bucket[k]];
    if (isInsideObs3D(nx, nz, obs, pad)) { blocker = obs; break; }
  }
  if (!blocker) return { x: nx, z: nz };
  const stepLen = Math.hypot(moveX, moveZ);
  if (stepLen < 1e-4) return { x, z };
  const rx = x - blocker.x, rz = z - blocker.z;
  const rd = Math.hypot(rx, rz) || 1;
  const nrX = rx / rd, nrZ = rz / rd;
  // Two tangents around obstacle center; pick the one pointing closer to goal (tx, tz)
  const t1x = -nrZ, t1z = nrX;
  const t2x = nrZ, t2z = -nrX;
  const gx = tx - x, gz = tz - z;
  const use1 = (t1x * gx + t1z * gz) >= (t2x * gx + t2z * gz);
  const ux = use1 ? t1x : t2x, uz = use1 ? t1z : t2z;
  // Blend tangent + slight outward push to glide around cleanly
  const sx = x + (ux * 0.88 + nrX * 0.28) * stepLen;
  const sz = z + (uz * 0.88 + nrZ * 0.28) * stepLen;
  if (gh(sx, sz) >= WATER_Y + 0.35) return { x: sx, z: sz };
  return { x: nx, z: nz };
}

// Р2: Bind woodcutters to a real 3D tree trunk (or stump fallback) so nobody ever chops air or house walls
function findChopTarget3D(wx, wz, agentId) {
  const spots = V3.treeSpots;
  if (!spots || !spots.length) return null;
  let bestTree = null, bdTree = 44 * 44;
  let bestStump = null, bdStump = 36 * 36;
  for (let i = 0; i < spots.length; i++) {
    const ts = spots[i];
    const dx = ts.x - wx, dz = ts.z - wz;
    const d2 = dx * dx + dz * dz;
    if (!ts.isStump) {
      if (d2 < bdTree) { bdTree = d2; bestTree = ts; }
    } else if (d2 < bdStump) {
      bdStump = d2; bestStump = ts;
    }
  }
  const target = bestTree || bestStump;
  if (!target) return null;
  // Pick a clear stand point right next to the trunk facing its center (radius + 1.95 units -> blade reaches bark!)
  const baseAng = Math.atan2(wx - target.x, wz - target.z);
  const slotOff = (((agentId * 7) % 5) - 2) * 0.52;
  const standR = target.r + 1.95;
  const tryAngles = [baseAng + slotOff, baseAng, baseAng + 0.8, baseAng - 0.8, baseAng + 1.6, baseAng - 1.6, baseAng + Math.PI];
  let sx = target.x + Math.sin(baseAng) * standR;
  let sz = target.z + Math.cos(baseAng) * standR;
  for (const ang of tryAngles) {
    const cx = target.x + Math.sin(ang) * standR;
    const cz = target.z + Math.cos(ang) * standR;
    if (cx < 6 || cx > 994 || cz < 6 || cz > 994) continue;
    if (gh(cx, cz) < WATER_Y + 0.4) continue;
    if (!isPointInsideBuilding3D(cx, cz, 1.15)) { sx = cx; sz = cz; break; }
  }
  const yaw = Math.atan2(target.x - sx, target.z - sz);
  return { sx, sz, tx: target.x, tz: target.z, r: target.r, yaw };
}

function isWorkingFieldOrBuild(a, plan, life, minute) {
  if (!plan || !Number.isFinite(minute)) return false;
  const seg = activeWorkSegOf(plan, minute);
  if (seg && seg.kind === 'build') return true;
  if (life && (life.doing === 'raise' || life.doing === 'raising')) return true; // «Строю сам»
  if (life && life.doing === 'work' && minute >= plan.arrive && (plan.leave == null || minute < plan.leave)) {
    return plan.kind === 'build' || plan.kind === 'field' || plan.kind === 'farm' || a.job === 'farm' || a.job === 'build';
  }
  return false;
}

// Asymmetric hoe / digging / building work cycle: lift hoe -> strike earth -> brief pause
function workStrikePose(phase) {
  const u = ((phase % 1) + 1) % 1;
  if (u < 0.48) {
    const t = u / 0.48;
    const s = t * t * (3 - 2 * t);
    return { bodyPitch: -0.14 * s, toolPitch: 0.25 - 1.25 * s, lift: s * 0.7, clodBurst: 0 };
  }
  if (u < 0.68) {
    const t = (u - 0.48) / 0.20;
    const s = t * t;
    return { bodyPitch: -0.14 + 0.56 * s, toolPitch: -1.00 + 2.15 * s, lift: (1 - s) * 0.7, clodBurst: t > 0.70 ? (t - 0.70) / 0.30 : 0 };
  }
  const t = (u - 0.68) / 0.32;
  const s = 1 - (1 - t) * (1 - t);
  return { bodyPitch: 0.42 * (1 - s), toolPitch: 1.15 - 0.90 * s, lift: 0, clodBurst: t < 0.72 ? Math.max(0.06, 1 - t / 0.72) : 0 };
}

// Р1: Fast spatial-hash pairwise separation across all visible villagers so two people NEVER fuse at d = 0
// Use the same spatial buckets as collision separation. Two neighbours who
// really overlap in time at a social stop can look at one another.
const SOCIAL_STOPS = new Set(['kin', 'bench', 'tavern', 'inn', 'spin', 'thing']);
function separateVillagerActors3D(entries, dt) {
  const n = entries.length;
  if (n < 2) return;
  const minD = 2.15;
  const minD2 = minD * minD;
  const cellSz = 6;
  const buckets = new Map();
  for (let pass = 0; pass < 2; pass++) {
    buckets.clear();
    for (let i = 0; i < n; i++) {
      const e = entries[i];
      if (e.aboard || e.act.hidden) continue;
      const cx = Math.floor(e.act.x / cellSz), cz = Math.floor(e.act.z / cellSz);
      const k = cx + ',' + cz;
      let arr = buckets.get(k);
      if (!arr) { arr = []; buckets.set(k, arr); }
      arr.push(i);
    }
    for (let i = 0; i < n; i++) {
      const ea = entries[i];
      if (ea.aboard || ea.act.hidden) continue;
      const cx = Math.floor(ea.act.x / cellSz), cz = Math.floor(ea.act.z / cellSz);
      for (let oz = -1; oz <= 1; oz++) {
        for (let ox = -1; ox <= 1; ox++) {
          const arr = buckets.get((cx + ox) + ',' + (cz + oz));
          if (!arr) continue;
          for (let bi = 0; bi < arr.length; bi++) {
            const j = arr[bi];
            if (j <= i) continue;
            const eb = entries[j];
            if (eb.aboard || eb.act.hidden) continue;
            let dx = eb.act.x - ea.act.x, dz = eb.act.z - ea.act.z;
            let d2 = dx * dx + dz * dz;
            if (pass === 1 && d2 > 0.1 && d2 < 30 && playing && !reduce &&
                SOCIAL_STOPS.has(ea.life?.doing) && SOCIAL_STOPS.has(eb.life?.doing) &&
                ea.g && ea.g === eb.g && ea.life.tick === eb.life.tick) {
              if (!ea.look || d2 < ea.look.d2) ea.look = { d2, yaw: Math.atan2(dx, dz) };
              if (!eb.look || d2 < eb.look.d2) eb.look = { d2, yaw: Math.atan2(-dx, -dz) };
            }
            if (d2 >= minD2) continue;
            let ux, uz, d;
            if (d2 < 1e-4) {
              const ang = (((ea.a.id * 2654435761) ^ (eb.a.id * 1597334677)) >>> 0) % 628 / 100;
              ux = Math.cos(ang); uz = Math.sin(ang); d = 0;
            } else {
              d = Math.sqrt(d2); ux = dx / d; uz = dz / d;
            }
            const push = (minD - d) * 0.52;
            const aPin = ea.act.chopping ? 0.18 : 0.5;
            const bPin = eb.act.chopping ? 0.18 : 0.5;
            const sum = aPin + bPin || 1;
            const ax = ea.act.x - ux * push * (aPin / sum) * 2;
            const az = ea.act.z - uz * push * (aPin / sum) * 2;
            const bx = eb.act.x + ux * push * (bPin / sum) * 2;
            const bz = eb.act.z + uz * push * (bPin / sum) * 2;
            if (gh(ax, az) >= WATER_Y + 0.35) { ea.act.x = ax; ea.act.z = az; }
            if (gh(bx, bz) >= WATER_Y + 0.35) { eb.act.x = bx; eb.act.z = bz; }
          }
        }
      }
    }
    // Re-clamp against solid obstacles after separation so nobody is pushed into walls or trunks
    for (let i = 0; i < n; i++) {
      const e = entries[i];
      if (e.aboard || e.act.hidden) continue;
      if (e.look) e.act.yaw = lerpAngle3D(e.act.yaw, e.look.yaw, 1 - Math.exp(-dt * 3));
      if (pushOutOfObstacles3D(e.act.x, e.act.z, 1.35, null, _tmpObs)) {
        e.act.x = _tmpObs.x; e.act.z = _tmpObs.z;
      }
    }
  }
}

/* ---------- 2. Stateful Villager & Child Visual Actors ---------- */
const _tmpObs = { x: 0, z: 0 };
const _tmpDoor = { x: 0, z: 0, yaw: 0 };

function activeWorkSegOf(plan, minute) {
  if (!plan || !Array.isArray(plan.workSegments)) return null;
  return plan.workSegments.find(s => s.start <= minute && minute < s.end) || null;
}

function isChoppingWood(a, plan, life, minute) {
  if (!plan || !Number.isFinite(minute)) return false;
  const seg = activeWorkSegOf(plan, minute);
  if (seg) return seg.kind === 'wood';
  return plan.kind === 'wood' && life && life.doing === 'work'
    && minute >= plan.arrive && (plan.leave == null || minute < plan.leave);
}

function isDeliveringWood(plan, minute) {
  const seg = activeWorkSegOf(plan, minute);
  return !!(seg && seg.kind === 'delivery');
}

function isFishingAtBank(plan, minute) {
  if (!plan || !Number.isFinite(minute)) return false;
  const seg = activeWorkSegOf(plan, minute);
  if (seg) return seg.kind === 'riverFish';
  return plan.kind === 'riverFish' && minute >= plan.arrive && (plan.leave == null || minute <= plan.leave);
}

function isCarryingFish(plan, minute) {
  const seg = activeWorkSegOf(plan, minute);
  return !!(seg && seg.kind === 'carryFish');
}

function isCraftingRod(plan, minute) {
  const seg = activeWorkSegOf(plan, minute);
  return !!(seg && seg.kind === 'craftRod');
}

function isBuildingTimberSite(W0, a, plan, minute, life) {
  if (life && (life.doing === 'raise' || life.doing === 'raising')) return true;
  if (!W0 || !a || !plan) return false;
  const g = a.group != null && W0._g && W0._g.get(a.group);
  const st = g && g.site;
  if (!st || st.kind === 'field' || st.kind === 'clear') return false;
  const seg = activeWorkSegOf(plan, minute);
  if (seg) return seg.kind === 'build';
  return plan.kind === 'build' && minute >= plan.arrive && (plan.leave == null || minute < plan.leave);
}

// Asymmetric woodcutting cycle: overhead backswing -> crisp downward axe strike -> wood impact + chip burst
function chopStrikePose(phase) {
  const u = ((phase % 1) + 1) % 1;
  if (u < 0.54) {
    const t = u / 0.54;
    const s = t * t * (3 - 2 * t);
    return { bodyPitch: -0.24 * s, axePitch: 0.22 - 1.62 * s, lift: s, chipBurst: 0 };
  }
  if (u < 0.72) {
    const t = (u - 0.54) / 0.18;
    const s = t * t;
    return { bodyPitch: -0.24 + 0.70 * s, axePitch: -1.40 + 2.75 * s, lift: 1 - s, chipBurst: t > 0.72 ? (t - 0.72) / 0.28 : 0 };
  }
  const t = (u - 0.72) / 0.28;
  const s = 1 - (1 - t) * (1 - t);
  return { bodyPitch: 0.46 * (1 - s), axePitch: 1.35 - 1.13 * s, lift: 0, chipBurst: t < 0.85 ? Math.max(0.08, 1 - t / 0.85) : 0 };
}

function stepVillagerActor3D(W0, a, rawX, rawZ, plan, life, aboard, dt, now) {
  ensureActorStores3D(W0);
  const g = a.group && W0._g.get(a.group);
  const myHouse = (!aboard && g && V3.houseById)
    ? (a.house ? V3.houseById.get(`${g.id}:${a.house}`) : (a.shelter ? V3.houseById.get(`sh:${g.id}:${a.shelter}`) : null))
    : null;
  const wk = W0.weather?.kind || 'clear';
  const isNight = dayWatch && dailyNight > 0.34;

  // Determine hidden (indoors) vs clean outdoor target
  let hidden = !aboard && life.pose === 'inside';
  let tx = rawX, tz = rawZ, preferYaw = null, chopTarget = null, workTarget = null;
  const minute = life.minute ?? S.minute;
  const wantsFish = !hidden && !aboard && isFishingAtBank(plan, minute);
  const wantsCraftRod = !hidden && !aboard && !wantsFish && isCraftingRod(plan, minute);
  const wantsChop = !hidden && !aboard && !wantsFish && !wantsCraftRod && life.pose !== 'sit' && isChoppingWood(a, plan, life, minute);
  const wantsWork = !hidden && !aboard && !wantsFish && !wantsCraftRod && !wantsChop && life.pose !== 'sit' && isWorkingFieldOrBuild(a, plan, life, minute);
  const wantsCarpentry = wantsWork && isBuildingTimberSite(W0, a, plan, minute, life);

  if (!hidden && !aboard) {
    if (wantsFish) {
      // Л7а: face the river water calmly from the bank spot
      const spotId = plan?.mapFishing?.spot ?? plan?.fishing?.spot;
      const spot = spotId != null && typeof riverSpotMap === 'function' ? riverSpotMap(W0).get(spotId) : null;
      const dir = typeof riverWaterDir === 'function' ? riverWaterDir(W0, spot ? spot.x : tx, spot ? spot.y : tz) : { x: 1, y: 0 };
      preferYaw = Math.atan2(dir.x, dir.y);
    } else if (wantsChop) {
      // Р2: Anchor woodcutter right next to a real 3D tree trunk facing its center (never chop empty air or house walls!)
      const ct = findChopTarget3D(tx, tz, a.id);
      if (ct) {
        tx = ct.sx; tz = ct.sz;
        preferYaw = ct.yaw;
        chopTarget = { x: ct.tx, z: ct.tz, r: ct.r };
      }
    } else if (wantsWork && (life.doing === 'raise' || life.doing === 'raising') && W0.hero?.raise?.site) {
      // «Строю сам»: each at his side of the frame; at a toloka they stand round it by their numbers
      const st = W0.hero.raise.site, n = (st.team || []).indexOf(a.id), i = n < 0 ? a.id % 11 : n;
      if (life.doing === 'raising') { const t = i * 2.39996 + 0.7, w = st.footprint.width / 2 + 1.9 + (i % 3) * 0.8, d = st.footprint.depth / 2 + 1.9 + (i % 3) * 0.8, u0 = Math.cos(t), v0 = Math.sin(t), k = Math.min(w / Math.max(1e-6, Math.abs(u0)), d / Math.max(1e-6, Math.abs(v0))), u = u0 * k, v = v0 * k, c = Math.cos(st.angle), s = Math.sin(st.angle); tx = st.x + u * c - v * s; tz = st.y + u * s + v * c; }
      preferYaw = Math.atan2(st.x - tx, st.y - tz); workTarget = { x: st.x, z: st.y };
    } else if (wantsWork) {
      // Spread field / site workers naturally along distinct furrows/spots facing their work patch
      const ang = ((a.id * 1.91) % (Math.PI * 2));
      const rad = 1.6 + (a.id % 3) * 1.25;
      const wx0 = tx, wz0 = tz;
      const sx = wx0 + Math.cos(ang) * rad, sz = wz0 + Math.sin(ang) * rad;
      if (gh(sx, sz) >= WATER_Y + 0.4 && !isPointInsideBuilding3D(sx, sz, 1.35)) {
        tx = sx; tz = sz;
      }
      preferYaw = Math.atan2(wx0 - tx, wz0 - tz);
      workTarget = { x: wx0, z: wz0 };
    } else {
      const atOwnHouse = myHouse && isInsideObs3D(tx, tz, myHouse, 1.45);
      if (atOwnHouse) {
        const restingHome = !plan || !life.doing || life.doing === 'home' || life.doing === 'sleep' || life.doing === 'meal' || life.pose === 'sit';
        if (isNight || wk === 'storm' || (wk === 'rain' && restingHome)) {
          hidden = true;
        } else {
          houseDoorPoint3D(myHouse, a.id, _tmpDoor);
          tx = _tmpDoor.x; tz = _tmpDoor.z;
          preferYaw = _tmpDoor.yaw;
        }
      }
    }
    if (!hidden && pushOutOfObstacles3D(tx, tz, 1.45, null, _tmpObs)) {
      tx = _tmpObs.x; tz = _tmpObs.z;
    }
    if (chopTarget) {
      preferYaw = Math.atan2(chopTarget.x - tx, chopTarget.z - tz);
    }
  }

  let act = V3.actors.get(a.id);
  // A change of overview stop is a cut, never a dash through buildings.
  // The last few steps at the same site have a human, camera-aware pace.
  const calm = !!life.overview;
  const snapDist = calm ? 8 : effectiveMode === 'years' ? 40 : 185;
  if (!act) {
    act = {
      x: tx, z: tz, overview: calm,
      yaw: preferYaw !== null ? preferYaw : ((a.id * 1.7) % (Math.PI * 2)) - Math.PI,
      phase: (a.id * 0.9) % (Math.PI * 2),
      walkMix: 0,
      chopping: wantsChop,
      digging: wantsWork,
      chopTarget,
      workTarget,
      hidden,
      lastSeen: now
    };
    V3.actors.set(a.id, act);
    return act;
  }

  act.lastSeen = now;
  act.hidden = hidden;
  act.chopTarget = chopTarget;
  act.workTarget = workTarget;
  if (hidden) {
    // Keep actor synced near doorway while indoors so emerging later starts at the doorstep!
    act.x = tx; act.z = tz;
    act.walkMix = 0;
    act.chopping = false;
    act.digging = false;
    return act;
  }

  const dxT = tx - act.x, dzT = tz - act.z, distT = Math.hypot(dxT, dzT);
  const leavingOverview = act.overview && !calm;
  act.overview = calm;
  if (reduce || !playing || leavingOverview || distT > snapDist) {
    act.x = tx; act.z = tz;
    act.walkMix = 0;
    act.chopping = wantsChop;
    act.digging = wantsWork;
    act.fishing = wantsFish; act.crafting = wantsCraftRod; act.carpentry = wantsCarpentry;
    if (preferYaw !== null) act.yaw = preferYaw;
    return act;
  }

  const prevX = act.x, prevZ = act.z;
  const smoothRate = aboard ? 11.0 : (effectiveMode === 'scene' ? 7.5 : 10.0);
  const alpha = 1 - Math.exp(-dt * smoothRate);
  let moveX = dxT * alpha, moveZ = dzT * alpha;
  const pace = calm ? Math.min(3.2, 18 / Math.max(0.01, routePixels({ x: act.x, y: act.z })))
    : aboard ? 95 : effectiveMode === 'scene' ? 45 : 75;
  const maxStep = pace * dt;
  const moveLen = Math.hypot(moveX, moveZ);
  if (moveLen > maxStep && (calm || maxStep > 0.05)) {
    const sc = maxStep / moveLen;
    moveX *= sc; moveZ *= sc;
  }
  if (!aboard) {
    const stp = steerStepAroundObs3D(act.x, act.z, moveX, moveZ, tx, tz, 1.40);
    act.x = stp.x; act.z = stp.z;
  } else {
    act.x += moveX; act.z += moveZ;
  }

  // Hard collision guarantee around all solid footprints (buildings, trunks, mounds, springs, wells)
  if (!aboard && pushOutOfObstacles3D(act.x, act.z, 1.40, null, _tmpObs)) {
    act.x = _tmpObs.x; act.z = _tmpObs.z;
  }

  const stepDx = act.x - prevX, stepDz = act.z - prevZ;
  const stepDist = Math.hypot(stepDx, stepDz);
  const speed = stepDist / Math.max(0.004, dt);
  const chopNow = wantsChop && speed < 1.35 && distT < 3.5;
  const digNow = wantsWork && speed < 1.35 && distT < 3.5;
  const fishNow = wantsFish && speed < 1.35 && distT < 4.5;
  const craftNow = wantsCraftRod && speed < 1.35 && distT < 4.5;
  const isMoving = !aboard && life.pose !== 'sit' && !chopNow && !digNow && !fishNow && !craftNow && speed > 0.55;

  if (chopNow && chopTarget) {
    const faceTree = Math.atan2(chopTarget.x - act.x, chopTarget.z - act.z);
    act.yaw = lerpAngle3D(act.yaw, faceTree, 1 - Math.exp(-dt * 12.0));
  } else if (digNow && workTarget) {
    const faceWork = Math.atan2(workTarget.x - act.x, workTarget.z - act.z);
    act.yaw = lerpAngle3D(act.yaw, faceWork, 1 - Math.exp(-dt * 9.0));
  } else if (fishNow && preferYaw !== null) {
    act.yaw = lerpAngle3D(act.yaw, preferYaw, 1 - Math.exp(-dt * 9.5));
  } else if (stepDist > 0.025) {
    const targetYaw = Math.atan2(stepDx, stepDz);
    act.yaw = lerpAngle3D(act.yaw, targetYaw, 1 - Math.exp(-dt * 10.5));
  } else if (preferYaw !== null) {
    act.yaw = lerpAngle3D(act.yaw, preferYaw, 1 - Math.exp(-dt * 5.0));
  }

  act.chopping = chopNow;
  act.digging = digNow;
  act.carpentry = digNow && wantsCarpentry;
  act.fishing = fishNow;
  act.crafting = craftNow;
  // Pause at the top of a finished stroke, not halfway through the swing.
  if (playing && !reduce && act.rest > 0) act.rest = Math.max(0, act.rest - dt);
  if (chopNow) {
    act.walkMix = 0;
    if (!Number.isFinite(act.chopPhase)) act.chopPhase = 0.62 + (a.id % 5) * 0.07;
    if (playing && !reduce && !act.rest) {
      const previous = act.chopPhase;
      act.chopPhase = (act.chopPhase + dt * (0.78 + (a.id % 7) * 0.045)) % 1;
      if (calm && act.chopPhase < previous) {
        act.strokes = (act.strokes || 0) + 1;
        if (act.strokes % (3 + a.id % 4) === 0) act.rest = 0.7 + (a.id % 5) * 0.21;
      }
    }
  } else if (digNow) {
    act.walkMix = 0;
    if (!Number.isFinite(act.workPhase)) act.workPhase = 0.45 + (a.id % 7) * 0.09;
    if (playing && !reduce && !act.rest) {
      const previous = act.workPhase;
      act.workPhase = (act.workPhase + dt * (0.64 + (a.id % 9) * 0.035)) % 1;
      if (calm && act.workPhase < previous) {
        act.strokes = (act.strokes || 0) + 1;
        if (act.strokes % (3 + a.id % 4) === 0) act.rest = 0.7 + (a.id % 5) * 0.21;
      }
    }
  } else if (fishNow || craftNow) {
    act.walkMix = 0;
  } else {
    const targetWalk = isMoving ? Math.min(1, speed / 3.5) : 0;
    act.walkMix += (targetWalk - act.walkMix) * (1 - Math.exp(-dt * 12));
    if (act.walkMix > 0.04) {
      act.phase += Math.min(0.55, Math.max(0.08, speed * dt * 0.48));
    }
  }
  if (typeof neighbourLook3D === 'function' && !chopNow && !digNow) neighbourLook3D(a, act, dt, isMoving); // neighbours turn to the hero (64-neighbours)
  return act;
}

function stepKidActor3D(W0, kd, idx, dt, now) {
  ensureActorStores3D(W0);
  const age = kd.kid.age || 0;
  const seed = (kd.kid.born * 0.13 + (kd.kid.mother || 0) * 1.7 + idx * 2.1);
  let tx = kd.x, tz = kd.y;
  if (kd.pose === 'play') {
    // Short bursts of play separated by rests, independent of calendar speed.
    const t = (V3.kidActors.get(kd.key)?.playTime || 0);
    const ang = seed + (reduce ? 0 : Math.sin(t * 1.4 + seed) * 1.2 + Math.sin(t * 0.43));
    const rad = age < 6 ? 1.0 : 1.5;
    tx += Math.cos(ang) * rad;
    tz += Math.sin(ang) * rad;
  }
  if (pushOutOfObstacles3D(tx, tz, 1.25, null, _tmpObs)) {
    tx = _tmpObs.x; tz = _tmpObs.z;
  }
  let act = V3.kidActors.get(kd.key);
  if (!act) {
    act = { x: tx, z: tz, yaw: angleWrap3D(seed), phase: seed % 6.28, walkMix: 0, lastSeen: now };
    V3.kidActors.set(kd.key, act);
    return act;
  }
  act.lastSeen = now;
  const dxT = tx - act.x, dzT = tz - act.z, distT = Math.hypot(dxT, dzT);
  if (playing && !reduce) act.playTime = (act.playTime || 0) + dt;
  if (reduce || !playing || distT > (kd.overview ? 8 : 70)) {
    act.x = tx; act.z = tz; act.walkMix = 0;
    return act;
  }
  const prevX = act.x, prevZ = act.z;
  const pace = kd.overview ? Math.min(3.5, 18 / Math.max(0.01, routePixels(kd))) : Infinity;
  const alpha = Math.min(1 - Math.exp(-dt * 9.0), kd.overview ? pace * dt / Math.max(0.001, distT) : 1);
  act.x += dxT * alpha; act.z += dzT * alpha;
  if (pushOutOfObstacles3D(act.x, act.z, 1.25, null, _tmpObs)) {
    act.x = _tmpObs.x; act.z = _tmpObs.z;
  }
  const stepDx = act.x - prevX, stepDz = act.z - prevZ;
  const stepDist = Math.hypot(stepDx, stepDz);
  const speed = stepDist / Math.max(0.004, dt);
  if (stepDist > 0.02) {
    act.yaw = lerpAngle3D(act.yaw, Math.atan2(stepDx, stepDz), 1 - Math.exp(-dt * 10));
  }
  const moving = kd.pose !== 'sit' && speed > 0.5;
  const targetWalk = moving ? Math.min(1, Math.max(kd.pose === 'play' ? 0.85 : 0, speed / 3.0)) : 0;
  act.walkMix += (targetWalk - act.walkMix) * (1 - Math.exp(-dt * 11));
  if (act.walkMix > 0.04) {
    act.phase += Math.min(0.6, Math.max(0.1, (kd.pose === 'play' ? 5.8 : speed * 0.55) * dt));
  }
  return act;
}

/* ---------- 3. Stateful Living Farm Animals (walk / graze / rest / alert, zero teleports!) ---------- */
function pickDryAnimalTarget3D(cx, cz, rad, st) {
  for (let tries = 0; tries < 8; tries++) {
    const a = actorRand3D(st) * Math.PI * 2;
    const r = (0.2 + 0.8 * Math.sqrt(actorRand3D(st))) * rad;
    const tx = Math.max(12, Math.min(988, cx + Math.cos(a) * r));
    const tz = Math.max(12, Math.min(988, cz + Math.sin(a) * r));
    const h = gh(tx, tz);
    if (h < WATER_Y + 0.85) continue;
    const sl = Math.hypot(gh(tx + 3, tz) - gh(tx - 3, tz), gh(tx, tz + 3) - gh(tx, tz - 3)) / 6;
    if (sl > 0.42) continue;
    if (isPointInsideBuilding3D(tx, tz, 1.8)) continue;
    return [tx, tz];
  }
  if (pushOutOfObstacles3D(cx, cz, 2.0, null, _tmpObs)) return [_tmpObs.x, _tmpObs.z];
  return [cx, cz];
}

let HERD_COATS3D = null;
const HERD_KINDS = ['cow', 'sheep', 'goat', 'pig'], HERD_LIE = { cow: 1.25, sheep: 0.62, goat: 1.05, pig: 0.66 };
function updateHerdsActors3D(W0, now, dt, season) {
  if (!BEASTS3.set.size) return;
  ensureActorStores3D(W0);
  const T = THREE;
  const winter = season === 0, autumn = season === 3;
  const nightRest = typeof dayWatch !== 'undefined' && dayWatch && typeof dailyNight !== 'undefined' && dailyNight > 0.35;

  // the painted coat is the common one; the tint makes one animal paler or darker than the next
  const coats = HERD_COATS3D || (HERD_COATS3D = { cow: [0xffffff, 0xd8ccc0, 0x9c9088, 0xf4ece0], sheep: [0xffffff, 0xf2ece2, 0xa89c92, 0xfaf6ee], goat: [0xffffff, 0xd4c8ba, 0x9c9086, 0xf0eae0], pig: [0xffffff, 0xccbeb4, 0xecdcd0, 0x9c8e86] });
  for (const k of HERD_KINDS) if (typeof coats[k][0] === 'number') coats[k] = coats[k].map(c => new T.Color(c));
  beastsBegin3D(HERD_KINDS);

  for (const g of W0.groups) {
    if (!g.home) continue;
    const lv = typeof SIM.livestockView === 'function' ? SIM.livestockView(W0, g) : null;
    const animals = lv ? lv.animals : { goat: g.goats || 0, sheep: 0, cow: 0, pig: 0 };
    const pasture = lv ? lv.pasture : g.pasture;
    const pigRange = lv ? lv.pigRange : g.pigRange;
    const huddle = winter || nightRest;

    const specs = [
      { kind: 'cow', kIdx: 1, n: animals.cow || 0, cap: 8, at: huddle ? g.home : pasture, ox: -8, oz: -5, sc: 1.05, spd: 2.3 },
      { kind: 'sheep', kIdx: 2, n: animals.sheep || 0, cap: 12, at: huddle ? g.home : pasture, ox: 8, oz: -4, sc: 0.96, spd: 2.9 },
      { kind: 'goat', kIdx: 3, n: animals.goat || 0, cap: 10, at: huddle ? g.home : pasture, ox: 0, oz: 7, sc: 0.92, spd: 3.2 },
      { kind: 'pig', kIdx: 4, n: animals.pig || 0, cap: 8, at: autumn && pigRange && !nightRest ? pigRange : (huddle ? g.home : pasture || g.home), ox: 0, oz: 0, sc: 0.86, spd: 2.7 }
    ];

    for (const sp of specs) {
      if (sp.n < 0.5 || !sp.at) continue;
      const k = Math.min(sp.cap, Math.max(1, Math.ceil(sp.n / (sp.kind === 'cow' ? 1.5 : 2.2))));
      const cx = sp.at.x + (huddle ? sp.ox * 1.35 : sp.ox), cz = sp.at.y + (huddle ? sp.oz * 1.35 : sp.oz);
      const radMax = huddle ? 15 : 18;

      for (let i = 0; i < k; i++) {
        const key = `${g.id}:${sp.kind}:${i}`;
        const sid = (g.id * 97 + sp.kIdx * 31 + i * 17) & 1023;
        let act = V3.herdActors.get(key);
        if (!act) {
          const st = { s: ((g.id * 73856093) ^ (sp.kIdx * 19349663) ^ ((i + 1) * 83492791)) >>> 0 };
          const [ix, iz] = pickDryAnimalTarget3D(cx, cz, radMax, st);
          const initRoll = actorRand3D(st);
          const initState = nightRest ? 'rest' : initRoll < 0.55 ? 'graze' : initRoll < 0.78 ? 'rest' : 'walk';
          const [tx, tz] = initState === 'walk' ? pickDryAnimalTarget3D(cx, cz, radMax, st) : [ix, iz];
          act = {
            x: ix, z: iz, tx, tz,
            yaw: actorRand3D(st) * Math.PI * 2 - Math.PI,
            state: initState,
            timer: 2.5 + actorRand3D(st) * 6.5,
            stride: actorRand3D(st) * 6.28,
            pitch: initState === 'graze' ? 0.25 : 0,
            restMix: initState === 'rest' ? 1 : 0,
            st, lastSeen: now
          };
          V3.herdActors.set(key, act);
        }
        act.lastSeen = now;

        // If herd anchor shifted (season/night transition), walk there smoothly if near, else relocate cleanly
        const distAnchor = Math.hypot(act.x - cx, act.z - cz);
        if (distAnchor > radMax + 58) {
          const [nx, nz] = pickDryAnimalTarget3D(cx, cz, radMax, act.st);
          act.x = nx; act.z = nz; act.tx = nx; act.tz = nz;
        } else if (distAnchor > radMax + 6 && act.state !== 'walk') {
          const [nx, nz] = pickDryAnimalTarget3D(cx, cz, radMax * 0.8, act.st);
          act.tx = nx; act.tz = nz; act.state = 'walk'; act.timer = 6.0;
        }

        if (!reduce && dt > 0) {
          act.timer -= dt;
          if (nightRest && act.state !== 'rest' && distAnchor <= radMax + 6) {
            act.state = 'rest'; act.timer = 8.0;
          } else if (act.timer <= 0) {
            const roll = actorRand3D(act.st);
            if (nightRest) {
              act.state = 'rest'; act.timer = 6 + actorRand3D(act.st) * 6;
            } else if (roll < 0.44) {
              act.state = 'graze'; act.timer = 4.5 + actorRand3D(act.st) * 5.5;
            } else if (roll < 0.78) {
              const [nx, nz] = pickDryAnimalTarget3D(cx, cz, radMax, act.st);
              act.tx = nx; act.tz = nz;
              act.state = 'walk'; act.timer = 4.0 + actorRand3D(act.st) * 5.0;
            } else if (roll < 0.90) {
              act.state = 'rest'; act.timer = 5.5 + actorRand3D(act.st) * 6.5;
            } else {
              act.state = 'alert'; act.timer = 2.0 + actorRand3D(act.st) * 2.5;
            }
          }

          if (act.state === 'walk') {
            const dx = act.tx - act.x, dz = act.tz - act.z, d = Math.hypot(dx, dz);
            if (d < 0.75) {
              act.state = 'graze'; act.timer = 4.0 + actorRand3D(act.st) * 4.5;
            } else {
              const step = Math.min(d, sp.spd * dt);
              const nx = act.x + (dx / d) * step, nz = act.z + (dz / d) * step;
              if (gh(nx, nz) >= WATER_Y + 0.70) {
                act.x = nx; act.z = nz;
              } else {
                const [altX, altZ] = pickDryAnimalTarget3D(cx, cz, radMax * 0.75, act.st);
                act.tx = altX; act.tz = altZ;
              }
              if (pushOutOfObstacles3D(act.x, act.z, 1.65, null, _tmpObs)) {
                act.x = _tmpObs.x; act.z = _tmpObs.z;
              }
              act.yaw = lerpAngle3D(act.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 4.5));
              act.stride += dt * (sp.kind === 'cow' ? 5.0 : 6.4);
            }
          } else if (act.state === 'alert') {
            act.yaw = angleWrap3D(act.yaw + Math.sin(now * 0.0014 + sid) * 0.35 * dt);
          }

          const targetPitch = act.state === 'graze' ? (0.25 + Math.sin(now * 0.0042 + sid) * 0.045) : 0;
          const targetRest = act.state === 'rest' ? 1 : 0;
          act.pitch += (targetPitch - act.pitch) * (1 - Math.exp(-dt * 5.0));
          act.restMix += (targetRest - act.restMix) * (1 - Math.exp(-dt * 4.0));
        }

        // One existing herd representative per owned species rests at the hero's home.
        // Leave its roaming state and the village herd count alone.
        const stall = huddle && i === 0 && V3.yardDetail?.g === g && V3.yardDetail.stalls?.[sp.kind];
        const ax = stall ? stall[0] : act.x, az = stall ? stall[1] : act.z;
        const gy = Math.max(WATER_Y + 0.65, gh(ax, az));
        const moving = !stall && !reduce && act.state === 'walk';
        const yOff = moving ? Math.abs(Math.sin(act.stride)) * 0.06 : 0;
        const roll = moving ? Math.sin(act.stride) * 0.022 : 0;
        const s = sp.sc * (0.92 + (sid % 5) * 0.04), step = moving ? 0.42 : 0;
        act.step = (act.step || 0) + (step - (act.step || 0)) * (1 - Math.exp(-Math.max(dt, 0) * 6));
        putBeast3D(sp.kind, ax, gy + yOff, az, s, act.yaw, coats[sp.kind][sid % 4], act.stride, act.step, act.pitch / 0.27, act.restMix * HERD_LIE[sp.kind], 0, roll);
      }
    }
  }
  beastsEnd3D(HERD_KINDS);
}

/* ---------- 4. Stateful Wild Forest Deer (smooth fleeing into forest cover, ZERO oscillation!) ---------- */
let DEER_COATS3D = null;
function updateDeerActors3D(W0, now, dt, lod) {
  ensureActorStores3D(W0);
  let dr = 0;
  const kinds = ['deer', 'doe']; beastsBegin3D(kinds);
  if (lod < 1) { beastsEnd3D(kinds); return 0; }

  const deerCol = DEER_COATS3D || (DEER_COATS3D = [0xffffff, 0xe6d2bc, 0xf6e4d0].map(c => new THREE.Color(c)));
  for (const nd of W0.nodes || []) {
    if (nd.kind === 'fish') continue;
    const nn = nd.amt / nd.cap > 0.65 ? 3 : nd.amt / nd.cap > 0.3 ? 2 : 1;
    for (let i = 0; i < nn && dr < 90; i++) {
      const key = `${nd.id}:${i}`;
      const sid = (nd.id * 43 + i * 19) & 1023;
      let act = V3.deerActors.get(key);
      if (!act) {
        const st = { s: ((nd.id * 2654435761) ^ ((i + 1) * 1597334677)) >>> 0 };
        const [ix, iz] = pickDryAnimalTarget3D(nd.x, nd.y, 24, st);
        const initState = actorRand3D(st) < 0.60 ? 'graze' : 'alert';
        act = {
          x: ix, z: iz, tx: ix, tz: iz,
          yaw: actorRand3D(st) * Math.PI * 2 - Math.PI,
          state: initState,
          timer: 2.5 + actorRand3D(st) * 5.0,
          stride: actorRand3D(st) * 6.28,
          pitch: initState === 'graze' ? 0.27 : 0,
          fleeCD: 0,
          st, lastSeen: now
        };
        V3.deerActors.set(key, act);
      }
      act.lastSeen = now;

      if (!reduce && dt > 0) {
        act.timer -= dt;
        act.fleeCD = Math.max(0, act.fleeCD - dt);

        // Check if any villager approaches close — trigger smooth velocity-based fleeing!
        if (act.state !== 'flee' && act.fleeCD <= 0) {
          for (let k = 0; k < W0.agents.length && k < 160; k += 2) {
            const ag = W0.agents[k];
            const aPos = V3.actors.get(ag.id) || D.get(ag.id);
            if (!aPos) continue;
            const ax = aPos.x, az = aPos.z !== undefined ? aPos.z : aPos.y;
            const ddx = act.x - ax, ddz = act.z - az, dd = Math.hypot(ddx, ddz);
            if (dd < 20 && dd > 0.3) {
              const ux = ddx / dd, uz = ddz / dd;
              const fleeDist = 26 + actorRand3D(act.st) * 12;
              let fx = Math.max(15, Math.min(985, act.x + ux * fleeDist));
              let fz = Math.max(15, Math.min(985, act.z + uz * fleeDist));
              if (gh(fx, fz) < WATER_Y + 0.9 || isPointInsideBuilding3D(fx, fz, 2.0)) {
                [fx, fz] = pickDryAnimalTarget3D(nd.x, nd.y, 30, act.st);
              }
              act.tx = fx; act.tz = fz;
              act.state = 'flee';
              act.timer = 3.2 + actorRand3D(act.st) * 1.4;
              act.fleeCD = 5.5;
              break;
            }
          }
        }

        if (act.timer <= 0) {
          const distHome = Math.hypot(act.x - nd.x, act.z - nd.y);
          if (act.state === 'flee') {
            act.state = 'alert'; act.timer = 2.5 + actorRand3D(act.st) * 2.5;
          } else if (distHome > 34) {
            const [nx, nz] = pickDryAnimalTarget3D(nd.x, nd.y, 20, act.st);
            act.tx = nx; act.tz = nz; act.state = 'walk'; act.timer = 5.5;
          } else {
            const roll = actorRand3D(act.st);
            if (roll < 0.48) {
              act.state = 'graze'; act.timer = 4.0 + actorRand3D(act.st) * 5.0;
            } else if (roll < 0.80) {
              const [nx, nz] = pickDryAnimalTarget3D(nd.x, nd.y, 26, act.st);
              act.tx = nx; act.tz = nz; act.state = 'walk'; act.timer = 4.0 + actorRand3D(act.st) * 4.5;
            } else {
              act.state = 'alert'; act.timer = 2.2 + actorRand3D(act.st) * 2.6;
            }
          }
        }

        if (act.state === 'walk' || act.state === 'flee') {
          const dx = act.tx - act.x, dz = act.tz - act.z, d = Math.hypot(dx, dz);
          if (d < 1.0) {
            act.state = act.state === 'flee' ? 'alert' : 'graze';
            act.timer = 2.8 + actorRand3D(act.st) * 3.5;
          } else {
            const spd = act.state === 'flee' ? 10.5 : 3.4;
            const step = Math.min(d, spd * dt);
            const nx = act.x + (dx / d) * step, nz = act.z + (dz / d) * step;
            if (gh(nx, nz) >= WATER_Y + 0.75) {
              act.x = nx; act.z = nz;
            } else {
              const [altX, altZ] = pickDryAnimalTarget3D(nd.x, nd.y, 24, act.st);
              act.tx = altX; act.tz = altZ;
            }
            if (pushOutOfObstacles3D(act.x, act.z, 1.8, null, _tmpObs)) {
              act.x = _tmpObs.x; act.z = _tmpObs.z;
            }
            act.yaw = lerpAngle3D(act.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * (act.state === 'flee' ? 9.0 : 5.0)));
            act.stride += dt * (act.state === 'flee' ? 11.5 : 6.5);
          }
        } else if (act.state === 'alert') {
          act.yaw = angleWrap3D(act.yaw + Math.sin(now * 0.0015 + sid) * 0.42 * dt);
        }

        const targetPitch = act.state === 'graze' ? (0.28 + Math.sin(now * 0.0045 + sid) * 0.045) : 0;
        act.pitch += (targetPitch - act.pitch) * (1 - Math.exp(-dt * 5.5));
      }

      const y = Math.max(WATER_Y + 0.75, gh(act.x, act.z));
      const fleeing = !reduce && act.state === 'flee';
      const moving = fleeing || (!reduce && act.state === 'walk');
      const yOff = moving ? Math.abs(Math.sin(act.stride)) * (fleeing ? 0.42 : 0.07) : 0;
      const roll = moving ? Math.sin(act.stride) * 0.02 : 0, rock = fleeing ? Math.sin(act.stride + 0.8) * 0.13 : 0;
      const sc = (i === 0 ? 0.96 : 0.88) + (sid % 4) * 0.03, step = fleeing ? 0.85 : moving ? 0.46 : 0;
      act.step = (act.step || 0) + (step - (act.step || 0)) * (1 - Math.exp(-Math.max(dt, 0) * 6));
      // the first of a herd is a stag; a frightened one holds its head high
      if ((WTN.on || SEA.on || STG.on) && WTN.cam && WTN.cam.d < 80 && Math.hypot(act.x - WTN.cam.x, act.z - WTN.cam.z) < 48) continue; // a scene is being played here: the deer keep away
      putBeast3D(i === 0 ? 'deer' : 'doe', act.x, y + yOff, act.z, sc, act.yaw, deerCol[sid % 3], act.stride, act.step, fleeing ? -0.10 : act.pitch / 0.30, 0, rock, roll);
      dr++;
    }
  }
  beastsEnd3D(kinds);
  return dr;
}

function pruneActors3D(now) {
  if (!V3._lastPrune) V3._lastPrune = now;
  if (now - V3._lastPrune < 3000) return;
  V3._lastPrune = now;
  const cutoff = now - 3500;
  for (const map of [V3.actors, V3.kidActors, V3.herdActors, V3.deerActors]) {
    if (!map) continue;
    for (const [k, v] of map) if (v.lastSeen < cutoff) map.delete(k);
  }
}
