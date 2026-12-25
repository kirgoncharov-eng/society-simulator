// Г5. A kit of reusable props for a whole village. Local +Z faces the street.
// Only the hero's close-up uses the individual cabin mesh from Г4.
// A single batch per detail, shared by the whole island.
function cutStump3D(T) {
  const p = yardPaint3D(T, formRoll3D('stump'));
  p.loft([[[0, -1.0, 0], 1.25], [[0, -0.25, 0], 0.98, 1.02], [[0, 0.52, 0], 0.80, 0.84]], 'log2', 0x8a6848, { seg: 9, ends: 'end1', endColor: 0xe6c491 });
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4, x = Math.sin(a), z = Math.cos(a); p.rod([x * 0.6, 0.02 - i * 0.05, z * 0.6], [x * 1.45, -0.9, z * 1.45], 0.24, 'log1', p.vary(0x7a5a3e), { seg: 5, r2: 0.10 }); }
  p.board([0.42, 0.40, 0.48], [0.48, 0.90, 0.52], [1, 0, 0], 0.16, 0.08, 0xe0b67c);
  return p.finish();
}

function villageProps3D(T, mkPool, mats, wind) {
  const pools = {}, W = YARD_WOOD;
  function model(name, paint, cap = 900) {
    const p = yardPaint3D(T, formRoll3D('yard ' + name)); paint(p);
    pools[name] = mkPool(p.finish(), mats.paint, cap, true, true, true);
  }
  // the lean-to over the firewood: four posts and a roof of split boards
  model('shed', p => {
    for (const x of [-1.75, 1.75]) { p.log([x, -0.3, 0.72], [x, 3.0, 0.74], 0.12, W.dark, { seg: 7 }); p.log([x, -0.3, -0.73], [x, 3.62, -0.74], 0.12, W.dark, { seg: 7 }); p.log([x, 3.72, -1.0], [x, 2.92, 1.05], 0.09, W.dark, { seg: 6 }); p.rod([x, 1.9, 0.72], [x * 0.62, 2.88, 0.74], 0.06, 'log1', W.dark, { seg: 5 }); }
    for (const z of [-0.6, 0.6]) p.log([-1.9, 0.10, z], [1.9, 0.10, z], 0.13, W.dark, { seg: 6 });
    p.log([-2.05, 2.92, 0.80], [2.05, 2.92, 0.80], 0.11, W.dark, { seg: 6 });
    for (let i = -4; i <= 4; i++) p.board([i * 0.46, 3.96, -1.06], [i * 0.46, 2.94 - (i % 3) * 0.02, 1.16 + 0.05 * (i % 3)], [1, 0, 0], 0.45, 0.10, p.vary(i % 3 ? W.grey : W.board, 0.13));
  });
  model('billets', p => { for (let j = 0; j < 2; j++) for (let i = 0; i < 6 - j; i++) { const x = (i - 2.5 + j * 0.5) * 0.52, z = 0.78 + (i % 3) * 0.07; p.log([x, j * 0.45 + 0.27, -0.69], [x, j * 0.45 + 0.27, z], 0.245, i % 3 ? W.log : W.dark, { seg: 7, cut: 0xe8c894, bend: 0 }); } }, 1800);
  model('block', p => YARD_THINGS.block(p, true));
  model('tubs', p => { p.at(-0.66, 0, 0, 0, () => YARD_THINGS.tub(p, 0.60, true)); p.at(0.62, 0, 0.04, 0.4, () => { YARD_THINGS.tub(p, 0.50, false); p.board([-0.5, 1.20, 0], [0.5, 1.20, 0.05], [0, 0, 1], 0.5, 0.09, W.board); }); });
  model('bench', p => { YARD_THINGS.bench(p, 2.8); [[-0.86, 0.36, 0xc87a4e], [-0.02, 0.28, 0xdca468], [0.80, 0.38, 0xa86244]].forEach(([x, r, c]) => p.at(x, 1.10, 0, x, () => YARD_THINGS.pot(p, r, c))); });
  // nets drying on a frame, with floats above and stone weights below
  model('nets', p => {
    for (const x of [-2, 2]) { p.log([x, -0.24, 0], [x, 3.56, 0], 0.11, W.dark, { seg: 6 }); p.rod([x, -0.12, 0.72], [x, 2.1, 0.02], 0.07, 'log1', W.dark, { seg: 5 }); }
    p.log([-2.3, 3.22, 0], [2.3, 3.22, 0], 0.09, W.dark, { seg: 6 });
    for (let i = 0; i <= 10; i++) { const x = (i - 5) * 0.38; for (const s of [-1, 1]) { const n = Math.min(5, s > 0 ? 10 - i : i); if (n) p.rod([x, 3.12, 0.02], [x + s * n * 0.38, 3.12 - n * 0.45, 0.06 + (i % 3) * 0.03], 0.026, 'withe', 0xa89468, { seg: 3 }); }
      if (i % 2) { p.ball(x, 0.82, 0.06, 0.10, 0.13, 0.09, 'stone', p.vary(0x8e877c), { seg: 5, ring: 3 }); p.rod([x, 0.92, 0.06], [x, 1.22, 0.05], 0.02, 'withe', 0xa89468, { seg: 3 }); } else p.rod([x - 0.10, 3.14, 0.05], [x + 0.10, 3.14, 0.05], 0.09, 'birch', 0xf2ead8, { seg: 6 }); }
  });
  // hives cut from hollow logs, each under a board with a stone on it
  model('hives', p => { for (const x of [-0.74, 0.74]) { p.board([x - 0.7, 0.36, 0], [x + 0.7, 0.36, 0], [0, 0, 1], 1.1, 0.14, W.board); for (const z of [-0.4, 0.4]) p.log([x, -0.2, z], [x, 0.32, z], 0.12, W.dark, { seg: 6 }); p.loft([[[x, 0.42, 0], 0.55], [[x, 1.3, 0], 0.60], [[x, 2.1, 0], 0.54]], 'log' + (x > 0 ? 1 : 2), p.vary(W.log), { seg: 11 }); for (const y of [0.72, 1.74]) p.loft([[[x, y, 0], 0.62], [[x, y + 0.10, 0], 0.62]], 'withe', 0xcbb084, { seg: 11 }); p.quad([x - 0.16, 0.95, 0.605], [x + 0.16, 0.95, 0.605], [x + 0.16, 1.10, 0.61], [x - 0.16, 1.10, 0.61], 'dark', 0xffffff); p.board([x - 0.72, 2.16, 0], [x + 0.72, 2.24, 0], [0, 0, 1], 1.36, 0.12, p.vary(W.grey)); p.ball(x + 0.1, 2.36, 0.1, 0.24, 0.16, 0.20, 'stone', 0xa8a094, { seg: 7, ring: 4 }); } });
  model('bed', p => { for (let i = -2; i <= 2; i++) p.ball(0, 0.02, i * 0.74, 0.80, 0.27, 0.46, 'earth', p.vary(0x7e5a3e, 0.08), { seg: 8, ring: 4, lump: 0.10 }); }, 3600);
  model('greens', p => { for (let i = -1; i <= 1; i++) { const z = i * 1.04, j = i % 2 ? 0.10 : -0.10; p.ball(j, 0.52, z, 0.34, 0.33, 0.34, 'leaf', p.vary(0xc2d68e, 0.06), { seg: 7, ring: 4, lump: 0.08 }); for (let a = 0; a < 7; a++) p.leaf([j, 0.26, z], a * 0.9 + i, 0.62, 0.30, 0.9, 0.55, 'leaf', p.vary(a % 2 ? 0x8fae5a : 0xa6c070, 0.08)); } }, 3600);
  // A sagging line with linen, woad and madder. Only the free hems move.
  const line = yardPaint3D(T, formRoll3D('yard linen')), top = x => 3.04 + Math.abs(x) * 0.30 / 2.45, hems = [];
  for (const side of [-1, 1]) { line.log([side * 2.45, -0.3, 0], [side * 2.42, 3.52, 0], 0.095, W.dark, { seg: 6 }); line.rod([side * 2.45, 3.34, 0], [0, 3.04, 0], 0.03, 'withe', 0xcbb084, { seg: 4 }); }
  for (const [x, w, h, colour, band] of [[-1.49, 1.32, 1.55, 0xfff2dc, 0xc86a4c], [0, 1.27, 1.98, 0x7fa0b4, 0xf0dcb0], [1.46, 1.14, 1.35, 0xc97a58, 0xf0dcb0]]) {
    const n = 5, m = 4, at = (i, j) => { const u = x + (i / n - 0.5) * w; return [u, top(u) - h * j / m, 0.10 * Math.cos(i * 2.2 + x) * (0.3 + j / m)]; }, a0 = line.verts();
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) line.quad(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j), 'cloth', j === m - 1 ? band : colour, { n: [i % 2 ? 0.35 : -0.35, 0.1, 1], uv: [[i / n, (j + 1) / m], [(i + 1) / n, (j + 1) / m], [(i + 1) / n, j / m], [i / n, j / m]] });
    hems.push([a0, line.verts()]); for (const edge of [-1, 1]) { const u = x + edge * w * 0.38; line.board([u, top(u) - 0.10, 0], [u, top(u) + 0.20, 0], [1, 0, 0], 0.08, 0.10, 0xe8c894); }
  }
  const textile = line.finish(), pos = textile.attributes.position, hem = new Float32Array(pos.count);
  for (const [a, b] of hems) for (let i = a; i < b; i++) hem[i] = pos.getY(i) < top(pos.getX(i)) - 0.2 ? 1 : 0;
  textile.setAttribute('hem', new T.Float32BufferAttribute(hem, 1));
  const cotton = new T.MeshLambertMaterial({ vertexColors: true, map: yardSheet3D(T), side: T.DoubleSide });
  cotton.onBeforeCompile = shader => {
    shader.uniforms.uWind = wind;
    shader.vertexShader = 'attribute float hem; uniform vec4 uWind;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 rail = instanceMatrix[2].xyz;
      float gust = sin(instanceMatrix[3].x * 0.39 + uWind.x * 2.7 + position.x * 1.2);
      float billow = dot(rail.xz, uWind.yz) * 0.25 + gust * 0.18;
      transformed.z += hem * min(1.2, uWind.w) * billow;
      transformed.y += hem * min(1.2, uWind.w) * billow * billow * 0.42;
    `);
  };
  pools.linen = mkPool(textile, cotton, 540, false, true);
  // flowers by the wall: stalks with leaves, heads of petals round a yellow middle
  const bloom = (p, x, y, z, r, c) => { for (let a = 0; a < 5; a++) p.leaf([x, y, z], a * 1.257, r, r * 0.42, 0.35, 0.4, 'plain', p.vary(c, 0.06)); p.ball(x, y + r * 0.12, z, r * 0.26, r * 0.18, r * 0.26, 'plain', 0xe8b040, { seg: 5, ring: 3, lump: 0 }); };
  model('border', p => { for (let i = 0; i < 13; i++) { const x = (i - 6) * 0.168, z = Math.cos(i * 2.8) * 0.31, y = 0.55 + 0.18 * (i % 5); p.leaf([x, -0.1, z], i * 2.4, y * 0.9, 0.10, 1.1, 0.4, 'blade', p.vary(i % 2 ? 0x86a24f : 0x9aac58, 0.1)); p.leaf([x, 0.0, z], i * 2.4 + 2.2, y * 0.8, 0.13, 0.9, 0.6, 'leaf', p.vary(0x8fa858, 0.1)); if (i % 3 !== 1) { p.rod([x, -0.1, z], [x + z * 0.3, y, z], 0.02, 'blade', 0x7e9650, { seg: 3 }); bloom(p, x + z * 0.3, y, z, 0.20, [0xfff2dc, 0xd86a50, 0xf0b84a][i % 3 || (i % 2)]); } } });
  model('gate', p => YARD_THINGS.gateLeaf(p, 1.75, 1.75), 1800);
  model('verge', p => { for (let i = 0; i < 9; i++) { const x = Math.sin(5 * i) * 0.76, z = Math.cos(4 * i) * 0.38; for (const t of [0, 2.3]) p.leaf([x, -0.12, z], i * 2.4 + t, 0.55 + 0.16 * (i % 3), 0.07, 1.2, 0.5, 'blade', p.vary(i % 3 ? 0x8ca055 : 0xb8ae62, 0.1)); if (i % 4 === 0) { p.rod([x, -0.1, z], [x * 1.1, 0.42, z], 0.018, 'blade', 0x7e9650, { seg: 3 }); bloom(p, x * 1.1, 0.42, z, 0.14, 0xf4cc60); } } }, 7200);
  model('puddle', p => { p.ball(0, 0.0, 0, 1.45, 0.075, 0.92, 'earth', 0x8a6c50, { seg: 12, ring: 4, lump: 0.10 }); p.ball(0, 0.03, 0, 1.28, 0.075, 0.76, 'water', 0x9fb8bc, { seg: 12, ring: 4, lump: 0.10 }); p.ball(0.95, 0.0, 0.42, 0.70, 0.07, 0.44, 'water', 0x9fb8bc, { seg: 9, ring: 4, lump: 0.12 }); });
  return pools;
}

// One pass over the inhabitants. A boarding family counts too, an absent
// owner alone cannot supply the yard with nets or equipment.
function householdLooks3D(world, g) {
  const homes = new Map();
  for (const id of g.members) {
    const a = world._a.get(id);
    if (a?.house == null) continue;
    let family = homes.get(a.house);
    if (!family) homes.set(a.house, family = {money:0, people:0, fish:false});
    family.people++;
    family.money += Math.max(0,a.wealth || 0);
    if (a.job === 'fish') family.fish = true;
  }
  // Shared household goods do not scale one for one with household size.
  // Compare with local means, with absolute floors in a new settlement.
  const means = f => f.money / Math.sqrt(f.people);
  const values = Array.from(homes.values(), means).sort((a,b)=>a-b);
  const median = values[Math.floor(values.length/2)] || 0;
  for (const f of homes.values()) {
    const m = means(f);
    f.level = m < Math.max(12,median*0.62) ? 0
      : m < Math.max(36,median*1.04) ? 1
      : m < Math.max(75,median*1.46) ? 2 : 3;
  }
  return homes;
}

// A street frontage need not be square to the house. Where two rectangular
// fence plans cross, cut both on the same line between the buildings. Keep
// the gate and all outbuildings on their original plots, even across villages.
function fitYardFences3D(world) {
  const layouts = new WeakMap(), lots = [];
  function rect(p,w,d,a) {
    const c=Math.cos(a), s=Math.sin(a);
    return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>({
      x:p.x+i*w*c/2-j*d*s/2, y:p.y+i*w*s/2+j*d*c/2
    }));
  }
  function hull(points) {
    const sorted=points.slice().sort((a,b)=>a.x-b.x || a.y-b.y);
    function half(ps) {
      const q=[];
      for (const p of ps) {
        while (q.length>1) {
          const a=q[q.length-2], b=q[q.length-1];
          if ((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)>1e-7) break;
          q.pop();
        }
        q.push(p);
      }
      q.pop();
      return q;
    }
    return half(sorted).concat(half(sorted.reverse()));
  }
  function add(core,lay,posts=[],owner=null) {
    const border=lay?.fence || core;
    const xs=border.map(p=>p.x), ys=border.map(p=>p.y);
    lots.push({core:hull(core.concat(posts)),buildings:core,lay,owner,minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)});
  }
  for (const g of world.groups) {
    if (!g.home) continue;
    for (const h of g.houses) {
      if (h.ruined) continue;
      const lay=SIM.yardLayout(h), fp=houseFootprint(h);
      const core=rect(h,fp.width,fp.depth,houseAngle2D(h,g));
      for (const o of lay.out) core.push(...rect(o,o.width,o.depth,o.angle));
      let posts=[];
      if (lay.gate) {
        // Protect both gate posts. Keep the original edge first after clipping.
        const [p,q]=lay.fence, yaw=Math.atan2(q.y-p.y,q.x-p.x);
        posts=rect(lay.gate,5.6,0.4,yaw);
        // A turned byre can protrude through a corner of the nominal fence.
        const rear=lay.out.flatMap(o=>rect(o,o.width+1,o.depth+1,o.angle));
        if (rear.length) lay.fence=hull(lay.fence.concat(rear)).reverse();
      }
      layouts.set(h,lay);
      add(core,lay.fence ? lay : null,posts,lay);
    }
    for (const b of publicBuildsOf(g)) {
      if (!PLOT_BUILDINGS_3D.has(b.kind) || b.state==='ruin' || b.state==='burned') continue;
      const fp=buildFootprint(b);
      add(rect(b,fp.width,fp.depth,houseAngle2D(b,g)),null);
    }
  }
  function clip(lay,dist) {
    const poly=lay.fence, next=[];
    for (let i=0;i<poly.length;i++) {
      const p=poly[i], q=poly[(i+1)%poly.length], u=dist(p), v=dist(q);
      if (u>=0) next.push(p);
      if ((u>0 && v<0) || (v>0 && u<0)) {
        const t=u/(u-v);
        next.push({x:p.x+t*(q.x-p.x),y:p.y+t*(q.y-p.y)});
      }
    }
    if (next.length>=3) lay.fence=next;
  }
  // Use the separating axis with the largest clearance. Only opposite
  // entrances on the same patch of street can force us to inset a gate.
  function divide(A,B) {
    let best=null;
    for (const poly of [A,B]) for (let k=0;k<poly.length;k++) {
      const p=poly[k], q=poly[(k+1)%poly.length];
      const x=q.y-p.y, y=p.x-q.x, len=Math.hypot(x,y);
      const dot=v=>(v.x*x+v.y*y)/len;
      const a=A.map(dot), b=B.map(dot);
      for (const sign of [1,-1]) {
        const lo=sign>0?Math.max(...a):-Math.min(...a);
        const hi=sign>0?Math.min(...b):-Math.max(...b);
        if (hi-lo>(best?.gap ?? 0.1)) best={gap:hi-lo,lo,hi,axis:v=>sign*dot(v)};
      }
    }
    return best;
  }
  lots.sort((a,b)=>a.minX-b.minX);
  for (let i=0;i<lots.length;i++) for (let j=i+1;j<lots.length;j++) {
    const a=lots[i], b=lots[j];
    if (b.minX>a.maxX+0.8) break;
    if ((!a.lay && !b.lay) || b.minY>a.maxY+0.8 || a.minY>b.maxY+0.8) continue;
    const split=divide(a.core,b.core) || divide(hull(a.buildings),hull(b.buildings));
    if (!split) continue;
    const {gap,axis,lo,hi}=split, pad=Math.min(gap*0.25,0.7);
    const left=(b.lay?(lo+hi)/2:hi)-pad, right=(a.lay?(lo+hi)/2:lo)+pad;
    if (a.lay) clip(a.lay,p=>left-axis(p));
    else if (a.owner) (a.owner.limits ??= []).push(p=>axis(p)<=right-0.32);
    if (b.lay) clip(b.lay,p=>axis(p)-right);
    else if (b.owner) (b.owner.limits ??= []).push(p=>axis(p)>=left+0.32);
  }
  for (const {lay} of lots) {
    if (!lay) continue;
    // Put the gate edge first for both wattle and moving gate leaves.
    const f=lay.fence, g=lay.gate;
    // A bisector can leave a tiny bevel shorter than one wattle panel.
    for (let i=f.length-1;i>=0 && f.length>3;i--) {
      const p=f[i], q=f[(i+1)%f.length];
      if (Math.hypot(p.x-q.x,p.y-q.y)<0.81) f.splice(i,1);
    }
    let best=Infinity, first=0, gate=g;
    for (let i=0;i<f.length;i++) {
      const p=f[i], q=f[(i+1)%f.length], dx=q.x-p.x, dy=q.y-p.y;
      const d=Math.hypot(dx,dy);
      if (d<5.4) continue;
      const u=Math.max(2.65,Math.min(d-2.65,((g.x-p.x)*dx+(g.y-p.y)*dy)/d));
      const x=p.x+dx*u/d, y=p.y+dy*u/d, err=Math.hypot(g.x-x,g.y-y);
      if (err<best) { best=err; first=i; gate=err<1e-6?g:{x,y}; }
    }
    lay.fence=f.slice(first).concat(f.slice(0,first));
    lay.gate=gate;
  }
  return layouts;
}

function visualYard3D(h) {
  return V3.yardLayouts?.get(h) ?? SIM.yardLayout(h);
}

// Stable positions in the fitted house frame, real fence in its own frame.
// Keep a corridor clear between the doorstep and the gate even on skewed lots.
function furnishVillageYard3D(yards, g, h, family, season, dry, wet) {
  const fit = V3.houseFit?.get(g.id+':'+h.id), fp = houseFootprint(h);
  const W = fp.width*(fit?.scale || 1)/2, D = fp.depth*(fit?.scale || 1)/2;
  const ox=fit?.x ?? h.x, oz=fit?.y ?? h.y, base=gh(ox,oz);
  const lay=visualYard3D(h), gate=lay.gate || h.entrance || h.frontage;
  const a=h.angle ?? houseAngle2D(h,g), entrance=h.entrance || gate;
  const r=a+(entrance && (entrance.y-oz)*Math.cos(a)<(entrance.x-ox)*Math.sin(a)?Math.PI:0);
  const ca=Math.cos(r), sa=Math.sin(r);
  const local=p=>[(p.x-ox)*ca+(p.y-oz)*sa,(p.y-oz)*ca-(p.x-ox)*sa];
  const fence=lay.fence?.map(local), [gx,gz]=gate?local(gate):[0,D+3];
  const skip='h:'+g.id+':'+h.id, occupied=[];
  const flip=(Math.round(h.x*37+h.y*53)&1)?1:-1;
  const sides=[flip,-flip], {level}=family;
  const leaf=V3.villageYards.leaf[season];
  function put(kind,x,z,rot,s=1,sy=s,tint,dy=0) {
    const u=ox+x*ca-z*sa, v=oz+x*sa+z*ca;
    yards[kind].add(u,gh(u,v)+dy,v,s,sy,s,-(r+rot),tint);
  }
  function inside(x,z) {
    if (!fence) return Math.abs(x)<W+3.4 && z<D+3.1 && z>-D-7.7;
    for(let i=0;i<fence.length;i++) {
      const [u,v]=fence[i], [p,q]=fence[(i+1)%fence.length], dx=p-u, dz=q-v;
      if (((x-u)*dz-(z-v)*dx)*Math.sign(v*dx-u*dz)<0.12*Math.hypot(dx,dz)) return false;
    }
    return true;
  }
  function room(x,z,w,d) {
    if (Math.abs(x)<W+0.3+w && Math.abs(z)<D+0.3+d) return false;
    if (z+d>D && Math.abs(x-gx*Math.min(1,Math.max(0,(z-D)/Math.max(0.3,gz-D))))<1.54+w) return false;
    if (occupied.some(b=>Math.abs(x-b.x)<w+b.w+0.12 && Math.abs(z-b.z)<d+b.d+0.12)) return false;
    const height=gh(ox+x*ca-z*sa,oz+x*sa+z*ca);
    if (Math.abs(height-base)>2 || height<WATER_Y+0.65) return false;
    for(const i of [-1,1]) for(const j of [-1,1]) {
      const u=x+w*i, v=z+d*j, X=ox+u*ca-v*sa, Z=oz+u*sa+v*ca;
      if (!inside(u,v) || lay.limits?.some(ok=>!ok({x:X,y:Z})) || Math.abs(gh(X,Z)-height)>0.31 ||
          isPointInsideOtherBuilding3D(X,Z,skip,0.21)) return false;
    }
    occupied.push({x,z,w,d});
    return true;
  }
  if (fence) {
    const [[x,z],[u,v]]=fence, ang=Math.atan2(v-z,u-x), span=Math.min(2.4,Math.hypot(u-x,v-z)*0.26);
    for (const s of [-1,1]) {
      const px=gx+s*span*Math.cos(ang), pz=gz+s*span*Math.sin(ang);
      const X=ox+px*ca-pz*sa, Z=oz+px*sa+pz*ca;
      if (gh(X,Z)>WATER_Y+0.45 && Math.abs(gh(X,Z)-base)<2.4 && !isPointInsideOtherBuilding3D(X,Z,skip,0.2))
        put('gate',px,pz,ang+Math.PI/2+s*0.49,1,1.2);
    }
    if (wet) {
      const px=gx-Math.sin(ang)*1.8, pz=gz+Math.cos(ang)*1.8;
      const X=ox+px*ca-pz*sa, Z=oz+px*sa+pz*ca;
      if (gh(X,Z)>WATER_Y+0.6 && Math.abs(gh(X+1,Z)-gh(X-1,Z))<0.18 &&
          Math.abs(gh(X,Z+1)-gh(X,Z-1))<0.18 && !isPointInsideOtherBuilding3D(X,Z,skip,1.2)) put('puddle',px,pz,ang);
    }
  }
  // End-on drying frames and side sheds trade places with the sunken beds
  // where a store, slope or the next house takes up the usual space.
  function flank(kind,offset,w,d,slots) {
    for(const s of sides) for(const z of slots) {
      const x=s*(W+offset);
      if (!room(x,z,w,d)) continue;
      const yaw=-s*Math.PI/2;
      put(kind,x,z,yaw);
      if (kind==='shed') {
        const fuel=Math.max(0,(g.fuel || 0)-(g.wattleNeed?1:0))/Math.max(1,g.hearths || 0);
        if (fuel>0) put('billets',x,z,yaw,1,Math.min(1,0.42+fuel));
        if (fuel>1.5) put('billets',x,z,yaw,1,0.9,null,1);
      }
      return true;
    }
    return false;
  }
  if (family.fish) flank('nets',2.24,0.65,2.21,[D-2.4,0,-D+2,-D-2.3]);
  if (h.out?.hives) flank('hives',1.49,0.79,1.49,[-D+1.6,-D-2,0,D-1.7]);
  if (level>=2 || (level && g.fuel>(g.wattleNeed?1:0))) flank('shed',1.63,1.05,2.09,[0,-D+2,D-2.3]);
  // Leave the door, fish rack and wood store clear. A household with
  // several residents can dry linen on one free flank of its plot.
  if (season && family.people > 1 && !family.fish) {
    flank('linen',1.84,0.68,2.63,[D-1.5,0,-D+2,-D-2.8]);
  }
  if (level) {
    for (const s of sides) {
      const kind = s===flip ? 'tubs' : 'bench';
      if (kind==='bench' && (level<2 || !(g.pots>=1))) continue;
      const x=s*W*0.65, z=D+1.22;
      if (room(x,z,kind==='bench'?1.39:1.22,0.65)) put(kind,x,z,0);
      else flank(kind,1.36,0.65,1.42,[D-1.1,-D+1.6,-D-2]);
    }
    if (g.tools>=1 && (level===3 || (level===2 && !family.fish))) flank('block',1.68,1.12,1.08,[D+0.58,D-1.4,-D+1.5]);
  }
  if (season && !dry) for (const s of sides) {
    const x = s*(W-1.55), z = D+1.08;
    if (room(x,z,1.08,0.51)) put('border',x,z,0,0.81,season===1?0.78:1.18);
    else if (s === flip) flank('border',1.08,0.59,1.39,[D+1.06,D-1.42,-D+1.56]);
  }
  const count = level+1;
  let beds=0;
  for(const s of sides) for(const z of [-D-1.93,-D+1.98,0,D-1.85]) for (const gap of [1.24,2.88]) {
    if (beds>=count) break;
    const x=s*(W+gap);
    if (!room(x,z,0.72,1.87)) continue;
    put('bed',x,z,0);
    if (season) put('greens',x,z,0,1,(dry?0.56:1)*(season===1?0.74:1),leaf);
    beds++;
  }
  if (season && fence) for (let i=0;i<fence.length;i++) {
    const [x,z]=fence[i], [a,b]=fence[(i+1)%fence.length];
    for (const k of [0.06,0.24,0.78]) {
      const u=(x+(a-x)*k)*0.89, v=(z+(b-z)*k)*0.89;
      if (room(u,v,0.66,0.48)) put('verge',u,v,x+k,0.9,1.1,leaf);
    }
  }
}

function updateVillageYards3D(world, season) {
  const data=V3.villageYards, lod=V3.lod;
  const wet = V3.air.puddles, dry=world.tick<(world.drought || 0);
  if (data.world===world && data.tick===world.tick && data.builds===V3.objBuilds && data.wet===wet && data.dry===dry) return;
  const groups=[], keys=[season,wet,dry,lod,V3.objBuilds];
  if (lod===2) for (const g of world.groups) {
    if (!g.home || !g.houses.length) continue;
    const households=householdLooks3D(world,g);
    keys.push(g.id,Math.ceil((g.fuel||0)/Math.max(1,g.hearths||0)*10),!!g.wattleNeed,g.tools>=1,g.pots>=1);
    for (const h of g.houses) {
      const f=households.get(h.id);
      if (!f || h===V3.yardDetail?.h || normalizeBuildState(h)!=='standing') continue;
      keys.push(h.id,f.level,f.fish,f.people>1,!!h.out?.fence,!!h.out?.hives,!!h.out?.store,!!h.out?.barn);
      groups.push([g,h,f]);
    }
  }
  const key=keys.join('|'), same=data.world===world && key===data.key;
  Object.assign(data,{key,world,tick:world.tick,builds:V3.objBuilds,wet,dry});
  if (same) return;
  const pools=Object.values(data.props);
  for (const p of pools) p.reset();
  for (const [g,h,f] of groups) furnishVillageYard3D(data.props,g,h,f,season,dry,wet);
  for (const p of pools) p.commit();
  data.stats={homes:groups.length, fishing:groups.filter(v=>v[2].fish).length,
    lines:data.props.linen.count, borders:data.props.border.count, nets:data.props.nets.count, benches:data.props.bench.count, beds:data.props.bed.count};
}

// Engine trailMask excludes town streets from the long-distance graph.
// Trace only the travelled sections of the actual plan. The threshold is
// PATH_WEAR from 31-trails.js. Unused approaches fade back to grass.
function paintYardWalks3D(t, world, g, plan, winter, sampleLane) {
  const wear = world.trailGround?.wear;
  if (!wear?.length || !plan?.paths?.length) return;
  const n = Math.sqrt(wear.length), cell = 1000/n;
  function traffic(x,z) {
    if (x<0 || z<0 || x>=1000 || z>=1000) return 0;
    const count=wear[Math.floor(z/cell)*n+Math.floor(x/cell)];
    return count<105?0:Math.min(1,Math.sqrt(count/1120));
  }
  function trace(points, skip, approach) {
    let prev=null;
    for (let j=1;j<points.length;j++) {
      const a=points[j-1], b=points[j], dx=b.x-a.x, dz=b.y-a.y;
      const length=Math.hypot(dx,dz);
      if (length<0.01) continue;
      const steps=Math.ceil(length/1.28);
      for(let i=j===1?0:1;i<=steps;i++) {
        const x=a.x+dx*i/steps, z=a.y+dz*i/steps;
        const strength=traffic(x,z);
        if (!strength || gh(x,z)<WATER_Y+0.46 || isPointInsideOtherBuilding3D(x,z,skip,0.38)) {
          prev=null;
          continue;
        }
        if (prev) {
          const k=Math.min(prev.strength,strength), u=Math.sin(x*1.1+z*0.7);
          const nx = -(z - prev.z) / (Math.hypot(x - prev.x, z - prev.z) || 1);
          const nz = (x - prev.x) / (Math.hypot(x - prev.x, z - prev.z) || 1);
          t.beginPath(); t.moveTo(prev.x,prev.z); t.lineTo(x,z);
          t.globalAlpha=(approach?0.36:0.22)*k;
          t.strokeStyle=winter?'#6d655c':'#74431e';
          t.lineWidth=2.0+2.7*k+u*0.35; t.stroke();
          t.globalAlpha=(approach?0.60:0.38)*k;
          t.strokeStyle=winter?'#b5ab9f':'#e4be84';
          t.lineWidth=0.55+1.75*k+u*0.30; t.stroke();
          // Twin darker cart/foot ruts (колеи) along heavily walked spans
          if (!approach && k > 0.36) {
            const ro = 0.72 + 0.55 * k;
            t.globalAlpha = (winter ? 0.24 : 0.38) * k;
            t.strokeStyle = winter ? '#5e5852' : '#58381d';
            t.lineWidth = 0.42 + 0.36 * k;
            for (const sgn of [-1, 1]) {
              t.beginPath();
              t.moveTo(prev.x + nx * sgn * ro, prev.z + nz * sgn * ro);
              t.lineTo(x + nx * sgn * ro, z + nz * sgn * ro);
              t.stroke();
            }
          }
          // Irregular dry brush marks, always inside a travelled span.
          const side=u>0?1:-1;
          t.globalAlpha=0.48*k;
          t.fillStyle=winter?'#7b7879':'#845326';
          t.beginPath();
          t.ellipse(x-side*dz/length*1.31,z+side*dx/length*1.31,
            0.25+0.23*Math.abs(u),0.17,Math.atan2(dz,dx),0,Math.PI*2);
          t.fill();
        }
        prev={x,z,strength};
      }
    }
  }
  t.save();
  const homes=new Map(g.houses.map(h=>[h.id,h]));
  for(const path of plan.paths) {
    if (!path.points || path.points.length<2) continue;
    if (path.kind!=='yard') {
      trace(sampleLane(path.points,path.kind==='street'?1.55:1.05,0),null,false);
      continue;
    }
    const h=homes.get(path.house);
    if (!h || h.ruined) continue;
    const fit=V3.houseFit?.get(g.id+':'+h.id), x=fit?.x ?? h.x, z=fit?.y ?? h.y;
    const gate=visualYard3D(h)?.gate || h.entrance;
    if (!gate) continue;
    const ax=gate.x-x, az=gate.y-z, dist=Math.hypot(ax,az);
    if (dist<1) continue;
    const f=Math.min(1,(houseFootprint(h).depth*(fit?.scale||1)/2)/dist);
    const points=path.points.slice(0,-1);
    points.push(gate,{x:x+ax*f,y:z+az*f});
    trace(points,'h:'+g.id+':'+h.id,true);
  }
  t.restore();
}

// Only compact static, non-pickable batches. Keep the full source arrays so
// orbiting or zooming out never loses instances, colours or their transforms.
function cullVillageInstances3D() {
  const v=V3, cache=v.villageYards;
  const T=v.kit.T;
  if (!cache.meshes) {
    const staticPools=Object.values(v.kit.pools).filter(p=>p.colored);
    const g6Meshes=typeof getNatureG6CullMeshes3D==='function' ? getNatureG6CullMeshes3D() : [];
    cache.meshes=[v.trees,v.trunks,v.bushes,v.hills,v.flora,v.crops,...staticPools.map(p=>p.mesh),
      ...Object.values(cache.props).map(p=>p.mesh), ...g6Meshes].filter(Boolean);
    cache.sources=new WeakMap();
    cache.projection=new T.Matrix4();
    cache.sphere=new T.Sphere();
    cache.matrix=new T.Matrix4();
  }
  v.cam.updateMatrixWorld();
  v.projMat.multiplyMatrices(v.cam.projectionMatrix,v.cam.matrixWorldInverse);
  const moved=!cache.projection.equals(v.projMat);
  if (moved) {
    cache.projection.copy(v.projMat);
    v.frustum.setFromProjectionMatrix(v.projMat);
  }
  const camX = v.cam.position.x, camY = v.cam.position.y, camZ = v.cam.position.z;
  for(const m of cache.meshes) {
    if (!m.visible) continue;
    const mat=m.instanceMatrix, rgb=m.instanceColor;
    if (!rgb) continue;
    let src=cache.sources.get(m);
    const changed=!src || src.version!==mat.version;
    if (changed) {
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      const n=m.count;
      src={n, matrices:mat.array.slice(0,n*16), colors:rgb.array.slice(0,n*3),
        spheres:new Float32Array(n*4), shown:new Uint8Array(n)};
      cache.sources.set(m,src);
      for(let i=0;i<n;i++) {
        const s=cache.sphere.copy(m.geometry.boundingSphere).applyMatrix4(cache.matrix.fromArray(src.matrices,i*16));
        s.center.toArray(src.spheres,i*4);
        src.spheres[i*4+3]=s.radius+(m.castShadow?16:3);
      }
    }
    if (!changed && !moved && m.count===src.drawn) continue;
    const maxD = m.userData?.g6MaxDist || 0;
    const maxD2 = maxD > 0 ? maxD * maxD : 0;
    let count=0, rewrite=changed || m.count!==src.drawn;
    for(let i=0;i<src.n;i++) {
      const sx = src.spheres[i*4], sy = src.spheres[i*4+1], sz = src.spheres[i*4+2], sr = src.spheres[i*4+3];
      let show = 1;
      if (maxD2 > 0) {
        const dx = sx - camX, dy = sy - camY, dz = sz - camZ;
        if (dx*dx + dy*dy + dz*dz > maxD2) show = 0;
      }
      if (show) {
        cache.sphere.center.set(sx, sy, sz);
        cache.sphere.radius = sr;
        show = +v.frustum.intersectsSphere(cache.sphere);
      }
      if (show!==src.shown[i]) rewrite=true;
      src.shown[i]=show;
      if (!show) continue;
      if(rewrite) {
        for(let j=0;j<16;j++) mat.array[count*16+j]=src.matrices[i*16+j];
        for(let j=0;j<3;j++) rgb.array[count*3+j]=src.colors[i*3+j];
      }
      count++;
    }
    m.count=src.drawn=count;
    if (rewrite && count && !changed) mat.needsUpdate=rgb.needsUpdate=true;
    src.version=mat.version;
  }
}
