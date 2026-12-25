/* ---------- КМ1.5: короткий вход «Первая крыша» в обычную кампанию ---------- */
// a known day of a known island: this one still sleeps in a hut of branches, and one house of the village would take him in.
// The rules of the world change, and then another is found (hero-camera-check opens the scene and goes red without him)
const FIRST_ROOF = { seed: 3141, day: 210, hero: 51, rent: 1.5 };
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
function firstRoofOffer(world, hero, group) {
  for (const house of group.houses) {
    const host = world._a.get(house.owner);
    if (!host || host.id === hero.id || host.group !== group.id || host.house !== house.id) continue;
    const offer = { kind: 'lodge', from: hero.id, to: host.id, house: house.id, rent: FIRST_ROOF.rent, years: 1 };
    if (SIM.judgeDeal(world, offer).ok) return offer;
  }
  return null;
}
async function startFirstRoof() {
  if (roofRun?.busy) return;
  const run = roofRun = { phase: 'load', busy: true };
  roofStop(); world(FIRST_ROOF.seed, {}, {});
  roofCard('Деревня обживается', '<p>Остров проживает первые месяцы. Вы начнёте у шалаша на краю деревни.</p>');
  if (!await roofAdvance(run, FIRST_ROOF.day)) return;
  const { hero, rent } = FIRST_ROOF, a = S._a.get(hero);
  const g = a && S._g.get(a.group);
  const offer = a && a.shelter && !a.house && g?.home ? firstRoofOffer(S, a, g) : null;
  if (!offer) {
    run.busy = false; roofFallback(run, 'Сейчас в деревне не у кого попроситься на постой. Можно начать обычную кампанию.'); return;
  }
  const { name, sex } = S._a.get(offer.to);
  run.offer = offer;
  run.host = { name, sex };
  run.hostGen = SIM.nameCase(run.host, 'genitive');
  await mainRunner.setHero(hero, false);
  if (typeof resetChoiceUi === 'function') resetChoiceUi();
  const decide = await mainRunner.queueIntent({ id: `roof-decide-${S.tick}`, day: S.tick, revision: 1, kind: 'decide', args: { on: true } });
  if (!decide || roofRun !== run) {
    run.busy = false; roofFallback(run, 'Не получилось передать вам этого человека. Обычный старт доступен.'); return;
  }
  if (typeof focusHeroYard === 'function') focusHeroYard({ force: true, showCard: true });
  else startPersonFollow(hero);
  if (document.body.classList.contains('full-ui')) openHeroPane();
  else {
    document.querySelectorAll('.ptabs [data-p]').forEach(x => { const on = x.dataset.p === 'hero'; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); const pane = $('p-' + x.dataset.p); if (pane) pane.hidden = !on; });
    document.body.classList.add('drawer-closed');
    heroRender(true);
  }
  if (typeof speedTo === 'function' && viewMode === 'years') speedTo('days');
  ui(true);
  run.phase = 'choose'; run.busy = false;
  roofCard('До холодов нужна крыша',
    `<p>Вы ${esc(a.name)} из «${esc(g.name)}». Пока вы живёте в шалаше. В запасе: <b>${esc(measW(a.wealth))} зерна</b>.</p>
     <p>У ${esc(run.hostGen)} своя изба. Можно попроситься на постой. Если ${esc(name)} согласится, переедете сразу, а <b>${esc(measW(rent))} зерна отдадите после жатвы</b>. Или оставьте запас себе и пока ночуйте в шалаше.</p>`,
    roofButton('offer', 'Попроситься на постой', true) + roofButton('stay', 'Остаться в шалаше'));
}
function roofOutcome(run, deal, requested, rejection) {
  const a = heroA();
  const lodged = deal?.state === 'open' && a?.lodger && a.house === deal.house;
  const place = lodged ? `в избе ${run.hostGen}` : a?.house ? 'в доме' : a?.shelter ? 'в шалаше' : 'без крова';
  const agreed = sexW(run.host, 'согласился', 'согласилась');
  const detail = lodged ? `<p>${esc(run.host.name)} ${agreed}. Сегодня вы ночуете <b>${esc(place)}</b>. После жатвы нужно отдать ${esc(measW(deal.rent))} зерна.</p>`
    : `<p>${requested ? 'Постоя не получилось.' : 'Вы не стали проситься в избу и никому не должны за постой.'} Сейчас вы ${place}.</p>`;
  const why = (deal?.reasons || []).filter(x => typeof x === 'string').join('; ');
  const reason = !lodged && requested && (why || rejection);
  roofCard(lodged ? 'Ночь под крышей' : requested ? `Ответ ${run.hostGen}` : 'Пока в шалаше', detail +
    (reason ? `<p>${esc(reason)}</p>` : '') +
    (a ? `<p>В запасе: <b>${esc(measW(a.wealth))} зерна</b>. ${lodged ? 'Плата ещё не списана.' : 'Дальше решаете вы.'}</p>` : ''),
    roofButton('continue', a ? `Продолжить за ${SIM.nameCase(a, 'accusative')}` : 'Продолжить', true));
  run.phase = 'done'; run.busy = false; ui(true);
}
document.addEventListener('click', async ev => {
  const t = ev.target.closest?.('[data-roof]');
  if (!t) return;
  const action = t.dataset.roof, run = roofRun;
  if (action === 'start') { await startFirstRoof(); return; }
  if (!run || run.busy) return;
  if (action === 'back') {
    roofRun = null; world(FIRST_ROOF.seed, {}, {});
    if (typeof CAMP_HUD !== 'undefined' && CAMP_HUD.openTitleScreen) { $('focus').hidden = true; CAMP_HUD.openTitleScreen(); }
    else intro();
    return;
  }
  if (action === 'continue' && run.phase === 'done') {
    roofRun = null; $('focus').hidden = true;
    if (document.body.classList.contains('full-ui')) openHeroPane();
    else {
      document.body.classList.add('drawer-closed');
      if (S && (S.minute || 0) < 360) {
        const rise = typeof SIM !== 'undefined' && typeof SIM.daylightHours === 'function'
          ? Math.round(SIM.daylightHours(S.tick).sunrise * 60) : 360;
        S.minute = Math.min(9 * 60, Math.max(420, rise + 90));
      }
      if (typeof speedTo === 'function') speedTo('scene');
      if (typeof refreshDailyPlan === 'function') refreshDailyPlan();
    }
    ui(true); return;
  }
  if (!((run.phase === 'choose' && (action === 'offer' || action === 'stay')) ||
        (run.phase === 'waiting' && action === 'answer'))) return;
  run.busy = true; roofStop();
  for (const b of $('focus').querySelectorAll('button')) b.disabled = true;
  if (!heroA()) { run.busy = false; roofFallback(run, 'Вашего героя больше нет в этой деревне.'); return; }
  if (action === 'stay') {
    if (await roofAdvance(run, 2)) roofOutcome(run, null, false);
  } else if (action === 'offer') {
    run.intent = `roof-lodge-${S.tick}`;
    const view = await mainRunner.queueIntent({ id: run.intent, day: S.tick, revision: 1, kind: 'ryad', args: run.offer });
    if (!view) { roofOutcome(run, null, true, 'Просьбу записать не удалось.'); return; }
    (S.heroOrders ||= []).push([run.intent, 'попроситься на постой']);
    if (!await roofAdvance(run, 1)) return;
    const r = SIM.dayIntentView(S, run.intent)?.result;
    if (!r?.ok) { roofOutcome(run, null, true, r?.why); return; }
    run.deal = r.id; run.phase = 'waiting'; run.busy = false;
    roofCard(`${run.host.name} ${sexW(run.host, 'услышал', 'услышала')} вашу просьбу`,
      '<p>Просьба об избе записана. Ответ придёт на следующем рассвете.</p>',
      roofButton('answer', 'До ответа', true));
  } else if (await roofAdvance(run, 1)) {
    roofOutcome(run, SIM.dealView(S, run.deal), true);
  }
});
