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
x=play('reset skip stand crew/2 wait wait crew/1 pin/3 build/3 wait toll');
assert(!x.chief&&x.fell&&x.built[3]&&!x.plan);
assert(!body.innerHTML.includes('data-act="plan"'));
x=play('pin/5 meet pin/0 gift stand');
assert(x.chief&&x.met[5]&&x.built[3]&&x.w===11);
console.log('После смены вождя переправа работает, знакомство и постройка сохранились. Сход снова выбрал Нуми.');
x=play('reset skip stand personal pin/1 meet pin/2 find plan pin/1 build/1 personal pin/4 plan crew/0 personal pin/5 plan crew/1 pin/3 build/3 wait crew/0 personal meet plan crew/1 pin/5 build/5 wait crew/0 wait wait wait');
assert(x.chief&&x.union&&x.food===1&&x.w===16);
console.log('Ко льду готовы три постройки. В конце зимы в запасе одна мера.');
x=play('reset skip stand crew/3 wait wait wait');
assert(!x.chief&&x.starved===1);
console.log('Все ушли в лес. Голодная неделя стоила власти.');
x=play('reset skip stand personal meet promise plan pin/3 build/3 wait toll');
assert(!x.chief&&x.broken&&x.votes===3);
x=play('gift work work');
assert.equal(x.votes,4);
assert(!body.innerHTML.includes('data-act="stand"'));
x=play('pin/3 ferry pin/0 stand');
assert(x.chief&&!x.broken);
console.log('Нарушенное слово нельзя выкупить голосами. Арли вернулся после работы на переправе.');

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
