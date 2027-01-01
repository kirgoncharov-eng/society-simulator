// «Своё дело» на экране (Q4, 49-business, 49-shop-card, 64-logistics-layer). node tools/business-ui-check.mjs [папка для снимков]
// The worlds are played in Node with real orders (found, hire, supply, market, batch, move away), saved, and opened on the page
// itself through its own «open a save», on a Mac, an iPad and an iPhone screen (about a minute and a half). Checked there: every new field of
// SIM.heroBusiness(S) is told in plain words; every button sends exactly the engine's own command; the dawn answers it; the
// supplier's road (to neighbours, to the shore, to the forest) and the shop's tag stand in «Потоки»; a lost shop is in the archive; nothing lies on anything else and
// nothing leaves the screen; looking changes nothing in the world; no errors.
// Four states are set by hand, because honest play takes years to reach them: a shop is worn; the five years after leaving
// are over and the village has bread to spare (so that the family may return); the village of a shop is gone.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const T0 = Date.now(), since = () => `${((Date.now() - T0) / 1000).toFixed(0)} с`, shots = process.argv[2];
const need = createRequire(import.meta.url), { chromium, devices } = need('playwright');
const SIM = need('../dist/sim.cjs'), PAGE = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url));
const OPS = ['batch', 'procure', 'buyFuel', 'supply', 'market', 'serve', 'upkeep', 'delegate', 'collect', 'return'];

/* ----- 1. The worlds ----- */
const inner = mkdtempSync(join(tmpdir(), 'biz-'));
function worlds() {
  const W = {}, keep = (k, S) => { W[k] = SIM.serialize(S); };
  const play = (kind, seed = 20838) => {
    const S = SIM.newWorld(seed, {});
    while (S.tick < 1080) SIM.step(S);
    let n = 0;
    const q = (k, args) => { const id = `b${++n}`; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind: k, args }); return id; };
    const day = () => { for (const x of SIM.heroAsks(S).asks) if (!x.sent) { const o = x.opts.find(y => y[0] === (x.k === 'season' ? 'roof' : x.def)) || x.opts[0]; if (o) q('answer', { ask: x.id, opt: o[0], keep: x.k === 'season' }); } SIM.step(S); };
    const own = () => SIM.heroBusiness(S).owned[0], act = op => own()?.actions?.find(a => a.cmd.args.op === op);
    const order = cmd => { const id = q(cmd.kind, cmd.args); day(); return SIM.dayIntentView(S, id)?.result; };
    const home = a => S._g.get(a.group), can = () => SIM.businessCanFound(S).find(x => x.cmd && x.kind === kind);
    for (const a of S.agents.filter(a => a.age >= 18 && home(a)?.home && !a.captive && !a.thrall && !a.bond && !a.car && !a.war && home(a).leader !== a.id).sort((a, b) => b.wealth - a.wealth || a.id - b.id)) {
      SIM.setHero(S, a.id); S.hero.decide = 1; if (can()) break;
    }
    q('decide', { on: true });
    assert.ok(can(), `${kind}: некому поставить дело`);
    order(can().cmd);
    while (own()?.state === 'building' && S.tick < 1800) day();
    assert.equal(own()?.state, 'standing', `${kind}: дело не встало`);
    return { S, own, act, order, day, q };
  };
  const inn = play('tavern'); keep('tavern', inn.S);
  const { S, own, act, order, day, q } = play('smokehouse'); keep('home', S);
  assert.ok(order(own().hands.find(h => h.share).share)?.ok, 'управляющий не нанят');
  // a worn shop: the building's own state, the order to mend it is real
  const old = SIM.restore(SIM.serialize(S)); old._g.get(own().where.g).builds.find(b => b.id === own().bid).state = 'worn'; keep('worn', old);
  const way = o => { const t = o().supply?.trip; return !t || !(t.amount > 0) ? '' : t.cell != null ? t.back ? 'forest' : '' : t.node != null ? t.back ? '' : 'shore' : t.back ? 'trip' : ''; };
  for (let i = 0; i < 600 && !(way(own) === 'trip' && own().marketOrder?.until > S.tick && own().fuelStock > 0); i++) {
    if (!W.market && act('market')) keep('market', S);
    const c = act('supply') || act('buyFuel') || i % 7 === 0 && act('batch') || act('market');
    if (c) order(c.cmd); else day();
  }
  assert.equal(way(own), 'trip', 'поставщик так и не пошёл к соседям'); keep('trip', S);
  for (let i = 0; i < 60 && own().supply?.trip; i++) day();
  // another island, where the supplier also catches fish on the shore and gathers firewood in the forest
  const w = play('smokehouse', 12919); w.order(w.own().hands.find(h => h.share).share);
  for (let i = 0; i < 900 && !(W.shore && W.forest); i++) {
    const k = way(w.own); if (k && k !== 'trip' && !W[k]) keep(k, w.S);
    const c = w.act('supply') || i % 50 === 0 && w.act('buyFuel') || i % 7 === 0 && w.act('batch') || w.act('market');
    if (c) w.order(c.cmd); else w.day();
  }
  assert.ok(W.shore && W.forest, `на берег или в лес так и не пошли: ${Object.keys(W)}`);
  const me = S._a.get(S.hero.id), from = me.group;
  for (const g of S.groups.filter(g => g.home && !g.dead && g.id !== from)) { q('move', { by: me.id, to: g.id }); day(); if (me.group === g.id) break; }
  for (let i = 0; i < 20; i++) day();
  assert.ok(own()?.remote && own().returnWhy && act('delegate'), 'герой не ушёл из деревни с делом'); keep('away', S);
  assert.ok(order(act('delegate').cmd)?.ok);
  for (let i = 0; i < 200 && !(own().cash > 0 && act('supply')); i++) { const c = act('batch'); if (c && i % 7 === 0) order(c.cmd); else day(); }
  assert.ok(own().cash > 0, 'касса пуста'); keep('remote', S);
  const back = SIM.restore(SIM.serialize(S));
  for (const a of back.agents) if (a.quit) delete a.quit[from]; // the whole family had left
  { const g = back._g.get(from); g.grain += 30; g.treasury += 30; g.thin = 0; } // and there is bread for three more
  assert.ok(SIM.heroBusiness(back).owned[0].actions.some(a => a.cmd.args.op === 'return'), 'дорога домой не открылась'); keep('back', back);
  const file = join(inner, 'sim-inner.cjs'), text = readFileSync(need.resolve('../dist/sim.cjs'), 'utf8'), open = text.replace('return { logisticsView,', 'return { _dissolve: dissolve, logisticsView,');
  assert.notEqual(open, text);
  writeFileSync(file, open);
  const M = need(file), L = M.restore(SIM.serialize(S)); M._dissolve(L, L._g.get(from), true);
  assert.equal(M.heroBusiness(L).lost.length, 1); keep('lost', L);
  return W;
}

/* ----- 2. What is seen on the page ----- */
const LOOK = () => {
  const box = e => { const r = e.getBoundingClientRect(); return { x1: r.left, y1: r.top, x2: r.right, y2: r.bottom }; };
  const seen = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.01 && e.getBoundingClientRect().height > 1;
  const all = (q, name) => [...document.querySelectorAll(q)].filter(seen).map(e => [name || e.textContent.replace(/\s+/g, ' ').trim().slice(0, 40), box(e)]);
  const hud = ['#campTop', '#campTopRight', '#campEconomy', '#campHeroCard', '#campTimeDock', '#campAim', '#campNow', '#campAsks', '#campNote', '#campSeasonReport', '#campChronVoice', '#campChances', '#raiseBtn', '[data-stroll]', ...(document.body.classList.contains('drawer-closed') ? [] : ['#drawerShell']), '#cardbox'].flatMap(q => all(q, q));
  const pins = all('.raise-say,.scene-pin,.chance-pin,.oath-pin,.swan-pin,#dayScenePins>*,.vm-tag,#v3lab>.l3bmem,#v3lab>.l3,#v3lab>.l3landing,#v3lab>.l3person');
  const mine = [...all('#shopCard3D', 'карточка у здания'), ...all('.logi-pill,.logi-shop,.logi-bn-pin')], out = [];
  const near = ([a, p], [b, q]) => { const x = Math.min(p.x2, q.x2) - Math.max(p.x1, q.x1), y = Math.min(p.y2, q.y2) - Math.max(p.y1, q.y1); if (x > 1 && y > 1) out.push(`«${a}» и «${b}» друг на друге (${Math.round(x)}×${Math.round(y)})`); };
  mine.forEach((m, i) => { const r = m[1]; if (r.x1 < 0 || r.y1 < 0 || r.x2 > innerWidth || r.y2 > innerHeight) out.push(`«${m[0]}» за краем экрана`); for (const h of [...hud, ...pins, ...mine.slice(i + 1)]) near(m, h); });
  // inside: no button on a button, no word wider than its place, no empty or technical word
  const bad = /null|undefined|NaN|\[object|%|[A-Za-z]{3,}/;
  for (const root of document.querySelectorAll('#shopCard3D,.biz-sec,.hero-biz')) if (seen(root)) {
    const bits = [...root.querySelectorAll('button,select,.biz-stat,.sc3-stat,.biz-facts li,.sc3-line,.biz-book,.biz-far,.biz-fb:not(:has(button)),.biz-note,.biz-state')].filter(e => seen(e) && !e.matches('.biz-facts button'));
    bits.forEach((e, i) => { if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) out.push(`не помещается: «${e.textContent.trim().slice(0, 50)}»`); for (const f of bits.slice(i + 1)) if (!e.contains(f) && !f.contains(e) && !e.closest('.sc3-hd,.sc3-acts') && !f.closest('.sc3-hd,.sc3-acts')) near([e.textContent.trim().slice(0, 30), box(e)], [f.textContent.trim().slice(0, 30), box(f)]); });
    const w = root.innerText.match(bad); if (w) out.push(`непонятное слово «${w[0]}»: ${root.innerText.slice(Math.max(0, w.index - 30), w.index + 30)}`);
  }
  return out;
};

async function screen(browser, name, dev, W, run, flat) {
  // the 3D scene is built on a small screen and only then unfolded to the real one: without a video card it is three times quicker
  const full = dev.viewport, low = { width: full.width, height: 420 }, ctx = await browser.newContext({ ...dev, viewport: flat ? full : low, offline: true }), p = await ctx.newPage(), errors = [], did = new Set();
  p.setDefaultTimeout(30000); p.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 400)));
  await p.addInitScript(() => { window.__noSea = 1; });
  await p.goto(PAGE); await p.waitForSelector('#tsContinue', { state: 'visible' });
  const where = k => `${name}, ${k}`;
  const open = async k => {
    const bid = Math.random();
    if (!flat) await p.setViewportSize(low);
    await p.evaluate(x => { if (window.__lab()) window.__lab().__old = x; }, bid);
    await p.setInputFiles('#loadFileInput', { name: `${k}.json`, mimeType: 'application/json', buffer: Buffer.from(W[k]) });
    await p.waitForFunction(x => window.__lab()?.hero && window.__lab().__old !== x && !document.body.classList.contains('title-screen'), bid);
    await p.evaluate(() => { window.__labPause(); document.body.classList.add('drawer-closed'); });
    if (flat) await p.evaluate(() => document.getElementById('v2d').click()); // the orders need no scenery
    else { await p.waitForFunction(() => window.__v3().ready); await p.setViewportSize(full); }
    await p.evaluate(() => { document.getElementById('focus').hidden = true; window.__labLogistics.off(); nowPick('-'); });
    return k;
  };
  const own = () => p.evaluate(() => JSON.parse(JSON.stringify(SIM.heroBusiness(window.__lab()).owned[0] || null)));
  const text = async q => (await p.locator(q).first().innerText()).replace(/\s+/g, ' ');
  const fly = async to => {
    await p.evaluate(w => bizFlyTo(w.x, w.y), to);
    await p.waitForFunction(() => !window.__v3().fly); await p.waitForTimeout(350);
  };
  // the screen is laid out anew frame by frame: what still lies on something else in a second and a half, lies there
  const clean = async what => {
    let bad = await p.evaluate(LOOK);
    for (let i = 0; i < 6 && bad.length; i++) { await p.waitForTimeout(250); bad = await p.evaluate(LOOK); }
    assert.deepEqual(bad, [], `${where(what)}: ${bad.join('; ')}`);
    if (shots) await p.screenshot({ path: join(shots, `${name}-${what.replace(/[^а-яёa-z0-9]+/gi, '-')}.png`), timeout: 60000 });
  };
  const small = async o => { await p.evaluate(([g, b]) => { document.body.classList.add('drawer-closed'); window.__labShopCard.open(g, b); }, [o.where.g, o.bid]); await p.waitForSelector('#shopCard3D .sc3-body'); };
  const big = async o => { await p.evaluate(([g, b]) => { document.body.classList.remove('drawer-closed'); selectThing({ kind: 'build', gid: g, bid: b }); }, [o.where.g, o.bid]); await p.waitForSelector('.biz-sec.is-owned'); };
  const has = (t, words, what) => { for (const w of words) assert.ok(t.includes(w), `${where(what)}: не сказано «${w}»: ${t}`); };
  const draft = () => p.evaluate(() => JSON.parse(JSON.stringify((window.__lab().dayIntents || []).filter(d => d.status === 'draft' && d.kind === 'business').map(d => d.args))));
  // press a button, answer the question if there is one, and compare what was written down with the engine's own command
  const press = async (root, key, cmd, what) => {
    await p.locator(`${root} [data-biz-act^="${key}"]`).first().click();
    await p.waitForFunction(r => document.querySelector(`${r} .biz-confirm`) || (window.__lab().dayIntents || []).some(d => d.status === 'draft' && d.kind === 'business'), root);
    if (!(await draft()).length) { await p.locator(`${root} [data-biz-send]`).click(); await p.waitForFunction(() => (window.__lab().dayIntents || []).some(d => d.status === 'draft' && d.kind === 'business')); }
    assert.deepEqual(await draft(), [cmd.args], `${where(what)}: ушёл не тот приказ`);
    await p.waitForSelector(`${root} .biz-fb.tone-wait`);
    assert.equal(await p.locator(`${root} [data-biz-act]:not([disabled])`).count(), 0, `${where(what)}: второй приказ того же дня должен ждать`);
    did.add(cmd.args.op);
  };
  const cancel = async root => { await p.locator(`${root} .biz-fb [data-hero-cancel]`).click(); await p.waitForFunction(r => !(window.__lab().dayIntents || []).some(d => d.status === 'draft' && d.kind === 'business') && document.querySelector(`${r} [data-biz-act]:not([disabled])`), root); };
  // every order on offer, one by one: written down, compared, taken back
  const each = async (root, k, only) => {
    const o = await own(), g = o.where.g, list = o.actions.map(a => [`do|${g}|${o.bid}|${a.cmd.args.op}:${a.cmd.args.who ?? ''}`, a.cmd]);
    assert.equal(await p.locator(`${root} [data-biz-act^="do|"]`).count(), list.length, `${where(k)}: кнопок не столько, сколько распоряжений`);
    if (o.sell) list.push([`sell|${g}|`, o.sell.cmd]);
    if (o.exit) list.push([`exit|${g}|`, o.exit.cmd]);
    for (const [key, cmd] of list) if (!only || only.includes(cmd.args.op)) {
      if (root === '#shopCard3D' && /^(sell|exit)/.test(key) && await p.locator('#shopCard3D .sc3-fold').getAttribute('aria-expanded') === 'false') await p.locator('#shopCard3D .sc3-fold').click();
      await press(root, key, cmd, `${k}: ${cmd.args.op}`);
      await cancel(root);
    }
  };
  const dawn = async (root, op, k) => {
    const o = await own(), a = o.actions.find(x => x.cmd.args.op === op);
    await press(root, `do|${o.where.g}|${o.bid}|${op}:`, a.cmd, `${k}: ${op}`);
    const id = await p.evaluate(() => window.__lab().dayIntents.find(d => d.status === 'draft' && d.kind === 'business').id);
    await p.evaluate(() => window.__labAdvance(1));
    await p.evaluate(() => { document.getElementById('focus').hidden = true; });
    const r = await p.evaluate(i => SIM.dayIntentView(window.__lab(), i)?.result, id);
    assert.ok(r?.ok, `${where(k)}: рассвет отказал в «${a.title}»: ${r?.why}`);
    return r;
  };
  const say = s => console.log(`${since()}  ${name}: ${s}`);
  await run({ p, name, open, own, text, fly, clean, small, big, has, each, dawn, press, where, did, say });
  assert.deepEqual(errors, [], `${name}: ошибки на странице`);
  await ctx.close();
  return did;
}

const n = v => String(Math.round(v * 100) / 100).replace('.', ',');
// the same look for every screen: a shop in another village, a supplier on the road, a lost shop
async function looks({ p, open, own, text, fly, clean, small, big, has, where, say }) {
  await open('trip');
  let o = await own(), t;
  const who = await p.evaluate(id => window.__lab()._a.get(id).name, o.supply.who), to = await p.evaluate(id => window.__lab()._g.get(id).name, o.supply.trip.to);
  const before = await p.evaluate(() => { delete window.__lab().__old; return SIM.serialize(window.__lab()); });
  await fly(o.where); await small(o);
  const road = [`${who} несёт из «${to}» ${n(o.supply.trip.amount)}`, 'уговор ещё на', 'партия копчёного ждёт торга', o.manager.name];
  t = await text('#shopCard3D'); has(t, [...road, 'Свои дрова', n(o.fuelStock)], 'дорога, малая карточка');
  await clean('малая карточка, поставщик в пути');
  const words = await p.evaluate(s => [{ back: 0, amount: 0 }, { back: 1, amount: 0 }].map(t => bizSupplyView({ ...s, supply: { ...s.supply, trip: { ...s.supply.trip, ...t } } }).road), o);
  assert.deepEqual(words, [`${who} идёт в «${to}» за уловом`, `${who} возвращается из «${to}» с пустыми руками`]);
  await p.evaluate(() => { window.__labShopCard.close(); window.__labLogistics.on(); });
  await p.waitForSelector('.logi-pill.is-trip');
  t = await text('.logi-pill.is-trip'); has(t, [who, 'несёт'], 'потоки');
  const tag = p.locator('.logi-shop');
  if (await tag.count()) has(await text('.logi-shop'), ['дрова', n(o.fuelStock), 'партия ждёт купца'], 'ярлык в потоках');
  await clean('потоки, поставщик в пути');
  await p.evaluate(() => window.__labLogistics.off());
  await big(o); has(await text('.biz-sec'), [...road, 'Дрова:', 'Прибыль за сезон', 'Книга дела'.toUpperCase(), 'Переработано'], 'дорога, большая карточка');
  await p.evaluate(() => document.querySelector('.biz-sec').scrollIntoView()); await clean('большая карточка, поставщик в пути');
  assert.equal(await p.evaluate(() => SIM.serialize(window.__lab())), before, `${where('взгляд')}: мир изменился от одного взгляда`);
  say('поставщик в пути');

  await open('remote'); o = await own();
  const far = [`Дело осталось в «${o.village}»`, 'Вернуться пока не выйдет', o.returnWhy.slice(0, 20)];
  await fly(o.where); await small(o);
  has(await text('#shopCard3D'), [...far, 'Далеко от вас', 'Касса', n(o.cash)], 'чужая деревня, малая карточка'); await clean('малая карточка, чужая деревня');
  await p.evaluate(() => { window.__labShopCard.close(); window.__labLogistics.on(); });
  await p.waitForSelector('.logi-shop'); has(await text('.logi-shop'), ['касса', n(o.cash)], 'ярлык в чужой деревне'); await clean('потоки, чужая деревня');
  await tag.click({ delay: 400 }); await p.waitForTimeout(300); // a slow press on the tag opens the card and leaves it open
  await p.waitForSelector('#shopCard3D .sc3-body'); await p.evaluate(() => window.__labShopCard.close());
  await p.evaluate(() => window.__labLogistics.off());
  await big(o); has(await text('.biz-sec'), [...far, 'Касса:', 'Забрать можно только на месте'], 'чужая деревня, большая карточка');
  await p.evaluate(() => document.querySelector('.biz-sec').scrollIntoView()); await clean('большая карточка, чужая деревня');
  await p.evaluate(() => document.getElementById('cardx')?.click());
  await p.evaluate(() => { const b = [...document.querySelectorAll('#campHeroCard button')].find(x => /Герой/.test(x.textContent)); b.click(); });
  await p.waitForSelector('.hero-biz .biz-hrow.is-far'); has(await text('.hero-biz'), [`в «${o.village}»`, 'В кассе', 'можно сделать: ' + o.actions.length], 'страница героя');
  await p.evaluate(() => document.querySelector('.hero-biz').scrollIntoView()); await clean('страница героя');
  say('дело в чужой деревне');

  await open('lost');
  const x = await p.evaluate(() => JSON.parse(JSON.stringify(SIM.heroBusiness(window.__lab()).lost[0])));
  await p.evaluate(() => { document.body.classList.remove('drawer-closed'); const b = [...document.querySelectorAll('#campHeroCard button')].find(y => /Герой/.test(y.textContent)); if (!document.querySelector('.biz-lost')) b.click(); });
  await p.locator('.biz-lost>summary').click();
  await p.waitForSelector('[data-biz-lost]', { state: 'visible' });
  const book = [x.village, x.why, n(x.familyBook.total.processed), n(x.familyBook.total.earned), `в кассе ${n(x.cash)}`];
  has(await text('.biz-lost'), ['Коптильня', ...book], 'архив'); await clean('архив');
  await p.locator('[data-biz-lost]').click(); await p.waitForSelector('#shopCard3D .sc3-lost');
  await p.waitForFunction(() => !window.__v3().fly);
  has(await text('#shopCard3D'), ['Здесь было ваше дело', ...book], 'место утраченного дела'); await clean('место утраченного дела');
  await p.locator('#shopCard3D [data-shop-card=close]').click();
  say('утраченное дело');
}

/* ----- 3. The run ----- */
const W = worlds(); rmSync(inner, { recursive: true, force: true });
console.log(`${since()}  миры сыграны: ${Object.keys(W).join(', ')}`);
const flags = { args: ['--disable-dev-shm-usage'] }, one = async (...a) => { const b = await chromium.launch(flags); try { return await screen(b, ...a); } finally { await b.close(); } };
const phone = { ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }, pad = { ...devices['iPad Pro 11 landscape'], viewport: { width: 1194, height: 834 }, deviceScaleFactor: 1 };
const done = await Promise.all([
  // every order, on the smallest screen, by touch
  one('распоряжения', phone, W, async c => {
    const { p, open, own, small, big, each, dawn, text, has, clean, say, did, press } = c, S = '#shopCard3D', B = '.biz-sec';
    await open('home'); await small(await own()); await each(S, 'новое дело'); await clean('новое дело');
    let r = await dawn(S, 'batch', 'новое дело'); has(await text(S), [r.said], 'ответ рассвета');
    await big(await own()); await each(B, 'новое дело, большая карточка', ['procure', 'buyFuel', 'exit']);
    let o = await own(), hand = o.hands[0]; await press(B, `share|${o.where.g}|${o.bid}|${hand.id}`, hand.share, 'управляющий за долю'); say('новое дело');
    await open('market'); await small(await own()); await each(S, 'готовая партия', ['market', 'supply']); await dawn(S, 'market', 'готовая партия'); has(await text(S), ['партия копчёного ждёт торга'], 'партия'); say('партия на торг');
    await open('tavern'); await small(await own()); await clean('корчма'); r = await dawn(S, 'serve', 'корчма'); has(await text(S), [r.said], 'корчма'); say('корчма');
    await open('worn'); await small(await own()); await dawn(S, 'upkeep', 'изношенное дело'); assert.equal((await own()).state, 'standing'); say('починка');
    await open('away'); await small(await own()); r = await dawn(S, 'delegate', 'ушли из деревни'); has(await text(S), [r.said], 'поручение'); say('поручение управляющему');
    await open('remote'); await big(await own()); await each(B, 'чужая деревня', ['supply', 'sell', 'exit']); await small(await own()); await each(S, 'чужая деревня', ['sell', 'exit']); say('продажа и закрытие издалека');
    await open('back'); o = await own(); await small(o); await dawn(S, 'return', 'дорога домой');
    o = await own(); assert.equal(o.remote, false, 'семья не вернулась'); assert.ok(o.cash > 0);
    for (let i = 0; i < 20 && !o.actions.some(a => a.cmd.args.op === 'collect'); i++) { await p.evaluate(() => window.__labAdvance(1)); o = await own(); } // they walk home
    await p.evaluate(() => { document.getElementById('focus').hidden = true; }); await small(o);
    await dawn(S, 'collect', 'касса'); assert.equal((await own()).cash || 0, 0, 'касса не отдана'); say('возвращение и касса');
    assert.deepEqual(OPS.filter(k => !did.has(k)), [], 'не все распоряжения нажаты');
    for (const k of ['sell', 'exit']) assert.ok(did.has(k), k);
  }, true),
  one('iPhone', phone, W, async c => {
    await looks(c);
    const { p, open, own, text, fly, clean, small, has, say } = c;
    for (const [k, road, short] of [['shore', 'ловит рыбу на берегу, есть уже', 'ловит рыбу на берегу'], ['forest', 'несёт из леса', 'несёт дрова']]) {
      await open(k); const o = await own();
      await fly(o.where); await small(o); has(await text('#shopCard3D'), [road, n(o.supply.trip.amount), `за работу получит ${n(o.supply.trip.pay)}`, 'доставляет улов и дрова'], k); await clean(k === 'shore' ? 'берег' : 'лес');
      await p.evaluate(() => { window.__labShopCard.close(); window.__labLogistics.on(); });
      // the road is named on its visible part, or by the shop when that part is too short
      await p.waitForFunction(w => [...document.querySelectorAll('.logi-pill.is-trip,.logi-shop')].some(e => e.textContent.includes(w)) && document.querySelector('.logi-path.is-trip'), short); await clean(k === 'shore' ? 'потоки, берег' : 'потоки, лес');
    }
    say('берег и лес');
  }),
  one('iPad', pad, W, looks),
  one('Mac', { viewport: { width: 1440, height: 900 } }, W, looks)
]);
console.log(`${since()}  готово: распоряжений проверено ${done[0].size} (${[...done[0]].join(', ')}), экранов ${done.length - 1}, ошибок на странице 0`);
