// Г5а. A small slice of the two adjoining villages, seed 84190, year 80.
// Keep the geometry fixed even when changes to the simulation move the village.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import SIM from '../dist/sim.cjs';

const code = ['18-model-registry','18-village-yards','61-actors3d']
  .map(name=>readFileSync(new URL('../src/ui/'+name+'.js',import.meta.url),'utf8')).join('\n');
// Extents of houseRoofThatch after cabinSurface3D. No browser or GPU in CI.
const boundingBox = { min:{x:-0.6425,z:-0.614}, max:{x:0.6425,z:0.614} };
const V3 = {kit:{pools:{houseRoofThatch:{mesh:{geometry:{boundingBox}}}}}};
const {fit,plots} = runInNewContext(code+'\n;({fit:computeHouseVisualFit3D,plots:fitYardFences3D})',{SIM,V3});
function house(id,kind,x,y,width,depth,fx,fy,out,angle=0.11632) {
  return {id,kind,x,y,angle,footprint:{width,depth},frontage:{x:fx,y:fy},out};
}
const houses = [
  house('Венри','hall',674.39809,319.25186,12,24,675.67467,308.32619,{fence:1,store:1,brew:1}),
  house('Зормир','house',679.93099,297.74868,10,10,675.67467,308.32619,{fence:1,barn:1}),
  house('Видан','long',696.28709,295.63256,9,18,691.56656,310.18304,{fence:1,store:1,barn:1}),
  house('Олвел','house',708.73503,301.11422,10,10,707.45845,312.03989,{fence:1,store:1}),
  house('Ислей','long',652.26649,405.26461,9,18,656.98702,390.71412,{fence:1,store:1,barn:1}),
  house('Тутави','house',636.60671,401.42127,10,10,635.13567,388.16095,{fence:1,store:1})
];
const other = house('Фата','house',665.01188,399.53378,10,10,675.91748,400.97174,null,1.7019);
const world={groups:[{id:73,home:houses[0],houses},{id:508,home:other,houses:[other]}]};
const snapshot=JSON.stringify(world), fitted=fit(world), plan=plots(world);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function separated(a,b) {
  for (const ring of [a,b]) for (let i=0;i<ring.length;i++) {
    const p=ring[i], q=ring[(i+1)%ring.length];
    const side=v=>(v.x-p.x)*(q.y-p.y)-(v.y-p.y)*(q.x-p.x);
    const A=a.map(side), B=b.map(side);
    if (Math.min(...A)>Math.max(...B) || Math.min(...B)>Math.max(...A)) return true;
  }
  return false;
}
assert(!separated(SIM.yardLayout(houses[4]).fence,SIM.yardLayout(houses[5]).fence));
for (const g of world.groups) for (const h of g.houses) {
  const {x,y,scale}=fitted.get(g.id+':'+h.id);
  assert.equal(x,h.x);
  assert.equal(y,h.y);
  assert(scale>0.7 && 2*boundingBox.max.x*scale<=1, h.id+' eaves exceed the lot');
  const {fence,gate,out}=plan.get(h), original=SIM.yardLayout(h);
  assert.deepEqual(out,original.out);
  if (!original.fence) { assert.equal(fence,null); continue; }
  const [p,q]=fence;
  assert(distance(gate,original.gate)<1.3);
  assert(Math.abs(distance(p,gate)+distance(gate,q)-distance(p,q))<1e-6);
  assert(Math.min(distance(p,gate),distance(q,gate))>2.4);
  for (const b of houses) if (h!==b) assert(separated(fence,plan.get(b).fence),h.id+' / '+b.id);
}
assert.equal(JSON.stringify(world),snapshot);
console.log('Г5а: roofs stay on their plots, gates on the street, fences apart, world unchanged');
