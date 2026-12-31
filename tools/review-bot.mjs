// Разбор: агент проходит кампанию в браузере, node tools/review-bot.mjs <папка> [герой=1] [минут=12] [мс-на-день=300]
// The real background worker, «Новая сага», then what a player does: answers the stops (as advised and otherwise, in
// turn), presses the first deed of «Моё дело», opens a neighbour's card and presses its first deed, goes at 12× and at 1× by turns.
// A screenshot every 30 s, the texts of the panels, the record of ИВ8. PAGE=... plays another build; AIM=power goes for
// the votes of the gathering once the hero has a roof and a family; AIM=rotate opens the tabs of «Моё дело» in turn.
// DEVICE='iPad Pro 11' (or another Playwright device) plays on that screen with taps, not a mouse: every press is a
// touch at the button's centre, and a tap that lands on something else is noted as MISS (missModal when a scene
// card opened between the look and the tap), a button under 36 px as small. See docs/playtest/review-1.md.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const AIM = process.env.AIM || '';
const OUT = process.argv[2], PICK = +(process.argv[3] || 1), MIN = +(process.argv[4] || 12), DAYMS = +(process.argv[5] || 300);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const DEV = process.env.DEVICE ? devices[process.env.DEVICE] : null;
if (process.env.DEVICE && !DEV) throw new Error(`no such device: ${process.env.DEVICE}`);
const TOUCH = !!(DEV && DEV.hasTouch);
const ctx = await browser.newContext(DEV ? { ...DEV, offline: true, acceptDownloads: true } : { viewport: { width: 1440, height: 900 }, offline: true, acceptDownloads: true });
const p = await ctx.newPage(); p.setDefaultTimeout(15000);
const errors = [], log = [];
p.on('pageerror', e => errors.push(String(e).slice(0, 300)));
p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
const t0 = Date.now(), el = () => Math.round((Date.now() - t0) / 1000);
const note = (k, d) => { log.push({ s: el(), k, ...d }); };
await p.goto('file://' + (process.env.PAGE || fileURLToPath(new URL('../dist/index.html', import.meta.url))) + '?playtest=R' + PICK);
await p.waitForTimeout(3000);
const press = async l => { if (!TOUCH) return l.click(); await l.waitFor(); const b = await l.boundingBox(); await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
await p.getByText('Новая сага', { exact: true }).waitFor({ timeout: 90000 }); await press(p.getByText('Новая сага', { exact: true })); await p.waitForTimeout(1000);
const picks = await p.evaluate(() => [...document.querySelectorAll('button.hero-pick')].map(b => b.innerText.replace(/\s+/g, ' ').slice(0, 200)));
note('picks', { picks });
await press(p.locator('button.hero-pick').nth(PICK)); await p.waitForTimeout(1500);
note('intro', { text: await p.evaluate(() => document.getElementById('focus').innerText.slice(0, 1500)) });
await p.screenshot({ path: `${OUT}/000-intro.png`, scale: 'css', timeout: 60000 }).catch(e => note('shotErr', { e: String(e).slice(0, 120) }));
await press(p.getByText('Начать жить')); await p.waitForTimeout(1500);
await p.evaluate(ms => window.__labTempo.dayMs(ms), DAYMS);

const BAD = /undefined|NaN|\[object|null(?![а-я])/;
const read = () => p.evaluate(() => {
  const S = window.__lab(), t = id => { const e = document.getElementById(id); return e && !e.hidden && e.getClientRects().length ? e.innerText.replace(/\n{2,}/g, '\n').slice(0, 1500) : null; };
  const f = document.getElementById('focus');
  const h = S && S.hero && S._a.get(S.hero.id);
  return {
    tick: S && S.tick, date: S && window.SIM ? null : null, hero: h ? { name: h.name, age: Math.floor(h.age), w: Math.round(h.wealth * 10) / 10, house: !!h.house, spouse: h.spouse, group: h.group } : (S && S.hero ? { dead: true } : null),
    focus: f && !f.hidden ? f.innerText.replace(/\n{2,}/g, '\n').slice(0, 2500) : null,
    focusKind: f && !f.hidden ? ([...(f.querySelector('.cm-modal')?.classList || [])].find(c => c.startsWith('cm-') && !['cm-modal', 'cm-ornate'].includes(c)) || 'plain') : null,
    aim: t('campAim'), heroCard: t('campHeroCard'), alerts: t('campAlerts'), card: (() => { const c = document.getElementById('card'); return c && c.offsetParent !== null ? c.innerText.replace(/\n{2,}/g, '\n').slice(0, 1500) : null; })(),
    toasts: [...document.querySelectorAll('.guide-toast,.camp-note,.cn-note,.hero-toast,.toast')].filter(x => x.offsetParent !== null).map(x => x.innerText.slice(0, 300)),
    playing: window.__labTempo.state().playing, held: window.__labTempo.state().held, ff: window.__labTempo.state().ff,
    bodyBad: (() => { const m = document.body.innerText.match(/.{0,60}(undefined|NaN|\[object).{0,60}/); return m ? m[0] : null; })()
  };
});
// a hidden card's button is no button: the first one seen on the screen
const click = sel => p.evaluate(sel => { const b = [...document.querySelectorAll(sel)].find(x => !x.disabled && x.getBoundingClientRect().width > 0); if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: Math.round(r.width), h: Math.round(r.height), off: r.bottom > innerHeight || r.right > innerWidth || r.top < 0, html: b.outerHTML.slice(0, 120), t: b.innerText.replace(/\s+/g, ' ').slice(0, 80) }; }, sel)
  .then(async r => { if (!r) return null; const { top, modal } = await p.evaluate(({ x, y, html }) => { const e = document.elementFromPoint(x, y); return { top: e ? (e.closest('button,a') || e).outerHTML.slice(0, 120) : null, modal: !!(e && e.closest('#focus') && !html.includes('cm-')) }; }, r); if (TOUCH) await p.touchscreen.tap(r.x, r.y); else await p.mouse.click(r.x, r.y); if (r.html && top && !top.startsWith(r.html.slice(0, 40))) note(modal ? 'missModal' : 'MISS', { want: r.html, top }); if (TOUCH && r.h < 36) note('small', { h: r.h, w: r.w, want: r.html }); return { ...r, top }; });

let lastWord = 0, said = 0, rot = 0, n = 0, lastShot = -99, lastDeed = 0, lastAim = 0, lastFf = 0, choiceN = 0, stuck = 0, lastTick = -1;
while (Date.now() - t0 < MIN * 60000) {
  let R;
  try { R = await read(); } catch (e) { note('readErr', { e: String(e).slice(0, 200) }); await p.waitForTimeout(1000); continue; }
  if (R.bodyBad) note('BAD', { text: R.bodyBad });
  if (el() - lastShot >= 30) { lastShot = el(); n++; try { await p.screenshot({ path: `${OUT}/${String(n).padStart(3, '0')}-d${R.tick}.png`, scale: 'css', timeout: 60000 }); } catch (e) { note('shotErr', { e: String(e).slice(0, 120) }); } note('shot', { n, ...R }); writeFileSync(`${OUT}/log.json`, JSON.stringify({ errors, log, partial: true }, null, 1)); } // a pass cut short keeps its log
  if (R.focus) {
    note('focus', { kind: R.focusKind, tick: R.tick, text: R.focus.slice(0, 1200) });
    const opts = await p.evaluate(() => [...document.querySelectorAll('#focus [data-ask-opt], #focus [data-hero-heir], #focus .cm-opt, #focus .hero-pick')].map(b => b.innerText.replace(/\s+/g, ' ').slice(0, 80)));
    let r = null;
    if (/dynasty/.test(R.focusKind || '')) r = await click('#focus [data-hero-heir], #focus [data-hero-wait]');
    else if (opts.length) { choiceN++; const sel = choiceN % 3 === 0 ? '#focus [data-ask-opt]:not(.def), #focus .hero-pick:not(.def)' : '#focus [data-ask-opt].def, #focus [data-ask-opt], #focus .hero-pick'; r = await click(sel); }
    if (!r) r = await click('#focus #go, #focus .cm-btn-main, #focus .cm-cta, #focus button.primary, #focus .acts button:last-child, #focus button:not(.evlink)'); // a cause link opens a card, it is no answer
    note('answer', { opts, chose: r });
    await p.waitForTimeout(800);
    continue;
  }
  if (R.tick === lastTick && R.playing) stuck++; else stuck = 0;
  lastTick = R.tick;
  if (stuck > 20) { note('STUCK', { tick: R.tick }); stuck = 0; }
  if (!R.playing && !R.ff) { const r = await click('[data-camp="go"]'); note('go', { r, held: R.held }); }
  // AIM=power: once there is a roof and a wife or a husband (or after 15 minutes), the bot goes for the votes of the gathering
  if (AIM && AIM !== 'rotate' && el() - lastAim > 50 && (el() > 900 || (R.hero && R.hero.house && R.hero.spouse))) await click(`#campAim [data-aim-key="${AIM}"]:not(.on)`);
  // AIM=rotate: a player looks at every tab of «Моё дело» in turn (the wedding and the house of a chief are tabs beside «Дело вождя»)
  if (AIM === 'rotate' && el() - lastAim > 50) { const keys = await p.evaluate(() => [...document.querySelectorAll('#campAim [data-aim-key]')].map(b => b.dataset.aimKey)); if (keys.length > 1) { await click(`#campAim [data-aim-key="${keys[rot++ % keys.length]}"]`); await p.waitForTimeout(400); } }
  // a deed that asks «are you sure» (stand against the chief) is pressed twice
  if (el() - lastAim > 50 && await p.evaluate(() => !!document.querySelector('#campAim [data-hero-sure]'))) { await click('#campAim [data-hero-sure]'); await p.waitForTimeout(400); }
  if (el() - lastAim > 50) { lastAim = el(); const r = await click('#campAim .ca-opt.is-main, #campAim .ca-opt'); if (r) { await p.waitForTimeout(1200); note('aim', { r, after: await read().then(x => ({ aim: x.aim, focus: x.focus && x.focus.slice(0, 600), toasts: x.toasts })) }); } }
  if (el() - lastDeed > 70) {
    lastDeed = el();
    const c = await p.evaluate(() => window.__labDeeds && window.__labDeeds.card());
    await p.waitForTimeout(600);
    if (c) {
      const txt = await p.evaluate(() => document.getElementById('card').innerText.slice(0, 1500));
      const r = await click('#card .ci-deeds .ci-act[data-hero-cmd]:not(:disabled)');
      await p.waitForTimeout(1500);
      note('deed', { who: c.name, card: txt, r, msg: await p.evaluate(() => (document.querySelector('#card .ci-msg') || {}).innerText || null) });
      await p.keyboard.press('Escape');
    }
  }
  // WORD="…": «Слово героя» К1 — once the hero lives in a village, the bot says the village that word (the hero panel,
  // as a player does), then every two minutes reads what the village made of it
  if (process.env.WORD && el() - lastWord > (said ? 120 : 40) && await p.evaluate(() => !SIM.wordWhyNot(window.__lab()) || !!window.__lab().hero?.word)) {
    lastWord = el();
    await p.evaluate(() => { const b = document.querySelector('[data-camp="dtab:hero"]') || document.querySelector('.ptabs [data-p="hero"]'); if (document.body.classList.contains('drawer-closed') || !b) { const x = document.createElement('button'); x.dataset.camp = 'dtab:hero'; document.body.appendChild(x); x.click(); x.remove(); } else b.click(); });
    await p.waitForTimeout(600);
    if (!said && await p.locator('#heroWordText').isVisible().catch(() => false)) {
      let r = null; try { await p.locator('#heroWordText').fill(process.env.WORD, { timeout: 3000 }); r = await click('[data-hero-word]'); } catch (e) { note('wordRetry', { e: String(e).slice(0, 120) }); }
      await p.waitForTimeout(800); said = r ? 1 : 0; note('word', { r, msg: await p.evaluate(() => (document.querySelector('#heroPane .hero-msg') || {}).innerText || null) });
    } else if (said) note('wordView', { text: await p.evaluate(() => { const e = [...document.querySelectorAll('#heroPane .rel')].find(x => /слово/i.test(x.querySelector('b')?.innerText || '')); return e ? e.innerText.slice(0, 1200) : null; }), view: await p.evaluate(() => JSON.stringify(SIM.wordView(window.__lab()))) });
  }
  if (el() - lastFf > 120) { lastFf = el(); const r = await click(R.ff ? '[data-camp="go"]' : '[data-camp="ff"]'); note(R.ff ? 'go' : 'ff', { r }); }
  await p.waitForTimeout(1500);
}
const J = await p.evaluate(() => window.__labPlaytest.dump());
writeFileSync(`${OUT}/playtest.json`, JSON.stringify(J));
writeFileSync(`${OUT}/log.json`, JSON.stringify({ errors, log }, null, 1));
const S = await p.evaluate(() => { const S = window.__lab(); return { tick: S.tick, hero: S.hero && { id: S.hero.id, dead: S.hero.dead } }; });
console.log('done', OUT, 'shots', n, 'errors', errors.length, 'end', JSON.stringify(S));
await browser.close();
