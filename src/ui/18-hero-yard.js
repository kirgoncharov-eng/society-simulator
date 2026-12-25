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
  const wet = V3.air.puddles;
  const dry = world.tick < (world.drought || 0);
  const fuel = Math.max(0, (g.fuel || 0) - (g.wattleNeed ? 1 : 0)) / Math.max(1, g.hearths);
  const logs = Math.min(32, Math.ceil(fuel * 8) + Math.floor(world.hero.logs || 0));
  const pots = Math.min(3, Math.floor(g.pots || 0)), axe = g.tools >= 1;
  // sacks on the cart: there is one where the house has a store or its master trades
  const cart = a.car ? 0 : a.job === 'trade' ? 3 : h.out?.store ? 1 + Math.min(2, Math.floor((a.wealth || 0) / 6)) : 0;
  const stamp = [world.tick, season, wet, dry, logs, pots, axe, cart, a.job, h.roof, h.out?.fence, h.out?.store].join('/');
  if (old?.h === h && old.a === a && old.stamp === stamp) return old.key;
  const fish = a.job === 'fish' || SIM.housemates(world, a)?.with.some(m => m.job === 'fish');
  const animals = SIM.householdView(world, a.id)?.house?.animals || {};
  const stock = ['cow','sheep','goat','pig'].filter(k => animals[k] >= 0.5);
  const key = [g.id, h.id, season, wet, dry, logs, pots, axe, cart, fish, ...stock, h.roof, h.out?.fence, h.out?.store].join('/');
  V3.yardDetail = { ...home, stamp, key, season, wet, dry, logs, pots, axe, cart, fish, stock,
    mesh: old?.mesh, wash: old?.wash, built: old?.built, stalls: old?.stalls, drawn: old?.drawn, gateAt: old?.gateAt, hensAt: old?.hensAt };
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

function buildHeroYard3D(B, yaw, w, d, H, wall, roof, night, scale=1, roofCol=null, tick=0) {
  const Y = V3.yardDetail, T = B.kit.T, angle = B.angle + yaw;
  const A = w/2, F = d/2, ca = Math.cos(angle), sa = Math.sin(angle);
  if (night) for (const sign of [-1,1]) {
    B.put('glowBox', sign*A*0.62, 3.18*scale, (F+0.3*scale)*Math.cos(yaw), 1.62*scale,0.6*scale,0.08, null, yaw);
  }
  const lay = visualYard3D(Y.h);
  const sig = [Y.key,JSON.stringify(lay.fence),lay.limits ? V3.objBuilds : 0,B.x,B.y,B.z,angle,w,d,wall.getHex(),roofCol?.getHex(),V3.padKey].join('|');
  if (Y.mesh && Y.built === sig) return;
  let seed = Math.floor(Y.h.x*319 + Y.h.y*97);
  const roll = () => ((seed = Math.imul(1664525,seed) + 1013904223 >>> 0) / 4294967296);
  const p = yardPaint3D(T, roll), W = YARD_WOOD, {vary} = p;
  const world = (x,z) => [B.x+x*ca-z*sa, B.z+x*sa+z*ca];
  const ground = (x,z) => gh(...world(x,z)) - B.y;
  const local = q => [(q.x-B.x)*ca+(q.y-B.z)*sa, (q.y-B.z)*ca-(q.x-B.x)*sa];
  const bounds = lay?.fence?.map(local);
  const skip = 'h:' + Y.g.id + ':' + Y.h.id;
  const outs = (lay.out || []).map(o => ({ o, at: local(o) }));
  function clear(x,z,pad = 0.25) {
    const [wx,wz] = world(x,z), y = gh(wx,wz);
    if (y < WATER_Y+0.45 || Math.abs(y-B.y)>1.5 || isPointInsideOtherBuilding3D(wx,wz,skip,pad)) return false;
    if (lay.limits?.some(ok=>!ok({x:wx,y:wz}))) return false;
    if (outs.some(({o,at}) => Math.hypot(at[0]-x,at[1]-z) < Math.max(o.width,o.depth)*0.55+pad)) return false;
    if (!bounds?.length) return Math.abs(x)<8.5-pad && z<7.8-pad && z>-14+pad;
    return bounds.every(([u,v],i) => {
      const [a,b] = bounds[(i+1)%bounds.length], dx=a-u, dz=b-v;
      return ((x-u)*dz-(z-v)*dx)*Math.sign(v*dx-u*dz) >= pad*Math.hypot(dx,dz);
    });
  }
  const floor = { size: 17, fine: !V3.isMob, season: Y.season, wet: Y.wet, seed: (Y.h.id|0)*31+7, walks: [], spots: [], ruts: [], puddles: [], straw: [] };
  const seat = (x,z,r=0.5) => Math.min(ground(x,z),ground(x+r,z),ground(x-r,z),ground(x,z+r),ground(x,z-r));

  // the house itself; the straw grows old and thin with the years since the roof was laid
  const rc = roofCol || new T.Color(0xcfa552), age = Math.max(0,(tick-(Y.h.roofT ?? Y.h.built ?? tick))/360);
  const timber = wall.clone().lerp(new T.Color(W.log),0.72);
  const house = paintCabin3D(p,{ w, d, H, k: scale, wall: timber, roof, roofCol: rc, door: true, windows: true, windowY: 3.18*scale, torn: roof==='thatch' && Y.season!==0 ? (age>9)+(age>16) : 0 });
  const front = house.front;
  for (const [x,z] of [[-A,F],[A,F],[-A,-F],[A,-F]]) p.ball(x,ground(x,z)-0.05,z,0.62,0.42,0.6,'stone',vary(0x958f85,0.1));
  floor.spots.push([0,front+1.6,3.4,0.8],[-A*0.7,front+0.9,2.4,0.55],[A*0.7,front+0.9,2.4,0.55]);

  // barrels under the eaves: one takes the rain
  const zB = front+0.95;
  if (clear(-A*0.66,zB,0.55)) p.at(-A*0.66,seat(-A*0.66,zB),zB,0,()=>YARD_THINGS.tub(p,0.60));
  if (clear(-A*0.66-1.36,zB+0.05,0.5)) p.at(-A*0.66-1.36,seat(-A*0.66-1.36,zB),zB+0.05,0.4,()=>YARD_THINGS.tub(p,0.52,false));
  const xS = A*0.68;
  if (clear(xS-0.9,zB,0.4) && clear(xS+1.1,zB,0.4)) p.at(xS+0.1,seat(xS,zB,0.9),zB-0.05,0,()=>{
    YARD_THINGS.bench(p,2.7);
    for (let i=0;i<Y.pots;i++) p.at(-0.92+i*0.68,1.10,0,0,()=>YARD_THINGS.pot(p,[0.33,0.26,0.30][i],[0xb0603c,0xc08050,0x94543a][i]));
    p.at(Y.pots<3 ? 0.88 : 1.08,1.10,0.02,0.5,()=>YARD_THINGS.basket(p,0.32));
  });

  // Shelter on the roomier gable, with its opening facing the yard.
  const side = [-1,1].find(s => [-2,2].every(z => clear(s*(A+2.39),z,0.32)));
  if (side) {
    const outer = side*(A+2.35), inner = side*(A+0.30), hi = Math.min(H*0.92,4.6*scale), lo = hi-1.05;
    for (const z of [-2.1,2.1]) {
      p.log([outer,ground(outer,z)-0.14,z],[outer,lo,z],0.15,W.dark);
      p.log([outer,lo-0.05,z],[inner,hi-0.05,z],0.11,W.dark);
    }
    p.log([outer,lo,-2.5],[outer,lo,2.5],0.15,W.dark);
    for (let i=-7;i<=7;i++) p.board([inner-side*0.1,hi+0.16+(i%2)*0.05,i*0.36],[outer+side*(0.42+roll()*0.16),lo+0.06+(i%2)*0.05,i*0.36],[0,0,1],0.40,0.09,vary(W.grey,0.14));
    const base = Math.max(ground(outer,0),ground(inner,0));
    for (const x of [inner+side*0.34,outer-side*0.3]) p.log([x,base+0.08,-1.95],[x,base+0.08,1.95],0.12,W.dark);
    let n=0;
    for (let row=0;row<7 && n<Y.logs;row++) for (let i=0;i<8-(row%2) && n<Y.logs;i++,n++) {
      const z=(i-3.5+(row%2)*0.5)*0.47, y=base+0.42+row*0.41, r=0.215+roll()*0.03;
      p.log([inner+side*0.15,y,z],[outer+side*(roll()*0.16-0.12),y,z],r,vary(p.pick([0x8a6a48,0x7a5c40,0x9a7a56])),{seg:8,bend:0});
    }
    floor.spots.push([outer+side*0.9,0,2.8,0.6]);
  }
  const block = [-1,1].map(s=>s*(A+1.7)).concat([-A-0.6,A+0.6]).flatMap(x=>[[x,F+2.1],[x,F+3.1]]).find(([x,z])=>clear(x,z,1.15));
  if (block) {
    const [x,z]=block;
    p.at(x,seat(x,z),z,x<0?0.35:2.7,()=>YARD_THINGS.block(p,Y.axe));
    p.at(x,0,z,0,()=>YARD_THINGS.chips(p,Y.logs?26:8,(u,v)=>ground(x+u,z+v)));
    floor.spots.push([x,z,3.0,0.75]);
    // birch logs, brought and not yet split
    const s=Math.sign(x)||1, heap=[[x-s*0.2,z-2.5],[x+s*0.4,z+2.3],[x-s*2.6,z+1.2]].find(([u,v])=>clear(u,v,1.0) && Math.hypot(u,v-front)>1.9 && !(Math.abs(u)<A+0.9 && v<front+1.2));
    if (heap && Y.logs>5) for (let i=0;i<7;i++) {
      const row=i<4?0:1, u=heap[0]+(i%4-1.5+row*0.5)*0.5, v=heap[1]+(roll()-0.5)*0.3, y=ground(u,v)+0.21+row*0.36, a=0.2+(roll()-0.5)*0.5;
      p.log([u-Math.sin(a)*1.0,y,v-Math.cos(a)*1.0],[u+Math.sin(a)*1.0,y,v+Math.cos(a)*1.0],0.2,0xffffff,{ends:'end1'});
    }
  }

  // Find dry patches inside this plot. Leave other buildings and the gateway clear.
  const beds = [];
  function vacant(x,z,r) {
    return clear(x,z,r) && (!net || Math.abs(x-net)>r+0.19 || Math.abs(z-centre)>2.4+r) && beds.every(b=>Math.abs(x-b[0])>r+0.72 || Math.abs(z-b[1])>r+2.1) &&
      !(block && Math.hypot(x-block[0],z-block[1])<r+1.7);
  }
  const rack = Y.fish && [[-A-4.72,-3.8],[A+1.73,0],[-A-3.67,-2.86],[-A-3.62,0]].find(([x,v]) =>
    [-2.4,0,2.4].every(z=>clear(x,z+v,0.38)));
  const [net,centre] = rack || [];
  if (net) {
    for (const z of [centre-2.4,centre+2.4]) for (const s of [-1,1])
      p.log([net+s*0.75,ground(net+s*0.75,z)-0.1,z],[net-s*0.12,3.2,z],0.085,W.grey,{seg:6});
    p.log([net,3.02,centre-2.75],[net,3.02,centre+2.75],0.085,W.board,{seg:6});
    for (let i=0;i<=12;i++) { // the net sags between the poles
      const z = centre-2.32+i*0.385, sag = v => 0.22*Math.cos((v-centre)*0.6);
      for (const sign of [-1,1]) {
        const n=Math.min(5,sign===1 ? 12-i : i);
        if (n) p.rod([net+0.03,2.98,z],[net+0.12,2.98-n*0.42+sag(z+sign*n*0.385),z+sign*n*0.385],0.022,'withe',0x8d7350,{seg:4});
      }
      if (i%2) p.ball(net+0.08,2.86,z,0.10,0.13,0.10,'plain',0xe0bd85,{seg:6,ring:4});
    }
    floor.spots.push([net,centre,2.4,0.4]);
  }
  const shoots = Y.season===0 ? 0 : (Y.season===1 ? 0.62 : 1)*(Y.dry ? 0.6 : 1);
  const plots = [];
  for (const s of [-1,1]) for (const z of [-F+1.9,-F-2.3,F-1.2]) for (const x of [A+1.5,A+3.2,A+4.9]) plots.push([s*x,z]);
  for (const x of [0,1.7,-1.7,3.4,-3.4]) plots.push([x,-F-3.6]);
  for (const [x,z] of plots) {
    if (beds.length>=5 || ![-1.8,0,1.8].every(off=>vacant(x,z+off,0.72))) continue;
    p.at(x,0,z,0,()=>YARD_THINGS.bed(p,beds.length%3,shoots,(u,v)=>ground(x+u,z+v)));
    beds.push([x,z]); floor.spots.push([x,z,2.3,0.5]);
  }
  if (beds.length) { const [x,z]=beds[0], u=x-Math.sign(x)*1.1; if (clear(u,z+2.2,0.3)) p.at(u,ground(u,z+2.2),z+2.2,0.6,()=>YARD_THINGS.rake(p)); }
  Y.stalls = {};
  const pens = [[-7.1,-9],[-7.24,-11.9],[2.2,-8.8],[1.26,-12]];
  for (const kind of Y.stock) {
    const i = pens.findIndex(([x,z])=>vacant(x,z,1.32));
    if (i>=0) Y.stalls[kind]=world(...pens.splice(i,1)[0]);
  }

  // the store and the byre: small log houses that look into the yard
  Y.drawn = new Set();
  for (const {o,at:[x,z]} of outs) {
    if (o.kind!=='store' && o.kind!=='barn') continue;
    const turn=(o.angle||0)-angle, face=[-Math.sin(turn),Math.cos(turn)], flip=face[0]*(0-x)+face[1]*(F+3-z)<0 ? Math.PI : 0;
    const barn=o.kind==='barn', k=0.56, span=o.width-1.5, deep=o.depth-1.5, y=ground(x,z)-0.02;
    p.at(x,y,z,turn+flip,()=>{
      const q=paintCabin3D(p,{ w: span, d: deep, H: barn?2.15:2.6, k, wall: timber.clone().multiplyScalar(barn?0.86:0.95), roof: barn?'thatch':'turf', roofCol: new T.Color(barn?0xb89a58:Y.season===0?0x9c9a78:Y.season===3?0x9b9250:0x84974a), door: true, doorW: barn?0.85:0.62, doorH: barn?1.75:1.95, plainDoor: true, stones: true, loft: false, over: 0.62, gable: 0.62 });
      if (!barn && shoots) for (const u of [-1,1]) for (let i=0;i<7;i++) p.leaf([u*span*0.33+(i%3-1)*0.09,1.62-i*0.03,q.front+0.1],i*1.3,0.62,0.13,-0.6,0.9,'blade',vary(0x7c8c4a,0.12)); // herbs dry by the door
      else if (barn) p.at(span*0.36,0,q.front+0.5,0.3,()=>YARD_THINGS.basket(p,0.3));
    });
    Y.drawn.add(o.kind);
    const [u,v]=[x-Math.sin(turn+flip)*(deep/2+1.2),z+Math.cos(turn+flip)*(deep/2+1.2)];
    floor.walks.push(Object.assign([[0,front+1.5],[u,v]],{wide:1.0})); floor.spots.push([u,v,1.9,0.6]);
    if (barn) floor.straw.push([u,v]);
  }

  // fence, gate and the way out
  const stand = (x,z) => { const [wx,wz]=world(x,z), y=gh(wx,wz); return y>=WATER_Y+0.45 && Math.abs(y-B.y)<=2.4 && !isPointInsideOtherBuilding3D(wx,wz,skip,0.2); };
  let gateAt = [0,front+5], outward = [0,1];
  if (bounds && bounds.length>=3) {
    for (let i=1;i<bounds.length;i++) paintWattle3D(p,bounds[i],bounds[(i+1)%bounds.length],ground,stand);
    if (lay.gate) {
      const [gx,gz]=local(lay.gate), dx=bounds[1][0]-bounds[0][0], dz=bounds[1][1]-bounds[0][1];
      const len=Math.hypot(dx,dz), ux=dx/len, uz=dz/len, gap=Math.min(2.2,len*0.26), sg=(-uz*gx+ux*gz)>=0?1:-1, ox=-uz*sg, oz=ux*sg;
      const at=(u,v)=>[gx+ux*u+ox*v,gz+uz*u+oz*v], L=at(-gap,0), Q=at(gap,0);
      gateAt=[gx,gz]; outward=[ox,oz];
      paintWattle3D(p,bounds[0],L,ground,stand); paintWattle3D(p,Q,bounds[1],ground,stand);
      if (stand(...L) && stand(...Q)) {
        const yL=ground(...L), yR=ground(...Q), top=Math.max(yL,yR)+4.0;
        for (const [e,y] of [[L,yL],[Q,yR]]) p.log([e[0],y-0.3,e[1]],[e[0],top+0.1,e[1]],0.25,W.grey,{bend:0.05});
        p.log([L[0]-ux*0.75,top,L[1]-uz*0.75],[Q[0]+ux*0.75,top+0.08,Q[1]+uz*0.75],0.24,W.grey,{bend:0.05});
        // both leaves stand open into the yard
        const a=Math.atan2(uz,ux);
        p.at(Q[0]-ux*0.2,yR,Q[1]-uz*0.2,a+Math.PI-sg*1.25,()=>YARD_THINGS.gateLeaf(p,gap*0.86,2.3));
        p.at(L[0]+ux*0.2,yL,L[1]+uz*0.2,a+sg*1.45,()=>YARD_THINGS.gateLeaf(p,gap*0.86,2.3));
      }
      floor.walks.push(Object.assign([[0,front+1.0],at(0,-1.0),at(0,2.2),at(0,3.6)],{wide:1.9}));
      floor.ruts.push([at(0.1,-0.8),at(-0.2,4.2)]);
      if (Y.wet) floor.puddles.push([...at(-1.15,1.9),0.95],[...at(0.95,2.9),0.75]);
      // the cart waits at the gate, if there is something to carry
      if (Y.cart) for (const [u,v,turn] of [[-gap-2.5,1.9,0],[gap+2.5,1.9,Math.PI],[-gap-2.6,-2.4,0],[gap+2.6,-2.4,Math.PI]]) {
        const [x,z]=at(u,v), ok=v>0 ? [[-1.2,0],[1.2,0],[0,1.1],[0,-1.1]].every(([i,j])=>stand(x+i,z+j) && Math.abs(ground(x+i,z+j)-ground(x,z))<0.35) : clear(x,z,1.4) && Math.hypot(x,z-front)>3 && !(Math.abs(x)<A+2.4 && z<front+1.6) && !beds.some(b=>Math.hypot(b[0]-x,b[1]-z)<3) && !(block && Math.hypot(x-block[0],z-block[1])<2.9);
        if (!ok) continue;
        p.at(x,seat(x,z,0.9),z,Math.atan2(uz,ux)+turn+Math.PI/2+0.12,()=>YARD_THINGS.cart(p,Y.cart));
        floor.spots.push([x,z,2.2,0.5]); break;
      }
    }
  } else floor.walks.push(Object.assign([[0,front+1],[0,front+5]],{wide:1.8}));
  Y.gateAt=world(...gateAt); Y.hensAt=[[A*0.5,front+3.2],[0,front+3.4],[-A*0.5,front+3.4]].filter(([x,z])=>clear(x,z,0.9)).map(q=>world(...q));

  const geometry = p.finish();
  if (!V3.yardMat) V3.yardMat = B.kit.applySnowShader(new T.MeshStandardMaterial({map:yardSheet3D(T), vertexColors:true, roughness:0.96, side:T.DoubleSide, envMapIntensity:0.32}),0.83);
  if (!Y.mesh) {
    Y.mesh = new T.Mesh(geometry,V3.yardMat);
    Y.mesh.castShadow = Y.mesh.receiveShadow = true;
    V3.scene.add(Y.mesh);
  } else {
    Y.mesh.geometry.dispose();
    Y.mesh.geometry = geometry;
  }
  // the painted floor lies on the land like a cloth
  const S=floor.size, M=40, fp=[], fu=[], fi=[];
  for (let i=0;i<=M;i++) for (let j=0;j<=M;j++) { const x=-S+2*S*j/M, z=-S+2*S*i/M; fp.push(x,Math.max(ground(x,z),WATER_Y+0.4-B.y)+0.07,z); fu.push(j/M,1-i/M); }
  for (let i=0;i<M;i++) for (let j=0;j<M;j++) { const a=i*(M+1)+j; fi.push(a,a+M+1,a+1,a+1,a+M+1,a+M+2); }
  const cloth = new T.BufferGeometry();
  cloth.setAttribute('position',new T.Float32BufferAttribute(fp,3));
  cloth.setAttribute('uv',new T.Float32BufferAttribute(fu,2));
  cloth.setIndex(fi); cloth.computeVertexNormals();
  const paint = JSON.stringify(floor);
  if (V3.yardPaint !== paint) { V3.yardPaint = paint; V3.yardFloor = paintFloor3D(T,V3.yardFloor,floor); }
  if (!Y.wash) {
    V3.washMat ||= new T.MeshStandardMaterial({map:V3.yardFloor, transparent:true, depthWrite:false, roughness:1, envMapIntensity:0.32, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2});
    Y.wash = new T.Mesh(cloth,V3.washMat);
    Y.wash.receiveShadow = true;
    Y.wash.renderOrder = -2;
    Y.mesh.add(Y.wash);
  } else {
    Y.wash.geometry.dispose();
    Y.wash.geometry = cloth;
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
  const x = h.x-3*Math.sin(r), z = h.y+3*Math.cos(r), y = gh(h.x,h.y)+2;
  const d = Math.max(V3.ctl.minDistance,25,40/V3.cam.aspect), el = 0.56;
  V3.ctl.target.set(x,y,z);
  V3.cam.position.set(x-Math.sin(r+0.47)*Math.cos(el)*d, y+Math.sin(el)*d, z+Math.cos(r+0.47)*Math.cos(el)*d);
  V3.ctl.update();
  syncCameraZoom();
  return true;
}

/* --- hens: they are where there is grain and a roof for the night --- */
// A hen walks a little, stands, pecks. When someone of the house throws grain, all of them run to the hand.
function henForms3D(T) {
  const p = yardPaint3D(T, leafRandom3D(5)), q = yardPaint3D(T, leafRandom3D(6)), f = 0xffffff;
  p.loft([[[0, 0.62, -0.56], 0.05], [[0, 0.60, -0.40], 0.20, 0.17], [[0, 0.52, -0.12], 0.30, 0.29], [[0, 0.50, 0.16], 0.29, 0.29], [[0, 0.58, 0.36], 0.18, 0.20], [[0, 0.66, 0.44], 0.05]], 'feather', f, { seg: 9 });
  for (const s of [-1, 1]) { p.ball(s * 0.27, 0.54, -0.06, 0.07, 0.17, 0.30, 'feather', 0xdcd0c0, { seg: 7, ring: 5, lump: 0 }); p.rod([s * 0.11, 0.30, 0.02], [s * 0.12, 0.02, 0.05], 0.030, 'plain', 0xd79a3c, { seg: 4 }); for (const a of [-0.5, 0, 0.5]) p.rod([s * 0.12, 0.03, 0.05], [s * 0.12 + Math.sin(a) * 0.16, 0.015, 0.05 + Math.cos(a) * 0.16], 0.020, 'plain', 0xd79a3c, { seg: 4 }); }
  for (let i = -3; i <= 3; i++) p.quad([i * 0.035 - 0.05, 0.56, -0.40], [i * 0.035 + 0.05, 0.56, -0.40], [i * 0.075 + 0.06, 0.98 - Math.abs(i) * 0.05, -0.74], [i * 0.075 - 0.06, 0.98 - Math.abs(i) * 0.05, -0.74], 'feather', i % 2 ? 0x9a8a7c : 0x6e6258, { both: true });
  // the head turns round the root of the neck
  q.loft([[[0, -0.10, -0.08], 0.17, 0.18], [[0, 0.10, 0.02], 0.13], [[0, 0.30, 0.09], 0.095], [[0, 0.40, 0.13], 0.105, 0.12], [[0, 0.50, 0.14], 0.05]], 'feather', f, { seg: 8 });
  q.rod([0, 0.38, 0.22], [0, 0.36, 0.36], 0.045, 'plain', 0xe0aa48, { seg: 5, r2: 0.008 }); for (const [y, z, r] of [[0.53, 0.20, 0.05], [0.56, 0.13, 0.06], [0.53, 0.05, 0.05], [0.28, 0.24, 0.045]]) q.ball(0, y, z, 0.022, r * 1.2, r, 'plain', 0xb8322a, { seg: 5, ring: 4, lump: 0 });
  for (const s of [-1, 1]) q.ball(s * 0.095, 0.42, 0.18, 0.012, 0.022, 0.022, 'dark', 0x40302a, { seg: 5, ring: 3, lump: 0 });
  return [p.finish(), q.finish()];
}
function yardLife3D(now, night, still) {
  const Y = V3.yardDetail, spot = Y?.hensAt?.[0], n = spot && Y.season !== 0 && night < 0.35 && (Y.h.out?.store || Y.h.out?.barn) ? 5 : 0;
  if (!V3.hens) { if (!n || !V3.yardMat) return; const [a, b] = henForms3D(THREE); V3.hens = [a, b].map(g => { const m = new THREE.InstancedMesh(g, V3.yardMat, 8); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; V3.scene.add(m); return m; }); V3.henAt = []; }
  const [body, head] = V3.hens; body.visible = head.visible = n > 0; body.count = head.count = n; if (!n) return;
  const t = still ? 7 : now / 1000, feed = V3.yardFeed && now - V3.yardFeed.at < 400 ? V3.yardFeed : null, o = V3.henDummy ||= new THREE.Object3D(), c = V3.col, dt = Math.min(0.1, Math.max(0, t - (V3.henTime ?? t))); V3.henTime = t; o.rotation.order = 'YXZ';
  const cx = feed ? feed.x : spot[0], cz = feed ? feed.z : spot[1];
  for (let i = 0; i < n; i++) {
    const beat = Math.floor(t / (3.1 + i * 0.7) + i * 0.37), a = feed ? i * 2.513 + 0.5 * Math.sin(beat * 2.4) : beat * 3.4 + i * 1.257, r = feed ? 0.75 + 0.27 * i : 1.0 + ((beat * 7 + i * 3) % 5) * 0.42;
    const gx = cx + Math.cos(a) * r, gz = cz + Math.sin(a) * r, h = V3.henAt[i] ||= { x: gx, z: gz, yaw: a, step: 0 };
    if (Math.hypot(h.x - gx, h.z - gz) > 12) { h.x = gx; h.z = gz; }
    const dx = gx - h.x, dz = gz - h.z, d = Math.hypot(dx, dz), go = d > 0.12 ? Math.min(d, (feed && d > 1.4 ? 3.2 : 0.9) * dt) : 0;
    if (go) { h.x += dx / d * go; h.z += dz / d * go; const want = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(want - h.yaw), Math.cos(want - h.yaw)); h.yaw += turn * Math.min(1, dt * 9); h.step += go * 9; }
    const walk = d > 0.12, u = (t * (0.55 + i * 0.07) + i * 0.41) % 1, peck = walk ? 0 : Math.max(0, Math.sin(u * Math.PI * 4)) * (u < 0.5 ? 1 : 0), s = 0.92 + (i % 3) * 0.07, y = gh(h.x, h.z) + 0.05;
    o.position.set(h.x, y, h.z); o.rotation.set(0.10 + peck * 0.42, h.yaw, walk ? Math.sin(h.step) * 0.08 : 0); o.scale.setScalar(s); o.updateMatrix(); body.setMatrixAt(i, o.matrix);
    const f = 0.32 - peck * 0.02, up = 0.72 - peck * 0.16; o.position.set(h.x + Math.sin(h.yaw) * f * s, y + up * s, h.z + Math.cos(h.yaw) * f * s); o.rotation.set(peck * 1.75 + (walk ? 0.10 + Math.sin(h.step * 2) * 0.16 : 0), h.yaw + (walk || peck ? 0 : Math.sin(t * 0.9 + i * 2) * 0.5), 0); o.updateMatrix(); head.setMatrixAt(i, o.matrix);
    c.setHex([0xc98a5a, 0xb47850, 0xe6c088, 0xf4ead8, 0x9c6e52][i]); body.setColorAt(i, c); head.setColorAt(i, c);
  }
  for (const m of V3.hens) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
}
// Whoever of the house stands free by the hens throws them grain.
function feedsHens3D(a, x, z, now) {
  const Y = V3.yardDetail, q = Y?.hensAt?.[0]; if (!q || !V3.hens || !V3.hens[0].visible || a.house !== Y.h.id || a.group !== Y.g.id) return false;
  if (Math.hypot(x - q[0], z - q[1]) > 5.5 || (V3.yardFeed && V3.yardFeed.id !== a.id && now - V3.yardFeed.at < 400)) return false;
  return true;
}

