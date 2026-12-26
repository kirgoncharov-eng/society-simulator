// «За морем» in the page (49-sea, 49-sea-show, 28-sea-boat): node tools/sea-stage-check.mjs [mac|phone|far|farphone|sails|sailsphone|sailsfar|three|threephone]   (минута-две; нужен playwright)
// mac:   the notice over the boat → who goes → the way over the sea → the other island, its places → the way back → the days of
//        home go on. A save made on the other shore opens there again. No page errors, no step where nothing can be pressed.
// phone: the same from the shore of the other island: nothing leaves the screen, everything can be pressed.
// far:   the same way to the strangers' shore, chosen on the chart (49-sea-yonder): all of its places; farphone: from its sand.
// sails: чужие лодки у нашего берега (49-sea-sails): the way in, the talk, the second talk, the way out, the campaign goes on; a
//        fire that waits aside in a crowded year opens from the notice over the shore.
// three: две чужие лодки сразу (49-sea-three): the word for word talk, the night, the fair with its three deeds, the feud.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const need = createRequire(import.meta.url), SIM = need('../dist/sim.cjs'), { chromium } = need('playwright');
const DEV = { mac: { viewport: { width: 900, height: 600 }, trips: 1 }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, visit: 1 }, sails: { viewport: { width: 900, height: 600 }, kinds: ['first', 'raid', 'peace', 'fire'] }, far: { viewport: { width: 900, height: 600 }, far: 1 }, farphone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, visit: 1, far: 1 }, sailsfar: { viewport: { width: 900, height: 600 }, kinds: ['drift', 'seek'] }, three: { viewport: { width: 900, height: 600 }, kinds: ['three', 'fair', 'mid', 'feud'] }, threephone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, kinds: ['three', 'fair'] }, sailsphone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, kinds: ['trade', 'guest', 'raid'] } }, only = process.argv[2]; // TRACE=1 prints every step
let n = 0; const send = (S, kind, args) => { const id = `n${++n}`; SIM.queueDayIntent(S, { id, day: S.tick, revision: 1, kind, args }); return id; };
const quiet = S => { for (const x of SIM.heroAsks(S).asks) send(S, 'answer', { ask: x.id, opt: x.def, keep: true }); };
const order = (S, args) => { const id = send(S, 'sea', { by: S.hero.id, ...args }); SIM.step(S); return S.intentResults[id].result; };
// a hero with a boat, grain and people who would go
function world(visit, far) {
  for (let seed = 5000; seed < 7000; seed += 77) {
    const S = SIM.newWorld(seed, {}); while (S.tick < 360 * 2 + 200) SIM.step(S);
    const h = S.agents.filter(a => a.group && S._g.get(a.group).home && a.age >= 20 && a.age < 36 && S._g.get(a.group).leader !== a.id).sort((p, q) => S._g.get(q.group).members.length - S._g.get(p.group).members.length || p.id - q.id)[0]; if (!h) continue;
    SIM.setHero(S, h.id); send(S, 'decide', { on: true }); SIM.step(S); order(S, { op: 'open' }); for (let d = 0; d < 10; d++) { quiet(S); SIM.step(S); } if (far) { quiet(S); SIM.step(S); SIM.farStage(S, 'known'); } SIM.seaStage(S, 'ready');
    const a = S._a.get(S.hero.id); for (let d = 0; d < 300 && (SIM.seaView(S).wait || /зимой|шторм|ногах|закончите|вы /.test(SIM.seaView(S).no)); d++) { quiet(S); SIM.step(S); } if (!S.hero || S.hero.dead) continue; quiet(S); SIM.step(S); if (SIM.heroAsks(S).asks.length) continue;
    a.wealth = Math.max(a.wealth, 30); const go = SIM.seaMates(S, a).filter(m => m.ok); if (go.length < 2) continue; if (!visit) return S;
    for (const m of go.slice(0, 2)) order(S, { op: 'crew', id: m.id }); if (!order(S, { op: 'sail', v: 9, to: far ? 2 : 1 }).ok) continue; for (let d = 0; d < 16 && S.sea.st !== 'landing' && S.hero && !S.hero.dead; d++) { quiet(S); SIM.step(S); } if (S.sea.st !== 'landing') continue; return SIM.seaCross(S);
  }
  throw new Error('нет острова, с которого можно уплыть');
}
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
// a boat from over the sea, from the first sight of it to the last
async function sails(name, { kinds, ...opt }) {
  const T0 = Date.now(), page = await (await browser.newContext({ ...opt, offline: true })).newPage(), errs = [], told = []; page.on('pageerror', e => errs.push(e.message)); page.setDefaultTimeout(45000); const W = world(0);
  await page.addInitScript(() => { window.__winterFast = 'rough'; localStorage.setItem('sto-zim.called', '["x"]'); }); await page.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url))); await page.keyboard.press('Shift'); await page.waitForFunction(() => !!(window.__v3?.()?.ready && window.__v3().on));
  for (const k of kinds) {
    const S = SIM.restore(SIM.serialize(W)), fire = k === 'fire', g = S._g.get(S._a.get(S.hero.id).group); g.treasury = Math.max(g.treasury, 40); if (fire) { S.sea.st = 'calm'; S.sea.boat = null; S.sea.isles[0].known = 0; S.hero.halts = [S.tick - 9, S.tick - 8, S.tick - 7]; } const sc = fire ? SIM.seaStage(S, 'fire') : k === 'drift' ? SIM.farStage(S, 'cast') : k === 'seek' ? (SIM.farStage(S, 'known'), SIM.sailStage(S, k)) : /three|fair|mid|feud/.test(k) ? SIM.threeStage(S, k, { words: 4 }) : SIM.sailStage(S, k); assert.ok(sc, `${name}: лодка «${k}» не пришла`);
    if (fire) assert.ok(S.hero.asks.find(x => x.id === sc.ask).side, `${name}: огонь остановил время в полный год`);
    await page.evaluate(s => { window.__labStore().restoreRecord({ w: s, viewMode: 'days' }); for (const i of ['titleScreen', 'focus']) document.getElementById(i).hidden = true; document.body.classList.remove('title-screen'); window.__labTempo.dayMs(400); }, SIM.serialize(S));
    if (fire) { await page.waitForSelector('[data-sea="open"]'); assert.ok(!await page.evaluate(() => window.__labSea().on), `${name}: огонь сам занял экран`); await page.evaluate(() => document.querySelector('[data-sea="open"]').click()); }
    await page.waitForFunction(() => window.__labSea().on); let last = '', n = 0, keys = [];
    for (;;) {
      const s = await (await page.waitForFunction(l => { const s = window.__labSea(), t = window.__lab().tick; if (!s.on) return { step: 'home', t, err: s.err }; if (!['ask', 'end'].includes(s.step) || !s.live || document.body.classList.contains('stage-dark')) return false; const id = [s.step, s.key, t].join(); return id !== l && { id, step: s.step, key: s.key, t, err: s.err }; }, last, { polling: 60 }).catch(async e => { throw new Error(`${name} ${k}: застряли после ${keys}: ${JSON.stringify(await page.evaluate(() => ({ ...window.__labSea(), sail: window.__lab().sea.sail, cls: document.body.className })))}\n${errs.join('\n')}`); })).jsonValue();
      assert.ok(!s.err, `${name} ${k}: ${s.err}`); assert.deepEqual(errs, [], `${name} ${k}`); last = s.id; if (process.env.TRACE) console.log(name, k, ((Date.now() - T0) / 1000).toFixed(0), s.step, s.key, s.t); if (s.step === 'home') break; if (s.step === 'ask') keys.push(s.key); assert.ok(n++ < 12, `${name} ${k}: гостям нет конца`);
      await page.evaluate(() => Promise.all([...document.querySelectorAll('#focus, #focus .modal')].flatMap(e => e.getAnimations()).map(a => a.finished.catch(() => 0))));
      const box = await page.evaluate(() => { const B = [...document.querySelectorAll('#focus:not([hidden]) [data-ask-opt], #focus:not([hidden]) [data-sea-next]')].filter(q => q.offsetWidth).map(q => q.getBoundingClientRect()), t = [...document.querySelectorAll('#sea .wn-tok')].map(q => q.getBoundingClientRect()).filter(q => q.width); return { n: B.length, out: B.filter(q => q.left < -1 || q.right > innerWidth + 1).length, faces: t.length, seen: t.filter(q => q.right > 0 && q.left < innerWidth && q.bottom > 0 && q.top < innerHeight).length, text: document.body.innerText.match(/undefined|NaN|\[object|\{[a-z]/) }; });
      assert.ok(box.n && !box.out, `${name}/${s.key}: кнопок ${box.n}, за краем ${box.out}`); assert.ok(!box.text, `${name}/${s.key}: сломанная строка ${box.text}`); assert.ok(box.faces && box.seen === box.faces, `${name}/${s.key}: лица за краем экрана (${box.seen} из ${box.faces})`);
      await page.evaluate(st => (st === 'ask' ? document.querySelector('#focus [data-ask-opt]') : document.querySelector('#focus [data-sea-next]')).click(), s.step);
    }
    assert.equal(keys[0], fire ? 'sea.fire' : `sail.${k}`, `${name}: ${keys}`); if (k === 'three') assert.deepEqual(keys, ['sail.three', 'sail.word', 'sail.back', 'sail.fire'], name); if (k === 'fair') assert.ok(keys.length > 2, `${name}: торг кончился сразу: ${keys}`); if (k === 'first') assert.ok(keys.includes('sail.table'), `${name}: до разговора не дошло: ${keys}`); assert.ok(!await page.evaluate(() => window.__lab().sea.sail || window.__lab().guests), `${name} ${k}: гости остались`); told.push(...keys);
    const t = await page.evaluate(() => window.__lab().tick); await page.waitForFunction(t => { const b = document.querySelector('#focus:not([hidden]) [data-ask-opt], [data-wn=later]'); if (b) b.click(); return window.__lab().tick > t; }, t, { polling: 400 }); assert.deepEqual(errs, [], name);
  }
  await page.close(); console.log(`${name}: ${((Date.now() - T0) / 1000).toFixed(0)} с — ${told.join(', ')}`);
}
async function run(name, { visit, far, ...opt }) {
  const T0 = Date.now(), page = await (await browser.newContext({ ...opt, offline: true })).newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); page.setDefaultTimeout(45000);
  await page.addInitScript(() => { window.__winterFast = 'rough'; localStorage.setItem('sto-zim.called', '["x"]'); }); await page.goto('file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url))); await page.keyboard.press('Shift'); await page.waitForFunction(() => !!(window.__v3?.()?.ready && window.__v3().on));
  const load = w => page.evaluate(s => { window.__labStore().restoreRecord({ w: s, viewMode: 'days' }); for (const i of ['titleScreen', 'focus']) document.getElementById(i).hidden = true; document.body.classList.remove('title-screen'); window.__labTempo.dayMs(400); }, w), W = world(visit, far), home = visit ? W.sea.home.seed : W.seed; await load(SIM.serialize(W));
  if (!visit) { await page.waitForSelector('[data-sea="open"]'); await page.evaluate(() => document.querySelector('[data-sea="open"]').click()); }
  await page.waitForFunction(() => window.__labSea().on);
  const seen = [], kinds = new Set(); let last = '', turn = 0, saved = 0, hubs = 0;
  for (;;) {
    const s = await (await page.waitForFunction(l => { const s = window.__labSea(), t = window.__lab().tick; if (!s.on) return { step: 'home', t, seed: window.__lab().seed, err: s.err }; if (!['ask', 'end', 'hub', 'prep'].includes(s.step) || !s.live || document.body.classList.contains('stage-dark')) return false; const id = [s.step, s.key, t].join(); return id !== l && { id, step: s.step, key: s.key, t, err: s.err, guest: s.guest }; }, last, { polling: 60 }).catch(async e => { throw new Error(`${name}: застряли после ${seen.slice(-3)}: ${JSON.stringify(await page.evaluate(() => ({ ...window.__labSea(), cls: document.body.className })))}\n${errs.join('\n')}`); })).jsonValue();
    assert.ok(!s.err, `${name}: ${s.err}`); assert.deepEqual(errs, [], name); last = s.id; seen.push(s.key ? `${s.step}:${s.key}` : s.step); if (process.env.TRACE) console.log(name, ((Date.now() - T0) / 1000).toFixed(0), seen.at(-1), s.t); kinds.add(s.step); assert.ok(seen.length < 60, `${name}: плаванию нет конца`);
    if (s.step === 'home') { assert.equal(s.seed, home, `${name}: вернулся не на свой остров`); break; }
    // what is on the screen is on it whole, and can be pressed
    await page.evaluate(() => Promise.all([...document.querySelectorAll('#focus, #focus .modal, #sea .sea-side')].flatMap(e => e.getAnimations()).map(a => a.finished.catch(() => 0)))); // (the card has come in)
    const box = await page.evaluate(() => { const e = [...document.querySelectorAll('#focus:not([hidden]) .modal, #sea .sea-side, #sea .sea-panel')].filter(q => q.offsetWidth)[0], B = [...document.querySelectorAll('#focus:not([hidden]) [data-ask-opt], #focus:not([hidden]) [data-sea-next], #sea [data-sea-act]')].filter(q => q.offsetWidth).map(q => q.getBoundingClientRect()); const r = e && e.getBoundingClientRect(); return { n: B.length, out: B.filter(q => q.left < -1 || q.right > innerWidth + 1).length, e: r && [r.left, r.right, r.top, r.bottom], w: innerWidth, h: innerHeight, text: document.body.innerText.match(/undefined|NaN|\[object|\{[a-z]/) }; });
    assert.ok(box.n, `${name}/${seen.at(-1)}: нажать нечего`); assert.equal(box.out, 0, `${name}/${seen.at(-1)}: кнопка за краем экрана`); assert.ok(!box.text, `${name}/${seen.at(-1)}: сломанная строка ${box.text}`); if (box.e) assert.ok(box.e[0] >= -1 && box.e[1] <= box.w + 1 && box.e[2] >= -1 && box.e[3] <= box.h + 1, `${name}/${seen.at(-1)}: панель не помещается: ${box.e}`);
    if (s.step === 'hub' && !saved++) { // a save made here opens here
      const is = () => page.evaluate(() => { const S = window.__lab(); return [S.seed, S.tick, S.sea.left, S.hero.id]; }), was = await is(); await page.evaluate(async () => { const st = window.__labStore(); await st.saveSlot('sea-check'); st.restoreRecord(await st.loadSlot('sea-check')); });
      await page.waitForFunction(() => window.__labSea().on && window.__labSea().step === 'hub' && !document.body.classList.contains('stage-dark')); assert.deepEqual(await is(), was, `${name}: сохранение в гостях открылось не там`);
    }
    turn++; const did = await page.evaluate(([st, k, stay, far]) => {
      const q = x => [...document.querySelectorAll(x)], press = e => { if (!e) return 0; e.click(); return 1; };
      if (st === 'ask') { const L = q('#focus [data-ask-opt]'); return press(L[k % L.length]); } if (st === 'end') return press(q('#focus [data-sea-next]')[0]);
      if (st === 'hub') { const L = q('#sea .sea-places button'); return press(L.length && stay ? L[far ? 0 : k % L.length] : q('#sea [data-sea-act="home"]')[0]); } // two visits are enough: all of them are in sea-check
      if (far) document.querySelector('#sea [data-sea-act="to:2"]').click(); for (let i = 0; i < 4; i++) { const e = document.querySelector('#sea .sea-men>.sea-man:not(.on)'); if (e) e.click(); } return press(document.querySelector('#sea [data-sea-act="sail"]:not([disabled])'));
    }, [s.step, turn, s.step === 'hub' && hubs++ < (far && !visit ? 9 : 2), !!far]); assert.ok(did, `${name}/${seen.at(-1)}: нажать нечего`);
  }
  assert.ok(kinds.has('ask') && kinds.has('end') && kinds.has('hub'), `${name}: пропущены шаги: ${seen}`); assert.ok(seen.includes('ask:sea.home'), `${name}: дома никто не встретил: ${seen}`);
  if (far) { assert.ok(seen.includes('ask:isle.sand') && seen.includes('ask:isle.part'), `${name}: приплыл не туда: ${seen}`); if (!visit) for (const k of ['hearth', 'hall']) assert.ok(seen.includes(`ask:isle.${k}`), `${name}: не зашёл в ${k}: ${seen}`); }
  // the days of home go on
  const t = await page.evaluate(() => window.__lab().tick); await page.waitForFunction(t => { const b = document.querySelector('#focus:not([hidden]) [data-ask-opt], [data-wn=later]'); if (b) b.click(); return window.__lab().tick > t; }, t, { polling: 400 }); assert.deepEqual(errs, [], name);
  const ear = await page.evaluate(() => { const o = {}; for (const e of window.__labSound().log) o[e.k] = (o[e.k] || 0) + 1; return { on: window.__labSound().on, ...o }; }); assert.ok(ear.on, `${name}: звук не включён`); // (the check hurries: what is heard at a man's pace is in sound-check) await page.close();
  console.log(`${name}: ${seen.length} шагов, слышно ${Object.entries(ear).filter(([k]) => k !== 'on').map(([k, v]) => `${k} ${v}`).join(', ')}; ${((Date.now() - T0) / 1000).toFixed(0)} с — ${seen.filter(q => q.startsWith('ask')).map(q => q.slice(4)).join(', ')}`);
}
try { await Promise.all(Object.entries(DEV).filter(([k]) => !only || k === only).map(([k, v]) => (v.kinds ? sails(k, v) : run(k, v)))); } finally { await browser.close(); }
console.log('sea-stage-check: ok');
