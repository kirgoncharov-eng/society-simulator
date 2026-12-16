// ИВ8 «Живая проверка»: node tools/playtest-check.mjs [--page]
// The kit for the live test (docs/PLAYTEST.md) must work on the build that is tested. Checked:
// 1. The save for ИВ7 (docs/playtest/iv7-parent.isleborn.json) opens with this build: the hero is a parent with a small
//    child, a guardian named by him, a ряд open, no order of someone else's waiting for dawn; left alone he dies within
//    the days the file says (±30), and the heir screen then has who decided the child's lot and the parent's deed. If
//    the world's rules changed and he no longer dies, the file is made again: node tools/playtest-save.mjs.
// 2. The summary of the test counts right (playtest-summary --demo).
// 3. With --page (needs a browser, so not in npm test), the real page opened with ?playtest=КОД:
//    - the record is on (a mark in the corner); «Идти», «Пауза» and Пробел are written as the player's hand, a stop the
//      game makes as the game's; a deed pressed on a person's card is written as the player's own, from the card;
//    - the save opens by «Продолжить род» on the title screen, without «Намерения на завтра»; the hero dies, the heir screen
//      opens; «Закончить сагу» is kept by the world (written in the record as the end); no page errors;
//    - the record downloads as a file, and the summary reads it.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { measure } from './playtest-summary.mjs';
const require = createRequire(import.meta.url);
const SIM = require('../dist/sim.cjs');
const SAVE = fileURLToPath(new URL('../docs/playtest/iv7-parent.isleborn.json', import.meta.url));

// 1. the save
const rec = JSON.parse(readFileSync(SAVE, 'utf8'));
assert.equal(rec.format, 'isleborn-save-v1');
const S = SIM.restore(rec.w), a = S._a.get(S.hero.id);
assert.ok(a && rec.heroId === a.id, 'the save has no living hero');
const small = (S.kids || []).filter(k => k.mo === a.id || k.fa === a.id);
assert.ok(small.length, `${a.name} has no small child`);
assert.ok(!a.spouse || !S._a.has(a.spouse), `${a.name} is not alone`);
const ward = (S.rights || []).find(r => r.what === 'ward' && r.end === undefined && r.of === a.id && S._a.has(r.who));
assert.ok(ward, `${a.name} has named no guardian`);
const ryad = (S.deals || []).find(d => (d.state === 'open' || d.state === 'paying') && (d.from === a.id || d.holder === a.id || d.to === a.id || d.lender === a.id));
assert.ok(ryad, `${a.name} has no ряд open`);
assert.ok(!(S.dayIntents || []).some(d => d.status === 'draft'), 'the save has an order waiting for dawn');
const t0 = S.tick, age = Math.floor(a.age);
while (!S.hero.dead && S.tick < t0 + rec.playtest.left + 30) SIM.step(S);
assert.ok(S.hero.dead, `${a.name} did not die in ${rec.playtest.left + 30} days: the world's rules changed, make the file again (node tools/playtest-save.mjs)`);
const left = S.tick - t0;
assert.ok(Math.abs(left - rec.playtest.left) <= 30, `${a.name} died in ${left} days, the file says ${rec.playtest.left}`);
const V = SIM.lineView(S), kid = V.heirs.find(x => x.small);
assert.ok(kid && kid.fate && kid.fate.k === 'ward', 'the heir screen does not say who takes the small child in');
assert.ok(V.heirs.some(x => x.deed && x.deed.k === 'deal'), 'the heir screen does not have the parent\'s ряд');
console.log(`playtest: сохранение ИВ7 — ${a.name}, ${age} лет (${rec.playtest.model}, сборка ${SIM.MODEL.v}); умер через ${left} дн; у малого: «${kid.fate.text}»`);

// 2. the summary
execFileSync(process.execPath, [fileURLToPath(new URL('./playtest-summary.mjs', import.meta.url)), '--demo'], { stdio: 'inherit' });

// 3. the page
if (process.argv.includes('--page')) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch(), dir = mkdtempSync(join(tmpdir(), 'pt-'));
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, offline: true, acceptDownloads: true });
    await ctx.addInitScript('window.Worker = undefined');
    const p = await ctx.newPage(), errors = [];
    p.setDefaultTimeout(30000);
    p.on('pageerror', e => errors.push(String(e)));
    const page = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url));
    const clk = sel => p.evaluate(sel => { const b = document.querySelector(sel); if (b) b.click(); return !!b; }, sel);
    const go = () => p.evaluate(() => { const b = document.querySelector('#focus [data-ask-opt]'); if (b) b.click(); else document.getElementById('focus').hidden = true; window.__labTempo.play(); });
    const rec1 = () => p.evaluate(() => window.__labPlaytest.dump());

    // 3a. a new saga, played by hand
    await p.goto(page + '?playtest=T1'); await p.waitForTimeout(2500);
    assert.ok(await p.locator('.pt-badge').isVisible(), 'no record mark on the page');
    await p.getByText('Новая сага', { exact: true }).click(); await p.waitForTimeout(800);
    await p.locator('button.hero-pick').nth(1).click(); await p.waitForTimeout(1500);
    await p.getByText('Начать жить').click(); await p.waitForTimeout(800);
    await p.evaluate(() => window.__labTempo.dayMs(40));
    for (let i = 0; i < 40; i++) { const st = await p.evaluate(() => window.__labTempo.state()); if (st.tick > 25) break; await go(); await p.waitForTimeout(400); }
    await p.evaluate(() => { document.getElementById('focus').hidden = true; });
    await clk('[data-camp="pause"]'); await p.waitForTimeout(300);
    await clk('[data-camp="go"]'); await p.waitForTimeout(800);
    await clk('[data-camp="pause"]'); await p.waitForTimeout(300);
    await p.keyboard.press(' '); await p.waitForTimeout(800); await p.keyboard.press(' '); await p.waitForTimeout(300);
    const card = await p.evaluate(() => window.__labDeeds.card());
    assert.ok(card, 'no neighbour card to press a deed on');
    assert.ok(await clk('#card .ci-deeds .ci-act[data-hero-cmd]:not(:disabled)'), `no deed to press on ${card.name}'s card`);
    await p.waitForTimeout(1500);
    let J = await rec1();
    const time = J.log.filter(r => r[1] === 'time');
    assert.ok(time.some(r => r[2].on && r[2].by.camp === 'go'), '«Идти» is not written as the player\'s');
    assert.ok(time.some(r => !r[2].on && r[2].by.camp === 'pause' && r[2].held), '«Пауза» is not written as the player\'s');
    assert.ok(time.filter(r => r[2].by.key === 'Пробел').length >= 2, `Пробел is not written: ${JSON.stringify(J.log.filter(r => r[1] === 'time' || r[1] === 'key' || r[1] === 'click').slice(-10))}`);
    assert.ok(J.log.some(r => r[1] === 'stop'), 'no stop written');
    const orders = J.log.filter(r => r[1] === 'order');
    assert.ok(orders.some(r => r[2].from.area === 'карточка'), `the deed is not written as from the card: ${JSON.stringify(orders)}`);
    assert.ok(orders.filter(r => r[2].kind === 'answer').every(r => r[2].from.area === 'окно'), 'an answer to the council is written as the player\'s own deed');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('.pt-badge').click()]);
    const file = join(dir, dl.suggestedFilename()); await dl.saveAs(file);
    const M = measure(JSON.parse(readFileSync(file, 'utf8')));
    assert.ok(M.code === 'T1' && M.firstOwnDeed != null, `the downloaded record does not read: ${JSON.stringify(M)}`);
    console.log(`  страница: новая сага — первое своё дело через ${M.firstOwnDeed} мин (${M.firstOwnDeedWhat}); время: ${time.map(r => `${r[2].on ? '▶' : '❚❚'} ${r[2].by.t}`).join(', ')}`);

    // 3b. the save for ИВ7, opened as the leader opens it
    await p.goto(page + '?playtest=T2'); await p.waitForTimeout(2500);
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.getByText('Продолжить род', { exact: true }).click()]);
    await fc.setFiles(SAVE); await p.waitForTimeout(3000);
    assert.ok(!(await p.evaluate(() => document.body.classList.contains('title-screen'))), 'the title screen stays after the save is opened');
    assert.ok(!(await p.evaluate(() => /Намерения на завтра/.test(document.body.innerText))), 'the save shows an order the player never gave');
    await p.evaluate(() => window.__labTempo.dayMs(25));
    let dyn = false;
    for (let i = 0; i < 300 && !dyn; i++) { dyn = await p.evaluate(() => !!document.querySelector('#focus:not([hidden]) .cm-dynasty')); if (!dyn) { await go(); await p.waitForTimeout(300); } }
    assert.ok(dyn, 'the hero of the save did not die on the page');
    const scr = await p.evaluate(() => document.querySelector('#focus .cm-dynasty').innerText);
    assert.ok(/Кто решил судьбу/.test(scr) && /Дело (отца|матери)/.test(scr) && /Закончить сагу/.test(scr), 'the heir screen lacks the lines of ИВ7');
    assert.ok(!/некому растить|через 0 лет/.test(scr), 'the heir screen says «некому растить» or «через 0 лет»');
    await clk('#focus [data-hero-end]'); await p.waitForTimeout(4000);
    J = await rec1();
    const end = J.log.find(r => r[1] === 'ended');
    assert.ok(end && /по вашей воле/.test(end[2].why), '«Закончить сагу» is not kept by the world');
    const M2 = measure(J);
    assert.equal(M2.choice, 'закончить');
    assert.deepEqual(errors, []);
    console.log(`  страница: сохранение ИВ7 открыто с титульного экрана; смерть, экран наследника, «Закончить сагу» — ${end[2].why}`);
  } finally { await browser.close(); rmSync(dir, { recursive: true, force: true }); }
}
