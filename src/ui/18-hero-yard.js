/* Г4. One inhabited yard, in the fitted cabin's frame (+Z points towards the door).
   None of the visual samples consume the world's RNG or enter the save. */
function heroHome3D(world) {
  const a = world.hero && !world.hero.dead && world._a.get(world.hero.id);
  if (!a?.house) return null;
  const g = world._g.get(a.group), h = g?.houses.find(o => o.id === a.house);
  return h && !h.ruined ? { a, g, h } : null;
}

function heroYardKey3D(world, season, lod) {
  const home = lod === 2 && V3.kit.pools.houseWall && heroHome3D(world);
  const old = V3.yardDetail, h = home?.h;
  if (!h || h.kind !== 'house' || h.earth || normalizeBuildState(h) !== 'standing' ||
      Math.hypot(V3.ctl.target.x - h.x, V3.ctl.target.z - h.y) > (old ? 145 : 125)) {
    if (old) {
      old.mesh?.removeFromParent();
      old.mesh?.geometry.dispose();
      old.wash?.geometry.dispose();
      V3.yardDetail = null;
    }
    return '';
  }
  const {a, g} = home;
  const wet = season !== 0 && ['rain','storm'].includes(world.weather?.kind);
  const dry = world.tick < (world.drought || 0);
  const fuel = Math.max(0, (g.fuel || 0) - (g.wattleNeed ? 1 : 0)) / Math.max(1, g.hearths);
  const logs = Math.min(32, Math.ceil(fuel * 8) + Math.floor(world.hero.logs || 0));
  const pots = Math.min(3, Math.floor(g.pots || 0)), axe = g.tools >= 1;
  const stamp = [world.tick, season, wet, dry, logs, pots, axe, a.job, h.roof, h.out?.fence, h.out?.store].join('/');
  if (old?.h === h && old.a === a && old.stamp === stamp) return old.key;
  const fish = a.job === 'fish' || SIM.housemates(world, a)?.with.some(m => m.job === 'fish');
  const animals = SIM.householdView(world, a.id)?.house?.animals || {};
  const stock = ['cow','sheep','goat','pig'].filter(k => animals[k] >= 0.5);
  const key = [g.id, h.id, season, wet, dry, logs, pots, axe, fish, ...stock, h.roof, h.out?.fence, h.out?.store].join('/');
  V3.yardDetail = { ...home, stamp, key, season, wet, dry, logs, pots, axe, fish, stock,
    mesh: old?.mesh, wash: old?.wash, built: old?.built, stalls: old?.stalls };
  return key;
}

// Bake the small parts once into a single indexed, vertex-coloured draw.
function yardBatch3D(T, segments = 9) {
  const pos = [], norm = [], rgb = [], uv = [], indices = [];
  const cube = new T.BoxGeometry(), pole = new T.CylinderGeometry(1, 1, 1, segments);
  const twig = new T.CylinderGeometry(1, 1, 1, 5);
  const pebble = new T.IcosahedronGeometry(1), ring = new T.TorusGeometry(1, 0.12, 5, 12);
  const v = new T.Vector3(), up = new T.Vector3(0, 1, 0), q = new T.Quaternion(), c = new T.Color();
  function add(geo, x,y,z, w,h,d, color, rot) {
    const start = pos.length / 3, p = geo.attributes.position, n = geo.attributes.normal;
    c.set(color);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).set(v.x*w, v.y*h, v.z*d);
      if (rot) v.applyQuaternion(rot);
      pos.push(x + v.x, y + v.y, z + v.z);
      // Run the dry brush along each beam, using a different row of the Г3 tile per log.
      if (geo === pole && h > 1.3) {
        uv.push(p.getY(i)*h*0.11 + x*0.2 + z*0.18, (start%5 + 0.51 + (rot ? v.y*1.27 : p.getX(i)*0.36))*0.2);
      } else if (geo === cube && h > 1.2) {
        uv.push(p.getY(i)*h*0.18, 0.11 + 0.14*p.getX(i));
      } else uv.push(0.31,0.092);
      v.fromBufferAttribute(n, i).set(v.x/w, v.y/h, v.z/d).normalize();
      if (rot) v.applyQuaternion(rot);
      norm.push(v.x,v.y,v.z);
      rgb.push(c.r,c.g,c.b);
    }
    if (geo.index) for (const i of geo.index.array) indices.push(start + i);
    else for (let i = 0; i < p.count; i++) indices.push(start + i);
  }
  function beam(x,y,z, X,Y,Z, width,color, depth) {
    const len = v.set(X-x,Y-y,Z-z).length();
    if (len < 0.001) return;
    q.setFromUnitVectors(up, v.normalize());
    add(depth ? cube : width<0.12 ? twig : pole, (x+X)/2,(y+Y)/2,(z+Z)/2, width,len,depth || width,color,q);
  }
  function finish() {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(norm,3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb,3));
    geo.setIndex(indices);
    return geo;
  }
  return {
    scaleShell(k) { for (let i=0; i<pos.length; i++) pos[i]*=k; },
    box: (...args) => add(cube, ...args), stone: (...args) => add(pebble, ...args),
    hoop: (x,y,z,r,col) => add(ring,x,y,z,r,r,r,col),
    cyl: (x,y,z,r,h,col) => add(pole,x,y,z,r,h,r,col), beam, finish
  };
}

// The same joinery is baked into a shared shell per size for ordinary houses.
// Only the hero's roof has individually cut straw and terrain-fitted steps.
function cabinJoinery3D(T,batch,w,d,H,wall,roof,ground,roll) {
  const {box,beam,cyl,hoop}=batch, A=w/2, F=d/2;
  const pick=arr=>arr[Math.floor(roll()*arr.length)];
  const timber = [0xa26b43,0x97633d,0xba8454,0xaf7a4a], sawn = [0xedc184,0xd9a068,0xf7ce90];
  const shadow = 0x39251e, dark = 0x593722, bark = 0x724427, iron = 0x48413b;
  // Alternate through-logs and show the lighter cut, bark and heartwood at their ends.
  const step = H/9, R = step*0.55;
  const logColor = i => wall.clone().lerp(new T.Color(pick(timber)),0.61).multiplyScalar(i<1 || i>7 ? 0.83 : 1.36);
  box(0,H/2-0.12,0,w-0.12,H+0.32,d-0.12,shadow);
  for (let i=0;i<10;i++) {
    const y = (i+0.22)*step, ex = A+0.56+roll()*0.16, ez = F+0.57+roll()*0.14;
    for (const s of [-1,1]) {
      if (i<9) beam(-ex,y,s*F,ex,y,s*F,R,logColor(i));
      beam(s*A,y+step/2,-ez,s*A,y+step/2,ez,R,logColor(i));
      for (const t of [-1,1]) {
        if (i<9) beam(t*ex,y,s*F,t*(ex+0.03),y,s*F,R*0.83,pick(sawn));
        beam(s*A,y+step/2,t*ez,s*A,y+step/2,t*(ez+0.03),R*0.83,pick(sawn));
      }
    }
  }
  for (const s of [-1,1]) {
    for (let i=0; i<8; i++) {
      const y = H+(i+0.64)*step, half = F*(1.05-i*0.127);
      beam(s*A,y,-half,s*A,y,half,R,logColor(10));
    }
    box(s*(A+0.32),H+1.91,0,0.14,0.89,2.06,0x241913);
    for (const t of [-1,1]) {
      box(s*(A+0.43),H+1.91,t*0.94,0.2,1.17,0.18,bark);
      box(s*(A+0.43),H+1.91+t*0.53,0,0.21,0.16,2.4,pick(timber));
      const x = s*(w*0.635);
      beam(x,H*0.94,t*d*0.62,x,H*2.19,-t*d*0.084,0.18,dark);
    }
    if (roof === 'thatch') for (let i=0;i<73;i++) {
      const x = (roll()-0.5)*w*1.24;
      beam(x,H*1.06,s*d*0.58,x+roll()*0.09,H*0.99-roll()*0.073,s*d*0.616,0.026+roll()*0.027,pick([0x7c461d,0x97652d,0xb07a3a]));
    }
  }
  box(w*0.18,1.88*H,-d*0.22,0.89,0.56*H,0.9,dark);
  box(w*0.18,2.16*H,-d*0.22,1.03,0.18,1.04,bark);
  box(w*0.18,2.18*H,-d*0.22,0.75,0.05,0.74,shadow);

  // Sliding shutters, iron latch and wooden stoop.
  const door = F+0.4;
  box(0,2.33,door,2.48,4.14,0.21,shadow);
  for (let i=-2;i<=2;i++) box(i*0.41,2.34,door+0.14,0.39,3.76,0.19,pick(timber));
  for (const s of [-1,1]) {
    box(s*1.21,2.32,door+0.17,0.31,4.16,0.36,dark);
    box(0,2.32+s*1.37,door+0.27,2.02,0.2,0.14,bark);
    for (const x of [-0.85,0.85]) cyl(x,2.32+s*1.37,door+0.35,0.052,0.1,iron);
    const x = s*A*0.62;
    box(x,3.18,door-0.1,2.13,0.9,0.19,0x281d16);
    for (const t of [-1,1]) box(x,3.18+t*0.48,door+0.1,2.44,0.19,0.3,pick(timber));
    for (let j=0;j<3;j++) box(x+s*(0.18+j*0.32),3.18,door+0.11,0.3,0.81,0.16,pick(timber));
    box(x+s*0.16,3.18,door+0.23,0.09,0.79,0.11,dark);
  }
  box(0,4.4,door+0.22,3.12,0.32,0.46,0xbc8858);
  box(0.72,2.2,door+0.27,0.24,0.54,0.09,iron);
  hoop(0.72,2.06,door+0.38,0.2,iron);
  for (let i=0;i<3;i++) {
    const z = door+0.45+i*0.39, top = 0.56-i*0.15, base = Math.min(top-0.15,ground(0,z)-0.14);
    box(0,(base+top)/2,z,2.87-i*0.15,top-base,0.38,pick(timber));
  }
}

function sharedCabin3D(T, depth) {
  const batch=yardBatch3D(T,6);
  let seed=depth*137;
  const roll=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  cabinJoinery3D(T,batch,10,depth,5.6,new T.Color(0xb18e66),null,()=>0,roll);
  return batch.finish();
}

function buildHeroYard3D(B, yaw, w, d, H, wall, roof, night, scale=1) {
  const Y = V3.yardDetail, T = B.kit.T, angle = B.angle + yaw;
  const A = w/2, F = d/2, ca = Math.cos(angle), sa = Math.sin(angle);
  if (night) for (const sign of [-1,1]) {
    B.put('glowBox', sign*A*0.62, 3.18*scale, (F+0.38*scale)*Math.cos(yaw), 1.76*scale,0.68*scale,0.08, null, yaw);
  }
  const lay = visualYard3D(Y.h);
  const sig = [Y.key,JSON.stringify(lay.fence),lay.limits ? V3.objBuilds : 0,B.x,B.y,B.z,angle,w,d,wall.getHex(),V3.padKey].join('|');
  if (Y.mesh && Y.built === sig) return;
  const batch = yardBatch3D(T), {box,beam,cyl,stone} = batch;
  let seed = Math.floor(Y.h.x*319 + Y.h.y*97);
  const roll = () => ((seed = Math.imul(1664525,seed) + 1013904223 >>> 0) / 4294967296);
  const pick = arr => arr[Math.floor(roll()*arr.length)];
  const timber = [0xa26b43,0x97633d,0xba8454,0xaf7a4a], sawn = [0xedc184,0xd9a068,0xf7ce90];
  const shadow = 0x39251e, dark = 0x593722, bark = 0x724427, iron = 0x48413b;
  const world = (x,z) => [B.x+x*ca-z*sa, B.z+x*sa+z*ca];
  const ground = (x,z) => gh(...world(x,z)) - B.y;
  const local = p => [(p.x-B.x)*ca+(p.y-B.z)*sa, (p.y-B.z)*ca-(p.x-B.x)*sa];
  const bounds = lay?.fence?.map(local);
  const skip = 'h:' + Y.g.id + ':' + Y.h.id;
  function clear(x,z,pad = 0.25) {
    const [wx,wz] = world(x,z), y = gh(wx,wz);
    if (y < WATER_Y+0.45 || Math.abs(y-B.y)>1.5 || isPointInsideOtherBuilding3D(wx,wz,skip,pad)) return false;
    if (lay.limits?.some(ok=>!ok({x:wx,y:wz}))) return false;
    if (!bounds?.length) return Math.abs(x)<8.5-pad && z<7.8-pad && z>-14+pad;
    return bounds.every(([u,v],i) => {
      const [p,q] = bounds[(i+1)%bounds.length], dx=p-u, dz=q-v;
      return ((x-u)*dz-(z-v)*dx)*Math.sign(v*dx-u*dz) >= pad*Math.hypot(dx,dz);
    });
  }

  // Soft contact shadows follow the terrain even on devices without shadow maps.
  const dust = [], tone = [];
  function dab(x,z,rx,rz,opacity,col=0x311d12) {
    const c = new T.Color(col);
    function vertex(u,v,alpha) {
      dust.push(u,ground(u,v)+0.053,v);
      tone.push(c.r,c.g,c.b,alpha);
    }
    for (let i=0;i<12;i++) {
      vertex(x,z,opacity);
      for (const j of [i,i+1]) {
        const a=j*Math.PI/6;
        vertex(x+rx*Math.sin(a),z+rz*Math.cos(a),0);
      }
    }
  }
  dab(0,F+0.7,6.7,2.5,0.67);
  for (const s of [-1,1]) dab(s*A,0,2.1,F+2.4,0.54);

  // Scale only the cabin. The gate, outdoor props and sampled terrain stay
  // in world units. Steps still reach the sloping ground.
  cabinJoinery3D(T,batch,w/scale,d/scale,H/scale,wall,roof,
    (x,z)=>ground(x*scale,z*scale)/scale,roll);
  batch.scaleShell(scale);

  function tub(x,z,r) {
    const y = ground(x,z);
    dab(x,z,r*2.4,r*1.84,0.76);
    cyl(x,y+1.1*r,z,r,2.36*r,0xb67b44);
    for (const k of [0.24,1.77,2.22]) cyl(x,y+k*r,z,r*1.05,0.14*r,iron);
    cyl(x,y+2.31*r,z,r*0.85,0.07*r,shadow);
    cyl(x,y+2.36*r,z,r*0.74,0.05*r,0x729897);
  }
  for (const [x,r] of [[-3.64,0.57],[-2.34,0.49]]) if (clear(x,F+1.06,r)) tub(x,F+1.06,r);
  if (clear(3.06,F+0.93,0.58) && clear(4.25,F+0.93,0.48)) {
    const z=F+0.93;
    for (const x of [2.09,4.04]) box(x,0.4,z,0.25,1.24,0.64,dark);
    box(3.06,1.09,z,2.98,0.24,0.88,0xbd804a);
    for (let i=0;i<Y.pots;i++) {
      const x = 2.18+i*0.85, r = [0.37,0.29,0.4][i], clay = [0xb65330,0xd88747,0x964528][i];
      stone(x,1.21+r,z,r,r*1.08,r,clay);
      cyl(x,1.21+2*r,z,0.66*r,0.2,clay);
      cyl(x,1.33+2*r,z,0.5*r,0.06,shadow);
    }
  }

  // Shelter on the roomier gable, with its opening facing the yard.
  const side = [-1,1].find(s => [-2,2].every(z => clear(s*(A+2.39),z,0.32)));
  if (side) {
    const outer = side*(A+2.32), inner = side*(A+0.18);
    for (const z of [-2.08,2.08]) {
      beam(outer,ground(outer,z)-0.14,z,outer,3.51,z,0.13,dark);
      beam(outer,2.48,z,inner,3.96,z,0.11,bark);
    }
    beam(outer,3.23,-2.28,outer,3.23,2.28,0.15,dark);
    for (let i=-6;i<=6;i++) {
      const z=i*0.365;
      beam(inner,4.51,z,outer+side*(0.26+roll()*0.14),3.38,z,0.17,pick(timber),0.35);
    }
    dab((outer+inner)/2,0,3.6,3.9,0.86);
    const base = Math.max(ground(outer,0),ground(inner,0));
    for (const x of [inner+side*0.24,outer-side*0.21]) box(x,base+0.11,0,0.26,0.35,4.08,dark);
    for (let i=0;i<Y.logs;i++) {
      const row=Math.floor(i/7), z=((i%7)-3+(row%2)*0.42)*0.51;
      const y=base+0.52+row*0.46, end=outer+side*(roll()*0.22-0.04);
      beam(inner,y,z,end,y,z,0.25,pick([bark,dark,0x84502f]));
      beam(end,y,z,end+side*0.04,y,z,0.209,pick(sawn));
    }
  }
  const block = [-1,1].find(s=>clear(s*(A+1.84),F+0.5,1.06));
  if (block) {
    const x=block*(A+1.84), z=F+0.5, y=ground(x,z);
    dab(x,z,1.81,1.42,0.9);
    cyl(x,y+0.55,z,0.78,1.28,bark);
    cyl(x,y+1.21,z,0.71,0.09,0xe5ac67);
    if (Y.axe) {
      beam(x-0.1,y+1.51,z,x+1.24,y+2.28,z,0.084,0xb17036);
      beam(x,y+1.22,z,x+0.24,y+1.69,z,0.19,iron,0.57);
      beam(x,y+1.27,z-0.29,x,y+1.27,z+0.29,0.052,0xb4bec0);
    }
    for (let i=0;i<18;i++) {
      const a=i*2.4, r=0.94+roll()*0.91, u=x+r*Math.cos(a), v=z+r*Math.sin(a);
      if (clear(u,v)) stone(u,ground(u,v)+0.045,v,0.07+roll()*0.16,0.084,0.09,pick(sawn));
    }
  }

  // Find dry patches inside this plot. Leave other buildings and the gateway clear.
  const beds = [];
  function vacant(x,z,r) {
    return clear(x,z,r) && (!net || Math.abs(x-net)>r+0.19 || Math.abs(z-centre)>2.4+r) && beds.every(b=>Math.abs(x-b[0])>r+0.56 || Math.abs(z-b[1])>r+1.91);
  }
  const rack = Y.fish && [[-A-4.72,-3.8],[A+1.73,0],[-A-3.67,-2.86],[-A-3.62,0]].find(([x,v]) =>
    [-2.4,0,2.4].every(z=>clear(x,z+v,0.38)));
  const [net,centre] = rack || [];
  if (net) {
    for (const z of [centre-2.4,centre+2.4]) {
      beam(net,ground(net,z)-0.13,z,net,3.45,z,0.115,bark);
      beam(net,2,z,net+0.72,ground(net+0.72,z),z,0.078,dark);
    }
    beam(net,3.15,centre-2.65,net,3.15,centre+2.68,0.105,0xab7139);
    for (let i=0;i<=12;i++) {
      const z = centre-2.32+i*0.385;
      for (const sign of [-1,1]) {
        const n=Math.min(5,sign===1 ? 12-i : i);
        beam(net,3.09,z,net,3.09-n*0.45,z+sign*n*0.385,0.028,0x584332);
      }
      cyl(net,3.13,z,0.112,0.32,0xe4b265);
    }
  }
  const shoots = Y.season===0 ? 0 : (Y.season===1 ? 0.74 : 1)*(Y.dry ? 0.55 : 1);
  for (const [x,z] of [[-7.1,-5.16],[-8.42,-5.16],[-9.74,-5.16],[6.4,-2],[7.72,-2],[0,-8.7],[1.42,-8.7],[-1.42,-8.7]]) {
    if (beds.length===3 || ![-1.56,0,1.56].every(off=>vacant(x,z+off,0.61))) continue;
    beds.push([x,z]);
    dab(x,z,1.21,3.04,0.76);
    for (let i=-2;i<=2;i++) {
      const v=z+i*0.74, y=ground(x,v);
      stone(x,y+0.06,v,0.64,0.19,0.75,0x76452b);
      if (!shoots) continue;
      const r=shoots*(0.34+roll()*0.1);
      stone(x,y+0.23,v,r,r,r,beds.length===2 ? 0xa85149 : 0x98b855);
      for (let j=0;j<5;j++) {
        const a=j*1.257+i;
        stone(x+r*Math.cos(a),y+0.28,v+r*Math.sin(a),r*0.54,r*(0.63+roll()*0.47),r*0.51,pick([0x63813a,0x547431,0x89a23d]));
      }
    }
  }
  Y.stalls = {};
  const pens = [[-7.1,-9],[-7.24,-11.9],[2.2,-8.8],[1.26,-12]];
  for (const kind of Y.stock) {
    const i = pens.findIndex(([x,z])=>vacant(x,z,1.32));
    if (i>=0) Y.stalls[kind]=world(...pens.splice(i,1)[0]);
  }

  if (bounds && lay.gate) {
    const [gx,gz]=local(lay.gate), dx=bounds[1][0]-bounds[0][0], dz=bounds[1][1]-bounds[0][1];
    const len=Math.hypot(dx,dz), ux=dx/len, uz=dz/len, gap=Math.min(2.4,len*0.26);
    const at=(u,v)=>[gx+ux*u-uz*v,gz+uz*u+ux*v];
    for (const s of [-1,1]) {
      // Each half swings clear of the path, with its own diagonal brace.
      const [x,z]=at(s*gap,0), y=ground(x,z);
      if (isPointInsideOtherBuilding3D(...world(x,z),skip,0.2) || y+B.y<WATER_Y+0.45) continue;
      const tip=at(s*(gap-1.08),1.76);
      for (let i=0;i<7;i++) {
        const [u,v]=at(s*(gap-i*0.18),i*0.293);
        beam(u,y+0.07,v,u,y+1.75+roll()*0.14,v,0.15,pick(timber));
      }
      for (const k of [0.38,1.46]) beam(x,y+k,z,tip[0],y+k,tip[1],0.114,dark);
      beam(x,y+0.38,z,tip[0],y+1.46,tip[1],0.1,bark);
      for (const k of [0.39,1.48]) cyl(x,y+k,z,0.215,0.15,iron);
    }
    for (let j=0;j<=8;j++) {
      const [x,z]=at(0,j*0.56-1.56);
      dab(x,z,2.72,1.74,0.34,Y.wet?0x835c38:0xce9f64);
    }
    for (let i=0;i<48;i++) {
      const [x,z]=at((i%2?1:-1)*(1.02+roll()*0.27),-0.43+roll()*3.65);
      const y=ground(x,z);
      if (y+B.y>WATER_Y+0.45) dab(x,z,0.31,0.64,0.31,0x6f4b2b);
    }
    if (Y.wet) for (const [u,v,r] of [[-0.58,2.1,0.99],[0.36,2.65,0.48],[1,1.15,0.38]]) {
      const [x,z]=at(u,v), y=ground(x,z);
      if (y+B.y<WATER_Y+0.45 || Math.abs(y-ground(x+r,z))>0.16) continue;
      stone(x,y+0.04,z,r,0.096,r*0.68,0x71909a);
      stone(x-r*0.12,y+0.14,z,r*0.55,0.022,0.07,0xc4d1cc);
    }
    for (let k=0;k<bounds.length;k++) {
      const [x,z]=bounds[k], [u,v]=bounds[(k+1)%bounds.length];
      for (let i=0;i<26;i++) {
        const f=roll(), px=(x+(u-x)*f)*0.92, pz=(z+(v-z)*f)*0.92;
        if (!shoots || (k===0 && Math.hypot(px-gx,pz-gz)<gap+0.4) || !vacant(px,pz,0.27)) continue;
        const y=ground(px,pz);
        for (let j=-1;j<=1;j++) beam(px,y-0.04,pz,px+j*0.26,y+0.21+roll()*0.51,pz+roll()*0.3,0.056,pick([0x717531,0x808839,0xaa983b]));
      }
    }
  }

  const geometry = batch.finish();
  if (!V3.yardMat) V3.yardMat = B.kit.applySnowShader(new T.MeshStandardMaterial({map:B.kit.mats.wood.map, vertexColors:true, roughness:0.96}),0.83);
  if (!Y.mesh) {
    Y.mesh = new T.Mesh(geometry,V3.yardMat);
    Y.mesh.castShadow = Y.mesh.receiveShadow = true;
    V3.scene.add(Y.mesh);
  } else {
    Y.mesh.geometry.dispose();
    Y.mesh.geometry = geometry;
  }
  const wash = new T.BufferGeometry();
  wash.setAttribute('position',new T.Float32BufferAttribute(dust,3));
  wash.setAttribute('color',new T.Float32BufferAttribute(tone,4));
  if (!Y.wash) {
    V3.washMat ||= new T.MeshBasicMaterial({vertexColors:true, transparent:true, depthWrite:false});
    Y.wash = new T.Mesh(wash,V3.washMat);
    Y.mesh.add(Y.wash);
  } else {
    Y.wash.geometry.dispose();
    Y.wash.geometry = wash;
  }
  Y.mesh.position.set(B.x,B.y,B.z);
  Y.mesh.rotation.y = -angle;
  Y.built = sig;
}

// The explicit «Двор» button looks in from the gate. Keep the campaign's automatic
// framing, the observer and the free zoom slider independent.
function showHeroDoor3D() {
  if (!V3.on || !V3.ready || !V3.ctl || !S) return false;
  const home = heroHome3D(S), h = home?.h;
  if (!h || h.kind !== 'house' || h.earth || normalizeBuildState(h) !== 'standing') return false;
  stopVillageOrbit();
  follow = false; followVillage = null; directed = null; V3.fly = null;
  const angle = h.angle ?? houseAngle2D(h,home.g), p = h.entrance || h.frontage;
  const flip = p && (p.y-h.y)*Math.cos(angle) < (p.x-h.x)*Math.sin(angle);
  const r = angle + (flip ? Math.PI : 0);
  const x = h.x-1.6*Math.sin(r), z = h.y+1.6*Math.cos(r), y = gh(h.x,h.y)+3.5;
  const d = Math.max(V3.ctl.minDistance,36,42/V3.cam.aspect), el = 0.49;
  V3.ctl.target.set(x,y,z);
  V3.cam.position.set(x-Math.sin(r+0.65)*Math.cos(el)*d, y+Math.sin(el)*d, z+Math.cos(r+0.65)*Math.cos(el)*d);
  V3.ctl.update();
  syncCameraZoom();
  return true;
}
