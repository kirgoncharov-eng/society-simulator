// Physical checks at the same checkpoints as the smoke test's person samples.
const TILE = 20, SIZE = 50, EPSILON = 1e-8;

function rectangle(x, y, width, depth, angle = 0) {
  const u = [Math.cos(angle), Math.sin(angle)], v = [-u[1], u[0]];
  const w = width / 2, d = depth / 2;
  const dx = w * Math.abs(u[0]) + d * Math.abs(v[0]), dy = w * Math.abs(u[1]) + d * Math.abs(v[1]);
  return { x, y, u, v, w, d, minX: x - dx, maxX: x + dx, minY: y - dy, maxY: y + dy };
}

function intersects(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const radius = (p, x, y) =>
    p.w * Math.abs(p.u[0] * x + p.u[1] * y) + p.d * Math.abs(p.v[0] * x + p.v[1] * y);
  return [a.u, a.v, b.u, b.v].every(([x, y]) =>
    Math.abs(dx * x + dy * y) < radius(a, x, y) + radius(b, x, y) - EPSILON);
}

function segmentRectangle(a, b, depth) {
  return rectangle((a.x + b.x) / 2, (a.y + b.y) / 2, Math.hypot(b.x - a.x, b.y - a.y), depth,
    Math.atan2(b.y - a.y, b.x - a.x));
}

function* partsOf(SIM, group) {
  for (const home of group.houses) {
    if (home.ruined) continue;
    const kind = home.kind || 'house';
    yield { b: home, kind, id: home.id ?? ('дом-' + home.x + '-' + home.y) };
    for (const shed of SIM.yardLayout(home).out) {
      yield { b: shed, kind: shed.kind, id: (home.id ?? home.x + '-' + home.y) + '/' + shed.kind };
    }
  }
  for (const b of group.builds) if (b.state !== 'ruin') yield { b, kind: b.kind, id: b.id };
}

function tilesOf(r) {
  const left = Math.floor(r.minX / TILE), right = Math.floor(r.maxX / TILE);
  const top = Math.floor(r.minY / TILE), bottom = Math.floor(r.maxY / TILE);
  const tiles = [];
  for (let y = Math.max(0, top); y <= Math.min(SIZE - 1, bottom); y++) {
    for (let x = Math.max(0, left); x <= Math.min(SIZE - 1, right); x++) {
      if (intersects(r, rectangle((x + 0.5) * TILE, (y + 0.5) * TILE, TILE, TILE))) tiles.push(y * SIZE + x);
    }
  }
  return tiles;
}

function onMap(r) {
  return r.minX >= -EPSILON && r.minY >= -EPSILON &&
    r.maxX <= SIZE * TILE + EPSILON && r.maxY <= SIZE * TILE + EPSILON;
}

export function checkPhysical(SIM, S, report) {
  const bins = new Map(), approach = SIM.dryApproaches(S);
  for (const group of S.groups) {
    if (!group.home || group.dead) continue;
    for (const { b, kind, id } of partsOf(SIM, group)) {
      const definition = SIM.BUILD_KINDS[kind];
      const width = b.footprint?.width ?? b.width ?? definition?.fp[0];
      const depth = b.footprint?.depth ?? b.depth ?? definition?.fp[1];
      const label = `деревня «${group.name}» (${group.id}), ${definition?.word || kind} ${id}`;
      const reportBuilding = (problem, details = '') => report(`${group.id}/${id}/${problem}/${details}`,
        `${label}: ${problem}${details ? ' — ' + details : ''}`);
      if (![b.x, b.y, width, depth, b.angle ?? 0].every(Number.isFinite) || width <= 0 || depth <= 0) {
        reportBuilding('некорректный контур');
        continue;
      }

      // In the model a bridge is located at its home-side bank. Its deck
      // spans both approaches. Palisades occupy just their wall segments.
      const approaches = kind === 'bridge' ? b.approaches || [] : [b.entrance || b];
      const rectangles = kind === 'bridge' && approaches.length === 2 ?
        [segmentRectangle(...approaches, depth)] :
        kind === 'palisade' && b.segments?.length ?
          b.segments.map(({ a, b: end }) => segmentRectangle(a, end, depth)) :
          [rectangle(b.x, b.y, width, depth, b.angle)];
      const allowedWater = c => kind === 'bridge' && S.ter[c] === 'w' && b.cells?.includes(c) ||
        kind === 'pier' && S.ter[c] === 's' && c === b.water;
      const neighbors = new Set();
      for (const r of rectangles) {
        if (!onMap(r)) reportBuilding('контур выходит за пределы карты');
        const tiles = tilesOf(r);
        const wet = tiles.find(c => (S.ter[c] === 'w' || S.ter[c] === 's') && !allowedWater(c));
        if (wet !== undefined) reportBuilding('контур в воде', `клетка ${wet}`);
        for (const c of tiles) {
          for (const other of bins.get(c) || []) if (other.label !== label && intersects(r, other.rect)) neighbors.add(other.label);
        }
        for (const c of tiles) {
          if (!bins.has(c)) bins.set(c, []);
          bins.get(c).push({ label, rect: r });
        }
      }
      for (const other of neighbors) reportBuilding('пересечение контуров', other);
      if (!approaches.some(p => approach(group.home, p))) {
        reportBuilding('нет сухого подхода из центра деревни');
      }
    }
  }
  // Ж4: no trail or road is drawn under a building (a bridge carries its road, a palisade is crossed at its gate). A
  // point counts when it is a step inside the contour: the drawn line is smoothed by up to a step.
  for (const trail of S.trails || []) {
    if (trail.trace) continue;
    const pts = trail.pts;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2));
      for (let j = 0; j <= n; j++) {
        const p = { x: a.x + (b.x - a.x) * j / n, y: a.y + (b.y - a.y) * j / n };
        const c = Math.floor(p.y / TILE) * SIZE + Math.floor(p.x / TILE);
        const under = (bins.get(c) || []).find(({ label, rect: r }) => !/мост|частокол/.test(label) &&
          Math.abs((p.x - r.x) * r.u[0] + (p.y - r.y) * r.u[1]) < r.w - 1 && Math.abs((p.x - r.x) * r.v[0] + (p.y - r.y) * r.v[1]) < r.d - 1);
        if (under) { report(`trail/${trail.id}/${under.label}`, `тропа ${trail.id} проходит под постройкой: ${under.label}`); j = n; i = pts.length; }
      }
    }
  }
}
