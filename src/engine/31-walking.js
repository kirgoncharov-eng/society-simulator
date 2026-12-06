/* Land routing. The coarse search supplies a corridor. Chords are checked against
   every crossed tile and costed before they replace a section of that corridor. */
function visitLine(a, b, size, row, visit) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const stepX = Math.sign(dx), stepY = Math.sign(dy);
  let x = Math.floor(a.x / size), y = Math.floor(a.y / size);
  const jumpX = dx ? size / Math.abs(dx) : Infinity, jumpY = dy ? size / Math.abs(dy) : Infinity;
  let tx = dx ? ((x + (dx > 0 ? 1 : 0)) * size - a.x) / dx : Infinity;
  let ty = dy ? ((y + (dy > 0 ? 1 : 0)) * size - a.y) / dy : Infinity;
  let at = 0;
  for (;;) {
    const next = Math.min(1, tx, ty), c = y * row + x;
    if (next > at && visit(c, at, next, false) === false) return false;
    if (next >= 1) return true;
    if (Math.abs(tx - ty) < 1e-10) {
      if (visit(c + stepX, next, next, true) === false || visit(c + stepY * row, next, next, true) === false) return false;
      x += stepX; y += stepY; tx += jumpX; ty += jumpY;
    } else if (tx < ty) {
      x += stepX; tx += jumpX;
    } else {
      y += stepY; ty += jumpY;
    }
    at = next;
  }
}

function streamNodes(S) {
  if (S._streamNodes?.key === S.navV) return S._streamNodes;
  const bridge = [], ford = [];
  for (const plan of S.bridgePlans || []) {
    if (plan.state === 'ruin' || !plan.approaches || !plan.cells.every(c => S.bridge[c])) continue;
    for (const c of plan.cells) bridge[c] = plan.approaches;
  }
  for (const key in S.ford) {
    const c = +key, y = cellCenter(c).y;
    ford[c] = y;
  }
  return S._streamNodes = { key: S.navV, bridge, ford };
}

function dryWallLine(walls, a, b) {
  return !walls.length || visitLine(a, b, CS, N, c => !walls[c]?.some(({ a: u, b: v }) =>
    lineCrossing(a, b, u, v) !== null || lineCrossing(b, a, u, v) !== null));
}

function walkingChord(S, a, b, costs, walls, styled = false) {
  const dx = b.x - a.x, dy = b.y - a.y, length = moveDistance(dx, dy);
  if (!length) return 0;
  const guides = S.trailGuides, relief = S.relief;
  const ux = dx / length, uy = dy / length;
  const wet = streamNodes(S);
  let sum = 0, wetCell = null;
  const ok = visitLine(a, b, CS, N, (c, from, to, corner) => {
    if (!costs[c]) return false;
    if (walls[c]?.some(({ a: u, b: v }) => lineCrossing(a, b, u, v) !== null || lineCrossing(b, a, u, v) !== null)) return false;
    if (corner) return true;
    let cost = costs[c];
    if (S.ter[c] === 'w') {
      const bridge = wet.bridge[c], ford = wet.ford[c];
      if (wetCell !== null && wetCell !== c && !S.frozen && (c / N | 0) !== (wetCell / N | 0)) return false;
      const low = a.y + dy * from, high = a.y + dy * to;
      if (bridge) {
        if (Math.max(Math.abs(low - bridge[0].y), Math.abs(high - bridge[0].y)) > 4.5) return false;
      } else if (ford != null && !S.frozen && Math.max(Math.abs(low - ford), Math.abs(high - ford)) > 6.5) return false;
      wetCell = c;
    } else {
      wetCell = null;
      if (relief) {
        const gx = (relief[c + 1] - relief[c - 1]) || 0, gy = (relief[c + N] - relief[c - N]) || 0;
        const grade = (gx * ux + gy * uy) / 90;
        cost += grade * grade;
      }
      const guide = guides[c];
      if (styled && guide) {
        const middle = (from + to) / 2;
        const offX = a.x + dx * middle - guide[0], offY = a.y + dy * middle - guide[1];
        const off = Math.sqrt(offX * offX + offY * offY) / 13;
        cost += cost * guide[2] * Math.min(1, off);
      }
    }
    sum += cost * (to - from);
    return true;
  });
  return ok ? length * sum : Infinity;
}

function bestGate(S, a, b, costs, walls) {
  let best = null, cost = Infinity;
  const gates = gateNodes(S);
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  for (const gate of gates) {
    if (!within(gate.x - mx, gate.y - my, 48)) continue;
    const through = walkingChord(S, a, gate, costs, walls) + walkingChord(S, gate, b, costs, walls);
    if (through < cost) { best = gate; cost = through; }
  }
  return best;
}

function gateNodes(S) {
  if (S._gateNodes && S._gateVersion === S.wallV) return S._gateNodes;
  S._gateVersion = S.wallV;
  return S._gateNodes = S.groups.flatMap(g => (g.fortifications || []).flatMap(f => f.gates || []));
}

function quickWalk(S, start, end, c0, c1, costs, walls) {
  if (c0 === c1 && S.ter[c0] !== 'w' && !walls[c0]) return true;
  if (Math.abs(start.x - end.x) > 38 || Math.abs(start.y - end.y) > 38) return false;
  const guides = S.trailGuides;
  return visitLine(start, end, CS, N, c => costs[c] && !walls[c] && !guides[c] && S.ter[c] !== 'w' && S.ter[c] !== 'h');
}

function walkPoints(S, start, end) {
  const c0 = cellAt(start.x, start.y), c1 = cellAt(end.x, end.y);
  const costs = navigationCosts(S), walls = wallCells(S);
  if (!costs[c0] || !costs[c1]) return null;
  if (quickWalk(S, start, end, c0, c1, costs, walls)) return [start, end];
  const cells = getPath(S, c0, c1);
  if (!cells) return null;

  const raw = [start];
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i], center = cellCenter(c), guide = S.trailGuides[c];
    if ((i === 0 || i === cells.length - 1) && !guide && S.ter[c] !== 'w') continue;
    const p = guide && S.ter[c] !== 'w' ? { x: guide[0], y: guide[1] } : center;
    if (!Number.isFinite(walkingChord(S, raw[raw.length - 1], p, costs, walls))) {
      if (!Number.isFinite(walkingChord(S, raw[raw.length - 1], center, costs, walls))) {
        const previous = i > 0 ? cellCenter(cells[i - 1]) : null;
        if (previous && Number.isFinite(walkingChord(S, raw[raw.length - 1], previous, costs, walls)) &&
            Number.isFinite(walkingChord(S, previous, center, costs, walls))) raw.push(previous);
        else {
          const gate = bestGate(S, raw[raw.length - 1], center, costs, walls);
          if (!gate) return null;
          raw.push(gate);
        }
      }
      raw.push(center);
    } else raw.push(p);
  }
  const last = raw[raw.length - 1];
  if (!Number.isFinite(walkingChord(S, last, end, costs, walls))) {
    const center = cellCenter(c1);
    if (Number.isFinite(walkingChord(S, last, center, costs, walls)) &&
        Number.isFinite(walkingChord(S, center, end, costs, walls))) raw.push(center);
    else {
      const gate = bestGate(S, last, end, costs, walls);
      if (!gate) return null;
      raw.push(gate);
    }
  }
  raw.push(end);
  if (raw.length === 2) return raw;
  const cumulative = [0];
  for (let i = 1; i < raw.length; i++) cumulative.push(cumulative[i - 1] + walkingChord(S, raw[i - 1], raw[i], costs, walls, true));
  const points = [start];
  for (let i = 0; i < raw.length - 1;) {
    let next = i + 1;
    for (let j = Math.min(i + 8, raw.length - 1); j > i + 1; j--) {
      const cut = walkingChord(S, raw[i], raw[j], costs, walls, true);
      if (cut <= (cumulative[j] - cumulative[i]) * 1.025) { next = j; break; }
    }
    points.push(raw[next]);
    i = next;
  }
  return points;
}


// Permanent building access uses the same routing with fords closed.
// This copy owns its navigation caches; checking it leaves the world alone.
function dryApproaches(S) {
  const land = Object.fromEntries(Object.entries(S).filter(([key]) => !key.startsWith('_')));
  land.riverPassage = 'flood';
  land.frozen = false;
  const dry = c => !!land.ter[c] && land.ter[c] !== 's' && (land.ter[c] !== 'w' || !!land.bridge[c]);
  return (start, end) => {
    if (!dry(cellAt(start.x, start.y)) || !dry(cellAt(end.x, end.y))) return false;
    const points = walkPoints(land, start, end);
    return !!points && points.slice(1).every((point, i) => visitLine(points[i], point, CS, N, dry));
  };
}
