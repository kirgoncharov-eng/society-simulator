/* ---------- Package 5: Meadows, Haymaking & Livestock on 2D/3D Maps (Б2б) ---------- */
// Pure view layer reading SIM.livestockView(S, g) and SIM.householdView(S, id).house.animals.
// Uses Package 0 shared instanced pools + V3.goat with instanceColor (+0 draw calls).

function livestockEventMatch(e) {
  if (!e || e.type !== 'herd' || !e.text) return null;
  const t = e.text;
  if (/зимой пал скот/i.test(t)) return { name: 'skull', label: 'Падёж скота', tone: 'danger' };
  if (/режут часть стада/i.test(t)) return { name: 'herd', label: 'Осенний забой', tone: 'danger' };
  if (/отсырело сено/i.test(t)) return { name: 'drought', label: 'Порча сена', tone: 'danger' };
  if (/сенник|пастушью заимку/i.test(t)) return { name: 'house', label: 'Постройка для скота', tone: 'accent' };
  if (/косить луг|свозят сено/i.test(t)) return { name: 'grain', label: 'Сенокос', tone: 'accent' };
  if (/привозят скот/i.test(t)) return { name: 'herd', label: 'Новый скот', tone: 'accent' };
  return null;
}

if (typeof EVENT_ICON_RULES !== 'undefined') EVENT_ICON_RULES.push(livestockEventMatch);

const HERD_RU = {
  cow: ['корова', 'коровы', 'коров'],
  sheep: ['овца', 'овцы', 'овец'],
  pig: ['свинья', 'свиньи', 'свиней'],
  goat: ['коза', 'козы', 'коз']
};

function fmtAnimalsList(animals) {
  if (!animals) return '';
  const bits = [];
  for (const kind of ['cow', 'sheep', 'pig', 'goat']) {
    const n = Math.floor((animals[kind] || 0) + 0.05);
    if (n <= 0) continue;
    const f = HERD_RU[kind];
    bits.push(`${n} ${n % 10 === 1 && n % 100 !== 11 ? f[0] : (n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14)) ? f[1] : f[2]}`);
  }
  return bits.join(', ');
}

/* ---------- 1. MODEL_REGISTRY: haybarn (7x6) & shepherdHut (5x5) ---------- */
registerBuildingKind('haybarn', {
  label: 'сенник', fp: { width: 7, depth: 6 }, minZoom2D: 1.25,
  build3D(B, bd, state, { P }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, w, d, state, P); return; }
    const worn = state === 'worn', hs = worn ? 0.88 : 1;
    const hayCol = new B.kit.T.Color(C.dark ? 0xc2a24a : 0xdcc062);
    // Four open timber corner posts supporting a sheltered hay roof
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      B.put('woodCyl', sx * (w * 0.44), 2.3 * hs, sz * (d * 0.42), 0.72, 4.6 * hs, 0.72, worn ? P.rot : P.palisade);
    }
    // Stacked hay bale mass underneath the roof
    B.put('earthBox', 0, 1.5 * hs, 0, w * 0.78, 2.6 * hs, d * 0.74, worn ? P.rot : hayCol);
    // Layered golden thatch gable roof (reuses houseRoofThatch GLB -> 0 extra draw calls)
    if (B.kit.pools.houseRoofThatch) {
      B.put('houseRoofThatch', 0, 0.3 * hs, 0, w + 0.6, 4.5 * hs, d + 0.6, worn ? P.rot : P.thatch, 0, 0, worn ? 0.08 : 0);
    } else {
      B.put(worn ? 'wornRoof' : 'roofX', 0, 4.4 * hs, 0, w + 0.8, 3.4 * hs, d + 0.8, worn ? P.rot : P.thatch, 0, 0, worn ? 0.09 : 0);
    }
  },
  draw2D(c, bd, state, { px }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    c.fillStyle = C.dark ? '#b69742' : '#d6b654';
    c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? '#6c5624' : '#7b5e22'; c.lineWidth = px(1.1);
    c.strokeRect(-w / 2, -d / 2, w, d);
    // Ridge line
    c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(w / 2, 0); c.stroke();
  }
});

registerBuildingKind('shepherdHut', {
  label: 'пастушья заимка', fp: { width: 5, depth: 5 }, minZoom2D: 1.25,
  build3D(B, bd, state, { P }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { buildGenericRuin3D(B, w, d, state, P); return; }
    const worn = state === 'worn';
    // Compact notched-log shepherd shelter (house.glb) + small wattle fold beside it
    putLogBuilding3D(B, 0, 0, 0, w * 0.96, 3.0, d * 0.9, worn ? P.rot : P.logWall, worn ? P.rot : P.thatch, 'thatch', 0, worn, false, P);
    // Attached small wooden pen rails
    B.put('woodBox', w * 0.85, 0.75, 0, 0.45, 1.5, d * 1.15, P.fence);
    B.put('woodBox', w * 0.42, 0.75, d * 0.56, w * 0.88, 1.5, 0.45, P.fence);
    B.put('woodBox', w * 0.42, 0.75, -d * 0.56, w * 0.88, 1.5, 0.45, P.fence);
  },
  draw2D(c, bd, state, { px }) {
    const { width: w, depth: d } = buildFootprint(bd);
    if (state === 'ruin' || state === 'burned') { drawHouseRuin2D(c, w, d, state, px); return; }
    c.fillStyle = C.dark ? '#8d7348' : '#b2915c';
    c.fillRect(-w / 2, -d / 2, w, d);
    c.strokeStyle = C.dark ? '#d2b47c' : '#5e4522'; c.lineWidth = px(1.0);
    c.strokeRect(-w / 2, -d / 2, w, d);
    // Small fold outline next to hut
    c.setLineDash([px(1.5), px(1.5)]);
    c.strokeRect(w / 2, -d * 0.55, w * 0.75, d * 1.1);
    c.setLineDash([]);
  }
});

/* ---------- 2. 3D Meadows, Drying Swaths & Open Haystacks (uses Package 0 shared kit pools, +0 draw calls) ---------- */
function buildLivestock3D(kit, W0, season, P, lod = 2) {
  if (!W0 || typeof SIM.livestockView !== 'function') return;
  const T = kit.T;
  const { earthBox, earthCone, woodCyl } = kit.pools;
  const hayDryCol = new T.Color(C.dark ? 0xc8a94e : 0xe4c668);
  const hayFreshCol = new T.Color(C.dark ? 0x7e9644 : 0x9ab454);
  const stackCol = new T.Color(C.dark ? 0xb99842 : 0xdab858);

  for (const g of W0.groups) {
    if (!g.home) continue;
    const lv = SIM.livestockView(W0, g);
    if (!lv) continue;
    // Open haystack (when hay overflows haybarn or no haybarn yet)
    if (lv.stack && lv.stack.amount > 0.5) {
      const sx = lv.stack.x, sz = lv.stack.y;
      // Offset slightly if a haybarn occupies the exact same coordinates
      const hasBarn = (lv.buildings || []).some(b => b.kind === 'haybarn' && Math.hypot(b.x - sx, b.y - sz) < 5);
      const ox = hasBarn ? 7.2 : 0, oz = hasBarn ? 4.2 : 0;
      const x = sx + ox, z = sz + oz, y = gh(x, z);
      const k = Math.min(1.55, 0.72 + Math.sqrt(lv.stack.amount) * 0.13);
      earthCone.add(x, y + 2.4 * k, z, 5.4 * k, 4.8 * k, 5.4 * k, 0, stackCol);
      woodCyl.add(x, y + 3.2 * k, z, 0.42, 6.4 * k, 0.42, 0, P.palisade);
    }
    // Mowed drying hay windrows on meadows in summer / autumn (village & close-up LOD)
    if (lod >= 1 && (season === 2 || season === 3)) {
      for (const m of lv.meadows || []) {
        if (!m.swath || m.swath < 0.4) continue;
        const col = m.dry ? hayDryCol : hayFreshCol;
        const y0 = gh(m.x, m.y);
        for (const dz of [-4.8, 0, 4.8]) {
          earthBox.add(m.x, y0 + 0.45, m.y + dz, 13.5, 0.9, 2.2, 0.08, col);
        }
      }
    }
  }
}

/* ---------- 3. 3D Clustered Herds (reuses V3.goat with instanceColor, +0 draw calls) ---------- */
function updateHerds3D(W0, now, season) {
  if (!V3.goat) return;
  let gi = 0;
  const T = THREE;
  const colCow = new T.Color(C.dark ? 0x7c5132 : 0x8d5d3a);
  const colSheep = new T.Color(C.dark ? 0xe4e0d2 : 0xf6f3ea);
  const colPig = new T.Color(C.dark ? 0xc28a74 : 0xd99e86);
  const colGoat = new T.Color(C.dark ? 0xc8c0ae : 0xded7c6);
  const winter = season === 0, autumn = season === 3;

  for (const g of W0.groups) {
    if (!g.home) continue;
    const lv = typeof SIM.livestockView === 'function' ? SIM.livestockView(W0, g) : null;
    const animals = lv ? lv.animals : { goat: g.goats || 0, sheep: 0, cow: 0, pig: 0 };
    const pasture = lv ? lv.pasture : g.pasture;
    const pigRange = lv ? lv.pigRange : g.pigRange;

    const specs = [
      { kind: 'cow', n: animals.cow || 0, col: colCow, sx: 1.48, sy: 1.38, sz: 1.55, cap: 8, at: winter ? g.home : pasture, ox: -8, oz: -5 },
      { kind: 'sheep', n: animals.sheep || 0, col: colSheep, sx: 0.95, sy: 0.92, sz: 1.0, cap: 10, at: winter ? g.home : pasture, ox: 8, oz: -4 },
      { kind: 'goat', n: animals.goat || 0, col: colGoat, sx: 0.9, sy: 0.92, sz: 0.9, cap: 10, at: winter ? g.home : pasture, ox: 0, oz: 7 },
      { kind: 'pig', n: animals.pig || 0, col: colPig, sx: 0.88, sy: 0.72, sz: 1.05, cap: 8, at: autumn && pigRange ? pigRange : (winter ? g.home : pasture || g.home), ox: 0, oz: 0 }
    ];
    for (const sp of specs) {
      if (sp.n < 0.5 || !sp.at || gi >= 400) continue;
      // Clustered groups: 1 instance per ~2-3 heads, capped per village & species so herds read clearly
      const k = Math.min(sp.cap, Math.max(1, Math.ceil(sp.n / (sp.kind === 'cow' ? 1.6 : 2.5))));
      const cx = sp.at.x + (winter ? sp.ox * 1.4 : sp.ox), cz = sp.at.y + (winter ? sp.oz * 1.4 : sp.oz);
      for (let i = 0; i < k && gi < 400; i++) {
        const a = i * 2.35 + g.id + sp.ox * 0.13;
        const r = (winter ? 10 : 4) + (i * 5.7) % (winter ? 14 : 11);
        const drift = reduce ? 0 : now / (sp.kind === 'cow' ? 14000 : 9500);
        const gx = cx + Math.cos(a + drift) * r, gz = cz + Math.sin(a + drift) * r * 0.75;
        const glbAnim = typeof GLB3D !== 'undefined' && !!GLB3D.livestock?.animal;
        setInst3(V3.goat, gi, gx, gh(gx, gz) + (glbAnim ? 0 : 1.4 * sp.sy), gz, sp.sx, sp.sy, sp.sz, a, 0, 0);
        V3.goat.setColorAt(gi, sp.col);
        gi++;
      }
    }
  }
  V3.goat.count = gi;
  V3.goat.visible = gi > 0;
  if (gi > 0) {
    V3.goat.instanceMatrix.needsUpdate = true;
    if (V3.goat.instanceColor) V3.goat.instanceColor.needsUpdate = true;
  }
}

/* ---------- 4. 2D Meadows, Haystacks, Pasture/Forest Grazing & Clustered Herds ---------- */
function drawLivestock2D(c, W0, now, px) {
  if (!W0 || typeof SIM.livestockView !== 'function') return;
  const season = SIM.seasonOf(W0.tick, W0.climate);
  const winter = season === 0, autumn = season === 3;
  const close = view.z >= 1.15;

  for (const g of W0.groups) {
    if (!g.home) continue;
    const lv = SIM.livestockView(W0, g);
    if (!lv) continue;

    // 1. Meadows (cut grass & drying hay windrows)
    if (!winter && close) {
      for (const m of lv.meadows || []) {
        const cutRatio = m.crop > 0 ? 1 - Math.max(0, Math.min(1, (m.grass || 0) / m.crop)) : 0;
        c.fillStyle = cutRatio > 0.65
          ? (C.dark ? 'rgba(148,140,86,.24)' : 'rgba(202,192,120,.30)')
          : (C.dark ? 'rgba(116,164,82,.22)' : 'rgba(154,202,102,.28)');
        c.fillRect(m.x - 9, m.y - 9, 18, 18);
        if (m.swath > 0.35) {
          c.strokeStyle = m.dry ? (C.dark ? '#dec060' : '#c69d2c') : (C.dark ? '#9ab654' : '#7a9e34');
          c.lineWidth = px(1.5);
          c.beginPath();
          for (const dy of [-5, 0, 5]) { c.moveTo(m.x - 7, m.y + dy); c.lineTo(m.x + 7, m.y + dy); }
          c.stroke();
        }
      }
    }

    // 2. Open haystack
    if (lv.stack && lv.stack.amount > 0.5 && close) {
      const hasBarn = (lv.buildings || []).some(b => b.kind === 'haybarn' && Math.hypot(b.x - lv.stack.x, b.y - lv.stack.y) < 5);
      const sx = lv.stack.x + (hasBarn ? 7 : 0), sy = lv.stack.y + (hasBarn ? 4 : 0);
      const rad = Math.min(5.2, 2.4 + Math.sqrt(lv.stack.amount) * 0.42);
      c.fillStyle = C.dark ? '#cfa948' : '#e0ba52';
      c.beginPath(); c.arc(sx, sy, rad, 0, 7); c.fill();
      c.strokeStyle = C.dark ? '#6e541c' : '#80601e'; c.lineWidth = px(0.9); c.stroke();
    }

    // 3. Summer pasture vs autumn forest pig foraging zones
    if (close && !winter) {
      if (lv.pasture && (lv.animals.cow > 0.5 || lv.animals.sheep > 0.5 || lv.animals.goat > 0.5)) {
        c.strokeStyle = C.dark ? 'rgba(164,206,120,.35)' : 'rgba(92,144,54,.36)';
        c.lineWidth = px(1); c.setLineDash([px(2.5), px(2.5)]);
        c.beginPath(); c.arc(lv.pasture.x, lv.pasture.y, 16, 0, 7); c.stroke();
        c.setLineDash([]);
      }
      if (autumn && lv.pigRange && lv.animals.pig >= 0.5) {
        c.strokeStyle = C.dark ? 'rgba(218,154,118,.52)' : 'rgba(164,92,58,.52)';
        c.lineWidth = px(1.2); c.setLineDash([px(2), px(2)]);
        c.beginPath(); c.arc(lv.pigRange.x, lv.pigRange.y, 14, 0, 7); c.stroke();
        c.setLineDash([]);
      }
    }

    // 4. Clustered herds of 4 species
    const specs = [
      { kind: 'cow', n: lv.animals.cow || 0, fill: C.dark ? '#8e5c38' : '#7c4c2a', rx: 3.8, ry: 2.6, cap: 8, at: winter ? g.home : lv.pasture, ox: -8, oy: -5 },
      { kind: 'sheep', n: lv.animals.sheep || 0, fill: C.dark ? '#ece8dc' : '#faf7f0', rx: 2.9, ry: 2.1, cap: 10, at: winter ? g.home : lv.pasture, ox: 8, oy: -4 },
      { kind: 'goat', n: lv.animals.goat || 0, fill: C.dark ? '#cfc8b8' : '#e4ddcc', rx: 2.7, ry: 1.9, cap: 10, at: winter ? g.home : lv.pasture, ox: 0, oy: 7 },
      { kind: 'pig', n: lv.animals.pig || 0, fill: C.dark ? '#d4967e' : '#c87e66', rx: 2.8, ry: 2.0, cap: 8, at: autumn && lv.pigRange ? lv.pigRange : (winter ? g.home : lv.pasture || g.home), ox: 0, oy: 0 }
    ];
    for (const sp of specs) {
      if (sp.n < 0.5 || !sp.at) continue;
      const k = Math.min(sp.cap, Math.max(1, Math.ceil(sp.n / (sp.kind === 'cow' ? 1.6 : 2.5))));
      const cx = sp.at.x + (winter ? sp.ox * 1.4 : sp.ox), cy = sp.at.y + (winter ? sp.oy * 1.4 : sp.oy);
      for (let i = 0; i < k; i++) {
        const a = i * 2.35 + g.id + sp.ox * 0.13;
        const r = (winter ? 10 : 4) + (i * 5.7) % (winter ? 14 : 11);
        const drift = reduce ? 0 : now / 10000;
        const gx = cx + Math.cos(a + drift) * r, gy = cy + Math.sin(a + drift) * r * 0.75;
        c.fillStyle = sp.fill;
        c.beginPath(); c.ellipse(gx, gy, sp.rx, sp.ry, a, 0, 7); c.fill();
        c.strokeStyle = 'rgba(0,0,0,.38)'; c.lineWidth = px(0.6); c.stroke();
      }
    }
  }
}

/* ---------- 5. Village & Household Cards ---------- */
const HAY_EV_LABELS = {
  mow: 'покос',
  hay: 'своз сена',
  spoil: 'порча стога',
  cull: 'осенний забой',
  winter: 'зимний падёж'
};

function vhLivestock(gid) {
  const g = S._g.get(gid);
  if (!g || typeof SIM.livestockView !== 'function') return '';
  const lv = SIM.livestockView(S, g);
  if (!lv) return '';
  const herdStr = fmtAnimalsList(lv.animals);
  const hay = Math.round(lv.hay || 0), wHay = Math.round(lv.winterHay || 0);
  if (!herdStr && !hay && !(lv.meadows && lv.meadows.length)) return '';

  const season = SIM.seasonOf(S.tick, S.climate);
  const hasBarn = (lv.buildings || []).some(b => b.kind === 'haybarn');
  const hasHut = (lv.buildings || []).some(b => b.kind === 'shepherdHut');
  const parts = [];
  if (herdStr) parts.push(`<p><b>Стадо:</b> ${esc(herdStr)}${lv.wool >= 1 ? `; шерсти на складе — ${Math.round(lv.wool)}` : ''}.</p>`);
  if (wHay > 0 || hay > 0) {
    const short = wHay > 0 && hay < wHay * 0.75;
    parts.push(`<p><b>Сено на зиму:</b> ${hay} ${wHay > 0 ? `из ${wHay} нужных мер` : 'мер'}${hasBarn ? ' (есть сенник под крышей)' : ' (в открытом стогу)'}${short ? ' — <b style="color:var(--red)">не хватит до весны</b>' : ''}.</p>`);
  }
  const landBits = [];
  if (lv.meadows && lv.meadows.length) landBits.push(`лугов ${lv.meadows.length}`);
  if (hasHut && lv.pasture) landBits.push(`дальний летний выпас с заимкой <button type="button" class="evlink" data-goto="${lv.pasture.x.toFixed(1)},${lv.pasture.y.toFixed(1)}">на карте</button>`);
  else if (lv.pasture) landBits.push(`выпас <button type="button" class="evlink" data-goto="${lv.pasture.x.toFixed(1)},${lv.pasture.y.toFixed(1)}">на карте</button>`);
  if (lv.pigRange && (lv.animals.pig || 0) >= 0.5) {
    landBits.push(`${season === 3 ? 'сейчас ' : ''}осенний выгон свиней в лес <button type="button" class="evlink" data-goto="${lv.pigRange.x.toFixed(1)},${lv.pigRange.y.toFixed(1)}">на карте</button>`);
  }
  if (landBits.length) parts.push(`<p><b>Угодья:</b> ${landBits.join('; ')}.</p>`);

  const evBtns = Object.entries(HAY_EV_LABELS)
    .filter(([k]) => lv.events && lv.events[k] && visibleEvent(lv.events[k]))
    .map(([k, lbl]) => `<button type="button" class="evlink" data-ev="${lv.events[k]}">${lbl}</button>`);
  if (evBtns.length) parts.push(`<p><b>Хроника года:</b> ${evBtns.join(' · ')}.</p>`);

  return `<h4>${uiIcon('herd', 'card-ico')}Луга, сено и скот</h4><div class="vh-livestock">${parts.join('')}</div>`;
}

function portraitLivestockLine(g) {
  if (!g || typeof SIM.livestockView !== 'function') return '';
  const lv = SIM.livestockView(S, g);
  if (!lv) return '';
  const herdStr = fmtAnimalsList(lv.animals);
  const hay = Math.round(lv.hay || 0), wHay = Math.round(lv.winterHay || 0);
  if (!herdStr && !hay) return '';
  const bits = [];
  if (herdStr) bits.push(herdStr);
  if (wHay > 0 || hay > 0) bits.push(`сено ${hay}/${wHay} мер`);
  return `Скот и сено: ${esc(bits.join(' · '))}.`;
}

function yardAnimalsLines(v) {
  const a = v && v.house && v.house.animals;
  const str = fmtAnimalsList(a);
  return str ? [`Во дворе держат: ${esc(str)}`] : [];
}
