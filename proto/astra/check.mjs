// Проверка всех переходов без браузера. Не проверяет вёрстку.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const html=readFileSync(new URL('index.html',import.meta.url),'utf8');
const section={}, document={
  getElementById:()=>section, querySelectorAll:()=>[],
  addEventListener:(kind,fn)=>{document.click=fn}
};
runInNewContext(html.split('<script>')[1].split('</script>')[0],{document,window:{scrollTo(){}}});
const todo=['court'], seen=new Set();
while(todo.length){
  const to=todo.pop();
  if(seen.has(to))continue;
  seen.add(to);
  document.click({target:{closest:()=>({dataset:{to}})}});
  assert.doesNotMatch(section.innerHTML,/undefined|NaN/);
  const next=[...section.innerHTML.matchAll(/data-to="([^"]+)"/g)];
  assert(next.length>0,to);
  todo.push(...next.map(x=>x[1]));
}
console.log(seen.size,'экранов',...seen);
for(const path of ['answer-feud','trial-restore','work-1-teach','work-0-trade','door-stay','door-broken','door-paid'])assert(seen.has(path));
