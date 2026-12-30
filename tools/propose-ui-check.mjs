// «Строить» is one sheet for everybody (src/ui/49-raise.js; движок — src/engine/58-propose.js, 58-town-raise.js).
// A villager: the part «Предложить деревне», a ghost on the ground, who is for and who is against with reasons, his own
// timber and grain put in, the word at the gathering, and the building on the very spot. A chief: the council and «Моё
// дело» name what the village waits for and lead to the same map; nobody is asked «where» in words any more. «Своё дело»
// has a part of its own as soon as the world knows of it, and none without it.
// node tools/propose-ui-check.mjs [папка для снимков] [--dev=mac,phone]   (около минуты; нужен playwright)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv.slice(2).find(v => !v.startsWith('--')), ONLY = (process.argv.find(v => v.startsWith('--dev=')) || '').slice(6).split(',').filter(Boolean), browser = await chromium.launch(), T0 = Date.now();
const DEV = { mac: { opt: { viewport: { width: 1440, height: 900 } }, place: 0, id: 55 }, phone: { opt: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, place: 0, id: 55 } };
async function run(name, { opt, place, id }) {
  const page = await (await browser.newContext(opt)).newPage(), errs = []; page.on('pageerror', e => errs.push(e.stack.slice(0, 300))); page.setDefaultTimeout(45000);
  await page.addInitScript(f => { window.__noSea = 1; window.__winterFast = f; localStorage.setItem('sto-zim.called', '["x"]'); }, shots ? 'full' : 'rough');
  await page.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url)));
  let n = 0; const shot = async k => { if (shots) { await page.waitForTimeout(1300); await page.screenshot({ path: `${shots}/propose-${name}-${n++}-${k}.png` }); } };
  await page.waitForSelector('[data-ts=winter]', { state: 'visible' }); await page.waitForFunction(() => window.__v3().ready);
  await page.evaluate(i => window.__labWinter.start(i), place); await page.waitForFunction(() => window.__labWinter.stage() === 'who');
  await page.evaluate(i => { window.__labWinter.leave(); document.body.classList.add('drawer-closed'); document.body.classList.remove('camp-setup'); window.__labHero(i); }, id); await page.waitForTimeout(400);
  const calm = () => page.evaluate(() => { window.__labPause(); if (document.body.classList.contains('winter-on')) document.querySelector('[data-wn=later]')?.click(); document.getElementById('focus').hidden = true; window.__labChoice.open = null; });
  // the days pass without questions; what only waits for the village is helped along when asked
  const days = async (k, help) => { await calm(); await page.evaluate(async ([k, help]) => { const S0 = window.__lab(), to = S0.tick + k; for (let i = 0; i < k + 20 && window.__lab().tick < to; i++) { const S = window.__lab(), g = S._g.get(S._a.get(S.hero.id).group);
      if (S.hero.asks && S.hero.asks.length) { S.hero.asks = []; window.__labWorker.reset(); } if (help && g) { g.wood = Math.max(g.wood, 12); g.treasury = Math.max(g.treasury, g.members.length * 5); if (g.site && !g.site.owner) g.site.prog = Math.max(g.site.prog, g.site.need - 1); window.__labWorker.reset(); }
      document.getElementById('focus').hidden = true; try { await window.__labAdvance(help ? 5 : 1); } catch (e) { /* a day of its own */ } } }, [k, help]); await calm(); };
  const fits = async () => { const r = await page.evaluate(() => { const s = document.getElementById('raiseSheet').getBoundingClientRect(); return { l: s.left, t: s.top, r: innerWidth - s.right, b: innerHeight - s.bottom, over: [...document.querySelectorAll('#raiseSheet button,#raiseSheet p,#raiseSheet .rp-voice')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.right > innerWidth + 1 || q.left < -1 || e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 2); }).length }; }); assert.ok(r.l >= 0 && r.t >= 0 && r.r >= 0 && r.b >= 0 && !r.over, `${name}: лист не помещается: ${JSON.stringify(r)}`); };
  await days(2);
  // the hero is no chief; the village has bread, timber is short, he has some of his own
  await page.evaluate(() => { const S = window.__lab(), a = S._a.get(S.hero.id), g = S._g.get(a.group); if (g.leader === a.id) g.leader = g.members.find(i => i !== a.id && S._a.get(i).age > 20); g.treasury = Math.max(g.treasury, g.members.length * 5); g.wood = 0; S.hero.logs = 9; a.wealth = Math.max(a.wealth, 14); a.age = Math.max(a.age, 24); if (S.hero.asks) S.hero.asks = []; window.__labWorker.reset(); });
  await days(1); assert.equal(await page.locator('.place-pin.ask').count(), 0, `${name}: на карте остались номера мест`);
  const tabs = () => page.evaluate(() => window.__labRaise.tabs()); const biz = await page.evaluate(() => typeof SIM.businessCanFound === 'function'); assert.deepEqual(await tabs(), ['Для себя', 'Предложить деревне', ...(biz ? ['Своё дело'] : [])], name);
  // the days run, he opens the sheet: they wait; he closes it: they go on
  await page.evaluate(() => { const S = window.__lab(); if (S.hero.asks) S.hero.asks = []; });
  await page.locator('#raiseBtn').click(); await page.locator('#raiseSheet [data-raise-tab=common]').click(); await fits(); await shot('list');
  const text = await page.locator('#raiseSheet').innerText(); assert.ok(/Скажите на сходе/.test(text) && /Решает/.test(text), `${name}: не сказано, кто решает: ${text.slice(0, 200)}`);
  const kinds = await page.locator('#raiseSheet .ra-kind:not([disabled])[data-common]').evaluateAll(l => l.map(e => e.dataset.raiseKind)); assert.ok(kinds.length >= 2, `${name}: предложить нечего: ${text.slice(0, 400)}`);
  const kind = ['granary', 'workshop', 'drybarn', 'smokehouse', 'loom', 'bath', 'market'].find(k => kinds.includes(k)); assert.ok(kind, String(kinds));
  await page.locator(`#raiseSheet [data-raise-kind=${kind}]`).click(); await page.waitForFunction(() => window.__labRaise.voice()); await page.waitForTimeout(500); await fits(); await shot('place');
  const st = () => page.evaluate(() => ({ at: window.__labRaise.state().at, v: window.__labRaise.voice(), text: document.getElementById('raiseSheet').innerText }));
  const v0 = await st(); assert.ok(v0.v.yes + v0.v.no >= 3 && v0.text.includes(`За: ${v0.v.yes}`) && v0.text.includes(`Против: ${v0.v.no}`) && v0.text.includes(v0.v.word), `${name}: голоса не названы: ${v0.text}`);
  for (const w of [...v0.v.for.slice(0, 3), ...v0.v.against.slice(0, 3)]) assert.ok(v0.text.toLowerCase().includes(w.why) && w.names.every(x => v0.text.includes(x)), `${name}: ${w.why}`);
  // another spot under the finger: the ghost goes there
  const box = await page.evaluate(() => { const r = window.__v3().ren.domElement.getBoundingClientRect(), s = document.getElementById('raiseSheet').getBoundingClientRect(); return { x: r.left, w: r.width, top: r.top, bottom: Math.min(r.bottom, s.top) }; });
  let moved = null; for (const [u, v] of [[0.62, 0.5], [0.4, 0.55], [0.55, 0.7], [0.35, 0.4], [0.7, 0.62], [0.5, 0.35], [0.45, 0.65], [0.6, 0.42]]) { const at = [box.x + box.w * u, box.top + (box.bottom - box.top) * v]; if (!(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName === 'CANVAS', at))) continue; /* a name or a panel is under the finger: not the ground */ await page.mouse.click(...at); await page.waitForTimeout(150); const q = await page.evaluate(() => window.__labRaise.state()); if (Math.hypot(q.at.x - v0.at.x, q.at.y - v0.at.y) > 2) { moved = q; if (q.ok && q.ok.ok) break; } }
  assert.ok(moved, `${name}: призрак не идёт за пальцем`); if (!moved.ok.ok) { await page.evaluate(p => window.__labRaise.move(p.x, p.y, p.angle), v0.at); moved = await page.evaluate(() => window.__labRaise.state()); }
  // his own timber and grain: the steps never pass what is needed, and the voices are counted anew
  const step = async f => { for (let i = 0; i < 12; i++) { if (!(await page.evaluate(f => { const b = document.querySelector(`#raiseSheet [data-raise-put="${f}:1"]`); if (!b || b.disabled) return false; b.click(); return true; }, f))) break; } }; await step('logs'); await step('grain');
  const v1 = await st(); assert.ok(v1.v.put.logs > 0 && v1.v.put.grain > 0 && v1.v.yes >= v0.v.yes - 1, `${name}: вклад не принят: ${JSON.stringify(v1.v.put)}`); await fits(); await shot('put');
  if (!v1.v.pass) { await page.evaluate(() => { const S = window.__lab(), a = S._a.get(S.hero.id); for (const i of S._g.get(a.group).members) if (i !== a.id) S._a.get(i).trust[a.id] = 0.8; window.__labWorker.reset(); const q = window.__labRaise.state().at; window.__labRaise.move(q.x, q.y); }); assert.ok((await st()).v.pass, `${name}: и друзья против`); }
  const had = await page.evaluate(() => ({ logs: window.__lab().hero.logs, grain: window.__lab()._a.get(window.__lab().hero.id).wealth })), spot = (await st()).at;
  await page.locator('#raiseSheet [data-raise=put]').click(); await page.waitForFunction(() => !window.__labRaise.state().k); await days(1);
  const got = await page.evaluate(() => { const S = window.__lab(), B = S.hero.build; return { b: B && { k: B.k, folk: B.folk, at: B.at, begun: !!B.begun }, logs: S.hero.logs, said: window.__labRaise.state().said }; });
  assert.ok(got.b && got.b.folk && got.b.k === kind && Math.hypot(got.b.at.x - spot.x, got.b.at.y - spot.y) < 0.2, `${name}: предложение не стало стройкой: ${JSON.stringify(got)}`); assert.ok(Math.abs(had.logs - got.logs - v1.v.put.logs) < 0.11, `${name}: брёвен ушло ${had.logs - got.logs}`); assert.ok(got.said && got.said.length > 15, `${name}: ответ схода не сказан`); await shot('said');
  if (!got.b.begun) assert.equal(await page.locator('.place-pin.chosen').count(), 1, `${name}: на месте нет метки`);
  await page.evaluate(() => window.__labRaise.open(true)); await page.locator('#raiseSheet [data-raise-tab=common]').click(); await shot('order'); await page.evaluate(() => window.__labRaise.open(false));
  // it goes up on the very spot (timber and thaw are helped along, the hands are the village's own)
  await page.evaluate(() => document.getElementById('v2d').click()); // the days are quicker on the flat map
  let b = null; for (let i = 0; i < 9 && !b; i++) { await days(30, true); b = await page.evaluate(([k, p]) => { const S = window.__lab(), g = S._g.get(S._a.get(S.hero.id).group), b = g.builds.find(x => x.kind === k && Math.hypot(x.x - p.x, x.y - p.y) < 0.2); return b && { folk: b.folk, me: S.hero.id, bio: S._a.get(S.hero.id).bio.map(x => x[2]).filter(t => /почин/.test(t)) }; }, [kind, spot]); }
  assert.ok(b && b.folk === b.me && b.bio.length, `${name}: на выбранном месте ничего не стоит: ${JSON.stringify(b)}`);
  await page.evaluate(() => { document.getElementById('v3d').click(); window.__labRaise.open(true); }); await page.locator('#raiseSheet [data-raise-tab=common]').click(); assert.ok(/по вашему почину/.test(await page.locator('#raiseSheet').innerText()), `${name}: в листе не сказано, чей это почин`); await page.locator('#raiseSheet .ra-mine [data-raise-look]').first().click(); await page.evaluate(() => window.__labRaise.open(false)); await page.waitForTimeout(1500); await shot('stands');
  // Фаза Б, «Моё дело»: who has built for the village sees «Поднять деревню», and its button leads to the same map; a free man under
  // a roof sees «Своё дело», and «Заложить» opens the ghost of his own shop. «Место вождя» is the last of the aims
  await page.evaluate(() => { const S = window.__lab(), a = S._a.get(S.hero.id), g = S._g.get(a.group), h = g.houses.find(h => !h.ruined); a.house = h.id; h.owner = a.id; delete a.lodge; /* a roof of his own: without it the aim is «Своя изба» first */ a.wealth = Math.max(a.wealth, 40); g.wood = Math.max(g.wood, 60); g.treasury = Math.max(g.treasury, g.members.length * 5); S.hero.asks = []; window.__labWorker.reset(); window.__labRaise.fresh(); });
  await days(1);
  for (const [key, title, cmd, mode] of [['builder', 'Поднять деревню', 'place', 'common'], ['craft', 'Своё дело', 'shop', 'business']]) {
    await calm(); await page.evaluate(k => { window.__lab().hero.aim = k; }, key); const A = await page.evaluate(() => window.__labAim().aim); assert.equal(A.key, key, `${name}: цели «${title}» нет: ${A.open.map(o => o.title)}`); assert.ok(A.block && A.block.length > 15, `${name}: «${title}» не говорит, что мешает`); const last = A.open.map(o => o.key); if (last.includes('power')) assert.equal(last.at(-1), 'power');
    const act = A.acts.find(x => x.cmd === cmd); assert.ok(act, `${name}: «${title}» некуда нажать: ${JSON.stringify(A)}`); if (name === 'mac') { await page.waitForFunction(t => window.__labAim().html.includes(t), title); await shot(key); }
    const btn = page.locator(`#campAim [data-hero-cmd="${cmd}:${act.arg}"]`).first(); if (await btn.isVisible().catch(() => false)) await btn.click(); else await page.evaluate(v => { const e = document.createElement('button'); e.dataset.heroCmd = v; document.body.appendChild(e); e.click(); e.remove(); }, `${cmd}:${act.arg}`);
    await page.waitForFunction(k => window.__labRaise.state().k === k, act.arg); await fits(); await shot(`${key}-place`); const t = await page.locator('#raiseSheet').innerText(); assert.equal(/За:/.test(t), mode === 'common', `${name}: «${title}» ведёт не туда: ${t.slice(0, 200)}`);
    await page.evaluate(() => window.__labRaise.open(false));
  }
  // «Своё дело»: absent here, a part of its own as soon as the world knows of it
  if (!(await page.evaluate(() => typeof SIM.businessCanFound === 'function'))) {
    assert.ok(!(await tabs()).includes('Своё дело'), name); await page.evaluate(() => { SIM.businessCanFound = () => [{ kind: 'loom', title: 'Ткацкая', price: 6, why: 'Шерсть есть, а ткать негде', forecast: 'В год около 8 мер' }, { kind: 'smokehouse', title: 'Коптильня', price: 5, no: 'рыбы мало', why: '' }]; window.__labRaise.fresh(); window.__labRaise.open(true); });
    assert.ok((await tabs()).includes('Своё дело'), name); await page.locator('#raiseSheet [data-raise-tab=biz]').click(); await fits(); await shot('biz'); assert.equal(await page.locator('#raiseSheet [data-biz]').count(), 2); assert.ok(await page.locator('#raiseSheet [data-biz][data-raise-kind=smokehouse]').isDisabled());
    await page.locator('#raiseSheet [data-biz][data-raise-kind=loom]').click(); await page.waitForFunction(() => window.__labRaise.state().k === 'loom'); assert.ok(!/За:/.test(await page.locator('#raiseSheet').innerText()), `${name}: своё дело не для схода`); await page.evaluate(() => { delete SIM.businessCanFound; window.__labRaise.fresh(); window.__labRaise.open(false); });
  }
  // the chief: what the village waits for is one press away from the map
  await page.evaluate(() => { const S = window.__lab(), H = S.hero, a = S._a.get(H.id), g = S._g.get(a.group), L = S._a.get(g.leader); if (L) L.role = 'farmer'; g.leader = a.id; a.role = 'leader'; H.build = null; H.asks = []; H.aim = 'chief'; if (g.site && !g.site.owner) g.site = null; window.__labWorker.reset(); window.__labRaise.fresh(); });
  await days(1); assert.deepEqual((await tabs()).slice(0, 2), ['Для деревни', 'Для себя'], name);
  const want = await page.evaluate(() => { const S = window.__lab(), H = S.hero, V = window.__labRaise.view(), k = (V.common.kinds.find(x => !x.no && x.ask) || V.common.kinds.find(x => !x.no)).k; H.askId = (H.askId || 0) + 1; H.asks = [{ id: H.askId, k: 'season', t: S.tick, until: S.tick + 6, s: 0, wait: k, def: 'rule', title: 'Чем займётесь?', why: [], help: [], opts: [['rule', 'Править', 'Как прежде'], ['build', 'Строить: выбрать место на карте', 'Деревня ждёт']] }]; window.__labWorker.reset(); const e = document.createElement('button'); e.dataset.askOpen = H.askId; document.body.appendChild(e); e.click(); e.remove(); return { k, id: H.askId }; });
  await page.locator(`#focus [data-ask-opt="${want.id}:build"]`).first().click(); await page.waitForFunction(k => window.__labRaise.state().k === k, want.k); assert.ok(/Велеть/.test(await page.locator('#raiseSheet').innerText()), `${name}: вождь не велит, а просит`); await shot('chief');
  await page.locator('#raiseSheet [data-raise=back]').click(); await page.evaluate(() => window.__labRaise.open(false));
  await page.evaluate(k => { const e = document.createElement('button'); e.dataset.heroCmd = `place:${k}`; document.body.appendChild(e); e.click(); e.remove(); }, want.k); await page.waitForFunction(k => window.__labRaise.state().k === k, want.k); assert.equal(await page.evaluate(() => (window.__lab().dayIntents || []).filter(d => d.kind === 'place').length), 0);
  assert.deepEqual(errs, [], name); console.log(`${name}: ${kind} на своём месте; за ${v0.v.yes}, против ${v0.v.no}; с вкладом за ${v1.v.yes}, против ${v1.v.no}; «${v1.v.word}» ${Math.round((Date.now() - T0) / 1000)} с`);
}
try { await Promise.all(Object.entries(DEV).filter(([k]) => !ONLY.length || ONLY.includes(k)).map(([k, d]) => run(k, d))); } finally { await browser.close(); }
