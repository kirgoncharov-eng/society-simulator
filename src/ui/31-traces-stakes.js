/* ---------- ЛМ4 Traces of the Former, К1 Monuments & КМ9.2 3D Build-Site Survey Stakes ---------- */
// Pure rendering layer reading S.places (p.old / p.mon / p.sacred / p.defiled) and placePinsWanted().
// Uses Package 0 shared instanced pools (+0 draw calls in normal play; +2 tiny meshes ONLY when chief picks a build spot).

function oldTraceClearRadius(p) {
  if (!p) return 0;
  if (p.old === 'ring') return 15.0;
  if (p.old === 'mound') return 14.0;
  if (p.old === 'ford') return 9.0;
  if (p.old === 'spring') return 13.0;
  if (p.mon === 'mound') return 9.5;
  if (p.mon === 'massgrave') return 8.0;
  if (p.mon) return 5.5;
  return 0;
}

function appendTracePads3D(W0, pads) {
  for (const p of W0.places || []) {
    if (p.old === 'ring') pads.push({ x: p.x, z: p.y, rIn: 11.5, rOut: 19.0 });
    else if (p.old === 'mound') pads.push({ x: p.x, z: p.y, rIn: 10.0, rOut: 17.0 });
    else if (p.old === 'spring') pads.push({ x: p.x, z: p.y, rIn: 7.5, rOut: 14.0 });
  }
}

function appendTraceClearings3D(W0, circles) {
  for (const p of W0.places || []) {
    const r = oldTraceClearRadius(p);
    if (r > 0) circles.push({ x: p.x, z: p.y, r });
  }
}

function placeHash3D(p, k) {
  const s = ((Math.round((p.x || 0) * 13) ^ Math.round((p.y || 0) * 31) ^ (k * 2654435761)) >>> 0);
  return ((s * 1664525 + 1013904223) >>> 0) / 4294967296;
}

function buildTracesAndMonuments3D(kit, W0, season, P, lod, nightGlow, bonfires) {
  const places = W0.places || [];
  if (!places.length) return;
  const T = kit.T;
  const winter = season === 0, autumn = season === 3;
  const { stoneBox, stoneCyl, earthCone, earthBox, woodCyl, accentBox, foliage, glowBox } = kit.pools;

  const rockLight = new T.Color(winter ? 0x9fa6ac : 0x949186);
  const rockMid   = new T.Color(winter ? 0x89929a : 0x7e7e74);
  const rockMoss  = new T.Color(winter ? 0x7b8888 : autumn ? 0x6f7458 : 0x647558);
  const barrowCol = new T.Color(winter ? 0xb4bebf : autumn ? 0x7a7b4a : 0x5c7642);
  const dugCol    = new T.Color(winter ? 0x6e665e : 0x58442e);
  const shrubCol  = new T.Color(winter ? 0x6a746f : autumn ? 0x967038 : 0x56723e);
  const wetStone  = new T.Color(winter ? 0x848f98 : 0x6d746e);

  const addSacredTouch = (p, cx, cz, topY) => {
    if (!p.sacred) return;
    const f = W0.faiths && W0.faiths[p.sacred];
    const hue = f && f.hue !== undefined ? f.hue : 42;
    const fCol = new T.Color().setHSL(((hue % 360) + 360) % 360 / 360, 0.52, C.dark ? 0.50 : 0.44);
    const px = cx + 4.8, pz = cz - 3.6, py = gh(px, pz);
    if (py >= WATER_Y + 0.4) {
      woodCyl.add(px, py + 4.4, pz, 0.34, 8.8, 0.34, 0, P.palisade);
      accentBox.add(px + 1.05, py + 7.6, pz, 2.1, 1.35, 0.22, 0.25, fCol);
      accentBox.add(px + 0.85, py + 5.9, pz + 0.25, 1.45, 0.62, 0.18, -0.35, fCol);
    }
    if (nightGlow && lod >= 1) {
      glowBox.add(cx, topY + 0.65, cz, 1.05, 0.95, 1.05, 0.5);
      if (bonfires) bonfires.push([cx, topY + 0.8, cz, 0.55]);
      kit.smokes.push([cx, topY + 1.4, cz, 0.52]);
    }
  };

  for (const p of places) {
    if (!p.old && !p.mon) continue;
    const cx = p.x, cz = p.y, cy = gh(cx, cz);

    if (p.old === 'ring') {
      // «Камни Прежних»: ancient weathered tapered megaliths (matching concept-v2/00-isleborn-title.jpg!)
      const nStones = 8;
      const rad = 10.4;
      for (let i = 0; i < nStones; i++) {
        const a = (i / nStones) * Math.PI * 2 + placeHash3D(p, i + 1) * 0.26;
        const r = rad * (0.90 + placeHash3D(p, i + 11) * 0.22);
        const sx = cx + Math.cos(a) * r, sz = cz + Math.sin(a) * r;
        const sy = gh(sx, sz);
        if (sy < WATER_Y + 0.3) continue;
        const fallen = i === 5;
        const h = 4.6 + placeHash3D(p, i + 21) * 3.8;
        const w = 1.85 + placeHash3D(p, i + 31) * 0.90;
        const th = 1.05 + placeHash3D(p, i + 41) * 0.48;
        const col = (i % 3 === 0) ? rockMoss : (i % 2 === 0) ? rockLight : rockMid;
        if (fallen) {
          stoneBox.add(sx, sy + 0.55, sz, w * 0.95, th * 0.95, h * 0.86, a + 0.5, col, 0.06, 0.14);
        } else {
          const leanX = (placeHash3D(p, i + 51) - 0.5) * 0.22;
          const leanZ = (placeHash3D(p, i + 61) - 0.5) * 0.22;
          const yaw = -a + Math.PI * 0.5;
          // Tapered rough monolith silhouette: sturdy lower stone + narrower weathered spire + mossy cairn base
          stoneBox.add(sx, sy + h * 0.30, sz, w, h * 0.62, th, yaw, col, leanX, leanZ);
          stoneBox.add(sx, sy + h * 0.72, sz, w * 0.72, h * 0.42, th * 0.78, yaw + 0.08, rockLight, leanX * 1.1, leanZ * 1.1);
          stoneCyl.add(sx, sy + 0.42, sz, w * 1.18, 0.92, th * 1.35, yaw, rockMoss);
          if (lod >= 1 && (i % 2 === 0)) {
            foliage.add(sx - Math.cos(a) * 1.45, sy + 0.65, sz - Math.sin(a) * 1.45, 1.75, 1.10, 1.75, a, shrubCol);
          }
        }
      }
      // Flat central weathered altar stone + mossy hearth plinth
      if (cy >= WATER_Y + 0.4) {
        stoneCyl.add(cx, cy + 0.48, cz, 4.4, 0.96, 4.0, 0.3, rockMid);
        stoneBox.add(cx + 0.2, cy + 1.08, cz - 0.1, 2.9, 0.65, 2.0, 0.42, rockLight);
        addSacredTouch(p, cx, cz, cy + 1.4);
      }
    } else if (p.old === 'mound') {
      // «Курган Прежних» / «Мшистый курган» (intact mossy burial barrow OR ploughed/defiled excavation!)
      if (cy < WATER_Y + 0.3) continue;
      if (p.defiled) {
        earthCone.add(cx, cy + 1.35, cz, 18.5, 2.8, 18.5, 0, dugCol);
        earthBox.add(cx, cy + 1.95, cz, 5.4, 0.9, 12.2, 0.35, P.ditch);
        // Tumbled ancient capstones thrown aside by the plough
        stoneBox.add(cx + 4.4, gh(cx + 4.4, cz + 2.2) + 0.55, cz + 2.2, 2.8, 1.1, 1.8, 0.6, rockLight, 0.18, -0.24);
        stoneBox.add(cx - 4.8, gh(cx - 4.8, cz - 1.9) + 0.52, cz - 1.9, 2.4, 1.0, 1.6, -0.4, rockMoss, -0.14, 0.20);
        stoneBox.add(cx + 1.6, gh(cx + 1.6, cz - 5.8) + 0.45, cz - 5.8, 1.9, 0.9, 1.4, 1.1, rockMid, 0.12, 0.16);
      } else {
        earthCone.add(cx, cy + 2.55, cz, 20.4, 5.2, 20.4, 0, barrowCol);
        // Ring of mossy granite kerb stones cleanly hugging the outer barrow foot
        const kN = lod >= 1 ? 10 : 6;
        for (let i = 0; i < kN; i++) {
          const a = (i / kN) * Math.PI * 2 + 0.2;
          const kx = cx + Math.cos(a) * 10.9, kz = cz + Math.sin(a) * 10.9;
          const ky = gh(kx, kz);
          if (ky < WATER_Y + 0.2) continue;
          stoneBox.add(kx, ky + 0.85, kz, 2.05, 1.85, 1.25, -a + Math.PI * 0.5, (i % 2) ? rockMoss : rockMid, 0.10, 0);
        }
        // Ancient weathered orthostat & mossy lintel capstones crowning the barrow
        stoneBox.add(cx - 1.1, cy + 5.7, cz, 1.35, 3.3, 0.95, 0.2, rockLight, 0.05, -0.09);
        stoneBox.add(cx + 1.2, cy + 5.4, cz + 0.3, 1.25, 2.7, 0.90, -0.15, rockMoss, -0.06, 0.11);
        stoneBox.add(cx, cy + 7.15, cz + 0.15, 3.7, 0.72, 1.45, 0.08, rockMid, 0.02, -0.04);
        if (lod >= 1) {
          foliage.add(cx + 6.5, gh(cx + 6.5, cz - 4.2) + 0.85, cz - 4.2, 2.1, 1.4, 2.1, 0.7, shrubCol);
          foliage.add(cx - 6.8, gh(cx - 6.8, cz + 4.8) + 0.75, cz + 4.8, 1.8, 1.2, 1.8, 2.1, shrubCol);
        }
        addSacredTouch(p, cx, cz, cy + 7.5);
      }
    } else if (p.old === 'ford') {
      // «Старый брод»: ancient sunken river stepping flagstones & twin weathered bank cairns
      let rx = cx;
      if (W0.river && W0.river.length > 1) {
        const rk = Math.min(W0.river.length - 1.001, Math.max(0, (cz + 20) / 20));
        const k0 = Math.floor(rk), k1 = Math.min(W0.river.length - 1, k0 + 1), tf = rk - k0;
        const x0 = W0.river[k0][0], x1 = W0.river[k1][0];
        if (x0 > -900 && x1 > -900) rx = x0 + (x1 - x0) * tf;
      }
      // Broad stepping flagstones spanning the shallow river ford
      const nSlabs = lod >= 1 ? 8 : 5;
      for (let i = 0; i < nSlabs; i++) {
        const u = (i / (nSlabs - 1)) - 0.5;
        const sx = rx + u * 23.0;
        const sz = cz + Math.sin(i * 1.9 + cx * 0.1) * 1.65;
        const sy = Math.max(WATER_Y + 0.08, gh(sx, sz) + 0.16);
        stoneBox.add(sx, sy, sz, 2.6 + (i % 2) * 0.55, 0.55, 1.95 + (i % 3) * 0.3, (i % 3 - 1) * 0.18, (i % 2) ? wetStone : rockMoss);
      }
      // Ancient stone cairn markers on both riverbanks
      for (const side of [-1, 1]) {
        const bx = rx + side * 14.8, bz = cz + side * 2.2, by = gh(bx, bz);
        if (by < WATER_Y + 0.35) continue;
        stoneCyl.add(bx, by + 0.72, bz, 2.8, 1.45, 2.8, side * 0.4, rockMoss);
        stoneBox.add(bx, by + 2.35, bz, 1.25, 3.2, 0.95, side * 0.25, rockLight, 0.05 * side, -0.06 * side);
      }
    } else if (p.old === 'spring') {
      // КМ3 «Запертый родник»: heavy mossy sealing slabs over an ancient spring, or lifted stones around clear water once dug!
      if (cy < WATER_Y + 0.35) continue;
      const st = p.seal ? p.seal.st : 'sealed';
      const isSealed = st === 'sealed';
      // Low ancient stone curb ring around the spring mouth
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const kx = cx + Math.cos(a) * 4.2, kz = cz + Math.sin(a) * 4.2;
        stoneBox.add(kx, gh(kx, kz) + 0.55, kz, 2.2, 1.15, 1.35, -a + Math.PI * 0.5, (i % 2) ? rockMoss : rockMid);
      }
      if (isSealed) {
        // Heavy tumbled granite boulders capping the sealed spring
        stoneBox.add(cx, cy + 1.05, cz, 5.2, 1.45, 4.4, 0.25, rockLight, 0.08, -0.06);
        stoneBox.add(cx - 1.2, cy + 2.05, cz + 0.5, 3.4, 1.15, 2.8, -0.45, rockMoss, -0.10, 0.12);
        stoneBox.add(cx + 1.6, cy + 1.55, cz - 1.1, 2.6, 1.25, 2.2, 0.8, rockMid, 0.14, 0.05);
      } else {
        // Dug open: round stone-curbed spring pool (overlapping angled water discs) + lifted boulders resting beside it
        const wCol = new T.Color(st === 'salt' ? 0x6f8d92 : st === 'bitter' ? 0x6a7c66 : 0x568ea2);
        stoneCyl.add(cx, cy + 0.34, cz, 7.6, 0.68, 7.6, 0, rockMoss);
        accentBox.add(cx, cy + 0.68, cz, 4.9, 0.16, 4.9, 0.0, wCol);
        accentBox.add(cx, cy + 0.68, cz, 4.9, 0.16, 4.9, Math.PI * 0.25, wCol);
        stoneBox.add(cx + 6.2, gh(cx + 6.2, cz + 2.0) + 0.65, cz + 2.0, 3.2, 1.25, 2.5, 0.5, rockLight, 0.14, -0.12);
        stoneBox.add(cx - 5.8, gh(cx - 5.8, cz - 2.6) + 0.55, cz - 2.6, 2.6, 1.05, 2.1, -0.6, rockMoss, -0.1, 0.15);
      }
      if (lod >= 1) {
        foliage.add(cx - 5.2, gh(cx - 5.2, cz + 4.4) + 0.7, cz + 4.4, 1.9, 1.25, 1.9, 0.8, shrubCol);
      }
      addSacredTouch(p, cx, cz, cy + (isSealed ? 2.8 : 1.0));
    } else if (p.mon) {
      // К1 village memory monuments in 3D: battle mound, mass grave, standing memorial stone (+0 draw calls)
      if (cy < WATER_Y + 0.3) continue;
      if (p.mon === 'mound') {
        earthCone.add(cx, cy + 1.7, cz, 13.0, 3.5, 13.0, 0, barrowCol);
        if (lod >= 1) {
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            const kx = cx + Math.cos(a) * 6.0, kz = cz + Math.sin(a) * 6.0;
            stoneBox.add(kx, gh(kx, kz) + 0.45, kz, 1.3, 0.95, 0.95, -a, rockMid);
          }
        }
        stoneBox.add(cx, cy + 4.0, cz, 1.1, 2.4, 0.85, 0.3, rockLight);
        addSacredTouch(p, cx, cz, cy + 4.9);
      } else if (p.mon === 'massgrave') {
        earthBox.add(cx, cy + 0.42, cz, 9.6, 0.84, 6.2, 0.12, barrowCol);
        stoneBox.add(cx, cy + 0.28, cz - 3.2, 10.0, 0.58, 0.65, 0.12, rockMid);
        stoneBox.add(cx, cy + 0.28, cz + 3.2, 10.0, 0.58, 0.65, 0.12, rockMid);
        woodCyl.add(cx, cy + 2.5, cz, 0.42, 4.8, 0.42, 0, P.palisade);
        stoneBox.add(cx + 1.8, cy + 0.95, cz, 1.2, 1.6, 0.75, 0.2, rockLight);
        addSacredTouch(p, cx, cz, cy + 2.6);
      } else {
        // Memorial standing stone
        stoneCyl.add(cx, cy + 0.45, cz, 2.6, 0.9, 2.6, 0, rockMoss);
        stoneBox.add(cx, cy + 2.55, cz, 1.55, 4.6, 1.0, 0.35, rockLight, 0.04, -0.05);
        addSacredTouch(p, cx, cz, cy + 4.6);
      }
    }
  }
}

/* ---------- 2D Illuminated-Atlas Cartographic Symbols for Traces of the Former (ЛМ4) ---------- */
function drawOldTraces2D(c, W0, px, zoom) {
  const places = W0.places || [];
  if (!places.length) return;
  for (const p of places) {
    if (!p.old) continue;
    c.save();
    if (p.sacred) {
      c.strokeStyle = C.dark ? 'rgba(240,204,96,.85)' : 'rgba(186,136,24,.88)';
      c.lineWidth = px(1.5);
      c.beginPath(); c.arc(p.x, p.y, 13, 0, Math.PI * 2); c.stroke();
    }
    const ink = C.dark ? 'rgba(222,214,194,.86)' : 'rgba(66,56,42,.86)';
    const fill = C.dark ? 'rgba(148,144,132,.68)' : 'rgba(132,124,106,.62)';
    c.strokeStyle = ink;
    c.fillStyle = fill;
    c.lineWidth = px(1.15);

    if (p.old === 'ring') {
      // Megalithic ring symbol: dashed outer ring + 7 bold stone ticks + central altar dot
      c.setLineDash([px(2.0), px(2.0)]);
      c.beginPath(); c.arc(p.x, p.y, 9.2, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
      c.fillStyle = ink;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const sx = p.x + Math.cos(a) * 9.2, sy = p.y + Math.sin(a) * 9.2;
        c.beginPath(); c.arc(sx, sy, px(1.6), 0, Math.PI * 2); c.fill();
      }
      c.beginPath(); c.arc(p.x, p.y, px(1.5), 0, Math.PI * 2); c.fill();
    } else if (p.old === 'mound') {
      // Ancient barrow hillock (or dug-open breach if defiled)
      c.beginPath(); c.ellipse(p.x, p.y + 1.5, 9.5, 6.2, 0, Math.PI, 0); c.closePath();
      c.fill(); c.stroke();
      if (p.defiled) {
        c.strokeStyle = C.dark ? 'rgba(218,124,96,.9)' : 'rgba(138,52,32,.88)';
        c.lineWidth = px(1.4);
        c.beginPath();
        c.moveTo(p.x - 5.5, p.y - 3.5); c.lineTo(p.x + 5.5, p.y + 3.5);
        c.moveTo(p.x + 5.5, p.y - 3.5); c.lineTo(p.x - 5.5, p.y + 3.5);
        c.stroke();
      } else {
        c.fillStyle = ink;
        c.beginPath(); c.arc(p.x, p.y - 4.8, px(1.5), 0, Math.PI * 2); c.fill();
      }
    } else if (p.old === 'ford') {
      // Old stone stepping ford slabs + bank markers
      c.fillStyle = ink;
      for (let i = -2; i <= 2; i++) {
        c.fillRect(p.x + i * 3.4 - 1.1, p.y - 1.3 + (i % 2) * 0.7, 2.2, 2.2);
      }
      c.beginPath();
      c.arc(p.x - 10.5, p.y, px(1.7), 0, Math.PI * 2);
      c.arc(p.x + 10.5, p.y, px(1.7), 0, Math.PI * 2);
      c.fill();
    } else if (p.old === 'spring') {
      // Sealed or opened ancient spring symbol
      const open = p.seal && p.seal.st && p.seal.st !== 'sealed';
      c.fillStyle = open ? (C.dark ? 'rgba(98,176,204,.82)' : 'rgba(66,136,164,.82)') : fill;
      c.beginPath(); c.arc(p.x, p.y, 6.2, 0, Math.PI * 2); c.fill(); c.stroke();
      if (!open) {
        c.beginPath(); c.moveTo(p.x - 4.2, p.y - 2.2); c.lineTo(p.x + 4.2, p.y + 2.2); c.stroke();
      }
    }
    c.restore();
  }
}

/* ---------- 3D Subtle Chronicle Labels for Traces of the Former & КМ11.3 Mysteries ---------- */
function appendOldTraceLabels3D(W0, w, h, placed3D, out, hit3D) {
  if (!V3.cam) return;
  const v = new THREE.Vector3();
  const camP = V3.cam.position;
  const campOn = typeof heroOn === 'function' && heroOn();
  const drawnKeys = new Set();

  for (const p of W0.places || []) {
    if (!p.old) continue;
    const py = Math.max(WATER_Y + 2, gh(p.x, p.y));
    const d = Math.hypot(p.x - camP.x, py - camP.y, p.y - camP.z);
    if (d > 560) continue;
    v.set(p.x, py + (p.old === 'ford' ? 9 : 13), p.y).project(V3.cam);
    if (v.z > 1 || Math.abs(v.x) > 1.02 || Math.abs(v.y) > 1.02) continue;
    const sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h;
    if (sy < 54 || sy > h - 54) continue;
    const seen = !campOn || !SIM.placeFound || SIM.placeFound(W0, p.id); // КМ11.3
    const nm = seen ? p.name : '?';
    const bw = Math.max(seen ? 88 : 28, nm.length * 7.5 + 18), bh = 22;
    const x1 = sx - bw * 0.5, y1 = sy - bh, x2 = sx + bw * 0.5, y2 = sy + 4;
    if (hit3D(x1, y1, x2, y2, 4)) continue;
    placed3D.push({ x1, y1, x2, y2 });
    drawnKeys.add('p' + p.id);
    const sub = !seen ? '' : p.defiled ? ' · распахан' : p.sacred ? ' · святое' : '';
    if (seen) {
      out.push(`<span class="l3 l3old is-click" data-place="${p.id}" style="left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px" title="Открыть карточку места"><i>${esc(nm)}${sub}</i></span>`);
    } else {
      out.push(`<span class="l3 l3old is-mystery" data-mystery-key="p${p.id}" style="left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px" title="Место, где вы не бывали — нажмите, чтобы посмотреть путь"><i>?</i></span>`);
    }
  }

  // КМ11.3: also surface nearby unfound ruins, founder stones, bog ore & salt springs as clickable "?" badges in 3D
  if (campOn && typeof SIM.findNear === 'function') {
    const near = SIM.findNear(W0, 12) || [];
    let added = 0;
    for (const x of near) {
      if (added >= 6 || !x || drawnKeys.has(x.key)) continue;
      const py = Math.max(WATER_Y + 2, gh(x.x, x.y));
      const d = Math.hypot(x.x - camP.x, py - camP.y, x.y - camP.z);
      if (d > 520) continue;
      v.set(x.x, py + 11, x.y).project(V3.cam);
      if (v.z > 1 || Math.abs(v.x) > 1.02 || Math.abs(v.y) > 1.02) continue;
      const sx = (v.x + 1) / 2 * w, sy = (1 - v.y) / 2 * h;
      if (sy < 54 || sy > h - 54) continue;
      const bw = 28, bh = 22;
      const x1 = sx - 14, y1 = sy - bh, x2 = sx + 14, y2 = sy + 4;
      if (hit3D(x1, y1, x2, y2, 4)) continue;
      placed3D.push({ x1, y1, x2, y2 });
      drawnKeys.add(x.key);
      added++;
      const tip = x.heard ? `Слышали о «${x.heard}» (${String(x.km).replace('.', ',')} км)` : `Место, где вы не бывали (${String(x.km).replace('.', ',')} км)`;
      out.push(`<span class="l3 l3old is-mystery${x.can ? ' is-reach' : ''}" data-mystery-key="${esc(x.key)}" style="left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px" title="${esc(tip)}"><i>?</i></span>`);
    }
  }
}

/* ---------- КМ9.2 Grounded 3D Survey Stakes & Footprint Rings for Chief Build Spots ---------- */
// Reads placePinsWanted() without modifying 49-place.js! Zero draw calls when no placement is active.
function updatePlaceStakes3D(W0, now) {
  if (!V3.scene || typeof THREE === 'undefined') return;
  const want = typeof placePinsWanted === 'function' ? placePinsWanted() : [];
  if (!want.length) {
    if (V3.placeRings) { V3.placeRings.count = 0; V3.placeRings.visible = false; }
    if (V3.placeStakes) { V3.placeStakes.count = 0; V3.placeStakes.visible = false; }
    return;
  }
  const T = THREE;
  if (!V3.placeRings) {
    const rGeo = new T.RingGeometry(7.2, 8.6, 36).rotateX(-Math.PI / 2);
    const rMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78, side: T.DoubleSide, depthWrite: false, toneMapped: false });
    V3.placeRings = new T.InstancedMesh(rGeo, rMat, 12);
    V3.placeRings.frustumCulled = false;
    V3.placeRings.instanceColor = new T.InstancedBufferAttribute(new Float32Array(12 * 3).fill(1), 3);
    V3.scene.add(V3.placeRings);

    const sGeo = new T.CylinderGeometry(0.24, 0.32, 4.6, 6);
    const sMat = new T.MeshLambertMaterial({ color: 0xffffff });
    V3.placeStakes = new T.InstancedMesh(sGeo, sMat, 48);
    V3.placeStakes.frustumCulled = false;
    V3.placeStakes.castShadow = !V3.isMob;
    V3.placeStakes.instanceColor = new T.InstancedBufferAttribute(new Float32Array(48 * 3).fill(1), 3);
    V3.scene.add(V3.placeStakes);
  }
  const pulse = reduce ? 1.0 : (0.96 + Math.sin(now * 0.0048) * 0.055);
  const askCol = new T.Color(0xf2ca62);
  const waitCol = new T.Color(0xb8c89c);
  const stakeAsk = new T.Color(0xdcb464);
  const stakeWait = new T.Color(0x9a7d52);
  let ri = 0, si = 0;
  for (const w of want) {
    if (ri >= 12) break;
    const wx = w.x, wz = w.y, wy = Math.max(WATER_Y + 0.5, gh(wx, wz));
    const isAsk = !!w.ask;
    const sc = isAsk ? pulse : 0.88;
    setInst3(V3.placeRings, ri, wx, wy + 0.45, wz, sc, 1, sc, 0);
    V3.placeRings.setColorAt(ri++, isAsk ? askCol : waitCol);
    // Four corner builder's survey stakes planted cleanly on terrain around the plot
    const off = isAsk ? 6.6 : 5.8;
    for (const [dx, dz] of [[-off, -off], [off, -off], [off, off], [-off, off]]) {
      if (si >= 48) break;
      const sx = wx + dx, sz = wz + dz, sy = gh(sx, sz);
      if (sy < WATER_Y + 0.25) continue;
      setInst3(V3.placeStakes, si, sx, sy + 2.1, sz, 1, 1, 1, 0, 0.04 * Math.sign(dx), -0.04 * Math.sign(dz));
      V3.placeStakes.setColorAt(si++, isAsk ? stakeAsk : stakeWait);
    }
  }
  V3.placeRings.count = ri; V3.placeRings.visible = ri > 0;
  if (ri > 0) { V3.placeRings.instanceMatrix.needsUpdate = true; V3.placeRings.instanceColor.needsUpdate = true; }
  V3.placeStakes.count = si; V3.placeStakes.visible = si > 0;
  if (si > 0) { V3.placeStakes.instanceMatrix.needsUpdate = true; V3.placeStakes.instanceColor.needsUpdate = true; }
}
