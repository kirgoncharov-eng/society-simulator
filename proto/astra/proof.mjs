// Из корня: npm run build && node proto/astra/proof.mjs
// Одна история, развилки из копий того же утра. В браузере открываются готовые исходы.
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import M from '../../dist/sim.cjs';
assert.equal(M.MODEL.v,'m84','Для повторения нужен движок m84 из ветки опыта');
const world=()=>M.newWorld(5000,{});
const copy=S=>M.restore(M.serialize(S));
const until=(S,t)=>{while(S.tick<t) M.step(S); assert.equal(S.tick,t)};
const grain=a=>+a.wealth.toFixed(1);
function order(S,kind,args){
  const id=kind+S.tick;
  assert.equal(M.queueDayIntent(S,{id,day:S.tick,revision:1,kind,args})?.status,'draft');
}
function lodge(S){
  order(S,'ryad',{kind:'lodge',from:64,to:66,house:S._a.get(66).house,rent:1.5,years:1});
}
function roof(start,take,keep){
  const S=copy(start), a=S._a.get(64), host=S._a.get(66);
  M.setHero(S,64);order(S,'decide',{on:true});if(take)lodge(S);
  until(S,212);
  const d=S.deals.find(x=>x.from===64&&x.kind==='lodge');
  assert.equal(!!a.house,take);
  if(take)assert.equal(d.state,'open');
  until(S,328);
  if(take&&!keep)order(S,'breach',{by:64,deal:d.id});
  until(S,330);
  const result={paid:d?.paid??0,grain:grain(a),enemy:host.bonds?.[64]?.[0]==='enemy'};
  until(S,360);result.winterHouse=!!a.house;
  // Сроки остальных вопросов истекают. В том числе просьба о постое по умолчанию.
  until(S,411);result.back=a.house===host.house && !!a.house;
  until(S,561);
  result.refusals=a.bio.filter(x=>x[1]==='deal'&&x[2].includes('Миро отказывает')).map(x=>x[0]);
  result.next=a.bio.filter(x=>x[1]==='ryad'&&x[0]>360).map(x=>x[2]);
  return result;
}
function trial(S,mode){
  const T=copy(S), g=T._g.get(70);
  assert.equal(g.customEv.ryad,2127);
  // Единственное искусственное вмешательство, только на один день. Архив не переписываем.
  if(mode==='none')delete g.customs.ryad;
  if(mode==='restore')g.customs.ryad='restore';
  const d=T.deals.find(x=>x.ev===3440), paid=d.paid;
  M.step(T);
  return {paid:+(d.paid-paid).toFixed(1),breach:!!d.breach,suit:d.breach?.suit??null,
    text:d.breach?M.eventById(T,d.breach.suitEv).text:null};
}
function daughter(S,id){
  const T=copy(S), a=T._a.get(id), g=T._g.get(a.group);
  assert.equal(a.father,95);
  assert(M.setHero(T,id,'heir').ok);
  const family=[1621,1622,3613].map(n=>T.hero.ev[n]?.[1]??null);
  order(T,'decide',{on:true});
  until(T,18797);
  const q=M.heroAsks(T).asks.find(x=>x.k==='season');
  const p=T._a.get(q.pupil);
  const results={};
  for(const k of ['trade','teach']){
    assert(q.opts.some(x=>x[0]===k));
    const U=copy(T);
    order(U,'answer',{ask:q.id,opt:k});
    M.step(U);assert.equal(U.hero.task.k,k);
    while(U.hero.task?.k===k && U.tick<18900) M.step(U);
    results[k]={day:U.tick,grain:grain(U._a.get(id)),farm:+U._a.get(p.id).xp.farm.toFixed(4),
      lines:M.heroSeason(U).past.map(r=>r.lines)};
  }
  return {name:a.name,age:Math.floor(a.age),place:g.name,custom:g.customEv.ryad,family,
    legacy:a.bio.find(x=>x[1]==='inherit'&&x[0]===18795)[2],pupil:p.name,child:p.mother===id,
    goal:a.goals?.find(x=>x.k==='match'&&!x.end)?.txt,results};
}
const S=world();
until(S,210);
const roofs={paid:roof(S,true,true),broken:roof(S,true,false),stay:roof(S,false,false)};
console.log(roofs);
assert(roofs.paid.back && roofs.broken.enemy && !roofs.broken.back);
until(S,8969);M.setHero(S,95); // Только наблюдаем за Рилили, решает он сам.
until(S,14728);
const replies={};
for(const how of ['sue','bear','feud']){
  const T=copy(S);
  order(T,'grieve',{deal:530,how});
  until(T,14730);
  assert(M.dayIntentView(T,'grieve14728').result.ok);
  const d=T.deals.find(d=>d.id===530);
  assert.equal(d.breach.resp,how);
  replies[how]={suit:d.breach.suit??null,bond:T._a.get(95).bonds[124][0]};
}
until(S,14729);
const late=copy(S);
order(late,'grieve',{deal:530,how:'bear'});
M.step(late);
assert.equal(M.dayIntentView(late,'grieve14729').status,'rejected');
const trials=Object.fromEntries(['strong','none','restore'].map(k=>[k,trial(S,k)]));
console.log(trials);
assert.equal(trials.strong.suit,'strong');assert.equal(trials.none.suit,'restore');
assert.equal(trials.restore.breach,false);
until(S,18795);
assert.equal(S.hero.dead,18795);
const daughters=[213,221].map(id=>daughter(S,id));
console.log(JSON.stringify(daughters,null,2));
until(S,28800);
const ids=[1351,1564,1620,1621,1622,1890,2127,2128,2244,3008,3440,3612,3613,6869,10409];
const events=ids.map(id=>{
  const {t,text,causes=[],who,gs}=M.eventById(S,id);
  return {id,t,text,causes,who,gs};
});
for(const [id,prev] of [[1620,1564],[1621,1620],[1622,1351],[1622,1621],[1890,1622],
  [2127,1890],[2128,2127],[2244,2128],[6869,2244],[10409,6869],[3008,1622],[3613,3612],[3612,3440]])
  assert(M.eventById(S,id).causes.includes(prev));
const courts=Object.values(S.evArch).filter(e=>e.type==='case' && e.deal && e.text.includes('по обычаю'));
const withLaw=courts.filter(e=>e.causes?.some(id=>M.eventById(S,id)?.type==='law'));
console.log('Суды по обычаю в архиве, из них со ссылкой на закон',courts.length,withLaw.length);
console.log('В действующих деревнях',S.groups.filter(g=>!g.dead&&g.home).map(g=>g.customs?.ryad));
const data={roofs,trials,daughters,events,replies};
const file=new URL('index.html',import.meta.url);
if(process.argv.includes('--write')){
  const page=readFileSync(file,'utf8');
  writeFileSync(file,page.replace(/const data = .*; \/\/ m84/,()=> 'const data = '+JSON.stringify(data)+'; // m84'));
}else{
  const line=readFileSync(file,'utf8').match(/const data = (.*); \/\/ m84/);
  assert.deepEqual(JSON.parse(line[1]),JSON.parse(JSON.stringify(data)));
  console.log('Все исходы совпали со страницей.');
}
