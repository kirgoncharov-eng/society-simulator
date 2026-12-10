/* ---------- КМ1.5: короткий вход «Первая крыша» в обычную кампанию ---------- */
const FIRST_ROOF = { seed: 5000, day: 210, hero: 64, host: 66, rent: 1.5 };
let roofRun = null;
function roofCard(title, details, actions = '') {
  const box = $('focus');
  focusEv = null;
  box.style.setProperty('--c', C.slate);
  box.innerHTML = `<em>Сто зим · Первая крыша</em><strong>${esc(title)}</strong>${details}<div class="acts">${actions}</div>`;
  box.hidden = false;
}
function roofButton(action, label, primary = false) {
  return `<button type="button" data-roof="${action}"${primary ? ' class="main"' : ''}>${esc(label)}</button>`;
}
async function roofAdvance(run, days) {
  const target = S.tick + days;
  while (roofRun === run && S.tick < target) {
    const ok = await new Promise(resolve => mainRunner.advance(Math.min(30, target - S.tick), resolve));
    if (!ok || S.seed !== FIRST_ROOF.seed) {
      run.busy = false;
      if (S.seed === FIRST_ROOF.seed) roofFallback(run, 'Время остановилось до завершения хода.');
      else if (roofRun === run) roofRun = null;
      return false;
    }
  }
  routineWorld = null; projection = null; chronicle = null;
  return roofRun === run;
}
function roofStop() {
  playing = false; clockCredit = 0; introOpen = false;
  if (mainRunner.busy) mainRunner.reset();
  syncPlay();
}
function roofFallback(run, message) {
  if (roofRun !== run) return;
  roofCard('Не вышло начать эту сцену', `<p>${esc(message)}</p>`, roofButton('back', 'К первой высадке', true));
}
async function startFirstRoof() {
  if (roofRun?.busy) return;
  const run = roofRun = { phase: 'load', busy: true };
  roofStop(); world(FIRST_ROOF.seed, {}, {});
  roofCard('Артель Исан обживается', '<p>Остров проживает первые месяцы. Вы начнёте у шалаша Рохи.</p>');
  if (!await roofAdvance(run, FIRST_ROOF.day)) return;
  const { hero, host, rent } = FIRST_ROOF, a = S._a.get(hero), b = S._a.get(host);
  const g = a && S._g.get(a.group);
  if (!a || a.name !== 'Роха' || !g?.home || !a.shelter || a.house || b?.name !== 'Миро' ||
      b.group !== g.id || !g.houses.some(h => h.id === b.house && h.owner === b.id)) {
    run.busy = false; roofFallback(run, 'На этом острове Роха и Миро уже живут иначе. Можно начать обычную кампанию.'); return;
  }
  await mainRunner.setHero(hero, false);
  if (typeof resetChoiceUi === 'function') resetChoiceUi();
  const decide = await mainRunner.queueIntent({ id: `roof-decide-${S.tick}`, day: S.tick, revision: 1, kind: 'decide', args: { on: true } });
  if (!decide || roofRun !== run) {
    run.busy = false; roofFallback(run, 'Не получилось передать управление Рохой. Обычный старт доступен.'); return;
  }
  startPersonFollow(hero); openHeroPane(); ui(true);
  run.phase = 'choose'; run.busy = false;
  roofCard('До холодов нужна крыша',
    `<p>Вы Роха из «${esc(g.name)}». Пока вы живёте в шалаше. В запасе: <b>${esc(measW(a.wealth))} зерна</b>.</p>
     <p>У Миро своя изба. Можно попросить пустить вас. Если он согласится, переедете сразу, а <b>${esc(measW(rent))} зерна отдадите после жатвы</b>. Или оставьте запас себе и пока ночуйте в шалаше.</p>`,
    roofButton('offer', 'Попроситься к Миро', true) + roofButton('stay', 'Остаться в шалаше'));
}
function roofOutcome(run, deal, requested, rejection) {
  const a = heroA();
  const lodged = deal?.state === 'open' && a?.lodger && a.house === deal.house;
  const place = lodged ? 'в избе Миро' : a?.house ? 'в доме' : a?.shelter ? 'в шалаше' : 'без крова';
  const detail = lodged ? `<p>Миро согласился. Сегодня вы ночуете <b>${place}</b>. После жатвы нужно отдать ${esc(measW(deal.rent))} зерна.</p>`
    : `<p>${requested ? 'Постоя не получилось.' : 'Вы не стали просить Миро и никому не должны за постой.'} Сейчас вы ${place}.</p>`;
  const why = (deal?.reasons || []).filter(x => typeof x === 'string').join('; ');
  const reason = !lodged && requested && (why || rejection);
  roofCard(lodged ? 'Ночь под крышей' : requested ? 'Ответ Миро' : 'Пока в шалаше', detail +
    (reason ? `<p>${esc(reason)}</p>` : '') +
    (a ? `<p>В запасе: <b>${esc(measW(a.wealth))} зерна</b>. ${lodged ? 'Плата ещё не списана.' : 'Дальше решаете вы.'}</p>` : ''),
    roofButton('continue', 'Продолжить за Роху', true));
  run.phase = 'done'; run.busy = false; ui(true);
}
document.addEventListener('click', async ev => {
  const t = ev.target.closest?.('[data-roof]');
  if (!t) return;
  const action = t.dataset.roof, run = roofRun;
  if (action === 'start') { await startFirstRoof(); return; }
  if (!run || run.busy) return;
  if (action === 'back') {
    roofRun = null; world(FIRST_ROOF.seed, {}, {}); intro(); return;
  }
  if (action === 'continue' && run.phase === 'done') {
    roofRun = null; $('focus').hidden = true; openHeroPane(); ui(true); return;
  }
  if (!((run.phase === 'choose' && (action === 'offer' || action === 'stay')) ||
        (run.phase === 'waiting' && action === 'answer'))) return;
  run.busy = true; roofStop();
  for (const b of $('focus').querySelectorAll('button')) b.disabled = true;
  const a = heroA(), b = S._a.get(FIRST_ROOF.host);
  if (!a || !b) { run.busy = false; roofFallback(run, 'Рохи или Миро больше нет в этой деревне.'); return; }
  if (action === 'stay') {
    if (await roofAdvance(run, 2)) roofOutcome(run, null, false);
  } else if (action === 'offer') {
    run.intent = `roof-lodge-${S.tick}`;
    const view = await mainRunner.queueIntent({ id: run.intent, day: S.tick, revision: 1, kind: 'ryad',
      args: { kind: 'lodge', from: a.id, to: b.id, house: b.house, rent: FIRST_ROOF.rent, years: 1 } });
    if (!view) { roofOutcome(run, null, true, 'Просьбу записать не удалось.'); return; }
    (S.heroOrders ||= []).push([run.intent, 'попроситься на постой к Миро']);
    if (!await roofAdvance(run, 1)) return;
    const r = SIM.dayIntentView(S, run.intent)?.result;
    if (!r?.ok) { roofOutcome(run, null, true, r?.why); return; }
    run.deal = r.id; run.phase = 'waiting'; run.busy = false;
    roofCard('Миро услышал вашу просьбу',
      '<p>Просьба об избе записана. Миро ещё не ответил. Его ответ придёт на следующем рассвете.</p>',
      roofButton('answer', 'До ответа Миро', true));
  } else if (await roofAdvance(run, 1)) {
    roofOutcome(run, SIM.dealView(S, run.deal), true);
  }
});
