// Нажимаем только доступные действия из разметки. Вёрстку не проверяет.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const body={},document={getElementById:()=>body,addEventListener:(k,f)=>document.click=f};
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const state=runInNewContext(html.split('<script>')[1].split('</script>')[0]+';()=>s',{document});
function play(path){
  for(const k of path.split(' ')){
    const available=[...body.innerHTML.matchAll(/<button data-act="([^"]+)" class="[^"]*" >/g)].map(m=>m[1]);
    assert(available.includes(k),k+' / '+available+' / '+JSON.stringify(state()));
    document.click({target:{closest:()=>({dataset:{act:k}})}});
    assert.doesNotMatch(body.innerHTML,/undefined|NaN/);
    const x=state();
    assert(x.food>=0&&x.wood>=0&&x.cash>=0&&x.votes>=0&&x.votes<=6);
    if(process.env.TRACE)console.log(k,x.w,x.food,x.wood,x.crew,x.job,x.built,x.votes);
  }
  return state();
}
let x=play('next next next pin/1 meet pin/2 find pin/4 pin/5 meet pin/4 read trail pin/2 pin/5 load pin/2 pin/1 carry');
assert(x.trail&&x.carrier&&!x.chief&&x.built[0]&&x.bypass&&x.cash===7);
console.log('Волок, груз, свои 7 мер. Без Нуми появились амбар и обход.');
const fish='reset skip meet promise pin/3 ferry pin/0 stand';
const wood='reset skip pin/1 meet pin/2 find pin/1 timber pin/0 deliver stand';
const blocked=k=>assert(!body.innerHTML.includes('data-act="'+k+'" class="" >')&&!body.innerHTML.includes('data-act="'+k+'" class="main" >'),k);
x=play('reset skip work work work');
blocked('stand');blocked('gift');assert.equal(x.votes,2);
x=play('reset skip meet promise');
blocked('stand');assert.equal(x.votes,2);
console.log('Ни время, ни заработок, ни обещание не дают места вождя.');
x=play(fish+' wait wait wait pin/3 build/3 wait');
assert(x.chief&&x.built[3]&&x.law==='fish');
blocked('crew/2');blocked('toll');
// Даже попытка отдать запрещённый приказ напрямую ничего не меняет.
const before=JSON.stringify(x);
for(const k of ['crew/2','toll'])document.click({target:{closest:()=>({dataset:{act:k}})}});
assert.equal(JSON.stringify(x),before);
console.log('Рыбаки сохранили бесплатный брод и двух работников на ловле.');
x=play('crew/0 personal pin/1 meet pin/2 find pin/1 pin/0 plan crew/1 wait wait wait wait crew/0 personal revise plan toll');
assert(x.chief&&x.law==='wood'&&x.exempt&&x.toll);
console.log('После постройки лодки сход разрешил брать плату с торговцев.');
x=play(wood+' pin/3 build/3 wait toll crew/2 wait wait wait');
assert(!x.chief&&x.fell&&x.built[3]&&!x.plan&&x.toll&&x.law==='wood');
blocked('plan');blocked('stand');
x=play('pin/5 meet pin/0 relief stand');
assert(x.chief&&x.met[5]&&x.built[3]&&x.law==='wood');
console.log('Плотники разрешили пошлину. Голод стоил должности. Переправа и уговор пережили смену главы.');
x=play(wood+' pin/3 build/3 wait crew/0 personal pin/5 meet plan wait wait wait crew/1 pin/1 build/1 wait crew/0 wait wait wait crew/1 pin/5 build/5 wait crew/0'+' wait'.repeat(9));
assert(x.union&&x.w===32&&!x.fleet);
x=play('personal envoy plan toll');
assert(!x.envoys[5]);
x=play('toll personal envoy pin/0 pin/1 envoy pin/0 launch');
assert(x.fleet&&x.chief);
console.log('После двух зим три деревни снарядили корабль. Пошлина лишала их команды до новых переговоров.');

// Отдельно сверяем основу вступления с первым годом без героя.
const {default:M}=await import('../../dist/sim.cjs');
assert.equal(M.MODEL.v,'m84');
const world=M.newWorld(5000,{});
while(world.tick<360)M.step(world);
const diary=world.events.filter(x=>x.gs?.includes(47));
for(const [day,fragment] of [[0,'9 человек'],[29,'основывает'],[36,'Данро'],[207,'рыбацкая лодка'],[210,'не хватает дров'],[360,'иссяк лес. Вон Старый брод']]){
  assert(diary.some(x=>x.t===day&&x.text.includes(fragment)),fragment);
}
assert.equal(diary.filter(x=>x.t===55&&x.text.includes('торговый путь')).length,2);
for(const name of ['Камни Прежних','Старый брод','Курган Прежних'])assert(world.places.some(x=>x.name===name));
for(const [id,name] of [[41,'Нуми'],[38,'Ромир'],[44,'Арли'],[51,'Риви'],[32,'Роорар']])assert.equal(world._a.get(id).name,name);
assert.equal(Math.floor(world._a.get(41).age),34);
console.log('Имена, места, события и предание совпали с первым годом острова 5000.');
