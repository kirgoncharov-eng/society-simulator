// «Сейчас» (разбор 8): one window instead of five on the campaign screen. node tools/now-check.mjs [папка для снимков]
// A life is played on a Mac, an iPad and an iPhone screen (DAYS=2200: six years, about two minutes); at every look: at most one
// of the five windows is seen, nothing the
// player presses is covered by anything else and nothing leaves the screen. Then the screen is crowded on purpose:
// the letters queue instead of wiping each other out, a button opens its window and folds it, a question comes first.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const DAYS = +(process.env.DAYS || 300), T0 = Date.now(), shots = process.argv[2], browser = await chromium.launch();
const LOOK = () => {
  const W = { asks: 'campAsks', note: 'campNote', report: 'campSeasonReport', voice: 'campChronVoice', mind: 'campChances' };
  const rect = e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const seen = e => e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().height > 1;
  const wins = Object.entries(W).filter(([, id]) => seen(document.getElementById(id))).map(([k]) => k);
  const box = {};
  for (const [k, q] of [...Object.entries(W).map(([k, id]) => [k, '#' + id]), ['buttons', '#campNow'], ['hero', '#campHeroCard'], ['aim', '#campAim'], ['clock', '#campTopRight'], ['time', '#campTimeDock'], ['top', '#campTop']]) { const e = document.querySelector(q); if (seen(e)) box[k] = rect(e); }
  const st = window.__labTempo.state(), f = document.getElementById('focus');
  const pop = [...document.querySelectorAll('.ctr-menu,.chc-menu')].some(seen);
  return { wins, box, tick: st.tick, playing: st.playing, focus: !f.hidden, drawer: !document.body.classList.contains('drawer-closed'), pop, now: window.__labNow(), chips: [...document.querySelectorAll('#campNow .now-chip')].filter(seen).map(b => b.innerText.replace(/\s+/g, ' ')), w: innerWidth, h: innerHeight };
};
const clash = v => {
  const out = [], ks = Object.keys(v.box);
  for (const k of ks) { const a = v.box[k]; if (a.l < -1 || a.t < -1 || a.r > v.w + 1 || a.b > v.h + 1) out.push(`«${k}» за краем экрана ${JSON.stringify(a)}`);
    for (const m of ks) if (m > k) { const b = v.box[m], x = Math.min(a.r, b.r) - Math.max(a.l, b.l), y = Math.min(a.b, b.b) - Math.max(a.t, b.t); if (x > 2 && y > 2) out.push(`«${k}» и «${m}» друг на друге (${Math.round(x)}×${Math.round(y)})`); } }
  return out;
};
const PRESS = q => { const b = document.querySelector(q); if (!b) return `нет кнопки ${q}`; const r = b.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!at || !(b === at || b.contains(at))) return `${q} закрыта: ${at && (at.id || at.className)}`; b.click(); return ''; };
async function run(name, opts, pick) {
  const ctx = await browser.newContext({ ...opts, offline: true }), p = await ctx.newPage(), errors = [], seen = new Map(); await p.addInitScript(() => { window.__noSea = 1; }); // the sea has a check of its own (sea-stage-check)
  p.setDefaultTimeout(60000); p.on('pageerror', e => errors.push(String(e)));
  // a button may be covered for the one frame in which the screen is being laid out again; what is still covered in two seconds is covered
  const press = async q => { let why = await p.evaluate(PRESS, q); for (let i = 0; i < 10 && why; i++) { await p.waitForTimeout(200); why = await p.evaluate(PRESS, q); } assert.equal(why, '', `${name}: ${why}`); await p.waitForTimeout(350); };
  const look = () => p.evaluate(LOOK), shot = n => shots ? p.screenshot({ path: `${shots}/${name}-${n}.png` }) : null;
  await p.goto('file://' + (process.env.PAGE || fileURLToPath(new URL('../dist/index.html', import.meta.url))) + '?playtest=1');
  await p.getByText('Новая сага', { exact: true }).click({ timeout: 90000 }); await p.waitForTimeout(800);
  await p.locator('button.hero-pick').nth(pick).click(); await p.waitForTimeout(1200);
  await p.getByText('Начать жить').click(); await p.evaluate(ms => { window.__labTempo.dayMs(ms); document.getElementById('v2d')?.click(); }, DAYS > 300 ? 20 : 70); // the flat map: the check is of the windows, and it is quicker
  // a look may fall between a change and the frame that lays it out: what counts is what stays in the next frames too
  const check = async (v, where) => { if (v.focus) return; for (let i = 0; i < 3 && (v.wins.length > 1 || clash(v).length); i++) { await p.evaluate(() => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)))); v = await look(); if (v.focus) return; }
    assert.ok(v.wins.length <= 1, `${name}, ${where}: открыто сразу ${v.wins.join(', ')}`); const c = v.pop ? [] : clash(v); assert.deepEqual(c, [], `${name}, ${where}: ${c.join('; ')}`); };
  const since = () => Math.round((Date.now() - T0) / 1000), ready = since();
  // what waits for the player's word is on the screen once the council is closed: its hidden page used to keep it out of
  // sight till its days ran out. The pace is even for that moment: a letter may stand for a second
  let councils = 0;
  const councilKeeps = async () => {
    const waits = await p.evaluate(() => { const f = document.getElementById('focus'), n = f.querySelector('.cm-council .cm-pet-card') ? window.__labNow().waits.length : 0; if (!n) return 0; window.__labTempo.dayMs(4000); f.querySelector('.cm-council-go').click(); return n; });
    if (!waits) return false;
    await p.waitForTimeout(700);
    const lost = await p.evaluate(() => { const box = document.getElementById('campAsks'), has = (box && !box.hidden && box.dataset.ids || '').split(','); return document.getElementById('focus').hidden ? window.__labNow().waits.filter(x => !has.includes(`${x.id}`)).map(x => x.title) : []; });
    assert.deepEqual(lost, [], `${name}: совет закрыт, а этого не видно: ${lost.join('; ')}`);
    councils++; await p.evaluate(ms => window.__labTempo.dayMs(ms), DAYS > 300 ? 20 : 70); return true;
  };
  let v, n = 0; const t0 = Date.now(), d0 = (await look()).tick;
  while (Date.now() - t0 < (DAYS > 300 ? 100000 : 40000)) {
    v = await look();
    if (v.focus && councils < 3 && await councilKeeps()) continue;
    if (v.focus) { await p.evaluate(() => { const f = document.getElementById('focus'), later = window.__later = !window.__later; const b = (later && f.querySelector('.cm-council-go, #go')) || f.querySelector('[data-ask-opt]:not(:disabled), #go, .cm-council-go'); if (b) b.click(); else f.hidden = true; }); await p.waitForTimeout(120); continue; }
    n++; await check(v, `день ${v.tick}`);
    const k = v.wins[0] || '—'; if (!seen.has(k)) { seen.set(k, 0); await shot(k === '—' ? 'none' : k); } seen.set(k, seen.get(k) + 1);
    // read and put away, as a player does: at this pace a letter would hold the place for half a year
    if (seen.get(k) % 4 === 0 && ['note', 'report', 'voice'].includes(k)) await p.evaluate(() => document.querySelector('#campNote.now-open .cn-x, #campSeasonReport.now-open [data-dl-rep-close], #campChronVoice.now-open [data-chr-close]')?.click());
    if (!v.playing) await p.evaluate(() => window.__labTempo.play());
    if (v.tick - d0 > DAYS && seen.size > 4) break;
    await p.waitForTimeout(150);
  }
  console.log(`  ${name} (игра открылась за ${ready} с): ${v.tick - d0} дней, взглядов ${n}, советов с просьбами ${councils}, ${[...seen].map(([k, c]) => `${k} ${c}`).join(', ')}`);
  // crowded on purpose: three letters at once, with whatever else is waiting
  // (time stands first: a card that opened with the last day is answered too, and no new day brings another)
  await p.evaluate(() => { window.__labTempo.dayMs(1e7); window.__labPause(); }); await p.waitForTimeout(600);
  // on a slow machine the last day may still be counted, and its card opens a second later: six quiet looks in a row, the same day
  for (let i = 0, calm = 0, day = -1; i < 80 && calm < 6; i++) { v = await look(); if (!v.focus) { calm = v.tick === day ? calm + 1 : 0; day = v.tick; await p.waitForTimeout(250); continue; } calm = 0; await p.evaluate(() => { const f = document.getElementById('focus'); (f.querySelector('[data-ask-opt]:not(:disabled), #go') || f).click(); window.__labPause(); }); await p.waitForTimeout(250); }
  await p.evaluate(() => { while (window.__labNow().notes) document.querySelector('#campNote .cn-x').click(); for (const k of ['первое', 'второе', 'третье']) campNote(`<em>Весть</em><p>Письмо ${k}</p>`); });
  await p.waitForTimeout(700); v = await look(); await check(v, 'три письма'); assert.equal(v.now.notes, 3, 'письмо стёрло другое, не прочитанное');
  console.log(`  ${name}: письма, ${since()} с`); await shot('crowd');
  if (v.wins[0] === 'asks') { await press('#campNow [data-now="news"]'); v = await look(); await check(v, 'вести поверх вопроса'); }
  assert.deepEqual(v.wins, ['note'], `${name}: письмо не открылось: ${JSON.stringify(v)}`);
  const txt = () => p.evaluate(() => document.getElementById('campNote').innerText);
  assert.match(await txt(), /третье/, 'сначала — свежее');
  await press('#campNote .cn-x'); assert.match(await txt(), /второе/, 'крестик унёс все письма');
  // its own button folds the window, and opens it again
  await press('#campNow [data-now="news"]'); v = await look(); assert.deepEqual(v.wins, [], 'кнопка не свернула окно');
  await p.waitForTimeout(500); v = await look(); assert.deepEqual(v.wins, [], 'свёрнутое окно открылось само');
  await press('#campNow [data-now="news"]'); assert.match(await txt(), /второе/);
  await p.evaluate(() => { while (window.__labNow().notes) document.querySelector('#campNote .cn-x').click(); });
  if (await p.locator('#campNow [data-now="mind"]').count()) {
    // the window opens by itself once the letters are gone: a press in that moment would fold it. On a slow machine half a second is not enough
    for (let i = 0; i < 12 && (await look()).wins[0] !== 'mind'; i++) await p.waitForTimeout(250);
    if ((await look()).wins[0] !== 'mind') await press('#campNow [data-now="mind"]');
    await p.waitForTimeout(400); v = await look(); await check(v, '«На уме»'); assert.deepEqual(v.wins, ['mind']); seen.set('mind', 1); await shot('mind-open');
    await press('#campChances [data-now-fold]'); assert.deepEqual((await look()).wins, []);
  }
  // the deed itself is seen without scrolling the card, however long its words are
  const sunk = await p.evaluate(() => { const c = document.querySelector('#campAim:not(.is-min)'), b = c && c.querySelector('.aim-acts .ca-opt'); if (!b || !b.getClientRects().length) return ''; const r = b.getBoundingClientRect(), k = c.getBoundingClientRect(); return r.bottom > k.bottom + 1 ? `${b.innerText}: ${Math.round(r.top)}–${Math.round(r.bottom)}, карточка до ${Math.round(k.bottom)}` : ''; });
  assert.equal(sunk, '', `${name}: кнопка дела ушла под край карточки: ${sunk}`);
  if (await p.locator('#campAim [data-aim-more]').count()) {
    const acts = () => p.locator('#campAim .aim-acts .ca-opt').count(), a = await acts();
    await press('#campAim [data-aim-more]'); assert.ok(await acts() > a, 'другие шаги не раскрылись'); await check(await look(), 'все шаги дела'); await shot('aim-more');
  }
  assert.deepEqual(errors, []); await ctx.close();
  return seen;
}
try {
  const pad = devices['iPad Pro 11 landscape'], phone = devices['iPhone 13'];
  const only = process.env.ONLY, R = await Promise.all([!only || only === 'mac' ? run('mac', { viewport: { width: 1440, height: 900 } }, 1) : null, !only || only === 'ipad' ? run('ipad', { ...pad, deviceScaleFactor: 1 }, 2) : null, !only || only === 'phone' ? run('phone', { ...phone, deviceScaleFactor: 1 }, 1) : null].filter(Boolean));
  const all = new Set(R.flatMap(m => [...m.keys()]));
  assert.ok(['asks', 'mind'].every(k => all.has(k)) && ['note', 'report', 'voice'].some(k => all.has(k)), `не все окна показались: ${[...all]}`);
} finally { await browser.close(); }
console.log('now: ok');
