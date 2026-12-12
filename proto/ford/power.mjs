// Лабораторный выбор героя по открытому состоянию. Дальше только команды игры.
import M from '../../dist/sim.cjs';
import {runIslands} from '../../tools/islands.mjs';
import {isMainThread} from 'node:worker_threads';
import assert from 'node:assert/strict';
function act(s,kind,args){
  const id='try'+s.tick;
  assert(M.queueDayIntent(s,{id,day:s.tick,revision:1,kind,args}));
  M.step(s);
  return M.dayIntentView(s,id).result;
}
function reign(s,by,group,lvl,years){
  const state=()=>!s._a.has(by)?'dead':s._a.get(by).group!==group?'left':s._g.get(group)?.leader===by?'chief':'out';
  const start=s.tick;
  assert(act(s,'share',{by,lvl}).ok);
  let offered=0,ordered=[],begun=[],last=0;
  while(state()==='chief' && s.tick-start<360*years){
    const q=M.heroAsks(s).asks.find(x=>x.k==='season'&&x.id!==last);
    if(q && q.opts.some(([k])=>k==='build')){
      last=q.id;offered++;
      if(act(s,'answer',{ask:q.id,opt:'build'}).ok) ordered.push(q.build[0]);
    }else M.step(s);
    const b=s.hero?.build;
    if(b?.begun && !begun.includes(b.begun))begun.push(b.begun);
  }
  const end=state(),days=s.tick-start,other=s._a.get(s._g.get(group)?.leader)?.name;
  const denial=end==='out'?act(s,'share',{by,lvl:'mid'}):undefined;
  if(denial)assert.equal(denial.ok,false);
  return {end,days,other,denial,offered,ordered,begun};
}
export function runIsland(i,years){
  const seed=5000+7919*i,s=M.newWorld(seed,{});
  while(s.tick<360) M.step(s);
  const candidates=[];
  for(const a of s.agents){
    const g=s._g.get(a.group);
    if(!g?.home||g.dead||g.members.length<4||a.age<18||g.leader===a.id)continue;
    M.setHero(s,a.id);s.hero.decide=1;
    const p=M.heroPower(s);
    if(p.L&&!p.cool&&p.frac>p.need)candidates.push({a,p});
  }
  delete s.hero;
  const best=candidates.sort((u,v)=>(v.p.frac-v.p.need)-(u.p.frac-u.p.need))[0];
  const a=best?.a||s._a.get(s.groups.filter(g=>g.home&&!g.dead&&g.leader&&s._a.has(g.leader)).sort((x,y)=>y.members.length-x.members.length)[0]?.leader);
  const result={seed,eligible:candidates.length};
  if(!a)return result;
  const by=a.id,group=a.group;
  result.name=a.name;result.by=by;result.village=s._g.get(group).name;
  M.setHero(s,by);assert(act(s,'decide',{on:true}).ok);
  if(best){
    const p=M.heroPower(s);result.vote=[p.n,p.of,p.Lname];
    result.win=act(s,'challenge',{by}).won||false;
    if(!result.win)return result;
  }
  if(s._g.get(group)?.leader!==by)return result;
  const snap=M.serialize(s);
  for(const lvl of ['low','high'])result[lvl]=reign(M.restore(snap),by,group,lvl,years);
  return result;
}
if(isMainThread){
  const results=[];
  await runIslands(import.meta.url,runIsland,+(process.argv[2]||1),+(process.argv[3]||7),r=>results.push(r));
  console.log(JSON.stringify(results,null,2));
}
