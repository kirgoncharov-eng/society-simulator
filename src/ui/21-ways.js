/* ---------- Л6: meaning of roads on 2D/3D maps, hover inspector, village cards, Lore & chronicle icons ---------- */
// Reads Codex's L5 trails (SIM.trailView) and Claude's L6 ways (SIM.wayView). Pure view layer — never mutates S.

const ROAD_SVG = uiIcon('road', 'ev-road-ico');
const PILGRIM_SVG = uiIcon('pilgrim', 'way-ico-inline');

function plRaz(n) {
  const m10 = n % 10, m100 = n % 100;
  return m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'раза' : 'раз';
}

function wayStyleKind(w) {
  if (w.robbers >= 3) return 'robber';
  if (w.paved) return 'paved';
  return w.kind || 'trade';
}

function wayPriority(w) {
  if (w.robbers >= 3) return 50;
  if (w.paved) return 40;
  let p = w.kind === 'pilgrim' ? 30 : w.kind === 'trade' ? 20 : 10;
  if (w.place) p += 6;
  return p;
}

function wayStateSig(W0) {
  const ws = W0 && W0.ways;
  if (!ws || !ws.length) return '0';
  let h = ws.length;
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i];
    h = ((h * 31) ^ (w.a * 17 + (w.b || 0) * 7 + (w.paved ? 1024 : 0) + (w.robbers || 0) * 64 + (w.place ? 2048 : 0) + (w.ware === 'salt' ? 4096 : w.ware === 'iron' ? 8192 : 0) + (w.uses || 0))) | 0;
  }
  return `${ws.length}:${h}`;
}

function polylineLen(pts) {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return l;
}

function cumLengths(pts) {
  const c = new Float32Array(pts.length);
  for (let i = 1; i < pts.length; i++) c[i] = c[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return c;
}

function pointSegDist2(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, d2 = dx * dx + dy * dy;
  if (!d2) return { d2: (px - ax) * (px - ax) + (py - ay) * (py - ay), t: 0 };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / d2));
  const rx = px - (ax + dx * t), ry = py - (ay + dy * t);
  return { d2: rx * rx + ry * ry, t };
}

function projOnPolyline(pts, cum, x, y) {
  let bestD2 = Infinity, bestS = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const r = pointSegDist2(x, y, a.x, a.y, b.x, b.y);
    if (r.d2 < bestD2) {
      bestD2 = r.d2;
      bestS = cum[i - 1] + r.t * (cum[i] - cum[i - 1]);
    }
  }
  return { s: bestS, d: Math.sqrt(bestD2) };
}

function smoothPolyline(pts) {
  if (!pts || pts.length < 3) return pts || [];
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    out.push({ x: (a.x + b.x * 2 + c.x) * 0.25, y: (a.y + b.y * 2 + c.y) * 0.25 });
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function pointAtArc(pts, cum, s) {
  const n = pts.length;
  if (!n) return { x: 500, y: 500, dx: 1, dy: 0 };
  if (n === 1) return { x: pts[0].x, y: pts[0].y, dx: 1, dy: 0 };
  const total = cum[n - 1];
  const target = Math.max(0, Math.min(total, s));
  let lo = 0, hi = n - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cum[mid] <= target) lo = mid; else hi = mid - 1;
  }
  const a = pts[lo], b = pts[lo + 1], seg = cum[lo + 1] - cum[lo];
  const t = seg > 1e-4 ? (target - cum[lo]) / seg : 0;
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
  return { x: a.x + dx * t, y: a.y + dy * t, dx: dx / l, dy: dy / l };
}

// Assemble the longest connected chain of L5 trail segments along w.pts (DAG ordered by projection along w.pts)
function buildLongestTrailChain(w, trailById) {
  const segs = [];
  for (const tid of w.trails || []) {
    const t = trailById.get(tid);
    if (t && t.pts && t.pts.length >= 2) segs.push(t);
  }
  const wPts = w.pts && w.pts.length >= 2 ? w.pts : [];
  if (!segs.length) {
    const chain = wPts.length >= 2 ? smoothPolyline(wPts) : [];
    return { chain, extraSegs: [], fromTrails: false };
  }
  const wCum = wPts.length >= 2 ? cumLengths(wPts) : null;
  const nodeKey = p => `${Math.round(p.x * 0.5)},${Math.round(p.y * 0.5)}`;
  const nodes = new Map();
  const getNode = p => {
    const k = nodeKey(p);
    let nd = nodes.get(k);
    if (!nd) {
      const pr = wCum ? projOnPolyline(wPts, wCum, p.x, p.y) : { s: p.x + p.y, d: 0 };
      nd = { k, x: p.x, y: p.y, s: pr.s, d: pr.d, out: [] };
      nodes.set(k, nd);
    }
    return nd;
  };
  let bestSingle = null, bestSingleLen = 0;
  const nearSegs = [];
  for (const t of segs) {
    const len = polylineLen(t.pts);
    if (len > bestSingleLen) { bestSingleLen = len; bestSingle = t; }
    const p0 = t.pts[0], p1 = t.pts[t.pts.length - 1];
    const u = getNode(p0), v = getNode(p1);
    const mid = t.pts[t.pts.length >> 1];
    const midPr = wCum ? projOnPolyline(wPts, wCum, mid.x, mid.y) : { s: 0, d: 0 };
    if (midPr.d <= 15) nearSegs.push(t);
    const qual = (t.trace ? 0.55 : t.level === 'road' ? 1.25 : t.level === 'track' ? 1.1 : 1.0) / (1 + midPr.d / 26);
    if (u === v) continue;
    const ds = v.s - u.s;
    if (ds > 0.5) u.out.push({ to: v, t, rev: false, len, score: len * qual });
    else if (ds < -0.5) v.out.push({ to: u, t, rev: true, len, score: len * qual });
  }
  const sorted = [...nodes.values()].sort((a, b) => a.s - b.s);
  // Bridge tiny gaps (<= 14 world units, e.g. at a ford, bridge or field edge) between consecutive trail nodes along w.pts
  for (let i = 0; i < sorted.length; i++) {
    const u = sorted[i];
    if (u.out.length) continue;
    let bestV = null, bestGap = 14;
    for (let j = i + 1; j < sorted.length; j++) {
      const v = sorted[j];
      if (v.s - u.s > 24) break;
      const gap = Math.hypot(v.x - u.x, v.y - u.y);
      if (gap < bestGap && v.s > u.s + 0.5) { bestGap = gap; bestV = v; }
    }
    if (bestV) u.out.push({ to: bestV, t: null, rev: false, len: bestGap, score: bestGap * 0.45 });
  }
  const dp = new Map();
  for (const nd of sorted) dp.set(nd, { score: 0, len: 0, prev: null, edge: null });
  let bestEnd = null, bestScore = 0;
  for (const nd of sorted) {
    const cur = dp.get(nd);
    for (const e of nd.out) {
      const ns = cur.score + e.score, nl = cur.len + e.len;
      const dst = dp.get(e.to);
      if (ns > dst.score) {
        dst.score = ns; dst.len = nl; dst.prev = nd; dst.edge = e;
        if (ns > bestScore) { bestScore = ns; bestEnd = e.to; }
      }
    }
  }
  const chain = [];
  const usedIds = new Set();
  if (bestEnd && dp.get(bestEnd).len >= bestSingleLen * 0.9) {
    const edges = [];
    let cur = bestEnd;
    while (cur) {
      const st = dp.get(cur);
      if (!st || !st.edge) break;
      edges.push(st.edge);
      cur = st.prev;
    }
    edges.reverse();
    for (const e of edges) {
      if (!e.t) {
        // bridged gap: connect directly to destination node
        chain.push({ x: e.to.x, y: e.to.y });
        continue;
      }
      usedIds.add(e.t.id);
      const pts = e.rev ? e.t.pts.slice().reverse() : e.t.pts;
      for (let i = 0; i < pts.length; i++) {
        if (i === 0 && chain.length && Math.hypot(chain[chain.length - 1].x - pts[0].x, chain[chain.length - 1].y - pts[0].y) < 3) continue;
        chain.push(pts[i]);
      }
    }
  } else if (bestSingle) {
    usedIds.add(bestSingle.id);
    for (const p of bestSingle.pts) chain.push(p);
  }
  const chainLen = polylineLen(chain);
  const wPtsLen = wPts.length >= 2 ? polylineLen(wPts) : 0;
  if (chain.length < 2 || chainLen < 12 || ((w.paved || w.robbers >= 3) && wPtsLen > 40 && chainLen < wPtsLen * 0.45)) {
    const fb = wPts.length >= 2 ? smoothPolyline(wPts) : chain;
    return { chain: fb, extraSegs: nearSegs, fromTrails: false };
  }
  const extraSegs = nearSegs.filter(t => !usedIds.has(t.id));
  return { chain, extraSegs, fromTrails: true };
}

function addPolylineToPath(path, pts) {
  if (!pts || pts.length < 2) return;
  path.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) path.lineTo(pts[i].x, pts[i].y);
}

function ptsBBox(pts) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

const WAY_CACHE = new Map();
function getWayCache(W0) {
  if (!W0) return null;
  const sig = `${W0.seed}|${W0.trailV || 0}|${wayStateSig(W0)}`;
  const hit = WAY_CACHE.get(sig);
  if (hit) return hit;

  const tv = typeof SIM.trailView === 'function' ? SIM.trailView(W0) : { version: 0, trails: [] };
  const trails = tv.trails || [];
  const waysRaw = typeof SIM.wayView === 'function' ? SIM.wayView(W0) : [];

  const trailById = new Map();
  const pTrace = new Path2D(), pPath = new Path2D(), pTrack = new Path2D(), pRoad = new Path2D();
  for (const t of trails) {
    trailById.set(t.id, t);
    if (!t.pts || t.pts.length < 2) continue;
    if (t.trace) addPolylineToPath(pTrace, t.pts);
    else if (t.level === 'road') addPolylineToPath(pRoad, t.pts);
    else if (t.level === 'track') addPolylineToPath(pTrack, t.pts);
    else addPolylineToPath(pPath, t.pts);
  }

  const ovTribute = new Path2D(), ovTrade = new Path2D(), ovPilgrim = new Path2D(), ovPaved = new Path2D(), ovRobber = new Path2D(), ovSalt = new Path2D(), ovIron = new Path2D();
  const trailToWays = new Map();
  const ways = [];

  for (const w of waysRaw) {
    const styleKind = wayStyleKind(w);
    const priority = wayPriority(w);
    const { chain, extraSegs, fromTrails } = buildLongestTrailChain(w, trailById);
    const smooth = smoothPolyline(smoothPolyline(chain));
    const smoothCum = cumLengths(smooth);
    const smoothLen = smoothCum.length ? smoothCum[smoothCum.length - 1] : 0;
    const mid = pointAtArc(smooth, smoothCum, smoothLen * 0.5);
    const bbox = smooth.length ? ptsBBox(smooth) : { minX: 0, minY: 0, maxX: 0, maxY: 0 };

    const roadPath = new Path2D();
    addPolylineToPath(roadPath, chain);
    const wayPtsLen = w.pts && w.pts.length >= 2 ? polylineLen(w.pts) : 0;
    if (styleKind === 'paved' || styleKind === 'robber') {
      // Ensure paved lord's roads and robber roads read continuously even across trail forks/gaps
      for (const seg of extraSegs) addPolylineToPath(roadPath, seg.pts);
      if (smoothLen < wayPtsLen * 0.65 && w.pts && w.pts.length >= 2) {
        addPolylineToPath(roadPath, smoothPolyline(w.pts));
      }
    }

    const targetOv = styleKind === 'robber' ? ovRobber : styleKind === 'paved' ? ovPaved : styleKind === 'pilgrim' ? ovPilgrim : styleKind === 'tribute' ? ovTribute : ovTrade;
    addPolylineToPath(targetOv, chain);
    if (w.ware === 'salt') addPolylineToPath(ovSalt, chain);
    else if (w.ware === 'iron') addPolylineToPath(ovIron, chain);
    if (styleKind === 'paved' || styleKind === 'robber') {
      for (const seg of extraSegs) addPolylineToPath(targetOv, seg.pts);
      if (smoothLen < wayPtsLen * 0.65 && w.pts && w.pts.length >= 2) {
        addPolylineToPath(targetOv, smoothPolyline(w.pts));
      }
    }

    const item = { w, styleKind, priority, chain, smooth, smoothCum, smoothLen, mid, bbox, roadPath, fromTrails };
    ways.push(item);

    for (const tid of w.trails || []) {
      let arr = trailToWays.get(tid);
      if (!arr) { arr = []; trailToWays.set(tid, arr); }
      arr.push(item);
    }
  }

  ways.sort((a, b) => b.priority - a.priority || (b.w.uses || 0) - (a.w.uses || 0) || b.smoothLen - a.smoothLen);

  const hoverSegs = [];
  for (const [tid, list] of trailToWays) {
    const t = trailById.get(tid);
    if (!t || !t.pts || t.pts.length < 2) continue;
    list.sort((a, b) => b.priority - a.priority || (b.w.uses || 0) - (a.w.uses || 0));
    const bb = ptsBBox(t.pts);
    hoverSegs.push({ id: tid, pts: t.pts, ways: list, minX: bb.minX, minY: bb.minY, maxX: bb.maxX, maxY: bb.maxY });
  }
  // Fallback hover segments for ways without trails or for continuous paved/robber stretches
  for (const item of ways) {
    if (item.chain.length < 2) continue;
    if ((item.w.trails && item.w.trails.length) && item.styleKind !== 'paved' && item.styleKind !== 'robber') continue;
    const bb = ptsBBox(item.chain);
    hoverSegs.push({ id: `w:${item.w.id}`, pts: item.chain, ways: [item], minX: bb.minX, minY: bb.minY, maxX: bb.maxX, maxY: bb.maxY, fallback: true });
  }

  const entry = {
    hasTrails: trails.length > 0,
    hasWays: ways.length > 0,
    pTrace, pPath, pTrack, pRoad,
    ovTribute, ovTrade, ovPilgrim, ovPaved, ovRobber, ovSalt, ovIron,
    ways,
    byId: new Map(ways.map(x => [x.w.id, x])),
    hoverSegs
  };
  if (WAY_CACHE.size >= 4) WAY_CACHE.delete(WAY_CACHE.keys().next().value);
  WAY_CACHE.set(sig, entry);
  return entry;
}

/* ---------- 2D & 3D-texture rendering of L5 trails + L6 road overlays ---------- */
function drawTrailsAndWays(c, W0, k = 1, isMain = false) {
  const cache = getWayCache(W0);
  if (!cache || (!cache.hasTrails && !cache.hasWays)) return false;

  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // 1. Base L5 trails (from Codex's SIM.trailView)
  if (cache.hasTrails) {
    // Old overgrown trace
    c.setLineDash([3 * k, 3 * k]);
    c.strokeStyle = C.dark ? 'rgba(132,115,88,.34)' : 'rgba(138,116,84,.36)';
    c.lineWidth = 1.15 * k;
    c.stroke(cache.pTrace);
    c.setLineDash([]);

    // Footpath
    c.strokeStyle = C.dark ? 'rgba(146,125,92,.54)' : 'rgba(164,132,88,.58)';
    c.lineWidth = 1.65 * k;
    c.stroke(cache.pPath);

    // Track
    c.strokeStyle = C.dark ? 'rgba(162,138,98,.74)' : 'rgba(154,118,70,.76)';
    c.lineWidth = 2.85 * k;
    c.stroke(cache.pTrack);

    // Well-worn road: subtle dark edge + lighter ochre surface
    c.strokeStyle = C.dark ? 'rgba(72,58,40,.55)' : 'rgba(110,82,46,.42)';
    c.lineWidth = 5.4 * k;
    c.stroke(cache.pRoad);
    c.strokeStyle = C.dark ? 'rgba(182,154,110,.88)' : 'rgba(166,128,76,.88)';
    c.lineWidth = 4.0 * k;
    c.stroke(cache.pRoad);
  }

  // 2. L6 road meaning overlays. Живой мир: on the plain map a road is packed earth; its meaning (trade, pilgrims,
  // tribute, robbers, salt and iron) is coloured only under the lenses that ask about it, so nothing glows for no reason
  const meaning = typeof mapLens === 'undefined' || mapLens === 'trade' || mapLens === 'realm' || mapLens === 'bonds';
  if (cache.hasWays && !meaning) {
    c.strokeStyle = C.dark ? 'rgba(150,126,92,.62)' : 'rgba(146,112,68,.62)';
    c.lineWidth = 3.0 * k;
    for (const path of [cache.ovTribute, cache.ovTrade, cache.ovPilgrim, cache.ovRobber, cache.ovSalt, cache.ovIron]) c.stroke(path);
    c.strokeStyle = C.dark ? '#7d735f' : '#a89b82';
    c.lineWidth = 3.6 * k;
    c.stroke(cache.ovPaved);
  }
  if (cache.hasWays && meaning) {
    // Tribute road (unpaved): muted, subdued tone
    c.strokeStyle = C.dark ? 'rgba(146,154,158,.46)' : 'rgba(116,118,112,.48)';
    c.lineWidth = 3.2 * k;
    c.stroke(cache.ovTribute);

    // Trade road: warm cartographic sand-ochre
    c.strokeStyle = C.dark ? 'rgba(196,164,112,.68)' : 'rgba(158,120,66,.68)';
    c.lineWidth = 3.8 * k;
    c.stroke(cache.ovTrade);

    // Pilgrim path: gentle warm golden-ochre
    c.strokeStyle = C.dark ? 'rgba(226,192,114,.62)' : 'rgba(184,142,54,.64)';
    c.lineWidth = 3.4 * k;
    c.stroke(cache.ovPilgrim);

    // Salt way (Соляной путь): crisp pale-white mineral sheen along track
    c.strokeStyle = C.dark ? 'rgba(232,238,244,.52)' : 'rgba(246,248,250,.72)';
    c.lineWidth = 3.2 * k;
    c.setLineDash([4.2 * k, 3.2 * k]);
    c.stroke(cache.ovSalt);
    c.setLineDash([]);

    // Iron way (Железный путь): dark iron-slate forged dashes along track
    c.strokeStyle = C.dark ? 'rgba(148,158,170,.72)' : 'rgba(66,74,84,.68)';
    c.lineWidth = 3.4 * k;
    c.setLineDash([3.6 * k, 2.8 * k]);
    c.stroke(cache.ovIron);
    c.setLineDash([]);

    // Paved Lord's road (господская дорога): early-medieval corduroy / fieldstone track with curb (бровка камней / гать)
    c.strokeStyle = C.dark ? 'rgba(32,28,22,.46)' : 'rgba(66,58,46,.42)';
    c.lineWidth = 6.6 * k;
    c.stroke(cache.ovPaved);
    // Stone curb blocks along edges (dashed stroke underneath crowned roadbed)
    c.setLineDash([2.2 * k, 2.0 * k]);
    c.strokeStyle = C.dark ? 'rgba(116,108,92,.85)' : 'rgba(96,89,76,.85)';
    c.lineWidth = 5.6 * k;
    c.stroke(cache.ovPaved);
    c.setLineDash([]);
    // Crowned weathered earth-stone corduroy surface
    c.strokeStyle = C.dark ? '#8d826b' : '#b2a68e';
    c.lineWidth = 3.6 * k;
    c.stroke(cache.ovPaved);
    // Corduroy / stone flagstone cross-ribs
    c.lineCap = 'butt';
    c.setLineDash([1.0 * k, 3.8 * k]);
    c.strokeStyle = C.dark ? 'rgba(62,54,42,.42)' : 'rgba(104,92,74,.40)';
    c.lineWidth = 3.0 * k;
    c.stroke(cache.ovPaved);
    c.setLineDash([]);
    c.lineCap = 'round';

    // Robber road (разбойничья тропа, robbers >= 3): unmistakable alarming crimson + hazard glow
    c.strokeStyle = C.dark ? 'rgba(232,74,64,.34)' : 'rgba(198,38,30,.28)';
    c.lineWidth = 9.4 * k;
    c.stroke(cache.ovRobber);
    c.strokeStyle = C.dark ? '#eb5a4f' : '#c42920';
    c.lineWidth = 3.8 * k;
    c.stroke(cache.ovRobber);
    c.setLineDash([3.2 * k, 4.2 * k]);
    c.strokeStyle = C.dark ? 'rgba(84,14,12,.68)' : 'rgba(255,224,216,.65)';
    c.lineWidth = 1.6 * k;
    c.stroke(cache.ovRobber);
    c.setLineDash([]);
  }

  // 3. Highlight hovered / pinned road on the active 2D map
  if (isMain && wayHover.activeId) {
    const hi = cache.byId.get(wayHover.activeId);
    if (hi) {
      c.strokeStyle = hi.styleKind === 'robber'
        ? (C.dark ? 'rgba(255,134,124,.75)' : 'rgba(210,44,34,.68)')
        : (C.dark ? 'rgba(244,210,139,.66)' : 'rgba(176,124,32,.62)');
      c.lineWidth = 7.4 * k;
      c.stroke(hi.roadPath);
    }
  }

  c.restore();
  return true;
}

/* ---------- 2D along-chain road labels (hidden until readable at current zoom) ---------- */
function drawPilgrimSign2D(c, x, y, r, col, halo) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = halo;
  c.lineWidth = r * 0.9;
  c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke();
  c.strokeStyle = col;
  c.lineWidth = Math.max(1, r * 0.34);
  c.beginPath();
  c.arc(0, 0, r, 0, 7);
  c.moveTo(0, -r * 0.65); c.lineTo(0, r * 0.65);
  c.moveTo(-r * 0.65, 0); c.lineTo(r * 0.65, 0);
  c.stroke();
  c.restore();
}

// Pick the straightest stretch of length `span` along a smoothed polyline (avoids ugly hairpin bends)
function bestLabelSpan(pts, cum, totalLen, span) {
  const slack = Math.max(0, totalLen - span);
  if (slack < 4) return { sA: 0, sB: totalLen, bend: 0 };
  const steps = slack > 40 ? 7 : 5;
  let bestStart = slack * 0.5, bestCost = Infinity;
  for (let i = 0; i < steps; i++) {
    const frac = steps === 1 ? 0.5 : 0.1 + 0.8 * (i / (steps - 1));
    const s0 = slack * frac;
    let bend = 0, prevAng = null;
    for (let j = 0; j <= 6; j++) {
      const pt = pointAtArc(pts, cum, s0 + span * (j / 6));
      const ang = Math.atan2(pt.dy, pt.dx);
      if (prevAng !== null) {
        let da = Math.abs(ang - prevAng);
        if (da > Math.PI) da = Math.PI * 2 - da;
        bend += da;
      }
      prevAng = ang;
    }
    const centerBias = Math.abs(frac - 0.5) * 0.35;
    const cost = bend + centerBias;
    if (cost < bestCost) { bestCost = cost; bestStart = s0; }
  }
  return { sA: bestStart, sB: Math.min(totalLen, bestStart + span), bend: bestCost };
}

function drawWayLabels2D(c, W0, { W, H, k, ox, oy, dpr, placed, hitPlaced }) {
  // Hide road labels at wide island overview until zoomed in enough to read them cleanly
  if (view.z < 1.15) return;
  const cache = getWayCache(W0);
  if (!cache || !cache.hasWays) return;

  c.save();
  c.lineJoin = 'round';
  c.textAlign = 'center';
  c.textBaseline = 'middle';

  let drawnCount = 0;
  const maxLabels = view.z >= 2.2 ? 16 : 10;

  for (const item of cache.ways) {
    if (drawnCount >= maxLabels) break;
    const { w, styleKind, smooth, smoothCum, smoothLen, bbox } = item;
    if (smooth.length < 2 || smoothLen < 14) continue;

    // Fast viewport cull
    if (bbox.maxX * k + ox < -40 * dpr || bbox.minX * k + ox > W + 40 * dpr ||
        bbox.maxY * k + oy < -40 * dpr || bbox.minY * k + oy > H + 40 * dpr) continue;

    const isPilgrim = w.kind === 'pilgrim' && styleKind !== 'robber';
    let font, fillCol, fontPx;
    if (styleKind === 'robber') {
      fontPx = 11 * dpr;
      font = `600 ${fontPx}px Inter, system-ui, sans-serif`;
      fillCol = C.dark ? '#ff7f73' : '#b5221a';
    } else if (styleKind === 'paved') {
      fontPx = 11.4 * dpr;
      font = `600 ${fontPx}px "Source Serif 4", Georgia, serif`;
      fillCol = C.dark ? '#f3d896' : '#583d10';
    } else if (styleKind === 'tribute') {
      fontPx = 10 * dpr;
      font = `400 ${fontPx}px Inter, system-ui, sans-serif`;
      fillCol = C.dark ? 'rgba(162,178,196,.68)' : 'rgba(92,98,94,.72)';
    } else if (isPilgrim) {
      fontPx = 10.5 * dpr;
      font = `400 ${fontPx}px Inter, system-ui, sans-serif`;
      fillCol = C.dark ? '#efd186' : '#7b5410';
    } else {
      fontPx = 10.5 * dpr;
      font = `400 ${fontPx}px Inter, system-ui, sans-serif`;
      fillCol = C.dark ? 'rgba(245,238,226,.88)' : 'rgba(29,33,31,.88)';
    }

    c.font = font;
    const text = w.name;
    const iconW = isPilgrim ? 14 * dpr : 0;
    const extraTrack = 0.45 * dpr;
    const textW = c.measureText(text).width + text.length * extraTrack + iconW;
    const screenLen = smoothLen * k;

    // Hide label until the road segment is long enough on screen to read comfortably
    const fitRatio = (styleKind === 'robber' || styleKind === 'paved') ? 0.88 : 1.04;
    if (screenLen < textW * fitRatio) continue;

    // Pick the straightest stretch along the chain for legible curved lettering
    const worldSpan = Math.min(smoothLen, textW / k);
    const { sA, sB, bend } = bestLabelSpan(smooth, smoothCum, smoothLen, worldSpan);
    if (bend > 2.4 && styleKind !== 'robber' && styleKind !== 'paved') continue;
    const pA = pointAtArc(smooth, smoothCum, sA);
    const pB = pointAtArc(smooth, smoothCum, sB);
    const rev = (pB.x < pA.x);

    // Check 6 compact local boxes along the actual text curve (avoids giant diagonal AABB false collisions)
    const padOff = (styleKind === 'paved' ? 8.0 : 6.8) * dpr;
    const localBoxes = [];
    let anyVisible = false, blocked = false;
    const halfBoxW = Math.max(10 * dpr, (textW / 12) * 0.9);
    const halfBoxH = fontPx * 0.62;
    for (let i = 0; i <= 5; i++) {
      const s = sA + (sB - sA) * (i / 5);
      const pt = pointAtArc(smooth, smoothCum, s);
      const tx = rev ? -pt.dx : pt.dx, ty = rev ? -pt.dy : pt.dy;
      const sx = pt.x * k + ox + ty * padOff;
      const sy = pt.y * k + oy - tx * padOff;
      if (sx > 12 * dpr && sx < W - 12 * dpr && sy > 24 * dpr && sy < H - 24 * dpr) anyVisible = true;
      const bx1 = sx - halfBoxW, by1 = sy - halfBoxH, bx2 = sx + halfBoxW, by2 = sy + halfBoxH;
      if (hitPlaced(bx1, by1, bx2, by2, 2 * dpr)) { blocked = true; break; }
      localBoxes.push({ x1: bx1, y1: by1, x2: bx2, y2: by2 });
    }
    if (!anyVisible || blocked) continue;
    for (const b of localBoxes) placed.push(b);

    // Render miniature sacred sign (for pilgrim) + characters along the chain tangent
    const halo = C.plate;
    let cursorPx = 0;
    const sampleAtPx = pxPos => {
      const arc = rev ? (sB - pxPos / k) : (sA + pxPos / k);
      const pt = pointAtArc(smooth, smoothCum, arc);
      const tx = rev ? -pt.dx : pt.dx, ty = rev ? -pt.dy : pt.dy;
      const sx = pt.x * k + ox + ty * padOff;
      const sy = pt.y * k + oy - tx * padOff;
      return { sx, sy, ang: Math.atan2(ty, tx) };
    };

    if (isPilgrim) {
      const pos = sampleAtPx(5.5 * dpr);
      drawPilgrimSign2D(c, pos.sx, pos.sy, 4.2 * dpr, fillCol, halo);
      cursorPx = iconW;
    }

    c.strokeStyle = halo;
    c.lineWidth = 3.6 * dpr;
    c.fillStyle = fillCol;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const cw = c.measureText(ch).width + extraTrack;
      if (ch !== ' ') {
        const pos = sampleAtPx(cursorPx + cw * 0.5);
        c.save();
        c.translate(pos.sx, pos.sy);
        c.rotate(pos.ang);
        c.strokeText(ch, 0, 0);
        c.fillText(ch, 0, 0);
        c.restore();
      }
      cursorPx += cw;
    }
    drawnCount++;
  }

  c.restore();
}

/* ---------- 3D along-chain road labels (called from labels3D in 60-view3d.js) ---------- */
function wayLabels3D(W0, w, h, placed3D) {
  const cache = getWayCache(W0);
  if (!cache || !cache.hasWays || !V3.cam || !V3.ctl) return [];
  // Hide 3D road labels at full-island overview zoom AND in close-up village street view so roofs stay clean
  const camDist = V3.cam.position.distanceTo(V3.ctl.target);
  if (camDist < 360 || (typeof overviewDistance === 'function' && camDist > overviewDistance() * 0.78)) return [];

  const v = new THREE.Vector3();
  const proj = p => {
    v.set(p.x, gh(p.x, p.y) + 2.5, p.y).project(V3.cam);
    if (v.z > 1) return null;
    return { x: (v.x + 1) * 0.5 * w, y: (1 - v.y) * 0.5 * h };
  };
  const out = [];
  let count = 0;

  for (const item of cache.ways) {
    if (count >= 12) break;
    const { w: way, styleKind, smooth, smoothCum, smoothLen } = item;
    if (smooth.length < 2 || smoothLen < 14) continue;

    const p0 = pointAtArc(smooth, smoothCum, 0);
    const p1 = pointAtArc(smooth, smoothCum, smoothLen * 0.28);
    const pM = pointAtArc(smooth, smoothCum, smoothLen * 0.5);
    const p2 = pointAtArc(smooth, smoothCum, smoothLen * 0.72);
    const p3 = pointAtArc(smooth, smoothCum, smoothLen);

    const sM = proj(pM);
    if (!sM || sM.x < 30 || sM.x > w - 30 || sM.y < 36 || sM.y > h - 36) continue;
    const s0 = proj(p0), s1 = proj(p1), s2 = proj(p2), s3 = proj(p3);
    if (!s0 || !s1 || !s2 || !s3) continue;

    const screenLen = Math.hypot(s1.x - s0.x, s1.y - s0.y) + Math.hypot(sM.x - s1.x, sM.y - s1.y) +
      Math.hypot(s2.x - sM.x, s2.y - sM.y) + Math.hypot(s3.x - s2.x, s3.y - s2.y);

    const isPilgrim = way.kind === 'pilgrim' && styleKind !== 'robber';
    const estW = way.name.length * 6.5 + (isPilgrim ? 16 : 0);
    const fitRatio = (styleKind === 'robber' || styleKind === 'paved') ? 0.85 : 1.02;
    // Hide until readable at current 3D zoom/camera distance
    if (screenLen < estW * fitRatio) continue;

    let deg = Math.atan2(s2.y - s1.y, s2.x - s1.x) * 180 / Math.PI;
    if (deg > 90) deg -= 180;
    else if (deg < -90) deg += 180;

    // Multi-point collision check along rotated label so long vertical/diagonal 3D labels never overlap
    const rad = deg * Math.PI / 180, cos = Math.cos(rad), sin = Math.sin(rad);
    const ptsBoxes = [];
    let blocked = false;
    const nPts = Math.max(5, Math.ceil(estW / 38));
    for (let i = 0; i < nPts; i++) {
      const f = nPts === 1 ? 0 : -0.45 + 0.9 * (i / (nPts - 1));
      const cx = sM.x + cos * estW * f, cy = sM.y + sin * estW * f;
      const box = { x1: cx - 22, y1: cy - 11, x2: cx + 22, y2: cy + 11 };
      if (placed3D.some(b => box.x1 < b.x2 && box.x2 > b.x1 && box.y1 < b.y2 && box.y2 > b.y1)) { blocked = true; break; }
      ptsBoxes.push(box);
    }
    if (blocked) continue;
    for (const b of ptsBoxes) placed3D.push(b);

    const cls = `l3way l3way-${styleKind}`;
    const icon = isPilgrim ? PILGRIM_SVG : '';
    out.push(`<span class="${cls}" style="left:${sM.x.toFixed(0)}px;top:${sM.y.toFixed(0)}px;transform:translate(-50%,-50%) rotate(${deg.toFixed(1)}deg)">${icon}${esc(way.name)}</span>`);
    count++;
  }
  return out;
}

/* ---------- Hit-testing trail segments belonging to roads & hover/pin tooltip ---------- */
const wayHover = { activeId: null, pinned: false, hideTimer: null, overTip: false, last3DAt: 0 };

function findWaysAt(W0, wx, wy, tol) {
  const cache = getWayCache(W0);
  if (!cache || !cache.hoverSegs.length) return null;
  const tol2 = tol * tol;
  let best = null, bestD2 = tol2, fb = null, fbD2 = tol2;
  for (const seg of cache.hoverSegs) {
    if (wx < seg.minX - tol || wx > seg.maxX + tol || wy < seg.minY - tol || wy > seg.maxY + tol) continue;
    const pts = seg.pts;
    for (let i = 1; i < pts.length; i++) {
      const r = pointSegDist2(wx, wy, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
      if (seg.fallback) {
        if (r.d2 < fbD2) { fbD2 = r.d2; fb = seg; }
      } else if (r.d2 < bestD2) {
        bestD2 = r.d2;
        best = seg;
      }
    }
  }
  const hit = best || fb;
  return hit ? { seg: hit, ways: hit.ways, dist: Math.sqrt(best ? bestD2 : fbD2) } : null;
}

function wayVillageName(W0, id) {
  const g = W0._g && W0._g.get(id);
  if (g) return g.name;
  const raw = (W0.ways || []).find(v => v.a === id || (v.kind !== 'pilgrim' && v.b === id));
  if (raw) return raw.a === id ? raw.aName : raw.bName;
  return (W0.arch && W0.arch[id] && W0.arch[id].name) || 'деревня';
}

function wayPlaceObj(W0, placeName) {
  if (!placeName) return null;
  return (W0.places || []).find(p => p.name === placeName) || null;
}

function wayDestHtml(W0, w) {
  const aG = W0._g && W0._g.get(w.a), aNm = wayVillageName(W0, w.a);
  const aBtn = aG && !aG.dead ? `<button type="button" class="evlink" data-vh="${w.a}">«${esc(aNm)}»</button>` : `«${esc(aNm)}»`;
  if (w.kind === 'pilgrim') {
    const P = (W0.places || []).find(p => p.id === w.b);
    const pBtn = P ? `<button type="button" class="evlink" data-place="${P.id}">${esc(P.name)}</button>` : 'святому месту';
    return `От ${aBtn} к святому месту ${pBtn}`;
  }
  const bG = W0._g && W0._g.get(w.b), bNm = wayVillageName(W0, w.b);
  const bBtn = bG && !bG.dead ? `<button type="button" class="evlink" data-vh="${w.b}">«${esc(bNm)}»</button>` : `«${esc(bNm)}»`;
  if (w.kind === 'tribute') return `От данника ${aBtn} к господину ${bBtn}`;
  return `Между ${aBtn} и ${bBtn}`;
}

function wayUsesText(w) {
  const bornYr = Math.floor((w.born || 0) / 360);
  if (w.uses > 0) return `Ходят с г.${bornYr} · ${w.uses} ${plRaz(w.uses)}`;
  if (w.kind === 'tribute') return `Ходят с г.${bornYr} · каждый год с данью`;
  return `Ходят с г.${bornYr}`;
}

function wayKindTagHtml(w) {
  const sk = wayStyleKind(w);
  const wareBadge = w.ware === 'salt' ? ' <span class="way-tag">Соляной путь</span>' : w.ware === 'iron' ? ' <span class="way-tag">Железный путь</span>' : '';
  if (sk === 'robber') return `<span class="way-tag is-robber">Разбойничья · ${esc(w.word)}</span>${wareBadge}`;
  if (sk === 'paved') return `<span class="way-tag is-paved">Господская дорога</span>${wareBadge}`;
  if (sk === 'pilgrim') return `<span class="way-tag is-pilgrim">${PILGRIM_SVG}Паломничья тропа</span>${wareBadge}`;
  if (sk === 'tribute') return `<span class="way-tag is-tribute">Даннический путь</span>${wareBadge}`;
  return `<span class="way-tag">Торговая дорога</span>${wareBadge}`;
}

function renderWayTipHtml(W0, item, others) {
  const w = item.w, sk = item.styleKind;
  const placeObj = wayPlaceObj(W0, w.place);
  const placeRow = w.place ? `<p><b>Почему так зовётся:</b> идёт мимо места памяти «${esc(w.place)}»${placeObj ? ` (${esc(PLACE_KIND[placeObj.kind] || 'место памяти')}, г.${Math.floor(placeObj.t / 360)})` : ''}.${placeObj ? ` <button type="button" class="evlink" data-place="${placeObj.id}">на карте</button>${placeObj.ev ? evLink(placeObj.ev) : ''}` : ''}</p>` : '';
  const statusRows = [];
  if (w.paved) statusRows.push('<p><b>Мощение:</b> вымощена данниками — гать, мостки и канавы вдоль господского пути.</p>');
  if (w.robbers >= 3) statusRows.push(`<p><b style="color:var(--red)">Опасно:</b> на дороге уже ${w.robbers} ${plRaz(w.robbers)} грабили путников — купцы обходят её стороной.</p>`);
  else if (w.robbers > 0) statusRows.push(`<p><b>Неспокойно:</b> на дороге случался разбой (${w.robbers} ${plRaz(w.robbers)}).</p>`);
  const alt = (others || []).filter(o => o.w.id !== w.id).slice(0, 3);
  const altHtml = alt.length ? `<div class="way-other">Также по этому участку идут:<br>${alt.map(o => `<button type="button" class="evlink" data-way-pick="${esc(o.w.id)}">${esc(o.w.name)}</button>`).join('')}</div>` : '';
  const titleIco = w.kind === 'pilgrim' && sk !== 'robber' ? PILGRIM_SVG : ROAD_SVG;

  return `<div class="way-tip-hd">
      <div class="way-tip-title">${titleIco}<span>${esc(w.name)}</span></div>
      <button type="button" class="way-tip-x" id="wayTipX" aria-label="Закрыть">×</button>
    </div>
    <div>${wayKindTagHtml(w)}</div>
    <p>${wayDestHtml(W0, w)}</p>
    <p>${esc(wayUsesText(w))}.</p>
    ${placeRow}${statusRows.join('')}${altHtml}`;
}

function positionWayTip(clientX, clientY) {
  const tip = $('wayTip');
  if (!tip) return;
  const r = plate.getBoundingClientRect();
  const tw = tip.offsetWidth || 300, th = tip.offsetHeight || 140;
  let lx = clientX - r.left + 14;
  let ly = clientY - r.top + 14;
  if (lx + tw > r.width - 12) lx = clientX - r.left - tw - 14;
  if (ly + th > r.height - 12) ly = clientY - r.top - th - 14;
  lx = Math.max(12, Math.min(r.width - tw - 12, lx));
  ly = Math.max(12, Math.min(r.height - th - 12, ly));
  tip.style.left = `${Math.round(lx)}px`;
  tip.style.top = `${Math.round(ly)}px`;
}

function showWayTip(item, others, clientX, clientY, pinned = false) {
  const tip = $('wayTip');
  if (!tip || !item) return;
  if (wayHover.hideTimer) { clearTimeout(wayHover.hideTimer); wayHover.hideTimer = null; }
  const sameId = wayHover.activeId === item.w.id;
  wayHover.activeId = item.w.id;
  wayHover.pinned = pinned || wayHover.pinned;
  wayHover.lastOthers = others || [];
  if (!sameId || tip.hidden) {
    tip.dataset.kind = item.styleKind;
    tip.innerHTML = renderWayTipHtml(S, item, others);
    tip.hidden = false;
  }
  if (clientX != null && clientY != null) positionWayTip(clientX, clientY);
}

function hideWayTip(force = false) {
  if (wayHover.hideTimer) { clearTimeout(wayHover.hideTimer); wayHover.hideTimer = null; }
  if (!force && (wayHover.pinned || wayHover.overTip)) return;
  wayHover.activeId = null;
  wayHover.pinned = false;
  wayHover.lastOthers = [];
  const tip = $('wayTip');
  if (tip) tip.hidden = true;
}

function scheduleHideWayTip() {
  if (wayHover.pinned || wayHover.overTip) return;
  if (wayHover.hideTimer) clearTimeout(wayHover.hideTimer);
  wayHover.hideTimer = setTimeout(() => {
    if (!wayHover.pinned && !wayHover.overTip) hideWayTip(true);
  }, 360);
}

function handle2DWayHover(e) {
  if (!S || V3.on || mapDrag?.moved || wayHover.pinned) return;
  const r = cv.getBoundingClientRect();
  if (!r.width || !T.k) return;
  const dpr = cv.width / r.width;
  const wx = ((e.clientX - r.left) * dpr - T.ox) / T.k;
  const wy = ((e.clientY - r.top) * dpr - T.oy) / T.k;
  const tol = Math.max(6, Math.min(18, (10 * dpr) / T.k));
  const hit = findWaysAt(S, wx, wy, tol);
  // Живой мир: a road no longer lights up and opens under a passing pointer; it answers a click
  cv.style.cursor = hit && hit.ways.length ? 'pointer' : '';
}

function handle2DWayClick(wx, wy, clientX, clientY) {
  if (!S || !T.k) return false;
  const r = cv.getBoundingClientRect(), dpr = cv.width / Math.max(1, r.width);
  const tol = Math.max(7, Math.min(20, (12 * dpr) / T.k));
  const hit = findWaysAt(S, wx, wy, tol);
  if (hit && hit.ways.length) {
    wayHover.pinned = true;
    showWayTip(hit.ways[0], hit.ways, clientX, clientY, true);
    return true;
  }
  hideWayTip(true);
  return false;
}

function handle3DWayHover(e) {
  if (!S || !V3.on || !V3.ready || !V3.ground || wayHover.pinned) return;
  const now = performance.now();
  if (now - wayHover.last3DAt < 45) return;
  wayHover.last3DAt = now;
  if (e.buttons) return; // skip while orbiting
  const r = V3.ren.domElement.getBoundingClientRect();
  if (!r.width || !r.height) return;
  V3.ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  V3.ray.setFromCamera(V3.ptr, V3.cam);
  const hitG = V3.ray.intersectObject(V3.ground)[0];
  if (!hitG) { if (wayHover.activeId) scheduleHideWayTip(); return; }
  const camDist = V3.cam.position.distanceTo(hitG.point);
  const tol = Math.max(7, Math.min(20, camDist * 0.016));
  const hit = findWaysAt(S, hitG.point.x, hitG.point.z, tol);
  V3.ren.domElement.style.cursor = hit && hit.ways.length ? 'pointer' : '';
}

function handle3DWayClick(e) {
  if (!S || !V3.on || !V3.ready || !V3.ground) return false;
  const r = V3.ren.domElement.getBoundingClientRect();
  V3.ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  V3.ray.setFromCamera(V3.ptr, V3.cam);
  const hitG = V3.ray.intersectObject(V3.ground)[0];
  if (!hitG) { hideWayTip(true); return false; }
  const camDist = V3.cam.position.distanceTo(hitG.point);
  const tol = Math.max(8, Math.min(22, camDist * 0.018));
  const hit = findWaysAt(S, hitG.point.x, hitG.point.z, tol);
  if (hit && hit.ways.length) {
    wayHover.pinned = true;
    showWayTip(hit.ways[0], hit.ways, e.clientX, e.clientY, true);
    return true;
  }
  hideWayTip(true);
  return false;
}

function focusWayOnMap(wayId) {
  const cache = getWayCache(S);
  const item = cache && cache.byId.get(wayId);
  if (!item) return;
  const { x, y } = item.mid;
  follow = false;
  vt = { x, y, z: 2.3 };
  if (!V3.on) $('camZoom').value = Math.round(100 * Math.log(vt.z) / Math.log(5));
  if (typeof fly3D === 'function' && V3.on) fly3D(x, y, false, 360);
  plate.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
  const r = plate.getBoundingClientRect();
  wayHover.pinned = true;
  showWayTip(item, [item], r.left + r.width * 0.5 + 24, r.top + r.height * 0.45, true);
}

/* ---------- Wire #wayTip hover-bridge & buttons ---------- */
(() => {
  const tip = $('wayTip');
  if (tip) {
    tip.addEventListener('pointerenter', () => {
      wayHover.overTip = true;
      if (wayHover.hideTimer) { clearTimeout(wayHover.hideTimer); wayHover.hideTimer = null; }
    });
    tip.addEventListener('pointerleave', () => {
      wayHover.overTip = false;
      scheduleHideWayTip();
    });
  }
  document.addEventListener('click', ev => {
    if (ev.target.closest && ev.target.closest('#wayTipX')) { hideWayTip(true); return; }
    const pick = ev.target.closest && ev.target.closest('[data-way-pick]');
    if (pick) {
      const cache = getWayCache(S);
      const item = cache && cache.byId.get(pick.dataset.wayPick);
      if (item) {
        wayHover.activeId = null; // force re-render
        showWayTip(item, wayHover.lastOthers, null, null, true);
      }
      return;
    }
    const goWay = ev.target.closest && ev.target.closest('[data-way]');
    if (goWay) {
      ev.preventDefault();
      if (ev.target.closest('#vhist')) $('vhist').hidden = true;
      focusWayOnMap(goWay.dataset.way);
      return;
    }
    if (ev.target.closest && ev.target.closest('#wayTip [data-place], #wayTip [data-ev], #wayTip [data-vh]')) {
      hideWayTip(true);
    }
  });
})();

/* ---------- Village card («Дороги») & Lore tab («Дороги») ---------- */
function wayListItemHtml(W0, item, forGid = null) {
  const w = item.w;
  const placeObj = wayPlaceObj(W0, w.place);
  let otherTxt = '';
  if (forGid !== null) {
    if (w.kind === 'pilgrim') {
      const P = (W0.places || []).find(p => p.id === w.b);
      otherTxt = `к святому месту ${P ? `<button type="button" class="evlink" data-place="${P.id}">${esc(P.name)}</button>` : 'святому месту'}`;
    } else {
      const oid = w.a === forGid ? w.b : w.a;
      const og = W0._g && W0._g.get(oid), onm = wayVillageName(W0, oid);
      const obtn = og && !og.dead ? `<button type="button" class="evlink" data-vh="${oid}">«${esc(onm)}»</button>` : `«${esc(onm)}»`;
      otherTxt = w.kind === 'tribute'
        ? (w.a === forGid ? `к господину ${obtn}` : `от данника ${obtn}`)
        : `в ${obtn}`;
    }
  } else {
    otherTxt = wayDestHtml(W0, w);
  }
  const metaParts = [wayUsesText(w)];
  if (w.paved) metaParts.push('мощена данниками');
  if (w.robbers >= 3) metaParts.push(`разбойничья · грабежей: ${w.robbers}`);
  else if (w.robbers > 0) metaParts.push(`грабежей: ${w.robbers}`);
  const placeBtn = placeObj ? ` <button type="button" class="evlink" data-place="${placeObj.id}">к месту «${esc(placeObj.name)}»</button>${placeObj.ev ? evLink(placeObj.ev) : ''}` : '';
  return `<li>${wayKindTagHtml(w)} <b>${esc(w.name)}</b> <small>— ${otherTxt}; ${esc(metaParts.join(' · '))}</small> <button type="button" class="evlink" data-way="${esc(w.id)}">на карте</button>${placeBtn}</li>`;
}

// Section «Дороги» for Village History modal (41-village-history.js)
function vhWays(gid) {
  const cache = getWayCache(S);
  if (!cache || !cache.hasWays) return '';
  const mine = cache.ways.filter(x => x.w.a === gid || (x.w.kind !== 'pilgrim' && x.w.b === gid));
  if (!mine.length) return '<h4>Дороги</h4><p class="who">Именованных дорог у деревни пока нет.</p>';
  const groups = [
    ['Торговые дороги', mine.filter(x => x.w.kind === 'trade')],
    ['Паломнические тропы', mine.filter(x => x.w.kind === 'pilgrim')],
    ['Даннические пути', mine.filter(x => x.w.kind === 'tribute')]
  ].filter(([, list]) => list.length);
  return `<h4>Дороги</h4>${groups.map(([title, list]) =>
    `<p class="who" style="margin:6px 0 2px"><b>${title}</b></p><ul class="vh-turns">${list.map(x => wayListItemHtml(S, x, gid)).join('')}</ul>`
  ).join('')}`;
}

// Concise summary line for Village Portrait card in «Общества» (30-charts.js)
function portraitWaysLine(g) {
  const cache = getWayCache(S);
  if (!cache || !cache.hasWays) return '';
  const mine = cache.ways.filter(x => x.w.a === g.id || (x.w.kind !== 'pilgrim' && x.w.b === g.id));
  if (!mine.length) return '';
  const names = mine.slice(0, 3).map(x => esc(x.w.name)).join('; ');
  const more = mine.length > 3 ? ` и ещё ${mine.length - 3}` : '';
  return `Дороги (${mine.length}): ${names}${more}.`;
}

// Section «Дороги» for Lore tab (43-lore.js)
function loreWays() {
  const cache = getWayCache(S);
  if (!cache || !cache.hasWays) return '<p class="empty">Именованных дорог пока нет: они складываются, когда деревни торгуют, ходят к святым местам или платят дань.</p>';
  const groups = [
    ['Торговые дороги', cache.ways.filter(x => x.w.kind === 'trade')],
    ['Паломнические тропы', cache.ways.filter(x => x.w.kind === 'pilgrim')],
    ['Даннические пути', cache.ways.filter(x => x.w.kind === 'tribute')]
  ].filter(([, list]) => list.length);
  return groups.map(([title, list]) =>
    `<article class="lore-card"><h4>${title} <small>· ${list.length}</small></h4><ul class="vh-turns">${list.map(x => wayListItemHtml(S, x, null)).join('')}</ul></article>`
  ).join('');
}
