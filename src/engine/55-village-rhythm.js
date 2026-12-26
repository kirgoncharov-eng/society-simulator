/* Ч3. The village at two scales. Only observed plans, never the world's clock,
   production, tracked crossings or orders. A day in overview has one main stop
   per local worker. Only settled moments can be shown, never a future visit. */
const EARLY_WORK = new Set(['herd', 'hay', 'wood', 'farm', 'water', 'gather']);
const SHOP_WORK = new Set(['craft', 'lead', 'pray', 'trade', 'forgeIron', 'firePots', 'boilSalt', 'smeltIron']);

// Leave half the shift (at least two hours if available) intact. The journey
// still takes exactly the same time in either direction. A family shares a
// habitual offset, with individual variation and a smaller day-to-day shift.
function staggerVillageDay(S, plans) {
  const wet = ['rain', 'storm'].includes(S.weather?.kind);
  const winter = seasonOf(S.tick, S.climate) === 0;
  for (const [id, p] of plans) {
    if (!p.localShift || !p.route || p.leave == null || p.workSegments || p.mapFishing ||
        p.fishing || p.sea || p.blocked || id === S.hero?.id || p.kind === 'rite') continue;
    const span = p.leave - p.arrive;
    if (span <= 120) continue;
    const family = lifeHash(p.home, 0, 30), own = lifeHash(id, 0, 31);
    const offset = EARLY_WORK.has(p.kind) ? 0 : SHOP_WORK.has(p.kind) ? 70 : 30;
    const start = offset + 42 * family + 34 * own + 14 * lifeHash(id, S.tick, 32) + (wet ? 18 : 0);
    const end = 14 * family + 75 * lifeHash(id, 0, 33) + 20 * lifeHash(id, S.tick, 34) + (wet ? 25 : 0);
    const scale = Math.min(winter ? 0.65 : 1, Math.min(span - 120, span / 2) / (start + end));
    const later = Math.floor(start * scale), earlier = Math.floor(end * scale);
    p.depart += later; p.arrive += later;
    p.leave -= earlier; p.finish -= earlier;
  }
}

// A representative stop, not an additional trip. Return null for continuous
// travel, ceremonies, an order or a gathering that needs the exact clock.
function villageMoment(plan, id, day, minute) {
  if (plan && plan.kind === 'rite' && plan.rite === 'raising' && plan.route) return { x: plan.destination.x, y: plan.destination.y, minute: plan.arrive, doing: 'raising', pose: 'stand' }; // the toloka is a day's stop, not a dash
  if (!plan || plan.kind === 'rite' || (LIFE_TRIPS.has(plan.kind) && plan.kind !== 'delivery') || plan.sea ||
      plan.workSegments || plan.mapFishing || plan.dayWork || plan.legs || plan.segments ||
      plan.custom || plan.kind === 'carried' || (plan.route && plan.leave == null)) return null;
  const visits = plan.visits || [];
  const own = visits.find(v => v.kind === 'raise' || v.kind === 'fair' || v.kind === 'crowd'); // «Строю сам»: his own work is what his day is about
  if (own) { const at = { minute: Math.min(own.at + 1, own.back) }; routinePosition(plan, at.minute, at); at.doing = own.kind; at.pose = 'stand'; return at; }
  const seed = plan.with ?? (plan.kid ? plan.kid.born * 31 + (plan.kid.mother || 0) : id);
  // Don't send everyone home at midnight. Until today's stop, the caller
  // keeps the last observed place or the opening position on a fresh load.
  const work = plan.route && plan.kind !== 'home' && plan.leave > plan.arrive;
  let at = work ? plan.arrive : 0;
  let chosen = false;
  for (const v of visits) {
    if (v.at > minute) break;
    if (v.kind === 'thing' && minute <= v.back) return null;
    if (v.kind === 'thing' || v.kind === 'meal' || v.kind === 'bath') continue;
    // A stable preference keeps regulars at a well or gate recognisable.
    if (work && (v.at < plan.arrive || lifeHash(seed, Math.floor(day / 12), 35) > 0.16)) continue;
    if (v.at < minute && (v.kind === 'play' || !chosen)) { at = Math.min(v.at + 1, v.back); chosen = true; }
  }
  if (minute < at) return { pending: true };
  const point = { minute: at };
  routinePosition(plan, at, point);
  point.doing = routineDoing(plan, at);
  point.pose = LIFE_POSE[point.doing] || 'stand';
  return point;
}
