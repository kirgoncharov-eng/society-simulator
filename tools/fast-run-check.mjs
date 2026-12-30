// Пульт времени и защита сроков (49-pace, 49-choice, 01-world-runner; docs/council/001-time-clarity.md). The player here is
// the laziest there is: he sets the pace once and then only puts every card off («Подумать потом»). Whatever the pace, a
// batch of days must not carry him past anything he would have wanted to answer. Lives at 12× in three worlds, one of them
// also at 3× and at 1×; the days are shortened, so a batch holds several of them. Checked in each:
// - no question burns out in silence: every one the rule has answered for the player had been on the screen, the time
//   standing, in its last days. Counted twice: by what the page showed and by the world's own count of late answers;
// - what burns together is asked in one stop, not in a chain of them;
// - the hero's own wedding opens its card within two days; the winter against the chief calls him in time;
// - after a card the player's pace comes back by itself and by degrees; news does not touch it, only trouble does;
// - his own pause holds through a card;
// - an event opened over a question gives the question back when it is closed; «Esc» leaves the question in «На уме».
// First, on the real clock: a day takes 2000, 667 and 167 ms.
// node tools/fast-run-check.mjs   (полторы минуты; нужен playwright)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch(), T0 = Date.now(), url = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url));
const RUNS = [[118785, 12], [308841, 12], [166299, 12], [118785, 3], [118785, 1]], DAY = 22; // ms a day takes here, at any pace
const LAST = 3; // days: a question called at its last days needs no second call (CHOICE_NEAR in 49-choice)

async function open(seed) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errs = []; await page.addInitScript(() => { window.__noSea = 1; }); page.on('pageerror', e => errs.push(e.message)); page.setDefaultTimeout(90000);
  await page.goto(`${url}?seed=${seed}`); await page.waitForFunction(s => window.__labHero && window.__lab() && window.__lab().seed === s, seed); await page.waitForTimeout(800);
  await page.evaluate(() => { const S = window.__lab(), a = S.agents.filter(x => x.age >= 18 && x.age < 27 && !x.spouse && x.group && S._g.get(x.group).leader !== x.id).sort((p, q) => S._g.get(q.group).members.length - S._g.get(p.group).members.length || q.age - p.age || p.id - q.id)[0]; document.body.classList.remove('camp-setup', 'title-screen'); document.body.classList.add('drawer-closed'); document.getElementById('v2d')?.click(); window.__labHero(a.id); });
  await page.waitForTimeout(500); await page.evaluate(() => document.querySelector('#focus #go').click());
  return { page, errs };
}
const press = (page, n) => page.evaluate(n => window.CAMP_SPEED.set(n), n);

// the real clock: how long a day is at each pace
async function clock() {
  const { page, errs } = await open(118785), out = [];
  assert.deepEqual((await page.evaluate(() => window.__labPace())).dayMs, [2000, 667, 167], 'день на пульте: 1× — две секунды, 3× и 12× — его доли');
  for (const [n, ms] of [[12, 2500], [3, 4000], [1, 8000]]) {
    // no card in the way: whatever has opened is put off, and the clock is read between two mornings
    await press(page, n);
    out.push(await page.evaluate(async ([n, ms]) => {
      const S = () => window.__lab(), wait = f => new Promise(done => { const i = setInterval(() => { if (!document.getElementById('focus').hidden) { window.CAMP_SPEED.set(n); from = null; } if (f()) { clearInterval(i); done(); } }, 5); });
      let from = null; await wait(() => window.__labPace().k === n);
      for (;;) {
        let t = S().tick; await wait(() => S().tick !== t); from = [S().tick, performance.now()]; const a = from;
        await wait(() => from !== a || performance.now() - a[1] >= ms); if (from !== a) continue;
        t = S().tick; await wait(() => from !== a || S().tick !== t); if (from === a) return Math.round((performance.now() - a[1]) / (S().tick - a[0]));
      }
    }, [n, ms]));
  }
  const [d12, d3, d1] = out; assert.ok(Math.abs(d12 - 167) < 45 && Math.abs(d3 - 667) < 130 && Math.abs(d1 - 2000) < 300, `день на 12×, 3× и 1× занял ${out.join(', ')} мс`);
  // news and trouble: an event of the village put into the world. The first does not touch the pace; the second takes it down to
  // 1× at once, and in a few seconds the player's own comes back
  await press(page, 12);
  const tell = type => page.evaluate(async type => {
    const nap = ms => new Promise(r => setTimeout(r, ms)), P = () => window.__labPace(), clear = () => { if (!document.getElementById('focus').hidden) window.CAMP_SPEED.set(12); };
    for (let i = 0; i < 200 && P().k < 12; i++) { clear(); await nap(30); }
    window.__labPause(); const S = window.__lab(); S.evId++; S.events.unshift({ id: S.evId, t: S.tick, type, gs: [S._a.get(S.hero.id).group], text: 'Проверка' }); window.__labRunner().reset(); window.CAMP_SPEED.set(12);
    let why = '', low = 0, back = 0, want = 12; const t0 = performance.now();
    while (performance.now() - t0 < 9000 && !back) { clear(); const p = P(); want = Math.min(want, p.want); if (p.eased) { why = p.eased; if (p.k === 1) low = 1; } else if (why && p.k === 12 || !why && performance.now() - t0 > 2500) back = 1; await nap(15); }
    return { why, low, back, want };
  }, type);
  assert.deepEqual(await tell('wedding'), { why: '', low: 0, back: 1, want: 12 }, 'обычная весть дёрнула скорость');
  assert.deepEqual(await tell('famine'), { why: 'famine', low: 1, back: 1, want: 12 }, 'беда в своей деревне не сбавила ход, или он не вернулся');
  assert.deepEqual(errs, []); await page.close(); return `день: 1× — ${d1} мс, 3× — ${d3}, 12× — ${d12}`;
}

// in the page: what the player has seen and what has become of every question
function watch(LAST) {
  const S = () => window.__lab(), box = document.getElementById('focus'), W = window.__watch = { asks: new Map(), stops: [], card: null, slow: [], jump: 0, k: 1, run: 0, resumed: [], wed: null, t: -1 };
  const late = () => Object.entries(S().stats.asks || {}).reduce((s, [k, n]) => s + (/_late$/.test(k) ? n : 0), 0); W.late0 = late(); W.late = () => late() - W.late0;
  const see = () => {
    const H = S().hero, C = window.__labChoice, T = window.__labTempo.state(); if (!T.playing) W.run = 0; if (!H || H.dead) return;
    if (W.t >= 0) W.jump = Math.max(W.jump, S().tick - W.t); W.t = S().tick;
    for (const x of H.asks || []) { const q = W.asks.get(x.id); if (!q || q.until !== x.until && !q.gone) W.asks.set(x.id, { ...(q || {}), id: x.id, k: x.k, title: x.title, until: x.until, side: !!x.side, from: S().tick }); }
    for (const q of W.asks.values()) if (!q.gone && !(H.asks || []).some(x => x.id === q.id)) q.gone = S().tick;
    // on the screen, the time standing: the open card, or a row of the council
    const ids = box.hidden || T.playing ? [] : [C.open, ...[...box.querySelectorAll('[data-ask-row]')].map(r => +r.dataset.askRow)].filter(id => id != null), key = ids.length ? `${ids.join()}:${S().tick}` : box.hidden ? null : 'card';
    if (key !== W.card) {
      W.card = key;
      if (ids.length) { const burn = ids.map(id => W.asks.get(id)).filter(q => q && q.until - S().tick <= LAST && !q.call); for (const id of ids) { const q = W.asks.get(id); if (q) { q.seen = S().tick; if (q.until - S().tick <= LAST) q.call = S().tick; } } W.stops.push({ t: S().tick, ids, burn: burn.length, page: C.open == null, title: box.innerText.replace(/\s+/g, ' ').slice(0, 60) }); }
    }
  };
  new MutationObserver(see).observe(box, { attributes: true, childList: true, subtree: true, attributeFilter: ['hidden'] }); setInterval(see, 8);
  // the pace, frame by frame: after a stop it starts from 1 and reaches the player's; while the days run it falls only for trouble
  const pace = () => { const P = window.__labPace(), go = window.__labTempo.state().playing; if (go) { if (!W.run) W.resumed.push({ t: S().tick, k: P.k }); else if (P.k < W.k - 0.01 && P.want === W.want) W.slow.push(P.eased || `просто так, ${S().tick}-й день`); } W.run = go ? 1 : 0; W.k = P.k; W.want = P.want; requestAnimationFrame(pace); }; requestAnimationFrame(pace);
}

async function life(seed, n) {
  const name = `мир ${seed}, ${n}×`, { page, errs } = await open(seed), out = { seed, pace: n, wed: null, winter: 0, end: 0 };
  await page.evaluate(ms => window.__labTempo.dayMs(ms), DAY * n); await page.evaluate(watch, LAST); await press(page, n);
  const look = () => page.evaluate(() => { const S = window.__lab(), C = window.__labChoice, H = S.hero, f = document.getElementById('focus'), a = S._a.get(H.id), T = window.__labTempo.state(); return { t: S.tick, dead: !a, open: f.hidden ? null : C.open, focus: !f.hidden, playing: T.playing, held: T.held, now: T.speed, want: T.want, text: f.hidden ? '' : f.innerText.replace(/\s+/g, ' ').slice(0, 90), asks: (H.asks || []).map(x => ({ id: x.id, k: x.k, until: x.until })), wed: (a && a.bio || []).filter(b => b[1] === 'marry').map(b => b[0])[0], on: document.body.classList.contains('winter-on') }; });
  const slowDays = on => page.evaluate(ms => window.__labTempo.dayMs(ms), on ? 4000 * n : DAY * n); // the hand of the check is slower than the days here
  let idle = 0, t = -1;
  for (let i = 0; i < 900; i++) {
    const q = await look(); if (q.dead) break; out.end = q.t;
    if (!out.aim && !q.focus) out.aim = await page.evaluate(() => { const b = document.querySelector('[data-aim-key=power]'); if (b) b.click(); return b ? window.__lab().tick : 0; }); // nobody is called who has not chosen it
    if (q.wed && !out.wed) { out.wed = q.wed; assert.ok(q.t - q.wed <= 2 || await page.evaluate(d => window.__labLife.shown().some(x => x.type === 'marry' && x.t - d <= 2) || window.__watch.stops.some(s => s.t >= d && s.t - d <= 2), q.wed), `${name}: свадьба на ${q.wed}-й день, а игрок увидел мир только на ${q.t}-й`); }
    if (q.on) { out.winter = q.t; break; } if (q.t > 460) break;
    assert.equal(q.want, n, `${name}: выбранная скорость сбилась на ${q.t}-й день`);
    await page.evaluate(() => document.querySelector('[data-nd="act:leave:0"], [data-nd=live], [data-wo=live]')?.click()); // the page of another story (a search, a courtship): this player lets it go, and the life goes on
    if (q.open != null && q.asks.some(x => x.id === q.open && x.k !== 'season')) {
      if (!out.held) { // his own ⏸ over a card: closing the card does not lift it, ▶ does
        out.held = 1; await press(page, 0); await page.evaluate(() => (document.querySelector('#focus #go') || document.querySelector('#focus [data-cm-close]')).click()); await page.waitForTimeout(700); const h = await look();
        assert.ok(h.held && !h.playing && h.now === 0 && h.t === q.t && !h.focus, `${name}: пауза игрока снялась вместе с карточкой: ${JSON.stringify(h).slice(0, 200)}`); await press(page, n); continue;
      }
      if (!out.over) {
        const over = await page.evaluate(async () => { const f = document.getElementById('focus'), e = document.querySelector('.ann[data-event]'); if (!e) return null; e.click(); await new Promise(r => setTimeout(r, 200)); const ev = !f.querySelector('[data-ask-opt]'); document.getElementById('go')?.click(); await new Promise(r => setTimeout(r, 300)); return { ev, open: f.hidden ? null : window.__labChoice.open, opts: f.querySelectorAll('[data-ask-opt]').length }; });
        if (over && over.ev) { out.over = 1; assert.ok(over.open === q.open && over.opts > 1, `${name}: событие летописи закрыло вопрос на ${q.t}-й день, и он не вернулся: ${JSON.stringify(over)}`); }
      }
      if (!out.esc) { // the first «Esc» may take away a hint over the map
        out.esc = 1; await slowDays(true);
        for (let k = 0; k < 3 && !await page.evaluate(() => document.getElementById('focus').hidden); k++) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
        const esc = await page.evaluate(() => ({ day: window.__lab().tick, hidden: document.getElementById('focus').hidden, open: window.__labChoice.open, playing: window.__labTempo.state().playing, ids: (document.getElementById('campAsks')?.dataset.ids || '').split(',').map(Number) }));
        assert.ok(esc.hidden && esc.open == null && esc.ids.includes(q.open), `${name}: «Esc» закрыл вопрос на ${q.t}-й день, и он пропал: ${JSON.stringify(esc)}`);
        assert.ok(esc.playing, `${name}: после «Esc» время не вернулось само: ${JSON.stringify(esc)}`); await slowDays(false); continue;
      }
    }
    // every card is put off by its own button, and no button of time is pressed any more: the pace comes back by itself
    if (q.focus) await page.evaluate(() => { const f = document.getElementById('focus'), b = f.querySelector('[data-came-next],[data-stage-next]') || document.getElementById('go') || f.querySelector('[data-cm-close],[data-cm-council-go]'); if (b && !f.hidden) b.click(); });
    if (q.t === t) { if (++idle > 160) assert.fail(`${name}: время встало на ${q.t}-м дне: ${JSON.stringify(q).slice(0, 400)}`); } else { idle = 0; t = q.t; }
    await page.waitForTimeout(60);
  }
  const W = await page.evaluate(() => { const W = window.__watch, a = window.__lab()._a.get(window.__lab().hero.id); return { asks: [...W.asks.values()], stops: W.stops, slow: W.slow, resumed: W.resumed, jump: W.jump, late: W.late(), house: !!(a && a.house) }; });
  // a question that went away at its term: the rule has answered it. A lodging asked by one who has got his own house is no question any more (heroAsks)
  const burnt = W.asks.filter(q => q.gone && q.gone >= q.until), silent = burnt.filter(q => !q.call && !(q.k === 'lodge' && W.house));
  assert.deepEqual(silent.map(q => `«${q.title}» (${q.k}) решилось на ${q.until}-й день`), [], `${name}: в последние дни игрока не спросили`);
  assert.ok(W.late <= burnt.length, `${name}: мир решил без игрока ${W.late}, а страница знает только о ${burnt.length}`);
  // a chain: two calls for the last days one after another. A question born with a day or two to live cannot wait for company
  const calls = W.stops.filter(s => s.burn); calls.forEach((s, i) => { const p = calls[i - 1]; if (p && s.t - p.t < LAST && !s.ids.some(id => { const q = W.asks.find(x => x.id === id); return q && q.from >= p.t; })) assert.fail(`${name}: сроки зовут цепочкой: ${p.t}-й день («${p.title}») и ${s.t}-й («${s.title}»)`); });
  assert.deepEqual(W.slow.filter(x => /просто так/.test(x)), [], `${name}: скорость сбросилась без беды`);
  const rough = W.resumed.filter(x => x.k > 3); assert.deepEqual(rough, [], `${name}: после остановки время рвануло сразу`);
  if (!out.winter && out.end > 460) { const c = await page.evaluate(() => { const c = SIM.winterCan(window.__lab()); return c && { fit: c.fit, why: c.why }; }).catch(() => null); out.why = c ? c.why : 'он сам вождь или ушёл из деревни'; assert.ok(!c || !c.fit, `${name}: зима прошла, а игрока не позвали: ${c && c.why}`); }
  Object.assign(out, { burnt: burnt.length, late: W.late, stops: W.stops.length, last: calls.length, together: calls.filter(s => s.burn > 1).length, jump: W.jump, slow: W.slow });
  assert.deepEqual(errs, []); await page.close(); return out;
}
try {
  const [tempo, ...L] = await Promise.all([clock(), ...RUNS.map(r => life(...r))]); console.log(tempo); for (const o of L) console.log(JSON.stringify(o));
  assert.ok(L.some(o => o.over) && L.some(o => o.esc) && L.some(o => o.held), 'ни разу не вышло закрыть вопрос событием, клавишей или на паузе');
  assert.ok(L.some(o => o.winter), 'ни в одном мире зима не позвала'); assert.ok(L.some(o => o.wed), 'ни в одном мире не было свадьбы'); assert.ok(L.reduce((s, o) => s + o.burnt, 0) >= 10, 'слишком мало вопросов решилось без игрока, проверять не на чем');
  assert.ok(L.some(o => o.together), 'сроки ни разу не сошлись: общая остановка не проверена'); assert.ok(L.some(o => o.jump > 1), 'дни ни разу не шли пачкой: защита пачки не проверена');
  console.log(`fast-run-check: ok, ${Math.round((Date.now() - T0) / 1000)} с`);
} finally { await browser.close(); }
