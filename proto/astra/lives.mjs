// Из корня: node proto/astra/lives.mjs 24 20 > lives.json
import { isMainThread } from 'node:worker_threads';
import { runIslands } from '../../tools/islands.mjs';
import M from '../../dist/sim.cjs';
import assert from 'node:assert/strict';

const plans = { serve: [], court: ['court'], hunt: ['hunt'], help: ['help','help2'], home: ['roof','court','help','help2'] };
const names = Object.keys(plans);
const add = (o,k) => {o[k]=(o[k]||0)+1};
export function runIsland(i, years) {
  const seed=5000+7919*Math.floor(i/names.length), plan=names[i%names.length];
  const S=M.newWorld(seed,{});
  const h=S.agents.filter(a=>a.age>=17 && a.age<26 && a.group && a.role!=='leader' && !a.spouse)
    .sort((a,b)=>a.id-b.id)[0];
  assert(h, 'Нет героя '+seed);
  M.setHero(S,h.id);
  let n=0, prev=null;
  function queue(kind,args) {
    assert(M.queueDayIntent(S,{id:'life'+ ++n,day:S.tick,revision:1,kind,args}));
  }
  queue('decide',{on:true});
  const r={seed,plan,id:h.id,sex:h.sex,name:h.name,asks:{},cases:{},picks:{},same:0,comparisons:0,
    roof:null,wed:null,firstOwed:null,year3:null};
  const seen=new Set();
  while(S.tick<years*360 && S._a.has(h.id)){
    for(const x of S.hero.asks||[]){
      if(seen.has(x.id))continue;
      seen.add(x.id);
      add(r.asks,x.k);
      let opt=x.def;
      if(x.k==='season'){
        const menu=x.opts.map(o=>o[0]).sort();
        opt=plans[plan].find(k=>menu.includes(k))||x.def;
        add(r.picks,opt);
        if(prev!==null){r.comparisons++;if(prev===menu.join())r.same++}
        prev=menu.join();
      }
      if(x.k==='case') add(r.cases,x.c);
      if(x.k==='wed')opt='yes';
      queue('answer',{ask:x.id,opt});
    }
    M.step(S);
    const a=S._a.get(h.id);
    if(!a)break;
    if(a.spouse)r.wed??=S.tick;
    if(!r.roof && a.house && S._g.get(a.group)?.houses.some(t=>t.id===a.house && !t.ruined && (t.owner===a.id || (a.spouse && t.owner===a.spouse))))r.roof=S.tick;
    if(S.tick%30===0){
      const owed=S.agents.filter(o=>o.bonds?.[h.id]?.[0]==='debt').length;
      if(owed)r.firstOwed??=S.tick;
      if(S.tick===1080)r.year3={grain:+a.wealth.toFixed(1),owed};
    }
  }
  r.day=S.tick; r.alive=S._a.has(h.id);
  r.grown=S.agents.filter(a=>a.father===h.id||a.mother===h.id).length;
  r.young=S.kids.filter(k=>[k.mo0??k.mo,k.fa0??k.fa].includes(h.id)).length;
  return r;
}
if(isMainThread){
  const runs=[], seeds=+(process.argv[2]||24), years=+(process.argv[3]||20);
  await runIslands(import.meta.url,runIsland,seeds*names.length,years,r=>runs.push(r));
  console.log(JSON.stringify({model:M.MODEL.v,years,runs},null,1));
}
