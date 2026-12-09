const N = 50, CS = 20;
const ISLANDS = Object.freeze({
  large: 'Большой остров', isthmus: 'Два холма с перешейком', ridge: 'Длинный хребет',
  springs: 'Остров на родниках', wooded: 'Лесистый остров', rocky: 'Каменистый остров',
  marsh: 'Болотистый остров', bays: 'Хребет и две бухты'
});
// The new profile is an explicit start; old seed links keep their geography.
const RANDOM_ISLANDS = Object.keys(ISLANDS).filter(type => type !== 'bays');
const CLIMATES = Object.freeze({
  temperate: 'Обычный климат', north: 'Северный климат', south: 'Сухой южный климат'
});
const cellAt = (x, y) => clamp(y / CS | 0, 0, N - 1) * N + clamp(x / CS | 0, 0, N - 1);

function seasonOf(t, climate) {
  const day = t % 360;
  if (climate === 'north') {
    if (day < 114 || day >= 348) return 0;
    return day < 181 ? 1 : day < 260 ? 2 : 3;
  }
  return Math.floor(day / 90);
}

function chooseGeography(S, setup) {
  // Draw both defaults even when the user supplies both settings.
  const geography = { rng: (S.seed ^ 0x47cd83f1) | 0 };
  const island = pick(geography, RANDOM_ISLANDS);
  const climate = pick(geography, Object.keys(CLIMATES));
  S.islandType = Object.hasOwn(ISLANDS, setup?.island) ? setup.island : island;
  S.climate = Object.hasOwn(CLIMATES, setup?.climate) ? setup.climate : climate;
}

function genTerrain(S) {
  const grid = () => Array.from({ length: 64 }, () => rnd(S));
  const E1 = grid(), E2 = grid(), M1 = grid();
  const sm = t => t * t * (3 - 2 * t);
  const vn = (A, u, v, f) => {
    const gx = u * f, gy = v * f, ix = Math.floor(gx), iy = Math.floor(gy);
    const fx = sm(gx - ix), fy = sm(gy - iy);
    const at = (i, j) => A[(j % 8) * 8 + (i % 8)];
    const a = at(ix, iy), b = at(ix + 1, iy), c = at(ix, iy + 1), d = at(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const phase = [rnd(S) * 6.28, rnd(S) * 6.28, rnd(S) * 6.28];
  const amplitude = [24 + rnd(S) * 27, 15 + rnd(S) * 18, 9 + rnd(S) * 12];
  const cx = 500 + gauss(S) * 15, cy = 500 + gauss(S) * 15;
  const angle = rnd(S) * Math.PI, cos = Math.cos(angle), sin = Math.sin(angle);
  const type = S.islandType;
  S.isle = { x: cx, y: cy };

  function coast(x, y) {
    if (Math.min(x, y, 1000 - x, 1000 - y) < 40) return -100;
    const dx = x - cx, dy = y - cy, a = Math.atan2(dy, dx);
    const u = dx * cos + dy * sin, v = dy * cos - dx * sin;
    if (type === 'bays') {
      return twoBayShore(dx, dy) + (vn(E2, x / 1000, y / 1000, 7) - 0.5) * 40
        + Math.sin(5 * a + phase[1]) * 9;
    }
    let land, neck = -Infinity;
    if (type === 'isthmus') {
      const left = 238 * (1 - Math.hypot((u + 206) / 238, v / 256));
      const right = 238 * (1 - Math.hypot((u - 206) / 238, v / 226));
      neck = Math.min(45 - Math.abs(v), 135 - Math.abs(u));
      land = Math.max(left, right);
    } else if (type === 'ridge') {
      land = 290 * (1 - Math.hypot(u / 444, v / 286));
    } else {
      land = 428 - Math.hypot(dx, dy);
    }
    // Broad headlands and bays break the shared oval; the isthmus keeps its low neck.
    const headland = Math.cos(a - phase[1]), bay = Math.cos(a - phase[2]);
    const lobes = (type === 'isthmus' ? 0.3 : 1) *
      (64 * Math.max(0, headland) ** 8 - 81 * Math.max(0, bay) ** 9 + 8);
    const coastNoise = amplitude[0] * Math.sin(2 * a + phase[0]) * (type === 'isthmus' ? 0.35 : 1)
      + amplitude[1] * Math.sin(3 * a + phase[1]) + amplitude[2] * Math.sin(5 * a + phase[2])
      + (vn(E2, x / 1000, y / 1000, 6) - 0.5) * 34;
    return Math.max(land + lobes + coastNoise, neck);
  }

  const pts = type === 'springs' ? null : [];
  let source = cy - (type === 'bays' ? 169 : 110) - rnd(S) * 55;
  if (pts) {
    const valley = type === 'bays' ? y => cx + twoBayRiver(y - cy, phase[0]) : null;
    let x = valley ? valley(source) : cx + gauss(S) * 45, dx = 0, started = false, ended = false;
    // A bay can reach inland beside the isthmus. Start the stream away from the shoreline.
    const inlandStart = (xx, y) => [0, 20, 40, 60, 80, 100].every(d => coast(xx, y + d) >= 30);
    if (!valley && !inlandStart(x, source)) {
      let best = Infinity, bestX = x, bestY = source;
      for (let y = Math.ceil(source / CS) * CS; y < cy + 80; y += CS) {
        for (let xx = 80; xx <= 920; xx += CS) {
          const distance = Math.hypot(xx - x, y - source);
          if (distance >= best || !inlandStart(xx, y)) continue;
          best = distance; bestX = xx; bestY = y;
        }
      }
      x = bestX; source = bestY;
    }
    for (let y = -20; y <= 1020; y += CS) {
      if (ended || y < source) { pts.push([-10000, y]); continue; }
      if (valley) {
        // Keep the first continuous reach on land if this seed cuts deeper into the coast.
        if (!started && coast(valley(y), y) < 20) { pts.push([-10000, y]); continue; }
        x = valley(y);
      } else {
        dx = clamp(dx * 0.78 + gauss(S) * 14, -10, 10);
        if (y < source + 80 && coast(x + dx, y + CS) < 20) dx = 0;
        x += dx;
      }
      pts.push([Math.round(x), y]);
      started = true;
      ended = coast(valley ? valley(y + CS) : x, y + CS) < 0;
    }
  }
  S.river = pts;
  S.riverSrc = pts ? source : null;

  const tiles = [], wood = [], relief = [];
  const hillLevel = type === 'rocky' ? 0.59 : 0.66;
  const forestLevel = type === 'wooded' ? 0.45 : type === 'rocky' ? 0.61 : 0.57;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * CS + CS / 2, y = j * CS + CS / 2, u = i / N, v = j / N;
    const inland = coast(x, y), mo = vn(M1, u, v, 4);
    const along = (x - cx) * cos + (y - cy) * sin;
    const across = (y - cy) * cos - (x - cx) * sin;
    const ridge = type === 'ridge' ? 0.16 * Math.exp(-((across / 105) ** 2))
      : type === 'isthmus' ? 0.13 * Math.exp(-(((Math.abs(along) - 206) / 125) ** 2) - (across / 137) ** 2) : 0;
    const el = type === 'bays' ? twoBayRelief(x - cx, y - cy, inland, vn(E1, u, v, 7))
      : vn(E1, u, v, 3) * 0.6 + vn(E2, u, v, 7) * 0.32
        + clamp(inland / 430, 0, 1) * 0.14 + ridge;
    const rx = pts?.[Math.round((y + CS) / CS)]?.[0] ?? -10000;
    const dr = Math.abs(x - rx);
    let tile = 'g';
    if (inland < 0) tile = 's';
    else if (dr < 15) tile = 'w';
    else if (el > hillLevel && dr > 50) tile = 'h';
    else if (type === 'marsh' && el < 0.55 && mo > 0.51) tile = 'm';
    else if (mo > forestLevel && dr > 45) tile = 'f';
    else if ((dr < 110 && el < 0.62) || el < 0.38) tile = 'r';
    relief.push(Math.round(el * 1000));
    tiles.push(tile);
    wood.push(tile === 'f' ? 60 : 0);
  }
  // Mouths and shallow coastal cells keep distinct terrain codes for boats and navigation.
  for (let c = 0; c < tiles.length; c++) {
    if (tiles[c] === 's' || tiles[c] === 'w') continue;
    if ([c - 1, c + 1, c - N, c + N].some(d => tiles[d] === 's')) {
      tiles[c] = 'b';
      wood[c] = 0;
    }
  }
  S.ter = tiles.join('');
  S.wood = wood;
  S.relief = relief;
}
