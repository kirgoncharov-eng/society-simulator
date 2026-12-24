// Косвенные признаки интереса в «Одной зиме» (docs/ONE_WINTER.md): на каждом решении партии пробуем каждый ход и много раз
// доигрываем до схода. Видно, какие ходы очевидны, какие ничего не меняют, когда партия решена и живёт ли развязка.
// Это прибор, а не приговор: порогов нет, числа шумят на 5 пунктов и больше. В npm test не входит.
// node tools/winter-fun.mjs [партий на деревню=12] [доигрываний на ход=8]   (около минуты на четырёх ядрах)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
if (!isMainThread) play(); else main();
function play() {
const SIM=createRequire(import.meta.url)(fileURLToPath(new URL('../dist/sim.cjs', import.meta.url)));
const { wi, games, M } = workerData;
const W0=[[6,50],[27,69],[4999,60],[12910,56]][wi];
const die=seed=>{let x=seed>>>0||1;return()=>{x^=x<<13;x>>>=0;x^=x>>>17;x^=x<<5;x>>>=0;return x/4294967296;};};
const cap=(v,d)=>Math.max(-3,Math.min(3,v+d));
const worth=(s,d)=>{const t=cap(s,d);return(t>0)-(s>0)+0.3*(t-s)*(s>1?0.2:s<-1?0.6:1);};
const flat=v=>[...v.free.map(a=>({a,p:null})),...v.people.flatMap(p=>p.acts.map(a=>({a,p})))].filter(x=>!x.a.off);
function val(v,x){const{a,p}=x;let s=0;
 if(a.op==='call')s+=v.firm>v.need?5:-9;
 else if(a.op==='talk')s+=(p.want?0.1:p.side>=2?0.1:0.75-0.15*Math.abs(p.side))+worth(p.side,a.gain);
 else if(a.op==='feast')s+=v.people.reduce((t,q)=>t+(!q.lock&&Math.abs(q.side)<=1?worth(q.side,1):0),0)*0.7;
 else if(a.op==='face')s+=v.for<v.need-1?2.4-.4*a.risk:v.for<v.need?1.2-.3*a.risk:-1;
 else if(a.op==='watch')s+=0.8-0.2*(a.risk||0);
 else if(a.op==='trail')s+=p.side>=2?0:0.75-0.1*(a.risk||0)+0.3*p.hot;
 else if(a.op==='sleep')s+=v.sus>=6?1.2:v.sus>=4?0.7:v.sus?0.15:0;
 else if(a.op==='rumor')s+=a.hears.reduce((t,[id,g])=>t+worth(v.people.find(q=>q.id===id).side,g),0)*0.8-0.15*(a.risk||0);
 else if(a.op==='test')s+=p.hot?0.5+0.2*p.hot:-1;else if(a.op==='fool')s+=0.8;else if(a.op==='home')s-=1;else if(a.op==='lend')s+=v.grain<3&&p.side>1?1:v.grain<3?.2:-1;else if(a.op==='sit')s+=p.side>0?0.2-worth(p.side,-2)*0.7:0;
 else s+=worth(p.side,a.gain||0)-(a.cost||0)*0.04-(a.bad&&a.op==='promise'?0.5:0);
 if(p&&v.ph==='day'&&v.chief.some(c=>c.to===p.id)&&a.gain>=0)s+=0.6;return s;}
const pick=(v,r,n)=>{let t=null,b=-99;for(const x of flat(v)){const s=val(v,x)+r()*n;if(s>b){b=s;t=x;}}return t;};
// «с одного взгляда»: самое большое зелёное число, вождь в первую очередь
const glance=v=>{const l=flat(v).filter(x=>x.a.op!=='call');const s=x=>(x.a.gain||0)*(x.p&&x.p.side<=1&&x.p.side>-3?1:0.3)+(x.p&&v.chief.some(c=>c.to===x.p.id)?1:0);return l.sort((p,q)=>s(q)-s(p))[0];};
const evop=(v,r)=>{const l=v.event.opts.filter(o=>!o.off&&o.op!=='sell');return l[Math.floor(r()*l.length)];};
function reply(v,r){const by=new Map(v.people.map(p=>[p.id,p]));let t=null,b=-99;for(const a of v.gather.replies){const d=new Map(a.fx);for(const[i,x]of a.hits)d.set(i,(d.get(i)||0)+x);let s=r()*.05;for(const[i,x]of d)s+=worth(by.get(i).side,x);if(a.risk)s*=.4;if(s>b){b=s;t=a;}}return t;}
function options(v){if(v.ph==='event')return v.event.opts.filter(o=>!o.off&&o.op!=='sell').map(o=>({o:{op:o.op},n:o.label,op:'ev'+o.op}));if(v.ph==='gather')return v.gather.replies.map(a=>({o:{op:a.op},n:a.label,op:a.op}));return flat(v).filter(x=>x.a.op!=='call'||v.firm>=v.need).map(x=>({o:{op:x.a.op,to:x.p?x.p.id:0},n:(x.p?x.p.name+': ':'')+x.a.label,op:x.p&&v.ph==='day'&&v.kind.key==='fist'&&v.chief.some(c=>c.to===x.p.id)?'заслонить':x.a.op}));}
function step(S,v,r,n){if(v.ph==='event')return SIM.winterAct(S,{op:evop(v,r).op});if(v.ph==='gather')return SIM.winterAct(S,{op:reply(v,r).op});if(v.ph==='over')return SIM.winterWeek(S);const x=pick(v,r,n);return SIM.winterAct(S,{op:x.a.op,to:x.p?x.p.id:0});}
const S=SIM.newWorld(W0[0],{});while(S.tick<1110)SIM.step(S);const str=SIM.serialize(S),wh=SIM.winterWhere(S).find(x=>x.g===W0[1]);
const rows=[];let salt=1;const KINDS=[0,1,2,3,4,5].map(i=>SIM.winterKind(i).key);
for(let d=0;d<games;d++){
 const S=SIM.restore(str),h=wh.heroes[d%3],r=die(d*77+wi*1009+5);SIM.winterStart(S,{g:W0[1],hero:h.id,edge:h.edge,deal:d+100,kind:KINDS[(d+Math.floor(d/6))%6]});
 const me=S._a.get(h.id);
 const save=()=>[JSON.stringify(S.hero.winter),JSON.stringify(S.drama),me.wealth],load=([w,q,m])=>{S.hero.winter=JSON.parse(w);S.drama=JSON.parse(q);me.wealth=m;};
 const shake=()=>{const n=S.drama.n;salt=(salt*48271)%2147483647;for(const k of [`winter:d${d+100}:risk`,`winter:d${d+100}:chief`,`winter:d${d+100}:ev`,`winter:d${d+100}:sick`,'winter:ev'])n[k]=(n[k]||0)+1000+salt%900000;};
 const out=o=>{const s=save();let q=o?SIM.winterAct(S,o):{ok:1};if(!q.ok){load(s);return null;}shake();let v=SIM.winterView(S),n=0;while(v.ph!=='vote'&&v.ph!=='end'&&n++<70){step(S,v,r,.35);v=SIM.winterView(S);}const t=S.hero.winter.tally;const win=t?t.won:0;load(s);return win?1:0;};
 let v=SIM.winterView(S);const G={w:wi,d,kind:v.kind.key,edge:h.edge,dec:[]};let guard=0;
 while(v.ph!=='vote'&&v.ph!=='end'&&guard++<80){
  if(v.ph==='over'){SIM.winterWeek(S);v=SIM.winterView(S);continue;}
  const O=options(v),g=(v.ph==='day'||v.ph==='night')?glance(v):null;
  const c=(v.ph==='day'||v.ph==='night')?pick(v,r,.25):null;
  let E=O.map(o=>{let w=0,n=0;for(let i=0;i<M;i++){const x=out(o.o);if(x===null)break;w+=x;n++;}return{...o,p:n?w/n:-1,n};}).filter(e=>e.n);
  // лучшие доигрываем точнее
  E.sort((a,b)=>b.p-a.p);for(const e of E.slice(0,5)){let w=e.p*e.n;for(let i=0;i<M*2;i++)w+=out(e.o);e.n+=M*2;e.p=w/e.n;}E.sort((a,b)=>b.p-a.p);
  const key=x=>x&&E.find(e=>e.o.op===x.a.op&&(e.o.to||0)===(x.p?x.p.id:0));const gi=key(g),ci=key(c);
  const o=c?{op:c.a.op,to:c.p?c.p.id:0}:v.ph==='event'?{op:evop(v,r).op}:{op:reply(v,r).op};const ch=E.find(e=>e.o.op===o.op&&(e.o.to||0)===(o.to||0));
  const q=SIM.winterAct(S,o);
  G.dec.push({ph:v.ph,wk:v.week,for:v.for,firm:v.firm,need:v.need,sus:v.sus,n:E.length,top:E.slice(0,5).map(e=>[e.n===undefined?'':O.find(x=>x===e)?.n||e.op,e.op,+e.p.toFixed(2)]),names:E.slice(0,4).map(e=>[(O.find(x=>x.o.op===e.o.op&&x.o.to===e.o.to)||{}).n,+e.p.toFixed(2)]),low:E[E.length-1].p,mean:E.reduce((s,e)=>s+e.p,0)/E.length,gl:gi?gi.p:null,took:ch?ch.p:null,op:o.op,to:o.to||0,
   lost:(q.chief||[]).flatMap(c=>c.fx||[]).filter(f=>f.id&&f.to<f.from).length,flip:(q.chief||[]).flatMap(c=>c.fx||[]).filter(f=>f.id&&f.from>0&&f.to<=0).length});
  v=SIM.winterView(S);}
 G.won=S.hero.winter.tally?S.hero.winter.tally.won:0;G.tally=S.hero.winter.tally;rows.push(G);
}
parentPort.postMessage(rows);
}
async function main() {
const N = +(process.argv[2] || 12), M = +(process.argv[3] || 8);
const G = (await Promise.all([0, 1, 2, 3].map(wi => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { wi, games: N, M } }); w.on('message', ok); w.on('error', no); })))).flat();
const pct=x=>(100*x).toFixed(0)+'%';
const dn=G.flatMap(g=>g.dec.filter(d=>d.ph==='day'||d.ph==='night').map(d=>({...d,g})));
const avg=l=>l.reduce((a,b)=>a+b,0)/Math.max(1,l.length);
console.log('партий',G.length,'решений день/ночь на партию',(dn.length/G.length).toFixed(1),'вариантов на решение',avg(dn.map(d=>d.n)).toFixed(1));
const best=d=>d.names[0][1],sec=d=>d.names[1]?d.names[1][1]:0;
const live=dn.filter(d=>best(d)>=.1&&d.low<=.9&&!(d.mean>.93));
console.log('МЁРТВЫЕ решения (что ни делай, исход тот же):',pct(1-live.length/dn.length));
console.log('ВАЖНОСТЬ хода: лучший против среднего, в среднем',pct(avg(live.map(d=>best(d)-d.mean))));
console.log('ОЧЕВИДНЫЕ: лучший обгоняет второй больше чем на 20 пунктов:',pct(live.filter(d=>best(d)-sec(d)>.2).length/live.length));
console.log('ДИЛЕММЫ: второй почти равен (≤7), но другой вид дела, а средний ход хуже на 15+:',pct(live.filter(d=>best(d)-d.mean>.15&&d.top.slice(1,4).some(t=>best(d)-t[2]<=.07&&t[1]!==d.top[0][1])).length/live.length));
console.log('«С ОДНОГО ВЗГЛЯДА» (бери большое число, бей вождя) — ход почти лучший (≤7):',pct(live.filter(d=>d.gl!==null&&best(d)-d.gl<=.07).length/live.length));
const mean=ph=>{const o={};for(const d of dn.filter(d=>d.ph===ph)){for(const t of d.top.slice(0,1))o[t[1]]=(o[t[1]]||0)+1;}const s=Object.values(o).reduce((a,b)=>a+b,0);return Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([k,n])=>k+' '+pct(n/s)).join(', ');};
console.log('лучший ход днём:',mean('day'));console.log('лучший ход ночью:',mean('night'));
const call=dn.filter(d=>d.ph==='day'&&d.top.some(t=>t[1]==='call'));console.log('созвать сход при большинстве: шанс победы',pct(avg(call.map(d=>d.top.find(t=>t[1]==='call')[2]))),'случаев',call.length,'первая неделя, когда можно',avg(G.map(g=>(g.dec.find(d=>d.ph==='day'&&d.wk>=3&&d.firm>=d.need)||{wk:9}).wk)).toFixed(1));
let dead=[],sw=[];for(const g of G){const t=g.dec.map(d=>[d.wk,d.took??d.mean]);let k=t.length;while(k>0&&(g.won?t[k-1][1]>=.9:t[k-1][1]<=.1))k--;dead.push(k<t.length?t[k][0]:9);let s=0;for(let i=1;i<t.length;i++)if(Math.abs(t[i][1]-t[i-1][1])>=.2)s++;sw.push(s);}
console.log('исход ясен с недели (9 = до самого голосования):',avg(dead).toFixed(1),' решено к 5-й неделе:',pct(dead.filter(x=>x<=5).length/G.length),' открыто до схода:',pct(dead.filter(x=>x>=8).length/G.length));
{const t=G.map(g=>{const l=g.dec.filter(d=>d.ph!=='event');let k=l.length;while(k>0&&(best(l[k-1])<.1||l[k-1].low>.9||l[k-1].mean>.93))k--;return l.length-k;});console.log('пустых решений подряд в конце партии:',avg(t).toFixed(1),' партий, где их больше четырёх:',pct(t.filter(x=>x>4).length/G.length));}
console.log('крутых поворотов (шанс меняется на 20+) за партию:',avg(sw).toFixed(1));
for(let w=1;w<=8;w++){const l=dn.filter(d=>d.wk===w);if(l.length)console.log(' неделя',w,'мёртвых',pct(l.filter(d=>!live.includes(d)).length/l.length),'важность',pct(avg(l.map(d=>best(d)-d.mean))),'вариантов',avg(l.map(d=>d.n)).toFixed(0));}
const ev=G.flatMap(g=>g.dec.filter(d=>d.ph==='event'));const eo={};for(const d of ev){const k=d.op;for(const t of d.top){(eo[t[1]]=eo[t[1]]||[]).push(t[2]-d.top[0][2]);}}console.log('события, отставание ответа от лучшего:',Object.entries(eo).map(([k,l])=>k+' '+pct(avg(l))+'('+l.length+')').join(', '));
const gt=G.flatMap(g=>g.dec.filter(d=>d.ph==='gather'));console.log('сход: мёртвых реплик',pct(gt.filter(d=>best(d)<.1||d.low>.9).length/gt.length),'разница лучший-худший',pct(avg(gt.map(d=>best(d)-d.low))));
// чем одна зима не похожа на другую: доля дел, которые там лучшие, против обычной зимы (0 — та же игра, 100 — совсем другая)
{const by={};for(const g of G)(by[g.kind]=by[g.kind]||[]).push(g);
const mix=l=>{const o={};let n=0;for(const g of l)for(const d of g.dec)if((d.ph==='day'||d.ph==='night')&&live.some(x=>x.names===d.names)){const b=best(d),t=d.top.filter(t=>b-t[2]<=.04);for(const x of t){o[x[1]]=(o[x[1]]||0)+1/t.length;}n++;}for(const k in o)o[k]/=n;return o;};
const M0=mix(by.plain||[]);const far=(m,q)=>{const keys=new Set([...Object.keys(m),...Object.keys(q)]);return[...keys].reduce((s,x)=>s+Math.abs((m[x]||0)-(q[x]||0)),0)/2;};console.log('шум: одна половина обычных зим против другой',pct(far(mix(by.plain.filter((_,i)=>i%2)),mix(by.plain.filter((_,i)=>!(i%2))))));for(const[k,l]of Object.entries(by)){const m=mix(l);const dn1=dn.filter(d=>d.g.kind===k);console.log(k.padEnd(7),'побед',pct(avg(l.map(g=>+g.won))),'пустых',pct(dn1.filter(d=>!live.includes(d)).length/dn1.length),'непохожа на обычную',pct(far(m,M0)),' лучшие дела:',Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([x,v])=>x+' '+pct(v)).join(', '));}}
console.log('побед',pct(avg(G.map(g=>+g.won))));
}
