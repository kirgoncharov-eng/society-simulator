// Short deterministic renderer checks. No DOM, WebGL or live timers.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import SIM from '../dist/sim.cjs';

const source = file => readFileSync(new URL('../src/ui/'+file+'.js', import.meta.url), 'utf8');
const registry = source('18-model-registry');
const {air, fires, pose} = runInNewContext(
  registry.slice(registry.indexOf('function normalizeBuildState('),registry.indexOf('function houseFootprint(')) +
  source('59-village-air') + '\n;({air:villageAir3D, fires:villageHearths3D, pose:householdGesture3D})');
const w = {seed: 4, tick: 1, weather: {kind:'clear'}, wind:{x:-1, y:0.01}};
const first = air(null,w,1e7,false,true,false);
w.weather.kind='storm';
w.wind.y=-0.01;
const next = air(first,w,1e7+16,false,true,false);
assert.ok(next.cloud > 0 && next.cloud < 0.025 && next.drops > 0 && !next.puddles);
assert.ok(next.x < -0.99 && next.fall < 0.004 && Math.abs(next.driftX)<0.01);
function afterSecond(fps) {
  let a=first;
  for (let i=1;i<=fps;i++) a=air(a,w,1e7+1000*i/fps,false,true,false);
  return a;
}
const shower=afterSecond(30);
assert.ok(Math.abs(shower.cloud-afterSecond(60).cloud)<1e-9 && shower.puddles);
assert.equal(air(first,w,1e7+16,false,false,false).cloud,1);
assert.equal(air(first,w,1e7+16,false,true,true).fall,0);
w.weather.kind='clear';
const dry=air(shower,w,shower.now+80,false,true,false);
assert.ok(dry.puddles && dry.wet>0 && dry.drops<shower.drops);
assert.equal(air(dry,{...w,seed:7},dry.now+17,false,true,false).wet,0);
assert.equal(air(dry,{...w,tick:0},dry.now+17,false,true,false).wet,0);
w.weather.kind='frost';
assert.equal(air(null,w,0,true,true,false).snow,1);

const g={home:{}, heat:1, members:[1,2,3], houses:[{id:1},{id:2,ruined:true},{id:3,kind:'hut'},{id:4}]};
const sample={groups:[g],_a:new Map(g.members.map(id=>[id,{house:id}]))};
assert.deepEqual([...fires(sample)],[1]);
g.heat=0;
assert.equal(fires(sample).size,0);
const act={};
const hands = {...pose(act,8,true,false,'spin',0.1,true,false)};
assert.ok(hands.left && hands.right);
assert.deepEqual({...pose(act,8,true,false,'spin',0.1,false,false)},hands);
assert.equal(pose(act,8,true,false,'spin',0.1,true,true).right,0);

const island=SIM.newWorld(5000,{});
while (island.tick<1970) SIM.step(island);
const before=SIM.serialize(island);
let prev, jump=0, changes=0, last;
for (let i=0;i<300;i++) {
  if (i && i%25===0) SIM.step(island);
  const actual=Number(['rain','storm'].includes(island.weather.kind));
  if (last!==undefined && actual!==last) changes++;
  last=actual;
  const frame=air(prev,island,i*1000/60,false,true,false);
  if (prev) jump=Math.max(jump,Math.abs(frame.cloud-prev.cloud));
  prev=frame;
  if (i%25===0) fires(island);
}
const baseline=SIM.restore(before);
while(baseline.tick<island.tick) SIM.step(baseline);
assert.equal(SIM.serialize(island),SIM.serialize(baseline));
assert.ok(changes>=2 && jump>0 && jump<0.025);
console.log('village-air OK, seed 5000, 1970–1981, 60 fps, weather changes',changes,'peak cloud delta',jump.toFixed(4));
