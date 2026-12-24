// «Одна зима» in the page: from the title through a whole game to the end, and on into the ordinary campaign.
// On a Mac and on an iPad screen: every button that is offered works, nothing sticks out of the screen, a person who
// changed his mind stands in another column, the end comes, the winter is remembered, the life goes on.
// Without a folder for shots the 3D picture is drawn rough: the check is about the people, the words and the buttons.
// node tools/winter-ui-check.mjs [папка для снимков]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv[2], browser = await chromium.launch(), T0 = Date.now();
// the winters go round: the Mac plays the first, plain one, the iPad the third, where the snow shuts the roads
const DEV = { mac: { viewport: { width: 1440, height: 900 } }, ipad: { viewport: { width: 1024, height: 768 }, hasTouch: true } }, PLAYED = { mac: 0, ipad: 2 };
async function run(name, opt) {
  const page = await (await browser.newContext(opt)).newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(([n, fast]) => { window.__winterFast = fast; if (n && !localStorage.getItem('sto-zim.winter')) localStorage.setItem('sto-zim.winter', JSON.stringify({ n })); }, [PLAYED[name], shots ? 'full' : 'rough']);
  await page.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url)));
  await page.waitForSelector('[data-ts=winter]', { state: 'visible', timeout: 90000 });
  let n = 0; const shot = async k => { if (shots) { await page.waitForTimeout(750); await page.screenshot({ path: `${shots}/${name}-${String(n++).padStart(2, '0')}-${k}.png` }); } };
  await shot('title');
  await page.evaluate(() => document.querySelector('[data-ts=winter]').click());
  await page.waitForFunction(() => window.__labWinter.stage() === 'who', null, { timeout: 90000 }); await shot('who');
  const click = async sel => { const b = page.locator(sel).first(); await b.scrollIntoViewIfNeeded(); await b.click({ timeout: 20000 }); };
  await click('[data-wn="who:0"]'); await shot('story');
  assert.equal(await page.evaluate(() => { const k = window.__labWinter.view().kind; return !k.line || document.querySelector('.wn-kind').textContent.includes(k.line); }), true, `${name}: о правиле этой зимы не сказано`);
  await click('[data-wn=go]'); let flat = false;
  const wide = async () => { const over = await page.evaluate(() => [...document.querySelectorAll('#winterTable button,#winterTable .wn-card,#winterTable h2')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2); }).map(e => e.textContent.slice(0, 60))); assert.deepEqual(over, [], `${name}: вылезло за край`); };
  // the village is the board: a portrait for everyone, none on top of another, none under a panel
  const board = async k => {
    await page.waitForFunction(() => window.__labWinter.shown());
    const bad = await page.evaluate(() => {
      const box = e => e.getBoundingClientRect(), all = [...document.querySelectorAll('.wn-town .wn-tok')].filter(e => e.style.visibility !== 'hidden'), R = all.map(box), out = [], v = window.__labWinter.view();
      if (document.querySelectorAll('.wn-town .wn-tok').length !== v.people.length + 2) out.push('людей не столько, сколько в деревне');
      const walls = ['.wn-side', '.wn-head', '.wn-top', '.wn-say'].map(s => document.querySelector(s)).filter(Boolean).map(box), on = (a, b, gap) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > gap && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > gap;
      R.forEach((r, i) => { const n = all[i].querySelector('strong').textContent; if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) out.push(n + ' за краем'); if (walls.some(w => on(r, w, 4))) out.push(n + ' под панелью'); R.forEach((q, j) => { if (j > i && on(r, q, 8)) out.push(n + ' и ' + all[j].querySelector('strong').textContent + ' друг на друге'); }); });
      return out;
    });
    assert.deepEqual(bad, [], `${name}, ${k}: люди на поле`);
  };
  const seen = new Set();
  for (let i = 0; i < 90; i++) {
    const st = await page.evaluate(() => ({ s: window.__labWinter.stage(), v: window.__labWinter.view(), over: !!document.querySelector('.wn-res') }));
    if (st.s === 'end') break;
    const once = async k => { if (!seen.has(k)) { seen.add(k); await wide(); if (flat) assert.equal(await page.evaluate(() => document.querySelectorAll('.wn-cols .wn-col').length), 3, 'списка нет'); else await board(k); await shot(k); } };
    if (st.over) { await once(`res-${st.v.ph}`); const was = await page.evaluate(() => document.querySelector('.wn-res').textContent); await click('.wn-res [data-wn=next]'); assert.ok(was.length > 40); await page.waitForFunction(() => window.__labWinter.stage() !== 'week', null, { timeout: 30000 }); continue; }
    if (st.s === 'vote') { await once('vote'); await page.waitForSelector('[data-wn=verdict]', { timeout: 60000 }); await shot('voted'); await click('[data-wn=verdict]'); continue; }
    if (st.v.ph === 'day' || st.v.ph === 'night') {
      // the list instead of the village, for a week, and back
      if (st.v.ph === 'day' && (st.v.week === 2 || st.v.week === 3) && flat !== (st.v.week === 2)) { await click('[data-wn=flat]'); flat = !flat; seen.delete('day'); await page.waitForTimeout(500); }
      await once(st.v.ph); if (st.v.week === 5) await once(st.v.ph + '5');
      // a person first, then what can be done: the best gain on offer, or a secret
      const all = st.v.people.flatMap(p => p.acts.filter(a => !a.off).map(a => ({ p, a, w: (a.gain || 0) * (p.side < 2 ? 1 : 0.2) + (a.op === 'talk' && !p.want ? 1.5 : 0) + (a.op === 'trail' ? 1.2 : 0) + (st.v.chief.some(c => c.to === p.id) ? 0.7 : 0) }))).sort((x, y) => y.w - x.w);
      const x = all[0]; if (!x || (st.v.ph === 'night' && st.v.week % 3 === 0 && st.v.clue < 3)) { await click('.wn-side [data-wn^="act:watch"], .wn-side [data-wn^="act:sleep"]'); continue; }
      await click(`[data-wn="pick:${x.p.id}"]`); await once('person-' + st.v.ph); if (st.v.week === 4) await once('person4-' + st.v.ph); await wide();
      await click(`.wn-side [data-wn="act:${x.a.op}:${x.p.id}"]`);
      const now = await page.evaluate(() => window.__labWinter.view().ph); assert.notEqual(now, st.v.ph, `${name}: ход «${x.a.label}» не прошёл`); continue;
    }
    if (st.v.ph === 'event') { await once('event'); await click('.wn-side [data-wn^="act:"]:not([data-wn*=sell]):not(:disabled)'); continue; }
    if (st.v.ph === 'gather') { await once('gather'); await click('.wn-side [data-wn^="act:"]:nth-of-type(2)'); continue; }
  }
  const end = await page.evaluate(() => window.__labWinter.view().end); assert.ok(end && end.name, `${name}: до конца не дошло`); await wide(); await shot('end');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('sto-zim.winter')).n), PLAYED[name] + 1, 'зима не записана');
  if (name === 'mac') { await click('[data-wn=live]'); await page.waitForFunction(() => !document.body.classList.contains('winter-on')); await page.waitForTimeout(2500); assert.ok(await page.evaluate(() => window.__labTempo.hero !== undefined && !document.body.classList.contains('title-screen')), 'кампания не продолжилась'); await shot('live'); }
  else { await click('[data-wn=again]'); await page.waitForFunction(() => window.__labWinter.stage() === 'who', null, { timeout: 90000 }); await click('[data-wn="who:1"]'); await click('[data-wn=go]'); await click('[data-wn=exit]'); await click('.wn-over [data-wn=title]'); await page.waitForFunction(() => document.body.classList.contains('title-screen')); }
  assert.deepEqual(errs, [], `${name}: ошибки страницы`);
  console.log(`${name}: ${end.name}, ${end.how}; ${Math.round((Date.now() - T0) / 1000)} с`);
}
try { await Promise.all(Object.entries(DEV).map(([k, o]) => run(k, o))); console.log('winter-ui-check: ok'); } finally { await browser.close(); }
