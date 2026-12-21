// Г3. Dry brush on a fixed tile. The colours of the timber, its age and the
// season still come from the instance. No simulation RNG or per-frame baking.
function gouacheTile3D(T, seed, base, paint, height = 256) {
  const c = document.createElement('canvas');
  const w = c.width = 512, h = c.height = height;
  const g = c.getContext('2d');
  const r = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  // Rounded heel and a split, tapering tip. Wrap strokes across the tile edges.
  function brush(x, y, dx, dy, size, pigment, opacity) {
    const len = Math.hypot(dx, dy) || 1;
    const u = -dy / len * size, v = dx / len * size;
    const bend = r() - 0.5;
    g.fillStyle = pigment;
    g.globalAlpha = opacity;
    const x0 = -Math.floor((Math.max(x, x + dx) + size) / w);
    const x1 = -Math.floor((Math.min(x, x + dx) - size) / w);
    const y0 = -Math.floor((Math.max(y, y + dy) + size) / h);
    const y1 = -Math.floor((Math.min(y, y + dy) - size) / h);
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) {
      const a = x + i * w, b = y + j * h;
      const point = (t, k) => g.lineTo(a + dx * t + u * k, b + dy * t + v * k);
      g.beginPath();
      point(0, 0.25); point(0.31, 0.52 + bend); point(1, 0.2);
      point(0.72, 0); point(0.94, -0.28); point(0.38, bend - 0.56); point(0, -0.14);
      g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
  }
  paint(g, r, brush, w, h);
  const map = new T.CanvasTexture(c);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

function makeTimber3D(T, plank) {
  return gouacheTile3D(T, plank ? 2017 : 4219, '#f7f3ec', (g, r, brush, w, h) => {
    const rows = plank ? 10 : 5, pitch = h / rows;
    for (let i = 0; i < rows; i++) {
      const y = i * pitch;
      const wash = g.createLinearGradient(0, y, 0, y + pitch);
      wash.addColorStop(0, plank ? '#997b63' : '#725442');
      wash.addColorStop(0.12, '#e2d7c8');
      wash.addColorStop(0.32, '#fffef7');
      wash.addColorStop(0.7, r() < 0.45 ? '#e3d4bf' : '#f6f1e9');
      wash.addColorStop(1, plank ? '#c3ae99' : '#9e8878');
      g.fillStyle = wash; g.fillRect(0, y, w, pitch + 0.5);
      for (let j = 0; j < 64; j++) {
        brush(r()*w, y + pitch * r(), 15 + r()*154, r()*4 - 2, 1 + r()*4,
          r() < 0.58 ? '#62452f' : '#ffffff', 0.06 + r()*0.24);
      }
      const cx = 38 + r()*(w-76), cy = y + pitch*(0.38+r()*0.28);
      for (let k = 3; k > 0; k--) {
        g.beginPath(); g.ellipse(cx, cy, k*8, k*1.6, -0.06, 0, Math.PI*2);
        g.strokeStyle = '#66473380'; g.lineWidth = 1.5; g.stroke();
        if (k === 1) { g.fillStyle = '#664733ad'; g.fill(); }
      }
      brush(cx-5, cy, -30-r()*55, 2, 2, '#523a2f', 0.65);
      g.fillStyle = '#583e32'; g.fillRect(0, y, w, plank ? 2 : 3);
    }
  });
}

function makeReedRoof3D(T) {
  return gouacheTile3D(T, 283, '#f7f0de', (g, r, brush, w, h) => {
    // Overlapping sheaves, grouped into unequal bundles. The dark undersides
    // are broken by individual ends catching the light.
    for (let row = 3; row >= 0; row--) {
      const y = row * h / 4;
      for (let x = -10; x < w - 10;) {
        const width = 16 + r()*32, drop = r()*13, lean = r()*9 - 4;
        const hue = r() < 0.5 ? '#c5a777' : '#ead6ae';
        for (let j = 0; j < width; j += 2) {
          const end = y + 54 + drop + r()*8 + Math.sin(j/width*Math.PI)*8;
          brush(x+j, end+5, lean, -61, 7, '#9a724e', 0.52);
          brush(x+j, end, lean, -72, 8, hue, 0.94);
        }
        for (let j = 0; j < width*1.4; j++) {
          const end = y + 54 + drop + r()*14;
          brush(x+r()*width, end, lean + r()*5-2, -13-r()*54, 0.7+r()*3.4,
            r() < 0.69 ? '#fffef0' : '#93633a', 0.16+r()*0.39);
        }
        x += width;
      }
    }
  }, 256);
}

function makeWattle3D(T) {
  return gouacheTile3D(T, 415, '#584134', (g, r, brush, w, h) => {
    const pitch = h/8;
    for (let i = 0; i < 8; i++) {
      const y = (i+0.5)*pitch;
      // Willow switches weave alternately in front of and behind the stakes.
      const band = g.createLinearGradient(0, 0, w, 0);
      for (let k = 0; k <= 6; k++) band.addColorStop(k/6, (k+i)%2 ? '#958071' : '#fff2cf');
      for (let layer = 0; layer < 3; layer++) {
        g.beginPath();
        for (let x=0; x<=w; x+=4) {
          const a = x/w*Math.PI*2;
          g.lineTo(x, y+Math.sin(a*3+i)*2+Math.sin(a*2+i)*3-layer*2.6);
        }
        g.strokeStyle = [band,'#fff7de65','#fff8e777'][layer];
        g.lineWidth = [pitch*0.85, pitch*0.39, 1.8][layer]; g.stroke();
      }
      for (let k=0; k<33; k++) brush(r()*w, y+r()*12-6, 12+r()*57, r()*4-2, 2, '#67402c', 0.4);
    }
  }, 128);
}

function makeEarthBrush3D(T, turf) {
  return gouacheTile3D(T, turf ? 503 : 3301, turf ? '#dadfc8' : '#c7bca7', (g, r, brush, w, h) => {
    const palette = turf ? ['#7a7953','#e8d684','#f2fad5','#44563b'] : ['#716156','#a78057','#fff4d5','#fffcf1'];
    for (let i=0; i<3400; i++) {
      const x=r()*w, y=r()*h, large=i<360;
      const len = large ? 28+r()*62 : 3+r()*18;
      const pigment = palette[Math.floor(r()*palette.length)];
      brush(x,y,len, -len*r()*0.65, len*(0.15+r()*0.48), pigment, (large ? 0.13 : 0.24)+r()*0.28);
      if (!large && turf) brush(x,y,r()*6-3,-len,2.5,pigment,0.7);
    }
  }, 512);
}

// The GLB repeats UVs on every beam and each of the six roof slabs. Project
// the grain in house space so a log reads as one log and reeds run downhill.
function cabinSurface3D(source, part) {
  const geo = source.clone();
  const {position: p, normal, uv} = geo.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (part === 'wall') {
      const side = Math.abs(normal.getX(i)) > 0.5;
      const c = geo.attributes.color;
      // Shade the sill and recessed beams below the eaves.
      const shade = y < 0.10 ? 0.62 : y > (side ? 1.46 : 0.88) ? 0.67 : 1;
      if (c) c.setXYZ(i, c.getX(i)*shade, c.getY(i)*shade, c.getZ(i)*shade);
      uv.setXY(i, (side ? z : x) + 0.5, y - 0.06);
      continue;
    }
    // Shorten the overhang along its slope. The matching crossed gable boards
    // end just inside the straw. Leave the stoop, door and shutters in place.
    const endBoard = part === 'trim' && Math.abs(x) > 0.56 && y > 0.7;
    if (part === 'roof' || endBoard) {
      const cut = Math.max(0, Math.abs(z) - 0.38) * 0.42;
      p.setXYZ(i, x, y + cut * 1.77, z - Math.sign(z) * cut);
    }
    if (part === 'roof') {
      const side = Math.abs(normal.getX(i)) > 0.5;
      const c = geo.attributes.color;
      if (side && c) c.setXYZ(i, 0.48, 0.42, 0.36);
      uv.setXY(i, (side ? z : x) * 0.77 + 0.5, 1 - Math.abs(p.getZ(i)) * 1.6);
    } else {
      // Keep the shutter recess and smoke opening dark, the door in vertical boards.
      const door = y > 0 && y < 0.82 && Math.abs(x) < 0.17 && z > 0.45;
      uv.setXY(i, door ? y : uv.getX(i)*0.5, door ? 2*x + 0.5 : uv.getY(i)*0.16 + 0.016);
      const c = geo.attributes.color;
      const windowBand = (y > 0.41 && y < 0.70 && !door) || (y > 1.29 && y < 1.47);
      if (c && windowBand) c.setXYZ(i, c.getX(i)*0.33, c.getY(i)*0.31, c.getZ(i)*0.32);
    }
  }
  if (part !== 'wall') geo.computeVertexNormals();
  return geo;
}

// Pairs of short poles pin the thatch on both sides of the ridge. One mesh
// per kit, shared by every thatched cabin, in the same coordinates as house.glb.
function ridgePoles3D(T) {
  const positions = [], normals = [];
  const rod = new T.CylinderGeometry(0.013, 0.017, 1, 6).toNonIndexed();
  for (const x of [-0.435, -0.232, -0.035, 0.088, 0.302, 0.46]) {
    for (const side of [-1, 1]) {
      const start = new T.Vector3(x, 2.225, -side * 0.056);
      const end = new T.Vector3(x + 0.014 * Math.sin(x * 20), 1.545, side * 0.35);
      const dir = end.clone().sub(start);
      const pole = rod.clone();
      pole.scale(1, dir.length(), 1);
      pole.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0), dir.normalize()));
      pole.translate(...start.lerp(end, 0.5).toArray());
      positions.push(...pole.attributes.position.array);
      normals.push(...pole.attributes.normal.array);
      pole.dispose();
    }
  }
  rod.dispose();
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  return geo;
}

// Contact wash goes on the existing terrain canvas. Keep it local to each
// foundation, including the extensions of longhouses, regardless of sun angle.
function paintFoundation3D(t, h, g, winter) {
  const fit = V3.houseFit?.get(`${g.id}:${h.id}`);
  const fp = houseFootprint(h), scale = fit?.scale ?? 1;
  const w = fp.width * scale, d = fp.depth * scale;
  t.save();
  t.translate(fit?.x ?? h.x, fit?.y ?? h.y);
  t.rotate(houseAngle2D(h,g));
  for (let j=5; j>=0; j--) {
    const pad = 0.22 + j * 0.54;
    t.fillStyle = winter ? 'rgba(49,48,63,0.086)' : 'rgba(58,37,24,0.124)';
    t.beginPath();
    t.roundRect(-w/2-pad, -d/2-pad, w+2*pad, d+2*pad, pad+0.4);
    t.fill();
  }
  t.restore();
}

// Г6. Hand-painted gouache white birch bark with dark horizontal lenticels
// (чечевички) and a rough dark mossy collar near the root (V=0 is base, V=1 is crown).
function makeBirchBarkTex3D(T) {
  const tex = gouacheTile3D(T, 9413, '#efe9dd', (g, r, brush, w, h) => {
    // Warm cream-parchment white bark base (never sterile digital white)
    const gr = g.createLinearGradient(0, h, 0, 0);
    gr.addColorStop(0.0, '#4a3d31');
    gr.addColorStop(0.14, '#8b7e6d');
    gr.addColorStop(0.24, '#e6dfd1');
    gr.addColorStop(0.65, '#f4efe4');
    gr.addColorStop(1.0, '#e8e0cf');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);

    // Subtle warm parchment vertical wash strokes
    for (let i = 0; i < 48; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,250,238,0.22)' : 'rgba(182,168,144,0.18)';
      g.fillRect(r() * w, 0, 6 + r() * 18, h);
    }

    // Dark fissured bark patches near the root base (bottom 22%)
    for (let i = 0; i < 40; i++) {
      const x = r() * w, y = h * (0.76 + r() * 0.24);
      brush(x, y, (r() - 0.5) * 14, 14 + r() * 24, 5 + r() * 7, r() < 0.5 ? '#3b3026' : '#574838', 0.72);
    }

    // Characteristic horizontal charcoal-brown birch lenticels (чечевички) with dry-brush nib!
    for (let i = 0; i < 145; i++) {
      const y = h * (0.04 + r() * 0.78);
      const x = r() * w;
      const len = 18 + r() * 52;
      const thick = 2.2 + r() * 3.8;
      brush(x, y, len, (r() - 0.5) * 3.5, thick, r() < 0.65 ? '#352b23' : '#685440', 0.78);
      if (i % 13 === 0) {
        g.fillStyle = 'rgba(38,30,24,0.82)';
        g.beginPath();
        g.ellipse(x, y, 7 + r() * 9, 4 + r() * 4.5, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  }, 256);
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
