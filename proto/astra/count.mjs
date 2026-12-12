// node proto/astra/count.mjs lives.json
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {model,years,runs}=JSON.parse(readFileSync(process.argv[2],'utf8'));
const sum=(rows,fn)=>rows.reduce((n,x)=>n+fn(x),0);
const median=arr=>{arr.sort((a,b)=>a-b);return (arr[(arr.length-1)>>1]+arr[arr.length>>1])/2};
const plans={serve:'Община',court:'Посиделки',hunt:'Промысел',help:'Помощь',home:'Изба, посиделки, помощь'};
const base=runs.filter(x=>x.plan==='serve');
console.log(model,years,'лет, островов',base.length,'женщин',base.filter(x=>x.sex==='f').length);
assert.equal(new Set(base.map(x=>x.seed)).size,base.length);
for(const [plan,name] of Object.entries(plans)){
  const rows=runs.filter(x=>x.plan===plan);
  assert.deepEqual(rows.map(x=>[x.seed,x.id]),base.map(x=>[x.seed,x.id]));
  const third=rows.filter(x=>x.year3), cases={};
  for(const x of rows)for(const [k,v] of Object.entries(x.cases))cases[k]=(cases[k]||0)+v;
  console.log(name,'свадьба, свой дом, благодарность к третьему году',
    ...['wed','roof','firstOwed'].map(k=>rows.filter(x=>x[k]&&x[k]<=1080).length),
    'запас',median(third.map(x=>x.year3.grain)),'у',third.length,
    'дожили',rows.filter(x=>x.alive).length,'есть взрослый ребёнок при остановке',rows.filter(x=>x.grown).length,
    'случаи',cases);
}
console.log('всего вопросов',sum(runs,x=>sum(Object.values(x.asks),n=>n)),
  'сезонов',sum(runs,x=>x.asks.season||0),
  'повтор набора занятий',sum(runs,x=>x.same),'из',sum(runs,x=>x.comparisons),
  'повтор случая',sum(runs,x=>(x.asks.case||0)-Object.keys(x.cases).length),'из',sum(runs,x=>x.asks.case||0));
console.log('Промысел дал больше зерна, чем община, на третьем году',
  runs.filter(x=>x.plan==='hunt'&&x.year3&&x.year3.grain>base.find(y=>y.seed===x.seed).year3?.grain).length,
  'из',runs.filter(x=>x.plan==='hunt'&&x.year3&&base.find(y=>y.seed===x.seed).year3).length);
