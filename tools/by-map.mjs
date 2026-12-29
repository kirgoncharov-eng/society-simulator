// How a player builds since Фаза А: «Строить», a kind, a spot on the map (src/ui/49-raise.js). The checks do the same:
// the kind the village asks for first (or `want`), the spot the page suggests. null: nothing can be raised now.
export function mapOrder(SIM, S, want = null, put = {}) {
  const V = SIM.heroRaise(S), c = V && V.common; if (!c || c.order) return null;
  const l = c.kinds.filter(x => !x.no && (!want || [].concat(want).includes(x.k))).sort((p, q) => !!q.ask - !!p.ask);
  for (const x of l) { const p = SIM.raiseSpot(S, x.k, true); if (p) return { by: S.hero.id, op: 'start', common: true, k: x.k, x: p.x, y: p.y, ang: Math.round((p.angle || 0) * 1000) / 1000, ...put }; }
  return null;
}
